// Map definitions: Abandoned Military Base and Blocky Desert Town.
import { World } from './world.js';
import { Builder } from './builders.js';

export const MAP_INFO = {
  base: {
    id: 'base',
    name: 'Abandoned Military Base',
    desc: 'Barracks, hangars, watchtowers and a container yard. Open ground and tight interiors.',
    seed: 11,
    skyTop: 0x4f86c8, skyHorizon: 0xcfdde8, fog: 0xbfd0dc, fogNear: 40, fogFar: 170,
    sunColor: 0xfff1d6, sunIntensity: 2.3, hemiSky: 0xbcd4f0, hemiGround: 0x4a4a3a, hemiIntensity: 1.0,
    sunDir: [0.5, 0.9, 0.35], mapBg: '#1f2a1b',
  },
  desert: {
    id: 'desert',
    name: 'Blocky Desert Town',
    desc: 'Narrow streets, climbable rooftops and two military checkpoints under a blazing sun.',
    seed: 29,
    skyTop: 0x3f86d6, skyHorizon: 0xf4e2b8, fog: 0xe9d6ac, fogNear: 45, fogFar: 175,
    sunColor: 0xffe3b0, sunIntensity: 2.6, hemiSky: 0xffeccc, hemiGround: 0x8a7048, hemiIntensity: 1.05,
    sunDir: [-0.55, 0.85, 0.4], mapBg: '#3a2e1c',
  },
};

const CONT = [0x2d5d8a, 0x8a2d2d, 0x3d7a3d, 0xc27a2a, 0x7a7a7a, 0x6b4a8a];

