import test from 'node:test';
import assert from 'node:assert/strict';
import { skyLook, sunDirection, nightNote } from '../src/world/skylook.js';
import { MEADOW, sow, grassPixel } from '../src/world/meadow.js';
import { landBeyond, shutIn } from '../src/world/scenery.js';

const SAND = 2816, GRASS = 2864, SEA = 2048;
const gridOf = rows => ({ w: rows[0].length, h: rows.length, tile: (x, y, z) => (z ? 0 : { s: SAND, g: GRASS, w: SEA, x: 0 }[rows[y][x]]) });
const flat = { isPit: () => false, isSolid: () => false, floorAt: () => 0 };

test('a sky outdoors, none indoors; night where the map is toned dark', () => {
  assert.equal(skyLook({ outdoor: false, kind: 'dungeon' }, ''), null);
  const day = skyLook({ outdoor: true, kind: 'forest' }, ''), night = skyLook({ outdoor: true, kind: 'forest' }, '<色調 -68, -68, 0, 68>');
  assert.ok(day && night);
  assert.notDeepEqual(day, night);
  assert.equal(!!nightNote('<色調 -68, -68, 0, 68>'), true);
  assert.equal(!!nightNote('<色調 0, 0, 0, 0>'), false);
  for (const l of [day, night]) { const d = sunDirection(l); assert.ok(Math.abs(Math.hypot(d.x, d.y, d.z) - 1) < 1e-6 && d.y > 0); }
});

test('each side of a map goes on with its own ground: the sea with sea, sand with sand', () => {
  const rows = Array.from({ length: 12 }, () => 'wwwsssssssgg');
  const land = landBeyond(gridOf(rows), flat);
  assert.equal(land.length, 4);
  assert.deepEqual([land[2].tile, land[2].water], [SEA, true]);
  assert.deepEqual([land[3].tile, land[3].water], [GRASS, false]);
  assert.equal(land[0].tile, SAND);
  const lake = 2528, wide = { ...gridOf(rows), tile: (x, y, z) => (z ? 0 : x < 3 ? lake : SAND) };
  assert.deepEqual([landBeyond(wide, flat)[2].tile, landBeyond(wide, flat)[2].water], [lake, true]);
  assert.equal(landBeyond(gridOf(Array.from({ length: 8 }, () => 'xxxxxxxx')), flat), null);
});

const tile = rgb => { const px = new Uint8ClampedArray(32 * 32 * 4); for (let i = 0; i < px.length; i += 4) px.set([...rgb, 255], i); return px; };
test('grass grows on what is drawn green, the same each time, never too much of it', () => {
  assert.ok(grassPixel(60, 140, 50));
  for (const [r, g, b] of [[200, 180, 120], [90, 90, 90], [40, 80, 200]]) assert.ok(!grassPixel(r, g, b));
  const green = tile([60, 140, 50]), sand = tile([200, 180, 120]);
  const field = { w: 8, h: 8, pixels: x => (x < 4 ? green : sand), open: (x, y) => y > 0, floorAt: () => 1 };
  const tufts = sow(field);
  assert.ok(tufts.length > 100);
  assert.deepEqual(tufts, sow(field));
  for (const t of tufts) assert.ok(t.x >= 0 && t.x < 4 && t.y >= 1 && t.y <= 8 && t.h === 1);
  assert.equal(sow({ ...field, max: 50 }).length, 50);
  assert.ok(MEADOW.maxTufts <= 200000);
});

test('a place walled in black gets no daylight', () => {
  const grid = gridOf(['ssss', 'ssss']), black = tile([4, 4, 6]), sand = tile([200, 180, 120]);
  assert.equal(shutIn(grid, x => (x < 2 ? black : sand)), true);
  assert.equal(shutIn(grid, () => sand), false);
  assert.equal(shutIn(grid, () => null), false);
});
