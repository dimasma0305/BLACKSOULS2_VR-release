import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { GameState, BattlerBase } from '../src/game/state.js';
import { GameMap } from '../src/world/gamemap.js';
import { clearEdgeCache } from '../src/world/collision.js';
import { T } from '../src/world/mapmesh.js';
import { AllySystem } from '../src/entities/allies.js';
import { GameplayDelay } from '../src/combat/gameplay-delay.js';
globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const { bossFeint, windupProgress } = await import('../src/combat/pursuit.js');
const feature = (code, data_id, value = 1) => ({ code, data_id, value });
const skill = (id, extra = {}) => ({ __class: 'RPG::Skill', id, name: `Synthetic skill ${id}`, note: '', icon_index: id,
  stype_id: 1, occasion: 0, scope: 1, hit_type: 1, success_rate: 100, repeats: 1, animation_id: 0,
  mp_cost: 10, tp_cost: 0, tp_gain: 0, required_wtype_id1: 0, required_wtype_id2: 0,
  damage: { type: 1, formula: '100', variance: 0, element_id: 0, critical: false }, effects: [], ...extra });
function environment(t, extra = {}) {
  const saved = { ...G }, data = { ...$data };
  t.after(() => { Object.assign(G, saved); Object.assign($data, data); });
  const params = [1000, 200, 80, 30, 100, 30, 50, 40];
  Object.assign($data, { actors: [null,
    { id: 1, class_id: 1, initial_level: 1, name: 'Actor', equips: [1, 0, 0, 0, 0], note: '', features: [] },
    { id: 2, class_id: 1, initial_level: 1, name: 'Companion', equips: [], note: '', features: [] }],
  classes: [null, { exp_params: [30, 20, 30, 30], note: '', learnings: [],
    features: [feature(41, 1), feature(51, 1), feature(51, 2), feature(22, 0)],
    params: { xsize: 8, ysize: 2, data: new Int16Array([...params, ...params]) } }],
  weapons: [null, { id: 1, __class: 'RPG::Weapon', name: 'Normal blade', note: '', etype_id: 0, wtype_id: 1, features: [], params: Array(8).fill(0) },
    { id: 2, __class: 'RPG::Weapon', name: 'Borrowed blade', note: '', etype_id: 0, wtype_id: 2,
      features: [feature(43, 101)], params: [0, 0, 100, 0, 0, 0, 0, 0] }],
  armors: [], items: [], skills: [], states: [], commonEvents: [], animations: [], system: { sounds: [], skill_types: ['', 'Skills'] } });
  $data.skills[1] = skill(1, { mp_cost: 0 }); $data.skills[101] = skill(101, extra);
  $data.states[30] = { id: 30, name: 'Timed ward', note: '', features: [], restriction: 0, auto_removal_timing: 1, min_turns: 3, max_turns: 3 };
  const state = G.state = new GameState(); state.party.actors = [1, 2]; state.party.weapons.set(2, 1);
  const actor = state.party.leader(); actor.learnSkill(101); actor.hp = 500; actor.mp = 100; actor.tp = 50;
  const map = G.map = new GameMap(); map.mapId = 1;
  map.grid = { w: 20, h: 20, region: () => 0, valid: (x, y) => x >= 0 && y >= 0 && x < 20 && y < 20, passable: () => true };
  map.playerChar.fx = 4; map.playerChar.fy = 4; map.playerChar.syncFromContinuous(); clearEdgeCache();
  const root = new THREE.Group(), camera = new THREE.PerspectiveCamera(); root.add(camera); camera.position.set(4.5 * T, 1.6, 4.5 * T);
  Object.assign(G, { time: 10, frame: 1, vr: false, xrAway: false, coop: null, arena: null, theater: null, scripts: {},
    settings: { difficulty: 1, breakRule: 'original' }, floorAt: () => 0, solidTopAt: () => 0, three: { camera }, audio: null,
    input: { controllers: {}, haptic() {}, breakHeld: () => false }, screen: { playAnimationOn() {}, hurtFlash() {} },
    player: { headWorld: out => out.copy(camera.position), forwardVec: () => new THREE.Vector3(0, 0, -1), dodge: { cooldown: 0 } },
    ui: { menuOpen: false, sceneOpen: null, menuSection: 'skills', toast() {}, closeMenu() { this.menuOpen = false; } } });
  const combat = G.combat = Object.assign(Object.create(CombatSystem.prototype), { root, gen: 1, stamina: 1, battles: [],
    enemies: [], symbols: new Map(), puppets: new Map(), skillCD: {}, projectiles: [], sideInterps: [],
    weapon: new THREE.Group(), allies: { list: [], unitOf: () => null }, popup() {}, popupAtPlayer() {}, spawnGlow() {}, showArms() {} });
  combat.weapon.userData.length = 1;
  const record = { note: '', features: [], actions: [{ skill_id: 101, rating: 5, condition_type: 0 }] };
  class Target extends BattlerBase {
    paramBase(id) { return [10000, 200, 80, 30, 100, 30, 50, 40][id]; }
    featureObjects() { return [record, ...super.featureObjects()]; }
  }
  const b = new Target(); b.hp = b.mhp; b.mp = b.mmp;
  const battle = { done: false, enemies: [] };
  const enemy = { b, battle, data: record, fx: 4, fy: 2, r: 0.3, hr: 0.3, h: 1.8, state: 'chase', hidden: false,
    turn: 1, timer: 0, cooldown: 0, alertTime: 0, mesh: new THREE.Group(), knock: { x: 0, y: 0 },
    ring: { scale: new THREE.Vector3(), material: {} }, drawBar() {},
    get alive() { return b.hp > 0 && !b.isState(1); }, worldPos: out => out.set(4.5 * T, 0, 2.5 * T) };
  battle.enemies.push(enemy); combat.battles.push(battle); combat.enemies.push(enemy);
  const advance = (dt, paused = false) => { G.time += dt; combat.updateBonusActions(dt, paused); };
  return { actor, state, map, combat, enemy, record, battle, advance, art: $data.skills[101] };
}

