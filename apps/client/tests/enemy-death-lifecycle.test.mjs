import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { GameState } from '../src/game/state.js';
import { GameMap } from '../src/world/gamemap.js';
import { GameEvent } from '../src/entities/character.js';
import { RewindScene } from '../src/world/rewind-scene.js';
import { rollEncounter, spellContact } from '../src/combat/field-enemies.js';

globalThis.addEventListener ||= () => {};
const { Breakables } = await import('../src/combat/breakables.js');
const { deathShape } = await import('../src/combat/enemy-death.js');
const { ActionEnemy, CombatSystem } = await import('../src/combat/combat.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const cmd = (code, parameters = [], indent = 0) => ({ code, parameters, indent });
const page = (list, extra = {}) => ({ condition: {}, graphic: { tile_id: 0, character_name: 'Synthetic monster',
  character_index: 0, direction: 2, pattern: 1 }, move_type: 0, move_speed: 4, move_frequency: 3,
  move_route: { list: [cmd(45, ['enable_symbol_encount(1)'])] }, priority_type: 1, trigger: 2, list, ...extra });

async function environment(t, { damage = 100, delay = 0, members, encounters, y = 9 } = {}) {
  const old = { ...G }, data = { ...$data }, doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const texture = new THREE.Texture(), glow = new THREE.Texture();
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({
    width: 0, height: 0, getContext: () => new Proxy({ measureText: s => ({ width: String(s).length * 10 }) },
      { get: (o, k) => o[k] || (() => {}) }),
  }) } });
  t.mock.method(ActionEnemy.prototype, 'artwork', async () => ({ tex: texture, w: 100, h: 180, core: 25 }));
  t.mock.method(Math, 'random', () => 0.5);
  const stats = [500, 100, 30, 10, 10, 10, 10, 10];
  Object.assign($data, {
    actors: [null, { id: 1, class_id: 1, initial_level: 1, equips: [], features: [], note: '' }],
    classes: [null, { exp_params: [30, 20, 30, 30], learnings: [], note: '', features: [{ code: 22, data_id: 0, value: 1 }],
      params: { xsize: 8, ysize: 2, data: new Int16Array([...stats, ...stats]) } }],
    weapons: [], armors: [], skills: [null, { id: 1, note: '', scope: 1, repeats: 1, hit_type: 1,
      success_rate: 100, effects: [], animation_id: 0, damage: { type: 1, formula: String(damage), variance: 0, element_id: 0 } }],
    states: [null, { id: 1, features: [], note: '', restriction: 4 }],
    enemies: [null, { id: 1, name: 'Synthetic monster', battler_name: 'Synthetic battler', battler_hue: 0,
      params: [100, 20, 10, 10, 10, 10, 10, 10], features: [], note: '', actions: [], gold: 7, exp: 0, drop_items: [] }],
    troops: [null, { id: 1, members: [{ enemy_id: 1, x: 0, y: 0, hidden: false }], pages: [] }],
    system: { sounds: [] }, commonEvents: [],
  });
  const state = new GameState(), map = new GameMap(); map.mapId = 1;
  if (members) $data.troops[1].members = members;
  if (encounters) $data.troops[2] = { id: 2, members: encounters, pages: [] };
  map.grid = { w: 20, h: 20, valid: (x, y) => x >= 0 && y >= 0 && x < 20 && y < 20,
    anyPassable: () => true, region: () => 0, passable: () => true };
  Object.assign(G, { state, map, time: 1, vr: false, scripts: {}, coop: null, arena: null, theater: null,
    settings: { respawn: 'map', difficulty: 'normal' }, audio: null, floorAt: () => 0, solidTopAt: null,
    input: { haptic() {}, disarmPressed: () => false, running: () => false },
    ui: { menuOpen: false, sceneOpen: null, messageBusy: () => false, dialogueActive: () => false, toast() {} },
    player: { headWorld: out => out.set(0.75, 1.6, 0.75), floatDown() {} }, screen: { playAnimationOn() {} },
  });
  state.party.actors = [1]; state.party.gold = 0;
  const combat = G.combat = Object.assign(Object.create(CombatSystem.prototype), {
    root: new THREE.Group(), enemies: [], symbols: new Map(), battles: [], puppets: new Map(), detached: [],
    sideInterps: [], defeated: new Map(), passing: new Set(), projectiles: [], fx: [], fadingMarkers: [],
    stamina: 1, rangedCooldown: 0, glowTexture: () => glow, heldBoss: () => false,
    slipsWithAnswer: () => null, popup() {}, popupAtPlayer() {}, groggyHit() {}, dropMarker() {},
    takeArmedSkill: () => null, afterPlayerAction() {}, isBossFight: () => false,
    battleMusicStart() {}, battleMusicEnd() {}, updateBreakCue() {}, ownCounter: () => 0,
    slipStance: () => false, allies: { pickTarget: () => null, walls: () => [], update() {} },
  });
  for (const method of ['refreshEquipment', 'alignHeldToRay', 'updateGuard', 'updateDeskShield', 'updateDesktopEquipment',
    'updateQuick', 'updateReady', 'updateHeld', 'updateFx', 'updateAreaMarks', 'updatePlayerAttack', 'updateWeaponGlow',
    'updateBreakReady', 'updateActorStates', 'updateGhost', 'updateWeaponFx', 'updateWaves', 'updateHazards', 'updatePopups']) combat[method] = () => {};
  const list = encounters ? [cmd(122, [4, 4, 0, 2, 1, 2]), ...[1, 2].flatMap(i => [
    cmd(111, [1, 4, 0, i, 0]), cmd(301, [0, i, true, true], 1), cmd(601, [], 1),
    cmd(123, ['D', 0], 2), cmd(0, [], 2), cmd(604, [], 1), cmd(0, [], 1), cmd(412),
  ]), cmd(0)] : [...(delay ? [cmd(230, [delay])] : []), cmd(301, [0, 1, true, false]),
    cmd(601), cmd(123, ['D', 0], 1), cmd(604), cmd(0)];
  const ev = new GameEvent(1, { id: 2, name: 'Synthetic field encounter', x: 0, y, pages: [page(list),
    page(encounters ? [cmd(123, ['D', 1]), cmd(0)] : [cmd(0)], { condition: { self_switch_valid: true, self_switch_ch: 'D' }, trigger: 0, move_route: { list: [] } })] });
  map.events[2] = ev; map.eventList = [ev];
  const symbol = combat.symbols.get(ev), enemy = symbol.enemy;
  await Promise.all(symbol.bodies.map(e => e.ready));
  const tick = dt => { G.time += dt; combat.update(dt); combat.updateLogic(); };
  const arrow = (target = enemy) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.3), new THREE.MeshBasicMaterial());
    mesh.userData.look = 'arrow';
    const from = new THREE.Vector3(0.75, 1, 0.75), to = target.worldPos(new THREE.Vector3()); to.y += 1;
    combat.spawnProjectile(from, to.sub(from).normalize(),
      { owner: 'player', mesh, speed: 18, homing: 0, power: 1, one: true, align: true });
    for (let i = 0; i < 30 && !symbol.engaged; i++) { G.time += 0.05; combat.updateProjectiles(0.05, false); }
    assert.equal(symbol.engaged, true, 'a real distant arrow impact starts the original symbol event');
  };
  t.after(() => {
    for (const body of new Set([enemy, ...(symbol.bodies || []), ...combat.enemies])) body.remove();
    texture.dispose(); glow.dispose(); Object.assign(G, old); Object.assign($data, data);
    if (doc) Object.defineProperty(globalThis, 'document', doc); else delete globalThis.document;
  });
  return { combat, state, map, symbol, enemy, ev, arrow, tick };
}

