import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { gourdPieces, gourdSurface, gourdMargin, pumpkinSheet, shellSheet } from '../src/world/gourd.js';
import { gourdFixture } from '../src/world/gourd-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const wall = 6280, ledge = 5924, lake = 2290;

function room(sheet, offset = 256) {
  const w = 24, h = 16, n = w * h, data = new Uint16Array(4 * n);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = sheet;
  flags[0] = F.STAR;
  for (const k of [wall, ledge, lake]) flags[k] = F.ALL;
  data.fill(2816, 0, n);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, floor = 2816) {
    data[x + y * w] = floor;
    data[x + y * w + 2 * n] = offset + k;
    flags[offset + k] = flag;
  }
  function rect(x, y, k, width, height, upper = 2816) {
    for (let i = 0; i < width; i++) for (let j = 0; j < height; j++)
      put(x + i, y + j, k + i + j * 8, F.ALL, j ? 2816 : upper);
  }
  function draw(pages) {
    const before = data.slice(), view = marketView(grid, pages), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => grid.tile(x, y, 0) === ledge ? 2 : 0);
    assert.deepEqual(data, before);
    assert.ok(view.pieces.every(p => p.gourd));
    const claims = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(claims).size, claims.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { ...view, models, props };
  }
  return { grid, put, rect, draw };
}

function checkCuts({ props, models }) {
  for (const [i, { look, id }] of models.entries()) {
    const m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, id);
    assert.ok(Math.abs(Math.max(...props[i].targets.map(t => t[3])) - m.high) < 0.02, id);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, id);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), id);
      g.dispose();
    }
  }
}

test('pumpkin room separates seats from stands, spans both bed sizes and cuts the cooking pot as one', () => {
  const { grid, put, rect, draw } = room(pumpkinSheet);
  rect(1, 1, 5, 1, 2, wall);
  rect(3, 1, 92, 2, 2, wall);
  rect(6, 1, 149, 3, 2, wall);
  rect(10, 1, 60, 1, 2, wall);
  rect(12, 1, 182, 2, 2, wall);
  rect(15, 1, 166, 2, 2, lake);
  rect(1, 4, 8, 1, 3);
  put(1, 4, 8, F.STAR);
  rect(3, 4, 32, 2, 1);
  rect(3, 5, 42, 2, 2);
  rect(6, 4, 152, 3, 3);
  rect(10, 4, 88, 3, 1);
  rect(10, 6, 69, 3, 1);
  put(14, 4, 91, 0);
  put(15, 4, 35, 0);
  put(16, 4, 37);
  put(17, 4, 181);
  rect(1, 9, 171, 2, 3, lake);
  rect(4, 9, 195, 2, 3, lake);
  for (const [i, k] of [23, 38, 54, 106].entries()) {
    put(8 + i, 9, k, F.STAR);
    put(8 + i, 10, k + 8);
  }
  put(13, 10, 105);
  const result = draw(), { props } = result;
  assert.equal(props.length, 22);
  assert.equal(props.filter(p => p.seatHeight === 0.59).length, 2);
  assert.equal(props.filter(p => p.seatHeight === 0.32).length, 1);
  assert.equal(props.find(p => p.cells.length === 9).feet.length, 9);
  assert.equal(props.filter(p => p.cells.length === 6 && p.feet.length === 3 && p.targets.length === 2).length, 2);
  checkCuts(result);
  const occupied = new Set([7 + 5 * grid.w]), pieces = [];
  gourdPieces(grid, pieces, occupied);
  assert.ok(!pieces.some(p => p.style === 'gourdPot'));
  assert.ok(!occupied.has(8 + 6 * grid.w));
});

