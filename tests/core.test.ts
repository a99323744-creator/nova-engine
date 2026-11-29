// Headless tests for the engine core (no DOM / WebGL needed).
// Run:  npx esbuild tests/core.test.ts --bundle --platform=node --outfile=/tmp/core.test.cjs && node /tmp/core.test.cjs
import * as THREE from 'three';
import { Body, PhysicsWorld } from '../src/engine/physics';
import { compileScript, Input, Time, TransformAPI } from '../src/engine/scripting';
import { createProjectData, SCRIPT_WASD } from '../src/engine/templates';
import { useStore } from '../src/engine/store';

let failed = 0;
const ok = (c: boolean, msg: string) => {
  console.log((c ? 'PASS ' : 'FAIL ') + msg);
  if (!c) failed++;
};

// ---- physics: a falling box comes to rest on the ground, bouncy ball bounces
{
  const scene = new THREE.Scene();
  const mk = (y: number, sx: number, sy: number, sz: number) => {
    const g = new THREE.Group();
    g.position.set(0, y, 0);
    g.scale.set(sx, sy, sz);
    scene.add(g);
    return g;
  };
  const ground = mk(-0.25, 20, 0.5, 20);
  const box = mk(3, 1, 1, 1);
  const w = new PhysicsWorld();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  w.add(new Body(ground, 'g', 'Ground', 'box', v(1, 1, 1), 0.5, false, 0, 0.8, false, 1, 0, false, false));
  const b = new Body(box, 'b', 'Box', 'box', v(1, 1, 1), 0.5, false, 0, 0.5, true, 1, 0.05, true, false);
  w.add(b);
  let hits = 0;
  w.onEvent = () => hits++;
  scene.updateMatrixWorld(true);
  for (let i = 0; i < 300; i++) {
    w.step(1 / 60);
    scene.updateMatrixWorld(true);
  }
  ok(Math.abs(box.position.y - 0.5) < 0.05, `box rests on ground (y=${box.position.y.toFixed(3)})`);
  ok(b.grounded, 'box reports grounded');
  ok(hits === 1, `one collision event fired (${hits})`);
  const hit = w.raycast(v(0, 10, 0), v(0, -1, 0), 100);
  ok(!!hit && Math.abs(hit.distance - 9.0) < 0.1, `raycast hits box top (d=${hit?.distance.toFixed(2)})`);
}

// ---- scripting
{
  const r = compileScript('t1', SCRIPT_WASD);
  ok(r.ok && r.className === 'WASDMovement', 'WASDMovement compiles');
  ok(r.fields.length === 2 && r.fields[0].name === 'moveSpeed', 'public fields reflected for Inspector');
  const bad = compileScript('t2', 'class A extends NovaBehaviour { update() { let = ; } }');
  ok(!bad.ok && !!bad.error, 'syntax error is reported: ' + bad.error);
  const none = compileScript('t3', 'const x = 1;');
  ok(!none.ok, 'missing NovaBehaviour class is reported');
  // run WASD update with a fake key press
  Input.settings = createProjectData('x', 'empty').settings;
  Input.keys.add('KeyD');
  Time.deltaTime = 0.5;
  const inst: any = new r.ctor!();
  const obj = new THREE.Group();
  inst.transform = new TransformAPI(obj, {} as any);
  inst.update();
  ok(Math.abs(obj.position.x - 2.5) < 1e-6, `WASD moves +X 2.5 units (x=${obj.position.x})`);
}

// ---- store: create / reparent / duplicate / undo
{
  const s = useStore.getState();
  const data = createProjectData('Test', '3d');
  s.loadProject('t', data);
  const n0 = Object.keys(useStore.getState().nodes).length;
  const a = useStore.getState().create('cube');
  const b = useStore.getState().create('sphere');
  useStore.getState().updateNode(a, { position: [10, 0, 0] });
  useStore.getState().reparent(b, a);
  ok(useStore.getState().nodes[a].children.includes(b), 'reparent adds child');
  useStore.getState().reparent(a, b);
  ok(useStore.getState().nodes[a].parent === null, 'cycle prevented');
  useStore.getState().setSelection([a]);
  useStore.getState().duplicateSelected();
  ok(Object.keys(useStore.getState().nodes).length === n0 + 4, 'duplicate clones subtree');
  useStore.getState().deleteSelected();
  ok(Object.keys(useStore.getState().nodes).length === n0 + 2, 'delete removes subtree');
  useStore.getState().undo();
  ok(Object.keys(useStore.getState().nodes).length === n0 + 4, 'undo restores');
  useStore.getState().redo();
  ok(Object.keys(useStore.getState().nodes).length === n0 + 2, 'redo re-applies');
  // world transform preserved on reparent
  const c = useStore.getState().create('cube');
  useStore.getState().updateNode(c, { position: [1, 2, 3] });
  const p = useStore.getState().create('empty');
  useStore.getState().updateNode(p, { position: [5, 0, 0] });
  useStore.getState().reparent(c, p);
  const lp = useStore.getState().nodes[c].position;
  ok(Math.abs(lp[0] + 4) < 1e-6 && Math.abs(lp[1] - 2) < 1e-6, 'reparent preserves world position');
  useStore.getState().createPrefab(c);
  const before = Object.keys(useStore.getState().nodes).length;
  const pf = useStore.getState().assets.find((x) => x.type === 'prefab')!;
  useStore.getState().instantiateAsset(pf.id);
  ok(Object.keys(useStore.getState().nodes).length === before + 1, 'prefab instantiates');
}

// ---- templates all valid
for (const t of ['empty', '3d', '2d', 'fps', 'tps'] as const) {
  const d = createProjectData('T', t);
  const bad = Object.values(d.nodes).some((n) => n.children.some((c) => !d.nodes[c] || d.nodes[c].parent !== n.id));
  ok(!bad && d.rootIds.every((r) => d.nodes[r]), `template "${t}" is a consistent tree (${Object.keys(d.nodes).length} nodes)`);
  const scripts = Object.values(d.nodes).flatMap((n) => n.comps.filter((c) => c.type === 'Script'));
  ok(scripts.every((c) => { const a = d.assets.find((x) => x.id === c.props.scriptId); return a && compileScript(a.id, a.content!).ok; }), `template "${t}" scripts compile`);
}

console.log(failed ? `\n${failed} FAILED` : '\nAll tests passed');
process.exit(failed ? 1 : 0);
