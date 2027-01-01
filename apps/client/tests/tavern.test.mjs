import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { tavernPieces } from '../src/world/tavern.js';
import { studySheet } from '../src/world/regal.js';
import { tavernFixture } from '../src/world/tavern-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const wall = 6280;

function room(offset = 256) {
  const w = 24, h = 16, n = w * h, data = new Uint16Array(4 * n);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = studySheet;
  flags[0] = F.STAR;
  flags[wall] = F.ALL;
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
    assert.ok(view.pieces.every(p => p.tavern));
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
    const split = halve(m.wood, new Vector3(), new Vector3(1, 0, 0));
    assert.equal(cut?.length, 2, id);
    assert.equal(split?.length, 2, id);
    for (const g of [m.wood, wreckOf(m, look), ...cut, ...split]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), id);
      g.dispose();
    }
  }
}

test('dining tables and kitchen stations retain one owned footprint and cut cleanly in both directions', () => {
  const { grid, put, rect, draw } = room();
  for (const [i, k] of [16, 21, 27, 32, 48].entries()) rect(1 + 3 * i, 1, k, 2, 2);
  put(18, 1, 18, 0);
  put(18, 2, 26, 0);
  for (const [i, k] of [6, 7, 23, 37, 46, 47].entries()) rect(1 + i * 2, 4, k, 1, k >= 46 ? 3 : 2);
  for (const [i, k] of [50, 52, 88].entries()) rect(13 + i * 3, 4, k, 2, 2, wall);
  rect(1, 8, 72, 2, 1);
  rect(3, 8, 64, 2, 1);
  for (let i = 0; i < 4; i++) put(i + 5, 8, 80 + i);
  rect(10, 8, 90, 1, 2);
  put(12, 8, 91);
  const result = draw();
  assert.equal(result.props.length, 23);
  assert.ok(result.props.find(p => p.x === 18).clearBelow);
  assert.ok(result.grid.anyPassable(18, 1) && result.grid.anyPassable(18, 2));
  assert.ok(result.props.some(p => p.material === 'metal'));
  assert.ok(result.props.some(p => p.material === 'stone'));
  checkCuts(result);
  const occupied = new Set([4 + grid.w]), pieces = [];
  tavernPieces(grid, pieces, occupied);
  assert.ok(!pieces.some(p => p.pose === 21));
  assert.ok(!occupied.has(5 + 2 * grid.w));
});

test('bed, settee and lamp table carry their skirts off the lane, desks follow their orientation', () => {
  const { rect, put, draw } = room(0);
  for (const [i, k] of [118, 148, 163, 164].entries()) {
    const x = 1 + 3 * i, w = i < 2 ? 2 : 1, h = i < 2 ? 2 : 3;
    rect(x, 6 - h, k, w, h);
    for (let j = 0; j < w; j++) put(x + j, 5, k + 8 * (h - 1) + j, 0);
  }
  rect(13, 3, 142, 1, 3);
  rect(2, 9, 169, 2, 2, wall);
  rect(5, 9, 173, 1, 3);
  rect(7, 9, 196, 1, 2);
  put(9, 9, 174);
  const result = draw();
  assert.equal(result.props.length, 9);
  assert.equal(result.props.filter(p => p.seatHeight === 0.63).length, 2);
  for (const p of result.props.filter(p => p.y < 6 && p.x < 13)) {
    assert.equal(p.y, 4);
    for (const [x, y] of p.feet) {
      assert.equal(y, 4);
      assert.ok(result.grid.anyPassable(x, 5));
    }
  }
  checkCuts(result);
});

test('the passable stove base and hanging food move to adjacent breakable walls', () => {
  const { put, draw } = room(512);
  for (let i = 0; i < 2; i++) {
    put(2 + i, 3, 222 + i, F.ALL, wall);
    put(2 + i, 4, 230 + i, 0, wall);
    put(6 + i, 3, 110 + i, 0, wall);
    put(6 + i, 4, 50 + i, F.ALL, wall);
    put(6 + i, 5, 58 + i);
  }
  const { grid, starlight, props } = draw();
  assert.equal(props.length, 1);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(starlight.get(2 + i + 3 * grid.w).tiles, [734 + i, 742 + i]);
    assert.deepEqual(starlight.get(6 + i + 4 * grid.w).tiles, [622 + i]);
    assert.equal(grid.tile(2 + i, 4, 2), 0);
    assert.equal(grid.tile(6 + i, 3, 2), 0);
    assert.ok(grid.anyPassable(2 + i, 4) && grid.anyPassable(6 + i, 3));
  }
});

test('pantry, kitchen, stove and study reliefs stay inside their masonry courses', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (let k = 1; k < 256; k++) {
    const kind = tavernFixture(studySheet, k);
    if (!kind) continue;
    assert.equal(wallFixture(studySheet, 256 + k), kind);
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
