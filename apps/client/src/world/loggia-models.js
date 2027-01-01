import * as THREE from 'three';

const [plaster, pearl, lime, fog, border, cobalt, turquoise, dark, metal, brass, oak, wood] =
  [0xe2ded2, 0xf2f0e6, 0xd4d2c5, 0xb8c4c2, 0x93b4bb, 0x395774, 0x58949e, 0x28253a, 0x474159,
    0xb69252, 0x986337, 0x603b28].map(n => new THREE.Color(n));

function block(s, x, lo, hi, w, d, color) {
  s.beam([x, (lo + hi) / 2, 0], [w, (hi - lo) / 2, d], color);
}

function frieze(s, x, y, w) {
  block(s, x, y - 0.132, y + 0.132, w, 0.645, border);
  block(s, x, y - 0.085, y + 0.085, w, 0.666, cobalt);
  const n = Math.round(w * 5);
  for (let j = 0; j < n; j++) block(s, x + (2 * j + 1 - n) * w / n, y - 0.065, y + 0.065,
    0.123, 0.678, j % 2 ? turquoise : fog);
}

function pier(s, x, floor, spring) {
  block(s, x, floor, spring, 0.575, 0.575, plaster);
  block(s, x, floor, floor + 0.184, 0.739, 0.739, fog);
  block(s, x, floor + 0.184, floor + 0.278, 0.673, 0.673, pearl);
  block(s, x, spring - 0.47, spring - 0.408, 0.624, 0.624, lime);
  frieze(s, x, spring - 0.27, 0.624);
  block(s, x, spring - 0.136, spring + 0.019, 0.732, 0.724, pearl);
}

// Elliptical openings leave room for a player under the lower arcade.
// The arch stones and spandrels have depth all the way around the curve.
function span(s, x, top, shallow, hanging) {
  const spring = top - (shallow ? 2.86 : 3.46), rise = shallow ? 1.77 : 2.37;
  const r = 2.39, sectors = 21;
  for (let i = 0; i < sectors; i++) {
    const a = Math.PI * i / sectors, b = Math.PI * (i + 1) / sectors;
    const xa = (r + 0.214) * Math.cos(a), xb = (r + 0.214) * Math.cos(b);
    const ya = (rise + 0.214) * Math.sin(a), yb = (rise + 0.214) * Math.sin(b);
    const key = i === 10, length = Math.hypot(xa - xb, ya - yb);
    s.beam([x + (xa + xb) / 2, spring + (ya + yb) / 2, 0],
      [length * 0.551, key ? 0.31 : 0.235, key ? 0.69 : 0.624],
      key ? border : i % 2 ? lime : pearl, new THREE.Matrix4().makeRotationZ(Math.atan2(ya - yb, xa - xb)));
    if (i < 1 || i > sectors - 2) continue;
    block(s, x + (xa + xb) / 2, spring + Math.max(ya, yb) - 0.067, top - 0.55,
      (xa - xb) / 2 + 0.004, 0.548, plaster);
  }
  if (hanging) {
    // The moving frame already paints a crossbar. Anchor its central
    // pivot to the keystone without duplicating that bar at side angles.
    block(s, x, top - 1.714, top - 0.83, 0.082, 0.103, dark);
    block(s, x, top - 1.292, top - 1.195, 0.109, 0.128, metal);
    block(s, x, top - 1.514, top - 1.471, 0.092, 0.114, brass);
  }
}

function course(s, x, lo, top, twin = true, hanging = false, drop = 0) {
  const shallow = top - lo <= 5, spring = top - (shallow ? 2.86 : 3.46);
  const w = twin ? 6.733 : 3.73;
  for (const off of twin ? [-6, 0, 6] : [-3, 3]) {
    pier(s, x + off, off === 6 ? lo - drop : lo, spring);
    block(s, x + off, spring, top - 0.54, 0.581, 0.56, plaster);
  }
  for (const dx of twin ? [-3, 3] : [0]) span(s, x + dx, top, shallow, hanging);
  block(s, x, top - 0.565, top - 0.112, w - 0.15, 0.582, plaster);
  frieze(s, x, top - 0.339, w - 0.089);
  block(s, x, top - 0.151, top, w, 0.724, pearl);
}

function parapet(s, x, lo) {
  block(s, x, lo, 2.849, 0.75, 0.57, plaster);
  block(s, x, lo, lo + 0.194, 0.75, 0.642, lime);
  frieze(s, x, 1.531, 0.75);
  block(s, x, 2.846, 3, 0.75, 0.707, pearl);
}

export const loggiaModels = {
  bellLoggia(s) {
    course(s, 0, 0, 6.3, true, true);
    course(s, 0, 6.3, 12, false, true);
  },
  whiteArcade(s) { course(s, 0, 0, 5); },
  seasideGate(s) { course(s, 0, 0, 6.3, false, true); },
  quayArch(s, round, drop) {
    course(s, 0, 0, 8.4, true, false, drop);
    for (const x of [-4.5, -3, 3, 4.5]) parapet(s, x, x > 3 ? -drop : 0);
  },
  quayWall(s) { parapet(s, 0, 0); },
  crossJetty(s, round, side) {
    const z = side * 0.158;
    for (const x of [-0.375, 0.375]) {
      s.beam([x, 0, side * 0.392], [0.37, 0.082, 0.357], oak);
      s.beam([x, 0.084, side * 0.625], [0.03, 0.012, 0.03], brass);
    }
    round(s, 0, 0, z, [[0, -0.472, wood], [0.133, -0.472, wood], [0.133, 0.866, oak],
      [0.149, 0.87, cobalt], [0.149, 0.943, cobalt], [0.137, 0.953, oak], [0.127, 1.09, oak], [0, 1.09, brass]], 8);
    for (const h of [0.442, 0.93]) s.beam([0, h, z], [0.75, 0.064, 0.078], wood);
  },
};
