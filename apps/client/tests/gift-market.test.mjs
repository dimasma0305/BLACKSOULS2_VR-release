import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, NearestFilter, Raycaster, SRGBColorSpace, Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F, TS } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { giftSheet, giftPieces } from '../src/world/gift-market.js';
import { portraitMaps } from '../src/world/interior-models.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { hidePart, showPart } from '../src/world/breakables.js';

const booths = new Map([
  [68, [[67, 68, 69, 70, 71], [75, 232, 233, 234, 79], [83, 240, 241, 242, 87], [null, 248, 249, 250, 95]]],
  [99, [[35, 99, 100, 101, 39], [43, 107, 108, 109, 47], [51, 115, 116, 117, 55], [59, 123, 124, 125, 63]]],
  [36, [[35, 36, 37, 38, 39], [43, 44, 45, 46, 47], [51, 52, 53, 54, 55], [null, 60, 61, 62, 63]]],
  [97, [[96, 97, 98], [104, 105, 106], [112, 113, 114], [120, 121, 122]]],
]);
const windows = [182, 230, 235];
const holiday = [132, 134, 136, 152, 154, 156, 158, 176, 178, 180, 181];
const open = [53, 59, 63, 95, 184, 187, 251, 255];

function shop(base = 768, floor = 3968) {
  const width = 26, height = 10, n = width * height;
  const data = new Uint16Array(n * 4), flags = new Uint16Array(8192), names = Array(9).fill('');
  data.fill(floor, 0, n);
  names[5 + base / 256] = giftSheet;
  flags[0] = F.STAR;
  flags[5840] = F.ALL;
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function place(k, x = 1, y = 1) {
    const w = k === 235 ? 3 : k === 180 || k === 181 ? 1 : 2;
    const h = k === 230 ? 4 : k === 136 || k >= 176 && k <= 181 ? 2 : 3;
    const rows = booths.get(k) || Array.from({ length: h }, (_, j) =>
      Array.from({ length: w }, (_, i) => k + i + 8 * j));
    for (const [j, row] of rows.entries()) for (const [i, frame] of row.entries()) {
      if (frame == null) continue;
      const index = x + i + (y + j) * width;
      const wall = windows.includes(k) && j < h - 1;
      data[index] = wall ? 5840 : floor;
      data[2 * n + index] = base + frame;
      const cap = !windows.includes(k) && k !== 136 && j === 0;
      const edge = k === 36 && j < 3 || (k === 68 || k === 99) && j < 3 && (i === 0 || i === 4);
      flags[base + frame] = open.includes(frame) ? 0 : cap || edge ? F.STAR : F.ALL;
    }
  }
  function draw() {
    const copy = data.slice(), { pieces, grid: view } = marketView(grid), props = [], models = [];
    addMarketProps(pieces, models, props, () => 0, T);
    assert.deepEqual(data, copy);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(cells.length, new Set(cells).size);
    assert.equal(props.length, new Set(props.map(p => p.damageKey)).size);
    return { props, models, view, pieces };
  }
  return { grid, n, flags, data, draw, place };
}

test('the four snow booths keep their side lanes, cropped corners and distinct counters', () => {
  const { grid, n, data, place, draw } = shop();
  for (const [i, k] of [...booths.keys()].entries()) place(k, 1 + 6 * i);
  // A different tile occupies each missing corner.
  for (const x of [1, 13]) data[n * 2 + x + 4 * grid.w] = 400;
  const { props, models, view } = draw();
  assert.deepEqual(models.map(m => m.look.pose), [68, 99, 36, 97]);
  assert.deepEqual(props.map(p => p.feet.length), [9, 9, 3, 9]);
  assert.deepEqual(props.map(p => p.cells.length), [19, 20, 19, 12]);
  for (const x of [1, 13]) assert.equal(view.tile(x, 4, 2), 400);
  for (const p of props) {
    assert.equal(p.targets.length, p.feet.length + 2 * p.depth);
    for (const [x, y] of p.cells) {
      assert.equal(view.tile(x, y, 2), 0);
      if (!grid.anyPassable(x, y)) continue;
      assert.ok(view.anyPassable(x, y));
      assert.ok(!p.feet.some(([a, b]) => a === x && b === y));
    }
    assert.ok(p.targets.slice(p.feet.length).every(([, , low]) => low > 2.5));
  }
});

test('partial drawings, reserved cells, wrong layers, missing masonry and mixed passage flags fail atomically', () => {
  const { place, grid, flags, data, n } = shop(256);
  place(230);
  const fits = (reserved = []) => {
    const pieces = [], occupied = new Set(reserved);
    giftPieces(grid, pieces, occupied);
    if (!pieces.length) assert.deepEqual([...occupied], reserved);
    return pieces.length;
  };
  assert.equal(fits(), 1);
  assert.equal(fits([2 + grid.w * 4]), 0);
  flags[256 + 255] = F.ALL;
  assert.equal(fits(), 0);
  place(230);
  data[1 + grid.w] = 3968;
  assert.equal(fits(), 0);
  place(230);
  data[2 * n + 1 + grid.w * 2] += 256;
  assert.equal(fits(), 0);
  place(230);
  grid.tileset.tileset_names[6] = 'unrelated';
  assert.equal(fits(), 0);
});

