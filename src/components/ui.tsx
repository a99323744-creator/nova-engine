import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';

const r4 = (v: number) => Math.round(v * 10000) / 10000;

export function NumberField({
  value, onChange, step = 0.1, min, max, label, labelColor, className = '',
}: {
  value: number; onChange: (v: number) => void; step?: number; min?: number; max?: number; label?: string; labelColor?: string; className?: string;
}) {
  const [txt, setTxt] = useState<string | null>(null);
  const drag = useRef<{ x: number; v: number } | null>(null);
  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  return (
    <div className={`flex items-center min-w-0 bg-[#15161a] border border-[#2e3036] rounded focus-within:border-[#4d8dff] ${className}`}>
      {label && (
        <span
          className="px-1.5 text-[10px] font-bold cursor-ew-resize select-none"
          style={{ color: labelColor || '#8b93a1' }}
          onPointerDown={(e) => {
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            drag.current = { x: e.clientX, v: value };
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const d = e.clientX - drag.current.x;
            onChange(r4(clamp(drag.current.v + d * step * (e.shiftKey ? 0.1 : 1))));
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {label}
        </span>
      )}
      <input
        className="w-full min-w-0 bg-transparent px-1.5 py-1 text-xs text-gray-100 outline-none"
        value={txt ?? String(r4(value))}
        onFocus={(e) => {
          setTxt(String(r4(value)));
          e.target.select();
        }}
        onChange={(e) => {
          setTxt(e.target.value);
          const v = parseFloat(e.target.value);
          if (Number.isFinite(v)) onChange(clamp(v));
        }}
        onBlur={() => setTxt(null)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
          if (e.key === 'ArrowUp') onChange(r4(clamp(value + step)));
          if (e.key === 'ArrowDown') onChange(r4(clamp(value - step)));
        }}
      />
    </div>
  );
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2 min-h-[26px]">
      <div className="w-[38%] shrink-0 truncate text-[11px] text-gray-400" title={label}>
        {label}
      </div>
      <div className="flex-1 min-w-0 flex items-center gap-1">{children}</div>
    </div>
  );
}

export function Checkbox({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[#4d8dff] w-3.5 h-3.5 cursor-pointer" />
  );
}

export function TextField({ value, onChange, className = '', placeholder }: { value: string; onChange: (v: string) => void; className?: string; placeholder?: string }) {
  return (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
      className={`w-full min-w-0 bg-[#15161a] border border-[#2e3036] rounded px-1.5 py-1 text-xs text-gray-100 outline-none focus:border-[#4d8dff] ${className}`}
    />
  );
}

export function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full min-w-0 bg-[#15161a] border border-[#2e3036] rounded px-1 py-1 text-xs text-gray-100 outline-none focus:border-[#4d8dff]"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

export function ColorField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-1.5 w-full">
      <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-6 w-9 bg-transparent border border-[#2e3036] rounded cursor-pointer p-0" />
      <span className="text-[11px] text-gray-400 font-mono">{value}</span>
    </div>
  );
}

export function Section({
  title, children, right, defaultOpen = true, icon,
}: {
  title: string; children: ReactNode; right?: ReactNode; defaultOpen?: boolean; icon?: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-b border-[#2a2c31]">
      <div className="flex items-center gap-1 px-2 py-1.5 bg-[#24262b] select-none">
        <button onClick={() => setOpen(!open)} className="flex items-center gap-1 flex-1 min-w-0 text-left text-xs font-semibold text-gray-200">
          {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          {icon}
          <span className="truncate">{title}</span>
        </button>
        {right}
      </div>
      {open && <div className="px-2.5 py-2 space-y-1.5">{children}</div>}
    </div>
  );
}

export function IconBtn({
  children, onClick, title, active, disabled, className = '', danger,
}: {
  children: ReactNode; onClick?: () => void; title?: string; active?: boolean; disabled?: boolean; className?: string; danger?: boolean;
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center justify-center gap-1 rounded px-1.5 h-7 text-xs transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
        active ? 'bg-[#2f5fb8] text-white' : danger ? 'text-gray-300 hover:bg-red-600/30 hover:text-red-300' : 'text-gray-300 hover:bg-[#363940]'
      } ${className}`}
    >
      {children}
    </button>
  );
}

export function Menu({ trigger, children, align = 'left' }: { trigger: ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', h);
    return () => window.removeEventListener('mousedown', h);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <div onClick={() => setOpen(!open)}>{trigger}</div>
      {open && (
        <div className={`absolute z-50 top-full mt-1 min-w-[190px] max-h-[70vh] overflow-auto rounded-md border border-[#3a3d44] bg-[#25272c] shadow-2xl py-1 ${align === 'right' ? 'right-0' : 'left-0'}`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function MenuItem({ children, onClick, icon }: { children: ReactNode; onClick: () => void; icon?: ReactNode }) {
  return (
    <button onClick={onClick} className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-gray-200 hover:bg-[#2f5fb8]">
      {icon}
      {children}
    </button>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return <div className="px-3 pt-2 pb-1 text-[10px] uppercase tracking-wider text-gray-500">{children}</div>;
}

export function Modal({ title, onClose, children, width = 'max-w-2xl' }: { title: string; onClose: () => void; children: ReactNode; width?: string }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[100] bg-black/60 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className={`w-full ${width} max-h-[90vh] flex flex-col rounded-lg border border-[#3a3d44] bg-[#202226] shadow-2xl`} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#33363c]">
          <h2 className="text-sm font-semibold text-gray-100">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-lg leading-none">×</button>
        </div>
        <div className="p-4 overflow-auto">{children}</div>
      </div>
    </div>
  );
}

export function Btn({ children, onClick, primary, disabled, danger }: { children: ReactNode; onClick?: () => void; primary?: boolean; disabled?: boolean; danger?: boolean }) {
  return (
    <button
      disabled={disabled}
      onClick={onClick}
      className={`px-3 py-1.5 rounded text-xs font-medium disabled:opacity-40 ${
        primary ? 'bg-[#2f6fe0] hover:bg-[#3b7bef] text-white' : danger ? 'bg-red-700/70 hover:bg-red-600 text-white' : 'bg-[#33363d] hover:bg-[#3e4249] text-gray-200'
      }`}
    >
      {children}
    </button>
  );
}

export function Splitter({ dir, onDrag }: { dir: 'v' | 'h'; onDrag: (delta: number) => void }) {
  const start = useRef(0);
  return (
    <div
      className={`shrink-0 bg-[#15161a] hover:bg-[#4d8dff] active:bg-[#4d8dff] transition-colors ${dir === 'v' ? 'w-1 cursor-col-resize' : 'h-1 cursor-row-resize'}`}
      onPointerDown={(e) => {
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
        start.current = dir === 'v' ? e.clientX : e.clientY;
      }}
      onPointerMove={(e) => {
        if (!(e.target as HTMLElement).hasPointerCapture(e.pointerId)) return;
        const p = dir === 'v' ? e.clientX : e.clientY;
        onDrag(p - start.current);
        start.current = p;
      }}
    />
  );
}