for (const delay of [0, 90]) test(`a distant lethal arrow preserves collapse through symbol battle startup${delay ? ' after an authored wait' : ''}`, async t => {
  const e = await environment(t, { delay }); e.arrow();
  assert.equal(e.enemy.b.hp, 0); assert.equal(e.enemy.state, 'dying');
  e.combat.updateEnemies(0.2, false);
  const opacity = e.enemy.mat.opacity; assert.ok(opacity > 0 && opacity < 1);
  for (let i = 0; i < delay + 8 && !e.combat.battles.length; i++) e.tick(1 / 60);
  const battle = e.combat.battles[0]; assert.ok(battle); assert.equal(battle.enemies[0], e.enemy);
  assert.ok(['dying', 'dead'].includes(e.enemy.state), 'promoting the field body cannot turn a dead battler back into a standing chase billboard');
  if (e.enemy.state === 'dying') assert.ok(e.enemy.mat.opacity <= opacity, 'battle startup cannot restore an already fading body');
  for (let i = 0; i < 180; i++) e.tick(1 / 60);
  assert.equal(e.enemy.state, 'dead'); assert.equal(e.enemy.group.visible, false);
  assert.equal(e.enemy.group.parent, null, 'the finished collapse disposes its original billboard');
  assert.equal(e.state.selfSw(1, e.ev.id, 'D'), true, 'the original victory branch completes');
  assert.equal(e.state.party.gold, 7); assert.equal(e.state.system.winCount, 1);
  assert.equal(e.symbol.interp, null); assert.equal(e.ev.locked, false);
  assert.equal(e.combat.engage(e.ev, true), false, 'the completed page cannot start another fight or pay a second reward');
  e.combat.updateLogic(); assert.equal(e.state.party.gold, 7); assert.equal(e.state.system.winCount, 1);
});

