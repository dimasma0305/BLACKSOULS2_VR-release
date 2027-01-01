import * as THREE from 'three';
import { TS } from './tiles.js';
import { courtMaps } from './royal-court-models.js';
import { giftMaps } from './gift-market-models.js';
import { riponMaps } from './ripon-models.js';
import { treatsMaps } from './treats-models.js';
import { starlightMaps } from './starlight-models.js';

const rgb = (n) => new THREE.Color(n);
const black = rgb(0x211b26);
const iron = rgb(0x3a3741);
const steel = rgb(0x928e85);
const gold = rgb(0xbc8f40);
const ivory = rgb(0xe1d9b7);
const grape = rgb(0x54206a);
const velvet = rgb(0x85349c);
const silver = rgb(0xccc5bf);

const turn = (a) => new THREE.Matrix4().makeRotationZ(a);

function throne(s, pose, round) {
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = side * 1.023, z = end * 0.51;
      s.beam([x, 0.359, z], [0.118, 0.359, 0.119], iron);
      s.beam([x, 0.071, z], [0.154, 0.071, 0.155], steel);
    }
    s.beam([side * 1.05, 1.312, -0.563], [0.119, 1.242, 0.105], steel);
    s.beam([side * 1.05, 1.643, -0.46], [0.059, 0.832, 0.014], iron);
    round(s, side * 1.05, 2.51, -0.563, [
      [0.148, 0, iron],
      [0.169, 0.086, silver],
      [0.097, 0.148, steel],
      [0.156, 0.216, silver],
      [0, 0.367, iron]
    ], 8);
    s.beam([side * 1.054, 0.936, 0], [0.139, 0.271, 0.55], iron);
    s.beam([side * 1.054, 1.21, 0], [0.172, 0.065, 0.623], steel);
    round(s, side * 1.054, 1.092, 0.59, [
      [0, -0.124, iron],
      [0.208, -0.119, iron],
      [0.224, 0.064, steel],
      [0.143, 0.088, silver],
      [0.108, 0.1, iron],
      [0, 0.1, iron]
    ], 12, new THREE.Matrix4().makeRotationX(Math.PI / 2));
  }
  s.beam([0, 0.562, 0], [1.14, 0.135, 0.616], iron);
  s.beam([0, 0.719, 0], [0.92, 0.119, 0.647], velvet);
  s.beam([0, 0.631, 0.647], [0.916, 0.016, 0.009], gold);
  for (let i = -4; i <= 4; i++) {
    const h = 2.601 - 0.023 * i * i;
    s.beam([i * 0.21, (h + 0.61) / 2, -0.499], [0.106, (h - 0.61) / 2, 0.115], grape);
    s.beam([i * 0.21, h, -0.497], [0.122, 0.049, 0.147], steel, turn(-0.197 * i));
    if (!(i % 2)) for (const y of [1.14, 1.59, 2.04]) s.beam([i * 0.21, y, -0.376], [0.045, 0.045, 0.015], velvet, turn(Math.PI / 4));
  }
  s.beam([0, 2.625, -0.463], [0.114, 0.114, 0.135], silver, turn(Math.PI / 4));
}

