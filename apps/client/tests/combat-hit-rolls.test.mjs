import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { BattlerBase } from '../src/game/state.js';
import { CHEATS, blowOf, cheatOf } from '../src/world/cheat-forms.js';
import { setUserRules, userRules } from '../src/game/userrules.js';

globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');
const { Breakables } = await import('../src/combat/breakables.js');
const trait = (code, data_id, value) => ({ code, data_id, value });
class Stats extends BattlerBase {
  constructor(hit = 1) { super(); this.gear = { note: '', features: [trait(22, 0, hit)] }; this.hp = 1000; this.mp = 100; }
  paramBase(i) { return [1000, 100, 100, 10, 100, 10, 10, 10][i]; }
  featureObjects() { return [this.gear, ...super.featureObjects()]; }
}
function environment(t) {
  const saved = { ...G }, data = { ...$data };
  t.after(() => { Object.assign(G, saved); Object.assign($data, data); });
  const actor = new Stats(0.95), target = new Stats(), notices = [], actions = [];
  const skill = { id: 1, success_rate: 100, hit_type: 1, note: '', repeats: 1, scope: 1, animation_id: 0,
    damage: { type: 1, formula: '100', element_id: 0, critical: true, variance: 0 }, effects: [] };
  Object.assign($data, { states: [null, { id: 1, features: [] }, { id: 2, features: [], min_turns: 1 }], skills: [null, skill], system: { sounds: [] } });
  Object.assign(G, { state: { party: { leader: () => actor }, system: {} }, scripts: {}, audio: null, coop: null,
    time: 5, settings: {}, input: { haptic() {} }, screen: { playAnimationOn() {} } });
  const enemy = { b: target, alive: true, state: 'chase', battle: {}, h: 1.5, knock: { x: 0, y: 0 },
    worldPos: out => out.set(0, 0, -1), drawBar() {} };
  const combat = Object.assign(Object.create(CombatSystem.prototype), { heldBoss: () => false,
    takeArmedSkill: () => null, skillByState: (_actor, obj) => obj, buffMult: () => 1,
    afterPlayerAction: (...args) => actions.push(args), hitPoint: () => new THREE.Vector3(),
    spawnGlow() {}, groggyHit() {}, damageRemovesStates() {}, popup: (_position, text, color) => notices.push({ text, color }),
    checkEnemyDeath(e) { if (e.b.hp <= 0) { e.alive = false; e.state = 'dying'; } },
  });
  return { actor, target, skill, enemy, combat, notices, actions };
}

function bloodScene(t) {
  const scene = environment(t), { enemy, combat } = scene;
  t.mock.method(Math, 'random', () => 0.5);
  combat.root = new THREE.Group();
  combat.breach = { chaos: { on: true } };
  const b = combat.breakables = new Breakables(combat);
  const map = new THREE.Texture();
  enemy.w = 1;
  enemy.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, enemy.h), new THREE.MeshLambertMaterial({ map }));
  t.after(() => { b.clear(); map.dispose(); enemy.mesh.geometry.dispose(); enemy.mesh.material.dispose(); });
  return { ...scene, b };
}

test('hit blood scales with actual HP lost, stays on the drawing and leaves it intact', t => {
  const { enemy, skill, combat, target, b } = bloodScene(t);
  const from = new THREE.Vector3(0, 0.6, 0);
  const hit = n => {
    skill.damage.formula = String(n);
    combat.playerHitEnemy(enemy, 1, false, from);
    const drops = b.blood.drops;
    assert.ok(drops.every(d => d.p.z > -1 && Math.abs(d.p.y - from.y) < 0.2));
    const result = [drops.length, drops[0].r];
    b.blood.clear();
    return result;
  };
  const small = hit(10), medium = hit(100), heavy = hit(500);
  assert.deepEqual([small[0], medium[0], heavy[0]], [5, 8, 15]);
  assert.ok(small[1] < medium[1] && medium[1] < heavy[1]);
  assert.equal(target.hp, 390);
  assert.equal(enemy.mesh.material.opacity, 1);
  assert.equal(b.chunks, null);
  assert.equal(combat.root.children.length, 1);
});

test('misses, MP loss, healing, no damage and invisible targets produce no blood', t => {
  const { enemy, skill, combat, target, b } = bloodScene(t);
  const hit = () => combat.applyUsableToEnemy(enemy, skill, null, { canCounter: false });
  skill.success_rate = 0; hit();
  skill.success_rate = 100; skill.damage.type = 2; hit();
  assert.equal(target.mp, 0);
  skill.damage.type = 1; skill.damage.formula = '0'; hit();
  skill.effects = [{ code: 11, value1: 0, value2: 10 }];
  target.hp = 900; hit();
  assert.equal(target.hp, 910);
  enemy.mesh.material.visible = false;
  skill.effects[0].value2 = -10; hit();
  assert.equal(target.hp, 900);
  assert.ok(!b.blood);
  enemy.mesh.material.visible = true;
  hit();
  assert.equal(b.blood.mesh.count, 5);
});

