import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { cavernsPieces } from '../src/world/caverns.js';
import { ladderFoot, ladderStyle } from '../src/world/stairs.js';
import { deckBoards, gratingCells } from '../src/world/bridges.js';
import { cavernsFixture } from '../src/world/caverns-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const wall = 6280;

function room(offset = 256) {
  const w = 24, h = 16, n = w * h, data = new Uint16Array(4 * n);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = 'Dungeon_B';
  flags[0] = F.STAR;
  flags[wall] = F.ALL;
  flags[2728] = flags[2760] = 2063;
  data.fill(2816, 0, n);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, floor = 2816) {
    data[x + y * w] = floor;
    data[x + y * w + 2 * n] = offset + k;
    flags[offset + k] = flag;
  }
  function rect(x, y, k, width, height, upper = 2816) {
    for (let i = 0; i < width; i++) for (let j = 0; j < height; j++)
      put(x + i, y + j, k + i + j * 8, F.ALL, j ? 2816 : upper);
  }
  function draw(pages) {
    const before = data.slice(), view = marketView(grid, pages), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T);
    assert.deepEqual(data, before);
    assert.ok(view.pieces.every(p => p.caverns));
    const claims = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(claims).size, claims.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { ...view, models, props };
  }
  return { grid, put, rect, draw };
}

function checkCuts({ props, models }) {
  for (const [i, { look, id }] of models.entries()) {
    const m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, id);
    assert.ok(Math.abs(Math.max(...props[i].targets.map(t => t[3])) - m.high) < 0.02, id);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, id);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), id);
      g.dispose();
    }
  }
}

test('broken columns, planks, and stone scatter follow their original walking flags', () => {
  const { grid, put, draw } = room();
  for (const [i, k] of [9, 17, 101, 103, 107, 110, 111, 144].entries()) put(i + 1, 4, k);
  for (const [i, k] of [25, 126, 127, 141, 146].entries()) put(i + 1, 6, k, 0);
  put(10, 6, 83, F.STAR);
  put(11, 6, 155, F.ALL, 6688);
  put(12, 6, 156, F.ALL, 6688);
  put(12, 7, 164, F.ALL, 6688);
  const result = draw();
  assert.equal(result.props.length, 16);
  assert.equal(result.props.filter(p => p.seatHeight).length, 2);
  assert.equal(result.props.filter(p => p.overheadOnly).length, 6);
  for (const x of [1, 2, 3, 4, 5, 10])
    for (const bit of [1, 2, 4, 8]) assert.equal(result.grid.passage(x, 6, bit), grid.passage(x, 6, bit));
  checkCuts(result);
});

test('flooded frames and metal deposits retain the water below, with masonry left on its own wall', () => {
  const { grid, put, draw } = room(512);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const frame = 115 + i + 8 * j;
    put(3 + i, 5 + j, frame, F.ALL, 2720);
    put(7 + i, 5 + j, frame, F.ALL, wall);
  }
  put(11, 5, 66, F.STAR, 2728);
  put(11, 6, 74, F.ALL, 2760);
  const result = draw();
  assert.equal(result.props.length, 2);
  const frame = result.props.find(p => p.w === 2);
  assert.equal(frame.cells.length, 4);
  assert.ok(frame.targets.some(([x, , low]) => x === 3.5 && low > 2));
  for (const [x, y] of frame.cells) assert.equal(result.grid.tile(x, y, 0), 2720);
  assert.equal(result.grid.tile(7, 5, 2), 627);
  assert.equal(wallFixture('Dungeon_B', 627), 'mine supports');
  assert.equal(wallFixture('Dungeon_B', 635), 'mine supports');
  checkCuts(result);
  const occupied = new Set([4 + 6 * grid.w]), pieces = [];
  cavernsPieces(grid, pieces, occupied);
  assert.ok(!pieces.some(p => p.style === 'cavernsFrame'));
  assert.ok(!occupied.has(3 + 5 * grid.w));
});

test('rope landing, plank and grate keep the authored slope, rail and direction flags', () => {
  const { grid, put, draw } = room(512);
  for (let y = 0; y < 5; y++) put(3, y, 14, 1568, wall);
  put(3, 5, 22, 1568);
  put(8, 5, 22, 1568);
  put(6, 7, 33, 0, 2720);
  for (let x = 8; x <= 12; x++) put(x, 9, 39, 5641, 2640);
  const { grid: view, props } = draw();
  assert.equal(props.length, 0);
  assert.equal(ladderStyle('Dungeon_B', 526), 'rope');
  assert.equal(ladderStyle('Dungeon_B', 534), 'rope');
  assert.ok(ladderFoot(view, 3, 5, 534));
  assert.ok(!ladderFoot(view, 8, 5, 534));
  assert.ok(deckBoards('Dungeon_B', 545));
  assert.equal(gratingCells(view).size, 5);
  for (const bit of [1, 2, 4, 8]) assert.equal(grid.passage(10, 9, bit), view.passage(10, 9, bit));
});
test('rubble, fractures and inscriptions stay inside their masonry courses', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (let k = 1; k < 256; k++) {
    const kind = cavernsFixture('Dungeon_B', k);
    if (!kind) continue;
    assert.equal(wallFixture('Dungeon_B', 256 + k), kind);
    let faces = 0, originals = 0;
    fitWall(kind, 256 + k, corners, (_, points, light, normal) => {
      faces++;
      assert.ok(light.concat(normal).every(Number.isFinite));
      for (const [u, v, d] of points)
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1 && d >= 0 && d <= 0.24, String(k));
    }, (...c) => c, depths => {
      assert.ok(depths.every(Number.isFinite));
      originals++;
    });
    assert.equal(originals, 1);
    assert.ok(faces);
  }
});
