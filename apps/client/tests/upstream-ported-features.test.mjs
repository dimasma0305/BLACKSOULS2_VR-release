import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { fakeDocument } from './helpers/canvas.mjs';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { GameState } from '../src/game/state.js';

globalThis.location ||= { search: '?lang=en' };
globalThis.addEventListener ||= () => {};
globalThis.document ||= fakeDocument();
const { CombatSystem } = await import('../src/combat/combat.js');
const { SHOT_STYLES, shotStyleOf } = await import('../src/combat/shotlooks.js');
const { macros, newMacro, deleteMacro, macroSummary, MAX_MACROS } = await import('../src/game/macros.js');
const { cleanRules, setUserRules, userRules, userHoldsPlace, rulesText } = await import('../src/game/userrules.js');
const { applyItemRules, ownField } = await import('../src/game/itemrules.js');
const { nameKey } = await import('../src/network/coopnet.js');
const { Player } = await import('../src/entities/player.js');
const { worldFx, worldSide, FX } = await import('../src/world/worldfx.js');
const { WorldTone } = await import('../src/world/world-tone.js');
const { T } = await import('../src/world/mapmesh.js');

function restore(t) {
  const saved = { ...G }, data = { ...$data };
  t.after(() => { for (const k of Object.keys(G)) if (!(k in saved)) delete G[k]; Object.assign(G, saved); Object.assign($data, data); setUserRules(null); });
}

// ---- macros
function macroGame(t) {
  restore(t);
  Object.assign($data, { system: { currency_unit: 'Souls' }, items: [null, { id: 1, name: 'Synthetic bottle', icon_index: 3 }], weapons: [], armors: [],
    skills: [null, null, { id: 2, name: 'Synthetic spell', icon_index: 5 }] });
  const used = [], sounds = [];
  Object.assign(G, { state: { macros: [], quickSlots: [] }, time: 0, coop: null, map: { transferring: false },
    ui: { menuOpen: false, msg: null, toast() {} }, input: { haptic() {} }, audio: { playSystemSe: id => sounds.push(id) } });
  const combat = Object.assign(Object.create(CombatSystem.prototype), {
    useQuickEntry(entry) { used.push(`${entry.kind}${entry.id}`); if (entry.kind === 'skill') this.ready = {}; return true; },
  });
  return { combat, used, sounds };
}

test('a macro waits for each step to be done before it goes on to the next', t => {
  const { combat, used } = macroGame(t), macro = newMacro();
  macro.steps.push({ kind: 'item', id: 1 }, { kind: 'skill', id: 2 }, { kind: 'item', id: 1 });
  assert.equal(macroSummary(macro), 'Synthetic bottle › Synthetic spell › Synthetic bottle');
  assert.equal(combat.runMacro(macro.id), true); assert.deepEqual(used, ['item1']);
  combat.updateMacro(false); assert.deepEqual(used, ['item1'], 'two steps are never used in one moment');
  G.time = 1; combat.updateMacro(true); assert.deepEqual(used, ['item1'], 'a paused game holds it');
  combat.updateMacro(false); assert.deepEqual(used, ['item1', 'skill2']);
  G.time = 60; combat.updateMacro(false); assert.deepEqual(used, ['item1', 'skill2'], 'a spell in the hand is waited for');
  combat.ready = null; combat.updateMacro(false); assert.deepEqual(used, ['item1', 'skill2', 'item1']);
  G.time = 61; combat.updateMacro(false); assert.equal(combat.macroRun, null);
});

test('death, a menu, a message or a transfer stops a macro, and an empty one does nothing', t => {
  const { combat, used, sounds } = macroGame(t), macro = newMacro();
  assert.equal(combat.runMacro(macro.id), false); assert.deepEqual([used, sounds], [[], [3]]);
  macro.steps.push({ kind: 'item', id: 1 }, { kind: 'item', id: 1 });
  for (const [object, key] of [[combat, 'playerDead'], [G.ui, 'menuOpen'], [G.ui, 'msg'], [G.map, 'transferring']]) {
    combat.runMacro(macro.id); G.time += 5;
    object[key] = true; combat.updateMacro(false); assert.equal(combat.macroRun, null, key); object[key] = false;
  }
  assert.equal(used.length, 4, 'only first steps were used');
});

