import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { addMarketProps, marketView } from '../src/world/market.js';
import { lamentSheet, lamentMargin, lamentPieces } from '../src/world/lament.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function shore(base = 768, sheet = lamentSheet) {
  const width = 16, height = 7, n = width * height;
  const data = new Uint16Array(n * 4), flags = new Uint16Array(8192), names = Array(9).fill('');
  names[5 + base / 256] = sheet;
  flags[0] = F.STAR;
  flags[2528] = F.ALL;
  flags[5956] = 8;
  data.fill(3584, 0, n);
  const grid = new MapGrid({ width, height, data: { data }, events: new Map() },
    { tileset_names: names, flags: { data: flags } });
  const put = (x, y, k, f, bed = 3584) => {
    const i = x + y * width;
    data[i] = bed;
    data[2 * n + i] = base + k;
    flags[base + k] = f;
  };
  const boat = (x, y, start, over = 0) => {
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++)
      put(x + i, y + j, start + i + j * 8, F.ALL, i < over ? 2528 : 3584);
  };
  const draw = () => {
    const before = data.slice(), models = [], props = [];
    const { pieces, grid: view } = marketView(grid);
    addMarketProps(pieces, models, props, () => 0, T, x => x / 2);
    assert.deepEqual(data, before);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    return { props, models, view };
  };
  return { grid, put, boat, draw };
}

test('one owner per skiff, with shore collision distinct from the water under the bow', () => {
  const { boat, draw } = shore();
  boat(1, 2, 40, 1);
  boat(4, 2, 43, 3);
  const { props, models, view } = draw();
  assert.deepEqual(models.map(m => m.look.pose), [40, 43]);
  const [beached, afloat] = props;
  assert.equal(beached.base, 1);
  assert.equal(afloat.base, 2);
  assert.deepEqual(beached.feet, [[2, 2], [3, 2], [2, 3], [3, 3]]);
  assert.equal(beached.overheadOnly, undefined);
  assert.ok(afloat.overheadOnly && afloat.clearBelow);
  for (const p of props) {
    assert.equal(p.material, 'wood');
    assert.deepEqual(p.targets.map(([x, y]) => [x, y]), p.cells);
    assert.equal(p.cells.length, 6);
    for (const [x, y] of p.cells) {
      assert.equal(view.tile(x, y, 2), 0);
      assert.equal(view.anyPassable(x, y), x === 2 || x === 3);
    }
  }
});

test('a partial boat, claimed tile or bad flag never steals the other cells', () => {
  for (const sheet of [lamentSheet, 'unrelated']) {
    const { grid, boat, put } = shore(256, sheet);
    boat(1, 1, 43);
    boat(5, 1, 40);
    boat(9, 1, 40);
    put(5, 1, 40, 0);
    put(9, 1, 23, 0);
    if (sheet !== lamentSheet) boat(12, 1, 43);
    const occupied = new Set([2 + grid.w, 9 + grid.w]), pieces = [];
    lamentPieces(grid, pieces, occupied);
    assert.equal(pieces.length, 0);
    assert.equal(occupied.size, 2);
  }
});

test('only real edges permit a cropped trunk, branch or crown', () => {
  const { grid, put, draw } = shore();
  for (const [x, k] of [6, 7, 21].entries()) {
    put(x, 6, k, F.STAR);
    assert.ok(lamentMargin(grid, x, 6, 768 + k));
    assert.equal(lamentMargin(grid, x, 5, 768 + k), null);
    assert.equal(lamentMargin(grid, x, 6, 256 + k), null);
  }
  put(7, 0, 15, F.ALL);
  put(8, 1, 15, F.ALL);
  put(10, 4, 4, F.ALL);
  put(15, 4, 4, F.ALL);
  const { props, view } = draw();
  assert.deepEqual(props.map(p => p.feet), [[[7, 0]], [[15, 4]]]);
  assert.equal(view.tile(8, 1, 2), 783);
  assert.equal(view.tile(10, 4, 2), 772);
});

function breakableShore(t, grid, { models, props }, chaos) {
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
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  return { world, snapshot, before };
}

test('a cut through a beached skiff opens dry cells only and waits for the player to leave before restoring', t => {
  const { grid, boat, draw } = shore();
  boat(1, 1, 40, 1);
  boat(5, 1, 43, 3);
  const scene = draw(), [beached, afloat] = scene.props, cleared = [];
  let occupied = true;
  const { world, snapshot, before } = breakableShore(t, grid, scene, {
    on: true, occupied: () => occupied, clearTile: (x, y) => cleared.push([x, y]),
  });
  for (const p of scene.props) assert.ok(world.strike(p, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, beached.feet);
  assert.equal(world.ways.size, 0);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 1);
  assert.deepEqual(snapshot(afloat), before[1]);
  assert.ok(before[0].length && snapshot(beached).every(m => !m.some(Boolean)));
  occupied = false;
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(scene.props.map(snapshot), before);
});

test('pebbles and plants can break and rewind under a character without clearing a route', t => {
  const { grid, put, draw } = shore();
  put(2, 2, 37, 0, 1544);
  put(3, 2, 37, 0, 1544);
  put(5, 2, 22, 0, 5956);
  put(6, 2, 7, F.STAR, 5956);
  put(6, 3, 15, F.ALL);
  const scene = draw(), { props, view } = scene;
  assert.equal(view.passage(5, 2, 8), grid.passage(5, 2, 8));
  assert.equal(view.passage(6, 2, 8), false);
  assert.deepEqual(props[3].feet, [[6, 3]]);
  assert.ok(props.slice(0, 3).every(p => p.clearBelow && p.overheadOnly));
  const { world, snapshot, before } = breakableShore(t, grid, scene,
    { on: true, occupied: () => true, clearTile: () => assert.fail('cleared terrain') });
  assert.equal(world.byCell.size, 1);
  for (const i of [0, 2]) {
    assert.ok(world.strike(props[i], 100, new Vector3(), null, 2, null, true));
    assert.ok(before[i].length && snapshot(props[i]).every(m => !m.some(Boolean)));
  }
  assert.deepEqual(snapshot(props[1]), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});

test('all skiff, shrub, stone and branch variants sit on their feet and yield finite wrecks and cut halves', () => {
  const { put, boat, draw } = shore();
  boat(1, 1, 40);
  boat(4, 1, 43);
  for (const [i, k] of [22, 23, 30, 31, 36, 37, 39].entries()) put(7 + i, 1, k, 0);
  for (const [i, k] of [12, 13, 14, 15, 28, 29].entries()) {
    if (k > 13) put(i, 4, k - 8, F.STAR);
    put(i, 5, k, F.ALL);
  }
  for (const [i, k] of [4, 5].entries()) put(8 + i, 3, k, F.ALL);
  put(15, 3, 4, F.ALL);
  const { models, props } = draw();
  assert.equal(models.length, 17);
  for (const [i, { look }] of models.entries()) {
    const model = propModel(look), box = model.wood.boundingBox, id = look.style + '/' + look.pose;
    assert.ok(Math.abs(box.min.y) < 0.015, id + ' min ' + box.min.y);
    assert.ok(Math.abs(model.high - props[i].targets[0][3]) < 0.068, id + ' height ' + model.high);
    assert.ok(box.min.x >= -look.wide && box.max.x <= look.wide, id);
    assert.ok(box.min.z >= -look.deep && box.max.z <= look.deep, id);
    const parts = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(parts?.length, 2, id);
    for (const g of [model.wood, wreckOf(model, look), ...parts]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), id);
      g.dispose();
    }
  }
});
