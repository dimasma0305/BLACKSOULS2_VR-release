// The ten legends of the cheat book (combat/legend-magic.js): what each does, what it costs, and what none may do - move a boss, open a
// way, work in co-op, or keep hold of a foe when it is over.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { HALL, world as base } from './helpers/spell-world.mjs';
import { cheatOf } from '../src/world/cheat-forms.js';

const { LEGENDS } = await import('../src/combat/legend-magic.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');

const STEP = 0.05;
function world(t, rows = HALL) {
  const w = base(t, rows), hand = { pressed: false, held: false };
  Object.assign(G.input, { xrPressed: () => false, xrHeld: () => false, attackPressed: () => hand.pressed, mouseHeld: () => hand.held, mouse: { dx: 0, dy: 0, wheel: 0 } });
  Object.assign(G.map, { mapId: 7, map: {} }); G.ui.setHint = () => {}; G.three = { camera: new THREE.PerspectiveCamera() };
  const { combat, player } = w;
  combat.allTargets = () => combat.enemies; combat.reflected = []; combat.reflectOntoEnemy = (e, s, o) => combat.reflected.push([e, s, o]); combat.staggered = () => false;
  combat.readyUsable = obj => { combat.ready = { obj, kind: 'cheat', fx: new THREE.Group(), marker: { setVisible() {}, setPose() {} } }; return true; };
  combat.cancelReady = () => { combat.ready = null; };
  Object.assign(G.player, { canMove: () => true, knockback() {}, air: null, jumpY: 0, invuln: 0 });
  const cheat = combat.cheat = new CheatMagic(combat, { view: () => ({ update() {}, dispose() {}, shed() {} }) });
  cheat.ray = () => { const o = G.player.headWorld(new THREE.Vector3()), at = w.at(w.look.x, w.look.y); at.y = w.look.up ?? 0; return { o, d: at.sub(o).normalize() }; };
  Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: 9, y: 6 });
  let was = false;
  const run = (s, held = false, each = null) => { for (let k = 0; k < Math.round(s / STEP); k++) { hand.held = held; hand.pressed = held && !was; was = held; each?.(k); if (combat.ready?.cheat) cheat.hold(combat.ready, STEP); cheat.update(STEP, false); w.great.update(STEP * cheat.flow, cheat.flow <= 0); } };
  const cast = (id, held = 0.1, then = 0.3) => { player.mp = 1000; assert.ok(cheat.take(id)); run(0.2); run(held, true); run(then); };
  return { ...w, cheat, run, cast };
}
const hits = (w, e) => w.struck.filter(s => s.e === e);
const of = (w, id) => w.cheat.live.find(s => s.id === id);
const ALL = ['rift', 'giant', 'trance', 'bounce', 'bomb', 'chamber', 'pyre', 'rail', 'forge', 'march'];

test('Rail advances the prop ray, masonry and enemy hit with the visible endpoint', t => {
  const w = world(t, Array(14).fill('.'.repeat(64)));
  const { cheat, combat, player } = w, e = w.enemy(18, 6);
  Object.assign(player, { level: 99, mat: 100000, atk: 100000 });
  w.look.x = 45; w.look.up = 1.4;
  cheat.take('rail'); w.run(0.2); w.run(1.2, true);
  const s = cheat.act, rays = [], samples = [];
  cheat.release(s);
  combat.breakables = { ray: (from, to, power, type, seen) => rays.push([from, to, seen]) };
  G.sandbox = { works: { has: () => true, stops: () => false, bore: line => samples.push(...line) } };
  assert.equal(hits(w, e).length, 0);
  cheat.update(0.05, true);
  assert.equal(s.travel, 0);
  cheat.update(0.05, false);
  assert.ok(Math.abs(s.travel - 13) < 1e-6);
  assert.ok(Math.abs(rays[0][1].distanceTo(s.from) - s.travel) < 1e-6);
  assert.ok(samples.length && samples.every(p => p.distanceTo(s.from) <= s.travel));
  assert.equal(hits(w, e).length, 0);
  cheat.update(0.05, false);
  assert.equal(rays[1][2], rays[0][2]);
  assert.ok(rays[1][0].distanceTo(rays[0][1]) < 1e-6);
  assert.equal(hits(w, e).length, 1);
});

