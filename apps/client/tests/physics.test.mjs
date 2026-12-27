import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { Chunks } from '../src/world/chunks.js';
import { POND, WEIGHT } from '../src/world/debris.js';
import { stoneGeometry } from '../src/world/masonry.js';
import { Solids, loadPhysics } from '../src/world/physics.js';
import { STONE, bulkOf, halved, pieces, shapes } from '../src/world/severing.js';
import { Slabs } from '../src/world/slabs.js';
import { Stones } from '../src/world/stones.js';
import { RewindMotion } from '../src/world/rewind-motion.js';

globalThis.addEventListener ||= () => {};
const { StoneWorks } = await import('../src/combat/stoneworks.js');
await loadPhysics();

const V = (x, y, z) => new THREE.Vector3(x, y, z), unit = n => { const l = Math.hypot(...n); return n.map(v => v / l); };
const thing = (x, y, z) => ({ p: V(x, y, z), q: new THREE.Quaternion(), v: V(0, 0, 0), w: V(0, 0, 0), rest: false });
const box = (a, b, c) => [{ box: [a, b, c], at: [0, 0, 0] }];
const run = (s, n) => { for (let i = 0; i < n; i++) s.update(1 / 60); };
function field(t, floorAt = () => 0, topAt) { const s = new Solids({ floorAt, topAt }); t.after(() => s.clear()); return s; }

test('pieces lie on one another and on the ground, and come to rest', t => {
  const s = field(t), low = thing(0, 0.6, 0), top = thing(0.1, 2, 0); s.add(low, box(0.6, 0.3, 0.6)); s.add(top, box(0.3, 0.3, 0.3)); run(s, 240);
  assert.ok(Math.abs(low.p.y - 0.3) < 0.03, String(low.p.y)); assert.ok(Math.abs(top.p.y - 0.9) < 0.04, String(top.p.y)); assert.ok(low.rest && top.rest);
  // what it lay on is gone
  for (const b of s.all) if (b.o === low) s.remove(b);
  run(s, 200); assert.ok(Math.abs(top.p.y - 0.3) < 0.04, 'it comes down');
});

test('a heap at rest is woken by what others do to it, or by a blow worth it', t => {
  const s = field(t), a = thing(0, 0.3, 0); s.add(a, box(0.3, 0.3, 0.3)); run(s, 200); assert.ok(a.rest);
  a.v.set(0, 5, 0); a.rest = false; run(s, 10); assert.ok(a.p.y > 0.5); run(s, 300); assert.ok(a.rest && Math.abs(a.p.y - 0.3) < 0.03);
  const x = a.p.x, big = thing(-3, 1.01, 0); big.v.set(9, 0, 0); s.add(big, box(1, 1, 1)); run(s, 200); assert.ok(a.p.x > x + 0.3, 'struck away');
});

test('the ground is felt as it is: a slope, a wall, a hole dug under what lies there', t => {
  let hole = false; const s = field(t, (x, z) => (hole && Math.hypot(x, z) < 2 ? -1.5 : 0), (cx, cz) => (cx === 2 && cz === 0 ? 3 : -Infinity)), a = thing(0.2, 0.3, 0.2), b = thing(1.6, 0.4, 0.7);
  s.add(a, box(0.25, 0.25, 0.25)); s.add(b, box(0.25, 0.25, 0.25)); b.v.set(8, 0, 0); run(s, 200);
  assert.ok(b.p.x < 3, 'the wall holds it'); hole = true; s.dig(0, 0, 2); run(s, 240); assert.ok(a.p.y < -1, String(a.p.y));
  const hill = field(t, x => Math.max(-6, -x * 0.9)), c = thing(1, 0.2, 1); hill.add(c, box(0.3, 0.3, 0.3)); run(hill, 150); assert.ok(c.p.x > 2, 'it slides down a steep one');
});

