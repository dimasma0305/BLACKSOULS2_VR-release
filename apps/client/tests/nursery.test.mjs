import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { nurseryPieces, nurserySurface, nurseryMargin } from '../src/world/nursery.js';
import { nurseryFixture } from '../src/world/nursery-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const wall = 6280;

function room(sheet, offset = 256) {
  const w = 24, h = 16, n = w * h, data = new Uint16Array(4 * n);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = sheet;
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
    assert.ok(view.pieces.every(p => p.nursery));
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


test('No walkable bed hem or open book becomes a full-height barrier', () => {
  const r = room('子供部屋2');
  r.put(2, 3, 0, 0);
  r.put(2, 4, 8);
  r.put(2, 5, 16, 0);
  r.rect(4, 3, 2, 1, 2);
  r.put(6, 3, 3);
  r.put(6, 4, 11);
  const v = r.draw();
  assert.deepEqual(v.props[0].feet, [[2, 4]]);
  assert.ok(v.grid.anyPassable(2, 3) && v.grid.anyPassable(2, 5));
  checkCuts(v);
  const toys = room('子供部屋 (2)');
  for (const [i, k] of [2, 9, 16, 17, 18, 19, 26].entries()) toys.put(i + 1, 5, k, k === 26 ? 0 : F.ALL);
  const play = toys.draw();
  assert.equal(play.props.length, 6);
  assert.equal(nurserySurface(play.grid, 7, 5, 282), 'loose paper');
  checkCuts(play);
});

test('large bears and clipped skulls have different heights and clear the original passage', () => {
  for (const [sheet, frame, rows] of [['少女の悪夢3', 132, 3], ['子供部屋', 227, 4]]) {
    const r = room(sheet);
    r.rect(2, 1, frame, 3, rows);
    const v = r.draw();
    assert.equal(v.props.length, 1);
    assert.equal(v.props[0].feet.length, 6);
    assert.equal(v.props[0].targets.length, 7);
    checkCuts(v);
  }
  const r = room('少女の悪夢3');
  for (let i = 0; i < 3; i++) {
    r.put(1 + i, 4, 217 + i, F.STAR);
    r.put(1 + i, 5, 225 + i);
    r.put(1 + i, 6, 217 + i, F.STAR);
    for (let j = 0; j < 3; j++) r.put(10 + i, 4 + j, [239, 237, 238][i] + 8 * j, j === 2 ? 0 : F.ALL);
  }
  r.put(4, 6, 248);
  const v = r.draw();
  assert.equal(v.props.length, 4);
  assert.ok(v.props.some(p => p.clearBelow && p.targets[0][3] < 0.3));
  assert.ok(v.grid.anyPassable(1, 6) && v.grid.anyPassable(10, 6));
  checkCuts(v);
});

test('dark coffins rotate with the lid, ignore clipped drawings and keep walkable endpoints free', () => {
  const r = room('B_おばけ改変④');
  for (const [i, k] of [1, 5, 25, 29].entries()) r.rect(2 + 3 * i, 2, k, 2, 1);
  for (const [i, k] of [9, 10, 13, 14].entries()) r.rect(2 + 3 * i, 5, k, 1, 2);
  r.put(12, 10, 9);
  const v = r.draw();
  assert.equal(v.props.length, 8);
  assert.equal(v.grid.tile(12, 10, 2), 265);
  checkCuts(v);
  const open = room('B_おばけ改変④');
  open.put(3, 3, 5);
  open.put(4, 3, 6, 0);
  const pieces = [], occupied = new Set();
  nurseryPieces(open.grid, pieces, occupied);
  assert.equal(occupied.size, 0);
});

test('floor smears and transparent margins stay on the ground around sparse heaps', () => {
  const r = room('少女の悪夢 (2)');
  r.put(3, 1, 89, F.STAR);
  r.put(4, 1, 90, F.STAR);
  r.rect(2, 2, 96, 2, 2);
  r.rect(6, 4, 139, 2, 2);
  r.rect(9, 4, 163, 2, 2);
  r.put(1, 1, 40, 0);
  r.put(2, 1, 93, 0);
  const v = r.draw();
  assert.equal(v.props.length, 3);
  assert.equal(v.props[0].feet.length, 4);
  assert.equal(nurserySurface(v.grid, 1, 1, 296), 'blood smear');
  assert.equal(nurseryMargin(v.grid, 2, 1, 349), 'transparent floor');
  checkCuts(v);
});

test('manor shelves project onto masonry and the hall furniture slices into finite solids', () => {
  const r = room('B_おばけ改変②', 512);
  r.put(2, 2, 111, F.ALL, 6144);
  r.put(2, 3, 119, F.ALL, wall);
  r.rect(5, 2, 32, 2, 2, wall);
  r.rect(7, 2, 34, 2, 2, wall);
  r.rect(9, 2, 110, 1, 2, wall);
  for (const [i, k] of [77, 100, 214, 219, 220, 221, 222, 229, 230].entries()) r.put(2 + i, 8, k);
  r.rect(2, 10, 147, 2, 2);
  r.rect(4, 10, 243, 1, 2);
  r.put(13, 2, 6, F.STAR, wall);
  r.put(14, 2, 7, F.STAR, wall);
  r.rect(12, 3, 13, 3, 2, wall);
  const v = r.draw();
  assert.equal(v.props.length, 15);
  assert.deepEqual(v.starlight.get(2 + 3 * v.grid.w).tiles, [623, 631]);
  checkCuts(v);
});

test('hearth, window, ivy and framed sketches stay inside their masonry courses', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const studySheet of ['子供部屋 (2)', 'B_おばけ改変②']) for (let k = 1; k < 256; k++) {
    const kind = nurseryFixture(studySheet, k);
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
