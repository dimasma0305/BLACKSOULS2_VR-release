import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { stationSheet, railwaySurface, railwayPieces } from '../src/world/railway.js';
import { addMarketProps, marketView } from '../src/world/market.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function station(base = 256) {
  const width = 32, height = 12, n = width * height;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192), names = Array(9).fill('');
  names[5 + base / 256] = stationSheet;
  flags[0] = F.STAR;
  flags[1544] = flags[7042] = flags[7040] = flags[7048] = F.ALL;
  data.fill(3700, 0, n);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const put = (x, y, k, w = 1, rows = 1, flag = F.ALL) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < w; i++) {
      const tile = base + k + j * 8 + i;
      data[2 * n + x + i + (y + j) * width] = tile;
      flags[tile] = flag;
    }
  };
  const draw = () => {
    const original = data.slice(), { grid: view, pieces } = marketView(grid), models = [], props = [];
    addMarketProps(pieces, models, props, (x, y) => y, T, () => 1);
    assert.deepEqual(data, original);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    return { view, pieces, models, props };
  };
  const surface = (x, y) => railwaySurface(grid, x, y, grid.tile(x, y, 2));
  const coach = (x, open) => {
    put(x, 1, 88, 8, 5);
    if (open) put(x, 4, 112, 1, 2, 0);
  };
  return { grid, put, draw, base, coach, surface };
}

test('the turntable requires all sixteen walkable tiles, and platform and rail art preserve native passage', () => {
  const { grid, put, draw, surface, base } = station(768);
  put(1, 1, 2, 4, 4, 0);
  put(7, 1, 32, 3, 2, 0);
  put(7, 4, 168, 3, 1, 0);
  put(10, 4, 184);
  assert.equal(surface(10, 4), null);
  grid.data[10 + 4 * grid.w] = 1544;
  assert.equal(surface(10, 4), 'transparent train margin');
  for (let j = 1; j <= 4; j++) for (let i = 1; i <= 4; i++) assert.equal(surface(i, j), 'turntable');
  assert.equal(surface(9, 2), 'track');
  assert.equal(surface(8, 4), 'station platform');
  const { view, pieces } = draw();
  assert.equal(pieces.length, 0);
  assert.equal(view.tile(8, 4, 2), base + 169);
  assert.ok(view.anyPassable(8, 4));
  assert.equal(view.anyPassable(10, 4), false);
  grid.flags[base + 28] = F.STAR;
  assert.equal(surface(1, 1), null);
  put(3, 4, 41, 1, 1, 0);
  assert.equal(surface(4, 4), null);
  grid.tileset.tileset_names[8] = 'Other';
  assert.equal(surface(9, 2), null);
});

test('one locomotive owns its projecting chimney while the neighbouring coupler remains independent', () => {
  const { grid, put, draw, base } = station();
  put(2, 2, 184, 8, 4);
  put(7, 1, 181, 2); // missing the final chimney tile
  assert.equal(draw().pieces.length, 0);
  put(9, 1, 183);
  const pieces = [], occupied = new Set([9 + grid.w]);
  railwayPieces(grid, pieces, occupied);
  assert.equal(pieces.length, 0);
  assert.equal(occupied.size, 1);
  put(10, 3, 35, 1, 3);
  const { view, models, props } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['railEngine', 'railCoupling']);
  assert.deepEqual(props.map(p => p.cells.length), [35, 3]);
  assert.deepEqual(props.map(p => p.feet.length), [16, 2]);
  assert.deepEqual(props[0].cols[5], [213, 205, 197, 189, 181].map(k => base + k));
  assert.equal(view.tile(7, 1, 2), 0);
  assert.equal(view.passage(7, 1, 1, [base + 181]), false);
  assert.equal(props[0].eventTiles, undefined);
  put(6, 4, 33, 1, 1, 0);
  assert.deepEqual(draw().models.map(m => m.look.style), ['railCoupling']);
  assert.equal(draw().view.tile(7, 1, 2), base + 181);
});

