import { useMemo } from 'react';
import { ArrowLeft, FileCode2, FileImage, FileText, Save, AlertCircle } from 'lucide-react';
import { useStore } from '../engine/store';

const prettySize = (n: number) => n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`;

export default function ImportedFileEditor() {
  const files = useStore((s) => s.importedFiles);
  const path = useStore((s) => s.activeImportedFile);
  const file = useMemo(() => files.find((f) => f.path === path) || null, [files, path]);
  const st = useStore.getState;
  if (!file) return <div className="h-full grid place-items-center bg-[#17191e] text-sm text-gray-500">Select a file in the Project panel.</div>;
  const isImage = file.category === 'textures' && ['svg','png','jpg','jpeg','webp','gif','bmp'].includes(file.ext);
  const isEditable = file.encoding === 'utf8';
  const imageSrc = isImage ? `data:${file.mime};base64,${file.encoding === 'base64' ? file.content : btoa(unescape(encodeURIComponent(file.content)))}` : '';
  const openScene = () => st().set({ activeImportedFile: null, view: 'scene' });
  return <div className="h-full min-h-0 flex flex-col bg-[#17191e] text-gray-200">
    <div className="h-9 shrink-0 flex items-center gap-2 px-3 border-b border-[#30343c] bg-[#202329]">
      <button onClick={openScene} className="flex items-center gap-1 text-[11px] text-gray-400 hover:text-white"><ArrowLeft size={13}/> Scene</button>
      <span className="text-gray-600">/</span><span className="text-[11px] truncate">{file.path}</span>
      <span className="ml-auto text-[10px] text-gray-500">{prettySize(file.size)}</span>
      {isEditable && <button onClick={() => { st().save(); st().log('log', `Saved imported file ${file.path} in NOVA project data.`); }} className="px-2 py-1 rounded bg-blue-600 text-[10px] flex items-center gap-1"><Save size={11}/> Save Project</button>}
    </div>
    <div className="h-7 shrink-0 flex items-center gap-2 px-3 border-b border-[#292d35] text-[10px] text-gray-500">
      {file.category === 'scripts' || file.category === 'objects' || file.category === 'maps' ? <FileCode2 size={12}/> : isImage ? <FileImage size={12}/> : <FileText size={12}/>}
      <span className="uppercase">{file.category}</span><span>·</span><span>.{file.ext || 'no extension'}</span>
      <span className="ml-auto">{isEditable ? 'Editable source file' : 'Binary asset · preserved for export'}</span>
    </div>
    {isEditable ? <textarea
      key={file.path}
      value={file.content}
      onChange={(e) => st().updateImportedFile(file.path, e.target.value)}
      spellCheck={false}
      className="flex-1 min-h-0 w-full resize-none outline-none bg-[#111318] text-[#d6deeb] p-4 font-mono text-[12px] leading-5 tab-size-2 selection:bg-blue-900"
    /> : isImage ? <div className="flex-1 min-h-0 overflow-auto grid place-items-center p-6"><div className="max-w-full max-h-full bg-[#272b32] checkerboard rounded-lg p-4"><img src={imageSrc} alt={file.name} className="max-w-full max-h-[65vh] object-contain"/></div></div> : <div className="flex-1 grid place-items-center p-8 text-center"><div className="max-w-md"><AlertCircle size={28} className="mx-auto mb-3 text-amber-400"/><div className="text-sm font-medium">Binary asset preserved</div><p className="text-xs text-gray-500 mt-2">This file is part of the imported game project. NOVA keeps its original bytes and includes it when you export the project ZIP. A specialized viewer/importer is required to preview this format.</p><div className="mt-3 text-[10px] text-gray-500">{file.path} · {prettySize(file.size)}</div></div></div>}
  </div>;
}
