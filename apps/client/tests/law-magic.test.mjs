// The three laws of the cheat book (combat/law-magic.js): weight, place and the moment that comes round again.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { HALL, world as base } from './helpers/spell-world.mjs';
import { cheatOf } from '../src/game/skill-library.js';
import { PIT, dipOf, planCrater } from '../src/world/craters.js';

const { LAWS } = await import('../src/combat/law-magic.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const { CombatSystem } = await import('../src/combat/combat.js');

const STEP = 0.05;
function world(t, rows = HALL) {
  const w = base(t, rows), hand = { pressed: false, held: false };
  Object.assign(G.input, { xrPressed: () => false, xrHeld: () => false, attackPressed: () => hand.pressed, mouseHeld: () => hand.held, mouse: { dx: 0, dy: 0, wheel: 0 } });
  Object.assign(G.map, { mapId: 7, map: {} }); G.ui.setHint = () => {}; G.three = { camera: new THREE.PerspectiveCamera() };
  const { combat, player } = w;
  combat.allTargets = () => combat.enemies; combat.staggered = () => false; combat.projectiles = [];
  combat.readyUsable = obj => { combat.ready = { obj, kind: 'cheat', fx: new THREE.Group(), marker: { setVisible() {}, setPose() {} } }; return true; };
  combat.cancelReady = () => { combat.ready = null; };
  Object.assign(G.player, { canMove: () => true, knockback() {}, air: null, jumpY: 0, invuln: 0 });
  const cheat = combat.cheat = new CheatMagic(combat, { view: () => ({ update() {}, dispose() {}, shed() {} }) });
  cheat.ray = () => { const o = G.player.headWorld(new THREE.Vector3()), at = w.at(w.look.x, w.look.y); at.y = w.look.up ?? 0; return { o, d: at.sub(o).normalize() }; };
  Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: 9, y: 6 });
  let was = false;
  const run = (s, held = false) => { for (let k = 0; k < Math.round(s / STEP); k++) { hand.held = held; hand.pressed = held && !was; was = held; if (combat.ready?.cheat) cheat.hold(combat.ready, STEP); cheat.update(STEP, false); w.great.update(STEP * cheat.flow, cheat.flow <= 0); } };
  const cast = (id, held = 0.1, then = 0.3) => { player.mp = 1000; assert.ok(cheat.take(id)); run(0.2); run(held, true); run(then); };
  return { ...w, cheat, run, cast };
}
const hits = (w, e) => w.struck.filter(s => s.e === e);

test('none of the three goes off in co-op, costs anything there, moves a boss or keeps hold of a foe', t => {
  for (const id of Object.keys(LAWS)) {
    const w = world(t), e = w.enemy(8, 6), boss = w.enemy(9, 7, { boss: true }); let held = false;
    w.cast(id, 1.5, 0); for (let i = 0; i < 80; i++) { w.run(STEP); held ||= !!boss.swept; }
    w.combat.ready = null; w.player.mp = 0; w.run(cheatOf('warp').life + 3);
    assert.ok(!held, id); assert.deepEqual([boss.fx, boss.fy], [9, 7], id); assert.ok(!e.swept, id); assert.equal(w.cheat.live.length, 0, id); assert.equal(w.cheat.echo, null, id);
    const v = world(t), was = G.coop; G.coop = { active: true };
    try { v.player.mp = 1000; v.cheat.take(id); v.run(0.2); v.run(1, true); v.run(1); assert.equal(v.player.mp, 1000, id); } finally { G.coop = was; }
  }
});

test('Weight of the Sky: wider and harder the longer it is held, one blow for each foe', t => {
  assert.ok(LAWS.crush.wide(cheatOf('crush'), 1) > 3 * LAWS.crush.wide(cheatOf('crush'), 0));
  const full = world(t), a = full.enemy(9, 6); full.cast('crush', 2.4, 2); const quick = world(t), b = quick.enemy(9, 6); quick.cast('crush', 0.1, 2);
  assert.equal(hits(full, a).length, 1); assert.equal(hits(quick, b).length, 1);
});