function ironCage(s, pose, round) {
  const ring = (y, h, r) => round(s, 0, y, 0, [
    [r - 0.086, 0, black],
    [r, 0, iron],
    [r, h, steel],
    [r - 0.086, h, iron],
    [r - 0.086, 0, black]
  ], 16);
  for (const y of [0, 0.49, 1.67, 2.073]) ring(y, y ? 0.079 : 0.131, 0.994);
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8, x = Math.cos(a), z = Math.sin(a);
    s.beam([0.942 * x, 1.075, 0.942 * z], [0.029, 1.05, 0.029], iron);
    s.beam([0.507 * x, 2.385, 0.507 * z], [0.039, 0.55, 0.039], iron, new THREE.Matrix4().makeRotationY(-a).multiply(turn(1.022)));
  }
  round(s, 0, 2.618, 0, [
    [0, 0, black],
    [0.217, 0, iron],
    [0.178, 0.119, steel],
    [0, 0.131, iron]
  ], 12);
  s.beam([0.319, 1.108, 0.913], [0.129, 0.14, 0.052], gold);
  s.beam([0.319, 1.108, 0.97], [0.02, 0.054, 0.013], black);
  if (pose === 57 || pose === 6) {
    // The static cages include a pendant chain. Event cages still use
    // their own frames and dimensions.
    for (let i = 0; i < 9; i++) {
      const y = 2.815 + i * 0.183, u = i % 2 ? 0.061 : 0;
      for (const d of [-1, 1]) {
        s.beam([d * u, y, d * (0.061 - u)], [0.021, 0.107, 0.021], iron);
        s.beam([0, y + d * 0.108, 0], [0.021 + u, 0.018, 0.082 - u], steel);
      }
    }
    round(s, 0, 0, 0, [[0, 0, black], [0.94, 0, iron], [0.94, 0.082, steel], [0, 0.082, black]], 16);
  }
}

function cauldron(s, pose, round) {
  const brew = rgb(pose === 69 ? 0x304dd4 : 0x80b533);
  for (let i = -1; i <= 1; i++) s.beam([i * 0.54, 0.194, i ? 0.369 : -0.536], [0.079, 0.195, 0.087], black, turn(i * 0.211));
  round(s, 0, 0.23, 0, [
    [0, 0, black],
    [0.534, 0, black],
    [0.844, 0.319, iron],
    [0.842, 0.605, black],
    [0.786, 0.797, iron],
    [0.889, 0.817, steel],
    [0.891, 0.911, black],
    [0.735, 0.915, iron],
    [0.724, 0.838, brew],
    [0, 0.838, brew]
  ], 16);
  for (let j = 0; j < 8; j++) round(s, Math.sin(j * 2.4) * 0.45, 1.065, Math.cos(j * 2.4) * 0.45, [
    [0.077, 0, brew],
    [0.055, 0.05, rgb(pose === 69 ? 0x82c2fb : 0xb5db51)],
    [0, 0.078, brew]
  ], 7);
}

function altarBook(s, pose, round, [dark, wood]) {
  for (const side of [-1, 1]) {
    s.beam([side * 0.625, 0.48, 0], [0.132, 0.48, 0.309], dark);
    s.beam([side * 0.407, 1.08, 0], [0.415, 0.032, 0.45], wood, turn(side * 0.216));
    s.beam([side * 0.395, 1.182, 0], [0.4, 0.074, 0.419], ivory, turn(side * 0.216));
    for (let i = -3; i <= 3; i++) s.beam([side * 0.379, 1.256, i * 0.091], [0.262, 0.008, 0.011], iron, turn(side * 0.216));
  }
  s.beam([0, 0.952, 0], [0.96, 0.073, 0.439], wood);
}

const size = TS * 3;
const border = 4;

// Leave a white margin for the frame vertices. Only the image quad
// samples the nine tiles inside the border.
const width = size + border * 2;

export function portraitMaps(pieces, drawer) {
  const maps = new Map();
  riponMaps(maps, pieces, drawer);
  treatsMaps(maps, pieces, drawer);
  starlightMaps(maps, pieces, drawer);
  for (const { style, cols } of pieces) {
    if (style !== 'familyPortrait' && style !== 'changedPortrait' || maps.has(style)) continue;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = width;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, width, width);
    ctx.fillStyle = '#271c16';
    ctx.fillRect(border, border, size, size);
    cols.forEach((col, i) => col.forEach((t, j) => drawer.draw(ctx, t, border + i * TS, border + (2 - j) * TS)));
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.magFilter = THREE.NearestFilter;
    maps.set(style, map);
  }
  return giftMaps(courtMaps(maps, pieces, drawer), pieces, drawer);
}

