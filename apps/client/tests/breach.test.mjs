import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G, applySettings } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { blastArrival } from '../src/world/cheat-forms.js';
import { blastRadii, footprint, impact } from '../src/combat/impact.js';
import { criticalImpact, swingWear } from '../src/game/destruction-library.js';
import { planBreach, canWalk, wallToughness, tunnelGeometry, setHoles, BREACH, HOLE } from '../src/world/tunnels.js';
import { PIT, planCrater, dig, dip, dipOf, craterGeometry } from '../src/world/craters.js';
import { DUG, FLAT, LAND, showLand } from '../src/world/land.js';

globalThis.addEventListener ||= () => {};
const { Breach } = await import('../src/combat/breach.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const { sheetOf, cheatOf } = await import('../src/world/cheat-forms.js');
const { ActionEnemy, CombatSystem } = await import('../src/combat/combat.js');
const { MapGrid } = await import('../src/world/mapmesh.js');
const { edgeOpenCached, clearEdgeCache, lineOfSight } = await import('../src/world/collision.js');
const { GameMap, PlayerChar } = await import('../src/world/gamemap.js');
const { GameEvent } = await import('../src/entities/character.js');
const { Player } = await import('../src/entities/player.js');
const T = 1.5, FLOOR = 2816, WALL = 2864, WATER = 2048;
const STEP = { 2: [0, 1], 4: [-1, 0], 6: [1, 0], 8: [0, -1] };

// a drawn place: # wall, ~ water, . floor
function place(t, rows, { events = [], loop = false, settings = {} } = {}) {
  const old = { ...G };
  t.after(() => { setHoles([]); showLand(FLAT); clearEdgeCache(); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  const w = rows[0].length, h = rows.length, data = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  data.fill(FLOOR, 0, w * h); flags[0] = 16; flags[WALL] = flags[WATER] = 15;
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') data[x + y * w] = WALL; if (c === '~') data[x + y * w] = WATER; }));
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: ['', '', '', '', '', '', '', '', ''], flags: { data: flags } });
  const solid = (x, y) => rows[y]?.[x] === '#';
  const map = Object.create(GameMap.prototype);
  Object.assign(map, { grid, loopX: loop, loopY: false, eventList: events, playerChar: { fx: 0, fy: 0, direction: 2, moveto(x, y) { this.fx = x; this.fy = y; } }, blockedCells: null });
  map.tilesAt = () => undefined;
  const mesh = { isSolid: solid, isStackCell: () => false, isPit: () => false, isSlope: () => false, solidHeight: () => 2, lyingCells: [], floorAt: () => 0, solidTopAt: (x, y) => (solid(x, y) ? 2 : -Infinity) };
  Object.assign(G, { map, settings: { breakWalls: true, ...settings }, coop: null, terrain: null, arena: null, state: { sw: () => false }, view: { mesh, analysis: { exits: [] } }, scenery: null, input: null,
    seAt: name => ({ name }), audio: { playSe() {} }, player: { teleportTo(x, y) { this.at = [x, y]; } } });
  const breach = new Breach({ root: new THREE.Group(), enemies: [], spawnGlow() {} }, { palette: () => [[120, 110, 100]] });
  G.breach = breach;
  G.floorAt = (fx, fy) => breach.floorAt(fx, fy) ?? 0;
  G.solidTopAt = (x, y) => (breach.cell(x, y) ? -Infinity : mesh.solidTopAt(x, y));
  breach.crack = () => {};                                  // (its drawing needs a page)
  clearEdgeCache();
  // a blow at the wall one stands before
  const blow = (x, y, d, power = 3) => { breach.time += 1; const [dx, dy] = STEP[d]; return breach.hit(new THREE.Vector3((x + 0.5 + dx * 0.4) * T, 1.2, (y + 0.5 + dy * 0.4) * T), { x: dx, y: 0, z: dy }, power); };
  const boom = (x, y, r = 3) => { breach.time += 1; return breach.crater({ x: (x + 0.5) * T, z: (y + 0.5) * T }, r); };
  return { breach, map, mesh, blow, boom };
}
const ROOMS = ['#######', '#..#..#', '#..#..#', '#.....#', '#######'];      // two rooms joined at the bottom
const SHUT = ['#######', '#..#..#', '#..#..#', '#..#..#', '#######'];       // ... not joined

test('ordinary rooms prepare the exposed ground before the first wall falls', t => {
  const { breach } = place(t, SHUT);
  const prepared = [];
  G.three = { renderer: { isWebGPURenderer: true }, scene: new THREE.Scene() };
  G.shaders = { ahead(sample) {
    assert.equal(sample.material, breach.chaos.material);
    assert.deepEqual(Object.keys(sample.geometry.attributes).sort(), ['color', 'normal', 'position', 'uv']);
    prepared.push(sample.receiveShadow);
  } };
  breach.startChaos();
  breach.startChaos();
  assert.deepEqual(prepared, [true, false]);
  assert.equal(breach.chaos.cells.size, 0);
  breach.clear();
});

test('Chaos is permanent on supported maps across arrivals, rest and legacy settings', t => {
  assert.ok(!('chaos' in G.settings));
  const { breach, map, blow } = place(t, SHUT);
  applySettings({ chaos: true, groundMagic: false });
  applySettings({ chaos: false, breakWalls: false });
  assert.deepEqual(G.settings, { groundMagic: false, breakWalls: false });
  const combat = Object.assign(Object.create(CombatSystem.prototype), {
    breach, reset: () => breach.clear(), reviveEnemies() {}, symbols: new Map(),
  });
  G.state.system = {};
  G.saveSettings = () => assert.fail('map lifecycle wrote settings');
  map.playerChar.moveto(2, 1);
  map.transferring = true;
  combat.onMapLoaded();
  map.transferring = false;
  assert.ok(breach.chaos?.on);
  assert.ok(blow(2, 1, 6, 4));
  assert.ok(breach.cell(3, 1));
  combat.restAtBonfire();
  assert.ok(breach.chaos?.on);
  assert.equal(breach.cell(3, 1), null);
  G.settings.chaos = false; // even a stale in-memory value cannot disable destruction
  combat.onMapLoaded();
  assert.ok(breach.chaos?.on);
  G.coop = { active: true };
  combat.onMapLoaded();
  assert.ok(!breach.chaos);
  G.coop = null;
  map.loopY = true;
  combat.onMapLoaded();
  assert.ok(!breach.chaos);
  map.loopY = false;
  combat.onMapLoaded();
  assert.ok(breach.chaos?.on);
  breach.clear();
});

test('solo demolition resumes after temporary restrictions and keeps existing damage on stage return', t => {
  const { breach, map, blow } = place(t, SHUT);
  G.swim = { swimming: true };
  breach.startChaos();
  assert.ok(!breach.chaos);
  map.playerChar.moveto(2, 1);
  G.swim.swimming = false;
  breach.update(0, true);
  assert.deepEqual(breach.chaos.home, [2, 1]);
  assert.ok(blow(2, 1, 6, 4));
  G.terrain = { set: true };
  breach.update(0, true);
  assert.equal(breach.chaos.on, false);
  G.terrain = null;
  breach.update(0, true);
  assert.ok(breach.cell(3, 1));
  for (const role of ['active', 'phantom']) {
    G.coop = { [role]: true };
    breach.update(0, true);
    assert.ok(!breach.chaos);
    G.coop = null;
    breach.update(0, true);
    assert.ok(breach.chaos?.on);
    assert.equal(breach.cell(3, 1), null);
  }
  breach.clear();
});

test('Chaos wears down a sealed wall, opens both axes and restores a safe return point', t => {
  const { breach, map, blow } = place(t, ['.......', '...#...', '.......']);
  Object.assign(map.playerChar, { fx: 2, fy: 1 });
  breach.startChaos();
  assert.ok(breach.chaos?.on);
  for (let i = 0; i < 3; i++) {
    assert.equal(blow(2, 1, 6, 1), true);
    assert.equal(lineOfSight(2, 1, 4, 1), false);
    assert.equal(map.playerEdgePassable(2, 1, 6), false);
  }
  assert.equal(blow(2, 1, 6, 1), true);
  assert.equal(breach.worn.size, 0);
  breach.chaos.update();
  assert.equal(breach.holes.length, 0);
  assert.equal(breach.chaos.plots.size, 1);
  assert.equal(map.playerEdgePassable(3, 0, 2), true);
  assert.equal(lineOfSight(2, 1, 4, 1), true);
  assert.equal(G.solidTopAt(3, 1), -Infinity);
  assert.deepEqual(breach.outside(3, 1), [2, 1]);
  map.playerChar.fx = 3;
  breach.undo(-Infinity, []);
  assert.ok(breach.cell(3, 1));
  breach.clear({ step: true });
  assert.deepEqual(G.player.at, [2, 1]);
  assert.equal(lineOfSight(2, 1, 4, 1), false);
  assert.equal(map.playerEdgePassable(2, 1, 6), false);
});

test('full charge breaks one wall at level 38, respects starter stats and rewinds the opening', t => {
  const { breach, map } = place(t, SHUT);
  const actor = { atk: 107, mat: 67, level: 38 };
  G.state.party = { leader: () => actor };
  map.playerChar.moveto(2, 1);
  breach.startChaos();
  const head = new THREE.Vector3(2.5 * T, 1.2, 1.5 * T), aim = new THREE.Vector3(1, 0, 0);
  const strike = power => breach.chaos.ray(head, aim, 2, 0, power);
  for (const [power, needed] of [[1, 4], [2, 2], [swingWear(0.5), 2], [swingWear(1), 1]]) {
    for (let n = 0; n < needed; n++) {
      assert.equal(map.playerEdgePassable(2, 1, 6), false);
      assert.equal(strike(power), true);
    }
    assert.equal(map.playerEdgePassable(2, 1, 6), true);
    breach.undo(-Infinity, []);
    assert.equal(map.playerEdgePassable(2, 1, 6), false);
    assert.equal(breach.worn.size, 0);
  }
  Object.assign(actor, { atk: 45, mat: 10, level: 1 });
  strike(swingWear(1));
  assert.equal(map.playerEdgePassable(2, 1, 6), false);
  breach.clear();
});

test('a charged ground stroke deepens one furrow without lengthening its path', t => {
  const { breach } = place(t, SHUT);
  breach.startChaos();
  const cuts = [];
  breach.trenchesSoon = list => cuts.push(...list);
  const head = new THREE.Vector3(1.5 * T, 1.5, 2.5 * T);
  const stroke = { x: head.x, y: 0, z: head.z - 0.5, n: [1, 0, 0], d: [0, 0, -1] };
  for (const power of [1, swingWear(1)]) assert.ok(breach.furrow(stroke, head, 0, power));
  assert.deepEqual(cuts.map(([, c]) => [c.half, c.r, c.depth]), [[0.72, 0.3, 0.3], [0.72, 0.6, 0.6]]);
  breach.clear();
});

test('starter stats chip stone, stronger stats open it, and mending removes unfinished wear', t => {
  const { breach, blow } = place(t, SHUT);
  const actor = { atk: 10, mat: 10, level: 1 };
  G.state.party = { leader: () => actor };
  breach.startChaos();
  const count = () => {
    let hits = 0;
    while (!breach.cell(3, 1) && hits < 20) { blow(2, 1, 6, 2); hits++; }
    return hits;
  };
  blow(2, 1, 6, 2);
  assert.equal(breach.worn.size, 1);
  breach.undo(-Infinity, []);
  assert.equal(breach.worn.size, 0);
  const weak = count();
  assert.ok(weak > 3 && weak < 20);
  breach.undo(-Infinity, []);
  actor.atk = 220;
  assert.ok(count() < weak);
  breach.clear();
});

test('Chaos keeps native encounter and difficulty stats independent of player growth', t => {
  const { breach, map } = place(t, Array(9).fill('.........'));
  const old = $data.enemies;
  t.after(() => { $data.enemies = old; });
  let difficulty = 0;
  G.scripts = { difficulty: { variable: 60, rows: [2, 1, 1.75, 1.3, 1.75, 1.3, 1.2, 1].map(n => [1, n]) } };
  G.state.v = id => id === 60 ? difficulty : 0;
  const params = [800, 60, 100, 50, 100, 50, 100, 40];
  $data.enemies = [null, { params, features: [], note: '', battler_name: 'Fixture' }];
  t.mock.method(ActionEnemy.prototype, 'build', async () => {});
  const hero = { level: 1, atk: 10, mat: 10 };
  Object.assign(G.state, { party: { leader: () => hero }, system: { battleCount: 0 } });
  G.player.headWorld = p => p.set(0, 1, 0);
  breach.startChaos();
  const combat = Object.assign(Object.create(CombatSystem.prototype), {
    breach, root: new THREE.Group(), battles: [], enemies: [], symbols: new Map(),
    battleStart() {}, battleMusicStart() {}, isBossFight: () => false, skillLook: () => null,
  });
  const event = {};
  const spawn = () => new ActionEnemy(combat, null, 1, 4, 4, { dormant: true });
  map.mapId = 2;
  const field = spawn();
  const weak = blastRadii(34), enemyImpact = impact(2, field.b);
  combat.symbols.set(event, { enemy: field });
  assert.equal(field.b.hp, 800);
  assert.equal(field.b.atk, 100);
  const hit = { __class: 'RPG::Skill', hit_type: 1, damage: { type: 1, formula: 'a.atk * 4 - b.def * 2' } };
  const target = { def: 30, pdr: 1 };
  assert.equal(combat.computeDamage(field.b, target, hit), 340);
  field.b.hp = 350;
  Object.assign(hero, { level: 999, atk: 10000, mat: 10000, bareParam: () => 10000 });
  assert.equal(spawn().b.atk, 100);
  assert.ok(blastRadii(34).outer > weak.outer);
  const troop = { members: [{ enemy_id: 1, x: 0 }, { enemy_id: 1, x: 1, hidden: true }] };
  const battle = combat.startBattle({ event, troop });
  assert.equal(field, battle.enemies[0]);
  assert.equal(field.b.hp, 350);
  assert.equal(combat.computeDamage(field.b, target, hit), 340);
  for (const e of battle.enemies) {
    assert.deepEqual(params.map((_, i) => e.b.param(i)), params);
    assert.equal(impact(2, e.b), enemyImpact);
  }
  map.mapId = 339;
  assert.equal(spawn().b.atk, 100, 'the same enemy gets no extra regional multiplier');
  const strong = blastRadii(34);
  difficulty = 1;
  const deeper = spawn();
  assert.deepEqual(params.map((_, i) => deeper.b.param(i)), [1600, 60, 175, 65, 175, 65, 120, 40]);
  assert.equal(deeper.b.hp, 1600);
  assert.deepEqual(blastRadii(34), strong);
  assert.equal(combat.computeDamage(field.b, target, hit), 640);
  assert.equal(combat.computeDamage(field.b, target, { ...hit, damage: { type: 1, formula: '100' } }), 100);
  for (const e of battle.enemies) {
    assert.deepEqual(params.map((_, i) => e.b.param(i)), [1600, 60, 175, 65, 175, 65, 120, 40]);
  }
  assert.equal(combat.actionPace(field), 1 + 0.45 * 95 / 245);
  const spell = { hit_type: 2, scope: 2, repeats: 1 };
  field.r = 0.3;
  const plan = combat.planAttack(field, spell, 'area');
  const radius = 4.16;
  assert.equal(plan.r, radius);
  assert.equal(combat.pointInPlan(field, plan, { x: 4, z: 0 }, 0), true);
  assert.equal(combat.pointInPlan(field, plan, { x: radius + 0.01, z: 0 }, 0), false);
  field.b.addBuff(4, 10);
  assert.ok(combat.planAttack(field, spell, 'area').r > plan.r, 'a MAT buff enlarges the next spell');
  assert.equal(plan.r, radius);
  field.b.eraseBuff(4);
  const swing = combat.planAttack(field, { hit_type: 1 }, 'melee');
  assert.ok(swing.r > 5.5 + field.r * T);
  assert.equal(combat.planAttack(field, { hit_type: 0 }, 'area').r, 8 + field.r * T);
  difficulty = 0;
  for (const mode of [{ coop: { active: true } }, { coop: { phantom: true } }, { terrain: { set: true } }]) {
    Object.assign(G, { coop: null, terrain: null }, mode);
    assert.deepEqual(params.map((_, i) => field.b.param(i)), params);
    assert.equal(field.b.hp, 350);
    assert.equal(combat.actionPace(field), 1);
    assert.equal(combat.planAttack(field, spell, 'area').r, 3.2);
  }
  G.terrain = null;
  breach.clear();
  assert.equal(field.b.atk, 100);
  assert.equal(plan.r, radius, 'a committed attack keeps its warning');
});

test('Chaos keeps growing past full reach and applies projectile wear from the actual shooter', t => {
  const { breach } = place(t, ROOMS);
  const hero = { level: 99, atk: 1000, mat: 1000 };
  G.state.party = { leader: () => hero };
  assert.equal(impact(2), 1.25);
  assert.equal(footprint(2), 1);
  breach.startChaos();
  const high = footprint(2);
  assert.ok(high > 1.5 && high <= 2);
  const caster = { level: 1, atk: 1000, mat: 5 };
  const shot = type => breach.hit(new THREE.Vector3(3 * T - 0.1, 1.2, 1.5 * T), { x: 1, y: 0, z: 0 }, 2, 0.9, { hit_type: type }, null, caster);
  assert.ok(shot(2));
  assert.equal([...breach.worn.values()][0].wear, 2 * impact(2, caster));
  assert.ok(!breach.cell(3, 1));
  assert.ok(shot(1));
  assert.ok(breach.cell(3, 1));
  breach.clear();
});

test('critical impacts wear nearby stone, merge same-frame ground jobs and rewind for either caster', t => {
  const ev = barrier(2, 2, 1);
  const { breach } = place(t, ROOMS, { events: [ev] });
  breach.startChaos();
  const actor = { level: 1, atk: 45, mat: 10 }, caster = { level: 38, atk: 107, mat: 67 };
  G.state.party = { leader: () => actor };
  const skill = { hit_type: 1, damage: { type: 1 } };
  const spot = new THREE.Vector3(2.5 * T, 0, 1.5 * T);
  const dents = [];
  breach.craterSoon = (...args) => dents.push(args);
  const strike = (charge, enemy) => {
    criticalImpact({ breach }, skill, spot, charge, enemy);
    breach.chaos.work.finish();
  };
  strike(0, caster); strike(0, caster);
  assert.equal(dents.length, 1);
  assert.equal(dents[0][3].caster, caster);
  assert.equal(breach.chaos.barriers.size, 0);
  assert.equal(ev.starts, 0);
  assert.ok(!breach.cell(3, 1));
  strike(0, caster);
  assert.ok(breach.cell(3, 1));
  breach.undo(-Infinity, []);
  assert.ok(!breach.cell(3, 1));
  strike(1);
  assert.equal(dents.length, 2);
  assert.equal(dents[1][1], 1.1);
  assert.ok(!breach.cell(3, 1), 'the starter uses their own weaker impact');
  breach.clear();
});

test('critical terrain contacts lower real footing and rewind removes both the dent and its batch', t => {
  const { breach } = place(t, Array(20).fill('.'.repeat(20)));
  breach.startChaos();
  const at = { x: 10.5 * T, z: 10.5 * T, y: 0 };
  const skill = { hit_type: 2, damage: { type: 1 } };
  const caster = { atk: 107, mat: 67, level: 38 };
  G.state.party = { leader: () => caster };
  for (const source of [undefined, caster]) {
    criticalImpact({ breach }, skill, at, 0, source);
    criticalImpact({ breach }, skill, at, 0, source);
    breach.chaos.work.finish(); breach.works.finish();
    assert.equal(breach.craters.length, 1);
    assert.ok(G.floorAt(10, 10) < 0);
    breach.undo(-Infinity, []);
    assert.equal(G.floorAt(10, 10), 0);
    assert.equal(breach.craters.length, 0);
  }
  breach.clear();
});

test('enemy blasts use their own stats and cannot trigger gates or player rubble damage', t => {
  const ev = barrier(2, 2, 1);
  const { breach } = place(t, ROOMS, { events: [ev] });
  const hero = { level: 99, atk: 1000, mat: 1000 };
  G.state.party = { leader: () => hero };
  breach.startChaos();
  breach.chaos.crush = () => assert.fail('enemy wall impact cast a player hit');
  const combat = Object.assign(Object.create(CombatSystem.prototype), { breach, playAreaAnim() {}, showArt() {} });
  const e = { b: { mat: 10, atk: 10, level: 1 } };
  const cast = skill => {
    combat.landArea(e, skill, { x: 3.5 * T, z: 1.5 * T, w: 4 });
    breach.chaos.work.finish();
  };
  const magic = { hit_type: 2, damage: { type: 1 } };
  cast(magic);
  assert.equal([...breach.worn.values()][0].wear, 2 * impact(2, e.b));
  hero.mat = hero.atk = 10;
  e.b.mat = 1000;
  cast(magic);
  assert.ok(breach.cell(3, 1));
  assert.equal(breach.chaos.barriers.size, 0);
  assert.equal(ev.starts, 0);
  breach.undo(-Infinity, []);
  const heavy = { hit_type: 1, damage: { type: 1, formula: 'a.atk * 6' } };
  cast(heavy);
  assert.equal(breach.worn.size, 0);
  e.b.atk = 1000;
  cast(heavy);
  assert.ok(breach.cell(3, 1));
  breach.clear();
});

test('drawn Cleave strikes off-centre invisible edges, wears each stone once and stops at it', t => {
  const { breach, map } = place(t, Array(5).fill('.....##..'));
  map.blockedCells = new Set([3 + 9]);
  G.state.party = { leader: () => ({ atk: 10, mat: 10, level: 1 }) };
  breach.startChaos();
  const magic = new CheatMagic(Object.assign(breach.combat, { breach, allTargets: () => [] }));
  const line = sheetOf(new THREE.Vector3(2.25, 1.2, 3.75), [0.8, 0, -0.6], [0.8, 0, 0.6], 10);
  const cut = () => magic.sever({ c: cheatOf('cleave') }, line, { fast: Infinity, dug: false, things: false });
  cut();
  assert.ok(breach.cell(3, 1));
  assert.equal(breach.worn.size, 5);
  cut(); cut();
  assert.equal(breach.cell(5, 2), null);
  cut();
  assert.ok(breach.cell(5, 2));
  assert.equal(breach.cell(6, 2), null);
  assert.equal(breach.worn.size, 0);
  breach.clear();
});

function masonry(t, rows, opts) {
  const { breach, mesh, map } = place(t, rows, opts);
  const boxes = new Map();
  const box = (x, y) => {
    const k = x + y * map.grid.w;
    if (!boxes.has(k)) {
      const g = new THREE.BoxGeometry(T, 3, T).translate((x + 0.5) * T, 1.5, (y + 0.5) * T);
      g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      boxes.set(k, g);
    }
    return boxes.get(k);
  };
  mesh.solidBaseAt = () => 0;
  mesh.buildingAt = mesh.isSolid;
  mesh.wallParts = (x, y) => [{ geometry: box(x, y), start: 0, count: 36 }];
  mesh.masonry = { material: new THREE.MeshLambertMaterial(), blank: [0.125, 0.25],
    columns: ({ x, y, parts }) => [box(x, y).clone().setIndex(new THREE.BufferAttribute(parts[0].saved, 1))] };
  if (opts?.loop) {
    mesh.group = new THREE.Group();
    G.view.loop = { copies: [{ obj: new THREE.Group() }] };
  }
  breach.startChaos();
  const cut = line => {
    breach.chaos.cleave(line, (_, run) => run());
    breach.chaos.work.finish(); breach.chaos.flush();
  };
  t.after(() => { breach.clear(); for (const g of boxes.values()) g.dispose(); mesh.masonry.material.dispose(); });
  return { breach, mesh, map, cut, box };
}

test('Cleave splits connected masonry along the blade, preserves textures and rewinds re-cut pieces', async t => {
  const { breach, mesh, cut, box } = masonry(t, ['...........', '..#####.#..', '...........']);
  const { Breakables } = await import('../src/combat/breakables.js');
  const props = new Breakables(Object.assign(breach.combat, { breach }));
  props.spray = props.sound = () => {};
  const line = sheetOf(new THREE.Vector3(2.25, 1.25, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 14);
  line.stroke = Symbol();
  const original = box(2, 1).index.array.slice();
  cut(line);
  assert.equal(breach.chaos.cells.size, 4);
  assert.ok(!breach.cell(6, 1) && !breach.cell(8, 1));
  assert.equal(breach.chunks.all.length, 4);
  assert.ok(box(2, 1).index.array.every(i => i === original[0]));
  for (const c of breach.chunks.all) {
    assert.equal(c.mesh.material, mesh.masonry.material);
    const { position, uv } = c.mesh.geometry.attributes;
    assert.ok(uv.array.includes(0.125));
    const dist = Array.from({ length: position.count }, (_, i) => c.p.z + position.getZ(i) - line.z);
    assert.ok(dist.every(z => z < 1e-4) || dist.every(z => z > -1e-4));
    assert.ok(Math.abs(c.v.z) > 1);
  }
  const piece = breach.chunks.all[0];
  assert.equal(props.slice(piece, line, breach.chunks, piece.p), false);
  assert.ok(props.slice(piece, { ...line, stroke: Symbol(), n: [1, 0, 0] }, breach.chunks, piece.p));
  assert.equal(breach.chunks.all.length, 5);
  breach.chaos.undo(-Infinity);
  assert.equal(breach.chunks.all.length, 0);
  assert.deepEqual(box(2, 1).index.array, original);
});

test('a crossed drawing quarters the same wall even if both lines arrive during stopped time', t => {
  const { breach } = masonry(t, ['.....', '..#..', '.....']);
  const magic = new CheatMagic(Object.assign(breach.combat, { breach, allTargets: () => [] }));
  const eye = new THREE.Vector3(2.25, 1.25, 2.25);
  const lines = [sheetOf(eye, [0.96, 0, -0.28], [0.96, 0, 0.28], 6),
    sheetOf(eye, [0.96, -0.28, 0], [0.96, 0.28, 0], 6)];
  const s = { c: cheatOf('cleave'), cuts: lines.map(o => ({ o })) };
  const drawing = Symbol();
  for (const o of lines) {
    o.drawing = drawing;
    magic.sever(s, o, { fast: Infinity, dug: false, things: false });
  }
  breach.chaos.work.finish();
  assert.equal(breach.chaos.cells.size, 1);
  assert.equal(breach.chunks.all.length, 4);
  const quarters = breach.chunks.all.map(c => [c.p.y > eye.y, c.p.z > eye.z].join());
  assert.equal(new Set(quarters).size, 4);
});

test('a trellis over water splits without granting a bridge or destroying open water', t => {
  const { breach, mesh, map, cut } = masonry(t, ['......', '..##..', '......']);
  const tile = map.grid.tile.bind(map.grid);
  map.grid.tile = (x, y, layer) => mesh.isSolid(x, y) ? !layer ? WATER : x === 2 && layer === 1 ? 3008 : 0 : tile(x, y, layer);
  cut(sheetOf(new THREE.Vector3(2.25, 1.25, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 6));
  assert.ok(breach.cell(2, 1) && !breach.cell(3, 1));
  assert.ok(breach.chaos.removed(3, 1)?.guarded);
  assert.equal(breach.edge(1, 1, 2, 1), false);
  assert.equal(breach.edge(2, 1, 1, 1), false);
});

test('a shock front reaches near masonry first, launches the rim and excavates the exposed floor', t => {
  const rows = Array(30).fill('.'.repeat(30));
  rows[14] = '.'.repeat(15) + '#...#....#' + '.'.repeat(5);
  const { breach } = masonry(t, rows);
  const c = breach.chaos, at = { x: 14.5 * T, y: 0, z: 14.5 * T };
  const front = { ...blastRadii(12), life: 1 };
  front.excavate = () => breach.craterSoon(at, front.core, null, { great: true, shock: true, quiet: true });
  c.blast(at, front.stone, 7, 2, undefined, front);
  const advance = time => { breach.time = time; c.update(); c.work.finish(); breach.works.finish(); };
  advance(0);
  assert.equal(c.cells.size, 0);
  advance(blastArrival(2, front.outer, front.life));
  assert.ok(c.cell(15, 14) && !c.cell(19, 14));
  assert.equal(breach.craters.length, 0);
  advance(1);
  assert.ok(c.cell(19, 14) && !c.cell(24, 14));
  assert.equal(breach.craters.length, 1);
  assert.equal(breach.craters[0].r, 6);
  assert.ok(breach.floorAt(15, 14) < -0.5);
  assert.ok(breach.chunks.all.some(h => h.building && h.v.x > 2));
  breach.undo(-Infinity, []);
  assert.ok(!c.cells.size && !breach.chunks.all.some(h => h.building));
});

test('a mixed impact digs deeper into sand, respects an exit and leaves stone alone', t => {
  const { breach, map } = place(t, Array(32).fill('.'.repeat(32)));
  const ground = map.grid.tile.bind(map.grid);
  map.grid.tile = (x, y, z) => z === 0 && x >= 16 ? 3584 : ground(x, y, z);
  breach.palette = x => x >= 16 ? [[230, 207, 125]] : [[120, 110, 100]];
  const at = { x: 24, z: 24.75, y: 0 };
  G.view.analysis.exits.push({ x: 18, y: 16 });
  const c = breach.openGround(at, 8, null, { great: true });
  const same = { ...c, sand: null };
  assert.ok(c.sand);
  assert.equal(dipOf(c, 22, at.z), dipOf(same, 22, at.z));
  assert.ok(dipOf(c, 25, at.z) < dipOf(same, 25, at.z) - 0.5);
  assert.equal(Math.abs(dipOf(c, 18.5 * T, at.z)), 0);
  breach.cancelContacts();
  const cut = { way: 0, half: 2, depth: 0.8 };
  const blade = breach.openGround({ ...at, x: 25 }, 0.55, cut);
  assert.ok(dipOf(blade, 25, at.z) < -1);
  breach.cancelContacts();
});

test('Gather debris crossing a map edge cannot sample dug shallows on the next row', async t => {
  const { Water } = await import('../src/world/water.js');
  const { breach, map } = place(t, Array(6).fill('........'));
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({
    getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
  }) } });
  t.after(() => { if (previous) Object.defineProperty(globalThis, 'document', previous); else delete globalThis.document; });
  const waters = [], pixels = new Uint8Array([60, 100, 140, 255]);
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    waters.push({ x, y, y0: 0, wade: true, pixels, parts: [] });
  }
  const water = new Water({ ...G.view.mesh, waters }, map.grid, { pixels: () => null });
  t.after(() => water.dispose());
  water.waves.useGPU = false;
  G.scenery = { water };
  breach.startChaos();
  const hit = x => water.strike((x + 0.5) * T, 2.5 * T, 3, { depth: 2, born: 1, shallows: true });
  hit(0); hit(7);
  const west = breach.floorAt(0, 2), east = breach.floorAt(7, 2);
  assert.ok(west < 0 && east < 0);
  // (8,1) aliases (0,2) and (-1,3) aliases (7,2) in a flattened grid.
  for (const [x, y] of [[8, 1], [-1, 3], [7.5, 1], [-0.501, 3]]) assert.equal(breach.floorAt(x, y), null);
  assert.equal(breach.floorAt(0, 2), west);
  water.mend(1);
  assert.equal(breach.floorAt(0, 2), null);
  assert.equal(breach.floorAt(8, 1), null);
  hit(0);
  assert.ok(breach.floorAt(0, 2) < 0);
  assert.equal(breach.floorAt(8, 1), null);
});

