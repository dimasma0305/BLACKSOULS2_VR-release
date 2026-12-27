import test from 'node:test';
import assert from 'node:assert/strict';
import { backedBorders, groundBacking } from '../src/world/ground-backing.js';
import { TILE } from '../src/world/tiles.js';

function fixture() {
  const grid = {
    w: 20, h: 20, map: {}, tileset: { tileset_names: ['', 'Outside_A2'] },
    tile: (x, y, z) => z ? 0 : 1544, anyPassable: () => true,
  };
  const options = {
    outdoor: true, opening: true, floor: () => true,
    sample: id => ({ empty: id === 1544, cover: id === 1544 ? 0 : 1, lum: 95 }),
  };
  return { grid, options };
}

test('the opening garden fills transparent ground underneath decals and reuses its paving for cut turf', () => {
  const { grid, options } = fixture();
  const base = groundBacking(grid, options);
  assert.equal(base.count, 400);
  assert.equal(base.tile, TILE.A2);
  const drawn = [];
  const layer = backedBorders(base, null, { draw: (ctx, tile) => drawn.push(tile) },
    () => ({ getContext: () => ({ fillRect() {}, drawImage() {} }) }));
  const center = layer.of(10, 9);
  assert.equal(center, layer.of(10, 9));
  assert.deepEqual(drawn, [TILE.A2, TILE.A2 + 96]);
  assert.equal(layer.of(0, 0), layer.of(19, 19));
  assert.notEqual(center, layer.of(0, 0));
  assert.equal(grid.tile(10, 9, 0), 1544);
});

test('use a local surface only for absent floor art, preserving sky, drops, water and painted backgrounds', () => {
  const { grid, options } = fixture();
  options.opening = false;
  grid.tile = (x, y, z) => z === 1 ? (x === 5 ? TILE.A2 : 0) : [1544, TILE.A5, TILE.A1, 0, 0, 1544, 1544][x] || 0;
  grid.anyPassable = x => x < 4;
  options.floor = x => x !== 6;
  const base = groundBacking(grid, options);
  assert.equal(base.tile, TILE.A5);
  assert.equal(base.garden, false);
  assert.deepEqual(Array.from({ length: 7 }, (_, x) => base.has(x, 0)), [true, false, false, true, false, false, false]);
  assert.equal(groundBacking(grid, { ...options, openSky: true }), null);
  assert.equal(groundBacking(grid, { ...options, sideView: true }), null);
  grid.map.parallax_name = 'Water1';
  assert.equal(groundBacking(grid, options), null);
});

test('the two looping star panoramas get a lattice over playable tiles only', () => {
  const { grid, options } = fixture();
  Object.assign(grid, { w: 37, h: 28, anyPassable: (x, y) => y < 20 });
  Object.assign(grid.map, { parallax_name: '64380033_p2_master1200', scroll_type: 2 });
  const base = groundBacking(grid, options);
  assert.equal(base.stars, true);
  assert.equal(base.count, 740);
  assert.equal(base.has(0, 21), false);
  const rects = [];
  const layer = backedBorders(base, null, null, () => ({ getContext: () => ({ fillRect: (...args) => rects.push(args) }) }));
  layer.of(0, 0);
  assert.ok(rects.length && rects.every(([, , w, h]) => w === 1 || h === 1));
});
