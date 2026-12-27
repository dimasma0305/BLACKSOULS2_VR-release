import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { G, magicOn } from '../src/core/globals.js';
import { $data, addOwnMap, destinationName, dropOwnMap, loadMap } from '../src/data/data.js';
import { BUILDINGS, BUILDING_KINDS, STONE, Stones } from '../src/world/stones.js';
import { FIELD, SANDBOX_MAP, floorShape, sandboxField, sandboxNote, sandboxTileset } from '../src/world/sandbox-map.js';
import { nightNote } from '../src/world/skylook.js';
import { mapAtmosphereNotes } from '../src/world/atmosphere.js';

globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');
const { StoneWorks } = await import('../src/combat/stoneworks.js');
const { Breach } = await import('../src/combat/breach.js');
const { Sandbox, everyMonster, everySkill, everySpell, firstSpells, sandboxState } = await import('../src/game/sandbox.js');
const { GameState } = await import('../src/game/state.js');
const { PlayerStatsMenuPart } = await import('../src/ui/player-stats-menu.js');
const { SandboxMenuPart } = await import('../src/ui/sandbox-menu.js');
const { GameMap } = await import('../src/world/gamemap.js');
const { MapGrid, T } = await import('../src/world/mapmesh.js');
const { clearEdgeCache, lineOfSight } = await import('../src/world/collision.js');

const all = f => [...f.all.values()].filter(s => s.gone === null);
function keep(t) {
  const old = { ...G }, data = { ...$data };
  t.after(() => { dropOwnMap(SANDBOX_MAP); clearEdgeCache(); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); Object.assign($data, data); });
}
// the field with the real map rules, and a story to come from
function world(t) {
  keep(t);
  const params = Array.from({ length: 8 * 100 }, (_, i) => 100 + i);
  const cls = { id: 1, name: 'c', learnings: [{ level: 1, skill_id: 1 }, { level: 90, skill_id: 2 }], features: [], exp_params: [30, 20, 30, 30], params: { xsize: 8, ysize: 100, data: params } };
  const skill = (id, extra = {}) => ({ id, name: `s${id}`, mp_cost: 50, tp_cost: 0, note: '', stype_id: 1, required_wtype_id1: 3, ...extra });
  const enemy = (id, name, battler_name, hp) => ({ id, name, battler_name, params: [hp, 0, 10, 10, 10, 10, 10, 10], features: [], actions: [], note: '' });
  Object.assign($data, { actors: [null, { id: 1, name: 'A', class_id: 1, initial_level: 1, max_level: 99, equips: [0, 0, 0, 0, 0], features: [], note: '' }], classes: [null, cls],
    skills: [null, skill(1), skill(2), skill(3), skill(4), { id: 5, name: '' }], items: [null, { id: 1, effects: [{ code: 43, data_id: 3 }, { code: 43, data_id: 5 }] }],
    weapons: [null, { id: 1, features: [{ code: 43, data_id: 4 }] }], armors: [null], states: [null, { id: 1, features: [], note: '' }], troops: [null],
    enemies: [null, enemy(1, 'Big', 'b', 900), enemy(2, 'Small', 's', 20), enemy(3, '', 's', 1), enemy(4, 'Small', 's', 30), enemy(5, 'Lost', 'none', 5)],
    system: { party_members: [1], start_map_id: 1, start_x: 0, start_y: 0 }, commonEvents: [null], mapInfos: new Map() });
  const said = [], entered = [], map = Object.create(GameMap.prototype);
  const story = Object.assign(new GameState(), {});
  Object.assign(G, { settings: {}, coop: null, terrain: null, arena: null, theater: null, scenery: null, breach: null, time: 5, vr: false, map, state: story, audio: { playSe() {} }, seAt: () => ({}), screen: {},
    ui: { toast: s => said.push(s) }, input: { haptic() {} } });
  story.newGame(); story.switches[7] = true; story.variables[60] = 2; story.selfSwitches.set('1,1,A', true); story.system.steamAchievements = ['x'];
  const pc = { x: 4, y: 5, fx: 4, fy: 5, direction: 6, moveSpeed: 5 };
  Object.assign(map, { mapId: 12, grid: {}, playerChar: pc, reservedCommon: [], eventList: [], loopX: false, loopY: false, transferring: false, interpreter: { running: () => false, clear() { this.cleared = true; } } });
  map.tilesAt = () => undefined;
  G.floorAt = () => 0; G.solidTopAt = (x, y) => G.sandbox?.works?.topAt(x, y) ?? -Infinity;
  G.player = { forward2D: () => ({ x: 0, z: -1 }), teleportTo(x, y) { pc.fx = x; pc.fy = y; }, invuln: 0 };
  G.combat = { root: new THREE.Group(), enemies: [], battles: [], resets: [], inCombat: false, playerDead: false, reset(o) { this.resets.push(o); }, spawnGlow() {} };
  G.enterWorld = (state, pos) => { entered.push(pos); G.state = state; map.mapId = -1; };
  const view = { shows: 0, show() { this.shows++; }, dispose() { this.gone = true; } };
  const box = G.sandbox = new Sandbox({ has: () => true, works: c => new StoneWorks(c, { view: () => view, random: () => 0.5 }) });
  const arrive = () => { map.mapId = SANDBOX_MAP; map.map = box.field.map; map.grid = new MapGrid(map.map, map.map.tileset); [pc.fx, pc.fy] = box.field.start; clearEdgeCache(); box.onMap(); };
  return { box, story, map, pc, said, entered, arrive, view };
}

