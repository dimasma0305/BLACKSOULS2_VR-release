// The cheat magic: a book of its own, none of the game's skills; what each deals; what it may never do (co-op, one's own HP, the
// story's ways, bosses moved); time stopped, wound back and let go.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { HALL, world as base } from './helpers/spell-world.mjs';
import { BOSS, CHEATS, blowOf, cheatOf, cheatSkill, doomAt, furrow, sheetOf, slash, winding } from '../src/world/cheat-forms.js';
import { FORMS, inPlane } from '../src/world/great-forms.js';

const { CheatMagic, DEEDS } = await import('../src/combat/cheat-magic.js');
const { CHEAT_LOOKS } = await import('../src/world/cheat-view.js');
const { LOOKS } = await import('../src/world/great-view.js');
const { T } = await import('../src/world/mapmesh.js');

const STEP = 0.05;
function world(t, rows = HALL) {
  const w = base(t, rows), hand = { pressed: false, held: false, wheel: 0 }, drawn = [];
  Object.assign(G.input, { xrPressed: () => false, xrHeld: () => false, attackPressed: () => hand.pressed, mouseHeld: () => hand.held, mouse: { dx: 0, dy: 0, wheel: 0 } });
  Object.assign(G.map, { mapId: 7, map: {} });
  G.ui.setHint = s => { w.hint = s; };
  const { combat } = w;
  combat.allTargets = () => combat.enemies; combat.reflected = []; combat.reflectOntoEnemy = (e, s, o) => combat.reflected.push([e, o]); combat.staggered = () => false;
  combat.readyUsable = obj => { combat.ready = { obj, kind: 'cheat', fx: new THREE.Group(), marker: { setVisible() {}, setPose() {} } }; return true; };
  Object.assign(G.player, { canMove: () => true, knockback() { w.leapt = true; }, air: null, jumpY: 0 });
  const cheat = combat.cheat = new CheatMagic(combat, { view: () => ({ update: (dt, live) => drawn.push(live.map(s => s.form)), dispose() {}, shed() {} }) });
  // (the eye, looking at w.look)
  cheat.ray = () => { const o = G.player.headWorld(new THREE.Vector3()), at = w.at(w.look.x, w.look.y); at.y = w.look.up ?? 0; return { o, d: at.sub(o).normalize() }; };
  Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: 9, y: 6 });
  let was = false;
  const run = (s, held = false, each = null) => { for (let k = 0; k < Math.round(s / STEP); k++) {
    hand.held = held; hand.pressed = held && !was; was = held; each?.(k);
    if (combat.ready?.cheat) cheat.hold(combat.ready, STEP);
    cheat.update(STEP, false); w.great.update(STEP * cheat.flow, cheat.flow <= 0);
  } };
  return { ...w, cheat, run, drawn, hand };
}

test('every cheat spell has its look and its deed, and is none of the game\'s forms', () => {
  assert.equal(new Set(CHEATS.map(c => c.id)).size, CHEATS.length); assert.equal(CHEATS.length, 21);
  for (const c of CHEATS) {
    const D = DEEDS[c.id];
    assert.ok(D && (CHEAT_LOOKS[D.form] || LOOKS[D.form]), c.id);
    assert.ok(c.icon > 0 && c.wait > 0, c.id);
  }
  for (const k of ['ember', 'sigils', 'maw', 'doom', 'shrine']) assert.ok(!FORMS[k], `${k} stays out of the game's forms`);
});

test('a cheat blow is in no list of the game\'s, always lands and has no price', () => {
  for (const c of CHEATS) {
    const s = cheatSkill(c.id);
    assert.ok(s.id < 0 && !$data.skills?.[s.id] && s.__class === undefined);
    assert.equal(s.mp_cost + s.tp_cost + s.damage.critical, 0);
    assert.equal(blowOf(c, 0.1), blowOf(c, 0.1), 'one for each share');
  }
  assert.ok(!cheatSkill('nothing'));
});

test('taken in the hand it stays there after a cast; the wheel turns to the next', t => {
  const { cheat, combat, run } = world(t);
  assert.ok(cheat.take('lightning'));
  run(0.3); run(0.1, true); run(0.5);
  assert.equal(combat.ready?.cheat.id, 'lightning');
  G.input.mouse.wheel = 1; run(0.05);
  assert.equal(combat.ready.cheat.id, 'ward');
  assert.equal(cheat.take('nothing'), false);
});

test('not in co-op, not on a stage, and gone when either begins', t => {
  const { cheat, run, combat } = world(t);
  G.coop = { active: true };
  assert.equal(cheat.take('fire'), false);
  G.coop = null; assert.ok(cheat.take('singularity'));
  run(0.2); run(0.5, true); assert.ok(cheat.live.length);
  G.terrain = { set: {} }; run(0.05, true);
  assert.equal(cheat.live.length, 0); assert.equal(combat.ready, null);
});