test('Grit bleeds for HP actually lost, revival skips the spray and a lethal Cleave emits only its kill burst', t => {
  const { enemy, skill, combat, target, b } = bloodScene(t);
  delete combat.checkEnemyDeath;
  target.solo = () => target;
  target.hp = 101;
  target.addState(2);
  G.scripts.guts = { stateId: 2, limit: 5000, hp: 1 };
  skill.damage.formula = '2000';
  const cuts = [{ x: 0, y: 0.5, z: -1, n: [0, 1, 0] }];
  const hit = () => combat.applyUsableToEnemy(enemy, skill, null, { canCounter: false, cuts });
  hit();
  assert.equal(target.hp, 1);
  assert.equal(b.blood.mesh.count, 8);
  assert.ok(b.blood.drops.every(d => Math.abs(d.p.y - 0.5) < 0.1));
  b.blood.clear();
  G.scripts.guts = null;
  combat.autoReviveEnemy = () => { target.hp = 50; return true; };
  hit();
  assert.equal(b.blood.mesh.count, 0);
  combat.autoReviveEnemy = () => false;
  hit();
  assert.equal(b.blood.mesh.count, 32);
  assert.equal(b.chunks.all.length, 2);
});

test('Gun Break, reflected hits and deferred hits use the shared spray only when damage lands', t => {
  const { enemy, skill, combat, target, b } = bloodScene(t);
  combat.breakRoll = () => 0;
  combat.gunBreakHit(enemy, skill, new THREE.Vector3());
  assert.equal(b.blood.mesh.count, 8);
  combat.applySkillOn(enemy, skill, target, { opposed: true });
  assert.equal(b.blood.mesh.count, 16);
  let pending;
  combat.fracture = { active: true, defer(fn) { pending = fn; } };
  combat.applyUsableToEnemy(enemy, skill, null, { canCounter: false });
  assert.equal(b.blood.mesh.count, 16);
  combat.fracture.active = false;
  pending();
  assert.equal(b.blood.mesh.count, 24);
  assert.equal(target.hp, 700);
});

test('solo paid skills reward the cast once before resistance and leave weapon replacements alone', t => {
  const { actor, target, skill, enemy, combat } = environment(t);
  t.mock.method(Math, 'random', () => 0.5);
  combat.breach = { chaos: { on: true } };
  const spell = { ...skill, id: 14, __class: 'RPG::Skill', mp_cost: 6, hit_type: 2,
    damage: { ...skill.damage, formula: 'a.mat * 5 - b.mdf * 2', element_id: 3, critical: false } };
  const hit = (s = spell, options = {}) => {
    target.hp = 1000;
    return combat.applyUsableToEnemy(enemy, s, null, { seen: true, canCounter: false, ...options });
  };
  assert.equal(hit(spell, { normalAttack: true }), 480);
  assert.equal(hit(spell, { by: actor }), 480);
  assert.equal(hit({ ...spell, mp_cost: 0 }), 480);
  assert.equal(hit({ ...spell, __class: 'RPG::Item' }), 480);
  assert.equal(hit({ ...spell, repeats: 4 }), 480);
  assert.equal(hit({ ...spell, scope: 6 }), 480);
  const burst = { ...spell, repeats: 4, note: '<クールタイム:4>' };
  assert.equal(hit(burst), 689);
  assert.equal(hit({ ...burst, note: '<クールタイム:12>' }), 689);
  assert.equal(hit({ ...spell, damage: { ...spell.damage, formula: 'a.mat - b.mdf * 10' } }), 0);
  assert.equal(hit({ ...spell, damage: { ...spell.damage, formula: 'a.mat + b.hp / 10' } }), 200);
  assert.equal(combat.computeDamage(actor, target, spell), 480);
  target.elementRate = () => 0.5;
  assert.equal(hit(), 794);
  target.elementRate = () => 0;
  assert.equal(hit(), 0);
  target.elementRate = () => 1;
  combat.breach.chaos.on = false;
  assert.equal(hit(), 480);
});

