import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Box, Code2, FileAudio, FileBox, FileImage, Gauge, Info, Palette, Package, Plus, Search, Star, Terminal, Trash2, Upload, XCircle, Clapperboard, Activity, Clock3, Play, Pause, Square, KeyRound, Folder, FileCode2, Map as MapIcon, Boxes, FileText, FileCog, FileArchive, Music2, Image as ImageIcon } from 'lucide-react';
import { useStore } from '../engine/store';
import { engine } from '../engine/engine';
import type { Stats } from '../engine/engine';
import { importFiles } from '../engine/importer';
import { MATERIAL_DEFAULTS } from '../engine/components';
import type { Asset, ImportedFileCategory, ImportedProjectFile } from '../engine/types';
import { IconBtn, Menu, MenuItem } from './ui';

type Tab = 'project' | 'console' | 'animation' | 'animator' | 'timeline' | 'profiler';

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
        {T('animation', 'Animation', <Clapperboard size={13} />)}
        {T('animator', 'Animator', <Activity size={13} />)}
        {T('timeline', 'Timeline', <Clock3 size={13} />)}
        {T('profiler', 'Profiler', <Gauge size={13} />)}
      </div>
      <div className="flex-1 min-h-0">
        {tab === 'project' && <ProjectPanel />}
        {tab === 'console' && <ConsolePanel />}
        {tab === 'animation' && <AnimationPanel />}
        {tab === 'animator' && <AnimatorPanel />}
        {tab === 'timeline' && <TimelinePanel />}
        {tab === 'profiler' && <ProfilerPanel />}
      </div>
    </div>
  );
}


/* -------------------------- Animation tools ------------------------- */
function useSelectedAnimationNode() {
  const selection = useStore((s) => s.selection);
  const nodes = useStore((s) => s.nodes);
  const node = selection.length === 1 ? nodes[selection[0]] : null;
  const animator = node?.comps.find((c) => c.type === 'Animator') || null;
  return { node, animator };
}