function dodgeFixture(t) {
  const x = environment(t), { combat, enemy, art } = x;
  t.mock.method(Math, 'random', () => 0.5);
  combat.stamina = 0.5; combat.staminaDelay = 0;
  const step = (seconds = 0.15) => {
    assert.ok(combat.takeDodge());
    G.player.invuln = 0.35;
    combat.beginDodge(); G.time += seconds;
    G.player.invuln -= seconds;
  };
  const hit = () => combat.enemyStrikePlayer(enemy, art);
  return { ...x, step, hit };
}

test('perfect dodge requires a real step in the final 150 ms and pays once across overlapping attacks', t => {
  const { combat, actor, step, hit, enemy, art } = dodgeFixture(t);
  G.player.invuln = 1; hit(); assert.equal(combat.dodgeToken(), null);
  step(0.151); hit(); assert.equal(combat.stamina, 0.35);
  step(); hit(); hit(); assert.ok(combat.dodgeToken());
  assert.ok(Math.abs(combat.stamina - 0.4) < 1e-8);
  assert.deepEqual([actor.hp, actor.mp], [500, 100]);
  combat.updateDodge(1.21, false); assert.equal(combat.dodgeToken(), null);
  step(); combat.cheat = { meets: () => true };
  combat.enemyStrikePlayer(enemy, art, { certain: true });
  assert.equal(combat.dodgeToken(), null);
  G.coop = { active: true }; step(); hit(); assert.equal(combat.dodgeReward, null);
});

test('a step out of the locked area counts on impact only, and a rewound shot cannot pay twice', t => {
  const { combat, enemy, step } = dodgeFixture(t);
  step(0.09);
  const { x: cx, z: cz } = combat.dodgeStep.from;
  const plan = { ground: true, shape: 'circle', cx, cz, r: 0.6 };
  G.three.camera.position.x += 1.2;
  assert.equal(combat.playerInPlan(enemy, plan), false); assert.equal(combat.dodgeToken(), null);
  combat.playerAtImpact(enemy, { ...plan, certain: true }); assert.equal(combat.dodgeToken(), null);
  assert.equal(combat.playerAtImpact(enemy, plan), false); assert.ok(combat.dodgeToken());
  const shot = {};
  step(); combat.perfectDodge(enemy, shot); assert.ok(shot.dodgePaid);
  combat.clearDodge(); step(); combat.perfectDodge(enemy, shot); assert.equal(combat.dodgeToken(), null);
});

