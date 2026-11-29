import { useRef, useState } from 'react';
import { Copy, Download, FolderOpen, Pencil, Trash2, Upload } from 'lucide-react';
import { useStore } from '../engine/store';
import { TEMPLATES } from '../engine/templates';
import type { TemplateId } from '../engine/templates';
import { deleteProject, duplicateProject, listProjects, loadProjectData, renameProject, saveProjectData } from '../engine/projects';
import { buildPlayer, exportProject } from '../engine/build';
import { uid } from '../engine/templates';
import type { ProjectData } from '../engine/types';
import { Btn, Checkbox, ColorField, Modal, NumberField, Row, TextField } from './ui';
import { engine } from '../engine/engine';

const st = useStore.getState;
const close = () => useStore.setState({ dialog: null });

export function ProjectsDialog() {
  const [, force] = useState(0);
  const cur = useStore((s) => s.projectId);
  const file = useRef<HTMLInputElement>(null);
  const list = listProjects();
  const open = (id: string) => {
    if (engine.playing) engine.stop();
    st().save();
    const d = loadProjectData(id);
    if (!d) return st().log('error', 'Project data not found.');
    st().loadProject(id, d);
    close();
  };
  return (
    <Modal title="Projects" onClose={close} width="max-w-3xl">
      <div className="flex gap-2 mb-3">
        <Btn primary onClick={() => useStore.setState({ dialog: 'new' })}>+ New Project</Btn>
        <Btn onClick={() => file.current?.click()}><Upload size={12} className="inline mr-1" />Import project file</Btn>
        <Btn onClick={exportProject}><Download size={12} className="inline mr-1" />Export current</Btn>
        <input
          ref={file}
          type="file"
          accept=".json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            try {
              const d = JSON.parse(await f.text()) as ProjectData;
              if (!d.nodes || !d.rootIds || !d.assets) throw new Error('not a NOVA project file');
              d.settings ||= { gravity: -9.81, mouseSensitivity: 1, axes: { Horizontal: { pos: 'D, ArrowRight', neg: 'A, ArrowLeft' }, Vertical: { pos: 'W, ArrowUp', neg: 'S, ArrowDown' } } };
              const id = uid();
              saveProjectData(id, d);
              open(id);
            } catch (err: any) {
              st().log('error', `Import failed: ${err.message}`);
            }
          }}
        />
      </div>
      <div className="space-y-1.5">
        {list.length === 0 && <div className="text-xs text-gray-500">No saved projects.</div>}
        {list.map((p) => (
          <div key={p.id} className={`flex items-center gap-2 rounded border px-3 py-2 ${p.id === cur ? 'border-[#4d8dff] bg-[#25395e]/50' : 'border-[#33363c] bg-[#26282d]'}`}>
            <div className="flex-1 min-w-0">
              <div className="text-sm text-gray-100 truncate">{p.name} {p.id === cur && <span className="text-[10px] text-[#4d8dff]">(open)</span>}</div>
              <div className="text-[10px] text-gray-500">Last saved {new Date(p.updated).toLocaleString()}</div>
            </div>
            <Btn onClick={() => open(p.id)}><FolderOpen size={12} className="inline mr-1" />Open</Btn>
            <Btn onClick={() => { const n = prompt('Rename project', p.name); if (n) { renameProject(p.id, n); if (p.id === cur) useStore.setState({ projectName: n }); force((x) => x + 1); } }}><Pencil size={12} /></Btn>
            <Btn onClick={() => { if (p.id === cur) st().save(); duplicateProject(p.id, uid()); force((x) => x + 1); }}><Copy size={12} /></Btn>
            <Btn danger disabled={p.id === cur} onClick={() => { if (confirm(`Delete project "${p.name}"? This cannot be undone.`)) { deleteProject(p.id); force((x) => x + 1); } }}><Trash2 size={12} /></Btn>
          </div>
        ))}
      </div>
      <p className="text-[10px] text-gray-500 mt-3">Projects are stored in this browser (localStorage) and autosaved. Use Export to keep a backup file.</p>
    </Modal>
  );
}

export function NewProjectDialog() {
  const [name, setName] = useState('My Game');
  const [tpl, setTpl] = useState<TemplateId>('3d');
  return (
    <Modal title="New Project" onClose={close}>
      <Row label="Project name"><TextField value={name} onChange={setName} /></Row>
      <div className="grid grid-cols-2 gap-2 mt-3">
        {TEMPLATES.map((t) => (
          <button key={t.id} onClick={() => setTpl(t.id)} className={`text-left rounded border p-3 ${tpl === t.id ? 'border-[#4d8dff] bg-[#25395e]/60' : 'border-[#33363c] bg-[#26282d] hover:bg-[#2c2f35]'}`}>
            <div className="text-sm text-gray-100">{t.name}</div>
            <div className="text-[11px] text-gray-400 mt-0.5">{t.desc}</div>
          </button>
        ))}
      </div>
      <div className="flex justify-end gap-2 mt-4">
        <Btn onClick={close}>Cancel</Btn>
        <Btn primary disabled={!name.trim()} onClick={() => { if (engine.playing) engine.stop(); st().save(); st().newProject(name.trim(), tpl); close(); }}>Create Project</Btn>
      </div>
    </Modal>
  );
}

