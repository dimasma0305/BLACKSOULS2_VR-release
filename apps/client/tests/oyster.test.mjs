import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { oysterSheet, oysterPieces } from '../src/world/oyster.js';
import { oysterFixture, oysterMounts } from '../src/world/oyster-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function hall(offset = 512) {
  const w = 18, h = 12, size = w * h, data = new Uint16Array(4 * size);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = oysterSheet;
  flags[0] = F.STAR;
  for (const k of [7952, 7601, 2290]) flags[k] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, lower = 2816) {
    data[x + y * w] = lower;
    if (!k) return;
    data[x + y * w + 2 * size] = offset + k;
    flags[offset + k] = flag;
  }
  function pair(x, y, k, lower = 2816) {
    put(x, y - 1, k, k === 46 ? F.ALL : F.STAR);
    put(x, y, k + 8, F.ALL, lower);
  }
  function draw(pages) {
    const before = data.slice(), result = marketView(grid, pages), models = [], props = [];
    addMarketProps(result.pieces, models, props, () => 0, T, (x, y) => y / 2);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.deepEqual(data, before);
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { ...result, models, props };
  }
  return { grid, put, pair, draw };
}

test('statues, crystals, conches and loot in the sea rooms sit on their supports and slice as one prop', () => {
  const { grid, put, pair, draw } = hall();
  const pairs = [46, 50, 53, 86, 87, 102, 103, 118, 119, 136, 137, 177, 179, 181];
  const singles = [57, 133, 134, 135, 138, 146, 164];
  pairs.forEach((k, i) => pair(i + 1, 3, k, k === 118 ? 2290 : 2816));
  singles.forEach((k, i) => put(i + 1, 6, k));
  put(10, 6, 5, 6);
  put(11, 6, 6, 8, 7601);
  put(12, 6, 143, 0);
  put(1, 11, 118, F.STAR, 7601);
  put(14, 7, 43, F.STAR, 1536);
  put(14, 8, 51, F.ALL, 1536);
  put(14, 9, 59, F.ALL, 7601);
  const { pieces, props, models, grid: view } = draw();
  assert.equal(props.length, pairs.length + singles.length + 5);
  assert.ok(pieces.every(p => p.oyster));
  assert.deepEqual(props.find(p => p.x === 1 && p.y === 3).feet, [[1, 3], [1, 2]]);
  assert.equal(props.find(p => p.y === 11).base, 5.5);
  for (const x of [10, 11, 12]) {
    const p = props.find(p => p.x === x && p.y === 6);
    assert.ok(p.overheadOnly && p.clearBelow);
    for (const bit of [1, 2, 4, 8]) assert.equal(view.passage(x, 6, bit), grid.passage(x, 6, bit));
  }
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look), p = props[i];
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, look.style);
    assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, look.style);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
  const occupied = new Set([4 + 2 * grid.w]), extra = [];
  oysterPieces(grid, extra, occupied);
  assert.ok(!extra.some(p => p.pose === 86));
  assert.ok(!occupied.has(4 + 3 * grid.w));
});

test('portal, calendar and window fittings stay within their breakable wall faces', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (let k = 0; k < 256; k++) {
    const kind = oysterFixture(k);
    if (!kind) continue;
    const tile = k + 768;
    assert.equal(wallFixture(oysterSheet, tile), kind);
    let faces = 0, paintings = 0;
    fitWall(kind, tile, corners, (_, points, light, normal) => {
      faces++;
      assert.ok(light.concat(normal).every(Number.isFinite));
      for (const [u, v, d] of points)
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1 && d >= 0 && d <= 0.24, String(k));
    }, (...c) => c, depths => {
      assert.ok(depths.every(Number.isFinite));
      paintings++;
    });
    assert.equal(paintings, 1);
    assert.ok(faces > 0);
  }
  assert.equal(wallFixture(oysterSheet, 108), null);
  assert.equal(wallFixture(oysterSheet, 255), null);
});