test('the field is laid out of real tiles, with ground of every kind and buildings on open floor', () => {
  const f = sandboxField(), g = new MapGrid(f.map, f.map.tileset), tags = new Set();
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) tags.add(g.terrainTag(x, y));
  for (const tag of [2, 4, 7]) assert.ok(tags.has(tag), `ground ${tag}`);
  for (const w of f.works.filter(w => w.kind !== 'ruin')) { const [bw, bh] = BUILDINGS[w.kind].size; for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) assert.ok(g.anyPassable(w.x + i, w.y + j)); }
  assert.ok(g.anyPassable(FIELD.start[0], FIELD.start[1]));
  assert.deepEqual([...sandboxField().map.data.data], [...f.map.data.data], 'the same each time');
  assert.equal(sandboxTileset().flags.data.length, 8192);
  for (const id of f.map.tileset.trees) assert.ok(id > 0 && id < 256 && f.map.data.data.includes(id), `tree ${id}`);
  assert.equal(floorShape(() => true), 0); assert.equal(floorShape(() => false), 46); assert.equal(floorShape((x, y) => x >= 0 && y >= 0), 34);
});

test('night and weather are told by the note the map code already reads', () => {
  assert.equal(nightNote(sandboxNote({ time: 'night' })), true); assert.equal(nightNote(sandboxNote()), false);
  assert.deepEqual(mapAtmosphereNotes(sandboxNote({ weather: 'snow' })).weather, { type: 'snow', power: 5 });
  assert.equal(mapAtmosphereNotes(sandboxNote({ weather: '<x>' })).weather.type, 'none');
});

test('a building stands by itself; its doorway is open and its walls are not', () => {
  for (const kind of BUILDING_KINDS) { const f = new Stones(); f.build(kind, 0, 0); assert.equal(f.settle(new Set([0])).length, 0, kind); }
  const f = new Stones(); f.build('tower', 2, 2, 0.5);
  assert.equal(f.shut(2, 2), true); assert.equal(f.shut(3, 5), false, 'the door'); assert.equal(f.shut(3, 3), false, 'inside'); assert.equal(f.shut(9, 9), false);
  assert.equal(f.top(2, 2), 0.5 + 15 * STONE); assert.equal(f.top(3, 5), -Infinity);
  assert.ok(f.at(3.2, 1, 3.2)); assert.equal(f.at(3.2, 0.4, 3.2), null);
});

test('a blast opens a wall, what hangs too far comes down, and a tower undermined falls', () => {
  const f = new Stones(); f.build('wall', 0, 0);
  const n = f.standing(), r = f.blast({ x: 2.2, y: 1, z: 0.75 }, 1.3);
  assert.ok(r.out.length > 10); assert.equal(f.standing(), n - r.out.length - r.fell.length); assert.equal(f.shut(1, 0), false);
  const t = new Stones(); t.build('tower', 0, 0);
  for (const [x, z] of [[1, 1], [5, 1], [1, 5], [5, 5], [3, 0.7], [0.7, 3], [5.3, 3]]) t.blast({ x, y: 1, z }, 1.5);
  assert.equal(all(t).filter(s => s.k > 6).length, 0);
  assert.deepEqual(t.blast({ x: 40, y: 1, z: 40 }, 3), { out: [], fell: [] });
});