function portrait(s, pose, round, [dark, wood]) {
  const start = s.uv.length;
  s.beam([0, 2.1, 0], [2.04, 2.1, 0.095], dark);
  for (const side of [-1, 1]) {
    s.beam([1.969 * side, 2.1, 0.123], [0.095, 2.1, 0.062], wood);
    s.beam([1.883 * side, 2.1, 0.178], [0.016, 2.1, 0.025], gold);
    s.beam([0, 2.1 + side * 2.004, 0.128], [2.064, 0.096, 0.072], wood);
    s.beam([0, 2.1 + side * 1.925, 0.192], [2.047, 0.017, 0.022], gold);
  }
  s.uv.fill(0.012, start);
  const first = s.pos.length / 3, white = rgb(0xffffff);
  for (const [u, v] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1]
  ]) s.v([(u - 0.5) * 3.8, 0.154 + 3.892 * v, 0.105], [0, 0, 1], [(border + size * u) / width, (border + size * v) / width], white);
  s.idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
}

function foldedCot(s) {
  s.beam([0, 1.143, 0.097], [0.54, 1.006, 0.082], rgb(0xa79e90));
  s.beam([0, 1.904, 0.193], [0.415, 0.156, 0.069], ivory);
  s.beam([0, 0.877, 0.173], [0.532, 0.655, 0.037], rgb(0x817970));
  for (const x of [-0.568, 0.568]) {
    s.beam([x, 1.164, 0.114], [0.043, 1.164, 0.044], iron);
    for (const y of [0.22, 2.117]) {
      s.beam([x, y, 0.02], [0.056, 0.069, 0.139], steel);
      s.beam([x, y, 0.157], [0.054, 0.047, 0.023], gold);
    }
  }
  for (const y of [0.045, 2.265]) s.beam([0, y, 0.112], [0.578, 0.044, 0.038], steel);
  for (const y of [0.572, 1.42]) {
    s.beam([0, y, 0.214], [0.589, 0.048, 0.021], rgb(0x47332c));
    s.beam([0.265, y, 0.239], [0.087, 0.063, 0.01], gold);
    s.beam([0.265, y, 0.252], [0.061, 0.036, 0.01], iron);
  }
}
const wine = rgb(0x8c1831);

function brokenWine(s, pose, round) {
  round(s, 0, 0.016, 0, [[0.411, 0, wine], [0, 0.011, wine]], 9);
  round(s, 0.08, 0.145, 0, [
    [0, -0.366, black],
    [0.13, -0.366, wine],
    [0.13, -0.231, wine],
    [0.132, -0.23, ivory],
    [0.132, -0.04, ivory],
    [0.13, -0.038, wine],
    [0.13, 0.076, wine],
    [0.062, 0.163, wine],
    [0.054, 0.36, wine],
    [0, 0.36, black]
  ], 9, turn(1.57));
  for (let i = 0; i < 5; i++) s.beam([0.433 * Math.cos(i), 0.032, 0.392 * Math.sin(i)], [0.065, 0.018, 0.047], wine, new THREE.Matrix4().makeRotationY(i * 2.4));
}

function offering(s, pose, round) {
  const count = pose === 3 ? 3 : pose === 4 ? 2 : 1;
  const r = count === 1 ? 0.484 : 0.26;
  for (let i = 0; i < count; i++) {
    const x = count === 1 || i === 2 ? 0 : i ? 0.307 : -0.307;
    const z = count === 3 ? i === 2 ? 0.341 : -0.125 : 0;
    const rim = pose === 2 ? gold : ivory;
    round(s, x, 0, z, [
      [0, 0, steel],
      [0.62 * r, 0, rim],
      [r, 0.154, rim],
      [0.986 * r, 0.186, rim],
      [0.86 * r, 0.186, rim],
      [0.77 * r, 0.114, wine],
      [0, 0.114, wine]
    ], 12);
    round(s, x, 0.114, z, [
      [0.53 * r, 0, wine],
      [0.437 * r, 0.107, rgb(0xad3f46)],
      [0.273 * r, 0.149, wine],
      [0, 0.149, wine]
    ], 8);
  }
}