function AnimationPanel() {
  const { node, animator } = useSelectedAnimationNode();
  const play = useStore((s) => s.play);
  const st = useStore.getState;
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(5);
  const [snap, setSnap] = useState(true);
  const update = (props: Record<string, any>) => { if (node && animator) st().updateComp(node.id, animator.id, props); };
  return (
    <div className="h-full flex flex-col bg-[#1b1c20] text-gray-200">
      <div className="h-9 shrink-0 border-b border-[#2a2c31] flex items-center gap-2 px-2">
        <button onClick={() => node && !animator && st().addComp(node.id, 'Animator')} disabled={!node || !!animator || play !== 'edit'} className="px-2 py-1 rounded bg-[#303640] hover:bg-[#3b4655] disabled:opacity-40 text-[11px]">Add Animator</button>
        <span className="text-[11px] text-gray-400">Selected: {node?.name || 'None'}</span>
        <span className="ml-auto text-[10px] text-gray-500">Procedural animation tools</span>
      </div>
      <div className="flex-1 min-h-0 grid grid-cols-[minmax(220px,1fr)_minmax(260px,2fr)]">
        <div className="border-r border-[#2a2c31] p-3 overflow-auto">
          <div className="text-[10px] uppercase tracking-wider text-gray-500 mb-2">Animation Properties</div>
          {!node ? <div className="text-xs text-gray-500">Select one object in the Hierarchy to edit its animation.</div> : !animator ? <div className="text-xs text-gray-400 leading-5">This object has no Animator component yet. Add one to use NOVA's procedural motion presets.</div> : <div className="space-y-3">
            <div className="text-xs font-semibold">{node.name}</div>
            <label className="block text-[10px] text-gray-500">Motion Preset<select value={animator.props.preset || 'spin'} onChange={(e) => update({ preset: e.target.value })} className="mt-1 w-full bg-[#121419] border border-[#3a414d] rounded px-2 py-1.5 text-xs"><option value="spin">Spin</option><option value="bob">Bob</option><option value="pulse">Pulse</option><option value="orbit">Orbit</option></select></label>
            <label className="block text-[10px] text-gray-500">Speed <div className="flex items-center gap-2 mt-1"><input type="range" min="0" max="10" step="0.1" value={animator.props.speed ?? 1} onChange={(e) => update({ speed: Number(e.target.value) })} className="flex-1 accent-blue-500"/><span className="w-10 text-right text-gray-300">{Number(animator.props.speed ?? 1).toFixed(1)}</span></div></label>
            <label className="block text-[10px] text-gray-500">Amplitude <div className="flex items-center gap-2 mt-1"><input type="range" min="0" max="5" step="0.1" value={animator.props.amplitude ?? 1} onChange={(e) => update({ amplitude: Number(e.target.value) })} className="flex-1 accent-blue-500"/><span className="w-10 text-right text-gray-300">{Number(animator.props.amplitude ?? 1).toFixed(1)}</span></div></label>
            <div className="text-[10px] text-emerald-300">Animator component is connected to Play mode.</div>
          </div>}
        </div>
        <div className="min-w-0 flex flex-col">
          <div className="h-9 shrink-0 border-b border-[#2a2c31] flex items-center gap-2 px-2">
            <button onClick={() => setTime(0)} className="p-1.5 rounded hover:bg-[#303640]" title="Go to start"><Square size={12}/></button>
            <button onClick={() => st().play === 'edit' ? engine.play() : engine.pause(st().play !== 'paused')} className="p-1.5 rounded hover:bg-[#303640]" title="Preview with Play mode">{play === 'play' ? <Pause size={13}/> : <Play size={13}/>}</button>
            <span className="text-[10px] text-gray-500">{time.toFixed(2)} s</span>
            <span className="ml-auto text-[10px] text-gray-500">Duration</span><input type="number" min="1" max="60" step="1" value={duration} onChange={(e) => setDuration(Math.max(1, Number(e.target.value) || 1))} className="w-14 bg-[#121419] border border-[#3a414d] rounded px-1.5 py-1 text-[10px]"/>
          </div>
          <div className="flex-1 min-h-0 overflow-auto p-3">
            <div className="flex justify-between text-[10px] text-gray-500 mb-2"><span>Track</span><span>{duration.toFixed(0)} seconds</span></div>
            <div className="relative h-8 border-y border-[#30343c] bg-[#202329] mb-2" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setTime(Math.max(0, Math.min(duration, ((e.clientX-r.left)/r.width)*duration))); }}>
              {Array.from({length: Math.min(duration+1, 21)}, (_,i) => <div key={i} className="absolute top-0 bottom-0 border-l border-[#444b56]" style={{left:`${(i/Math.min(duration,20))*100}%`}}><span className="absolute top-1 left-1 text-[9px] text-gray-500">{Math.round((i/Math.min(duration,20))*duration)}</span></div>)}
              <div className="absolute top-0 bottom-0 w-px bg-orange-400" style={{left:`${(time/duration)*100}%`}}/>
            </div>
            {animated.length ? animated.map((n) => { const a=n.comps.find(c=>c.type==='Animator')!; return <button key={n.id} onClick={() => st().select(n.id)} className={`w-full h-8 mb-1 flex items-center gap-2 px-2 rounded text-left text-[11px] ${node?.id===n.id?'bg-[#294574]':'bg-[#242830] hover:bg-[#303640]'}`}><KeyRound size={12} className="text-purple-300"/><span className="truncate flex-1">{n.name}</span><span className="text-[10px] text-gray-400">{a.props.preset || 'spin'}</span><span className="w-2 h-2 rounded-full bg-purple-400"/></button>; }) : <div className="text-xs text-gray-500 py-6 text-center">No Animator tracks. Add an Animator component to an object.</div>}
            <div className="mt-3 flex items-center gap-2 text-[10px] text-gray-500"><input type="checkbox" checked={snap} onChange={e=>setSnap(e.target.checked)}/> Snap timeline ruler · Scrub to inspect time</div>
            <div className="mt-3 text-[10px] text-amber-300/80">NOVA currently supports procedural Animator presets (Spin, Bob, Pulse, Orbit). This panel is a timeline-style preview and does not yet author skeletal clips or transform keyframes.</div>
          </div>
          <div className="h-8 border-t border-[#2a2c31] flex items-center px-2 gap-2"><input type="range" min="0" max={duration} step={snap ? 0.1 : 0.01} value={time} onChange={e=>setTime(Number(e.target.value))} className="flex-1 accent-blue-500"/><span className="text-[10px] text-gray-500">{time.toFixed(2)} / {duration}s</span></div>
        </div>
      </div>
    </div>
  );
}

