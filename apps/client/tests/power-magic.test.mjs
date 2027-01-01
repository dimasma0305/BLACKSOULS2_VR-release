// The ten powers of the cheat book (combat/power-magic.js): what each does, what it costs, and what none may do - pass a wall one
// could not walk round, touch the story's switches, move a boss, or work in co-op.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { HALL, world as base } from './helpers/spell-world.mjs';
import { cheatOf } from '../src/world/cheat-forms.js';

const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const { Allies } = await import('../src/entities/allies.js').then(m => ({ Allies: Object.values(m).find(c => c?.prototype?.pickTarget) }));
const { cheatPrice } = await import('../src/combat/cheat-cost.js');
const { arsenal } = await import('../src/combat/power-magic.js');
const { MOST_SHADOWS, army, shadowsFrom } = await import('../src/game/shadow-army.js');
const { T } = await import('../src/world/mapmesh.js');

const STEP = 0.05;
function world(t, rows = HALL) {
  const w = base(t, rows), hand = { pressed: false, held: false };
  Object.assign(G.input, { xrPressed: () => false, xrHeld: () => false, attackPressed: () => hand.pressed, mouseHeld: () => hand.held, mouse: { dx: 0, dy: 0, wheel: 0 } });
  Object.assign(G.map, { mapId: 7, map: {} }); G.ui.setHint = () => {}; G.three = { camera: new THREE.PerspectiveCamera() };
  const { combat, player } = w;
  combat.allTargets = () => combat.enemies; combat.reflected = []; combat.reflectOntoEnemy = (e, s, o) => { combat.reflected.push([e, s, o]); if (o?.shot) o.shot.owner = 'mirror'; }; combat.staggered = () => false;
  combat.applyResourceDamage = (user, target, skill, v) => { target.hp = Math.max(0, target.hp - v); }; combat.checkEnemyDeath = e => { if (e.b.hp <= 0) e.alive = false; };
  combat.readyUsable = obj => { combat.ready = { obj, kind: 'cheat', fx: new THREE.Group(), marker: { setVisible() {}, setPose() {} } }; return true; };
  Object.assign(G.player, { canMove: () => true, knockback() {}, air: null, jumpY: 0 });
  Object.assign(player, { dead: 0, die() { this.dead++; this.hp = 0; }, removeState() { this.hp = Math.max(1, this.hp); } });
  const cheat = combat.cheat = new CheatMagic(combat, { view: () => ({ update() {}, dispose() {}, shed() {} }) });
  cheat.ray = () => { const o = G.player.headWorld(new THREE.Vector3()), at = w.at(w.look.x, w.look.y); at.y = w.look.up ?? 0; return { o, d: at.sub(o).normalize() }; };
  Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: 9, y: 6 });
  let was = false;
  const run = (s, held = false, each = null) => { for (let k = 0; k < Math.round(s / STEP); k++) { hand.held = held; hand.pressed = held && !was; was = held; each?.(k); if (combat.ready?.cheat) cheat.hold(combat.ready, STEP); cheat.update(STEP, false); w.great.update(STEP * cheat.flow, cheat.flow <= 0); } };
  const cast = (id, held = 0.1, then = 0.3) => { player.mp = 1000; assert.ok(cheat.take(id)); run(0.2); run(held, true); run(then); };
  return { ...w, cheat, run, cast };
}
const shot = (w, e, x, y, v = 12) => { const p = { owner: 'enemy', enemy: e, skill: { id: 5 }, life: 3, homing: 2, steer: 1, accel: 0, gravity: 0, speed: v, mesh: { position: w.at(x, y).setY(1.4) }, vel: new THREE.Vector3(-v, 0, 0) }; w.combat.projectiles.push(p); return p; };