function microscope(s, pose, round) {
  s.beam([0, 0.074, 0], [0.339, 0.074, 0.263], black);
  s.beam([-0.124, 0.432, 0], [0.058, 0.335, 0.073], iron, turn(0.524));
  s.beam([0.029, 0.405, 0], [0.259, 0.028, 0.179], steel);
  s.beam([-0.169, 0.692, 0], [0.159, 0.044, 0.065], iron);
  round(s, -0.053, 0.868, 0, [
    [0, -0.347, black],
    [0.072, -0.347, steel],
    [0.072, -0.201, steel],
    [0.124, -0.181, black],
    [0.124, 0.18, iron],
    [0.066, 0.19, gold],
    [0.066, 0.311, black],
    [0.085, 0.336, steel],
    [0, 0.336, black]
  ], 10, turn(0.434));
}

function testTubes(s, pose, round) {
  for (const y of [0.04, 0.436]) s.beam([0, y, 0], [0.582, 0.039, 0.161], iron);
  for (const x of [-0.529, 0.529]) s.beam([x, 0.236, 0], [0.035, 0.231, 0.093], steel);
  for (let i = -1; i <= 1; i++) round(s, i * 0.303, 0.079, 0, [
    [0.083, 0, black],
    [0.103, 0.061, wine],
    [0.103, 0.251 + i * 0.069, wine],
    [0.106, 0.278 + i * 0.069, silver],
    [0.106, 0.584, steel],
    [0.127, 0.61, silver],
    [0.126, 0.654, silver],
    [0, 0.654, iron]
  ], 10);
}

function riverStone(s, pose, round) {
  const ice = pose === 204, rock = rgb(ice ? 5458498 : pose === 31 ? 5327966 : 2637637);
  const count = ice || pose === 122 ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const r = count === 1 ? 0.68 : 0.376 - i * 0.043;
    round(s, count === 1 ? 0 : 0.385 * Math.cos(i * 2.2), 0, 0.303 * Math.sin(i * 2.2), [
      [0, 0, black],
      [0.89 * r, 0, rock],
      [r, r * 0.43, rock],
      [r * 0.704, r, rock],
      [r * 0.462, r * 1.29, ice ? silver : rock],
      [0, r * 1.32, ice ? ivory : rock]
    ], 8);
  }
}

function waterLily(s, pose, round) {
  if (pose === 115) {
    for (let j = 0; j < 12; j++) {
      const a = j * 0.471;
      s.beam([0.298 * Math.cos(a), 0.026, 0.298 * Math.sin(a)], [0.332, 0.025, 0.134], rgb(j % 2 ? 7831322 : 9605419), new THREE.Matrix4().makeRotationY(-a));
    }
    return;
  }
  for (const side of [-1, 1]) {
    const x = side * 0.233, z = side * 0.278;
    round(s, x, 0, z, [
      [0, 0, black],
      [0.378, 0.016, rgb(0x46633a)],
      [0.371, 0.047, rgb(0x7f963e)],
      [0, 0.049, rgb(0x50693e)]
    ], 12);
    if (side > 0) for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      s.beam([x + 0.078 * Math.cos(a), 0.106, z + 0.078 * Math.sin(a)], [0.107, 0.029, 0.042], ivory, new THREE.Matrix4().makeRotationY(-a).multiply(turn(0.524)));
    }
  }
}

function reedClump(s, pose, round) {
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4, h = 0.368 + i % 5 * 0.069, green = rgb(pose === 120 ? 1591104 : 5470772);
    const x = 0.267 * Math.cos(a), z = 0.267 * Math.sin(a);
    s.beam([x, h / 2, z], [0.039, h * 0.516, 0.04], green, turn(x * 0.876));
    if (pose === 120) continue;
    round(s, x * (1 - h * 0.436), h * 0.955, z, [
      [0.054, 0, green],
      [0.115, 0.072, pose === 91 ? gold : i % 2 ? ivory : grape],
      [0, 0.152, ivory]
    ], 6);
  }
}

