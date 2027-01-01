import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { streetSheet, streetSurface } from '../src/world/bell-street.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function street(sheet = streetSheet) {
  const width = 14, height = 10, n = width * height;
  const data = new Uint16Array(n * 4), flags = new Uint16Array(8192);
  data.fill(2816, 0, n);
  flags[0] = 16;
  for (const t of [2644, 3008, 4448, 4786, 4888]) flags[t] = 15;
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(6).fill(''), sheet], flags: { data: flags },
  });
  const put = (x, y, k, flag = 15, bed = 2816) => {
    data[x + width * y] = bed;
    data[x + width * y + 2 * n] = k + 256;
    flags[k + 256] = flag;
  };
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    const pieces = view.pieces.filter(p => p.street);
    addMarketProps(pieces, models, props, () => 0, T, () => 2);
    const owned = pieces.flatMap(p => p.cells.map(String));
    assert.equal(owned.length, new Set(owned).size);
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    for (const p of pieces) for (const [x, y] of p.cells) for (const bit of [1, 2, 4, 8])
      assert.equal(view.grid.passage(x, y, bit), grid.passage(x, y, bit));
    assert.deepEqual(grid.data, before);
    return { view, pieces, props, models };
  }
  return { grid, put, draw };
}

test('blocked paving keeps its passability while both kinds of handcart own their shafts', () => {
  const { put, draw } = street();
  for (let i = 0; i < 3; i++) {
    put(2 + i, 2, 76 + i, 15, 3008);
    put(2 + i, 3, 84 + i, 15, 3008);
    put(8 + i, 2, 93 + i, 15, 3008);
    put(8 + i, 3, 101 + i, 15, 3008);
  }
  assert.equal(draw().pieces.length, 0);
  put(5, 3, 87, 15, 3008);
  put(7, 3, 100, 15, 3008);
  const { pieces, props, view } = draw();
  assert.deepEqual(pieces.map(p => p.style), ['potteryCart', 'snowCart']);
  assert.deepEqual(props.map(p => p.feet.at(-1)), [[5, 3], [7, 3]]);
  assert.deepEqual(props.map(p => p.x), [3, 9]);
  assert.equal(view.grid.tile(5, 3, 0), 3008);
  assert.ok(!view.grid.anyPassable(5, 3));
});

test('a setback tower must leave the open row behind it and never claim a missing course', () => {
  const { put, draw } = street();
  for (let i = 0; i < 2; i++) {
    put(2 + i, 0, 216 + i, 16);
    put(2 + i, 1, 224 + i, 16);
    put(2 + i, 2, 232 + i);
  }
  assert.equal(draw().pieces.length, 0);
  put(2, 3, 240);
  assert.equal(draw().pieces.length, 0);
  put(3, 3, 241);
  const { props: [tower], view } = draw();
  assert.deepEqual(tower.feet, [[2, 2], [3, 2]]);
  assert.equal(view.grid.tile(2, 3, 2), 496);
  assert.ok(view.grid.anyPassable(2, 1));
  assert.equal(tower.material, 'stone');
});

test('chain, laundry, snow, wheel and spear rack have grounded geometry and real slice halves', () => {
  const { put, draw } = street();
  put(1, 1, 61, 15, 4888);
  put(2, 1, 161, 15, 4888);
  put(3, 1, 162, 15, 4888);
  put(5, 1, 116, 15, 4888);
  put(5, 2, 124);
  for (const i of [0, 1]) {
    put(7 + i, 1, 6 + i, 16);
    put(7 + i, 2, 14 + i);
    put(10 + i, 1, 243 + i, i ? 16 : 15, 4448);
    put(10 + i, 2, 251 + i, 15, 4448);
  }
  const { models, props } = draw();
  assert.deepEqual(models.map(m => m.look.style), ['bellWheel', 'bellChain', 'bellHook', 'bellLaundry', 'bellDrift']);
  assert.deepEqual(props[1].targets.map(t => t[1]), [1.5, 1.5]);
  assert.ok(props[3].targets[0][2] > 1);
  for (const [i, { look }] of models.entries()) {
    const model = propModel(look);
    assert.ok(Math.abs(model.wood.boundingBox.min.y) < 0.01, look.style);
    assert.ok(Math.abs(model.high - props[i].targets[0][3]) < 0.08, look.style);
    const halves = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    for (const g of [model.wood, wreckOf(model, look), ...halves]) {
      assert.ok(g?.attributes.position.count && g.attributes.position.array.every(Number.isFinite), look.style);
      g.dispose();
    }
  }
});

test('a grate breaks and rewinds independently while its walkable surface stays open', async t => {
  globalThis.addEventListener ||= () => {};
  const { Breakables } = await import('../src/combat/breakables.js');
  const { grid, put, draw } = street();
  for (const x of [1, 5]) for (let i = 0; i < 2; i++) {
    put(x + i, 2, 222 + i, 0);
    put(x + i, 3, 230 + i, 0);
  }
  const { props, models } = draw(), previous = G.map, grove = plant(models);
  t.after(() => { G.map = previous; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts = p.model.parts;
    assert.ok(p.clearBelow && p.overheadOnly);
    assert.equal(p.material, 'metal');
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot);
  const world = new Breakables({ breach: { chaos: { on: true, occupied: () => true } } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(props[1]), before[1]);
  world.restore(0);
  assert.deepEqual(props.map(snapshot), before);
  assert.equal(world.ways.size, 0);
  assert.ok(grid.anyPassable(1, 2));
});

test('the landing board and underpass use only the verified winter sheet and neighbouring tiles', () => {
  const { grid, put } = street();
  put(2, 4, 12, 0, 4786);
  put(6, 4, 145, 0);
  const role = x => streetSurface(grid, x, 4, streetSheet, grid.tile(x, 4, 2));
  assert.equal(role(2), 'landing plank');
  assert.equal(role(6), null);
  put(5, 4, 144);
  put(7, 4, 146);
  put(6, 3, 137);
  assert.equal(role(6), 'open snowy threshold');
  assert.equal(streetSurface(grid, 6, 4, 'Inside_B', 401), null);
});