test('Serious Punch charges a fixed 60 MP once and scales with charge, independent of MP reserves', t => {
  const hurt = (mp, held = 1.4, mcr = 1, mmp = 1000) => {
    const w = world(t), e = w.enemy(8, 6), cost = 60 * mcr;
    Object.assign(w.player, { mp, mmp, mcr });
    w.cheat.take('punch'); w.run(0.2);
    const quote = cheatPrice(cheatOf('punch'));
    assert.equal(quote.mp, cost);
    assert.equal(quote.label, `MP ${cost}`);
    assert.equal(quote.enough, mp >= cost);
    w.run(held, true); w.run(3);
    assert.equal(w.player.mp, mp < cost ? mp : mp - cost);
    return e.b.mhp - e.b.hp;
  };
  assert.equal(hurt(59), 0);
  const full = hurt(100, 1.4, 1, 100);
  assert.ok(full > 0);
  assert.equal(hurt(60), full);
  assert.equal(hurt(1000), full);
  assert.equal(hurt(30, 1.4, 0.5), full);
  const quick = hurt(100, 0.2);
  assert.ok(quick > 0 && quick < full);
});

test('Void Purple hits each on its way once, including a boss, and leaves no one held', t => {
  const w = world(t), e = w.enemy(8, 6), boss = w.enemy(10, 6, { boss: true }), off = w.enemy(8, 1); w.cast('void', 1.8, 4);
  assert.equal(w.struck.filter(s => s.e === e).length, 1); assert.equal(w.struck.filter(s => s.e === boss).length, 1); assert.equal(off.b.hp, off.b.mhp);
  assert.equal(w.struck.find(s => s.e === boss).v, boss.b.mhp * cheatOf('void').fate[1]); assert.ok(!e.alive && boss.alive); assert.deepEqual([boss.fx, boss.fy], [10, 6]);
});

test('the Endless Armory is made of what one owns, and the more of it the harder it strikes', t => {
  const w = world(t); $data.weapons = [null, { id: 1, icon_index: 11, wtype_id: 4, name: 'a' }, { id: 2, icon_index: 12, wtype_id: 8, name: 'b' }, { id: 3, icon_index: 12, wtype_id: 8, name: 'c' }];
  assert.equal(arsenal().owned, 0); assert.equal(arsenal().list.length, 1, 'empty-handed there is still a plain one');
  const bag = new Map([[1, 1], [2, 0]]); G.state.party.container = () => bag; assert.equal(arsenal().owned, 1);
  w.cast('armory', 0.1, 0); const few = w.cheat.live[0].share; w.cheat.clear(); bag.set(2, 1); bag.set(3, 4); const o = arsenal(); assert.equal(o.owned, 3); assert.equal(o.list.length, 2, 'one for each look'); assert.ok(o.list.find(k => k.key === 12).heavy);
  const e = w.enemy(8, 6); w.cast('armory', 1.5, 2); assert.ok(e.b.hp < e.b.mhp); w.run(8); assert.equal(w.cheat.live.length, 0); assert.ok(few > 0);
});

test('Flash Draw: there at once, and only when the blade goes home is anyone cut - once; no wall is passed', t => {
  const w = world(t), e = w.enemy(6, 6); w.look.x = 17; w.cheat.take('flash'); w.run(0.2); w.run(0.8, true); w.run(0.25);
  assert.ok(w.pc.fx > 8, `moved to ${w.pc.fx}`); assert.equal(e.b.hp, e.b.mhp, 'nothing yet');
  w.run(2); assert.equal(w.struck.filter(s => s.e === e).length, 1);
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 7)}#${r.slice(8)}` : r)), v = world(t, rows); v.look.x = 17; v.cast('flash', 0.8, 2); assert.ok(v.pc.fx < 7, `held by the wall at ${v.pc.fx}`);
});

test('Telekinesis lifts a foe and throws it, never a boss; with nothing about there is a stone of its own', t => {
  const w = world(t), e = w.enemy(7, 6); w.look.x = 7; w.look.up = 1; w.cheat.take('mind'); w.run(0.2); w.run(0.6, true);
  const s = w.cheat.act; assert.equal(s.hold.e, e); assert.equal(e.swept, s); assert.ok(e.lift > 0); w.run(4); assert.ok(e.b.hp < e.b.mhp); assert.ok(!e.swept);
  const v = world(t), b = v.enemy(7, 6, { boss: true }); v.look.x = 7; v.look.up = 1; v.cheat.take('mind'); v.run(0.2); v.run(1.6, true); assert.ok(!b.swept && v.cheat.act.hold.own); v.run(4); assert.deepEqual([b.fx, b.fy], [7, 6]); assert.equal(v.cheat.live.length, 0);
});

