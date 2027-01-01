import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { giantPieces, giantSheets } from '../src/world/giant.js';
import { giantMounts } from '../src/world/giant-fixtures.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function scene(garden = false) {
  const w = 45, h = 38, size = w * h, data = new Uint16Array(4 * size), flags = new Uint16Array(8192);
  const names = [...Array(5).fill(''), ...(garden ? ['', giantSheets[4]] : giantSheets.slice(0, 4))];
  flags[0] = F.STAR;
  flags[8048] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const at = (x, y) => x + w * y;
  function put(x, y, id, f = F.ALL, lower = 2816) {
    data[at(x, y)] = lower;
    if (id) flags[id] = f;
    data[at(x, y) + 2 * size] = id;
  }
  function draw(pages) {
    const original = data.slice(), result = marketView(grid, pages);
    const models = [], props = [];
    addMarketProps(result.pieces, models, props, () => 0, T);
    assert.deepEqual(data, original);
    assert.ok(result.pieces.every(p => p.giant));
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    return { ...result, models, props };
  }
  return { grid, put, draw, at };
}

function giantRoom() {
  const hall = scene(), { put } = hall;
  for (let j = 0; j < 10; j++) {
    for (let i = 1; i <= 6; i++) put(i, 2 + j, 8 * j + i, j < 2 ? F.STAR : F.ALL);
    put(7, j + 2, j < 4 ? 92 : 8 * j + 7, 0);
    if (j) put(0, 3 + j, j * 8, 0);
  }
  for (const side of [0, 4]) {
    const rows = [0, 8, 16, side ? 24 : 40, 40, 40, 40, 40, 40, 48, 56, 64, 72, 80];
    for (const [j, row] of rows.entries()) for (let i = 0; i < 4; i++)
      put(10 + side + i, j, 256 + side + i + row, j < 2 ? F.STAR : F.ALL);
  }
  for (let y = 0; y < 11; y++) for (let x = 0; x < 9; x++)
    put(x + 20, y, 512 + 8 * y + (x === 8 ? 128 : x), y === 10 ? 0 : F.ALL, y < 9 ? 8048 : 2816);
  return hall;
}

function croquet() {
  const garden = scene(true), { put } = garden;
  const chair = 256 + 113;
  for (let x = 1; x <= 4; x++) {
    put(x, 1, chair, F.ALL, 8048);
    put(x, 2, chair + 8);
  }
  const hedge = (x, y, k, w, h, blocked) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const frame = k + i + 8 * j;
      if (k === 237 && i === 0 && j !== 2) continue;
      put(x + i, y + j, 256 + frame, j < h - blocked ? F.STAR : frame === 171 || frame === 173 ? 0 : F.ALL);
    }
  };
  hedge(4, 4, 203, 3, 3, 1);
  hedge(6, 8, 227, 3, 3, 1);
  hedge(4, 13, 155, 3, 3, 2);
  hedge(34, 5, 237, 3, 3, 1);
  hedge(37, 24, 118, 1, 2, 2);
  hedge(2, 33, 240, 3, 2, 1);
  const posts = [34, 38, 42, 46, 56, 64, 65, 73, 82, 86, 90, 94, 97, 105];
  for (let y = 0; y < 12; y++) for (let x = 0; x < 9; x++) {
    if (x === 8 ? y < 2 || y > 8 : y >= 7 && x !== 2 && x !== 6 && !(x === 0 && y <= 8 || x === 7 && y === 7)) continue;
    const k = x === 8 ? 41 + 8 * y : x + y * 8;
    put(x + 28, y + 13, k + 256, posts.includes(k) ? F.ALL : F.STAR);
  }
  return garden;
}

test('giant furnishings, ironwork and topiaries stand on the floor and slice without a second owner', () => {
  const hall = giantRoom(), garden = croquet();
  const pages = new Map([[garden.at(30, 18), { id: 13, tile: 323 }], [garden.at(34, 18), { id: 12, tile: 324 }]]);
  const room = hall.draw(), court = garden.draw(pages);
  assert.deepEqual([...pages.values()].map(p => p.tile), [323, 324]);
  assert.equal(room.props.length, 4);
  assert.equal(court.props.length, 11);
  assert.equal(room.props.flatMap(p => p.cells).length, 290);
  assert.equal(court.props.flatMap(p => p.cells).length, 126);
  assert.equal(room.props.find(p => p.w === 9).feet.length, 9);
  assert.equal(room.props.find(p => p.w === 6).feet.length, 48);
  assert.ok(room.grid.anyPassable(27, 10));
  const pavilion = court.props.find(p => p.w === 9);
  assert.equal(pavilion.feet.length, 14);
  assert.ok(pavilion.targets.filter(([x, y]) => x === 32 && y === 20.5).every(t => t[2] > 4));
  for (const [map, { props, models, grid }] of [[hall, room], [garden, court]]) {
    for (const [i, { look }] of models.entries()) {
      const m = propModel(look), p = props[i];
      assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, look.style);
      assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style + ' ' + m.high);
      for (const [x, y] of p.cells) if (map.grid.anyPassable(x, y)) {
        assert.ok(grid.anyPassable(x, y));
        assert.ok(!p.feet.some(([a, b]) => a === x && b === y));
      }
      const cuts = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
      assert.equal(cuts?.length, 2, look.style);
      for (const geom of [m.wood, wreckOf(m, look), ...cuts]) {
        assert.ok(geom.attributes.position.count && geom.attributes.position.array.every(Number.isFinite), look.style);
        geom.dispose();
      }
    }
  }
  const occupied = new Set([garden.at(28, 14)]), rest = [];
  giantPieces(garden.grid, rest, occupied);
  assert.ok(!rest.some(p => p.style === 'giantGazebo'));
  assert.ok(!occupied.has(garden.at(30, 18)));
});