function pumpkin(s, pose, round) {
  for (let i = 0; i < 9; i++) round(s, 0.269 * Math.sin(i * Math.PI * 2 / 9), 0, 0.269 * Math.cos(i * Math.PI * 2 / 9), [
    [0, 0, iron],
    [0.184, 0.011, rgb(0x9c4116)],
    [0.284, 0.31, rgb(0xc66213)],
    [0.224, 0.589, rgb(0xe48821)],
    [0, 0.691, rgb(0xb55911)]
  ], 8);
  s.beam([0, 0.621, 0], [0.063, 0.207, 0.056], rgb(0x405630), turn(-0.24));
  if (pose !== 104) for (const sign of [-1, 1]) {
    s.beam([sign * 0.159, 0.411, 0.464], [0.076, 0.063, 0.048], black, turn(sign * 0.41));
    s.beam([sign * 0.079, 0.221, 0.504], [0.091, 0.029, 0.031], black, turn(sign * 0.201));
  }
}

function shell(s, pose, round, colors, variant = 'pearl') {
  for (const upper of [false, true]) {
    const open = upper && variant !== 'closed';
    const rot = new THREE.Matrix4().makeRotationX((upper ? Math.PI : 0) - (open ? 1.22 : 0));
    const center = new THREE.Vector3(0, 0, upper ? -0.455 : 0.455).applyMatrix4(rot);
    round(s, 0, (upper ? 0.222 : 0.186) + center.y, center.z - 0.455, [
      [0, -0.186, gold],
      [0.344, -0.103, gold],
      [0.483, 0, ivory],
      [0.424, 0.018, ivory],
      [0, -0.124, rgb(0xe69a84)]
    ], 12, rot);
  }
  if (variant !== 'pearl') return;
  round(s, 0, 0.063, 0, [
    [0, 0, steel],
    [0.136, 0.111, ivory],
    [0.106, 0.211, silver],
    [0, 0.264, ivory]
  ], 10);
}

function stationClock(s, pose, round) {
  const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  s.beam([0, 1.29, 0.183], [0.054, 0.052, 0.208], iron);
  s.beam([0, 1.24, 0.045], [0.12, 0.18, 0.038], black);
  round(s, 0, 0.673, 0.156, [
    [0, 0, black],
    [0.53, 0, iron],
    [0.606, 0.074, black],
    [0.606, 0.257, iron],
    [0.559, 0.294, steel],
    [0.507, 0.294, iron],
    [0.498, 0.272, ivory],
    [0, 0.272, ivory]
  ], 32, face);
  const mark = (a, r, length, half, z) => s.beam([Math.sin(a) * r, 0.673 + Math.cos(a) * r, z], [half, length * 0.5, 0.009], black, turn(-a));
  for (let j = 0; j < 12; j++) mark(j * Math.PI / 6, 0.429, j % 3 ? 0.056 : 0.095, 0.018, 0.432);
  mark(pose === 61 ? -0.55 : 0, 0.18, 0.392, 0.014, 0.445);
  mark(pose === 61 ? -2.39 : 0, 0.126, 0.307, 0.024, 0.461);
  round(s, 0, 0.673, 0.46, [
    [0.048, 0, iron],
    [0.039, 0.029, gold],
    [0, 0.032, gold]
  ], 8, face);
}

function sailorBones(s, pose, round) {
  const bone = rgb(0x968d81), worn = rgb(0x635965);
  s.beam([0, 0.133, -0.149], [0.045, 0.041, 0.34], worn, new THREE.Matrix4().makeRotationX(0.21));
  const cross = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (let j = 0; j < 5; j++) {
    const r = 0.143 + Math.sin(j * 0.73) * 0.049;
    round(s, 0, r, -0.334 + j * 0.078, [
      [r, 0, worn],
      [r, 0.041, bone],
      [r - 0.035, 0.041, bone],
      [r - 0.035, 0, worn],
      [r, 0, worn]
    ], 9, cross);
  }
  round(s, -0.109, 0.235, -0.387, [
    [0, 0, worn],
    [0.113, 0.014, bone],
    [0.17, 0.162, bone],
    [0.164, 0.259, bone],
    [0.099, 0.316, bone],
    [0, 0.334, worn]
  ], 10);
  for (const side of [-1, 1]) {
    s.beam([-0.109 + side * 0.073, 0.397, -0.243], [0.042, 0.045, 0.023], black, turn(side * 0.17));
    s.beam([side * 0.151, 0.061, 0.245], [0.042, 0.04, 0.248], bone, new THREE.Matrix4().makeRotationY(side * 0.32));
    s.beam([side * 0.357, 0.049, 0.305], [0.033, 0.033, 0.219], worn, new THREE.Matrix4().makeRotationY(-side * 0.56));
    s.beam([side * 0.311, 0.068, -0.169], [0.029, 0.029, 0.215], bone, new THREE.Matrix4().makeRotationY(side * 0.38));
    s.beam([side * 0.242, 0.05, 0.433], [0.066, 0.049, 0.074], worn);
  }
}