export function BuildDialog() {
  const b = useStore((s) => s.build);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Build Settings" onClose={close} width="max-w-lg">
      <div className="space-y-2">
        <Row label="Platform"><span className="text-xs text-gray-300">Standalone Web Player (single .html, runs offline)</span></Row>
        <Row label="Product name"><TextField value={b.productName} onChange={(v) => st().setBuild({ productName: v })} /></Row>
        <Row label="Company"><TextField value={b.companyName} onChange={(v) => st().setBuild({ companyName: v })} /></Row>
        <Row label="Version"><TextField value={b.version} onChange={(v) => st().setBuild({ version: v })} /></Row>
        <Row label="Development build"><Checkbox checked={b.development} onChange={(v) => st().setBuild({ development: v })} /></Row>
        <Row label="Show FPS overlay"><Checkbox checked={b.showFps || b.development} onChange={(v) => st().setBuild({ showFps: v })} /></Row>
        <Row label="Scenes in build"><span className="text-xs text-gray-300">Current scene (1)</span></Row>
      </div>
      <p className="text-[11px] text-gray-500 mt-3 leading-relaxed">
        The build embeds your scene, scripts, materials and imported assets together with the player runtime into one HTML file.
        It is <b>not</b> a Windows .exe — see Help → Native architecture for how this maps to a native player.
      </p>
      <div className="flex justify-end gap-2 mt-4">
        <Btn onClick={close}>Close</Btn>
        <Btn primary disabled={busy} onClick={async () => { setBusy(true); await buildPlayer(); setBusy(false); }}>{busy ? 'Building…' : 'Build'}</Btn>
      </div>
    </Modal>
  );
}

export function SettingsDialog() {
  const s = useStore((x) => x.settings);
  const env = useStore((x) => x.env);
  return (
    <Modal title="Project Settings" onClose={close} width="max-w-xl">
      <h3 className="text-xs font-semibold text-gray-300 mb-2">Physics</h3>
      <Row label="Gravity (Y)"><NumberField value={s.gravity} step={0.1} onChange={(v) => st().setSettings({ gravity: v })} /></Row>
      <h3 className="text-xs font-semibold text-gray-300 mt-4 mb-2">Input Manager</h3>
      <Row label="Mouse sensitivity"><NumberField value={s.mouseSensitivity} step={0.1} min={0.05} onChange={(v) => st().setSettings({ mouseSensitivity: v })} /></Row>
      <div className="text-[10px] text-gray-500 my-1">Axis bindings: comma-separated key names (W, A, Space, LeftShift, ArrowUp…). Game controller left stick maps to Horizontal / Vertical automatically.</div>
      {Object.entries(s.axes).map(([name, b]) => (
        <div key={name} className="rounded border border-[#33363c] p-2 mb-2 space-y-1.5">
          <div className="text-xs text-gray-200 font-medium">{name}</div>
          <Row label="Positive"><TextField value={b.pos} onChange={(v) => st().setSettings({ axes: { ...s.axes, [name]: { ...b, pos: v } } })} /></Row>
          <Row label="Negative"><TextField value={b.neg} onChange={(v) => st().setSettings({ axes: { ...s.axes, [name]: { ...b, neg: v } } })} /></Row>
        </div>
      ))}
      <h3 className="text-xs font-semibold text-gray-300 mt-4 mb-2">Environment</h3>
      <Row label="Background"><ColorField value={env.background} onChange={(v) => st().setEnv({ background: v })} /></Row>
      <div className="flex justify-end mt-4"><Btn primary onClick={close}>Done</Btn></div>
    </Modal>
  );
}

export function PrefsDialog() {
  const p = useStore((s) => s.prefs);
  const set = (x: Partial<typeof p>) => useStore.setState({ prefs: { ...p, ...x } });
  return (
    <Modal title="Preferences" onClose={close} width="max-w-md">
      <div className="space-y-2">
        <Row label="Autosave (5 s)"><Checkbox checked={p.autosave} onChange={(v) => set({ autosave: v })} /></Row>
        <Row label="Snap gizmos"><Checkbox checked={p.snap} onChange={(v) => set({ snap: v })} /></Row>
        <Row label="Show grid"><Checkbox checked={p.showGrid} onChange={(v) => set({ showGrid: v })} /></Row>
        <Row label="Panel layout"><Btn onClick={() => { st().save(); localStorage.removeItem('nova.layout'); location.reload(); }}>Reset layout</Btn></Row>
      </div>
      <div className="flex justify-end mt-4"><Btn primary onClick={close}>Done</Btn></div>
    </Modal>
  );
}
