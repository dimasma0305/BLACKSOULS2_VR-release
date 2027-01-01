import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { drawRoof } from '../src/world/roof-lines.js';
import { goldRoofs } from '../src/world/gold-roofs.js';

function house(sheet = 'Outside_C') {
  const width = 10, height = 12, n = width * height;
  const data = new Uint16Array(n * 4), flags = new Uint16Array(8192);
  flags[0] = 16;
  flags[5840] = flags[5456] = 15;
  data.fill(2816, 0, n);
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(6).fill(''), sheet], flags: { data: flags },
  });
  const at = (x, y) => x + y * width;
  const row = (y, tiles, start = 1) => tiles.forEach((k, i) => {
    const x = start + i;
    data[at(x, y) + n * 2] = 256 + k;
    flags[256 + k] = k < 141 ? 17 : 15;
    if (k >= 141) data[at(x, y)] = x < 5 ? 5456 : 6800;
  });
  row(1, [133, 134, 134, 134, 134, 134, 135]);
  row(2, [141, 142, 142, 142, 142, 142, 143]);
  row(3, [149, 150, 150, 150, 155, 142, 143]);
  row(4, [141, 142, 143], 5);
  row(5, [149, 150, 151], 5);
  for (let x = 1; x <= 7; x++) data[at(x, x < 5 ? 4 : 6)] = 5840;
  return { grid, row, at };
}

test('joined gold roofs share a gutter while the spill above the street has no structural cells', () => {
  const { grid, at } = house(), panels = new Map(), before = grid.data.slice();
  const tips = goldRoofs(grid, panels, () => true);
  assert.equal(tips.size, 7);
  assert.equal(panels.size, 20);
  assert.deepEqual(grid.data, before);
  for (const i of tips) {
    assert.ok(grid.anyPassable(i % grid.w, 1));
    assert.equal(panels.has(i), false);
  }
  assert.equal(panels.get(at(4, 2)).rise(1), panels.get(at(5, 2)).rise(0));
  assert.ok(panels.get(at(6, 3)).rise(0.5) > panels.get(at(5, 3)).rise(0.5));
  for (const [i, panel] of panels) {
    assert.ok(!grid.anyPassable(i % grid.w, Math.floor(i / grid.w)));
    assert.equal(panel.wall, 5840);
    assert.equal(panel.run, panels.get(at(1, 2)).run);
    const quads = [];
    drawRoof({ ...panel, eave: 4 }, i % grid.w, Math.floor(i / grid.w), T, 1, 2, 3,
      (_, vertices, shades, normal) => quads.push([...vertices.flat(), ...shades, ...normal]));
    assert.ok(quads.length >= 6 && quads.flat().every(Number.isFinite));
    assert.ok(quads.every(q => Math.min(q[1], q[4], q[7], q[10]) > 3.9 * T));
  }
});

test('a short gold roof is independent of the nearby return and its windows', () => {
  const { grid, row, at } = house(), panels = new Map();
  row(6, [133, 134, 134, 135]);
  row(7, [141, 142, 142, 143]);
  row(8, [149, 150, 150, 151]);
  for (let x = 1; x <= 4; x++) grid.data[at(x, 9)] = 5840;
  const tips = goldRoofs(grid, panels, i => i !== at(5, 3));
  assert.equal(tips.size, 4);
  assert.equal(panels.size, 8);
  assert.equal(panels.has(at(1, 4)), false);
});

test('a missing return, a swapped sheet or a passable tile leaves the whole drawing unclaimed', () => {
  for (const issue of ['return', 'sheet', 'walk', 'overlap']) {
    const { grid, at, row } = house(issue === 'sheet' ? 'Inside_C' : 'Outside_C');
    if (issue === 'return') row(3, [142], 5);
    if (issue === 'walk') grid.flags[256 + 143] = 0;
    const panels = new Map();
    if (issue === 'overlap') panels.set(at(7, 5), { existing: true });
    assert.equal(goldRoofs(grid, panels, () => true).size, 0, issue);
    assert.equal(panels.size, issue === 'overlap' ? 1 : 0);
  }
});
