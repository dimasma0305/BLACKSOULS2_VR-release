import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { pageantPieces, pageantSheets, pageantSurface } from '../src/world/pageant.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function room(...sheets) {
  const width = 39, height = 35, size = width * height;
  const data = new Uint16Array(size * 4), flags = new Uint16Array(8192);
  const names = Array(9).fill('');
  sheets.forEach((index, i) => { names[6 + i] = pageantSheets[index]; });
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
    assert.ok(result.pieces.every(p => p.pageant));
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    return { ...result, models, props };
  }
  return { grid, key, put, rect, draw };
}

function harbour() {
  const roomGrid = room(0, 1, 2), { put, rect } = roomGrid;
  rect(1, 3, 262, 2, 4, [6, 7, 14, 15, 22, 23, 30, 31]);
  put(4, 4, 288, 0);
  rect(6, 3, 401, 3, 2);
  put(8, 9, 406);
  put(10, 9, 423, F.ALL, 7184);
  rect(11, 3, 455, 1, 2);
  rect(15, 3, 748, 1, 2, [], [236, 244]);
  for (let x = 18; x <= 21; x++) rect(x, 5, 559, 1, 2, [], [47, 55]);
  rect(23, 6, 657, 3, 3);
  rect(27, 9, 777, 1, 2, [], [], 1);
  put(31, 9, 793, 0);
  return roomGrid;
}

test('quay, raised track and side aisles retain their passage and cut into finite solids', () => {
  const cliff = room(3, 4, 5);
  cliff.rect(9, 4, 293, 1, 3, [37, 45, 53]);
  cliff.rect(13, 4, 512, 3, 3, [0, 16, 17, 18]);
  cliff.rect(3, 3, 922, 2, 2, [], [], 1);
  for (const scene of [harbour(), cliff]) {
    const { grid, draw } = scene;
    const { models, props, grid: view } = draw();
    assert.equal(props.length, scene === cliff ? 3 : 11);
    for (const [i, { look }] of models.entries()) {
      const p = props[i], m = propModel(look);
      if (look.style === 'pageantCanopy') {
        // The awning covers an open 2×2 path. Only its corner posts
        // may take a low hit, and none of them own a collision cell.
        assert.ok(p.hung && p.overheadOnly);
        const posts = p.targets.filter(t => t[2] === 0);
        assert.equal(posts.length, 4);
        for (const [x, y, , , radius] of posts) for (const [a, b] of p.feet) {
          assert.ok(grid.anyPassable(a, b));
          assert.ok(Math.hypot(x - a, y - b) * T > radius + 0.3);
        }
      }
      for (const [a, b] of p.cells) if (grid.anyPassable(a, b)) {
        assert.ok(p.hung || !p.feet.some(([x, y]) => x === a && y === b));
        for (const bit of [1, 2, 4, 8]) assert.equal(view.passage(a, b, bit), grid.passage(a, b, bit));
      }
      assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, look.style);
      if (look.style === 'pageantFence') assert.equal(m.wood.boundingBox.max.z, 2.25);
      assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - m.high) < 0.02, look.style + ' ' + m.high);
      const halves = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
      assert.equal(halves?.length, 2, look.style);
      for (const geom of [m.wood, wreckOf(m, look), ...halves]) {
        assert.ok(geom.attributes.position.count && geom.attributes.position.array.every(Number.isFinite), look.style);
        geom.dispose();
      }
    }
  }
  const { grid, key } = harbour(), pieces = [];
  const occupied = new Set([key(19, 6), key(8, 4)]);
  pageantPieces(grid, pieces, occupied);
  assert.ok(!occupied.has(key(18, 5)) && !occupied.has(key(6, 4)));
});

test('paired wall hatches own both paintings and keep passage masks in place', () => {
  const { grid, key, put, draw } = room(0, 6, 7);
  put(7, 6, 437, F.ALL, 7184);
  put(7, 7, 445, F.ALL, 7184);
  put(2, 4, 520, 0);
  put(8, 4, 802, 0);
  const { starlight, projection } = draw();
  const hatch = starlight.get(key(7, 7));
  assert.ok(projection.has(key(7, 6)) && projection.has(key(7, 7)));
  assert.deepEqual(hatch.tiles, [437, 445]);
  let faces = 0;
  const art = [];
  drawStarlight(hatch, 7, 7, 1, 0, 2, (material, points) => {
    faces++;
    if (Number.isInteger(material)) art.push(material);
    for (const p of points) assert.ok(p.every(Number.isFinite) && p[1] >= 0 && p[1] <= 2);
  }, (...rgb) => rgb, t => t);
  assert.ok(faces > 2);
  assert.deepEqual(art, [437, 445]);
  assert.equal(pageantSurface(grid, 2, 4, 520), 'stair tread');
  assert.equal(pageantSurface(grid, 8, 4, 802), 'passage mask');
});

test('a broken quay crate rewinds independently of the adjacent ore bin', t => {
  const { grid, draw } = harbour(), { models, props } = draw();
  const crate = props.find(p => p.x === 8), other = props.find(p => p.x === 11);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const matrices = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = matrices(crate), neighbour = matrices(other);
  const cleared = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = world.sound = () => {};
  world.sync();
  assert.ok(before.length && world.strike(crate, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, crate.feet);
  assert.ok(matrices(crate).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(other), neighbour);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(matrices(crate), before);
});
