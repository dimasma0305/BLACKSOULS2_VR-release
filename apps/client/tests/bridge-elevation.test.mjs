import test from 'node:test';
import assert from 'node:assert/strict';
import { initAssets } from '../src/data/assets.js';
import { MapGrid, buildMapMesh } from '../src/world/mapmesh.js';
import { bridgeSides, brokenDeck, isBridgeDeckTile, parapet, parapetView, PARAPET_HEIGHT } from '../src/world/bridges.js';
import { floorHints } from '../src/world/maphints.js';

const namesFor = (sheet = 'VXTileE', slot = 8) => { const names = Array(9).fill(''); names[slot] = sheet; return names; };
async function environment(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({
    width: 32, height: 32,
    getContext: () => new Proxy({ getImageData(_x, _y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < data.length; i += 4) data.set([130, 120, 90, 255], i);
      return { data };
    } }, { get: (target, key) => key in target ? target[key] : () => {} }),
  }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] }));
  await initAssets();
}

test('a grate, plank and stone crossing own separate faces from their water beds', async t => {
  await environment(t);
  const width = 9, height = 7, n = width * height;
  const data = new Int16Array(n * 4), flags = new Int16Array(8192);
  data.fill(2048, 0, n);
  flags[0] = 16;
  flags[2048] = 15;
  const names = namesFor('Dungeon_B', 6);
  names[7] = 'evilcastle_C';
  const samples = [[2, 256 + 39, 'metal'], [4, 256 + 33, 'wood'], [6, 512 + 33, 'stone']];
  for (const [x, id] of samples) data[2 * n + 3 * width + x] = id;
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const mesh = await buildMapMesh(grid, { solidArt: true });
  t.after(() => mesh.dispose());
  for (const [x, id, material] of samples) {
    const deck = mesh.floorParts(x, 3);
    const bed = mesh.waters.find(p => p.x === x && p.y === 3);
    assert.ok(deck.length && bed?.parts.length, id);
    assert.equal(mesh.bridgeSurface(x, 3), material);
    assert.ok(grid.anyPassable(x, 3) && !mesh.isSolid(x, 3));
    for (const a of deck) for (const b of bed.parts)
      assert.ok(a.geometry !== b.geometry || a.start + a.count <= b.start || b.start + b.count <= a.start);
  }
});

test('blank wagon margins stay at street level while an inn and a river house keep their supports', async t => {
  await environment(t);
  const width = 17, height = 12, n = width * height;
  const data = new Int16Array(n * 4), flags = new Int16Array(8192);
  data.fill(1581, 0, n);
  flags[0] = 16;
  flags[2624] = 15;
  const put = (x, y, k) => {
    data[2 * n + x + width * y] = 256 + k;
    flags[256 + k] = k === 128 ? 0 : 15;
  };
  for (let y = 0; y < 9; y++) for (const x of [0, 1]) put(x, y, 80);
  for (let y = 0; y < 7; y++) for (let x = 0; x < 4; x++) put(4 + x, y, 80 + x + 8 * y);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 4; x++) {
    data[11 + x + width * y] = 2624;
    put(11 + x, y, 220 + x + 8 * y);
  }
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: namesFor('City_TileC', 6), flags: { data: flags } });
  const mesh = await buildMapMesh(grid, { solidArt: true, analysisOnly: true });
  for (let y = 0; y < 9; y++) for (const x of [0, 1]) {
    assert.ok(!grid.anyPassable(x, y));
    assert.ok(!mesh.isSolid(x, y) && !mesh.isStackCell(x, y));
  }
  assert.ok(mesh.isSolid(4, 0) && mesh.isSolid(4, 5));
  assert.ok(grid.anyPassable(4, 6) && !mesh.isSolid(4, 6));
  assert.ok(mesh.isSolid(11, 0) && mesh.isSolid(14, 4));
  assert.equal(grid.tile(14, 4, 0), 2624);
});

test('a breakable pool lip and a narrow cascade keep upper water above the lower landing', async t => {
  await environment(t);
  const w = 15, h = 16, n = w * h, flags = new Int16Array(8192), data = new Int16Array(n * 4);
  flags[0] = 16;
  for (const k of [245, 252, 255, 2048, 2675, 7808]) flags[k] = 15;
  data.fill(2048, 0, n);
  data.fill(2144, n, 2 * n);
  for (let y = 6; y < h; y++) data[2 * n + 3 + y * w] = y === 6 ? 255 : 245;
  for (let x = 4; x < w; x++) {
    if (x !== 9) data[2 * n + x + 6 * w] = 252;
    for (let y = 7; y < 11; y++) {
      data[x + y * w] = x === 9 ? 2675 : 7808;
      data[n + x + y * w] = 0;
    }
  }
  const grid = new MapGrid({ width: w, height: h, data: { data } },
    { tileset_names: namesFor('VXTileB', 5), flags: { data: flags } });
  const mesh = await buildMapMesh(grid, { solidArt: true, analysisOnly: true });
  assert.equal(mesh.floorAt(9, 5) - mesh.floorAt(9, 13), 4);
  assert.equal(mesh.floorAt(3, 13), mesh.floorAt(9, 5));
  assert.equal(grid.anyPassable(3, 13), false);
});

