import * as THREE from 'three';
import type { Settings } from './types';
import { DEFAULT_SETTINGS } from './types';
import type { Body, PhysicsWorld } from './physics';

/* ------------------------------------------------------------------ */
/* Logging                                                             */
/* ------------------------------------------------------------------ */
type LogFn = (level: 'log' | 'warn' | 'error', msg: string, stack?: string) => void;
let logSink: LogFn = () => {};
export const setLogSink = (f: LogFn) => (logSink = f);
const fmt = (a: any[]) =>
  a.map((x) => (typeof x === 'object' && x !== null ? (x.isVector3 ? `(${x.x.toFixed(2)}, ${x.y.toFixed(2)}, ${x.z.toFixed(2)})` : safeJson(x)) : String(x))).join(' ');
const safeJson = (x: any) => {
  try {
    return JSON.stringify(x);
  } catch {
    return String(x);
  }
};
export const Debug = {
  log: (...a: any[]) => logSink('log', fmt(a)),
  warn: (...a: any[]) => logSink('warn', fmt(a)),
  error: (...a: any[]) => logSink('error', fmt(a), new Error().stack),
};

/* ------------------------------------------------------------------ */
/* Time / Mathf                                                        */
/* ------------------------------------------------------------------ */
export const Time = { deltaTime: 0, fixedDeltaTime: 1 / 60, time: 0, frameCount: 0, timeScale: 1 };

export const Mathf = {
  PI: Math.PI,
  Deg2Rad: Math.PI / 180,
  Rad2Deg: 180 / Math.PI,
  clamp: (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)),
  clamp01: (v: number) => Math.min(1, Math.max(0, v)),
  lerp: (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t)),
  abs: Math.abs,
  sin: Math.sin,
  cos: Math.cos,
  sqrt: Math.sqrt,
  min: Math.min,
  max: Math.max,
  sign: Math.sign,
  random: (a = 0, b = 1) => a + Math.random() * (b - a),
};

/* ------------------------------------------------------------------ */
/* Input                                                               */
/* ------------------------------------------------------------------ */
const keyCode = (name: string): string => {
  if (/^[a-zA-Z]$/.test(name)) return 'Key' + name.toUpperCase();
  if (/^[0-9]$/.test(name)) return 'Digit' + name;
  const map: Record<string, string> = {
    LeftShift: 'ShiftLeft',
    RightShift: 'ShiftRight',
    LeftControl: 'ControlLeft',
    RightControl: 'ControlRight',
    LeftAlt: 'AltLeft',
    RightAlt: 'AltRight',
    UpArrow: 'ArrowUp',
    DownArrow: 'ArrowDown',
    LeftArrow: 'ArrowLeft',
    RightArrow: 'ArrowRight',
    Return: 'Enter',
  };
  return map[name] || name;
};

export const KeyCode: Record<string, string> = new Proxy({}, { get: (_t, p) => String(p) });

class InputSystem {
  keys = new Set<string>();
  down = new Set<string>();
  up = new Set<string>();
  buttons = new Set<number>();
  bDown = new Set<number>();
  mdx = 0;
  mdy = 0;
  settings: Settings = DEFAULT_SETTINGS;
  private el: HTMLElement | null = null;
  private handlers: [any, string, any][] = [];