test('stopping time between impact and the damage queue keeps the first dodge and checks the next hit independently', t => {
  const { combat, enemy, step, art, actor } = dodgeFixture(t);
  step(); combat.strikeHits(enemy, art, 2, false);
  assert.ok(combat.dodgeToken());
  const seen = [];
  combat.cheat = { still: {}, meets: () => { seen.push('hit'); return true; } };
  G.player.invuln = 0; combat.updateDelayedActions(1);
  combat.cheat.still = null; combat.updateDelayedActions(0.01);
  assert.deepEqual(seen, []); assert.equal(actor.hp, 500);
  combat.updateDelayedActions(0.14); assert.deepEqual(seen, ['hit']);
});

test('a dodge counter boosts one landed weapon hit, with normal damage and groggy rules, never an old shot or repeats', t => {
  const { combat, enemy, step, hit } = dodgeFixture(t);
  $data.skills[1].effects = [{ code: 21, data_id: 0, value1: 1 }];
  enemy.grog = enemy.grogMax = 5000;
  const attack = dodgeToken => combat.playerHitEnemy(enemy, 1, false, new THREE.Vector3(), { dodgeToken, melee: true });
  const old = combat.dodgeToken();
  step(); hit();
  const ready = combat.dodgeToken();
  attack(old); assert.equal(enemy.b.hp, 9900); assert.equal(enemy.grog, 4920);
  $data.skills[1].repeats = 2;
  attack(ready); assert.equal(enemy.b.hp, 9750); assert.equal(enemy.grog, 4760);
  combat.updateDelayedActions(0.12); assert.equal(enemy.b.hp, 9650); assert.equal(enemy.grog, 4680);
  attack(ready); assert.equal(enemy.b.hp, 9550); assert.equal(combat.dodgeToken(), null);
});

test('time stop and fracture hold the counter, rewind invalidates it and never awards a historical dodge', t => {
  const { combat, step, hit, enemy, art } = dodgeFixture(t);
  const magic = combat.cheat = new CheatMagic(combat);
  magic.prepare = magic.recordMotion = magic.capture = () => {};
  step(); hit(); const ready = combat.dodgeToken();
  magic.update(0.01, false); assert.equal(magic.flow, 0.35);
  combat.updateDodge(3, true);
  combat.fracture = { active: true }; combat.updateDodge(3, false); assert.equal(combat.dodgeToken(), null);
  combat.fracture.active = false; assert.equal(combat.dodgeToken(), ready);
  let strikes = 0;
  combat.strikeHits(enemy, art, 2, true);
  t.mock.method(combat, 'enemyStrikePlayer', () => strikes++);
  magic.halt(); magic.update(0.01, false); assert.equal(magic.flow, 0);
  combat.updateDodge(5, false); combat.updateDelayedActions(5); assert.equal(strikes, 0);
  assert.equal(combat.dodgeToken(), null);
  magic.letGo(); assert.equal(combat.dodgeToken(), ready);
  magic.halt(); magic.still.finished = true;
  magic.rewindFrame({ down: 1 }, 0.03); assert.equal(combat.dodgeReward, null);
  combat.beginDodge(); assert.equal(combat.dodgeStep, null);
  magic.letGo(); magic.flow = 0.35;
  combat.updateDelayedActions(0.2); assert.equal(strikes, 1);
  combat.updateDelayedActions(0.2); assert.equal(strikes, 2);
  combat.updateDelayedActions(1); assert.equal(strikes, 2);
  assert.equal(combat.dodgeToken(), null);
});

test('boss feints hold the actual marker and flash at 65%, leaving a visible finish with the same aim', t => {
  const { combat, enemy: e } = dodgeFixture(t);
  Object.assign(e, { state: 'windup', boss: true, style: 'melee', aim: Math.PI / 2, skill: $data.skills[1], timer0: 0.6 });
  combat.fadingMarkers = [];
  combat.beginTelegraph(e); assert.equal(e.plan.feint, undefined);
  e.timer0 = 0.6; combat.beginTelegraph(e); const p = e.plan;
  assert.equal(p.feint.delay, 0.45); assert.equal(p.t0, e.timer0);
  const aim = p.aim;
  for (const hold of [0.01, 0.2, 0.44]) {
    e.timer = e.timer0 - p.feint.hold - hold;
    combat.updateTelegraph(e);
    assert.ok(Math.abs(e.marker.progress - 0.65) < 1e-8);
    assert.equal(e.marker.progress, windupProgress(e));
    assert.equal(e.marker.fillMat.color.getHex(), 0xfff4cb);
    assert.equal(p.aim, aim);
  }
  e.timer = 0; combat.updateTelegraph(e);
  assert.equal(e.marker.progress, 1); assert.equal(e.marker.fillMat.color.getHex(), e.marker.spec.color);
  assert.equal(p.hits, 1);
  for (const change of [{ move: 'spin' }, { comboStep: 1 }, { chosenForced: true }, { countering: true }, { boss: false }]) {
    const plan = { shape: 'sector', hits: 1 };
    bossFeint({ ...e, ...change, feintBeat: 1 }, plan); assert.equal(plan.feint, undefined);
  }
  for (const plan of [{ shape: 'sector', hits: 1, certain: true }, { shape: 'sector', hits: 2 }]) {
    bossFeint({ ...e, feintBeat: 1 }, plan); assert.equal(plan.feint, undefined);
  }
});

