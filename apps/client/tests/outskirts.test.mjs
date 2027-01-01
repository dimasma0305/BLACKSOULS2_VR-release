import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { outskirtsSheet, outskirtsArt } from '../src/world/outskirts.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function room(slot = 5, name = outskirtsSheet) {
  const width = 16, height = 11, area = width * height, base = (slot - 5) * 256;
  const data = new Uint16Array(area * 4), flags = new Uint16Array(8192);
  flags[0] = 16;
  flags[6512] = flags[6608] = flags[6610] = 15;
  const grid = new MapGrid({ width, height, data: { data } },
    { tileset_names: [...Array(slot).fill(''), name], flags: { data: flags } });
  function put(x, y, k, flag, bed = 3920) {
    data[x + y * width] = bed;
    if (!k) return;
    data[2 * area + x + y * width] = base + k;
    flags[base + k] = flag;
  }
  function draw() {
    const original = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => x + y);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    assert.deepEqual(data, original);
    return { models, props, view: view.grid };
  }
  return { put, draw, grid, base };
}

function stair(put, x, y, k, w = 2) {
  const mask = k === 156 ? [8, 8, 0, 0, 1, 15] : k === 130 ? [0, 15, 15, 0, 16, 15] : [15, 0, 0, 15, 15, 16];
  for (let i = 0; i < w; i++) for (let j = Math.max(-y, 0); j < 3; j++)
    put(x + i, y + j, k + i + j * 8, mask[j * 2 + i], 0);
}

test('sky stair covers the open lane in both directions, including top and east map cuts', () => {
  const { grid, put, draw } = room();
  stair(put, 1, -2, 130);
  stair(put, 3, -1, 130);
  stair(put, 5, 0, 130);
  stair(put, 3, 4, 132);
  stair(put, 13, 6, 130);
  stair(put, 15, 7, 130, 1);
  stair(put, 7, 6, 156);
  const { view, props, models } = draw();
  assert.equal(props.length, 7);
  assert.equal(models[0].look.style, 'towerCrook');
  assert.equal(models.at(-1).look.wide, T / 2);
  const cells = props.flatMap(p => p.cells);
  assert.equal(cells.length, 33);
  for (const [x, y] of cells) {
    assert.equal(view.tile(x, y, 2), 0);
    assert.equal(grid.tile(x, y, 0), 0);
    assert.equal(view.tile(x, y, 0), grid.anyPassable(x, y) ? 3920 : 0);
    for (const bit of [1, 2, 4, 8]) assert.equal(view.passage(x, y, bit), grid.passage(x, y, bit));
  }
  put(3, 5, 52, 16, 0); // a missing centre inside the map cannot become a staircase
  assert.equal(draw().view.tile(4, 4, 2), 133);
});

test('the hall staircase clears the crates and urns under its upper end and has its own owner', t => {
  const { put, draw } = room();
  for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) {
    const y = 4 - (i >> 1) + j;
    put(2 + i, y, 132 + i % 2 + 8 * j, [15, 0, 0, 15, 15, 16][i % 2 + j * 2], y <= 4 ? 6608 : 3920);
  }
  for (const [i, k] of [97, 98, 103, 100, 96].entries()) put(6 + i, 5, k, 15);
  put(3, 8, 101, 15);
  put(4, 8, 102, 15);
  put(6, 8, 109, 15);
  put(6, 9, 117, 15);
  const { view, props, models } = draw();
  assert.equal(props.length, 8);
  assert.equal(models[0].look.style, 'galleryStair');
  assert.equal(props[0].cells.length, 27);
  assert.equal(props[0].base, 7);
  assert.ok(props[0].targets.at(-1)[2] > 4);
  assert.deepEqual(props[1].feet, [[6, 5]]);
  assert.equal(props[2].material, 'clay');
  assert.equal(view.tile(10, 1, 0), 6608);
  assert.equal(view.anyPassable(10, 0), false);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [stairs, chest] = props.map(p => grove.at.get(p.stands));
  const matrices = item => item.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(16 * i, 16 * i + 16));
  const before = matrices(stairs), neighbour = matrices(chest);
  for (const part of stairs.parts) hidePart(part);
  assert.ok(before.length && matrices(stairs).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(chest), neighbour);
  for (const part of stairs.parts) showPart(part);
  assert.deepEqual(matrices(stairs), before);
});

