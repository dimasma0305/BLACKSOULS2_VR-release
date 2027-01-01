import * as THREE from 'three';
import { TS } from './tiles.js';
import { holidayModels } from './holiday-models.js';

const [fir, pine, bark, gilt, bronze, white, cream, red, berry, green] =
  [0x6d4421, 0xa37740, 0x3b251a, 0xe6c476, 0x9b702c, 0xffffff, 0xebe5cf, 0xa62832,
    0xe24335, 0x2a5136].map(n => new THREE.Color(n));
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

// One atlas of original display panels serves all the shopfronts.
const art = new Map([[68, 232], [99, 107], [235, 235], [230, 230], [182, 182]]);
const border = 6, width = TS * 15 + border * 2, height = TS * 4 + border * 2;
const slot = pose => [...art.keys()].indexOf(pose) * TS * 3 + border;
const columns = pose => pose === 230 || pose === 182 ? 2 : 3;
const rows = pose => pose === 230 ? 4 : 3;
export function giftMaps(maps, pieces, drawer) {
  const sample = pieces.find(p => p.gift && art.has(p.pose));
  if (!sample) return maps;
  const base = sample.cols[0][0] & ~255, canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#4b3323';
  ctx.fillRect(border, border, width - border * 2, height - border * 2);
  for (const [pose, k] of art) for (let j = 0; j < rows(pose); j++) for (let i = 0; i < columns(pose); i++)
    drawer.draw(ctx, base + k + i + j * 8, slot(pose) + i * TS, border + j * TS);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.NearestFilter;
  maps.set('giftArt', map);
  return maps;
}

function painting(s, pose, x, bottom, top, half, z) {
  const start = s.pos.length / 3;
  // The 3D gable or awning already covers the top of the source panel.
  const crop = TS * (pose === 68 || pose === 99 ? 0.90 : pose === 230 ? 0.65 : 0);
  for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
    const tx = slot(pose) + 0.5 + u * (TS * columns(pose) - 1);
    const ty = border + 0.5 + crop + (1 - v) * (TS * rows(pose) - 1 - crop);
    s.v([x + (u ? half : -half), v ? top : bottom, z], [0, 0, 1], [tx / width, 1 - ty / height], white);
  }
  s.idx.push(start, start + 1, start + 2, start, start + 2, start + 3);
}

function giftWindow(s, round, pose, wide) {
  const begin = s.uv.length, shop = pose === 230, glass = pose === 182;
  const h = shop ? 4.02 : glass ? 3.55 : 3.69;
  // The bottom corner is a clear cell. All upright parts, shelves and
  // glazing sit over the occupied half. Only the awning projects out.
  const x = glass ? 0 : shop ? -0.75 : 0.75, w = wide - (glass ? 0 : 0.75) - 0.051;
  s.beam([x, h / 2, -0.43], [w, h / 2, 0.302], bark);
  s.beam([x, 0.196, 0.044], [w, 0.196, 0.484], fir);
  for (const side of [-1, 1]) {
    s.beam([x + side * (w - 0.063), h / 2, 0.131], [0.064, h / 2, 0.284], pine);
    for (const y of [0.23, h - 0.38])
      s.beam([x + side * (w - 0.063), y, 0.131], [0.071, 0.041, 0.301], bronze);
  }
  s.beam([0, h - 0.14, 0], [wide, 0.14, 0.737], glass ? bronze : fir);
  for (const y of [0.424, h - 0.343]) s.beam([x, y, 0.177], [w, 0.04, 0.42], gilt);
  if (glass) {
    s.beam([0, h / 2, 0.047], [0.024, h / 2, 0.077], cream);
    for (const y of [1.17, 2.31]) s.beam([0, y, 0.047], [w, 0.032, 0.077], cream);
  } else {
    const count = shop ? 10 : 15;
    for (let j = 0; j < count; j++) {
      const u = (2 * j + 1 - count) * wide / count, tone = j % 2 ? cream : shop ? red : green;
      s.beam([u, h - 0.227, 0.689], [wide / count, 0.162, 0.057], tone);
      s.beam([u, h - 0.43, 0.688], [wide / count * 0.71, 0.055, 0.046], tone);
    }
  }
  s.uv.fill(0.005, begin);
  painting(s, pose, x, 0.462, h - 0.377, w - 0.123, -0.111);
}

function snowBooth(s, round, pose, wide, deep) {
  const start = s.uv.length, d = deep - 0.101, w = wide - 0.115, snow = pose !== 99;
  const beam = (x, y, z, a, b, c, color, rot) => s.beam([x, y, z], [a, b, c], color, rot);
  const inset = d - (deep > 1 ? 1.18 : 0.774);
  for (let i = -4; i <= 4; i++) {
    beam(i * 0.46, 0.081, 0, 0.227, 0.081, d, i % 2 ? fir : pine);
    beam(i * 0.46, 1.56, -d + 0.07, 0.229, 1.4, 0.07, i % 2 ? pine : fir);
    beam(i * 0.46, 0.57, d - 0.151, 0.226, 0.427, 0.122, i % 2 ? fir : pine);
  }
  for (const side of [-1, 1]) {
    for (const z of [d, -d]) {
      beam(side * (w - 0.08), 1.517, z, 0.114, 1.517, 0.083, fir);
      beam(side * (w - 0.08), 0.252, z, 0.129, 0.06, 0.103, bronze);
      if (side > 0) beam(0, 2.96, z, w, 0.094, 0.062, bark);
    }
    for (let j = 0; j < 4; j++)
      beam(side * (w - 0.07), 0.287 + j * 0.249, 0, 0.063, 0.121, d, j % 2 ? fir : pine);
    beam(side * (w - 0.07), 2.956, 0, 0.081, 0.116, d, fir);
    const rot = tilt(-side * 0.403);
    beam(side * 1.332, 3.496, 0, 1.46, 0.093, d + 0.278, fir, rot);
    if (snow) beam(side * 1.369, 3.612, 0, 1.477, 0.05, d + 0.313, cream, rot);
    for (const z of [-1, 1]) beam(side * 1.326, 3.49, z * (d + 0.281), 1.456, 0.116, 0.041, pine, rot);
  }
  for (let j = 0; j < 6; j++) beam(0, 3.124 + j * 0.15, 0,
    2.007 - 0.336 * j, 0.078, d, j % 2 ? pine : fir);
  beam(0, 4.165, 0, 0.116, 0.104, d + 0.345, snow ? white : bark);
  beam(0, 1.043, d - 0.208, w + 0.043, 0.072, 0.351, pine);
  beam(0, 0.256, d - 0.032, w, 0.061, 0.067, bark);
  if (art.has(pose)) beam(0, 1.568, inset, w - 0.163, 1.389, 0.087, bark);
  for (let i = -8; i <= 8; i++) {
    const y = 2.69 + 0.0037 * i * i;
    beam(i * 0.247, y, d + 0.094, 0.141, 0.061, 0.071, green, tilt(i * 0.03));
    round(s, i * 0.247, y - 0.092, d + 0.125,
      [[0, -0.092, bronze], [0.087, -0.023, i % 2 ? berry : gilt], [0.064, 0.052, i % 2 ? red : cream],
        [0, 0.096, gilt]], 6);
  }
  if (art.has(pose)) {
    s.uv.fill(0.005, start);
    painting(s, pose, 0, 0.88, 2.83, w - 0.181, inset + 0.093);
  }
}

export const giftModels = { ...holidayModels, giftWindow, snowBooth };
