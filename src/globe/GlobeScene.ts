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

export class GlobeScene {
  private renderer: THREE.WebGLRenderer
  private scene: THREE.Scene
  private camera: THREE.PerspectiveCamera
  private controls: OrbitControls
  private resizeObserver: ResizeObserver
  private frames = 0
  private raf: number | null = null
  private disposed = false

  constructor(canvas: HTMLCanvasElement, textureUrl: string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))

    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 300)
    this.camera.position.set(0, 0.6, 3.2)

    // Sun-like key light + soft fill.
    const sun = new THREE.DirectionalLight(0xffffff, 2.2)
    sun.position.set(5, 2, 3)
    this.scene.add(sun)
    this.scene.add(new THREE.AmbientLight(0x8899bb, 0.35))

    // Earth: 2:1 equirectangular texture on a unit sphere.
    const texture = new THREE.TextureLoader().load(
      textureUrl,
      undefined,
      undefined,
      () => this.requestRender() // texture finished loading → draw it
    )
    texture.colorSpace = THREE.SRGBColorSpace
    const earthGeo = new THREE.SphereGeometry(1, 64, 40)
    const earthMat = new THREE.MeshPhongMaterial({
      map: texture,
      specular: new THREE.Color(0x223344),
      shininess: 14
    })
    const earth = new THREE.Mesh(earthGeo, earthMat)
    this.scene.add(earth)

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
    this.controls.addEventListener('change', () => this.requestRender())

    this.resizeObserver = new ResizeObserver(() => this.onResize())
    this.resizeObserver.observe(canvas.parentElement ?? canvas)
    this.onResize()
  }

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
          const mm = m as THREE.MeshPhongMaterial
          mm.map?.dispose()
          m.dispose()
        })
      }
    })
    this.renderer.dispose()
  }
}
