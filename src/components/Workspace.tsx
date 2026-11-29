import { useMemo, useRef, useState, type ReactNode } from 'react';
import { Code2, Download, FileCode2, FolderOpen, Gamepad2, HardDrive, Save, Search, Server, ShieldCheck, Wifi, WifiOff } from 'lucide-react';

type WorkspaceFile = { name: string; path: string; content: string; modified: boolean };

function CodeWorkspace() {
  const [files, setFiles] = useState<WorkspaceFile[]>([
    { name: 'README.md', path: 'README.md', content: '# NOVA Game Workspace\n\nOpen a project folder or add files to begin editing.\n\nChanges made here are local to this browser session until you download the edited file.', modified: false },
  ]);
  const [active, setActive] = useState('README.md');
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const current = files.find((f) => f.path === active) || files[0];
  const visible = useMemo(() => files.filter((f) => f.path.toLowerCase().includes(query.toLowerCase())), [files, query]);

  const importFiles = async (list: FileList | null) => {
    if (!list) return;
    const loaded = await Promise.all(Array.from(list).map(async (file) => ({ name: file.name, path: (file as any).webkitRelativePath || file.name, content: await file.text(), modified: false })));
    setFiles((old) => [...old.filter((f) => !loaded.some((n) => n.path === f.path)), ...loaded]);
    if (loaded[0]) setActive(loaded[0].path);
  };
  const update = (content: string) => setFiles((old) => old.map((f) => f.path === active ? { ...f, content, modified: true } : f));
  const saveFile = () => {
    if (!current) return;
    const blob = new Blob([current.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = current.name; a.click(); URL.revokeObjectURL(url);
    setFiles((old) => old.map((f) => f.path === active ? { ...f, modified: false } : f));
  };

  return <div className="h-full min-h-0 flex flex-col bg-[#17191e] text-gray-200">
    <div className="h-14 shrink-0 flex items-center justify-between px-5 border-b border-[#30343c] bg-[#202329]">
      <div><div className="font-semibold text-sm flex items-center gap-2"><Code2 size={16} className="text-sky-400"/> Code Workspace</div><div className="text-[11px] text-gray-500 mt-1">Edit source files and scripts</div></div>
      <div className="flex gap-2"><button onClick={() => inputRef.current?.click()} className="px-3 py-2 rounded-md bg-[#303640] hover:bg-[#3b4655] text-xs flex items-center gap-2"><FolderOpen size={14}/> Open files</button><button onClick={saveFile} disabled={!current} className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs flex items-center gap-2"><Download size={14}/> Download edited file</button></div>
      <input ref={inputRef} type="file" multiple onChange={(e) => { void importFiles(e.target.files); e.currentTarget.value = ''; }} className="hidden" />
    </div>
    <div className="flex flex-1 min-h-0">
      <aside className="w-64 shrink-0 border-r border-[#30343c] flex flex-col bg-[#1d2026]">
        <div className="p-3 border-b border-[#30343c]"><div className="text-[10px] uppercase tracking-widest text-gray-500 mb-2">Project files</div><div className="flex items-center gap-2 bg-[#121419] border border-[#343943] rounded px-2"><Search size={13} className="text-gray-500"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter files..." className="w-full bg-transparent py-2 text-xs outline-none"/></div></div>
        <div className="p-2 flex-1 overflow-auto">{visible.map((f) => <button key={f.path} onClick={() => setActive(f.path)} className={`w-full text-left flex items-center gap-2 px-2 py-2 rounded text-xs ${active === f.path ? 'bg-blue-500/20 text-blue-200' : 'text-gray-400 hover:bg-[#292e37]'}`}><FileCode2 size={14}/><span className="truncate flex-1">{f.path}</span>{f.modified && <span className="text-amber-400">●</span>}</button>)}</div>
        <div className="p-3 border-t border-[#30343c] text-[10px] text-gray-500">{files.length} file(s) loaded</div>
      </aside>
      <section className="flex-1 min-w-0 flex flex-col">
        <div className="h-10 shrink-0 flex items-center justify-between px-4 bg-[#202329] border-b border-[#30343c]"><span className="text-xs text-gray-300">{current?.path || 'No file selected'} {current?.modified ? ' • Unsaved' : ''}</span><button onClick={saveFile} className="text-xs text-blue-300 hover:text-blue-200 flex items-center gap-1"><Save size={13}/> Save copy</button></div>
        {current ? <textarea spellCheck={false} value={current.content} onChange={(e) => update(e.target.value)} className="flex-1 resize-none bg-[#121419] text-[#d6deeb] p-5 font-mono text-[13px] leading-6 outline-none" /> : <div className="flex-1 grid place-items-center text-sm text-gray-500">Open source files to start editing.</div>}
        <div className="px-4 py-2 border-t border-[#30343c] text-[10px] text-gray-500">Local editor · Files are not uploaded to GitHub or Render yet.</div>
      </section>
    </div>
  </div>;
}

function ServerWorkspace() {
  return <div className="h-full overflow-auto bg-[#17191e] text-gray-200 p-6">
    <div className="max-w-6xl mx-auto">
      <div className="flex items-start justify-between gap-4 mb-7"><div><div className="flex items-center gap-2 text-xl font-semibold"><Server className="text-violet-400"/> Server Manager</div><p className="text-sm text-gray-500 mt-2">BLOCK OPS · Render connection will be configured in the next phase.</p></div><span className="px-3 py-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 text-amber-300 text-xs">Not connected</span></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        {[{label:'Service status',value:'Not connected',icon:WifiOff},{label:'Online players',value:'—',icon:Gamepad2},{label:'Region / Host',value:'Render',icon:HardDrive}].map((x) => <div key={x.label} className="rounded-xl border border-[#343943] bg-[#202329] p-4"><div className="flex justify-between text-xs text-gray-500"><span>{x.label}</span><x.icon size={16}/></div><div className="text-lg font-semibold mt-3">{x.value}</div></div>)}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-[#343943] bg-[#202329] p-5"><h3 className="font-semibold text-sm flex items-center gap-2"><Wifi size={16} className="text-emerald-400"/> Connection setup</h3><p className="text-xs leading-6 text-gray-400 mt-3">The next phase will securely connect NOVA to your Render service through a protected backend. Your Render API key and admin secret must be stored as server-side environment variables, never inside the browser or game files.</p><div className="mt-4 text-xs text-gray-500">Planned: service status · deploy · restart · suspend/resume (where supported)</div></div>
        <div className="rounded-xl border border-[#343943] bg-[#202329] p-5"><h3 className="font-semibold text-sm flex items-center gap-2"><ShieldCheck size={16} className="text-sky-400"/> Player administration</h3><div className="grid grid-cols-2 gap-2 mt-4">{['Player list','Kick player','Ban / Unban','Server logs','Map & settings','Admin activity'].map((v) => <div key={v} className="rounded-lg bg-[#171a20] border border-[#30343c] px-3 py-3 text-xs text-gray-400">{v}<div className="text-[10px] text-amber-400 mt-1">Coming next phase</div></div>)}</div></div>
      </div>
      <div className="mt-5 rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 text-xs leading-6 text-blue-200">This is an interface preview only. No live server commands can run until the authenticated Render connection and admin API are implemented.</div>
    </div>
  </div>;
}

export function Workspace({ mode, setMode, gameContent }: { mode: 'game' | 'code' | 'server'; setMode: (v: 'game' | 'code' | 'server') => void; gameContent: ReactNode }) {
  return <div className="h-screen w-screen flex flex-col bg-[#15161a] overflow-hidden">
    <header className="h-14 shrink-0 flex items-center justify-between px-4 bg-[#202329] border-b border-[#343943] text-gray-200">
      <div className="flex items-center gap-3"><div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-violet-600 grid place-items-center font-black text-white">N</div><div><div className="text-sm font-bold tracking-widest">NOVA</div><div className="text-[10px] text-gray-500">DEVELOPMENT STUDIO</div></div></div>
      <nav className="flex items-center gap-1">{([{id:'game',label:'Game Studio',icon:Gamepad2},{id:'code',label:'Code Workspace',icon:Code2},{id:'server',label:'Server Manager',icon:Server}] as const).map((tab) => <button key={tab.id} onClick={() => setMode(tab.id)} className={`px-3 py-2 rounded-md text-xs flex items-center gap-2 transition ${mode === tab.id ? 'bg-blue-600 text-white' : 'text-gray-400 hover:bg-[#303640] hover:text-white'}`}><tab.icon size={15}/>{tab.label}</button>)}</nav>
      <div className="text-[10px] text-gray-500 hidden md:block">NOVA Engine · Web Edition</div>
    </header>
    <main className="flex-1 min-h-0">{mode === 'code' ? <CodeWorkspace/> : mode === 'server' ? <ServerWorkspace/> : gameContent}</main>
  </div>;
}