test('macros are kept with the save, reuse free numbers and leave the quick slots when deleted', t => {
  restore(t); G.state = new GameState();
  for (let n = 0; n < MAX_MACROS; n++) assert.ok(newMacro());
  assert.equal(newMacro(), null);
  macros()[1].steps.push({ kind: 'item', id: 4 });
  G.state.quickSlots = [{ kind: 'macro', id: 2 }, { kind: 'item', id: 2 }];
  const saved = JSON.parse(JSON.stringify(G.state.toJSON()));
  assert.deepEqual(saved.macros?.[1], { id: 2, steps: [{ kind: 'item', id: 4 }] });
  deleteMacro(2);
  assert.deepEqual(G.state.quickSlots, [null, { kind: 'item', id: 2 }]);
  assert.equal(newMacro().id, 2);
});

// ---- the rule editor's rules
test('player rules put over the game data are taken back whole when a rule goes', t => {
  restore(t);
  $data.skills = [null, { id: 1, mp_cost: 10, note: 'original', damage: { type: 1, formula: 'a.atk' }, _worked: true }];
  $data.weapons = []; $data.armors = [];
  setUserRules({ skills: { 1: { mp_cost: 0, damage: { formula: 'a.mat' } } }, enemies: { 5: { holdPlace: true } } });
  applyItemRules(userRules());
  const skill = $data.skills[1];
  assert.deepEqual([skill.mp_cost, skill.damage, skill.note, skill._worked], [0, { type: 1, formula: 'a.mat' }, 'original', undefined]);
  assert.equal(ownField('skills', 1, 'mp_cost'), 10);
  assert.equal(userHoldsPlace(5), true); assert.equal(userHoldsPlace(6), null);
  setUserRules({}); applyItemRules(userRules());
  assert.deepEqual([skill.mp_cost, skill.damage], [10, { type: 1, formula: 'a.atk' }]);
});

test('anything that is not a rule is left out of the rules', () => {
  for (const raw of [null, [], 'text', { maps: 3 }, { spells: { 1: {} } }, { maps: { x: {} } }]) {
    assert.ok(Object.values(cleanRules(raw)).every(kind => Object.keys(kind).length === 0));
  }
  assert.deepEqual(cleanRules({ skills: { 1: { mp_cost: -1, repeats: 99 } } }).skills, {});
  assert.deepEqual(Object.keys(JSON.parse(rulesText(null))), ['maps', 'companions', 'enemies', 'weapons', 'armors', 'skills']);
});

// ---- how shots look
test('every skill has a known shot look and a player rule for it wins', t => {
  restore(t);
  const spell = element_id => ({ __class: 'RPG::Skill', id: 990, damage: { type: 1, element_id }, effects: [], note: '' });
  for (let element = 0; element < 20; element++) assert.ok(SHOT_STYLES.includes(shotStyleOf(spell(element))), `element ${element}`);
  assert.equal(shotStyleOf(spell(0), 'gun'), 'bullet');
  setUserRules({ skills: { 990: { vr: { shot: 'water' } } } });
  assert.equal(shotStyleOf(spell(3)), 'water');
});