test('ground pressed level has a flat floor and a steep edge, and a bank beside a lake is left', () => {
  const env = { great: true, shock: true, floor: () => 0, beside: () => 'keep' };
  const c = Object.assign(planCrater(60, 60, 20, env), { level: true, depth: 1.2 });
  for (const [x, z] of [[60, 60], [70, 60], [60, 74], [48, 52]]) assert.ok(Math.abs(dipOf(c, x, z) + 1.2) < 0.09, `${x},${z}`);
  assert.equal(dipOf(c, 60 + 20 * PIT.rim + 1, 60), 0);
  const shore = { ...env, floor: x => (x < 51 ? null : 0), beside: () => 'shore', level: true };
  assert.ok(planCrater(60, 60, 15, shore).keep.length > 0); assert.equal(planCrater(60, 60, 15, { ...shore, level: false }).keep.length, 0);
});

test('Folded Space: a tap takes one there, never through what is shut, and strikes who stands there', t => {
  const w = world(t), e = w.enemy(10, 6); w.cast('warp', 0.1, 0.3);
  assert.ok(w.pc.fx > 7, String(w.pc.fx)); assert.equal(1000 - w.player.mp, cheatOf('warp').mp); assert.equal(hits(w, e).length, 1); assert.ok(G.player.invuln > 0);
  const shut = world(t, ['##########', '#....#...#', '#....#...#', '#....#...#', '##########']); Object.assign(shut.pc, { fx: 2, fy: 2 }); Object.assign(shut.look, { x: 7, y: 2 }); shut.cheat.aim = () => ({ o: shut.at(2, 2), d: new THREE.Vector3(1, 0, 0), p: shut.at(7, 2), at: shut.at(7, 2), fx: 1, fz: 0 });
  shut.cast('warp', 0.1, 0.3); assert.ok(shut.pc.fx < 5, 'through a wall');
});

test('Folded Space held: two gates one can walk through once at a time, and shots go through', t => {
  const w = world(t); Object.assign(w.look, { x: 12, y: 6 }); w.cast('warp', 0.7, 0.2);
  const g = w.cheat.live.find(s => s.gate); assert.ok(g); assert.equal(1000 - w.player.mp, cheatOf('warp').mp + cheatOf('warp').toll);
  assert.deepEqual([w.pc.fx, w.pc.fy], [3, 6], 'opening it moves nobody');
  Object.assign(w.pc, { fx: g.from.cell.x, fy: g.from.cell.y }); w.run(0.1); assert.deepEqual([w.pc.fx, w.pc.fy], [g.to.cell.x, g.to.cell.y]);
  w.run(1); assert.deepEqual([w.pc.fx, w.pc.fy], [g.to.cell.x, g.to.cell.y], 'not thrown back');
  Object.assign(w.pc, { fx: g.to.cell.x - 3 }); w.run(0.1); Object.assign(w.pc, { fx: g.to.cell.x }); w.run(0.1); assert.deepEqual([w.pc.fx, w.pc.fy], [g.from.cell.x, g.from.cell.y]);
  const shot = { mesh: { position: new THREE.Vector3(g.from.x, g.from.y + 1.2, g.from.z) }, life: 2, owner: 'enemy' }; w.combat.projectiles.push(shot); w.run(0.05);
  assert.ok(Math.hypot(shot.mesh.position.x - g.to.x, shot.mesh.position.z - g.to.z) < 0.01);
  const poor = world(t); Object.assign(poor.look, { x: 12, y: 6 }); poor.player.mp = 12; poor.cheat.take('warp'); poor.run(0.2); poor.run(0.7, true); poor.run(0.3);
  assert.ok(!poor.cheat.live.some(s => s.gate)); assert.ok(poor.pc.fx > 7, 'with too little for the gates one goes oneself');
});

