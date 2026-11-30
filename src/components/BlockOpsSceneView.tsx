import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createMap, MAP_INFO } from '../integrations/blockops/maps.js';
import { useStore } from '../engine/store';
import { mkComp, uid } from '../engine/templates';
import type { GNode } from '../engine/types';

type MapId = 'base' | 'desert';
type VisualObject = { id:number; x:number; y:number; z:number; sx:number; sy:number; sz:number; color:number; collide:boolean; kind?:string };

export default function BlockOpsSceneView({ projectReady }: { projectReady: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const meshesRef = useRef<THREE.Mesh[]>([]);
  const [mapId, setMapId] = useState<MapId>('base');
  const [objects, setObjects] = useState<VisualObject[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const selectedObject = objects.find(o => o.id === selected) || null;
  const visibleObjects = useMemo(() => objects.filter(o => `${o.kind || (o.collide ? 'structure' : 'decoration')} ${o.id} ${o.color.toString(16)}`.toLowerCase().includes(search.toLowerCase())), [objects, search]);
  const importMapIntoEditor = () => {
    const st = useStore.getState();
    const tempScene = new THREE.Scene();
    const world = createMap(mapId, tempScene) as any;
    const items: VisualObject[] = [...(world.visualObjects || [])];
    for (const team of ['blue', 'red', 'any'] as const) {
      for (const point of (world.spawns?.[team] || []) as number[][]) {
        items.push({ id: items.length, x: point[0], y: 0.12, z: point[1], sx: 2.2, sy: 0.24, sz: 2.2, color: team === 'blue' ? 0x2878ff : team === 'red' ? 0xf04444 : 0xe8e8e8, collide: false, kind: `Spawn ${team}` });
      }
    }
    for (const pickup of (world.pickups || []) as { type: string; x: number; z: number }[]) {
      items.push({ id: items.length, x: pickup.x, y: 0.8, z: pickup.z, sx: 0.9, sy: 1.2, sz: 0.9, color: pickup.type === 'health' ? 0x38d66b : 0xf4c542, collide: false, kind: `Pickup ${pickup.type}` });
    }
    const rootId = uid();
    const nodes: Record<string, GNode> = {};
    const childIds: string[] = [];
    const root: GNode = { id: rootId, name: `${MAP_INFO[mapId].name} (Imported)`, parent: null, children: childIds, active: true, position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1], comps: [] };
    nodes[rootId] = root;
    for (const item of items) {
      const id = uid();
      childIds.push(id);
      const hex = `#${item.color.toString(16).padStart(6, '0')}`;
      nodes[id] = {
        id,
        name: `${item.kind || (item.collide ? 'Structure' : 'Decoration')} ${String(item.id + 1).padStart(3, '0')}`,
        parent: rootId,
        children: [],
        active: true,
        position: [item.x, item.y + item.sy / 2, item.z],
        rotation: [0, 0, 0],
        scale: [item.sx, item.sy, item.sz],
        comps: [mkComp('MeshRenderer', { shape: 'cube', color: hex, roughness: 0.88, castShadow: true, receiveShadow: true })],
      };
    }
    st.addNodeSubtree(nodes, rootId, null);
    st.set({ view: 'scene' });
    st.log('log', `Imported ${items.length} editable objects from ${MAP_INFO[mapId].name} into the main Hierarchy.`);
    st.save();
    window.dispatchEvent(new Event('nova:close-importer'));
    for (const child of [...tempScene.children]) {
      child.traverse((o: any) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: any) => m.dispose?.());
      });
    }
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !projectReady) return;
    let renderer: THREE.WebGLRenderer;
    try {
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(mapId === 'base' ? 0x9eb6c8 : 0xe5c995);
      const camera = new THREE.PerspectiveCamera(48, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 1200);
      camera.position.set(105, 92, 112);
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
      renderer.setSize(host.clientWidth, host.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      host.appendChild(renderer.domElement);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 0, 0); controls.enableDamping = true; controls.dampingFactor = 0.06; controls.maxPolarAngle = Math.PI * 0.49;
      scene.add(new THREE.HemisphereLight(0xffffff, 0x66604d, 2.0));
      const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(-60, 100, 50); sun.castShadow = true; scene.add(sun);
      scene.add(new THREE.GridHelper(140, 70, 0x52616a, 0x74818a));
      scene.add(new THREE.AxesHelper(8));
      const generated = createMap(mapId, scene) as any;
      if (generated.mesh) generated.mesh.visible = false;
      const data = [...((generated.visualObjects || []) as VisualObject[])];
      for (const team of ['blue', 'red', 'any'] as const) {
        for (const point of (generated.spawns?.[team] || []) as number[][]) data.push({ id:data.length, x:point[0], y:0.12, z:point[1], sx:2.2, sy:0.24, sz:2.2, color:team==='blue'?0x2878ff:team==='red'?0xf04444:0xe8e8e8, collide:false, kind:`Spawn ${team}` });
      }
      for (const pickup of (generated.pickups || []) as {type:string;x:number;z:number}[]) data.push({ id:data.length, x:pickup.x, y:0.8, z:pickup.z, sx:0.9, sy:1.2, sz:0.9, color:pickup.type==='health'?0x38d66b:0xf4c542, collide:false, kind:`Pickup ${pickup.type}` });
      const geometry = new THREE.BoxGeometry(1, 1, 1);
      const meshes: THREE.Mesh[] = [];
      for (const item of data) {
        const material = new THREE.MeshLambertMaterial({ color: item.color });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(item.x, item.y + item.sy / 2, item.z);
        mesh.scale.set(item.sx, item.sy, item.sz);
        mesh.castShadow = true; mesh.receiveShadow = true;
        mesh.userData.objectId = item.id;
        generated.group.add(mesh);
        meshes.push(mesh);
      }
      meshesRef.current = meshes;
      setObjects(data);
      setSelected(null);
      setStatus(`${MAP_INFO[mapId].name} · ${data.length.toLocaleString()} rendered objects`);
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      const onClick = (event: PointerEvent) => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(meshes, false);
        setSelected(hits.length ? Number(hits[0].object.userData.objectId) : null);
      };
      renderer.domElement.addEventListener('pointerdown', onClick);
      let frame = 0;
      const animate = () => { frame = requestAnimationFrame(animate); controls.update(); renderer.render(scene, camera); };
      animate();
      const resize = () => { if (!host.isConnected) return; camera.aspect = host.clientWidth / Math.max(1, host.clientHeight); camera.updateProjectionMatrix(); renderer.setSize(host.clientWidth, host.clientHeight); };
      const observer = new ResizeObserver(resize); observer.observe(host);
      return () => { cancelAnimationFrame(frame); observer.disconnect(); renderer.domElement.removeEventListener('pointerdown', onClick); controls.dispose(); renderer.dispose(); geometry.dispose(); meshes.forEach(m => (m.material as THREE.Material).dispose()); host.removeChild(renderer.domElement); meshesRef.current = []; scene.clear(); };
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not create 3D scene');
      return;
    }
  }, [projectReady, mapId]);

  useEffect(() => {
    for (const mesh of meshesRef.current) {
      const id = Number(mesh.userData.objectId);
      const material = mesh.material as THREE.MeshLambertMaterial;
      const source = objects[id];
      if (!source) continue;
      material.emissive.setHex(id === selected ? 0x355cff : 0x000000);
      material.emissiveIntensity = id === selected ? 0.55 : 0;
    }
  }, [selected, objects]);

  if (!projectReady) return <div className="h-full grid place-items-center text-center text-sm text-gray-400 p-8">ابتدا ZIP پروژه BLOCK OPS را وارد کن تا صحنه واقعی از روی فایل‌های بازی ساخته شود.</div>;

  return <div className="h-full min-h-0 flex bg-[#17191e] text-gray-200">
    <aside className="w-64 shrink-0 border-r border-[#30343c] flex flex-col min-h-0 bg-[#1d2026]">
      <div className="p-3 border-b border-[#30343c]"><div className="text-xs font-semibold mb-2">Scene Hierarchy</div><select value={mapId} onChange={e=>setMapId(e.target.value as MapId)} className="w-full bg-[#11151b] border border-[#3a414d] rounded px-2 py-2 text-xs"><option value="base">Abandoned Military Base</option><option value="desert">Blocky Desert Town</option></select><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search objects…" className="mt-2 w-full bg-[#11151b] border border-[#3a414d] rounded px-2 py-2 text-xs outline-none"/><div className="text-[10px] text-gray-500 mt-2">{objects.length.toLocaleString()} objects · {visibleObjects.length.toLocaleString()} shown</div></div>
      <div className="flex-1 overflow-auto p-2">{visibleObjects.map(o=><button key={o.id} onClick={()=>setSelected(o.id)} className={`w-full flex items-center gap-2 text-left rounded px-2 py-1.5 text-[11px] ${selected===o.id?'bg-blue-600/30 text-blue-100':'text-gray-400 hover:bg-[#2b3039]'}`}><span className={`w-2 h-2 rounded-sm ${o.collide?'bg-sky-400':'bg-amber-400'}`}/><span className="flex-1 truncate">{o.kind || (o.collide?'Object':'Decoration')}_{String(o.id+1).padStart(3,'0')}</span></button>)}</div>
      <div className="p-2 border-t border-[#30343c] text-[10px] text-gray-500">آبی: آبجکت برخوردپذیر · زرد: تزئینات</div>
    </aside>
    <section className="flex-1 min-w-0 min-h-0 flex flex-col"><div className="h-10 shrink-0 px-3 flex items-center justify-between gap-2 border-b border-[#30343c] bg-[#202329] text-xs"><span className="truncate">{status}</span><div className="flex items-center gap-3"><span className="text-gray-500 hidden md:inline">Drag: orbit · Wheel: zoom · Click: select</span><button onClick={importMapIntoEditor} className="px-3 py-1.5 rounded bg-blue-600 hover:bg-blue-500 text-white text-[11px] whitespace-nowrap">Import map to main Scene</button></div></div><div ref={hostRef} className="flex-1 min-h-0 relative bg-[#9eb6c8]"/></section>
    <aside className="w-64 shrink-0 border-l border-[#30343c] bg-[#1d2026] p-3 overflow-auto"><div className="text-xs font-semibold mb-3">Inspector</div>{selectedObject?<><div className="text-xs text-blue-200 mb-3">{selectedObject.kind || (selectedObject.collide?'Game Object':'Decoration')}_{String(selectedObject.id+1).padStart(3,'0')}</div><div className="space-y-3 text-[11px]">{[['Position X',selectedObject.x],['Position Y',selectedObject.y],['Position Z',selectedObject.z],['Size X',selectedObject.sx],['Size Y',selectedObject.sy],['Size Z',selectedObject.sz]].map(([label,value])=><div key={String(label)} className="flex justify-between border-b border-[#30343c] pb-2"><span className="text-gray-500">{label}</span><span>{Number(value).toFixed(2)}</span></div>)}<div className="flex justify-between"><span className="text-gray-500">Color</span><span>#{selectedObject.color.toString(16).padStart(6,'0')}</span></div><div className="flex justify-between"><span className="text-gray-500">Collision</span><span>{selectedObject.collide?'Yes':'No'}</span></div></div></>:<p className="text-[11px] leading-5 text-gray-500">برای دیدن مشخصات، یک آبجکت را در صحنه یا Hierarchy انتخاب کن.</p>}<div className="mt-5 p-2 rounded bg-[#252a33] text-[10px] leading-5 text-gray-500">این نسخه هندسه بلوکی تولیدشده توسط فایل‌های واقعی maps.js و builders.js را نمایش می‌دهد. تغییر Transform در این مرحله فعال نیست.</div></aside>
  </div>;
}