test('a massive shock pulverizes the spire core with limited debris and rewinds every stone', t => {
  const { box, arrive } = world(t);
  box.enter(); arrive();
  const works = box.works, before = works.field.standing(), spire = box.field.works.find(b => b.kind === 'spire');
  const at = { x: (spire.x + 3) * T, y: 0, z: (spire.y + 3) * T };
  let pieces;
  works.scatter = res => { pieces = res; };
  const removed = works.sink(at, 25, true);
  assert.ok(removed > 1000);
  assert.ok(pieces.out.length > 0 && pieces.out.length <= 240);
  assert.ok(pieces.fell.length + pieces.out.length < removed);
  assert.equal(works.field.standing(), before - removed);
  works.restore(0);
  assert.equal(works.field.standing(), before);
  assert.equal(works.sink(at, 25), removed);
  assert.equal(pieces.fell.length + pieces.out.length, removed, 'ordinary collapses retain all fragments');
});

test('time turned back stands the stones up again, only those gone since', () => {
  const f = new Stones(); f.build('wall', 0, 0);
  const n = f.standing(); f.time = 1; f.blast({ x: 1, y: 1, z: 0.7 }, 1); const m = f.standing();
  f.time = 5; f.blast({ x: 10, y: 1, z: 0.7 }, 1);
  f.restore(3); assert.equal(f.standing(), m); f.restore(0); assert.equal(f.standing(), n); assert.equal(f.shut(0, 0), true);
});

test('every skill taught or granted, every monster that can be shown', t => {
  world(t);
  assert.deepEqual(everySkill(), [1, 2, 3, 4]);
  assert.deepEqual(everyMonster($data, n => n !== 'none').map(m => m.id), [2, 1]);
});

test('going in leaves the story untouched and coming out returns to its very spot', t => {
  const w = world(t), before = JSON.stringify(w.story.toJSON());
  assert.equal(w.box.enter(), true);
  assert.notEqual(G.state, w.story); assert.equal(G.state.system.saveDisabled, true); assert.deepEqual(G.state.system.steamAchievements, []);
  assert.equal(G.state.sw(7), false); assert.equal(G.state.v(60), 2); assert.equal(G.state.selfSwitches.size, 0);
  assert.deepEqual(G.state.party.leader().skills, [1, 2, 3, 4]);
  w.arrive();
  G.state.party.leader().hp = 1; G.state.party.gold = 999; G.state.setSw(3, true);
  assert.equal(w.box.leave(), true);
  assert.equal(G.state, w.story); assert.equal(JSON.stringify(w.story.toJSON()), before);
  assert.deepEqual(w.entered.at(-1), { mapId: 12, x: 4, y: 5, dir: 6, moveSpeed: 5 });
  assert.equal(w.box.active, false); assert.equal(w.box.works, null); assert.equal(w.view.gone, true);
});

