import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { clearEdgeCache, lineOfSight } from '../src/world/collision.js';
import { F } from '../src/world/tiles.js';

globalThis.addEventListener ||= () => {};
const { MapGrid, T } = await import('../src/world/mapmesh.js');
const { GameMap } = await import('../src/world/gamemap.js');
const { Chaos } = await import('../src/combat/chaos.js');

function yard(t, loopX = false) {
  const saved = { ...G };
  const data = new Int16Array(4 * 5 * 3), flags = new Int16Array(8192);
  data.fill(2816, 0, 15);
  flags[0] = F.STAR;
  // Standing at (2,1), both the west and north edges are blocked.
  data[7] = 2817;
  flags[2817] = F.LEFT | F.UP;
  const grid = new MapGrid({ width: 5, height: 3, data: { data } }, { flags: { data: flags } });
  const playerChar = { fx: 0, fy: 1, moveto(x, y) { this.fx = x; this.fy = y; } };
  const map = Object.assign(Object.create(GameMap.prototype), { grid, loopX, playerChar, eventList: [] });
  const rail = new THREE.PlaneGeometry(1, 1);
  const mesh = {
    isSolid: () => false, isPit: () => false,
    railFinish: () => ({ surface: 'wood' }),
    railParts(x, y, nx, ny) {
      return y === 1 && ny === 1 && x + nx === 3 ? [{ geometry: rail, start: 0, count: 6 }] : [];
    },
  };
  const breach = { time: 0, combat: {}, worn: new Map(), ground: () => 0, chips() {}, wakeAll() {} };
  Object.assign(G, { map, breach, state: { sw: () => false }, view: { mesh, loop: { copies: [{}] } },
    solidTopAt: () => -Infinity, coop: null, arena: null, terrain: null, sandbox: null });
  const c = breach.chaos = new Chaos(breach, new THREE.MeshBasicMaterial());
  breach.edge = (...args) => c.edge(...args);
  breach.cell = (...args) => c.cell(...args);
  const positions = [];
  c.burst = p => positions.push(p);
  clearEdgeCache();
  t.after(() => {
    c.dispose(); rail.dispose(); clearEdgeCache();
    for (const k of Object.keys(G)) if (!(k in saved)) delete G[k];
    Object.assign(G, saved);
  });
  const hit = (x, dir, power = 2) => c.ray({ x: (x + 0.5) * T, z: 1.5 * T, y: 1 }, { x: dir, z: 0 }, 1, 0, power);
  return { map, data, c, mesh, hit, playerChar, breach, positions, rail };
}

test('a fence shares wear from both sides, keeps other edges closed and restores partial damage', t => {
  const { map, breach, c, hit, positions, rail } = yard(t);
  const original = rail.index.array.slice();
  assert.equal(lineOfSight(1, 1, 2, 1), false);
  assert.ok(hit(1, 1, 0.6));
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
  breach.time = 1;
  assert.ok(hit(2, -1, 0.6));
  assert.equal(lineOfSight(1, 1, 2, 1), true);
  assert.ok(map.playerEdgePassable(1, 1, 6) && map.playerEdgePassable(2, 1, 4));
  assert.equal(map.playerEdgePassable(2, 0, 2), false);
  assert.equal(map.grid.passable(2, 1, 4), false);
  assert.equal(c.cells.size, 0);
  assert.equal(positions[0].x, 2 * T);
  assert.notDeepEqual(rail.index.array, original);
  c.undo(1);
  assert.deepEqual(rail.index.array, original);
  assert.equal(lineOfSight(1, 1, 2, 1), false);
  hit(2, -1, 0.6);
  assert.ok(map.playerEdgePassable(1, 1, 6));
  c.undo(-Infinity);
  hit(1, 1, 0.6);
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
});

test('a grazing ray intersects the first fence even when it crosses the next row a centimetre later', t => {
  const { map, c } = yard(t);
  assert.ok(c.ray({ x: 2.25, z: 2.24, y: 1 }, { x: 1, z: 1 }, 1.1, 0, 2));
  assert.ok(map.playerEdgePassable(1, 1, 6));
  assert.equal(map.playerEdgePassable(2, 1, 8), false);
});

test('Cleave and shocks break only crossed edges and charge once per cast', t => {
  const { map, c, positions } = yard(t);
  const from = { x: 2.25, z: 2.25, y: 1 };
  const blast = (r, p) => { c.blast(from, r, p); c.work.finish(); };
  blast(0.74, 40);
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
  blast(1, 1);
  assert.equal(map.playerEdgePassable(1, 1, 6), false);
  blast(1, 1);
  assert.ok(map.playerEdgePassable(1, 1, 6));
  assert.equal(map.playerEdgePassable(2, 1, 8), false);
  c.undo(-Infinity);
  c.cleave({ ...from, d: [1, 0, 0], u: [0, 1, 0], fan: 0.5, half: 3, to: 2 }, (_, run) => run());
  assert.ok(map.playerEdgePassable(1, 1, 6));
  assert.equal(map.playerEdgePassable(2, 1, 8), false);
  assert.equal(positions.length, 2);
});