function buildBase(w, b) {
  const C = 0x8f9091, D = 0x6c6d6e;
  w.groundColor = 0x66774a;
  const P = 58.5;
  // perimeter walls with gates and breaches
  const open = (at, wd) => ({ at, w: wd, y0: 0, y1: 99 });
  b.wallX(-60, 60, -P, 0, 4.5, 1, C, [open(0, 10), open(38, 7)]);
  b.wallX(-60, 60, P, 0, 4.5, 1, C, [open(0, 10), open(-36, 7)]);
  b.wallZ(-60, 60, -P, 0, 4.5, 1, C, [open(-24, 7)]);
  b.wallZ(-60, 60, P, 0, 4.5, 1, C, [open(24, 7)]);
  // gate pillars
  for (const z of [-P, P]) for (const x of [-6, 6]) w.box(x, 0, z, 1.6, 6, 1.6, D);
  w.deco(0, 5.5, -P, 12, 0.5, 1.4, 0x7a2d2d);
  w.deco(0, 5.5, P, 12, 0.5, 1.4, 0x7a2d2d);

  // roads
  w.deco(0, 0, 0, 8, 0.04, 120, 0x3a3b3d);
  w.deco(0, 0, 0, 120, 0.05, 6, 0x3d3e40);
  for (let z = -56; z < 56; z += 5) if (Math.abs(z) > 5) w.deco(0, 0.04, z, 0.25, 0.03, 2.4, 0xd8b83a);
  for (let x = -56; x < 56; x += 5) if (Math.abs(x) > 6) w.deco(x, 0.05, 0, 2.4, 0.03, 0.25, 0xd8b83a);
  // concrete pads
  w.deco(-26, 0, -20, 28, 0.03, 18, 0x77777a);
  w.deco(-30, 0, 28, 32, 0.03, 22, 0x77777a);
  w.deco(28, 0, -28, 24, 0.03, 14, 0x77777a);
  w.deco(30, 0, 26, 24, 0.03, 14, 0x77777a);
  // helipad
  w.deco(-36, 0, -46, 14, 0.05, 14, 0x808085);
  w.deco(-36, 0.05, -46, 9, 0.03, 9, 0x4a4a50);
  w.deco(-38, 0.07, -46, 0.8, 0.02, 5, 0xe6e6e6);
  w.deco(-34, 0.07, -46, 0.8, 0.02, 5, 0xe6e6e6);
  w.deco(-36, 0.07, -46, 4, 0.02, 0.8, 0xe6e6e6);

  // HQ
  b.building(-26, -20, 22, 12, 4, {
    color: 0x9c9c90, roofColor: 0x5e5e58, trim: 0x6d6d62,
    doors: { n: [-4, 6], s: [0], e: [-2], w: [2] },
    windows: { n: [-8, 1], s: [-7, 7], e: [3], w: [-3] },
    roofAccess: { side: 's', off: 7.5 },
  });
  b.wallX(-36, -22, -20, 0, 3.4, 0.4, 0x8a8a80, [{ at: -29, w: 2.4, y0: 0, y1: 2.7 }]);
  b.wallZ(-24, -20, -22, 0, 3.4, 0.4, 0x8a8a80, [{ at: -22, w: 2.4, y0: 0, y1: 2.7 }]);
  b.crate(-31, -24, 1.2, 0x7a5a30); b.crate(-30, -24, 1.2, 0x8a6a3a); b.crate(-20, -17, 1.0, 0x6a5030);
  // Barracks
  b.building(28, -28, 18, 8, 3.5, {
    color: 0x7d8466, roofColor: 0x4f5540, trim: 0x555a45,
    doors: { n: [-5, 5], s: [0] }, windows: { n: [0], s: [-5, 5], e: [0] },
    roofAccess: { side: 'w', off: 0 },
  });
  b.building(30, 26, 18, 8, 3.5, {
    color: 0x7d8466, roofColor: 0x4f5540, trim: 0x555a45,
    doors: { n: [0], s: [-5, 5] }, windows: { n: [-5, 5], s: [0], e: [0] },
    roofAccess: { side: 'w', off: 0 },
  });
  // Hangar
  b.building(-30, 28, 26, 16, 7, {
    color: 0x6e7680, roofColor: 0x454c54, doorW: 7, doorH: 5, trim: 0x4a525a,
    doors: { s: [0], n: [-6] }, windows: { e: [-4, 4], w: [-4, 4] },
  });
  b.tank(-30, 29, 'x', 0x4e5a38);
  b.crate(-40, 22, 1.4, 0x5a6a50); b.crate(-39, 24.2, 1.2, 0x6a5a40); b.crate(-20, 33, 1.2, 0x7a5a30);
  b.barrel(-42, 34, 0xa83a2a); b.barrel(-41, 34.9, 0xb89a2a);

  // Container yard
  const yard = [
    [14, 40, 'x', 2], [26, 40, 'x', 1], [38, 41, 'x', 2], [47, 46, 'z', 1], [20, 47, 'z', 1],
    [32, 47, 'x', 1], [42, 53, 'x', 1], [14, 53, 'x', 1], [26, 54, 'x', 2],
  ];
  yard.forEach(([x, z, ax, s], i) => b.container(x, z, ax, CONT[i % CONT.length], s));
  b.crate(11, 44.5, 1.2, 0x8a6a3a); b.crate(12.2, 44.5, 1.2, 0x7a5a30); b.crate(12.2, 44.5, 1.2, 0x8a6a3a, 1.2);
  b.crate(23.5, 44, 1.2, 0x8a6a3a); b.crate(24.7, 44, 1.2, 0x7a5a30); b.crate(24.7, 44, 1.2, 0x8a6a3a, 1.2);

  // Crossroads defences
  b.sandbags(-10, -8, 6, 'x'); b.sandbags(10, -8, 6, 'x'); b.sandbags(-10, 8, 6, 'x'); b.sandbags(10, 8, 6, 'x');
  b.sandbags(-8, -11, 4, 'z'); b.sandbags(8, 11, 4, 'z');
  b.barrier(-6, -16, 'z'); b.barrier(6, 16, 'z'); b.barrier(5.5, -22, 'z'); b.barrier(-5.5, 22, 'z');
  b.tank(20, 10, 'x', 0x4a5236);
  b.jeep(-20, -6, 'z'); b.truck(-14, 14, 'x'); b.truck(14, -14, 'x', 0x58603c);
  b.barrel(-16, 4, 0xa83a2a); b.barrel(-15.2, 4.4, 0xa83a2a); b.barrel(17, -5, 0x3a6a3a); b.barrel(17.8, -5.4, 0xb89a2a);
  // Low alley walls
  b.wall(-20, -38, -8, -38, 2.2, 0.5, 0x8a8a86);
  b.wall(8, -38, 20, -38, 2.2, 0.5, 0x8a8a86);
  b.wall(-20, 38, -8, 38, 2.2, 0.5, 0x8a8a86);
  b.wall(40, -8, 52, -8, 2.2, 0.5, 0x8a8a86);
  b.wall(-52, 8, -42, 8, 2.2, 0.5, 0x8a8a86);
  b.wallZ(-14, -4, 44, 0, 2.2, 0.5, 0x8a8a86);
  // sandbag nests near gates
  b.sandbags(-7, -50, 5, 'x'); b.sandbags(7, -50, 5, 'x'); b.sandbags(-7, 50, 5, 'x'); b.sandbags(7, 50, 5, 'x');
  b.sandbags(-3, -45, 3, 'z', 3); b.sandbags(3, 45, 3, 'z', 3);
  // fuel tanks
  w.box(-48, 0, 4, 5, 3.6, 5, 0x4a5a48); w.box(-48, 0, 12, 5, 3.6, 5, 0x4a5a48);
  w.deco(-48, 3.6, 4, 5.2, 0.3, 5.2, 0x333b33); w.deco(-48, 3.6, 12, 5.2, 0.3, 5.2, 0x333b33);
  w.deco(-48, 0.8, 8, 0.4, 0.4, 3.4, 0x2a2a2a);
  // radio mast
  w.box(40, 0, 2, 0.8, 16, 0.8, 0x7a2a2a);
  w.deco(40, 16, 2, 2.4, 0.2, 0.2, 0xdddddd); w.deco(40, 12, 2, 3.2, 0.2, 0.2, 0xdddddd);
  // towers
  b.tower(-49, -49, 'w'); b.tower(49, -49, 'e'); b.tower(-49, 49, 'w'); b.tower(49, 49, 'e');

  // scattered cover & trees
  for (let i = 0; i < 40; i++) {
    const x = b.r(-52, 52), z = b.r(-52, 52);
    if (!b.isClear(x, z, 3.2)) continue;
    const k = Math.floor(b.r(0, 4));
    if (k === 0) b.crate(x, z, 1.2, 0x8a6a3a);
    else if (k === 1) b.barrel(x, z, b.pick([0xa83a2a, 0x3a6a3a, 0x2a4a8a]));
    else if (k === 2) b.barrier(x, z, b.r(0, 1) < 0.5 ? 'x' : 'z');
    else b.sandbags(x, z, 3, b.r(0, 1) < 0.5 ? 'x' : 'z');
  }
  for (let i = 0; i < 26; i++) {
    const x = b.r(-56, 56), z = b.r(-56, 56);
    if (Math.abs(x) < 8 || Math.abs(z) < 5 || !b.isClear(x, z, 3)) continue;
    b.tree(x, z, b.r(4, 6));
  }
  // outer scenery
  outerScenery(w, b, 0x4f6a3a, 'trees');

  w.spawns.blue = [[-20, -52], [-12, -52], [-4, -50], [4, -50], [12, -52], [20, -52], [-8, -46], [8, -46]];
  w.spawns.red = [[-20, 52], [-12, 52], [-4, 50], [4, 50], [12, 52], [20, 52], [-8, 46], [8, 46]];
  w.spawns.any = [[-52, 0], [52, 0], [-40, -30], [40, 30], [0, 0], [0, -30], [0, 30], [-20, 0], [20, 0], [-44, 44], [44, -44], [-6, 20], [6, -20]];
  w.pickups = [
    { type: 'ammo', x: -12, z: 0 }, { type: 'ammo', x: 12, z: 0 }, { type: 'ammo', x: 0, z: -30 }, { type: 'ammo', x: 0, z: 30 },
    { type: 'health', x: -35, z: -8 }, { type: 'health', x: 35, z: 8 }, { type: 'health', x: 22, z: -12 }, { type: 'health', x: -22, z: 16 },
  ];
}

