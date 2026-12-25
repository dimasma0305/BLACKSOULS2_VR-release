import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Clearings, allRound, joinedAll } from '../src/world/clearings.js';
import { Chunks, fracture, plates } from '../src/world/chunks.js';
import { MOST, SCARS, SCAR_KINDS, scar, scarGeometry, scarMaterial, scarOf, standing } from '../src/world/scars.js';
import { DIRS } from '../src/world/tunnels.js';

const rnd = (n = 7) => () => ((n = (n * 48271) % 2147483647) / 2147483647);
// a drawn floor: . floor, o a thing that may go, # nothing to walk on, v floor one can only leave downward
function floor(rows, shut = new Set()) {
  let ways = null;
  const at = (x, y) => rows[y]?.[x] ?? '#', free = (x, y) => (at(x, y) === '.' || at(x, y) === 'v' || !!ways.cell(x, y)) && !shut.has(`${x},${y}`);
  const step = (x, y, d) => {
    const [nx, ny] = [x + DIRS[d][0], y + DIRS[d][1]];
    if (!free(nx, ny) || at(x, y) === 'v' && d !== 2 || at(nx, ny) === 'v' && d !== 2) return null;
    return ways.edge(x, y, nx, ny) === false ? null : [nx, ny];
  };
  ways = new Clearings(() => ({ wrap: (x, y) => [x, y], busy: () => false, step, side: (x, y, d) => free(x + DIRS[d][0], y + DIRS[d][1]) }));
  return ways;
}
const settle = ways => { while (ways.waiting.length) ways.update(); };

test('where something is gone one can walk, if that only shortens a way there was', () => {
  const ways = floor(['.....', '..o..', '.....']);
  ways.add([[2, 1]]); settle(ways);
  assert.ok(ways.cell(2, 1)); assert.equal(ways.edge(1, 1, 2, 1), true); assert.equal(ways.edge(0, 0, 1, 0), null, 'no say elsewhere');
  assert.deepEqual(ways.outside(2, 1).length, 2); assert.notDeepEqual(ways.outside(2, 1), [2, 1]);
  ways.close([[2, 1]]); assert.equal(ways.size, 0);
});

test('what stopped up the only way leaves it stopped up, two deep as well', () => {
  const one = floor(['..o..']); one.add([[2, 0]]); settle(one);
  assert.equal(one.size, 0); assert.ok(one.shut.has('2,0'));
  const two = floor(['..oo..']); two.add([[2, 0], [3, 0]]); settle(two);
  assert.ok(!(two.cell(2, 0) && two.cell(3, 0)), 'not from both ends to the middle');
  two.add([[2, 0], [3, 0]]); settle(two);
  assert.ok(!(two.cell(2, 0) && two.cell(3, 0)));
});

test('a ledge one can only go down is no way up', () => {
  // (from above one comes down by the ledge, and never back: the thing in the wall must not become a stair)
  const ways = floor(['...', 'v#o', '...']);
  ways.add([[2, 1]]); settle(ways);
  assert.equal(ways.size, 0);
  const oneWay = (x, y, d) => (d === 6 && x < 3 ? [x + 1, y] : null);
  assert.equal(joinedAll([0, 0], [[3, 0]], oneWay), true);
  assert.equal(allRound([[0, 0], [3, 0]], oneWay), false); assert.equal(allRound([[3, 0], [0, 0]], oneWay), false);
});

test('a body comes apart into parts that hang together, closed where they broke', () => {
  const g = new THREE.SphereGeometry(1, 40, 20), list = fracture(g, 9, { rand: rnd() });
  assert.ok(list.length >= 6 && list.length <= 14);
  for (const f of list) {
    const p = f.geometry.getAttribute('position');
    assert.ok(p.count % 3 === 0 && [...p.array].every(Number.isFinite));
    assert.ok(f.half.every(h => h > 0 && h < 1.1)); assert.ok(f.centre.length() < 1.1);
    assert.equal(f.geometry.getAttribute('normal').count, p.count); assert.equal(f.geometry.getAttribute('color').count, p.count);
  }
  assert.ok(Math.min(...list.map(f => Math.max(...f.half))) < 0.9, 'none is the whole of it');
});

test('a thing made of boards comes apart into its boards, whole ones', () => {
  const boards = Array.from({ length: 6 }, (_, i) => new THREE.BoxGeometry(0.2, 1, 0.04).translate(i * 0.3, 0.5, 0).toNonIndexed());
  const all = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv']) all.setAttribute(k, new THREE.Float32BufferAttribute(boards.flatMap(b => [...b.getAttribute(k).array]), k === 'uv' ? 2 : 3));
  const list = fracture(all, 14, { flat: true, rand: rnd() });
  assert.equal(list.length, 6);
  for (const f of list) { assert.equal(f.geometry.getAttribute('position').count, 36, 'nothing added to a whole one'); assert.ok(Math.abs(f.half[1] - 0.5) < 1e-6); }
});

test('plates of the ground lie only where there is ground, and fit the ring they came from', () => {
  const list = plates(0, 0, 0, 2, { u: () => 0, v: () => 0, blank: [0, 0] }, x => x > 0, () => [90, 140, 60], { seed: 3 });
  assert.ok(list.length > 2);
  for (const p of list) { assert.ok(p.centre.x > -0.6 && Math.hypot(p.centre.x, p.centre.z) < 2.4); assert.ok(p.half.every(Number.isFinite)); }
});

