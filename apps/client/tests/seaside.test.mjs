import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { seaSheet, seasideCourse } from '../src/world/seaside.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function terrace(sheet = seaSheet) {
  const width = 9, height = 9, n = width * height;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192);
  data.fill(2816, 0, n);
  flags[0] = 16;
  flags[6272] = flags[7136] = 15;
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(6).fill(''), sheet], flags: { data: flags },
  });
  function put(x, y, frame, flag, floor = 2816) {
    data[x + y * width] = floor;
    data[2 * n + x + y * width] = 256 + frame;
    flags[256 + frame] = flag;
  }
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 1, T, () => 2);
    assert.deepEqual(grid.data, before);
    for (const p of props) for (const [x, y] of p.cells) for (const bit of [1, 2, 4, 8])
      assert.equal(view.grid.passage(x, y, bit), grid.passage(x, y, bit));
    return { view, models, props };
  }
  return { grid, put, draw };
}

test('the transparent margin between a cornice and its return has no breakable rim', () => {
  const { grid, put, draw } = terrace();
  put(4, 3, 20, 15, 1588);
  put(4, 4, 28, 0);
  put(5, 4, 29, 15);
  assert.equal(seasideCourse(grid, 4, 4, seaSheet, 284), 'transparent plaster margin');
  assert.ok(!draw().props.some(p => p.cells.some(([x, y]) => x === 4 && y === 4)));
});

test('the gold portico owns both piers and the lintel, with a walkable middle', () => {
  const { put, draw } = terrace();
  put(2, 2, 64, 16);
  put(3, 2, 65, 0);
  put(4, 2, 66, 16);
  put(2, 3, 141, 15);
  assert.equal(draw().props.length, 0);
  put(4, 3, 143, 15);
  const { view, props: [arch] } = draw();
  assert.deepEqual(arch.feet, [[2, 3], [4, 3]]);
  assert.ok(view.grid.anyPassable(3, 3));
  assert.ok(arch.targets.find(([x]) => x === 3)[2] > 2);
  assert.equal(arch.material, 'stone');
});

test('the recessed door and cat medallion follow their own street elevation', () => {
  const { put, grid, draw } = terrace();
  put(1, 1, 244, 15, 7136);
  put(1, 2, 252, 0, 7136);
  put(4, 1, 174, 16, 7136);
  put(4, 2, 175, 16, 7136);
  grid.data[4 + grid.w * 3] = 7136;
  const { props: [door, relief], view, models } = draw();
  assert.ok(door.hung && door.clearBelow && relief.hung);
  assert.ok(view.grid.anyPassable(1, 2));
  assert.deepEqual(door.feet, [[1, 2]]);
  assert.equal(door.base, 1);
  assert.equal(relief.base, 1);
  assert.deepEqual(relief.feet, [[4, 3]]);
  assert.deepEqual(relief.cells, [[4, 2], [4, 1]]);
  assert.ok(relief.targets[0][1] > 3);
  for (const { look } of models) {
    const model = propModel(look);
    assert.equal(model.wood.boundingBox.min.y, 0);
    const halves = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    for (const geometry of [model.wood, wreckOf(model, look), ...halves]) {
      assert.ok(geometry?.attributes.position.count && geometry.attributes.position.array.every(Number.isFinite));
      geometry.dispose();
    }
  }
});

test('an overhead shop shade can share an independently breakable stair landing', () => {
  const { put, grid } = terrace();
  grid.tileset.tileset_names[7] = '地中海Tile_D';
  put(2, 3, 256 + 37, 16);
  put(2, 4, 256 + 53, 16);
  put(3, 4, 256 + 54, 16);
  put(3, 2, 253, 15, 6272);
  put(3, 3, 234, 0);
  grid.flags[550] = 16;
  const page = { id: 26, tile: 550, overhead: true };
  const { pieces, overlays } = marketView(grid, new Map([[3 + 3 * grid.w, page]]));
  assert.deepEqual(overlays, [page]);
  assert.equal(pieces.find(p => p.style === 'shadeLeft').cells.length, 4);
  assert.deepEqual(pieces.find(p => p.style === 'limeSteps').cells, [[3, 3]]);
});

test('rewinding a rim, landing or standard restores only that instance and its damage key', async t => {
  globalThis.addEventListener ||= () => {};
  const { Breakables } = await import('../src/combat/breakables.js');
  const { put, draw, grid } = terrace();
  put(2, 2, 130, 16);
  put(4, 2, 130, 16);
  put(2, 3, 24, 2);
  put(4, 3, 26, 4);
  put(5, 5, 254, 0, 6272);
  put(5, 6, 235, 0);
  const { props, models } = draw();
  assert.deepEqual(props.map(p => p.material), ['metal', 'metal', 'stone', 'stone', 'stone']);
  assert.ok(props[2].targets.every(([x]) => x < 2));
  assert.ok(props[3].targets.every(([x]) => x > 4));
  const grove = plant(models, { P: T }), previous = G.map;
  t.after(() => { G.map = previous; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  const world = new Breakables({ breach: { chaos: { on: true, occupied: () => true } } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {}; // The fixture has no particle renderer.
  assert.equal(new Set(props.map(p => world.key(p))).size, props.length);
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts = p.model.parts;
  }
  const snapshot = () => props.map(p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16)));
  const before = snapshot();
  for (const p of props) {
    assert.ok(world.strike(p, 100, new Vector3(), null, 2, null, true));
    const after = snapshot();
    for (const [i, other] of props.entries()) {
      if (p === other) assert.ok(after[i].length && after[i].every(m => !m.some(Boolean)));
      else assert.deepEqual(after[i], before[i]);
    }
    world.restore(0);
    assert.deepEqual(snapshot(), before);
    assert.equal(world.state.size, 0);
  }
});

test('retaining walls preserve district art, staircase surfaces and the open portal', () => {
  const { put, grid, draw } = terrace();
  put(2, 2, 33, 16);
  put(2, 3, 219, 16);
  put(2, 4, 227, 15, 1588);
  put(4, 4, 29, 15, 6272);
  put(5, 4, 254, 0, 6272);
  put(6, 5, 248, 15, 6272);
  put(7, 4, 241, 15, 6272);
  put(7, 5, 249, 0, 6272);
  const role = (x, y) => seasideCourse(grid, x, y, seaSheet, grid.tile(x, y, 2));
  assert.equal(role(7, 5), null);
  put(8, 5, 250, 15, 6272);
  assert.equal(role(7, 5), 'open plaster portal threshold');
  assert.equal(role(4, 4), 'plaster wall return');
  assert.equal(role(5, 4), 'plaster stair tread');
  assert.equal(seasideCourse(grid, 5, 4, 'Inside_B', 510), null);
  assert.equal(draw().view.grid.tile(2, 2, 2), 289);
});
