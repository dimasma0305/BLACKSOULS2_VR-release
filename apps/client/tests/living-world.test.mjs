// Grown trees, water with a bed, things made as real ones, and swimming.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';

globalThis.addEventListener ||= () => {};
const { lakeBed, slopeDown, DEEP, WATER, toneOf } = await import('../src/world/water.js');
const { MODELS, readProp, propModel, wreckOf } = await import('../src/world/props.js');
const { readTree, growTree, stumpOf } = await import('../src/world/trees.js');
const { shapeOfTile } = await import('../src/world/shape-list.js');
const { Swim, Reach, SWIM } = await import('../src/world/swim.js');
const { Breach } = await import('../src/combat/breach.js');
const { MapGrid } = await import('../src/world/mapmesh.js');
const { GameMap, PlayerChar } = await import('../src/world/gamemap.js');
const { Player } = await import('../src/entities/player.js');
const T = 1.5, finite = g => [...g.getAttribute('position').array, ...g.getAttribute('normal').array].every(Number.isFinite);
const drawn = (w, h, ink) => { const px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = ink(x, y); if (c) px.set([...c, 255], (y * w + x) * 4); } return { px, w, h }; };

test('the bed goes down from the shore, meets it, and is shallow where one wades', () => {
  const bed = lakeBed({ at: (x, y) => (x >= 0 ? { level: 0, wade: y > 20 } : null), shore: x => (x < 0 ? { y: WATER.sunk, tone: [90, 80, 60] } : null) });
  assert.ok(Math.abs(bed(0, 3, 0).y - WATER.sunk) < 0.02, 'no step at the shore');
  let last = Infinity;
  for (const x of [0.1, 0.8, 1.6, 2.4, 6]) { const { y } = bed(x, 3, 0); assert.ok(Number.isFinite(y) && y <= last + 0.25); last = y; }
  assert.ok(Math.abs(bed(9, 3, 0).y - (WATER.sunk - DEEP)) < 1e-9);
  assert.ok(bed(9, 40, 0).y > -0.4, 'wading water is shallow');
  assert.equal(slopeDown(0), 0);
});

test('lava, a black drop and unread art are no water', () => {
  const flat = c => drawn(32, 32, () => c).px;
  assert.equal(toneOf(flat([220, 90, 20])), null); assert.equal(toneOf(flat([4, 4, 6])), null); assert.equal(toneOf(null), null);
  assert.ok(toneOf(flat([40, 90, 140])));
});

test('each thing is a whole model on the ground, and broken leaves a lower part of itself', () => {
  const art = drawn(32, 32, (x, y) => (x > 3 && x < 28 && y > 3 && y < 29 ? [90 + x * 3, 70 + y * 2, 50 + (x * y) % 40] : null));
  for (const model of MODELS) {
    const look = readProp(art, model, T / 32), m = propModel(look, 3), box = m.wood.boundingBox;
    assert.ok(finite(m.wood), `${model} has no broken corner`);
    assert.equal(m.wood.getAttribute('position').count, m.wood.getAttribute('color').count, model);
    assert.ok(box.min.y > -0.3 && box.min.y < 0.1 && box.max.y > 0.2 && box.max.y < 2, `${model} stands`);
    assert.ok(box.max.x - box.min.x < 2.4, `${model} keeps to its tile`);
    for (const burnt of [false, true]) {
      const left = wreckOf(m, look, { seed: 2, burnt });
      assert.ok(left.getAttribute('position').count > 30 && finite(left), `${model} leaves something`);
      assert.ok(left.boundingSphere.radius > 0.1); left.computeBoundingBox();
      assert.ok(left.boundingBox.max.y <= box.max.y * 0.45 + 1e-6, `${model} is broken low`);
    }
  }
  assert.equal(readProp(drawn(32, 32, () => null), 'barrel', T / 32), null);
  assert.equal(shapeOfTile(77, ['', '', '', '', '', 'Outside_B']), 'model:barrel');
  assert.equal(shapeOfTile(77, ['', '', '', '', '', 'Inside_B']), null);
});

