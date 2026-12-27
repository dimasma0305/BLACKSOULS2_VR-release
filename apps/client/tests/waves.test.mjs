import test from 'node:test';
import assert from 'node:assert/strict';
import { BED, WAVES, Waves, scoop, sunken } from '../src/world/waves.js';

// a round lake 1.4 m deep in flat land a little higher
const lake = (r = 10) => (x, z) => (Math.hypot(x, z) < r ? { bed: -1.4, level: 0 } : { bed: 0.1, level: null });
const run = (w, s) => { for (let i = 0; i < Math.round(s / WAVES.step) && w.on; i++) w.go(WAVES.step); };
const sane = w => { for (const k of ['h', 'qx', 'qz', 'foam', 'ice']) for (const v of w[k]) assert.ok(Number.isFinite(v), k); for (const v of w.h) assert.ok(v >= 0); };

test('a lake nobody touches stays as it lies, and is soon no longer reckoned', () => {
  const w = new Waves(); w.begin(0, 0, lake());
  run(w, 1);
  assert.ok(Math.abs(w.at(0, 0).level) < 1e-4); assert.equal(w.at(0, 12).level - w.at(0, 12).y, 0);
  run(w, 2);
  assert.equal(w.on, false);
});
test('a blast presses it away to the bed, it stands up round about and comes back to rest', () => {
  const w = new Waves(); w.begin(0, 0, lake());
  w.press({ x: 0, z: 0, r: 5, head: 20, for: 0.2 }); run(w, 0.6); sane(w);
  assert.ok(w.at(0, 0).level - w.at(0, 0).y < 0.1);
  let high = 0; for (let d = 3; d < 10; d += 0.5) high = Math.max(high, w.at(d, 0).level);
  assert.ok(high > 0.5);
  run(w, WAVES.long + 5); sane(w);
  assert.equal(w.on, false);
});
test('nothing comes from nowhere: while it splashes there is never more than there was', () => {
  const w = new Waves(); w.begin(0, 0, lake()); const much = w.much;
  w.press({ x: 0, z: 0, r: 4, head: 15, for: 0.2 });
  for (let i = 0; i < 12; i++) { run(w, 0.2); assert.ok(w.much <= much * 1.0001); }
  assert.ok(w.much > much * 0.5);
});
test('what draws lifts a hill of it, and asking every frame does not add up', () => {
  const w = new Waves(); w.begin(0, 0, lake());
  let top = 0; for (let i = 0; i < 180; i++) { w.press({ x: 0, z: 0, r: 3, head: -4, for: 0.05, one: true }); w.go(WAVES.step); top = Math.max(top, w.at(0, 0).level); }
  sane(w); assert.equal(w.pulls.length, 1); assert.ok(top > 1.5 && top < 9, `${top}`);
});
test('a blade holds it apart along its way only', () => {
  const w = new Waves(); w.begin(0, 0, lake());
  w.press({ x: 0, z: 0, r: 0.9, way: 0, half: 6, head: 14, for: 0.42 }); run(w, 0.35);
  assert.ok(w.at(4, 0).level - w.at(4, 0).y < 0.4); assert.ok(w.at(0, 6).level > -0.3);
});
test('frost keeps it as it stood, and it melts', () => {
  const w = new Waves(); w.begin(0, 0, lake());
  w.press({ x: 0, z: 0, r: 5, head: 16, for: 0.2 }); run(w, 0.6); w.freeze(0, 0, 9);
  const o = [0, 2, 4, 6].map(x => w.at(x, 0).level); run(w, 2);
  [0, 2, 4, 6].forEach((x, i) => assert.ok(Math.abs(w.at(x, 0).level - o[i]) < 0.03));
  run(w, WAVES.melt); assert.ok(w.at(0, 0).ice < 0.12);
});
test('walls hold it, and a hole that is still dry fills', () => {
  const w = new Waves(), wall = (x, z) => (x > 4 && x < 6 ? null : { bed: -1.4, level: x >= 6 ? null : 0, dry: x < -4 });
  w.begin(0, 0, wall); assert.ok(w.at(-5, 0).level < -1.39);
  run(w, 2); sane(w);
  assert.ok(w.at(-5, 0).level > -1.2); assert.equal(w.h[64 * w.n + 64 + 20], 0);
});
test('a bed dug deeper keeps the water that is over it, and only there is it read anew', () => {
  const w = new Waves(); w.begin(0, 0, lake()); let asked = 0;
  w.read((x, z) => { asked++; return { bed: -3, level: 0, x, z }; }, { x: 0, z: 0, r: 2 });
  assert.ok(asked < 200); assert.ok(Math.abs(w.at(0, 0).y + 3) < 1e-6); assert.ok(Math.abs(w.at(0, 0).level + 1.6) < 1e-5); assert.ok(Math.abs(w.at(6, 0).y + 1.4) < 1e-5);
});
test('going on elsewhere takes what moves along', () => {
  const w = new Waves(); w.begin(0, 0, lake(40)); w.press({ x: 5, z: 0, r: 4, head: 15, for: 0.2 }); run(w, 0.5);
  const was = w.at(9, 0).level; assert.equal(w.begin(2, 0, lake(40)), false); assert.equal(w.begin(12, 0, lake(40)), true);
  assert.ok(Math.abs(w.at(9, 0).level - was) < 1e-4);
});
test('holes in the bed: deepest in the middle, nothing beyond them, never bottomless', () => {
  const c = { x: 0, z: 0, r: 4, depth: 2 };
  assert.ok(scoop(c, 0, 0) > 0.8); assert.equal(scoop(c, 6, 0), 0); assert.equal(sunken([], 0, 0), 0);
  const once = sunken([c], 0, 0), much = sunken(Array(40).fill(c), 0, 0);
  assert.ok(once > 1.5 && much > once && much <= BED.deepest);
  const cut = { x: 0, z: 0, r: 0.6, depth: 1, way: Math.PI / 2, half: 5 };
  assert.ok(sunken([cut], 0, 4) > 0.3); assert.equal(sunken([cut], 4, 0), 0);
});
test('ice that is struck bursts, only where it is struck', () => {
  const w = new Waves(); w.begin(0, 0, lake()); w.freeze(0, 0, 8);
  assert.ok(w.crack(0, 0, 2) > 5); assert.equal(w.at(0, 0).ice, 0); assert.ok(w.at(5, 0).ice > 0.5); assert.equal(w.crack(0, 0, 1), 0);
});
test('what the player aims passes over open water, not through walls; what monsters see is as before', async () => {
  const { G } = await import('../src/core/globals.js'), { lineOfSight, sightOver } = await import('../src/world/collision.js'), { clearEdgeCache } = await import('../src/world/collision.js');
  clearEdgeCache();
  const was = { map: G.map, scenery: G.scenery, top: G.solidTopAt, floor: G.floorAt, view: G.view };
  try {
    // cells 3-5 of a row are a lake; a wall stands at 8
    const wet = x => x >= 3 && x <= 5;
    G.view = null; G.floorAt = () => 0; G.solidTopAt = x => (x === 8 ? 2 : -Infinity);
    G.map = { validW: () => true, wrapX: x => x, wrapY: y => y, loopX: false, loopY: false, walkable: x => !wet(x) && x !== 8, passableFor: (c, x) => !wet(x) && x !== 8, grid: { w: 12, h: 3, valid: () => true } };
    G.scenery = { water: { still: x => (wet(Math.floor(x / 1.5)) ? { level: 0, y: -1.4 } : null) } };
    if (!lineOfSight(0, 1, 7, 1)) { assert.equal(sightOver(0, 1, 7, 1), true); assert.equal(sightOver(0, 1, 10, 1), false); assert.equal(sightOver(7, 1, 9, 1), false); } else assert.fail('the lake is meant to be shut');
  } finally { G.map = was.map; G.scenery = was.scenery; G.solidTopAt = was.top; G.floorAt = was.floor; G.view = was.view; clearEdgeCache(); }
});

