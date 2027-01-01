import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { botanicSheet, botanicMargin } from '../src/world/botanics.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';

function garden(slot = 8, name = botanicSheet) {
  const width = 12, height = 9, n = width * height, base = 256 * (slot - 5);
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192);
  flags[0] = 16;
  flags[1536] = flags[8096] = flags[8152] = 15;
  data.fill(1570, 0, n);
  const grid = new MapGrid({ width, height, data: { data } },
    { tileset_names: [...Array(slot).fill(''), name], flags: { data: flags } });
  const put = (x, y, k, flag, bed = 1570) => {
    data[y * width + x] = bed;
    data[2 * n + y * width + x] = base + k;
    flags[base + k] = flag;
  };
  const draw = () => {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => x + y);
    assert.deepEqual(data, before);
    return { models, props, view: view.grid };
  };
  return { put, draw, grid, base };
}

test('palm leaves lean over the next pot without claiming its foot, the wall or a switch', () => {
  const { put, draw, grid, base } = garden(7);
  for (const [i, k] of [172, 173, 174, 180, 181, 182, 188, 189, 190].entries()) {
    put(3 + i % 3, 2 + Math.floor(i / 3), k, [188, 189].includes(k) ? 15 : [172, 180, 181].includes(k) ? 16 : 0,
      i === 0 ? 8152 : 1570);
  }
  const { models, props, view } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['gardenPalm', 'gardenPot']);
  assert.deepEqual(props.map(p => p.feet), [[[4, 4]], [[3, 4]]]);
  assert.equal(props[0].cells.length, 5);
  assert.equal(props[0].targets[1][2], 1.64);
  assert.equal(models[0].y, 8 * T);
  assert.notEqual(props[0].damageKey, props[1].damageKey);
  assert.equal(view.tile(3, 2, 0), 8152);
  assert.equal(view.anyPassable(3, 2), false);
  assert.equal(view.passage(4, 2, 1, [base + 189]), false);
  assert.equal(view.anyPassable(4, 2), true);
  for (const y of [2, 3, 4]) {
    assert.ok(botanicMargin(grid, 5, y, grid.tile(5, y, 2)));
    assert.equal(view.tile(5, y, 2), grid.tile(5, y, 2));
  }
});

test('ferns use two rooted cells and only a real map edge can crop the thicket', () => {
  const { put, draw, base } = garden();
  for (let x = 0; x < 2; x++) {
    put(x, 0, 201 + x, 16);
    put(x, 1, 209 + x, 15);
    put(x + 3, 0, 78 + x, 15);
    put(x + 6, 8, 78 + x, 15);
    for (let j = 0; j < 3; j++) put(x + 9, j, 78 + x + j * 8, 15);
  }
  const { models, props, view } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['gardenFern', 'gardenShrub', 'gardenShrub']);
  assert.deepEqual(props[0].feet, [[0, 1], [1, 1]]);
  assert.deepEqual(props.map(p => p.targets.length), [2, 6, 2]);
  assert.equal(view.tile(3, 0, 2), base + 78);
  assert.equal(view.tile(6, 8, 2), 0);
  assert.equal(view.anyPassable(0, 0), true);
  put(0, 1, 7, 15);
  assert.equal(draw().view.tile(1, 0, 2), base + 202);
});

test('walkable herbs retain their passage over a sealed bed and lift lanes have no damage owner', () => {
  const { put, draw, grid, base } = garden();
  put(1, 3, 132, 0, 1536);
  put(2, 3, 205, 0, 8096);
  put(3, 3, 233, 15, 8096);
  put(4, 3, 17, 16);
  const { props, view } = draw();
  assert.equal(props.length, 2);
  assert.ok(props.every(p => p.overheadOnly && p.clearBelow && p.supports === p.feet));
  assert.ok(botanicMargin(grid, 1, 3, base + 132));
  assert.equal(view.anyPassable(1, 3), true);
  assert.equal(view.anyPassable(2, 3), true);
  assert.equal(view.anyPassable(3, 3), false);
  assert.equal(view.tile(4, 3, 2), base + 17);
  const other = garden(8, 'unrelated');
  other.put(2, 1, 205, 0);
  assert.equal(other.draw().props.length, 0);
  assert.equal(botanicMargin(other.grid, 1, 3, base + 190), null);
});

test('a blast and rewind affect one mushroom instance and never change passage under the player', t => {
  const { put, draw, grid } = garden();
  for (const x of [2, 3]) put(x, 2, 251, 0);
  const { models, props } = draw(), grove = plant(models), previous = G.map;
  t.after(() => { G.map = previous; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  for (const prop of props) {
    prop.model = grove.at.get(prop.stands);
    prop.parts.push(...prop.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const [first, second] = props.map(snapshot);
  assert.ok(first.length && second.length);
  const chaos = { on: true, occupied: () => true };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {}; // No particle renderer in this fixture.
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(props[1]), second);
  assert.equal(world.ways.size, 0);
  world.restore(0);
  assert.deepEqual(snapshot(props[0]), first);
  assert.deepEqual(snapshot(props[1]), second);
  assert.equal(world.waitingRestore.size, 0);
});

test('all seven plant families have grounded finite geometry, wrecks and two slice halves', () => {
  const { put, draw } = garden();
  for (const [x, k] of [251, 193, 164, 102].entries()) put(x, 1, k, k === 102 ? 15 : 0);
  put(4, 0, 200, 16);
  put(4, 1, 208, 15);
  for (let i = 0; i < 2; i++) {
    put(5 + i, 0, 201 + i, 16);
    put(5 + i, 1, 209 + i, 15);
    for (let j = 0; j < 3; j++) put(7 + i, j, 78 + i + j * 8, 15);
  }
  const { props, models } = draw();
  assert.equal(new Set(models.map(m => m.look.style)).size, 7);
  for (const [i, { look }] of models.entries()) {
    const model = propModel(look);
    assert.equal(model.wood.boundingBox.min.y, 0, look.style);
    assert.ok(Math.abs(model.high - props[i].targets[0][3]) < 0.11, look.style);
    const split = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    for (const g of [model.wood, wreckOf(model, look), ...split]) {
      assert.ok(g?.attributes.position.count && g.attributes.position.array.every(Number.isFinite), look.style);
      g.dispose();
    }
  }
});
