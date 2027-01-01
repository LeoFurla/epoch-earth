/**
 * Globe scene (M1): one textured sphere + starfield + OrbitControls
 * (pan/orbit, clamped zoom, no deep zoom). Plain Three.js.
 *
 * Rendering policy: render on demand - only draw while controls move
 * (including the damping tail), while time plays, or after a resize. The one
 * sanctioned exception is the ambient rotation (M7, setAmbientRotation): while
 * the setting is on, the tab is visible and the user is not orbiting, the
 * single pump loop keeps re-arming itself to spin the meshes. See the pump
 * re-arm guard. devicePixelRatio capped at 2.
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  eraState,
  atmoColor,
  oceanColor,
  landTintColor,
  sunColor,
  hazeTint,
  SUN_MIN_INTENSITY,
  ATMO_PRE_GOE,
  ATMO_STRENGTH
} from './era'
import { landMaskFor } from './landMask'

const VERT = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vNormal = normalize(mat3(modelMatrix) * normal);
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// Cloud layer: procedural FBM value noise on a slightly larger sphere.
// Each octave uses an integer frequency and the lattice indices are
// wrapped with mod, so the noise is domain-periodic - seamless at the
// texture seam. Gated by uClouds (era weight × user toggle).
const CLOUD_FRAG = /* glsl */ `
  uniform float uClouds;
  uniform vec3 uSunDir;
  varying vec3 vNormal;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float vnoise(vec2 p, vec2 f) {
    vec2 i = floor(p);
    vec2 fr = fract(p);
    vec2 u = fr * fr * (3.0 - 2.0 * fr);
    vec2 m = mod(i, f);
    return mix(
      mix(hash(m), hash(mod(m + vec2(1.0, 0.0), f)), u.x),
      mix(hash(mod(m + vec2(0.0, 1.0), f)), hash(mod(m + vec2(1.0, 1.0), f)), u.x),
      u.y
    );
  }

  float fbm(vec2 uv) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      vec2 f = vec2(24.0, 12.0) * float(1 << i);
      v += a * vnoise(uv * f, f);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float n = fbm(vUv);
    float alpha = uClouds * smoothstep(0.5, 0.72, n);
    if (alpha < 0.003) discard;
    float lambert = max(dot(normalize(vNormal), uSunDir), 0.0);
    vec3 col = vec3(1.0) * (0.3 + 0.7 * lambert);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`

// Haze veil (V2.0b): the sky's volume, not only the limb tint - a transparent
// shell around the globe. Low-frequency noise so the veil reads as atmosphere;
// the lattice wrap keeps it seamless at the texture seam, like the cloud layer.
// Driven by uHaze (combined pre-GOE haze + steam weight) and uHazeColor
// (steam-white during the Hadean steam phase, sulfur haze otherwise).
const HAZE_FRAG = /* glsl */ `
  uniform float uHaze;
  uniform vec3 uHazeColor;
  uniform vec3 uSunDir;
  varying vec3 vNormal;
  varying vec2 vUv;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  float vnoise(vec2 p, vec2 f) {
    vec2 i = floor(p);
    vec2 fr = fract(p);
    vec2 u = fr * fr * (3.0 - 2.0 * fr);
    vec2 m = mod(i, f);
    return mix(
      mix(hash(m), hash(mod(m + vec2(1.0, 0.0), f)), u.x),
      mix(hash(mod(m + vec2(0.0, 1.0), f)), hash(mod(m + vec2(1.0, 1.0), f)), u.y),
      u.y
    );
  }

  float fbm(vec2 uv) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      vec2 f = vec2(6.0, 3.0) * float(1 << i);
      v += a * vnoise(uv * f, f);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    float n = fbm(vUv);
    float alpha = uHaze * (0.55 + 0.45 * n) * 0.30;
    if (alpha < 0.004) discard;
    float lambert = max(dot(normalize(vNormal), uSunDir), 0.0);
    vec3 col = uHazeColor * (0.55 + 0.45 * lambert);
    gl_FragColor = vec4(col, alpha);
    #include <colorspace_fragment>
  }
`