test('sandbox stats preview a level and overrides together, keep resource shares and leave the story intact', async t => {
  const { box, story, arrive } = world(t), original = story.party.leader();
  const before = JSON.stringify(story.toJSON());
  const blank = Array(8).fill(null);
  assert.equal(original.applyStats(blank, false, 30), false);
  const ui = Object.assign(new PlayerStatsMenuPart(), {
    menuOpen: true, grid: { close() {} }, list: { open(title, items, opts) { Object.assign(this, { title, items }, opts); } },
    showSandbox: SandboxMenuPart.prototype.showSandbox, onSandbox: SandboxMenuPart.prototype.onSandbox,
  });
  const list = ui.list;
  const select = id => {
    const i = list.items.findIndex(row => row.id === id);
    assert.ok(i >= 0 && list.items[i].enabled !== false);
    return list.onSelect(i, list.items[i]);
  };
  ui.showSandbox();
  assert.ok(!list.items.some(row => row.id === 'playerStats'));
  box.enter(); arrive();
  const a = G.state.party.leader();
  assert.equal(original.applyStats(blank, false, 30), false);
  a.hp = 54; a.mp = 0;
  ui.showSandbox();
  await select('playerStats');
  assert.equal(list.items[0].id, 'level');
  list.onAdjust(1);
  assert.equal(list.items[0].value, 2);
  assert.equal(list.items[3].value, 118);
  list.onCancel();
  assert.equal(a.level, 1);
  assert.equal(list.items[list.index].id, 'playerStats');
  await select('playerStats');
  ui.askNumber = async () => 30;
  await select('level');
  assert.equal(list.items[3].value, 342);
  list.index = 5; list.onAdjust(1);
  assert.equal(a.mat, 112);
  await select('apply');
  assert.equal(list.items[list.index].id, 'playerStats');
  assert.deepEqual([a.level, a.currentExp, a.atk, a.mat, a.hp, a.mp], [30, a.expForLevel(30), 342, 345, 170, 0]);
  assert.equal(ui.hudDirty, true);
  assert.equal(a.applyStats(blank.with(2, -1), false, 99), false);
  assert.equal(a.applyStats(blank, false, 100), false);
  assert.equal(a.level, 30);
  await select('playerStats');
  ui.askNumber = async () => 99;
  await select('level'); await select('reset'); await select('apply');
  assert.deepEqual([a.level, a.mat, a.hp, a.mp], [99, 896, 446, 0]);
  assert.equal(a.statOffsets, undefined);
  assert.ok(a.applyStats(blank, false, 1));
  assert.deepEqual([a.level, a.hp, a.mp], [1, 54, 0]);
  assert.deepEqual(a.skills, [1, 2, 3, 4]);
  assert.ok(box.leave());
  assert.equal(JSON.stringify(G.state.toJSON()), before);
});

test('it opens only while nothing is going on', t => {
  const w = world(t);
  assert.equal(w.box.reason(), '');
  const shut = (on, off, what) => { on(); assert.ok(w.box.reason(), what); assert.equal(w.box.enter(), false); assert.equal(G.state, w.story); off(); assert.equal(w.box.reason(), '', what); };
  shut(() => { w.box.has = n => n !== 'Outside_B'; }, () => { w.box.has = () => true; }, 'a picture missing');
  shut(() => { G.combat.inCombat = true; }, () => { G.combat.inCombat = false; }, 'a fight');
  shut(() => { G.combat.playerDead = true; }, () => { G.combat.playerDead = false; }, 'fallen');
  shut(() => { w.map.transferring = true; }, () => { w.map.transferring = false; }, 'on the way somewhere');
  shut(() => { w.map.interpreter.running = () => true; }, () => { w.map.interpreter.running = () => false; }, 'a scene');
  shut(() => { w.map.reservedCommon = [3]; }, () => { w.map.reservedCommon = []; }, 'a scene about to start');
  shut(() => { w.story.system.menuDisabled = true; }, () => { w.story.system.menuDisabled = false; }, 'the story keeps the menu shut');
  shut(() => { G.coop = { active: true }; }, () => { G.coop = null; }, 'co-op');
});

test('from the title a save is only read, and leaving goes back to the title', t => {
  const w = world(t), save = w.story; let title = 0;
  G.returnToTitle = () => title++; G.state = null;
  assert.equal(w.box.enter(), false);
  assert.equal(w.box.enter(save), true); assert.equal(w.box.home, null); assert.notEqual(G.state, save);
  w.arrive(); w.box.leave();
  assert.equal(title, 1); assert.equal(w.box.active, false);
});

test('no way leads out of it but its own, and its map is found while it is open', async t => {
  const w = world(t);
  w.map.reserveTransfer(5, 1, 1, 2, 0); assert.equal(w.map.transfer.mapId, 5); w.map.transfer = null; w.map.transferring = false;
  w.box.enter(); w.arrive();
  w.map.reserveTransfer(5, 1, 1, 2, 0); assert.equal(w.map.transfer, null); assert.equal(w.map.transferring, false); assert.equal(w.said.length, 1);
  assert.equal(await loadMap(SANDBOX_MAP), w.box.field.map); assert.ok(destinationName(SANDBOX_MAP));
  w.box.leave(); w.map.reserveTransfer(5, 1, 1, 2, 0); assert.equal(w.map.transfer.mapId, 5);
});