function outerScenery(w, b, treeColor, kind) {
  const rng = w.rng;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rng() * 0.2;
    const d = 95 + rng() * 25;
    const col = kind === 'trees' ? 0x58684a : 0xc9a566;
    b.hill(Math.cos(a) * d, Math.sin(a) * d, 12 + rng() * 14, 9 + rng() * 14, col);
  }
  for (let i = 0; i < 70; i++) {
    const a = rng() * Math.PI * 2, d = 66 + rng() * 22;
    const x = Math.cos(a) * d, z = Math.sin(a) * d;
    if (kind === 'trees') {
      const h = 4 + rng() * 3;
      w.deco(x, 0, z, 0.6, h, 0.6, 0x5a3d22);
      w.deco(x, h - 2, z, 3.6, 1.4, 3.6, treeColor);
      w.deco(x, h - 0.7, z, 2.6, 1.3, 2.6, treeColor + 0x081008);
      w.deco(x, h + 0.5, z, 1.4, 1.1, 1.4, treeColor + 0x101808);
    } else if (rng() < 0.5) {
      const h = 5 + rng() * 3;
      w.deco(x, 0, z, 0.5, h, 0.5, 0x8a6a3a);
      w.deco(x, h, z, 3.4, 0.15, 0.7, 0x3f8a3a);
      w.deco(x, h, z, 0.7, 0.15, 3.4, 0x3f8a3a);
    } else {
      w.deco(x, 0, z, 0.6, 2.2, 0.6, 0x3e7a3a);
    }
  }
}

