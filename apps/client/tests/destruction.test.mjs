import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { Solids, loadPhysics } from '../src/world/physics.js';
import { Debris } from '../src/world/debris.js';
import { TORN, stoneGeometry } from '../src/world/masonry.js';
import { Slabs, clusters } from '../src/world/slabs.js';
import { BUILDING_KINDS, STONE, Stones } from '../src/world/stones.js';

globalThis.addEventListener ||= () => {};
await loadPhysics();
const { StoneWorks } = await import('../src/combat/stoneworks.js');
const { Breach } = await import('../src/combat/breach.js');
const { clearEdgeCache } = await import('../src/world/collision.js');

const drawn = (f, list = [...f.all.values()].filter(s => s.gone === null)) => stoneGeometry(list, (i, j, k) => f.now(i, j, k), (i, j, k) => f.was(i, j, k));
const box = g => { g.computeBoundingBox(); return g.boundingBox; };
const near = (a, b, e = 1e-4) => Math.abs(a - b) < e;
// a yard with nothing in it but what is built there
function yard(t) {
  const old = { ...G };
  t.after(() => { clearEdgeCache(); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  const view = { shows: 0, slabs: 0, show() { this.shows++; }, slab(s) { s.mesh = {}; this.slabs++; }, place() {}, drop(s) { if (s.mesh) this.slabs--; s.mesh = null; }, dispose() {} };
  const combat = { root: new THREE.Group(), enemies: [], spawnGlow() {} };
  let n = 5;
  const random = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  const works = new StoneWorks(combat, { view: () => view, random });
  Object.assign(G, { settings: {}, audio: null, seAt: () => ({}), scenery: null, breach: null, floorAt: () => 0, solidTopAt: (x, y) => works.topAt(x, y), sandbox: { active: true, works },
    map: { playerChar: { fx: 40, fy: 40 } } });
  const run = s => { for (let i = 0; i < s * 60; i++) works.update(1 / 60, false); };
  return { works, view, combat, run };
}

test('a whole building is even on every side: no torn stone, nothing out of its walls', () => {
  for (const kind of BUILDING_KINDS) {
    const f = new Stones(); f.build(kind, 0, 0, 0.5);
    const g = drawn(f), b = box(g);
    assert.equal(g.groups.every(s => s.materialIndex < TORN), kind !== 'ruin', kind);
    assert.ok(b.min.x > -1e-4 && b.min.z > -1e-4 && b.min.y > 0.5 - 1e-4, kind);
    for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v));
  }
  const f = new Stones(); f.build('wall', 0, 0);
  const p = drawn(f).attributes, front = [];
  for (let i = 0; i < p.position.count; i++) if (p.normal.getZ(i) < -0.9) front.push(p.position.getZ(i));
  assert.ok(front.length && front.every(z => near(z, 0) || z > 0.4), 'its front is one flat face');
});

test('where it is broken the stone is torn, and what fell off fits what is left', () => {
  const f = new Stones(); f.build('wall', 0, 0);
  f.blast({ x: 2.2, y: 1, z: 0.75 }, 1.1);
  const g = drawn(f), torn = g.groups.filter(s => s.materialIndex >= TORN && s.materialIndex < TORN * 2);
  assert.ok(torn.length);
  const p = g.attributes.position, off = [];
  for (const s of torn) for (let i = s.start; i < s.start + s.count; i++) off.push([p.getX(i), p.getY(i), p.getZ(i)]);
  assert.ok(off.some(v => v.some(n => !near(n / STONE, Math.round(n / STONE), 0.02))), 'not along the joints');
  assert.ok([...f.all.values()].some(s => s.hurt && s.gone === null), 'cracks about it');
  // the same corners from the other side: the piece that is gone, drawn by itself
  const lost = [...f.all.values()].filter(s => s.gone !== null), set = new Set(lost);
  const q = stoneGeometry(lost, (i, j, k) => set.has(f.was(i, j, k)), (i, j, k) => f.was(i, j, k)).attributes.position, key = v => v.map(n => n.toFixed(3)).join();
  const other = new Set(Array.from({ length: q.count }, (_, i) => key([q.getX(i), q.getY(i), q.getZ(i)])));
  assert.ok(off.filter(v => other.has(key(v))).length > off.length * 0.95);
  f.restore(0);
  assert.ok(drawn(f).groups.every(s => s.materialIndex < TORN), 'whole again, without a crack');
});

test('only the parts that changed are drawn anew', () => {
  const f = new Stones(); f.build('keep', 0, 0);
  const all = f.chunks.size; f.stale.clear();
  f.blast({ x: 0.5, y: 1, z: 0.5 }, 0.6);
  assert.ok(f.stale.size > 0 && f.stale.size < all);
});