  attach(el: HTMLElement) {
    this.detach();
    this.el = el;
    const add = (t: any, ev: string, fn: any) => {
      t.addEventListener(ev, fn);
      this.handlers.push([t, ev, fn]);
    };
    add(window, 'keydown', (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) return;
      if (!e.repeat) this.down.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
    });
    add(window, 'keyup', (e: KeyboardEvent) => {
      this.keys.delete(e.code);
      this.up.add(e.code);
    });
    add(window, 'blur', () => this.keys.clear());
    add(el, 'mousedown', (e: MouseEvent) => {
      this.buttons.add(e.button);
      this.bDown.add(e.button);
    });
    add(window, 'mouseup', (e: MouseEvent) => this.buttons.delete(e.button));
    add(window, 'mousemove', (e: MouseEvent) => {
      this.mdx += e.movementX || 0;
      this.mdy += e.movementY || 0;
    });
  }
  detach() {
    this.handlers.forEach(([t, ev, fn]) => t.removeEventListener(ev, fn));
    this.handlers = [];
    this.keys.clear();
    this.down.clear();
    this.up.clear();
    this.buttons.clear();
    this.bDown.clear();
    this.el = null;
  }
  endFrame() {
    this.down.clear();
    this.up.clear();
    this.bDown.clear();
    this.mdx = 0;
    this.mdy = 0;
  }
  getKey(name: string) {
    return this.keys.has(keyCode(name));
  }
  getKeyDown(name: string) {
    return this.down.has(keyCode(name));
  }
  getKeyUp(name: string) {
    return this.up.has(keyCode(name));
  }
  getMouseButton(b: number) {
    return this.buttons.has(b);
  }
  getMouseButtonDown(b: number) {
    return this.bDown.has(b);
  }
  private anyDown(list: string) {
    return list
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .some((k) => this.keys.has(keyCode(k)));
  }
  getAxis(name: string): number {
    if (name === 'Mouse X') return this.mdx * 0.1 * this.settings.mouseSensitivity;
    if (name === 'Mouse Y') return -this.mdy * 0.1 * this.settings.mouseSensitivity;
    const b = this.settings.axes[name];
    let v = 0;
    if (b) {
      if (this.anyDown(b.pos)) v += 1;
      if (this.anyDown(b.neg)) v -= 1;
    }
    // Game controller (left stick)
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && pads[0];
    if (pad) {
      const ax = name === 'Horizontal' ? pad.axes[0] : name === 'Vertical' ? -pad.axes[1] : 0;
      if (Math.abs(ax) > 0.15) v += ax;
    }
    return Math.max(-1, Math.min(1, v));
  }
  get isPointerLocked() {
    return !!this.el && document.pointerLockElement === this.el;
  }
}
export const Input = new InputSystem();

/* ------------------------------------------------------------------ */
/* Transform / GameObject wrappers                                     */
/* ------------------------------------------------------------------ */
export interface Host {
  findByName(name: string): GameObjectAPI | null;
  setActive(nodeId: string, v: boolean): void;
  physics: PhysicsWorld | null;
}

const _v = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const D2R = Math.PI / 180;

export class TransformAPI {
  constructor(public obj: THREE.Object3D, private host: Host) {}
  get position(): THREE.Vector3 {
    return this.obj.position;
  }
  set position(v: THREE.Vector3) {
    this.obj.position.copy(v);
  }
  get worldPosition(): THREE.Vector3 {
    return this.obj.getWorldPosition(new THREE.Vector3());
  }
  get localScale(): THREE.Vector3 {
    return this.obj.scale;
  }
  set localScale(v: THREE.Vector3) {
    this.obj.scale.copy(v);
  }
  /** Euler angles in degrees. */
  get eulerAngles(): THREE.Vector3 {
    const r = this.obj.rotation;
    return new THREE.Vector3(r.x / D2R, r.y / D2R, r.z / D2R);
  }
  set eulerAngles(v: THREE.Vector3) {
    this.obj.rotation.set(v.x * D2R, v.y * D2R, v.z * D2R);
  }
  get forward() {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.obj.quaternion);
  }
  get right() {
    return new THREE.Vector3(1, 0, 0).applyQuaternion(this.obj.quaternion);
  }
  get up() {
    return new THREE.Vector3(0, 1, 0).applyQuaternion(this.obj.quaternion);
  }
  translate(v: THREE.Vector3, space: 'self' | 'world' = 'self') {
    if (space === 'self') this.obj.position.add(_v.copy(v).applyQuaternion(this.obj.quaternion));
    else this.obj.position.add(v);
  }
  rotate(x: number, y: number, z: number) {
    _e.set(x * D2R, y * D2R, z * D2R, 'YXZ');
    _q.setFromEuler(_e);
    this.obj.quaternion.multiply(_q);
  }
  lookAt(target: THREE.Vector3) {
    this.obj.lookAt(target);
  }
  get childCount() {
    return this.obj.children.filter((c) => c.userData.nodeId).length;
  }
  getChild(i: number): TransformAPI | null {
    const c = this.obj.children.filter((c) => c.userData.nodeId)[i];
    return c ? new TransformAPI(c, this.host) : null;
  }
}

export class GameObjectAPI {
  transform: TransformAPI;
  constructor(public id: string, public obj: THREE.Object3D, private host: Host) {
    this.transform = new TransformAPI(obj, host);
  }
  get name() {
    return this.obj.name;
  }
  get active() {
    return this.obj.visible;
  }
  setActive(v: boolean) {
    this.host.setActive(this.id, v);
  }
  find(name: string) {
    return this.host.findByName(name);
  }
}

/* ------------------------------------------------------------------ */
/* NovaBehaviour                                                       */
/* ------------------------------------------------------------------ */
export class NovaBehaviour {
  transform!: TransformAPI;
  gameObject!: GameObjectAPI;
  rigidbody: Body | null = null;
  enabled = true;
  awake() {}
  start() {}
  update() {}
  fixedUpdate() {}
  lateUpdate() {}
  onCollisionEnter(_other: GameObjectAPI) {}
  onTriggerEnter(_other: GameObjectAPI) {}
  onDestroy() {}
}