test('Chaos respects normal hits, scales fixed skills and passes Cleave planes only on confirmed death', t => {
  const { actor, target, skill, enemy, combat } = environment(t);
  t.mock.method(Math, 'random', () => 0.5);
  combat.breach = { chaos: { on: true } };
  skill.__class = 'RPG::Skill';
  actor.level = 1;
  const first = combat.computeDamage(actor, target, skill);
  actor.level = 50;
  assert.ok(combat.computeDamage(actor, target, skill) > first);
  skill.damage.formula = 'a.atk';
  assert.equal(combat.applyUsableToEnemy(enemy, skill, null), actor.atk);
  assert.equal(target.hp, 900);
  delete combat.checkEnemyDeath;
  target.solo = () => target;
  const seen = [], cuts = [{ n: [0, 1, 0] }], c = cheatOf('cleave');
  combat.breakables = { shatterEnemy(e, planes) { seen.push([e, planes]); return true; } };
  const cut = () => combat.applyUsableToEnemy(enemy, blowOf(c, c.share), null, { canCounter: false, cuts });
  target.hp = 3000; // Leave enough HP to exercise a nonlethal Cleave before testing revival.
  assert.ok(cut() > 0 && target.hp > 0);
  target.hp = 1;
  combat.autoReviveEnemy = () => { target.hp = 1; return true; };
  cut();
  assert.equal(seen.length, 0);
  combat.autoReviveEnemy = () => false;
  cut();
  assert.deepEqual(seen, [[enemy, cuts]]);
  assert.equal(enemy.state, 'dying');
  assert.ok(enemy.shattered);
});

test('weapon HIT penalties change real damage and prevent attached effects when a physical contact misses', t => {
  const { actor, target, skill, enemy, combat, notices, actions } = environment(t);
  t.mock.method(Math, 'random', () => 0.8);
  combat.playerHitEnemy(enemy, 1, false, new THREE.Vector3());
  assert.equal(target.hp, 900); assert.equal(notices.at(-1).text, '100');
  actor.gear.features.push(trait(22, 0, -0.3));
  skill.effects.push({ code: 21, data_id: 2, value1: 1 });
  combat.playerHitEnemy(enemy, 1, false, new THREE.Vector3());
  assert.ok(Math.abs(actor.hit - 0.65) < 1e-10);
  assert.equal(target.hp, 900, 'a weapon accuracy penalty cannot remain a display-only value');
  assert.equal(target.isState(2), false); assert.equal(notices.length, 1);
  assert.equal(actions.length, 2, 'a miss still completes the attempted action rather than granting another free attempt');
});

test('skill success rates apply to physical, magic and sure-hit types, while HIT modifies physical only', t => {
  const { actor, target, skill, enemy, combat } = environment(t);
  actor.gear.features = [trait(22, 0, 0.25)]; t.mock.method(Math, 'random', () => 0.4);
  for (const type of [0, 1, 2]) {
    skill.hit_type = type; skill.success_rate = 30;
    assert.equal(combat.applyUsableToEnemy(enemy, skill, null), -1);
    assert.equal(target.hp, 1000);
  }
  skill.success_rate = 100; skill.hit_type = 1;
  assert.equal(combat.applyUsableToEnemy(enemy, skill, null), -1);
  skill.hit_type = 2; assert.equal(combat.applyUsableToEnemy(enemy, skill, null), 100);
  skill.hit_type = 0; assert.equal(combat.applyUsableToEnemy(enemy, skill, null), 100);
  assert.equal(target.hp, 800);
});

test('the original absolute-hit tag bypasses accuracy and evasion without multiplying damage', t => {
  const { actor, target, skill, enemy, combat } = environment(t);
  actor.gear.features = [trait(22, 0, 0)]; target.gear.features.push(trait(22, 1, 1));
  skill.note = '<絶対命中>'; skill.success_rate = 0; t.mock.method(Math, 'random', () => 0.99);
  assert.equal(combat.applyUsableToEnemy(enemy, skill, null), 100);
  assert.equal(target.hp, 900);
});

test('solo skill crits use live CRI and CEV once, including charged arts and delayed attacks', t => {
  const { actor, target, skill, enemy, combat } = environment(t);
  const saved = userRules();
  t.after(() => setUserRules(saved));
  combat.popupAtPlayer = () => {};
  combat.breach = { chaos: { on: true } };
  const spell = { ...skill, __class: 'RPG::Skill', id: 14, hit_type: 2,
    damage: { ...skill.damage, formula: 'a.mat', critical: false } };
  const hit = (s = spell, options = {}) => combat.applyUsableToEnemy(enemy, s, null, { canCounter: false, canReflect: false, ...options });
  let roll = 0.079;
  t.mock.method(Math, 'random', () => roll);
  assert.equal(hit(), 200);
  roll = 0.08;
  assert.equal(hit(), 100);
  actor.gear.features.push(trait(22, 2, 0.12));
  target.gear.features.push(trait(22, 3, 0.5));
  roll = 0.099;
  assert.equal(hit(), 200);
  roll = 0.11;
  assert.equal(hit(spell, { critBonus: 0.08 }), 100, 'no double bonus');
  assert.equal(hit(spell, { critBonus: 0.35 }), 200, 'keep a fast VR stroke');
  target.hp = 1000;
  let resume;
  combat.fracture = { active: true, defer(fn) { resume = fn; } };
  hit();
  assert.equal(target.hp, 1000);
  combat.fracture.active = false;
  roll = 0.01;
  target.gear.features.push(trait(22, 3, 0.5));
  resume();
  assert.equal(target.hp, 900, 'critical evasion is checked on impact');
  target.gear.features = [];
  assert.equal(hit(spell, { normalAttack: true }), 100);
  assert.equal(hit(spell, { by: actor }), 100);
  assert.equal(hit({ ...spell, __class: 'RPG::Item' }), 100);
  assert.equal(hit({ ...spell, damage: { ...spell.damage, type: 5 } }), 200);
  setUserRules({ skills: { 14: { damage: { critical: false } } } });
  assert.equal(hit(), 100);
  setUserRules({});
  combat.breach.chaos.on = false;
  assert.equal(hit(), 100);
  assert.equal(spell.damage.critical, false);
});

