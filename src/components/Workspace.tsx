import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react';
import {
  Code2, Download, FileCode2, FolderOpen, Gamepad2, HardDrive, Save,
  Search, Server, ShieldCheck, Wifi, WifiOff, FileArchive, FilePlus2,
  RefreshCw, AlertCircle, FileImage
} from 'lucide-react';

type WorkspaceFile = {
  name: string;
  path: string;
  content: string;
  modified: boolean;
  binary?: boolean;
  base64?: string;
  size: number;
};

const MAX_IMPORT_BYTES = 250 * 1024 * 1024;
const TEXT_EXT = new Set([
  'html','htm','js','mjs','cjs','jsx','ts','tsx','css','scss','sass','less',
  'json','jsonc','md','mdx','txt','xml','svg','yml','yaml','toml','ini','env',
  'sh','bat','cmd','ps1','py','java','c','h','cpp','hpp','cs','go','rs',
  'wasm.txt','gitignore','gitattributes','editorconfig','properties','sql',
  'glsl','vert','frag','shader','compute','map','webmanifest'
]);

const cleanPath = (value: string) => {
  const parts = value.replace(/\\/g, '/').split('/').filter((p) => p && p !== '.' && p !== '..');
  return parts.join('/');
};

const extensionOf = (name: string) => {
  const base = name.split('/').pop() || name;
  if (base.startsWith('.') && !base.includes('.', 1)) return base.slice(1).toLowerCase();
  return (base.split('.').pop() || '').toLowerCase();
};

function isProbablyText(bytes: Uint8Array, name: string) {
  const ext = extensionOf(name);
  if (TEXT_EXT.has(ext) || ['.gitignore','.gitattributes','.editorconfig','dockerfile','makefile'].includes(name.toLowerCase().split('/').pop() || '')) return true;
  if (bytes.includes(0)) return false;
  let odd = 0;
  for (let i = 0; i < Math.min(bytes.length, 4096); i++) {
    const b = bytes[i];
    if (b < 9 || (b > 13 && b < 32)) odd++;
  }
  return odd / Math.max(1, Math.min(bytes.length, 4096)) < 0.02;
}

const asArrayBuffer = (bytes: Uint8Array): ArrayBuffer => bytes.slice().buffer as ArrayBuffer;

const toBase64 = (bytes: Uint8Array) => {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
  }
  return btoa(binary);
};

const fromBase64 = (value: string) => {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

async function fileToWorkspaceFile(file: File, path: string): Promise<WorkspaceFile> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const binary = !isProbablyText(bytes, path);
  return {
    name: path.split('/').pop() || file.name,
    path,
    content: binary ? '' : new TextDecoder('utf-8').decode(bytes),
    binary,
    base64: binary ? toBase64(bytes) : undefined,
    modified: false,
    size: file.size,
  };
}