test('gameplay-delay jobs wait through pauses and newly scheduled zero-delay work cannot run recursively', () => {
  const queue = new GameplayDelay(), ran = [];
  queue.schedule(100, () => { ran.push('first'); queue.schedule(0, () => ran.push('second')); });
  queue.update(100, true); queue.update(0); assert.deepEqual(ran, []);
  queue.update(0.1); assert.deepEqual(ran, ['first']);
  queue.update(0.001); assert.deepEqual(ran, ['first', 'second']);
});

test('gameplay-delay cancellation is exactly once even when a callback resets an in-flight batch', () => {
  const queue = new GameplayDelay(), cancelled = [], ran = [];
  queue.schedule(0, () => { ran.push('reset'); queue.clear(); });
  queue.schedule(0, () => ran.push('stale'), { cancel: () => cancelled.push('resource') });
  queue.update(1); queue.clear(); queue.update(1);
  assert.deepEqual(ran, ['reset']); assert.deepEqual(cancelled, ['resource']); assert.equal(queue.jobs.length, 0);
});

test('actual direct repeats freeze with R and XR-away, then apply each original hit once after resuming', t => {
  const e = environment(t, { repeats: 3 });
  t.mock.method(Math, 'random', () => 0.5);
  assert.equal(e.combat.useSkillFromMenu(e.art), true); assert.equal(e.enemy.b.hp, 9900); assert.equal(e.actor.mp, 90);
  G.ui.menuOpen = true; e.advance(10, true); G.ui.menuOpen = false; G.xrAway = true; e.advance(10);
  assert.equal(e.enemy.b.hp, 9900); assert.equal(e.actor.mp, 90);
  G.xrAway = false; e.advance(0.119); assert.equal(e.enemy.b.hp, 9900);
  e.advance(0.001); assert.equal(e.enemy.b.hp, 9800); e.advance(0.12); assert.equal(e.enemy.b.hp, 9700);
  e.advance(1); assert.equal(e.enemy.b.hp, 9700); assert.equal(e.actor.mp, 90);
});

for (const change of ['generation', 'map', 'state', 'leader', 'battle', 'transfer']) test(`delayed actions invalidate ${change} ownership and clean up while paused`, t => {
  const e = environment(t); let ran = 0, disposed = 0;
  e.combat.later(50, () => ran++, { battle: e.battle, cancel: () => disposed++ });
  if (change === 'generation') e.combat.gen++;
  if (change === 'map') G.map = { ...G.map };
  if (change === 'state') G.state = { ...G.state };
  if (change === 'leader') e.state.party.actors = [2, 1];
  if (change === 'battle') e.battle.done = true;
  if (change === 'transfer') e.map.transferring = true;
  e.combat.updateDelayedActions(0, true); e.combat.updateDelayedActions(10, false);
  assert.equal(ran, 0); assert.equal(disposed, 1);
});

test('delayed borrowed hits retain source stats while paused and a completed target battle cancels the remaining hits', t => {
  const e = environment(t, { repeats: 3, damage: { type: 1, formula: 'a.atk', variance: 0, critical: false, element_id: 0 } });
  e.actor.skills = []; t.mock.method(Math, 'random', () => 0.5);
  assert.equal(e.combat.useSkillFromMenu(e.art), true); assert.equal(e.enemy.b.hp, 9820); assert.equal(e.actor.atk, 80);
  G.ui.menuOpen = true; e.advance(5, true); assert.equal(e.enemy.b.hp, 9820);
  G.ui.menuOpen = false; e.advance(0.12); assert.equal(e.enemy.b.hp, 9640); assert.equal(e.actor.atk, 80);
  e.battle.done = true; e.advance(1); assert.equal(e.enemy.b.hp, 9640);
});

