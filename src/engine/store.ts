import { create } from 'zustand';
import * as THREE from 'three';
import { DEFAULT_BUILD, DEFAULT_ENV, DEFAULT_SETTINGS, type Asset, type BuildSettings, type Comp, type Env, type GNode, type ImportedProjectFile, type LogEntry, type ProjectData, type Settings, type Vec3 } from './types';
import { COMP_DEFS } from './components';
import { createProjectData, mkComp, uid } from './templates';
import type { TemplateId } from './templates';
import { saveProjectData } from './projects';

export type Tool = 'translate' | 'rotate' | 'scale';

interface Snapshot {
  nodes: Record<string, GNode>;
  rootIds: string[];
  env: Env;
}

export type CreateKind =
  | 'empty' | 'cube' | 'sphere' | 'capsule' | 'cylinder' | 'plane' | 'cone' | 'torus'
  | 'dirlight' | 'pointlight' | 'spotlight' | 'camera' | 'particles' | 'audio';

const D2R = Math.PI / 180;
const localMatrix = (n: GNode) =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(...n.position),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(n.rotation[0] * D2R, n.rotation[1] * D2R, n.rotation[2] * D2R, 'YXZ')),
    new THREE.Vector3(...n.scale)
  );
export function worldMatrix(nodes: Record<string, GNode>, id: string) {
  let m = localMatrix(nodes[id]);
  let p = nodes[id].parent;
  while (p && nodes[p]) {
    m = localMatrix(nodes[p]).multiply(m);
    p = nodes[p].parent;
  }
  return m;
}

export interface State {
  projectId: string;
  projectName: string;
  nodes: Record<string, GNode>;
  rootIds: string[];
  assets: Asset[];
  importedFiles: ImportedProjectFile[];
  importedProjectName: string;
  activeImportedFile: string | null;
  gameProjectKind: 'blockops' | 'generic' | null;
  gameScene: 'nova' | 'menu' | 'mission' | 'base' | 'desert' | 'runtime';
  gamePreviewUrl: string;
  env: Env;
  settings: Settings;
  build: BuildSettings;
  selection: string[];
  selectedAsset: string | null;
  play: 'edit' | 'play' | 'paused';
  tool: Tool;
  space: 'local' | 'world';
  shading: 'shaded' | 'wireframe';
  projection: 'persp' | 'ortho';
  view: 'scene' | 'game' | 'script';
  openScript: string | null;
  past: Snapshot[];
  future: Snapshot[];
  logs: LogEntry[];
  dirty: boolean;
  lastSaved: number;
  dialog: null | 'projects' | 'new' | 'build' | 'settings' | 'docs' | 'prefs';
  prefs: { autosave: boolean; snap: boolean; showGrid: boolean };

  // actions
  loadProject: (id: string, data: ProjectData) => void;
  newProject: (name: string, template: TemplateId) => void;
  pushHistory: (key?: string) => void;
  undo: () => void;
  redo: () => void;
  select: (id: string | null, additive?: boolean) => void;
  setSelection: (ids: string[]) => void;
  selectAsset: (id: string | null) => void;
  create: (kind: CreateKind, parent?: string | null) => string;
  addNodeSubtree: (nodes: Record<string, GNode>, rootId: string, parent: string | null) => string;
  deleteSelected: () => void;
  duplicateSelected: () => void;
  groupSelected: () => void;
  rename: (id: string, name: string) => void;
  setActive: (id: string, v: boolean) => void;
  reparent: (id: string, parent: string | null, index?: number) => void;
  updateNode: (id: string, patch: Partial<GNode>, key?: string) => void;
  addComp: (id: string, type: string) => void;
  removeComp: (id: string, compId: string) => void;
  updateComp: (id: string, compId: string, props: Record<string, any>, enabled?: boolean) => void;
  setEnv: (e: Partial<Env>) => void;
  setSettings: (s: Partial<Settings>) => void;
  setBuild: (b: Partial<BuildSettings>) => void;
  // assets
  setImportedProject: (name: string, files: ImportedProjectFile[]) => void;
  updateImportedFile: (path: string, content: string) => void;
  addAsset: (a: Omit<Asset, 'id'> & { id?: string }) => string;
  updateAsset: (id: string, patch: Partial<Asset>) => void;
  updateAssetData: (id: string, data: Record<string, any>) => void;
  deleteAsset: (id: string) => void;
  createPrefab: (nodeId: string) => void;
  instantiateAsset: (assetId: string, parent?: string | null) => void;
  // misc
  log: (level: LogEntry['level'], msg: string, stack?: string) => void;
  clearLogs: () => void;
  setTool: (t: Tool) => void;
  set: (p: Partial<State>) => void;
  save: () => void;
  serialize: () => ProjectData;
}