test('a complete 16 × 11 painting fits eight separate wall supports with square tiles and no duplicate art', () => {
  const { grid, at, put, draw } = scene();
  const tile = (x, y) => 768 + (x < 8 ? x : x + 120) + 8 * y;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
    put(x, y, y >= 7 && y <= 10 ? tile(x, y) : 0, F.ALL, 8048);
  const { starlight, projection } = draw();
  assert.equal(starlight.size, 8);
  assert.equal(projection.size, 64);
  const originals = new Set();
  let trim = 0;
  for (let i = 0; i < 8; i++) {
    const support = starlight.get(at(4 + i, 15));
    assert.equal(support.columns.length, 2);
    drawStarlight(support, i, 15, 1, 0, 6, (material, points, light, normal) => {
      assert.ok(light.concat(normal).every(Number.isFinite));
      for (const [x, y, z] of points) assert.ok(x >= i && x <= i + 1 && y >= 0 && y <= 6 && z >= 16 && z <= 16.2);
      if (!Number.isInteger(material)) {
        trim++;
        return;
      }
      assert.ok(!originals.has(material));
      originals.add(material);
      const x = points[0][0] * 2, y = 11 - (points[0][1] - 0.25) * 2;
      assert.equal(material, tile(x, y));
      assert.equal(points[3][0] - points[0][0], 0.5);
      assert.equal(points[0][1] - points[1][1], 0.5);
    }, (...rgb) => rgb, id => id);
  }
  assert.equal(originals.size, 16 * 11);
  assert.ok(trim > 0);
  for (const obstacle of [at(5, 7), at(4, 15)]) {
    const hidden = new Set(), mounts = new Map();
    giantMounts(grid, new Set([obstacle]), hidden, mounts);
    assert.equal(mounts.size + hidden.size, 0);
  }
});

test('the walk-in notch keeps its four original lanes, including after projecting the wall stain', () => {
  const { grid, draw, put, at } = scene();
  const mask = [[89, 90, 0, 92, 93, 94, 95, 216, 217, 218, 219, 220, 221, 222, 223],
    [97, 98, 0, 0, 0, 100, 101, 102, 103, 224, 225, 226, 227, 228],
    [105, 106, 0, 0, 107, 108, 109, 110, 111, 232, 233, 234, 235, 236],
    [113, 114, 115, 0, 115, 116, 117, 118, 119, 240, 241, 242, 243, 244],
    [121, 122, 0, 0, 123, 124, 125, 126, 127, 248, 249, 250, 251, 252]];
  for (const [y, row] of mask.entries()) for (const [x, k] of row.entries())
    put(x, y, k ? k + 768 : 0, y === 4 && x >= 7 && x <= 10 ? 0 : F.ALL, 8048);
  const view = draw();
  assert.equal(view.projection.size, 62);
  assert.equal(view.starlight.size, 10);
  for (let x = 4; x < 14; x++) {
    const y = x >= 7 && x <= 10 ? 3 : 4;
    assert.equal(view.grid.anyPassable(x, 4), y === 3);
    assert.equal(view.grid.anyPassable(x, 4), grid.anyPassable(x, 4));
    assert.ok(view.starlight.has(at(x, y)));
  }
});

test('breaking and rewinding the gazebo reclaims only its posts', t => {
  const { grid, draw } = croquet();
  const { models, props } = draw();
  const gate = props.find(p => p.w === 9), other = props.find(p => p.w === 1);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const matrices = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = matrices(gate), neighbour = matrices(other);
  const cleared = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = world.sound = () => {};
  world.sync();
  assert.ok(before.length && world.strike(gate, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, gate.feet);
  assert.ok(matrices(gate).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(other), neighbour);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(matrices(gate), before);
  assert.ok(grid.anyPassable(32, 21));
});