test('committed wave, direct and companion hits keep their active battle owner and cannot land after it ends', t => {
  const e = environment(t); let playerHits = 0, allyHits = 0;
  t.mock.method(e.combat, 'enemyStrikePlayer', () => playerHits++);
  const ally = { alive: true, takeHit: () => allyHits++ };
  const schedule = () => {
    e.combat.passOver({ e: e.enemy, skill: e.art, hits: 2 }, true);
    e.combat.strikeHits(e.enemy, e.art, 2, true);
    e.combat.hitAlly(ally, e.enemy, e.art, 2);
  };
  schedule(); e.advance(0.01); assert.deepEqual([playerHits, allyHits], [2, 1]);
  G.ui.menuOpen = true; e.advance(10, true); assert.deepEqual([playerHits, allyHits], [2, 1]);
  e.battle.done = true; e.combat.updateDelayedActions(0, true);
  G.ui.menuOpen = false; e.advance(1); assert.deepEqual([playerHits, allyHits], [2, 1]);
  assert.equal(e.combat.delayedActions.jobs.length, 0);
});

test('guest delayed repeats accept the current host-owned puppet battle outside the local battle list', t => {
  const e = environment(t, { repeats: 3 });
  G.coop = { phantom: true };
  const battle = e.combat.puppetBattle = { done: false, puppet: true, enemies: [e.enemy] };
  e.enemy.puppet = true; e.enemy.battle = battle; e.combat.battles = [];
  e.combat.puppets.set(7, e.enemy);
  t.mock.method(Math, 'random', () => 0.5);
  assert.equal(e.combat.useSkillFromMenu(e.art), true); assert.equal(e.enemy.b.hp, 9900);
  e.advance(0.12); assert.equal(e.enemy.b.hp, 9800);
  e.advance(0.12); assert.equal(e.enemy.b.hp, 9700);
  assert.equal(e.actor.mp, 90); assert.equal(e.combat.delayedActions.jobs.length, 0);
});

for (const change of ['replacement', 'ended', 'generation']) test(`guest delayed actions cancel ${change} ownership and release resources once`, t => {
  const e = environment(t); let ran = 0, disposed = 0;
  G.coop = { phantom: true };
  const battle = e.combat.puppetBattle = { done: false, puppet: true, enemies: [e.enemy] };
  e.combat.battles = [];
  e.combat.later(50, () => ran++, { battle, cancel: () => disposed++ });
  if (change === 'replacement') e.combat.puppetBattle = { done: false, puppet: true, enemies: [] };
  if (change === 'ended') battle.done = true;
  if (change === 'generation') e.combat.gen++;
  e.combat.updateDelayedActions(0, true); e.combat.updateDelayedActions(1, false);
  assert.equal(ran, 0); assert.equal(disposed, 1);
});

test('player, companion and enemy cooldowns all freeze on paused reads and new paused deadlines do not inherit old time', t => {
  const e = environment(t, { note: '<クールタイム:3>' });
  const allies = e.combat.allies = Object.assign(Object.create(AllySystem.prototype), { combat: e.combat, cools: new Map(), list: [] });
  const seconds = e.combat.coolSeconds(e.art); e.combat.setSkillCooldown(e.art, seconds); allies.cool(e.actor, e.art); e.combat.commitSkill(e.enemy, e.art);
  G.ui.menuOpen = true; G.time += 100;
  assert.equal(allies.cooling(e.actor, e.art), true); assert.equal(e.combat.enemyCanUse(e.enemy, e.art), false);
  assert.equal(e.combat.skillCooling(e.art), seconds);
  assert.equal(allies.cools.get(e.actor.id)[e.art.id] - G.time, seconds); assert.equal(e.enemy.cool[e.art.id] - G.time, seconds);
  G.time += 50; allies.cool(e.actor, e.art); assert.equal(allies.cools.get(e.actor.id)[e.art.id] - G.time, seconds);
  G.ui.menuOpen = false; e.advance(seconds + 0.01);
  assert.equal(allies.cooling(e.actor, e.art), false); assert.equal(e.combat.enemyCanUse(e.enemy, e.art), true);
});