test('every damaging book spell can crit, while utility casts and falling rubble cannot', t => {
  const { actor, target, combat, enemy } = environment(t);
  combat.breach = { chaos: { on: true } };
  t.mock.method(Math, 'random', () => 0.01);
  let count = 0;
  for (const c of CHEATS) {
    const hit = blowOf(c, c.share);
    const yes = combat.rollCritical(actor, target, hit, { playerSkill: true });
    assert.equal(yes, c.share > 0, c.id);
    if (yes) count++;
  }
  assert.equal(count, 47);
  const bolt = blowOf(cheatOf('wind'), 0.24);
  const hit = environmental => combat.applyUsableToEnemy(enemy, bolt, null, { canReflect: false, canCounter: false, environmental });
  assert.equal(hit(false), combat.computeDamage(actor, target, bolt, 2));
  assert.equal(hit(true), combat.computeDamage(actor, target, bolt));
});

test('critical spell contacts on resume apply stagger and scenery once without a second damage roll', t => {
  const { enemy, combat, target } = environment(t);
  const impacts = [];
  combat.breach = { chaos: { on: true, blast(...args) { impacts.push(args); } } };
  delete combat.groggyHit;
  combat.groggyMax = () => 1000;
  combat.inDuel = () => false;
  enemy.grog = 1000;
  t.mock.method(Math, 'random', () => 0.01);
  const bolt = blowOf(cheatOf('fire'), 0.25);
  const hit = () => combat.applyUsableToEnemy(enemy, bolt, null, { canCounter: false, canReflect: false });
  let resume;
  combat.fracture = { active: true, defer(fn) { resume = fn; } };
  hit();
  assert.equal(target.hp, 1000);
  assert.equal(enemy.grog, 1000);
  assert.equal(impacts.length, 0);
  combat.fracture.active = false;
  resume();
  assert.equal(target.hp, 810);
  assert.equal(enemy.grog, 950);
  assert.equal(impacts.length, 1);
  assert.deepEqual(impacts[0].slice(1), [1.8, 2, 2, undefined]);
  target.elementRate = () => 0;
  hit();
  assert.equal(impacts.length, 1);
  assert.equal(enemy.grog, 950);
});

test('critical evasion changes the damage of an actual weapon attack and does not cancel the underlying hit', t => {
  const { target, skill, enemy, combat, notices } = environment(t);
  t.mock.method(Math, 'random', () => 0.5);
  combat.playerHitEnemy(enemy, 1, true, new THREE.Vector3());
  assert.equal(target.hp, 800, 'the original normal-game critical multiplier remains two');
  target.gear.features.push(trait(22, 3, 1));
  combat.playerHitEnemy(enemy, 1, true, new THREE.Vector3());
  assert.equal(target.hp, 700, 'full critical evasion leaves a normal hit');
  target.gear.features = [trait(22, 0, 1), trait(22, 3, 0.25)];
  combat.playerHitEnemy(enemy, 1, true, new THREE.Vector3()); assert.equal(target.hp, 500);
  skill.damage.critical = false;
  combat.playerHitEnemy(enemy, 1, true, new THREE.Vector3()); assert.equal(target.hp, 400);
  assert.deepEqual(notices.map(row => row.text), ['200', '100', '200', '100']);
});

test('invalid hit rates fail safely and an unrolled critical cannot be created by negative or absent CEV', t => {
  const { actor, target, skill, enemy, combat } = environment(t);
  t.mock.method(Math, 'random', () => 0.5);
  for (const value of [NaN, -100]) {
    skill.success_rate = value; assert.equal(combat.hitLands(actor, skill), false);
  }
  skill.success_rate = 100; target.gear.features.push(trait(22, 3, -1));
  combat.playerHitEnemy(enemy, 1, false, new THREE.Vector3()); assert.equal(target.hp, 900);
});