const pack = () => [2, 0, 1].map(x => ({ enemy_id: 1, x, y: 0, hidden: false }));

test('a kill during Time Stop survives a long freeze and pays the victory branch once on thaw', async t => {
  const { combat, state, enemy, ev, tick } = await environment(t);
  combat.engage(ev, true);
  combat.updateLogic();
  const battle = combat.battles[0];
  const clock = combat.cheat = new CheatMagic(combat);
  clock.halt();
  combat.applyUsableToEnemy(enemy, $data.skills[1], new THREE.Vector3());
  assert.equal(enemy.state, 'dying');
  for (let i = 0; i < 120; i++) tick(1 / 60);
  assert.equal(state.system.escapeCount, 0);
  assert.equal(battle.done, false);
  assert.equal(enemy.timer, 0);
  assert.equal(state.party.gold, 0);
  clock.letGo();
  for (let i = 0; i < 180; i++) tick(1 / 60);
  assert.equal(enemy.state, 'dead');
  assert.equal(state.system.winCount, 1);
  assert.equal(state.party.gold, 7);
  assert.equal(state.selfSw(1, ev.id, 'D'), true);
  assert.equal(combat.allTargets().length, 0);
});

test('a last hit just before escaping cancels the retreat while the enemy collapses', async t => {
  const { combat, state, enemy, ev, tick } = await environment(t, { y: 14 });
  combat.engage(ev, true);
  combat.updateLogic();
  const battle = combat.battles[0];
  battle.escapeTimer = 1.45;
  combat.applyUsableToEnemy(enemy, $data.skills[1], new THREE.Vector3());
  for (let i = 0; i < 120; i++) tick(1 / 60);
  assert.equal(battle.result, 0);
  assert.equal(state.system.escapeCount, 0);
  assert.equal(state.party.gold, 7);
});

test('escape from a living enemy counts only elapsed battle time across Time Stop and slow motion', async t => {
  const { combat, state, enemy, ev, tick } = await environment(t, { y: 14 });
  combat.engage(ev, true);
  combat.updateLogic();
  const battle = combat.battles[0];
  enemy.stationary = true;
  const clock = combat.cheat = new CheatMagic(combat);
  clock.halt();
  for (let i = 0; i < 120; i++) tick(1 / 60);
  assert.equal(battle.escapeTimer, 0);
  clock.letGo();
  clock.slow = 2;
  for (let i = 0; i < 100; i++) tick(1 / 60);
  assert.ok(battle.escapeTimer > 0 && battle.escapeTimer < 0.1);
  assert.equal(battle.escapeTimer, battle.time);
  for (let i = 0; i < 150; i++) tick(1 / 60);
  assert.equal(battle.result, 1);
  assert.equal(state.system.escapeCount, 1);
  assert.equal(state.party.gold, 0);
});