test('stair trim follows the walking lane, leaving the tread and welcome mat on the floor', () => {
  const { grid, put, draw } = room(pumpkinSheet, 0);
  for (const [i, start] of [224, 232, 240].entries()) {
    put(5, 6 + i, start, F.ALL, ledge);
    put(9, 6 + i, start + 4, F.ALL, ledge);
    for (let j = 1; j <= 3; j++) put(5 + j, 6 + i, start + j, 0);
  }
  put(6, 10, 163, 0);
  put(7, 10, 164, 0);
  put(10, 10, 233, 0);
  const result = draw(), { props, grid: view } = result;
  assert.equal(props.length, 6);
  assert.ok(props.every(p => p.base === 0 && p.x > 5.5 && p.x < 8.5 && p.overheadOnly));
  for (let y = 6; y <= 8; y++) for (let x = 6; x <= 8; x++) {
    assert.equal(gourdSurface(view, x, y, view.tile(x, y, 2)), 'stair tread');
    assert.ok(view.anyPassable(x, y));
    for (const bit of [1, 2, 4, 8]) assert.equal(view.passage(x, y, bit), grid.passage(x, y, bit));
  }
  assert.equal(gourdSurface(view, 10, 10, 233), false);
  assert.equal(gourdSurface(view, 7, 10, 164), 'braided mat');
  checkCuts(result);
});

test('cave arches leave the scripted centre open and ignore an incomplete arch', () => {
  const { grid, put, draw } = room(shellSheet, 512);
  const rows = [[139, 137, 137, 131], [144, 145, 145, 146], [152, null, null, 154], [160, null, null, 162]];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++)
    if (rows[j][i] != null) put(2 + i, 2 + j, rows[j][i]);
  put(3, 4, 153, 0);
  put(3, 5, 161, 0);
  put(7, 2, 136);
  put(7, 3, 144);
  put(7, 8, 147, 0);
  const pages = new Map([[3 + 5 * grid.w, { id: 81, tile: 24 }]]);
  const result = draw(pages), { grid: view, props } = result;
  assert.equal(props.length, 1);
  const [arch] = props;
  assert.deepEqual(arch.supports, [[2, 5], [5, 5]]);
  assert.deepEqual(arch.targets.map(t => t[2]), [0, 0, 2.83, 2.83]);
  assert.equal(arch.cells.length, 12);
  assert.ok(view.anyPassable(3, 5));
  assert.equal(gourdMargin(view, 3, 5, view.tile(3, 5, 2)), 'transparent sea passage');
  assert.equal(gourdSurface(view, 7, 8, view.tile(7, 8, 2)), 'pale stone paving');
  assert.equal(view.tile(7, 2, 2), 512 + 136);
  assert.deepEqual(pages.get(3 + 5 * grid.w), { id: 81, tile: 24 });
  checkCuts(result);
});

test('painted wall courses stay attached to the breakable wall on both sheets', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const sheet of [shellSheet, pumpkinSheet]) for (let k = 1; k < 256; k++) {
    const kind = gourdFixture(sheet, k);
    if (!kind) continue;
    assert.equal(wallFixture(sheet, 256 + k), kind);
    let faces = 0, originals = 0;
    fitWall(kind, 256 + k, corners, (_, points, light, normal) => {
      faces++;
      assert.ok(light.concat(normal).every(Number.isFinite));
      for (const [u, v, d] of points)
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1 && d >= 0 && d <= 0.24, String(k));
    }, (...c) => c, depths => {
      assert.ok(depths.every(Number.isFinite));
      originals++;
    });
    assert.equal(originals, 1);
    assert.ok(faces);
  }
});

test('a reef breaks and rewinds without taking the shore, flasks or adjacent rock with it', t => {
  const { grid, put, rect, draw } = room(shellSheet, 768);
  for (const [i, k] of [80, 82, 96, 104, 106, 107, 108, 109, 110, 111].entries()) put(i + 1, 3, k, 0);
  rect(12, 3, 86, 1, 2);
  put(15, 3, 122, 0, ledge);
  const result = draw(), { props, models } = result;
  assert.equal(props.length, 12);
  checkCuts(result);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(16 * i, 16 * (i + 1)));
  const before = props.map(snapshot);
  const chaos = { on: true, occupied: () => false, clearTile: () => assert.fail('shore altered') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(props.slice(1).map(snapshot), before.slice(1));
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