const BASE_KEYS = new Set(['transform', 'gameObject', 'rigidbody', 'enabled']);

export interface CompiledScript {
  ok: boolean;
  error?: string;
  className?: string;
  ctor?: new () => NovaBehaviour;
  fields: { name: string; type: 'number' | 'boolean' | 'string'; value: any }[];
}

const cache = new Map<string, { src: string; res: CompiledScript }>();

export function makeGlobals(host: () => Host) {
  return {
    Physics: {
      raycast: (origin: THREE.Vector3, dir: THREE.Vector3, maxDistance = 1000) =>
        host().physics ? host().physics!.raycast(origin, dir, maxDistance) : null,
    },
    GameObject: { find: (name: string) => host().findByName(name) },
  };
}

let hostRef: Host | null = null;
export const setHost = (h: Host | null) => (hostRef = h);
const globals = makeGlobals(() => hostRef as Host);

export function compileScript(id: string, src: string): CompiledScript {
  const hit = cache.get(id);
  if (hit && hit.src === src) return hit.res;
  const res = doCompile(src);
  cache.set(id, { src, res });
  return res;
}

function doCompile(src: string): CompiledScript {
  const m = src.match(/class\s+(\w+)\s+extends\s+NovaBehaviour/);
  if (!m) {
    return { ok: false, error: 'No class deriving from NovaBehaviour found. Declare: class MyScript extends NovaBehaviour { ... }', fields: [] };
  }
  const className = m[1];
  try {
    const fn = new Function(
      'NovaBehaviour', 'Input', 'Time', 'Debug', 'Mathf', 'Vector3', 'Quaternion', 'KeyCode', 'Physics', 'GameObject',
      `"use strict";\n${src}\nreturn ${className};`
    );
    const ctor = fn(NovaBehaviour, Input, Time, Debug, Mathf, THREE.Vector3, THREE.Quaternion, KeyCode, globals.Physics, globals.GameObject);
    const probe = new ctor();
    const fields: CompiledScript['fields'] = [];
    for (const k of Object.keys(probe)) {
      if (BASE_KEYS.has(k) || k.startsWith('_')) continue;
      const v = (probe as any)[k];
      if (typeof v === 'number' || typeof v === 'boolean' || typeof v === 'string') fields.push({ name: k, type: typeof v as any, value: v });
    }
    return { ok: true, className, ctor, fields };
  } catch (e: any) {
    return { ok: false, error: `${e?.name || 'Error'}: ${e?.message || e}`, fields: [] };
  }
}

/** Members offered by the editor's auto-completion. */
export const API_COMPLETIONS: Record<string, string[]> = {
  Input: ['getAxis("Horizontal")', 'getAxis("Vertical")', 'getAxis("Mouse X")', 'getAxis("Mouse Y")', 'getKey(KeyCode.Space)', 'getKeyDown(KeyCode.Space)', 'getKeyUp(KeyCode.Space)', 'getMouseButton(0)', 'getMouseButtonDown(0)'],
  Time: ['deltaTime', 'fixedDeltaTime', 'time', 'frameCount'],
  Debug: ['log()', 'warn()', 'error()'],
  Mathf: ['clamp()', 'clamp01()', 'lerp()', 'abs()', 'sin()', 'cos()', 'sqrt()', 'min()', 'max()', 'sign()', 'random()', 'PI', 'Deg2Rad', 'Rad2Deg'],
  KeyCode: ['W', 'A', 'S', 'D', 'Space', 'LeftShift', 'LeftControl', 'UpArrow', 'DownArrow', 'LeftArrow', 'RightArrow', 'Enter', 'Escape', 'E', 'F', 'Q'],
  Physics: ['raycast(origin, direction, maxDistance)'],
  GameObject: ['find("Name")'],
  transform: ['position', 'worldPosition', 'localScale', 'eulerAngles', 'forward', 'right', 'up', 'translate(v)', 'translate(v, "world")', 'rotate(x, y, z)', 'lookAt(v)', 'getChild(0)', 'childCount'],
  gameObject: ['name', 'active', 'setActive(false)', 'find("Name")'],
  rigidbody: ['velocity', 'mass', 'addForce(v)', 'isGrounded', 'useGravity', 'isKinematic'],
  this: ['transform', 'gameObject', 'rigidbody', 'enabled'],
  Vector3: [],
};
