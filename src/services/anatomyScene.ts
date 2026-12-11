import { AmbientLight, Box3, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector2, Vector3, WebGLRenderer, SRGBColorSpace, ACESFilmicToneMapping, Scene, MOUSE, TOUCH, type Object3D } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { AnatomyLayer } from '../data/anatomyPacks'

export type AnatomyView = 'front' | 'back' | 'left' | 'right'
export type AnatomyTool = 'orbit' | 'pan' | 'select'
export interface AnatomySceneOptions {
  onSelect: (id: string) => void
  onHover: (id: string | null) => void
  onContextLost: () => void
  canvasLabel: string
  onViewChange: (view: AnatomyView | 'free') => void
}

export function disposeAnatomyObject(root: Object3D) {
  const materials = new Set<MeshStandardMaterial>()
  root.traverse(object => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    for (const material of Array.isArray(object.material) ? object.material : [object.material]) materials.add(material)
  })
  materials.forEach(material => { material.map?.dispose(); material.normalMap?.dispose(); material.dispose() })
}

/** Scene ownership is local to the viewer. Nothing is rendered while idle or hidden. */
export class AnatomyScene {
  private renderer: WebGLRenderer
  private scene = new Scene()
  private camera = new PerspectiveCamera(34, 1, .005, 40)
  private controls: OrbitControls
  private root = new Group()
  private raycaster = new Raycaster()
  private pointer = new Vector2()
  private bounds = new Box3()
  private meshes = new Map<string, Mesh[]>()
  private base = new MeshStandardMaterial({ color: '#d7cab2', roughness: .63, metalness: 0 })
  private muscleMaterial = new MeshStandardMaterial({ color:'#a7473e',roughness:.75,metalness:0 })
  private nervousMaterial = new MeshStandardMaterial({color:'#d5b87f',roughness:.7,metalness:0})
  private organMaterials = new Map<string,MeshStandardMaterial>()
  private partMaterial(layer:AnatomyLayer,id:string){
    if(layer==='skeleton')return this.base
    if(layer==='muscles')return this.muscleMaterial
    if(layer==='nervous')return this.nervousMaterial
    const colors:Record<string,string>={FMA7088:'#ba4b55',FMA7309:'#b998ab',FMA7310:'#b998ab',FMA7197:'#9a5144',FMA7198:'#d5ba81',FMA7202:'#689974',FMA7148:'#d29c91',FMA7200:'#ce9d91',FMA7201:'#b98879',FMA7204:'#af685b',FMA7205:'#af685b',FMA7196:'#926281',FMA15900:'#d1bca0'}
    const color=colors[id]??'#bf996e'
    if(!this.organMaterials.has(color))this.organMaterials.set(color,new MeshStandardMaterial({color,roughness:.72,metalness:0}))
    return this.organMaterials.get(color)!
  }
  private contextMaterial = new MeshStandardMaterial({ color:'#748596',roughness:.8,metalness:0 })
  private loadedLayers = new Set<AnatomyLayer>()
  private activeLayer: AnatomyLayer = 'skeleton'
  private skeletonContext = true
  private highlight = new MeshStandardMaterial({ color: '#66c9ee', emissive: '#176385', emissiveIntensity: .28, roughness: .5 })
  private resizeObserver: ResizeObserver
  private frame = 0
  private disposed = false
  private pointers = new Map<number, { x: number; y: number }>()
  private gesture = false
  private lastHover: string | null = null
  private selected: string | null = null
  private hidden = new Set<string>()
  private originalMaterials = new Set<MeshStandardMaterial>()
  private host: HTMLElement
  private options: AnatomySceneOptions
  private fittedBox: Box3 | null = null
  private tool: AnatomyTool = 'orbit'
  private transition: { start:number; fromPosition:Vector3; fromTarget:Vector3; position:Vector3; target:Vector3 } | null = null
  private reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.reduceMotion === 'true'

