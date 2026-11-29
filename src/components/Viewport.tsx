import { useEffect, useRef, useState } from 'react';
import { Code2, Crosshair, Grid3x3, Magnet, Maximize, Move, Rotate3d, Scaling, Box, Gamepad2, Boxes } from 'lucide-react';
import { engine } from '../engine/engine';
import type { Stats } from '../engine/engine';
import { useStore } from '../engine/store';
import { IconBtn } from './ui';
import ScriptEditor from './ScriptEditor';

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
  const [stats, setStats] = useState<Stats>(engine.stats);
  const st = useStore.getState;

  useEffect(() => {
    if (!ref.current) return;
    engine.attach(ref.current);
    const t = setInterval(() => setStats({ ...engine.stats }), 500);
    return () => clearInterval(t);
  }, []);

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
    <button
      onClick={() => st().set({ view: v })}
      className={`flex items-center gap-1.5 px-3 h-full text-xs border-r border-[#2a2c31] ${view === v ? 'bg-[#2b2d33] text-white border-t-2 border-t-[#4d8dff]' : 'text-gray-400 hover:text-gray-200'}`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="flex flex-col h-full min-h-0 bg-[#1b1c20]">
      <div className="h-8 shrink-0 flex items-stretch bg-[#1e1f23] border-b border-[#2a2c31]">
        {tab('scene', 'Scene', <Boxes size={13} />)}
        {tab('game', 'Game', <Gamepad2 size={13} />)}
        {openScript && tab('script', scriptName || 'Script', <Code2 size={13} />)}
        {view === 'script' && (
          <button className="ml-auto px-3 text-xs text-gray-400 hover:text-white" onClick={() => st().set({ view: 'scene', openScript: null })}>
            Close script ×
          </button>
        )}
      </div>

      <div className="relative flex-1 min-h-0">
        <canvas
          ref={ref}
          className="absolute inset-0 w-full h-full block outline-none"
          tabIndex={0}
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
          onContextMenu={(e) => e.preventDefault()}
        />

        {view === 'scene' && (
          <>
            <div className="absolute top-2 left-2 flex items-center gap-0.5 rounded-md bg-[#1e1f23]/90 border border-[#33363c] p-0.5 backdrop-blur">
              <IconBtn title="Move (W)" active={tool === 'translate'} onClick={() => st().setTool('translate')}><Move size={14} /></IconBtn>
              <IconBtn title="Rotate (E)" active={tool === 'rotate'} onClick={() => st().setTool('rotate')}><Rotate3d size={14} /></IconBtn>
              <IconBtn title="Scale (R)" active={tool === 'scale'} onClick={() => st().setTool('scale')}><Scaling size={14} /></IconBtn>
              <div className="w-px h-5 bg-[#33363c] mx-0.5" />
              <IconBtn title="Toggle local / global gizmo space" onClick={() => st().set({ space: space === 'local' ? 'world' : 'local' })}>
                {space === 'local' ? 'Local' : 'Global'}
              </IconBtn>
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
            <div className="absolute bottom-2 left-2 text-[10px] text-gray-400 bg-black/40 rounded px-2 py-1 pointer-events-none leading-tight">
              LMB orbit · RMB pan · Wheel zoom · Click select (Ctrl/Shift multi) · F focus
            </div>
          </>
        )}

        <div className="absolute bottom-2 right-2 text-[10px] font-mono text-gray-300 bg-black/50 rounded px-2 py-1 pointer-events-none leading-tight text-right">
          {stats.fps.toFixed(0)} FPS · {stats.ms.toFixed(1)} ms<br />
          {stats.calls} draw calls · {(stats.tris / 1000).toFixed(1)}k tris
        </div>
        {view === 'game' && play === 'edit' && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 text-[11px] text-gray-200 bg-black/50 rounded px-3 py-1 pointer-events-none">
            Game preview — press Play to run scripts, physics and audio
          </div>
        )}
        {play !== 'edit' && (
          <div className="absolute inset-0 border-2 border-[#4d8dff]/60 pointer-events-none" />
        )}
        {view === 'script' && openScript && <ScriptEditor id={openScript} />}
      </div>
    </div>
  );
}