function scatteredBones(s, pose, round) {
  const bone = rgb(0xd6c9ae), old = rgb(0x938477);
  const yaw = (a) => new THREE.Matrix4().makeRotationY(a);
  const across = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (let i = 0; i < 5; i++) {
    const r = 0.144 + 0.046 * Math.sin(i * 0.76);
    round(s, -0.09, r, -0.412 + i * 0.094, [
      [r, 0, old],
      [r, 0.033, bone],
      [r - 0.028, 0.033, ivory],
      [r - 0.028, 0, old],
      [r, 0, old]
    ], 10, across);
  }
  s.beam([-0.09, 0.042, -0.179], [0.045, 0.04, 0.362], old);
  for (const [x, z, a, len] of [
    [-0.416, -0.084, 0.31, 0.242],
    [-0.34, 0.365, 1.04, 0.239],
    [0.337, -0.273, -0.52, 0.302],
    [0.198, 0.041, 1.25, 0.172]
  ]) {
    s.beam([x, 0.044, z], [0.026, 0.025, len], bone, yaw(a));
    for (const sign of [-1, 1]) s.beam([x + sign * len * Math.sin(a), 0.042, z + sign * len * Math.cos(a)], [0.051, 0.042, 0.032], bone, yaw(a));
  }
  round(s, 0.236, 0, 0.346, [
    [0, 0, old],
    [0.123, 0.009, old],
    [0.18, 0.109, bone],
    [0.205, 0.21, ivory],
    [0.169, 0.301, bone],
    [0.097, 0.351, ivory],
    [0, 0.36, bone]
  ], 12);
  for (const sign of [-1, 1]) {
    s.beam([0.236 + sign * 0.084, 0.172, 0.513], [0.053, 0.052, 0.025], black, yaw(sign * 0.41));
    s.beam([0.236 + sign * 0.115, 0.113, 0.477], [0.036, 0.024, 0.035], bone);
  }
  s.beam([0.236, 0.108, 0.527], [0.021, 0.029, 0.016], iron);
  for (let i = -2; i <= 2; i++) s.beam([0.236 + i * 0.035, 0.052, 0.485 - i * i * 0.005], [0.015, 0.028, 0.026], ivory);
}

function snowStairs(s) {
  for (let j = 0; j < 4; j++) s.beam([0, 0.019 + j * 0.018, 0.5625 - j * 0.375], [0.75, 0.019 + j * 0.018, 0.1875], j % 2 ? silver : steel);
}

function courtColumn(s, depth, round) {
  const ash = rgb(0x716b5b), dark = rgb(0x49443d), edge = rgb(0xaea48b);
  const length = depth * 0.75 - 0.018;
  for (const y of [0.13, 4.22]) {
    s.beam([0, y, 0], [0.705, 0.13, length], dark);
    s.beam([0, y + 0.106, 0], [0.735, 0.049, length], edge);
  }
  for (let i = 0; i < depth; i++) {
    const z = (i - (depth - 1) / 2) * 1.5;
    round(s, 0, 0, z, [
      [0, 0.25, dark],
      [0.646, 0.25, ash],
      [0.646, 0.35, edge],
      [0.562, 0.431, dark],
      [0.563, 0.56, ash],
      [0.616, 0.593, edge],
      [0.616, 0.68, dark],
      [0.492, 0.736, ash],
      [0.436, 3.604, ash],
      [0.534, 3.653, edge],
      [0.534, 3.766, dark],
      [0.638, 3.903, ash],
      [0.661, 4.102, edge],
      [0, 4.102, ash]
    ], 16);
    for (let j = 0; j < 12; j++) {
      const a = j * Math.PI / 6;
      round(s, 0.448 * Math.sin(a), 0.716, z + 0.448 * Math.cos(a), [[0.082, 0, ash], [0.055, 2.913, edge]], 5);
    }
  }
}

