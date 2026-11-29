import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Box, Code2, FileAudio, FileBox, FileImage, Gauge, Info, Palette, Package, Plus, Search, Star, Terminal, Trash2, Upload, XCircle } from 'lucide-react';
import { useStore } from '../engine/store';
import { engine } from '../engine/engine';
import type { Stats } from '../engine/engine';
import { importFiles } from '../engine/importer';
import { MATERIAL_DEFAULTS } from '../engine/components';
import type { Asset } from '../engine/types';
import { IconBtn, Menu, MenuItem } from './ui';

type Tab = 'project' | 'console' | 'profiler';

export default function BottomPanel() {
  const [tab, setTab] = useState<Tab>('project');
  const logs = useStore((s) => s.logs);
  const errors = logs.filter((l) => l.level === 'error').length;
  const prevErr = useRef(0);
  useEffect(() => {
    if (errors > prevErr.current) setTab('console');
    prevErr.current = errors;
  }, [errors]);
  const T = (id: Tab, label: string, icon: React.ReactNode, badge?: number) => (
    <button
      onClick={() => setTab(id)}
      className={`flex items-center gap-1.5 px-3 h-full text-xs border-r border-[#2a2c31] ${tab === id ? 'bg-[#2b2d33] text-white border-t-2 border-t-[#4d8dff]' : 'text-gray-400 hover:text-gray-200'}`}
    >
      {icon}
      {label}
      {!!badge && <span className="bg-red-600 text-white rounded-full px-1.5 text-[10px]">{badge}</span>}
    </button>
  );
  return (
    <div className="flex flex-col h-full bg-[#1e1f23]">
      <div className="h-8 shrink-0 flex items-stretch border-b border-[#2a2c31]">
        {T('project', 'Project', <Package size={13} />)}
        {T('console', 'Console', <Terminal size={13} />, errors)}
        {T('profiler', 'Profiler', <Gauge size={13} />)}
      </div>
      <div className="flex-1 min-h-0">
        {tab === 'project' && <ProjectPanel />}
        {tab === 'console' && <ConsolePanel />}
        {tab === 'profiler' && <ProfilerPanel />}
      </div>
    </div>
  );
}

/* ----------------------------- Project ----------------------------- */
const FILTERS = [
  ['all', 'All Assets'], ['fav', '★ Favorites'], ['script', 'Scripts'], ['material', 'Materials'], ['prefab', 'Prefabs'], ['texture', 'Textures'], ['model', 'Models'], ['audio', 'Audio'],
] as const;

function AssetIcon({ a }: { a: Asset }) {
  if (a.type === 'texture') return <img src={a.data} className="w-full h-full object-cover" />;
  if (a.type === 'material') {
    return <div className="w-10 h-10 rounded-full shadow-inner" style={{ background: `radial-gradient(circle at 30% 30%, #fff8, ${a.data.color} 55%, #000a)` , boxShadow: a.data.emissive !== '#000000' ? `0 0 12px ${a.data.emissive}` : undefined }} />;
  }
  const M = { script: Code2, prefab: Package, model: FileBox, audio: FileAudio, texture: FileImage, material: Palette }[a.type];
  const color = { script: 'text-emerald-400', prefab: 'text-sky-400', model: 'text-orange-400', audio: 'text-pink-400', texture: 'text-purple-400', material: '' }[a.type];
  return <M size={28} className={color} />;
}

