import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL, world } from './helpers/spell-world.mjs';
import { G } from '../src/core/globals.js';
import { Input } from '../src/core/input.js';
import { TimeFracture } from '../src/combat/time-fracture.js';
import { CheatMagic } from '../src/combat/cheat-magic.js';
import { cheatOf, CHEATS } from '../src/world/cheat-forms.js';
import * as THREE from 'three';

function battle(t, charges = 1) {
  const w = world(t, HALL), c = w.combat, foe = w.enemy(6, 5);
  delete c.beginPlayerAction;
  delete c.finishPlayerAction;
  w.player.featureObjects = () => [{ icon_index: 71, features: [{ code: 61, value: 1 }] }];
  c.battles = [foe.battle];
  c.allTargets = () => [foe];
  const f = c.fracture = new TimeFracture(c);
  const step = (dt, press = false, paused = false) => {
    G.time += dt;
    G.input.fracturePressed = () => press;
    c.updateBonusActions(dt, paused);
    G.input.fracturePressed = () => false;
  };
  for (let i = 0; i < charges; i++) c.completePlayerAction(c.beginPlayerAction(true));
  return { ...w, c, foe, f, step };
}

test('earned charges bank across normal recovery, cap at four and require manual activation', t => {
  const { c, f, step } = battle(t, 6);
  assert.deepEqual(c.bonusStatus(), { count: 4, icon: 71 });
  c.playerRecoveryUntil = G.time + 1;
  assert.equal(c.beginPlayerAction(true), false);
  assert.equal(f.active, false);
  step(0.02, true);
  assert.equal(f.seconds, 8);
  assert.equal(f.left, 4);
  for (const eligible of [true, false, false, true]) {
    const action = c.beginPlayerAction(eligible, { recovery: 1 });
    assert.ok(action.ticket.bonus);
    c.completePlayerAction(action);
    step(0.1);
  }
  assert.equal(c.beginPlayerAction(true), false);
  assert.equal(c.beginPlayerAction(false), false);
  assert.equal(f.active, true);
  step(7.6);
  assert.equal(f.active, false);
  assert.equal(c.bonusStatus(), null);
  step(0.01, true);
  assert.equal(f.active, false);
});

test('early release flushes all direct impacts once, preserves aim and discards unused time', t => {
  const { c, f, step, skill, foe, at, struck } = battle(t, 3);
  const hit = skill(52), origin = at(1, 1), x = origin.x;
  step(0.01, true);
  for (let i = 0; i < 2; i++) {
    c.beginPlayerAction(true);
    c.applyUsableToEnemy(foe, hit, origin);
  }
  let rubble = 0;
  c.onResume(() => rubble++);
  origin.x += 2;
  const apply = c.applyEnemyHit;
  c.applyEnemyHit = (e, s, from, opts) => { assert.equal(from.x, x); return apply(e, s, from, opts); };
  step(1);
  assert.equal(struck.length + rubble, 0);
  step(0.01, true);
  assert.equal(struck.length, 2);
  assert.equal(rubble, 1);
  assert.equal(c.bonusStatus(), null);
  f.finish();
  assert.equal(rubble, 1);
});

test('menus hold the countdown, enemy clocks, projectile deadlines and delayed attacks', t => {
  const { c, f, step, foe } = battle(t);
  step(0, true);
  let fired = 0;
  c.later(200, () => fired++);
  foe.nextMove = G.time + 1;
  c.projectiles.push({ landAt: G.time + 0.6 });
  step(3, false, true);
  assert.equal(f.seconds, 2);
  step(1.5);
  assert.equal(f.seconds, 0.5);
  assert.equal(foe.nextMove - G.time, 1);
  assert.ok(Math.abs(c.projectiles[0].landAt - G.time - 0.6) < 1e-6);
  step(0.5);
  assert.equal(fired, 0);
  step(0.2);
  assert.equal(fired, 1);
});

test('context changes drop frozen impacts and co-op retains ordinary follow-ups', t => {
  const { c, f, step, map } = battle(t);
  G.coop = { active: true };
  step(0, true);
  assert.equal(f.active, false);
  c.playerRecoveryUntil = G.time + 1;
  assert.equal(c.playerActionReady(true), true);
  G.coop = null;
  step(0, true);
  assert.equal(f.active, true);
  c.onResume(() => assert.fail('stale action'));
  map.mapId++;
  step(0.01);
  assert.equal(f.active, false);
  assert.equal(f.queue.length, 0);
});

test('VR grip chord cannot disarm, keyboard activation respects focus', t => {
  battle(t);
  const input = Object.assign(Object.create(Input.prototype), {
    textInputFocused: () => false, keyPressed: code => code === 'KeyY',
    xrHeld: (hand, i) => hand === 'left' && i === 1, xrPressed: (hand, i) => hand === 'right' && i === 3,
  });
  assert.equal(input.fracturePressed(), true);
  input.pageFocused = false;
  assert.equal(input.fracturePressed(), false);
  G.vr = true;
  assert.equal(input.fracturePressed(), true);
  assert.equal(input.disarmPressed(), false);
  input.xrHeld = () => false;
  assert.equal(input.disarmPressed(), true);
});

