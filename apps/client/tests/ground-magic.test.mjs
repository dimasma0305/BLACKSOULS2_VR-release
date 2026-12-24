import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { GroundField, GROUND } from '../src/world/ground-magic.js';

globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');
const { GroundMagic, groundElement, mapGround, BURN_GRACE, BURN_EVERY } = await import('../src/combat/ground-magic.js');
const { GroundMagicView } = await import('../src/world/ground-magic-view.js');
const { MapGrid, T } = await import('../src/world/mapmesh.js');

// a drawn map: # wall, . bare, g grass, ~ water, * snow, ^ grass a storey up
function field(rows, { rain = false, random = () => 0 } = {}) {
  const w = rows[0].length, weather = { rain };
  const env = {
    at(x, y) {
      const c = rows[y]?.[x];
      return !c || c === '#' || x >= w ? null : { x, y, h: c === '^' ? 2 : 0, grass: c === 'g' || c === '^', water: c === '~', snow: c === '*' };
    },
    raining: () => weather.rain,
  };
  return { f: new GroundField(env, { random }), env, weather };
}
const kinds = (f, kind) => [...f.cells.values()].filter(c => c.kind === kind).map(c => `${c.x},${c.y}`).sort();
const run = (f, s) => { for (let t = 0; t < s - 1e-9; t += 0.05) f.update(0.05); };

test('fire spreads through grass a few steps, never over walls, ledges, bare ground or burnt grass, and ends', () => {
  const { f } = field(['ggggggggg', '####.####', '....^....']);
  f.strike('fire', 0, 0, 0.4);
  assert.deepEqual(kinds(f, 'fire'), ['0,0']);
  let most = 0;
  for (let t = 0; t < 60; t += 0.05) { f.update(0.05); most = Math.max(most, f.fires()); }
  assert.equal(f.cells.size, 0);
  assert.deepEqual([...f.scorched.keys()].sort(), ['0,0', '1,0', '2,0', '3,0', '4,0'], 'four cells from where it struck, once each');
  assert.ok(most <= 5);
  f.strike('fire', 4, 0, 0.4);
  run(f, 10);
  assert.equal(f.scorched.size, 5, 'burnt grass does not carry fire again');
});

test('fire on bare ground stays where it is and rain keeps it small', () => {
  const { f } = field(['.g', 'gg']);
  f.strike('fire', 0, 0, 0.4);
  run(f, GROUND.fire.bare + 0.1);
  assert.equal(f.fires(), 0);
  assert.deepEqual([...f.scorched.keys()], ['0,0']);
  const wet = field(['ggg'], { rain: true });
  wet.f.strike('fire', 0, 0, 0.4);
  run(wet.f, 2);
  assert.deepEqual(kinds(wet.f, 'fire'), ['0,0']);
  run(wet.f, 1);
  assert.equal(wet.f.fires(), 0);
});

test('fire, ice and water answer each other', () => {
  const { f } = field(['.....', '~~~~~', '*....']);
  assert.equal(f.strike('fire', 1, 1, 0.4).steam.length, 1, 'water does not burn');
  assert.equal(f.cells.size, 0);
  f.strike('ice', 2, 0, 0.4); assert.equal(f.kindAt(2, 0), 'ice');
  f.strike('fire', 2, 0, 0.4); assert.equal(f.kindAt(2, 0), 'wet', 'ice melts');
  f.strike('fire', 2, 0, 0.4); assert.equal(f.kindAt(2, 0), null, 'wet ground dries');
  f.strike('fire', 2, 0, 0.4); assert.equal(f.kindAt(2, 0), 'fire');
  assert.equal(f.strike('water', 2, 0, 0.4).steam.length, 1); assert.equal(f.kindAt(2, 0), 'wet', 'water puts it out');
  f.strike('ice', 2, 1, 0.4); f.strike('water', 2, 1, 0.4); assert.equal(f.kindAt(2, 1), 'ice');
  f.strike('fire', 0, 2, 0.4); run(f, GROUND.fire.snow + 0.1);
  assert.equal(f.kindAt(0, 2), 'wet', 'snow melts'); assert.ok(!f.scorched.has('0,2'));
});

