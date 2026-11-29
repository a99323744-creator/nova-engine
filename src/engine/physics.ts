import * as THREE from 'three';

/**
 * Built-in physics: semi-implicit Euler integration with axis-aligned box and sphere colliders,
 * iterative impulse-based contact resolution, trigger/collision events and ray casting.
 */
export class Body {
  pos = new THREE.Vector3();
  half = new THREE.Vector3(0.5, 0.5, 0.5);
  r = 0.5;
  velocity = new THREE.Vector3();
  grounded = false;
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3();

  constructor(
    public obj: THREE.Object3D,
    public nodeId: string,
    public name: string,
    public shape: 'box' | 'sphere',
    public size: THREE.Vector3,
    public radius: number,
    public isTrigger: boolean,
    public bounciness: number,
    public friction: number,
    public dynamic: boolean,
    public mass: number,
    public drag: number,
    public useGravity: boolean,
    public isKinematic: boolean
  ) {
    this.refresh();
  }
  get isGrounded() {
    return this.grounded;
  }
  addForce(f: THREE.Vector3) {
    if (this.dynamic) this.velocity.addScaledVector(f, 1 / this.mass);
  }
  refresh() {
    this.obj.updateWorldMatrix(true, false);
    this.obj.matrixWorld.decompose(this.pos, this.q, this.s);
    const sx = Math.abs(this.s.x), sy = Math.abs(this.s.y), sz = Math.abs(this.s.z);
    this.half.set((this.size.x * sx) / 2, (this.size.y * sy) / 2, (this.size.z * sz) / 2);
    this.r = this.radius * Math.max(sx, sy, sz);
  }
  write() {
    const p = this.obj.parent;
    const w = this.pos.clone();
    if (p) {
      p.updateWorldMatrix(true, false);
      p.worldToLocal(w);
    }
    this.obj.position.copy(w);
  }
}

interface Contact {
  n: THREE.Vector3;
  d: number;
}

function sphereBox(s: Body, b: Body): Contact | null {
  const dx = s.pos.x - b.pos.x, dy = s.pos.y - b.pos.y, dz = s.pos.z - b.pos.z;
  const cx = THREE.MathUtils.clamp(dx, -b.half.x, b.half.x);
  const cy = THREE.MathUtils.clamp(dy, -b.half.y, b.half.y);
  const cz = THREE.MathUtils.clamp(dz, -b.half.z, b.half.z);
  const ex = dx - cx, ey = dy - cy, ez = dz - cz;
  const dist = Math.hypot(ex, ey, ez);
  if (dist > 1e-6) {
    if (dist >= s.r) return null;
    return { n: new THREE.Vector3(ex / dist, ey / dist, ez / dist), d: s.r - dist };
  }
  const px = b.half.x - Math.abs(dx), py = b.half.y - Math.abs(dy), pz = b.half.z - Math.abs(dz);
  if (px <= py && px <= pz) return { n: new THREE.Vector3(Math.sign(dx) || 1, 0, 0), d: px + s.r };
  if (py <= pz) return { n: new THREE.Vector3(0, Math.sign(dy) || 1, 0), d: py + s.r };
  return { n: new THREE.Vector3(0, 0, Math.sign(dz) || 1), d: pz + s.r };
}

/** Contact normal points from b towards a. */
function test(a: Body, b: Body): Contact | null {
  if (a.shape === 'sphere' && b.shape === 'sphere') {
    const d = new THREE.Vector3().subVectors(a.pos, b.pos);
    const dist = d.length();
    const sum = a.r + b.r;
    if (dist >= sum) return null;
    return { n: dist > 1e-6 ? d.divideScalar(dist) : new THREE.Vector3(0, 1, 0), d: sum - dist };
  }
  if (a.shape === 'box' && b.shape === 'box') {
    const dx = a.pos.x - b.pos.x, dy = a.pos.y - b.pos.y, dz = a.pos.z - b.pos.z;
    const ox = a.half.x + b.half.x - Math.abs(dx);
    const oy = a.half.y + b.half.y - Math.abs(dy);
    const oz = a.half.z + b.half.z - Math.abs(dz);
    if (ox <= 0 || oy <= 0 || oz <= 0) return null;
    if (ox <= oy && ox <= oz) return { n: new THREE.Vector3(Math.sign(dx) || 1, 0, 0), d: ox };
    if (oy <= oz) return { n: new THREE.Vector3(0, Math.sign(dy) || 1, 0), d: oy };
    return { n: new THREE.Vector3(0, 0, Math.sign(dz) || 1), d: oz };
  }
  if (a.shape === 'sphere') return sphereBox(a, b);
  const r = sphereBox(b, a);
  if (!r) return null;
  r.n.negate();
  return r;
}

export type PhysEvent = (type: 'collision' | 'trigger', a: Body, b: Body) => void;

export interface RayHit {
  name: string;
  nodeId: string;
  distance: number;
  point: THREE.Vector3;
}

export class PhysicsWorld {
  bodies: Body[] = [];
  gravity = -9.81;
  onEvent: PhysEvent | null = null;
  private contacts = new Set<string>();