function buildDesert(w, b) {
  w.groundColor = 0xe2c47e;
  const WALL = 0xc7a468, P = 58.5;
  const open = (at, wd) => ({ at, w: wd, y0: 0, y1: 99 });
  b.wallX(-60, 60, -P, 0, 5, 1, WALL, [open(0, 10)]);
  b.wallX(-60, 60, P, 0, 5, 1, WALL, [open(0, 10)]);
  b.wallZ(-60, 60, -P, 0, 5, 1, WALL, [open(-12, 6)]);
  b.wallZ(-60, 60, P, 0, 5, 1, WALL, [open(32, 6)]);
  // crenellations
  for (let x = -58; x <= 58; x += 4) {
    if (Math.abs(x) > 6) { w.deco(x, 5, -P, 1.6, 0.8, 1, WALL); w.deco(x, 5, P, 1.6, 0.8, 1, WALL); }
  }
  // streets
  w.deco(0, 0, 0, 10, 0.04, 120, 0xa88c5c);
  w.deco(0, 0, 0, 120, 0.05, 8, 0xa88c5c);
  for (let z = -56; z < 56; z += 6) if (Math.abs(z) > 6) w.deco(0, 0.04, z, 0.3, 0.03, 2.5, 0xd8c8a0);

  const cols = [14, 29, 44], rows = [14, 29, 44];
  const wallCols = [0xc9a66b, 0xd4b27a, 0xb8955a, 0xe0c590, 0xb08a58, 0xd9bb85];
  const roofCols = [0x9a7a4a, 0x8a6a40, 0xa88858];
  const opp = { n: 's', s: 'n', e: 'w', w: 'e' };
  const ro = (v) => Math.round(v * 2) / 2;
  for (const sx of [-1, 1]) for (let ix = 0; ix < 3; ix++) for (const sz of [-1, 1]) for (let iz = 0; iz < 3; iz++) {
    const skip = ix + iz > 0 && w.rng() < 0.17;
    const cx = sx * (cols[ix] + b.r(-1, 1)), cz = sz * (rows[iz] + b.r(-1, 1));
    if (skip) {
      // courtyard with cover
      b.crate(cx, cz, 1.2, 0x8a6a3a); b.crate(cx + 1.3, cz + 0.3, 1.2, 0x7a5a30);
      b.barrel(cx - 2, cz + 1.5, 0x3a6a3a);
      if (w.rng() < 0.6) b.palm(cx + 3, cz - 3, 6);
      continue;
    }
    const wd = ro(b.r(9, 12)), dp = ro(b.r(8, 11));
    const h = w.rng() < 0.35 ? 4 : 3.5;
    const dz = sz > 0 ? 'n' : 's', dx = sx > 0 ? 'w' : 'e';
    const doors = {}, wins = {};
    let roofAccess = null;
    if (iz === 0) { roofAccess = { side: dz, off: wd / 2 - 1.8 }; doors[dz] = [-1.0]; }
    else if (ix === 0) { roofAccess = { side: dx, off: dp / 2 - 1.8 }; doors[dx] = [-1.0]; }
    else { doors[dz] = [0]; }
    if (!doors[dx]) doors[dx] = [0];
    wins[opp[dz]] = [-3, 3]; wins[opp[dx]] = [-2.5, 2.5];
    if (!roofAccess) { wins[dz] = [-3.2, 3.2]; }
    else if (roofAccess.side !== dx) wins[dx] = [-2.5, 2.5];
    else wins[dz] = [-3.2, 3.2];
    // remove window overlap with stairs side
    if (roofAccess) delete wins[roofAccess.side];
    b.building(cx, cz, wd, dp, h, {
      color: b.pick(wallCols), roofColor: b.pick(roofCols), trim: 0x8a6a40, doors, windows: wins,
      roofAccess, parapet: !roofAccess,
    });
    if (roofAccess) b.crate(cx - 1, cz + (iz === 0 ? 0 : 0), 1.2, 0x8a6a3a, h);
    // interior props
    if (w.rng() < 0.6) b.crate(cx + wd / 2 - 1.6, cz - dp / 2 + 1.5, 1.0, 0x7a5a30);
    // awnings (decor)
    if (w.rng() < 0.5) w.deco(cx, 2.8, cz + (dz === 'n' ? -dp / 2 - 0.9 : dp / 2 + 0.9), 3.2, 0.12, 1.6, b.pick([0xb02a2a, 0x2a5a9a, 0xd8d0c0]));
  }

  // central plaza
  w.box(0, 0, 0, 2.6, 1.1, 2.6, 0x8a8478); w.deco(0, 1.1, 0, 2.0, 0.1, 2.0, 0x2a4a6a);
  w.deco(-1.1, 1.1, 0, 0.2, 1.6, 0.2, 0x5a4a30); w.deco(1.1, 1.1, 0, 0.2, 1.6, 0.2, 0x5a4a30); w.deco(0, 2.6, 0, 2.6, 0.2, 0.3, 0x5a4a30);
  const stall = (x, z, c) => {
    w.box(x, 0, z, 3.2, 1.0, 1.1, 0x8a6a3a);
    for (const dx of [-1.5, 1.5]) for (const dz of [-1.1, 1.1]) w.deco(x + dx, 0, z + dz, 0.15, 2.5, 0.15, 0x5a4a30);
    for (let i = 0; i < 4; i++) w.deco(x - 1.5 + i * 1.0, 2.5, z, 0.5, 0.12, 2.8, i % 2 ? 0xe8e0d0 : c);
    w.deco(x - 0.6, 1.0, z, 0.5, 0.35, 0.5, 0xc8602a); w.deco(x + 0.7, 1.0, z, 0.5, 0.35, 0.5, 0x6aa04a);
  };
  stall(-9, -6.5, 0xb02a2a); stall(9, 6.5, 0x2a5a9a); stall(-9, 6.5, 0x2a8a4a); stall(9, -6.5, 0xd8a02a);
  b.car(-4.5, 16, 'z', 0x6a6a72); b.car(4.5, -19, 'z', 0x8a3a2a);
  b.car(20, -4.8, 'x', 0x5a7a8a); b.car(-24, 4.8, 'x', 0x8a7a3a);
  b.jeep(-30, -5, 'x'); b.truck(32, 5, 'x', 0x6a6040);

  // checkpoints (north and south)
  for (const s of [-1, 1]) {
    const z = s * 53;
    b.building(-8, z, 4.5, 4.5, 3, { color: 0x8a8a7a, roofColor: 0x5a5a50, doors: { e: [0] }, windows: { n: [0], s: [0] } });
    b.building(8, z, 4.5, 4.5, 3, { color: 0x8a8a7a, roofColor: 0x5a5a50, doors: { w: [0] }, windows: { n: [0], s: [0] } });
    for (const x of [-4.2, 4.2]) {
      w.deco(x, 0, z, 0.5, 1.4, 0.5, 0xe6e6e6);
      for (let i = 0; i < 3; i++) w.deco(x, 0.2 + i * 0.45, z, 0.52, 0.22, 0.52, 0xc02a2a);
    }
    b.sandbags(-2.5, z - s * 5, 5, 'x'); b.sandbags(3.5, z - s * 9, 5, 'x');
    b.barrier(-1, z - s * 13, 'x'); b.barrier(7, z - s * 14, 'x');
    b.jeep(-14, z - s * 3, 'x', 0x5a6440);
    w.deco(-8, 3, z, 0.15, 3, 0.15, 0x222222); w.deco(-7.4, 5.7, z, 1.2, 0.8, 0.05, 0xb02a2a);
  }
  // breach roadblocks
  b.sandbags(54, 32, 4, 'z'); b.sandbags(54, 28, 4, 'z');
  b.sandbags(-54, -12, 4, 'z'); b.sandbags(-54, -16, 4, 'z');
  b.tank(-18, -52, 'x', 0x6a6a48);
  // towers
  b.tower(-52, 0, 'w', 0x7a5a3a); b.tower(52, 0, 'e', 0x7a5a3a);

  // scattered cover
  for (let i = 0; i < 50; i++) {
    const x = b.r(-54, 54), z = b.r(-54, 54);
    if (!b.isClear(x, z, 3.0)) continue;
    const k = Math.floor(b.r(0, 5));
    if (k === 0) b.crate(x, z, 1.2, 0x8a6a3a);
    else if (k === 1) b.barrel(x, z, b.pick([0xa83a2a, 0x3a6a3a, 0x8a8a2a]));
    else if (k === 2) b.sandbags(x, z, 3, b.r(0, 1) < 0.5 ? 'x' : 'z');
    else if (k === 3) b.car(x, z, b.r(0, 1) < 0.5 ? 'x' : 'z', b.pick([0x8a5a3a, 0x5a6a7a, 0x7a7a3a]));
    else { w.box(x, 0, z, 1.6, 1.0, 1.0, 0xc8b060); w.deco(x, 1.0, z, 1.4, 0.4, 0.8, 0xd8c070); }
  }
  for (let i = 0; i < 22; i++) {
    const x = b.r(-56, 56), z = b.r(-56, 56);
    if (!b.isClear(x, z, 3)) continue;
    if (b.r(0, 1) < 0.5) b.palm(x, z, b.r(5, 7)); else b.cactus(x, z, b.r(2, 3));
  }
  outerScenery(w, b, 0, 'desert');

  w.spawns.blue = [[-22, -51], [-16, -51], [-13, -49], [13, -49], [16, -51], [22, -51], [-24, -46], [24, -46]];
  w.spawns.red = [[-22, 51], [-16, 51], [-13, 49], [13, 49], [16, 51], [22, 51], [-24, 46], [24, 46]];
  w.spawns.any = [[-50, -4], [50, 4], [-4, -12], [4, 12], [0, 0], [-20, -20], [20, 20], [-20, 20], [20, -20], [-46, -46], [46, 46], [-46, 46], [46, -46]];
  w.pickups = [
    { type: 'ammo', x: -6, z: 0 }, { type: 'ammo', x: 6, z: 0 }, { type: 'ammo', x: 0, z: -22 }, { type: 'ammo', x: 0, z: 22 },
    { type: 'health', x: -22, z: 0 }, { type: 'health', x: 22, z: 0 }, { type: 'health', x: 0, z: -40 }, { type: 'health', x: 0, z: 40 },
  ];
}

export function createMap(id, scene) {
  const info = MAP_INFO[id];
  const w = new World(scene, 120, info.seed);
  w.theme = info;
  const b = new Builder(w);
  if (id === 'base') buildBase(w, b); else buildDesert(w, b);
  w.finalize();
  const snap = (p) => {
    const nid = w.nearestFree(p[0], p[1]);
    if (nid >= 0) { const c = w.cellCenter(nid); p[0] = c[0]; p[1] = c[1]; }
  };
  for (const k of ['blue', 'red', 'any']) w.spawns[k].forEach(snap);
  w.pickups.forEach((p) => { const a = [p.x, p.z]; snap(a); p.x = a[0]; p.z = a[1]; });
  return w;
}
