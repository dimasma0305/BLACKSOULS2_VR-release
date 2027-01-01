import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { azureSheet, azureSurface, azurePieces } from '../src/world/azure.js';
import { azureModels } from '../src/world/azure-models.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function room(base = 0) {
  const w = 20, h = 16, n = w * h, data = new Uint16Array(n * 4);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + base / 256] = azureSheet;
  flags[0] = F.STAR;
  flags[6376] = F.ALL;
  flags[3579] = F.ALL | F.COUNTER;
  flags[6676] = 8;
  data.fill(2816, 0, n);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, floor = 2816, counter = 0) {
    const i = x + y * w;
    data[i] = floor;
    data[i + n] = counter;
    data[i + 2 * n] = base + k;
    flags[base + k] = flag;
  }
  function draw(events) {
    const before = data.slice(), { grid: view, pieces } = marketView(grid, events), models = [], props = [];
    addMarketProps(pieces, models, props, () => 0, T, (x, y) => grid.tile(x, y, 1) ? 0.5 : 0);
    assert.deepEqual(data, before);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { view, pieces, props, models };
  }
  return { grid, put, draw, data };
}

function geometry({ props, models }) {
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look), p = props[i];
    const name = look.style + '/' + look.pose;
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.0011, name);
    if (p.targets) assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.003, name);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, name);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), name);
      g.dispose();
    }
  }
}

test('kitchen and terrace furniture claim full drawings and sit on their real bases', () => {
  const { grid, put, draw } = room(768);
  for (let i = 0; i < 4; i++) {
    put(1 + i, 3, 185 + i, F.ALL, 6376);
    put(1 + i, 4, 193 + i);
  }
  put(5, 2, 156, F.STAR, 6376);
  put(5, 3, 138, F.ALL, 6376);
  put(5, 4, 146);
  put(6, 3, 141, F.STAR, 6376);
  put(6, 4, 149);
  put(7, 3, 77, F.STAR, 6376);
  put(7, 4, 80);
  put(8, 4, 22);
  for (const [i, k] of [128, 136, 144, 152].entries()) put(1, 5 + i, k, i ? F.ALL : F.STAR);
  for (const [i, k] of [157, 165, 173].entries()) put(10, 2 + i, k, i ? F.ALL : F.STAR, i ? 2816 : 0);
  for (const [i, k] of [7, 14, 55, 69, 133, 180].entries()) put(i + 4, 7, k, F.ALL, 2816, 3579);
  for (const [i, k] of [62, 70].entries()) put(i + 4, 8, k);
  for (let i = 0; i < 2; i++) {
    put(14 + i, 10, 48 + i);
    put(14 + i, 11, 56 + i, 0);
  }
  const events = new Map([[4 * grid.w + 5, { id: 8, tile: 15 }]]);
  const result = draw(events), { props, view, models } = result;
  const at = (x, y) => props.find(p => p.feet.some(([a, b]) => a === x && b === y));
  for (const style in azureModels) assert.ok(models.some(m => m.look.style === style), style);
  assert.equal(at(1, 4).material, 'metal');
  assert.equal(at(4, 4).material, 'metal');
  assert.equal(at(6, 4).material, 'clay');
  assert.equal(at(6, 4).cells.length, 2);
  assert.deepEqual(at(1, 7).feet, [[1, 8], [1, 7], [1, 6]]);
  assert.deepEqual(at(10, 4).feet, [[10, 4], [10, 3]]);
  assert.equal(view.tile(10, 2, 0), 0);
  assert.deepEqual(events.get(4 * grid.w + 5), { id: 8, tile: 15 });
  assert.equal(view.tile(5, 3, 0), 6376);
  assert.ok(!view.anyPassable(5, 3) && view.anyPassable(5, 4) && !grid.anyPassable(5, 4));
  for (let x = 4; x < 10; x++) {
    assert.equal(view.tile(x, 7, 1), 3579);
    assert.ok(at(x, 7).overheadOnly && at(x, 7).clearBelow);
    assert.equal(at(x, 7).base, 0.5);
  }
  assert.equal(at(4, 8).base, 0);
  assert.equal(at(14, 10).cells.length, 4);
  assert.ok(view.anyPassable(14, 11) && !grid.anyPassable(14, 10));
  geometry(result);
  const split = [];
  azurePieces(grid, split, new Set([grid.w * 3 + 5]));
  assert.ok(!split.some(p => p.pose === 146));
});

test('floral rugs and light stay flat, cutaways and table shadows leave aisles open', () => {
  const { grid, put, draw, data } = room();
  for (let i = 0; i < 3; i++) {
    put(3 + i, 2, 50 + i, F.ALL, 2720);
    put(3 + i, 3, 58 + i, F.ALL, 2720);
    put(3 + i, 4, 66 + i, 0, 2720);
  }
  for (const [i, k] of [79, 33, 154, 155, 157, 158].entries()) {
    put(2 + i, 12, k, F.STAR);
    data[13 * grid.w + 2 + i] = 6676;
  }
  put(3, 6, 197, 0);
  put(4, 6, 11, F.STAR);
  const result = draw(), { view, props } = result;
  assert.equal(azureSurface(grid, 3, 6, 197), 'woven rug');
  assert.equal(azureSurface(grid, 4, 6, 11), 'window light');
  assert.equal(azureSurface(grid, 4, 6, 11 + 256), null);
  assert.equal(view.tile(3, 6, 2), 197);
  assert.equal(view.tile(4, 6, 2), 11);
  const table = props.find(p => p.w === 3);
  assert.equal(table.cells.length, 9);
  assert.equal(table.feet.length, 6);
  for (let x = 3; x <= 5; x++) assert.ok(view.anyPassable(x, 4) && !view.tile(x, 4, 2));
  for (const p of props.filter(p => p !== table)) {
    assert.ok(p.overheadOnly && p.clearBelow && view.anyPassable(p.x, 12));
    assert.equal(p.targets[0][1], p.y);
  }
  geometry(result);
});

test('blue shutters, shelves and pan racks keep their original painting and wall owner', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const k of [1, 2, 4, 5, 9, 10, 12, 13, 53, 54, 55, 61, 62, 70, 71, 176, 177, 178, 179]) {
    const tile = 512 + k, kind = wallFixture(azureSheet, tile);
    assert.ok(kind);
    let faces = 0, art = 0;
    fitWall(kind, tile, corners, (mat, vs, lights, normal) => {
      assert.ok(normal.every(Number.isFinite) && lights.every(Number.isFinite));
      for (const [x, y, z] of vs) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1 && z >= 0 && z <= 0.25);
      faces++;
    }, (...rgb) => rgb, () => art++);
    assert.equal(art, 1);
    assert.ok(faces > 10);
  }
});

test('a chipped cup can break and rewind without clearing its counter, neighbour or event', t => {
  const { grid, put, draw } = room();
  put(5, 5, 70, F.ALL, 2816, 3579);
  put(6, 5, 69, F.ALL, 2816, 3579);
  const { props, models } = draw(), grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot);
  const chaos = { on: true, occupied: () => true, clearTile: () => assert.fail('counter altered') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(props[1]), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
  assert.equal(grid.tile(5, 5, 1), 3579);
});