  constructor(host: HTMLElement, options: AnatomySceneOptions) {
    this.host = host; this.options = options
    // Opaque, explicitly cleared frames avoid stale transparent canvas layers in
    // Chromium/Electron compositing with a customised/translucent modal theme.
    // This Three.js version creates an alpha-enabled browser context internally
    // even with alpha:false. Supply our own genuinely opaque context instead.
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'low-power' })
    if (!context) throw Error('WebGL 2 is unavailable')
    this.renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: false })
    this.scene.background = new Color('#12212d')
    this.renderer.setClearColor('#12212d', 1)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    this.renderer.outputColorSpace = SRGBColorSpace
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.15
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', options.canvasLabel)
    canvas.dataset.anatomyCanvas = 'true'
    this.host.appendChild(canvas)
    this.camera.position.set(0, .1, 3)
    this.controls = new OrbitControls(this.camera, canvas)
    this.controls.enableDamping = !this.reducedMotion()
    this.controls.dampingFactor = .12
    this.controls.zoomSpeed = .8
    this.controls.rotateSpeed = .65
    this.controls.panSpeed = .65
    this.controls.minDistance = .035
    this.controls.maxDistance = 7
    this.controls.zoomToCursor = true
    this.controls.listenToKeyEvents(canvas)
    this.controls.addEventListener('change', this.invalidate)
    this.controls.addEventListener('start', this.freeCamera)
    this.scene.add(new AmbientLight(0xffffff, .45), new HemisphereLight(0xdceaff, 0x56606c, 2))
    const key = new DirectionalLight(0xfff3de, 3); key.position.set(-3, 4, 5)
    const rim = new DirectionalLight(0xadddff, 1.8); rim.position.set(3, 2, -3)
    this.scene.add(key, rim, this.root)
    canvas.addEventListener('pointerdown', this.pointerDown)
    canvas.addEventListener('pointerup', this.pointerUp)
    canvas.addEventListener('pointercancel', this.pointerCancel)
    canvas.addEventListener('pointermove', this.pointerMove)
    canvas.addEventListener('pointerleave', this.pointerLeave)
    canvas.addEventListener('dblclick', this.doubleClick)
    canvas.addEventListener('keydown', this.keyDown)
    canvas.addEventListener('webglcontextlost', this.contextLost)
    document.addEventListener('visibilitychange', this.visibilityChange)
    this.resizeObserver = new ResizeObserver(this.resize)
    this.resizeObserver.observe(host)
    this.resize()
  }

  async setModel(buffer: ArrayBuffer, expectedIds: ReadonlySet<string>) {
    return this.addModel(buffer,expectedIds,'skeleton')
  }

  async addModel(buffer:ArrayBuffer,expectedIds:ReadonlySet<string>,layer:AnatomyLayer) {
    if(this.loadedLayers.has(layer))return
    const gltf = await new GLTFLoader().parseAsync(buffer, '')
    if (this.disposed||this.loadedLayers.has(layer)) { disposeAnatomyObject(gltf.scene); return }
    const meshes = new Map<string, Mesh[]>()
    let invalid=false
    gltf.scene.traverse(object => {
      if (!(object instanceof Mesh)) return
      const id = String(object.userData.anatomyId ?? object.name)
      if (!expectedIds.has(id)||this.meshes.has(id)) {invalid=true;return}
      object.userData.anatomyLayer=layer
      const entries = meshes.get(id) ?? []; entries.push(object); meshes.set(id, entries)
    })
    if (invalid||meshes.size !== expectedIds.size) { disposeAnatomyObject(gltf.scene); throw Error('Anatomy model/catalog mismatch') }
    if(layer!=='skeleton'&&!this.loadedLayers.has('skeleton')){disposeAnatomyObject(gltf.scene);throw Error('Shared skeleton frame is required')}
    for(const [id,entries] of meshes)this.meshes.set(id,entries)
    this.root.add(gltf.scene)
    if(layer==='skeleton'){
      const center = new Box3().setFromObject(gltf.scene).getCenter(new Vector3())
      this.root.position.copy(center).negate()
      this.bounds.setFromObject(this.root)
    }
    this.root.updateMatrixWorld(true)
    gltf.scene.traverse(object => {
      if (!(object instanceof Mesh)) return
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) this.originalMaterials.add(material)
      object.material = this.partMaterial(layer,String(object.userData.anatomyId??object.name))
    })
    this.loadedLayers.add(layer)
    this.sync(this.selected, this.hidden)
    if(layer==='skeleton')this.view('front', false)
  }

  setLayer(layer:AnatomyLayer,skeletonContext:boolean) {
    this.activeLayer=layer;this.skeletonContext=skeletonContext
    this.lastHover=null;this.options.onHover(null)
    this.sync(this.selected,this.hidden)
  }

  sync(selected: string | null, hidden: ReadonlySet<string>) {
    this.selected = selected; this.hidden = new Set(hidden)
    for (const [id, meshes] of this.meshes) for (const mesh of meshes) {
      const layer=mesh.userData.anatomyLayer as AnatomyLayer,active=layer===this.activeLayer
      mesh.visible=active?!hidden.has(id):layer==='skeleton'&&this.skeletonContext
      mesh.material=active?(id===selected?this.highlight:this.partMaterial(layer,id)):this.contextMaterial
    }
    this.renderer.domElement.dataset.layer=this.activeLayer
    if(this.lastHover&&hidden.has(this.lastHover)){this.lastHover=null;this.options.onHover(null)}
    this.invalidate()
  }

  private frameBox(box: Box3, direction: Vector3, animate = true) {
    if (box.isEmpty()) return
    const center = box.getCenter(new Vector3())
    const verticalFov = this.camera.fov * Math.PI / 180
    // Fit projected corners, not a full-body sphere: the latter makes a tall
    // skeleton unnecessarily tiny on narrow screens.
    direction.normalize()
    const right = new Vector3().crossVectors(this.camera.up, direction).normalize()
    if (right.lengthSq()<.001) right.set(1,0,0)
    const up = new Vector3().crossVectors(direction,right).normalize()
    const tanV=Math.tan(verticalFov/2),tanH=tanV*this.camera.aspect
    let fit=.055
    for (const x of [box.min.x,box.max.x]) for (const y of [box.min.y,box.max.y]) for (const z of [box.min.z,box.max.z]) {
      const corner=new Vector3(x,y,z).sub(center),depth=corner.dot(direction)
      fit=Math.max(fit,Math.abs(corner.dot(right))/tanH+depth,Math.abs(corner.dot(up))/tanV+depth)
    }
    const distance=Math.min(6.5,fit*1.22)
    // Flush any orbit/pan inertia before a commanded camera position.
    const damping = this.controls.enableDamping
    this.controls.enableDamping = false; this.controls.update(); this.controls.enableDamping = damping
    this.moveCamera(center.clone().add(direction.normalize().multiplyScalar(distance)), center, animate)
    this.fittedBox = box.clone()
  }

  private moveCamera(position:Vector3, target:Vector3, animate=true) {
    if (animate && !this.reducedMotion()) {
      this.transition={start:performance.now(),fromPosition:this.camera.position.clone(),fromTarget:this.controls.target.clone(),position,target}
    } else {
      this.transition=null; this.camera.position.copy(position);this.controls.target.copy(target);this.controls.update()
    }
    this.renderer.domElement.dataset.cameraMoving=String(Boolean(this.transition))
    this.invalidate()
  }

  setTool(tool: AnatomyTool) {
    this.tool=tool
    this.controls.enableRotate=tool==='orbit'
    this.controls.enablePan=tool!=='select'
    this.controls.mouseButtons.LEFT=tool==='pan'?MOUSE.PAN:MOUSE.ROTATE
    this.controls.touches.ONE=tool==='pan'?TOUCH.PAN:TOUCH.ROTATE
    this.renderer.domElement.dataset.tool=tool
    this.renderer.domElement.style.cursor=tool==='select'?'crosshair':tool==='pan'?'move':'grab'
  }

  view(view: AnatomyView, animate = true) {
    this.options.onViewChange(view)
    const direction = { front: new Vector3(0, 0, 1), back: new Vector3(0, 0, -1), left: new Vector3(1, 0, 0), right: new Vector3(-1, 0, 0) }[view]
    this.frameBox(this.bounds, direction, animate)
  }

  focus(id: string) {
    this.focusParts([id])
  }

  focusParts(ids: readonly string[]) {
    const box = new Box3()
    ids.forEach(id => this.meshes.get(id)?.forEach(mesh => box.expandByObject(mesh)))
    if (box.isEmpty()) return
    this.frameBox(box, this.camera.position.clone().sub(this.controls.target))
  }

  zoom(factor: number) {
    this.fittedBox = null
    const target=this.transition?.target.clone()??this.controls.target.clone()
    const offset = (this.transition?.position.clone()??this.camera.position.clone()).sub(target)
    offset.setLength(Math.min(this.controls.maxDistance, Math.max(this.controls.minDistance, offset.length() * factor)))
    this.moveCamera(target.clone().add(offset),target)
  }

  private resize = () => {
    if (this.disposed) return
    const width=this.host.clientWidth, height=this.host.clientHeight
    if (width < 1 || height < 1) return
    this.camera.aspect = width / height; this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false); this.invalidate()
    if (this.fittedBox) this.frameBox(this.fittedBox, this.camera.position.clone().sub(this.controls.target), false)
  }
  private freeCamera = () => { this.transition=null; this.renderer.domElement.dataset.cameraMoving='false'; this.fittedBox = null; this.options.onViewChange('free') }
  private invalidate = () => {
    if (this.disposed || document.hidden || this.frame) return
    this.frame = requestAnimationFrame(now => {
      this.frame = 0
      if (this.disposed || document.hidden) return
      if (this.transition) {
        const motion=this.transition,t=Math.min(1,(now-motion.start)/240),ease=1-Math.pow(1-t,3)
        this.camera.position.lerpVectors(motion.fromPosition,motion.position,ease)
        this.controls.target.lerpVectors(motion.fromTarget,motion.target,ease)
        if(t===1){this.transition=null;this.renderer.domElement.dataset.cameraMoving='false'}
      }
      const changed = this.controls.update()
      this.renderer.clear(true,true,true)
      this.renderer.render(this.scene, this.camera)
      if (changed || this.transition) this.invalidate()
    })
  }
  private visibilityChange = () => { if (document.hidden) { cancelAnimationFrame(this.frame); this.frame = 0 } else this.invalidate() }
  private hit(event: PointerEvent | MouseEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, -(event.clientY - rect.top) / rect.height * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const visible = [...this.meshes.values()].flat().filter(mesh => mesh.visible&&mesh.userData.anatomyLayer===this.activeLayer)
    const hit = this.raycaster.intersectObjects(visible, false)[0]?.object
    return hit ? String(hit.userData.anatomyId ?? hit.name) : null
  }
  private pointerDown = (event: PointerEvent) => { this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (this.pointers.size > 1) this.gesture = true }
  private pointerUp = (event: PointerEvent) => {
    const start = this.pointers.get(event.pointerId)
    if (event.button === 0 && start && !this.gesture && Math.hypot(event.clientX - start.x, event.clientY - start.y) < 5) { const id = this.hit(event); if (id) this.options.onSelect(id) }
    this.pointers.delete(event.pointerId); if (!this.pointers.size) this.gesture = false
  }
  private pointerCancel = (event: PointerEvent) => { this.pointers.delete(event.pointerId); if (!this.pointers.size) this.gesture = false }
  private pointerMove = (event: PointerEvent) => {
    const start = this.pointers.get(event.pointerId)
    if (start && Math.hypot(event.clientX-start.x, event.clientY-start.y) >= 5) this.gesture = true
    if (event.buttons) return
    const id = this.hit(event); if (id !== this.lastHover) { this.lastHover = id; this.options.onHover(id) }; this.renderer.domElement.style.cursor = this.tool==='pan'?'move':id?'pointer':this.tool==='select'?'crosshair':'grab'
  }
  private pointerLeave = () => { this.lastHover = null; this.options.onHover(null) }
  private doubleClick = (event: MouseEvent) => { const id = this.hit(event); if (id) this.focus(id) }
  private keyDown = (event: KeyboardEvent) => {
    if (event.key === '+' || event.key === '=') { event.preventDefault(); this.zoom(.84) }
    if (event.key === '-') { event.preventDefault(); this.zoom(1.19) }
    if (event.key === 'Home') { event.preventDefault(); this.view('front') }
  }
  private contextLost = (event: Event) => { event.preventDefault(); this.options.onContextLost() }

  dispose() {
    if (this.disposed) return
    this.disposed = true; cancelAnimationFrame(this.frame); this.frame = 0
    this.transition=null
    this.resizeObserver.disconnect(); document.removeEventListener('visibilitychange', this.visibilityChange)
    const canvas = this.renderer.domElement
    canvas.removeEventListener('pointerdown', this.pointerDown); canvas.removeEventListener('pointerup', this.pointerUp)
    canvas.removeEventListener('pointercancel', this.pointerCancel); canvas.removeEventListener('pointermove', this.pointerMove)
    canvas.removeEventListener('pointerleave', this.pointerLeave); canvas.removeEventListener('dblclick', this.doubleClick)
    canvas.removeEventListener('keydown', this.keyDown); canvas.removeEventListener('webglcontextlost', this.contextLost)
    this.controls.removeEventListener('change', this.invalidate); this.controls.dispose()
    this.controls.removeEventListener('start', this.freeCamera)
    disposeAnatomyObject(this.root); this.originalMaterials.forEach(material => material.dispose())
    this.base.dispose(); this.muscleMaterial.dispose();this.nervousMaterial.dispose();this.organMaterials.forEach(material=>material.dispose());this.organMaterials.clear();this.contextMaterial.dispose();this.loadedLayers.clear();this.highlight.dispose(); this.meshes.clear(); this.pointers.clear()
    this.renderer.dispose(); this.renderer.forceContextLoss(); canvas.remove()
  }
}