test('an unpainted seam stays open through rewind, respects live restrictions and takes no damage', t => {
  const { map, data, hit, c, mesh, breach } = yard(t, true);
  data[5] = 2817;
  delete mesh.railFinish;
  const open = () => map.playerEdgePassable(4, 1, 6);
  assert.ok(open() && map.playerEdgePassable(0, 1, 4));
  assert.equal(hit(4, 1), false);
  assert.equal(c.rails.damage.size, 0);
  c.undo(-Infinity);
  assert.ok(open());
  map.grid.region = () => 50;
  assert.ok(open());
  map.regionCalls = { 50: [1, 2] };
  assert.equal(open(), false);
  delete map.regionCalls;
  map.grid.region = () => 1;
  assert.equal(open(), false);
  delete map.grid.region;
  G.view.analysis = { exits: [{ x: 0, y: 1 }] };
  assert.equal(open(), false);
  G.view.analysis = null;
  mesh.isPit = () => true; assert.equal(open(), false); mesh.isPit = () => false;
  mesh.isVoid = () => true; assert.equal(open(), false); delete mesh.isVoid;
  G.coop = { active: true }; assert.equal(open(), false); G.coop = null;
  G.arena = { blocksCell: x => x === 0, opens: () => false }; assert.equal(open(), false); G.arena = null;
  breach.ground = x => x ? 0 : 1;
  assert.equal(open(), false);
});

test('a seam has one timber fence and does not close inside a player during rewind', t => {
  const { map, data, hit, c, playerChar, positions } = yard(t, true);
  data[5] = 2817;
  assert.ok(hit(4, 1, 0.6) && hit(0, -1, 0.6));
  assert.ok(map.playerEdgePassable(4, 1, 6) && map.playerEdgePassable(0, 1, 4));
  assert.equal(positions[0].x, 0);
  playerChar.moveto(4.53, 1);
  c.undo(-Infinity);
  assert.ok(map.playerEdgePassable(4, 1, 6));
  playerChar.moveto(5, 1);
  c.update();
  assert.equal(map.playerEdgePassable(4, 1, 6), false);
});

test('a cut cannot bypass an exit, switch, slope, pit, arena, stage or co-op restriction', t => {
  const { map, mesh, hit, c } = yard(t);
  const blocked = () => {
    assert.equal(hit(1, 1, 100), false);
    assert.equal(c.rails.damage.size, 0);
    assert.equal(map.playerEdgePassable(1, 1, 6), false);
  };
  G.view.analysis = { exits: [{ x: 2, y: 1 }] }; blocked(); G.view.analysis = null;
  map.grid.region = x => x === 1 ? 1 : 0; blocked(); delete map.grid.region;
  mesh.isSlope = x => x === 1; blocked(); delete mesh.isSlope;
  mesh.isPit = x => x === 2; blocked(); mesh.isPit = () => false;
  G.arena = { blocksCell: x => x === 2, opens: () => false }; blocked(); G.arena = null;
  G.coop = { active: true }; blocked(); G.coop = null;
  G.terrain = { set: true, setAt: () => null }; blocked(); G.terrain = null;
  assert.equal(map.playerEdgePassable(0, 1, 4), false);
  assert.ok(hit(1, 1));
  assert.ok(map.playerEdgePassable(1, 1, 6));
});

test('a map-wide shock reaches the fence where both sides of the wave meet', t => {
  const { map, data, c, positions } = yard(t, true);
  data[5] = 2817;
  data[7] = 2816;
  map.grid.flags[2817] = F.LEFT;
  const blast = r => {
    c.blast({ x: 2.5 * T, z: 1.5 * T }, r, 1);
    c.work.finish();
  };
  blast(2.5 * T - 0.01);
  assert.equal(c.rails.damage.size, 0);
  blast(2.5 * T);
  assert.equal(map.playerEdgePassable(4, 1, 6), false);
  blast(2.5 * T);
  assert.equal(map.playerEdgePassable(4, 1, 6), true);
  assert.equal(positions.filter(p => p.x === 5 * T || p.x === 0).length, 1);
});

test('a huge shock scans a short loop once, regardless of radius', t => {
  const { map, c } = yard(t, true);
  const wrap = map.wrapX.bind(map);
  let wrapped = 0;
  map.wrapX = x => { wrapped++; return wrap(x); };
  c.blast({ x: 7.5 * T, z: 1.5 * T }, 100 * T, 8);
  assert.ok(wrapped <= 2 * map.grid.w * map.grid.h, `wrapped ${wrapped} times`);
  c.work.finish();
  assert.ok(map.playerEdgePassable(1, 1, 6));
  assert.ok(map.playerEdgePassable(2, 0, 2));
  assert.equal(c.rails.damage.size, 2);
});

test('saving or rewinding inside an isolated pocket uses the arrival side', t => {
  const { map, hit, c, playerChar } = yard(t);
  map.grid.flags[2817] |= F.RIGHT;
  map.grid.data[12] = 2817;
  assert.ok(hit(1, 1));
  playerChar.moveto(2, 1);
  assert.deepEqual(c.near(2, 1), [0, 1]);
  c.undo(-Infinity);
  assert.deepEqual([playerChar.fx, playerChar.fy], [0, 1]);
});