test('shallow solo cuts deform the bed without lowering the waterline or cutting the bank', async () => {
  const { Water } = await import('../src/world/water.js');
  const w = Object.assign(Object.create(Water.prototype), {
    strikes: [{ x: 2.25, z: 2.25, r: 6, depth: 6, reach: 8 }],
    cellAt: (x, y) => x >= 0 && y >= 0 ? { wade: true } : null,
    lying: () => ({ level: 1, y: 0.8 }),
  });
  assert.equal(w.deeper(2.25, 2.25), 0);
  w.shallows = true;
  assert.equal(w.deeper(0, 2.25), 0);
  const o = w.still(2.25, 2.25);
  assert.equal(o.level, 1);
  assert.ok(o.y < 0.4 && o.y >= 0.8 - BED.deepest * 0.1);
});

test('a newly connected basin spans the wave boundary and preserves an existing blade trough', () => {
  const w = new Waves({ n: 32 });
  const basin = () => ({ bed: -5, level: -0.09, flood: true });
  w.begin(0, 0, x => x < 0 ? { bed: -1, level: -0.09 } : { bed: 0 });
  const cut = 16 * w.n + 13;
  w.h[cut] -= 0.5;
  w.read(basin);
  assert.ok(Math.abs(w.h[cut] - 4.41) < 1e-5);
  assert.ok(Math.abs(w.at(3, 0).level + 0.09) < 1e-5);
  w.read(basin);
  assert.ok(Math.abs(w.h[cut] - 4.41) < 1e-5, 'no repeated refill');
  w.press({ x: 5, z: 0, r: 3, head: 20, for: 0.3 });
  run(w, 0.35);
  w.paint();
  for (let i = 0; i < w.n; i++) {
    for (const k of [i, i * w.n, i * w.n + w.n - 1, (w.n - 1) * w.n + i]) {
      assert.ok(Math.abs(w.data[4 * k] + 0.09) < 1e-5, 'moving water meets the surrounding lake');
    }
  }
  const before = w.at(2, 0).level;
  w.begin(3, 0, basin);
  assert.ok(Math.abs(w.at(2, 0).level - before) < 1e-5);
});

test('connected cuts carry water past the first crater, stopping at intact ground and protected tiles', async () => {
  const { floodBasin } = await import('../src/world/water.js');
  const bank = { level: -0.09, dug: true };
  const water = { w: 8, h: 1, spots: new Map([[0, bank]]), byCell: new Map([[0, bank]]) };
  const land = {
    tile: x => ({ floor: 0, n: 8, none: x === 6 }),
    h: (i, j) => i === 32 || j !== 4 ? 0 : -1,
  };
  const connected = () => [...floodBasin(water, land, [0]).keys()];
  assert.deepEqual(connected(), [1, 2, 3]);
  land.h = () => -1;
  assert.deepEqual(connected(), [1, 2, 3, 4, 5]);
  bank.dug = false;
  assert.deepEqual(connected(), []);
});