test('the ten are all there, and none moves a boss, holds one, or leaves anyone held', t => {
  assert.deepEqual(Object.keys(LEGENDS).sort(), [...ALL].sort());
  for (const id of ALL) {
    const w = world(t), e = w.enemy(8, 6), boss = w.enemy(9, 7, { boss: true }); let held = false;
    w.cast(id, 2, 0.5); w.run(0.6, true); w.run(0.2); w.run(0.1, true); w.run(2.5, false, () => { held ||= !!boss.swept || boss.lift > 0; });
    w.combat.ready = null; w.player.mp = 0; w.run(60);
    assert.ok(!held, `${id} held the boss`); assert.deepEqual([boss.fx, boss.fy], [9, 7], id);
    assert.ok(!e.swept, `${id} left a foe held`); assert.equal(w.cheat.live.length, 0, id); assert.equal(w.cheat.trance, null); assert.equal(w.cheat.armed.length, 0);
    if (id !== 'chamber') assert.deepEqual([w.pc.fx, w.pc.fy], [3, 6], id);
  }
});

test('none of the ten goes off in co-op, or costs anything there', t => {
  for (const id of ALL) { const w = world(t), e = w.enemy(8, 6), was = G.coop; G.coop = { active: true }; try { w.player.mp = 1000; w.cheat.take(id); w.run(0.2); w.run(1.5, true); w.run(2); assert.equal(w.player.mp, 1000, id); assert.equal(e.b.hp, e.b.mhp, id); assert.ok(!w.cheat.meets(e, {}), id); } finally { G.coop = was; } }
});

test('Worldbreaker: a wide blow ahead, once for each foe, nothing behind', t => {
  const w = world(t), near = w.enemy(6, 6), side = w.enemy(8, 7), back = w.enemy(1, 6); w.cast('rift', 1.7, 4);
  assert.equal(hits(w, near).length, 1); assert.equal(hits(w, side).length, 1); assert.equal(hits(w, back).length, 0);
});

test('Guardian Giant: a tap sweeps, a press smashes, a blow it stops costs MP, and without MP it is gone', t => {
  const w = world(t), c = cheatOf('giant'), e = w.enemy(6, 6), back = w.enemy(1, 6); w.cast('giant', 0.1, 1.2); assert.equal(hits(w, e).length, 0);
  w.run(0.1, true); w.run(0.6); assert.equal(hits(w, e).length, 1); assert.equal(hits(w, back).length, 0);
  w.run(0.3); w.run(0.7, true); w.run(1); assert.ok(hits(w, e).length >= 2);
  let mp = w.player.mp; assert.ok(!w.cheat.meets(e, { certain: true })); assert.equal(w.player.mp, mp); assert.ok(w.cheat.meets(e, {})); assert.equal(w.player.mp, mp - c.toll);
  w.player.mp = c.toll - 1; mp = w.player.mp; assert.ok(!w.cheat.meets(e, {})); assert.equal(w.player.mp, mp); w.run(2); assert.ok(!of(w, 'giant')); assert.equal(w.cheat.act, null);
});