test('a ranged hit on the second identical enemy carries its position and HP into one fight', async t => {
  const { combat, map, symbol, ev, arrow } = await environment(t, { damage: 10, members: pack(), y: 14 });
  const before = combat.allTargets(), target = before[1];
  assert.equal(before.length, 3);
  assert.equal(new Set(before.map(e => [e.fx, e.fy].join())).size, 3);
  const camera = new THREE.PerspectiveCamera();
  G.three = { camera };
  camera.position.set(0.75, 1, 0.75);
  camera.lookAt(target.worldPos(new THREE.Vector3()).setY(1));
  assert.equal(combat.readyAim().enemy, target, 'aim beyond 15 m');
  G.vr = true; G.input.controllers = { right: { ray: camera } };
  assert.equal(combat.readyAim().enemy, target, 'the controller ray reaches the same enemy');
  G.vr = false;
  G.floorAt = (x, y) => y > 6 && y < 8 ? 3 : 0;
  assert.equal(combat.readyAim().enemy, null, 'a raised bank blocks the distant target');
  G.floorAt = () => 0;
  assert.equal(symbol.engaged, false);
  arrow(target);
  const hp = target.b.hp;
  assert.ok(hp > 0 && hp < 100);
  const pos = [target.fx, target.fy];
  combat.updateLogic();
  assert.deepEqual([target.fx, target.fy], pos);
  assert.equal(target.memberIndex, 1);
  assert.equal(target.b.hp, hp);
  assert.equal(before[0].b.hp, 100);
  map.playerChar.fx = target.fx; map.playerChar.fy = target.fy;
  combat.updateSymbols(0.1); combat.engage(ev); combat.updateLogic();
  assert.equal(combat.battles.length, 1);
  assert.equal(combat.allTargets().length, 3);
  assert.deepEqual(new Set(combat.allTargets()), new Set(before));
});

test('an opening area kill uses the rolled troop, pays once and never runs a second branch', async t => {
  const { combat, state, symbol, ev, tick } = await environment(t, { encounters: pack() });
  const before = combat.allTargets();
  assert.equal(before.length, 3);
  assert.equal(state.v(4), 0, 'showing the group must not run the event');
  assert.equal(symbol.troopId, 2);
  for (const e of before) combat.applyUsableToEnemy(e, $data.skills[1], new THREE.Vector3());
  assert.ok(before.every(e => e.b.hp === 0));
  combat.updateLogic();
  assert.equal(state.v(4), 2);
  assert.equal(combat.battles[0].troopId, 2);
  assert.deepEqual(new Set(combat.battles[0].enemies), new Set(before));
  state.setV(4, 1);
  for (let i = 0; i < 180; i++) tick(1 / 60);
  assert.equal(state.system.battleCount, 1);
  assert.equal(state.system.winCount, 1);
  assert.equal(state.party.gold, 21);
  assert.equal(state.selfSw(1, ev.id, 'D'), true);
  assert.equal(combat.allTargets().length, 0);
});

test('hidden troop slots stay hidden while visible slots survive contact by proximity', async t => {
  const members = pack(); members[0].hidden = true;
  const { combat, map, symbol } = await environment(t, { members });
  const before = combat.allTargets();
  assert.deepEqual(before.map(e => e.memberIndex), [1, 2]);
  map.playerChar.fx = before[1].fx + 3; map.playerChar.fy = before[1].fy;
  combat.updateSymbols(0.1);
  assert.equal(symbol.engaged, true);
  combat.updateLogic();
  assert.equal(combat.battles[0].enemies.length, 3);
  assert.equal(combat.battles[0].enemies.find(e => e.memberIndex === 0).hidden, true);
  assert.deepEqual(new Set(combat.allTargets()), new Set(before));
});

test('a different event writing the roll variable cannot start a second troop after victory', async t => {
  const { combat, state, ev, tick } = await environment(t, { encounters: pack() });
  // Prepare a new page visit with the first branch chosen.
  const old = combat.allTargets();
  ev.page = null; combat.onEventPageChanged(ev);
  assert.ok(old.every(e => !e.group.parent));
  const random = Math.random;
  try {
    Math.random = () => 0;
    ev.page = ev.event.pages[0]; combat.onEventPageChanged(ev);
  } finally { Math.random = random; }
  const s = combat.symbols.get(ev);
  await s.enemy.ready;
  assert.equal(s.troopId, 1);
  combat.applyUsableToEnemy(s.enemy, $data.skills[1], new THREE.Vector3());
  combat.updateLogic();
  assert.equal(state.v(4), 1);
  state.setV(4, 2);
  for (let i = 0; i < 180; i++) tick(1 / 60);
  assert.equal(state.system.battleCount, 1);
  assert.equal(state.party.gold, 7);
  assert.equal(state.v(4), 2);
});

