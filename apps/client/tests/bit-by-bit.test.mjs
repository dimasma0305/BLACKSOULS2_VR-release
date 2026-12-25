// Work done a little at a time, and what it must not change: craters, buildings and sparks end up as if made at once.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { BitByBit, whole } from '../src/core/bit-by-bit.js';
import { GREAT, craterGeometry, craterSheet, dig, dipOf, isGreat, planCrater } from '../src/world/craters.js';
import { DUG, FLAT, showLand } from '../src/world/land.js';
import { Debris } from '../src/world/debris.js';
import { Glows } from '../src/world/glows.js';
import { stoneGeometry, stoneSheet } from '../src/world/masonry.js';
import { Slab, Slabs } from '../src/world/slabs.js';
import { Stones } from '../src/world/stones.js';
import { CHEATS } from '../src/world/cheat-forms.js';
import { KEYS } from '../src/ui/i18n.js';
import { Solids, loadPhysics } from '../src/world/physics.js';
await loadPhysics();

globalThis.addEventListener ||= () => {};
const { Breach } = await import('../src/combat/breach.js');
const T = 1.5;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const same = (a, b) => { assert.deepEqual(Object.keys(a.attributes), Object.keys(b.attributes)); for (const k of Object.keys(a.attributes)) assert.deepEqual(a.attributes[k].array, b.attributes[k].array, k); assert.deepEqual(a.index?.array, b.index?.array); };