test('stones that hang together fall as one, tip, and break where they strike', t => {
  const f = new Stones(); f.build('wall', 0, 0);
  const some = [...f.all.values()].filter(s => s.k >= 5 && s.i < 6);
  assert.equal(clusters(some).length, 1); assert.equal(clusters([some[0], [...f.all.values()].find(s => s.i === 20 && s.k === 0)]).length, 2);
  const loose = [], hits = [], solids = new Solids({ floorAt: () => 0 }), slabs = new Slabs({ solids, random: () => 0.4, crumbled: s => loose.push(...s), struck: h => hits.push(h.speed) });
  t.after(() => solids.clear());
  const run = n => { for (let i = 0; i < n; i++) { slabs.ready(); solids.update(1 / 60); slabs.update(1 / 60); } };
  assert.equal(slabs.add([{ stones: some.slice(0, 1), bulk: 0.125 }]).length, 1, 'a stone is no slab');
  slabs.add(clusters(some), s => s.w.set(0.4, 0, 0));
  const one = slabs.all[0], y = one.p.y; run(4); assert.ok(one.p.y < y && one.v.y < 0);
  run(900);
  assert.ok(hits[0] > 4, 'it fell'); assert.equal(slabs.moving, false);
  const bulk = new Set([...loose, ...slabs.all.flatMap(s => s.stones)].map(s => s.of || s)); assert.equal(bulk.size, some.length, 'no stone lost');
  for (const s of slabs.all) { const b = slabs.box(s); assert.ok(b.p.y > 0 && b.p.y < 3); }
});

test('a tower that loses its foot comes down in pieces, and all of it lies still in the end', t => {
  const { works, view, run } = yard(t);
  works.build('tower', 0, 0);
  for (const [x, z] of [[0.7, 0.7], [3, 0.7], [5.3, 0.7], [0.7, 3], [0.7, 5.3]]) works.strike({ x, y: 1, z }, 1.5, null);
  assert.ok(works.slabs.all.length && view.slabs === works.slabs.all.length);
  assert.ok(works.debris.blocks.length > 100);
  run(16);
  assert.equal(works.slabs.moving, false); assert.equal(works.debris.moving, false);
  assert.ok(works.debris.blocks.every(b => b.y > 0 && Number.isFinite(b.x + b.z)), 'none under the ground');
  works.restore(-Infinity);
  assert.equal(works.slabs.all.length, 0); assert.equal(view.slabs, 0);
});

test('a great upright cut splits a building and its weaker half goes over; a lesser one, that stays in its front, leaves both sides standing', t => {
  const plane = { x: 2.1, y: 0, z: 9, d: [0, 0, -1], u: [0, 1, 0], n: [1, 0, 0], roll: Math.PI / 2, half: 40, from: 0, to: 14, gap: 0.27, open: 0.05 };
  const sides = f => { let a = 0, b = 0; for (const s of f.all.values()) if (s.gone === null) { if ((s.i + 0.5) * STONE < 2.1) a++; else b++; } return [a, b]; };
  const { works, run } = yard(t);
  works.build('tower', 0, 0);
  const [left, right] = sides(works.field);
  assert.ok(works.cleave({ ...plane, to: 7 }, false)); run(6);
  let now = sides(works.field); assert.ok(now[0] > left * 0.6 && now[1] > right * 0.7, `${now} of ${left}, ${right}`);
  works.restore(-Infinity); assert.deepEqual(sides(works.field), [left, right]);
  assert.ok(works.cleave(plane, true)); run(15);
  now = sides(works.field); assert.ok(now[0] < left * 0.1 && now[1] > right * 0.7, `${now}`); assert.equal(works.slabs.moving, false);
});

test('the same Cleave scores the front with starter stats and splits the tower with high ATK', t => {
  const { works } = yard(t);
  const actor = { level: 1, atk: 10, mat: 10 };
  G.state = { party: { leader: () => actor } };
  works.build('tower', 0, 0);
  const plane = { x: 2.1, y: 0, z: 9, d: [0, 0, -1], u: [0, 1, 0], n: [1, 0, 0], roll: Math.PI / 2, half: 40, from: 0, to: 14, gap: 0.27 };
  const standing = () => [...works.field.all.values()].filter(s => s.gone === null).length;
  const full = standing();
  assert.ok(works.cleave(plane, true));
  assert.ok(standing() > full * 0.9);
  works.restore(-Infinity);
  actor.atk = 200;
  assert.ok(works.cleave(plane, true));
  assert.ok(standing() < full * 0.75);
  works.dispose();
});