test('an effect fills out from where it struck and does not pass a wall', () => {
  const { f } = field(['..#..', '..#..', '..#..']);
  f.strike('ice', 1, 1, 5);
  assert.deepEqual(kinds(f, 'ice'), ['0,0', '0,1', '0,2', '1,0', '1,1', '1,2']);
  assert.deepEqual(f.strike('ice', 2, 1, 5).changed, [], 'nothing lies in a wall');
});

test('lightning runs through joined water only, and ice breaks the way', () => {
  const { f } = field(['~~~~~..~~']);
  assert.deepEqual(f.strike('thunder', 0, 0, 0.4).charged.map(c => c.x), [0, 1, 2, 3, 4]);
  assert.equal(f.strike('thunder', 6, 0, 0.4).charged.length, 0, 'dry ground');
  f.strike('ice', 2, 0, 0.4);
  assert.deepEqual(f.strike('thunder', 0, 0, 0.4).charged.map(c => c.x), [0, 1]);
  assert.equal(f.cells.size, 1, 'lightning leaves nothing itself');
  const rain = field(['.......'], { rain: true });
  assert.equal(rain.f.strike('thunder', 3, 0, 0.4).charged.length, 5);
});

test('the ground stays bounded however much is cast', () => {
  const { f } = field(Array.from({ length: 60 }, () => 'g'.repeat(60)));
  for (let k = 0; k < 400; k++) { f.strike(['fire', 'ice', 'water'][k % 3], (k * 7) % 60, (k * 13) % 60, 2.4); f.update(0.1); }
  assert.ok(f.cells.size <= GROUND.maxCells); assert.ok(f.fires() <= GROUND.maxFire); assert.ok(f.scorched.size <= GROUND.maxScorch);
});

test('an element comes from the database number, not from the picture a bite borrows', () => {
  const skill = (element_id, extra = {}) => ({ __class: 'RPG::Skill', id: 900, hit_type: 2, note: '', damage: { type: 1, element_id }, ...extra });
  assert.deepEqual([3, 12, 4, 5, 6, 1, 0, 9, 10, 15].map(el => groundElement(skill(el))), ['fire', 'fire', 'ice', 'thunder', 'water', null, null, null, null, null]);
  assert.equal(groundElement(null), null);
});

