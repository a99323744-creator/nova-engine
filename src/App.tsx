import { useEffect, useRef, useState } from 'react';
import { useStore } from './engine/store';
import { engine } from './engine/engine';
import { lastProjectId, listProjects, loadProjectData } from './engine/projects';
import Toolbar from './components/Toolbar';
import Hierarchy from './components/Hierarchy';
import Viewport from './components/Viewport';
import Inspector from './components/Inspector';
import BottomPanel from './components/BottomPanel';
import Docs from './components/Docs';
import Player from './components/Player';
import ImportedFileEditor from './components/ImportedFileEditor';
import { readProjectZip, buildProjectZip } from './engine/projectArchive';
import { BuildDialog, NewProjectDialog, PrefsDialog, ProjectsDialog, SettingsDialog } from './components/Dialogs';
import { Splitter } from './components/ui';
import type { ProjectData } from './engine/types';

const LAYOUT = 'nova.layout';
const loadLayout = () => {
  try {
    return { left: 260, right: 320, bottom: 270, ...JSON.parse(localStorage.getItem(LAYOUT) || '{}') };
  } catch {
    return { left: 260, right: 320, bottom: 270 };
  }
};

function Editor() {
  const ready = useStore((s) => !!s.projectId);
  const dialog = useStore((s) => s.dialog);
  const projectName = useStore((s) => s.projectName);
  const objectCount = useStore((s) => Object.keys(s.nodes).length);
  const assetCount = useStore((s) => s.assets.length);
  const dirty = useStore((s) => s.dirty);
  const [layout, setLayout] = useState(loadLayout);
  const zipInput = useRef<HTMLInputElement>(null);
  const importedFileCount = useStore((s) => s.importedFiles.length);
  const activeImportedFile = useStore((s) => s.activeImportedFile);

  const importGameZip = async (file?: File) => {
    if (!file) return;
    try {
      const imported = await readProjectZip(file);
      const projectName = file.name.replace(/\.zip$/i, '') || 'Imported Game';
      const st = useStore.getState();
      st.setImportedProject(projectName, imported);
      useStore.setState({ projectName, activeImportedFile: null, view: 'scene' });
      st.save();
      const count = (category: string) => imported.filter((f) => f.category === category).length;
      const isBlockOps = useStore.getState().gameProjectKind === 'blockops';
      st.log('log', isBlockOps
        ? `BLOCK OPS project recognized: ${imported.length} original files imported. Main Menu, Mission Select, Military Base and Desert Town editor tabs are ready. Play opens the live build from its original menu.`
        : `Project imported: ${imported.length} files · ${count('scripts')} scripts · ${count('maps')} maps/world files · ${count('objects')} object builders · ${count('textures')} textures/assets.`);
    } catch (error: any) {
      useStore.getState().log('error', `ZIP import failed: ${error?.message || error}`);
      window.alert(`ZIP import failed: ${error?.message || error}`);
    }
  };

  const exportGameZip = () => {
    const st = useStore.getState();
    if (!st.importedFiles.length) { st.log('warn', 'No imported game project to export.'); return; }
    const blob = buildProjectZip(st.importedFiles);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${st.importedProjectName || st.projectName || 'nova-game-project'}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    st.log('log', `Exported ${st.importedFiles.length} project files to ZIP.`);
  };
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

  useEffect(() => {
    localStorage.setItem(LAYOUT, JSON.stringify(layout));
  }, [layout]);

  // project bootstrap
  useEffect(() => {
    const st = useStore.getState();
    const id = lastProjectId();
    const data = id ? loadProjectData(id) : null;
    if (id && data) {
      st.loadProject(id, data);
      st.log('log', `Opened project "${data.name}".`);
    } else if (listProjects().length) {
      const p = listProjects()[0];
      const d = loadProjectData(p.id);
      if (d) st.loadProject(p.id, d);
      else st.newProject('Demo Project', '3d');
    } else {
      st.newProject('Demo Project', '3d');
    }
    st.log('log', 'NOVA Engine ready. Press Play to run the scene; open Help for documentation and feature status.');
  }, []);

  // autosave
  useEffect(() => {
    const t = setInterval(() => {
      const s = useStore.getState();
      if (s.prefs.autosave && s.dirty && s.play === 'edit' && s.projectId) s.save();
    }, 5000);
    const unload = () => {
      const s = useStore.getState();
      if (s.dirty && s.play === 'edit') s.save();
    };
    window.addEventListener('beforeunload', unload);
    return () => {
      clearInterval(t);
      window.removeEventListener('beforeunload', unload);
    };
  }, []);

  // error recovery: surface uncaught errors in the console
  useEffect(() => {
    const h = (e: ErrorEvent) => useStore.getState().log('error', `Unhandled error: ${e.message}`, e.error?.stack);
    const r = (e: PromiseRejectionEvent) => useStore.getState().log('error', `Unhandled promise rejection: ${e.reason?.message || e.reason}`);
    window.addEventListener('error', h);
    window.addEventListener('unhandledrejection', r);
    return () => {
      window.removeEventListener('error', h);
      window.removeEventListener('unhandledrejection', r);
    };
  }, []);

  // shortcuts
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(t?.tagName) || t?.isContentEditable;
      const s = useStore.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        s.save();
        s.log('log', `Saved "${s.projectName}".`);
        return;
      }
      if (typing) return;
      if (s.play !== 'edit' && !(mod && e.key === 'z')) {
        if (e.key === 'Escape') document.exitPointerLock?.();
        return;
      }
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        e.shiftKey ? s.redo() : s.undo();
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        s.redo();
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        s.duplicateSelected();
      } else if (mod && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        s.groupSelected();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (s.selectedAsset) s.deleteAsset(s.selectedAsset);
        else s.deleteSelected();
      } else if (!mod && s.view === 'scene') {
        const k = e.key.toLowerCase();
        if (k === 'w') s.setTool('translate');
        else if (k === 'e') s.setTool('rotate');
        else if (k === 'r') s.setTool('scale');
        else if (k === 'f') engine.focusSelection();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  if (!ready) return <div className="h-screen bg-[#1a1b1f] text-gray-400 flex items-center justify-center text-sm">Loading NOVA Engine…</div>;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#15161a] text-gray-200 overflow-hidden select-none" style={{ fontFamily: 'Inter, system-ui, Segoe UI, sans-serif' }}>
      <div className="h-7 shrink-0 flex items-center gap-1 px-2 bg-[#202329] border-b border-[#111216] text-[11px] text-gray-300">
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => useStore.setState({ dialog: 'projects' })}>File</button>
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => useStore.getState().undo()}>Edit</button>
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => useStore.getState().set({ view: 'scene' })}>Assets</button>
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => useStore.getState().create('cube', null)}>GameObject</button>
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => { const s = useStore.getState(); if (s.selection.length) s.addComp(s.selection[0], 'Rigidbody'); }}>Component</button>
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => useStore.getState().set({ view: 'scene' })}>Window</button>
        <button className="px-2 py-1 rounded hover:bg-[#343943]" onClick={() => useStore.setState({ dialog: 'docs' })}>Help</button>
        <span className="ml-auto text-[10px] text-gray-500">NOVA Editor Layout · Unity-inspired</span>
      </div>
      <Toolbar onImportZip={() => zipInput.current?.click()} onExportZip={exportGameZip} />
      <input ref={zipInput} type="file" accept=".zip,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; void importGameZip(f); e.currentTarget.value = ""; }} />
      <div className="flex-1 flex min-h-0">
        <div style={{ width: layout.left }} className="shrink-0 min-w-0">
          <Hierarchy />
        </div>
        <Splitter dir="v" onDrag={(d) => setLayout((l: any) => ({ ...l, left: clamp(l.left + d, 180, 500) }))} />
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex-1 min-h-0">
            {activeImportedFile ? <ImportedFileEditor /> : <Viewport />}
          </div>
          <Splitter dir="h" onDrag={(d) => setLayout((l: any) => ({ ...l, bottom: clamp(l.bottom - d, 120, 600) }))} />
          <div style={{ height: layout.bottom }} className="shrink-0 min-h-0">
            <BottomPanel />
          </div>
        </div>
        <Splitter dir="v" onDrag={(d) => setLayout((l: any) => ({ ...l, right: clamp(l.right - d, 240, 560) }))} />
        <div style={{ width: layout.right }} className="shrink-0 min-w-0">
          <Inspector />
        </div>
      </div>
      <div className="h-5 shrink-0 flex items-center px-2 gap-3 bg-[#25272c] border-t border-[#111216] text-[9px] text-gray-500">
        <span>{projectName}</span>
        <span>{objectCount} Objects</span>
        <span>{assetCount} Assets</span>
        {importedFileCount > 0 && <span>{importedFileCount} Game Files</span>}
        <span className="ml-auto">{dirty ? 'Unsaved changes' : 'All changes saved'}</span>
      </div>
      {dialog === 'projects' && <ProjectsDialog />}
      {dialog === 'new' && <NewProjectDialog />}
      {dialog === 'build' && <BuildDialog />}
      {dialog === 'settings' && <SettingsDialog />}
      {dialog === 'prefs' && <PrefsDialog />}
      {dialog === 'docs' && <Docs />}
    </div>
  );
}

export default function App() {
  const embedded = (window as any).__NOVA_PLAYER__ as ProjectData | undefined;
  if (embedded) return <Player data={embedded} />;

  // Keep the original NOVA editor as the application home screen.
  // The Workspace landing wrapper intentionally stays out of the way so
  // Hierarchy, Scene, Inspector and the bottom Project/Console panels all
  // share the same live editor store.
  return <Editor />;
}
