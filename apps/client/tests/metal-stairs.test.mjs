import test from 'node:test';
import assert from 'node:assert/strict';
import { initAssets } from '../src/data/assets.js';
import { MapGrid, buildMapMesh } from '../src/world/mapmesh.js';
import { meshHintOptions } from '../src/world/mapbuild.js';
import { hidePart, showPart } from '../src/world/breakables.js';
import { wardFloor, wardProjections, wardProjection } from '../src/world/ward-fittings.js';

async function environment(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 32, height: 32,
    getContext: () => new Proxy({ getImageData(_x, _y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < data.length; i += 4) data.set([110, 115, 120, 255], i);
      return { data };
    } }, { get: (target, key) => key in target ? target[key] : () => {} }),
  }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] })); await initAssets();
}

function stairs() {
  const w = 90, h = 40, data = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  const set = (x, y, z, tile) => { data[x + y * w + z * w * h] = tile; };
  flags[0] = 16; flags[6833] = 15; for (const t of [7378, 7376, 7384]) flags[t] = 15;
  for (let x = 77; x <= 87; x++) {
    for (const y of [32, 33]) set(x, y, 0, 1567);
    for (let y = 28; y <= 31; y++) set(x, y, 0, y === 28 ? 7378 : y === 31 ? 7384 : 7376);
  }
  for (let x = 80; x <= 84; x++) set(x, 27, 0, 6833);
  for (let x = 81; x <= 83; x++) for (let y = 28; y <= 31; y++) set(x, y, 2, (y < 30 ? 4 : y === 30 ? 12 : 20) + x - 81);
  const map = { width: w, height: h, data: { data }, parallax_name: '', parallax_show: false };
  const grid = new MapGrid(map, { tileset_names: Array(9).fill(''), flags: { data: flags } });
  // A separately established lower room is two tiles below the doorway. All
  // textures and surrounding layout are synthetic; no original game is loaded.
  return { grid, data, flags, lowerRoom: [77, 32, 87, 33, -2, -2] };
}
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-5, `${a} != ${b}`);

test('ward stairs stay open beyond the reach mask and balcony boards rewind independently', async t => {
  await environment(t);
  const { grid, data, lowerRoom } = stairs(), hints = meshHintOptions(313);
  grid.tileset.tileset_names[5] = 'クリミア (3)';
  const set = (x, y, k) => { data[(grid.h * 2 + y) * grid.w + x] = k; };
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) set(5 + i, 3 + j, (j === 3 ? 32 : 24) + i);
  set(6, 2, 25);
  assert.equal(wardFloor(grid, 6, 2, 25), 'balcony sill');
  set(5, 3, 0);
  assert.equal(wardFloor(grid, 6, 2, 25), null);
  set(5, 3, 24);
  const before = data.slice(), reach = new Uint8Array(grid.w * grid.h).fill(1);
  for (let y = 29; y <= 31; y++) reach.fill(0, grid.w * y + 81, grid.w * y + 84);
  const mesh = await buildMapMesh(grid, { ...hints, floorHints: [...hints.floorHints, lowerRoom], solidArt: true, reach });
  t.after(() => mesh.dispose());
  for (let y = 28; y <= 31; y++) {
    assert.equal(mesh.isSolid(82, y), false);
    assert.equal(mesh.bridgeSurface(82, y), 'metal');
    assert.ok(mesh.floorParts(82, y).length);
  }
  assert.equal(mesh.isSolid(80, 29), true);
  near(mesh.floorAt(82, 31), -1.5);
  for (let y = 2; y <= 6; y++) assert.equal(mesh.bridgeSurface(6, y), 'wood');
  const parts = mesh.floorParts(6, 5), lane = mesh.floorParts(5, 5);
  const indices = list => list.map(p => p.geometry.index.array.slice(p.start, p.start + p.count));
  const original = indices(parts), other = indices(lane);
  assert.ok(parts.length && lane.length && original[0].length > 6);
  for (const p of parts) hidePart(p);
  assert.ok(indices(parts).every(a => new Set(a).size === 1));
  assert.deepEqual(indices(lane), other);
  for (const p of parts) showPart(p);
  assert.deepEqual(indices(parts), original);
  assert.deepEqual(data, before);
});

test('a shop awning projects only across a complete drawing and supported front', () => {
  const { grid, data } = stairs();
  grid.tileset.tileset_names[8] = 'クリミア (6)';
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 2; j++) data[(grid.h * 2 + j) * grid.w + i] = 768 + j * 8 + i;
    for (let j = 1; j <= 4; j++) data[grid.w * j + i] = j === 1 ? 6257 : 5504;
  }
  const a = wardProjections(grid, new Set());
  assert.equal(a.hidden.size, 12);
  assert.equal(a.fronts.size, 6);
  const mats = [];
  wardProjection(a.fronts.get(grid.w * 4), [[0, 3, 0], [0, 1.5, 0], [1.5, 1.5, 0], [1.5, 3, 0]],
    (mat, vertices, light, normal) => {
      if (Number.isInteger(mat)) mats.push(mat);
      assert.ok(vertices.every(([x, y, z]) => x >= 0 && x <= 1.5 && y > 1.5 && z >= 0 && z < 1.5));
      near(Math.hypot(...normal), 1);
    }, (...rgb) => rgb, tile => tile);
  assert.deepEqual(mats, [768, 776]);
  assert.equal(wardProjections(grid, new Set([2])).hidden.size, 0);
  data[3 * grid.w + 3] = 0;
  assert.equal(wardProjections(grid, new Set()).hidden.size, 0);
});