test('looping maps wrap before testing water bounds and tolerate a missing bed', t => {
  const { breach } = place(t, Array(5).fill('........'), { loop: true });
  G.view.loop = { copies: [{}] };
  breach.startChaos();
  const water = { w: 8, h: 5, shallows: true, hollow: new Map([[16, { wade: true }]]), still: () => ({ y: -1 }) };
  G.scenery = { water };
  assert.equal(breach.floorAt(8, 2), -1);
  water.still = () => null;
  assert.equal(breach.floorAt(8, 2), null);
  water.lowered = true;
  water.byCell = new Map([[17, { lake: { surface: -1 }, level: 0 }]]);
  water.still = () => ({ y: -3, level: -1 });
  assert.equal(breach.floorAt(9, 2), -1, 'deep water still supports at the lowered surface');
  assert.equal(breach.floorAt(8, 2), -3, 'dug shallows still support at the bed');
});

test('the bank mesh follows preview and cancellation, and flooded sand accepts another blast', async t => {
  const { Water } = await import('../src/world/water.js');
  const rows = Array.from({ length: 32 }, (_, y) => (y < 16 ? '.' : '~').repeat(32));
  const { breach } = place(t, rows);
  breach.palette = () => [[230, 207, 125]];
  const at = { x: 24.75, y: 0, z: 23.25 }, id = 16 + 16 * 32;
  const water = Object.assign(Object.create(Water.prototype), {
    group: {}, parts: 2, w: 32, h: 32, byCell: new Map(), spots: new Map(), sunk: new Map(),
    open: [], strikes: [], craters: [], waves: { on: false }, strike() {}, stir() {},
    tops: new Map([['c', { murky: false }]]), topMats: new Map(),
    built: b => ({ ...b, dispose() {} }), add: geometry => ({ geometry, removeFromParent() {} }),
  });
  const y = Array(9).fill(-0.2), near = Array(9).fill(0);
  for (let j = 16; j < 32; j++) for (let i = 0; i < 32; i++) {
    water.byCell.set(i + j * 32, { level: -0.09 });
    if (j < 18) water.spots.set(i + j * 32, { level: -0.09, y, near, kind: 'c', tone: [0.1, 0.3, 0.5], first: water.spots.size * 9 });
  }
  const pos = new THREE.BufferAttribute(new Float32Array(water.spots.size * 27).fill(-0.2), 3);
  water.bedMesh = { geometry: { attributes: { position: pos } } };
  G.scenery = { water };
  const bed = () => pos.getY(water.spots.get(id).first + 4);
  const base = bed();
  const small = breach.openGround(at, 2);
  assert.equal(small.r, 2);
  breach.showContacts();
  assert.ok(bed() < base && G.floorAt(16, 15) < -1);
  breach.cancelContacts();
  assert.equal(bed(), base);
  assert.equal(G.floorAt(16, 15), 0);
  const fire = () => breach.craterSoon(at, 8, null, { great: true, quiet: true, scale: 1 });
  fire(); breach.showContacts();
  assert.equal([...breach.contacts][0].r, 8);
  assert.ok(bed() < -1);
  assert.ok(Math.abs(bed() - water.still(at.x, 24.75).y) < 1e-5);
  breach.works.finish();
  const first = G.floorAt(16, 15);
  assert.ok(first < -2);
  assert.ok(water.open.length && water.pools[0].geometry.idx.length);
  assert.ok(water.flooded.has(16 + 15 * 32));
  assert.ok(breach.wet(at));
  fire(); breach.showContacts();
  assert.ok(G.floorAt(16, 15) < first);
  breach.works.finish();
  assert.equal(breach.craters.length, 2);
  assert.ok(G.floorAt(16, 15) < first);
  breach.undo(-Infinity, []);
  assert.equal(bed(), base);
  assert.equal(G.floorAt(16, 15), 0);
  assert.equal(water.open.length, 0);
  assert.equal(water.bankLand, null);
});