test('fire grows while held and strikes who it meets, never through a wall', t => {
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 12)}#${r.slice(13)}` : r)), { cheat, run, enemy } = world(t, rows), near = enemy(8, 6), behind = enemy(15, 6);
  cheat.take('fire'); run(0.2); run(1.3, true);
  assert.equal(near.b.hp, near.b.mhp, 'not yet let go'); assert.ok(cheat.live[0].k > 0.95);
  run(2);
  assert.ok(near.b.hp < near.b.mhp); assert.equal(behind.b.hp, behind.b.mhp); assert.ok(cheat.live.every(s => s.form === 'cloud'), 'only its smoke is left'); run(6); assert.equal(cheat.live.length, 0);
});

test('a boss takes the lesser share and is never moved', t => {
  const { cheat, run, enemy, struck } = world(t), big = enemy(9, 6, { boss: true }), small = enemy(9, 7);
  cheat.take('nadir'); cheat.take('singularity'); run(0.2); run(2, true); run(1);
  assert.equal(big.fx, 9); assert.equal(big.fy, 6); assert.ok(!big.lift);
  const of = e => struck.filter(s => s.e === e).reduce((n, s) => n + s.v, 0);
  assert.ok(of(big) > 0 && of(small) > 0);
  assert.ok(Math.abs(of(big) / of(small) - BOSS) < 0.02);
  assert.equal(small.swept || null, null, 'let go of after');
});

test('explosion: let go early nothing happens, held to the end it goes off by itself', t => {
  const { cheat, run, enemy } = world(t), e = enemy(9, 6);
  cheat.take('explosion'); run(0.2); run(1.5, true); run(1);
  assert.equal(e.b.hp, e.b.mhp);
  run(1.2); run(3, true); run(2);
  assert.ok(e.b.hp < e.b.mhp);
});

test('time: a press stops the world, held it winds back, a press lets go', t => {
  const { cheat, run, combat } = world(t), wound = [];
  combat.breakables = { on: true, time: 50, near: () => [], blast() {}, state: new Map(), restore: v => wound.push(v) };
  cheat.take('time'); run(0.2); run(0.1, true); run(0.5);
  assert.equal(cheat.flow, 0); assert.ok(cheat.still); assert.equal(wound.length, 0);
  run(1.5, true);
  assert.ok(wound.length > 3); assert.ok(wound.every((v, i) => v < (wound[i - 1] ?? 50)), 'ever further back');
  run(0.2); assert.equal(cheat.flow, 0, 'it stays stopped after');
  run(0.1, true); run(1);
  assert.equal(cheat.still, null); assert.equal(cheat.flow, 1);
});

test('time runs on when another spell is cast', t => {
  const { cheat, run } = world(t);
  cheat.take('time'); run(0.2); run(0.1, true); run(0.2); assert.ok(cheat.still);
  cheat.take('lightning'); run(0.3); run(0.1, true); run(0.8);
  assert.equal(cheat.still, null); assert.equal(cheat.flow, 1);
});

test('cleave: a drawn line cuts who it passes through and no one else, once', t => {
  const { cheat, run, enemy, look, struck } = world(t), on = enemy(9, 6), off = enemy(9, 10);
  cheat.take('cleave'); run(0.2);
  G.three = { camera: new THREE.PerspectiveCamera() };
  const cam = G.three.camera; cam.position.copy(G.player.headWorld(new THREE.Vector3())); cam.lookAt(9.5 * T, 1.2, 6.5 * T); cam.updateMatrixWorld();
  assert.ok(look);
  run(0.3, true, k => { G.input.mouse.dx = k ? 0 : -60; G.input.mouse.dy = 0; });
  run(0.3, true, () => { G.input.mouse.dx = 40; });
  G.input.mouse.dx = 0; run(0.1);
  assert.equal(cheat.act?.cuts.length, 1); assert.ok(cheat.stopped, 'the world waits');
  run(0.05, true); run(2);
  assert.equal(struck.filter(s => s.e === on).length, 1); assert.equal(struck.filter(s => s.e === off).length, 0);
  assert.equal(cheat.brush, null); assert.equal(cheat.flow, 1);
});

test('doom takes everyone, cannot be put away, and leaves all as it was', t => {
  const { cheat, run, enemy, combat } = world(t), small = enemy(9, 6), big = enemy(12, 6, { boss: true }), back = [];
  combat.breakables = { on: true, time: 0, near: () => [], blast() {}, state: new Map(), restore: v => back.push(v), pull() {}, settle() {} };
  cheat.take('doom'); run(0.2); run(0.1, true); combat.ready = null; run(8);
  assert.equal(small.alive, false); assert.ok(big.alive && big.b.hp < big.b.mhp);
  assert.equal(back.length, 0); run(6);
  assert.deepEqual(back, [-Infinity]); assert.equal(cheat.live.length, 0); assert.equal(G.screen.cheatTone, null); assert.ok(!G.player.air || G.player.air.phase === 'float', 'let down');
});

