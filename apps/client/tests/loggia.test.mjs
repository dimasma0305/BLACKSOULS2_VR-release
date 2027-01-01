import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { loggiaPieces } from '../src/world/loggia.js';
import { addMarketProps, marketView } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function place(base = 768, sheet = '地中海Tile_E') {
  const width = 24, height = 16, size = width * height;
  const data = new Uint16Array(size * 4), flags = new Uint16Array(8192), names = Array(9).fill('');
  names[5 + base / 256] = sheet;
  flags[0] = F.STAR;
  flags[2080] = flags[2176] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const put = (x, y, k, flag = F.STAR, bed = 2816, overlay = 0) => {
    const i = y * width + x;
    data[i] = bed;
    data[i + size] = overlay;
    data[i + size * 2] = base + k;
    flags[base + k] = flag;
  };
  const draw = (level = () => 2) => {
    const before = data.slice(), { grid: view, pieces, boards } = marketView(grid);
    const props = [], models = [];
    addMarketProps(pieces, models, props, level, T, level);
    assert.deepEqual(data, before);
    for (const p of props) for (const [x, y] of p.cells) {
      assert.equal(view.tile(x, y, 2), 0);
      assert.equal(view.anyPassable(x, y), grid.anyPassable(x, y));
    }
    return { view, pieces, props, models, boards };
  };
  function row(y, keys, flag = F.STAR, bed = 2816) {
    keys.forEach((k, x) => { if (k) put(x + 1, y, k, flag, bed); });
  }
  return { grid, put, row, draw };
}

function checkModel(look) {
  const model = propModel(look);
  const parts = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
  assert.equal(parts?.length, 2);
  for (const g of [model.wood, wreckOf(model, look), ...parts]) {
    assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
    g.dispose();
  }
}

function belfry(row) {
  row(0, [0, 0, 0, 22, 23, 48]);
  row(1, [0, 0, 29, 30, 31, 56, 57]);
  row(2, [0, 36, 37, 38, 39, 64, 65, 66]);
  row(3, [0, 44, 45, 46, 0, 72, 73, 74]);
  row(4, [0, 0, 53, 0, 0, 0, 81]);
  row(5, [59, 60, 61, 62, 63, 88, 89, 90, 91]);
  row(6, [67, 68, 69, 70, 71, 96, 97, 98, 99]);
  row(7, [75, 76, 77, 78, 79, 104, 105, 106, 107]);
  row(8, [83, 84, 0, 86, 87, 112, 0, 114, 115, 116]);
  row(9, [85, 0, 0, 0, 95, 0, 0, 0, 113]);
  row(10, [55, 0, 0, 0, 113, 0, 0, 0, 113]);
  row(11, [93, 0, 0, 0, 121, 0, 0, 0, 121], F.ALL);
}

test('one belfry owns its hooks and stonework without new feet under the bells', t => {
  const { row, put, draw } = place(512);
  belfry(row);
  put(0, 8, 82);
  const { models, props } = draw();
  assert.equal(props.length, 1);
  const [p] = props;
  assert.equal(p.cells.length, 68);
  assert.deepEqual(p.feet, [[1, 11], [5, 11], [9, 11]]);
  assert.equal(p.material, 'stone');
  assert.deepEqual(p.carillon.map(h => h.slice(0, 2)), [[5, 5], [3, 10], [7, 10], [8, 5]]);
  for (const x of [2, 3, 4, 6, 7, 8]) {
    const overhead = p.targets.filter(a => a[0] === x);
    assert.ok(overhead.length && overhead.every(a => a[2] > 2));
  }
  checkModel(models[0].look);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const { parts } = grove.at.get(p.stands);
  const snap = () => parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(16 * i, 16 * i + 16));
  const before = snap();
  assert.ok(parts.length);
  for (const part of parts) hidePart(part);
  assert.ok(snap().every(m => m.every(n => n === 0)));
  for (const part of parts) showPart(part);
  assert.deepEqual(snap(), before);
});