test('Infinity stops what flies at one short of one and lets it drop: nothing flies back, and the hands are free', t => {
  const w = world(t), e = w.enemy(12, 6), hp = w.player.hp; w.player.mp = 1000; w.cast('infinity', 0.05, 0.2); assert.ok(w.cheat.limit); assert.equal(w.combat.ready, null, 'the hands are free'); const c = cheatOf('infinity'), p = shot(w, e, 6, 6), head = G.player.headWorld(new THREE.Vector3());
  w.run(c.keep, false, () => { p.mesh.position.addScaledVector(p.vel, STEP); p.life -= STEP; });
  const d = p.mesh.position.distanceTo(head); assert.ok(d > 0.9 && d < 2.2, `stopped at ${d}`); assert.ok(p.life > 2.5, 'it does not run out'); assert.ok(G.player.invuln > 0); assert.ok(!p.limp);
  w.run(0.6); assert.ok(w.cheat.limit, 'it goes on'); assert.ok(p.limp && p.gravity > 0 && p.vel.length() === 0, 'it drops'); assert.equal(w.combat.reflected.length, 0, 'and goes back to no one'); assert.equal(w.player.hp, hp); assert.equal(e.b.hp, e.b.mhp);
  const q = shot(w, e, 6, 6); w.run(0.3); w.player.mp = 0; w.run(1.2); assert.equal(w.cheat.limit, null, 'and ends when it cannot be paid'); assert.ok(q.limp); assert.equal(w.combat.reflected.length, 0);
  w.run(1); w.cast('infinity', 0.05, 0.5); const left = w.player.mp; w.cast('infinity', 0.05, 0.1); assert.equal(w.cheat.limit, null); assert.equal(left, 1000 - c.mp); assert.equal(w.player.mp, 1000, 'ending it is free'); assert.equal(w.struck.length, 0, 'it hurts no one');
});

test('Infinity: a foe comes on ever more slowly and never arrives, and is not pushed away', t => {
  const w = world(t), e = w.enemy(6, 6), boss = w.enemy(3, 9, { boss: true }); e.battle = {}; boss.battle = {}; w.cast('infinity', 0.05, 0.2); const c = cheatOf('infinity'), gap = () => Math.abs(e.fx - w.pc.fx) * 1.5; const was = gap();
  w.run(0.5); assert.ok(Math.abs(gap() - was) < 1e-6, 'who stands still is let be'); w.run(6, false, () => { e.fx -= 1.5 * STEP; boss.fy -= 0.4 * STEP; }); assert.ok(gap() > c.stop * 0.9 && gap() < was, `${gap()}`); assert.ok(boss.fy < 7, 'a boss is not held');
});

test('Thunder Mark: the mark one looks at, as often as one likes, but never a place one could not have walked to', t => {
  const w = world(t), c = cheatOf('mark'); w.look.x = 12; w.cast('mark', 0.1, 1); const [k] = w.cheat.knives; assert.ok(k?.set); assert.equal(w.pc.fx, 3); w.run(0.1, true); w.run(0.3);
  assert.ok(Math.abs(w.pc.fx - 12) < 1.6, String(w.pc.fx)); assert.deepEqual(w.cheat.knives, [k], 'the mark stays');
  // (thrown another way: there are two now, and one goes from the one to the other)
  Object.assign(w.look, { x: 12, y: 2 }); w.run(0.1, true); w.run(1.2); assert.equal(w.cheat.knives.length, 2); Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: k.x / 1.5 - 0.5, y: k.z / 1.5 - 0.5 }); w.run(0.1); assert.ok(k.aimed && !w.cheat.knives[1].aimed); w.run(0.1, true); w.run(0.4); assert.ok(w.pc.fx > 10 && w.pc.fy > 4, `${w.pc.fx},${w.pc.fy}`);
  w.run(400); assert.equal(w.cheat.knives.length, 2, 'they do not fade');
  const v = world(t); for (let i = 0; i < c.most + 3; i++) { const a = i * 0.28 - 1.4; Object.assign(v.look, { x: 3 + 9 * Math.cos(a), y: 6 + 9 * Math.sin(a), up: 1.4 }); v.player.mp = 1000; v.cheat.take('mark'); v.run(0.15); v.run(0.1, true); v.run(0.35); } assert.ok(v.cheat.knives.length <= c.most && v.cheat.knives.length >= 4, String(v.cheat.knives.length)); assert.equal(v.pc.fx, 3);
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 7)}#${r.slice(8)}` : r)), u = world(t, rows); u.look.x = 12; u.cast('mark', 0.1, 0); Object.assign(u.cheat.knives[0], { set: true, x: u.at(12, 6).x, y: 0, z: u.at(12, 6).z });
  u.run(0.4); u.run(0.1, true); u.run(0.3); assert.ok(u.pc.fx < 7 && u.pc.fx > 3, `this side of the wall: ${u.pc.fx}`);
});