// Read ordinary ZIP archives in-browser (stored and DEFLATE entries).
async function readZip(file: File): Promise<WorkspaceFile[]> {
  if (file.size > MAX_IMPORT_BYTES) throw new Error('The ZIP archive is larger than 250 MB.');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (offset: number) => view.getUint32(offset, true);
  const u16 = (offset: number) => view.getUint16(offset, true);
  let eocd = -1;
  const min = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= min; i--) {
    if (u32(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP directory was not found. Please use a standard .zip file.');
  const count = u16(eocd + 10);
  const centralOffset = u32(eocd + 16);
  if (count === 0xffff || centralOffset === 0xffffffff) throw new Error('This ZIP uses ZIP64, which is not supported yet.');
  const output: WorkspaceFile[] = [];
  let offset = centralOffset;
  let total = 0;
  for (let index = 0; index < count; index++) {
    if (u32(offset) !== 0x02014b50) throw new Error('The ZIP archive directory is damaged.');
    const flags = u16(offset + 8);
    const method = u16(offset + 10);
    const compressedSize = u32(offset + 20);
    const uncompressedSize = u32(offset + 24);
    const nameLength = u16(offset + 28);
    const extraLength = u16(offset + 30);
    const commentLength = u16(offset + 32);
    const localOffset = u32(offset + 42);
    const nameBytes = bytes.slice(offset + 46, offset + 46 + nameLength);
    const entryName = new TextDecoder((flags & 0x0800) ? 'utf-8' : 'utf-8').decode(nameBytes);
    offset += 46 + nameLength + extraLength + commentLength;
    if (entryName.endsWith('/')) continue;
    const safePath = cleanPath(entryName);
    if (!safePath) continue;
    if (flags & 1) throw new Error(`"${safePath}" is encrypted. Please upload an unencrypted ZIP.`);
    if (uncompressedSize > MAX_IMPORT_BYTES) throw new Error(`"${safePath}" is too large to import.`);
    total += uncompressedSize;
    if (total > MAX_IMPORT_BYTES) throw new Error('The extracted project is larger than 250 MB. Please remove unnecessary files and try again.');
    if (u32(localOffset) !== 0x04034b50) throw new Error(`Invalid ZIP entry: ${safePath}`);
    const localNameLength = u16(localOffset + 26);
    const localExtraLength = u16(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    let raw: Uint8Array;
    if (method === 0) raw = compressed;
    else if (method === 8) {
      if (!(window as any).DecompressionStream) throw new Error('Your browser does not support ZIP decompression. Please use a recent version of Chrome or Edge.');
      const stream = new Blob([asArrayBuffer(compressed)]).stream().pipeThrough(new (window as any).DecompressionStream('deflate-raw'));
      raw = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error(`ZIP compression method ${method} is not supported.`);
    if (raw.length !== uncompressedSize) throw new Error(`The extracted size does not match for "${safePath}".`);
    const binary = !isProbablyText(raw, safePath);
    output.push({
      name: safePath.split('/').pop() || safePath,
      path: safePath,
      content: binary ? '' : new TextDecoder('utf-8').decode(raw),
      binary,
      base64: binary ? toBase64(raw) : undefined,
      modified: false,
      size: raw.length,
    });
  }
  if (!output.length) throw new Error('No files were found inside this ZIP archive.');
  return output;
}

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    table[n] = c >>> 0;
  }
  return table;
})();
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const b of bytes) crc = crcTable[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function makeZip(files: WorkspaceFile[]) {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let cursor = 0;
  for (const file of files) {
    const name = enc.encode(cleanPath(file.path));
    const data = file.binary ? fromBase64(file.base64 || '') : enc.encode(file.content);
    const crc = crc32(data);
    const local = new Uint8Array(30 + name.length + data.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true); lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true);
    lv.setUint16(26, name.length, true); local.set(name, 30); local.set(data, 30 + name.length);
    const central = new Uint8Array(46 + name.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
    cv.setUint16(28, name.length, true); cv.setUint32(42, cursor, true); central.set(name, 46);
    locals.push(local); centrals.push(central); cursor += local.length;
  }
  const centralSize = centrals.reduce((n, x) => n + x.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true); ev.setUint32(16, cursor, true);
  return new Blob([...locals, ...centrals, end].map(asArrayBuffer), { type: 'application/zip' });
}

function CodeWorkspace() {
  const [files, setFiles] = useState<WorkspaceFile[]>([]);
  const [active, setActive] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('Open a project ZIP or folder to browse all its files.');
  const [error, setError] = useState('');
  const zipRef = useRef<HTMLInputElement>(null);
  const folderRef = useRef<HTMLInputElement>(null);
  const multiRef = useRef<HTMLInputElement>(null);
  const current = files.find((f) => f.path === active) || null;
  const visible = useMemo(() => files.filter((f) => f.path.toLowerCase().includes(query.toLowerCase())), [files, query]);
  const modifiedCount = files.filter((f) => f.modified).length;
  const folders = useMemo(() => {
    const all = new Set<string>();
    files.forEach((f) => {
      const parts = f.path.split('/');
      for (let i = 1; i < parts.length; i++) all.add(parts.slice(0, i).join('/') + '/');
    });
    return [...all].sort();
  }, [files]);

  useEffect(() => { folderRef.current?.setAttribute('webkitdirectory', ''); folderRef.current?.setAttribute('directory', ''); }, []);

  const replaceProject = (loaded: WorkspaceFile[], label: string) => {
    setFiles(loaded.sort((a, b) => a.path.localeCompare(b.path)));
    setActive(loaded[0]?.path || '');
    setQuery('');
    setMessage(`${label}: ${loaded.length.toLocaleString()} files loaded successfully.`);
    setError('');
  };

  const importZip = async (file?: File) => {
    if (!file) return;
    setBusy(true); setError('');
    try {
      const loaded = await readZip(file);
      replaceProject(loaded, file.name);
    } catch (e: any) { setError(e?.message || 'Could not read this ZIP file.'); }
    finally { setBusy(false); if (zipRef.current) zipRef.current.value = ''; }
  };

  const importFolder = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true); setError('');
    try {
      const selected = Array.from(list);
      const total = selected.reduce((n, f) => n + f.size, 0);
      if (total > MAX_IMPORT_BYTES) throw new Error('The selected folder is larger than 250 MB.');
      const loaded = await Promise.all(selected.map((f) => fileToWorkspaceFile(f, cleanPath((f as any).webkitRelativePath || f.name))));
      replaceProject(loaded, selected[0] ? (selected[0] as any).webkitRelativePath?.split('/')[0] || 'Folder' : 'Folder');
    } catch (e: any) { setError(e?.message || 'Could not read the selected folder.'); }
    finally { setBusy(false); if (folderRef.current) folderRef.current.value = ''; }
  };

  const importMany = async (list: FileList | null) => {
    if (!list?.length) return;
    setBusy(true); setError('');
    try {
      const selected = Array.from(list);
      const loaded = await Promise.all(selected.map((f) => fileToWorkspaceFile(f, cleanPath((f as any).webkitRelativePath || f.name))));
      const map = new Map(files.map((f) => [f.path, f]));
      loaded.forEach((f) => map.set(f.path, f));
      const next = [...map.values()].sort((a, b) => a.path.localeCompare(b.path));
      setFiles(next);
      setActive(loaded[0]?.path || active);
      setMessage(`${loaded.length} file(s) added.`);
    } catch (e: any) { setError(e?.message || 'Could not read selected files.'); }
    finally { setBusy(false); if (multiRef.current) multiRef.current.value = ''; }
  };

  const update = (content: string) => {
    if (!current || current.binary) return;
    setFiles((old) => old.map((f) => f.path === active ? { ...f, content, modified: true, size: new Blob([content]).size } : f));
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const saveFile = () => {
    if (!current) return;
    const data = current.binary ? fromBase64(current.base64 || '') : new TextEncoder().encode(current.content);
    downloadBlob(new Blob([asArrayBuffer(data)], { type: current.binary ? 'application/octet-stream' : 'text/plain;charset=utf-8' }), current.name);
  };

  const exportZip = () => {
    if (!files.length) return;
    const blob = makeZip(files);
    downloadBlob(blob, 'NOVA-edited-project.zip');
    setMessage(`Exported ${files.length} file(s) to NOVA-edited-project.zip.`);
  };

  const formatSize = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(1)} MB`;

  return <div className="h-full min-h-0 flex flex-col bg-[#17191e] text-gray-200">
    <div className="min-h-14 shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-[#30343c] bg-[#202329]">
      <div><div className="font-semibold text-sm flex items-center gap-2"><Code2 size={16} className="text-sky-400"/> Code Workspace</div><div className="text-[11px] text-gray-500 mt-1">Full project file browser · ZIP, folders and individual files</div></div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => zipRef.current?.click()} disabled={busy} className="px-3 py-2 rounded-md bg-[#303640] hover:bg-[#3b4655] disabled:opacity-50 text-xs flex items-center gap-2"><FileArchive size={14}/> Open ZIP</button>
        <button onClick={() => folderRef.current?.click()} disabled={busy} className="px-3 py-2 rounded-md bg-[#303640] hover:bg-[#3b4655] disabled:opacity-50 text-xs flex items-center gap-2"><FolderOpen size={14}/> Open folder</button>
        <button onClick={() => multiRef.current?.click()} disabled={busy} className="px-3 py-2 rounded-md bg-[#303640] hover:bg-[#3b4655] disabled:opacity-50 text-xs flex items-center gap-2"><FilePlus2 size={14}/> Add files</button>
        <button onClick={exportZip} disabled={!files.length || busy} className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-xs flex items-center gap-2"><Download size={14}/> Export project ZIP</button>
      </div>
      <input ref={zipRef} type="file" accept=".zip,application/zip" onChange={(e) => { void importZip(e.target.files?.[0]); }} className="hidden" />
      <input ref={folderRef} type="file" multiple onChange={(e) => { void importFolder(e.target.files); }} className="hidden" />
      <input ref={multiRef} type="file" multiple onChange={(e) => { void importMany(e.target.files); }} className="hidden" />
    </div>
    <div className="px-4 py-2 border-b border-[#30343c] bg-[#1b1e24] text-[11px] flex items-center gap-2 text-gray-400">
      {busy ? <RefreshCw size={13} className="animate-spin text-sky-400"/> : <HardDrive size={13}/>}
      <span>{busy ? 'Reading project files…' : message}</span>
      <span className="ml-auto whitespace-nowrap">{files.length} files · {folders.length} folders · {modifiedCount} modified</span>
    </div>
    {error && <div className="px-4 py-3 bg-red-950/40 border-b border-red-900/60 text-xs text-red-300 flex items-start gap-2"><AlertCircle size={15} className="shrink-0 mt-0.5"/><span>{error}</span></div>}
    <div className="flex flex-1 min-h-0">
      <aside className="w-64 max-w-[42%] shrink-0 border-r border-[#30343c] flex flex-col bg-[#1d2026]">
        <div className="p-3 border-b border-[#30343c]"><div className="text-[10px] uppercase tracking-widest text-gray-500 mb-2">Project Explorer</div><div className="flex items-center gap-2 bg-[#121419] border border-[#343943] rounded px-2"><Search size={13} className="text-gray-500"/><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search files..." className="w-full bg-transparent py-2 text-xs outline-none"/></div></div>
        <div className="p-2 flex-1 overflow-auto">
          {!files.length && <div className="p-3 text-xs leading-5 text-gray-500">No project loaded yet. Choose Open ZIP or Open folder.</div>}
          {visible.map((f) => <button key={f.path} title={f.path} onClick={() => setActive(f.path)} className={`w-full text-left flex items-center gap-2 px-2 py-2 rounded text-xs ${active === f.path ? 'bg-blue-500/20 text-blue-200' : 'text-gray-400 hover:bg-[#292e37]'}`}><FileCode2 size={13} className="shrink-0"/><span className="truncate flex-1">{f.path}</span>{f.binary && <span className="text-[9px] text-violet-300">BIN</span>}{f.modified && <span className="text-amber-400">●</span>}</button>)}
        </div>
        <div className="p-3 border-t border-[#30343c] text-[10px] text-gray-500">{visible.length} shown / {files.length} total</div>
      </aside>
      <section className="flex-1 min-w-0 flex flex-col">
        <div className="min-h-10 shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-[#202329] border-b border-[#30343c]"><span className="text-xs text-gray-300 truncate">{current?.path || 'No file selected'} {current?.modified ? ' • Unsaved' : ''}</span><div className="flex items-center gap-3"><span className="text-[10px] text-gray-500">{current ? formatSize(current.size) : ''}</span><button onClick={saveFile} disabled={!current} className="text-xs text-blue-300 hover:text-blue-200 disabled:opacity-40 flex items-center gap-1"><Save size={13}/> Download file</button></div></div>
        {current ? current.binary ? <div className="flex-1 grid place-items-center bg-[#121419] text-gray-400 p-6"><div className="text-center"><FileImage size={34} className="mx-auto mb-3 text-violet-300"/><div className="text-sm font-medium text-gray-200">Binary asset</div><div className="text-xs mt-2 max-w-md">This file is preserved in the project ZIP. Binary assets such as images, audio, fonts and 3D models are not shown as text.</div><button onClick={saveFile} className="mt-4 px-3 py-2 rounded bg-blue-600 hover:bg-blue-500 text-xs"><Download size={13} className="inline mr-2"/>Download original file</button></div></div> : <textarea spellCheck={false} value={current.content} onChange={(e) => update(e.target.value)} className="flex-1 resize-none bg-[#121419] text-[#d6deeb] p-5 font-mono text-[13px] leading-6 outline-none" /> : <div className="flex-1 grid place-items-center text-sm text-gray-500">Select a file to view or edit it.</div>}
        <div className="px-4 py-2 border-t border-[#30343c] text-[10px] text-gray-500">Local project workspace · edits stay in this browser until you export the project ZIP. GitHub and Render are not changed.</div>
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