function citySpan() {
  const w = 9, h = 10, data = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  const names = namesFor('City_TileD', 7);
  names[3] = 'TileA4';
  const grid = new MapGrid({ width: w, height: h, data: { data }, parallax_name: 'Sky1', parallax_show: true },
    { tileset_names: names, flags: { data: flags } });
  const set = (x, y, z, tile) => { data[x + y * w + z * w * h] = tile; };
  flags[0] = flags[745] = 16;
  for (const id of [721, 753, 736, 5754, 6371, 6374, 6369, 6372, 6377, 6380]) flags[id] = 15;
  for (let x = 1; x < w - 1; x++) {
    for (let y = 1; y <= 4; y++) set(x, y, 0, 1581);
    set(x, 1, 2, 721); set(x, 2, 2, 729); set(x, 4, 2, 745); set(x, 5, 2, 753);
    set(x, 6, 0, 5754);
  }
  for (const [i, tile] of [6371, 6369, 6369, 6377].entries()) {
    set(3, 6 + i, 0, tile); set(4, 6 + i, 0, tile + 3);
  }
  return { grid, set };
}

test('stone bridge paint folds into isolated low walls and vertical piers without editing the map', async t => {
  await environment(t);
  const { grid } = citySpan(), before = grid.data.slice();
  const sides = bridgeSides(grid), view = parapetView(grid, sides);
  assert.equal(sides.size, 14);
  assert.equal(view.tile(3, 9, 0), 0);
  assert.equal(view.tile(2, 6, 0), 0);
  assert.equal(view.tile(3, 4, 2), 0);
  assert.equal(view.tile(3, 4, 0), 1581);
  const mesh = await buildMapMesh(grid, { solidArt: true });
  for (const y of [1, 5]) {
    assert.ok(mesh.isSolid(3, y));
    assert.equal(mesh.wallSurface(3, y), 'stone');
    assert.ok(Math.abs(mesh.solidTopAt(3, y) - PARAPET_HEIGHT - mesh.floorAt(3, 3)) < 1e-5);
    assert.ok(mesh.wallParts(3, y).length);
  }
  for (const y of [2, 3, 4]) assert.ok(!mesh.isSolid(3, y) && grid.anyPassable(3, y));
  assert.ok(!mesh.isSolid(3, 8));
  assert.deepEqual(grid.data, before);
});

test('partial crossings, ordinary bank walls and marked pier rows stay independent', () => {
  const { grid, set } = citySpan();
  set(3, 8, 3, 256);
  set(2, 7, 0, 1581);
  set(1, 2, 2, 0);
  set(5, 4, 0, 5754);
  set(6, 3, 2, 736);
  const sides = bridgeSides(grid), view = parapetView(grid, sides);
  assert.equal(view.tile(4, 9, 0), 6380);
  assert.equal(view.tile(2, 6, 0), 5754);
  assert.equal(view.region(3, 8), 1);
  for (const [x, y] of [[1, 1], [5, 5], [6, 3]]) assert.ok(!sides.has(x + grid.w * y));
});

test('stone coping meets either end of a sloped lane and all exposed faces wind outward', () => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const points = [];
    parapet((texture, vertices, shade, normal) => {
      points.push(...vertices);
      const [a, b, c] = vertices, u = b.map((v, i) => v - a[i]), v = c.map((n, i) => n - a[i]);
      const cross = u.map((_, i) => u[(i + 1) % 3] * v[(i + 2) % 3] - u[(i + 2) % 3] * v[(i + 1) % 3]);
      assert.ok(normal.reduce((s, n, i) => s + n * cross[i], 0) > 0);
    }, 0, 0, { dx, dy, pier: 4 }, 0, dx ? 1 : 0, 1, {}, {});
    assert.equal(Math.max(...points.map(p => p[1])), (dx ? 1 : 0) + PARAPET_HEIGHT);
    assert.equal(Math.min(...points.map(p => p[1])), -4);
  }
});

function banks({ deck = 870, sheet = 'VXTileE', blocked = false } = {}) {
  const w = 16, h = 13, data = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  const ground = 2816, wallNorth = 6562, wallSouth = 6568;
  flags[0] = 16; flags[wallNorth] = flags[wallSouth] = 15; flags[deck] = blocked ? 15 : 0;
  const set = (x, y, z, tile) => { data[x + y * w + z * w * h] = tile; };
  for (let x = 1; x <= 14; x++) {
    for (let y = 1; y <= 4; y++) set(x, y, 0, ground);
    for (let y = 7; y <= 9; y++) set(x, y, 0, ground);
    set(x, 5, 0, wallNorth); set(x, 6, 0, wallSouth);
  }
  for (let x = 6; x <= 8; x++) for (const y of [5, 6]) set(x, y, 2, deck);
  const grid = new MapGrid({ width: w, height: h, data: { data }, parallax_name: 'water1', parallax_show: true },
    { tileset_names: namesFor(sheet), flags: { data: flags } });
  return { grid, data, flags };
}

