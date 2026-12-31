import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { GameState } from '../src/game/state.js';
import { Player } from '../src/entities/player.js';
import { GameMap } from '../src/world/gamemap.js';
import { Stones } from '../src/world/stones.js';
import { Chunks } from '../src/world/chunks.js';
import { Swim } from '../src/world/swim.js';

globalThis.addEventListener ||= () => {};
const { Breach } = await import('../src/combat/breach.js');

function course(t, sandbox = false) {
  const old = { ...G };
  t.after(() => { for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  let move = 0, jump = false;
  const wall = (x, y) => !sandbox && y === 5;
  const m = new GameMap();
  m.grid = { w: 20, h: 20, valid: (x, y) => x >= 0 && x < 20 && y >= 0 && y < 20,
    region: () => 0, terrainTag: () => 0, passable: (x, y) => !wall(x, y) };
  m.tilesAt = () => undefined;
  m.onPlayerTile = () => {};
  const field = new Stones();
  if (sandbox) field.build('wall', 3, 5);
  Object.assign(G, { vr: false, time: 1, map: m, state: new GameState(), arena: null, coop: null, combat: null,
    scenery: null, terrain: null, cleared: null, audio: null, floorAt: () => 0, swim: new Swim(),
    sandbox: sandbox ? { active: true, weight: 1, works: { field, shut: (x, y) => field.shut(x, y) } } : null,
    view: { mesh: { waters: [], buildingAt: wall, isSolid: wall, solidTopAt: () => 2 }, analysis: { exits: [] } },
    settings: { moveSpeed: 3, runMultiplier: 1.5, eyeHeight: 1.6, snapTurn: true },
    input: { mouse: { dx: 0, dy: 0 }, moveVector: () => ({ x: 0, y: move }), running: () => false,
      dodge: () => false, jumpPressed: () => jump, interact: () => false, turnAxis: () => 0, haptic() {} },
    ui: { messageBusy: () => false } });
  G.breach = new Breach({ root: new THREE.Group(), enemies: [] }, {});
  G.state.party.leader = () => ({ hp: 100, skillCanceled: () => false });
  const rig = new THREE.Group(), camera = new THREE.PerspectiveCamera();
  rig.add(camera); camera.position.y = 1.6;
  const p = G.player = new Player(rig, camera), pc = m.playerChar;
  p.teleportTo(4, 7);
  function tick(n, direction = 0, leap = false) {
    move = direction;
    for (let i = 0; i < n; i++) { jump = leap && i === 0; G.time += 1 / 60; p.update(1 / 60); }
  }
  function climb() {
    tick(60, -1); assert.ok(pc.fy >= 5.71);
    tick(33, -1, true); assert.ok(pc.fy >= 5.71);
    tick(sandbox ? 46 : 32, -1, true); tick(105);
  }
  return { field, pc, p, tick, climb };
}

test('holding movement retraces the entry step only after a real enclosure, never across a story lock', t => {
  const { pc, tick } = course(t);
  const { mesh } = G.view, { grid } = G.map;
  let closed = false;
  mesh.isPit = () => false;
  mesh.isSolid = (x, y) => y === 5 || closed && x === 4 && y === 6;
  grid.passable = (x, y) => !mesh.isSolid(x, y);
  grid.tile = () => 2816;
  G.breach.startChaos();
  tick(65, -1);
  assert.equal(pc.y, 6);
  tick(70, -1);
  assert.equal(pc.y, 6, 'pushing against one wall is not an enclosure');
  closed = true;
  G.view.analysis.exits.push({ x: 4, y: 6 });
  tick(65, -1);
  assert.equal(pc.y, 6, 'an exit cannot be skipped');
  G.view.analysis.exits.length = 0;
  tick(60);
  assert.equal(pc.y, 6, 'no automatic movement while idle');
  tick(55, -1);
  assert.deepEqual([pc.x, pc.y], [4, 7]);
  G.breach.clear();
});

test('jump onto solid masonry, fall when it breaks and walk under the lintel', t => {
  const { field, pc, p, tick, climb } = course(t, true);
  climb();
  assert.equal(pc.y, 5);
  assert.equal(p.floorY, 4);
  field.take(field.cells.get(4 + 5 * 512).stones.filter(s => s.gone === null));
  tick(8); assert.ok(p.floorY < 4 && p.floorY > 3);
  tick(90); assert.ok(p.floorY < 0.01);
  p.teleportTo(6, 7); tick(60, -1); tick(20, 0, true);
  assert.ok(p.jumpY <= 0.91);
  tick(55, -1); assert.ok(pc.y < 5);
});

test('the roof can be reached without unlocking the far side of a sealed map', t => {
  const { p, pc, tick, climb } = course(t);
  climb();
  assert.equal(p.floorY, 3);
  assert.deepEqual(p.footing.home, [4, 6]);
  assert.ok(p.outOfReach());
  tick(60, -1); assert.equal(pc.y, 5);
  tick(90, 1); assert.ok(pc.y > 5);
  assert.equal(p.footing.home, null);
  tick(65); assert.ok(p.floorY < 0.01);
});

test('jumping respects a transfer on a wall', t => {
  const { p, pc, climb } = course(t);
  G.view.analysis.exits.push({ x: 4, y: 5 });
  climb();
  assert.equal(p.floorY, 0); assert.equal(pc.y, 6);
});

test('heavy approaching debris shoves once, with no hit on rewind or with knockback off', t => {
  const { tick, p } = course(t);
  tick(2);
  const eye = p.headWorld(new THREE.Vector3());
  const c = { p: eye.clone(), v: new THREE.Vector3(-20, 0, 0), r: 1, building: {} };
  const hit = () => { c.p.copy(eye); c.p.x -= 0.6; Chunks.prototype.spare.call({ all: [c] }, eye, 0.9, 1 / 60, p.footing.impact); };
  hit(); assert.equal(p.knock, null);
  c.v.x = 20; G.settings.hitKnockback = false; hit(); assert.equal(p.knock, null);
  G.settings.hitKnockback = true; G.combat = { cheat: { still: {} } }; hit(); assert.equal(p.knock, null);
  G.combat = null; hit(); assert.equal(p.knock.dist, 0.9);
  tick(27); hit(); assert.equal(p.knock, null);
  tick(10); hit(); assert.ok(p.knock);
});

test('wading slows steps, currents push through collision and ice supports the player', t => {
  const { tick, pc, p } = course(t);
  const patch = { level: 0, y: -0.35, vx: 0, vz: -40, ice: 0 };
  G.scenery = { water: { w: 20, byCell: new Map([6, 7].map(y => [4 + y * 20, { wade: true }])), at: () => patch } };
  tick(1);
  assert.ok(G.swim.contact.pace > 0.62 && G.swim.contact.pace < 1);
  assert.equal(G.swim.contact.vz, -2.4);
  assert.ok(!G.swim.swimming);
  tick(90);
  assert.ok(pc.fy > 5.7 && pc.fy < 5.75);
  assert.ok(Math.abs(p.floorY + 0.35) < 0.01);
  patch.ice = 1; tick(90);
  assert.equal(G.swim.contact.pace, 1);
  assert.equal(G.swim.contact.vz, 0);
  assert.ok(Math.abs(p.floorY) < 0.01);
  patch.ice = 0; tick(60); patch.vz = 30; tick(3, 0, true);
  assert.ok(p.jumpY > 0.05);
  const start = pc.fy; tick(10);
  assert.equal(pc.fy, start);
  G.settings.swimming = false; tick(1);
  assert.equal(G.swim.contact, null);
});

test('flooded craters use the wet bed and stop dragging after the water recedes', t => {
  const { tick, p } = course(t);
  const patch = { level: -0.2, y: -2, vx: 0, vz: 0 };
  G.floorAt = () => -2;
  G.scenery = { water: { open: [{}], at: () => patch } };
  tick(120);
  assert.ok(p.floorY > -1.55 && p.floorY < -1.45);
  patch.level = -2;
  tick(120);
  assert.equal(G.swim.contact, null);
  assert.ok(Math.abs(p.floorY + 2) < 0.01);
});