test('smooth things slide until they are rough; weight and water count', t => {
  const s = field(t), a = thing(0, 0.25, 0), b = thing(0, 0.25, 6); a.v.set(4, 0, 0); b.v.set(4, 0, 0); s.add(a, box(0.25, 0.25, 0.25), { slick: true }); s.add(b, box(0.25, 0.25, 0.25)); run(s, 90); assert.ok(a.p.x > b.p.x * 1.8);
  const c = thing(0, 5, 12); WEIGHT.k = 0; t.after(() => { WEIGHT.k = 1; POND.at = null; }); s.add(c, box(0.3, 0.3, 0.3)); run(s, 60); assert.ok(c.p.y > 4.9); WEIGHT.k = 1;
  const d = thing(20, 0.5, 20); POND.at = (x, z) => (x > 15 ? { level: 0, y: -3 } : null); s.add(d, box(0.3, 0.3, 0.3)); run(s, 40); const early = d.p.y; run(s, 260); assert.ok(early > -2 && d.p.y < -2.4, 'slowly to the bed');
});

test('who walks pushes light things and never the heavy ones; nobody there, nothing pushed', t => {
  const s = field(t), a = thing(1, 0.15, 0), b = thing(1, 0.6, 3); s.add(a, box(0.15, 0.15, 0.15)); s.add(b, box(0.6, 0.6, 0.6)); run(s, 30);
  for (let i = 0; i < 60; i++) { s.walk({ x: i / 30, y: 0, z: i < 30 ? 0 : 3 }); s.wake(1, 0, 3); s.update(1 / 60); }
  assert.ok(a.p.x > 1.05, String(a.p.x)); assert.ok(Math.abs(b.p.x - 1) < 0.02); s.walk(null); assert.equal(s.walker, null);
});

test('without the engine nothing is thrown and nothing moves by it', () => { const s = new Solids({ floorAt: () => 0 }); s.clear(); s.update(0.1); s.dig(0, 0, 3); s.walk(null); assert.equal(s.all.size, 0); });

test('a stone parted by blades keeps all of its bulk, and its halves do not hold together', () => {
  const s = { i: 0, j: 0, k: 0, b: 1, floor: 0, mat: 0 }, plane = [...unit([0.3, 0.8, 0.1]), 0.28];
  s.parts = halved(s, plane); assert.equal(s.parts.length, 2); assert.ok(Math.abs(bulkOf(s) - STONE ** 3) < 1e-6);
  const sets = pieces([s]); assert.equal(sets.length, 2); assert.ok(sets.every(o => o.stones[0].of === s)); assert.equal(halved({ ...s, parts: null, k: 9 }, plane), null);
});

test('the shapes of a cut piece are few, and as large as it is', t => {
  const s = field(t); run(s, 1); const w = new Stones(); w.build('spire', 0, 0);
  for (const n of [[0, 1, 0], [-0.43, 0.9, 0], [0.2, 0.9, 0.3]]) {
    const u = unit(n), f = new Stones(); f.build('spire', 0, 0); const [set] = f.sever([...u, u[0] * 4 + u[1] * 6 + u[2] * 4], () => true, true).loose, list = shapes(set.stones);
    const bulk = list.reduce((k, o) => k + (o.hull ? s.bulk(o.hull) : 8 * o.box[0] * o.box[1] * o.box[2]), 0);
    assert.ok(list.length < 120, `${n}: ${list.length}`); assert.ok(bulk > set.bulk * 0.95 && bulk < set.bulk * 1.12, `${n}: ${bulk} of ${set.bulk}`);
  }
});