test('companion rebuffs refresh actor-owned time and JSON/new-system/reset preserve only that actor remaining duration', t => {
  const e = environment(t), companion = e.state.actor(2); companion.hp = 500;
  let current = companion;
  const unit = { stands: true, members: () => [current], drawBar() {}, dispose() {} };
  const allies = e.combat.allies = Object.assign(Object.create(AllySystem.prototype), { combat: e.combat, list: [unit], cools: new Map(), unitOf: () => unit });
  const support = skill(102, { scope: 8, damage: { type: 0 }, effects: [{ code: 21, data_id: 30, value1: 1 }] });
  const cast = () => e.combat.applyUsableToActor(support, 'self', { target: current, user: e.actor, global: false });
  cast(); allies.tickStates(0); assert.equal(current.stateTimerRemaining[30], 18); allies.tickStates(17);
  cast(); allies.tickStates(0); assert.equal(current.stateTimerRemaining[30], 18); allies.tickStates(3);
  const loaded = GameState.fromJSON(e.state.toJSON()); current = loaded.actor(2); assert.equal(current.stateTimerRemaining[30], 15);
  allies.reset(); allies.list = [unit]; allies.tickStates(1); assert.equal(current.stateTimerRemaining[30], 14);
  assert.equal(allies.stateTimers.get(2), current.stateTimerRemaining); assert.equal(companion.stateTimerRemaining[30], 15);
});

test('normal-ready actions preserve earned extras while a bypass or explicit released queue spends one without rerolling', t => {
  const e = environment(t); $data.actors[1].features = [feature(61, 0, 1)]; let rolls = 0;
  e.combat.bonusManager().random = () => { rolls++; return 0; };
  const prime = e.combat.beginPlayerAction(true, { active: 0.3, recovery: 0.9 }); e.combat.completePlayerAction(prime);
  assert.equal(e.combat.bonusStatus().count, 1); e.advance(1);
  const normal = e.combat.beginPlayerAction(true, { active: 0.3, recovery: 0.9 });
  assert.equal(normal.ticket.bonus, false); assert.equal(e.combat.bonusStatus().count, 1);
  e.advance(0.301); const bypass = e.combat.beginPlayerAction(true, { active: 0.3, recovery: 0.9 });
  assert.equal(bypass.ticket.bonus, true); e.combat.completePlayerAction(bypass); assert.equal(e.combat.bonusStatus(), null);
  e.advance(1); e.combat.completePlayerAction(normal); assert.equal(e.combat.bonusStatus().count, 1);
  const explicit = e.combat.beginPlayerAction(true, { preferBonus: true, active: 0.3, recovery: 0.9 });
  assert.equal(explicit.ticket.bonus, true); e.combat.completePlayerAction(explicit); assert.equal(e.combat.bonusStatus(), null);
  assert.equal(rolls, 0, 'guaranteed sources need no random draw and bonus actions never reroll');
  e.advance(1); assert.equal(e.combat.beginPlayerAction(true, { preferBonus: true }), false, 'a lost queue cannot fall back to a normal action');
});

// Run the real chase, skill selection, payment and attack clock without the
// GPU marker. Stop on the first windup, before damage or a second decision.
function pursuitFixture(t, extra) {
  const scene = environment(t, extra);
  const { combat, enemy, battle } = scene;
  // Keep the fixtures clear of game-specific skill IDs (101 is a shot).
  scene.art = $data.skills[9001] = skill(9001, extra);
  scene.record.actions[0].skill_id = 9001;
  t.mock.method(Math, 'random', () => 0.5);
  combat.beginTelegraph = () => {};
  battle.time = 0;
  Object.assign(enemy, { memberIndex: 0, alertTime: 0.4, cooldown: 1, pathTimer: 0, nextMove: Infinity });
  enemy.worldPos = out => out.set((enemy.fx + 0.5) * T, 0, (enemy.fy + 0.5) * T);
  const pc = { fx: 4, fy: 12 };
  scene.map.grid.h = 100;
  const tick = (dt, retreat = 0) => {
    G.time += dt; battle.time += dt; pc.fy += retreat * dt / T;
    return combat.enemyAI(enemy, dt, pc, 0);
  };
  return { ...scene, pc, tick };
}

