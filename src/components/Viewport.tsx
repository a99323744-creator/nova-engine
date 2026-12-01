import { useEffect, useMemo, useRef, useState } from 'react';
import { Code2, Crosshair, Grid3x3, Magnet, Maximize, Move, Rotate3d, Scaling, Box, Gamepad2, Boxes, ExternalLink, RefreshCw } from 'lucide-react';
import { engine } from '../engine/engine';
import type { Stats } from '../engine/engine';
import { useStore } from '../engine/store';
import { buildBlockOpsScene } from '../integrations/blockops/importScenes';
import type { BlockOpsMapId } from '../integrations/blockops/importScenes';
import { IconBtn } from './ui';
import ScriptEditor from './ScriptEditor';

const isBlockOpsRoot = (name: string) => name.startsWith('[BLOCK OPS] ');

function activateRoots(activeRootId: string | null) {
  const s = useStore.getState();
  const nodes = { ...s.nodes };
  for (const id of s.rootIds) {
    const root = nodes[id];
    if (!root) continue;
    const isGameRoot = isBlockOpsRoot(root.name);
    nodes[id] = { ...root, active: activeRootId ? id === activeRootId : !isGameRoot };
  }
  useStore.setState({ nodes, dirty: true, selection: [], selectedAsset: null });
}

function openBlockOpsMap(mapId: BlockOpsMapId) {
  const st = useStore.getState();
  const expectedName = mapId === 'base' ? '[BLOCK OPS] Abandoned Military Base' : '[BLOCK OPS] Blocky Desert Town';
  let rootId = Object.values(st.nodes).find((n) => n.name === expectedName)?.id || null;
  if (!rootId) {
    const built = buildBlockOpsScene(mapId);
    rootId = st.addNodeSubtree(built.nodes, built.rootId, null);
    st.log('log', `Imported ${built.objectCount.toLocaleString()} editable objects from ${expectedName.replace('[BLOCK OPS] ', '')}.`);
  }
  activateRoots(rootId);
  useStore.setState({ gameScene: mapId, view: 'scene', play: 'edit' });
  st().select(rootId);
  window.requestAnimationFrame(() => engine.focusSelection());
}

function openUiScene(scene: 'nova' | 'menu' | 'mission') {
  activateRoots(null);
  useStore.setState({ gameScene: scene, view: 'scene', play: 'edit' });
}

function makeGameUiDocument(files: ReturnType<typeof useStore.getState>['importedFiles'], scene: 'menu' | 'mission') {
  const htmlFile = files.find((f) => f.path.toLowerCase() === 'index.html');
  const cssFile = files.find((f) => f.path.toLowerCase().endsWith('/style.css') && f.path.toLowerCase().includes('/game/'))
    || files.find((f) => f.path.toLowerCase().endsWith('style.css'));
  if (!htmlFile) return '';
  try {
    const doc = new DOMParser().parseFromString(htmlFile.content, 'text/html');
    const game = doc.querySelector('#game');
    if (!game) return '';
    game.querySelectorAll('.screen').forEach((el) => el.classList.remove('active'));
    const target = game.querySelector(scene === 'menu' ? '#screen-main' : '#screen-play');
    target?.classList.add('active');
    game.querySelectorAll('script').forEach((el) => el.remove());
    const css = cssFile?.content || '';
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}\nhtml,body{margin:0;width:100%;height:100%;overflow:auto;background:#101318}#game{position:relative!important;width:100%!important;height:100%!important;min-height:100vh;overflow:auto!important}#game canvas{display:none!important}</style></head><body>${game.outerHTML}</body></html>`;
  } catch {
    return '';
  }
}

