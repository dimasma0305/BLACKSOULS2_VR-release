import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { boroughPieces, boroughSheets, boroughSurface } from '../src/world/borough.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function room(...sheets) {
  const width = 39, height = 35, size = width * height;
  const data = new Uint16Array(size * 4), flags = new Uint16Array(8192);
  const names = Array(9).fill('');
  sheets.forEach((index, i) => { names[6 + i] = boroughSheets[index]; });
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
    addMarketProps(result.pieces, models, props, () => 0, T, () => 0);
    assert.deepEqual(data, before);
    assert.ok(result.pieces.every(p => p.borough));
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    return { ...result, models, props };
  }
  return { grid, key, put, rect, draw };
}

function docks() {
  const hall = room(0, 2, 4), { put, rect } = hall;
  rect(3, 2, 352, 2, 2, [104, 105]);
  rect(3, 9, 389, 2, 2);
  rect(5, 19, 466, 1, 4);
  rect(6, 8, 300, 3, 2);
  const crane = [[189, 190], [197, 198, 199], [205, 206, 207], [213, 214, 215]];
  crane.forEach((row, j) => row.forEach((k, i) =>
    put(12 + i, 3 + j, 256 + k, j < 3 ? F.STAR : i ? F.ALL : 0)));
  rect(20, 15, 512, 2, 3, [16, 17], [0, 1]);
  rect(24, 14, 538, 1, 2, [], [26]);
  rect(24, 5, 642, 2, 3, [], [], 2);
  rect(24, 10, 784, 2, 2, [], [], 1);
  rect(31, 9, 965, 2, 2, [197, 198, 205, 206]);
  return hall;
}

test('crane, arch, wardrobe and wooden furniture leave their open aisles intact', () => {
  const { grid, draw, key } = docks(), { models, props, grid: view } = draw();
  const crane = props.find(p => p.x === 13), doors = props.find(p => p.x === 20.5);
  assert.deepEqual(crane.feet, [[13, 6], [14, 6]]);
  assert.deepEqual(doors.feet, [[20, 16], [21, 16]]);
  for (const [i, { look }] of models.entries()) {
    const p = props[i], m = propModel(look);
    for (const [a, b] of p.cells) if (grid.anyPassable(a, b)) {
      assert.ok(p.hung || !p.feet.some(([x, y]) => x === a && y === b));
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
  const taken = new Set([key(13, 5)]), partial = [];
  boroughPieces(grid, partial, taken);
  assert.ok(!taken.has(key(14, 6)) && !taken.has(key(12, 3)));
});

test('shaft labels face their own east wall and leave the next landing alone', () => {
  const { grid, key, put, draw } = room(4, 3, 5);
  for (const y of [10, 11]) for (let x = 9; x <= 14; x++)
    put(x, y, x === 9 ? y === 10 ? 356 : 355 : 0, F.ALL, 7184);
  put(6, 12, 638, 0);
  put(6, 13, 989, 0);
  const { starlight, projection } = draw();
  for (const y of [10, 11]) {
    const sign = starlight.get(key(14, y));
    assert.ok(projection.has(key(9, y)));
    assert.equal(sign.side, 'E');
    let count = 0;
    drawStarlight(sign, 14, y, 1, 0, 6, (material, points) => {
      count++;
      for (const [x, h, z] of points)
        assert.ok(x >= 15 && x < 15.3 && h >= 0 && h < 2 && z >= y && z <= y + 1);
    }, (...rgb) => rgb, t => t);
    assert.ok(count > 1);
  }
  assert.equal(boroughSurface(grid, 6, 12, 638), 'mine track');
  assert.equal(boroughSurface(grid, 6, 13, 989), 'fallen leaves');
});

test('mixed-sheet dormer supports remain in the shared roof drawing', () => {
  const { grid, put, draw } = room(1);
  grid.tileset.tileset_names[7] = 'City_TileC';
  grid.tileset.tileset_names[8] = 'City_TileE';
  for (let i = 0; i < 3; i++) {
    put(9 + i, 8, 256 + 136);
    put(9 + i, 9, 768 + 187 + i, F.STAR);
    put(9 + i, 10, 512 + [26, 27, 29][i]);
  }
  const { grid: view } = draw();
  for (let x = 9; x < 12; x++) {
    const t = view.tile(x, 8, 2);
    assert.equal(t, 256 + 136);
    assert.equal(boroughSurface(grid, x, 8, t), 'town dormer support');
  }
});

test('the range and its sign share a wall without closing the stove apron', () => {
  const { grid, put, key, draw } = room(2);
  grid.tileset.tileset_names[5] = 'tileb_interior';
  for (let i = 0; i < 2; i++) {
    put(13 + i, 3, 256 + 84 + i, F.ALL, 7184);
    put(13 + i, 4, 256 + 92 + i, F.ALL, 7184);
    put(13 + i, 5, 222 + i, F.ALL, 7184);
    put(13 + i, 6, 230 + i, 0, 7184);
  }
  const { starlight, projection, grid: view } = draw();
  for (let i = 0; i < 2; i++) {
    const { columns } = starlight.get(key(13 + i, 5));
    assert.deepEqual(columns.map(c => c.sheet), ['tileb_interior', boroughSheets[2]]);
    assert.equal(columns[0].tiles.length, 2);
    assert.ok(columns[1].bottom >= 2);
    for (let y = 3; y <= 6; y++) assert.ok(projection.has(key(13 + i, y)));
    assert.ok(view.anyPassable(13 + i, 6));
  }
});

test('crane strikes and rewind leave the neighbouring wardrobe alone', t => {
  const { grid, draw } = docks(), { models, props } = draw();
  const crane = props.find(p => p.x === 13), other = props.find(p => p.x === 20.5);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const matrices = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = matrices(crane), neighbour = matrices(other);
  const cleared = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = world.sound = () => {};
  world.sync();
  assert.ok(before.length && world.strike(crane, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, crane.feet);
  assert.ok(matrices(crane).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(other), neighbour);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(matrices(crane), before);
});