test('flat tiles lie close on one another, and what lay on one that is gone comes down', () => {
  const d = new Debris(new THREE.Group(), 40), run = s => { for (let i = 0; i < s * 60; i++) d.update(1 / 60, () => 0, () => -Infinity); }, v = new THREE.Vector3();
  for (let i = 0; i < 8; i++) d.throwBlock({ x: (i % 2) * 0.05, y: 0.3 + i * 0.3, z: 0 }, v, 0.4, new THREE.Color(), 0, 'tile');
  run(12); assert.equal(d.moving, false);
  assert.ok(d.blocks.every(b => b.y < 0.62), `none stands on edge high up: ${d.blocks.map(b => b.y.toFixed(2))}`);
  d.sort(); d.blocks.forEach((b, i) => assert.ok(d.carried(b, i, () => 0, () => -Infinity), `${i} hangs`));
  // (one lying on another that is then taken away)
  const e = new Debris(new THREE.Group(), 40); for (const y of [0.2, 0.6]) e.throwBlock({ x: 0, y, z: 0 }, v, 0.4, new THREE.Color(), 0, 'rock');
  for (let i = 0; i < 600; i++) e.update(1 / 60, () => 0, () => -Infinity);
  const [low, top] = [...e.blocks].sort((a, b) => a.y - b.y); low.size = 0; low.x = 50; e.watch = 200; top.y = 0.6; top.rest = true;
  for (let i = 0; i < 300; i++) e.update(1 / 60, () => 0, () => -Infinity);
  assert.ok(top.y < 0.3 || !top.size, String(top.y));
});

test('very many pieces falling at once still come to rest, and none in the air', () => {
  const d = new Debris(new THREE.Group(), 700); let n = 3; const rand = () => ((n = (n * 48271) % 2147483647) / 2147483647);
  for (let i = 0; i < 650; i++) d.throwBlock({ x: rand() * 5, y: 0.5 + rand() * 4, z: rand() * 5 }, new THREE.Vector3(rand() - 0.5, 0, rand() - 0.5), 0.15 + 0.25 * rand(), new THREE.Color(), 3, ['rock', 'tile', 'splinter'][i % 3]);
  for (let i = 0; i < 1200; i++) d.update(1 / 60, () => 0, () => -Infinity);
  assert.ok(d.blocks.filter(b => !b.rest).length < 7); d.sort();
  assert.ok(d.blocks.filter((b, i) => b.rest && b.size > 0.11 && !d.carried(b, i, () => 0, () => -Infinity)).length < 7);
});

test('a building in the sandbox gets no hollow of the map\'s walls where its stones are gone', t => {
  const { works, combat } = yard(t);
  works.build('wall', 0, 0);
  const b = G.breach = new Breach(combat, { palette: () => [[100, 100, 100]] });
  Object.assign(G, { view: { mesh: { isSolid: () => false } }, coop: null, terrain: null });
  Object.assign(G.map, { grid: { w: 20, h: 20 }, loopX: false, loopY: false, validW: () => true, eventList: [] });
  let asked = 0; b.wear = () => { asked++; return true; };
  // (a hole through the wall at this height, too few of the tile's stones gone for one to walk there)
  for (const s of works.field.all.values()) if (s.i < 3 && s.k === 2) s.gone = 0;
  assert.equal(works.shut(0, 0), true);
  assert.equal(b.hit(new THREE.Vector3(0.75, 1.25, -0.3), { x: 0, y: 0, z: 1 }, 3, 1.2), false);
  assert.equal(asked, 0);
});

test('pieces heap up, boards lie flat, and someone walking through kicks them', () => {
  const d = new Debris(new THREE.Group(), 200), white = new THREE.Color(1, 1, 1), run = n => { for (let i = 0; i < n; i++) d.update(1 / 60, () => 0, () => -Infinity); };
  for (let i = 0; i < 60; i++) { d.throwBlock({ x: (i % 3) * 0.1, y: 1.6, z: (i % 2) * 0.1 }, { x: 0, y: 0, z: 0 }, 0.4, white); run(20); }
  run(600);
  assert.equal(d.moving, false); assert.ok(Math.max(...d.blocks.map(b => b.y)) > 0.45, 'one on another');
  let deep = 0;
  for (const a of d.blocks) for (const b of d.blocks) if (a !== b && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < (a.r + b.r) * 0.5) deep++;
  assert.ok(deep < 6, `${deep} in one another`);
  d.throwBlock({ x: -20, y: 0.3, z: 0 }, { x: 0, y: 0, z: 0 }, 0.3, white); run(200);
  const at = d.blocks.at(-1), x = at.x;
  d.kick(at.x - 0.3, 0, at.z, 3, 0);
  assert.equal(d.moving, true); run(600); assert.ok(at.x > x + 0.1, 'kicked along');
  const far = d.blocks.length;
  for (let i = 0; i < 20; i++) d.throwBlock({ x: 20 + i * 2, y: 1, z: 0 }, { x: 0, y: 1, z: 0 }, 0.4, white, 6, 'splinter');
  run(900);
  const up = new THREE.Vector3();
  for (const b of d.blocks.slice(far)) assert.ok(Math.abs(up.set(1, 0, 0).applyQuaternion(b.q).y) < 0.3, 'no board on its end');
  d.dispose();
});
