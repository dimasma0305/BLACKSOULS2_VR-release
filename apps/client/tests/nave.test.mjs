import test from 'node:test';
import assert from 'node:assert/strict';
import { F } from '../src/world/tiles.js';
import { MapGrid } from '../src/world/mapmesh.js';
import { marketView } from '../src/world/market.js';
import { naveSheet, naveMounts } from '../src/world/nave.js';
import { houseMounts } from '../src/world/house-mounts.js';
import { drawStarlight } from '../src/world/starlight.js';

function wall(sheet, slot = 8) {
  const n = 5 * 14, flags = new Uint16Array(8192), data = new Uint16Array(4 * n);
  const names = Array(9).fill('');
  names[slot] = sheet;
  data.fill(7088, 0, n);
  flags[7088] = F.ALL;
  flags[0] = F.STAR;
  const grid = new MapGrid({ width: 5, height: 14, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const put = (x, y, k, mask = F.ALL) => {
    const tile = k + 256 * (slot - 5);
    data[n * 2 + y * 5 + x] = tile;
    flags[tile] = mask;
  };
  return { grid, put, data, n };
}

test('upper and lower lancets scale together, with one wall owner and no change to passage', () => {
  const { grid, put } = wall(naveSheet);
  for (let i = 0; i < 3; i++) {
    put(2, 2 + i, 128 + i * 8);
    put(2, 11 + i, 30 + i * 8, [0, F.STAR, F.ALL][i]);
  }
  const view = marketView(grid);
  const key = 13 * 5 + 2;
  assert.equal(view.projection.size, 6);
  assert.equal(view.starlight.size, 1);
  for (let y = 0; y < 14; y++) {
    assert.equal(view.grid.tile(2, y, 2), 0);
    assert.equal(grid.anyPassable(2, y), view.grid.anyPassable(2, y));
  }
  for (const height of [2, 6]) {
    const art = [];
    drawStarlight(view.starlight.get(key), 2, 13, 1, 0, height, (mat, vertices) => {
      for (const [x, y, z] of vertices) assert.ok(x >= 2 && x <= 3 && y >= 0 && y <= height && z >= 14 && z < 14.2);
      if (typeof mat === 'number') art.push(mat & 255);
    }, (...rgb) => rgb, id => id);
    assert.deepEqual(art.sort((a, b) => a - b), [30, 38, 46, 128, 136, 144]);
  }
});

test('rose window spans three breakable columns and a missing or claimed tile keeps the whole painting', () => {
  const { grid, put, data, n } = wall(naveSheet, 6);
  for (let x = 1; x <= 3; x++) for (let y = 7; y <= 9; y++) put(x, y, 205 + x - 1 + 8 * (y - 7));
  const run = occupied => {
    const hidden = new Set(), banks = new Map();
    naveMounts(grid, occupied, hidden, banks);
    return [hidden.size, ...banks.keys()];
  };
  assert.deepEqual(run(new Set()), [9, 66, 67, 68]);
  assert.deepEqual(run(new Set([42])), [0]);
  data[2 * n + 42] = 0;
  assert.deepEqual(run(new Set()), [0]);
});

test('six shelf courses share their front and omit incomplete or occupied runs', () => {
  const { grid, put, data } = wall('Inside_B', 5);
  for (const [j, k] of [54, 62, 53, 61, 53, 61].entries()) put(1, 6 + j, k);
  data[66] = 0;
  const hidden = new Set(), banks = new Map();
  houseMounts(grid, new Set([41]), hidden, banks);
  assert.equal(banks.size, 0);
  houseMounts(grid, new Set(), hidden, banks);
  assert.equal(hidden.size, 6);
  assert.deepEqual(banks.get(61).tiles, [54, 62, 53, 61, 53, 61]);
  put(1, 7, 70);
  const next = new Set();
  houseMounts(grid, new Set(), next, new Map());
  assert.equal(next.size, 0);
});
