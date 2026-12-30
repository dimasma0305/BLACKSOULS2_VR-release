import test from 'node:test';
import assert from 'node:assert/strict';
import { skyLook, sunDirection, nightNote } from '../src/world/skylook.js';
import * as THREE from 'three';
import { MEADOW, Meadow, sow, sowBeds, grassPixel } from '../src/world/meadow.js';
import { gardenTile } from '../src/world/garden.js';
import { landBeyond, rimGeometry, shutIn } from '../src/world/scenery.js';
import { wildPlant } from '../src/world/understory.js';
import { Sky } from '../src/world/sky.js';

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
  const blue = { ...gridOf(rows), tile: () => 1656 };
  const waters = rows.flatMap((row, y) => Array.from(row, (_, x) => ({ x, y, id: 1656 })));
  assert.equal(landBeyond(blue, flat)[2].water, false);
  assert.equal(landBeyond(blue, { ...flat, waters })[2].water, true);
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

test('dry surroundings join at the corners, rise beyond the lip and leave water level', () => {
  const north = rimGeometry(90, 84, -180, -180, 270, 0.4, true);
  const west = rimGeometry(90, 84, -180, 0.4, 0.4, 83.6, true);
  const flat = rimGeometry(90, 84, -180, -180, 270, 0.4, false);
  const vertices = g => {
    const p = g.attributes.position;
    return Array.from({ length: p.count }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)]);
  };
  const seam = g => vertices(g).filter(([x, , z]) => x < 0.401 && Math.abs(z - 0.4) < 0.001);
  assert.ok(seam(north).length > 10);
  assert.deepEqual(seam(north), seam(west));
  assert.ok(vertices(north).some(([, y]) => y > 5));
  assert.ok(vertices(north).every(([x, y, z]) => z < 0 || x < 0 || x > 90 || y === 0));
  assert.equal(flat.index.count, 6);
  assert.ok(vertices(flat).every(([, y]) => y === 0));
  for (const g of [north, west, flat]) {
    assert.ok(g.attributes.normal.getY(0) > 0);
    g.dispose();
  }
});

test('authored beds root in the floor and follow scorch and rewind without growing on masks or water', () => {
  const grid = { tileset: { tileset_names: [...Array(8).fill(''), 'オイスターＢ'] },
    flag: () => 0, tile: (x, y, z) => z ? 0 : 2816 };
  const x = 4, y = 3, tile = 768 + 71;
  const bed = gardenTile(grid, x, y, tile);
  assert.equal(bed.species, 'frond');
  assert.equal(gardenTile(grid, x, y, 71), null);
  for (const flag of [15, 16, 32]) assert.equal(gardenTile({ ...grid, flag: () => flag }, x, y, tile), null);
  for (const base of [0, 2048]) assert.equal(gardenTile({ ...grid, tile: () => base }, x, y, tile), null);
  const floorAt = (u, v) => u / 8 + v / 4;
  const plants = sowBeds([{ x, y, bed }], floorAt);
  assert.deepEqual(plants, sowBeds([{ x, y, bed }], floorAt));
  assert.equal(plants.length, 5);
  for (const t of plants) {
    assert.equal(Math.floor(t.x), x);
    assert.equal(Math.floor(t.y), y);
    assert.ok(Math.abs(t.h - floorAt(t.x - 0.5, t.y - 0.5)) < 1e-8);
  }
  const meadow = new Meadow(plants, { w: 8, h: 8 });
  const [p] = meadow.patches;
  assert.ok(p.whole.every(Number.isFinite));
  const dirty = (a, b, size) => a <= x && x < a + size && b <= y && y < b + size;
  meadow.syncDents(dirty, (a, b) => a === x && b === y);
  assert.equal(p.look.array[3], 0);
  meadow.singe([{ x: 6, z: 5, r: 8, at: () => 1 }]);
  assert.equal(p.look.array[3], 0);
  meadow.syncDents(dirty, () => false);
  assert.ok(p.look.array[3] > 0 && p.look.array[3] < p.whole[3]);
  assert.notDeepEqual(p.look.array, p.whole);
  meadow.singe([]);
  assert.deepEqual(p.look.array, p.whole);
  meadow.dispose();
});