function AnimatorPanel() {
  const nodes = useStore((s) => s.nodes);
  const st = useStore.getState;
  const animated = Object.values(nodes).filter((n) => n.comps.some((c) => c.type === 'Animator'));
  return <div className="h-full overflow-auto bg-[#1b1c20] p-3 text-gray-200">
    <div className="text-xs font-semibold mb-1">Animator Overview</div><p className="text-[10px] text-gray-500 mb-3">All scene objects using procedural animation.</p>
    {animated.length ? <div className="space-y-1">{animated.map(n=>{const a=n.comps.find(c=>c.type==='Animator')!;return <button key={n.id} onClick={()=>{st().select(n.id);}} className="w-full flex items-center gap-3 rounded border border-[#30343c] bg-[#202329] hover:bg-[#2b3039] px-3 py-2 text-left"><Activity size={14} className="text-purple-300"/><span className="text-xs flex-1">{n.name}</span><span className="text-[10px] text-gray-400 uppercase">{a.props.preset || 'spin'}</span><span className="text-[10px] text-gray-500">×{a.props.speed ?? 1}</span></button>})}</div> : <div className="text-xs text-gray-500 border border-dashed border-[#3a414d] rounded p-6 text-center">No Animator components in this scene yet.</div>}
  </div>;
}

