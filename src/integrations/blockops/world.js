// World: voxel geometry batching, collision, raycasting, navigation grid, cover points.
import * as THREE from 'three';

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const _texCache = {};
export function getBlockTexture(kind = 'block') {
  if (_texCache[kind]) return _texCache[kind];
  const size = 16;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const rnd = mulberry32(kind === 'ground' ? 77 : 1234);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = kind === 'ground' ? 0.82 + rnd() * 0.18 : 0.88 + rnd() * 0.12;
      if (rnd() < 0.08) v *= 0.88;
      if (kind === 'block' && (x === 0 || y === 0)) v *= 0.82;
      if (kind === 'ground' && (x === 0 || y === 0)) v *= 0.93;
      const k = (y * size + x) * 4;
      const val = Math.floor(255 * v);
      img.data[k] = img.data[k + 1] = img.data[k + 2] = val;
      img.data[k + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = 4;
  t.colorSpace = THREE.SRGBColorSpace;
  _texCache[kind] = t;
  return t;
}

// Ray vs AABB. Returns entry distance or -1. idx/idy/idz are inverse direction components.
export function rayAABB(ox, oy, oz, idx, idy, idz, x0, y0, z0, x1, y1, z1, out) {
  let t1 = (x0 - ox) * idx, t2 = (x1 - ox) * idx;
  let tmin = t1 < t2 ? t1 : t2, tmax = t1 < t2 ? t2 : t1;
  let ax = 0;
  t1 = (y0 - oy) * idy; t2 = (y1 - oy) * idy;
  let a = t1 < t2 ? t1 : t2, b = t1 < t2 ? t2 : t1;
  if (a > tmin) { tmin = a; ax = 1; }
  if (b < tmax) tmax = b;
  t1 = (z0 - oz) * idz; t2 = (z1 - oz) * idz;
  a = t1 < t2 ? t1 : t2; b = t1 < t2 ? t2 : t1;
  if (a > tmin) { tmin = a; ax = 2; }
  if (b < tmax) tmax = b;
  if (tmax < 0 || tmin > tmax) return -1;
  if (tmin < 0) { if (out) out.ax = -1; return 0; }
  if (out) out.ax = ax;
  return tmin;
}

const _col = new THREE.Color();

class BoxBatch {
  constructor() {
    this.pos = []; this.nor = []; this.col = []; this.uv = []; this.idx = []; this.n = 0;
  }
  add(x0, y0, z0, x1, y1, z1, color) {
    _col.set(color);
    const j = 0.93 + (((x0 * 73.1 + z0 * 31.7 + y0 * 11.3) % 1 + 1) % 1) * 0.1;
    const r = _col.r * j, g = _col.g * j, b = _col.b * j;
    const grounded = y0 < 0.05;
    const faces = [
      [[1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], 0],
      [[-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], 0],
      [[0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], 1],
      [[0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], 1],
      [[0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], 2],
    ];
    if (!grounded) faces.push([[0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], 2]);
    for (const [n, vs, uvk] of faces) {
      for (let i = 0; i < 4; i++) {
        const v = vs[i];
        this.pos.push(v[0], v[1], v[2]);
        this.nor.push(n[0], n[1], n[2]);
        const sh = grounded && n[1] === 0 && v[1] === y0 ? 0.78 : 1;
        this.col.push(r * sh, g * sh, b * sh);
        if (uvk === 0) this.uv.push(v[2], v[1]);
        else if (uvk === 1) this.uv.push(v[0], v[1]);
        else this.uv.push(v[0], v[2]);
      }
      const o = this.n;
      this.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
      this.n += 4;
    }
  }
  build() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setIndex(this.idx);
    geo.computeBoundingSphere();
    return geo;
  }
}

export class World {
  constructor(scene, size, seed = 1) {
    this.scene = scene;
    this.size = size;
    this.half = size / 2;
    this.boxes = [];
    this.visualObjects = [];
    this.batch = new BoxBatch();
    this.rng = mulberry32(seed);
    this.cellSize = 6;
    this.gridN = Math.ceil(size / this.cellSize);
    this.grid = null;
    this.stamp = 1;
    this.hit = { t: 0, nx: 0, ny: 1, nz: 0, box: null, ax: 0 };
    this._tmp = { ax: 0 };
    this.groundColor = 0x6b7a4a;
    this.group = new THREE.Group();
    scene.add(this.group);
    this.spawns = { blue: [], red: [], any: [] };
    this.pickups = [];
    this.cover = [];
    this.nav = null;
    this.theme = {};
  }

