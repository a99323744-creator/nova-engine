// Voxel construction helpers used by the map definitions.
const OPP = { n: 's', s: 'n', e: 'w', w: 'e' };

export class Builder {
  constructor(world) {
    this.w = world;
    this.rng = world.rng;
  }
  r(a, b) { return a + this.rng() * (b - a); }
  pick(arr) { return arr[Math.floor(this.rng() * arr.length)]; }

  // Wall along X from x0..x1 at z. openings: [{at,w,y0,y1}] in world coordinates
  wallX(x0, x1, z, y0, h, t, color, openings = [], collide = true) {
    const ops = [...openings].sort((a, b) => a.at - b.at);
    let cur = x0;
    const seg = (a, b, yy0, hh) => {
      if (b - a > 0.01 && hh > 0.01) this.w.box((a + b) / 2, yy0, z, b - a, hh, t, color, collide);
    };
    for (const o of ops) {
      const a = Math.max(x0, o.at - o.w / 2), b = Math.min(x1, o.at + o.w / 2);
      seg(cur, a, y0, h);
      if (o.y0 > 0) seg(a, b, y0, o.y0);
      if (o.y1 < h) seg(a, b, y0 + o.y1, h - o.y1);
      cur = Math.max(cur, b);
    }
    seg(cur, x1, y0, h);
  }
  wallZ(z0, z1, x, y0, h, t, color, openings = [], collide = true) {
    const ops = [...openings].sort((a, b) => a.at - b.at);
    let cur = z0;
    const seg = (a, b, yy0, hh) => {
      if (b - a > 0.01 && hh > 0.01) this.w.box(x, yy0, (a + b) / 2, t, hh, b - a, color, collide);
    };
    for (const o of ops) {
      const a = Math.max(z0, o.at - o.w / 2), b = Math.min(z1, o.at + o.w / 2);
      seg(cur, a, y0, h);
      if (o.y0 > 0) seg(a, b, y0, o.y0);
      if (o.y1 < h) seg(a, b, y0 + o.y1, h - o.y1);
      cur = Math.max(cur, b);
    }
    seg(cur, z1, y0, h);
  }

  // Straight wall between two points (axis aligned)
  wall(x0, z0, x1, z1, h, t, color, openings = []) {
    if (Math.abs(z1 - z0) < 0.01) this.wallX(Math.min(x0, x1), Math.max(x0, x1), z0, 0, h, t, color, openings);
    else this.wallZ(Math.min(z0, z1), Math.max(z0, z1), x0, 0, h, t, color, openings);
  }

  // Stairs whose top step touches (ex,ez); steps descend outward in direction `out`.
  stairs(ex, ez, out, steps, width, color, rise = 0.5, run = 0.6) {
    for (let j = 0; j < steps; j++) {
      const hgt = (steps - j) * rise;
      const d = (j + 0.5) * run;
      let cx = ex, cz = ez, sx = width, sz = width;
      if (out === 's') { cz = ez + d; sx = width; sz = run; }
      else if (out === 'n') { cz = ez - d; sx = width; sz = run; }
      else if (out === 'e') { cx = ex + d; sx = run; sz = width; }
      else { cx = ex - d; sx = run; sz = width; }
      this.w.box(cx, 0, cz, sx, hgt, sz, j % 2 ? color : color + 0x060606);
    }
  }