function TimelinePanel() {
  const nodes = useStore((s) => s.nodes);
  const selection = useStore((s) => s.selection);
  const st = useStore.getState;
  const [frame, setFrame] = useState(0);
  const [fps, setFps] = useState(30);
  const tracks = Object.values(nodes).filter(n => selection.includes(n.id) || n.comps.some(c => c.type === 'Animator'));
  return <div className="h-full flex flex-col bg-[#1b1c20] text-gray-200">
    <div className="h-9 shrink-0 flex items-center gap-2 px-2 border-b border-[#2a2c31]"><span className="text-[11px] font-semibold">Timeline</span><span className="text-[10px] text-gray-500">Frame {frame}</span><div className="ml-auto flex items-center gap-2 text-[10px] text-gray-400">FPS <select value={fps} onChange={e=>setFps(Number(e.target.value))} className="bg-[#121419] border border-[#3a414d] rounded px-1 py-1"><option>24</option><option>30</option><option>60</option></select></div></div>
    <div className="flex-1 min-h-0 overflow-auto p-3"><div className="flex items-center gap-2 mb-3"><input type="range" min="0" max="300" value={frame} onChange={e=>setFrame(Number(e.target.value))} className="flex-1 accent-blue-500"/><span className="text-[10px] font-mono w-20 text-right">{(frame/fps).toFixed(2)}s</span></div>
      {tracks.length ? tracks.map(n=><button key={n.id} onClick={()=>st().select(n.id)} className={`w-full flex items-center gap-2 px-2 py-2 mb-1 rounded text-xs ${selection.includes(n.id)?'bg-[#294574]':'bg-[#242830] hover:bg-[#303640]'}`}><Box size={12}/><span className="flex-1 text-left">{n.name}</span><span className="text-[10px] text-gray-500">{n.comps.some(c=>c.type==='Animator')?'Animator track':'Transform'}</span></button>) : <div className="text-xs text-gray-500 text-center p-6">Select objects in Hierarchy to show their timeline tracks.</div>}
      <div className="text-[10px] text-amber-300/80 mt-3">Frame navigation and track overview are available. Full keyframe recording, curve editing and skeletal animation are future engine features.</div>
    </div>
  </div>;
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

const GAME_FILE_CATEGORIES: { id: 'all' | ImportedFileCategory; label: string; icon: React.ReactNode }[] = [
  { id: 'all', label: 'All Game Files', icon: <Folder size={13}/> },
  { id: 'scripts', label: 'JavaScript / TypeScript', icon: <FileCode2 size={13}/> },
  { id: 'maps', label: 'Maps & World', icon: <MapIcon size={13}/> },
  { id: 'objects', label: 'Object Builders', icon: <Boxes size={13}/> },
  { id: 'models', label: '3D Models', icon: <FileBox size={13}/> },
  { id: 'textures', label: 'Textures & Images', icon: <ImageIcon size={13}/> },
  { id: 'audio', label: 'Audio', icon: <Music2 size={13}/> },
  { id: 'styles', label: 'Styles', icon: <Palette size={13}/> },
  { id: 'config', label: 'Configuration', icon: <FileCog size={13}/> },
  { id: 'docs', label: 'Documentation', icon: <FileText size={13}/> },
  { id: 'other', label: 'Other Files', icon: <FileArchive size={13}/> },
];

function ProjectPanel() {
  const importedFiles = useStore((s) => s.importedFiles);
  const [section, setSection] = useState<'game' | 'assets'>(importedFiles.length ? 'game' : 'assets');
  useEffect(() => { if (importedFiles.length) setSection('game'); }, [importedFiles.length]);
  return <div className="h-full min-h-0 flex flex-col">
    <div className="h-8 shrink-0 flex items-stretch border-b border-[#2a2c31] bg-[#191a1e]">
      <button onClick={() => setSection('game')} className={`px-3 text-[11px] border-r border-[#2a2c31] ${section === 'game' ? 'text-white border-t-2 border-t-blue-500 bg-[#25282f]' : 'text-gray-400 hover:text-white'}`}>Game Files {importedFiles.length > 0 ? `(${importedFiles.length})` : ''}</button>
      <button onClick={() => setSection('assets')} className={`px-3 text-[11px] border-r border-[#2a2c31] ${section === 'assets' ? 'text-white border-t-2 border-t-blue-500 bg-[#25282f]' : 'text-gray-400 hover:text-white'}`}>NOVA Assets</button>
      {importedFiles.length > 0 && <span className="ml-auto self-center mr-3 text-[10px] text-gray-500">{useStore.getState().importedProjectName}</span>}
    </div>
    <div className="flex-1 min-h-0">{section === 'game' ? <GameFilesPanel/> : <AssetsPanel/>}</div>
  </div>;
}

function GameFilesPanel() {
  const files = useStore((s) => s.importedFiles);
  const projectName = useStore((s) => s.importedProjectName);
  const activePath = useStore((s) => s.activeImportedFile);
  const [category, setCategory] = useState<'all' | ImportedFileCategory>('all');
  const [query, setQuery] = useState('');
  const st = useStore.getState;
  const filtered = files.filter((f) => (category === 'all' || f.category === category) && `${f.path} ${f.name}`.toLowerCase().includes(query.toLowerCase()));
  const grouped = GAME_FILE_CATEGORIES.filter((c) => c.id !== 'all' && files.some((f) => f.category === c.id));
  const fmtSize = (n: number) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n/1024).toFixed(1)} KB` : `${(n/1048576).toFixed(2)} MB`;
  const open = (f: ImportedProjectFile) => st().set({ activeImportedFile: f.path, view: 'script', selectedAsset: null, selection: [] });
  if (!files.length) return <div className="h-full grid place-items-center p-6 text-center"><div><Folder size={28} className="mx-auto text-gray-600 mb-2"/><div className="text-xs text-gray-300">No game project imported</div><p className="text-[10px] text-gray-500 mt-1">از دکمه Import ZIP در نوار بالای NOVA استفاده کن تا کل پروژه بازی وارد شود.</p></div></div>;
  return <div className="h-full min-h-0 flex">
    <aside className="w-52 shrink-0 border-r border-[#2a2c31] overflow-auto bg-[#1a1b1f] py-1">
      <div className="px-3 py-2 text-[10px] uppercase tracking-wider text-gray-500 truncate" title={projectName}>{projectName || 'Imported Game'}</div>
      {GAME_FILE_CATEGORIES.map((c) => {
        const count = c.id === 'all' ? files.length : files.filter((f) => f.category === c.id).length;
        return <button key={c.id} onClick={() => setCategory(c.id)} className={`w-full flex items-center gap-2 px-3 py-1.5 text-left text-[11px] ${category === c.id ? 'bg-[#294574] text-white' : 'text-gray-300 hover:bg-[#292d35]'}`}>
          <span className="text-gray-400">{c.icon}</span><span className="flex-1 truncate">{c.label}</span><span className="text-[9px] text-gray-500">{count}</span>
        </button>;
      })}
      <div className="mt-3 px-3 text-[9px] text-gray-600">{grouped.length} categories detected</div>
    </aside>
    <div className="flex-1 min-w-0 flex flex-col">
      <div className="h-9 shrink-0 flex items-center gap-2 px-3 border-b border-[#2a2c31]">
        <span className="text-[11px] text-gray-200">{GAME_FILE_CATEGORIES.find((c) => c.id === category)?.label || 'Game Files'}</span>
        <span className="text-[10px] text-gray-600">{filtered.length} files</span>
        <div className="ml-auto flex items-center gap-1.5 bg-[#121419] border border-[#30343c] rounded px-2 w-52"><Search size={11} className="text-gray-500"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search project files…" className="w-full bg-transparent outline-none py-1 text-[10px]"/></div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto p-2">
        {filtered.length ? <div className="grid grid-cols-1 xl:grid-cols-2 gap-1">
          {filtered.map((f) => <button key={f.path} onClick={() => open(f)} onDoubleClick={() => open(f)} className={`min-w-0 flex items-center gap-2 text-left rounded px-2.5 py-2 border ${activePath === f.path ? 'border-blue-500/70 bg-[#25395e]' : 'border-transparent hover:border-[#343943] hover:bg-[#252930]'}`} title={f.path}>
            <span className="shrink-0 text-gray-400">{f.category === 'maps' ? <MapIcon size={15}/> : f.category === 'objects' ? <Boxes size={15}/> : f.category === 'scripts' ? <FileCode2 size={15}/> : f.category === 'textures' ? <ImageIcon size={15}/> : f.category === 'audio' ? <Music2 size={15}/> : f.category === 'docs' ? <FileText size={15}/> : <FileArchive size={15}/>}</span>
            <span className="min-w-0 flex-1"><span className="block truncate text-[11px] text-gray-200">{f.name}</span><span className="block truncate text-[9px] text-gray-500">{f.path}</span></span>
            <span className="shrink-0 text-[9px] text-gray-600">{fmtSize(f.size)}</span>
          </button>)}
        </div> : <div className="p-6 text-center text-[11px] text-gray-500">No matching files in this category.</div>}
      </div>
      <div className="h-6 shrink-0 px-3 border-t border-[#2a2c31] flex items-center text-[9px] text-gray-600">Double-click or select a source file to open it in the main editor. Original paths are preserved for ZIP export.</div>
    </div>
  </div>;
}

function AssetsPanel() {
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