test('only a coach with both native boarding cells open has clearance below the lintel', () => {
  const { base, grid, draw, coach } = station();
  coach(2, true);
  const { props, view, models } = draw();
  const [car] = props;
  assert.equal(models[0].look.pose, 344);
  assert.equal(car.cells.length, 40);
  assert.equal(car.feet.length, 14);
  for (const y of [4, 5]) {
    assert.ok(view.anyPassable(2, y));
    assert.equal(view.passage(2, y, 2, [base + 121]), false);
    assert.ok(!car.feet.some(([x]) => x === 2));
    const door = car.targets.filter(([x, z]) => x === 2 && z === y);
    assert.equal(door.length, 1);
    assert.ok(door[0][2] > 3 && door[0][3] > door[0][2]);
  }
  grid.flags[base + 112] = F.ALL;
  assert.equal(draw().props.length, 0);
  grid.flags[base + 120] = F.ALL;
  const closed = draw();
  assert.equal(closed.models[0].look.pose, 88);
  assert.equal(closed.props[0].feet.length, 16);
  assert.equal(closed.props[0].targets.filter(([x, , low]) => x === 2 && low === 0).length, 2);
  // A passable tile must not lead the player through a rendered door.
  for (const [coachModel, blocked] of [[models[0], false], [closed.models[0], true]]) {
    const { wood } = propModel(coachModel.look), mesh = new Mesh(wood, new MeshBasicMaterial({ side: DoubleSide }));
    const hits = y => new Raycaster(new Vector3(-3.5 * T, y, 3), new Vector3(0, 0, -1)).intersectObject(mesh).length > 0;
    assert.equal(hits(1.7), blocked);
    assert.equal(hits(3.25), true);
    mesh.material.dispose();
    wood.dispose();
  }
});

test('station plates face the platform beyond all wall courses and a track stop has no blocking foot', () => {
  const { grid, put, draw } = station(512);
  put(2, 2, 173);
  assert.equal(draw().props.length, 0);
  for (const [j, t] of [7042, 7040, 7040, 7048].entries()) grid.data[2 + (2 + j) * grid.w] = t;
  put(5, 7, 6, 1, 3, 0);
  const { view, props, models } = draw();
  const [plate, stop] = props;
  assert.ok(plate.overheadOnly && plate.clearBelow);
  assert.deepEqual(plate.supports, [[2, 5]]);
  assert.ok(plate.y > 5.5 && plate.y < 6);
  assert.equal(plate.targets[0][1], plate.y);
  assert.ok(Math.abs(models[0].y - (6 * T + 2.1)) < 0.01);
  assert.equal(view.tile(2, 2, 0), 7042);
  assert.equal(view.anyPassable(2, 2), false);
  assert.ok(view.anyPassable(2, 6));
  assert.ok(stop.overheadOnly && stop.clearBelow);
  for (const y of [7, 8, 9]) assert.ok(view.anyPassable(5, y));
  // A wall that reaches the map boundary has no room-side mounting face.
  put(8, 8, 174);
  for (let y = 8; y < grid.h; y++) grid.data[8 + y * grid.w] = 7040;
  assert.equal(draw().view.tile(8, 8, 2), grid.tile(8, 8, 2));
});

test('a blast clears one car and rewind can restore it while the boarding lane is occupied', t => {
  const { grid, put, draw, coach } = station();
  coach(1, true);
  put(9, 3, 35, 1, 3);
  coach(10, true);
  const { props, models } = draw(), grove = plant(models);
  const oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot), cleared = [];
  let playerX = 1;
  const chaos = { on: true, occupied: (x, y) => x === playerX && y === 5, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.equal(world.byCell.has('1,5'), false);
  const blast = () => world.strike(props[0], 100, new Vector3(), null, 2, null, true);
  assert.ok(blast());
  assert.equal(blast(), false);
  assert.deepEqual(cleared, props[0].feet);
  assert.ok(before[0].length && snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(props.slice(1).map(snapshot), before.slice(1));
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
  // The same player one cell farther in would be trapped by the body.
  assert.ok(blast());
  playerX = 2;
  world.restore(0);
  assert.equal(world.waitingRestore.size, 1);
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  playerX = 1;
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});

test('every rolling stock and station prop has grounded geometry, wreckage and two finite cut halves', () => {
  for (const [k, w, h] of [[184, 8, 4], [216, 3, 5], [88, 8, 5], [344, 8, 5], [128, 8, 5], [35, 1, 3],
    [36, 4, 3], [67, 5, 3], [171, 2, 2], [6, 1, 3], [74, 1, 2], [66], [73], [30], [31], [173], [174]]) {
    const { put, draw, grid, coach } = station();
    if (k === 344) coach(2, true);
    else put(2, 1, k, w, h, k === 6 ? 0 : F.ALL);
    if (k === 184) put(7, 0, 181, 3);
    if (k === 173 || k === 174) grid.data[2 + grid.w] = 7048;
    const { models, props } = draw();
    assert.equal(models.length, 1, String(k));
    const { look } = models[0], model = propModel(look);
    assert.ok(Math.abs(model.wood.boundingBox.min.y) < 0.02, String(k));
    assert.ok(Math.abs(model.high - props[0].targets[0][3]) < 0.1, String(k));
    const halves = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(halves?.length, 2, String(k));
    for (const g of [model.wood, wreckOf(model, look), ...halves]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), String(k));
      g.dispose();
    }
  }
});