let lastKey = '';
let lastTime = 0;
let logId = 1;
const DEFAULT_GAME_PREVIEW_URL = 'https://a99323744-creator.github.io/block-ops-game/';
const readGamePreviewUrl = () => {
  try { return localStorage.getItem('nova.blockops.previewUrl') || DEFAULT_GAME_PREVIEW_URL; }
  catch { return DEFAULT_GAME_PREVIEW_URL; }
};

const baseName = (n: string) => n.replace(/ \(\d+\)$/, '');

export const useStore = create<State>((set, get) => {
  const uniqueName = (name: string, nodes: Record<string, GNode>) => {
    const b = baseName(name);
    const names = new Set(Object.values(nodes).map((n) => n.name));
    if (!names.has(b)) return b;
    let i = 1;
    while (names.has(`${b} (${i})`)) i++;
    return `${b} (${i})`;
  };
  const mutate = (fn: (s: State) => Partial<State>) =>
    set((s) => ({ ...fn(s), dirty: true }));

  const cloneSubtree = (src: Record<string, GNode>, rootId: string, parent: string | null, dest: Record<string, GNode>, rename: boolean) => {
    const map = new Map<string, string>();
    const walk = (id: string) => map.set(id, uid()) && src[id].children.forEach(walk);
    walk(rootId);
    const copy = (id: string, p: string | null) => {
      const n = src[id];
      const nid = map.get(id)!;
      dest[nid] = {
        ...JSON.parse(JSON.stringify(n)),
        id: nid,
        parent: p,
        children: n.children.map((c) => map.get(c)!),
        comps: n.comps.map((c) => ({ ...JSON.parse(JSON.stringify(c)), id: uid() })),
      };
      if (rename && id === rootId) dest[nid].name = uniqueName(n.name, { ...dest });
      n.children.forEach((c) => copy(c, nid));
    };
    copy(rootId, parent);
    return map.get(rootId)!;
  };

  return {
    projectId: '',
    projectName: '',
    nodes: {},
    rootIds: [],
    assets: [],
    importedFiles: [],
    importedProjectName: '',
    activeImportedFile: null,
    gameProjectKind: null,
    gameScene: 'nova',
    gamePreviewUrl: readGamePreviewUrl(),
    env: { background: '#2b3340', fog: false, fogColor: '#2b3340', fogDensity: 0.02, ambient: 0.6, exposure: 1, shadows: true },
    settings: { gravity: -9.81, mouseSensitivity: 1, axes: {} },
    build: { productName: '', companyName: '', version: '1.0.0', development: false, showFps: false },
    selection: [],
    selectedAsset: null,
    play: 'edit',
    tool: 'translate',
    space: 'world',
    shading: 'shaded',
    projection: 'persp',
    view: 'scene',
    openScript: null,
    past: [],
    future: [],
    logs: [],
    dirty: false,
    lastSaved: 0,
    dialog: null,
    prefs: { autosave: true, snap: false, showGrid: true },

    loadProject: (id, data) => {
      set({
        projectId: id,
        projectName: data.name,
        nodes: data.nodes && typeof data.nodes === 'object' ? data.nodes : {},
        rootIds: Array.isArray(data.rootIds) ? data.rootIds : [],
        assets: Array.isArray(data.assets) ? data.assets : [],
        importedFiles: Array.isArray(data.importedFiles) ? data.importedFiles : [],
        importedProjectName: data.importedProjectName || '',
        activeImportedFile: null,
        gameProjectKind: (data.importedFiles || []).some((f) => f.path.toLowerCase() === 'src/game/game.js') ? 'blockops' : ((data.importedFiles || []).length ? 'generic' : null),
        gameScene: (data.importedFiles || []).some((f) => f.path.toLowerCase() === 'src/game/game.js') ? 'base' : 'nova',
        gamePreviewUrl: readGamePreviewUrl(),
        env: data.env ? { ...DEFAULT_ENV, ...data.env } : { ...DEFAULT_ENV },
        settings: data.settings ? { ...DEFAULT_SETTINGS, ...data.settings } : { ...DEFAULT_SETTINGS },
        build: data.build ? { ...DEFAULT_BUILD, ...data.build } : { ...DEFAULT_BUILD },
        selection: [],
        selectedAsset: null,
        past: [],
        future: [],
        play: 'edit',
        view: 'scene',
        openScript: null,
        dirty: false,
        lastSaved: Date.now(),
        logs: [],
      });
    },
    newProject: (name, template) => {
      const data = createProjectData(name, template);
      const id = uid();
      saveProjectData(id, data);
      get().loadProject(id, data);
      get().log('log', `Created project "${name}" from template "${template}".`);
    },

    pushHistory: (key) => {
      const now = Date.now();
      if (key && key === lastKey && now - lastTime < 900) {
        lastTime = now;
        return;
      }
      lastKey = key || '';
      lastTime = now;
      const s = get();
      set({ past: [...s.past.slice(-99), { nodes: s.nodes, rootIds: s.rootIds, env: s.env }], future: [] });
    },
    undo: () => {
      const s = get();
      const prev = s.past[s.past.length - 1];
      if (!prev) return;
      lastKey = '';
      set({
        past: s.past.slice(0, -1),
        future: [...s.future, { nodes: s.nodes, rootIds: s.rootIds, env: s.env }],
        ...prev,
        selection: s.selection.filter((i) => prev.nodes[i]),
        dirty: true,
      });
    },
    redo: () => {
      const s = get();
      const nxt = s.future[s.future.length - 1];
      if (!nxt) return;
      lastKey = '';
      set({
        future: s.future.slice(0, -1),
        past: [...s.past, { nodes: s.nodes, rootIds: s.rootIds, env: s.env }],
        ...nxt,
        selection: s.selection.filter((i) => nxt.nodes[i]),
        dirty: true,
      });
    },

    select: (id, additive) => {
      if (id === null) return set({ selection: [], selectedAsset: null });
      const sel = get().selection;
      if (additive) set({ selection: sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id], selectedAsset: null });
      else set({ selection: [id], selectedAsset: null });
    },
    setSelection: (ids) => set({ selection: ids, selectedAsset: null }),
    selectAsset: (id) => set({ selectedAsset: id, selection: id ? [] : get().selection }),

    create: (kind, parent = null) => {
      get().pushHistory();
      const id = uid();
      const names: Record<CreateKind, string> = {
        empty: 'GameObject', cube: 'Cube', sphere: 'Sphere', capsule: 'Capsule', cylinder: 'Cylinder', plane: 'Plane', cone: 'Cone',
        torus: 'Torus', dirlight: 'Directional Light', pointlight: 'Point Light', spotlight: 'Spot Light', camera: 'Camera',
        particles: 'Particle System', audio: 'Audio Source',
      };
      const comps: Comp[] = [];
      const prims = ['cube', 'sphere', 'capsule', 'cylinder', 'plane', 'cone', 'torus'];
      if (prims.includes(kind)) comps.push(mkComp('MeshRenderer', { shape: kind }));
      if (kind === 'dirlight') comps.push(mkComp('Light', { kind: 'directional', intensity: 3 }));
      if (kind === 'pointlight') comps.push(mkComp('Light', { kind: 'point' }));
      if (kind === 'spotlight') comps.push(mkComp('Light', { kind: 'spot', intensity: 60 }));
      if (kind === 'camera') comps.push(mkComp('Camera'));
      if (kind === 'particles') comps.push(mkComp('ParticleSystem'));
      if (kind === 'audio') comps.push(mkComp('AudioSource'));
      const s = get();
      const pos: Vec3 = kind === 'dirlight' || kind === 'spotlight' || kind === 'pointlight' ? [0, 4, 0] : kind === 'camera' ? [0, 2, 6] : [0, prims.includes(kind) ? 0.5 : 0, 0];
      const rot: Vec3 = kind === 'dirlight' ? [-50, 30, 0] : kind === 'spotlight' ? [-90, 0, 0] : [0, 0, 0];
      const node: GNode = {
        id,
        name: uniqueName(names[kind], s.nodes),
        parent,
        children: [],
        active: true,
        position: pos,
        rotation: rot,
        scale: [1, 1, 1],
        comps,
      };
      const nodes = { ...s.nodes, [id]: node };
      let rootIds = s.rootIds;
      if (parent && nodes[parent]) nodes[parent] = { ...nodes[parent], children: [...nodes[parent].children, id] };
      else rootIds = [...rootIds, id];
      mutate(() => ({ nodes, rootIds, selection: [id], selectedAsset: null }));
      return id;
    },

    addNodeSubtree: (src, rootId, parent) => {
      get().pushHistory();
      const s = get();
      const nodes = { ...s.nodes };
      const nid = cloneSubtree(src, rootId, parent, nodes, true);
      let rootIds = s.rootIds;
      if (parent && nodes[parent]) nodes[parent] = { ...nodes[parent], children: [...nodes[parent].children, nid] };
      else rootIds = [...rootIds, nid];
      mutate(() => ({ nodes, rootIds, selection: [nid], selectedAsset: null }));
      return nid;
    },

    deleteSelected: () => {
      const s = get();
      if (!s.selection.length) return;
      get().pushHistory();
      const nodes = { ...get().nodes };
      let rootIds = [...get().rootIds];
      const remove = (id: string) => {
        const n = nodes[id];
        if (!n) return;
        n.children.forEach(remove);
        delete nodes[id];
      };
      for (const id of s.selection) {
        const n = nodes[id];
        if (!n) continue;
        if (n.parent && nodes[n.parent]) nodes[n.parent] = { ...nodes[n.parent], children: nodes[n.parent].children.filter((c) => c !== id) };
        rootIds = rootIds.filter((r) => r !== id);
        remove(id);
      }
      mutate(() => ({ nodes, rootIds, selection: [] }));
    },

    duplicateSelected: () => {
      const s = get();
      const top = s.selection.filter((id) => {
        let p = s.nodes[id]?.parent;
        while (p) {
          if (s.selection.includes(p)) return false;
          p = s.nodes[p]?.parent ?? null;
        }
        return !!s.nodes[id];
      });
      if (!top.length) return;
      get().pushHistory();
      const nodes = { ...get().nodes };
      let rootIds = [...get().rootIds];
      const created: string[] = [];
      for (const id of top) {
        const par = nodes[id].parent;
        const nid = cloneSubtree(nodes, id, par, nodes, true);
        created.push(nid);
        if (par) {
          const ch = [...nodes[par].children];
          ch.splice(ch.indexOf(id) + 1, 0, nid);
          nodes[par] = { ...nodes[par], children: ch };
        } else rootIds.splice(rootIds.indexOf(id) + 1, 0, nid);
      }
      mutate(() => ({ nodes, rootIds, selection: created }));
    },

    groupSelected: () => {
      const s = get();
      if (!s.selection.length) return;
      const ids = s.selection.filter((i) => s.nodes[i]);
      const gid = get().create('empty', s.nodes[ids[0]].parent);
      const g = get().nodes[gid];
      get().updateNode(gid, { name: 'Group', position: [0, 0, 0] });
      void g;
      ids.forEach((i) => get().reparent(i, gid));
      get().setSelection([gid]);
    },

    rename: (id, name) => {
      get().pushHistory('rename' + id);
      mutate((s) => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], name: name || s.nodes[id].name } } }));
    },
    setActive: (id, v) => {
      get().pushHistory();
      mutate((s) => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], active: v } } }));
    },

    reparent: (id, parent, index) => {
      const s = get();
      const n = s.nodes[id];
      if (!n || id === parent) return;
      // prevent cycles
      let p = parent;
      while (p) {
        if (p === id) return;
        p = s.nodes[p]?.parent ?? null;
      }
      get().pushHistory();
      const nodes = { ...get().nodes };
      let rootIds = get().rootIds.filter((r) => r !== id);
      const W = worldMatrix(nodes, id);
      if (n.parent && nodes[n.parent]) nodes[n.parent] = { ...nodes[n.parent], children: nodes[n.parent].children.filter((c) => c !== id) };
      if (parent) {
        const ch = nodes[parent].children.filter((c) => c !== id);
        ch.splice(index ?? ch.length, 0, id);
        nodes[parent] = { ...nodes[parent], children: ch };
      } else {
        rootIds = [...rootIds];
        rootIds.splice(index ?? rootIds.length, 0, id);
      }
      const P = parent ? worldMatrix(nodes, parent) : new THREE.Matrix4();
      const L = P.invert().multiply(W);
      const pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      L.decompose(pos, q, sc);
      const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
      nodes[id] = {
        ...n,
        parent,
        position: pos.toArray() as Vec3,
        rotation: [e.x / D2R, e.y / D2R, e.z / D2R].map((v) => Math.round(v * 1000) / 1000) as Vec3,
        scale: sc.toArray() as Vec3,
      };
      mutate(() => ({ nodes, rootIds }));
    },

    updateNode: (id, patch, key) => {
      if (key) get().pushHistory(key);
      mutate((s) => (s.nodes[id] ? { nodes: { ...s.nodes, [id]: { ...s.nodes[id], ...patch } } } : {}));
    },

    addComp: (id, type) => {
      const n = get().nodes[id];
      if (!n) return;
      if (COMP_DEFS[type].unique && n.comps.some((c) => c.type === type)) return;
      get().pushHistory();
      const extra: Comp[] = [];
      if (type === 'Rigidbody' && !n.comps.some((c) => c.type === 'Collider')) extra.push(mkComp('Collider'));
      mutate((s) => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], comps: [...s.nodes[id].comps, mkComp(type), ...extra] } } }));
    },
    removeComp: (id, compId) => {
      const n = get().nodes[id];
      if (!n) return;
      const c = n.comps.find((x) => x.id === compId);
      if (c?.type === 'Collider' && n.comps.some((x) => x.type === 'Rigidbody')) {
        get().log('warn', 'Removing a Collider from an object with a Rigidbody: it will no longer collide.');
      }
      get().pushHistory();
      mutate((s) => ({ nodes: { ...s.nodes, [id]: { ...s.nodes[id], comps: s.nodes[id].comps.filter((x) => x.id !== compId) } } }));
    },
    updateComp: (id, compId, props, enabled) => {
      get().pushHistory('comp' + compId + Object.keys(props).join());
      mutate((s) => {
        const n = s.nodes[id];
        if (!n) return {};
        return {
          nodes: {
            ...s.nodes,
            [id]: {
              ...n,
              comps: n.comps.map((c) => (c.id === compId ? { ...c, enabled: enabled ?? c.enabled, props: { ...c.props, ...props } } : c)),
            },
          },
        };
      });
    },

    setEnv: (e) => {
      get().pushHistory('env' + Object.keys(e).join());
      mutate((s) => ({ env: { ...s.env, ...e } }));
    },
    setSettings: (e) => mutate((s) => ({ settings: { ...s.settings, ...e } })),
    setBuild: (b) => mutate((s) => ({ build: { ...s.build, ...b } })),

    setImportedProject: (name, files) => {
      const isBlockOps = files.some((f) => f.path.toLowerCase() === 'src/game/game.js') && files.some((f) => f.path.toLowerCase() === 'src/game/maps.js') && files.some((f) => f.path.toLowerCase() === 'index.html');
      set({ importedProjectName: name, importedFiles: files, activeImportedFile: null, gameProjectKind: isBlockOps ? 'blockops' : 'generic', gameScene: isBlockOps ? 'base' : 'nova', view: 'scene', play: 'edit', dirty: true });
      get().log('log', `Imported project "${name}" with ${files.length} files.`);
    },
    updateImportedFile: (path, content) => mutate((s) => ({
      importedFiles: s.importedFiles.map((f) => f.path === path
        ? { ...f, content, size: f.encoding === 'utf8' ? new TextEncoder().encode(content).length : f.size }
        : f),
    })),
    addAsset: (a) => {
      const id = a.id ?? uid();
      mutate((s) => ({ assets: [...s.assets, { ...a, id } as Asset] }));
      return id;
    },
    updateAsset: (id, patch) => mutate((s) => ({ assets: s.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)) })),
    updateAssetData: (id, data) =>
      mutate((s) => ({ assets: s.assets.map((a) => (a.id === id ? { ...a, data: { ...a.data, ...data } } : a)) })),
    deleteAsset: (id) => {
      const s = get();
      const a = s.assets.find((x) => x.id === id);
      if (!a) return;
      // dependency check
      const users: string[] = [];
      Object.values(s.nodes).forEach((n) =>
        n.comps.forEach((c) => {
          if (Object.values(c.props).includes(id)) users.push(n.name);
        })
      );
      if (users.length) get().log('warn', `Deleted asset "${a.name}" which was referenced by: ${[...new Set(users)].join(', ')}`);
      mutate((st) => ({
        assets: st.assets.filter((x) => x.id !== id),
        selectedAsset: st.selectedAsset === id ? null : st.selectedAsset,
        openScript: st.openScript === id ? null : st.openScript,
      }));
    },
    createPrefab: (nodeId) => {
      const s = get();
      const n = s.nodes[nodeId];
      if (!n) return;
      const sub: Record<string, GNode> = {};
      const walk = (id: string) => {
        sub[id] = s.nodes[id];
        s.nodes[id].children.forEach(walk);
      };
      walk(nodeId);
      get().addAsset({ name: n.name, type: 'prefab', data: { nodes: JSON.parse(JSON.stringify(sub)), rootId: nodeId } });
      get().log('log', `Prefab "${n.name}" created (with ${Object.keys(sub).length} object(s)).`);
    },
    instantiateAsset: (assetId, parent = null) => {
      const a = get().assets.find((x) => x.id === assetId);
      if (!a) return;
      if (a.type === 'prefab') {
        const nid = get().addNodeSubtree(a.data.nodes, a.data.rootId, parent);
        get().updateNode(nid, { position: [0, a.data.nodes[a.data.rootId].position[1], 0] });
      } else if (a.type === 'model') {
        const id = get().create('empty', parent);
        get().updateNode(id, { name: a.name, comps: [mkComp('MeshRenderer', { shape: 'model', modelId: a.id })], position: [0, 0.5, 0] });
      }
    },

    log: (level, msg, stack) =>
      set((s) => {
        const last = s.logs[s.logs.length - 1];
        if (last && last.msg === msg && last.level === level) {
          return { logs: [...s.logs.slice(0, -1), { ...last, count: last.count + 1 }] };
        }
        return { logs: [...s.logs.slice(-499), { id: logId++, level, msg, stack, time: Date.now(), count: 1 }] };
      }),
    clearLogs: () => set({ logs: [] }),
    setTool: (t) => set({ tool: t }),
    set: (p) => set(p),

    serialize: () => {
      const s = get();
      return { name: s.projectName, nodes: s.nodes, rootIds: s.rootIds, assets: s.assets, importedFiles: s.importedFiles, importedProjectName: s.importedProjectName, env: s.env, settings: s.settings, build: s.build };
    },
    save: () => {
      const s = get();
      if (!s.projectId) return;
      const ok = saveProjectData(s.projectId, s.serialize());
      if (ok) set({ dirty: false, lastSaved: Date.now() });
      else get().log('error', 'Save failed: project is too large for browser storage. Use "Export" to save a project file instead.');
    },
  };
});
