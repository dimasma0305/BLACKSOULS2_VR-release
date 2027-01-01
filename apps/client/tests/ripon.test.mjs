import test from 'node:test';
import assert from 'node:assert/strict';
import { Texture, Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { riponPieces, riponSheet } from '../src/world/ripon.js';
import { riponModels } from '../src/world/ripon-models.js';
import { portraitMaps } from '../src/world/interior-models.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function scene(offset = 768) {
  const width = 16, height = 12, size = width * height, data = new Uint16Array(4 * size);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = riponSheet;
  flags[0] = F.STAR;
  for (const k of [6320, 6328]) flags[k] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag, lower = 2816) {
    const i = x + y * width;
    data[i] = lower;
    if (k != null) {
      data[i + 2 * size] = offset + k;
      flags[offset + k] = flag;
    }
  }
  function draw() {
    const copy = data.slice(), { grid: view, pieces } = marketView(grid), models = [], props = [];
    addMarketProps(pieces, models, props, (x, y) => y, T, () => 2);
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
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001);
    if (p.targets) assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, look.style);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
}


test('Ripon altar, pews and columns own only their feet, keeping the aisle and water intact', () => {
  const { group, put, grid, draw } = scene();
  group(1, 1, 0, 3, 4, [16, 16, 15, 15]);
  group(2, 7, 19, 3, 2, [16, 15]);
  for (let j = 0; j < 3; j++) put(7, 3 + j, 7 + j * 8, j < 2 ? F.STAR : F.ALL, 2528);
  const result = draw(), { pieces, view, props } = result;
  assert.equal(pieces.length, 3);
  const prop = pose => props[pieces.findIndex(p => p.pose === pose)];
  assert.equal(prop(0).cells.length, 12);
  assert.equal(prop(0).feet.length, 6);
  assert.equal(prop(0).depth, 2);
  assert.deepEqual(prop(19).feet, [[2, 8], [3, 8], [4, 8]]);
  assert.equal(prop(19).seatHeight, 0.55);
  assert.ok(view.anyPassable(2, 7) && view.anyPassable(3, 2));
  assert.deepEqual(prop(7).feet, [[7, 5]]);
  assert.equal(view.tile(7, 5, 0), 2528);
  assert.equal(view.tile(7, 5, 2), 0);
  verify(result);
  const extra = [], occupied = new Set([3 + 7 * grid.w]);
  riponPieces(grid, extra, occupied);
  assert.equal(extra.length, 2);
  assert.ok(!occupied.has(3 + 8 * grid.w));
  put(4, 8, 29, F.STAR);
  assert.ok(draw().view.tile(2, 7, 2));
  grid.tileset.tileset_names[8] = '';
  assert.equal(draw().pieces.length, 0);
});

test('Ripon fixtures keep the painted reliefs and the original room art', t => {
  const { group, draw } = scene(256);
  group(2, 1, 32, 2, 3, [15, 15, 15], 3);
  group(1, 8, 56, 4, 1, [15], 1);
  group(6, 3, 6, 1, 2, [15, 15], 2);
  group(7, 3, 5, 1, 1, [15], 1);
  group(9, 3, 22, 1, 1, [15], 1);
  group(11, 3, 13, 1, 1, [15], 1);
  group(7, 7, 34, 2, 1, [15], 1);
  group(10, 7, 36, 1, 1, [15], 1);
  const result = draw(), { props, pieces, view } = result;
  assert.equal(pieces.length, 12);
  assert.ok(props.every(p => p.overheadOnly && p.clearBelow && p.supports === p.feet));
  assert.equal(view.tile(6, 3, 0), 6320);
  assert.equal(view.tile(6, 3, 2), 0);
  assert.ok(!view.anyPassable(6, 3) && view.anyPassable(6, 5));
  verify(result);
  const original = globalThis.document, source = [];
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
  const maps = portraitMaps(pieces, { draw: (_ctx, id) => source.push(id - 256) });
  assert.deepEqual(source.sort((a, b) => a - b), [5, 6, 14, 22, 32, 33, 40, 41, 48, 49, 56, 57, 58, 59]);
  maps.get('riponArt').dispose();
});

test('standing Ripon furnishings, flower vases and fixtures have finite, sliceable geometry', () => {
  const { group, draw } = scene();
  group(1, 1, 64, 2, 3, [0, 15, 15], 2);
  group(5, 1, 37, 3, 2, [15, 15], 1);
  group(10, 1, 44, 1, 2, [15, 15], 1);
  group(3, 5, 31, 1, 1, [15]);
  group(5, 5, 3, 1, 2, [16, 15]);
  group(8, 5, 4, 1, 2, [16, 15], 1);
  const result = draw();
  assert.equal(result.props.length, 6);
  assert.ok(result.pieces.every(p => p.ripon && Object.hasOwn(riponModels, p.style)));
  assert.ok(result.view.anyPassable(1, 1));
  verify(result);
});

test('a high gallery relief detaches without touching the floor event, then rewinds intact', t => {
  const { grid, put, group, draw } = scene();
  group(3, 1, 32, 1, 3, [15, 15, 15], 3);
  for (let y = 4; y <= 7; y++) put(3, y, null, F.STAR, 6320);
  group(4, 1, 31, 1, 1, [15]);
  const { pieces, props, models } = draw();
  const [angel, vase] = props;
  assert.deepEqual(pieces[0].anchor, [3, 8]);
  assert.deepEqual(angel.supports, [[3, 7]]);
  assert.equal(angel.base, 8);
  assert.ok(angel.targets.every(a => a[1] > 7.5));
  const map = new Texture(), grove = plant(models, { pictures: new Map([['riponArt', map]]) });
  const oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); map.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  assert.ok(angel.parts.some(({ seat }) => seat.material.map === map));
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
  assert.ok(world.strike(angel, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(angel).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(vase), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