test('quest conditions and incomplete encounter tables are never pre-rolled', async t => {
  const { ev } = await environment(t, { encounters: pack() });
  const list = ev.list;
  assert.equal(rollEncounter([cmd(111, [0, 1, 0]), ...list], $data.troops), null);
  assert.equal(rollEncounter([cmd(122, [4, 4, 0, 2, 1, 3]), ...list.slice(1)], $data.troops), null);
  assert.equal(rollEncounter(list.map(c => c.code === 111 ? cmd(111, [1, 4, 0, 1, 0]) : c), $data.troops), null);
});

test('rewind tracks the whole roaming group and spell contact starts just one interpreter', async t => {
  const { combat, symbol } = await environment(t, { members: pack() });
  const before = combat.allTargets(), history = new RewindScene();
  const positions = before.map(e => e.fx);
  history.capture(combat);
  history.time = 1;
  for (const e of before) e.fx += 3;
  history.capture(combat); history.play(combat, 1);
  assert.deepEqual(before.map(e => e.fx), positions);
  assert.equal(symbol.engaged, false);
  assert.equal(spellContact(combat, before[2]), true);
  const interp = symbol.interp;
  assert.equal(spellContact(combat, before[0]), true);
  assert.equal(symbol.interp, interp);
  combat.updateLogic();
  assert.deepEqual(new Set(combat.battles[0].enemies), new Set(before));
});

test('a lethal field hit replaces the drawing once with textured volume and clears on rewind', async t => {
  const { enemy, combat, arrow, ev } = await environment(t);
  G.settings.solidArt = G.settings.fieldSprites = true;
  const b = combat.breakables = new Breakables(combat);
  Object.defineProperty(b, 'chaos', { value: { on: true } });
  t.after(() => b.clear());
  const pixels = new Uint8ClampedArray(32 * 48 * 4);
  for (let y = 1; y < 48; y++) for (let x = 5; x < 27; x++) pixels[(y * 32 + x) * 4 + 3] = 255;
  enemy.deathShape = deathShape(pixels, 32, 48);
  assert.ok(combat.fieldLook(ev));
  assert.equal(enemy.mesh.geometry.type, 'PlaneGeometry');
  assert.equal(enemy.mat.side, THREE.DoubleSide);
  assert.ok(!b.blood);
  arrow();
  assert.equal(enemy.mat.opacity, 0);
  assert.equal(combat.fieldLook(ev), null);
  assert.ok(b.chunks.all.length > 1);
  const count = b.chunks.all.length;
  assert.ok(b.chunks.all.some(c => c.half[2] > 0.08));
  assert.ok(b.chunks.all.every(c => c.mesh.material.map !== enemy.mat.map));
  combat.killEnemy(enemy);
  assert.equal(b.chunks.all.length, count);
  assert.equal(b.blood.mesh.count, 24);
  const spray = b.blood.mesh, lifetime = b.blood.drops[0].left;
  assert.ok(lifetime >= 2.2 && lifetime <= 3);
  b.update(0.5, true);
  assert.equal(b.blood.drops[0].left, lifetime);
  b.restore(0);
  assert.equal(spray.count, 0);
  combat.reviveEnemy(enemy);
  assert.equal(enemy.mat.opacity, 1);
  assert.equal(enemy.shattered, false);
  b.clear();
  assert.equal(spray.parent, null);
});

test('a nonlethal distant arrow carries its actual HP into a living chasing battle member', async t => {
  const e = await environment(t, { damage: 10 }); e.arrow();
  const hp = e.enemy.b.hp; assert.ok(hp > 0 && hp < e.enemy.b.mhp);
  e.combat.updateLogic();
  assert.equal(e.enemy.battle, e.combat.battles[0]); assert.equal(e.enemy.state, 'chase');
  assert.equal(e.enemy.alive, true); assert.equal(e.enemy.b.hp, hp); assert.equal(e.state.party.gold, 0);
});