test('all the magic that changes the world is on there, whatever the settings', t => {
  const w = world(t);
  assert.equal(magicOn('breakWalls'), false); w.box.enter(); assert.equal(magicOn('breakWalls'), true); assert.deepEqual(G.settings, {});
  w.box.leave(); assert.equal(magicOn('breakWalls'), false);
});

test('free magic costs nothing and asks for no weapon, only there and only while on', t => {
  const w = world(t); w.box.enter(); w.arrive();
  const a = G.state.party.leader(), s = $data.skills[1], c = Object.create(CombatSystem.prototype);
  a.mp = 0; assert.equal(a.skillCostPayable(s), true); assert.equal(a.skillTypeUsable(s), true); assert.equal(c.skillCooling(s), 0);
  a.paySkillCost(s); assert.equal(a.mp, 0); w.box.update(0.1, false); assert.equal(a.mp, a.mmp);
  w.box.freeMagic = false; a.mp = 0; assert.equal(a.skillCostPayable(s), false); assert.equal(a.skillTypeUsable(s), false);
  w.box.freeMagic = true; assert.equal(w.story.party.actors.length, 1); w.story.actor(1).mp = 0; assert.equal(w.story.actor(1).skillCostPayable(s), false, 'the story\'s own pays');
});

test('a fall there is no death: up again at the start, no event of the story\'s', t => {
  const w = world(t); w.box.enter(); w.arrive();
  const c = Object.create(CombatSystem.prototype); Object.assign(c, { battles: [], enemies: [] });
  G.state.party.leader().hp = 0; w.pc.fx = 3;
  c.onPlayerDeath(null); c.onPartyDead();
  assert.equal(G.state.party.leader().hp, G.state.party.leader().mhp); assert.equal(w.pc.fx, FIELD.start[0]); assert.deepEqual(w.map.reservedCommon, []); assert.ok(G.player.invuln >= 3);
});

test('buildings stop walking, sight and shots until a way is blown through; heavy blows reach them by breach.js', t => {
  const w = world(t); w.box.enter(); w.arrive();
  const wall = w.box.field.works.find(b => b.kind === 'wall'), x = wall.x + 1, y = wall.y;
  assert.equal(w.map.playerEdgePassable(x, y + 1, 8), false); assert.equal(lineOfSight(x, y + 2, x, y - 2), false); assert.ok(G.solidTopAt(x, y) > 1);
  const breach = Object.assign(Object.create(Breach.prototype), { combat: G.combat, cells: new Map() });
  const at = new THREE.Vector3((x + 0.5) * T, 1, (y + 1.2) * T);
  assert.equal(breach.hit(at, { x: 0, y: 0, z: -1 }, 2), true, 'a heavy blow knocks stones out');
  assert.equal(w.box.works.stops({ x: at.x + 0.5, y: 2.9, z: at.z - 0.6 }), true);
  Object.defineProperty(breach, 'on', { value: false });
  breach.blast(new THREE.Vector3(at.x, 1, (y + 0.5) * T), 3, 5);
  assert.equal(w.map.playerEdgePassable(x, y + 1, 8), true); assert.equal(lineOfSight(x, y + 2, x, y - 2), true); assert.equal(G.solidTopAt(x, y), -Infinity);
  // rewound with oneself standing in the gap: not walled in
  w.pc.fx = x; w.pc.fy = y; w.box.works.restore(0);
  assert.equal(w.box.works.shut(x, y), false); assert.equal(w.box.works.shut(x - 1, y), true);
});

test('fire on the ground beside the hut burns it down', t => {
  const w = world(t); w.box.enter(); w.arrive();
  const hut = w.box.field.works.find(b => b.kind === 'hut'), before = w.box.works.field.standing();
  G.combat.groundMagic = { field: { kindAt: (x, y) => (x === hut.x - 1 && y === hut.y + 1 ? 'fire' : null) } };
  for (let i = 0; i < 200; i++) w.box.works.update(0.05, false);
  assert.ok(w.box.works.field.standing() < before - 10);
  const left = w.box.works.field.standing(); for (let i = 0; i < 50; i++) w.box.works.update(0.05, true); assert.equal(w.box.works.field.standing(), left, 'paused, it waits');
});

