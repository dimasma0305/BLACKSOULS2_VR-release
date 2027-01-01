import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { courtSheet, courtPieces, courtSurface } from '../src/world/royal-court.js';
import { portraitMaps } from '../src/world/interior-models.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function hall(base = 768) {
  const width = 12, height = 10, area = width * height;
  const data = new Uint16Array(area * 4), flags = new Uint16Array(8192);
  const names = Array(9).fill('');
  names[5 + base / 256] = courtSheet;
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  data.fill(2912, 0, area);
  flags[0] = F.STAR;
  flags[8104] = F.ALL;
  flags[3940] = F.COUNTER;
  const wall = (x, y) => { data[x + y * width] = 8104; };
  const put = (x, y, first, w = 1, rows = 1, backing = false, flag = F.ALL) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) {
      const tile = base + first + j * 8 + i;
      if (backing) wall(x + i, y + j);
      data[2 * area + x + i + (y + j) * width] = tile;
      flags[tile] = flag;
    }
  };
  const surface = (x, y) => courtSurface(grid, x, y, grid.tile(x, y, 2));
  const build = () => {
    const view = marketView(grid), props = [], models = [];
    addMarketProps(view.pieces, models, props, () => 1, T, () => 2);
    return { view, props, models };
  };
  return { grid, put, wall, surface, build, area };
}

test('paired royal stairs and the inset threshold stay underfoot without claiming unrelated tiles', () => {
  const { grid, put, surface } = hall();
  for (const [i, k] of [176, 192, 192, 184, 192, 200, 208].entries()) {
    put(2, i, k, 2, 1, i > 0, 0);
    for (const x of [2, 3]) {
      assert.equal(surface(x, i), 'stair tread');
      assert.ok(grid.anyPassable(x, i));
    }
  }
  put(6, 1, 77, 3, 2, false, 0);
  assert.equal(surface(8, 2), 'dark threshold');
  put(7, 1, 100);
  assert.equal(surface(8, 2), false);
  put(6, 4, 216, 1, 1, false, 0);
  assert.equal(surface(6, 4), false);
  put(6, 5, 216, 1, 1, false, 0);
  assert.equal(surface(6, 4), 'stair tread');
  grid.tileset.tileset_names[8] = 'Other';
  assert.equal(surface(3, 6), false);
});

test('guardians share one plinth per figure and leave the wall, gate approach and projected lanes alone', () => {
  const { grid, put, build } = hall();
  put(1, 1, 93, 1, 2, true);
  put(1, 3, 109);
  put(3, 1, 94, 2, 2, false, F.STAR);
  put(3, 3, 110, 2);
  put(6, 1, 45, 3, 3);
  put(6, 4, 69, 3, 1, false, 0);
  const before = grid.data.slice(), { props, view } = build();
  assert.deepEqual(grid.data, before);
  assert.deepEqual(view.pieces.map(p => p.pose), [93, 94, 95, 45]);
  assert.equal(view.grid.anyPassable(1, 2), false);
  assert.ok(view.grid.anyPassable(3, 2) && view.grid.anyPassable(4, 2) && view.grid.anyPassable(7, 4));
  assert.ok(props.slice(0, 3).every(p => p.material === 'metal' && p.cells.length === 3 && p.feet.length === 1));
  assert.deepEqual(props.at(-1).feet, [[6, 3], [7, 3], [8, 3]]);
  const pieces = [], occupied = new Set([7 + grid.w * 2]);
  courtPieces(grid, pieces, occupied);
  assert.equal(pieces.length, 3);
  assert.equal(occupied.size, 10);
});

test('table candles and the drinks tray follow their own supports without a second table or wall opening', () => {
  const { grid, put, wall, area, build } = hall(256);
  put(3, 1, 188, 1, 2);
  put(3, 3, 204, 1, 1, false, F.STAR);
  assert.equal(build().props.length, 0);
  grid.data[area + grid.w * 2 + 3] = 3940;
  put(5, 1, 224, 3, 1, false, F.STAR);
  put(5, 2, 232, 3);
  put(8, 1, 214, 1, 2);
  wall(8, 1);
  const { props, view } = build();
  assert.deepEqual(view.pieces.map(p => p.style), ['courtCandelabrum', 'courtSofa', 'courtStand']);
  assert.equal(props[0].base, 2);
  assert.deepEqual(props[0].supports, [[3, 2]]);
  assert.ok(view.grid.isTableTop(3, 2));
  assert.equal(props[1].seatHeight, 0.58);
  assert.deepEqual(props[1].feet, [[5, 2], [6, 2], [7, 2]]);
  assert.equal(view.grid.anyPassable(8, 1), false);
  assert.equal(view.grid.tile(8, 1, 0), 8104);
});