test('incomplete, occupied, changed and unrelated drawings keep their original tiles', () => {
  for (const variant of ['edge', 'occupied', 'bed', 'partial', 'sheet']) {
    const { row, put, grid } = place(768, variant === 'sheet' ? 'other' : undefined);
    belfry(row);
    if (variant !== 'edge') put(0, 8, 82);
    if (variant === 'bed') put(7, 11, 9, F.ALL);
    if (variant === 'partial') put(3, 2, 11);
    const pieces = [], occupied = new Set(variant === 'occupied' ? [1 + grid.w * 11] : []);
    loggiaPieces(grid, pieces, occupied, new Map());
    assert.deepEqual(pieces, []);
    assert.equal(occupied.size, variant === 'occupied' ? 1 : 0);
  }
});

test('the gallery and gate have independent piers, open passages and cuttable arches', () => {
  const { row, draw } = place();
  row(0, [79, 76, 77, 78, 79, 104, 105, 106, 79]);
  row(1, [83, 84, 0, 86, 87, 112, 0, 114, 115]);
  row(2, [95, 0, 0, 0, 95, 0, 0, 0, 95]);
  row(3, [103, 0, 0, 0, 103, 0, 0, 0, 103], F.ALL);
  row(5, [0, 211, 212, 213]);
  row(6, [218, 219, 220, 221, 222]);
  row(7, [226, 227, 228, 229, 230, 231]);
  row(8, [234, 235, 0, 237, 238, 239]);
  row(9, [242, 0, 0, 0, 246]);
  row(10, [250, 0, 0, 0, 254], F.ALL);
  const { models, props } = draw();
  assert.deepEqual(props.map(p => p.feet.length), [3, 2]);
  assert.notEqual(props[0].damageKey, props[1].damageKey);
  for (const [i, p] of props.entries()) {
    assert.equal(p.targets.filter(target => target[2] === 0).length, p.feet.length);
    checkModel(models[i].look);
  }
});

test('quay arch follows a terrace drop without damming the two channels or stealing a detached cap', () => {
  const { row, draw, put } = place();
  row(0, [0, 0, 0, 0, 21, 22, 23, 48, 49]);
  row(1, [0, 0, 0, 0, 29, 30, 31, 56, 57]);
  row(2, [48, 49, 50, 0, 37, 38, 39, 64, 65]);
  row(3, [56, 57, 58, 0, 45, 46, 47, 72, 73]);
  row(4, [64, 65, 66, 0, 53, 0, 0, 80, 81]);
  for (const y of [5, 6]) row(y, [y === 5 ? 72 : 80, y === 5 ? 73 : 81, 0, 0, 53, 0, 0, 80, 81]);
  row(7, [88, 89, 90, 59, 115, 0, 88, 88, 89, 90, 88]);
  row(8, [96, 97, 98, 0, 123, 0, 96, 96, 96, 98, 96], F.STAR, 0);
  put(14, 8, 96, F.STAR, 0);
  const { props, view, models } = draw(x => x < 8 ? 3 : 0);
  assert.deepEqual(props.map(p => p.cells.length), [57, 2, 2]);
  assert.ok(view.tile(14, 8, 2));
  assert.deepEqual(props.map(p => p.base), [3, 0, 0]);
  assert.deepEqual(props[0].targets.filter(a => a[2] < 0).map(a => a[0]), [8, 9]);
  assert.deepEqual(props[0].targets.filter(a => a[2] > 0).map(a => a[0]), [4, 6]);
  for (const { look } of models) checkModel(look);
});

test('the jetty keeps its landing open and separates both railings from the crossing floor', () => {
  const { row, put, draw, grid } = place();
  row(1, [24, 25, 26], 0, 2080);
  row(2, [32, 33, 34], F.ALL, 2080);
  put(2, 2, 33, 0, 2080);
  for (let j = 0; j < 3; j++) put(9, j + 2, 129 + j * 8, j === 1 ? 0 : F.ALL, 2080, 2176);
  const { view, boards, props, models } = draw();
  for (const [x, y] of [[1, 1], [2, 1], [3, 1], [2, 2], [9, 3]]) {
    assert.equal(boards.get(x + y * grid.w), 8);
    assert.ok(view.tile(x, y, 2) && view.anyPassable(x, y));
  }
  const rails = props.filter(p => p.stands.startsWith('jetty:'));
  assert.equal(rails.length, 2);
  for (const p of rails) {
    assert.deepEqual(p.supports, [[9, 3]]);
    assert.ok(p.targets.every(([, z, , , r]) => Math.abs(z - 3) * T - r > T / 2));
    checkModel(models.find(m => m.standKey === p.stands).look);
  }
});