test('west calendars use separate masonry courses while the portal leaves its central event open', () => {
  const { grid, put, draw } = hall(0);
  for (let j = 0; j < 3; j++) {
    put(8, 6 + j, 0, 0, 7952);
    for (let y = 6; y <= 7; y++) put(9 + j, y, 112 + j + 8 * (y - 6), F.ALL, 7952);
    for (let y = 2; y <= 3; y++) put(6 + j, y, 99 + j + 8 * (y - 2), j === 1 && y === 3 ? 0 : F.ALL, 7952);
  }
  put(15, 1, 31, F.ALL, 7952);
  put(15, 2, 39, 0, 7952);
  put(15, 3, 0, 0, 7952);
  put(3, 5, 255, 0);
  const at = (x, y) => x + y * grid.w;
  const pages = new Map([[at(7, 3), { id: 41, tile: 102 }]]);
  const { grid: view, starlight, pieces } = draw(pages);
  assert.deepEqual(pages.get(at(7, 3)), { id: 41, tile: 102 });
  assert.equal(pieces.length, 0);
  assert.equal(view.tile(7, 3, 2), 108);
  assert.equal(view.tile(3, 5, 2), 255);
  assert.ok(view.anyPassable(7, 3) && view.anyPassable(15, 2));
  assert.equal(view.tile(7, 2, 2), 100);
  assert.ok(!starlight.has(at(7, 2)));
  assert.deepEqual(starlight.get(at(15, 3)).tiles, [31, 39]);
  for (let i = 0; i < 3; i++) {
    const mount = starlight.get(at(8, 6 + i));
    assert.equal(mount.side, 'W');
    assert.deepEqual(mount.tiles, [112 + i, 120 + i]);
    assert.equal(view.tile(9 + i, 6, 2), 0);
    assert.equal(view.tile(9 + i, 7, 2), 0);
  }
});

test('clipped frames fit below a coffer, above the temple and around the lamp without claiming their art', () => {
  const { grid, put } = hall(0);
  const at = (x, y) => x + y * grid.w;
  put(2, 0, 13, F.ALL, 7952);
  put(2, 1, 21, F.ALL, 7952);
  put(2, 2, 134, F.ALL, 7601);
  put(6, 1, 27, F.ALL, 7952);
  put(6, 2, 35, F.ALL, 7952);
  grid.tileset.tileset_names[6] = 'do3';
  for (let j = 0; j < 3; j++) put(6, j + 3, 290 + j * 8, F.ALL, j === 1 ? 7601 : 7952);
  put(11, 3, 31, F.ALL, 7952);
  put(11, 4, 39, 0, 7952);
  put(11, 5, 147, F.ALL, 7952);
  put(10, 4, 0, 0, 7952);
  put(15, 4, 20, F.ALL, 7601);
  const mounts = new Map(), hidden = new Set();
  oysterMounts(grid, new Set([at(2, 2)]), hidden, mounts);
  assert.equal(hidden.size, 7);
  assert.deepEqual(mounts.get(at(2, 2)).tiles, [13, 21]);
  assert.deepEqual(mounts.get(at(6, 5)).tiles, [27, 35]);
  assert.equal(mounts.get(at(6, 5)).bottom, 2);
  assert.equal(mounts.get(at(10, 4)).side, 'W');
  assert.equal(mounts.get(at(15, 4)).side, 'top');
  for (const cell of [at(2, 2), at(6, 3), at(6, 4), at(6, 5), at(11, 5)]) assert.ok(!hidden.has(cell));
});

test('the flooded guardian breaks and rewinds without opening water or touching its neighbour', t => {
  const { grid, pair, draw } = hall(0);
  pair(4, 4, 118, 2290);
  pair(6, 4, 119, 2290);
  const { models, props, grid: view } = draw();
  const [idol, other] = props;
  assert.equal(view.tile(4, 4, 0), 2290);
  assert.ok(!view.anyPassable(4, 4) && view.anyPassable(4, 3));
  assert.ok(idol.overheadOnly && idol.clearBelow);
  assert.deepEqual(idol.supports, [[4, 4]]);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot);
  const chaos = { on: true, occupied: () => false, clearTile: () => assert.fail('water or event altered') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(idol, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(idol).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(other), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
