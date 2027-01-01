import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { initAssets } from '../src/data/assets.js';
import { MapGrid, T, buildMapMesh } from '../src/world/mapmesh.js';
import { meshHintOptions } from '../src/world/mapbuild.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { entertainPieces, entertainSheets, entertainSurface } from '../src/world/entertain.js';
import { entertainMounts } from '../src/world/entertain-fixtures.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function room() {
  const width = 39, height = 35, size = width * height;
  const data = new Uint16Array(size * 4), flags = new Uint16Array(8192);
  const names = Array(9).fill('');
  names[6] = entertainSheets[1];
  names[7] = entertainSheets[0];
  data.fill(2816, 0, size);
  flags[0] = F.STAR;
  flags[6560] = flags[7184] = F.ALL;
  const grid = new MapGrid({ width, height, data: { data }, parallax_name: '' },
    { tileset_names: names, flags: { data: flags } });
  const key = (x, y) => x + y * width;
  function put(x, y, t, flag = F.ALL, floor = 2816, base = 0) {
    const i = key(x, y);
    data[i] = floor;
    data[i + size] = base;
    data[i + size * 2] = t;
    if (t) flags[t] = flag;
  }
  function rect(x, y, tile, w, h, passable = [], star = [], wall = 0) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const k = tile + i + j * 8;
      put(x + i, y + j, k, passable.includes(k % 256) ? 0 : star.includes(k % 256) ? F.STAR : F.ALL, j < wall ? 7184 : 2816);
    }
  }
  function draw() {
    const before = data.slice(), result = marketView(grid), models = [], props = [];
    addMarketProps(result.pieces, models, props, () => 0, T, (x, y) => y / 2);
    assert.deepEqual(data, before);
    assert.ok(result.pieces.every(p => p.entertain));
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    return { ...result, models, props };
  }
  return { grid, key, put, rect, draw };
}

function gallery() {
  const hall = room(), { rect, put } = hall;
  rect(5, 4, 512, 5, 5, [33, 34, 35, 36], [0], 2);
  rect(29, 4, 552, 5, 4, [44, 52, 56, 60, 64, 68], [41, 42, 43], 2);
  put(12, 31, 712);
  put(26, 31, 535);
  put(30, 21, 299);
  put(30, 22, 492);
  put(30, 24, 299);
  rect(6, 26, 304, 4, 4, [48, 51, 56, 59], [49, 50, 57, 58]);
  rect(4, 12, 336, 3, 4, [80, 82, 96, 98, 104, 106], [81, 88, 89, 90]);
  rect(11, 12, 596, 2, 3, [101], [84, 85, 92, 93], 1);
  rect(14, 12, 599, 1, 3, [], [87, 95]);
  rect(16, 12, 573, 2, 3, [], [], 1);
  return hall;
}

test('tents, flags, wagon and arcade fittings stand on their floors with their aisles open', () => {
  const hall = gallery(), { grid, draw, key } = hall;
  const { models, props, grid: view } = draw();
  assert.equal(models.length, 11);
  const byName = kind => props.filter((p, i) => models[i].look.style === kind);
  const [round, square] = byName('entertainTent');
  assert.equal(round.feet.length, 11);
  assert.equal(square.feet.length, 6);
  assert.equal(round.y, 6.5);
  assert.equal(square.y, 6.5);
  assert.ok(square.targets.filter(([a]) => a === 29 || a === 33).every(t => t[2] > 2.7));
  assert.equal(byName('entertainWagon')[0].feet.length, 4);
  assert.deepEqual(byName('entertainBanner')[0].feet, [[11, 14]]);
  assert.equal(byName('entertainCrate')[0].seatHeight, 0.893);
  assert.equal(byName('entertainCasks')[0].seatHeight, 1.26);
  assert.deepEqual(byName('entertainStool').map(p => p.seatHeight), [0.72, 0.72]);
  for (const [i, { look }] of models.entries()) {
    const p = props[i], m = propModel(look);
    assert.equal(p.base, p.feet[0][1] / 2);
    for (const [a, b] of p.cells) if (grid.anyPassable(a, b)) {
      assert.ok(!p.feet.some(([x, y]) => x === a && y === b));
      for (const bit of [1, 2, 4, 8]) assert.equal(view.passage(a, b, bit), grid.passage(a, b, bit));
    }
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, look.style);
    assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style + ' ' + m.high);
    const halves = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(halves?.length, 2, look.style);
    for (const geom of [m.wood, wreckOf(m, look), ...halves]) {
      assert.ok(geom.attributes.position.count && geom.attributes.position.array.every(Number.isFinite), look.style);
      geom.dispose();
    }
  }
  const occupied = new Set([key(7, 4), key(31, 6)]), other = [];
  entertainPieces(grid, other, occupied);
  assert.ok(!other.some(p => p.style === 'entertainTent'));
  assert.ok(!occupied.has(key(5, 8)) && !occupied.has(key(30, 7)));
});