test('No Mind: slips a blow and answers it, leaves the hand free, pays by the second and by the blow, ends when called again', t => {
  const w = world(t), c = cheatOf('trance'), e = w.enemy(5, 6), far = w.enemy(11, 6); w.cast('trance', 0.1, 0.1);
  assert.equal(w.player.mp, 1000 - c.mp); assert.equal(w.combat.ready, null, 'the book is put away'); assert.equal(w.cheat.act, null); assert.ok(w.cheat.trance);
  assert.ok(w.cheat.meets(e, {})); assert.equal(w.player.mp, 1000 - c.mp - c.toll); assert.equal(hits(w, e).length, 1); assert.ok(G.player.invuln > 0);
  assert.ok(w.cheat.meets(far, {})); assert.equal(hits(w, far).length, 0, 'too far to answer'); assert.ok(!w.cheat.meets(e, { certain: true }));
  const mp = w.player.mp; w.run(3); assert.ok(Math.abs(mp - w.player.mp - 3 * c.upkeep) <= c.upkeep, `${mp - w.player.mp}`);
  const left = w.player.mp; w.cheat.take('trance'); w.run(0.2); w.run(0.1, true); w.run(1); assert.equal(w.player.mp, left, 'ending it is free'); assert.equal(w.cheat.trance, null); assert.ok(!w.cheat.meets(e, {}));
  const v = world(t); v.cast('trance', 0.1, 0.1); v.player.mp = 2; v.run(2.5); assert.equal(v.cheat.trance, null); assert.equal(v.cheat.live.length, 0);
});

test('Rubber World: what stands on it is thrown up and hurt a little each time, and shots go back', t => {
  const w = world(t), e = w.enemy(8, 6), boss = w.enemy(9, 7, { boss: true }); let up = 0; w.cast('bounce', 1.6, 0.6);
  assert.ok(hits(w, e).length >= 1); const f = of(w, 'bounce'); assert.ok(f?.at);
  const p = { owner: 'enemy', enemy: e, skill: { id: 5 }, life: 9, mesh: { position: new THREE.Vector3(f.at.x, 1, f.at.z) }, vel: new THREE.Vector3() }; w.combat.projectiles.push(p); w.run(0.05); assert.equal(w.combat.reflected.length, 1);
  w.combat.projectiles.length = 0; w.run(4, false, () => { up = Math.max(up, e.lift || 0); assert.ok(!(boss.lift > 0)); }); assert.ok(up > 0.8, `${up}`);
  assert.equal(f.bodies.get(boss)?.n, 3);
  assert.ok(hits(w, boss).length >= 3);
  w.run(6); assert.ok(!e.swept); assert.equal(e.lift || 0, 0);
});

test('Bomb Touch: each bomb is paid, setting them off is free, the seventh pushes out the first', t => {
  const w = world(t), c = cheatOf('bomb'), e = w.enemy(8, 6); w.cast('bomb', 0.1, 0.5); assert.equal(w.player.mp, 1000 - c.mp); assert.equal(w.cheat.armed.length, 1); assert.equal(w.cheat.armed[0].e, e); assert.equal(hits(w, e).length, 0);
  e.fx = 7; w.run(0.1); assert.ok(Math.abs(w.cheat.armed[0].x - w.at(7, 6).x) < 0.3, 'it goes with the foe');
  w.look.y = 8; w.look.x = 6; w.run(0.1, true); w.run(0.5); assert.equal(w.player.mp, 1000 - 2 * c.mp); assert.equal(w.cheat.armed.length, 2);
  w.run(0.7, true); w.run(1); assert.equal(w.player.mp, 1000 - 2 * c.mp, 'the word is free'); assert.equal(w.cheat.armed.length, 0); assert.ok(hits(w, e).length >= 1);
  for (let i = 0; i < c.most + 1; i++) { w.look.x = 5 + i % 4; w.look.y = 5 + i % 3; w.run(0.1, true); w.run(0.5); } assert.equal(w.cheat.armed.length, c.most);
  const v = world(t); v.cast('bomb', 0.1, 0.5); v.player.mp = c.mp - 1; v.run(0.1, true); v.run(0.4); assert.equal(v.cheat.armed.length, 1, 'no MP, no second bomb'); assert.equal(v.player.mp, c.mp - 1); v.run(0.7, true); v.run(1); assert.equal(v.cheat.armed.length, 0);
});