  // visual + collider box. base y0, centered in x/z.
  box(cx, y0, cz, sx, sy, sz, color, collide = true) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    this.visualObjects.push({ id: this.visualObjects.length, x: cx, y: y0, z: cz, sx, sy, sz, color, collide });
    this.batch.add(x0, y0, z0, x1, y0 + sy, z1, color);
    if (collide) this.boxes.push({ x0, y0, z0, x1, y1: y0 + sy, z1, color, stamp: 0 });
  }
  deco(cx, y0, cz, sx, sy, sz, color) { this.box(cx, y0, cz, sx, sy, sz, color, false); }
  collider(cx, y0, cz, sx, sy, sz, color = 0x888888) {
    this.boxes.push({ x0: cx - sx / 2, y0, z0: cz - sz / 2, x1: cx + sx / 2, y1: y0 + sy, z1: cz + sz / 2, color, stamp: 0 });
  }

  finalize(renderer) {
    // geometry
    const geo = this.batch.build();
    const mat = new THREE.MeshLambertMaterial({ map: getBlockTexture('block'), vertexColors: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.group.add(mesh);
    this.mesh = mesh;
    this.batch = null;
    // ground
    const gt = getBlockTexture('ground').clone();
    gt.needsUpdate = true;
    gt.repeat.set(700, 700);
    const gm = new THREE.Mesh(
      new THREE.PlaneGeometry(700, 700),
      new THREE.MeshLambertMaterial({ map: gt, color: this.groundColor })
    );
    gm.rotation.x = -Math.PI / 2;
    gm.receiveShadow = true;
    this.group.add(gm);
    this.groundMesh = gm;
    // spatial grid
    const N = this.gridN;
    this.grid = new Array(N * N);
    for (let i = 0; i < this.grid.length; i++) this.grid[i] = [];
    for (const b of this.boxes) {
      const [i0, k0] = this.cellOf(b.x0, b.z0), [i1, k1] = this.cellOf(b.x1, b.z1);
      for (let k = k0; k <= k1; k++) for (let i = i0; i <= i1; i++) this.grid[k * N + i].push(b);
    }
    this.buildNav();
    this.buildCover();
    this.buildMinimap();
  }

  cellOf(x, z) {
    const N = this.gridN, cs = this.cellSize;
    let i = Math.floor((x + this.half) / cs), k = Math.floor((z + this.half) / cs);
    i = i < 0 ? 0 : i >= N ? N - 1 : i;
    k = k < 0 ? 0 : k >= N ? N - 1 : k;
    return [i, k];
  }

  query(minx, minz, maxx, maxz, out) {
    out.length = 0;
    const [i0, k0] = this.cellOf(minx, minz), [i1, k1] = this.cellOf(maxx, maxz);
    const N = this.gridN;
    this.stamp++;
    for (let k = k0; k <= k1; k++) {
      for (let i = i0; i <= i1; i++) {
        const cell = this.grid[k * N + i];
        for (let n = 0; n < cell.length; n++) {
          const b = cell[n];
          if (b.stamp !== this.stamp) { b.stamp = this.stamp; out.push(b); }
        }
      }
    }
    return out;
  }

  overlapsAt(x, y, z, hw, h) {
    const list = this.query(x - hw, z - hw, x + hw, z + hw, (this._q2 = this._q2 || []));
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (x - hw < b.x1 && x + hw > b.x0 && y < b.y1 && y + h > b.y0 && z - hw < b.z1 && z + hw > b.z0) return true;
    }
    return false;
  }

  // Move a body (feet pos, half-width hw, height h). info receives collision flags.
  moveBody(pos, dx, dy, dz, hw, h, step, info) {
    const list = (this._q = this._q || []);
    if (info) { info.hitX = info.hitY = info.hitZ = false; info.grounded = false; }
    // X
    if (dx !== 0) {
      pos.x += dx;
      this.query(pos.x - hw, pos.z - hw, pos.x + hw, pos.z + hw, list);
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (pos.x - hw < b.x1 && pos.x + hw > b.x0 && pos.y < b.y1 && pos.y + h > b.y0 && pos.z - hw < b.z1 && pos.z + hw > b.z0) {
          const rise = b.y1 - pos.y;
          if (step > 0 && rise > 0 && rise <= step && !this.overlapsAt(pos.x, b.y1 + 0.001, pos.z, hw, h)) {
            pos.y = b.y1 + 0.001;
            continue;
          }
          pos.x = dx > 0 ? b.x0 - hw - 1e-4 : b.x1 + hw + 1e-4;
          if (info) info.hitX = true;
        }
      }
    }
    // Z
    if (dz !== 0) {
      pos.z += dz;
      this.query(pos.x - hw, pos.z - hw, pos.x + hw, pos.z + hw, list);
      for (let i = 0; i < list.length; i++) {
        const b = list[i];
        if (pos.x - hw < b.x1 && pos.x + hw > b.x0 && pos.y < b.y1 && pos.y + h > b.y0 && pos.z - hw < b.z1 && pos.z + hw > b.z0) {
          const rise = b.y1 - pos.y;
          if (step > 0 && rise > 0 && rise <= step && !this.overlapsAt(pos.x, b.y1 + 0.001, pos.z, hw, h)) {
            pos.y = b.y1 + 0.001;
            continue;
          }
          pos.z = dz > 0 ? b.z0 - hw - 1e-4 : b.z1 + hw + 1e-4;
          if (info) info.hitZ = true;
        }
      }
    }
    // Y
    pos.y += dy;
    this.query(pos.x - hw, pos.z - hw, pos.x + hw, pos.z + hw, list);
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      if (pos.x - hw < b.x1 && pos.x + hw > b.x0 && pos.y < b.y1 && pos.y + h > b.y0 && pos.z - hw < b.z1 && pos.z + hw > b.z0) {
        if (dy > 0 || (dy === 0 && pos.y + h - b.y0 < b.y1 - pos.y)) {
          pos.y = b.y0 - h - 1e-4;
          if (info) info.hitY = 'up';
        } else {
          pos.y = b.y1;
          if (info) { info.hitY = 'down'; info.grounded = true; }
        }
      }
    }
    if (pos.y <= 0) { pos.y = 0; if (info) { info.hitY = 'down'; info.grounded = true; } }
    // bounds
    const lim = this.half - 0.6;
    if (pos.x < -lim) pos.x = -lim; else if (pos.x > lim) pos.x = lim;
    if (pos.z < -lim) pos.z = -lim; else if (pos.z > lim) pos.z = lim;
  }

  // Raycast against colliders + ground. Returns shared hit object or null.
  raycast(ox, oy, oz, dx, dy, dz, maxD) {
    const idx = 1 / (dx === 0 ? 1e-9 : dx), idy = 1 / (dy === 0 ? 1e-9 : dy), idz = 1 / (dz === 0 ? 1e-9 : dz);
    let best = maxD, hb = null, hax = 0;
    const o = this._tmp;
    const bs = this.boxes;
    for (let i = 0; i < bs.length; i++) {
      const b = bs[i];
      const t = rayAABB(ox, oy, oz, idx, idy, idz, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, o);
      if (t > 0 && t < best) { best = t; hb = b; hax = o.ax; }
    }
    let ground = false;
    if (dy < 0) {
      const t = -oy / dy;
      if (t > 0 && t < best) { best = t; ground = true; hb = null; }
    }
    if (!hb && !ground) return null;
    const h = this.hit;
    h.t = best; h.box = hb; h.ground = ground;
    h.nx = h.ny = h.nz = 0;
    if (ground) h.ny = 1;
    else if (hax === 0) h.nx = dx > 0 ? -1 : 1;
    else if (hax === 1) h.ny = dy > 0 ? -1 : 1;
    else h.nz = dz > 0 ? -1 : 1;
    return h;
  }

  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az;
    const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d < 0.01) return true;
    return !this.raycast(ax, ay, az, dx / d, dy / d, dz / d, d - 0.05);
  }

  // ---------- Navigation ----------
  buildNav() {
    const n = Math.floor(this.size);
    this.nx = n; this.nz = n;
    this.navBlocked = new Uint8Array(n * n);
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < n; i++) {
        const x = i + 0.5 - this.half, z = k + 0.5 - this.half;
        const edge = Math.abs(x) > this.half - 1.5 || Math.abs(z) > this.half - 1.5;
        this.navBlocked[k * n + i] = edge || this.overlapsAt(x, 0.65, z, 0.45, 1.15) ? 1 : 0;
      }
    }
    this._g = new Float32Array(n * n);
    this._from = new Int32Array(n * n);
    this._open = new Uint32Array(n * n);
    this._closed = new Uint32Array(n * n);
    this._navStamp = 0;
  }
  navIndex(x, z) {
    const i = Math.floor(x + this.half), k = Math.floor(z + this.half);
    if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) return -1;
    return k * this.nx + i;
  }
  isFree(x, z) {
    const id = this.navIndex(x, z);
    return id >= 0 && !this.navBlocked[id];
  }
  nearestFree(x, z) {
    let id = this.navIndex(x, z);
    if (id >= 0 && !this.navBlocked[id]) return id;
    const ci = Math.floor(x + this.half), ck = Math.floor(z + this.half);
    for (let r = 1; r < 8; r++) {
      for (let dk = -r; dk <= r; dk++) {
        for (let di = -r; di <= r; di++) {
          if (Math.max(Math.abs(di), Math.abs(dk)) !== r) continue;
          const i = ci + di, k = ck + dk;
          if (i < 0 || k < 0 || i >= this.nx || k >= this.nz) continue;
          if (!this.navBlocked[k * this.nx + i]) return k * this.nx + i;
        }
      }
    }
    return -1;
  }
  cellCenter(id) {
    const i = id % this.nx, k = (id - i) / this.nx;
    return [i + 0.5 - this.half, k + 0.5 - this.half];
  }
  randomFreePoint(rng = Math.random, minDistFrom = null, minDist = 0) {
    for (let tries = 0; tries < 60; tries++) {
      const x = (rng() * 2 - 1) * (this.half - 4), z = (rng() * 2 - 1) * (this.half - 4);
      if (!this.isFree(x, z)) continue;
      if (minDistFrom && Math.hypot(x - minDistFrom.x, z - minDistFrom.z) < minDist) continue;
      return [x, z];
    }
    return [0, 0];
  }

  walkable(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const d = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(d / 0.5));
    const px = -dz / (d || 1) * 0.3, pz = dx / (d || 1) * 0.3;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps, x = ax + dx * t, z = az + dz * t;
      if (!this.isFree(x, z) || !this.isFree(x + px, z + pz) || !this.isFree(x - px, z - pz)) return false;
    }
    return true;
  }

  findPath(sx, sz, gx, gz) {
    const s = this.nearestFree(sx, sz), g = this.nearestFree(gx, gz);
    if (s < 0 || g < 0) return null;
    if (s === g) return [[gx, gz]];
    const nx = this.nx;
    const st = ++this._navStamp;
    const G = this._g, from = this._from, open = this._open, closed = this._closed;
    const gi = g % nx, gk = (g - gi) / nx;
    const heapI = [], heapF = [];
    const push = (id, f) => {
      let i = heapI.length; heapI.push(id); heapF.push(f);
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heapF[p] <= heapF[i]) break;
        [heapF[p], heapF[i]] = [heapF[i], heapF[p]]; [heapI[p], heapI[i]] = [heapI[i], heapI[p]];
        i = p;
      }
    };
    const pop = () => {
      const top = heapI[0];
      const li = heapI.pop(), lf = heapF.pop();
      if (heapI.length) {
        heapI[0] = li; heapF[0] = lf;
        let i = 0; const n = heapI.length;
        for (;;) {
          let l = i * 2 + 1, r = l + 1, m = i;
          if (l < n && heapF[l] < heapF[m]) m = l;
          if (r < n && heapF[r] < heapF[m]) m = r;
          if (m === i) break;
          [heapF[m], heapF[i]] = [heapF[i], heapF[m]]; [heapI[m], heapI[i]] = [heapI[i], heapI[m]];
          i = m;
        }
      }
      return top;
    };
    const hfun = (id) => {
      const i = id % nx, k = (id - i) / nx;
      const dx = Math.abs(i - gi), dz = Math.abs(k - gk);
      return (Math.max(dx, dz) + 0.414 * Math.min(dx, dz)) * 1.1;
    };
    G[s] = 0; open[s] = st; from[s] = -1;
    push(s, hfun(s));
    let expansions = 0, found = false;
    const DI = [1, -1, 0, 0, 1, 1, -1, -1], DK = [0, 0, 1, -1, 1, -1, 1, -1];
    const blocked = this.navBlocked, nz = this.nz;
    while (heapI.length && expansions < 9000) {
      const cur = pop();
      if (closed[cur] === st) continue;
      closed[cur] = st; expansions++;
      if (cur === g) { found = true; break; }
      const ci = cur % nx, ck = (cur - ci) / nx;
      for (let d = 0; d < 8; d++) {
        const ni = ci + DI[d], nk = ck + DK[d];
        if (ni < 0 || nk < 0 || ni >= nx || nk >= nz) continue;
        const nid = nk * nx + ni;
        if (blocked[nid] || closed[nid] === st) continue;
        if (d >= 4 && (blocked[ck * nx + ni] || blocked[nk * nx + ci])) continue;
        const ng = G[cur] + (d < 4 ? 1 : 1.414);
        if (open[nid] !== st || ng < G[nid]) {
          G[nid] = ng; open[nid] = st; from[nid] = cur;
          push(nid, ng + hfun(nid));
        }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let c = g; c !== -1; c = from[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => this.cellCenter(c));
    pts[0] = [sx, sz];
    // string pulling
    const out = [];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !this.walkable(pts[i][0], pts[i][1], pts[j][0], pts[j][1])) j--;
      out.push(pts[j]);
      i = j;
    }
    if (this.isFree(gx, gz)) out[out.length - 1] = [gx, gz];
    return out;
  }

  // ---------- Cover ----------
  buildCover() {
    const pts = [];
    const off = 0.95;
    for (const b of this.boxes) {
      const h = b.y1 - b.y0;
      if (h < 0.9 || b.y0 > 1.0 || b.y1 > 4.6) continue;
      const w = b.x1 - b.x0, d = b.z1 - b.z0;
      if (w > 30 && d > 30) continue;
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const nX = Math.max(1, Math.floor(w / 3)), nZ = Math.max(1, Math.floor(d / 3));
      for (let i = 0; i < nX; i++) {
        const x = b.x0 + (w * (i + 0.5)) / nX;
        pts.push({ x, z: b.z0 - off, nx: 0, nz: -1, h: b.y1 });
        pts.push({ x, z: b.z1 + off, nx: 0, nz: 1, h: b.y1 });
      }
      for (let k = 0; k < nZ; k++) {
        const z = b.z0 + (d * (k + 0.5)) / nZ;
        pts.push({ x: b.x0 - off, z, nx: -1, nz: 0, h: b.y1 });
        pts.push({ x: b.x1 + off, z, nx: 1, nz: 0, h: b.y1 });
      }
      void cx; void cz;
    }
    const good = pts.filter((p) => this.isFree(p.x, p.z));
    // thin out
    while (good.length > 900) good.splice(Math.floor(this.rng() * good.length), 1);
    this.cover = good;
  }

  // ---------- Minimap (static layer) ----------
  buildMinimap() {
    if (typeof document === 'undefined') return;
    const S = 2; // px per metre
    const c = document.createElement('canvas');
    c.width = c.height = this.size * S;
    const g = c.getContext('2d');
    g.fillStyle = this.theme.mapBg || '#1d2418';
    g.fillRect(0, 0, c.width, c.height);
    // roads / floor hint
    for (const b of this.boxes) {
      if (b.y0 > 2.0) continue;
      const h = b.y1 - b.y0;
      const v = Math.min(1, 0.35 + h * 0.12);
      g.fillStyle = `rgba(${Math.floor(200 * v)},${Math.floor(205 * v)},${Math.floor(190 * v)},0.95)`;
      g.fillRect((b.x0 + this.half) * S, (b.z0 + this.half) * S, Math.max(1, (b.x1 - b.x0) * S), Math.max(1, (b.z1 - b.z0) * S));
    }
    this.minimapCanvas = c;
    this.minimapScale = S;
  }

  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (o.material.map && o.material.map !== _texCache.block) o.material.map.dispose?.(); o.material.dispose(); }
    });
  }
}