test('projecting windows and hanging stars have an overhead hit but no low obstacle in the free lane', () => {
  for (const [pose, lane, height] of [[230, 2, 3.87], [235, 1, 3.51], [176, 1, 2.69], [178, 2, 2.69]]) {
    const { draw, place, grid } = shop();
    place(pose);
    const { models, props: [prop], view } = draw();
    assert.ok(grid.anyPassable(lane, prop.y) && view.anyPassable(lane, prop.y));
    assert.equal(prop.feet.some(([x]) => x === lane), false);
    const [x, , low, high, radius] = prop.targets.at(-1);
    assert.ok(Math.abs(lane - x) * T <= radius && low > 2 && high >= height);
    const { wood } = propModel(models[0].look), mesh = new Mesh(wood, new MeshBasicMaterial({ side: DoubleSide }));
    const ray = (u, h) => new Raycaster(new Vector3((u - prop.x) * T, h, 3), new Vector3(0, 0, -1));
    assert.equal(ray(lane, 1.6).intersectObject(mesh).length, 0);
    assert.ok(ray(x, height).intersectObject(mesh).length > 0);
    mesh.material.dispose();
    wood.dispose();
  }
});

test('all shop and winter variants stand on the ground with matching heights, two cut halves and a finite wreck', () => {
  for (const k of [...booths.keys(), ...windows, ...holiday]) {
    const { place, draw } = shop();
    place(k);
    const { models, props } = draw();
    assert.equal(models.length, 1, String(k));
    const { look } = models[0], model = propModel(look), { min, max } = model.wood.boundingBox;
    assert.equal(look.pose, k);
    assert.equal(min.y, 0);
    assert.ok(Math.abs(max.y - props[0].targets[0][3]) < 0.02, String(k));
    if (holiday.includes(k)) {
      assert.equal(props[0].material, k >= 176 ? 'metal' : 'plant');
      if (k < 176) assert.ok(Math.max(max.x, max.z, -min.x, -min.z) <= T);
    }
    const halves = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(halves.length, 2);
    for (const g of [model.wood, wreckOf(model, look), ...halves]) {
      assert.ok(g.attributes.position.count > 0);
      for (const key of ['position', 'normal']) assert.ok(g.attributes[key].array.every(Number.isFinite));
      g.dispose();
    }
  }
});

test('window displays use the original sheet slot and share one aligned, disposable atlas', () => {
  const base = 512, { place, draw } = shop(base);
  const panels = [[68, 232, 3, 3], [99, 107, 3, 3], [235, 235, 3, 3], [230, 230, 2, 4], [182, 182, 2, 3]];
  for (const [i, [pose]] of panels.entries()) place(pose, 1 + i * 5);
  const { pieces, models, props } = draw(), calls = new Map(), ctx = { fillRect() {} };
  const canvas = { getContext: () => ctx }, previous = globalThis.document;
  let pictures;
  try {
    globalThis.document = { createElement: () => canvas };
    pictures = portraitMaps(pieces, { draw(context, id, x, y) {
      assert.equal(context, ctx);
      calls.set(id, [x, y]);
    } });
  } finally {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  }
  const map = pictures.get('giftArt');
  assert.equal(pictures.size, 1);
  assert.equal(map.image, canvas);
  assert.equal(map.colorSpace, SRGBColorSpace);
  assert.equal(map.magFilter, NearestFilter);
  const used = new Set();
  for (const [pose, start, w, h] of panels) {
    const [x, y] = calls.get(base + start);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cell = [x + i * TS, y + j * TS];
      assert.deepEqual(calls.get(base + start + i + 8 * j), cell);
      assert.ok(!used.has(String(cell)));
      used.add(String(cell));
    }
    const model = propModel(models.find(m => m.look.pose === pose).look);
    assert.equal(model.skin, 'giftArt');
    const uv = model.wood.attributes.uv;
    const corners = new Set();
    for (let i = 0; i < uv.count; i++) {
      const u = Math.floor(uv.getX(i) * canvas.width), v = Math.floor((1 - uv.getY(i)) * canvas.height);
      if (u >= x && u < x + TS * w && v >= y && v < y + TS * h) corners.add(String([u, v]));
    }
    assert.equal(corners.size, 4);
    model.wood.dispose();
  }
  let disposed = 0;
  map.addEventListener('dispose', () => disposed++);
  const grove = plant(models, { pictures });
  try {
    for (const prop of props) {
      const parts = grove.at.get(prop.stands).parts.filter(({ seat }) => seat.material !== grove.mats.dark);
      assert.ok(parts.length && parts.every(({ seat }) => seat.material.map === map));
    }
  } finally {
    grove.dispose();
  }
  assert.equal(disposed, 1);
});

test('two orchard trees on a blank backdrop can break and rewind independently beside the hanging lamp', t => {
  const { place, draw } = shop(768, 0);
  place(134, 2); place(134, 5); place(176, 8);
  const { pieces, props, models, view } = draw();
  assert.equal(props.length, 3);
  assert.equal(view.anyPassable(8, 2), true);
  assert.equal(view.anyPassable(9, 2), false);
  assert.equal(portraitMaps(pieces, {}).size, 0);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [a, b, lamp] = props.map(p => grove.at.get(p.stands));
  const snapshot = item => item.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(16 * i, 16 * i + 16));
  const before = [a, b, lamp].map(snapshot);
  for (const part of a.parts) hidePart(part);
  assert.ok(before[0].length && snapshot(a).every(m => m.every(n => n === 0)));
  assert.deepEqual([b, lamp].map(snapshot), before.slice(1));
  for (const part of a.parts) showPart(part);
  assert.deepEqual([a, b, lamp].map(snapshot), before);
});
