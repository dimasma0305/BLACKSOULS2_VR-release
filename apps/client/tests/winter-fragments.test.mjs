import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid } from '../src/world/mapmesh.js';
import { drawRoof } from '../src/world/roof-lines.js';
import { wallTrim } from '../src/world/timber-walls.js';
import { winterCliffTowers, winterFragments, winterMasonry, winterWindows } from '../src/world/winter-fragments.js';
import { castleRoofs } from '../src/world/castle-roofs.js';
import { rampartBlock, winterTowers } from '../src/world/winter-gate.js';

const snow = '雪国 (1)', offset = 768;
function fixture() {
  const width = 12, height = 15, area = width * height;
  const data = new Uint16Array(area * 4), flags = new Uint16Array(8192);
  data.fill(2432, 0, area);
  flags[0] = 16;
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(8).fill(''), snow], flags: { data: flags },
  });
  function put(x, y, rows) {
    for (const [j, row] of rows.entries()) for (const [i, frame] of row.entries()) {
      const t = offset + frame;
      data[2 * area + x + i + (y + j) * width] = t;
      flags[t] = [138, 146, 154, 162, 198, 206].includes(frame) ? 0 :
        [8, 9, 10, 15, 16, 17, 18, 23, 133, 134, 136, 137, 144, 145].includes(frame) ? 16 : 15;
    }
  }
  return { grid, put };
}

test('bell tower gables replace their extra painted rows without claiming the arch or corridor', () => {
  const { grid, put } = fixture();
  const tower = first => Array.from({ length: 10 }, (_, j) => first.map(t => t + 8 * j));
  put(1, 0, tower([8, 9, 10]));
  put(8, 0, tower([15, 136, 137]));
  put(11, 0, [[138], [146]]);
  const before = grid.data.slice(), panels = new Map();
  winterTowers(grid, panels, () => true);
  const tips = winterFragments(grid, panels, () => true);
  assert.equal(tips.size, 14);
  assert.equal(panels.size, 48);
  for (const i of tips) assert.ok(!panels.has(i) && grid.anyPassable(i % grid.w, Math.floor(i / grid.w)));
  assert.ok(grid.anyPassable(4, 9) && grid.anyPassable(11, 1));
  panels.clear();
  assert.equal(winterFragments(grid, panels, () => true).size, 0);
  assert.deepEqual(grid.data, before);
});

test('tower halves only form standalone gables on the correct map edge', () => {
  const { grid, put } = fixture(), panels = new Map();
  put(0, 0, [[134], [142], [150], [158], [166], [174], [182], [190]]);
  for (const x of [4, 11]) put(x, 1, [[133], [141], [149], [165], [165]]);
  const before = grid.data.slice(), tips = winterFragments(grid, panels, () => true);
  assert.deepEqual([...tips], [0, 11 + grid.w]);
  assert.equal(panels.size, 10);
  for (const [i, p] of panels) {
    assert.ok(i % grid.w === 0 || i % grid.w === 11);
    assert.ok(p.rise(0.5) > p.rise(0) && p.rise(0) === p.rise(1));
  }
  panels.clear();
  assert.equal(winterFragments(grid, panels, i => i !== grid.w).size, 1);
  assert.equal(panels.size, 4);
  assert.deepEqual(grid.data, before);
});