test('Arise: those that fell join an army that fights on one\'s side, is struck in one\'s stead and gets up again', t => {
  const w = world(t), c = cheatOf('arise'), dead = w.enemy(6, 5), far = w.enemy(9, 6); G.state.shadows = null; w.run(0.1); dead.alive = false; dead.state = 'dying'; w.run(0.1); assert.equal(w.cheat.fallen.length, 1); w.run(0.2); assert.equal(w.cheat.fallen.length, 1, 'counted once');
  w.cast('arise', 0.1, 6); const s = w.cheat.live.find(o => o.id === 'arise'); assert.equal(s.list.length, 1); assert.equal(army().list.length, 1); assert.equal(w.cheat.fallen.length, 0); assert.ok(far.b.hp < far.b.mhp); assert.equal(w.player.mp, 1000 - c.mp);
  const [q] = w.cheat.stand(); assert.ok(q && q.alive && q.fighter); const hp = w.player.hp; const paid = w.player.mp; for (let i = 0; i < 6; i++) q.takeHit(far); assert.ok(!q.alive); assert.equal(w.cheat.stand().length, 0); assert.equal(w.player.hp, hp);
  w.run(2.6); assert.ok(q.alive, 'it gets up again'); assert.equal(paid - w.player.mp, c.toll); w.player.mp = 0; for (let i = 0; i < 6; i++) q.takeHit(far); w.run(4); assert.ok(!q.alive, 'not for nothing'); w.player.mp = 50; w.run(2); assert.ok(q.alive, 'but as soon as it can be paid');
  w.run(300); assert.equal(w.cheat.stand().length, 1, 'no end to it');
});

test('the army goes along through doors, falls and saves, and comes and goes at a word that costs nothing', t => {
  const w = world(t), c = cheatOf('arise'); G.state.shadows = { out: false, list: [{ id: 0, h: 2, r: 0.4, boss: true, power: 3 }, { id: 0, h: 1.8, r: 0.35, boss: false, power: 1 }] };
  w.cast('arise', 0.1, 1.5); assert.equal(w.cheat.stand().length, 2); assert.equal(w.player.mp, 1000, 'theirs already'); w.cheat.clear(); assert.equal(w.cheat.stand().length, 0); w.combat.ready = null; w.run(3); assert.equal(w.cheat.stand().length, 2, 'on the next map as well');
  w.run(2); for (const q of w.cheat.stand()) assert.ok(q.fx < w.pc.fx - 0.8, `behind one: ${q.fx}`);
  const it = G.map.interpreter; G.map.interpreter = { running: () => true, waitMode: 'scene' }; w.run(0.1); assert.equal(w.cheat.stand().length, 0, 'no part of a scene'); G.map.interpreter = it; w.run(0.1); assert.equal(w.cheat.stand().length, 2);
  w.cast('arise', 0.1, 1); assert.equal(w.cheat.stand().length, 0, 'sent away'); w.run(5); assert.equal(w.cheat.stand().length, 0); assert.equal(army().list.length, 2); w.cast('arise', 0.1, 1.5); assert.equal(w.cheat.stand().length, 2); assert.equal(w.player.mp, 1000);
  const [boss, other] = w.cheat.live.find(o => o.id === 'arise').list; assert.ok(boss.life > other.life && boss.power > other.power); void c;
});

