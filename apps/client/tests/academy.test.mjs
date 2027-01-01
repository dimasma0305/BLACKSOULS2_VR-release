import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { academyPieces, academyMargin } from '../src/world/academy.js';
import { academyFixture } from '../src/world/academy-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { halve } from '../src/world/halve.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { plant } from '../src/world/trees.js';
import { Breakables } from '../src/combat/breakables.js';
import { G } from '../src/core/globals.js';

const dome = 'オックス・ウォード', gate = 'オックス・ウォード (2)', quad = 'オックス・ウォード (3)';
const books = '本棚', roof = 'ラドウィッジ下層';
const wall = 6328, cap = 4592;
function site(sheet, base = 512) {
  const w = 22, h = 18, n = w * h, data = new Uint16Array(4 * n);
  data.fill(3296, 0, n);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + base / 256] = sheet;
  flags[0] = F.STAR;
  flags[wall] = flags[cap] = F.ALL;
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, under = 3296) {
    data[x + y * w] = under;
    if (k == null) return;
    data[2 * n + x + y * w] = k + base;
    flags[k + base] = flag;
  }
  function draw(events) {
    const before = data.slice(), result = marketView(grid, events), models = [], props = [];
    assert.deepEqual(data, before);
    assert.ok(result.pieces.every(p => p.academy));
    addMarketProps(result.pieces, models, props, () => 0, T, (x, y) => grid.tile(x, y, 2) === 27 ? 6 : 0);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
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
    return { ...result, props, models };
  }
  return { grid, put, draw };
}

test('a sparse rotunda keeps the corners, rear wall and edge strikes independent', () => {
  const { grid, put, draw } = site(dome);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 9; i++) {
    if (i === 8 && (!j || j >= 10) || j === 10 && !i || j === 11 && ![1, 2, 6, 7].includes(i)) continue;
    const open = j >= 10 && (i <= 2 || i >= 6);
    put(3 + i, 2 + j, j * 8 + i + (i === 8 ? 120 : 0), open ? 0 : F.ALL, j < 5 ? wall : 3296);
  }
  const { props, grid: view } = draw();
  assert.equal(props.length, 1);
  const [drum] = props;
  assert.equal(drum.cells.length, 100);
  assert.ok(drum.feet.every(([x, y]) => y >= 7 && !grid.anyPassable(x, y)));
  assert.ok(view.anyPassable(4, 13) && !view.anyPassable(5, 4));
  assert.ok(drum.targets.some(([a, b]) => Math.hypot(7 - a, 12 - b) < 0.7));
  const pieces = [], occupied = new Set([4 + 8 * grid.w]);
  academyPieces(grid, pieces, occupied);
  assert.equal(pieces.length, 0);
  assert.equal(occupied.size, 1);
});

test('gate and fence attach to separate damage owners and leave the painted upper rows clear', () => {
  const { put, draw } = site(gate, 0);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 7; i++)
    put(i + 3, j + 1, 193 + i + j * 8, j < 7 ? F.STAR : F.ALL);
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 2; i++) put(12 + i, 4 + j, 3 + i + j * 8, j < 3 ? F.STAR : F.ALL);
    if (j) put(11, 4 + j, j * 8 + 1, j < 3 ? F.STAR : F.ALL);
  }
  const { props, grid } = draw();
  assert.equal(props.length, 3);
  const raised = props.find(p => p.w === 2);
  assert.deepEqual(raised.supports, [[12, 7], [13, 7]]);
  assert.equal(raised.base, 6);
  assert.ok(raised.overheadOnly && raised.clearBelow);
  assert.equal(grid.tile(12, 7, 2), 27);
  assert.equal(props.find(p => p.w === 7).feet.length, 7);
  assert.ok(grid.anyPassable(5, 7));
});