  add(b: Body) {
    this.bodies.push(b);
  }

  step(dt: number) {
    const bs = this.bodies.filter((b) => b.obj.visible && isVisible(b.obj));
    for (const b of bs) {
      b.refresh();
      b.grounded = false;
    }
    for (const b of bs) {
      if (!b.dynamic) continue;
      if (b.useGravity) b.velocity.y += this.gravity * dt;
      b.velocity.multiplyScalar(1 / (1 + b.drag * dt));
      b.pos.addScaledVector(b.velocity, dt);
    }
    const now = new Set<string>();
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < bs.length; i++) {
        for (let j = i + 1; j < bs.length; j++) {
          const a = bs[i], b = bs[j];
          if (!a.dynamic && !b.dynamic) continue;
          const c = test(a, b);
          if (!c) continue;
          const key = a.nodeId < b.nodeId ? a.nodeId + '|' + b.nodeId : b.nodeId + '|' + a.nodeId;
          if (a.isTrigger || b.isTrigger) {
            now.add('T' + key);
            continue;
          }
          now.add('C' + key);
          this.resolve(a, b, c, dt);
        }
      }
    }
    for (const b of bs) if (b.dynamic) b.write();
    if (this.onEvent) {
      const byId = new Map(bs.map((b) => [b.nodeId, b]));
      now.forEach((k) => {
        if (this.contacts.has(k)) return;
        const [ia, ib] = k.slice(1).split('|');
        const a = byId.get(ia), b = byId.get(ib);
        if (a && b) this.onEvent!(k[0] === 'T' ? 'trigger' : 'collision', a, b);
      });
    }
    this.contacts = now;
  }

  private resolve(a: Body, b: Body, c: Contact, dt: number) {
    const ia = a.dynamic ? 1 / a.mass : 0;
    const ib = b.dynamic ? 1 / b.mass : 0;
    const sum = ia + ib;
    const n = c.n;
    a.pos.addScaledVector(n, (c.d * ia) / sum);
    b.pos.addScaledVector(n, (-c.d * ib) / sum);
    const vn = new THREE.Vector3().subVectors(a.velocity, b.velocity).dot(n);
    if (vn < 0) {
      let e = Math.max(a.bounciness, b.bounciness);
      if (-vn < 1.5) e = 0;
      const j = (-(1 + e) * vn) / sum;
      a.velocity.addScaledVector(n, j * ia);
      b.velocity.addScaledVector(n, -j * ib);
    }
    const mu = (a.friction + b.friction) / 2;
    if (n.y > 0.5) {
      a.grounded = true;
      if (a.dynamic) this.damp(a, n, mu, dt);
    } else if (n.y < -0.5) {
      b.grounded = true;
      if (b.dynamic) this.damp(b, n, mu, dt);
    }
  }

  private damp(b: Body, n: THREE.Vector3, mu: number, dt: number) {
    const vt = b.velocity.clone().addScaledVector(n, -b.velocity.dot(n));
    b.velocity.addScaledVector(vt, -Math.min(1, mu * dt * 10));
  }

  raycast(origin: THREE.Vector3, dir: THREE.Vector3, maxDist = 1000): RayHit | null {
    const d = dir.clone().normalize();
    let best: RayHit | null = null;
    for (const b of this.bodies) {
      if (!isVisible(b.obj)) continue;
      b.refresh();
      let t: number | null = null;
      if (b.shape === 'sphere') {
        const oc = origin.clone().sub(b.pos);
        const bq = oc.dot(d), cq = oc.dot(oc) - b.r * b.r;
        const disc = bq * bq - cq;
        if (disc >= 0) {
          const t0 = -bq - Math.sqrt(disc);
          t = t0 >= 0 ? t0 : -bq + Math.sqrt(disc) >= 0 ? 0 : null;
        }
      } else {
        const mn = b.pos.clone().sub(b.half), mx = b.pos.clone().add(b.half);
        let tmin = 0, tmax = maxDist, hit = true;
        for (const ax of ['x', 'y', 'z'] as const) {
          if (Math.abs(d[ax]) < 1e-9) {
            if (origin[ax] < mn[ax] || origin[ax] > mx[ax]) hit = false;
          } else {
            let t1 = (mn[ax] - origin[ax]) / d[ax], t2 = (mx[ax] - origin[ax]) / d[ax];
            if (t1 > t2) [t1, t2] = [t2, t1];
            tmin = Math.max(tmin, t1);
            tmax = Math.min(tmax, t2);
            if (tmin > tmax) hit = false;
          }
        }
        if (hit) t = tmin;
      }
      if (t !== null && t <= maxDist && (!best || t < best.distance)) {
        best = { name: b.name, nodeId: b.nodeId, distance: t, point: origin.clone().addScaledVector(d, t) };
      }
    }
    return best;
  }
}

function isVisible(o: THREE.Object3D | null): boolean {
  while (o) {
    if (!o.visible) return false;
    o = o.parent;
  }
  return true;
}
