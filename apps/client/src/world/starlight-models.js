import * as THREE from 'three';
import { TS } from './tiles.js';
import { windowFrames } from './starlight.js';

// Atlas column, crop in the source drawing and the rise of the head.
// Insets keep the blank margins from becoming part of the glass.
const panes = new Map([
  [0, [0, 0, 12, 32, 58, 0]],
  [1, [1, 6, 24, 26, 61, 0]],
  [22, [2, 3, 0, 61, 59, 0]],
  [67, [4, 6, 9, 58, 128, 10]],
  [69, [6, 6, 15, 58, 96, 8]],
]);
const border = 8, width = TS * 8 + 2 * border, height = TS * 4 + 2 * border;

export function starlightMaps(maps, pieces, drawer) {
  const seen = new Set();
  let ctx;
  for (const { starlight, pose, cols } of pieces) {
    if (!starlight || seen.has(pose)) continue;
    seen.add(pose);
    if (!ctx) {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#191932';
      ctx.fillRect(border, border, width - 2 * border, height - 2 * border);
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.magFilter = THREE.NearestFilter;
      maps.set('starlightArt', map);
    }
    const [start] = panes.get(pose);
    cols.forEach((col, i) => col.forEach((t, j) =>
      drawer.draw(ctx, t, border + (start + i) * TS, border + (col.length - 1 - j) * TS)));
  }
  return maps;
}

const [white, oak, dark, gold, grey, silver] =
  [0xffffff, 0x69402e, 0x322637, 0xc3914b, 0x484960, 0x858595].map(c => new THREE.Color(c));

function starWindow(s, round, pose, wide) {
  const first = s.uv.length, { high } = windowFrames.get(pose);
  const [start, left, top, right, bottom, rise] = panes.get(pose);
  const stone = pose === 67, frame = stone ? grey : oak, trim = stone ? silver : gold;
  const half = (pose === 1 ? 0.51 : wide - 0.03) - 0.115;
  const head = high - 0.132, sill = 0.178, arch = rise * (head - sill) / (bottom - top);
  const beam = (x, y, z, a, b, c, color, rot) => s.beam([x, y, z], [a, b, c], color, rot);
  beam(0, high / 2, 0, half, high / 2, 0.047, dark);
  beam(0, 0.075, 0, half + 0.114, 0.075, 0.177, frame);
  beam(0, sill - 0.014, 0, half + 0.097, 0.014, 0.16, trim);
  beam(0, high - 0.066, 0, half + 0.113, 0.066, 0.14, frame);
  for (const side of [-1, 1]) {
    const x = side * (half + 0.04);
    beam(x, high / 2, 0, 0.052, high / 2, 0.107, frame);
    for (const y of [0.23, high - 0.183])
      beam(x, y, 0, 0.061, 0.039, 0.129, trim);
  }
  if (pose === 0) beam(0, high / 2, 0, 0.017, high / 2, 0.083, frame);
  if (rise) {
    let x = -half, y = head - arch;
    for (let i = 1; i <= 12; i++) {
      const angle = Math.PI * i / 12, u = -half * Math.cos(angle), v = head - arch * (1 - Math.sin(angle));
      beam((x + u) / 2, (y + v) / 2, 0, Math.hypot(u - x, v - y) / 2 + 0.005,
        0.033, 0.123, i % 2 && stone ? frame : trim, new THREE.Matrix4().makeRotationZ(Math.atan2(v - y, u - x)));
      x = u; y = v;
    }
  }
  s.uv.fill(0.005, first);
  // Glass sits behind the trim. Show the same picture on approach from
  // either side, with the full 3D sill and stiles between the two faces.
  for (const sign of [-1, 1]) {
    const index = s.pos.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const tx = border + start * TS + (u ? right - 0.5 : left + 0.5);
      const ty = border + (v ? top + 0.5 : bottom - 0.5);
      s.v([sign * (u ? half : -half), v ? head : sill, sign * 0.05],
        [0, 0, sign], [tx / width, 1 - ty / height], white);
    }
    s.idx.push(index, index + 1, index + 2, index, index + 2, index + 3);
  }
}

export const starlightModels = { starWindow };