function yard(t, kind) {
  const old = { ...G }, view = { show() {}, slab(s) { s.mesh = {}; }, place() {}, drop() {}, dispose() {} };
  let n = 5; const works = new StoneWorks({ root: new THREE.Group(), enemies: [], spawnGlow() {} }, { view: () => view, random: () => ((n = (n * 48271) % 2147483647) / 2147483647) });
  t.after(() => { for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  Object.assign(G, { settings: {}, audio: null, seAt: () => ({}), scenery: null, breach: null, floorAt: () => 0, solidTopAt: (x, y) => works.topAt(x, y), sandbox: { active: true, works }, map: { playerChar: { fx: 60, fy: 60 } } });
  works.build(kind, 0, 0); return { works, go: s => { for (let i = 0; i < s * 60; i++) works.update(1 / 60, false); } };
}
const sheet = (n, y) => { const u = unit([n[1], -n[0], 0]), m = unit(n); return { x: 3, y, z: 14, u, n: m, d: [0, 0, -1], half: 40, from: 0, to: 40, gap: 0.24, open: 0 }; };

test('a slanting cut lets the top of a tower slide down along it, and it is whole again afterwards', t => {
  const { works, go } = yard(t, 'tower'), was = works.field.all.size; assert.ok(works.cleave(sheet([0.4, 0.9, 0], 3), true) > 100);
  const top = works.slabs.all.reduce((a, b) => (b.bulk > a.bulk ? b : a)), from = top.p.clone(); go(0.8);
  assert.ok(top.p.x > from.x + 0.3 && top.p.y < from.y - 0.1, `${from.toArray()} ${top.p.toArray()}`); go(14); assert.equal(works.slabs.moving, false);
  works.restore(-Infinity); go(0.1); assert.equal(works.slabs.all.length, 0); assert.equal([...works.field.all.values()].filter(s => s.gone === null && !s.parts).length, was);
});

test('rewinding a falling tower retraces its turn and resumes with its recorded momentum', t => {
  const { works, go } = yard(t, 'tower'), motion = new RewindMotion();
  t.after(() => works.solids.clear());
  const whole = works.field.standing();
  go(0.1);
  works.cleave(sheet([0.4, 0.9, 0], 3), true);
  const slab = works.slabs.all.reduce((a, b) => b.bulk > a.bulk ? b : a);
  motion.capture(works);
  go(0.2); motion.capture(works);
  const at = works.time, p = slab.p.clone(), q = slab.q.clone(), v = slab.v.clone();
  go(0.2); motion.capture(works, true);
  assert.ok(slab.p.distanceTo(p) > 0.1);
  motion.play(works, at); works.restore(at, true);
  assert.ok(works.slabs.all.includes(slab));
  assert.ok(slab.p.distanceTo(p) < 0.001 && slab.q.angleTo(q) < 0.002 && slab.v.distanceTo(v) < 0.001);
  go(1 / 60);
  assert.ok(slab.p.distanceTo(p) < 0.2 && slab.q.angleTo(q) < 0.15);
  go(0.1);
  assert.ok(slab.p.clone().sub(p).dot(v) > 0, 'continued in the original direction');
  motion.capture(works, true); motion.play(works, 0); works.restore(0, true);
  assert.equal(works.slabs.all.length, 0);
  assert.equal(works.field.standing(), whole);
});

test('a very wide explosion kicks slabs immediately and rewind cancels unfinished fractures', t => {
  const { works, go } = yard(t, 'tower');
  t.after(() => works.solids.clear());
  works.cleave(sheet([0.4, 0.9, 0], 3), true);
  go(0.3);
  const slab = works.slabs.all.reduce((a, b) => a.bulk > b.bulk ? a : b);
  const at = slab.p.clone().add(V(0, -1, 0)), before = slab.v.y;
  const crack = t.mock.method(works.slabs, 'crack', () => false);
  assert.ok(works.slabs.blast(at, 25, 4) > 0);
  assert.ok(slab.v.y > before && slab.aftershock);
  assert.equal(crack.mock.calls.length, 0);
  works.restore(works.time, true);
  assert.ok(!slab.aftershock);
  works.slabs.blast(at, 25, 4);
  go(1 / 60);
  assert.ok(crack.mock.calls.length > 0);
});

test('a great blade goes through what it has a good part of; a small one ends where it ends', () => {
  const p = [0, 1, 0, 2.8], half = x => x < 3; const a = new Stones(), b = new Stones(); a.build('tower', 0, 0); b.build('tower', 0, 0);
  assert.ok(a.sever(p, half, true).loose.length); assert.equal(b.sever(p, half, false).loose.length, 0);
  const c = new Stones(); c.build('tower', 0, 0); assert.equal(c.sever(p, x => x < 0.1, true).loose.length, 0, 'a scratch is a scratch');
});

test('a cut building is drawn with the stone of its wounds, as finely as it was', () => {
  const f = new Stones(); f.build('wall', 0, 0); const n = unit([0.5, 0.8, 0]); f.sever([...n, n[0] * 3 + n[1] * 2], x => x < 4, false);
  const g = stoneGeometry([...f.all.values()].filter(s => s.gone === null), (i, j, k) => f.now(i, j, k), (i, j, k) => f.was(i, j, k)); g.computeBoundingBox();
  assert.ok(g.attributes.position.count > 100 && [...g.attributes.position.array].every(Number.isFinite)); let slant = 0; const N = g.attributes.normal;
  for (let i = 0; i < N.count; i++) if (N.getX(i) * n[0] + N.getY(i) * n[1] > 0.99) slant++; assert.ok(slant > 6, String(slant));
});

test('many at once: the small ones crumble, and there is an end to breaking', t => {
  const s = field(t), loose = [], slabs = new Slabs({ solids: s, random: () => 0.4, crumbled: l => loose.push(...l) });
  for (let n = 0; n < 90; n++) { const stones = []; for (let i = 0; i < 3; i++) stones.push({ i: n * 5 + i, j: 0, k: 20, b: n, floor: 0, mat: 0 }); loose.push(...slabs.add(pieces(stones))); }
  assert.ok(slabs.all.length <= 64 && loose.length > 20, `${slabs.all.length} ${loose.length}`); for (let i = 0; i < 700; i++) { slabs.ready(); s.update(1 / 60); slabs.update(1 / 60); } assert.equal(slabs.moving, false);
});

test('distant ground pieces fly immediately while their colliders are built in batches', t => {
  const previous = G.combat;
  t.after(() => { G.combat = previous; });
  G.combat = { destruction: { eye: V(0, 0, 0) } };
  const s = field(t), chunks = new Chunks(new THREE.Group(), { solids: s });
  const add = x => chunks.add({ geometry: new THREE.BoxGeometry(0.5, 0.5, 0.5), half: [0.25,0.25,0.25] },
    V(x, 4, 0), { plate: true, v: V(0, 2, 0), w: V(0, 0, 0) });
  const far = Array.from({ length: 12 }, (_, i) => add(28 + i));
  const near = add(1);
  const update = () => chunks.update(1 / 60, () => 0, () => -Infinity);
  update();
  assert.equal(far.filter(c => c.body).length, 6);
  assert.ok(near.body);
  assert.ok(far.slice(6).every(c => c.p.y > 4));
  update();
  assert.ok(far.every(c => c.body));
  chunks.dispose();
  assert.equal(s.all.size, 0);
  assert.equal(s.frozen.size, 0);
});

test('parts of trees and barrels are bodies among the others; in the grip of a hole they are not', t => {
  const s = field(t), group = new THREE.Group(), chunks = new Chunks(group, { solids: s }); assert.equal(chunks.solids, s);
  const c = { ...thing(0, 2, 0), kind: 'rock', mesh: new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4)), half: [0.2, 0.2, 0.2], scale: 1, r: 0.35, tough: 99, age: 0 };
  assert.ok(chunks.bodied(c, 1 / 60) && c.body); run(s, 200); assert.ok(Math.abs(c.p.y - 0.186) < 0.03, String(c.p.y));
  c.held = true; assert.equal(chunks.bodied(c, 1 / 60), false); assert.equal(c.body, null); assert.equal(s.all.size, 0);
});