test('Echoing Moment: a move is made again as often as it says, for one toll, and never by a repeat of itself', t => {
  const w = world(t), c = cheatOf('echo'), done = []; assert.equal(w.cheat.loops(() => done.push(0)), false);
  w.cast('echo', 0.05, 0.2); assert.ok(w.cheat.echo); assert.equal(w.combat.ready, null, 'the hands are free');
  const had = w.player.mp; assert.ok(w.cheat.loops(k => { done.push([k, w.cheat.time]); assert.equal(w.cheat.loops(() => done.push('again')), false); }, { cost: 5 }));
  w.run(c.gap - 0.1); assert.equal(done.length, 0); w.run(c.gap * c.echoes + 0.2);
  assert.equal(done.length, c.echoes); assert.ok(done.every(d => d[0] === c.part)); assert.ok(done[1][1] - done[0][1] > c.gap - 0.06);
  assert.ok(had - w.player.mp >= c.toll + 5 && had - w.player.mp <= c.toll + 5 + 2 * c.upkeep, String(had - w.player.mp));
  w.player.mp = 1; w.cheat.loops(() => done.push('poor')); w.run(1); assert.ok(!done.includes('poor')); assert.equal(w.cheat.echo, null, 'and it ends when it cannot be paid');
  w.cast('echo', 0.05, 0.2); const left = w.player.mp; w.cheat.readyAt.clear(); w.cheat.take('echo'); w.run(0.8); w.run(0.05, true); w.run(0.1); assert.equal(w.cheat.echo, null); assert.ok(left - w.player.mp <= c.upkeep, 'ending it is free');
});

test('Echoing Moment repeats the book: to the same place, and leaves its own charge and recovery alone', t => {
  for (const id of ['fire', 'lightning', 'rail', 'rift', 'bounce', 'void', 'beam', 'wind', 'heaven', 'crush', 'spear', 'tide', 'forge', 'vermilion']) {
    const w = world(t), e = w.enemy(9, 6, { boss: true }); e.b.mhp = 1000; e.b.hp = 1e9; w.cast('echo', 0.05, 0.2); w.run(0.8); w.struck.length = 0; w.cast(id, ['vermilion', 'lightning'].includes(id) ? 0.05 : 1.2, STEP);
    const own = w.cheat.live.filter(s => s.id === id && !s.by).length; assert.ok(own >= 1, id); const paid = 1000 - w.player.mp;
    Object.assign(w.look, { x: 3, y: 1 }); let most = 0; for (let i = 0; i < 160; i++) { w.run(STEP); most = Math.max(most, w.cheat.live.filter(s => s.id === id && s.by).length); }
    assert.ok(most >= 1, `${id} is not repeated`); assert.ok(paid >= cheatOf(id).mp, id); assert.ok(hits(w, e).length >= 2, `${id}: ${hits(w, e).length} hits`); assert.equal(w.cheat.looping, false);
    w.player.mp = 0; w.combat.ready = null; w.run(40); if (id === 'forge') { assert.ok(w.cheat.live.length <= cheatOf(id).most, 'stone that stays, and only so much'); w.cheat.clear(); } assert.equal(w.cheat.live.length, 0, `${id} left something`); assert.ok(!e.swept, id);
  }
});

test('a swing that comes round strikes who is there by then, and asks nothing of the story a second time', () => {
  const c = Object.create(CombatSystem.prototype), blows = [], was = { state: G.state, screen: G.screen, map: G.map, audio: G.audio }, foe = (x, z) => ({ alive: true, hr: 0.3, h: 1.8, hover: 0, worldPos: p => p.set(x, 0, z) });
  const near = foe(0, -1.5), far = foe(0, -9), behind = foe(0, 2);
  try {
    G.state = { party: { leader: () => ({ weapons: () => [] }) } }; G.screen = { playAnimationOn() {} }; G.audio = null; G.map = { interpreter: { running: () => false }, get eventList() { throw new Error('the story was asked'); } };
    Object.assign(c, { cheat: { looping: true }, allTargets: () => [near, far, behind], skillByState: () => ({ animation_id: 1, id: 1 }), playerAttackSkill: () => ({}), buffMult: () => 1, hitPoint: () => new THREE.Vector3(), enemySize: () => 1, applyUsableToEnemy: (e, s, from, o) => { blows.push([e, o.mult]); return 1; }, swungArt: null });
    const o = { head: new THREE.Vector3(0, 1.6, 0), f: new THREE.Vector3(0, 0, -1), look: new THREE.Vector3(0, 0, -1), plane: null, reach: 1.8, heavy: 0, wear: 1, since: 0, power: 1 };
    c.carve = () => false; c.swingAgain(o, 0.6); assert.deepEqual(blows, [[near, 0.6]]);
  } finally { Object.assign(G, was); }
});
