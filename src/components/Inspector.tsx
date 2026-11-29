import { Camera, Code2, Lightbulb, Move3d, Package, Plus, Trash2, Box, Zap, Volume2, Sparkles, Activity, Magnet, Palette } from 'lucide-react';
import type { ReactElement } from 'react';
import { useStore } from '../engine/store';
import { COMP_DEFS, MATERIAL_FIELDS } from '../engine/components';
import type { Field } from '../engine/components';
import { compileScript } from '../engine/scripting';
import type { Asset, Comp, GNode } from '../engine/types';
import { Btn, Checkbox, ColorField, IconBtn, Menu, MenuItem, NumberField, Row, Section, Select, TextField } from './ui';

const ICONS: Record<string, ReactElement> = {
  MeshRenderer: <Box size={13} className="text-sky-400" />,
  Light: <Lightbulb size={13} className="text-yellow-300" />,
  Camera: <Camera size={13} className="text-blue-300" />,
  Rigidbody: <Magnet size={13} className="text-orange-400" />,
  Collider: <Zap size={13} className="text-green-400" />,
  AudioSource: <Volume2 size={13} className="text-pink-400" />,
  ParticleSystem: <Sparkles size={13} className="text-amber-400" />,
  Animator: <Activity size={13} className="text-purple-400" />,
  Script: <Code2 size={13} className="text-emerald-400" />,
};