test('forest beds keep their petal colours and leave fallen leaves, rocks and blocking shrubs alone', () => {
  const grid = { tileset: { tileset_names: [...Array(5).fill(''), '名無しの森', '名無しの森 (2)', '名無しの森 (3)'] },
    flag: () => 0, tile: (x, y, z) => z ? 0 : 2816 };
  const bed = k => gardenTile(grid, 3, 4, k);
  const flowers = [135, 143, 151, 159, 167].map(bed);
  assert.equal(new Set(flowers.map(f => f.color)).size, 5);
  for (const k of [54, 158, 165, 257]) assert.equal(bed(k).species, 'rosette');
  for (const k of [166, 260, 261, 533, 541, 549]) assert.equal(bed(k), null);
  assert.equal(gardenTile({ ...grid, flag: () => 15 }, 3, 4, 158), null);
  assert.equal(gardenTile({ ...grid, tile: () => 2048 }, 3, 4, 135), null);
});

test('regional plant meshes keep their pigments, burn marks, patch budget and restoration', () => {
  for (const kind of ['poppy', 'daisy', 'rosette', 'rush', 'frond']) {
    const { pos, shade, idx } = wildPlant(kind);
    assert.equal(pos.length / 3, shade.length / 2);
    assert.ok(pos.every(Number.isFinite));
    assert.ok(idx.every(i => i >= 0 && i < pos.length / 3));
    assert.ok(idx.length <= 60 * 3);
  }
  const green = tile([60, 140, 50]);
  const field = { w: 24, h: 16, pixels: () => green, open: () => true, floorAt: () => 0, max: 800 };
  const tufts = sow({ ...field, kind: 'cemetery' });
  assert.equal(tufts.length, 800);
  assert.notDeepEqual(tufts.map(t => t.flower), sow({ ...field, kind: 'coast' }).map(t => t.flower));
  tufts[0].rush = true;
  tufts[0].tall = 3.6;
  const meadow = new Meadow(tufts, field);
  assert.ok(meadow.patches.length <= 2 * 3 * 2 + 1);
  assert.ok(meadow.patches.some(p => p.species === 'rush'));
  const reed = meadow.shapes[meadow.patches.findIndex(p => p.species === 'rush')];
  assert.ok(reed.userData.meadowHeight > 1.15 && reed.userData.meadowBend > 4);
  assert.ok(reed.boundingSphere.radius > reed.userData.meadowHeight);
  meadow.singe([{ x: 10, z: 10, r: 80, at: () => 1 }]);
  for (const patch of meadow.patches) assert.ok(patch.look.array[3] < patch.whole[3]);
  meadow.singe([]);
  for (const patch of meadow.patches) assert.deepEqual(patch.look.array, patch.whole);
  meadow.dispose();
  assert.equal(meadow.shapes.length, 0);
});

test('a living skyline is stable per map, released on transfer and independent of shared cloud noise', () => {
  const sky = new Sky(new THREE.Scene());
  const look = { ...skyLook({ outdoor: true, kind: 'forest' }), name: 'forest', mapId: 7 };
  const texture = () => sky.living.uniforms.lsSkyline.value;
  sky.buildLiving(look, {});
  const first = texture(), noise = sky.living.uniforms.lsNoise.value;
  let freed = 0;
  first.addEventListener('dispose', () => freed++);
  assert.equal(first.wrapS, THREE.RepeatWrapping);
  sky.buildLiving(look, {});
  assert.equal(texture(), first);
  sky.buildLiving({ ...look, mapId: 8 }, {});
  assert.equal(freed, 1);
  assert.notDeepEqual(texture().image.data, first.image.data);
  sky.buildLiving(look, {});
  assert.deepEqual(texture().image.data, first.image.data);
  sky.buildLiving({ ...look, name: 'cosmic', tall: 0 }, {});
  assert.equal(texture(), noise);
  sky.clear();
});