test('a drawn tree is grown with a trunk, leaves and a stump, the same each time', () => {
  const tree = drawn(64, 96, (x, y) => (Math.hypot(x - 32, y - 32) < 27 ? [40, 110 + x % 40, 40] : Math.abs(x - 32) < 5 && y < 94 ? [110, 80, 50] : null));
  const look = readTree(tree, new Array(96).fill(32), true, T / 32);
  assert.equal(look.kind, 'broad'); assert.ok(look.wide > 0 && look.high > 4);
  const a = growTree(look, 4, { cards: 300 }), b = growTree(look, 4, { cards: 300 });
  assert.ok(finite(a.wood) && finite(a.leaves));
  assert.ok(a.wood.boundingBox.min.y < 0.1 && a.wood.boundingBox.max.y > 1.5);
  assert.deepEqual([...a.leaves.getAttribute('position').array.slice(0, 60)], [...b.leaves.getAttribute('position').array.slice(0, 60)]);
  assert.ok(finite(stumpOf(a, { seed: 1 })));
});

// ---- swimming: . floor, ~ deep water, # wall
function place(t, rows, { events = [], settings = {} } = {}) {
  const old = { ...G };
  t.after(() => { for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  const w = rows[0].length, h = rows.length, data = new Int16Array(w * h * 4), flags = new Int16Array(8192), FLOOR = 2816, WALL = 2864, DEEPS = 2048;
  data.fill(FLOOR, 0, w * h); flags[0] = 16; flags[WALL] = flags[DEEPS] = 15;
  const waters = [];
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') data[x + y * w] = WALL; if (c === '~') { data[x + y * w] = DEEPS; waters.push({ x, y, y0: -0.09, wade: false, id: DEEPS, over: [] }); } }));
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: ['', '', '', '', '', '', '', '', ''], flags: { data: flags } });
  const map = Object.create(GameMap.prototype), pc = Object.create(PlayerChar.prototype);
  Object.assign(pc, { x: 0, y: 0, fx: 0, fy: 0 });
  Object.assign(map, { grid, loopX: false, loopY: false, eventList: events, playerChar: pc, blockedCells: null });
  map.tilesAt = () => undefined;
  const solid = (x, y) => rows[y]?.[x] === '#';
  const mesh = { waters, isSolid: solid, isStackCell: () => false, isPit: () => false, isSlope: () => false, solidHeight: () => 2, lyingCells: [], floorAt: () => 0, solidTopAt: (x, y) => (solid(x, y) ? 2 : -Infinity) };
  Object.assign(G, { map, settings: { breakWalls: true, ...settings }, coop: null, terrain: null, arena: null, sandbox: null, lift: null, state: { sw: () => false }, view: { mesh, analysis: { exits: [] } }, floorAt: () => 0,
    ui: { said: [], toast(s) { this.said.push(s); } }, seAt: name => ({ name }), audio: { playSe() {} }, player: { floorY: 0, headWorld: () => new THREE.Vector3(), teleportTo(x, y) { Object.assign(pc, { x, y, fx: x, fy: y }); swim.left(); } } });
  const breach = new Breach({ root: new THREE.Group(), enemies: [], spawnGlow() {} }, { palette: () => [[120, 110, 100]] });
  G.breach = breach; G.combat = { breach, enemies: [], spawnGlow() {} };
  const swim = G.swim = new Swim();
  swim.toneAt = () => [40, 80, 120];
  const be = (x, y, n = 1) => { Object.assign(pc, { x, y, fx: x, fy: y }); for (let i = 0; i < n; i++) swim.update(0.1); };
  return { swim, map, pc, be };
}
const RIVER = ['.....', '~~~~~', '~~~~~', '.....'], ROUND = ['.....', '.~~~~', '.~~~~', '.....'];

test('a rendered garden pond does not create a new swimming route', t => {
  const { swim, be } = place(t, RIVER);
  G.view.mesh.waters[2].noSwim = true;
  be(2, 0);
  assert.equal(swim.edge(2, 0, 2), null);
  assert.equal(swim.edge(1, 0, 2), true);
});