test('the open stone arch leaves both walking and low attacks clear of the keystone', () => {
  const { put, draw } = site(quad);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) {
    put(1 + i, j + 1, 171 + i + j * 8, j < 5 ? F.STAR : i === 0 || i === 4 ? F.ALL : 0);
    put(9 + i, j + 1, [131, 139, 147, 163, 72, 80][j] + i, j < 2 ? F.STAR : F.ALL);
  }
  for (let j = 0; j < 5; j++) put(15, j + 1, 133 + j * 8, j < 2 ? F.STAR : F.ALL);
  put(8, 9, 189, 0);
  const { grid, props } = draw();
  assert.equal(props.length, 3);
  const arch = props.find(p => p.x === 3);
  assert.deepEqual(arch.feet, [[1, 6], [5, 6]]);
  assert.ok(arch.targets.filter(([x]) => x > 1 && x < 5).every(t => t[2] >= 4));
  assert.ok(grid.anyPassable(3, 6) && academyMargin(grid, 8, 9, 701));
});

test('dormers continue the roof only under the complete drawing and preserve adjacent empty space', () => {
  const { put, grid, draw } = site(roof);
  for (let i = 0; i < 3; i++) {
    put(1 + i, 3, null, F.ALL, cap);
    put(1 + i, 4, 96 + i, F.ALL, 0);
    put(1 + i, 5, 104 + i, F.ALL, 0);
  }
  put(4, 5, null, F.ALL, 0);
  put(6, 5, 96, F.ALL, 0);
  put(7, 5, 133, 0, wall);
  const { grid: view, props } = draw();
  assert.equal(props.length, 1);
  assert.ok(props[0].overheadOnly);
  for (const [x, y] of props[0].feet) {
    assert.equal(view.tile(x, y, 0), cap);
    assert.equal(grid.tile(x, y, 0), 0);
    assert.equal(view.anyPassable(x, y), grid.anyPassable(x, y));
  }
  assert.equal(view.tile(4, 5, 0), 0);
  assert.equal(view.tile(6, 5, 2), 608);
  assert.ok(academyMargin(grid, 7, 5, 645));
});

test('event bookcases break and rewind without changing a scripted page, a neighbouring shelf or a later page', t => {
  const { grid, put, draw } = site(books);
  put(3, 3, 16, F.ALL, wall);
  put(4, 3, 4, F.ALL, wall);
  put(4, 4, 12);
  put(5, 3, 16);
  put(6, 3, 16);
  put(8, 3, 38);
  put(8, 4, 46);
  put(8, 5, 54);
  put(12, 4, 23);
  const key = 3 + 4 * grid.w;
  const events = new Map([[key, { id: 14, tile: 536, pageIndex: 1 }], [key + 2, { id: 17, tile: 524 }]]);
  const { grid: view, props, models, overlays } = draw(events);
  const [shelf] = props;
  assert.equal(props.length, 4);
  assert.deepEqual(overlays, [events.get(key)]);
  assert.deepEqual(shelf.feet, [[3, 4]]);
  assert.equal(view.tile(5, 3, 2), 528);
  assert.equal(view.tile(6, 3, 2), 528);
  assert.equal(shelf.eventTiles[0].pageIndex, 1);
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
  const page = {}, event = { id: 14, tileId: 536, event: { pages: [{}, page] }, page };
  const chaos = {
    on: true, occupied: () => false, events: () => [event], sealed: () => false, inert: () => false,
    clearTile: () => assert.fail('scripted tile cleared'), strike: () => assert.fail('scripted page fired'),
  };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(shelf, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(shelf).every(m => !m.some(Boolean)));
  assert.deepEqual(props.slice(1).map(snapshot), before.slice(1));
  world.restore(0);
  assert.deepEqual(props.map(snapshot), before);
  assert.equal(event.page, page);
  const later = draw(new Map([[key, { id: 14, tile: 520, pageIndex: 2 }]]));
  assert.notEqual(later.props[0].eventKey, shelf.eventKey);
});
test('college masonry and inn signs retain their painted wall faces', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const sheet of [quad, roof]) for (let k = 1; k < 256; k++) {
    const kind = academyFixture(sheet, k);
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