test('the first playable cut opens before queued terrain finishes and vanishes on rewind', t => {
  const { breach } = place(t, Array(28).fill('.'.repeat(28)));
  const at = { x: 20.25, z: 20.25, y: 0 };
  const queue = () => breach.craterSoon(at, 16, 'fire', { great: true, shock: true, quiet: true, scale: 1 });
  t.mock.method(breach.works, 'now', (() => { let n = 0; return () => n += 12; })());
  queue();
  breach.advanceGround(0);
  assert.equal(breach.craters.length, 0);
  assert.ok(G.floorAt(13, 13) < -0.3);
  assert.ok(breach.contactMeshes.some(m => m.visible && m.geometry.index.count > 0));
  assert.equal(DUG.dugOn.value, 1);
  breach.rewind(0);
  breach.works.finish();
  assert.equal(G.floorAt(13, 13), 0);
  assert.equal(breach.earth, null);
  assert.equal(DUG.dugOn.value, 0);
  queue();
  breach.works.finish();
  const first = G.floorAt(13, 13);
  assert.ok(first < -4);
  queue();
  breach.advanceGround(0);
  assert.ok(G.floorAt(13, 13) < first);
  // A second hit with identical coverage only changes the displacement.
  const depth = () => {
    const { width, data } = DUG.dugMap.value.image;
    return THREE.DataUtils.fromHalfFloat(data[((13 * 8 + 4) * width + 13 * 8 + 4) * 4]);
  };
  assert.ok(Math.abs(depth() - G.floorAt(13, 13)) < 0.01);
  assert.equal(breach.hiddenGround.length, 0);
  assert.equal(breach.contactMeshes.length, 0);
  const plots = [...breach.earth.userData.plots.values()];
  assert.ok(plots.length && plots.every(m => m.visible && m.geometry.isInstancedBufferGeometry));
  breach.rewind(1);
  breach.works.finish();
  assert.ok(Math.abs(depth() - first) < 0.01);
  // Extending the rim still needs a replacement and must unhide the
  // original plot when that preview is undone.
  breach.craterSoon({ ...at, x: at.x + 3 }, 16, 'fire', { great: true, shock: true, quiet: true, scale: 1 });
  breach.advanceGround(0);
  const old = [...breach.hiddenGround];
  assert.ok(old.length && old.every(m => !m.visible));
  breach.rewind(1);
  breach.works.finish();
  assert.equal(G.floorAt(13, 13), first);
  assert.ok(old.every(m => m.visible));
  assert.equal(breach.craters.length, 1);
  G.view.analysis.exits.push({ x: 13, y: 13 });
  assert.equal(breach.openGround(at, 16), null);
  breach.clear();
});

test('a capped shock publishes its walkable bowl and GPU heights before the first plot is ready', t => {
  const { breach, mesh } = place(t, Array(64).fill('.'.repeat(64)));
  const at = { x: 48.75, z: 48.75, y: 0 };
  G.view.analysis.exits.push({ x: 32, y: 40 });
  mesh.isSlope = (x, y) => x === 24 && y === 32;
  t.mock.method(breach.works, 'now', (() => { let n = 0; return () => n += 12; })());
  const cast = () => breach.craterSoon(at, 100000, 'fire', { great: true, shock: true, scale: 1, quiet: true });
  const sample = (x, y) => {
    const { width, data } = DUG.dugMap.value.image;
    const value = THREE.DataUtils.fromHalfFloat(data[((y * 8 + 4) * width + x * 8 + 4) * 4]);
    const floor = G.floorAt(x, y);
    assert.ok(Math.abs(floor - value) < 0.005, [x, y, floor, value].join(', '));
    return floor;
  };
  cast();
  breach.advanceGround(0);
  assert.equal(breach.craters.length, 0);
  assert.equal([...breach.contacts][0].r, 28);
  const [surface] = breach.contactMeshes;
  assert.ok(surface.geometry.isInstancedBufferGeometry && surface.geometry.instanceCount > 500);
  assert.equal(surface.geometry.getAttribute('position').count, 81);
  assert.equal(surface.frustumCulled, false);
  assert.ok(sample(32, 32) < -4);
  assert.ok(sample(40, 32) < -2);
  const outer = sample(32, 20);
  assert.ok(outer < -1);
  assert.equal(sample(32, 40), 0);
  assert.equal(sample(24, 32), 0);
  assert.equal(sample(60, 32), 0);
  cast();
  breach.advanceGround(0);
  assert.ok(sample(32, 20) < outer);
  assert.equal(surface.parent, null);
  while (!breach.craters.length) breach.works.step();
  breach.showContacts();
  assert.equal(breach.contacts.size, 1);
  const pending = sample(32, 20);
  breach.works.finish();
  assert.equal(breach.craters.length, 2);
  assert.ok(Math.abs(sample(32, 20) - pending) < 0.01);
  assert.equal(sample(32, 40), 0);
  assert.equal(sample(24, 32), 0);
  assert.equal(breach.contactLand, null);
  const plots = () => [...breach.earth.userData.plots.values()];
  assert.ok(plots().length > 0);
  assert.ok(plots().every(m => m.geometry.isInstancedBufferGeometry && m.material === breach.impactSoil));
  const depth = sample(32, 32);
  G.three = { renderer: { capabilities: { maxVertexTextures: 0 } } };
  breach.layEarth();
  assert.ok(plots().every(m => !m.geometry.isInstancedBufferGeometry && m.material === breach.soil));
  assert.equal(sample(32, 32), depth);
  G.three.renderer.capabilities.maxVertexTextures = 8;
  breach.layEarth();
  assert.ok(plots().every(m => m.geometry.isInstancedBufferGeometry));
  assert.equal(sample(32, 32), depth);
  breach.clear();
  assert.equal(DUG.dugOn.value, 0);
});

test('the CPU fallback covers the same live crater without vertex texture sampling', t => {
  const { breach } = place(t, Array(24).fill('.'.repeat(24)));
  G.three = { renderer: { capabilities: { maxVertexTextures: 0 } } };
  breach.craterSoon({ x: 18.75, z: 18.75 }, 9, 'fire', { great: true, scale: 1, quiet: true });
  breach.showContacts();
  assert.ok(G.floorAt(15, 12) < -1);
  assert.ok(breach.contactMeshes.length && breach.contactMeshes.every(m => !m.geometry.isInstancedBufferGeometry));
  breach.clear();
  assert.equal(G.floorAt(15, 12), 0);
});

test('adjacent rail cuts publish on contact and share a terrain rebuild without merging paid hits', t => {
  const { breach } = place(t, Array(24).fill('.'.repeat(24)));
  for (const x of [10, 13, 16]) breach.trenchesSoon([[{ x, z: 14 }, { way: 0, half: 1.7, r: 0.5, run: 0 }]]);
  assert.equal(breach.works.list.length, 1);
  breach.showContacts();
  for (const x of [10, 13, 16]) assert.ok(G.floorAt(x / T - 0.5, 14 / T - 0.5) < 0);
  breach.works.finish();
  assert.equal(breach.craters.length, 3);
  assert.ok(!breach.contacts.size && !breach.contactLand);
  breach.clear();
});

test('contact dirt spends part of the crater budget immediately and skips protected and wet cells', t => {
  const { breach } = place(t, Array(32).fill('.'.repeat(32)));
  const at = { x: 24, y: 0, z: 24 };
  const dirt = t.mock.fn();
  breach.debris = { throwBlock: dirt };
  G.view.analysis.exits.push({ x: 16, y: 16 });
  assert.equal(breach.impactDirt(at, 20, 'fire'), 0);
  G.view.analysis.exits.length = 0;
  const wet = t.mock.method(breach, 'wet', () => true);
  assert.equal(breach.impactDirt(at, 20, 'fire'), 0);
  wet.mock.restore();
  const early = breach.impactDirt(at, 20, 'fire');
  assert.equal(early, 32);
  assert.equal(dirt.mock.callCount(), early);
  assert.equal(breach.craters.length, 0);
  breach.craterSoon(at, 20, 'fire', { shock: true, great: true, scale: 1, early });
  breach.works.finish();
  assert.equal(dirt.mock.callCount(), 260);
  assert.equal(breach.sheets.size, 1);
});

