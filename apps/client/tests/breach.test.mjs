import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { planBreach, canWalk, wallToughness, tunnelGeometry, setHoles, BREACH, HOLE } from '../src/world/tunnels.js';
import { PIT, planCrater, dig, dip, dipOf, craterGeometry } from '../src/world/craters.js';
import { DUG, FLAT, LAND, showLand } from '../src/world/land.js';

globalThis.addEventListener ||= () => {};
const { Breach } = await import('../src/combat/breach.js');
const { MapGrid } = await import('../src/world/mapmesh.js');
const { edgeOpenCached, clearEdgeCache, lineOfSight } = await import('../src/world/collision.js');
const { GameMap } = await import('../src/world/gamemap.js');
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