  // Hollow building with doors / windows / optional accessible roof.
  building(cx, cz, sx, sz, h, o = {}) {
    const t = 0.5;
    const color = o.color ?? 0x9a9a8c, roofColor = o.roofColor ?? 0x6a6a64;
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    const doorW = o.doorW ?? 2.4, doorH = o.doorH ?? 2.7;
    const doors = o.doors || {}, wins = o.windows || {};
    const mk = (side, len) => {
      const arr = [];
      for (const off of doors[side] || []) arr.push({ at: off, w: doorW, y0: 0, y1: doorH });
      for (const off of wins[side] || []) arr.push({ at: off, w: 1.6, y0: 1.1, y1: 2.4 });
      return arr;
    };
    const wallH = h - 0.3;
    const sh = (side, base) => mk(side).map((q) => ({ ...q, at: q.at + base }));
    this.wallX(x0, x1, z0 + t / 2, 0, wallH, t, color, sh('n', cx));
    this.wallX(x0, x1, z1 - t / 2, 0, wallH, t, color, sh('s', cx));
    this.wallZ(z0 + t, z1 - t, x0 + t / 2, 0, wallH, t, color, sh('w', cz));
    this.wallZ(z0 + t, z1 - t, x1 - t / 2, 0, wallH, t, color, sh('e', cz));
    // roof
    this.w.box(cx, wallH, cz, sx, 0.3, sz, roofColor);
    // floor
    if (o.floor !== false) this.w.deco(cx, 0, cz, sx - 2 * t, 0.04, sz - 2 * t, o.floorColor ?? 0x5a5348);
    // trim
    if (o.trim) {
      this.w.deco(cx, 0, z0 - 0.02, sx + 0.1, 0.35, 0.1, o.trim);
      this.w.deco(cx, 0, z1 + 0.02, sx + 0.1, 0.35, 0.1, o.trim);
    }
    // parapet + stairs
    if (o.roofAccess) {
      const { side, off } = o.roofAccess;
      const steps = Math.round(h / 0.5), sw = 1.6;
      const pt = 0.3, ph = 0.9, gap = 2.2;
      const gapFor = (s) => (side === s ? [{ at: (s === 'n' || s === 's' ? cx : cz) + off, w: gap, y0: 0, y1: 99 }] : []);
      this.wallX(x0, x1, z0 + pt / 2, h, ph, pt, roofColor, gapFor('n'));
      this.wallX(x0, x1, z1 - pt / 2, h, ph, pt, roofColor, gapFor('s'));
      this.wallZ(z0 + pt, z1 - pt, x0 + pt / 2, h, ph, pt, roofColor, gapFor('w'));
      this.wallZ(z0 + pt, z1 - pt, x1 - pt / 2, h, ph, pt, roofColor, gapFor('e'));
      if (side === 'n') this.stairs(cx + off, z0, 's' === 'n' ? 's' : 'n', steps, sw, 0x8a8478);
      if (side === 's') this.stairs(cx + off, z1, 's', steps, sw, 0x8a8478);
      if (side === 'w') this.stairs(x0, cz + off, 'w', steps, sw, 0x8a8478);
      if (side === 'e') this.stairs(x1, cz + off, 'e', steps, sw, 0x8a8478);
    } else if (o.parapet) {
      const pt = 0.3, ph = 0.8;
      this.wallX(x0, x1, z0 + pt / 2, h, ph, pt, roofColor);
      this.wallX(x0, x1, z1 - pt / 2, h, ph, pt, roofColor);
      this.wallZ(z0 + pt, z1 - pt, x0 + pt / 2, h, ph, pt, roofColor);
      this.wallZ(z0 + pt, z1 - pt, x1 - pt / 2, h, ph, pt, roofColor);
    }
  }

