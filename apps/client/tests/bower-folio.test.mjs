import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { bowerSheet } from '../src/world/bower.js';
import { LIBRARY_ART } from '../src/world/scenery-catalog.js';
import { isBridgeDeckTile } from '../src/world/bridges.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';

function fixture(sheet) {
  const w = 25, h = 13, n = w * h;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192);
  data.fill(2816, 0, n);
  flags[0] = F.STAR;
  flags[7282] = F.ALL;
  const grid = new MapGrid({ width: w, height: h, data: { data } }, {
    tileset_names: ['', '', '', '', '', '', '', sheet], flags: { data: flags },
  });
  function set(x, y, k, flag = F.ALL, lower = 2816) {
    flags[512 + k] = flag;
    data[x + y * w] = lower;
    data[2 * n + x + y * w] = 512 + k;
  }
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => y * 0.5);
    assert.deepEqual(data, before);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    return { ...view, props, models };
  }
  return { grid, set, draw };
}

function checkMeshes({ models, props }) {
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look), targets = props[i].targets;
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.003, look.style);
    assert.ok(Math.abs(Math.max(...targets.map(t => t[3])) - m.high) < 0.023, look.style);
    const cut = halve(m.wood, new Vector3(0, m.high * 0.5, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, look.style);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
}

test('the flower arch has two feet and a clear centre. Only complete drawings claim cells', () => {
  const { grid, set, draw } = fixture(bowerSheet);
  for (let x = 0; x < 5; x++) for (let y = 0; y < 3; y++)
    set(4 + x, 3 + y, 41 + x + y * 8, x && x !== 4 ? F.STAR : F.ALL);
  set(17, 6, 41);
  const view = draw();
  assert.equal(view.props.length, 1);
  const [arch] = view.props;
  assert.equal(arch.cells.length, 15);
  assert.equal(arch.base, 2.5);
  assert.deepEqual(arch.feet, [[4, 5], [8, 5]]);
  assert.ok(arch.targets.filter(t => t[0] > 4 && t[0] < 8).every(t => t[2] >= 2.64));
  assert.equal(view.grid.tile(17, 6, 2), 553);
  for (const bit of [1, 2, 4, 8]) assert.equal(grid.passage(6, 5, bit), view.grid.passage(6, 5, bit));
  checkMeshes(view);
});

test('the garden and coach sit on their supports and stone kerbs leave a continuous deck', () => {
  const { grid, set, draw } = fixture(bowerSheet);
  for (let k = 24; k <= 39; k++) set(k - 23, 1, k, 0);
  for (const [x, k, w, h] of [[1, 40, 1, 2], [3, 54, 2, 1], [5, 56, 1, 1], [6, 62, 2, 1],
    [8, 64, 2, 2], [10, 66, 2, 2], [12, 69, 3, 2], [15, 80, 2, 3], [17, 82, 2, 3]]) {
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++)
      set(x + i, 4 + j, k + i + j * 8, j === h - 1 || k === 66 || k === 64 ? F.ALL : F.STAR);
  }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++)
    set(20 + i, 5 + j, 84 + i + 8 * j, i === 1 ? 0 : F.ALL, j === 1 ? 2548 : 2816);
  const view = draw();
  assert.equal(view.props.length, 33);
  for (let y = 5; y <= 7; y++) {
    const t = grid.tile(21, y, 2);
    assert.equal(t, view.grid.tile(21, y, 2));
    assert.ok(isBridgeDeckTile(t, grid.tileset.tileset_names));
    assert.ok(view.grid.anyPassable(21, y));
  }
  checkMeshes(view);
});

test('clipped books adopt the shelf or floor under the binding while charts keep the table or aisle', () => {
  const { grid, set, draw } = fixture(LIBRARY_ART);
  set(2, 3, 15, F.STAR, 7282);
  set(2, 4, 23, F.STAR, 7282);
  set(2, 5, 31);
  set(5, 3, 43, F.STAR);
  set(5, 4, 51, F.STAR);
  set(7, 3, 66, 0);
  set(8, 3, 67, 0);
  set(9, 3, 64, 0);
  set(12, 3, 115);
  set(13, 3, 167, 0);
  const view = draw();
  assert.equal(view.props.length, 5);
  assert.equal(view.props.find(p => p.x === 2).base, 2.5);
  assert.equal(view.props.find(p => p.x === 2).cells.length, 3);
  assert.equal(view.props.find(p => p.x === 5).cells.length, 2);
  assert.equal(view.grid.tile(13, 3, 2), 679);
  for (const [a, b] of [[5, 4], [7, 3], [8, 3], [9, 3]]) {
    assert.equal(grid.anyPassable(a, b), view.grid.anyPassable(a, b));
    assert.ok(view.props.find(p => p.cells.some(([x, y]) => x === a && y === b))?.clearBelow);
  }
  checkMeshes(view);
});

test('pinned library drawings use the original painting on a bounded wall fitting', () => {
  for (const k of [10, 16, 72, 80, 90, 91, 100, 108]) {
    let faces = 0, paintings = 0;
    const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
    const t = 512 + k;
    fitWall(wallFixture(LIBRARY_ART, t), t, corners, (_, points) => {
      faces++;
      for (const [u, v, d] of points) assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1 && d >= 0 && d <= 0.24);
    }, (...c) => c, () => paintings++);
    assert.ok(faces >= 5, 'open-backed fitting on tile ' + k);
    assert.equal(paintings, 1);
  }
});
