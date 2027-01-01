import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { thicketSurface } from '../src/world/thicket.js';
import { ladderFoot, ladderStyle } from '../src/world/stairs.js';
import { reliefProfile } from '../src/world/wall-relief.js';
import { wallFixture } from '../src/world/wall-fixtures.js';

function fixture(sheet) {
  const w = 34, h = 16, n = w * h;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192);
  data.fill(2816, 0, n);
  flags[0] = F.STAR;
  const grid = new MapGrid({ width: w, height: h, data: { data } }, {
    tileset_names: ['', '', '', '', '', '', '', sheet], flags: { data: flags },
  });
  function place(x, y, k, width = 1, height = 1, flag = F.ALL) {
    for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
      const tile = 512 + k + i + j * 8;
      flags[tile] = flag;
      data[2 * n + x + i + (y + j) * w] = tile;
    }
  }
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => y === 3 ? -8 : 9);
    assert.deepEqual(data, before);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    for (const [i, { look }] of models.entries()) {
      const m = propModel(look), label = look.style + '/' + look.pose;
      // The grove stump embeds its splayed roots just below the surface.
      const low = m.wood.boundingBox.min.y;
      assert.ok(low <= 0.004 && low >= (look.style === 'ivyStump' ? -0.09 : -0.004), label + ' base ' + low);
      const high = Math.max(...props[i].targets.map(t => t[3]));
      assert.ok(Math.abs(high - m.high) < 0.04, label + ' top ' + m.high + ' vs ' + high);
      const cut = halve(m.wood, new Vector3(0, m.high * 0.5, 0), new Vector3(0, 1, 0));
      assert.equal(cut?.length, 2, label);
      for (const g of [m.wood, wreckOf(m, look), ...cut]) {
        assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), label);
        g.dispose();
      }
    }
    return { ...view, props, models };
  }
  return { grid, place, draw };
}

test('the canopy stands at the lip, leaving the drop, the middle passage and ladder intact', () => {
  const { grid, place, draw } = fixture('do8');
  place(2, 3, 75, 2, 2, F.STAR);
  place(6, 4, 136, 4, 1, F.STAR);
  place(6, 5, 144, 1, 1, F.STAR);
  place(11, 4, 116, 2);
  place(15, 4, 237, 3, 1, 0);
  place(19, 5, 140, 2, 4);
  place(22, 4, 118, 1, 3, F.LADDER);
  place(25, 3, 99, 2, 1, F.STAR);
  const { props, grid: result } = draw();
  assert.equal(props.length, 7);
  assert.equal(props[0].base, 9);
  assert.deepEqual(props[0].feet, [[2, 4], [3, 4]]);
  const vine = props[1];
  assert.ok(vine.overheadOnly && vine.targets.filter(t => t[0] >= 7 && t[0] <= 8).every(t => t[2] > 2.3));
  assert.equal(result.tile(25, 3, 2), 611);
  for (let y = 4; y <= 6; y++) {
    const t = result.tile(22, y, 2);
    assert.equal(ladderStyle('do8', t), 'vine');
    assert.equal(ladderFoot(result, 22, y, t), true);
  }
  assert.equal(thicketSurface(grid, 0, 0, 512 + 41), 'canopy edge');
  assert.ok(reliefProfile('do8', 512 + 113));
  assert.equal(ladderStyle('do7', 512 + 118), null);
});

test('alpine scree retains its passage and only complete rock groups replace the original art', () => {
  const { grid, place, draw } = fixture('雪国 (10)');
  for (const [x, k, a, b] of [[1, 6, 2, 2], [4, 22, 2], [7, 23], [9, 31], [11, 170, 2, 2], [14, 176, 2]]) place(x, 2, k, a, b);
  place(17, 2, 38, 1, 2, 0);
  place(19, 3, 168, 2, 1, 0);
  place(21, 1, 6, 2);
  const { props, grid: result } = draw();
  assert.equal(props.length, 9);
  assert.equal(result.tile(21, 1, 2), 518);
  assert.equal(result.anyPassable(17, 2), true);
  assert.equal(thicketSurface(grid, 0, 0, 512 + 104), 'stair tread');
  assert.equal(wallFixture('雪国 (10)', 512 + 245), 'thicket window');
});

test('a canopy bed has a low mattress, four posts and empty space under the drapes', () => {
  const { place, draw } = fixture('食肉園 (8)');
  place(1, 1, 130, 3, 5);
  place(5, 1, 130, 3, 4);
  for (const [x, k, w, h] of [[9, 0, 2, 3], [12, 4, 1, 2], [14, 25, 4, 2], [19, 31, 1, 2],
    [21, 110, 1, 2], [23, 128, 1, 2], [25, 133], [27, 145, 1, 3], [29, 168, 3, 3]]) place(x, 1, k, w, h);
  place(3, 8, 224, 2, 3);
  place(6, 8, 211, 1, 2);
  place(9, 8, 173);
  place(12, 8, 214);
  const { props, grid: view } = draw();
  assert.equal(props.length, 17);
  const bed = props[0];
  assert.equal(bed.cells.length, 15);
  assert.equal(bed.feet.length, 9);
  assert.equal(bed.targets.filter(t => t[2] < 2 && t[3] > 2).length, 4);
  assert.equal(view.tile(6, 3, 2), 659);
  assert.equal(wallFixture('食肉園 (8)', 519), 'sweet frame');
});