// ---- a reflected spell flies back
test('a reflected spell flies back to its caster, strikes once and is gone', t => {
  restore(t);
  const landed = [], root = new THREE.Group();
  const enemy = (x, z) => ({ alive: true, fx: x, fy: z, h: 1.8, hr: 0.3, worldPos: out => out.set(x * T, 0, z * T) });
  const caster = enemy(0, -4), bystander = enemy(3, -4);
  Object.assign(G, { time: 1, settings: {}, audio: null, arena: null, coop: null, floorAt: () => 0, solidTopAt: () => 0,
    screen: { playAnimationOn() {} }, map: { mapId: 1, grid: { valid: () => true, passable: () => true, w: 50, h: 50, region: () => 0 }, wrapX: x => x, wrapY: y => y, nearX: x => x, nearY: y => y },
    player: { headWorld: out => out.set(0, 1.6, 0) } });
  const combat = Object.assign(Object.create(CombatSystem.prototype), { root, projectiles: [], enemies: [bystander, caster], symbols: new Map(), puppets: new Map(),
    spawnGlow() {}, partAt: e => e, reflectLands: (from, target) => landed.push([from === caster, target === caster]) });
  const spell = { id: 990, animation_id: 0, damage: { type: 1, element_id: 3 }, effects: [], note: '' };
  t.mock.method(combat, 'allTargets', () => combat.enemies);
  combat.reflectOntoEnemy(caster, spell);
  assert.equal(combat.projectiles.length, 1); assert.deepEqual(landed, [], 'nothing is struck before it arrives');
  const shot = combat.projectiles[0];
  assert.equal(shot.owner, 'mirror'); assert.ok(shot.vel.z < 0 && Math.abs(shot.vel.x) < 1e-6);
  shot.mesh.position.copy(caster.worldPos(new THREE.Vector3())).setY(1);
  for (let n = 0; n < 3; n++) combat.updateProjectiles(1 / 600, false);
  assert.deepEqual(landed, [[true, true]]); assert.deepEqual(combat.projectiles, []);
});

// ---- the fork's settings beside upstream's changes
test('heavy blows push the player only while the knockback setting is on', t => {
  restore(t);
  const player = Object.create(Player.prototype);
  G.settings = { hitKnockback: false };
  player.knockback(1, 0, 2, 3); assert.equal(player.knock, undefined); assert.equal(player.liftUp(), false);
  G.settings = {};
  player.knockback(1, 0, 2, 3); assert.equal(player.knock.dist, 2); assert.equal(player.jumpV, 3); assert.equal(player.liftUp(), true);
});

test('a player held by a state cannot walk while the fight says so', t => {
  restore(t);
  const player = Object.create(Player.prototype);
  Object.assign(G, { map: { transferring: false, playerChar: {}, interpreter: { running: () => false } }, ui: { menuOpen: false, messageBusy: () => false }, coop: null, chat: null, combat: { restrained: true } });
  assert.equal(player.canMove(), false);
  G.combat.restrained = false; assert.equal(player.canMove(), true);
});

// ---- a stage set over the map, beside the world tone
test('the stage-set circle and the world tone share one material, and a side can change', () => {
  const material = worldFx(new THREE.MeshLambertMaterial(), 'map'), mesh = new THREE.Mesh(new THREE.PlaneGeometry(), material);
  const scene = new THREE.Scene(); scene.add(mesh); new WorldTone(scene).apply({ r: 20 });
  const shader = { uniforms: {}, fragmentShader: '#include <fog_pars_fragment>\nvoid main() {\n#include <fog_fragment>\n}' };
  material.onBeforeCompile(shader, null);
  assert.equal(shader.uniforms.bsRing, FX.bsRing); assert.ok(shader.uniforms.worldTone);
  assert.ok(shader.fragmentShader.indexOf('#include <fog_fragment>') < shader.fragmentShader.indexOf('worldToneRgb'));
  assert.match(THREE.ShaderChunk.fog_fragment, /BS_SIDE_SET/);
  const before = material.customProgramCacheKey();
  assert.equal('BS_SIDE_MAP' in material.defines, true); worldSide(scene, 'set');
  assert.deepEqual(['BS_SIDE_MAP' in material.defines, 'BS_SIDE_SET' in material.defines], [false, true]);
  assert.notEqual(material.customProgramCacheKey(), before, 'each side compiles its own program');
});

test('names that differ only by capitals, spaces and signs are one name', () => {
  assert.equal(new Set(['Alice', 'alice', 'A l i c e', 'Alice_', 'A-lice'].map(nameKey)).size, 1);
  assert.notEqual(nameKey('Alice'), nameKey('Alicia'));
});

test('the rule editor page is built from the same modules as the game', () => {
  const page = readFileSync(new URL('../mapedit.html', import.meta.url), 'utf8');
  assert.match(page, /<script type="module" src="src\/editor\/mapedit\.js"><\/script>/);
  assert.doesNotMatch(page, /importmap|vendor\//);
});