test('one goes into deep water, and out only where one could have walked to', t => {
  const { swim, map, be } = place(t, RIVER);
  be(2, 0);
  assert.equal(swim.edge(2, 0, 2), true); assert.equal(map.playerEdgePassable(2, 0, 2), false, 'the map itself is as it was: nothing else counts water as a way');
  be(2, 1, 3);
  assert.ok(swim.swimming); assert.deepEqual(swim.outside(2, 1), [2, 0]);
  assert.equal(swim.edge(2, 1, 2), true, 'through it');
  be(2, 2, 90);
  assert.equal(swim.edge(2, 2, 2), null, 'the far bank, not to be walked to');
  assert.equal(G.ui.said.length, 1, 'said once, not each step');
  assert.equal(swim.edge(4, 1, 8), true, 'the bank one came from, anywhere along it');
  be(2, 0); assert.equal(swim.swimming, false);
});

test('a bank there is a way round to can be swum to', t => {
  const { swim, be } = place(t, ROUND);
  be(3, 0); be(3, 1); be(3, 2, 3);
  assert.equal(swim.edge(3, 2, 2), true);
});

test('a way round past a scene or a guard is none', t => {
  const guard = { x: 0, y: 1, page: {}, erased: false, trigger: 0, priorityType: 1, through: false, list: [{ code: 101 }] };
  const { swim, be } = place(t, ROUND, { events: [guard] });
  be(3, 0); be(3, 1); be(3, 2, 3);
  assert.equal(swim.edge(3, 2, 2), null);
  guard.erased = true;
  be(3, 2, 80);
  assert.equal(swim.edge(3, 2, 2), true, 'gone since: looked at again');
});

test('water with something of the story in it, walls, co-op and the setting keep one out', t => {
  const thing = { x: 2, y: 1, page: {}, erased: false, trigger: 1, priorityType: 0, through: false, list: [{ code: 201 }] };
  const { swim, be } = place(t, RIVER, { events: [thing] });
  be(2, 0);
  assert.equal(swim.edge(2, 0, 2), null); assert.equal(swim.edge(1, 0, 2), true); assert.equal(swim.edge(1, 1, 6), null);
  G.coop = { active: true }; assert.equal(swim.edge(1, 0, 2), null);
  G.coop = null; G.settings.swimming = false; assert.equal(swim.edge(1, 0, 2), null);
  G.settings.swimming = true; G.combat.enemies = [{ boss: true, alive: true, battle: {} }]; assert.equal(swim.edge(1, 0, 2), null, 'no way out of a boss fight');
});

test('a scene that moves the player begins on the shore, and turning it off puts one there', t => {
  const { swim, pc, be } = place(t, RIVER);
  be(2, 0); be(2, 1); be(2, 2, 2);
  try { pc.forceMoveRoute({ list: [{ code: 0 }] }); } catch { /* (what is asked of the route itself comes after) */ }
  assert.deepEqual([pc.x, pc.y, swim.swimming], [2, 0, false]);
  be(2, 0); be(2, 1);
  G.settings.swimming = false; swim.update(0.1);
  assert.deepEqual([pc.x, pc.y, swim.swimming], [2, 0, false]);
});

test('from the water no event is begun, but in the sandbox', t => {
  const { swim, be } = place(t, RIVER), me = Object.create(Player.prototype);
  be(2, 0); assert.equal(me.outOfReach(), false);
  be(2, 1); assert.equal(me.outOfReach(), true);
  G.sandbox = { active: true }; assert.equal(me.outOfReach(), false);
  assert.ok(swim.swimming);
});

test('one floats with the eyes over the water, and stands where it is shallow', t => {
  const { swim, be } = place(t, Array.from({ length: 12 }, (_, y) => (y ? '~'.repeat(12) : '.'.repeat(12))));
  be(6, 0); be(6, 1); be(6, 7);
  const eyes = swim.feet(6, 7, 1.6) + 1.6;
  assert.ok(Math.abs(eyes - (-0.09 + SWIM.eye)) < 0.06 || eyes > -0.09, 'never under');
  assert.ok(swim.feet(6, 0.52, 1.6) > swim.feet(6, 7, 1.6) + 0.5, 'the bed holds one near the shore');
  assert.equal(swim.feet(6, 0, 1.6), null);
});

test('what can be walked to is found a little at a time', () => {
  const r = new Reach([0, 0], (x, y, d) => (d === 6 && x < 50 ? [x + 1, y] : null));
  r.step(10); assert.equal(r.done, false); assert.equal(r.seen.has('50,0'), false);
  r.step(100); assert.ok(r.done && r.seen.has('50,0'));
});