test('fresh impacts overtake pending radial cracks and restart an unfinished scorch on the final surface', t => {
  const { breach } = place(t, Array(40).fill('.'.repeat(40)));
  const at = { x: 26, y: 0, z: 26 }, done = [];
  const hit = id => breach.craterSoon(at, 16, 'fire', { shock: true, great: true, scale: 1, quiet: true },
    () => done.push([id, breach.craters.length, breach.sheets.size]));
  hit(1);
  breach.works.step();
  breach.trenchesSoon([[{ x: 44, z: 26 }, { way: 0, half: 2, split: true, wide: true }]]);
  hit(2);
  while (breach.works.list.length && !breach.works.list[0].work.paint) breach.works.step();
  assert.deepEqual(done, [[1, 1, 0], [2, 2, 0]]);
  assert.equal(breach.craters.length, 3);
  assert.equal(breach.works.list.length, 1);
  breach.works.step();
  assert.equal(breach.sheets.size, 0);
  hit(3);
  breach.works.finish();
  assert.deepEqual(done[2], [3, 4, 0]);
  assert.equal(breach.sheets.size, 1);
  assert.deepEqual([...breach.sheets.values()][0].near, breach.craters);
  hit(4);
  while (breach.works.list.length && !breach.works.list[0].work.paint) breach.works.step();
  assert.equal(breach.sheets.size, 0);
  breach.works.step();
  breach.rewind(-1);
  breach.works.finish();
  assert.equal(breach.craters.length, 0);
  assert.equal(breach.sheets.size, 0);
  assert.equal(breach.scars.length, 0);
});

test('a large shock shares time with masonry and paints one scar over its bowl and queued cracks', t => {
  const { breach } = place(t, Array(32).fill('.'.repeat(32)));
  const at = { x: 24, y: 0, z: 24 };
  breach.craterSoon(at, 8, 'fire', { shock: true, great: true, scale: 2, quiet: true });
  breach.trenchesSoon([[{ x: 40, z: 24 }, { way: 0, half: 2, split: true }]]);
  const go = t.mock.method(breach.works, 'go', () => {});
  breach.advanceGround(1);
  assert.ok(breach.contactLand, 'the crater must be live even when background work waits');
  assert.equal(go.mock.callCount(), 0);
  breach.advanceGround(7);
  breach.advanceGround(0);
  assert.deepEqual(go.mock.calls.map(call => call.arguments[0]), [2, 4]);
  breach.works.finish();
  assert.ok(breach.floorAt(15.5, 15.5) < -4);
  assert.equal(breach.craters.length, 2);
  assert.equal(breach.sheets.size, 1);
  assert.equal([...breach.sheets.values()][0].near.length, 2);
  breach.undo(-Infinity, []);
  assert.equal(breach.sheets.size, 0);
  assert.ok(breach.works.idle);
});

test('one protected slope masks only its own part of a great blast', () => {
  const env = { great: true, shock: true, floor: (x, z) => Math.floor(x / T) === 22 && Math.floor(z / T) === 20 ? null : 0, beside: () => null };
  const plan = planCrater(30, 30, 28, env);
  assert.equal(plan.r, 28);
  assert.equal(Math.abs(dipOf(plan, 22.5 * T, 20.5 * T)), 0);
  assert.ok(dipOf(plan, 18, 30) < -1);
  assert.ok(planCrater(30, 30, 28, { ...env, shock: false }).r < 3);
});

test('rewind cancels travelling fronts and overlapping paid waves both apply wear', t => {
  const { breach } = masonry(t, ['..........', '....#.....', '..........']);
  const c = breach.chaos, at = { x: 2.25, z: 2.25 };
  const front = { ...blastRadii(10), life: 1 };
  const fire = () => c.blast(at, front.stone, 3, 2, undefined, front);
  fire(); c.undo(-Infinity); breach.time = 1; c.update();
  assert.ok(!breach.worn.size && !c.cells.size && !c.fronts.length);
  fire(); fire(); breach.time = 2; c.update(); c.work.finish();
  assert.ok(c.cell(4, 1));
});

test('starter cuts wear one facade until the fourth stroke, then release two capped halves', t => {
  const { breach, cut } = masonry(t, ['......', '..##..', '......']);
  G.state.party = { leader: () => ({ atk: 10, mat: 10, level: 1 }) };
  const line = sheetOf(new THREE.Vector3(2.25, 1.2, 2.25), [0.96, 0, -0.28], [0.96, 0, 0.28], 4);
  cut(line); cut(line); cut(line);
  assert.equal(breach.chunks, null);
  assert.equal(breach.worn.size, 1);
  cut(line);
  assert.ok(breach.cell(2, 1) && !breach.cell(3, 1));
  assert.equal(breach.chunks.all.length, 2);
  const [a, b] = breach.chunks.all.sort((a, b) => a.p.y - b.p.y);
  assert.ok(Math.abs(a.p.y + a.half[1] - 1.2) < 0.001);
  assert.ok(Math.abs(b.p.y - b.half[1] - 1.2) < 0.001);
});

test('strong Cleave cuts the facade at transfers and events but cannot continue through them', t => {
  const ev = barrier(1, 3, 1);
  const { breach, cut } = masonry(t, ['..#.#..', '..###..', '..###..'], { events: [ev] });
  G.view.analysis.exits.push({ x: 3, y: 2 });
  for (let y = 0; y < 3; y++) {
    cut(sheetOf(new THREE.Vector3(2.25, 1.25, (y + 0.5) * T), [0.96, -0.28, 0], [0.96, 0.28, 0], 9));
    assert.ok(breach.cell(2, y));
    assert.ok(!breach.cell(3, y) && !breach.cell(4, y));
    assert.equal(!!breach.chaos.removed(3, y)?.guarded, y !== 0);
    assert.ok(!breach.chaos.removed(4, y));
  }
  assert.equal(breach.chaos.passes(ev), false);
});