  // Watchtower. dir = direction of ascent for the stairs ('e','w','n','s')
  tower(cx, cz, dir, color = 0x5b4a36) {
    const H = 7, half = 2.8;
    const legC = 0x4a3c2c;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      this.w.box(cx + sx * (half - 0.3), 0, cz + sz * (half - 0.3), 0.6, H - 0.4, 0.6, legC);
    }
    // braces (decor)
    for (const sgn of [-1, 1]) {
      this.w.deco(cx, 2, cz + sgn * (half - 0.3), 5.2, 0.2, 0.2, legC);
      this.w.deco(cx + sgn * (half - 0.3), 4, cz, 0.2, 0.2, 5.2, legC);
    }
    this.w.box(cx, H - 0.4, cz, half * 2, 0.4, half * 2, color);
    const out = OPP[dir];
    const gap = (side) => (out === side ? [{ at: side === 'n' || side === 's' ? cx : cz, w: 2.0, y0: 0, y1: 99 }] : []);
    this.wallX(cx - half, cx + half, cz - half + 0.1, H, 1.1, 0.2, color, gap('n'));
    this.wallX(cx - half, cx + half, cz + half - 0.1, H, 1.1, 0.2, color, gap('s'));
    this.wallZ(cz - half, cz + half, cx - half + 0.1, H, 1.1, 0.2, color, gap('w'));
    this.wallZ(cz - half, cz + half, cx + half - 0.1, H, 1.1, 0.2, color, gap('e'));
    // roof
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.w.deco(cx + sx * (half - 0.2), H, cz + sz * (half - 0.2), 0.25, 2.8, 0.25, legC);
    this.w.box(cx, H + 2.8, cz, half * 2 + 1, 0.3, half * 2 + 1, 0x3a4a2e);
    // sandbag on platform
    const ex = out === 'e' ? cx + half : out === 'w' ? cx - half : cx;
    const ez = out === 's' ? cz + half : out === 'n' ? cz - half : cz;
    this.stairs(ex, ez, out, 14, 1.8, 0x7a6a52);
  }

  // Place box in local axis space: axis 'x' => local x is world x; 'z' => swapped.
  lbox(cx, cz, axis, lx, y0, lz, slx, sy, slz, color, collide = true) {
    if (axis === 'x') this.w.box(cx + lx, y0, cz + lz, slx, sy, slz, color, collide);
    else this.w.box(cx + lz, y0, cz + lx, slz, sy, slx, color, collide);
  }

  container(cx, cz, axis, color, stack = 1, y0 = 0) {
    const L = 6, W = 2.4, H = 2.6;
    const dark = color - 0x181818 > 0 ? color - 0x181818 : color;
    for (let s = 0; s < stack; s++) {
      this.lbox(cx, cz, axis, 0, y0 + s * H, 0, L, H, W, color);
      for (let k = 0; k < 6; k++) {
        const lx = -L / 2 + 0.5 + k * ((L - 1) / 5);
        this.lbox(cx, cz, axis, lx, y0 + s * H + 0.15, W / 2 + 0.03, 0.18, H - 0.3, 0.08, dark, false);
        this.lbox(cx, cz, axis, lx, y0 + s * H + 0.15, -W / 2 - 0.03, 0.18, H - 0.3, 0.08, dark, false);
      }
    }
  }

  sandbags(cx, cz, len, axis, rows = 2) {
    const bw = 0.85, bh = 0.42, bd = 0.9;
    const n = Math.max(1, Math.round(len / bw));
    const cols = [0xb5a36a, 0xa8965c, 0xbdac75];
    for (let r = 0; r < rows; r++) {
      const shift = r % 2 ? bw / 2 : 0;
      for (let i = 0; i < n; i++) {
        const l = -len / 2 + (i + 0.5) * (len / n) + shift - (r % 2 ? len / n / 2 : 0) * 0;
        const c = cols[(i + r) % 3];
        if (axis === 'x') this.w.deco(cx + l, r * bh, cz, len / n - 0.04, bh - 0.02, bd, c);
        else this.w.deco(cx, r * bh, cz + l, bd, bh - 0.02, len / n - 0.04, c);
      }
    }
    const hh = rows * bh;
    if (axis === 'x') this.w.collider(cx, 0, cz, len, hh, bd, 0xb5a36a);
    else this.w.collider(cx, 0, cz, bd, hh, len, 0xb5a36a);
  }

  barrier(cx, cz, axis, color = 0x8d8d88) {
    this.lbox(cx, cz, axis, 0, 0, 0, 3, 0.45, 0.9, color);
    this.lbox(cx, cz, axis, 0, 0.45, 0, 3, 0.65, 0.45, color);
  }
  crate(cx, cz, s = 1.2, color = 0x8a6a3a, y0 = 0) {
    this.w.box(cx, y0, cz, s, s, s, color);
    this.w.deco(cx, y0 + s - 0.04, cz, s + 0.06, 0.1, s + 0.06, color - 0x1a1208 > 0 ? color - 0x1a1208 : color);
  }
  barrel(cx, cz, color = 0xa83a2a, y0 = 0) {
    this.w.box(cx, y0, cz, 0.7, 1.0, 0.7, color);
    this.w.deco(cx, y0 + 0.5, cz, 0.76, 0.1, 0.76, 0x222222);
  }

  tree(cx, cz, h = 4.5) {
    const g = [0x2f6b2a, 0x3b7d32, 0x2a5e26, 0x438a38];
    this.w.box(cx, 0, cz, 0.6, h, 0.6, 0x5a3d22);
    this.w.deco(cx, h - 2.0, cz, 3.6, 1.4, 3.6, this.pick(g));
    this.w.deco(cx, h - 0.7, cz, 2.6, 1.3, 2.6, this.pick(g));
    this.w.deco(cx, h + 0.5, cz, 1.4, 1.1, 1.4, this.pick(g));
  }
  palm(cx, cz, h = 6) {
    const leaf = 0x3f8a3a;
    let ox = 0;
    for (let i = 0; i < 5; i++) {
      ox += (i % 2 ? 0.1 : 0.05);
      const seg = h / 5;
      if (i === 0) this.w.box(cx, 0, cz, 0.55, seg, 0.55, 0x8a6a3a);
      else this.w.deco(cx + ox, i * seg, cz, 0.5, seg, 0.5, 0x8a6a3a - (i % 2) * 0x080808);
    }
    const tx = cx + ox, ty = h;
    this.w.deco(tx, ty, cz, 3.6, 0.15, 0.7, leaf);
    this.w.deco(tx, ty, cz, 0.7, 0.15, 3.6, leaf);
    this.w.deco(tx, ty + 0.12, cz, 2.4, 0.15, 2.4, leaf - 0x081008);
    this.w.deco(tx, ty - 0.4, cz, 0.4, 0.4, 0.4, 0x5a3a1a);
  }
  cactus(cx, cz, h = 2.6) {
    const c = 0x3e7a3a;
    this.w.box(cx, 0, cz, 0.6, h, 0.6, c);
    this.w.deco(cx + 0.5, h * 0.45, cz, 0.5, 0.35, 0.35, c);
    this.w.deco(cx + 0.7, h * 0.45, cz, 0.3, 0.9, 0.35, c);
    this.w.deco(cx - 0.5, h * 0.6, cz, 0.5, 0.35, 0.35, c);
    this.w.deco(cx - 0.7, h * 0.6, cz, 0.3, 0.8, 0.35, c);
  }

  truck(cx, cz, axis, color = 0x4e5a38) {
    const dark = 0x1c1c1c;
    this.lbox(cx, cz, axis, 0, 0.5, 0, 7.6, 0.5, 2.4, 0x2b2b2b);
    this.lbox(cx, cz, axis, -1.0, 1.0, 0, 5.2, 2.2, 2.5, color + 0x0a0a06);
    this.lbox(cx, cz, axis, 3.0, 1.0, 0, 2.2, 1.9, 2.5, color);
    this.lbox(cx, cz, axis, 4.15, 1.0, 0, 0.1, 1.0, 2.4, color - 0x101008);
    this.lbox(cx, cz, axis, 3.95, 1.95, 0, 0.1, 0.8, 2.0, 0x203040, false);
    for (const lx of [-2.6, -0.8, 3.2]) for (const lz of [-1.3, 1.3]) this.lbox(cx, cz, axis, lx, 0, lz, 1.1, 1.1, 0.45, dark, false);
  }
  jeep(cx, cz, axis, color = 0x5a6440) {
    this.lbox(cx, cz, axis, 0, 0.45, 0, 4.0, 0.9, 2.0, color);
    this.lbox(cx, cz, axis, 1.4, 1.35, 0, 0.12, 0.7, 1.8, 0x203040, false);
    this.lbox(cx, cz, axis, -1.0, 1.35, 0, 0.12, 0.9, 1.9, 0x2a2a2a, false);
    this.lbox(cx, cz, axis, 0.0, 1.35, 0.95, 2.4, 0.08, 0.1, 0x2a2a2a, false);
    this.lbox(cx, cz, axis, 0.0, 1.35, -0.95, 2.4, 0.08, 0.1, 0x2a2a2a, false);
    for (const lx of [-1.4, 1.4]) for (const lz of [-1.0, 1.0]) this.lbox(cx, cz, axis, lx, 0, lz, 0.9, 0.9, 0.4, 0x151515, false);
  }
  tank(cx, cz, axis, color = 0x4e5a38) {
    this.lbox(cx, cz, axis, 0, 0.6, 0, 6.6, 1.2, 3.0, color);
    for (const s of [-1, 1]) this.lbox(cx, cz, axis, 0, 0, s * 1.75, 7.2, 1.1, 0.9, 0x242424);
    this.lbox(cx, cz, axis, 0.2, 1.8, 0, 3.0, 0.9, 2.5, color + 0x08080a);
    this.lbox(cx, cz, axis, 3.8, 2.2, 0, 4.2, 0.3, 0.3, 0x2c2c2c, false);
    this.lbox(cx, cz, axis, -0.8, 2.7, 0.5, 0.5, 0.35, 0.5, 0x2c2c2c, false);
  }
  car(cx, cz, axis, color = 0x8a5a3a) {
    this.lbox(cx, cz, axis, 0, 0.35, 0, 4.2, 0.75, 1.8, color);
    this.lbox(cx, cz, axis, -0.3, 1.1, 0, 2.2, 0.65, 1.6, color - 0x0a0a0a);
    this.lbox(cx, cz, axis, -0.3, 1.2, 0, 2.0, 0.45, 1.64, 0x1e2a36, false);
    for (const lx of [-1.3, 1.3]) for (const lz of [-0.85, 0.85]) this.lbox(cx, cz, axis, lx, 0, lz, 0.8, 0.8, 0.3, 0x151515, false);
  }
  hill(cx, cz, r, h, color) {
    const layers = Math.max(2, Math.floor(h / 3));
    for (let i = 0; i < layers; i++) {
      const s = r * (1 - i / layers);
      this.w.deco(cx, i * 3, cz, s * 2, 3.02, s * 2, i === layers - 1 ? color + 0x101010 : color - i * 0x040404);
    }
  }
  // check an area for existing colliders
  isClear(x, z, r) {
    for (const b of this.w.boxes) {
      if (b.y0 > 3) continue;
      if (x + r > b.x0 && x - r < b.x1 && z + r > b.z0 && z - r < b.z1) return false;
    }
    return true;
  }
}
