import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { useStore } from './store';
import type { Asset, Comp, GNode } from './types';
import { Body, PhysicsWorld } from './physics';
import { GameObjectAPI, Input, NovaBehaviour, Time, TransformAPI, compileScript, setHost, setLogSink } from './scripting';
import type { Host } from './scripting';

const D2R = Math.PI / 180;

const isVisibleTree = (o: THREE.Object3D | null) => {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
};

/* ------------------------------------------------------------------ */
/* Particles                                                           */
/* ------------------------------------------------------------------ */
class PSys {
  geo = new THREE.BufferGeometry();
  pts: THREE.Points;
  n = 0;
  acc = 0;
  pos: Float32Array;
  col: Float32Array;
  vel: Float32Array;
  age: Float32Array;
  life: Float32Array;
  constructor(public max: number) {
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.age = new Float32Array(max);
    this.life = new Float32Array(max);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.geo.setDrawRange(0, 0);
    this.pts = new THREE.Points(
      this.geo,
      new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
    );
    this.pts.frustumCulled = false;
  }
  private c0 = new THREE.Color();
  private c1 = new THREE.Color();
  private d = new THREE.Vector3();
  update(dt: number, wp: THREE.Vector3, wq: THREE.Quaternion, p: Record<string, any>, active: boolean) {
    this.pts.visible = active;
    if (!active) return;
    dt = Math.min(dt, 0.1);
    (this.pts.material as THREE.PointsMaterial).size = p.size;
    this.c0.set(p.startColor);
    this.c1.set(p.endColor);
    this.acc += p.rate * dt;
    while (this.acc >= 1) {
      this.acc -= 1;
      if (this.n >= this.max) continue;
      const i = this.n++;
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * p.spread * D2R;
      this.d.set(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th)).applyQuaternion(wq);
      const sp = p.speed * (0.7 + Math.random() * 0.6);
      this.pos.set([wp.x, wp.y, wp.z], i * 3);
      this.vel.set([this.d.x * sp, this.d.y * sp, this.d.z * sp], i * 3);
      this.age[i] = 0;
      this.life[i] = p.lifetime * (0.8 + Math.random() * 0.4);
    }
    for (let i = 0; i < this.n; ) {
      this.age[i] += dt;
      if (this.age[i] >= this.life[i]) {
        const l = --this.n;
        if (i !== l) {
          this.pos.copyWithin(i * 3, l * 3, l * 3 + 3);
          this.vel.copyWithin(i * 3, l * 3, l * 3 + 3);
          this.col.copyWithin(i * 3, l * 3, l * 3 + 3);
          this.age[i] = this.age[l];
          this.life[i] = this.life[l];
        }
        continue;
      }
      const j = i * 3;
      this.vel[j + 1] += p.gravity * dt;
      this.pos[j] += this.vel[j] * dt;
      this.pos[j + 1] += this.vel[j + 1] * dt;
      this.pos[j + 2] += this.vel[j + 2] * dt;
      const t = this.age[i] / this.life[i];
      const f = 1 - t;
      this.col[j] = (this.c0.r + (this.c1.r - this.c0.r) * t) * f;
      this.col[j + 1] = (this.c0.g + (this.c1.g - this.c0.g) * t) * f;
      this.col[j + 2] = (this.c0.b + (this.c1.b - this.c0.b) * t) * f;
      i++;
    }
    this.geo.setDrawRange(0, this.n);
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
  }
  dispose() {
    this.geo.dispose();
    (this.pts.material as THREE.Material).dispose();
  }
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */
interface Rec {
  id: string;
  obj: THREE.Group;
  mesh?: THREE.Object3D;
  meshKey?: string;
  mat?: THREE.MeshStandardMaterial;
  mapId?: string;
  wf?: boolean;
  light?: THREE.Light;
  lightKey?: string;
  target?: THREE.Object3D;
  cam?: THREE.PerspectiveCamera | THREE.OrthographicCamera;
  camKey?: string;
  icon?: THREE.Object3D;
  iconKey?: string;
  ps?: PSys;
  psProps?: Record<string, any>;
  audio?: THREE.Audio<any>;
}

interface Beh {
  inst: NovaBehaviour;
  id: string;
  cls: string;
  started: boolean;
  failed: boolean;
}

export interface Stats {
  fps: number;
  ms: number;
  scriptMs: number;
  physicsMs: number;
  renderMs: number;
  calls: number;
  tris: number;
  geoms: number;
  textures: number;
  objects: number;
  bodies: number;
  scripts: number;
  particles: number;
  heapMB: number;
}

const ICON_COLOR = 0xffd54a;

export class Engine {
  canvas!: HTMLCanvasElement;
  renderer!: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  root = new THREE.Group();
  persp = new THREE.PerspectiveCamera(55, 1, 0.05, 1000);
  ortho = new THREE.OrthographicCamera(-5, 5, 5, -5, -500, 1000);
  cam: THREE.PerspectiveCamera | THREE.OrthographicCamera = this.persp;
  orthoSize = 8;
  orbit!: OrbitControls;
  tc!: TransformControls;
  helperGroup = new THREE.Group();
  grid!: THREE.GridHelper;
  axisScene = new THREE.Scene();
  axisCam = new THREE.OrthographicCamera(-1.5, 1.5, 1.5, -1.5, 0.1, 10);
  recs = new Map<string, Rec>();
  boxes: THREE.BoxHelper[] = [];
  geoms = new Map<string, THREE.BufferGeometry>();
  textures = new Map<string, THREE.Texture>();
  models = new Map<string, Promise<THREE.Object3D>>();
  raycaster = new THREE.Raycaster();
  player = false;
  playing = false;
  paused = false;
  stepOnce = false;
  needSync = true;
  stats: Stats = { fps: 0, ms: 0, scriptMs: 0, physicsMs: 0, renderMs: 0, calls: 0, tris: 0, geoms: 0, textures: 0, objects: 0, bodies: 0, scripts: 0, particles: 0, heapMB: 0 };
  history: number[] = [];