test('the flight owns its treads, risers and sides separately from the landing and next lane', async t => {
  await environment(t);
  const { grid, lowerRoom } = stairs(), hints = meshHintOptions(313);
  for (const solidArt of [true, false]) {
    const mesh = await buildMapMesh(grid, { ...hints, floorHints: [...hints.floorHints, lowerRoom], solidArt });
    t.after(() => mesh.dispose());
    near(mesh.floorAt(82, 31), -1.5);
    assert.equal(mesh.isSlope(82, 30), false);
    assert.deepEqual(mesh.floorParts(82, 30), []);
    const parts = mesh.floorParts(82, 31), lane = mesh.floorParts(81, 31);
    const indices = list => list.map(p => p.geometry.index.array.slice(p.start, p.start + p.count));
    const original = indices(parts), other = indices(lane);
    assert.equal(parts.reduce((n, p) => n + p.count / 6, 0), solidArt ? 39 : 1);
    for (const p of parts) hidePart(p);
    assert.ok(indices(parts).every(a => new Set(a).size === 1));
    assert.deepEqual(indices(lane), other);
    for (const p of parts) showPart(p);
    assert.deepEqual(indices(parts), original);
  }
});

test('side stairs meet both landings in either direction without promoting forest or river inclines', async t => {
  await environment(t);
  const { grid, data } = stairs();
  data.fill(0); data.fill(2816, 0, grid.w * grid.h);
  const mesh = await buildMapMesh(grid, { ...meshHintOptions(165), solidArt: true });
  t.after(() => mesh.dispose());
  for (const x of [12, 14, 15, 23, 26]) {
    assert.ok(mesh.isCrossStair(x, 9) && mesh.isSlope(x, 9));
    assert.equal(mesh.floorParts(x, 9).reduce((n, p) => n + p.count / 6, 0), 19);
    for (const edge of [x - 0.5, x + 0.5]) near(mesh.floorAt(edge - 1e-6, 9), mesh.floorAt(edge + 1e-6, 9));
  }
  near(mesh.floorAt(14, 9), 0.75); near(mesh.floorAt(24, 9), 0.75);
  near(mesh.floorAt(13.5, 9), 1); near(mesh.floorAt(24.5, 9), 1);
  assert.deepEqual(meshHintOptions(161).stairFloors, []);
  assert.ok(meshHintOptions(31).stairFloors.every(([x]) => x === 89));
});

test('a transfer-door stair without an upper room joins both flights and its middle landing continuously', async t => {
  await environment(t); const { grid, data, flags, lowerRoom } = stairs(), beforeData = data.slice(), beforeFlags = flags.slice();
  const hints = meshHintOptions(313);
  const mesh = await buildMapMesh(grid, { ...hints, floorHints: [...(hints.floorHints || []), lowerRoom], analysisOnly: true });
  for (let x = 81; x <= 83; x++) {
    near(mesh.floorAt(x, 27.500001), 0); near(mesh.floorAt(x, 31.499999), -2);
    for (let y = 28; y <= 31; y++) {
      assert.equal(grid.passable(x, y, 2), true); assert.equal(grid.passable(x, y, 8), true);
      assert.equal(mesh.isSolid(x, y), false); assert.equal(mesh.isPit(x, y), false);
      near(mesh.floorAt(x, y + 0.499999), mesh.floorAt(x, y + 0.500001));
    }
    near(mesh.floorAt(x, 29.500001), -1); near(mesh.floorAt(x, 30.499999), -1);
    assert.ok(mesh.floorAt(x, 28) > mesh.floorAt(x, 29)); assert.ok(mesh.floorAt(x, 30) > mesh.floorAt(x, 31));
  }
  assert.equal(mesh.isSolid(80, 29), true, 'the stair profile cannot open its neighboring wall');
  near(mesh.floorAt(79, 32), -2); near(mesh.floorAt(85, 33), -2);
  assert.deepEqual(data, beforeData); assert.deepEqual(flags, beforeFlags, 'only presentation heights change');
});

test('a source-specific stair profile leaves unrelated maps and ordinary sustained wall faces untouched', async t => {
  await environment(t); const { grid, lowerRoom } = stairs();
  const mesh = await buildMapMesh(grid, { ...meshHintOptions(314), floorHints: [lowerRoom], analysisOnly: true });
  // (walkable wall-side cells take the level of the floor beside them, in turn - no profiled landing between)
  near(mesh.floorAt(82, 30), -2); near(mesh.floorAt(82, 31), -2);
  assert.equal(mesh.isSolid(80, 29), true);
  assert.equal(meshHintOptions(314).floorHints, null);
});