test('whatever is cut and blown up, in any order, nothing stays standing on nothing', () => {
  let r = 7919; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (const kind of ['tower', 'hut', 'wall', 'chess', 'tower', 'chess', 'hut', 'wall', 'chess', 'chess', 'wall']) {
    const f = new Stones(); f.build(kind, 0, 0); const all = [...f.all.values()], bulk = all.length * STONE ** 3; let gone = 0;
    for (let c = 0; c < 14; c++) {
      f.time++; const live = all.filter(s => s.gone === null), s = live[Math.floor(rnd() * live.length)]; if (!s) break;
      const p = [s.i, s.k, s.j].map(v => (v + 0.5) * STONE), u = unit([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5]);
      const cut = rnd() < 0.5, res = cut ? f.sever([...u, u[0] * p[0] + u[1] * p[1] + u[2] * p[2]], () => true, rnd() < 0.5) : f.blast({ x: p[0], y: p[1], z: p[2] }, 0.4 + rnd());
      gone += cut ? res.loose.reduce((n, o) => n + o.bulk, 0) : [...res.out, ...res.fell].reduce((n, o) => n + bulkOf(o), 0);
      const left = all.filter(o => o.gone === null); assert.ok(pieces(left).every(o => o.foot), `${kind} ${c}`);
      assert.ok(Math.abs(left.reduce((n, o) => n + bulkOf(o), 0) + gone - bulk) < bulk * 0.02, 'and nothing is lost');
    }
  }
});