for (const [role, walking, seconds] of [
  ['melee', false, 2.55], ['melee', true, 7.62], ['boss', false, 1.80],
  ['wounded boss', true, 3.63], ['archer', false, 1], ['archer', true, 1.62],
]) test(`${role} first warning from 15 m against a ${walking ? 'retreating' : 'standing'} target`, t => {
  const { tick, enemy, battle, combat, art } = pursuitFixture(t, role === 'archer' ? { hit_type: 2 } : {});
  enemy.boss = role.includes('boss');
  if (role === 'wounded boss') enemy.b.hp = enemy.b.mhp * 0.4;
  const mp = enemy.b.mp;
  while (battle.time < 12 && enemy.state === 'chase') tick(1 / 60, walking ? 3.2 : 0);
  assert.equal(enemy.state, 'windup');
  assert.ok(Math.abs(battle.time - seconds) < 0.03, String(battle.time));
  assert.equal(enemy.skill, art);
  assert.equal(enemy.timer0, combat.windupTime(enemy, art, enemy.style));
  assert.equal(enemy.b.mp, mp - art.mp_cost);
});

test('a group takes opposite routes and leaves room between first attack warnings', t => {
  const { enemy, combat, battle, pc } = pursuitFixture(t);
  const left = { ...enemy, memberIndex: 1 }, right = { ...enemy, memberIndex: 2 };
  battle.enemies.push(left, right);
  for (const e of battle.enemies) combat.enemyAI(e, 0.1, pc, 0);
  assert.ok(left.fx < enemy.fx && right.fx > enemy.fx);
  for (const e of battle.enemies) Object.assign(e, { fx: 4, fy: 11, alertTime: 0, cooldown: 0 });
  assert.equal(combat.enemyAI(enemy, 0.01, pc, 0), 1);
  battle.time = 0.34;
  assert.equal(combat.enemyAI(left, 0.01, pc, 1), 1);
  assert.equal(left.state, 'chase');
  battle.time = 0.36;
  assert.equal(combat.enemyAI(left, 0.01, pc, 1), 2);
  battle.time = 1;
  assert.equal(combat.enemyAI(right, 0.01, pc, 2), 2);
  assert.equal(right.state, 'chase');
});

test('tempo shortens only the pause after recovery and leaves guard, Break and follow-ups intact', t => {
  const { enemy, combat, tick } = pursuitFixture(t);
  for (const [boss, health, pause] of [[false, 1, 0.50], [true, 1, 0.38], [true, 0.5, 0.26]]) {
    enemy.b.hp = enemy.b.mhp * health;
    Object.assign(enemy, { state: 'recover', timer: 0.75, boss });
    tick(0.74);
    assert.equal(enemy.state, 'recover');
    tick(0.02);
    assert.equal(enemy.state, 'chase');
    assert.equal(enemy.cooldown, pause / combat.actionPace(enemy));
  }
  for (const state of ['guard', 'stagger']) {
    Object.assign(enemy, { state, timer: 1 });
    tick(0.99); assert.equal(enemy.state, state);
    tick(0.02); assert.equal(enemy.cooldown, 1 / combat.actionPace(enemy));
  }
  Object.assign(enemy, { state: 'recover', quick: true, timer: 0.3 });
  tick(0.31); assert.equal(enemy.cooldown, 0.1);
});

test('an empty, sealed or obstructed ranged attack cannot replace a melee approach', t => {
  const { tick, enemy, record, map, pc } = pursuitFixture(t);
  $data.skills[9002] = skill(9002, { hit_type: 2 });
  record.actions.push({ skill_id: 9002, rating: 5, condition_type: 0 });
  pc.fy = 9; enemy.cooldown = enemy.alertTime = 0;
  enemy.b.mp = 0; tick(0.01); assert.equal(enemy.state, 'chase');
  enemy.b.mp = 100; record.features = [feature(44, 9002)];
  tick(0.26); assert.equal(enemy.state, 'chase');
  record.features = []; map.grid.passable = () => false; clearEdgeCache();
  tick(0.26); assert.equal(enemy.state, 'chase');
  assert.equal(enemy.b.mp, 100);
  map.grid.passable = () => true; clearEdgeCache();
  tick(0.26); assert.equal(enemy.state, 'windup');
  assert.equal(enemy.skill.id, 9002);
});