test('only paired south-edge towers on complete blocked cliff courses keep their street foundations', () => {
  const { grid, put } = fixture(), panels = new Map(), { w, h } = grid;
  const corner = (h - 5) * w + 3;
  put(3, h - 5, [[133, 134], [141, 142], [149, 150], [157, 158], [165, 166]]);
  for (const [j, t] of [6732, 7090, 7088, 7088, 7096].entries()) {
    grid.data[corner + w * j] = grid.data[corner + w * j + 1] = t;
    grid.flags[t] = j ? 15 : 0;
  }
  const before = grid.data.slice();
  const footings = winterCliffTowers(grid, (i, street) =>
    street === corner + (i % w - 3) && street < i);
  assert.equal(footings.length, 8);
  assert.deepEqual([...castleRoofs(grid, panels, i => footings.includes(i))], [corner, corner + 1]);
  assert.deepEqual([...panels.keys()], footings);
  assert.ok(footings.every(i => !grid.anyPassable(i % w, Math.floor(i / w))));
  assert.deepEqual(grid.data, before);
  // One ramp, door, lower landing or mismatched backing protects the
  // entire pair, so a failed match cannot leave one side of a hole.
  for (const blocked of footings) assert.deepEqual(winterCliffTowers(grid, i => i !== blocked), []);
  grid.data[corner + 2 * w + 1] = 7096;
  assert.deepEqual(winterCliffTowers(grid, () => true), []);
  grid.data.set(before);
  grid.flags[offset + 158] = 0;
  assert.deepEqual(winterCliffTowers(grid, () => true), []);
});

test('red and slate roofs follow the blocked masonry and leave projecting tips walkable', () => {
  const { grid, put } = fixture(), panels = new Map();
  put(0, 1, [[197, 198], [205, 206], [213, 214], [157, 158], [165, 166], [173, 174], [181, 182]]);
  put(3, 0, [[136, 137], [144, 145], [152, 153], [160, 161, 154], [160, 161, 162],
    [168, 169], [176, 177], [184, 185], [192, 193]]);
  put(8, 0, [[8, 136, 137], [16, 144, 145], [24, 152, 153], [32, 160, 161],
    ...Array(10).fill([72, 200, 201])]);
  const before = grid.data.slice(), tips = winterFragments(grid, panels, () => true);
  assert.equal(tips.size, 14);
  assert.equal(panels.size, 60);
  assert.equal(panels.get(3 * grid.w).run.winterFragment, 'red');
  for (const i of tips) assert.ok(!panels.has(i) && grid.anyPassable(i % grid.w, Math.floor(i / grid.w)));
  for (const [i, p] of panels) {
    const x = i % grid.w, y = Math.floor(i / grid.w);
    assert.ok(!grid.anyPassable(x, y) && p.run.art.has(i));
    if (panels.get(i + 1)?.run === p.run) assert.equal(p.rise(1), panels.get(i + 1).rise(0));
    let faces = 0;
    drawRoof({ ...p, eave: 4 }, x, y, 1, 'slate', 'stone', 'snow', (_, pts, shade, n) => {
      assert.ok(pts.flat().every(Number.isFinite) && shade.every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 1e-6);
      faces++;
    });
    assert.ok(faces >= 5);
  }
  assert.deepEqual(grid.data, before);
  panels.clear();
  grid.flags[offset + 160] = 0;
  grid.flags[offset + 213] = 0;
  assert.equal(winterFragments(grid, panels, () => true).size, 0);
  assert.equal(panels.size, 0);
});

test('window relief belongs to the exposed masonry course and keeps its original sheet', () => {
  for (const k of [41, 49, 64, 172, 189, 190, 197, 205, 221, 222, 229, 230, 238, 239]) {
    assert.ok(rampartBlock(snow, offset + k));
    assert.ok(!rampartBlock('Outside_B', offset + k));
  }
  assert.ok(winterMasonry(snow, offset + 142) && winterMasonry(snow, offset + 72));
  for (const t of [134, 138, 154, 162, 198, 206]) assert.ok(!winterMasonry(snow, offset + t));
  const faces = [], face = [[0, 1, 0], [0, 0, 0], [0, 0, 1], [0, 1, 1]];
  for (let r = 0; r < 4; r++) winterWindows(offset + 238, 'W', r, 3, face, [-1, 0, 0],
    (material, points) => faces.push({ material, points }), (layer, key) => [layer, key], wallTrim, () => 'stone');
  assert.ok(faces.length > 1);
  assert.deepEqual(faces.filter(f => f.material !== 'stone').map(f => f.material), [[8, 'winter-amber']]);
  assert.ok(faces.every(f => f.points.every(([x, y, z]) => x >= -0.15 && y >= 0 && y <= 1 && z >= 0 && z <= 1)));
});