test('Cleave across a loop drops the building at the visible copy and repairs it on reset', t => {
  const { breach, cut } = masonry(t, ['......', '#.....', '......'], { loop: true });
  G.map.playerChar.moveto(5, 1);
  cut(sheetOf(new THREE.Vector3(8.25, 1.2, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 3));
  assert.ok(breach.cell(0, 1));
  assert.equal(breach.chunks.all.length, 2);
  assert.ok(breach.chunks.all.every(c => c.p.x > 9));
  breach.chaos.undo(-Infinity);
  assert.equal(breach.chunks.all.length, 0);
});

test('Cleave catches a barrier over a low counter and at a slope without removing either surface', t => {
  const events = [barrier(0, 2), barrier(1, 3)];
  const { breach, mesh } = place(t, ['......', '..#...', '......'], { events });
  mesh.solidTopAt = x => x === 2 ? 0.4 : -Infinity;
  mesh.isSlope = x => x === 3;
  mesh.floorAt = x => x === 3 ? 2 : 0;
  breach.startChaos();
  const sheet = sheetOf(new THREE.Vector3(2.25, 1.2, 2.25), [0.98, 0.2, 0], [0.98, -0.2, 0], 4);
  breach.chaos.cleave(sheet, (_, run) => run());
  for (const ev of events) assert.ok(breach.chaos.passes(ev));
  assert.equal(breach.chaos.cells.size, 0);
  assert.equal(breach.worn.size, 0);
  breach.clear();
});

test('empty blockers need no attack, while a scripted page still needs a hit', t => {
  const ev = { page: {}, priorityType: 1, list: [{ code: 0 }], x: 3, y: 1 };
  const story = { ...ev, x: 4, list: [{ code: 101 }] };
  const { breach, map, blow } = place(t, ['......', '......', '......'], { events: [ev, story] });
  map.blockedCells = new Set([8]);
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
  breach.startChaos();
  assert.ok(map.playerEdgePassable(1, 1, 6));
  assert.ok(map.playerEdgePassable(2, 1, 4));
  assert.equal(blow(1, 1, 6), false);
  assert.equal(blow(2, 1, 6), false);
  assert.ok(breach.chaos.hides(ev));
  assert.equal(breach.chaos.barriers.size, 0);
  assert.equal(breach.chaos.passes(story), false);
  ev.event = { pages: [ev.page, {}] };
  assert.equal(breach.chaos.passes(ev), false);
  delete ev.event;
  assert.equal(blow(3, 1, 6), true);
  assert.ok(breach.chaos.passes(story));
  assert.ok(!breach.chaos.hides(story));
  ev.list = story.list;
  assert.ok(!breach.chaos.hides(ev));
  breach.clear();
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
  assert.equal(ev.erased, undefined);
});

test('a player enclosed by bare flags can walk out without changing quest routes or buying a hit', t => {
  const { breach, map, mesh } = place(t, ['.....', '.....', '.....']);
  const g = map.grid;
  g.data[7] = FLOOR + 1; g.flags[FLOOR + 1] = 15;
  const player = Object.create(Player.prototype);
  map.playerChar.moveto(2, 1);
  assert.ok(player.slideTo(2, 1, 3, 1)[0] < 2.5);
  breach.startChaos();
  assert.ok(player.slideTo(2, 1, 3, 1)[0] > 2.9);
  assert.equal(g.passable(2, 1, 6), false);
  assert.equal(map.passableFor({ isPlayer: false }, 2, 1, 6), false);
  assert.equal(lineOfSight(2, 1, 3, 1), true);
  breach.chaos.undo(-Infinity);
  assert.ok(map.playerEdgePassable(3, 1, 4));
  mesh.isSolid = x => x === 2;
  assert.equal(map.playerEdgePassable(3, 1, 4), false);
  breach.clear();
});

function barrier(trigger, x = 3, y = 1) {
  return { x, y, realX: x, realY: y, page: {}, list: [{ code: trigger === 2 ? 301 : 101 }, { code: 0 }],
    priorityType: 1, trigger, starts: 0, through: false, erased: false,
    pos(a, b) { return this.x === a && this.y === b; }, posNt(a, b) { return this.pos(a, b) && !this.through; },
    normalPriority: () => true, triggerIn(ts) { return ts.includes(this.trigger); }, start() { this.starts++; return true; } };
}

function scenery(x, props = {}) {
  return { ...barrier(0, x), list: [{ code: 108 }, { code: 0 }], isEvent: true, id: x,
    characterName: '!Map1_a', characterIndex: 3, moveType: 0, tileId: 0, ...props };
}

test('inert cannon, snow and bars break and rewind without granting access to chests or switches', t => {
  const events = ['!$大砲', '$雪だる', '!Other3', '!$_chest_1', '!_switches'].map((characterName, i) =>
    scenery(i + 1, { characterName, characterIndex: [0, 0, 6, 0, 1][i], pattern: 0, direction: i < 2 ? 8 : 2 }));
  const { breach } = masonry(t, ['.......', '.......', '.......'], { events });
  const c = breach.chaos;
  for (const e of events) {
    const original = { ...e };
    c.clearTile(e.x, e.y, {}, { power: 3, barrierOnly: true, quiet: true });
    assert.equal(!!c.hides(e), e.x <= 3, e.characterName);
    assert.deepEqual(e, original);
  }
  c.undo(-Infinity);
  for (const e of events) assert.ok(!c.hides(e));
});

function movingBlade(x, saw = false) {
  const list = saw ? [{ code: 250 }, { code: 224 }, { code: 311, parameters: [0, 0, 1, 0, 500, false] },
    { code: 117, parameters: [56] }, { code: 0 }] : [{ code: 121, parameters: [94, 94, 0] }, { code: 0 }];
  const e = Object.create(GameEvent.prototype);
  return Object.assign(e, { x, realX: x, y: 1, realY: 1, id: x, isEvent: true, tileId: 0, priorityType: 1,
    characterName: saw ? '!歯刃' : '$振り子', characterIndex: saw ? 5 : 0, trigger: 2, moveType: 3, through: !saw,
    list, page: { list, move_type: 3, move_route: { repeat: true } } });
}

test('Atrium pendulum takes wear on the visible swing, stops hurting and resumes safely on rewind', t => {
  const axe = movingBlade(4);
  const { breach, map, blow } = place(t, Array(3).fill('........'), { events: [axe] });
  breach.startChaos();
  const c = breach.chaos;
  map.interpreter = { running: () => false };
  axe.realX = 3.125;
  assert.ok(blow(2, 1, 6, 0.6));
  assert.equal(c.barriers.get(axe).wear, 0.6);
  assert.ok(!c.hides(axe));
  axe.through = false;
  axe.realX = 5.2;
  axe.x = 6;
  c.update();
  assert.ok(axe.posNt(6, 1));
  assert.ok(blow(4, 1, 6, 0.6));
  assert.ok(c.hides(axe) && !axe.posNt(6, 1));
  assert.equal(c.routes.size, 0);
  assert.equal(c.cells.size, 0);
  assert.equal(map.touchAt(6, 1), false);
  assert.equal(axe.start(), false);
  axe.update();
  assert.equal(axe.realX, 5.2);
  map.playerChar.moveto(5, 1);
  c.undo(breach.time);
  assert.ok(c.hides(axe));
  map.playerChar.moveto(6, 1);
  c.update();
  assert.ok(c.hides(axe));
  map.playerChar.moveto(3, 1);
  c.update();
  assert.equal(c.barriers.get(axe).wear, 0.6);
  assert.ok(axe.posNt(6, 1) && !c.hides(axe));
  c.undo(-Infinity);
  assert.equal(c.barriers.size, 0);
  breach.clear();
});

test('Cleave catches a moving pendulum in flight and excludes a replacement page, controls and scene actors', t => {
  const events = [2, 3, 4, 5, 6].map(x => movingBlade(x));
  const [axe, replacement, control, actor, forced] = events;
  control.list[0].parameters[0] = 99;
  forced.moveRouteForcing = true;
  const { breach, map } = masonry(t, Array(3).fill('........'), { events });
  map.sceneActors = new Set([actor.id]);
  const c = breach.chaos, cuts = [];
  c.cleave(sheetOf(new THREE.Vector3(2.25, 1.25, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 9), (_, run) => cuts.push(run));
  axe.x = axe.realX = 1;
  replacement.page = { ...replacement.page };
  for (const run of cuts) run();
  assert.ok(c.hides(axe));
  assert.equal(c.barriers.size, 1);
  assert.equal(c.cells.size, 0);
  c.undo(-Infinity);
  assert.ok(!c.hides(axe));
});

test('Clock Tower saw breaks from player blasts only and cannot pass damage on to another event page', t => {
  const saw = movingBlade(3, true);
  const { breach } = masonry(t, Array(3).fill('.......'), { events: [saw] });
  const c = breach.chaos;
  assert.ok(!c.clearTile(3, 1, { enemy: true }, { power: 8 }));
  G.coop = { active: true };
  assert.ok(!c.clearTile(3, 1, {}, { power: 8 }));
  G.coop = null;
  c.blast(new THREE.Vector3(3.5 * T, 1.2, 1.5 * T), 0.5);
  c.work.finish();
  assert.ok(c.hides(saw));
  assert.equal(c.routes.size, 0);
  saw.page = { ...saw.page };
  assert.ok(!c.hides(saw));
  c.update();
  assert.equal(c.barriers.size, 0);
  saw.list.push({ code: 201 });
  assert.ok(!c.clearTile(3, 1, {}, { power: 8 }));
});

test('Chaos breaks a spinning gear and a wall shelf but leaves unrelated moving art and scripted controls intact', t => {
  const events = [
    scenery(1, { characterName: '!$水車9', characterIndex: 0, direction: 2, pattern: 0, moveType: 3,
      page: { move_type: 3, move_route: { repeat: true, list: [16, 15, 17, 18, 19, 0].map(code => ({ code })) } } }),
    scenery(2, { characterIndex: 0, direction: 8, pattern: 1 }),
    scenery(3, { characterName: '!歯刃', characterIndex: 5, direction: 8, pattern: 0 }),
    scenery(4, { characterName: '!歯刃', characterIndex: 5, direction: 8, pattern: 0, moveType: 3, stepAnime: true }),
    scenery(5, { characterName: '!_switches', characterIndex: 0, direction: 4, pattern: 1 }),
    scenery(6, { characterName: '!Other3', characterIndex: 6, direction: 2, pattern: 0, list: [{ code: 205 }] }),
    scenery(7, { characterName: '!看板', characterIndex: 2, direction: 6, pattern: 0, list: [{ code: 101 }] }),
  ];
  const { breach } = masonry(t, Array(3).fill('.........'), { events });
  const c = breach.chaos;
  for (const e of events) {
    const page = e.page;
    c.clearTile(e.x, e.y, {}, { power: 8, barrierOnly: true, quiet: true });
    assert.equal(!!c.hides(e), e.x <= 3);
    assert.equal(!!c.passes(e), e.x <= 3);
    assert.equal(e.page, page);
  }
  events[0].direction = 6;
  assert.ok(c.hides(events[0]));
  c.undo(-Infinity);
  for (const e of events) assert.ok(!c.hides(e) && !c.passes(e));
});

test('a hidden structure tile cannot lose collision separately or absorb damage for a replacement event', t => {
  const e = scenery(1, { tileId: 266, characterName: '' }), other = scenery(1, { id: 99 });
  const { breach, mesh } = masonry(t, ['...', '...', '...'], { events: [e, other] });
  mesh.joinedEvents = new Map([[e.id, e.tileId]]);
  const c = breach.chaos;
  c.clearTile(e.x, e.y, {}, { power: 8, quiet: true, barrierOnly: true });
  assert.ok(!c.passes(e) && c.passes(other));
  assert.ok(!c.barriers.has(e));
  c.strike([e], e.x, e.y, {}, 1.2, true, false);
  assert.ok(c.passes(e));
  c.undo(-Infinity);
  assert.ok(!c.passes(e) && !c.passes(other));
  e.tileId++;
  c.clearTile(e.x, e.y, {}, { power: 8, quiet: true, barrierOnly: true });
  assert.ok(c.passes(e));
});

test('a joined throne protects its wall until its matching page breaks, then both rewind', t => {
  const e = scenery(1, { tileId: 181, characterName: '' });
  const { breach, mesh } = masonry(t, ['...', '.#.', '...'], { events: [e] });
  const c = breach.chaos, page = e.page;
  mesh.joinedEvents = new Map([[e.id, e.tileId]]);
  const hit = () => c.clearTile(1, 1, {}, { power: 8, quiet: true });
  assert.ok(!hit() && !c.removed(1, 1) && !c.passes(e));
  c.strike([e], 1, 1, {}, 1.2, true, false);
  assert.ok(c.passes(e) && !c.removed(1, 1));
  e.page = { ...page };
  assert.ok(!hit() && !c.removed(1, 1));
  e.page = page;
  assert.ok(hit() && c.removed(1, 1));
  c.undo(-Infinity);
  assert.ok(!c.passes(e) && !c.removed(1, 1) && !hit());
  assert.equal(e.page, page);
});

test('physical event frames break and rewind while loot and story alternatives stay active', t => {
  const events = [['!$きのこ (3)', 6, 2], ['!$レモンの樹', 4, 0], ['!$_ido', 6, 2], ['!$紅茶', 2, 0],
    ['!Map1_a', 4, 0, 2], ['!$ウィンターベル (2)', 8, 1], ['!Chest', 8, 0, 5], ['!$きのこ (4)', 8, 0]]
    .map(([characterName, direction, pattern, characterIndex = 0], i) =>
      scenery(i + 1, { characterName, characterIndex, direction, pattern }));
  events[7].list = [{ code: 101 }, { code: 0 }];
  const { breach } = masonry(t, ['..........', '..........', '..........'], { events });
  const c = breach.chaos;
  for (const e of events) {
    const original = { ...e };
    c.clearTile(e.x, e.y, {}, { power: 3, barrierOnly: true, quiet: true });
    assert.equal(!!c.hides(e), e.x <= 5, e.characterName);
    assert.equal(c.passes(e), e.x <= 5, e.characterName);
    assert.deepEqual(e, original);
  }
  c.undo(-Infinity);
  for (const e of events) assert.ok(!c.hides(e) && !c.passes(e));
});

test('a nonblocking parasol and a parked wagon rewind independently of chests and scripted pages', t => {
  const events = ['!$パラソル', '!$vardo', '!$_chest_4', '!$_chest_6', '!$パラソル'].map((characterName, i) =>
    scenery(i + 1, { characterName, characterIndex: 0, pattern: 1, direction: 4, priorityType: i === 0 || i === 4 ? 2 : 1 }));
  events[4].list = [{ code: 201 }];
  const { breach } = masonry(t, ['.......', '.......', '.......'], { events });
  const c = breach.chaos;
  for (const e of events) {
    const original = { ...e };
    c.clearTile(e.x, e.y, {}, { power: 3, barrierOnly: true, quiet: true });
    assert.equal(!!c.hides(e), e.x <= 2, e.characterName);
    assert.deepEqual(e, original);
  }
  assert.equal(c.barriers.get(events[0]).blocking, false);
  c.undo(-Infinity);
  for (const e of events) assert.ok(!c.hides(e));
});

test('a ferry breaks down to a usable keel without opening a crossing or starting its transfer', t => {
  const e = scenery(3, { characterName: '!$_boat', stepAnime: true,
    list: [250, 221, 201, 117, 222, 0].map(code => ({ code })) });
  const original = { ...e };
  const { breach, map } = place(t, ['.......', '...~...', '.......'], { events: [e] });
  G.view.analysis.exits.push({ x: 3, y: 1 });
  breach.startChaos();
  const c = breach.chaos;
  c.blast(new THREE.Vector3(5.25, 1, 2.25), 0.6);
  c.work.finish();
  assert.ok(c.wreck(e));
  assert.ok(!c.passes(e) && !c.hides(e) && !c.inert(e));
  assert.equal(c.cell(3, 1), null);
  assert.ok(!map.playerEdgePassable(2, 1, 6));
  assert.deepEqual(e, original);
  c.undo(-Infinity);
  assert.ok(!c.wreck(e));
  e.list = [{ code: 201 }, { code: 301 }, { code: 0 }];
  assert.equal(c.clearTile(3, 1, {}, { power: 5, barrierOnly: true }), false);
  assert.equal(e.starts, 0);
  breach.clear();
});

test('Cleave breaks sailboats and drifting boats only on the struck event page', t => {
  const boat = scenery(2, { characterName: '!$_boat2', stepAnime: true });
  const moving = scenery(3, { characterName: '$boat_PirateShip2', moveType: 3 });
  const { breach, cut } = masonry(t, ['......', '......', '......'], { events: [boat, moving] });
  const c = breach.chaos;
  cut(sheetOf(new THREE.Vector3(2.25, 1.25, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 6));
  assert.ok(c.hides(boat) && c.hides(moving));
  assert.equal(c.cells.size, 0);
  moving.x = moving.realX = 4;
  c.update();
  assert.ok(c.hides(moving));
  assert.equal(c.barriers.get(moving).x, 4);
  moving.page = {};
  c.update();
  assert.ok(!c.hides(moving) && c.hides(boat));
  c.undo(-Infinity);
  assert.ok(!c.hides(boat));
  boat.moveRouteForcing = true;
  assert.ok(!c.clearTile(2, 1, {}, { power: 5, barrierOnly: true }));
  breach.clear();
});

test('stationary event props lose the sprite and body together while the floor stays intact', t => {
  const ev = scenery(3), tile = scenery(4, { characterName: '', tileId: 142 });
  const original = { ...ev }, { breach, map, blow } = place(t, Array(3).fill('.......'), { events: [ev, tile] });
  map.playerChar.moveto(2, 1);
  breach.startChaos();
  const c = breach.chaos, blocked = x => PlayerChar.prototype.collideWithCharacters(x, 1);
  assert.ok(blocked(3));
  assert.ok(blow(2, 1, 6, 0.6));
  assert.ok(blocked(3) && !c.hides(ev));
  assert.ok(blow(2, 1, 6, 0.6));
  assert.ok(!blocked(3) && c.hides(ev));
  assert.deepEqual(breach.outside(3, 1), [2, 1]);
  assert.deepEqual(ev, original);
  assert.ok(blocked(4));
  c.blast(new THREE.Vector3(4.5 * T, 1.2, 1.5 * T), 0.5);
  c.work.finish();
  assert.ok(!blocked(4) && c.hides(tile));
  assert.equal(c.cells.size, 0);
  map.playerChar.moveto(3, 1);
  c.undo(1.5);
  assert.ok(!blocked(3) && blocked(4));
  map.playerChar.moveto(2, 1);
  c.update();
  assert.ok(blocked(3) && !c.hides(ev));
  assert.equal(c.barriers.get(ev).wear, 0.6);
  assert.ok(blow(2, 1, 6, 0.6));
  assert.ok(!blocked(3));
  c.undo(-Infinity);
  assert.ok(blocked(3));
  assert.equal(c.barriers.size, 0);
  breach.clear();
});

test('Cleave drops inert decorative events, including a tile on a wall, and a new graphic starts intact', t => {
  const ev = scenery(2), tile = scenery(3, { characterName: '', tileId: 214 });
  const { breach, cut } = masonry(t, ['......', '...#..', '......'], { events: [ev, tile] });
  cut(sheetOf(new THREE.Vector3(2.25, 1.25, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 6));
  assert.ok(breach.chaos.hides(ev) && breach.chaos.hides(tile));
  assert.ok(breach.cell(3, 1)?.wall);
  ev.characterIndex = 5;
  assert.equal(breach.chaos.hides(ev), false, 'a changed graphic must not inherit invisible collision');
  breach.chaos.update();
  assert.equal(breach.chaos.barriers.has(ev), false);
  breach.chaos.undo(-Infinity);
  assert.equal(breach.chaos.hides(tile), false);
});

test('blocking tile events lose only their own player flags and cannot eat an action intended for an NPC', t => {
  const tile = scenery(3, { characterName: '', priorityType: 0, tileId: 144, normalPriority: () => false });
  const npc = { ...barrier(0, 4), characterName: 'Villager' };
  const { map, breach, blow } = place(t, Array(3).fill('.......'), { events: [tile, npc] });
  delete map.tilesAt;
  map.grid.flags[144] = 15;
  map.interpreter = { running: () => false };
  map.playerChar.moveto(2, 1);
  breach.startChaos();
  assert.equal(map.playerEdgePassable(2, 1, 6), false);
  assert.equal(lineOfSight(2, 1, 3, 1), false);
  assert.ok(blow(2, 1, 6));
  assert.equal(breach.cell(3, 1), null);
  assert.ok(breach.chaos.hides(tile));
  assert.equal(lineOfSight(2, 1, 3, 1), true);
  assert.ok(map.playerEdgePassable(2, 1, 6) && map.playerEdgePassable(3, 1, 4));
  assert.equal(map.passableFor({ isPlayer: false }, 3, 1, 4), false);
  assert.ok(map.actionAt(3, 1, 4, 1));
  assert.equal(tile.starts, 0);
  assert.equal(npc.starts, 1);
  breach.chaos.undo(-Infinity);
  assert.equal(map.playerEdgePassable(2, 1, 6), false);
  assert.equal(lineOfSight(2, 1, 3, 1), false);
  breach.clear();
});

test('an empty switch-controlled event and a touch trigger keep independent locks on the same gate', t => {
  const tile = scenery(3, { page: { condition: { switch1_valid: true } } }), gate = barrier(1);
  const { breach, map, blow } = place(t, ['#######', '#.....#', '#######'], { events: [tile, gate] });
  map.playerChar.moveto(2, 1);
  breach.startChaos();
  const c = breach.chaos;
  assert.ok(blow(2, 1, 6, 2));
  assert.ok(c.hides(tile) && c.passes(gate) && !c.hides(gate));
  assert.ok(map.playerEdgePassable(2, 1, 6));
  assert.ok(!map.playerEdgePassable(3, 1, 6));
  gate.erased = true;
  c.update();
  assert.ok(!map.playerEdgePassable(3, 1, 6));
  assert.equal(gate.starts, 0);
  tile.page = {};
  c.update();
  assert.equal(c.routes.size, 0);
  assert.equal(c.passes(tile), false);
  breach.clear();
});

test('event scenery excludes NPC sheets, symbols, moving stand-ins, script commands and bridges', t => {
  const ev = scenery(3);
  const { breach, map } = place(t, Array(3).fill('.......'), { events: [ev] });
  breach.startChaos();
  const c = breach.chaos;
  const hit = () => c.clearTile(3, 1, {}, { power: 80 });
  for (const override of [{ characterName: '!蟹', characterIndex: 4 }, { characterName: '!Chest' }, { symbolId: 0 },
    { acting: true }, { moveType: 2 }, { moveRouteForcing: true }, { list: [{ code: 201 }] }, { list: [{ code: 301 }] },
    { tileId: 123, characterName: '', priorityType: 0, opensWith: 123 }]) {
    map.eventList = [{ ...ev, ...override }];
    assert.equal(hit(), false, JSON.stringify(override));
  }
  map.eventList = [ev];
  map.sceneActors = new Set([ev.id]);
  assert.equal(hit(), false);
  map.sceneActors.clear();
  assert.equal(c.clearTile(3, 1, { enemy: true }, { power: 80 }), false);
  G.coop = { phantom: true };
  assert.equal(hit(), false);
  assert.equal(c.barriers.size, 0);
  breach.clear();
});

test('a looping map with only a sheet prop receives a blast at the nearest visible copy', t => {
  const ev = scenery(0);
  const { breach, map } = place(t, Array(3).fill('.....'), { events: [ev], loop: true });
  map.playerChar.moveto(4, 1);
  breach.startChaos();
  let result;
  const c = breach.chaos;
  c.burst = (p, tile) => { result = { p, tile }; };
  c.blast(new THREE.Vector3(7.4, 1, 2.25), 1);
  c.work.finish();
  assert.ok(c.hides(ev));
  assert.equal(result.p.x, 5.5 * T);
  assert.equal(result.tile.surface, 'wood');
  assert.equal(c.cells.size, 0);
  breach.clear();
});

for (const trigger of [0, 1, 2]) test(`shattered trigger ${trigger} keeps its interaction, collision returns on a page change`, t => {
  const ev = barrier(trigger), original = { ...ev };
  const { breach, map, blow } = place(t, Array(3).fill('.......'), { events: [ev] });
  map.interpreter = { running: () => false };
  map.exitPages = new Map([[ev, ev.page]]);
  map.pieceTile = () => 0;
  map.playerChar.moveto(1, 1);
  const player = Object.assign(Object.create(Player.prototype), { outOfReach: () => false });
  const blocked = () => PlayerChar.prototype.collideWithCharacters(3, 1);
  breach.startChaos();
  assert.ok(blocked());
  assert.ok(player.resolve(2.8, 1)[0] < 2.8);
  assert.ok(blow(2, 1, 6, 0.6));
  assert.ok(blocked());
  assert.ok(blow(2, 1, 6, 0.6));
  assert.deepEqual(ev, original);
  assert.ok(!blocked());
  assert.deepEqual(player.resolve(2.8, 1), [2.8, 1]);
  assert.deepEqual(breach.outside(3, 1), [1, 1]);
  assert.equal(breach.cell(3, 1), null);
  player.checkBump(1, 0, 2.45, 1);
  assert.equal(ev.starts, 0);
  map.onPlayerTile(3, 1);
  if (trigger === 0) {
    assert.equal(ev.starts, 0);
    assert.ok(map.actionAt(3, 1, 4, 1));
  }
  assert.equal(ev.starts, 1);
  ev.page = {};
  map.onEventPageChanged(ev);
  assert.ok(blocked());
  ev.page = original.page;
  assert.ok(blocked());
  breach.clear();
});

test('Cleave shatters the gate in a quest corridor but the original battle still guards passage', t => {
  const gate = barrier(2);
  const { breach, map } = place(t, ['#######', '#.....#', '#######'], { events: [gate] });
  map.interpreter = { running: () => false };
  map.playerChar.moveto(1, 1);
  breach.startChaos();
  const sheet = sheetOf(new THREE.Vector3(2.25, 1.2, 2.25), [0.98, 0.2, 0], [0.98, -0.2, 0], 5);
  breach.chaos.cleave(sheet, (_, run) => run());
  assert.ok(breach.chaos.barriers.get(gate).broken);
  assert.ok(breach.chaos.passes(gate));
  assert.ok(map.playerEdgePassable(2, 1, 6));
  assert.ok(map.playerEdgePassable(3, 1, 4));
  assert.ok(!map.playerEdgePassable(3, 1, 6));
  assert.equal(gate.starts, 0);
  map.onPlayerTile(3, 1);
  assert.equal(gate.starts, 1);
  breach.clear();
});

test('rewind removes only the spray and pending steam belonging to erased water impacts', t => {
  const { breach } = place(t, ['...', '.~.', '...']);
  const combat = breach.combat, removed = [];
  let writes = 0;
  combat.glows = { remove: o => removed.push(o), write: () => writes++ };
  combat.fx = [{ obj: { unrelated: true } }];
  combat.rewindWaterFx = CombatSystem.prototype.rewindWaterFx;
  combat.spawnGlow = () => {
    const obj = {};
    combat.fx.push({ obj });
    return obj;
  };
  breach.debris = { throwBlock() {}, clear() {} };
  breach.sound = () => {};
  const at = { x: 2.25, z: 2.25 };
  for (const time of [1, 1.5]) {
    breach.time = time;
    breach.fountain(at, 2, { level: 0 }, 1, 'fire');
  }
  assert.equal(breach.steam.length, 52);
  breach.time = 1.8;
  breach.steaming();
  assert.ok(combat.fx.some(f => f.obj.waterBorn === 1.5));
  breach.rewind(1.5);
  assert.ok(breach.steam.length && breach.steam.every(o => o.born === 1));
  assert.ok(removed.length && removed.every(o => o.waterBorn === 1.5));
  assert.equal(writes, 1);
  breach.time = 5;
  breach.steaming();
  assert.ok(combat.fx.length > 1 && combat.fx.slice(1).every(f => f.obj.waterBorn === 1));
  breach.rewind(1);
  assert.equal(writes, 2);
  assert.deepEqual(combat.fx, [{ obj: { unrelated: true } }]);
  assert.equal(breach.steam.length, 0);
});

test('a demolished wall reconnects to the walkable channel at Serpent God’s Altar in both directions', t => {
  const { breach, map } = place(t, ['.....', '.~#..', '.....']);
  const g = map.grid;
  g.data[6] = 2544; // Map 62 west edge of the shallow channel
  breach.startChaos();
  const c = breach.chaos;
  const cross = allow => {
    assert.equal(map.playerEdgePassable(1, 1, 6), allow);
    assert.equal(map.playerEdgePassable(2, 1, 4), allow);
  };
  cross(false);
  assert.ok(c.clearTile(2, 1, {}, { quiet: true, power: 4 }));
  cross(true);
  assert.equal(c.safe(1, 1), false, 'no dry excavation in the channel');
  G.view.analysis.exits.push({ x: 1, y: 1 });
  cross(false);
  G.view.analysis.exits.length = 0;
  g.flags[2544] = 4; // only the direction towards the wall is blocked
  cross(false);
  g.data[6] = WATER;
  cross(false);
  g.data[6] = 2528;
  cross(true);
  c.undo(-Infinity);
  cross(false);
  breach.clear();
});

test('blast removes a shore barrier without draining water or disabling a transfer, and rewind restores it', t => {
  const ev = barrier(1);
  const { breach, map } = place(t, ['.......', '...~...', '.......'], { events: [ev] });
  G.view.analysis.exits.push({ x: 3, y: 1 });
  map.interpreter = { running: () => false };
  breach.startChaos();
  const c = breach.chaos;
  c.blast(new THREE.Vector3(5.25, 1, 2.25), 0.6);
  c.work.finish();
  assert.ok(c.passes(ev));
  assert.equal(c.cell(3, 1), null);
  assert.ok(!map.playerEdgePassable(2, 1, 6));
  assert.equal(ev.starts, 0);
  const player = Object.assign(Object.create(Player.prototype), { outOfReach: () => false });
  player.checkBump(1, 0, 2.28, 1);
  assert.equal(ev.starts, 1);
  breach.undo(-Infinity, []);
  assert.ok(!c.passes(ev));
  breach.clear();
});

test('rewind waits for a scripted barrier to be clear and closes it without running the event', t => {
  const ev = barrier(0);
  const { breach, map, blow } = place(t, ['.......', '...#...', '.......'], { events: [ev] });
  map.playerChar.moveto(2, 1);
  breach.startChaos();
  assert.ok(blow(2, 1, 6, 5));
  const c = breach.chaos;
  map.playerChar.moveto(3, 1);
  breach.rewind(0);
  assert.ok(c.passes(ev));
  map.playerChar.moveto(2, 1);
  c.update();
  assert.ok(!c.passes(ev));
  assert.equal(c.cell(3, 1), null);
  assert.equal(ev.starts, 0);
  breach.clear();
});

test('a replacement page restores its wall when the player steps out, and new blockers start intact', t => {
  const ev = barrier(0);
  const { breach, map, blow } = place(t, ['.......', '...#...', '.......'], { events: [ev] });
  map.playerChar.moveto(2, 1);
  breach.startChaos();
  assert.ok(blow(2, 1, 6, 5));
  assert.ok(breach.cell(3, 1));
  map.playerChar.moveto(3, 1);
  ev.page = {};
  breach.chaos.update();
  assert.ok(breach.cell(3, 1));
  assert.ok(!breach.chaos.passes(ev));
  map.playerChar.moveto(2, 1);
  breach.chaos.update();
  assert.equal(breach.cell(3, 1), null);
  assert.ok(blow(2, 1, 6, 0.8));
  ev.x = 4;
  breach.chaos.update();
  assert.ok(!breach.chaos.barriers.has(ev));
  breach.clear();
});

test('an invisible event cannot override a switch gate, a visible quest actor or arena fog', t => {
  const gate = barrier(0), npc = { ...barrier(0, 4), characterName: 'Villager' }, fog = barrier(1, 5);
  const { breach, map, blow } = place(t, ['.......', '...#...', '.......'], { events: [gate, npc, fog] });
  map.grid.region = (x, y) => x === 3 && y === 1 ? 1 : 0;
  G.arena = { blocksCell: x => x === 5, opens: () => false };
  breach.startChaos();
  assert.ok(blow(2, 1, 6, 6));
  assert.ok(breach.chaos.passes(gate));
  assert.equal(breach.cell(3, 1), null);
  assert.ok(!map.playerEdgePassable(2, 1, 6));
  G.state.sw = id => id === 53;
  assert.ok(map.playerEdgePassable(2, 1, 6));
  for (const ev of [npc, fog]) {
    assert.ok(!breach.chaos.clearTile(ev.x, ev.y, {}, { power: 100 }));
    assert.ok(!breach.chaos.passes(ev));
  }
  breach.clear();
});

test('a looping seam without replicated terrain takes event damage only, including a blast across the seam', t => {
  const ev = barrier(0, 0);
  const { breach, blow } = place(t, ['.....', '..#..', '.....'], { events: [ev], loop: true });
  breach.startChaos();
  assert.equal(breach.on, false);
  assert.ok(blow(4, 1, 6));
  assert.ok(breach.chaos.passes(ev));
  breach.chaos.undo(-Infinity);
  assert.ok(!breach.chaos.passes(ev));
  breach.blast(new THREE.Vector3(7.4, 1, 2.25), 2, 5);
  breach.update(0.01, false);
  assert.ok(breach.chaos.passes(ev));
  assert.equal(blow(1, 1, 6, 8), false);
  assert.equal(breach.chaos.cells.size, 0);
  breach.clear();
});

test('looping walls share cuts, collision and repair across all visible copies', t => {
  const { breach, mesh, map, blow } = place(t, ['.....', '#....', '.....'], { loop: true });
  mesh.group = new THREE.Group();
  G.view.loop = { copies: [{ obj: mesh.group.clone() }, { obj: mesh.group.clone() }] };
  const groups = [mesh.group, ...G.view.loop.copies.map(c => c.obj)];
  breach.startChaos();
  const c = breach.chaos;
  assert.ok(c?.on);
  assert.ok(blow(4, 1, 6, 8));
  c.flush();
  assert.ok(breach.cell(0, 1)?.wall);
  assert.equal(breach.cell(5, 1), breach.cell(0, 1));
  assert.equal(breach.edge(4, 1, 5, 1), true);
  for (const group of groups) assert.equal(group.getObjectByName('ruins').geometry, mesh.group.children[0].geometry);
  map.playerChar.moveto(5, 1);
  c.undo(-Infinity);
  assert.ok(breach.cell(0, 1), 'no restoration under a player in a copy');
  map.playerChar.moveto(4, 1);
  c.undo(-Infinity);
  assert.equal(breach.cell(0, 1), null);
  for (const group of groups) assert.equal(group.children.length, 0);
  c.blast({ x: 7.45, z: 2.25 }, 1.2, 10);
  c.work.finish(); c.flush();
  assert.ok(breach.cell(0, 1));
  breach.clear();
  for (const group of groups) assert.equal(group.children.length, 0);
});

test('suspended boards splinter over water and land without a crater, script override or permanent gap', t => {
  const { breach, mesh, map, boom } = place(t, ['.....', '~~~..', '.....'], { events: [barrier(2)] });
  const g = map.grid;
  mesh.bridgeSurface = (x, y) => y === 1 ? x === 4 ? 'stone' : x === 2 ? 'metal' : 'wood' : null;
  mesh.group = new THREE.Group();
  for (let x = 0; x < g.w; x++) g.data[2 * g.w * g.h + g.w + x] = 58;
  const parts = Array.from({ length: g.w }, () => new THREE.PlaneGeometry(1, 1, 4, 2));
  const original = parts[0].index.array.slice();
  mesh.floorParts = x => [{ geometry: parts[x], start: 0, count: original.length }];
  G.view.analysis.exits.push({ x: 1, y: 1 });
  breach.startChaos();
  const c = breach.chaos;
  assert.equal(breach.groundEnv(true).floor(4.5 * T, 1.5 * T), null);
  assert.ok(boom(2, 1, 1000));
  c.flush();
  assert.equal(c.dents.size, 3);
  assert.equal(c.patchAt(1, 1), undefined);
  assert.equal(c.patchAt(3, 1), undefined);
  for (const x of [0, 2, 4]) {
    assert.equal(c.patchAt(x, 1).deck, x === 0);
    assert.equal(c.patchAt(x, 1).grate, x === 2);
    assert.equal(c.patchAt(x, 1).rise, 0);
    assert.equal(breach.floorAt(x, 1), -0.28);
    assert.equal(breach.floorAt(x + 0.5, 1) ?? 0, 0);
    assert.equal(g.anyPassable(x, 1), true);
    assert.notDeepEqual(parts[x].index.array, original);
  }
  assert.equal(breach.craters.length, 0);
  breach.undo(-Infinity, []);
  assert.equal(c.dents.size, 0);
  assert.equal(breach.floorAt(2, 1), null);
  for (const part of parts) {
    assert.deepEqual(part.index.array, original);
    part.dispose();
  }
  breach.clear();
});

test('loop floors dent in every copy without adding passage or damaging event cells', t => {
  const { breach, mesh, map } = place(t, ['.....', '.....', '.....'], { loop: true, events: [barrier(2)] });
  const cover = [];
  mesh.meadow = { syncDents(dirty, dug) {
    if (dirty(0, 0, 8)) cover.push([dug(0, 1), dug(1, 1)]);
  } };
  mesh.group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry();
  const original = geometry.index.array.slice();
  mesh.floorParts = () => [{ geometry, start: 0, count: 6 }];
  const obj = mesh.group.clone();
  G.view.loop = { copies: [{ obj }] };
  breach.startChaos();
  const c = breach.chaos, at = new THREE.Vector3(0.75, 0.1, 2.25), down = new THREE.Vector3(0, -1, 0);
  assert.equal(c.dent(3, 1, 100), false);
  G.view.analysis.exits.push({ x: 1, y: 1 });
  assert.equal(c.dent(1, 1, 100), false);
  assert.equal(breach.hit(at, down, 0.6), true);
  assert.equal(breach.floorAt(0, 1), null);
  assert.equal(breach.hit(at, down, 0.6), true);
  assert.deepEqual(geometry.index.array, original, 'the floor stays until the replacement is attached');
  c.flush();
  assert.deepEqual(cover, [[true, false]]);
  assert.equal(breach.floorAt(5, 1), -0.22);
  assert.equal(breach.floorAt(-5, 1), -0.22);
  assert.equal(breach.cell(0, 1), null);
  assert.equal(breach.edge(4, 1, 0, 1), null);
  assert.equal(map.playerEdgePassable(4, 1, 6), true);
  assert.notDeepEqual(geometry.index.array, original);
  assert.ok(obj.getObjectByName('ruins'));
  breach.undo(-Infinity, []);
  assert.deepEqual(cover.at(-1), [false, false]);
  assert.equal(obj.children.length, 0);
  assert.equal(breach.floorAt(0, 1), null);
  assert.deepEqual(geometry.index.array, original);
  breach.clear(); geometry.dispose();
});

test('Chaos blasts remove more than twenty wall tiles and rewind restores the shell', t => {
  const { breach, map } = place(t, ['.........', '.#######.', '.#######.', '.#######.', '.#######.', '....~....']);
  breach.startChaos();
  const c = breach.chaos, at = new THREE.Vector3(6, 1, 4);
  const actor = { level: 1, mat: 10, atk: 10 };
  G.state.party = { leader: () => actor };
  c.blast(at, 10);
  c.work.finish();
  assert.equal(c.cells.size, 0);
  assert.ok(breach.worn.size > 0 && breach.worn.size < 28);
  breach.undo(-Infinity, []);
  actor.mat = 215;
  c.blast(at, 10);
  c.work.finish(); c.flush();
  assert.equal(c.cells.size, 28);
  assert.equal(c.cell(4, 5), null);
  assert.equal(map.playerEdgePassable(4, 4, 2), false);
  assert.ok(lineOfSight(0, 2, 8, 2));
  breach.undo(-Infinity, []);
  assert.equal(c.cells.size, 0);
  assert.equal(c.plots.size, 0);
  assert.ok(!lineOfSight(0, 2, 8, 2));
  breach.clear();
});

test('Chaos does not open a boss arena, a pit, an exit, a loop or a shared world', t => {
  const { breach, mesh } = place(t, SHUT);
  G.coop = { active: true };
  breach.startChaos();
  assert.ok(!breach.chaos);
  G.coop = null; G.map.loopX = true;
  breach.startChaos();
  assert.ok(!breach.chaos);
  G.map.loopX = false;
  breach.startChaos();
  assert.ok(breach.chaos?.on);
  G.arena = { blocksCell: (x, y) => y === 1 };
  mesh.isPit = (x, y) => y === 2;
  G.view.analysis.exits = [{ x: 3, y: 3 }];
  for (const y of [1, 2, 3]) assert.equal(breach.chaos.clearTile(3, y, {}), false);
  breach.clear();
});

test('a rewind deep inside a demolished building cannot seal the player in', t => {
  const { breach, map } = place(t, ['.....', '.###.', '.###.', '.###.', '.....']);
  breach.startChaos();
  const c = breach.chaos;
  c.blast({ x: 3.75, z: 3.75 }, 4);
  c.work.finish();
  map.playerChar.moveto(2, 2);
  breach.undo(-Infinity, []);
  assert.deepEqual(G.player.at, [0, 0]);
  breach.clear();
});

test('one collapse strikes each nearby target only once, including bosses at full strength', t => {
  const { breach } = place(t, SHUT);
  breach.startChaos();
  const enemy = { alive: true, worldPos: p => p.set(1, 0, 1), hr: 0.4, b: { mhp: 500 } };
  const boss = { ...enemy, boss: true }, hits = [];
  breach.combat.allTargets = () => [enemy, boss, { ...enemy, hidden: true }, { ...enemy, worldPos: p => p.set(20, 0, 1) }];
  const caster = { atk: 50, mat: 50 };
  const target = { mdf: 0, mdr: 1 };
  const combat = Object.create(CombatSystem.prototype);
  breach.combat.applyUsableToEnemy = (e, obj) => hits.push([e, combat.computeDamage(caster, target, obj)]);
  for (let i = 0; i < 4; i++) breach.chaos.crush(new THREE.Vector3(1, 1, 1), 2);
  assert.deepEqual(hits, [[enemy, 48], [boss, 48]]);
  breach.clear();
});

test('a wall gives after enough blows, into a place one could walk to anyway', t => {
  const { breach, map, blow } = place(t, ROOMS);
  assert.equal(map.playerEdgePassable(2, 1, 6), false);
  assert.equal(lineOfSight(2, 1, 4, 1), false);
  assert.equal(blow(2, 1, 6, 1), false, 'an ordinary blow is not felt');
  assert.equal(breach.worn.size, 0);
  assert.equal(blow(2, 1, 6), true);
  assert.equal(breach.holes.length, 0);
  blow(2, 1, 6);
  assert.deepEqual(breach.holes[0].way, [[2, 1], [3, 1], [4, 1]]);
  assert.equal(BREACH.breachCount.value, 1);
  for (const [x, d] of [[2, 6], [3, 6], [4, 4], [3, 4]]) { assert.equal(map.playerEdgePassable(x, 1, d), true); assert.equal(edgeOpenCached(x, 1, d), true); }
  // its sides stay shut
  assert.equal(map.playerEdgePassable(3, 1, 2), false);
  assert.equal(map.playerEdgePassable(3, 2, 8), false);
  assert.equal(edgeOpenCached(3, 1, 2), false);
  assert.equal(lineOfSight(2, 1, 4, 1), true);
  breach.clear();
  assert.equal(map.playerEdgePassable(2, 1, 6), false);
  assert.equal(edgeOpenCached(2, 1, 6), false);
  assert.equal(BREACH.breachCount.value, 0);
});

// a hole that is only seen: choked with stones, and no way through in either direction
const shutHole = (breach, map) => breach.holes.length === 1 && breach.holes[0].choked === true && breach.cells.size === 0 &&
  [[2, 6], [3, 6], [4, 4], [3, 4]].every(([x, d]) => !map.playerEdgePassable(x, 1, d) && !edgeOpenCached(x, 1, d));

test('a wall onto a place that is shut off breaks but stays choked: the story cannot be stepped round', t => {
  const { breach, blow, map } = place(t, SHUT);
  for (let i = 0; i < 20; i++) blow(2, 1, 6);
  assert.ok(shutHole(breach, map));
});

test('a guard, a scene one steps on or a way out on the only way round keeps the wall shut', t => {
  const ev = { x: 3, y: 3, erased: false, page: {}, trigger: 0, priorityType: 1, through: false, list: [] };
  const { breach, blow, map } = place(t, ROOMS, { events: [ev] });
  const none = () => { breach.clear(); breach.worn.clear(); for (let i = 0; i < 8; i++) blow(2, 1, 6); return shutHole(breach, map); };
  assert.ok(none(), 'a guard');
  breach.combat.enemies = [{ ev, boss: true }];
  assert.ok(none(), 'a boss');
  breach.combat.enemies = [];
  Object.assign(ev, { trigger: 1, priorityType: 0, list: [{ code: 101 }, { code: 0 }] });
  assert.ok(none(), 'a scene');
  map.eventList = []; G.view.analysis.exits = [{ x: 3, y: 3 }];
  assert.ok(none(), 'a way out');
  G.view.analysis.exits = [];
  assert.equal(none(), false);
});

test('walls that are too thick, lead nowhere, change level or hold an event', () => {
  const rows = ['.####.', '.#~...', '.#....'];
  const at = (x, y) => rows[y]?.[x];
  const env = { open: (x, y) => at(x, y) === '.', wall: (x, y) => at(x, y) === '#', busy: () => false, level: () => 0, joined: () => true };
  assert.equal(planBreach([0, 0], 6, env).why, 'thick');
  assert.equal(planBreach([0, 1], 6, env).why, 'nowhere');
  assert.deepEqual(planBreach([0, 2], 6, env), { cells: [[1, 2]], far: [2, 2] });
  assert.equal(planBreach([0, 2], 6, { ...env, level: x => (x > 1 ? 1 : 0) }).why, 'level');
  assert.equal(planBreach([0, 2], 6, { ...env, busy: x => x === 1 }).why, 'busy');
  assert.equal(planBreach([0, 2], 2, env).why, 'none');
  assert.ok(wallToughness(3) > wallToughness(1));
  assert.equal(canWalk([0, 0], [3, 0], (x, y, d) => (d === 6 && x < 3 ? [x + 1, y] : null)), true);
  assert.equal(canWalk([0, 0], [3, 1], (x, y, d) => (d === 6 && x < 3 ? [x + 1, y] : null)), false);
});

test('off by its setting, in co-op and on maps that go round; turning it off puts one back out of the wall', t => {
  const { breach, blow, map } = place(t, ROOMS);
  G.coop = { active: true }; blow(2, 1, 6); blow(2, 1, 6); assert.equal(breach.worn.size, 0);
  G.coop = null; map.loopX = true; blow(2, 1, 6); assert.equal(breach.worn.size, 0);
  map.loopX = false; blow(2, 1, 6); blow(2, 1, 6);
  assert.equal(breach.holes.length, 1);
  assert.deepEqual(breach.outside(3, 1), [2, 1]);
  assert.deepEqual(breach.outside(1, 1), [1, 1]);
  map.playerChar.fx = 3; map.playerChar.fy = 1;
  G.settings.breakWalls = false;
  breach.update(0.1, false);
  assert.equal(breach.holes.length, 0);
  assert.deepEqual(G.player.at, [2, 1]);
  assert.equal(breach.combat.root.children.length, 0);
});

test('the hole is lined all along its way', () => {
  const g = tunnelGeometry({ line: [3, 1, 7.5, 1], floor: 0, end: 0.6, high: 2.3, seed: 5 }, [[120, 100, 80]]);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  assert.ok(min.x < 3.2 && max.x > 7.3 && max.y > 2.6 && max.z - min.z > 2 * HOLE.half);
  for (const v of g.getAttribute('position').array) assert.ok(Number.isFinite(v));
  g.dispose();
});

const OPEN = Array.from({ length: 11 }, () => '.'.repeat(11));
test('held rewind coalesces terrain requests and commits the floor and mesh together', t => {
  const { breach, boom } = place(t, OPEN);
  boom(5, 5); const first = G.floorAt(5, 5);
  boom(5, 5); boom(5, 5);
  const last = G.floorAt(5, 5);
  assert.ok(last < first);
  breach.rewind(3);
  breach.works.go(0);
  assert.equal(G.floorAt(5, 5), last);
  breach.rewind(2.5); breach.rewind(2);
  assert.equal(breach.works.list.length, 1);
  breach.works.finish();
  assert.equal(breach.craters.length, 1);
  assert.equal(G.floorAt(5, 5), first);
  assert.ok(breach.earth.children.length);
  breach.rewind(0); breach.works.finish();
  assert.equal(breach.earth, null);
  assert.equal(G.floorAt(5, 5), 0);
  boom(5, 5); breach.rewind(0); breach.clear();
  assert.ok(!breach.repair && breach.works.idle);
});

test('worker connectivity is reused only on the same immutable floor and water owner',t=>{
  const {breach,boom}=place(t,OPEN);
  boom(5,5);
  const original=breach.craters;
  const edges=new Int32Array([2,3]);
  let starts=0;
  const commits=[];
  G.scenery={gust(){},water:{dig:(list,data)=>commits.push([list,data])}};
  breach.jobs.basin=()=>{ starts++; return {done:true,value:edges}; };
  const apply=list=>{ breach.works.add(breach.laying(list)); breach.works.finish(); };
  apply(original);
  apply(original);
  assert.equal(starts,1);
  assert.equal(commits[1][1],edges);
  G.scenery.water={...G.scenery.water};
  apply(original);
  assert.equal(starts,2);
  boom(6,5);
  apply(breach.craters);
  assert.equal(starts,3);
  breach.clear();
});

test('a late basin result cannot publish a floor discarded by a deeper rewind',t=>{
  const {breach,boom}=place(t,OPEN);
  boom(5,5); boom(6,5);
  const before=G.floorAt(6,5), commits=[];
  G.scenery={water:{dig:list=>commits.push(list.length)}};
  const job={id:1,done:false};
  breach.jobs.basin=()=>job;
  breach.rewind(2);
  breach.works.go(10000);
  assert.equal(G.floorAt(6,5),before);
  assert.deepEqual(commits,[]);
  breach.rewind(0);
  job.done=true; job.value=new Int32Array([2,3]);
  breach.works.finish();
  assert.deepEqual(commits,[0]);
  assert.equal(G.floorAt(6,5),0);
  assert.equal(breach.earth,null);
  G.scenery=null;
  assert.ok(boom(6,5));
  assert.equal(breach.craters.length,1);
  assert.ok(G.floorAt(6,5)<0);
  breach.clear();
});

test('rewind cancels unfinished digging without flushing a forward blast or spawning debris', t => {
  const { breach, boom } = place(t, OPEN);
  boom(5, 5); const ground = G.floorAt(5, 5);
  let ran = false;
  breach.works.add((function* () { yield; ran = true; })());
  breach.works.go(0);
  breach.rewind(1.5);
  breach.works.finish();
  assert.equal(ran, false);
  assert.equal(G.floorAt(5, 5), ground);
  breach.clear();
});

test('a crater is a dip one can always walk out of', t => {
  const { breach, map, boom } = place(t, OPEN);
  assert.ok(boom(5, 5, 2));
  assert.equal(DUG.dugOn.value, 1); let was = G.floorAt(5, 5);
  assert.ok(G.floorAt(5, 5) < -0.5);
  assert.equal(G.floorAt(1, 1), 0);
  for (let i = 0; i < 12; i++) { boom(5, 5, 3); const now = G.floorAt(5, 5); if (i < 3) assert.ok(now < was - 0.1, 'each goes deeper'); was = now; }
  assert.ok(was > -LAND.bed - 1.5 && breach.craters.every(c => c.r <= PIT.most + 0.01 && c.depth <= PIT.deepest));
  // smooth all over: no step to be stopped by or to fall off, and every way still open
  for (let x = 0; x < 10; x += 0.05) assert.ok(Math.abs(G.floorAt(x, 5) - G.floorAt(x + 0.05, 5)) < 0.075 * LAND.slope * 1.1);
  for (let x = 1; x < 9; x++) for (const d of [2, 4, 6, 8]) assert.equal(map.playerEdgePassable(x, 5, d), true);
  breach.clear();
  assert.equal(G.floorAt(5, 5), 0);
  assert.equal(DUG.dugOn.value, 0);
});

test('none under an event, in water, by a wall or a drop; it shrinks to fit', t => {
  const rows = OPEN.map((r, y) => (y === 5 ? '..#....~...' : r));
  const ev = { x: 9, y: 9, erased: false, page: {} };
  const { breach, boom, mesh } = place(t, rows, { events: [ev] });
  for (const [x, y] of [[7, 5], [2, 5], [9, 9]]) assert.equal(boom(x, y), false);
  boom(5, 5);
  assert.ok(breach.craters.length === 1 && breach.craters[0].r * PIT.rim <= 2.01 * T);
  breach.clear();
  mesh.floorAt = (fx) => (fx > 4.5 ? -1 : 0);
  assert.equal(boom(4.4, 2), false);
});

test('the bowl follows the ground: its edge meets the floor, its middle is the deepest', () => {
  const env = { floor: () => 3 }, one = planCrater(2, 2, 1.5, env);
  assert.equal(one.floor, 3);
  assert.ok(dipOf(one, 2, 2) <= -one.depth * 0.85 && dipOf(one, 2, 2) >= -one.depth * 1.11);
  assert.equal(dipOf(one, 2 + one.r * PIT.rim, 2), 0);
  assert.ok(dipOf(one, 2 + one.r, 2) > 0);
  assert.equal(planCrater(2, 2, 0.3, env), null);
  let list = [];
  for (let i = 0; i < 40; i++) list = dig(list, planCrater(i * 9, 0, 1, env));
  assert.equal(list.length, 40);
  for (let i = 0; i < 40; i++) assert.ok(dip(list, i * 9, 0) < -0.3, 'the first are still there');
  assert.equal(dip(list, -100, 0), 0);
  const g = craterGeometry([one], () => [100, 90, 60]);
  g.computeBoundingBox();
  assert.ok(g.boundingBox.min.y < 3 - one.depth * 0.9 && g.boundingBox.max.y < 3.2);
  g.dispose();
});

test('a blast digs the ground and wears the wall beside it', t => {
  const { breach } = place(t, ['###########', ...OPEN.slice(0, 9), '###########']);
  breach.time = 5;
  breach.blast({ x: 5.5 * T, y: 0, z: 2.9 * T }, 3, 3);
  assert.equal(breach.craters.length, 1);
  assert.equal(breach.worn.size, 1);
  // a shot straight into the floor
  breach.time = 9;
  breach.hit(new THREE.Vector3(5.5 * T, 0, 7 * T), { x: 0.2, y: -1, z: 0 }, 2);
  assert.equal(breach.craters.length, 2);
});

test('a hollow keeps to the wall it is in, grows with each blow, and there are only so many', async () => {
  const { BITE, BITES, bite, biteGeometry, planBite, setBites } = await import('../src/world/bites.js');
  const face = { x: 0, z: 0, nx: 0, nz: 1, lo: -1.5, hi: 1.5, floor: 0, top: 3 };
  const one = planBite({ x: 1.4, y: 0.1, z: 0 }, 0.6, face);
  assert.ok(one.x + one.r <= 1.5 + 1e-9 && one.y > 0.3);
  assert.equal(planBite({ x: 0, y: 1, z: 0 }, 1, { ...face, lo: -0.2, hi: 0.2 }), null, 'no room');
  let list = bite([], planBite({ x: 0, y: 1.5, z: 0 }, 0.5, face), face);
  const r = list[0].r;
  for (let i = 0; i < 20; i++) list = bite(list, planBite({ x: 0, y: 1.5, z: 0 }, 0.5, face), face);
  assert.ok(list.length === 1 && list[0].r > r && list[0].r <= BITE.most);
  for (let i = 1; i < 40; i++) { const f = { ...face, x: i * 9 }; list = bite(list, planBite({ x: i * 9, y: 1.5, z: 0 }, 0.5, f), f); }
  assert.equal(list.length, BITE.max);
  setBites(list); assert.equal(BITES.biteCount.value, BITE.max); setBites([]); assert.equal(BITES.biteCount.value, 0);
  const g = biteGeometry(list[0], [[120, 110, 100]]);
  g.computeBoundingBox();
  assert.ok(g.boundingBox.max.z < 0.2 && g.boundingBox.min.z < -0.1 && g.boundingBox.min.y >= -0.01, 'behind the face, above the floor');
  g.dispose();
});

test('a wall too thick to open is hollowed, then a piece falls out of its front: nobody walks or looks through, and it is whole when the area is left', t => {
  const { breach, map } = place(t, ['.......', '.......', '#######', '#######', '#######']);
  for (let i = 0; i < 12; i++) { breach.time += 1; breach.hit(new THREE.Vector3(3.5 * T, 1.2, 1.98 * T), { x: 0, y: 0, z: 1 }, 5); if (!i) { assert.equal(breach.bites.length, 1); assert.equal(breach.holes.length, 0); } }
  assert.equal(breach.holes.length, 1); assert.equal(breach.holes[0].blind, true); assert.equal(breach.cells.size, 0);
  assert.equal(map.playerEdgePassable(3, 1, 2), false); assert.equal(lineOfSight(3, 1, 3, 4), false);
  breach.clear();
  assert.equal(breach.bites.length, 0); assert.equal(breach.holes.length, 0);
});

test('a big crater goes round what stands in it, which stays at its height', () => {
  const env = { floor: (x, z) => (Math.floor(x / T) === 6 && Math.floor(z / T) === 5 ? null : 0), beside: () => 'keep' };
  const c = planCrater(5.5 * T, 5.5 * T, 4, env);
  assert.ok(c && c.keep.length === 1 && c.r > 3.5);
  assert.ok(Math.abs(dipOf(c, 6.5 * T, 5.5 * T)) < 1e-9);
  assert.ok(dipOf(c, 4 * T, 5.5 * T) < -0.5);
  assert.equal(planCrater(5.5 * T, 5.5 * T, 4, { ...env, beside: () => null })?.r > 1.2, false, 'never up to water or stairs');
});

test('a mark fades out before water, but runs right up to a wall', t => {
  const p = place(t, ['######~~~~~~~', '.............', '.............', '.............', '.............', '.............', '.............', '.............', '.............', '.............']);
  const softest = (x, y) => {
    p.breach.scars = []; p.breach.mark({ x: (x + 0.5) * 1.5, z: (y + 0.5) * 1.5 }, 1.2, 'fire');
    const s = p.breach.scars.at(-1); assert.ok(s, 'a mark is laid');
    const g = p.breach.sheets.get(s).mesh.geometry.attributes.soft.array;
    assert.ok(g.length > 20); return Math.min(...g);
  };
  assert.ok(softest(9, 1) < 1); assert.equal(softest(2, 1), 1); assert.equal(softest(6, 6), 1);
});

test('a great blast breaks the nearest ground it reaches, and a puddle one can walk through stays while the ground about it goes', t => {
  const open = '...............', rows = ['###############', ...Array.from({ length: 12 }, () => open), '###############'], wet = rows.map((r, y) => (y === 6 ? r.slice(0, 7) + '~' + r.slice(8) : r));
  const { breach } = place(t, rows);
  assert.ok(breach.crater({ x: 7.5 * T, y: 0, z: 0.4 * T }, 6, true, 'fire', { great: true }), 'struck at a wall');
  assert.ok(breach.craters.length === 1 && breach.craters[0].z > T); breach.clear();
  assert.ok(!breach.crater({ x: 7.5 * T, y: 0, z: 0.1 }, 1, true, null, {}) || breach.craters[0].z > 0);
  const pond = place(t, wet), any = pond.map.grid.anyPassable.bind(pond.map.grid);
  assert.ok(!pond.breach.crater({ x: 8.5 * T, z: 6.5 * T }, 3, true) || pond.breach.craters[0].r < 1.6, 'deep water'); pond.breach.clear(); pond.map.grid.anyPassable = (x, y) => (x === 7 && y === 6) || any(x, y);
  assert.ok(pond.breach.crater({ x: 9 * T, z: 6.5 * T }, 3, true)); assert.ok(pond.breach.craters[0].r > 2.5); assert.equal(dip(pond.breach.craters, 7.5 * T, 6.5 * T), 0, 'the puddle lies as it lay');
});

test('slabs are torn out one by one, each from a hole of its own, none from under who looks on', t => {
  const { breach, map } = place(t, ['###################', ...Array.from({ length: 16 }, () => '#.................#'), '###################']);
  map.playerChar.fx = 9; map.playerChar.fy = 9; breach.time = 5;
  for (let i = 0; i < 12; i++) { breach.wrench({ x: 9.5 * T, z: 9.5 * T }, 9, 3, { size: 1.1, clear: 3 }); breach.works.finish(); }
  assert.ok(breach.craters.length > 12 && breach.craters.every(c => c.points)); assert.equal(dip(breach.craters, 9.5 * T, 9.5 * T), 0);
  for (const c of breach.craters) assert.ok(Math.hypot(c.x - 9.5 * T, c.z - 9.5 * T) > 3);
  const n = breach.craters.length; for (let i = 0; i < 9; i++) breach.wrench({ x: 9 * T, z: 9 * T }, 6); assert.ok(breach.works.list.length <= 3, 'they do not pile up'); breach.works.drop(); assert.equal(breach.craters.length, n);
});

test('a switch wall splits into fragments but only its switch can open it', t => {
  const { map, breach, cut, box } = masonry(t, ['.....', '..#..', '.....']);
  map.grid.region = (x, y) => x === 2 && y === 1 ? 1 : 0;
  const geo = box(2, 1), before = geo.index.array.slice();
  cut(sheetOf(new THREE.Vector3(2.25, 1.25, 2.25), [0.96, -0.28, 0], [0.96, 0.28, 0], 6));
  assert.equal(breach.chunks.all.length, 2);
  assert.notDeepEqual(geo.index.array, before);
  assert.ok(!breach.cell(2, 1));
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
  G.state.sw = n => n === 53;
  assert.equal(map.playerEdgePassable(1, 1, 6), true);
  breach.undo(-Infinity, []);
  assert.deepEqual(geo.index.array, before);
  assert.equal(breach.chunks.all.length, 0);
});

test('successive blasts dig across a loop seam and rewind restores the prior height', t => {
  const { breach, mesh } = place(t, Array(11).fill('...........'), { loop: true });
  const planes = new Map();
  mesh.floorParts = (x, y) => {
    const k = x + y * 11;
    if (!planes.has(k)) planes.set(k, new THREE.PlaneGeometry());
    return [{ geometry: planes.get(k), start: 0, count: 6 }];
  };
  mesh.group = new THREE.Group();
  G.view.loop = { copies: [{ obj: mesh.group.clone() }] };
  breach.startChaos();
  const at = { x: 0, z: 5.5 * T }, c = breach.chaos;
  c.blast(at, 7, 6); c.work.finish(); c.flush();
  const first = breach.floorAt(0, 5);
  assert.ok(first < -1);
  assert.equal(breach.floorAt(0, 5), breach.floorAt(11, 5));
  assert.ok(Math.abs(breach.floorAt(-0.50001, 5) - breach.floorAt(-0.49999, 5)) < 0.001);
  breach.time++;
  c.blast(at, 7, 7); c.work.finish(); c.flush();
  assert.ok(breach.floorAt(0, 5) < first);
  assert.equal(c.cells.size, 0);
  c.undo(0.5);
  assert.equal(breach.floorAt(0, 5), first);
  breach.fill(0, 5.5 * T, 1);
  assert.equal(breach.floorAt(0, 5), null);
  assert.equal(breach.floorAt(10, 5), null);
  assert.ok(breach.floorAt(1, 5) < 0);
  c.undo(-Infinity);
  assert.equal(breach.floorAt(0, 5), null);
  breach.clear();
  for (const g of planes.values()) g.dispose();
});

for (const across of [false, true]) test(`stair damage preserves the incline and both landings along ${across ? 'X' : 'Z'}`, t => {
  const { breach, mesh, map } = place(t, ['...', '...', '...']);
  const geometry = new THREE.PlaneGeometry(), original = geometry.index.array.slice();
  mesh.isSlope = (x, y) => x === 1 && y === 1;
  mesh.isCrossStair = () => across;
  mesh.floorAt = (x, y) => (across ? x : y) - 1;
  mesh.floorParts = () => [{ geometry, start: 0, count: 6 }];
  breach.startChaos();
  const dirs = across ? [4, 6] : [2, 8], before = dirs.map(d => map.playerEdgePassable(1, 1, d));
  assert.ok(breach.hit(new THREE.Vector3(2.25, 0, 2.25), new THREE.Vector3(0, -1, 0), 4));
  breach.chaos.flush();
  assert.notDeepEqual(geometry.index.array, original);
  assert.ok(breach.floorAt(1, 1) < -0.2);
  for (const v of [0.5, 1.49999]) {
    const h = across ? breach.floorAt(v, 1) : breach.floorAt(1, v);
    assert.ok(Math.abs(h - (v - 1) * T) < 0.001);
  }
  assert.deepEqual(dirs.map(d => map.playerEdgePassable(1, 1, d)), before);
  breach.undo(-Infinity, []);
  assert.deepEqual(geometry.index.array, original);
  breach.clear(); geometry.dispose();
});

test('craters release foundation tiles but preserve event and exit platforms', t => {
  const { breach } = place(t, Array(18).fill('.'.repeat(18)), { events: [{ x: 10, y: 8, page: {} }] });
  G.view.analysis.exits.push({ x: 8, y: 10 });
  const seen = [];
  G.sandbox = { active: true, works: {
    field: { stands: (x, y) => x === 8 && y === 8 || x === 10 && y === 8 || x === 8 && y === 10 },
    undermine(land, cells) { seen.push(...cells); assert.ok(land.at(8.5 * T, 8.5 * T) < -0.3); },
  } };
  const at = { x: 8.5 * T, y: 0, z: 8.5 * T };
  const opts = { great: true, shock: true, quiet: true, scale: 1 };
  const contact = breach.openGround(at, 8, null, opts);
  assert.ok(contact);
  assert.deepEqual(seen, []);
  breach.crater(at, 8, true, null, { ...opts, contact });
  assert.deepEqual(seen, [[8, 8]]);
  assert.ok(G.floorAt(8, 8) < -0.3);
  assert.equal(G.floorAt(10, 8), 0);
  assert.equal(G.floorAt(8, 10), 0);
  breach.undo(-Infinity, []);
  assert.equal(G.floorAt(8, 8), 0);
});

test('the last overlapping blast drops the isolated turf and rewinding it brings the patch back', t => {
  const { breach } = place(t, Array(20).fill('.'.repeat(20)));
  const x = 10.5 * T, z = x;
  for (let i = 0; i < 6; i++) {
    breach.time = i + 1;
    const a = i * Math.PI / 3;
    breach.crater({ x: x + 2.6 * Math.cos(a), z: z + 2.6 * Math.sin(a) }, 2.55, true, null, { quiet: true, scale: 1 });
  }
  assert.ok(G.floorAt(10, 10) < -0.3, String(G.floorAt(10, 10)));
  assert.ok(breach.craters.some(p => p.points && p.born === 6));
  breach.undo(5.5, []);
  assert.ok(G.floorAt(10, 10) > -0.3);
});
