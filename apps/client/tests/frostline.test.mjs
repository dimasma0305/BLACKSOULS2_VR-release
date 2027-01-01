import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { frostlineSheets, frostlineSurface } from '../src/world/frostline.js';
import { frostlineModels } from '../src/world/frostline-models.js';
import { wallFixture } from '../src/world/wall-fixtures.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const [village, fort, road, chain, ice, huts] = frostlineSheets;
const wall = 7282, ground = 2816;
function plot(sheet) {
  const w = 33, h = 24, n = w * h, data = new Uint16Array(n * 4);
  const flags = new Uint16Array(8192);
  flags[0] = F.STAR;
  flags[wall] = F.ALL;
  data.fill(ground, 0, n);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, {
    tileset_names: ['', '', '', '', '', '', '', sheet], flags: { data: flags },
  });
  function put(x, y, k, bits = F.ALL, floor = ground) {
    flags[512 + k] = bits;
    data[y * w + x] = floor;
    data[n * 2 + y * w + x] = 512 + k;
  }
  function paint(x, y, pattern) {
    pattern.forEach((row, j) => row.forEach((k, i) => {
      if (k != null) put(x + i, y + j, k);
    }));
  }
  function draw() {
    const saved = data.slice(), view = marketView(grid), props = [], models = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => grid.tile(x, y, 0) === wall ? 2 : 0);
    assert.deepEqual(saved, data);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(cells.length, new Set(cells).size);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    for (const p of props) {
      assert.equal(p.damageKey, p.stands);
      for (const [a, b] of p.cells) {
        assert.equal(view.grid.tile(a, b, 2), 0);
        if (grid.anyPassable(a, b)) assert.ok(view.grid.anyPassable(a, b));
      }
    }
    return { ...view, props, models };
  }
  return { grid, put, paint, draw };
}

test('a three-course snow hut keeps a walkable entrance, can be cut and rewinds without changing its neighbour', t => {
  const map = plot(huts);
  for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) {
    const k = 51 + x + 8 * y;
    for (const left of [5, 9]) map.put(left + x, 4 + y, k, x === 1 && y > 0 ? 0 : k === 51 ? F.STAR : F.ALL);
  }
  const { props, models, grid } = map.draw();
  const [hut, next] = props;
  assert.equal(props.length, 2);
  assert.equal(hut.cells.length, 9);
  for (const y of [5, 6]) {
    assert.ok(grid.anyPassable(6, y));
    assert.ok(hut.targets.filter(([x, b]) => x === 6 && b === y).every(([, , low]) => low >= 2.2));
  }
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid: map.grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(hut), other = snapshot(next), free = [];
  assert.ok(before.some(m => m.some(Boolean)));
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => free.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(hut, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(hut).every(m => !m.some(Boolean)));
  assert.deepEqual(free, hut.feet);
  assert.deepEqual(snapshot(next), other);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(snapshot(hut), before);
});

test('the upper chain is itself the floor over a void, the lower links can break independently', () => {
  const { put, draw, grid } = plot(chain);
  for (let i = 0; i < 8; i++) {
    put(i + 6, 4, i + 32, 0, 0);
    put(i + 6, 5, i + 40, F.ALL, 0);
  }
  put(25, 5, 42, F.ALL, 0);
  const r = draw();
  assert.equal(r.props.length, 8);
  for (const p of r.props) {
    assert.deepEqual(p.supports, [[p.x, 4]]);
    assert.equal(r.grid.tile(p.x, 4, 2), grid.tile(p.x, 4, 2));
    assert.ok(r.grid.anyPassable(p.x, 4));
    assert.equal(frostlineSurface(grid, p.x, 4, grid.tile(p.x, 4, 2)), 'chain walkway');
    assert.ok(p.clearBelow);
  }
  assert.equal(r.grid.tile(25, 5, 2), 554);
  const bare = plot(road);
  bare.put(6, 7, 242, 0);
  assert.equal(frostlineSurface(bare.grid, 6, 7, 754), 'empty snow overlay');
  assert.equal(bare.draw().props.length, 0);
});

test('the door, inn sign and festive garland project onto their own intact wall courses', () => {
  for (const [sheet, frames] of [[village, [222, 173, 181]], [fort, [112]], [ice, [24]]]) {
    const { put, draw } = plot(sheet);
    for (const [i, k] of frames.entries()) put(10, 4 + i, k, F.ALL, wall);
    const r = draw();
    assert.equal(r.starlight.size, 1);
    const banks = [...r.starlight.values()][0];
    for (const b of banks) assert.ok(wallFixture(sheet, b.tiles[0]).startsWith('frostline '));
    let art = 0, faces = 0;
    drawStarlight(banks, 10, 6, T, 0, 4, (_, points) => {
      assert.ok(points.flat().every(Number.isFinite));
      faces++;
    }, (...rgb) => rgb, t => { art++; return t; });
    assert.equal(art, frames.length);
    assert.ok(faces > 10);
  }
});

test('snow buildings, lamps and ice formations produce finite, cuttable solids grounded on their support', () => {
  const placements = {
    Flue: [129, 2.08, 2], Gable: [133, 4.76, 3, 5], Hall: [0, 6.48, 5, 4], Eave: [141, 3.55, 5, 2],
    Lamp: [208, 3.67, 2], Sled: [232, 1.93, 4], Sleigh: [72, 2.07, 5], Sweet: [205, 0.69],
    Bauble: [189, 1.09], Bear: [91, 4.82, 4, 2], Biscuit: [214, 3.12, 2], Oven: [128, 5.46, 2, 3],
    Crystal: [34, 3.57], Dome: [51, 3.35, 3, 3], Chain: [41, 1.157],
  };
  assert.equal(Object.keys(placements).length, Object.keys(frostlineModels).length);
  for (const [key, [pose, high, w = 1, depth = 1]] of Object.entries(placements)) {
    const style = 'frostline' + key, models = [], props = [];
    const piece = { frostline: true, interior: true, model: 'scenery', style, pose, high, w, depth, x: 1, y: 1,
      anchor: [1, 1], feet: [[1, 1]], cells: [[1, 1]], cols: [[pose]], radius: 0.5 };
    addMarketProps([piece], models, props, () => 0, T, () => 0);
    const { look } = models[0], m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.006, style);
    assert.ok(Math.abs(m.high - high) < 0.024, style);
    const halves = halve(m.wood, new Vector3(0, m.high * 0.5, 0), new Vector3(0, 1, 0));
    assert.equal(halves?.length, 2, style);
    for (const g of [m.wood, wreckOf(m, look), ...halves]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
});