test('the two courses crossing an aisle attach to both walls and leave full headroom', () => {
  const { grid, put, draw } = room();
  for (let i = 0; i < 4; i++) put(2, i + 1, 242, 16, i === 1 || i === 2 ? 4324 : 6512);
  const { props, models, view } = draw();
  assert.equal(props.length, 1);
  assert.ok(props[0].overheadOnly && props[0].clearBelow);
  assert.deepEqual(props[0].supports, [[2, 1], [2, 4]]);
  assert.ok(props[0].targets.every(([, y, low]) => low > 2.6 || Math.abs(y - props[0].y) === 1));
  const body = propModel(models[0].look), remains = wreckOf(body, models[0].look);
  assert.ok(remains.attributes.position.count > 0);
  remains.dispose();
  body.wood.dispose();
  assert.equal(view.tile(2, 1, 2), grid.tile(2, 1, 2));
  assert.equal(view.anyPassable(2, 3), true);
  put(2, 4, 8, 15, 6512);
  assert.equal(draw().view.tile(2, 2, 2), 242);
});

test('arches at a void, facing sculptures and paired piers have separate grounded, sliceable bodies', () => {
  const { put, draw } = room(7);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 4; j++) put(i, j, 67 + i + 8 * j, j === 1 ? 16 : i || j ? 15 : 0, 0);
    put(i, 4, 0, 0, 1541);
    put(4 + i * 2, 3, 232 + i, 16);
    put(4 + i * 2, 4, 240 + i, 15);
    for (let j = 0; j < 3; j++) put(8 + i, j, 230 + i + j * 8, j < 2 ? 16 : 15, j < 2 ? 7856 : 6100);
  }
  put(11, 0, 21, 0, 0);
  put(11, 1, 29, 0, 1616);
  const { models, props, view } = draw();
  assert.equal(props.length, 5);
  assert.equal(props[0].base, 4);
  assert.equal(view.tile(11, 0, 0), 1616);
  assert.equal(view.anyPassable(11, 0), true);
  for (const [i, { look }] of models.entries()) {
    const m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.01);
    assert.ok(Math.abs(m.high - props[i].targets[0][3]) < 0.05);
    const split = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    for (const geo of [m.wood, wreckOf(m, look), ...split]) {
      assert.ok(geo?.attributes.position.count && geo.attributes.position.array.every(Number.isFinite), look.style);
      geo.dispose();
    }
  }
});

test('transparent masks retain the original permissions and wall trim remains part of its host', () => {
  const { put, grid, draw, base } = room(7);
  put(1, 0, 111, 15, 7651);
  put(2, 0, 121, 0, 6610);
  assert.equal(outskirtsArt(grid, 1, 0, base + 111), 'transparent wall mask');
  assert.equal(outskirtsArt(grid, 2, 0, base + 121), 'transparent landing margin');
  assert.equal(outskirtsArt(grid, 1, 0, 111), null);
  const { view, props } = draw();
  assert.equal(props.length, 0);
  assert.equal(view.anyPassable(1, 0), false);
  assert.equal(view.anyPassable(2, 0), true);
  for (const k of [53, 54, 55, 61, 62, 63, 79, 105, 113, 114, 116]) {
    const kind = wallFixture(outskirtsSheet, base + k);
    assert.equal(kind, 'broken casing');
    const quads = [];
    let original = 0;
    fitWall(kind, base + k, [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]],
      (mat, points, light, normal) => quads.push([...points.flat(), ...normal, ...light]),
      () => 1, () => original++);
    assert.equal(original, 1);
    assert.ok(quads.length && quads.flat().every(Number.isFinite));
  }
});