function book(w) {
  G.three = { camera: new THREE.PerspectiveCamera() };
  const m = w.c.cheat = new CheatMagic(w.c, { view: () => ({ update() {}, shed() {} }) });
  m.ray = () => ({ o: G.player.headWorld(new THREE.Vector3()), d: new THREE.Vector3(5, -1, 4).normalize() });
  return m;
}
test('cheat magic checks both resources and Lightning waits to strike until the clock ends', t => {
  const w = battle(t), m = book(w), spell = cheatOf('lightning');
  const aim = m.aim(); aim.at = w.at(6, 5);
  w.step(0, true);
  assert.equal(m.begin(cheatOf('time'), aim), null);
  w.player.mp = 0;
  assert.equal(m.begin(spell, aim), null);
  assert.equal(w.f.left, 1);
  w.player.mp = 100;
  assert.ok(m.begin(spell, aim));
  assert.equal(w.f.left, 0);
  assert.equal(m.begin(spell, aim), null);
  assert.equal(w.player.mp, 100 - spell.mp);
  m.update(0.1, false);
  assert.equal(m.time, 0);
  assert.equal(w.struck.length, 0);
  w.step(2);
  assert.equal(w.struck.length, 1);
});
for (const spell of CHEATS.filter(c => c.id !== 'time')) {
  test('a frozen cast of ' + spell.id + ' spends once and leaves the world still while aiming', t => {
    const w = battle(t, 2), m = book(w);
    w.step(0, true);
    w.c.ready = { cheat: spell };
    const s = m.begin(spell);
    assert.ok(s);
    for (let i = 0; i < 16; i++) m.update(0.05, false);
    if (m.act) m.release(m.act);
    assert.equal(w.f.left, 1);
    assert.equal(m.time, 0);
    assert.equal(w.foe.lift || 0, 0);
    assert.equal(w.struck.length, 0);
    assert.equal(w.player.mp, spell.payOnFull ? 1000 : spell.all ? 0 : 1000 - spell.mp); // (let go early, an Explosion costs nothing)
    w.step(0.8, true);
    m.update(0.05, false);
    assert.equal(w.f.active, false);
  });
}

test('Cleave saves a drawn plane and slices its original target and terrain together on release', t => {
  const w = battle(t), m = book(w), cam = G.three.camera;
  cam.position.copy(G.player.headWorld(new THREE.Vector3()));
  cam.lookAt(w.at(6, 5).setY(1.2));
  cam.updateMatrixWorld();
  const cuts = [];
  w.c.breakables = { bladeSoon: o => cuts.push(o) };
  G.input.mouse = { dx: 0, dy: 0 };
  const spell = cheatOf('cleave');
  w.c.ready = { cheat: spell, marker: { setVisible() {}, setPose() {} }, fx: {} };
  w.step(0, true);
  const s = m.begin(spell);
  G.input.attackPressed = () => false;
  G.input.mouseHeld = () => true;
  G.input.mouse.dx = 180;
  m.hold(w.c.ready, 0.05);
  G.input.mouse.dx = 0;
  G.input.mouseHeld = () => false;
  m.hold(w.c.ready, 0.05);
  assert.equal(s.cuts.length, 1);
  m.release(s);
  m.update(0.6, false);
  assert.equal(w.struck.length + cuts.length, 0);
  w.pc.fx = 10;
  w.step(0.6, true);
  assert.equal(w.struck.length, 1);
  assert.ok(cuts.length);
  assert.equal(w.player.mp, 1000 - spell.mp);
});

test('combat frames accept player input but skip world simulation until release', t => {
  const { c, step, f } = battle(t);
  const updates = [];
  for (const method of ['refreshEquipment', 'alignHeldToRay', 'updateActorStates', 'updateConfusion',
    'updateGuard', 'updateDeskShield', 'updateDesktopEquipment', 'updateQuick', 'updateMacro', 'updateReady',
    'updateHeld', 'updateFx', 'updateAreaMarks', 'updatePlayerAttack', 'updateSymbols', 'updateWeaponGlow',
    'updateCrosshair', 'updateBreakReady', 'updateGhost', 'updateWeaponFx', 'updateEnemies', 'updateProjectiles',
    'updateWaves', 'updateHazards', 'moveLoose', 'updatePopups']) c[method] = () => updates.push(method);
  for (const key of ['allies', 'groundMagic', 'breakables', 'breach', 'great']) c[key] = { update: () => updates.push(key) };
  G.input.disarmPressed = () => false;
  c.fighting = () => true;
  c.duelStamina = () => false;
  c.staminaDelay = 0;
  c.battles[0].enemies = [];
  step(0.01, true);
  c.update(0.1);
  assert.equal(f.active, true);
  assert.ok(updates.includes('updatePlayerAttack') && updates.includes('updateReady'));
  const frozen = ['updateEnemies', 'updateProjectiles', 'updateHazards', 'updateSymbols', 'updateFx', 'updateWaves',
    'moveLoose', 'allies', 'groundMagic', 'breakables', 'breach', 'great'];
  assert.deepEqual(frozen.filter(key => updates.includes(key)), []);
  c.update(1.9);
  assert.equal(f.active, false);
  assert.deepEqual(frozen.filter(key => !updates.includes(key)), []);
});