test('a boss can favor a legal gap closer and accelerates its next special below half HP', t => {
  const { enemy, combat, record, tick, pc } = pursuitFixture(t);
  const leap = $data.skills[9002] = skill(9002);
  record.actions.push({ skill_id: 9002, rating: 4, condition_type: 0 });
  enemy.boss = true; enemy.nextMove = enemy.cooldown = enemy.alertTime = 0;
  pc.fy = 10;
  combat.bossFamilyFor = (e, s) => s === leap ? 'leap' : null;
  tick(0.01);
  assert.equal(enemy.skill, leap); assert.equal(enemy.move, 'leap');
  assert.equal(enemy.b.mp, 190);
  combat.scheduleBossMove(enemy, 1);
  const normal = enemy.nextMove - G.time;
  enemy.b.hp = enemy.b.mhp / 2; combat.scheduleBossMove(enemy, 1);
  assert.ok(enemy.nextMove - G.time < normal);
  assert.equal(enemy.timer0, combat.windupTime(enemy, leap, 'melee'));
  record.features = [feature(44, 9002)];
  Object.assign(enemy, { state: 'chase', nextMove: 0, move: null });
  tick(0.01); assert.equal(enemy.state, 'chase'); assert.equal(enemy.b.mp, 190);
});

test('solo pursuit respects sprint, crowd control, scripted fights and co-op', t => {
  const { enemy, combat, tick } = pursuitFixture(t);
  for (let i = 0; i < 120; i++) tick(1 / 60, 5.44);
  assert.equal(enemy.state, 'chase');
  assert.ok(enemy.fy - 2 < 2 * 5.44 / T);
  const y = enemy.fy;
  $data.states[30].restriction = 4; enemy.b.addState(30); tick(0.1);
  assert.equal(enemy.fy, y);
  enemy.b.removeState(30);
  for (const key of ['stationary', 'inPlay', 'puppet', 'pair']) {
    enemy[key] = true; assert.equal(combat.mobileSolo(enemy), false); enemy[key] = false;
  }
  G.coop = { active: true }; tick(0.1);
  assert.ok(Math.abs(enemy.fy - y - (1.25 + 50 / 70) * 0.1 / T) < 1e-8);
});

test('enemy base and state extra-action sources both contribute once to the existing real-time pace adapter', t => {
  const e = environment(t); e.record.features = [feature(61, 0, 1), feature(61, 0, 1)];
  assert.equal(e.combat.actionPace(e.enemy), 3);
  $data.states[30].features = [feature(61, 0, 0.5)]; e.enemy.b.addState(30); assert.equal(e.combat.actionPace(e.enemy), 3.5);
  e.enemy.b.removeState(30); assert.equal(e.combat.actionPace(e.enemy), 3);
});

test('enemy skill/type seals and resource failures cannot invent an unlisted Attack action', t => {
  const e = environment(t); assert.equal(e.combat.chooseAction(e.enemy), e.art);
  $data.states[30].features = [feature(42, 1)]; e.enemy.b.addState(30);
  assert.equal(e.combat.chooseAction(e.enemy), null); assert.equal(e.combat.enemyCanUse(e.enemy, e.art), false);
  e.enemy.b.removeState(30); $data.states[30].features = [feature(44, 101)]; e.enemy.b.addState(30);
  assert.equal(e.combat.chooseAction(e.enemy), null);
  e.enemy.b.removeState(30); e.enemy.b.mp = 0; assert.equal(e.combat.pickAction(e.enemy), null);
  const mp = e.enemy.b.mp, playerHp = e.actor.hp;
  e.combat.enemyAI(e.enemy, 0.016, { fx: 4, fy: 3 }, 0);
  assert.equal(e.enemy.skill, null); assert.equal(e.enemy.state, 'recover'); assert.equal(e.enemy.turn, 2);
  assert.equal(e.actor.hp, playerHp); assert.equal(e.enemy.b.mp, mp);
});

test('native enemy Rampage selects its normal attack replacement and an explicit forced action retains its original exception', t => {
  const e = environment(t); $data.states[30].restriction = 1; $data.states[30].note = '<攻撃ID変更:103>';
  $data.skills[103] = skill(103, { mp_cost: 0 }); e.enemy.b.addState(30);
  assert.equal(e.combat.chooseAction(e.enemy), $data.skills[103]);
  e.enemy.forcedSkill = e.art; assert.equal(e.combat.chooseAction(e.enemy), e.art);
});