test('monsters are called without a troop of the database, up to a crowd; a building goes up only where there is room', t => {
  const w = world(t); w.box.enter(); w.arrive();
  const asked = []; G.combat.startBattle = o => { asked.push(o); return o; };
  w.box.crowd = 3; w.box.call(2);
  assert.equal(asked[0].troop.members.length, 3); assert.ok(asked[0].troop.members.every(m => m.enemy_id === 2)); assert.deepEqual(asked[0].troop.pages, []);
  assert.equal(w.box.call(99), null); G.combat.enemies = Array(23).fill({ alive: true }); assert.equal(w.box.call(2), null); assert.equal(w.said.splice(0).length, 1); G.combat.enemies = [];
  const n = w.box.works.field.standing(); assert.equal(w.box.raise('hut'), true); assert.ok(w.box.works.field.standing() > n);
  w.pc.fx = 1; w.pc.fy = 1; assert.equal(w.box.raise('tower'), false); assert.equal(w.said.length, 1);
});

test('the reset lays everything anew at the start', t => {
  const w = world(t); w.box.enter(); w.arrive();
  const n = w.box.works.field.standing(); w.box.works.blast({ x: (w.box.field.works[0].x + 0.5) * T, y: 1, z: (w.box.field.works[0].y + 0.5) * T }, 3, 5);
  assert.ok(w.box.works.field.standing() < n); w.box.setSky({ time: 'night' }); assert.ok(nightNote(w.map.map.note));
  assert.equal(w.box.reset(), true); assert.equal(w.map.transfer.mapId, SANDBOX_MAP); assert.equal(w.map.mapId, -1);
  w.map.transferring = false; w.arrive();
  assert.equal(w.box.works.field.standing(), n); assert.ok(nightNote(w.map.map.note), 'the chosen hour stays');
});

test('a copied state keeps who one is and forgets the story; the original shares nothing with it', t => {
  const w = world(t), st = sandboxState(w.story);
  st.variables[60] = 9; st.actor(1).skills.push(77);
  assert.equal(w.story.variables[60], 2); assert.ok(!w.story.party.leader().skills.includes(77));
});

test('saving, achievements, co-op and the title all know of it', () => {
  const read = f => readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const main = read('core/main.js');
  assert.match(main, /async function saveVr[^]{0,140}if \(G\.sandbox\.active\) return false/);
  assert.match(main, /async function startGame[^]{0,120}G\.sandbox\.drop\(\)/);
  assert.match(main, /G\.returnToTitle = \(\) => \{[^]{0,200}G\.sandbox\.leave\(\); return;/);
  assert.match(main, /G\.gameOver = async \(\) => \{\s*if \(G\.sandbox\.active\)/);
  assert.match(read('game/steam-achievements.js'), /!G\.sandbox\?\.active/); assert.match(read('network/coop.js'), /ready\(\) \{ return !G\.sandbox\?\.active/);
  assert.match(read('game/manual-save-menu.js'), /G\.sandbox\?\.active/);
});

test('its own map is only there while registered', async t => {
  keep(t); const m = {}; addOwnMap(SANDBOX_MAP, m, 'x'); assert.equal(await loadMap(SANDBOX_MAP), m); assert.equal(destinationName(SANDBOX_MAP), 'x');
});

test('the spells at hand are the game\'s own: one of each kind, a healing light last, no weapon\'s art', () => {
  const s = (id, mp, extra = {}) => ({ id, name: `s${id}`, stype_id: 1, scope: 2, occasion: 1, mp_cost: mp, hit_type: 2, required_wtype_id1: 0, ...extra });
  const data = { skills: [null] };
  for (const x of [s(20, 10), s(21, 40), s(22, 5), s(23, 9, { scope: 11, hit_type: 0 }), s(24, 9, { required_wtype_id1: 2 }), s(25, 9, { name: '' }), s(26, 0), s(27, 9, { occasion: 3 }), s(28, 9, { hit_type: 1 })]) data.skills[x.id] = x;
  assert.deepEqual(everySpell(data), [20, 21, 22, 23]);
  assert.deepEqual(firstSpells(data, id => ({ 20: 'hole', 21: 'hole', 22: 'tornado', 23: 'garden' })[id]), [21, 22, 23]);
});