function FieldInput({ f, value, onChange, assets }: { f: Field; value: any; onChange: (v: any) => void; assets: Asset[] }) {
  switch (f.kind) {
    case 'number':
      return <NumberField value={value} onChange={onChange} step={f.step} min={f.min} max={f.max} />;
    case 'range':
      return (
        <div className="flex items-center gap-2 w-full">
          <input type="range" min={f.min} max={f.max} step={f.step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="flex-1 accent-[#4d8dff] h-1" />
          <NumberField value={value} onChange={onChange} step={f.step} min={f.min} max={f.max} className="w-14" />
        </div>
      );
    case 'color':
      return <ColorField value={value} onChange={onChange} />;
    case 'bool':
      return <Checkbox checked={!!value} onChange={onChange} />;
    case 'select':
      return <Select value={value} onChange={onChange} options={f.options!.map((o) => ({ value: o, label: o }))} />;
    case 'asset':
      return (
        <Select
          value={value || ''}
          onChange={onChange}
          options={[{ value: '', label: 'None' }, ...assets.filter((a) => a.type === f.assetType).map((a) => ({ value: a.id, label: a.name }))]}
        />
      );
  }
}

function ComponentCard({ node, comp }: { node: GNode; comp: Comp }) {
  const def = COMP_DEFS[comp.type];
  const assets = useStore((s) => s.assets);
  const st = useStore.getState;
  const set = (props: Record<string, any>) => st().updateComp(node.id, comp.id, props);

  const right = (
    <div className="flex items-center gap-1">
      <Checkbox checked={comp.enabled} onChange={(v) => st().updateComp(node.id, comp.id, {}, v)} />
      <IconBtn title="Remove component" danger onClick={() => st().removeComp(node.id, comp.id)}>
        <Trash2 size={12} />
      </IconBtn>
    </div>
  );

  let body: React.ReactNode;
  if (comp.type === 'Script') body = <ScriptBody node={node} comp={comp} assets={assets} />;
  else {
    const p = comp.props;
    const matAsset = comp.type === 'MeshRenderer' && p.materialId ? assets.find((a) => a.id === p.materialId) : undefined;
    body = (
      <>
        {def.hint && <div className="text-[10px] text-gray-500 leading-snug">{def.hint}</div>}
        {def.fields.filter((f) => !f.showIf || f.showIf(p)).map((f) => (
          <Row key={f.key} label={f.label}>
            <FieldInput f={f} value={p[f.key]} onChange={(v) => set({ [f.key]: v })} assets={assets} />
          </Row>
        ))}
        {comp.type === 'MeshRenderer' && (
          <div className="pt-1.5 mt-1 border-t border-[#2e3036] space-y-1.5">
            <Row label="Material">
              <Select
                value={p.materialId || ''}
                onChange={(v) => set({ materialId: v })}
                options={[{ value: '', label: 'Inline material' }, ...assets.filter((a) => a.type === 'material').map((a) => ({ value: a.id, label: a.name }))]}
              />
            </Row>
            {MATERIAL_FIELDS.map((f) => {
              const val = matAsset ? matAsset.data[f.key] : p[f.key];
              return (
                <Row key={f.key} label={f.label}>
                  <FieldInput
                    f={f}
                    value={val}
                    assets={assets}
                    onChange={(v) => (matAsset ? st().updateAssetData(matAsset.id, { [f.key]: v }) : set({ [f.key]: v }))}
                  />
                </Row>
              );
            })}
            {matAsset ? (
              <div className="text-[10px] text-sky-400">Editing shared material asset “{matAsset.name}”.</div>
            ) : (
              <Btn
                onClick={() => {
                  const data: Record<string, any> = {};
                  MATERIAL_FIELDS.forEach((f) => (data[f.key] = p[f.key]));
                  const id = st().addAsset({ name: node.name + ' Material', type: 'material', data });
                  set({ materialId: id });
                }}
              >
                Save as Material Asset
              </Btn>
            )}
          </div>
        )}
      </>
    );
  }

  return (
    <Section title={def.label} icon={ICONS[comp.type]} right={right}>
      <div className={comp.enabled ? '' : 'opacity-50 pointer-events-none'}>{body}</div>
    </Section>
  );
}

function ScriptBody({ node, comp, assets }: { node: GNode; comp: Comp; assets: Asset[] }) {
  const st = useStore.getState;
  const scripts = assets.filter((a) => a.type === 'script');
  const asset = scripts.find((a) => a.id === comp.props.scriptId);
  const res = asset ? compileScript(asset.id, asset.content || '') : null;
  const vars = comp.props.vars || {};
  return (
    <div className="space-y-1.5">
      <Row label="Script">
        <Select
          value={comp.props.scriptId || ''}
          onChange={(v) => st().updateComp(node.id, comp.id, { scriptId: v, vars: {} })}
          options={[{ value: '', label: 'None (Script)' }, ...scripts.map((a) => ({ value: a.id, label: a.name }))]}
        />
        {asset && (
          <IconBtn title="Open in script editor" onClick={() => st().set({ openScript: asset.id, view: 'script' })}>
            <Code2 size={13} />
          </IconBtn>
        )}
      </Row>
      {res && !res.ok && <div className="text-[11px] text-red-400 bg-red-950/40 border border-red-900 rounded p-1.5 break-words">{res.error}</div>}
      {res?.ok && res.fields.length === 0 && <div className="text-[10px] text-gray-500">No public fields.</div>}
      {res?.ok &&
        res.fields.map((f) => {
          const v = vars[f.name] ?? f.value;
          const set = (nv: any) => st().updateComp(node.id, comp.id, { vars: { ...vars, [f.name]: nv } });
          return (
            <Row key={f.name} label={f.name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())}>
              {f.type === 'number' ? <NumberField value={v} onChange={set} step={0.1} /> : f.type === 'boolean' ? <Checkbox checked={v} onChange={set} /> : <TextField value={v} onChange={set} />}
            </Row>
          );
        })}
    </div>
  );
}

