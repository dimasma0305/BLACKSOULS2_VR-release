import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { initAssets } from '../src/data/assets.js';
import { MapGrid, T, buildMapMesh } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { coveSheet, covePieces } from '../src/world/cove.js';
import { coveModels } from '../src/world/cove-models.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function scene(base = 768) {
  const width = 19, height = 13, n = width * height, data = new Uint16Array(n * 4);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + base / 256] = coveSheet;
  flags[0] = F.STAR;
  flags[6424] = flags[1569] = flags[2557] = F.ALL;
  data.fill(1554, 0, n);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, bed = 1554, top = 0) {
    const i = x + y * width;
    data[i] = bed;
    data[i + n] = top;
    data[i + 2 * n] = k + base;
    flags[k + base] = flag;
  }
  function draw(events) {
    const before = data.slice(), { grid: view, pieces } = marketView(grid, events), models = [], props = [];
    addMarketProps(pieces, models, props, () => 0, T, (x, y) => grid.tile(x, y, 0) === 6032 ? 4 : 0);
    assert.deepEqual(data, before);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { view, pieces, props, models };
  }
  return { grid, put, draw, data };
}

test('reef, raft, loot chests and boat have closed cuttable volumes with supported feet', () => {
  const { grid, put, draw } = scene();
  for (const [i, k] of [5, 6, 13, 14, 37, 38, 45, 46, 93, 101, 234].entries()) put(2 + i, 1, k, 0);
  for (const [i, k] of [20, 21, 22, 224, 246, 247].entries()) {
    put(1 + i, 3, k, F.STAR, 6424);
    put(1 + i, 4, k + 8);
  }
  for (const i of [0, 1]) for (const j of [0, 1]) {
    put(8 + i, 3 + j, 35 + i + j * 8);
    put(11 + i, 3 + j, 35 + i + j * 8, F.ALL, j ? 1554 : 6424);
  }
  for (const [i, k] of [53, 54, 61, 62, 69, 70, 90].entries()) put(2 + i, 7, k);
  for (const i of [0, 1]) put(10 + i, 7, 97 + i, F.ALL, 2557, 3192);
  for (const j of [0, 1]) for (const i of [0, 1, 2]) put(11 + i, 9 + j, 220 + i + 8 * j, F.ALL, 6032);
  put(6, 9, 94, F.ALL, 1569);
  put(6, 10, 102, F.ALL, 1569);
  put(8, 10, 102, F.ALL, 2557);
  const events = new Map([[7 * grid.w + 2, { id: 4, tile: 678 }]]);
  const { props, view, models, pieces } = draw(events);
  const at = (x, y) => props.find(p => p.feet.some(([a, b]) => a === x && b === y));
  for (const style of Object.keys(coveModels)) assert.ok(models.some(m => m.look.style === style), style);
  assert.deepEqual(events.get(7 * grid.w + 2), { id: 4, tile: 678 });
  assert.equal(at(2, 7).material, 'metal');
  assert.equal(at(9, 3).material, 'stone');
  assert.equal(at(9, 3).feet.length, 4);
  assert.equal(at(11, 4).feet.length, 2);
  assert.equal(at(11, 4).cells.length, 4);
  assert.equal(view.tile(11, 3, 0), 6424);
  assert.equal(at(11, 9).base, 4);
  assert.equal(at(11, 9).cells.length, 6);
  assert.equal(view.tile(11, 9, 0), 6032);
  assert.equal(view.tile(10, 7, 1), 3192);
  assert.equal(view.tile(8, 10, 0), 2557);
  assert.ok(!view.anyPassable(6, 9) && !view.anyPassable(8, 10));
  for (let x = 2; x <= 12; x++) assert.ok(view.anyPassable(x, 1) && at(x, 1).clearBelow);
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look), p = props[i], name = look.style + '/' + look.pose;
    assert.ok(pieces[i].cove);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.004, name);
    assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.003, name);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, name);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), name);
      g.dispose();
    }
  }
  const reserved = new Set([9 * grid.w + 12]), extras = [];
  covePieces(grid, extras, reserved);
  assert.ok(!extras.some(p => p.pose === 220));
  assert.ok(!reserved.has(10 * grid.w + 13));
});

test('cave fittings close in their own damage course and retain installed art', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const k of [4, 7, 12, 15, 23, 31, 88]) {
    const tile = 768 + k, kind = wallFixture(coveSheet, tile);
    assert.ok(kind);
    let faces = 0, art = 0;
    fitWall(kind, tile, corners, (mat, vs, lights, normal) => {
      assert.ok(normal.every(Number.isFinite) && lights.every(Number.isFinite));
      for (const [x, y, z] of vs) assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1 && z >= 0 && z <= 0.25);
      faces++;
    }, (...rgb) => rgb, () => art++);
    assert.equal(art, 1);
    assert.ok(faces > 8);
  }
});

test('removing a parallax stone leaves a walkable base but never extends the neighbouring void', async t => {
  const previous = globalThis.document;
  globalThis.document = { createElement: () => ({ width: 32, height: 32,
    getContext: () => new Proxy({ createLinearGradient: () => ({ addColorStop() {} }),
      createRadialGradient: () => ({ addColorStop() {} }),
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }) },
      { get: (target, key) => target[key] || (() => {}) }),
  }) };
  t.after(() => { if (previous) globalThis.document = previous; else delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] }));
  await initAssets();
  const { grid, data, put, draw } = scene();
  put(5, 5, 13, 0, 0);
  data[5 * grid.w + 6] = 0;
  const { view, pieces } = draw();
  assert.equal(pieces.length, 1);
  assert.ok(pieces[0].parallaxFloor && view.anyPassable(5, 5));
  assert.equal(view.tile(5, 5, 2), 0);
  const mesh = await buildMapMesh(grid, { solidArt: true });
  t.after(() => mesh.dispose());
  assert.ok(!mesh.isVoid(5, 5) && !mesh.isSolid(5, 5));
  assert.ok(mesh.isVoid(6, 5));
  assert.equal(mesh.floorAt(5, 5), mesh.floorAt(5, 4));
});

test('loose shore stones break and rewind separately without writing the floor or event', t => {
  const { grid, put, draw } = scene(0);
  put(5, 5, 6, 0, 0);
  put(6, 5, 13, 0, 0);
  const { props, models } = draw(), grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot);
  const chaos = { on: true, occupied: () => true, clearTile: () => assert.fail('floor altered') };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(props[1]), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