test('nadir in the story comes down only where one could have walked, and on no event', t => {
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 12)}#${r.slice(13)}` : r)), { cheat, run, pc, look } = world(t, rows);
  look.x = 16; look.y = 6; look.up = 6;
  assert.deepEqual(cheat.walk(new THREE.Vector3(16.5 * T, 0, 6.5 * T)), { x: 11, y: 6 });
  G.map.eventList = [{ x: 7, y: 6, page: {}, list: [{}, {}], through: false }];
  assert.equal(cheat.walk(new THREE.Vector3(16.5 * T, 0, 6.5 * T)).x, 6);
  cheat.take('nadir'); run(0.2); run(1.8, true); run(1.5);
  assert.ok(pc.fx <= 6.01, `at ${pc.fx}`);
});

test('ward stops what comes, and just opened sends it back', t => {
  const { cheat, run, enemy, combat } = world(t), e = enemy(9, 6), shot = () => ({ owner: 'enemy', life: 3, mesh: { position: G.player.headWorld(new THREE.Vector3()).add(new THREE.Vector3(0.6, -0.4, 0)) }, vel: new THREE.Vector3(-1, 0, 0), enemy: e, skill: {} });
  cheat.take('ward'); run(0.2); combat.projectiles.push(shot()); run(0.1, true);
  assert.equal(combat.reflected.length > 0, true);
  combat.projectiles.length = 0; run(0.6, true); const late = shot(); combat.projectiles.push(late); run(0.1, true);
  assert.equal(late.life, 0);
});

test('every spell from beginning to end, tapped and held, on foes and on none: nothing thrown, nothing left', t => {
  for (const c of CHEATS) for (const held of [0.1, 3.2]) {
    const w = world(t), foes = held > 1 ? [w.enemy(9, 6), w.enemy(10, 7, { boss: true })] : [], hp = w.player.hp;
    G.three = { camera: new THREE.PerspectiveCamera() };
    assert.ok(w.cheat.take(c.id), c.id); w.run(0.2); w.run(held, true); w.run(0.3);
    if (c.id === 'time') { w.run(0.1, true); w.run(1); } else if (c.id === 'cleave') w.combat.ready = null;
    w.run(20);
    assert.equal(w.cheat.live.length, 0, `${c.id} (${held}) is over`); assert.equal(w.cheat.act, null, c.id); assert.equal(w.cheat.flow, 1, c.id);
    assert.equal(w.player.hp, hp, `${c.id} spares its caster`); assert.ok(foes.every(e => !e.swept), c.id); assert.equal(G.screen.cheatTone, null, c.id);
  }
});

test('the planes: a sheet through two looks holds both, its furrow runs where it meets the ground', () => {
  const eye = new THREE.Vector3(0, 1.6, 0), a = new THREE.Vector3(-0.3, 0.2, -1).normalize(), b = new THREE.Vector3(0.3, -0.3, -1).normalize(), o = sheetOf(eye, a.toArray(), b.toArray(), 60, 0.24);
  for (const d of [a, b]) for (const far of [3, 12]) { const p = eye.clone().addScaledVector(d, far); assert.ok(inPlane({ ...o, gap: 0.3 }, p.x, p.y, p.z)); }
  assert.ok(!inPlane(o, 0, 5, -6));
  assert.ok(furrow(o, 0) === null || Number.isFinite(furrow(o, 0).x));
  const [u, v] = slash([0, 0, -1], 0.4, 1); assert.ok(Math.abs(Math.hypot(...u) - 1) < 1e-6 && Math.abs(Math.hypot(...v) - 1) < 1e-6);
  assert.ok(winding(2) > winding(0.5)); assert.ok(doomAt(13).back && !doomAt(5).back); assert.equal(cheatOf('doom').way, 'tap');
});

test('their shaders are made while one reads the book, not at the first cast, and not at all for who never opens it', t => {
  const { cheat } = world(t); let made = 0; const was = { shaders: G.shaders, sandbox: G.sandbox, three: G.three, view: G.view };
  t.after(() => { Object.assign(G, was); G.ui.menuSection = null; });
  G.shaders = { ahead: () => made++ }; G.sandbox = { active: false, works: null }; G.three = { ...G.three, renderer: {} }; G.view = { ...G.view, mesh: G.view?.mesh || {} };
  for (let i = 0; i < 80; i++) { cheat.update(0.02, false); cheat.update(0, true); } assert.equal(made, 0);
  G.ui.menuSection = 'cheats'; for (let i = 0; i < 80; i++) cheat.update(0, true);
  assert.ok(made > 8, String(made)); assert.equal(cheat.toMake.length, 0);
});