  private raf = 0;
  private last = 0;
  private acc = 0;
  private fpsAcc = 0;
  private fpsN = 0;
  private envShadows: boolean | null = null;
  private tcNode: string | null = null;
  private prev: any = {};
  private behs: Beh[] = [];
  private anims: { rec: Rec; preset: string; speed: number; amp: number; pos: THREE.Vector3; rot: THREE.Euler; scale: THREE.Vector3 }[] = [];
  private physics: PhysicsWorld | null = null;
  private listener: THREE.AudioListener | null = null;
  private wantsLock = false;
  private unsub: (() => void) | null = null;
  private ro: ResizeObserver | null = null;
  private pmrem!: THREE.PMREMGenerator;
  private down = { x: 0, y: 0, gizmo: false, on: false };
  private pointerHandlers: [string, any][] = [];
  gameCamRec: Rec | null = null;
  time = 0;

  /* ------------------------------ lifecycle ------------------------------ */
  attach(canvas: HTMLCanvasElement, opts: { player?: boolean } = {}) {
    if (this.canvas === canvas) return;
    this.dispose();
    this.canvas = canvas;
    this.player = !!opts.player;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    this.renderer.autoClear = false;

    this.pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.add(this.root);

    this.persp.position.set(8, 7, 11);
    this.ortho.position.copy(this.persp.position);
    this.orbit = new OrbitControls(this.persp, canvas);
    this.orbit.enableDamping = true;
    this.orbit.dampingFactor = 0.12;
    this.orbit.target.set(0, 1, 0);
    this.orbit.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    this.orbit.update();

    this.tc = new TransformControls(this.persp, canvas);
    this.tc.size = 0.8;
    this.tc.addEventListener('dragging-changed', (e: any) => {
      this.orbit.enabled = !e.value;
      if (e.value) useStore.getState().pushHistory('gizmo' + Date.now());
    });
    this.tc.addEventListener('objectChange', () => {
      const id = this.tcNode;
      const o = id ? this.recs.get(id)?.obj : null;
      if (!id || !o) return;
      const r = (v: number) => Math.round(v * 10000) / 10000;
      useStore.getState().updateNode(id, {
        position: [r(o.position.x), r(o.position.y), r(o.position.z)],
        rotation: [r(o.rotation.x / D2R), r(o.rotation.y / D2R), r(o.rotation.z / D2R)],
        scale: [r(o.scale.x), r(o.scale.y), r(o.scale.z)],
      });
    });
    this.helperGroup.add(this.tc.getHelper());
    this.scene.add(this.helperGroup);

    // grid + axes
    this.grid = new THREE.GridHelper(100, 100, 0x5a6678, 0x333b48);
    (this.grid.material as THREE.Material).transparent = true;
    (this.grid.material as THREE.Material).opacity = 0.55;
    this.helperGroup.add(this.grid);
    const axisLine = (a: THREE.Vector3, b: THREE.Vector3, c: number) => {
      const g = new THREE.BufferGeometry().setFromPoints([a, b]);
      return new THREE.Line(g, new THREE.LineBasicMaterial({ color: c }));
    };
    this.helperGroup.add(axisLine(new THREE.Vector3(-50, 0.002, 0), new THREE.Vector3(50, 0.002, 0), 0xc0392b));
    this.helperGroup.add(axisLine(new THREE.Vector3(0, 0.002, -50), new THREE.Vector3(0, 0.002, 50), 0x2e6fd8));

    // axis widget
    const mk = (dir: THREE.Vector3, c: number) => {
      const g = new THREE.Group();
      g.add(axisLine(new THREE.Vector3(), dir.clone().multiplyScalar(1), c));
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), new THREE.MeshBasicMaterial({ color: c }));
      s.position.copy(dir);
      g.add(s);
      return g;
    };
    this.axisScene.add(mk(new THREE.Vector3(1, 0, 0), 0xff4d4d), mk(new THREE.Vector3(0, 1, 0), 0x4dff6a), mk(new THREE.Vector3(0, 0, 1), 0x4d8dff));

    // events
    const on = (ev: string, fn: any) => {
      canvas.addEventListener(ev, fn);
      this.pointerHandlers.push([ev, fn]);
    };
    on('pointerdown', (e: PointerEvent) => {
      this.down = { x: e.clientX, y: e.clientY, gizmo: !!this.tc.axis, on: true };
      const st = useStore.getState();
      if (this.playing && (this.player || st.view === 'game') && this.wantsLock && !Input.isPointerLocked) canvas.requestPointerLock?.();
    });
    on('pointerup', (e: PointerEvent) => {
      if (!this.down.on) return;
      this.down.on = false;
      if (this.player || this.down.gizmo) return;
      if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 4) return;
      if (e.button !== 0) return;
      const st = useStore.getState();
      if (st.view !== 'scene') return;
      const id = this.pickAt(e.clientX, e.clientY);
      if (id) st.select(id, e.ctrlKey || e.shiftKey || e.metaKey);
      else if (!(e.ctrlKey || e.shiftKey || e.metaKey)) st.select(null);
    });

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas);
    this.resize();

    setLogSink((l, m, s) => useStore.getState().log(l, m, s));
    this.unsub = useStore.subscribe((s) => {
      const p = this.prev;
      if (p.nodes !== s.nodes || p.assets !== s.assets || p.env !== s.env || p.selection !== s.selection || p.rootIds !== s.rootIds) {
        this.needSync = true;
      }
      this.prev = { nodes: s.nodes, assets: s.assets, env: s.env, selection: s.selection, rootIds: s.rootIds };
    });
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.unsub?.();
    this.ro?.disconnect();
    if (this.canvas) this.pointerHandlers.forEach(([ev, fn]) => this.canvas.removeEventListener(ev, fn));
    this.pointerHandlers = [];
    this.orbit?.dispose();
    this.tc?.dispose();
    this.recs.forEach((r) => this.disposeRec(r));
    this.recs.clear();
    this.renderer?.dispose();
    this.canvas = undefined as any;
  }

  resize() {
    const w = Math.max(1, this.canvas.clientWidth), h = Math.max(1, this.canvas.clientHeight);
    this.renderer.setSize(w, h, false);
    this.updateCamAspect(this.persp, w / h);
    this.updateCamAspect(this.ortho, w / h);
  }
  private updateCamAspect(c: THREE.PerspectiveCamera | THREE.OrthographicCamera, aspect: number, size = this.orthoSize) {
    if ((c as THREE.PerspectiveCamera).isPerspectiveCamera) {
      (c as THREE.PerspectiveCamera).aspect = aspect;
    } else {
      const o = c as THREE.OrthographicCamera;
      o.left = -size * aspect;
      o.right = size * aspect;
      o.top = size;
      o.bottom = -size;
    }
    c.updateProjectionMatrix();
  }

  /* ------------------------------ editor camera ------------------------------ */
  setProjection(p: 'persp' | 'ortho') {
    const to = p === 'ortho' ? this.ortho : this.persp;
    if (to === this.cam) return;
    const from = this.cam;
    const t = this.orbit.target;
    const dir = from.position.clone().sub(t);
    if (p === 'ortho') {
      this.orthoSize = Math.max(0.5, dir.length() * Math.tan((this.persp.fov * D2R) / 2));
      this.ortho.zoom = 1;
    } else {
      const d = this.orthoSize / this.ortho.zoom / Math.tan((this.persp.fov * D2R) / 2);
      dir.setLength(d);
    }
    to.position.copy(t).add(dir);
    to.quaternion.copy(from.quaternion);
    this.cam = to;
    this.orbit.object = to;
    this.tc.camera = to;
    this.resize();
    this.orbit.update();
  }

  focusSelection() {
    const sel = useStore.getState().selection;
    const box = new THREE.Box3();
    for (const id of sel) {
      const r = this.recs.get(id);
      if (r) box.expandByObject(r.obj);
    }
    if (box.isEmpty()) {
      const r = sel.length ? this.recs.get(sel[0]) : null;
      if (!r) return;
      box.setFromCenterAndSize(r.obj.getWorldPosition(new THREE.Vector3()), new THREE.Vector3(1, 1, 1));
    }
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length() || 1;
    const dir = this.cam.position.clone().sub(this.orbit.target).normalize();
    this.orbit.target.copy(c);
    if (this.cam === this.persp) this.cam.position.copy(c).addScaledVector(dir, Math.max(3, size * 1.6));
    else {
      this.cam.position.copy(c).addScaledVector(dir, 20);
      this.orthoSize = Math.max(1, size * 0.7);
      this.ortho.zoom = 1;
      this.resize();
    }
    this.orbit.update();
  }

  resetCamera() {
    this.orbit.target.set(0, 1, 0);
    this.cam.position.set(8, 7, 11);
    this.orbit.update();
  }

  pickAt(cx: number, cy: number): string | null {
    const r = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.cam);
    const hits = this.raycaster.intersectObject(this.root, true);
    for (const h of hits) {
      if (!isVisibleTree(h.object)) continue;
      if (h.object.userData.icon && !this.helpersVisible()) continue;
      let o: THREE.Object3D | null = h.object;
      while (o && !o.userData.nodeId) o = o.parent;
      if (o) return o.userData.nodeId;
    }
    return null;
  }

  private helpersVisible() {
    return !this.player && useStore.getState().view === 'scene';
  }

  /* ------------------------------ geometry / assets ------------------------------ */
  private geom(shape: string): THREE.BufferGeometry {
    let g = this.geoms.get(shape);
    if (g) return g;
    switch (shape) {
      case 'sphere': g = new THREE.SphereGeometry(0.5, 40, 24); break;
      case 'capsule': g = new THREE.CapsuleGeometry(0.25, 0.5, 8, 24); break;
      case 'cylinder': g = new THREE.CylinderGeometry(0.5, 0.5, 1, 40); break;
      case 'cone': g = new THREE.ConeGeometry(0.5, 1, 40); break;
      case 'torus': g = new THREE.TorusGeometry(0.35, 0.12, 20, 48); break;
      case 'plane': g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); break;
      default: g = new THREE.BoxGeometry(1, 1, 1);
    }
    this.geoms.set(shape, g);
    return g;
  }

  private tex(id: string, assets: Asset[]): THREE.Texture | undefined {
    if (!id) return undefined;
    const t = this.textures.get(id);
    if (t) return t;
    const a = assets.find((x) => x.id === id);
    if (!a?.data) return undefined;
    const tx = new THREE.TextureLoader().load(a.data, () => (this.needSync = true));
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    this.textures.set(id, tx);
    return tx;
  }

  private loadModel(a: Asset): Promise<THREE.Object3D> {
    let p = this.models.get(a.id);
    if (p) return p;
    p = (async () => {
      const res = await fetch(a.data);
      let obj: THREE.Object3D;
      if (a.ext === 'obj') obj = new OBJLoader().parse(await res.text());
      else {
        const buf = await res.arrayBuffer();
        obj = await new Promise<THREE.Object3D>((ok, bad) => new GLTFLoader().parse(buf, '', (g) => ok(g.scene), bad));
      }
      // normalise to a unit-sized, centred model
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const c = box.getCenter(new THREE.Vector3());
      const wrap = new THREE.Group();
      obj.position.sub(c);
      wrap.add(obj);
      wrap.scale.setScalar(1 / (Math.max(size.x, size.y, size.z) || 1));
      return wrap;
    })();
    p.catch((e) => {
      useStore.getState().log('error', `Failed to load model "${a.name}": ${e?.message || e}`);
    });
    this.models.set(a.id, p);
    return p;
  }

  /* ------------------------------ scene sync ------------------------------ */
  sync() {
    this.needSync = false;
    const s = useStore.getState();
    this.applyEnv(s.env);
    for (const [id, rec] of this.recs) {
      if (!s.nodes[id]) {
        this.disposeRec(rec);
        this.recs.delete(id);
      }
    }
    for (const id in s.nodes) {
      if (!this.recs.has(id)) {
        const g = new THREE.Group();
        g.rotation.order = 'YXZ';
        g.userData.nodeId = id;
        this.recs.set(id, { id, obj: g });
        this.root.add(g);
      }
    }
    for (const id in s.nodes) {
      const n = s.nodes[id];
      const rec = this.recs.get(id)!;
      const want = n.parent ? this.recs.get(n.parent)?.obj ?? this.root : this.root;
      if (rec.obj.parent !== want) want.add(rec.obj);
      rec.obj.name = n.name;
      rec.obj.position.set(...n.position);
      rec.obj.rotation.set(n.rotation[0] * D2R, n.rotation[1] * D2R, n.rotation[2] * D2R);
      rec.obj.scale.set(...n.scale);
      rec.obj.visible = n.active;
      this.applyComps(rec, n, s.assets);
    }
    this.applySelection();
    this.applyShading();
  }

  private applyEnv(env: ReturnType<typeof useStore.getState>['env']) {
    this.scene.background = new THREE.Color(env.background);
    this.scene.fog = env.fog ? new THREE.FogExp2(env.fogColor, env.fogDensity) : null;
    this.scene.environmentIntensity = env.ambient;
    this.renderer.toneMappingExposure = env.exposure;
    if (this.envShadows !== env.shadows) {
      this.envShadows = env.shadows;
      this.renderer.shadowMap.enabled = env.shadows;
      this.scene.traverse((o: any) => {
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: THREE.Material) => (m.needsUpdate = true));
      });
    }
  }

  private comp(n: GNode, type: string): Comp | undefined {
    return n.comps.find((c) => c.type === type && c.enabled);
  }

  private applyComps(rec: Rec, n: GNode, assets: Asset[]) {
    this.applyMesh(rec, this.comp(n, 'MeshRenderer'), assets);
    this.applyLight(rec, this.comp(n, 'Light'));
    this.applyCamera(rec, this.comp(n, 'Camera'));
    this.applyIcon(rec, n);
    this.applyParticles(rec, this.comp(n, 'ParticleSystem'));
  }

  private applyMesh(rec: Rec, c: Comp | undefined, assets: Asset[]) {
    if (!c) {
      if (rec.mesh) {
        rec.obj.remove(rec.mesh);
        rec.mesh = undefined;
        rec.meshKey = undefined;
      }
      return;
    }
    const p = c.props;
    const key = p.shape === 'model' ? 'model:' + p.modelId : p.shape;
    if (!rec.mat) rec.mat = new THREE.MeshStandardMaterial();
    if (rec.meshKey !== key) {
      if (rec.mesh) rec.obj.remove(rec.mesh);
      rec.meshKey = key;
      if (p.shape === 'model') {
        const holder = new THREE.Group();
        rec.mesh = holder;
        rec.obj.add(holder);
        const a = assets.find((x) => x.id === p.modelId);
        if (a) {
          this.loadModel(a)
            .then((m) => {
              if (rec.meshKey !== key) return;
              holder.add(m.clone(true));
              this.applyShading();
              this.needSync = true;
            })
            .catch(() => {});
        }
      } else {
        const m = new THREE.Mesh(this.geom(p.shape), rec.mat);
        rec.mesh = m;
        rec.obj.add(m);
      }
    }
    const asset = p.materialId ? assets.find((a) => a.id === p.materialId && a.type === 'material') : undefined;
    const mp = asset ? asset.data : p;
    const mat = rec.mat;
    mat.color.set(mp.color);
    mat.metalness = mp.metallic;
    mat.roughness = mp.roughness;
    mat.emissive.set(mp.emissive);
    mat.emissiveIntensity = mp.emissiveIntensity;
    mat.opacity = mp.opacity;
    const transparent = mp.opacity < 1;
    if (mat.transparent !== transparent) mat.needsUpdate = true;
    mat.transparent = transparent;
    mat.side = p.shape === 'plane' ? THREE.DoubleSide : THREE.FrontSide;
    const tex = this.tex(mp.mapId, assets) ?? null;
    if (mat.map !== tex) {
      mat.map = tex;
      mat.needsUpdate = true;
    }
    rec.wf = !!p.wireframe;
    rec.mesh!.traverse((o: any) => {
      if (o.isMesh) {
        o.castShadow = !!p.castShadow;
        o.receiveShadow = !!p.receiveShadow;
      }
    });
  }

  applyShading() {
    const wire = useStore.getState().shading === 'wireframe';
    for (const rec of this.recs.values()) {
      if (!rec.mesh) continue;
      rec.mesh.traverse((o: any) => {
        if (o.isMesh) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m: any) => (m.wireframe = wire || (o.material === rec.mat && !!rec.wf)));
        }
      });
    }
  }

  private applyLight(rec: Rec, c: Comp | undefined) {
    if (!c) {
      if (rec.light) {
        rec.obj.remove(rec.light);
        if (rec.target) rec.obj.remove(rec.target);
        rec.light.dispose?.();
        rec.light = rec.target = undefined;
        rec.lightKey = undefined;
      }
      return;
    }
    const p = c.props;
    if (rec.lightKey !== p.kind) {
      if (rec.light) {
        rec.obj.remove(rec.light);
        if (rec.target) rec.obj.remove(rec.target);
        rec.light.dispose?.();
      }
      rec.lightKey = p.kind;
      let l: THREE.Light;
      if (p.kind === 'directional') {
        const d = new THREE.DirectionalLight();
        d.shadow.mapSize.set(2048, 2048);
        const sc = d.shadow.camera;
        sc.left = -25; sc.right = 25; sc.top = 25; sc.bottom = -25; sc.near = 0.5; sc.far = 90;
        d.shadow.bias = -0.0004;
        d.shadow.normalBias = 0.03;
        l = d;
      } else if (p.kind === 'spot') {
        const sp = new THREE.SpotLight();
        sp.penumbra = 0.3;
        sp.shadow.mapSize.set(1024, 1024);
        sp.shadow.bias = -0.0005;
        l = sp;
      } else {
        const pl = new THREE.PointLight();
        pl.shadow.mapSize.set(1024, 1024);
        pl.shadow.bias = -0.0005;
        l = pl;
      }
      if (p.kind !== 'point') {
        const t = new THREE.Object3D();
        t.position.set(0, 0, -1);
        rec.obj.add(t);
        (l as THREE.DirectionalLight).target = t;
        rec.target = t;
      } else rec.target = undefined;
      rec.obj.add(l);
      rec.light = l;
    }
    const l = rec.light as any;
    l.color.set(p.color);
    l.intensity = p.intensity;
    l.castShadow = !!p.castShadow;
    if (p.kind !== 'directional') {
      l.distance = p.range;
      l.decay = 2;
    }
    if (p.kind === 'spot') l.angle = (p.angle * D2R) / 1;
  }

  private applyCamera(rec: Rec, c: Comp | undefined) {
    if (!c) {
      if (rec.cam) {
        rec.obj.remove(rec.cam);
        rec.cam = undefined;
        rec.camKey = undefined;
      }
      return;
    }
    const p = c.props;
    const key = p.orthographic ? 'o' : 'p';
    if (rec.camKey !== key) {
      if (rec.cam) rec.obj.remove(rec.cam);
      rec.cam = p.orthographic ? new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100) : new THREE.PerspectiveCamera(60, 1, 0.1, 500);
      rec.camKey = key;
      rec.obj.add(rec.cam);
    }
    rec.cam!.near = p.near;
    rec.cam!.far = p.far;
    if (!p.orthographic) (rec.cam as THREE.PerspectiveCamera).fov = p.fov;
    rec.cam!.userData.ortho = p.orthoSize;
  }

  private applyIcon(rec: Rec, n: GNode) {
    const l = this.comp(n, 'Light');
    const c = this.comp(n, 'Camera');
    const key = l ? 'light:' + l.props.kind : c ? 'camera' : n.comps.some((x) => x.type === 'ParticleSystem' || x.type === 'AudioSource') ? 'emitter' : '';
    if (rec.iconKey === key) return;
    if (rec.icon) rec.obj.remove(rec.icon);
    rec.icon = undefined;
    rec.iconKey = key;
    if (!key) return;
    const g = new THREE.Group();
    g.userData.icon = true;
    const proxy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), new THREE.MeshBasicMaterial({ visible: false }));
    g.add(proxy);
    const lineMat = new THREE.LineBasicMaterial({ color: ICON_COLOR });
    if (key.startsWith('light')) {
      g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), new THREE.MeshBasicMaterial({ color: ICON_COLOR, wireframe: true })));
      if (key !== 'light:point') {
        g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2)]), lineMat));
      }
    } else if (key === 'camera') {
      const pts = [[-0.5, -0.3], [0.5, -0.3], [0.5, 0.3], [-0.5, 0.3]].map(([x, y]) => new THREE.Vector3(x, y, -0.8));
      const v: THREE.Vector3[] = [];
      pts.forEach((p, i) => {
        v.push(new THREE.Vector3(), p, p, pts[(i + 1) % 4]);
      });
      g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(v), new THREE.LineBasicMaterial({ color: 0x8fb8ff })));
    } else {
      g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: 0xff8f4d, wireframe: true })));
    }
    rec.icon = g;
    rec.obj.add(g);
  }

  private applyParticles(rec: Rec, c: Comp | undefined) {
    if (!c) {
      if (rec.ps) {
        this.scene.remove(rec.ps.pts);
        rec.ps.dispose();
        rec.ps = undefined;
      }
      return;
    }
    const max = Math.max(1, Math.min(20000, Math.floor(c.props.maxParticles)));
    if (!rec.ps || rec.ps.max !== max) {
      if (rec.ps) {
        this.scene.remove(rec.ps.pts);
        rec.ps.dispose();
      }
      rec.ps = new PSys(max);
      this.scene.add(rec.ps.pts);
    }
    rec.psProps = c.props;
  }

  private disposeRec(rec: Rec) {
    rec.obj.parent?.remove(rec.obj);
    if (rec.ps) {
      this.scene.remove(rec.ps.pts);
      rec.ps.dispose();
    }
    rec.mat?.dispose();
    if (rec.audio?.isPlaying) rec.audio.stop();
  }

  applySelection() {
    this.boxes.forEach((b) => {
      this.helperGroup.remove(b);
      b.dispose();
    });
    this.boxes = [];
    const s = useStore.getState();
    for (const id of s.selection) {
      const r = this.recs.get(id);
      if (!r) continue;
      const b = new THREE.BoxHelper(r.obj, id === s.selection[s.selection.length - 1] ? 0xffa629 : 0x9a6a2a);
      this.helperGroup.add(b);
      this.boxes.push(b);
    }
    const primary = s.selection.length ? this.recs.get(s.selection[s.selection.length - 1]) : null;
    if (primary && !this.playing && !this.player) {
      this.tcNode = primary.id;
      this.tc.attach(primary.obj);
    } else {
      this.tcNode = null;
      this.tc.detach();
    }
  }

  /* ------------------------------ play mode ------------------------------ */
  private host: Host = {
    findByName: (name) => {
      for (const r of this.recs.values()) if (r.obj.name === name && isVisibleTree(r.obj)) return new GameObjectAPI(r.id, r.obj, this.host);
      return null;
    },
    setActive: (id, v) => {
      const r = this.recs.get(id);
      if (r) r.obj.visible = v;
    },
    physics: null,
  };

  play() {
    if (this.playing) return;
    const s = useStore.getState();
    if (this.needSync) this.sync();
    this.playing = true;
    this.paused = false;
    this.time = 0;
    this.acc = 0;
    Time.time = 0;
    Time.frameCount = 0;
    Input.settings = s.settings;
    Input.attach(this.canvas);
    this.behs = [];
    this.anims = [];
    this.wantsLock = false;

    // physics
    this.physics = new PhysicsWorld();
    this.physics.gravity = s.settings.gravity;
    this.host.physics = this.physics;
    const bodyOf = new Map<string, Body>();
    for (const n of Object.values(s.nodes)) {
      const col = this.comp(n, 'Collider');
      const rec = this.recs.get(n.id);
      if (!col || !rec) continue;
      const rb = this.comp(n, 'Rigidbody');
      const cp = col.props;
      const body = new Body(
        rec.obj, n.id, n.name, cp.shape, new THREE.Vector3(cp.sizeX, cp.sizeY, cp.sizeZ), cp.radius, !!cp.isTrigger, cp.bounciness, cp.friction,
        !!rb && !rb.props.isKinematic, rb ? rb.props.mass : 1, rb ? rb.props.drag : 0, rb ? !!rb.props.useGravity : false, !!rb?.props.isKinematic
      );
      this.physics.add(body);
      bodyOf.set(n.id, body);
    }
    this.physics.onEvent = (type, a, b) => {
      for (const [x, y] of [[a, b], [b, a]] as [Body, Body][]) {
        for (const beh of this.behs) {
          if (beh.id !== x.nodeId || beh.failed) continue;
          const other = new GameObjectAPI(y.nodeId, y.obj, this.host);
          this.call(beh, type === 'trigger' ? 'onTriggerEnter' : 'onCollisionEnter', other);
        }
      }
    };

    // scripts
    setHost(this.host);
    for (const n of Object.values(s.nodes)) {
      const rec = this.recs.get(n.id);
      if (!rec) continue;
      for (const c of n.comps) {
        if (c.type !== 'Script' || !c.enabled) continue;
        const asset = s.assets.find((a) => a.id === c.props.scriptId && a.type === 'script');
        if (!asset) {
          s.log('warn', `Script component on "${n.name}" has no script assigned.`);
          continue;
        }
        if (/Mouse [XY]/.test(asset.content || '')) this.wantsLock = true;
        const res = compileScript(asset.id, asset.content || '');
        if (!res.ok || !res.ctor) {
          s.log('error', `Script "${asset.name}" (on "${n.name}") failed to compile: ${res.error}`);
          continue;
        }
        const inst = new res.ctor();
        inst.transform = new TransformAPI(rec.obj, this.host);
        inst.gameObject = new GameObjectAPI(n.id, rec.obj, this.host);
        inst.rigidbody = bodyOf.get(n.id) ?? null;
        const vars = c.props.vars || {};
        for (const f of res.fields) if (typeof vars[f.name] === typeof f.value) (inst as any)[f.name] = vars[f.name];
        this.behs.push({ inst, id: n.id, cls: res.className!, started: false, failed: false });
      }
      const an = this.comp(n, 'Animator');
      if (an) {
        this.anims.push({ rec, preset: an.props.preset, speed: an.props.speed, amp: an.props.amplitude, pos: rec.obj.position.clone(), rot: rec.obj.rotation.clone(), scale: rec.obj.scale.clone() });
      }
    }
    this.behs.forEach((b) => this.call(b, 'awake'));

    // game camera + audio
    this.gameCamRec = this.findGameCam();
    if (!this.gameCamRec) s.log('warn', 'No active Camera in the scene — the Game view uses the editor camera.');
    this.setupAudio(s.nodes, s.assets);

    this.applySelection();
    s.log('log', `▶ Play started — ${this.behs.length} script(s), ${this.physics.bodies.length} collider(s).`);
    useStore.getState().set({ play: 'play', view: s.view === 'script' ? 'script' : 'game' });
  }

  private findGameCam(): Rec | null {
    const nodes = useStore.getState().nodes;
    for (const n of Object.values(nodes)) {
      const r = this.recs.get(n.id);
      if (r?.cam && isVisibleTree(r.obj)) return r;
    }
    return null;
  }

  private setupAudio(nodes: Record<string, GNode>, assets: Asset[]) {
    const listener = new THREE.AudioListener();
    this.listener = listener;
    (this.gameCamRec?.cam ?? this.cam).add(listener);
    const ctx: any = (THREE as any).AudioContext.getContext();
    ctx.resume?.();
    for (const n of Object.values(nodes)) {
      const c = this.comp(n, 'AudioSource');
      const rec = this.recs.get(n.id);
      if (!c || !rec) continue;
      const a = assets.find((x) => x.id === c.props.clipId);
      if (!a) continue;
      const au = c.props.spatial ? new THREE.PositionalAudio(listener) : new THREE.Audio(listener);
      rec.obj.add(au);
      rec.audio = au;
      fetch(a.data)
        .then((r) => r.arrayBuffer())
        .then((b) => ctx.decodeAudioData(b))
        .then((buf) => {
          if (!this.playing) return;
          au.setBuffer(buf);
          au.setLoop(!!c.props.loop);
          au.setVolume(c.props.volume);
          au.setPlaybackRate(c.props.pitch);
          if (au instanceof THREE.PositionalAudio) au.setRefDistance(3);
          if (c.props.playOnAwake) au.play();
        })
        .catch((e) => useStore.getState().log('error', `Audio "${a.name}" failed to decode: ${e?.message || e}`));
    }
  }

  pause(v: boolean) {
    if (!this.playing) return;
    this.paused = v;
    useStore.getState().set({ play: v ? 'paused' : 'play' });
  }

  step() {
    if (!this.playing) this.play();
    this.paused = true;
    this.stepOnce = true;
    useStore.getState().set({ play: 'paused' });
  }

  stop() {
    if (!this.playing) return;
    this.behs.forEach((b) => !b.failed && this.call(b, 'onDestroy'));
    this.playing = false;
    this.paused = false;
    this.behs = [];
    this.anims = [];
    this.physics = null;
    this.host.physics = null;
    setHost(null);
    Input.detach();
    if (document.pointerLockElement) document.exitPointerLock();
    this.recs.forEach((r) => {
      if (r.audio) {
        if (r.audio.isPlaying) r.audio.stop();
        r.obj.remove(r.audio);
        r.audio = undefined;
      }
      r.ps?.update(0, new THREE.Vector3(), new THREE.Quaternion(), { rate: 0, size: 0.1, startColor: '#fff', endColor: '#fff', spread: 0, speed: 0, lifetime: 1, gravity: 0 }, false);
      if (r.ps) r.ps.n = 0;
    });
    if (this.listener) {
      this.listener.parent?.remove(this.listener);
      this.listener = null;
    }
    this.gameCamRec = null;
    this.sync(); // restore the edit-time scene
    useStore.getState().set({ play: 'edit', view: useStore.getState().view === 'game' ? 'scene' : useStore.getState().view });
    useStore.getState().log('log', '■ Play stopped — scene restored.');
  }

  private call(b: Beh, method: keyof NovaBehaviour, ...args: any[]) {
    try {
      (b.inst[method] as any)(...args);
    } catch (e: any) {
      b.failed = true;
      useStore.getState().log('error', `${b.cls}.${String(method)}(): ${e?.message || e} — script disabled.`, e?.stack);
    }
  }

  private tick(dt: number) {
    const t0 = performance.now();
    this.time += dt;
    Time.deltaTime = dt;
    Time.time = this.time;
    Time.frameCount++;
    // procedural animators
    for (const a of this.anims) {
      const t = this.time * a.speed, o = a.rec.obj;
      if (!isVisibleTree(o)) continue;
      if (a.preset === 'spin') o.rotation.y = a.rot.y + t * (Math.PI / 2) * a.amp;
      else if (a.preset === 'bob') o.position.y = a.pos.y + Math.sin(t * 2) * 0.25 * a.amp;
      else if (a.preset === 'pulse') o.scale.copy(a.scale).multiplyScalar(1 + 0.2 * a.amp * Math.sin(t * 3));
      else if (a.preset === 'orbit') o.position.set(a.pos.x + Math.cos(t) * 2 * a.amp, a.pos.y, a.pos.z + Math.sin(t) * 2 * a.amp);
    }
    for (const b of this.behs) {
      if (b.failed || !b.inst.enabled || !isVisibleTree(this.recs.get(b.id)?.obj ?? null)) continue;
      if (!b.started) {
        b.started = true;
        this.call(b, 'start');
      }
      this.call(b, 'update');
    }
    const t1 = performance.now();
    this.acc += dt;
    let n = 0;
    while (this.acc >= Time.fixedDeltaTime && n < 5) {
      this.behs.forEach((b) => !b.failed && b.inst.enabled && this.call(b, 'fixedUpdate'));
      this.physics?.step(Time.fixedDeltaTime);
      this.acc -= Time.fixedDeltaTime;
      n++;
    }
    if (n === 5) this.acc = 0;
    const t2 = performance.now();
    this.behs.forEach((b) => !b.failed && b.inst.enabled && b.started && this.call(b, 'lateUpdate'));
    this.stats.scriptMs = t1 - t0 + (performance.now() - t2);
    this.stats.physicsMs = t2 - t1;
    Input.endFrame();
  }

  /* ------------------------------ frame ------------------------------ */
  private errLogged = false;
  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    try {
      this.frameInner(now);
    } catch (e: any) {
      if (!this.errLogged) {
        this.errLogged = true;
        useStore.getState().log('error', `Render loop error: ${e?.message || e}`, e?.stack);
      }
    }
  };

  private frameInner = (now: number) => {
    const frameStart = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    const st = useStore.getState();

    if (this.needSync && !this.playing) this.sync();
    else if (this.needSync && this.playing) {
      this.needSync = false;
      this.applySelection();
    }
    if (!this.player) this.applyViewState(st);

    if (this.playing && (!this.paused || this.stepOnce)) {
      this.tick(this.stepOnce ? 1 / 60 : dt);
      this.stepOnce = false;
    } else if (this.playing) Input.endFrame();

    // particles
    let particles = 0;
    this.scene.updateMatrixWorld(true);
    const wp = new THREE.Vector3(), wq = new THREE.Quaternion(), ws = new THREE.Vector3();
    for (const r of this.recs.values()) {
      if (r.ps && r.psProps) {
        r.obj.matrixWorld.decompose(wp, wq, ws);
        r.ps.update(this.paused ? 0 : dt, wp, wq, r.psProps, isVisibleTree(r.obj));
        particles += r.ps.n;
      }
    }

    // render
    const gameView = this.player || st.view === 'game';
    const t0 = performance.now();
    this.renderer.info.reset();
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    this.renderer.setViewport(0, 0, w, h);
    this.renderer.clear();
    const showHelpers = !gameView;
    this.helperGroup.visible = showHelpers;
    this.recs.forEach((r) => {
      if (r.icon) r.icon.visible = showHelpers;
    });
    let camera: THREE.Camera = this.cam;
    if (gameView) {
      const gc = (this.playing ? this.gameCamRec : this.findGameCam()) ?? null;
      if (gc?.cam) {
        camera = gc.cam;
        const aspect = w / h;
        if ((gc.cam as THREE.PerspectiveCamera).isPerspectiveCamera) (gc.cam as THREE.PerspectiveCamera).aspect = aspect;
        else {
          const o = gc.cam as THREE.OrthographicCamera, sz = gc.cam.userData.ortho || 6;
          o.left = -sz * aspect; o.right = sz * aspect; o.top = sz; o.bottom = -sz;
        }
        gc.cam.updateProjectionMatrix();
      }
    } else this.orbit.update();
    this.boxes.forEach((b) => b.update());
    this.renderer.render(this.scene, camera);
    const calls = this.renderer.info.render.calls, tris = this.renderer.info.render.triangles;
    if (showHelpers) {
      const aw = Math.min(100, w * 0.3);
      this.axisCam.quaternion.copy(this.cam.quaternion);
      this.axisCam.position.set(0, 0, 4).applyQuaternion(this.cam.quaternion);
      this.renderer.clearDepth();
      this.renderer.setViewport(w - aw - 8, h - aw - 8, aw, aw);
      this.renderer.render(this.axisScene, this.axisCam);
    }
    const t1 = performance.now();

    // stats
    const ft = performance.now() - frameStart;
    this.fpsAcc += dt;
    this.fpsN++;
    this.history.push(dt * 1000);
    if (this.history.length > 150) this.history.shift();
    if (this.fpsAcc >= 0.5) {
      const mem = (performance as any).memory;
      this.stats = {
        ...this.stats,
        fps: this.fpsN / this.fpsAcc,
        ms: (this.fpsAcc / this.fpsN) * 1000,
        renderMs: t1 - t0,
        calls,
        tris,
        geoms: this.renderer.info.memory.geometries,
        textures: this.renderer.info.memory.textures,
        objects: this.recs.size,
        bodies: this.physics?.bodies.length ?? 0,
        scripts: this.behs.length,
        particles,
        heapMB: mem ? mem.usedJSHeapSize / 1048576 : 0,
      };
      this.fpsAcc = 0;
      this.fpsN = 0;
    }
    void ft;
  };

  private viewCache = { tool: '', space: '', snap: false, proj: '', shading: '', grid: true };
  private applyViewState(st: ReturnType<typeof useStore.getState>) {
    const v = this.viewCache;
    if (v.tool !== st.tool) {
      v.tool = st.tool;
      this.tc.setMode(st.tool);
    }
    if (v.space !== st.space) {
      v.space = st.space;
      this.tc.setSpace(st.space);
    }
    if (v.snap !== st.prefs.snap) {
      v.snap = st.prefs.snap;
      this.tc.setTranslationSnap(st.prefs.snap ? 0.5 : null);
      this.tc.setRotationSnap(st.prefs.snap ? 15 * D2R : null);
      this.tc.setScaleSnap(st.prefs.snap ? 0.1 : null);
    }
    if (v.proj !== st.projection) {
      v.proj = st.projection;
      this.setProjection(st.projection);
    }
    if (v.shading !== st.shading) {
      v.shading = st.shading;
      this.applyShading();
    }
    if (v.grid !== st.prefs.showGrid) {
      v.grid = st.prefs.showGrid;
    }
    this.grid.visible = st.prefs.showGrid;
    this.tc.enabled = !this.playing;
  }
}

export const engine = new Engine();
