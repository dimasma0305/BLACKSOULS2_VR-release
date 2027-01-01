import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { cityFort, cityLandmarks, cityMaterials, cityRoofs } from '../src/world/townhouses.js';
import { districtPieces } from '../src/world/district-pieces.js';
import { bridgeSides, parapetView } from '../src/world/bridges.js';
import { addMarketProps, marketView } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function district(width = 12, height = 8) {
  const n = width * height, data = new Uint16Array(n * 4), flags = new Uint16Array(8192);
  const names = [...Array(5).fill(''), 'City_TileB', 'City_TileC', 'City_TileD', 'City_TileE'];
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  data.fill(1581, 0, n);
  flags[0] = F.STAR;
  const put = (x, y, k, flag = F.ALL, bed = 1581) => {
    data[x + y * width] = bed;
    data[2 * n + x + y * width] = 512 + k;
    flags[512 + k] = flag;
  };
  function inspect(eligible = () => true) {
    const panels = new Map(), before = data.slice();
    const tips = cityLandmarks(grid, panels, cityMaterials(names), eligible);
    cityRoofs(grid, panels, cityMaterials(names), eligible, tips);
    assert.deepEqual(data, before);
    for (const [i, p] of panels) {
      assert.ok(!tips.has(i));
      assert.equal(p.run.cells.filter(k => k === i).length, 1);
    }
    return { panels, tips };
  }
  return { grid, put, inspect, names };
}

test('tower backs stop at the street, but both courses close over a void behind a parapet', () => {
  const { grid, put, inspect } = district();
  for (let x = 1; x <= 3; x++) {
    put(x, 1, 132 + x, F.STAR, 0);
    put(x, 2, 140 + x, F.ALL, 0);
    put(x, 3, 209, F.ALL, 0);
  }
  for (const d of [0, 2]) {
    put(6 + d / 2, 6, 133 + d, F.STAR);
    put(6 + d / 2, 7, 141 + d);
  }
  const { panels, tips } = inspect();
  assert.equal(panels.size, 8);
  assert.equal(tips.size, 2);
  assert.equal(panels.get(13).rise(1), panels.get(14).rise(0));
  assert.ok(grid.anyPassable(6, 6) && !grid.anyPassable(6, 7));
  assert.equal(inspect(i => i !== 6 + 7 * grid.w).tips.size, 0);
});

test('narrow piers never infer a wall from walkable arch art, a stray window or a protected square', () => {
  const { put, inspect } = district();
  for (let y = 0; y < 4; y++) for (const d of [0, 2])
    put(1 + d / 2, y, 197 + d + y * 8, y < 2 ? F.STAR : F.ALL);
  put(7, 2, 64);
  put(7, 3, 72);
  assert.equal(inspect().panels.size, 4);
  assert.equal(inspect(i => i !== 25).panels.size, 0);
  put(1, 2, 213, 0);
  assert.equal(inspect().panels.size, 0);
});

test('a diagonal corner borrows the deck height only when both stone returns are intact', () => {
  const { grid, put, names } = district();
  put(2, 2, 208, F.ALL, 0);
  put(2, 3, 216, F.ALL, 0);
  put(3, 2, 209, F.ALL, 0);
  put(3, 3, 217, 0);
  const sides = bridgeSides(grid), view = parapetView(grid, sides);
  assert.equal(sides.get(26).floor, 39);
  assert.ok(view.anyPassable(3, 3) && !grid.anyPassable(2, 2));
  put(2, 3, 224);
  assert.equal(bridgeSides(grid).has(26), false);
  assert.ok(cityFort(names, 512 + 224));
  assert.equal(cityFort(names, 512 + 228), 0);
});

test('an interrupted gate, another sheet and a roof away from the map edge keep their source paint', () => {
  const { grid, put, names } = district();
  put(2, 1, 197, F.STAR);
  put(2, 2, 205, F.STAR);
  for (let i = 0; i < 2; i++) {
    put(4 + i, 1, 228 + i, F.STAR);
    put(4 + i, 2, 236 + i, 0);
  }
  const pieces = [];
  districtPieces(grid, pieces, new Set([28]));
  assert.deepEqual(pieces, []);
  names[7] = 'City_TileX';
  districtPieces(grid, pieces, new Set());
  assert.deepEqual(pieces, []);
});

test('canopies, walk-through gates and braces have independent sliceable instances and reversible damage', t => {
  const { grid, put } = district();
  for (let i = 0; i < 2; i++) {
    put(3 + i, 1, 228 + i, F.STAR);
    put(3 + i, 2, 236 + i, 0);
    put(7, 1 + i, 245 + i * 8);
    for (let j = 0; j < 5; j++) put(3 + j, 6 + i, 197 + j % 3 + i * 8, F.STAR);
  }
  const before = grid.data.slice(), { grid: view, pieces } = marketView(grid);
  const models = [], props = [];
  addMarketProps(pieces, models, props, () => 2, T);
  assert.deepEqual(grid.data, before);
  assert.deepEqual(models.map(m => m.look.style), ['districtGate', 'districtBrace', 'districtEaves']);
  for (const [i, p] of props.entries()) {
    assert.equal(p.material, 'wood');
    assert.equal(p.base, 2);
    if (i !== 1) {
      assert.ok(p.overheadOnly && p.clearBelow);
      assert.ok(p.targets.every(([x, , lo]) => lo > 2 || Math.abs(p.x - x) > p.w / 2 - 0.1));
      for (const [x, y] of p.feet) assert.ok(view.anyPassable(x, y) && !view.tile(x, y, 2));
    }
    const look = models[i].look, model = propModel(look);
    const halves = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(halves?.length, 2);
    for (const part of [model.wood, wreckOf(model, look), ...halves]) {
      assert.ok(part.attributes.position.array.every(Number.isFinite));
      part.dispose();
    }
  }
  const grove = plant(models);
  t.after(() => grove.dispose());
  const owners = props.map(p => grove.at.get(p.stands));
  const snapshot = o => o.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const original = owners.map(snapshot);
  for (const owner of owners) {
    for (const part of owner.parts) hidePart(part);
    assert.ok(owner.parts.length && snapshot(owner).every(m => !m.some(Boolean)));
    for (const part of owner.parts) showPart(part);
    assert.deepEqual(owners.map(snapshot), original);
  }
});