export default function Viewport() {
  const ref = useRef<HTMLCanvasElement>(null);
  const view = useStore((s) => s.view);
  const tool = useStore((s) => s.tool);
  const space = useStore((s) => s.space);
  const shading = useStore((s) => s.shading);
  const projection = useStore((s) => s.projection);
  const prefs = useStore((s) => s.prefs);
  const play = useStore((s) => s.play);
  const openScript = useStore((s) => s.openScript);
  const scriptName = useStore((s) => s.assets.find((a) => a.id === s.openScript)?.name);
  const importedFiles = useStore((s) => s.importedFiles);
  const gameProjectKind = useStore((s) => s.gameProjectKind);
  const gameScene = useStore((s) => s.gameScene);
  const gamePreviewUrl = useStore((s) => s.gamePreviewUrl);
  const [stats, setStats] = useState<Stats>(engine.stats);
  const [urlDraft, setUrlDraft] = useState(gamePreviewUrl);
  const [runtimeError, setRuntimeError] = useState('');
  const st = useStore.getState;
  const isGamePreview = gameProjectKind === 'blockops' && (gameScene === 'menu' || gameScene === 'mission');
  const isRuntime = gameProjectKind === 'blockops' && gameScene === 'runtime';
  const uiPreview = useMemo(() => isGamePreview ? makeGameUiDocument(importedFiles, gameScene as 'menu' | 'mission') : '', [importedFiles, gameScene, isGamePreview]);

  useEffect(() => {
    if (!ref.current) return;
    try {
      engine.attach(ref.current);
    } catch (error: any) {
      const message = error?.message || String(error);
      setRuntimeError(`3D viewport could not start: ${message}. Check that WebGL is enabled in your browser.`);
      useStore.getState().log('error', `3D viewport startup failed: ${message}`);
      console.error('NOVA WebGL startup failed:', error);
    }
    const t = setInterval(() => setStats({ ...engine.stats }), 500);
    return () => clearInterval(t);
  }, []);

  useEffect(() => setUrlDraft(gamePreviewUrl), [gamePreviewUrl]);

  useEffect(() => {
    if (gameProjectKind === 'blockops' && gameScene === 'base') openBlockOpsMap('base');
  }, [gameProjectKind]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('nova/asset');
    if (!id || play !== 'edit') return;
    const a = st().assets.find((x) => x.id === id);
    if (!a) return;
    if (a.type === 'prefab' || a.type === 'model') st().instantiateAsset(a.id);
    else if (a.type === 'material' || a.type === 'script') {
      const nid = engine.pickAt(e.clientX, e.clientY);
      if (!nid) return st().log('warn', 'Drop the asset onto an object in the Scene view.');
      const n = st().nodes[nid];
      if (a.type === 'material') {
        const mr = n.comps.find((c) => c.type === 'MeshRenderer');
        if (mr) st().updateComp(nid, mr.id, { materialId: a.id });
      } else {
        st().addComp(nid, 'Script');
        const comp = st().nodes[nid].comps.filter((c) => c.type === 'Script').pop();
        if (comp) st().updateComp(nid, comp.id, { scriptId: a.id, vars: {} });
      }
      st().select(nid);
    }
  };

  const tab = (v: 'scene' | 'game' | 'script', label: string, icon: React.ReactNode) => (
    <button onClick={() => {
      if (v === 'game' && gameProjectKind === 'blockops') {
        useStore.setState({ gameScene: 'runtime', view: 'game', play: 'play' });
      } else st().set({ view: v });
    }} className={`flex items-center gap-1.5 px-3 h-full text-xs border-r border-[#2a2c31] ${view === v ? 'bg-[#2b2d33] text-white border-t-2 border-t-[#4d8dff]' : 'text-gray-400 hover:text-gray-200'}`}>
      {icon}{label}
    </button>
  );

  const gameSceneTab = (id: 'nova' | 'menu' | 'mission' | 'base' | 'desert', label: string) => (
    <button key={id} onClick={() => id === 'base' || id === 'desert' ? openBlockOpsMap(id) : openUiScene(id)}
      className={`h-full px-2.5 text-[10px] border-r border-[#2a2c31] whitespace-nowrap ${gameScene === id ? 'text-white bg-[#30343d] border-t-2 border-t-[#4d8dff]' : 'text-gray-400 hover:text-white'}`}>
      {label}
    </button>
  );

  const applyRuntimeUrl = () => {
    const value = urlDraft.trim();
    try {
      const parsed = new URL(value);
      if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported protocol');
      localStorage.setItem('nova.blockops.previewUrl', parsed.toString());
      useStore.setState({ gamePreviewUrl: parsed.toString() });
      setRuntimeError('');
    } catch { setRuntimeError('Enter a valid http:// or https:// URL.'); }
  };

  const runtimeUrl = (() => {
    try { const u = new URL(gamePreviewUrl); return ['http:', 'https:'].includes(u.protocol) ? u.toString() : ''; }
    catch { return ''; }
  })();

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#1b1c20]">
      <div className="h-8 shrink-0 flex items-stretch bg-[#1e1f23] border-b border-[#2a2c31] overflow-x-auto">
        {tab('scene', 'Scene', <Boxes size={13} />)}
        {tab('game', 'Game', <Gamepad2 size={13} />)}
        {openScript && tab('script', scriptName || 'Script', <Code2 size={13} />)}
        {gameProjectKind === 'blockops' && <>
          <div className="w-px h-5 my-auto bg-[#3a3d44] mx-1" />
          {gameSceneTab('nova', 'NOVA Scene')}
          {gameSceneTab('menu', 'Main Menu')}
          {gameSceneTab('mission', 'Mission Select')}
          {gameSceneTab('base', 'Military Base')}
          {gameSceneTab('desert', 'Desert Town')}
        </>}
        {view === 'script' && <button className="ml-auto px-3 text-xs text-gray-400 hover:text-white" onClick={() => st().set({ view: 'scene', openScript: null })}>Close script ×</button>}
      </div>

      <div className="relative flex-1 min-h-0">
        <canvas ref={ref} className={`absolute inset-0 w-full h-full block outline-none ${isGamePreview || isRuntime || view === 'script' ? 'invisible' : ''}`} tabIndex={0}
          onDragOver={(e) => e.preventDefault()} onDrop={onDrop} onContextMenu={(e) => e.preventDefault()} />

        {isGamePreview && (
          <div className="absolute inset-0 flex flex-col bg-[#101318]">
            <div className="h-8 shrink-0 px-3 flex items-center justify-between bg-[#202329] border-b border-[#30343c] text-[10px] text-gray-400">
              <span>{gameScene === 'menu' ? 'BLOCK OPS · Main Menu UI Preview' : 'BLOCK OPS · Mission Select UI Preview'}</span>
              <span className="text-amber-300">Static layout preview · Press Play for the live game</span>
            </div>
            {uiPreview ? <iframe title="BLOCK OPS UI Scene Preview" srcDoc={uiPreview} sandbox="allow-same-origin" className="flex-1 w-full border-0 bg-[#101318]" /> : <div className="flex-1 grid place-items-center text-xs text-gray-400">The imported index.html or style.css could not be found.</div>}
          </div>
        )}

        {isRuntime && (
          <div className="absolute inset-0 flex flex-col bg-[#101318]">
            <div className="h-9 shrink-0 px-2 flex items-center gap-2 bg-[#202329] border-b border-[#30343c]">
              <span className="text-[10px] text-emerald-300 whitespace-nowrap">LIVE GAME</span>
              <input value={urlDraft} onChange={(e) => setUrlDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') applyRuntimeUrl() }} placeholder="https://your-game-host/" className="min-w-0 flex-1 bg-[#111318] border border-[#3a414d] rounded px-2 py-1 text-[10px] text-gray-200 outline-none" />
              <button onClick={applyRuntimeUrl} className="px-2 py-1 rounded bg-[#303640] text-[10px] text-gray-200"><RefreshCw size={11}/></button>
              <button onClick={() => { useStore.setState({ gameScene: 'menu', view: 'scene', play: 'edit' }); }} className="px-2 py-1 rounded bg-red-700/70 text-[10px] text-white">Stop</button>
              <button onClick={() => window.open(runtimeUrl || gamePreviewUrl, '_blank', 'noopener,noreferrer')} className="p-1 text-gray-400 hover:text-white" title="Open game in new tab"><ExternalLink size={13}/></button>
            </div>
            {runtimeUrl ? <iframe key={runtimeUrl} title="BLOCK OPS Live Game" src={runtimeUrl} allow="autoplay; fullscreen; pointer-lock; gamepad" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" onError={() => setRuntimeError('The game could not be loaded in this frame. Open it in a new tab.')} className="flex-1 w-full border-0 bg-black" /> : <div className="flex-1 grid place-items-center text-xs text-red-300">Enter a valid http:// or https:// game URL.</div>}
            {runtimeError && <div className="absolute bottom-3 left-3 right-3 rounded bg-red-950/90 p-2 text-xs text-red-200">{runtimeError}</div>}
          </div>
        )}

        {!isGamePreview && !isRuntime && view === 'scene' && (
          <>
            <div className="absolute top-2 left-2 flex items-center gap-0.5 rounded-md bg-[#1e1f23]/90 border border-[#33363c] p-0.5 backdrop-blur">
              <IconBtn title="Move (W)" active={tool === 'translate'} onClick={() => st().setTool('translate')}><Move size={14} /></IconBtn>
              <IconBtn title="Rotate (E)" active={tool === 'rotate'} onClick={() => st().setTool('rotate')}><Rotate3d size={14} /></IconBtn>
              <IconBtn title="Scale (R)" active={tool === 'scale'} onClick={() => st().setTool('scale')}><Scaling size={14} /></IconBtn>
              <div className="w-px h-5 bg-[#33363c] mx-0.5" />
              <IconBtn title="Toggle local / global gizmo space" onClick={() => st().set({ space: space === 'local' ? 'world' : 'local' })}>{space === 'local' ? 'Local' : 'Global'}</IconBtn>
              <IconBtn title="Snap to grid (0.5 units / 15° / 0.1 scale)" active={prefs.snap} onClick={() => st().set({ prefs: { ...prefs, snap: !prefs.snap } })}><Magnet size={14} /></IconBtn>
            </div>
            <div className="absolute top-2 right-[118px] flex items-center gap-0.5 rounded-md bg-[#1e1f23]/90 border border-[#33363c] p-0.5 backdrop-blur">
              <IconBtn title="Shaded" active={shading === 'shaded'} onClick={() => st().set({ shading: 'shaded' })}><Box size={14} /> Shaded</IconBtn>
              <IconBtn title="Wireframe" active={shading === 'wireframe'} onClick={() => st().set({ shading: 'wireframe' })}>Wire</IconBtn>
              <div className="w-px h-5 bg-[#33363c] mx-0.5" />
              <IconBtn title="Perspective" active={projection === 'persp'} onClick={() => st().set({ projection: 'persp' })}>Persp</IconBtn>
              <IconBtn title="Orthographic" active={projection === 'ortho'} onClick={() => st().set({ projection: 'ortho' })}>Ortho</IconBtn>
              <div className="w-px h-5 bg-[#33363c] mx-0.5" />
              <IconBtn title="Toggle grid" active={prefs.showGrid} onClick={() => st().set({ prefs: { ...prefs, showGrid: !prefs.showGrid } })}><Grid3x3 size={14} /></IconBtn>
              <IconBtn title="Focus selection (F)" onClick={() => engine.focusSelection()}><Crosshair size={14} /></IconBtn>
              <IconBtn title="Reset camera" onClick={() => engine.resetCamera()}><Maximize size={14} /></IconBtn>
            </div>
            <div className="absolute bottom-2 left-2 text-[10px] text-gray-400 bg-black/40 rounded px-2 py-1 pointer-events-none leading-tight">LMB orbit · RMB pan · Wheel zoom · Click select · W/E/R transform · F focus</div>
          </>
        )}

        {view === 'game' && !isRuntime && (
          <div className="absolute inset-0 grid place-items-center bg-[#111318] text-center p-8">
            <div className="max-w-md"><Gamepad2 size={32} className="mx-auto mb-3 text-blue-400"/><div className="text-sm font-semibold text-gray-200">NOVA Game View</div><p className="mt-2 text-xs leading-5 text-gray-500">This is NOVA's built-in game camera preview. For BLOCK OPS, use the Play button to launch the imported game's live build from its original main menu.</p></div>
          </div>
        )}
        {view === 'script' && openScript && <ScriptEditor id={openScript} />}
        {!isGamePreview && !isRuntime && view !== 'script' && <div className="absolute bottom-2 right-2 text-[10px] font-mono text-gray-300 bg-black/50 rounded px-2 py-1 pointer-events-none leading-tight text-right">{stats.fps.toFixed(0)} FPS · {stats.ms.toFixed(1)} ms<br />{stats.calls} draw calls · {(stats.tris / 1000).toFixed(1)}k tris</div>}
        {play !== 'edit' && !isRuntime && <div className="absolute inset-0 border-2 border-[#4d8dff]/60 pointer-events-none" />}
      </div>
    </div>
  );
}