test('multiple gallery levels use the original sheet once and share the exposed wall without merging damage keys', t => {
  const { grid, put, wall, build } = hall(512);
  put(1, 1, 128, 2, 3, true);
  put(1, 4, 157, 1, 1, true);
  put(2, 4, 157, 1, 1, true);
  put(5, 2, 207, 1, 1, true, 0);
  put(5, 3, 207, 1, 1, true, 0);
  wall(5, 4);
  const { view, models, props } = build();
  assert.deepEqual(view.pieces.map(p => p.pose), [384, 385, 207, 207]);
  assert.equal(new Set(props.map(p => p.damageKey)).size, 4);
  assert.deepEqual(props.slice(2).map(p => p.supports), [[[5, 4]], [[5, 4]]]);
  assert.ok(models[2].y > models[3].y + 1.13);
  assert.ok(models.every(m => m.z === 5 * T));
  assert.equal(view.grid.tile(1, 4, 0), grid.tile(1, 4, 0));
  const calls = [], ctx = { fillRect() {} }, canvas = { getContext: () => ctx };
  const previous = globalThis.document;
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  globalThis.document = { createElement: () => canvas };
  const images = portraitMaps(view.pieces, { draw: (context, id) => calls.push(id) });
  assert.equal(images.size, 1);
  assert.equal(calls.length, 27);
  assert.ok(calls.includes(512 + 157) && calls.includes(512 + 207));
  images.get('courtArt').dispose();
});

test('every court model is bounded by its drawing and produces finite break geometry', () => {
  const shapes = [
    ['courtGuardian', [93, 94, 95], 1, 2.86], ['courtGate', [45], 3, 4.36], ['courtRack', [82, 98], 2, 2.04],
    ['courtPanel', [128, 129, 130, 131, 132, 133, 384, 385], 1, 4.34], ['courtPanel', [144, 145], 1, 2.17],
    ['courtPortrait', [205, 206, 207], 1, 1.13], ['courtClock', [247], 1, 2.75], ['courtSword', [123], 1, 0.54],
    ['courtCandelabrum', [188], 1, 1.46], ['courtTorch', [35], 1, 1.22], ['courtCrest', [191], 1, 0.88],
    ['courtHart', [231], 1, 1.58], ['courtDrape', [190], 1, 2.82], ['courtWindow', [189], 1, 2.43],
    ['courtSofa', [224], 3, 1.53], ['courtStand', [212], 1, 1.34], ['courtStand', [214], 1, 1.45],
  ];
  for (const [style, poses, w, high] of shapes) for (const pose of poses) {
    const models = [], props = [];
    addMarketProps([{ style, pose, w, depth: 1, model: 'scenery', x: 2, y: 3, feet: [[2, 3]] }], models, props, () => 0, T);
    const { look } = models[0], model = propModel(look);
    model.wood.computeBoundingBox();
    const { min, max } = model.wood.boundingBox;
    assert.ok(Math.abs(min.y) < 0.002 && Math.abs(max.y - high) < 0.002, style);
    assert.ok(min.x >= -look.wide && max.x <= look.wide && min.z >= -look.deep && max.z <= look.deep, style);
    for (const geometry of [model.wood, wreckOf(model, look)]) {
      const points = geometry.attributes.position;
      assert.ok(points.count && points.array.every(Number.isFinite), style);
      geometry.dispose();
    }
  }
});

test('a row of clocks can lose and restore a single case independently of its neighbours', t => {
  const { put, wall, build } = hall();
  for (let x = 2; x <= 4; x++) {
    put(x, 1, 247, 1, 2, true, 0);
    wall(x, 3);
  }
  const { models, props } = build(), grove = plant(models);
  t.after(() => grove.dispose());
  const row = props.map(p => grove.at.get(p.stands));
  const matrices = obj => obj.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = row.map(matrices);
  assert.ok(before.length === 3 && before.every(a => a.length));
  for (const part of row[1].parts) hidePart(part);
  assert.ok(matrices(row[1]).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(row[0]), before[0]);
  assert.deepEqual(matrices(row[2]), before[2]);
  for (const part of row[1].parts) showPart(part);
  assert.deepEqual(row.map(matrices), before);
});