test('Dissection Room: cuts hurt only when it closes, and one trades places only where one could walk', t => {
  const w = world(t), c = cheatOf('chamber'), e = w.enemy(6, 6), boss = w.enemy(6, 7, { boss: true }); w.cast('chamber', 1.2, 0.3);
  for (let i = 0; i < 3; i++) { w.run(0.1, true); w.run(0.3); } assert.equal(hits(w, e).length, 0, 'not yet'); assert.equal(of(w, 'chamber').owed.get(e), 3);
  const was = [w.pc.fx, w.pc.fy], stood = [e.fx, e.fy]; w.run(0.6, true); w.run(0.3); assert.deepEqual([e.fx, e.fy], was); assert.ok(Math.hypot(w.pc.fx - stood[0], w.pc.fy - stood[1]) < 1.6, `${w.pc.fx} ${w.pc.fy}`);
  const mp = w.player.mp; w.combat.ready = null; w.run(1); assert.equal(hits(w, e).length, 1); assert.ok(mp >= w.player.mp); assert.equal(w.cheat.live.length, 0);
  const v = world(t), b = v.enemy(6, 6, { boss: true }); v.cast('chamber', 1.2, 0.3); v.run(0.6, true); v.run(0.3); assert.deepEqual([b.fx, b.fy], [6, 6]); assert.deepEqual([v.pc.fx, v.pc.fy], [3, 6], 'a boss does not trade'); void boss;
  const u = world(t); u.cast('chamber', 0.5, 0); u.run(c.most + 3); assert.equal(u.cheat.live.length, 0, 'its time ends');
});

test('Undying Black Fire: clings to who caught it, burns on after the hand is gone, and then is over', t => {
  const w = world(t), e = w.enemy(8, 6), off = w.enemy(8, 11); w.cast('pyre', 1.5, 0); const n = hits(w, e).length; assert.ok(n >= 2, `${n}`); assert.equal(hits(w, off).length, 0);
  w.great.douse?.(w.at(8, 6), 9); w.run(3); assert.ok(hits(w, e).length > n + 3); w.run(12); assert.equal(w.cheat.live.length, 0);
});

test('Thunder Coin: everything on the line, each once, more for a longer charge', t => {
  const blow = held => { const w = world(t), a = w.enemy(6, 6), b = w.enemy(10, 6), off = w.enemy(8, 9); w.look.up = 1.4; w.cast('rail', held, 1); assert.equal(hits(w, a).length, 1); assert.equal(hits(w, b).length, 1); assert.equal(hits(w, off).length, 0); return a.b.mhp - a.b.hp; };
  const less = blow(0.1), more = blow(1.2); assert.ok(more >= less);
});

test('Stone Shaping: thorns, a fist or a cannon, by how long it is held', t => {
  const make = held => { const w = world(t), e = w.enemy(7, 6); w.look.x = 7; w.cast('forge', held, 0.6); const s = of(w, 'forge'), o = [s.list.length > 0, !!s.fist, !!s.gun]; w.run(4.5); assert.ok(hits(w, e).length >= 1, `${held}`); assert.equal(s.shells.length, s.gun ? cheatOf('forge').shots : 0); w.run(6); assert.equal(w.cheat.live.length, 0); return o; };
  assert.deepEqual(make(0.1), [true, false, false]); assert.deepEqual(make(0.8), [false, true, false]); assert.deepEqual(make(1.6), [false, false, true]);
});

test('March of Giants: they come from behind, walk the way one looks, tread on foes and spare their caster', t => {
  const w = world(t), hp = w.player.hp, foes = [5, 7, 9].flatMap(x => [5, 6, 7].map(y => w.enemy(x, y))); w.cast('march', 0.1, 0.2); const s = of(w, 'march'), from = s.list.map(q => q.x);
  assert.equal(s.list.length, cheatOf('march').many); assert.ok(from.every(x => x < w.at(3, 6).x)); w.run(4); assert.ok(s.list.every((q, i) => q.x > from[i])); w.run(40);
  assert.ok(foes.some(e => hits(w, e).length)); assert.equal(w.player.hp, hp); assert.equal(w.cheat.live.length, 0);
});