test('both Fortune sign halves follow their own exposed wall columns or neither moves', () => {
  const { grid, key, put, draw } = room();
  for (let y = 0; y <= 5; y++) for (let x = 16; x <= 17; x++)
    put(x, y, y === 2 ? 296 + x - 16 : 0, F.ALL, 6560);
  const { starlight, projection } = draw();
  assert.equal(starlight.size, 2);
  for (const x of [16, 17]) {
    const mount = starlight.get(key(x, 5));
    assert.deepEqual(mount.tiles, [296 + x - 16]);
    assert.ok(projection.has(key(x, 2)));
    let paintings = 0, faces = 0;
    drawStarlight(mount, x, 5, 1, 0.6, 6.6, (material, points, light, normal) => {
      if (Number.isInteger(material)) paintings++;
      for (const [a, b, d] of points) assert.ok(a >= x && a <= x + 1 && b >= 0.6 && b <= 6.6 && d >= 6 && d < 6.24);
      assert.ok(light.concat(normal).every(Number.isFinite));
      faces++;
    }, (...rgb) => rgb, t => t);
    assert.ok(faces > 1 && paintings === 1);
  }
  const mounts = new Map(), hidden = new Set();
  entertainMounts(grid, new Set([key(17, 5)]), hidden, mounts);
  assert.equal(hidden.size + mounts.size, 0);
});

test('the transparent stage cap keeps real solid top and passage in both theatre variants', async t => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const context = new Proxy({ getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(255) }) },
    { get: (o, k) => o[k] ?? (() => {}) });
  Object.defineProperty(globalThis, 'document', { configurable: true,
    value: { createElement: () => ({ width: 32, height: 32, getContext: () => context }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document; });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] }));
  await initAssets();
  const { grid, put } = room();
  for (let x = 3; x <= 31; x++) {
    for (let y = 6; y <= 10; y++) put(x, y, 0, 0, 3728, 3440);
    put(x, 11, 767, F.ALL, x === 3 ? 3744 : x === 31 ? 3752 : 3728, x === 3 ? 3480 : x === 31 ? 3478 : 3468);
  }
  assert.equal(marketView(grid).pieces.length, 0);
  assert.equal(entertainSurface(grid, 17, 9, 767), false);
  for (const id of [167, 374]) {
    const mesh = await buildMapMesh(grid, { ...meshHintOptions(id), solidArt: true });
    try {
      for (let x = 3; x <= 31; x++) {
        assert.equal(entertainSurface(grid, x, 11, 767), 'stage lip');
        assert.ok(!grid.anyPassable(x, 11) && mesh.isSolid(x, 11));
        assert.ok(Math.abs(mesh.solidTopAt(x, 11) - 0.6) < 1e-5);
        assert.ok(Math.abs(mesh.floorAt(x, 10) - 0.6) < 1e-5);
      }
    } finally { mesh.dispose(); }
  }
});

test('breaking and rewinding the tent vacates only the gallery footprint and restores the complete roof', t => {
  const { grid, draw } = gallery();
  const { models, props } = draw();
  const tent = props.find(p => p.x === 7), other = props.find(p => p.x === 31);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const matrices = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = matrices(tent), neighbour = matrices(other);
  const cleared = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = world.sound = () => {};
  world.sync();
  assert.ok(before.length && world.strike(tent, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, tent.feet);
  assert.ok(matrices(tent).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(other), neighbour);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(matrices(tent), before);
  assert.ok(grid.anyPassable(7, 8));
});