function SceneSettings() {
  const env = useStore((s) => s.env);
  const st = useStore.getState;
  return (
    <div>
      <div className="px-3 py-2 text-xs text-gray-400 border-b border-[#2a2c31]">No object selected — showing scene environment.</div>
      <Section title="Environment & Lighting" icon={<Palette size={13} className="text-sky-400" />}>
        <Row label="Sky / Background"><ColorField value={env.background} onChange={(v) => st().setEnv({ background: v })} /></Row>
        <Row label="Ambient (IBL)">
          <FieldInput f={{ key: 'a', label: '', kind: 'range', min: 0, max: 3, step: 0.05 }} value={env.ambient} onChange={(v) => st().setEnv({ ambient: v })} assets={[]} />
        </Row>
        <Row label="Exposure">
          <FieldInput f={{ key: 'a', label: '', kind: 'range', min: 0.1, max: 3, step: 0.05 }} value={env.exposure} onChange={(v) => st().setEnv({ exposure: v })} assets={[]} />
        </Row>
        <Row label="Real-time Shadows"><Checkbox checked={env.shadows} onChange={(v) => st().setEnv({ shadows: v })} /></Row>
        <Row label="Fog"><Checkbox checked={env.fog} onChange={(v) => st().setEnv({ fog: v })} /></Row>
        {env.fog && (
          <>
            <Row label="Fog Color"><ColorField value={env.fogColor} onChange={(v) => st().setEnv({ fogColor: v })} /></Row>
            <Row label="Fog Density"><NumberField value={env.fogDensity} step={0.005} min={0} onChange={(v) => st().setEnv({ fogDensity: v })} /></Row>
          </>
        )}
        <div className="text-[10px] text-gray-500 pt-1">Rendering: ACES tone mapping, PBR (metal/roughness), image-based ambient lighting, PCF soft shadow maps, frustum culling.</div>
      </Section>
    </div>
  );
}

function AssetInspector({ id }: { id: string }) {
  const asset = useStore((s) => s.assets.find((a) => a.id === id));
  const st = useStore.getState;
  if (!asset) return null;
  return (
    <div>
      <div className="p-3 border-b border-[#2a2c31] space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-gray-500">Asset · {asset.type}</div>
        <TextField value={asset.name} onChange={(v) => st().updateAsset(id, { name: v })} />
      </div>
      <Section title="Metadata">
        <Row label="ID"><span className="text-[11px] font-mono text-gray-400">{asset.id}</span></Row>
        {asset.ext && <Row label="Format"><span className="text-xs text-gray-300">.{asset.ext}</span></Row>}
        {asset.size != null && <Row label="Size"><span className="text-xs text-gray-300">{(asset.size / 1024).toFixed(1)} KB</span></Row>}
        <Row label="Favorite"><Checkbox checked={!!asset.favorite} onChange={(v) => st().updateAsset(id, { favorite: v })} /></Row>
        {(() => {
          const users = Object.values(st().nodes).filter((n) => n.comps.some((c) => Object.values(c.props).includes(id)));
          return <Row label="Used by"><span className="text-xs text-gray-300">{users.length ? users.map((u) => u.name).join(', ') : 'nothing'}</span></Row>;
        })()}
      </Section>
      {asset.type === 'material' && (
        <Section title="Material">
          {MATERIAL_FIELDS.map((f) => (
            <Row key={f.key} label={f.label}>
              <FieldInput f={f} value={asset.data[f.key]} assets={st().assets} onChange={(v) => st().updateAssetData(id, { [f.key]: v })} />
            </Row>
          ))}
        </Section>
      )}
      {asset.type === 'texture' && (
        <Section title="Preview"><img src={asset.data} className="max-w-full rounded border border-[#2e3036] bg-[#111]" /></Section>
      )}
      {asset.type === 'audio' && (
        <Section title="Preview"><audio controls src={asset.data} className="w-full" /></Section>
      )}
      {asset.type === 'script' && (
        <Section title="Script">
          <Btn primary onClick={() => st().set({ openScript: id, view: 'script' })}>Open in Script Editor</Btn>
        </Section>
      )}
      {(asset.type === 'prefab' || asset.type === 'model') && (
        <Section title={asset.type === 'prefab' ? 'Prefab' : 'Model'}>
          <Btn primary onClick={() => st().instantiateAsset(id)} disabled={st().play !== 'edit'}>Add to Scene</Btn>
          {asset.type === 'prefab' && <div className="text-[10px] text-gray-500">Instances are independent copies (no live prefab linking / overrides yet).</div>}
        </Section>
      )}
    </div>
  );
}