test('what lies still lies on something: without what bore it, it falls, however that was taken away', t => {
  const s = field(t), low = thing(0, 0.6, 0), mid = thing(0, 1.6, 0), top = thing(0.1, 2.6, 0), other = thing(6, 0.4, 0); for (const o of [low, mid, top, other]) s.add(o, box(0.5, 0.3, 0.5)); run(s, 300);
  const of = o => [...s.all].find(b => b.o === o); assert.ok([low, mid, top, other].every(o => of(o).frozen));
  // (taken out from under them without a word to anyone)
  const b = of(low); s.all.delete(b); s.of.delete(b.body.handle); s.world.removeRigidBody(b.body); s.world.step();
  run(s, 300); assert.ok(Math.abs(mid.p.y - 0.3) < 0.04 && Math.abs(top.p.y - 0.9) < 0.05, `${mid.p.y} ${top.p.y}`); assert.ok(Math.abs(other.p.x - 6) < 0.01 && other.rest && top.rest);
});

test('a tower parts wherever a great blade goes, also just between two rows of its stones, and a steep cut frees both sides', () => {
  for (const x of [2, 2.25, 2.5, 3, 3.01, 3.5, 4]) { const f = new Stones(); f.build('tower', 0, 0); const { loose } = f.sever([1, 0, 0, x], (a, b, c) => c > 3, true); assert.ok(loose[0]?.bulk > 15, `${x}: ${loose[0]?.bulk}`); }
  const f = new Stones(); f.build('tower', 0, 0); const n = unit([-0.8, 0.6, 0]), { loose } = f.sever([...n, n[0] * 3 + n[1]], () => true, true); assert.ok(loose.filter(o => o.foot && o.bulk > 10).length > 1);
});

test('strokes that cross leave nothing wedged: the pieces part', t => {
  const { works, go } = yard(t, 'tower'); for (const n of [[0.75, 0.66, 0], [-0.75, 0.66, 0], [1, 0.02, 0]]) works.cleave(sheet(n, 3), true);
  const from = new Map(works.slabs.all.map(s => [s, s.p.clone()])); assert.ok(from.size > 1); go(2.5);
  for (const [s, p] of from) assert.ok(!works.slabs.all.includes(s) || s.p.distanceTo(p) > 0.3, `${s.bulk} ${s.p.distanceTo(p)}`);
});

test('a piece taken away while the heap is being looked over stops nothing', t => {
  const s = field(t), all = [0, 1, 2, 3, 4, 5].map(i => { const o = thing(i * 2, 0.4, 0); s.add(o, box(0.3, 0.3, 0.3)); return o; }); run(s, 200);
  assert.ok([...s.all].every(b => b.frozen)); s.round = null; s.audit(4); const first = s.round.list.slice(0, 3); assert.ok(first.every(b => b.on));
  for (const b of first) { b.on = new Set([{ frozen: true }]); s.remove(b); }
  s.audit(9); run(s, 5); assert.equal(s.all.size, 3); assert.ok(all.slice(3).every(o => Math.abs(o.p.y - 0.3) < 0.04));
});

test('chess bases fail only below the dug feet, fall into the crater and rewind', t => {
  const { works, go } = yard(t, 'chess'), f = works.field;
  const n = f.standing(), at = { x: 0.75, y: 0, z: 0.75 }, bases = [[0, 0], [2, 0]];
  const land = { tile: () => ({ floor: 0 }), at: () => -0.2 };
  assert.equal(works.undermine(land, bases, at, 4), 0);
  assert.equal(f.standing(), n);
  G.floorAt = x => x < 1 ? -3 : 0;
  land.at = x => x < 1.5 ? -3 : 0;
  assert.ok(works.undermine(land, bases, at, 4) > 9);
  assert.equal(f.stands(0, 0), false);
  assert.equal(f.stands(2, 0), true);
  assert.equal(works.undermine(land, bases, at, 4), 0);
  const [falling] = works.slabs.all, start = falling.p.y;
  go(0.5);
  assert.ok(falling.p.y < start - 0.3);
  works.restore(-Infinity);
  assert.equal(f.standing(), n);
  assert.equal(works.slabs.all.length, 0);
});
