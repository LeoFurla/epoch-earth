/**
 * Globe scene (M1): one textured sphere + starfield + OrbitControls
 * (pan/orbit, clamped zoom, no deep zoom). Plain Three.js.
 *
 * Rendering policy: render on demand — only draw while controls move
 * (including damping tail), while time plays, or after a resize.
 * devicePixelRatio capped at 2.
 */

import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { eraState, atmoColor, ATMO_STRENGTH } from './era'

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
// wrapped with mod, so the noise is domain-periodic — seamless at the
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

const FRAG = /* glsl */ `
  uniform sampler2D uDay;
  uniform vec3 uSunDir;
  uniform float uLava;
  uniform float uIce;
  uniform vec3 uAtmoColor;
  uniform float uAtmoStrength;
  varying vec3 vNormal;
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float lambert = max(dot(N, uSunDir), 0.0);

    vec3 day = texture2D(uDay, vUv).rgb;

    // Modern day surface.
    vec3 surf = day * (0.16 + 0.84 * lambert);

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

    // Snowball: white ice coverage.
    surf = mix(surf, vec3(0.91, 0.95, 1.0) * (0.28 + 0.72 * lambert), uIce);

    // Ocean specular: Blue Marble ocean reads as dark blue-dominant
    // pixels (b clearly above r); land, deserts and ice do not.
    float ocean = smoothstep(0.08, 0.2, (day.b - day.r) - 0.05) * (1.0 - uLava);
    vec3 H = normalize(V + uSunDir);
    float spec = pow(max(dot(N, H), 0.0), 48.0) * ocean * 0.6;

    // Fresnel atmosphere rim, era-tinted.
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 col = surf + spec + uAtmoColor * fres * uAtmoStrength;

    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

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
  private dayMap: THREE.Texture

  constructor(canvas: HTMLCanvasElement, textureUrl: string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300)
    this.camera.position.set(0, 0.6, 3.2)

    // Earth: 2:1 equirectangular texture on a unit sphere with a small
    // era shader (M2): day texture + lambert sun, Hadean lava emissive,
    // Snowball ice, fresnel atmosphere rim — all driven by Ma uniforms.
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
      uAtmoStrength: { value: ATMO_STRENGTH }
    }
    // The cloud layer shares the sun-direction uniform object.
    this.cloudUniforms = { uClouds: { value: 0 }, uSunDir: this.uniforms.uSunDir }
    const earthMat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERT,
      fragmentShader: FRAG
    })
    const earth = new THREE.Mesh(earthGeo, earthMat)
    this.scene.add(earth)

    // Clouds: transparent shell, static (rotating would force continuous
    // rendering and break the render-on-demand policy). Gated by the era
    // weight in setEra and by setCloudsEnabled (HUD toggle).
    const cloudMat = new THREE.ShaderMaterial({
      uniforms: this.cloudUniforms,
      vertexShader: VERT,
      fragmentShader: CLOUD_FRAG,
      transparent: true,
      depthWrite: false
    })
    const clouds = new THREE.Mesh(new THREE.SphereGeometry(1.015, 64, 40), cloudMat)
    this.scene.add(clouds)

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

    this.resizeObserver = new ResizeObserver(() => this.onResize())
    this.resizeObserver.observe(canvas.parentElement ?? canvas)
    this.onResize()
  }

  /**
   * Drive the era uniforms from the current age (Ma).
   * Weights are continuous in Ma (src/globe/era.ts), so changes are
   * always crossfades — never hard swaps.
   */
  setEra(ma: number): void {
    const st = eraState(ma)
    this.currentMa = ma
    this.uniforms.uLava.value = st.lava
    this.uniforms.uIce.value = st.ice
    const [r, g, b] = atmoColor(st.atmo)
    this.uniforms.uAtmoColor.value.setRGB(r, g, b)
    this.cloudUniforms.uClouds.value = st.clouds * (this.cloudsEnabled ? 1 : 0)
    this.requestRender()
  }

  /** HUD toggle: show or hide the cloud layer (era gating still applies). */
  setCloudsEnabled(on: boolean): void {
    this.cloudsEnabled = on
    this.setEra(this.currentMa)
  }

  /**
   * Camera pose for shareable URLs (M6). Pan is disabled so the target is
   * always the origin — the camera position alone is the full pose.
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
    if (this.raf === null) this.raf = requestAnimationFrame(() => this.pump())
  }

  private pump(): void {
    this.raf = null
    if (this.disposed) return
    this.controls.update()
    this.renderer.render(this.scene, this.camera)
    if (this.frames > 0) {
      this.frames--
      this.raf = requestAnimationFrame(() => this.pump())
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
    // material.map), so the traverse above never freed it (M5 fix).
    this.dayMap.dispose()
    this.renderer.dispose()
  }
}