// ---- in a fight, with the real combat's damage ----
const T0 = 2816, BARE = T0, GRASS = T0 + 48, WATER = 2048, SNOW = T0 + 96;
function world(t, rows, { hp = 1000 } = {}) {
  const old = { ...G }, data = { ...$data };
  const w = rows[0].length, h = rows.length, flags = new Uint16Array(8192);
  flags[BARE] = 1 << 12; flags[GRASS] = 2 << 12; flags[WATER] = 4 << 12; flags[SNOW] = 7 << 12;
  const cells = new Uint16Array(w * h * 4);
  rows.forEach((r, y) => [...r].forEach((c, x) => { cells[x + y * w] = { g: GRASS, '~': WATER, '*': SNOW }[c] || BARE; }));
  const grid = new MapGrid({ width: w, height: h, data: { data: cells } }, { flags: { data: flags }, tileset_names: [] });
  const map = { grid, width: w, height: h, loopX: false, loopY: false, playerChar: { fx: 0, fy: 0 }, wrapX: x => x, wrapY: y => y, nearX: x => x, nearY: y => y, validW: (x, y) => grid.valid(x, y) };
  const battler = (mat, extra = {}) => ({ mat, hp, mhp: hp, mp: 0, mmp: 0, mdr: 1, pdr: 1, grd: 1, states: [], rates: {}, isState: () => false, certainty: () => false,
    featuresSet: () => [], featureObjects: () => [], elementRate(el) { return this.rates[el] ?? 1; }, atkElements: () => [], ...extra });
  const player = battler(100), popups = [], sounds = [];
  Object.assign($data, { states: [] });
  const at = { fx: 0, fy: 0 };
  Object.assign(G, { map, time: 1, vr: false, coop: null, terrain: null, scripts: {}, settings: { groundMagic: true, showDamage: true },
    floorAt: () => 0, solidTopAt: (x, y) => (rows[y]?.[x] === '#' ? 2 : -Infinity), seAt: (name, volume, pitch) => ({ name, volume, pitch }),
    audio: { playSe: se => sounds.push(se.name) }, screen: { hurtFlash() {}, playAnimationOn() {} }, input: { haptic() {} },
    state: { party: { leader: () => player }, system: {} }, player: { invuln: 0, aloft: () => false, headWorld: out => out.set((at.fx + 0.5) * T, 1.6, (at.fy + 0.5) * T) } });
  const combat = Object.assign(Object.create(CombatSystem.prototype), { root: new THREE.Group(), enemies: [], symbols: new Map(), puppets: new Map(), battles: [], projectiles: [], fx: [],
    allies: { struckable: () => [] }, spawnGlow() {}, popup: (p, text) => popups.push(text), popupAtPlayer: text => popups.push(text) });
  const gm = combat.groundMagic = new GroundMagic(combat, { random: () => 0.99 });
  G.combat = combat;
  const enemy = (fx, fy, extra = {}) => {
    const e = { fx, fy, r: 0.3, hr: 0.3, h: 1.8, alive: true, mesh: {}, battle: {}, b: battler(100), drawBar() {}, worldPos: out => out.set((fx + 0.5) * T, 0, (fy + 0.5) * T), ...extra };
    combat.enemies.push(e); return e;
  };
  t.mock.method(combat, 'checkEnemyDeath', e => { if (e.b.hp <= 0) e.alive = false; });
  t.after(() => { gm.clear(); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); for (const k of Object.keys($data)) if (!(k in data)) delete $data[k]; Object.assign($data, data); });
  const go = s => { for (let k = 0; k < Math.round(s / 0.05); k++) gm.update(0.05, false); };
  return { gm, combat, player, at, enemy, popups, sounds, go, map, spot: (x, y) => new THREE.Vector3((x + 0.5) * T, 1, (y + 0.5) * T) };
}
const spell = (element_id, formula = 'a.mat * 5', extra = {}) => ({ __class: 'RPG::Skill', id: 900, name: 'Synthetic', note: '', scope: 1, repeats: 1, hit_type: 2, success_rate: 100, effects: [], animation_id: 0,
  damage: { type: 1, formula, variance: 0, element_id }, ...extra });

test("the map's own terrain tags say what is grass, water, snow and wall", t => {
  world(t, ['.g~*#']);
  const env = mapGround();
  assert.deepEqual([0, 1, 2, 3].map(x => { const c = env.at(x, 0); return [c.grass, c.water, c.snow]; }), [[false, false, false], [true, false, false], [false, true, false], [false, false, true]]);
  assert.equal(env.at(4, 0), null); assert.equal(env.at(9, 0), null);
  G.terrain = { setAt: () => ({}) };
  assert.equal(env.at(1, 0).grass, false, 'a stage set over the grass does not burn');
});

test('flames burn by the caster and the target: resistances count, and stepping out in time costs nothing', t => {
  const w = world(t, ['.........']);
  const weak = w.enemy(3, 0), proof = w.enemy(4, 0), away = w.enemy(8, 0);
  weak.b.rates[3] = 2; proof.b.rates[3] = 0;
  w.gm.strike(spell(3), w.spot(3, 0), 1.2, { user: w.player });
  w.go(BURN_GRACE - 0.1); assert.equal(weak.b.hp, 1000, 'a moment to get out');
  w.go(0.2); assert.equal(weak.b.hp, 1000 - 500 * 2 * 0.12);
  w.go(BURN_EVERY); assert.equal(weak.b.hp, 1000 - 2 * 500 * 2 * 0.12);
  assert.equal(proof.b.hp, 1000); assert.equal(away.b.hp, 1000);
});