const piece = () => ({ geometry: new THREE.BoxGeometry(0.4, 0.4, 0.4), half: [0.2, 0.2, 0.2] }), zero = () => new THREE.Vector3();
const run = (c, s, top = () => -Infinity) => { for (let i = 0; i < s * 60; i++) c.update(1 / 60, () => 0, top); };

test('pieces fall, lie still, and wake when what they lie on goes; a few at most', () => {
  const root = new THREE.Group(), c = new Chunks(root, { most: 5 });
  const low = c.add(piece(), new THREE.Vector3(0, 0.3, 0), { v: zero(), w: zero(), tough: 99 });
  run(c, 2); assert.ok(low.rest && low.p.y > 0 && low.p.y < 0.4); assert.equal(c.moving, false);
  const high = c.add(piece(), new THREE.Vector3(0.05, 1.2, 0), { v: zero(), w: zero(), tough: 99 });
  run(c, 3); assert.ok(high.rest);
  if (high.on) { c.remove(low); assert.equal(high.rest, false); }
  for (let i = 0; i < 9; i++) c.add(piece(), new THREE.Vector3(i * 2, 0.3, 5), { v: zero(), w: zero() });
  run(c, 3); assert.ok(c.all.length <= 5);
  c.dispose(); assert.equal(root.children.length, 0);
});

test('a hard fall breaks a piece; a hole holds what it drew in and throws it out in a ring', () => {
  const broke = [], c = new Chunks(new THREE.Group(), { broke: o => broke.push(o) });
  c.add(piece(), new THREE.Vector3(0, 12, 0), { v: zero(), w: zero(), tough: 6 });
  run(c, 3); assert.equal(broke.length, 1); assert.equal(c.all.length, 0);
  const one = c.add(piece(), new THREE.Vector3(2, 0.2, 0), { v: zero(), w: zero(), tough: 99 }), mid = new THREE.Vector3(0, 2.3, 0);
  run(c, 2); assert.ok(one.rest);
  for (let i = 0; i < 240; i++) { c.pull(mid, 6, 36, 1 / 60, { hold: 0.8, swirl: 6 }); c.update(1 / 60, () => 0, () => -Infinity); }
  assert.ok(one.p.distanceTo(mid) < 2 && one.p.y > 0.8, 'held in the air'); assert.ok(one.size < 1);
  const before = Math.hypot(one.p.x, one.p.z);
  c.burst(mid, 4, 8); assert.equal(one.size, 1);
  run(c, 1); assert.ok(Math.hypot(one.p.x, one.p.z) > before + 1);
});

test('each kind of magic marks the ground in its own way; on its own kind one grows, another\'s is gone', () => {
  assert.equal(scarOf('fire'), 'fire'); assert.equal(scarOf('blood'), 'dark'); assert.equal(scarOf('gun'), null);
  assert.deepEqual([...SCAR_KINDS].sort(), Object.keys(SCARS).sort());
  assert.equal(new Set(SCAR_KINDS.map(kind => scarMaterial({ kind, seed: 1, r: 1 }).customProgramCacheKey())).size, SCAR_KINDS.length);
  let list = scar([], { x: 0, z: 0, floor: 0, r: 1, kind: 'fire', born: 0 });
  list = scar(list, { x: 0.2, z: 0, floor: 0, r: 1.2, kind: 'fire', born: 5 });
  assert.equal(list.length, 1); assert.equal(list[0].born, 5); assert.ok(list[0].r >= 1.2);
  list = scar(list, { x: 0, z: 0, floor: 0, r: 1.4, kind: 'ice', born: 6 });
  assert.deepEqual(list.map(s => s.kind), ['ice']);
  assert.equal(scar(list, { x: 0, z: 0, floor: 3, r: 1, kind: 'fire', born: 7 }).length, 2, 'not on another floor');
  for (let i = 0; i < 40; i++) list = scar(list, { x: i * 9, z: 50, floor: 0, r: 1, kind: 'wind', born: i });
  assert.equal(list.length, MOST);
});

test('a scar follows the bowl under it, and lies nowhere but on its own ground', () => {
  const s = { x: 0, z: 0, floor: 1, r: 1.2, kind: 'ice', seed: 4, born: 0 }, bowl = { x: 0, z: 0, r: 1.2, depth: 0.5, floor: 1 };
  const flat = scarGeometry(s, [], () => true), dug = scarGeometry(s, [bowl], () => true), half = scarGeometry(s, [], x => x > 0);
  const low = g => { g.computeBoundingBox(); return g.boundingBox.min; };
  assert.ok(low(flat).y > 1); assert.ok(low(dug).y < 0.75); assert.ok(low(half).x > -0.2);
  const up = standing(s, x => x > 0, () => 1, () => [90, 140, 60]);
  assert.ok(up.parts.length && up.parts.every(p => p.x > 0)); assert.equal(standing({ ...s, kind: 'fire' }, () => true, () => 1, () => [0, 0, 0]), null);
});
