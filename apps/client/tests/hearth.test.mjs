import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { hearthPieces } from '../src/world/hearth.js';
import { hearthModels } from '../src/world/hearth-models.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function scene(offset = 768) {
  const width = 16, height = 12, size = width * height, data = new Uint16Array(4 * size);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = 'Inside_B';
  flags[0] = F.STAR;
  for (const k of [6320, 6328, 2290, 4188]) flags[k] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag, lower = 2816, upper = 0) {
    const i = x + y * width;
    data[i] = lower;
    data[i + size] = upper;
    data[i + 2 * size] = offset + k;
    flags[offset + k] = flag;
  }
  function draw(events) {
    const copy = data.slice(), { grid: view, pieces } = marketView(grid, events), models = [], props = [];
    addMarketProps(pieces, models, props, (x, y) => y, T, (x, y) => y);
    assert.deepEqual(data, copy);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { view, pieces, props, models };
  }
  function group(x, y, k, w, rows, flags, walls = 0) {
    for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++)
      put(x + i, y + j, k + j * 8 + i, flags[j], j < walls ? 6320 : 1605);
  }
  return { grid, put, group, draw };
}

function verify({ props, models }) {
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look), p = props[i];
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, look.style);
    if (p.targets) assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, look.style);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
}



test('rope landings stay passable and leave existing ladder flights alone', () => {
  const { draw, put, grid } = scene(0);
  put(4, 1, 14, F.LADDER, 6320);
  put(4, 2, 22, F.LADDER, 0, 4228);
  put(5, 2, 29, 0);
  put(6, 2, 185, 0);
  put(8, 2, 22, F.LADDER, 0, 4228);
  const result = draw(), { view, props } = result;
  assert.equal(props.length, 3);
  assert.ok(props.every(p => p.overheadOnly && p.clearBelow));
  assert.ok(grid.isLadder(4, 2) && view.isLadder(4, 1) && view.isLadder(4, 2));
  assert.equal(view.tile(4, 1, 2), 14);
  assert.equal(view.tile(4, 2, 2), 0);
  assert.equal(view.tile(8, 2, 2), 22);
  for (const x of [4, 5, 6]) assert.ok(view.anyPassable(x, 2));
  verify(result);
});

test('shelves, curtains and fruit displays keep their authored feet and event pages', () => {
  const { group, grid, put, draw } = scene(0);
  group(2, 1, 71, 1, 2, [15, 15], 1);
  group(2, 3, 55, 1, 2, [15, 15]);
  group(4, 3, 145, 1, 2, [15, 15]);
  group(7, 1, 226, 2, 2, [16, 15], 1);
  group(6, 6, 206, 1, 2, [16, 15]);
  put(11, 5, 69, F.ALL);
  const events = new Map([[11 + 6 * grid.w, { id: 14, tile: 520 }]]);
  const result = draw(events), { props, pieces, view } = result;
  const prop = pose => props[pieces.findIndex(p => p.pose === pose && p.hearth)];
  assert.deepEqual(prop(79).feet, [[2, 2]]);
  assert.equal(prop(63).depth, 2);
  assert.equal(prop(153).depth, 2);
  assert.deepEqual(prop(234).feet, [[7, 2], [8, 2]]);
  assert.ok(!view.anyPassable(7, 1) && view.anyPassable(6, 6));
  assert.deepEqual(prop(214).feet, [[6, 7]]);
  assert.deepEqual(prop(69).cells, [[11, 5]]);
  assert.deepEqual(events.get(11 + 6 * grid.w), { id: 14, tile: 520 });
  verify(result);
  const extras = [], occupied = new Set([7 + grid.w]);
  hearthPieces(grid, extras, occupied);
  assert.ok(!extras.some(p => p.pose === 234));
  assert.ok(!occupied.has(8 + 2 * grid.w));
});

test('bottle racks, easels and loose props are independently sliceable', () => {
  const { put, draw } = scene();
  put(1, 1, 53, F.ALL, 4092, 4188);
  put(4, 1, 61, F.ALL, 2720);
  put(7, 1, 174, F.ALL, 2290);
  for (const [i, k] of [116, 201, 203, 207, 210, 211, 219, 221, 222, 224, 242, 248].entries())
    put(1 + i, 5, k, F.ALL);
  const result = draw(), { pieces, props, view } = result;
  assert.equal(pieces.length, 15);
  assert.ok(pieces.every(p => p.hearth && Object.hasOwn(hearthModels, p.style)));
  assert.equal(view.tile(7, 1, 0), 2290);
  assert.equal(view.tile(1, 1, 1), 4188);
  assert.ok(!view.anyPassable(1, 1) && !view.anyPassable(7, 1));
  assert.ok(props[pieces.findIndex(p => p.pose === 174)].overheadOnly);
  verify(result);
});

test('void grilles break and rewind without creating paths or changing the floor event', t => {
  const { grid, put, draw } = scene(0);
  for (let i = 0; i < 3; i++) put(3 + i, 7, 245 + i, F.ALL, 0);
  const result = draw(), { props, models, view } = result;
  assert.equal(props.length, 3);
  const [panel, next] = props;
  assert.equal(view.tile(3, 7, 0), 0);
  assert.ok(!view.anyPassable(3, 7) && view.anyPassable(3, 8));
  assert.deepEqual(panel.supports, [[3, 8]]);
  assert.equal(panel.base, 8);
  assert.ok(panel.targets.every(a => a[1] > 7.4 && a[1] <= 7.5));
  verify(result);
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
  const chaos = { on: true, occupied: (x, y) => x === 3 && y === 8, clearTile: () => assert.fail('event altered') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.equal(world.byCell.has('3,8'), false);
  assert.ok(world.strike(panel, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(panel).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(next), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});

test('the boxed grille uses its solid lower cell', () => {
  const { draw, put } = scene(0);
  put(4, 1, 245, F.STAR);
  put(4, 2, 252, F.ALL | F.COUNTER);
  const result = draw(), { props, view } = result;
  assert.equal(props.length, 1);
  assert.deepEqual(props[0].feet, [[4, 2]]);
  assert.ok(view.anyPassable(4, 1));
  verify(result);
});
