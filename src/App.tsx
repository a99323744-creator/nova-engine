import { Component, useEffect, useRef, useState, type ErrorInfo, type ReactNode } from 'react';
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
import { FileArchive, FolderOpen, Gamepad2, LoaderCircle, ShieldCheck, AlertCircle } from 'lucide-react';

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
  const [enteredProject, setEnteredProject] = useState(false);
  const [importingZip, setImportingZip] = useState(false);
  const [importError, setImportError] = useState('');
  const zipInput = useRef<HTMLInputElement>(null);
  const hasImportedProject = useStore((s) => s.importedFiles.length > 0);
  const importedProjectName = useStore((s) => s.importedProjectName);
  const importedFileCount = useStore((s) => s.importedFiles.length);
  const activeImportedFile = useStore((s) => s.activeImportedFile);

  const importGameZip = async (file?: File) => {
    if (!file) return;
    setImportingZip(true);
    setImportError('');
    try {
      const imported = await readProjectZip(file);
      if (!imported.length) throw new Error('هیچ فایلی در ZIP پیدا نشد.');
      const projectName = file.name.replace(/\.zip$/i, '') || 'Imported Game';
      const st = useStore.getState();
      st.setImportedProject(projectName, imported);
      useStore.setState({ projectName, activeImportedFile: null, view: 'scene' });
      st.save();
      setEnteredProject(true);
      const count = (category: string) => imported.filter((f) => f.category === category).length;
      const isBlockOps = useStore.getState().gameProjectKind === 'blockops';
      st.log('log', isBlockOps
        ? `BLOCK OPS project recognized: ${imported.length} original files imported. Main Menu, Mission Select, Military Base and Desert Town editor tabs are ready. Play opens the live build from its original menu.`
        : `Project imported: ${imported.length} files · ${count('scripts')} scripts · ${count('maps')} maps/world files · ${count('objects')} object builders · ${count('textures')} textures/assets.`);
    } catch (error: any) {
      const message = error?.message || String(error);
      setImportError(message);
      useStore.getState().log('error', `ZIP import failed: ${message}`);
    } finally {
      setImportingZip(false);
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
    try { localStorage.setItem(LAYOUT, JSON.stringify(layout)); } catch { /* storage may be disabled or full */ }
  }, [layout]);

  // project bootstrap
  useEffect(() => {
    const st = useStore.getState();
    try {
      // Recover gracefully from old or partially-written browser projects.
      let id: string | null = null;
      try { id = lastProjectId(); } catch { id = null; }
      let data = id ? loadProjectData(id) : null;
      const valid = (value: any) => !!value && typeof value === 'object'
        && value.nodes && typeof value.nodes === 'object'
        && Array.isArray(value.rootIds) && Array.isArray(value.assets);
      if (id && valid(data)) {
        st.loadProject(id, data);
        st.log('log', `Opened project "${data.name || 'Untitled'}".`);
      } else {
        let projects: ReturnType<typeof listProjects> = [];
        try { projects = listProjects(); } catch { projects = []; }
        const first = projects.find((p) => p && typeof p.id === 'string');
        data = first ? loadProjectData(first.id) : null;
        if (first && valid(data)) st.loadProject(first.id, data);
        else st.newProject('Demo Project', '3d');
      }
      st.log('log', 'NOVA Engine ready. Press Play to run the scene; open Help for documentation and feature status.');
    } catch (error: any) {
      console.error('NOVA startup recovery:', error);
      // Always leave the editor renderable, even if browser storage is corrupt.
      useStore.setState({ projectId: 'recovery-session', projectName: 'Recovery Session', nodes: {}, rootIds: [], assets: [], importedFiles: [], importedProjectName: '', activeImportedFile: null, gameProjectKind: null, gameScene: 'nova', selection: [], selectedAsset: null, play: 'edit', view: 'scene', dirty: false });
      useStore.getState().log('error', `Startup recovery mode: ${error?.message || String(error)}`);
    }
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

  if (!ready) return <div className="h-screen bg-[#1a1b1f] text-gray-400 flex items-center justify-center gap-2 text-sm"><LoaderCircle className="animate-spin" size={18}/> Loading NOVA Engine…</div>;

  // The startup screen is intentionally shown before entering the editor.
  // Users import a complete game ZIP first, then the full Unity-style workspace opens.
  if (!enteredProject) return (
    <div className="min-h-screen w-screen flex items-center justify-center bg-[#15161a] text-gray-100 p-5" style={{ fontFamily: 'Inter, system-ui, Segoe UI, sans-serif' }}>
      <div className="w-full max-w-2xl rounded-2xl border border-[#343943] bg-[#202329] shadow-2xl overflow-hidden">
        <div className="px-7 py-6 border-b border-[#343943] bg-gradient-to-r from-[#252a35] to-[#24212f]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-[#4d8dff] to-[#9b5cff] flex items-center justify-center text-xl font-black">N</div>
            <div><div className="text-lg font-bold tracking-[0.18em]">NOVA ENGINE</div><div className="text-xs text-gray-400 mt-1">Game Project Launcher</div></div>
          </div>
          <h1 className="text-2xl font-semibold mt-7">Import your game project</h1>
          <p className="text-sm text-gray-400 mt-2 leading-6">ابتدا فایل ZIP کامل بازی را انتخاب کن. NOVA فایل‌ها، اسکریپت‌ها و منابع را می‌خواند و بعد محیط اصلی ویرایشگر را باز می‌کند.</p>
        </div>
        <div className="p-7">
          <input ref={zipInput} type="file" accept=".zip,application/zip" hidden onChange={(e) => { const f = e.target.files?.[0]; void importGameZip(f); e.currentTarget.value = ''; }}/>
          <button disabled={importingZip} onClick={() => zipInput.current?.click()} className="w-full min-h-24 rounded-xl border-2 border-dashed border-[#4d8dff]/60 bg-[#25324a]/50 hover:bg-[#293b5d] disabled:opacity-60 flex flex-col items-center justify-center gap-2 transition">
            {importingZip ? <LoaderCircle size={25} className="animate-spin text-blue-300"/> : <FileArchive size={27} className="text-blue-300"/>}
            <span className="font-semibold text-sm">{importingZip ? 'در حال خواندن فایل‌های بازی…' : 'Import Game ZIP'}</span>
            <span className="text-[11px] text-gray-400">{importingZip ? 'لطفاً صفحه را نبند' : 'برای انتخاب فایل ZIP کلیک کن'}</span>
          </button>
          {importError && <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2"><AlertCircle size={15} className="shrink-0 mt-0.5"/><span>{importError}</span></div>}
          {hasImportedProject && (
            <div className="mt-5 rounded-xl border border-[#343943] bg-[#191b20] p-4">
              <div className="flex items-center gap-2 text-sm font-medium"><ShieldCheck size={16} className="text-emerald-400"/> پروژه قبلی در این مرورگر ذخیره شده</div>
              <div className="text-xs text-gray-400 mt-1">{importedProjectName || projectName} · {importedFileCount} files</div>
              <button onClick={() => setEnteredProject(true)} className="mt-3 w-full rounded-lg bg-emerald-700 hover:bg-emerald-600 px-4 py-2.5 text-sm font-medium flex items-center justify-center gap-2"><FolderOpen size={15}/> Continue Existing Project</button>
            </div>
          )}
          <div className="mt-6 flex items-center justify-center gap-2 text-[10px] text-gray-500"><Gamepad2 size={13}/> ZIP import → Project files → Scene & Inspector → Play</div>
        </div>
      </div>
    </div>
  );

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

class AppErrorBoundary extends Component<{ children: ReactNode }, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(error: Error) { return { error: error?.message || 'Unknown rendering error' }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NOVA render error:', error, info.componentStack);
  }
  render() {
    if (this.state.error) return (
      <div style={{ minHeight: '100vh', background: '#15161a', color: '#e5e7eb', fontFamily: 'system-ui', padding: 32 }}>
        <div style={{ maxWidth: 760, margin: '8vh auto', background: '#202329', border: '1px solid #713f46', borderRadius: 12, padding: 24 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 10 }}>NOVA could not finish loading</h1>
          <p style={{ color: '#fca5a5', fontSize: 13, marginBottom: 16 }}>The editor caught an error instead of showing a blank screen.</p>
          <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', background: '#111318', padding: 14, borderRadius: 8, fontSize: 12, color: '#fca5a5' }}>{this.state.error}</pre>
          <button onClick={() => window.location.reload()} style={{ marginTop: 16, padding: '9px 14px', background: '#2f6fe0', color: 'white', borderRadius: 7 }}>Reload NOVA</button>
          <button onClick={() => { try { localStorage.removeItem('nova.last'); } catch {} window.location.reload(); }} style={{ marginTop: 16, marginLeft: 8, padding: '9px 14px', background: '#383d47', color: 'white', borderRadius: 7 }}>Reset last project</button>
        </div>
      </div>
    );
    return this.props.children;
  }
}

export default function App() {
  const embedded = (window as any).__NOVA_PLAYER__ as ProjectData | undefined;
  return <AppErrorBoundary>{embedded ? <Player data={embedded} /> : <Editor />}</AppErrorBoundary>;
}