function ProjectPanel() {
  const assets = useStore((s) => s.assets);
  const selected = useStore((s) => s.selectedAsset);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [q, setQ] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const st = useStore.getState;
  const list = assets.filter((a) => (filter === 'all' ? true : filter === 'fav' ? a.favorite : a.type === filter) && a.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="flex h-full">
      <div className="w-36 shrink-0 border-r border-[#2a2c31] py-1 overflow-auto">
        {FILTERS.map(([id, label]) => (
          <button key={id} onClick={() => setFilter(id)} className={`block w-full text-left px-3 py-1 text-xs ${filter === id ? 'bg-[#2c4f8f] text-white' : 'text-gray-300 hover:bg-[#2a2d33]'}`}>
            {label}
            <span className="float-right text-gray-500">{id === 'all' ? assets.length : id === 'fav' ? assets.filter((a) => a.favorite).length : assets.filter((a) => a.type === id).length}</span>
          </button>
        ))}
      </div>
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center gap-2 px-2 h-9 shrink-0 border-b border-[#2a2c31]">
          <Menu trigger={<IconBtn title="Create asset"><Plus size={14} /> Create</IconBtn>}>
            {(close) => (
              <>
                <MenuItem icon={<Code2 size={13} />} onClick={() => {
                  const n = assets.filter((a) => a.type === 'script').length + 1;
                  const name = `NewScript${n}`;
                  const id = st().addAsset({
                    name, type: 'script',
                    content: `class ${name} extends NovaBehaviour {\n  speed = 1;\n\n  start() {\n    Debug.log("${name} started on " + this.gameObject.name);\n  }\n\n  update() {\n    // runs every frame\n  }\n}\n`,
                  });
                  st().set({ openScript: id, view: 'script' });
                  close();
                }}>Script</MenuItem>
                <MenuItem icon={<Palette size={13} />} onClick={() => { st().addAsset({ name: 'New Material', type: 'material', data: { ...MATERIAL_DEFAULTS } }); close(); }}>Material</MenuItem>
              </>
            )}
          </Menu>
          <IconBtn title="Import assets (JS scripts, PNG/JPG, GLB/GLTF/OBJ, WAV/MP3/OGG)" onClick={() => file.current?.click()}><Upload size={14} /> Import</IconBtn>
          <input ref={file} type="file" multiple hidden accept=".js,.cs,.png,.jpg,.jpeg,.webp,.gif,.glb,.gltf,.obj,.fbx,.wav,.mp3,.ogg,.tga,.hdr,.exr" onChange={(e) => { if (e.target.files) importFiles(e.target.files); e.target.value = ''; }} />
          <div className="flex items-center gap-1.5 bg-[#15161a] border border-[#2e3036] rounded px-2 ml-auto w-56 focus-within:border-[#4d8dff]">
            <Search size={12} className="text-gray-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search assets…" className="flex-1 bg-transparent py-1 text-xs outline-none text-gray-100" />
          </div>
        </div>
        <div
          className="flex-1 overflow-auto p-2 flex flex-wrap content-start gap-2"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files); }}
          onClick={(e) => e.target === e.currentTarget && st().selectAsset(null)}
        >
          {list.length === 0 && <div className="text-xs text-gray-500 p-4">No assets. Drop files here or use Import / Create.</div>}
          {list.map((a) => (
            <div
              key={a.id}
              draggable
              onDragStart={(e) => e.dataTransfer.setData('nova/asset', a.id)}
              onClick={() => st().selectAsset(a.id)}
              onDoubleClick={() => {
                if (a.type === 'script') st().set({ openScript: a.id, view: 'script' });
                else if (a.type === 'prefab' || a.type === 'model') st().instantiateAsset(a.id);
              }}
              className={`group relative w-[84px] rounded border p-1.5 cursor-pointer ${selected === a.id ? 'border-[#4d8dff] bg-[#25395e]' : 'border-transparent hover:bg-[#2a2d33]'}`}
              title={`${a.name} (${a.type})`}
            >
              <div className="h-14 rounded bg-[#15161a] flex items-center justify-center overflow-hidden">
                <AssetIcon a={a} />
              </div>
              <div className="mt-1 text-[11px] text-gray-200 text-center truncate">{a.name}</div>
              <div className="text-[9px] text-gray-500 text-center uppercase">{a.type}</div>
              <button className={`absolute top-1 left-1 ${a.favorite ? 'text-yellow-400' : 'text-gray-600 opacity-0 group-hover:opacity-100'}`} onClick={(e) => { e.stopPropagation(); st().updateAsset(a.id, { favorite: !a.favorite }); }}>
                <Star size={12} fill={a.favorite ? 'currentColor' : 'none'} />
              </button>
              <button className="absolute top-1 right-1 text-gray-500 opacity-0 group-hover:opacity-100 hover:text-red-400" onClick={(e) => { e.stopPropagation(); st().deleteAsset(a.id); }}>
                <Trash2 size={12} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ----------------------------- Console ----------------------------- */
function ConsolePanel() {
  const logs = useStore((s) => s.logs);
  const [lv, setLv] = useState({ log: true, warn: true, error: true });
  const [open, setOpen] = useState<number | null>(null);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => end.current?.scrollIntoView({ block: 'end' }), [logs.length]);
  const count = (l: string) => logs.filter((x) => x.level === l).reduce((a, b) => a + b.count, 0);
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-1 px-2 h-8 shrink-0 border-b border-[#2a2c31]">
        <IconBtn onClick={() => useStore.getState().clearLogs()}><Trash2 size={13} /> Clear</IconBtn>
        <div className="w-px h-4 bg-[#33363c] mx-1" />
        <IconBtn active={lv.log} onClick={() => setLv({ ...lv, log: !lv.log })}><Info size={13} /> {count('log')}</IconBtn>
        <IconBtn active={lv.warn} onClick={() => setLv({ ...lv, warn: !lv.warn })}><AlertTriangle size={13} className="text-yellow-400" /> {count('warn')}</IconBtn>
        <IconBtn active={lv.error} onClick={() => setLv({ ...lv, error: !lv.error })}><XCircle size={13} className="text-red-400" /> {count('error')}</IconBtn>
      </div>
      <div className="flex-1 overflow-auto font-mono text-[11px]">
        {logs.filter((l) => lv[l.level]).map((l) => (
          <div key={l.id} onClick={() => setOpen(open === l.id ? null : l.id)} className={`px-2 py-1 border-b border-[#25272b] cursor-default ${l.level === 'error' ? 'bg-red-950/30 text-red-300' : l.level === 'warn' ? 'bg-yellow-950/20 text-yellow-200' : 'text-gray-300'}`}>
            <span className="text-gray-500 mr-2">{new Date(l.time).toLocaleTimeString()}</span>
            {l.msg}
            {l.count > 1 && <span className="ml-2 bg-[#33363d] rounded-full px-1.5 text-[10px] text-gray-300">{l.count}</span>}
            {open === l.id && l.stack && <pre className="mt-1 text-[10px] text-gray-400 whitespace-pre-wrap">{l.stack}</pre>}
          </div>
        ))}
        <div ref={end} />
      </div>
    </div>
  );
}

/* ----------------------------- Profiler ----------------------------- */
function ProfilerPanel() {
  const [s, setS] = useState<Stats>(engine.stats);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const t = setInterval(() => {
      setS({ ...engine.stats });
      const c = cv.current;
      if (!c) return;
      const ctx = c.getContext('2d')!;
      const w = (c.width = c.clientWidth), h = (c.height = c.clientHeight);
      ctx.fillStyle = '#15161a';
      ctx.fillRect(0, 0, w, h);
      const hist = engine.history;
      const max = 50;
      [16.7, 33.3].forEach((ms) => {
        const y = h - (ms / max) * h;
        ctx.strokeStyle = ms < 20 ? '#2f5b3a' : '#5b4a2f';
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
        ctx.fillStyle = '#777'; ctx.font = '9px sans-serif'; ctx.fillText(`${ms.toFixed(0)}ms`, 3, y - 2);
      });
      const bw = w / 150;
      hist.forEach((v, i) => {
        const bh = Math.min(h, (v / max) * h);
        ctx.fillStyle = v < 17.5 ? '#3ecf6b' : v < 34 ? '#e0b23e' : '#e5534b';
        ctx.fillRect(i * bw, h - bh, Math.max(1, bw - 1), bh);
      });
    }, 250);
    return () => clearInterval(t);
  }, []);
  const Item = ({ k, v }: { k: string; v: string }) => (
    <div className="flex justify-between gap-4 text-[11px] py-0.5 border-b border-[#25272b]">
      <span className="text-gray-400">{k}</span>
      <span className="font-mono text-gray-100">{v}</span>
    </div>
  );
  return (
    <div className="flex h-full gap-3 p-2">
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="text-[11px] text-gray-400 mb-1">Frame time (last 150 frames) — {s.fps.toFixed(0)} FPS · {s.ms.toFixed(2)} ms</div>
        <canvas ref={cv} className="flex-1 w-full rounded border border-[#2e3036] min-h-0" />
      </div>
      <div className="w-56 shrink-0 overflow-auto">
        <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">CPU</div>
        <Item k="Scripts" v={`${s.scriptMs.toFixed(2)} ms`} />
        <Item k="Physics" v={`${s.physicsMs.toFixed(2)} ms`} />
        <Item k="Render submit" v={`${s.renderMs.toFixed(2)} ms`} />
      </div>
      <div className="w-56 shrink-0 overflow-auto">
        <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Rendering & Memory</div>
        <Item k="Draw calls" v={String(s.calls)} />
        <Item k="Triangles" v={s.tris.toLocaleString()} />
        <Item k="Geometries" v={String(s.geoms)} />
        <Item k="Textures" v={String(s.textures)} />
        <Item k="JS heap" v={s.heapMB ? `${s.heapMB.toFixed(1)} MB` : 'n/a'} />
      </div>
      <div className="w-48 shrink-0 overflow-auto">
        <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-1">Scene</div>
        <Item k="Objects" v={String(s.objects)} />
        <Item k="Colliders" v={String(s.bodies)} />
        <Item k="Running scripts" v={String(s.scripts)} />
        <Item k="Live particles" v={String(s.particles)} />
      </div>
    </div>
  );
}
void Box;