const bindings = [4399647, 6498616, 2175039, 9129260, 4281908, 7489333, 2828336].map(rgb);

function scholarCase(s, pose, round) {
  const walnut = rgb(0x523423), inset = rgb(0x2f201b), oak = rgb(0x98673d);
  const box = (...args) => s.beam(...args);
  box([0, 2.043, -0.508], [1.396, 2.043, 0.081], inset);
  for (const x of [-1.337, 0, 1.337]) {
    box([x, 2.017, 0], [0.081, 2.017, 0.537], walnut);
    box([x, 2.113, 0.55], [0.032, 1.767, 0.023], oak);
  }
  for (const y of [0.126, 0.742, 1.51, 2.278, 3.046, 3.814, 4.107]) {
    box([0, y, 0], [1.44, 0.089, 0.568], walnut);
    box([0, y + 0.03, 0], [1.455, 0.021, 0.585], oak);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.668;
    box([x, 0.428, 0.199], [0.578, 0.231, 0.315], inset);
    box([x, 0.428, 0.506], [0.514, 0.172, 0.044], walnut);
    box([x, 0.469, 0.569], [0.088, 0.026, 0.024], gold);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) {
      const a = x + 0.163 * (i - 3), b = 0.826 + row * 0.768;
      const k = (i * 11 + row * 5 + side + 2) % 17, h = 0.391 + 0.01 * k;
      const z = 0.362 + k * 0.006;
      box([a, b + h / 2, z - 0.23], [0.077, h / 2, 0.23], bindings[k % 7]);
      box([a, b + h - 0.109, z], [0.071, 0.013, 0.009], k % 2 ? gold : oak);
    }
  }
  box([0, 3.973, 0.14], [1.404, 0.088, 0.412], oak);
  for (const side of [-1, 1]) {
    box([side * 0.221, 3.94, 0.591], [0.265, 0.062, 0.05], walnut, turn(-side * 0.46));
    if (pose !== 2) continue;
    for (const x of [0.231, 0.743, 1.162]) round(s, side * x, 4.19, 0, [
      [0, 0, walnut],
      [0.126, 0, gold],
      [0.198, 0.164, oak],
      [0.139, 0.28, gold],
      [0.069, 0.311, walnut],
      [0.082, 0.383, gold],
      [0, 0.383, walnut]
    ], 9);
  }
}

export const interior = {
  throne,
  ironCage,
  cauldron,
  courtColumn,
  scholarCase,
  altarBook,
  foldedCot,
  familyPortrait: portrait,
  changedPortrait: portrait,
  castaway: (s, pose, round) => {
    const start = s.pos.length, rotation = new THREE.Matrix4().makeRotationY(2.47);
    sailorBones(s, pose, round);
    const v = new THREE.Vector3();
    for (let i = start; i < s.pos.length; i += 3) for (const a of [s.pos, s.nor]) v.fromArray(a, i).applyMatrix4(rotation).toArray(a, i);
  },
  sailorBones,
  scatteredBones,
  stationClock,
  roadStone: riverStone,
  closedOyster: (...args) => shell(...args, 'closed'),
  emptyOyster: (...args) => shell(...args, 'empty'),
  offering,
  microscope,
  testTubes,
  riverStone,
  snowRubble: riverStone,
  waterLily,
  reedClump,
  flowers: reedClump,
  pumpkin,
  shell: shell,
  snowStairs,
  brokenWine
};