export default function Inspector() {
  const selection = useStore((s) => s.selection);
  const nodes = useStore((s) => s.nodes);
  const selectedAsset = useStore((s) => s.selectedAsset);
  const play = useStore((s) => s.play);
  const st = useStore.getState;
  const id = selection[selection.length - 1];
  const node = id ? nodes[id] : null;

  return (
    <div className="flex flex-col h-full bg-[#1e1f23]">
      <div className="flex items-center gap-1 px-2 h-9 border-b border-[#2a2c31] shrink-0">
        <Package size={14} className="text-gray-400" />
        <span className="text-xs font-semibold text-gray-200">Inspector</span>
        {play !== 'edit' && <span className="ml-auto text-[10px] text-amber-400">Play mode — editing locked</span>}
      </div>
      <div className={`flex-1 overflow-auto ${play !== 'edit' ? 'pointer-events-none opacity-70' : ''}`}>
        {selectedAsset ? (
          <AssetInspector id={selectedAsset} />
        ) : !node ? (
          <SceneSettings />
        ) : (
          <>
            {selection.length > 1 && <div className="px-3 py-1.5 text-[11px] text-amber-300 bg-amber-900/20 border-b border-amber-900/40">{selection.length} objects selected — editing the last selected.</div>}
            <div className="p-3 border-b border-[#2a2c31] space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox checked={node.active} onChange={(v) => st().setActive(node.id, v)} />
                <TextField value={node.name} onChange={(v) => st().updateNode(node.id, { name: v }, 'name' + node.id)} />
              </div>
              <div className="flex gap-1">
                <Btn onClick={() => st().createPrefab(node.id)}>Create Prefab</Btn>
              </div>
            </div>
            <Section title="Transform" icon={<Move3d size={13} className="text-gray-300" />}>
              {(['position', 'rotation', 'scale'] as const).map((k) => (
                <div key={k} className="space-y-1">
                  <div className="text-[11px] text-gray-400 capitalize">{k}{k === 'rotation' ? ' (°)' : ''}</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(['X', 'Y', 'Z'] as const).map((ax, i) => (
                      <NumberField
                        key={ax}
                        label={ax}
                        labelColor={['#ff6b6b', '#5fe07a', '#6aa0ff'][i]}
                        value={node[k][i]}
                        step={k === 'scale' ? 0.05 : k === 'rotation' ? 1 : 0.1}
                        onChange={(v) => {
                          const nv = [...node[k]] as [number, number, number];
                          nv[i] = v;
                          st().updateNode(node.id, { [k]: nv }, k + node.id + i);
                        }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </Section>
            {node.comps.map((c) => (
              <ComponentCard key={c.id} node={node} comp={c} />
            ))}
            <div className="p-3">
              <Menu
                trigger={
                  <button className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-[#33363d] hover:bg-[#3e4249] text-xs text-gray-100">
                    <Plus size={13} /> Add Component
                  </button>
                }
              >
                {(close) =>
                  Object.entries(COMP_DEFS).map(([type, def]) => {
                    const has = def.unique && node.comps.some((c) => c.type === type);
                    return (
                      <button
                        key={type}
                        disabled={has}
                        onClick={() => {
                          st().addComp(node.id, type);
                          close();
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-gray-200 hover:bg-[#2f5fb8] disabled:opacity-35 disabled:hover:bg-transparent"
                      >
                        {ICONS[type]} {def.label}
                      </button>
                    );
                  })
                }
              </Menu>
              <div className="mt-2 text-[10px] text-gray-500 text-center">
                Rigidbody auto-adds a Collider. <MenuItemHint />
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MenuItemHint() {
  return <span>Drag scripts from the Project panel onto objects.</span>;
}
void MenuItem;