test('the army holds ten, the strongest stay, and what a save holds is not taken on trust', t => {
  const w = world(t), c = cheatOf('arise'); G.state.shadows = null; const weak = Array.from({ length: 9 }, (_, i) => w.enemy(4 + i % 3, 5 + i % 3)), boss = w.enemy(5, 5, { boss: true }), strong = w.enemy(6, 5); strong.b.mhp = 1e6; for (const e of weak) e.b.mhp = 1;
  w.run(0.1); for (const e of [...weak, boss, strong]) { e.alive = false; e.state = 'dying'; } w.run(0.1); w.cast('arise', 0.1, 1.2); assert.equal(army().list.length, c.most); assert.equal(c.most, MOST_SHADOWS); assert.equal(army().list[0].power, 3); assert.equal(army().list[1].power, 2); assert.equal(army().list.at(-1).power, 0.7);
  const back = shadowsFrom(JSON.parse(JSON.stringify(army()))); assert.deepEqual(back, army());
  assert.equal(shadowsFrom(null), null); assert.equal(shadowsFrom({ list: 'x' }), null); const o = shadowsFrom({ out: 1, list: [{ id: 'a', h: 1e9, r: -3, power: 99 }, null, 7] }); assert.deepEqual(o, { out: true, list: [{ id: 0, h: 6, r: 0.2, boss: false, power: 3 }] });
});

test('Return by Death: back before the fall, with health, again and again while it is paid; not for a fall the story wants', t => {
  const w = world(t), { cheat, player, pc } = w, e = w.enemy(9, 6), sw = JSON.stringify(G.state.switches ?? null); assert.equal(cheat.returns(), false);
  w.cast('return', 0.1, 1); player.hp = 40000; w.run(3); pc.fx = 10; e.fx = 11; player.hp = 0; w.run(0.4); assert.ok(cheat.returns()); assert.equal(pc.fx, 3); assert.ok(player.hp >= 30000); assert.equal(player.dead, 1); assert.equal(e.fx, 9); assert.ok(G.player.invuln >= 1.5); assert.equal(player.mp, 1000 - cheatOf('return').mp - cheatOf('return').toll); assert.ok(cheat.oath, 'it holds on'); assert.equal(cheat.returns(), false, 'nowhere to go back to yet'); assert.equal(JSON.stringify(G.state.switches ?? null), sw);
  w.run(3); w.cast('return', 0.1, 1); G.map.interpreter.on = true; assert.equal(cheat.returns(), false); G.map.interpreter.waitMode = 'battle'; const o = cheat.oath; assert.ok(cheat.returns()); G.map.interpreter.on = false; assert.ok(o);
  w.run(120); assert.ok(cheat.oath, 'no hour ends it'); player.mp = 0; player.hp = 0; assert.ok(cheat.returns()); assert.equal(cheat.oath, null, 'the last one'); w.run(3); player.hp = 0; assert.equal(cheat.returns(), false); player.hp = player.mhp;
  w.cast('return', 0.1, 1); G.coop = { active: true }; assert.equal(cheat.returns(), cheat.on, 'only where the book is open'); G.coop = null;
});

test('Perfect Illusion: foes go for one another, are hurt by it, and a boss is taken in as well', t => {
  const w = world(t), a = w.enemy(8, 5), b = w.enemy(9, 6), boss = w.enemy(10, 6, { boss: true }), allies = Object.create(Allies.prototype); allies.list = []; allies.combat = w.combat; w.combat.allies = allies; w.combat.outOfFight = () => false;
  w.cast('illusion'); assert.ok(w.cheat.lure(a)?.foe && w.cheat.lure(b)?.foe); assert.ok(w.cheat.lure(boss)); assert.equal(allies.pickTarget(a).foe !== a, true); assert.ok(allies.pickTarget(boss)); assert.notEqual(allies.pickTarget(boss).foe, boss); assert.deepEqual([boss.fx, boss.fy], [10, 6]);
  const as = [...w.cheat.mirage.seen.values()].find(q => q.foe === b), sk = { damage: { type: 1, formula: '500', element_id: 0, variance: 0 }, note: '' }; assert.ok(as.spares(b) && !as.spares(boss) && !as.spares(a)); const hp = b.b.hp; as.takeHit(b, sk); assert.equal(b.b.hp, hp); as.takeHit(boss, sk); assert.equal(hp - b.b.hp, b.b.mhp * cheatOf('illusion').turned[0], 'and a real part of it'); const other = [...w.cheat.mirage.seen.values()].find(q => q.foe === boss); if (other) { other.takeHit(a, sk); assert.equal(boss.b.mhp - boss.b.hp, boss.b.mhp * cheatOf('illusion').turned[1]); } as.takeHit(a, { ...sk, damage: { ...sk.damage, formula: '0' } }); assert.equal(hp - b.b.hp, b.b.mhp * cheatOf('illusion').turned[0] + 1, 'what cannot hurt does not');
  w.run(cheatOf('illusion').life + 1); assert.equal(w.cheat.mirage, null); assert.equal(w.cheat.lure(a), null); assert.equal(a.tgt, null);
});

