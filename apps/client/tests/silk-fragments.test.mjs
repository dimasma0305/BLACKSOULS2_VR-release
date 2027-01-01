import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { silkSheet, silkPieces, silkStain } from '../src/world/silk.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function room(base = 0) {
  const w = 14, h = 10, size = w * h;
  const flags = new Uint16Array(8192), names = Array(9).fill(''), data = new Uint16Array(size * 4);
  names[5 + base / 256] = silkSheet;
  flags[0] = F.STAR;
  for (const t of [6466, 6472, 7552, 6004, 6012, 1536, 4324]) flags[t] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = 0, floor = 2816, bed = 0) {
    const i = x + y * w;
    data[i] = floor;
    data[i + size] = bed;
    if (!k) return;
    data[i + 2 * size] = base + k;
    flags[base + k] = flag;
  }
  function draw() {
    const copy = data.slice(), scene = marketView(grid), models = [], props = [];
    addMarketProps(scene.pieces, models, props, () => 0, T, (x, y) => grid.anyPassable(x, y) ? 0 : 2);
    assert.deepEqual(copy, data);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    for (const [i, { look }] of models.entries()) {
      if (look.style === 'floorWeb') continue; // Complete square, covered by walkways.test.mjs.
      const p = props[i], m = propModel(look);
      assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.021, look.style);
      assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.025, look.style);
      const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
      assert.equal(cut?.length, 2, look.style);
      for (const g of [m.wood, wreckOf(m, look), ...cut]) {
        assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
        g.dispose();
      }
      for (const [x, y] of p.cells) {
        assert.equal(scene.grid.tile(x, y, 2), 0);
        assert.equal(scene.grid.anyPassable(x, y), grid.anyPassable(x, y));
      }
    }
    return { ...scene, props, models };
  }
  return { grid, put, draw };
}

test('blood adheres to raised slabs without changing the original approach directions', () => {
  const { grid, put, draw } = room();
  put(3, 4, 6, 8, 3728, 4304);
  put(6, 7, 4, F.STAR, 3744, 4320);
  put(2, 5, 19, 0, 6466);
  const before = [1, 2, 4, 8].map(bit => grid.passage(3, 4, bit));
  assert.equal(silkStain(grid, 3, 4, 6), 'blood pool decal');
  assert.equal(silkStain(grid, 6, 7, 4), 'blood pool decal');
  assert.equal(silkStain(grid, 2, 5, 19), 'wall stain');
  assert.equal(silkStain(grid, 6, 7, 260), undefined);
  const view = draw();
  assert.deepEqual([1, 2, 4, 8].map(bit => view.grid.passage(3, 4, bit)), before);
});

test('frayed web margins keep the painting over the corridor and reject internal holes', () => {
  const { put, draw, grid } = room();
  for (let j = 0; j < 4; j++) {
    put(1, 1 + j, 0, F.ALL, 7552);
    put(10, 1 + j, 0, F.ALL, 7552);
    for (let i = 0; i < 2; i++) put(2 + i, 1 + j, 158 + i + 8 * j);
    for (let i = 0; i < 3; i++) put(7 + i, 1 + j, 152 + i + 8 * j);
  }
  for (let j = 0; j < 2; j++) {
    put(2, 6 + j, 0, F.ALL, 7552);
    put(3, 6 + j, 199 + 8 * j);
    put(5, 6 + j, 198 + 8 * j);
    put(6, 6 + j, 0, F.ALL, 7552);
    for (let i = 0; i < 2; i++) put(8 + i, 6 + j, 214 + i + 8 * j);
  }
  put(8, 8, 230);
  put(9, 8, 231);
  const scene = draw();
  assert.equal(scene.grid.tile(9, 8, 2), 231);
  assert.equal(scene.pieces.filter(p => p.style === 'silkPatch').length, 5);
  assert.ok(scene.props.every(p => p.overheadOnly && p.clearBelow));
  const occupied = new Set([2 + 3 * grid.w]), pieces = [];
  silkPieces(grid, pieces, occupied);
  assert.ok(!pieces.some(p => p.pose === 158));
  assert.ok(!occupied.has(3 + grid.w));
});

test('stepped webs, shale and damaged sack racks keep their underlying walls and supports', () => {
  const { put, draw } = room(768);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++)
    put(1 + i, 1 + j, 156 + i + j * 8, F.ALL, j === 3 ? 6466 : j === 2 ? 7552 : 1536);
  for (const [i, k] of [217, 218, 219].entries()) {
    put(7 + i, 1, k, k === 217 ? F.ALL : F.STAR, 6004);
    put(7 + i, 2, k + 8, k === 219 ? F.ALL : F.STAR, 6012);
  }
  for (let i = 0; i < 3; i++) {
    put(1 + i, 6, 147 + i, F.ALL, 0);
    put(7 + i, 6, 139 + i, F.ALL, 0, 4324);
  }
  const { pieces, props, grid } = draw();
  assert.equal(pieces.filter(p => p.style === 'silkCourse').length, 12);
  assert.equal(grid.tile(1, 4, 2), 768 + 180);
  const rack = props.filter((p, i) => pieces[i].style === 'hangingSack');
  assert.deepEqual(rack.map(p => p.feet[0]), [[7, 1], [8, 2], [9, 2]]);
  assert.ok(rack.every(p => p.base === 2 && p.overheadOnly));
  const debris = props.filter(p => p.y === 6);
  assert.equal(debris.length, 6);
  assert.ok(debris.every(p => p.material === 'stone'));
  assert.ok(debris.filter(p => p.x < 5).every(p => !p.overheadOnly));
  assert.ok(debris.filter(p => p.x >= 7).every(p => p.overheadOnly));
  assert.equal(grid.tile(7, 6, 1), 4324);
  assert.equal(pieces.filter(p => p.parallaxFloor).length, 3);
});

test('suspended threads leave the floor and blank margins alone, then restore after a cut', t => {
  const { put, draw, grid } = room();
  for (let i = 0; i < 3; i++) {
    put(2 + i, 1, 189 + i, F.STAR, 6466);
    put(2 + i, 2, 0, 0, 6472);
    put(2 + i, 6, 189 + i, F.STAR);
  }
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++)
    put(7 + i, 1 + j, 187 + i + j * 8, F.STAR, j < 2 ? 6466 : 2816);
  const { props, models, grid: view } = draw();
  const [line, drape, span] = props;
  assert.equal(props.length, 3);
  assert.deepEqual(line.supports, [[2, 2], [4, 2]]);
  assert.ok(line.base * T >= 2.1 && line.y > 2.5);
  assert.equal(drape.cells.length, 6);
  assert.equal(view.tile(7, 1, 2), 187);
  assert.equal(view.tile(7, 2, 2), 195);
  assert.deepEqual(span.supports, [[2, 6], [4, 6]]);
  assert.ok(span.targets.filter(t => t[0] === 3).every(t => t[2] >= 2.1));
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
  const chaos = { on: true, occupied: () => true, clearTile: () => assert.fail('lane changed') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.equal(world.byCell.size, 0);
  assert.ok(world.strike(span, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(span).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(drape), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