test('the player burns too, a bounded share at a time and never to death', t => {
  const w = world(t, ['gggg']);
  const foe = w.enemy(3, 0), huge = spell(3, '99999');
  w.gm.strike(huge, w.spot(0, 0), 0.4, { user: foe.b, e: foe });
  w.go(BURN_GRACE + 0.1); assert.equal(w.player.hp, 950);
  w.player.hp = 1; w.go(BURN_EVERY); assert.equal(w.player.hp, 1);
});

test("an enemy's own flames spare it, others in them burn, and one not fighting is left alone", t => {
  const w = world(t, ['.....']);
  const caster = w.enemy(1, 0), other = w.enemy(2, 0), sleeper = w.enemy(3, 0, { battle: null }), flier = w.enemy(2, 0, { hover: 1.2 });
  w.gm.enemyArea(caster, spell(3), { x: 2.5 * T, z: 0.5 * T, w: 3 * T });
  w.go(1);
  assert.equal(caster.b.hp, 1000); assert.ok(other.b.hp < 1000); assert.equal(sleeper.b.hp, 1000); assert.equal(flier.b.hp, 1000);
});

test('a spell of the player is not lit under their own feet', t => {
  const w = world(t, ['.....']);
  w.at.fx = 2;
  w.gm.burst(spell(3), w.spot(2, 0), 1.6 * T);
  assert.deepEqual(kinds(w.gm.field, 'fire'), ['1,0', '3,0']);
});

test('ice slows walking for both sides, but not a flier or one ice cannot touch', t => {
  const w = world(t, ['......']);
  const e = w.enemy(1, 0), flier = w.enemy(1, 0, { hover: 1 }), immune = w.enemy(1, 0);
  immune.b.rates[4] = 0; w.at.fx = 1;
  assert.equal(w.gm.enemyPace(e), 1);
  w.gm.strike(spell(4), w.spot(1, 0), 0.4, { user: w.player });
  assert.ok(w.gm.enemyPace(e) < 1); assert.equal(w.gm.enemyPace(flier), 1); assert.equal(w.gm.enemyPace(immune), 1);
  assert.ok(w.gm.playerPace(1, 0) < 1); assert.equal(w.gm.playerPace(3, 0), 1);
  G.map.loopX = G.map.loopY = true;
  const x = e.fx; w.combat.moveEnemyToward(e, 5, 0, 1, false);
  assert.ok(e.fx - x > 0.5 && e.fx - x < 0.6, 'through the real enemy movement');
});

test('lightning strikes everyone in the same water once a bolt, whoever it hit itself aside', t => {
  const w = world(t, ['~~~~..~']);
  const hit = w.enemy(0, 0), near = w.enemy(3, 0), dry = w.enemy(4, 0), pool = w.enemy(6, 0);
  w.at.fx = 1;
  for (let k = 0; k < 3; k++) w.gm.landed(hit, spell(5));
  assert.equal(hit.b.hp, 1000); assert.equal(near.b.hp, 1000 - 500 * 0.35); assert.equal(dry.b.hp, 1000); assert.equal(pool.b.hp, 1000);
  assert.equal(w.player.hp, 920, 'the caster stands in it too');
  w.go(1); w.gm.landed(hit, spell(5));
  assert.equal(near.b.hp, 1000 - 2 * 500 * 0.35);
});

test('real shots leave their element where they end; a guarded, high or healing one does not', t => {
  const w = world(t, ['......#.'], { hp: 1e6 });
  const shot = (usable, x, extra = {}) => {
    const p = { life: 0, owner: 'player', usable, mesh: new THREE.Mesh(), vel: new THREE.Vector3(8, 0, 0), menuWeaponContext: null, ...extra };
    p.mesh.position.copy(w.spot(x, 0)); if (extra.y) p.mesh.position.y = extra.y;
    w.combat.projectiles = [p]; w.combat.finishProjectiles();
    const lit = kinds(w.gm.field, 'fire'); w.gm.field.clear(); return lit;
  };
  assert.deepEqual(shot(spell(3), 3), ['3,0']);
  assert.deepEqual(shot(spell(3), 6), ['5,0'], 'at the foot of the wall it met, on this side');
  assert.deepEqual(shot(spell(3), 3, { y: 6 }), []);
  assert.deepEqual(shot(spell(1), 3), []);
  const foe = w.enemy(0, 0);
  assert.deepEqual(shot(null, 3, { owner: 'enemy', enemy: foe, skill: spell(3) }), ['3,0']);
  assert.deepEqual(shot(null, 3, { owner: 'enemy', enemy: foe, skill: spell(3), shielded: true }), []);
  assert.deepEqual(shot(spell(3), 3, { owner: 'peer' }), []);
});