test('gone with the map or the book: no oath, knife, army or parted sky is carried over', t => {
  const w = world(t); let sky = null; G.sky = { split: (x, z, k) => { sky = k; } }; t.after(() => { delete G.sky; });
  w.cast('return'); w.cast('mark', 0.1, 1); w.cast('arise'); w.cast('punch', 1.3, 1); assert.ok(w.cheat.oath && w.cheat.knives.length && w.cheat.split && sky > 0); w.cheat.clear();
  assert.ok(!w.cheat.oath && !w.cheat.knives.length && !w.cheat.split && !w.cheat.mirage && !w.cheat.live.length && !w.cheat.stand().length); assert.equal(sky, 0);
});

test('with the clock stopped (Time Fracture) nothing is thrown, struck or jumped to till it runs again', t => {
  for (const id of ['mind', 'punch', 'mark']) {
    const w = world(t), e = w.enemy(7, 6), queue = []; w.look.x = 7; w.look.up = 1; w.player.mp = 1000; let k = null;
    if (id === 'mark') { w.look.x = 12; w.look.up = 0; e.fy = 2; w.cast('mark', 0.1, 1); k = w.cheat.knives[0]; assert.ok(k?.set); w.run(0.3); }
    w.combat.playerActionReady = () => true; w.combat.beginPlayerAction = () => ({}); w.combat.fracture = { active: true, defer(fn) { if (!this.active) return false; queue.push(fn); return true; } };
    const at = [w.pc.fx, e.fx, e.lift || 0], hits = w.struck.length; w.player.mp = 1000; w.combat.ready = { cheat: cheatOf(id) }; const s = w.cheat.begin(cheatOf(id)); assert.ok(s, id); for (let i = 0; i < 20; i++) w.cheat.update(STEP, false); if (w.cheat.act) w.cheat.release(w.cheat.act);
    assert.deepEqual([w.pc.fx, e.fx, e.lift || 0], at, id); assert.equal(w.struck.length, hits, id); assert.equal(queue.length, 1, id);
    w.combat.fracture.active = false; for (const fn of queue) fn(); for (let i = 0; i < 80; i++) w.cheat.update(STEP, false);
    if (id === 'mark') assert.ok(Math.abs(w.pc.fx - 12) < 1.6); else assert.ok(w.struck.length > hits, id); assert.equal(w.cheat.live.length, id === 'mark' ? 1 : 0, id); // (the mark itself stays)
  }
});

test('Serious Punch: whole, it ends anything, however much HP there is; for one MP too few, nothing', t => {
  const w = world(t), e = w.enemy(6, 6), boss = w.enemy(8, 6, { boss: true }); for (const q of [e, boss]) q.b.hp = q.b.mhp = 1e12;
  w.player.mp = cheatOf('punch').mp - 1; w.cheat.take('punch'); w.run(0.2); w.run(1.5, true); w.run(0.5); assert.ok(e.alive && boss.alive); assert.equal(w.struck.length, 0); assert.equal(w.player.mp, cheatOf('punch').mp - 1);
  w.cheat.readyAt.clear(); w.cast('punch', 1.5, 1.5); assert.ok(!e.alive && !boss.alive);
});

test('Return by Death starts no fight with one who was only passing by', t => {
  const w = world(t), calm = w.enemy(6, 6, { battle: null }), foe = w.enemy(5, 5), met = []; w.combat.fieldSymbolOf = e => (e === calm ? { ev: e } : null); w.combat.engage = e => met.push(e);
  w.cast('return', 0.1, 1); w.player.hp = 0; assert.ok(w.cheat.returns()); w.run(0.2); assert.ok(foe.swept); assert.ok(!calm.swept && !calm.battle); assert.equal(met.length, 0);
});