// open ground w x w, `odd`: cells that are no floor (water)
function field(t, w = 40, odd = () => false) {
  const old = { ...G };
  t.after(() => { showLand(FLAT); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  const flat = (x, y) => !odd(x, y), mesh = { isSolid: () => false, isPit: () => false, isSlope: () => false, isStackCell: () => false, lyingCells: [], floorAt: () => 0, solidTopAt: () => -Infinity };
  const map = { grid: { anyPassable: flat, tile: (x, y, z) => (z ? 0 : 2816), inRange: () => true, isPassable: flat }, eventList: [], validW: (x, y) => x >= 0 && y >= 0 && x < w && y < w, wrapX: x => x, wrapY: y => y, tilesAt: () => undefined, loopX: false, loopY: false };
  Object.assign(G, { map, settings: { breakWalls: true }, coop: null, terrain: null, arena: null, sandbox: null, scenery: null, input: null, view: { mesh, analysis: { exits: [] } }, seAt: () => ({}), audio: { playSe() {} }, player: null, state: { sw: () => false } });
  const breach = G.breach = new Breach({ root: new THREE.Group(), enemies: [], spawnGlow() {} }, { palette: () => [[120, 110, 100]] });
  breach.crack = () => {}; G.floorAt = (x, y) => breach.floorAt(x, y) ?? 0; G.solidTopAt = () => -Infinity;
  return breach;
}

test('a little at a time: in order, one step at least, the rest at once when it is asked for', () => {
  let ms = 0; const did = [], b = new BitByBit(() => ms), job = (n, k) => (function* () { for (let i = 0; i < k; i++) { did.push(n + i); ms += 3; yield; } return n; })();
  b.add(job('a', 3), v => did.push('=' + v)); b.add(job('b', 2));
  b.go(5); assert.deepEqual(did, ['a0', 'a1']);
  b.go(0); assert.deepEqual(did, ['a0', 'a1', 'a2']);
  b.finish(); assert.deepEqual(did, ['a0', 'a1', 'a2', '=a', 'b0', 'b1']); assert.ok(b.idle);
  assert.equal(whole(job('c', 1)), 'c');
  b.add((function* () { yield; throw new Error('no'); })()); b.add(job('d', 1));
  b.go(0); assert.throws(() => b.go(0)); b.finish(); assert.equal(did.at(-1), 'd0', 'what fails keeps nothing else waiting');
  // work that itself asks for all to be finished does not go round in circles
  b.add((function* () { b.finish(); yield; did.push('in'); })()); b.finish(); assert.equal(did.at(-1), 'in');
  b.add(job('e', 9)); b.drop(); assert.ok(b.idle);
});

test('a crater dug bit by bit is the one dug at once; other work on the ground waits for it, and clearing drops it', t => {
  const b = field(t), at = { x: 30, y: 0, z: 30 };
  assert.ok(b.crater(at, 9, true, 'fire', { great: true, deep: 4 }));
  const one = b.craters.map(c => [c.x, c.z, c.r, c.depth]); assert.ok(isGreat(b.craters[0]));
  b.clear(); assert.equal(G.floorAt(19.5, 19.5), 0);
  let told = 0; b.craterSoon(at, 9, 'fire', { great: true, deep: 4 }, () => told++);
  assert.equal(b.craters.length, 0); let frames = 0; const go = b.works.go; b.works.go = () => { frames++; b.works.step(); };
  while (!b.works.idle) b.works.go();
  b.works.go = go; assert.ok(frames > 3); assert.equal(told, 1);
  assert.deepEqual(b.craters.map(c => [c.x, c.z, c.r, c.depth]), one); assert.equal(DUG.dugOn.value, 1);
  b.clear(); b.craterSoon(at, 9, 'fire', { great: true }); b.works.step();
  b.crater({ x: 8, y: 0, z: 8 }, 2, true); assert.equal(b.craters.length, 2, 'the first is done before the second');
  b.clear(); b.craterSoon(at, 9, 'fire', { great: true }); b.works.step(); b.clear(); assert.ok(b.works.idle && !b.craters.length);
});

test('great craters: only when asked for, within their limits, walked out of, never up to water', t => {
  const b = field(t, 60), at = { x: 45, y: 0, z: 45 };
  assert.ok(b.crater(at, 16, true)); assert.ok(!isGreat(b.craters[0]), 'an ordinary spell digs no such hole'); b.clear();
  for (let i = 0; i < 5; i++) b.crater(at, 40, true, 'fire', { great: true, deep: 20 });
  for (const c of b.craters) assert.ok(c.r > 12 && c.r <= GREAT.most && c.depth <= GREAT.deepest); assert.ok(G.floorAt(29.5, 29.5) < -5 && G.floorAt(29.5, 29.5) > -7.5);
  let steepest = 0; for (let x = 15; x < 45; x += 0.05) steepest = Math.max(steepest, Math.abs(G.floorAt(x + 0.05, 29.5) - G.floorAt(x, 29.5)));
  assert.ok(steepest * T / (0.05 * T) < 2.6 * 1.5, `no step in it (${steepest})`);
  const env = { great: true, floor: (x, z) => (Math.floor(x / T) === 22 ? null : 0), beside: () => null }, shy = planCrater(30, 30, 14, env);
  assert.ok(!shy || 22 * T - 30 > shy.r * 0.8); assert.equal(dipOf(shy, 22 * T + 0.1, 30) || 0, 0, 'the water keeps its bed');
});

test('what is remembered of a crater\'s drawing changes nothing about it', () => {
  const env = { floor: () => 0, beside: () => null, great: true }, tone = (x, z) => [90 + x % 7, 80 + z % 5, 60];
  const a = planCrater(30, 30, 9, env), list = dig(dig([], a), planCrater(60, 30, 2, env));
  const g = craterGeometry(list, tone), h = craterGeometry(list, tone); same(g, h); same(g, whole(craterSheet(list, tone)));
});

test('stones drawn bit by bit are the same stones; a tall building goes by its storeys', () => {
  const f = new Stones(); f.build('tower', 0, 0); f.blast({ x: 1, y: 2, z: 1 }, 2);
  const list = [...f.all.values()].filter(s => s.gone === null), args = [list, (i, j, k) => f.now(i, j, k), (i, j, k) => f.was(i, j, k)];
  let n = 0; const it = stoneSheet(...args); let r; do { r = it.next(); n++; } while (!r.done);
  assert.ok(n > 10); same(r.value, stoneGeometry(...args)); assert.ok(r.value.attributes.look, 'its picture is told by the corner: one material for all');
  const f2 = new Stones(); f2.build('spire', 0, 0); f2.stale.clear(); const all = f2.chunks.size;
  f2.blast({ x: 1, y: 1, z: 1 }, 0.8); assert.ok(f2.stale.size && f2.stale.size < all / 2, 'the top is not drawn anew for a hole at the foot');
});

test('a piece that comes loose waits in the air until it can be seen', () => {
  const f = new Stones(); f.build('wall', 0, 0); const solids = new Solids({ floorAt: () => 0 }), slabs = new Slabs({ solids, random: () => 0.5 }), s = new Slab([...f.all.values()].filter(o => o.k >= 5 && o.i < 6));
  slabs.join(s); const y = s.p.y, run = n => { for (let i = 0; i < n; i++) { slabs.ready(); solids.update(1 / 60); slabs.update(1 / 60); } };
  s.unmade = true; run(20); assert.equal(s.p.y, y); s.unmade = false; run(20); assert.ok(s.p.y < y - 0.1);
});

test('loose pieces: nothing stays before the eyes, and what is gone is not drawn', () => {
  const d = new Debris(new THREE.Group(), 60), eye = V(0, 1.6, 0);
  for (let i = 0; i < 40; i++) d.throwBlock(V(Math.sin(i) * 0.5, 1.2 + (i % 5) * 0.2, Math.cos(i) * 0.5), V(0, 0, 0), 0.2, new THREE.Color(1, 1, 1));
  for (let i = 0; i < 40; i++) d.spare(eye, 0.75, 1 / 60);
  for (const b of d.blocks) if (b.size) assert.ok(Math.hypot(b.x - eye.x, b.y - eye.y, b.z - eye.z) >= 0.75 + b.big - 1e-6);
});

test('sparks: one draw for each picture, the far ones first, and none left over', () => {
  const root = new THREE.Group(), g = new Glows(root), map = new THREE.Texture(), smoke = new THREE.Texture();
  const list = Array.from({ length: 300 }, (_, i) => g.add(map, V(0, 0, i), { size: 1, color: 0xff0000, opacity: 0.5 })); g.add(smoke, V(1, 0, 0), { size: 2, color: 0xffffff, normal: true });
  g.write(V(0, 0, 0)); assert.equal(root.children.length, 2);
  const m = root.children[0], z = m.geometry.attributes.spot; assert.equal(m.geometry.instanceCount, 300); assert.equal(z.getZ(0), 299); assert.equal(z.getZ(299), 0);
  assert.equal(root.children[1].geometry.attributes.kind.getY(0), 1, 'smoke covers'); assert.equal(m.geometry.attributes.kind.getY(0), 0, 'light adds');
  list.slice(1).forEach(o => g.remove(o)); g.remove(list[5]); g.write(V(0, 0, 0)); assert.equal(m.geometry.instanceCount, 1);
  g.clear(); g.write(V(0, 0, 0)); assert.ok(!m.visible);
});

test('every word of the cheat magic is there in every language', () => {
  for (const c of CHEATS) for (const k of ['name', 'desc', 'how']) assert.ok(KEYS.includes(c[k]), `${c.id} ${k}: ${c[k]}`);
});