test('it does nothing while turned off or in co-op, pauses with the game and goes with the map', t => {
  const w = world(t, ['gggg']);
  const strike = () => w.gm.strike(spell(3), w.spot(2, 0), 0.4, { user: w.player });
  G.settings.groundMagic = undefined; assert.equal(strike(), null);
  G.settings.groundMagic = true; G.coop = { active: true }; assert.equal(strike(), null); assert.equal(w.gm.enemyPace(w.enemy(2, 0)), 1);
  G.coop = null; strike(); assert.equal(w.gm.field.fires(), 1);
  for (let k = 0; k < 400; k++) w.gm.update(0.05, true);
  assert.equal(w.gm.field.fires(), 1); assert.equal(w.gm.time, 0);
  assert.equal(w.combat.root.getObjectByName('flame').count, 3);
  G.settings.groundMagic = false; w.gm.update(0.05, false);
  assert.ok(w.gm.field.empty); assert.equal(w.combat.root.children.length, 0);
});

test('the view draws one batch per kind, follows a looping map and frees what it made', () => {
  const { f } = field(['gg~..']), parent = new THREE.Group(), view = new GroundMagicView(parent);
  f.strike('ice', 3, 0, 0.4); f.strike('water', 4, 0, 0.4); f.strike('fire', 0, 0, 0.4);
  f.scorched.set('1,0', { x: 1, y: 0 });
  const draw = (dx, placeKey) => view.update(f, { time: 1, bright: 1, place: (x, y) => [x + dx, y], placeKey, floorAt: () => 0.5 });
  draw(0, 'a');
  const L = view.layers, m = new THREE.Matrix4(), at = name => { L[name].mesh.getMatrixAt(0, m); return new THREE.Vector3().setFromMatrixPosition(m); };
  assert.deepEqual(['scorch', 'wet', 'ice', 'flame', 'charge'].map(k => L[k].mesh.count), [2, 1, 1, 3, 0]);
  assert.equal(at('ice').x, 3.5 * T); assert.ok(at('ice').y > 0.5 && at('ice').y < 0.55);
  draw(20, 'b'); assert.equal(at('ice').x, 23.5 * T);
  let freed = 0;
  for (const l of Object.values(L)) { l.mesh.geometry.addEventListener('dispose', () => freed++); l.mesh.material.addEventListener('dispose', () => freed++); }
  view.dispose();
  assert.equal(freed, 12); assert.equal(parent.children.length, 0);
});

test('the options menu turns it on and off, on for a new player, named in every language', async t => {
  const { UI } = await import('../src/ui/ui.js');
  const old = G.settings, save = G.saveSettings;
  t.after(() => { G.settings = old; G.saveSettings = save; });
  assert.equal(old.groundMagic, true);
  G.settings = {}; G.saveSettings = () => {};
  const source = readFileSync(new URL('../src/ui/i18n.js', import.meta.url), 'utf8');
  for (const key of ['마법이 땅에 남음', '불은 풀을 태우며 번지고']) {
    const row = source.split(/\r?\n/).find(l => l.startsWith(`  ['${key}`));
    assert.equal(new Set(row.match(/'[^']+'/g)).size, 5, key);
  }
  let opened;
  const ui = Object.assign(Object.create(UI.prototype), { list: { open: (title, items, o) => { opened = { items, o }; } } });
  ui.showOptionsMenu();
  const press = () => { const i = opened.items.findIndex(it => it.id === 'groundMagic'); opened.o.onSelect(i, opened.items[i]); };
  press(); assert.equal(G.settings.groundMagic, true);
  press(); assert.equal(G.settings.groundMagic, false);
});
