import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, Play, XCircle } from 'lucide-react';
import { useStore } from '../engine/store';
import { API_COMPLETIONS, compileScript } from '../engine/scripting';
import { Btn } from './ui';

const KW = 'class|extends|const|let|var|if|else|for|while|return|new|this|function|true|false|null|undefined|of|in|break|continue|switch|case|default|typeof|super|async|await';
const API = 'Input|Time|Debug|Mathf|Vector3|Quaternion|KeyCode|Physics|GameObject|NovaBehaviour';
const RX = new RegExp(`(\\/\\/.*|\\/\\*[\\s\\S]*?\\*\\/)|("(?:\\\\.|[^"\\\\\\n])*"|'(?:\\\\.|[^'\\\\\\n])*'|\`(?:\\\\.|[^\`\\\\])*\`)|\\b(${KW})\\b|\\b(${API})\\b|\\b(\\d+\\.?\\d*f?)\\b|\\b([a-zA-Z_]\\w*)(?=\\()`, 'g');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function highlight(src: string) {
  return (
    esc(src).replace(RX, (m, c, s, k, a, n, f) => {
      if (c) return `<span style="color:#6a9955">${m}</span>`;
      if (s) return `<span style="color:#ce9178">${m}</span>`;
      if (k) return `<span style="color:#c586c0">${m}</span>`;
      if (a) return `<span style="color:#4ec9b0">${m}</span>`;
      if (n) return `<span style="color:#b5cea8">${m}</span>`;
      if (f) return `<span style="color:#dcdcaa">${m}</span>`;
      return m;
    }) + '\n'
  );
}

export default function ScriptEditor({ id }: { id: string }) {
  const asset = useStore((s) => s.assets.find((a) => a.id === id));
  const play = useStore((s) => s.play);
  const [caret, setCaret] = useState(0);
  const pre = useRef<HTMLPreElement>(null);
  const gut = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);
  const src = asset?.content ?? '';
  const res = useMemo(() => (asset ? compileScript(asset.id, src) : null), [asset?.id, src]);
  const html = useMemo(() => highlight(src), [src]);
  const lines = src.split('\n').length;

  const sugg = useMemo(() => {
    const before = src.slice(0, caret);
    const m = before.match(/(\w+(?:\(\))?)\.(\w*)$/);
    if (!m) return [] as { label: string; word: string; partial: string }[];
    const key = m[1].replace('()', '');
    const list = API_COMPLETIONS[key] || (key === 'rigidbody' ? API_COMPLETIONS.rigidbody : []);
    const p = m[2].toLowerCase();
    return list.filter((x) => x.toLowerCase().startsWith(p)).map((x) => ({ label: x, word: x, partial: m[2] }));
  }, [src, caret]);

  if (!asset) return null;

  const set = (v: string) => useStore.getState().updateAsset(id, { content: v });
  const insert = (text: string, partial: string) => {
    const el = ta.current!;
    const pos = el.selectionStart;
    const v = src.slice(0, pos - partial.length) + text + src.slice(pos);
    set(v);
    requestAnimationFrame(() => {
      el.focus();
      const np = pos - partial.length + text.length;
      el.setSelectionRange(np, np);
      setCaret(np);
    });
  };

  return (
    <div className="absolute inset-0 flex flex-col bg-[#1e1e1e] z-10">
      <div className="flex items-center gap-2 px-3 h-9 bg-[#252526] border-b border-[#333] shrink-0">
        <span className="text-xs text-gray-200 font-medium">{asset.name}.js</span>
        <span className="text-[10px] text-gray-500">NovaBehaviour script · changes apply on next Play</span>
        <div className="ml-auto flex gap-2">
          <Btn
            onClick={() => {
              const r = compileScript(id, src);
              if (r.ok) useStore.getState().log('log', `✔ Compiled ${asset.name}: class ${r.className}, ${r.fields.length} public field(s).`);
              else useStore.getState().log('error', `✘ ${asset.name}: ${r.error}`);
            }}
          >
            <Play size={11} className="inline mr-1" />
            Compile
          </Btn>
          <Btn primary onClick={() => useStore.getState().save()}>Save</Btn>
        </div>
      </div>
      <div className="relative flex-1 min-h-0 flex font-mono text-[13px] leading-5">
        <div ref={gut} className="w-12 shrink-0 overflow-hidden bg-[#1e1e1e] text-right pr-2 pt-2 text-[#6e7681] select-none border-r border-[#2d2d2d]">
          {Array.from({ length: lines }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <div className="relative flex-1 min-w-0 overflow-hidden">
          <pre
            ref={pre}
            aria-hidden
            className="absolute top-0 left-0 m-0 p-2 text-[#d4d4d4] whitespace-pre pointer-events-none"
            style={{ font: 'inherit', tabSize: 2 }}
            dangerouslySetInnerHTML={{ __html: html }}
          />
          <textarea
            ref={ta}
            value={src}
            spellCheck={false}
            readOnly={play !== 'edit' && false}
            onChange={(e) => {
              set(e.target.value);
              setCaret(e.target.selectionStart);
            }}
            onKeyUp={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
            onClick={(e) => setCaret((e.target as HTMLTextAreaElement).selectionStart)}
            onScroll={(e) => {
              const t = e.target as HTMLTextAreaElement;
              if (pre.current) pre.current.style.transform = `translate(${-t.scrollLeft}px, ${-t.scrollTop}px)`;
              if (gut.current) gut.current.scrollTop = t.scrollTop;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Tab') {
                e.preventDefault();
                if (sugg.length) insert(sugg[0].word, sugg[0].partial);
                else insert('  ', '');
              }
              if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                useStore.getState().save();
              }
            }}
            wrap="off"
            className="absolute inset-0 w-full h-full m-0 p-2 bg-transparent text-transparent caret-white outline-none resize-none whitespace-pre overflow-auto"
            style={{ font: 'inherit', tabSize: 2 }}
          />
        </div>
      </div>
      {sugg.length > 0 && (
        <div className="flex flex-wrap gap-1 px-2 py-1 bg-[#252526] border-t border-[#333] shrink-0">
          <span className="text-[10px] text-gray-500 mr-1 self-center">Completions (Tab):</span>
          {sugg.slice(0, 12).map((s) => (
            <button key={s.label} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(s.word, s.partial)} className="px-1.5 py-0.5 rounded bg-[#333] hover:bg-[#2f5fb8] text-[11px] font-mono text-gray-200">
              {s.label}
            </button>
          ))}
        </div>
      )}
      <div className={`flex items-start gap-2 px-3 py-1.5 text-xs shrink-0 border-t border-[#333] ${res?.ok ? 'bg-[#1d2b22] text-emerald-300' : 'bg-[#35201f] text-red-300'}`}>
        {res?.ok ? <CheckCircle2 size={14} className="mt-0.5 shrink-0" /> : <XCircle size={14} className="mt-0.5 shrink-0" />}
        <div className="min-w-0 break-words">
          {res?.ok ? (
            <>Compiled — class <b>{res.className}</b>{res.fields.length ? ` · Inspector fields: ${res.fields.map((f) => f.name).join(', ')}` : ' · no public fields'}</>
          ) : (
            res?.error
          )}
        </div>
      </div>
    </div>
  );
}
