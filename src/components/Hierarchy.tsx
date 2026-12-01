import { useMemo, useState } from 'react';
import { Box, ChevronDown, ChevronRight, Copy, Eye, EyeOff, FolderPlus, Layers, Package, Plus, Search, Trash2 } from 'lucide-react';
import { useStore } from '../engine/store';
import type { CreateKind } from '../engine/store';
import { IconBtn, Menu, MenuItem, MenuLabel } from './ui';

const CREATE: { group: string; items: [CreateKind, string][] }[] = [
  { group: 'General', items: [['empty', 'Create Empty']] },
  { group: '3D Object', items: [['cube', 'Cube'], ['sphere', 'Sphere'], ['capsule', 'Capsule'], ['cylinder', 'Cylinder'], ['cone', 'Cone'], ['torus', 'Torus'], ['plane', 'Plane']] },
  { group: 'Light', items: [['dirlight', 'Directional Light'], ['pointlight', 'Point Light'], ['spotlight', 'Spot Light']] },
  { group: 'Other', items: [['camera', 'Camera'], ['particles', 'Particle System'], ['audio', 'Audio Source']] },
];

export default function Hierarchy() {
  const nodes = useStore((s) => s.nodes);
  const rootIds = useStore((s) => s.rootIds);
  const selection = useStore((s) => s.selection);
  const play = useStore((s) => s.play);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [renaming, setRenaming] = useState<string | null>(null);
  const [dropInfo, setDropInfo] = useState<{ id: string; pos: 'before' | 'inside' | 'after' } | null>(null);
  const st = useStore.getState;
  const locked = play !== 'edit';

  const rows = useMemo(() => {
    const out: { id: string; depth: number }[] = [];
    if (query.trim()) {
      const q = query.toLowerCase();
      Object.values(nodes).forEach((n) => {
        if (n.name.toLowerCase().includes(q)) out.push({ id: n.id, depth: 0 });
      });
      return out;
    }
    const walk = (id: string, depth: number) => {
      const n = nodes[id];
      if (!n) return;
      out.push({ id, depth });
      if (!collapsed.has(id)) n.children.forEach((c) => walk(c, depth + 1));
    };
    rootIds.forEach((r) => walk(r, 0));
    return out;
  }, [nodes, rootIds, collapsed, query]);

  const onRowClick = (e: React.MouseEvent, id: string) => {
    if (e.shiftKey && selection.length) {
      const a = rows.findIndex((r) => r.id === selection[selection.length - 1]);
      const b = rows.findIndex((r) => r.id === id);
      const [lo, hi] = a < b ? [a, b] : [b, a];
      st().setSelection(rows.slice(lo, hi + 1).map((r) => r.id));
    } else st().select(id, e.ctrlKey || e.metaKey);
  };

  const handleDrop = (e: React.DragEvent, target: string | null, pos: 'before' | 'inside' | 'after') => {
    e.preventDefault();
    setDropInfo(null);
    if (locked) return;
    const assetId = e.dataTransfer.getData('nova/asset');
    const drag = e.dataTransfer.getData('nova/node');
    if (assetId && target) {
      const a = st().assets.find((x) => x.id === assetId);
      if (!a) return;
      const n = st().nodes[target];
      if (a.type === 'script') {
        st().addComp(target, 'Script');
        const comp = st().nodes[target].comps.filter((c) => c.type === 'Script').pop();
        if (comp) st().updateComp(target, comp.id, { scriptId: a.id, vars: {} });
      } else if (a.type === 'material') {
        const mr = n.comps.find((c) => c.type === 'MeshRenderer');
        if (mr) st().updateComp(target, mr.id, { materialId: a.id });
        else st().log('warn', `"${n.name}" has no Mesh Renderer to assign the material to.`);
      } else if (a.type === 'audio') {
        if (!n.comps.some((c) => c.type === 'AudioSource')) st().addComp(target, 'AudioSource');
        const comp = st().nodes[target].comps.find((c) => c.type === 'AudioSource')!;
        st().updateComp(target, comp.id, { clipId: a.id });
      } else st().instantiateAsset(a.id, target);
      return;
    }
    if (!drag) return;
    const ids: string[] = JSON.parse(drag);
    for (const id of ids) {
      if (target === null) st().reparent(id, null);
      else if (pos === 'inside') st().reparent(id, target);
      else {
        const tn = st().nodes[target];
        const sibs = (tn.parent ? st().nodes[tn.parent].children : st().rootIds).filter((c) => c !== id);
        const idx = sibs.indexOf(target) + (pos === 'after' ? 1 : 0);
        st().reparent(id, tn.parent, idx);
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#1e1f23]">
      <div className="flex items-center gap-1 px-2 h-9 border-b border-[#2a2c31] shrink-0">
        <Layers size={14} className="text-gray-400" />
        <span className="text-xs font-semibold text-gray-200 mr-auto">Hierarchy</span>
        <Menu
          trigger={
            <IconBtn title="Create object" disabled={locked}>
              <Plus size={14} /> Create
            </IconBtn>
          }
        >
          {(close) =>
            CREATE.map((g) => (
              <div key={g.group}>
                <MenuLabel>{g.group}</MenuLabel>
                {g.items.map(([k, label]) => (
                  <MenuItem
                    key={k}
                    onClick={() => {
                      const activeGameRoot = st().rootIds.find((rootId) => {
                        const root = st().nodes[rootId];
                        return !!root && root.active && root.name.startsWith('[BLOCK OPS] ');
                      });
                      st().create(k, activeGameRoot || null);
                      close();
                    }}
                  >
                    {label}
                  </MenuItem>
                ))}
              </div>
            ))
          }
        </Menu>
        <IconBtn title="Create child of selection" disabled={locked || selection.length !== 1} onClick={() => st().create('empty', selection[0])}>
          <Box size={14} />
        </IconBtn>
        <IconBtn title="Group selection (Ctrl+G)" disabled={locked || !selection.length} onClick={() => st().groupSelected()}>
          <FolderPlus size={14} />
        </IconBtn>
        <IconBtn title="Duplicate (Ctrl+D)" disabled={locked || !selection.length} onClick={() => st().duplicateSelected()}>
          <Copy size={14} />
        </IconBtn>
        <IconBtn title="Delete (Del)" danger disabled={locked || !selection.length} onClick={() => st().deleteSelected()}>
          <Trash2 size={14} />
        </IconBtn>
      </div>
      <div className="p-2 border-b border-[#2a2c31] shrink-0">
        <div className="flex items-center gap-1.5 bg-[#15161a] border border-[#2e3036] rounded px-2 focus-within:border-[#4d8dff]">
          <Search size={12} className="text-gray-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search objects…" className="flex-1 bg-transparent py-1 text-xs outline-none text-gray-100" />
        </div>
      </div>
      <div
        className="flex-1 overflow-auto py-1"
        onClick={(e) => e.target === e.currentTarget && st().select(null)}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => handleDrop(e, null, 'inside')}
      >
        {rows.length === 0 && <div className="p-4 text-xs text-gray-500 text-center">{query ? 'No matches.' : 'Scene is empty. Use Create to add objects.'}</div>}
        {rows.map(({ id, depth }) => {
          const n = nodes[id];
          const sel = selection.includes(id);
          const hasKids = n.children.length > 0 && !query;
          const di = dropInfo?.id === id ? dropInfo.pos : null;
          const isPrefabLike = n.comps.some((c) => c.type === 'Script');
          return (
            <div
              key={id}
              draggable={!locked && renaming !== id}
              onDragStart={(e) => {
                const ids = sel ? selection : [id];
                e.dataTransfer.setData('nova/node', JSON.stringify(ids));
                e.dataTransfer.effectAllowed = 'move';
              }}
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                const r = e.currentTarget.getBoundingClientRect();
                const y = (e.clientY - r.top) / r.height;
                setDropInfo({ id, pos: y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'inside' });
              }}
              onDragLeave={() => setDropInfo(null)}
              onDrop={(e) => {
                e.stopPropagation();
                handleDrop(e, id, dropInfo?.id === id ? dropInfo.pos : 'inside');
              }}
              onClick={(e) => onRowClick(e, id)}
              onDoubleClick={() => !locked && setRenaming(id)}
              className={`relative flex items-center gap-1 h-6 pr-2 cursor-default text-xs select-none ${
                sel ? 'bg-[#2c4f8f] text-white' : 'text-gray-300 hover:bg-[#2a2d33]'
              } ${!n.active ? 'opacity-50' : ''} ${di === 'inside' ? 'ring-1 ring-inset ring-[#4d8dff] bg-[#2a3a5a]' : ''}`}
              style={{ paddingLeft: 6 + depth * 14 }}
            >
              {di === 'before' && <div className="absolute top-0 left-0 right-0 h-0.5 bg-[#4d8dff]" />}
              {di === 'after' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#4d8dff]" />}
              <span
                className="w-4 flex justify-center text-gray-400"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!hasKids) return;
                  const c = new Set(collapsed);
                  c.has(id) ? c.delete(id) : c.add(id);
                  setCollapsed(c);
                }}
              >
                {hasKids ? collapsed.has(id) ? <ChevronRight size={12} /> : <ChevronDown size={12} /> : null}
              </span>
              <Package size={12} className={isPrefabLike ? 'text-emerald-400' : 'text-sky-400'} />
              {renaming === id ? (
                <input
                  autoFocus
                  defaultValue={n.name}
                  className="flex-1 min-w-0 bg-[#15161a] border border-[#4d8dff] rounded px-1 text-xs outline-none text-white"
                  onFocus={(e) => e.target.select()}
                  onBlur={(e) => {
                    st().rename(id, e.target.value.trim());
                    setRenaming(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    if (e.key === 'Escape') setRenaming(null);
                  }}
                />
              ) : (
                <span className="flex-1 min-w-0 truncate" title={`${n.name}${n.parent && nodes[n.parent] ? ` · Child of ${nodes[n.parent].name}` : " · Root object"}`} >{n.name}{n.children.length > 0 && <span className="ml-1 text-[9px] text-gray-500">({n.children.length} children)</span>}</span>
              )}
              <span className="text-[9px] text-gray-600" title={n.parent && nodes[n.parent] ? `Child of ${nodes[n.parent].name}` : 'Root object'}>{n.parent ? 'Child' : 'Root'}</span>
              <button
                title={n.active ? 'Disable object' : 'Enable object'}
                disabled={locked}
                className="text-gray-400 hover:text-white disabled:opacity-40"
                onClick={(e) => {
                  e.stopPropagation();
                  st().setActive(id, !n.active);
                }}
              >
                {n.active ? <Eye size={12} /> : <EyeOff size={12} />}
              </button>
            </div>
          );
        })}
      </div>
      <div className="px-2 py-1 border-t border-[#2a2c31] text-[10px] text-gray-500 shrink-0">
        {Object.keys(nodes).length} objects · {selection.length} selected
      </div>
    </div>
  );
}
