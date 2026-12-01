import { BookOpen, FilePlus2, FolderOpen, Hammer, Pause, Play, Redo2, Save, Settings, SlidersHorizontal, SkipForward, Square, Undo2, Package2, FileArchive, Download } from 'lucide-react';
import { useStore } from '../engine/store';
import { engine } from '../engine/engine';
import { buildPlayer } from '../engine/build';
import { IconBtn } from './ui';

export default function Toolbar({ onImportZip, onExportZip }: { onImportZip?: () => void; onExportZip?: () => void }) {
  const play = useStore((s) => s.play);
  const dirty = useStore((s) => s.dirty);
  const name = useStore((s) => s.projectName);
  const gameProjectKind = useStore((s) => s.gameProjectKind);
  const gameScene = useStore((s) => s.gameScene);
  const importedRuntime = gameProjectKind === 'blockops' && gameScene === 'runtime';
  const canUndo = useStore((s) => s.past.length > 0);
  const canRedo = useStore((s) => s.future.length > 0);
  const st = useStore.getState;
  const dlg = (d: any) => useStore.setState({ dialog: d });
  const sep = <div className="w-px h-5 bg-[#33363c] mx-1" />;

  return (
    <div className="h-11 shrink-0 flex items-center px-2 gap-0.5 bg-[#25272c] border-b border-[#121316]">
      <div className="flex items-center gap-2 mr-3 pr-3 border-r border-[#33363c]">
        <div className="w-6 h-6 rounded bg-gradient-to-br from-[#4d8dff] to-[#9b5cff] flex items-center justify-center text-[11px] font-black text-white">N</div>
        <div className="leading-tight">
          <div className="text-xs font-bold tracking-widest text-gray-100">NOVA ENGINE</div>
          <div className="text-[10px] text-gray-400 max-w-[160px] truncate">{name}{dirty ? ' •' : ''}</div>
        </div>
      </div>

      <IconBtn title="New Project" onClick={() => dlg('new')}><FilePlus2 size={14} /> New</IconBtn>
      <IconBtn title="Open Project / Project Manager" onClick={() => dlg('projects')}><FolderOpen size={14} /> Open</IconBtn>
      <IconBtn title="Import the complete game project ZIP into the main Project panel" onClick={() => onImportZip?.()}><FileArchive size={14} /> Import ZIP</IconBtn>
      <IconBtn title="Export the imported game project with its original folder structure" onClick={() => onExportZip?.()}><Download size={14} /> Export ZIP</IconBtn>
      <IconBtn title="Save project (Ctrl+S)" onClick={() => { st().save(); st().log('log', `Saved "${name}".`); }}><Save size={14} /> Save</IconBtn>
      {sep}
      <IconBtn title="Undo (Ctrl+Z)" disabled={!canUndo || play !== 'edit'} onClick={() => st().undo()}><Undo2 size={14} /></IconBtn>
      <IconBtn title="Redo (Ctrl+Y)" disabled={!canRedo || play !== 'edit'} onClick={() => st().redo()}><Redo2 size={14} /></IconBtn>

      <div className="flex-1 flex justify-center">
        <div className="flex items-center gap-1 bg-[#1a1b1f] rounded-md p-0.5 border border-[#33363c]">
          <button
            title={gameProjectKind === 'blockops' ? 'Play imported BLOCK OPS build from its original main menu' : play === 'edit' ? 'Play' : 'Playing'}
            onClick={() => { if (gameProjectKind === 'blockops') { useStore.setState({ gameScene: 'runtime', view: 'game', play: 'play' }); } else if (play === 'edit') engine.play(); else if (play === 'paused') engine.pause(false); }}
            className={`h-7 w-9 rounded flex items-center justify-center ${(play === 'play' || importedRuntime) ? 'bg-[#2f6fe0] text-white' : 'text-gray-200 hover:bg-[#363940]'}`}
          >
            <Play size={15} fill="currentColor" />
          </button>
          <button
            title="Pause"
            disabled={gameProjectKind === 'blockops' || play === 'edit'}
            onClick={() => engine.pause(play !== 'paused')}
            className={`h-7 w-9 rounded flex items-center justify-center disabled:opacity-35 ${play === 'paused' ? 'bg-amber-600 text-white' : 'text-gray-200 hover:bg-[#363940]'}`}
          >
            <Pause size={15} fill="currentColor" />
          </button>
          <button title="Step one frame" disabled={gameProjectKind === 'blockops'} onClick={() => engine.step()} className="h-7 w-9 rounded flex items-center justify-center text-gray-200 hover:bg-[#363940] disabled:opacity-35">
            <SkipForward size={15} />
          </button>
          <button title="Stop" disabled={gameProjectKind === 'blockops' ? !importedRuntime : play === 'edit'} onClick={() => { if (gameProjectKind === 'blockops') useStore.setState({ gameScene: 'menu', view: 'scene', play: 'edit' }); else engine.stop(); }} className="h-7 w-9 rounded flex items-center justify-center text-gray-200 hover:bg-red-700/50 disabled:opacity-35">
            <Square size={14} fill="currentColor" />
          </button>
        </div>
      </div>

      <IconBtn title="Build standalone player with current Build Settings" onClick={() => buildPlayer()}><Hammer size={14} /> Build</IconBtn>
      <IconBtn title="Build Settings" onClick={() => dlg('build')}><Package2 size={14} /> Build Settings</IconBtn>
      {sep}
      <IconBtn title="Project Settings" onClick={() => dlg('settings')}><SlidersHorizontal size={14} /> Project</IconBtn>
      <IconBtn title="Preferences" onClick={() => dlg('prefs')}><Settings size={14} /></IconBtn>
      <IconBtn title="Help & Documentation" onClick={() => dlg('docs')}><BookOpen size={14} /></IconBtn>
    </div>
  );
}