const FRAG = /* glsl */ `
  uniform sampler2D uDay;
  uniform vec3 uSunDir;
  uniform float uLava;
  uniform float uIce;
  uniform vec3 uAtmoColor;
  uniform float uAtmoStrength;
  uniform float uNoData; // 1 = a keyframe was selected but its texture is missing (asset failure)
  uniform float uLand; // 0 = illustrative ocean world: the daymap's continents are not drawn
  uniform vec3 uOcean; // era sea palette, used when uLand = 0
  uniform float uSunIntensity; // V2.0b: young-Sun dimming (1 = modern)
  uniform vec3 uSunColor; // V2.0b: young-Sun colour (white = modern)
  uniform float uLandTintW; // V2.0b: era land-tint weight over the daymap
  uniform vec3 uLandTint; // V2.0b: era land-tint colour
  uniform float uSeaTint; // V2.0b: era sea tint over the daymap (1 - ocean weight)
  uniform float uEraDaymap; // 1 = the modern daymap is the surface authority
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float lambert = max(dot(N, uSunDir), 0.0);

    vec3 day = texture2D(uDay, vUv).rgb;

    // Ocean-ish pixel test (blue-dominant). Computed once and reused for the
    // era tint and the ocean specular, so the tint cannot corrupt the mask.
    float seaMask = smoothstep(0.08, 0.2, (day.b - day.r) - 0.05);

    // V2.0b era tint over the modern daymap (illustrative): the sea takes the
    // era palette, the land the era vegetation tint. Only while the daymap is
    // the surface authority - a baked keyframe is data and stays untouched.
    day = mix(day, uOcean, seaMask * uSeaTint * uEraDaymap);
    day = mix(day, uLandTint, (1.0 - seaMask) * uLandTintW * uEraDaymap);

    // Ocean world (an age with no reconstruction, V2.0a follow-up): a smooth
    // global sea in the era's colour. The brightness variation is a few percent
    // of the same hue at wavelengths far larger than any continent, on purpose
    // - it stops the sphere reading as a flat ball without implying land.
    // Periodic in u (whole multiples of π) so it is seamless at the texture
    // seam; the longitude-dependent terms are attenuated toward the poles by
    // pl, because every u collapses to one point there and an unattenuated
    // pattern would show radiating tonal wedges in the pole fan.
    float lat = abs(vUv.y - 0.5) * 2.0;
    float pl = sin(3.14159 * vUv.y);
    float w = 0.5 + 0.5 * (0.6 * sin(12.56637 * vUv.x + 0.7) * sin(12.56637 * vUv.y + 1.3) * pl + 0.4 * sin(25.13274 * vUv.x - 2.0) * cos(18.84956 * vUv.y) * pl);
    vec3 sea = mix(uOcean, uOcean * 1.5 + vec3(0.012, 0.02, 0.004), 0.35 * w) * (1.0 - 0.25 * lat);

    // Modern day surface - or a baked keyframe: uLand is 1 whenever a texture
    // is the authority, so that path stays pixel-identical. The young Sun
    // (V2.0b) is environmental lighting, not a surface tint: it deliberately
    // rides every surface (keyframes and the ocean world included, since the
    // faint Sun lit the whole planet), unlike the era tints which are gated to
    // the daymap. At modern weights it is the identity, so the modern path is
    // unchanged.
    vec3 surf = mix(sea, day, uLand) * (0.16 + 0.84 * lambert) * uSunColor * uSunIntensity;

    // Hadean: dark cooling crust with glowing lava cracks (procedural
    // crackle so the surface is not a flat disc).
    float n1 = fract(sin(dot(vUv * 512.0, vec2(12.9898, 78.233))) * 43758.5453);
    float n2 = fract(sin(dot(vUv * 251.0, vec2(39.346, 11.135))) * 23421.5453);
    float cracks = 0.55 * n1 + 0.45 * texture2D(uDay, vUv * 7.0 + 3.1).r;
    vec3 lava = mix(
      vec3(0.05, 0.04, 0.04) * (0.35 + 0.65 * lambert),
      vec3(1.0, 0.45, 0.15) * (0.5 + 0.5 * lambert),
      smoothstep(0.52, 0.78, cracks)
    );
    surf = mix(surf, lava, uLava);

    // Snowball (V2.0b): latitude-shaped ice. The coverage weight pushes the
    // ice edge from the poles toward the equator, so a Snowball reads as an
    // extent hypothesis and the Quaternary tint as polar caps rather than a
    // flat white wash. At full coverage the edge passes the equator and the
    // result matches the old uniform white-out.
    float iceEdge = 1.0 - uIce * 1.15;
    float iceMask = smoothstep(iceEdge - 0.12, iceEdge + 0.12, lat);
    surf = mix(surf, vec3(0.91, 0.95, 1.0) * (0.28 + 0.72 * lambert), uIce * iceMask);

    // V2.0a: a *failure* looks like a failure. If the manifest selects a
    // keyframe for this age but its baked texture could not load, the globe
    // renders explicitly blank instead of quietly reusing modern geography.
    // Ages outside the coverage are the other case: no land is drawn at all
    // (uLand = 0, the sea palette above) and the HUD says why.
    surf = mix(surf, vec3(0.10, 0.12, 0.16) * (0.30 + 0.70 * lambert), uNoData);

    // Ocean specular: Blue Marble ocean reads as dark blue-dominant
    // pixels (b clearly above r); land, deserts and ice do not. With the land
    // mask off the whole surface is sea, so the test is skipped - including on
    // a Snowball sea, where the glint reads as light on ice-covered water
    // (deliberate: gating it with uIce would change the modern path too).
    float ocean = mix(1.0, seaMask, uLand) * (1.0 - uLava) * (1.0 - uNoData);
    vec3 H = normalize(V + uSunDir);
    float spec = pow(max(dot(N, H), 0.0), 48.0) * ocean * 0.6;

    // Fresnel atmosphere rim, era-tinted.
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 col = surf + spec + uAtmoColor * fres * uAtmoStrength;

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

/**
 * Ambient rotation (M7): 1.5°/s → a full turn in ~4 minutes. Slow enough to
 * read as ambient drift, fast enough to be visible while scrubbing time.
 * The value is a design decision (concept §12 #2); the device-class default
 * lives in src/state/rotationSetting.ts.
 */
const AMBIENT_SPIN_DEG_PER_SEC = 1.5
/** Clouds drift slightly faster than the surface, so they are not locked to it. */
const CLOUD_DRIFT_FACTOR = 1.3
/** Pause window after an OrbitControls 'end' - covers wheel zoom (see 'end'). */
const WHEEL_RESUME_DELAY_MS = 200
const DEG = Math.PI / 180

export class GlobeScene {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private resizeObserver: ResizeObserver
  private uniforms: Record<string, THREE.IUniform>
  private frames = 0
  private raf: number | null = null
  private disposed = false
  private cloudsEnabled = true
  private currentMa = 0
  private cloudUniforms!: Record<string, THREE.IUniform>
  // V2.0b: the haze veil shell (pre-GOE haze + Hadean steam atmosphere).
  private hazeMesh!: THREE.Mesh
  private hazeUniforms!: Record<string, THREE.IUniform>
  private dayMap: THREE.Texture
  // V2.0a (M8d set): baked paleogeography keyframes, loaded on demand and kept
  // cached so scrubbing across a keyframe span does not re-fetch the asset.
  // Bounded: the shipped set is 42 frames, and scrubbing 0–1800 Ma would
  // otherwise hold every one of them on the GPU at once (~250 MB). Oldest
  // entry (never the one on screen) is disposed when the cache is full.
  private paleoTextures = new Map<string, THREE.Texture>()
  // Frames whose load failed this session (see setPaleoFrame).
  private failedFrames = new Set<string>()
  private static readonly PALEO_CACHE_MAX = 4
  // True while the explicit "no reconstruction" globe is on screen: the cloud
  // shell is switched off, because weather over an undefined surface reads as
  // data that does not exist.
  private noData = false
  // V2.0a: true while a baked paleo keyframe is the day texture. Clouds are
  // suppressed visually (the modern cloud shell hides the coastlines the
  // frame exists to show) - the user's stored cloud setting is untouched.
  private keyframeShown = false
  // V2.0a: the "no reconstruction" ages show an illustrative ocean world
  // instead of the modern continents. Only meaningful while the modern daymap
  // is the bound texture (see applyLandMask).
  private oceanWorld = false
  // Meshes are instance fields so the ambient rotation can spin them (M7).
  private earthMesh!: THREE.Mesh
  private cloudMesh!: THREE.Mesh
  // Ambient rotation state (M7).
  private ambientOn = false
  private userDragging = false
  private pageHidden = document.hidden
  // Timestamp of the last OrbitControls 'end' (see WHEEL_RESUME_DELAY).
  private controlsEndedAt = 0
  private lastFrameT = 0

  constructor(canvas: HTMLCanvasElement, textureUrl: string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300)
    this.camera.position.set(0, 0.6, 3.2)

    // Earth: 2:1 equirectangular texture on a unit sphere with a small
    // era shader (M2): day texture + lambert sun, Hadean lava emissive,
    // Snowball ice, fresnel atmosphere rim - all driven by Ma uniforms.
    this.dayMap = new THREE.TextureLoader().load(
      textureUrl,
      undefined,
      undefined,
      () => this.requestRender() // texture finished loading → draw it
    )
    this.dayMap.colorSpace = THREE.SRGBColorSpace
    this.dayMap.wrapS = THREE.RepeatWrapping // allows the lava-crack repeat sampling
    const earthGeo = new THREE.SphereGeometry(1, 64, 40)
    this.uniforms = {
      uDay: { value: this.dayMap },
      // Classic key-light direction (5, 2, 3), normalized.
      uSunDir: { value: new THREE.Vector3(5, 2, 3).normalize() },
      uLava: { value: 0 },
      uIce: { value: 0 },
      uAtmoColor: { value: new THREE.Color(0x4da3ff) },
      uAtmoStrength: { value: ATMO_STRENGTH },
      uNoData: { value: 0 },
      uLand: { value: 1 },
      uOcean: { value: new THREE.Color(...oceanColor(1)) },
      uSunIntensity: { value: 1 },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uLandTintW: { value: 0 },
      uLandTint: { value: new THREE.Color(...landTintColor(0)) },
      uSeaTint: { value: 0 },
      uEraDaymap: { value: 1 }
    }
    // The cloud layer shares the sun-direction uniform object.
    this.cloudUniforms = { uClouds: { value: 0 }, uSunDir: this.uniforms.uSunDir }
    const earthMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG
    })
    const earth = new THREE.Mesh(earthGeo, earthMat)
    this.earthMesh = earth
    this.scene.add(earth)

    // Clouds: transparent shell, rotated together with the surface by the
    // ambient spin (M7 sanctioned the continuous loop). Both the day texture
    // (wrapS RepeatWrapping) and the FBM cloud noise (integer frequencies,
    // domain-periodic) are seamless under a pure Y rotation. Gated by the era
    // weight in setEra and by setCloudsEnabled (settings toggle).
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: this.cloudUniforms,
      vertexShader: VERT,
      fragmentShader: CLOUD_FRAG,
      transparent: true,
      depthWrite: false
    })
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.015, 64, 40), cloudMat)
    this.cloudMesh = clouds
    this.scene.add(clouds)

    // Haze veil (V2.0b): a transparent shell outside the cloud layer, the
    // sky's volume rather than only the limb tint. Hidden entirely when the
    // weight is zero, so the modern path pays nothing for it. It does not
    // spin with the surface - it is sky, not geography.
    this.hazeUniforms = {
      uHaze: { value: 0 },
      uHazeColor: { value: new THREE.Color(...ATMO_PRE_GOE) },
      uSunDir: this.uniforms.uSunDir
    }
    const hazeMat = new THREE.ShaderMaterial({
      uniforms: this.hazeUniforms,
      vertexShader: VERT,
      fragmentShader: HAZE_FRAG,
      transparent: true,
      depthWrite: false
    })
    const haze = new THREE.Mesh(new THREE.SphereGeometry(1.035, 48, 32), hazeMat)
    haze.visible = false
    this.hazeMesh = haze
    this.scene.add(haze)

    // Starfield: ~1500 points on a large sphere around the globe.
    const starCount = 1500
    const positions = new Float32Array(starCount * 3)
    for (let i = 0; i < starCount; i++) {
      const r = 80 + Math.random() * 80
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      positions[i * 3 + 2] = r * Math.cos(phi)
    }
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const stars = new THREE.Points(
      starGeo,
      new THREE.PointsMaterial({ color: 0xffffff, size: 1.5, sizeAttenuation: false })
    )
    this.scene.add(stars)

    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = true
    this.controls.dampingFactor = 0.08
    this.controls.enablePan = false
    // Clamped zoom: no deep zoom into the surface.
    this.controls.minDistance = 1.4
    this.controls.maxDistance = 6
    this.controls.addEventListener('change', () => {
      this.requestRender()
      this.onPoseChange?.(this.getCameraPose())
    })
    // Interaction-aware rotation (M7): only manual orbit/zoom pauses the spin
    // and it resumes when the user releases. Timeline dragging and autoplay
    // never touch this - they only call setEra().
    // Wheel zoom dispatches start and end within the same event, so a short
    // cooldown after 'end' is what makes a scroll-zoom pause the spin.
    this.controls.addEventListener('start', () => {
      this.userDragging = true
    })
    this.controls.addEventListener('end', () => {
      this.userDragging = false
      this.controlsEndedAt = performance.now()
      this.requestRender() // resume the spin (or the damping tail)
    })

    // M7: the continuous loop runs only while the tab is visible.
    document.addEventListener('visibilitychange', this.onVisibilityChange)

    this.resizeObserver = new ResizeObserver(() => this.onResize())
    this.resizeObserver.observe(canvas.parentElement ?? canvas)
    this.onResize()
  }

  /**
   * Drive the era uniforms from the current age (Ma).
   * Weights are continuous in Ma (src/globe/era.ts), so changes are
   * always crossfades - never hard swaps.
   */
  setEra(ma: number): void {
    const st = eraState(ma)
    this.currentMa = ma
    this.uniforms.uLava.value = st.lava
    this.uniforms.uIce.value = st.ice
    const [r, g, b] = atmoColor(st.atmo)
    this.uniforms.uAtmoColor.value.setRGB(r, g, b)
    const [or, og, ob] = oceanColor(st.ocean)
    this.uniforms.uOcean.value.setRGB(or, og, ob)
    // V2.0b: the young Sun dims and warms the light (identity at modern
    // weights), the era tints ride the daymap surface, and the haze veil
    // combines the pre-GOE haze with the Hadean steam atmosphere.
    this.uniforms.uSunIntensity.value = SUN_MIN_INTENSITY + (1 - SUN_MIN_INTENSITY) * st.sun
    const [sr, sg, sb] = sunColor(st.sun)
    this.uniforms.uSunColor.value.setRGB(sr, sg, sb)
    this.uniforms.uLandTintW.value = st.landTint
    const [lr, lg, lb] = landTintColor(st.landGreen)
    this.uniforms.uLandTint.value.setRGB(lr, lg, lb)
    this.uniforms.uSeaTint.value = 1 - st.ocean
    const haze = Math.max(1 - st.atmo, st.steam)
    this.hazeUniforms.uHaze.value = haze
    const [hr, hg, hb] = hazeTint(st.steam, haze)
    this.hazeUniforms.uHazeColor.value.setRGB(hr, hg, hb)
    this.hazeMesh.visible = haze > 0.005
    this.cloudUniforms.uClouds.value =
      st.clouds * (this.cloudsEnabled && !this.noData && !this.keyframeShown ? 1 : 0)
    this.requestRender()
  }

  /**
   * Paleogeography keyframe (V2.0a: the "Ancient geography" setting).
   *
   * `url` swaps the day texture for a baked reconstruction (and suppresses the
   * cloud shell while it is on screen - visually only, `cloudsEnabled` keeps
   * the user's stored choice); `null` with `noData = true` renders the explicit
   * "no reconstruction" failure state; both null restores the modern daymap
   * (setting off) or the illustrative ocean world (a gap age, see
   * setOceanWorld).
   */
  setPaleoFrame(url: string | null, noData: boolean): void {
    if (url !== null) {
      const frameUrl = url
      if (this.failedFrames.has(frameUrl)) {
        // A frame known to be broken keeps the failure state instead of looping
        // fetch → fail → blank globe on every age sample in its span.
        this.setPaleoFrame(null, true)
        return
      }
      let tex = this.paleoTextures.get(frameUrl)
      if (tex === undefined) {
        const loaded = new THREE.TextureLoader().load(
          frameUrl,
          undefined,
          undefined,
          () => {
            // A texture that failed to load at runtime (a partial dist, a
            // truncated asset) is an asset failure, not a frame: drop it and
            // render the explicit no-reconstruction state, so the HUD never
            // credits a black sphere as "Reconstruction ~X Ma".
            this.paleoTextures.delete(frameUrl)
            this.failedFrames.add(frameUrl)
            loaded.dispose()
            if (this.uniforms.uDay.value === loaded) this.setPaleoFrame(null, true)
            else this.requestRender()
          }
        )
        tex = loaded
        tex.colorSpace = THREE.SRGBColorSpace
        tex.wrapS = THREE.RepeatWrapping
        this.paleoTextures.set(frameUrl, tex)
        if (this.paleoTextures.size > GlobeScene.PALEO_CACHE_MAX) {
          for (const [oldUrl, old] of this.paleoTextures) {
            if (oldUrl === frameUrl) continue // never evict the frame being shown
            this.paleoTextures.delete(oldUrl)
            old.dispose()
            break
          }
        }
      }
      this.noData = false
      this.keyframeShown = true
      this.uniforms.uDay.value = tex
      this.uniforms.uNoData.value = 0
      this.cloudUniforms.uClouds.value = 0 // immediate, before the next setEra
    } else {
      this.uniforms.uDay.value = this.dayMap
      this.uniforms.uNoData.value = noData ? 1 : 0
      this.noData = noData
      this.keyframeShown = false
      // noData keeps the immediate suppression (weather over an undefined
      // surface); an uncovered age (the ocean world) re-applies the era and
      // user cloud gating through the next setEra.
      if (noData) this.cloudUniforms.uClouds.value = 0
      else this.setEra(this.currentMa)
    }
    this.applyLandMask()
    this.requestRender()
  }

  /**
   * Show the illustrative ocean world instead of the modern continents
   * (V2.0a: an age the keyframe set cannot cover).
   */
  setOceanWorld(on: boolean): void {
    this.oceanWorld = on
    this.applyLandMask()
    this.requestRender()
  }

  /**
   * The land mask only ever applies while the modern daymap is the bound
   * texture: a baked keyframe is the authority at ages it covers, and the
   * asset-failure surface has its own state - masking either would erase the
   * thing the scene is trying to show.
   */
  private applyLandMask(): void {
    this.uniforms.uLand.value = landMaskFor({
      oceanWorld: this.oceanWorld,
      keyframeShown: this.keyframeShown,
      noData: this.noData
    })
    // V2.0b: the era tint (sea palette + land vegetation) is allowed only
    // while the modern daymap is the surface authority - never over a baked
    // keyframe, the ocean world or the failure surface.
    this.uniforms.uEraDaymap.value = !this.oceanWorld && !this.keyframeShown && !this.noData ? 1 : 0
  }

  /**
   * Turn the globe so `lon` faces the camera (used once when a paleo
   * keyframe first loads). Three.js SphereGeometry maps an equirectangular
   * u to phi = 2πu, so the longitude facing the default +z camera is 90°W;
   * the rotation that brings any other longitude to the front is
   * π/2 − 2π·((lon + 180)/360). Clouds rotate with the surface.
   */
  focusLongitude(lon: number): void {
    const u = (lon + 180) / 360
    const angle = Math.PI / 2 - 2 * Math.PI * u
    this.earthMesh.rotation.y = angle
    this.cloudMesh.rotation.y = angle
    this.requestRender()
  }

  /** Settings toggle: show or hide the cloud layer (era gating still applies). */
  setCloudsEnabled(on: boolean): void {
    this.cloudsEnabled = on
    this.setEra(this.currentMa)
  }

  /**
   * Ambient globe rotation (M7) - a user setting, independent of timeline
   * autoplay and of the selected age. Rotates the earth and cloud meshes,
   * never the camera: the camera pose (and with it the shareable ?cam= and
   * the URL sync callback) is untouched.
   */
  setAmbientRotation(on: boolean): void {
    this.ambientOn = on
    this.requestRender()
  }

  /** True while the spin should run: setting on, no interaction, tab visible. */
  private get spinning(): boolean {
    return (
      this.ambientOn &&
      !this.userDragging &&
      !this.pageHidden &&
      performance.now() - this.controlsEndedAt > WHEEL_RESUME_DELAY_MS
    )
  }

  /**
   * Visibility gate (M7): the continuous loop stops while the tab is hidden.
   * On the way back the loop is re-armed with the normal 30-frame tail - that
   * tail always outlives the 200 ms interaction cooldown, so a hide/show that
   * happens while the cooldown is still running can never strand the loop.
   */
  private onVisibilityChange = (): void => {
    if (this.disposed) return
    this.pageHidden = document.hidden
    if (this.pageHidden) {
      // Stop the loop outright; a damping tail would only burn frames in a
      // hidden tab (raf is throttled there anyway).
      if (this.raf !== null) {
        cancelAnimationFrame(this.raf)
        this.raf = null
      }
      this.frames = 0
      this.lastFrameT = 0
    } else {
      this.requestRender()
    }
  }

  /**
   * Camera pose for shareable URLs (M6). Pan is disabled so the target is
   * always the origin - the camera position alone is the full pose.
   */
  getCameraPose(): { x: number; y: number; z: number } {
    return {
      x: this.camera.position.x,
      y: this.camera.position.y,
      z: this.camera.position.z
    }
  }

  /** Restore a camera pose (from a shared URL), clamped to the zoom range. */
  setCameraPose(pose: { x: number; y: number; z: number }): void {
    const len = Math.hypot(pose.x, pose.y, pose.z)
    if (!Number.isFinite(len) || len <= 0) return
    const scale = Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, len)) / len
    this.camera.position.set(pose.x * scale, pose.y * scale, pose.z * scale)
    this.requestRender()
  }

  /** Set by the app (M6) to sync the shareable URL while the user orbits. */
  onPoseChange: ((pose: { x: number; y: number; z: number }) => void) | null = null

  /** Ask the scene to draw (one or a few frames). */
  requestRender(): void {
    if (this.disposed) return
    // Damping needs a short tail of frames after interaction.
    this.frames = Math.max(this.frames, 30)
    if (this.raf === null) this.raf = requestAnimationFrame((t) => this.pump(t))
  }

  /**
   * The single render loop (render-on-demand plus the one sanctioned
   * exception: the ambient spin keeps re-arming itself while it should run,
   * so there is never a second raf loop competing for the renderer).
   */
  private pump(t: number): void {
    this.raf = null
    if (this.disposed) return
    if (this.spinning) {
      const dt = this.lastFrameT === 0 ? 0 : Math.min((t - this.lastFrameT) / 1000, 0.1)
      const angle = AMBIENT_SPIN_DEG_PER_SEC * DEG * dt
      this.earthMesh.rotation.y += angle
      this.cloudMesh.rotation.y += angle * CLOUD_DRIFT_FACTOR
    }
    this.lastFrameT = this.spinning ? t : 0
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    if (this.frames > 0) this.frames--
    // Re-arm guard: controls.update() can dispatch 'change' → requestRender()
    // has already scheduled the next pump here; scheduling again would orphan
    // this.raf and permanently stack multiple pumps per frame (M7 review).
    if (this.raf === null && (this.frames > 0 || this.spinning)) {
      this.raf = requestAnimationFrame((t) => this.pump(t))
    }
  }

  private onResize(): void {
    const el = this.renderer.domElement.parentElement ?? this.renderer.domElement
    const w = el.clientWidth
    const h = el.clientHeight
    if (w === 0 || h === 0) return
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(w, h, false)
    this.requestRender()
  }

  dispose(): void {
    this.disposed = true
    if (this.raf !== null) cancelAnimationFrame(this.raf)
    document.removeEventListener('visibilitychange', this.onVisibilityChange)
    this.resizeObserver.disconnect()
    this.controls.dispose()
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose()
        const mat = obj.material as THREE.Material | THREE.Material[]
        ;(Array.isArray(mat) ? mat : [mat]).forEach((m) => {
          ;(m as THREE.MeshPhongMaterial).map?.dispose()
          m.dispose()
        })
      }
    })
    // The day map is only referenced through ShaderMaterial.uniforms (not
    // material.map), so the traverse above never freed it (M5 fix). Same for
    // the cached paleo keyframes (M8).
    this.dayMap.dispose()
    for (const tex of this.paleoTextures.values()) tex.dispose()
    this.paleoTextures.clear()
    this.renderer.dispose()
  }
}