test('rail sections follow adjacent planks without filling a broken lane or lowering a landing', async t => {
  await environment(t);
  const { grid, data, flags } = banks({});
  const index = (x, y) => x + y * grid.w, layer = 2 * grid.w * grid.h;
  flags[869] = flags[878] = 15;
  for (const y of [5, 6]) data[layer + index(5, y)] = 869;
  data[layer + index(6, 6)] = 878;
  const original = data.slice(), sides = bridgeSides(grid);
  assert.equal(sides.get(index(5, 5)).floor, index(6, 5));
  assert.equal(sides.get(index(5, 6)).floor, index(7, 6));
  assert.ok(sides.get(index(6, 6)).broken);
  const floor = await buildMapMesh(grid, { analysisOnly: true, solidArt: true, floorHints: floorHints(31) });
  assert.ok(floor.isSolid(5, 5) && floor.isSolid(6, 6));
  assert.equal(floor.floorAt(7, 5), floor.floorAt(7, 7));
  assert.ok(!floorHints(31)?.some(([x, , , , a, b]) => [16, 51, 89].includes(x) && a !== b));
  assert.deepEqual(data, original);
  for (const across of [false, true]) {
    const points = [];
    brokenDeck({ quad: corners => points.push(...corners) }, 0, 0, across, 0, 1, []);
    assert.ok(points.length && points.every(p => p.every(Number.isFinite)));
    assert.ok(points.every(p => Math.abs(p[across ? 0 : 2] - 0.5) > 0.18));
  }
});

test('only verified complete bridge deck cells use the original VXTileE identity', () => {
  for (const slot of [5, 6, 7, 8]) for (const cell of [102, 107]) {
    assert.equal(isBridgeDeckTile((slot - 5) * 256 + cell, namesFor('VXTileE', slot)), true);
  }
  for (const cell of [1, 4, 9, 12, 99, 101, 103, 109, 110, 111, 115, 116, 117, 118, 119, 127]) {
    assert.equal(isBridgeDeckTile(768 + cell, namesFor()), false, 'stairs, rails, broken fragments and neighboring art are not complete decks');
  }
  for (const id of [null, undefined, NaN, -1, 102.5, 1024, 1536 + 102]) assert.equal(isBridgeDeckTile(id, namesFor()), false);
  assert.equal(isBridgeDeckTile(870, namesFor('Other bridge art')), false);
  assert.equal(isBridgeDeckTile(870, null), false);
});

for (const deck of [870, 875]) test(`passable bridge ${deck} crosses a painted cliff without inventing a descending floor`, async t => {
  await environment(t); const { grid, data, flags } = banks({ deck });
  const beforeData = data.slice(), beforeFlags = flags.slice(), mesh = await buildMapMesh(grid, { analysisOnly: true });
  for (const [x, y] of [[7, 4], [7, 5], [7, 6], [7, 7]]) {
    assert.equal(grid.anyPassable(x, y), true); assert.equal(mesh.floorAt(x, y), 0);
    assert.equal(mesh.isSolid(x, y), false, 'the original passable deck remains a usable crossing');
  }
  assert.ok(Math.abs(mesh.floorAt(0, 6) + 0.45) < 1e-6, 'the river stays just below the connected banks');
  assert.equal(mesh.isSolid(2, 5), true, 'the neighboring uncovered bank wall stays solid');
  assert.equal(grid.anyPassable(2, 5), false); assert.equal(mesh.isPit(7, 5), false);
  assert.deepEqual(data, beforeData); assert.deepEqual(flags, beforeFlags);
});

test('unrelated passable art still follows existing cliff and stair inference', async t => {
  await environment(t); const { grid } = banks({ sheet: 'Synthetic stair artwork' });
  const mesh = await buildMapMesh(grid, { analysisOnly: true });
  assert.equal(mesh.floorAt(7, 4) - mesh.floorAt(7, 7), 2, 'source-specific bridge handling must not flatten real stairs');
  assert.equal(grid.anyPassable(7, 5), true);
});

test('blocked bridge artwork cannot open a crossing or lower surrounding walls', async t => {
  await environment(t); const { grid } = banks({ blocked: true });
  const mesh = await buildMapMesh(grid, { analysisOnly: true });
  assert.equal(grid.anyPassable(7, 5), false); assert.equal(mesh.isSolid(7, 5), true);
  assert.equal(mesh.isSolid(2, 5), true); assert.equal(grid.anyPassable(2, 5), false);
});
