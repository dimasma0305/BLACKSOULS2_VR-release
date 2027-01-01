import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { initAssets } from '../src/data/assets.js';
import { hidePart, showPart, quadRuns, plugsWay, materialOf, uprightBreaks } from '../src/world/breakables.js';
import { FALL, coarse, lean } from '../src/world/felling.js';
import { Debris, blocksOf, stumpPixels } from '../src/world/debris.js';
import { fracture } from '../src/world/chunks.js';
import { BloodSpray } from '../src/combat/enemy-death.js';
import { ordinaryGeometryChunks } from '../src/world/map-geometry.js';
import { plankFace, wallBoards } from '../src/world/timber-walls.js';
import { excavation, excavationHeight, ruinGeometry } from '../src/world/ruins.js';

globalThis.addEventListener ||= () => {};
const { Breakables } = await import('../src/combat/breakables.js');

test('an empty marker needs actual scenery geometry before it can block or take a hit', () => {
  const b = Object.create(Breakables.prototype);
  b.looks = new WeakMap();
  b.pixels = () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096) });
  const look = { model: 'scenery', style: 'wildwoodRock', fixed: true };
  const wood = new THREE.BoxGeometry(1, 0.84, 1);
  const p = { kind: 'stand', material: 'stone', model: { look, model: { wood, high: 0.84 }, size: 1 } };
  assert.equal(b.look(p).drawn, 1);
  assert.equal(b.look(p).high, 0.84);
  assert.equal(b.look({ ...p, model: null }).drawn, 0);
  assert.equal(b.look({ ...p, model: { ...p.model, model: { wood: new THREE.BufferGeometry() } } }).drawn, 0);
  wood.dispose();
});

test('an edge rail and tree sharing a foot keep independent wear across rebuilds', () => {
  const tree = { kind: 'stand', feet: [[11, 12]], hung: true, base: 0 };
  const rail = { ...tree, damageKey: 'inside:11,12', edgeRail: true };
  const key = p => Breakables.prototype.key(p);
  assert.notEqual(key(rail), key(tree));
  assert.equal(key({ ...rail }), key(rail));
  assert.equal(key({ ...rail, eventKey: 'switch' }), 'switch');
  const above = { ...tree, base: 1 };
  const world = { byCell: new Map([['11,12', [above]]]), state: new Map(), key, allowed: () => true,
    middle: () => null, smash: st => { st.broken = true; } };
  Breakables.prototype.over.call(world, rail);
  assert.equal(world.state.size, 0);
  Breakables.prototype.over.call(world, { ...rail, edgeRail: false });
  assert.ok(world.state.get(key(above))?.broken);
});
const { Breach } = await import('../src/combat/breach.js');
const { GameMap } = await import('../src/world/gamemap.js');
const { MapGrid, T, buildMapMesh } = await import('../src/world/mapmesh.js');

const names = ['', '', '', '', '', 'Inside_B', 'Inside_C', 'VXTileD', 'RoyalTileset-TileB'];
const FLOOR = 2816, CRATE = 224, CHAIR = 578, TABLE = 96, POT = 300, COUNTER = 3200;

test('clearing an event figure touches only its surviving matched pages and leaves scenery underneath', () => {
  const hit = [];
  const chaos = {
    on: true, sealed: x => x === 3, inert: e => e.id !== 4,
    events: x => [{ id: 101, tileId: 12 }, { id: x, tileId: x === 2 ? 13 : 12 }],
    strike: ([e]) => hit.push(e.id),
  };
  const b = new Breakables({ breach: { chaos } });
  const eventTiles = [1, 2, 3, 4].map(id => ({ x: id, y: 3, id, tile: 12 }));
  b.vacate({ eventTiles, overheadOnly: true });
  assert.deepEqual(hit, [1]);
  const pages = [{}, {}], changed = { id: 1, tileId: 12, page: pages[1], event: { pages } };
  chaos.events = () => [changed];
  b.vacate({ eventTiles: [{ ...eventTiles[0], pageIndex: 0 }], overheadOnly: true });
  assert.deepEqual(hit, [1], 'same tile and id on a replacement page cannot inherit a delayed break');
  b.vacate({ eventTiles: [{ ...eventTiles[0], pageIndex: 1 }], overheadOnly: true });
  assert.deepEqual(hit, [1, 1]);
});

test('rewind restores a span over the player but waits for blocking feet to clear', () => {
  const b = new Breakables({ breach: { chaos: { on: true, occupied: () => true } } });
  const span = { hung: true, overheadOnly: true, feet: [[1, 1]], eventTiles: [{ priority: 2 }, { priority: 2 }] };
  assert.equal(b.held(span), false);
  assert.equal(b.held({ ...span, clearBelow: true, eventTiles: undefined }), false);
  assert.equal(b.held({ ...span, clearBelow: true, eventTiles: [{ priority: 1 }] }), true);
  assert.equal(b.held({ ...span, clearBelow: true, eventTiles: undefined, block: true }), true);
  assert.equal(b.held({ ...span, block: true }), true);
  assert.equal(b.held({ ...span, eventTiles: [...span.eventTiles, { priority: 1 }] }), true);
  assert.equal(b.held({ ...span, overheadOnly: false }), true);
});

test('a mist bank disperses once without occupying the lake or throwing solid debris', () => {
  let hidden = 0, flashes = 0;
  const b = new Breakables({ breach: { chaos: { on: true } }, spawnGlow: () => flashes++ });
  const prop = { disperses: true, hung: true, overheadOnly: true, clearBelow: true,
    kind: 'stand', feet: [[3, 2]], cols: [[246, 238]], base: 0 };
  b.middle = () => new THREE.Vector3();
  b.hide = () => hidden++;
  b.look = () => ({ material: 'other', drawn: 12 });
  b.sound = b.vacate = () => assert.fail('mist cannot drop rubble or change passage');
  const hit = power => b.strike(prop, power, { x: 0, z: 0 }, null, 2, undefined, true, true);
  assert.equal(hit(0), false);
  assert.equal(hit(0.01), true);
  assert.equal(hit(600), false);
  assert.deepEqual([hidden, flashes], [1, 1]);
  assert.equal(b.held(prop), false);
});

test('a suspended bell loses its last anchor once, without dealing a new attack', () => {
  const removed = new Set([3]);
  const b = new Breakables({ breach: { chaos: { on: true, removed: x => removed.has(x) } } });
  const prop = { kind: 'stand', hung: true, base: 0, feet: [[4, 9]], supports: [[3, 9], [8, 9]] };
  b.bySupport = new Map([['3,9', [prop]], ['8,9', [prop]]]);
  b.allowed = () => true;
  b.middle = () => new THREE.Vector3();
  let count = 0;
  b.smash = st => { st.broken = true; count++; };
  b.lostSupport(3, 9);
  assert.equal(count, 0);
  removed.add(8);
  b.lostSupport(8, 9);
  b.lostSupport(3, 9);
  assert.equal(count, 1);
});
const art = (w = 32, h = 32, rgb = [150, 100, 50]) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 4; y < h; y++) for (let x = 5; x < w - 5; x++) px.set([...rgb, 255], (y * w + x) * 4);
  return px;
};
// a drawn room: c crate, h chair, t table, b counter (of the ground's tiles), p pot, # nowhere to walk, . floor
async function room(t, rows, { events = [], loop = false, joined = false, solidArt = false, tiles = names } = {}) {
  const old = { ...G }, doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => {
    for (const k of Object.keys(G)) if (!(k in old)) delete G[k];
    Object.assign(G, old);
    if (doc) Object.defineProperty(globalThis, 'document', doc); else delete globalThis.document;
  });
  const gradient = () => ({ addColorStop() {} });
  const context = new Proxy({
    createLinearGradient: gradient, createRadialGradient: gradient,
    createImageData: (w, h) => ({ data: art(w, h) }),
    getImageData: (_x, _y, w, h) => ({ data: joined && w === 2 ? new Uint8ClampedArray(w * h * 4).fill(255) : art(w, h) }),
  }, { get: (o, k) => (k in o ? o[k] : () => {}) });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 32, height: 32, getContext: () => context }) } });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] }));
  await initAssets();
  const w = rows[0].length, h = rows.length, data = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  data.fill(FLOOR, 0, w * h);
  flags[0] = 16;
  for (const id of [CRATE, CHAIR, TABLE, POT, 2864, 284, 975]) flags[id] = 15;
  flags[COUNTER] = 15 | 0x80;
  rows.forEach((r, y) => [...r].forEach((c, x) => {
    if (c === 'b') data[x + y * w + w * h] = COUNTER;
    if (c === '#') data[x + y * w] = 2864;
    if (c === 'w') { data[x + y * w] = 4736; flags[4736] = 15; } // A3 wall side
    if (tiles[5] === 'InsideBhai2a2' && c === 'w') data[x + y * w + 2 * w * h] = 224;
    if (tiles[5] === 'Inside_C' && c === 'm') {
      flags[113] = 15;
      data[x + y * w] = 0;
      data[x + y * w + 2 * w * h] = 113;
    }
    if (tiles[5] === '地中海Tile_D' && '1234'.includes(c)) {
      const tile = [37, 38, 53, 54][Number(c) - 1];
      flags[tile] = 16;
      data[x + y * w + 2 * w * h] = tile;
    }
    if (c === '|') { data[x + y * w] = 2912; flags[2912] = 4; }
    if (c === '-') { data[x + y * w] = 2960; flags[2960] = 1; }
    if (c === 'r') data[x + y * w + 3 * w * h] = 50 << 8;
    const id = { c: CRATE, h: CHAIR, t: TABLE, p: POT, '%': 284, '&': 975 }[c];
    if (id) data[x + y * w + 2 * w * h] = id;
    if (tiles[5] === 'VXTileB' && '1234'.includes(c)) {
      const tile = [128, 129, 136, 137][Number(c) - 1];
      flags[tile] = 15;
      data[x + y * w + 2 * w * h] = tile;
    }
  }));
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: tiles, flags: { data: flags } });
  const wrap = (v, n) => (loop ? ((v % n) + n) % n : v), near = (v, r, n) => (loop ? v + n * Math.round((r - v) / n) : v);
  const at = { fx: 0, fy: 0 }, sounds = [];
  Object.assign(G, {
    map: { grid, width: w, height: h, loopX: loop, loopY: false, eventList: events, playerChar: at, blockedCells: null,
      wrapX: x => wrap(x, w), wrapY: y => y, nearX: (x, r) => near(x, r, w), nearY: y => y, validW: (x, y) => grid.valid(wrap(x, w), y) },
    settings: { breakables: true }, coop: null, terrain: null, vr: false, time: 0,
    floorAt: () => 0, solidTopAt: () => -Infinity, seAt: name => ({ name }), audio: { playSe: s => sounds.push(s.name) }, input: { haptic() {} },
    player: { headWorld: out => out.set((at.fx + 0.5) * T, 1.6, (at.fy + 0.5) * T) },
  });
  const mesh = await buildMapMesh(grid, { solidArt });
  t.after(() => mesh.dispose());
  G.view = { mesh, loop: null };
  const combat = { root: new THREE.Group(), spawnGlow() {}, groundMagic: null };
  const b = new Breakables(combat, { pixels: p => { const pw = p.cols.length * 32, ph = Math.max(...p.cols.map(c => c.length)) * 32; return { px: art(pw, ph), w: pw, h: ph }; } });
  t.after(() => b.clear());
  b.sync();
  const prop = (x, y) => b.byCell.get(`${x},${y}`)?.[0];
  const hit = (x, y, power = 3.9) => { b.time += 1; return b.strike(prop(x, y), power, new THREE.Vector3((x + 0.5) * T, 1, (y + 2) * T)); };
  return { b, combat, mesh, grid, prop, hit, at, sounds, broken: (x, y) => !!b.state.get(b.key(prop(x, y)))?.broken };
}
test('rewound props wait for occupants and then restore without casting again', async t => {
  const { b, hit, at, broken } = await room(t, ['.....', '.c...', '.....']);
  assert.ok(hit(1, 1, 10));
  assert.ok(broken(1, 1));
  const { Chaos } = await import('../src/combat/chaos.js');
  b.combat.breach = { chaos: { on: true, combat: b.combat, occupied: Chaos.prototype.occupied } };
  at.fx = at.fy = 1;
  b.restore(0);
  assert.ok(broken(1, 1));
  b.update(0.01, false);
  assert.ok(broken(1, 1));
  at.fx = 0;
  b.update(0.01, false);
  assert.equal(broken(1, 1), false);
  assert.equal(b.waitingRestore.size, 0);
});

test('large shock splinters still require enough wear and respect occupied props and restoration', async t => {
  const { b, prop, broken } = await room(t, ['.....', '.c.c.', '.....'], { events: [{ x: 3, y: 1, characterName: 'someone' }] });
  const from = new THREE.Vector3(0, 0, 0);
  assert.equal(b.within(from, 12).length, 2);
  assert.equal(b.looks.size, 0, 'finding distance does not rasterize the artwork');
  b.body = () => assert.fail('no rigid body needed for a pulverized prop');
  const hit = (x, power) => b.strike(prop(x, 1), power, from, null, 2, undefined, true);
  assert.ok(hit(1, 1));
  assert.equal(broken(1, 1), false);
  b.time++;
  assert.ok(hit(1, 6));
  assert.ok(broken(1, 1) && b.gone(1, 1));
  assert.equal(hit(3, 6), false);
  assert.equal(broken(3, 1), false);
  b.restore(-Infinity);
  assert.equal(broken(1, 1), false);
});

// the area the map's meshes draw over a cell above its floor
function drawnOver(mesh, x, y, wide = 0.5) {
  let area = 0;
  const v = [0, 1, 2].map(() => new THREE.Vector3()), m = new THREE.Matrix4(), tri = new THREE.Triangle();
  mesh.group.updateMatrixWorld(true);
  mesh.group.traverse(o => {
    if (!o.isMesh || o.material?.isShaderMaterial) return;
    const p = o.geometry.getAttribute('position'), ix = o.geometry.index, c = o.geometry.getAttribute('center');   // (a picture that turns: offsets round it)
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
      if (o.isInstancedMesh) o.getMatrixAt(k, m); else m.identity();
      for (let i = 0; i < ix.count; i += 3) {
        v.forEach((q, j) => {
          q.fromBufferAttribute(p, ix.getX(i + j));
          if (c) q.add(new THREE.Vector3().fromBufferAttribute(c, ix.getX(i + j)));
          q.applyMatrix4(m).applyMatrix4(o.matrixWorld);
        });
        const cx = (v[0].x + v[1].x + v[2].x) / 3 / T, cz = (v[0].z + v[1].z + v[2].z) / 3 / T, cy = (v[0].y + v[1].y + v[2].y) / 3;
        if (cy > 0.05 && Math.abs(cx - x - 0.5) <= wide && Math.abs(cz - y - 0.5) <= 0.55) area += tri.set(...v).getArea();
      }
    }
  });
  return area;
}

test('the map lists its small things, and breaking one takes away its drawing and nobody else\'s', async t => {
  const r = await room(t, ['.........', '.c.p.h.t.', '.........', '.c.......', '.........']);
  assert.deepEqual([[1, 1], [3, 1], [5, 1], [7, 1], [1, 3]].map(([x, y]) => r.prop(x, y)?.kind), ['stand', 'stand', 'seat', 'low', 'stand']);
  const cells = [[1, 1], [3, 1], [5, 1], [7, 1], [1, 3]], before = cells.map(([x, y]) => drawnOver(r.mesh, x, y));
  assert.ok(before.every(a => a > 0.1), before.join());
  const tiles = Int16Array.from(r.grid.data), flags = Int16Array.from(r.grid.flags);
  for (let i = 0; i < cells.length; i++) {
    assert.equal(r.hit(...cells[i]), true);
    assert.ok(r.broken(...cells[i]));
    cells.forEach(([x, y], k) => assert.ok(Math.abs(drawnOver(r.mesh, x, y) - (k <= i ? 0 : before[k])) < 1e-6, `${cells[i]} -> ${x},${y}`));
  }
  assert.deepEqual(r.grid.data, tiles); assert.deepEqual(r.grid.flags, flags);
  assert.equal(r.grid.anyPassable(1, 1), false, 'no way is opened');
  assert.equal(r.b.debris.stumps.children.length, 5, 'what cannot be walked on has something on it');
  r.b.clear();
  cells.forEach(([x, y], k) => assert.ok(Math.abs(drawnOver(r.mesh, x, y) - before[k]) < 1e-6, 'whole again'));
  assert.equal(r.combat.root.children.length, 0);
});

test('what stops up a way breaks too, and opens nothing: the cell stays shut, with a stump on it', async t => {
  const gate = await room(t, ['.....', '..c..', '.....']);
  G.map.blockedCells = new Set([0, 1, 3, 4].map(x => x + 5));
  const shut = [2, 4, 6, 8].map(d => gate.grid.passable(2, 1, d));
  assert.equal(gate.hit(2, 1), true); assert.equal(gate.broken(2, 1), true);
  assert.deepEqual([2, 4, 6, 8].map(d => gate.grid.passable(2, 1, d)), shut); assert.ok(gate.b.state.get(gate.b.key(gate.prop(2, 1))).stump);
  const open = new Set(['0,0', '1,0', '2,0', '0,1', '2,1', '0,2', '1,2', '2,2']);
  assert.equal(plugsWay([[1, 1]], (x, y) => open.has(`${x},${y}`)), false);
  open.delete('0,1'); open.delete('2,1');
  assert.equal(plugsWay([[1, 1]], (x, y) => open.has(`${x},${y}`)), true);
});

test('what something seen of the story stands on does not break', async t => {
  const story = await room(t, ['.....', '.c.c.', '.....'], { events: [{ x: 1, y: 1, characterName: 'someone', event: { x: 0, y: 0 } }] });
  assert.equal(story.hit(1, 1), false, 'someone there');
  assert.equal(story.hit(3, 1), true);
  G.map.eventList = [{ x: 1, y: 1, characterName: '', event: { x: 1, y: 1 } }];
  assert.equal(story.hit(1, 1), true, 'nothing seen there');
});

test('all that stands is on the list: whole, tall ones that fall over, and long or fixed ones a piece at a time; stains are not', () => {
  const col = (tiles, extra = {}) => ({ tiles, elev: false, star: false, whole: false, arch: false, ...extra });
  const ok = (cols, box = {}, opts = {}) => uprightBreaks({ cols, ...box, ...(box.line ? { line: cols } : {}) }, { long: () => false, names, furniture: false, ...opts });
  assert.equal(ok([col([POT])]), true); assert.equal(ok([col([POT, POT]), col([POT, POT])]), true);
  // (one that turns to the viewer: a tree, a post; one with sides, or fixed to its place, is a building)
  const wide = (n, h) => Array.from({ length: n }, () => col(Array(h).fill(POT)));
  for (const cols of [wide(1, 4), wide(2, 3), wide(4, 6)]) {
    assert.equal(ok(cols), 'tall');
    for (const box of [{ fixed: true }, { slab: {} }, { line: true }, { arch: true }]) assert.equal(ok(cols, box), 'row');
  }
  assert.equal(ok(wide(2, 2), {}, { trees: new Set([POT]) }), 'tall', 'a tree of the sandbox');
  assert.equal(ok(wide(5, 2)), 'row'); assert.equal(ok(wide(1, 7)), 'row');
  assert.equal(ok([col([252, 244])]) !== false, true, 'prison bars'); assert.equal(ok([col([256 + 28])]), false, 'a stain');
  for (const box of [{ line: true }, { arch: true }, { flat: true }]) assert.equal(ok([col([POT])], box), 'row');
  for (const extra of [{ elev: true }, { star: true }, { whole: true }, { arch: true }]) assert.equal(ok([col([POT], extra)]), 'row');
  assert.equal(ok([col([POT])], {}, { long: () => true }), 'row');
  assert.equal(ok([col([POT, POT], { againstWall: true })]), 'row', 'a barred door in a wall');
  assert.equal(ok([col([POT], { againstWall: true })]), true); assert.equal(ok([col([CRATE, CRATE], { againstWall: true })], {}, { furniture: true }), true);
  assert.equal(uprightBreaks({ cols: [col([130])] }, { long: () => false, names: ['', '', '', '', '', 'do2'], furniture: false }), 'row');
});

test('plain blows wear a thing down, one swing counts once, and harder ones do it sooner', async t => {
  const r = await room(t, ['.....', '.c.c.', '.....']), from = new THREE.Vector3(2.2, 1, 5);
  assert.equal(r.b.strike(r.prop(1, 1), 1, from), true); assert.equal(r.broken(1, 1), false);
  assert.equal(r.b.strike(r.prop(1, 1), 1, from), false, 'the same swing');
  r.b.time += 1; r.b.strike(r.prop(1, 1), 1, from); assert.ok(r.broken(1, 1));
  r.b.time += 1; assert.equal(r.b.strike(r.prop(1, 1), 9, from), false, 'broken once');
  r.b.strike(r.prop(3, 1), 2, from); assert.ok(r.broken(3, 1));
  assert.deepEqual(r.sounds, ['Knock', 'Crash', 'Crash']);
});

test('swings, shots, the shield gun and blasts reach what they touch, not through a wall', async t => {
  const r = await room(t, ['.......', '.c...c.', '.......', '.......', '.c...c.', '.......']);
  Object.assign(r.at, { fx: 1, fy: 2 });
  r.b.swing(c => Math.hypot(c.x - 1.5 * T, c.z - 1.5 * T) < 0.1, 2);
  assert.ok(r.broken(1, 1)); assert.equal(r.broken(1, 4), false);
  const shot = (x, y, extra = {}) => ({ owner: 'player', usable: {}, vel: new THREE.Vector3(0, 0, -5), mesh: { position: new THREE.Vector3((x + 0.5) * T, 0.6, (y + 0.5) * T) }, ...extra });
  r.b.shot(shot(5, 1, { ghost: true })); assert.equal(r.broken(5, 1), false, 'a copy of somebody else\'s');
  const p = shot(5, 1, { usable: null }); r.b.shot(p); r.b.time += 5; r.b.shot(p);
  assert.equal(r.broken(5, 1), false, 'a shot passes a thing once');
  r.b.shot(shot(5, 1)); assert.ok(r.broken(5, 1));
  r.b.ray(new THREE.Vector3(1.5 * T, 0.6, 3 * T), new THREE.Vector3(1.5 * T, 0.6, 5.5 * T)); assert.ok(r.broken(1, 4));
  G.solidTopAt = x => (x === 4 ? 3 : -Infinity);
  r.b.blast({ x: 3.5 * T, y: 0, z: 4.5 * T }, 3 * T); assert.equal(r.broken(5, 4), false, 'a wall between');
  G.solidTopAt = () => -Infinity;
  r.b.blast({ x: 3.5 * T, y: 0, z: 4.5 * T }, 3 * T); assert.ok(r.broken(5, 4));
});

test('fire beside wood burns it through, only while it burns there', async t => {
  const r = await room(t, ['.....', '.c...', '.....']);
  const cells = new Map([['2,1', { x: 2, y: 1, h: 0, kind: 'fire' }]]);
  r.combat.groundMagic = { field: { cells, fires: () => cells.size } };
  for (let k = 0; k < 20; k++) r.b.update(0.05, false);
  assert.equal(r.broken(1, 1), false);
  const fire = cells.get('2,1'); cells.clear();
  for (let k = 0; k < 8; k++) r.b.update(0.05, false);
  cells.set('2,1', fire);
  for (let k = 0; k < 20; k++) r.b.update(0.05, false);
  assert.equal(r.broken(1, 1), false, 'cooled in between');
  for (let k = 0; k < 20; k++) r.b.update(0.05, false);
  assert.ok(r.broken(1, 1)); assert.equal(r.b.state.get(r.b.key(r.prop(1, 1))).burnt, true);
});

test('off by default, off in co-op, still while paused, and whole again once turned off', async t => {
  const r = await room(t, ['.....', '.c.c.', '.....']), blast = () => { r.b.time += 1; r.b.blast({ x: 1.5 * T, y: 0, z: 1.5 * T }, 1); };
  G.settings.breakables = undefined; blast(); assert.equal(r.broken(1, 1), false);
  G.settings.breakables = true; G.coop = { active: true }; blast(); assert.equal(r.broken(1, 1), false);
  G.coop = null; blast(); assert.ok(r.broken(1, 1));
  const piece = r.b.debris.blocks[0], y = piece.y;
  r.b.update(0.05, true); assert.equal(piece.y, y);
  r.b.update(0.05, false); assert.notEqual(piece.y, y);
  const whole = drawnOver(r.mesh, 3, 1);
  G.settings.breakables = false; r.b.update(0.05, false);
  assert.equal(r.b.debris, null); assert.ok(Math.abs(drawnOver(r.mesh, 1, 1) - whole) < 1e-3);
});

test('a map view built again keeps what is broken broken', async t => {
  const r = await room(t, ['.....', '.c.h.', '.....']);
  r.hit(1, 1); r.hit(3, 1);
  const again = await buildMapMesh(r.grid);
  t.after(() => again.dispose());
  assert.ok(drawnOver(again, 1, 1) > 0.1);
  G.view = { mesh: again, loop: null };
  r.b.update(0.05, false);
  assert.ok(drawnOver(again, 1, 1) < 1e-6); assert.ok(drawnOver(again, 3, 1) < 1e-6);
  assert.equal(r.b.debris.stumps.children.length, 2);
});

test('on a map that goes round, the copies lose a chair too and the stump keeps near the player', async t => {
  const r = await room(t, ['......', '.h.c..', '......'], { loop: true });
  const copy = r.mesh.group.clone(); G.view.loop = { copies: [{ obj: copy }] };
  r.at.fx = 7; r.at.fy = 1;
  assert.ok(r.b.near(7, 1).has(r.prop(1, 1)));
  r.hit(1, 1); r.hit(3, 1);
  const seat = copy.getObjectByName('furniture');
  assert.ok(seat.instanceMatrix.array.slice(0, 16).every(v => v === 0));
  r.b.update(0.05, false);
  assert.ok(r.b.debris.stumps.children.every(s => Math.abs(s.position.x / T - 7) < 3.5));
  r.b.clear(); assert.equal(seat.instanceMatrix.array[0], 1);
});

test('index runs follow a buffer into its chunks, and hiding and showing give back the same triangles', () => {
  const n = 40, pos = [], idx = [];
  for (let i = 0; i < n; i++) { const x = (i * 7) % n; pos.push(x, 0, 0, x + 1, 0, 0, x + 1, 1, 0, x, 1, 0); idx.push(...[0, 1, 2, 0, 2, 3].map(k => k + i * 4)); }
  const chunks = ordinaryGeometryChunks({ position: { array: pos, itemSize: 3 } }, idx, 10);
  assert.ok(chunks.length > 1);
  const runs = chunks.flatMap(c => quadRuns(c, 5, 9));
  assert.equal(runs.reduce((s, r) => s + r.count, 0), 4 * 6);
  const xs = runs.flatMap(r => Array.from({ length: r.count / 6 }, (_, q) => r.geometry.getAttribute('position').getX(r.geometry.index.getX(r.start + q * 6)))).sort((a, b) => a - b);
  assert.deepEqual(xs, [5, 6, 7, 8].map(i => (i * 7) % n).sort((a, b) => a - b));
  const before = chunks.map(c => Array.from(c.index.array));
  runs.forEach(r => hidePart(r)); runs.forEach(r => hidePart(r));
  assert.notDeepEqual(chunks.map(c => Array.from(c.index.array)), before);
  runs.forEach(r => showPart(r));
  assert.deepEqual(chunks.map(c => Array.from(c.index.array)), before);
});

test('pieces fall, come to rest on the floor, stay bounded and are freed', () => {
  const parent = new THREE.Group(), d = new Debris(parent, 20);
  for (let i = 0; i < 50; i++) d.throwBlock({ x: 0, y: 1, z: 0 }, { x: 1, y: 2, z: 0.5 }, 0.2, new THREE.Color(1, 0, 0));
  assert.equal(d.blocks.length, 20); assert.equal(d.count, 20);
  for (let k = 0; k < 200; k++) d.update(0.05, () => 0.5, () => -Infinity);
  assert.equal(d.moving, false); assert.ok(d.blocks.every(b => b.y > 0.53), 'on the floor or on one another, not in it');
  assert.ok(d.blocks.some(b => b.y < 0.61));
  d.blocks.length = 0; d.next = 0;
  d.throwBlock({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 1, z: 0 }, 0.2, new THREE.Color(1, 0, 0));
  for (let k = 0; k < 200; k++) d.update(0.05, () => 0, () => 0.75);
  // A tilted rock can have a centre above 0.87 m. Check its actual
  // contact point using the vertical projection of its oriented extents.
  const rock = d.blocks[0];
  const extent = rock.half.reduce((sum, half, i) => sum + half * Math.abs(rock.ax[i * 3 + 1]), 0);
  assert.ok(rock.rest && Math.abs(rock.y - extent * 0.94 - 0.75) < 0.001, 'resting on the tabletop');
  d.addStump(new THREE.BoxGeometry(), new THREE.Vector3());
  d.dispose(); assert.equal(parent.children.length, 0);
});

test('a drawing tells what it is made of, and gives the blocks and the stump', () => {
  assert.deepEqual([[150, 100, 50], [120, 120, 125], [50, 130, 60], [60, 70, 180]].map(c => materialOf(art(32, 32, c)).material), ['wood', 'stone', 'plant', 'other']);
  assert.equal(materialOf(new Uint8ClampedArray(64)).drawn, 0);
  const px = art(), blocks = blocksOf(px, 32, 32, 4);
  assert.ok(blocks.length > 20 && blocks.every(b => Math.round(b.r) === 150));
  const stump = stumpPixels(px, 32, 32), solid = (a, y) => a[(y * 32 + 16) * 4 + 3] > 0;
  assert.ok(solid(stump, 31)); assert.ok(!solid(stump, 10)); assert.ok(solid(px, 10), 'the drawing itself is left alone');
  assert.ok(stumpPixels(px, 32, 32, { dark: true })[(31 * 32 + 16) * 4] < 60);
});

test('the options menu turns it on and off, on for a new player, named in every language', async t => {
  const { UI } = await import('../src/ui/ui.js');
  const old = G.settings, save = G.saveSettings;
  t.after(() => { G.settings = old; G.saveSettings = save; });
  assert.equal(old.breakables, true);
  G.settings = {}; G.saveSettings = () => {};
  const source = readFileSync(new URL('../src/ui/i18n.js', import.meta.url), 'utf8');
  for (const key of ['물건이 부서짐', '상자, 항아리, 의자, 탁자 같은 물건이 부서지고']) {
    const row = source.split(/\r?\n/).find(l => l.startsWith(`  ['${key}`));
    assert.equal(new Set(row.match(/'[^']+'/g)).size, 5, key);
  }
  let opened;
  const ui = Object.assign(Object.create(UI.prototype), { list: { open: (title, items, o) => { opened = { items, o }; } } });
  ui.showOptionsMenu();
  const press = () => { const i = opened.items.findIndex(it => it.id === 'breakables'); opened.o.onSelect(i, opened.items[i]); };
  press(); assert.equal(G.settings.breakables, true);
  press(); assert.equal(G.settings.breakables, false);
});

// one tall drawing (two cells wide, three high) in the middle of an open place
async function grove(t) {
  const r = await room(t, ['.......', '.......', '...c...', '.......', '.......', '.......']);
  const prop = r.prop(3, 2);
  Object.assign(prop, { tall: true });
  prop.cols = [[CRATE, CRATE, CRATE]];
  G.scenery = null; G.screen = null;
  r.combat.groundMagic = { on: true, field: { kindAt: () => null, fires: () => false, env: {} }, lit: [], strike(...a) { this.lit.push(a); } };
  return { ...r, prop, from: new THREE.Vector3(3.5 * T, 1, 5 * T) };
}

test('a tall one goes over away from the blow, comes to rest and leaves its stump; the area is whole again after', async t => {
  const r = await grove(t);
  r.b.strike(r.prop, 1, r.from); assert.equal(r.b.logs.length, 0, 'one light blow is not enough');
  r.b.time += 1; r.b.strike(r.prop, 3.9, r.from);
  const [log] = r.b.logs;
  assert.ok(log && log.dz < -0.99, 'away from the blow');
  assert.ok(r.b.state.get(r.b.key(r.prop)).stump, 'the cell keeps something on it');
  for (let i = 0; i < 400 && !log.down; i++) r.b.update(1 / 60, false);
  assert.ok(log.down && log.a > 1 && log.a <= FALL.flat);
  assert.equal(r.grid.anyPassable(3, 2), false, 'no way is opened');
  // a strong burst on it leaves only pieces
  r.b.time += 2; r.b.blast({ x: log.x, y: 0, z: log.z - 1 }, 2, 3);
  assert.equal(r.b.logs.length, 0);
  r.b.clear(); assert.equal(r.combat.root.children.length, 0);
});

test('fire takes hold of a tree, it burns through and drops fire where it falls; frost puts it out', async t => {
  const r = await grove(t), skill = { id: 1, damage: { element_id: 3 } };
  assert.equal(r.b.kindle(r.prop, { obj: skill, pass: 9 }), false, 'not from tree to tree for ever');
  assert.equal(r.b.kindle(r.prop, { obj: skill }), true); assert.equal(r.b.kindle(r.prop, { obj: skill }), false);
  r.b.flames(r.combat.groundMagic.field);
  assert.equal(r.b.fires.length, 1);
  r.combat.groundMagic.field.kindAt = () => 'ice'; r.b.flames(r.combat.groundMagic.field); r.b.flames(r.combat.groundMagic.field);
  assert.equal(r.b.fires.length, 0); assert.equal(r.broken(3, 2), false);
  r.combat.groundMagic.field.kindAt = () => null;
  assert.equal(r.b.kindle(r.prop, { obj: skill }), true);
  for (let i = 0; i < 60 && !r.broken(3, 2); i++) r.b.flames(r.combat.groundMagic.field);
  assert.ok(r.broken(3, 2) && r.b.logs[0].burnt);
  for (let i = 0; i < 400 && r.b.logs[0] && !r.b.logs[0].down; i++) r.b.update(1 / 60, false);
  assert.ok(r.combat.groundMagic.lit.length === 2 && r.combat.groundMagic.lit.every(a => a[3].pass === 1));
});

test('a falling thing leans on a wall in its way, and is drawn half as fine', () => {
  const log = () => ({ x: 0, y: 0, z: 0, dx: 1, dz: 0, long: 4, thick: 0.3, a: 0.02, w: 0.4, down: false });
  const run = (l, top) => { let n = 0; while (!l.down && n++ < 2000) lean(l, 1 / 60, top); return l; };
  const flat = run(log(), () => 0), held = run(log(), x => (x > 2 ? 2 : 0));
  assert.ok(flat.down && flat.a > 1.4); assert.ok(held.down && held.a < 1.2 && held.a > 0.4);
  const c = coarse(art(32, 32), 32, 32);
  assert.deepEqual([c.w, c.h, c.px.length], [16, 16, 1024]);
  assert.equal(c.px[(12 * 16 + 8) * 4], 150); assert.equal(c.px[3], 0);
});

test('a stump can be hewn away as well, and then nothing stands there; harder blows leave none at all', async t => {
  const r = await room(t, ['.....', '.c.h.', '.....']);
  while (!r.broken(1, 1)) r.hit(1, 1);
  const st = r.b.state.get(r.b.key(r.prop(1, 1)));
  assert.ok(st.stump); assert.equal(r.b.gone(1, 1), false);
  const from = new THREE.Vector3(2.5 * T, 1, 4 * T);
  for (let i = 0; i < 6 && st.stump; i++) { r.b.time += 1; const left = r.b.remains(1, 1).find(o => o.st === st); assert.ok(left, 'it can be struck'); r.b.hew(left, 2, from, from); }
  assert.equal(st.stump, null); assert.equal(r.b.gone(1, 1), true); assert.equal(r.b.remains(1, 1).length, 0);
  while (!r.broken(3, 1)) r.hit(3, 1, 9);
  assert.equal(r.b.gone(3, 1), true);
});

test('a hole draws in what stands near it, one after another, and lets it go in pieces', async t => {
  const r = await room(t, ['.......', '.c...h.', '.......']), at = new THREE.Vector3(2.5 * T, 2.3, 1.5 * T);
  for (let i = 0; i < 200 && !r.broken(1, 1); i++) { r.b.pull(at, 9, 36, 1 / 60, { hold: 0.8, tear: 2.5 }); r.b.update(1 / 60, false); }
  assert.ok(r.broken(1, 1)); assert.equal(r.broken(5, 1), false, 'too far to be torn up'); assert.equal(r.b.gone(1, 1), true);
  r.b.burst(at, 9, 8);
  for (let i = 0; i < 400; i++) r.b.update(1 / 60, false);
  assert.equal(r.b.adrift.length, 0);
  r.b.clear(); assert.equal(r.b.state.size, 0);
});

test('a counter that is part of the ground breaks a tile at a time, is gone for all who ask, and comes back', async t => {
  const r = await room(t, ['......', '.bbb..', '......']), m = r.mesh;
  const tiles = Int16Array.from(r.grid.data), whole = [1, 2, 3].map(x => drawnOver(m, x, 1, 0.45));
  assert.ok(whole.every(a => a > 0.5), whole.join());
  assert.deepEqual([1, 2, 3].map(x => [r.prop(x, 1)?.kind, m.isBlock(x, 1), m.isSolid(x, 1), m.solidTopAt(x, 1)]), Array(3).fill(['low', true, true, 0.5]));
  assert.equal(m.isBlock(4, 1), false);
  while (!r.broken(2, 1)) r.hit(2, 1, 9);
  assert.ok(drawnOver(m, 2, 1, 0.45) < 1e-6); assert.ok(Math.abs(drawnOver(m, 1, 1, 0.45) - whole[0]) < 1e-6);
  assert.deepEqual([m.isSolid(2, 1), m.solidTopAt(2, 1), m.solidHeight(2, 1), m.floorAt(2, 1), m.isBlock(2, 1)], [false, -Infinity, 0, 0, true]);
  assert.equal(m.isSolid(1, 1), true); assert.deepEqual(r.grid.data, tiles);
  r.b.clear();
  assert.deepEqual([m.isSolid(2, 1), m.solidTopAt(2, 1)], [true, 0.5]); assert.ok(Math.abs(drawnOver(m, 2, 1, 0.45) - whole[1]) < 1e-6);
});

test('setBlock only ever takes away what is a block of its own', async t => {
  const r = await room(t, ['#####', '#.b.#', '#####']);
  r.mesh.setBlock(0, 0, false); r.mesh.setBlock(1, 1, false);
  assert.equal(r.mesh.isSolid(0, 0), true); assert.equal(r.mesh.isSolid(1, 1), false);
  r.mesh.setBlock(2, 1, false); assert.equal(r.mesh.isSolid(2, 1), false);
  r.mesh.setBlock(2, 1, true); assert.equal(r.mesh.isSolid(2, 1), true);
});

async function chaosRoom(t, rows, opts) {
  const r = await room(t, rows, opts);
  const breach = r.combat.breach = G.breach = new Breach(r.combat, { palette: () => [[145, 140, 120]] });
  Object.setPrototypeOf(G.map, GameMap.prototype);
  G.map.tilesAt = () => undefined;
  G.solidTopAt = (x, y) => breach.cell(x, y) ? -Infinity : r.mesh.solidTopAt(x, y);
  G.floorAt = (x, y) => breach.floorAt(x, y) ?? r.mesh.floorAt(x, y) * T;
  r.combat.breakables = r.b;
  breach.startChaos(); r.b.sync();
  t.after(() => breach.clear());
  return { ...r, breach, c: breach.chaos };
}

test('removing a cargo prop can clear a flooded street but never deep water or an occupied tile', async t => {
  const { b, prop, grid } = await chaosRoom(t, ['.......', '.c.c.c.', '.......']);
  for (const x of [1, 3, 5]) {
    const p = prop(x, 1);
    p.model = { look: { fixed: true } };
    grid.data[grid.w + x] = x === 3 ? 2048 : 2432;
    grid.flags[2048] = 15;
    b.state.set(b.key(p), { prop: p, broken: true, at: 1 });
  }
  G.map.tilesAt = x => x === 5 ? [73] : null;
  for (const x of [1, 3, 5]) b.vacate(prop(x, 1));
  assert.deepEqual(b.ways.waiting, [[1, 1]]);
  b.restore(-Infinity);
  assert.deepEqual(b.ways.waiting, []);
});

test('projectiles pass under a wide awning but can hit the cloth far from its posts', async t => {
  const { b, prop } = await chaosRoom(t, ['.........', '....c....', '.........']);
  const p = prop(4, 1);
  p.targets = [...p.feet, [1, 1, 2.42, 3.16]];
  p.x = 2.5;
  p.w = 4;
  b.mesh = null;
  assert.ok(b.near(1, 1, 1).has(p));
  assert.ok(!b.byCell.has('1,1'));
  const strike = t.mock.method(b, 'strike', () => true);
  const shot = { owner: 'player', mesh: { position: new THREE.Vector3(1.5 * T, 1, 1.5 * T) } };
  b.shot(shot);
  assert.equal(strike.mock.callCount(), 0);
  shot.mesh.position.y = 2.7;
  b.shot(shot);
  b.shot(shot);
  assert.equal(strike.mock.callCount(), 1);
  assert.equal(strike.mock.calls[0].arguments[0], p);
});

test('a vertical Cleave down the centre seam cuts a two-tile crate exactly once', async t => {
  const tiles = names.slice();
  tiles[5] = 'VXTileB';
  const { b, broken, prop } = await chaosRoom(t, ['......', '.12...', '.34...', '......'], { solidArt: true, tiles });
  assert.equal(prop(1, 1), prop(2, 2));
  assert.equal(prop(1, 1).model.look.style, 'crate');
  const slice = { x: 2 * T, y: 0.6, z: 3.5 * T, d: [0, 0, -1], n: [1, 0, 0], u: [0, 1, 0], from: 0, to: 5, half: 1 };
  assert.equal(b.blade(slice, 10), 1);
  assert.ok(broken(1, 1));
  b.restore(-Infinity);
  assert.ok(!broken(2, 2));
});

test('solid fence caps and exposed ends belong to the section that breaks', async t => {
  const { mesh, b, hit } = await chaosRoom(t, ['........', '.cccccc.', '........'], { joined: true, solidArt: true });
  const areas = () => Array.from({ length: 6 }, (_, i) => drawnOver(mesh, i + 1, 1));
  const before = areas();
  assert.ok(before.every(a => a > 0));
  assert.ok(hit(3, 1, 6));
  assert.deepEqual(areas(), [...before.slice(0, 2), 0, 0, ...before.slice(4)]);
  b.restore(-Infinity);
  assert.deepEqual(areas(), before);
});

test('both faces of a long fence break over the same opening and rewind in place', async t => {
  const { mesh, b, prop, hit, c } = await chaosRoom(t, ['........', '.cccccc.', '........'], { joined: true });
  assert.deepEqual(prop(1, 1).feet, [[1, 1], [2, 1]]);
  const areas = () => Array.from({ length: 6 }, (_, i) => drawnOver(mesh, i + 1, 1));
  const before = areas();
  assert.ok(before.every(a => a > 0));
  assert.ok(hit(1, 1, 6));
  assert.deepEqual(areas(), [0, 0, ...before.slice(2)]);
  assert.ok(c.cell(1, 1) && c.cell(2, 1));
  assert.equal(c.cell(3, 1), null);
  b.restore(-Infinity);
  assert.deepEqual(areas(), before);
});

test('a wide blast reaches timber beyond eight cells and leaves the next prop untouched', async t => {
  const { b, broken, prop } = await chaosRoom(t, ['...............', '..........c.c..', '...............']);
  b.body = () => assert.fail('distant pulverized timber uses visual splinters');
  b.blast(new THREE.Vector3(0.5 * T, 1, 1.5 * T), 10.5 * T, 8);
  assert.equal(broken(10, 1), true);
  assert.equal(broken(12, 1), false);
  assert.equal(b.looks.has(prop(12, 1)), false, 'no pixel read for a missed target');
  b.restore(-Infinity);
  assert.equal(broken(10, 1), false);
});

test('a wide fence is hit on its exposed end if the first post is sheltered', async t => {
  const { b, broken } = await chaosRoom(t, ['........', '.cccccc.', '........'], { joined: true });
  b.walled = (_, end) => end.x < 2 * T;
  b.blast(new THREE.Vector3(1.5 * T, 1, 2.5 * T), 1.5 * T, 6);
  assert.ok(broken(1, 1));
  assert.equal(broken(3, 1), false);
});

test('a broad horizontal slash reaches the corners of its sheet without cutting past the end', async t => {
  const { b, broken } = await chaosRoom(t, ['...............', '..........c.c..', '...............']);
  const plane = { x: 0.5 * T, y: 0.7, z: 2.5 * T, d: [0, 0, -1], n: [0, 1, 0], u: [1, 0, 0], from: 0, to: 3, half: 10.5 * T };
  assert.equal(b.blade(plane, 6), 1);
  assert.ok(broken(10, 1));
  assert.equal(broken(12, 1), false);
});

test('painted spills stay with dry floors and preserve events, marked regions and lower barriers', async t => {
  const tiles = names.slice();
  tiles[8] = 'FW_Horror_Tile-C';
  const { mesh, grid, prop } = await room(t, ['.....', '.%&..', '.....'], { tiles, solidArt: true });
  for (const x of [1, 2]) {
    assert.equal(prop(x, 1), undefined);
    assert.equal(mesh.isSolid(x, 1), false);
    assert.equal(grid.anyPassable(x, 1), true);
    assert.equal(grid.passable(x, 1, 2, [CRATE]), false);
    assert.equal(grid.passable(x, 1, 2, [grid.tile(x, 1, 2)]), false);
    grid.data[x + grid.w + 3 * grid.w * grid.h] = 50 << 8;
    assert.equal(grid.anyPassable(x, 1), false);
    grid.data[x + grid.w + 3 * grid.w * grid.h] = 0;
    grid.data[x + grid.w] = 2864;
    assert.equal(grid.anyPassable(x, 1), false);
  }
});

test('wood joints follow the visible crop in either orientation and do not project beyond the wall', () => {
  assert.equal(wallBoards(['', '', 'VXTileA3', 'VXTileA4'], 107), 0);
  assert.equal(wallBoards(['', '', 'VXTileA3', 'VXTileA4'], 105), 3);
  assert.equal(wallBoards(['', '', 'VXTileA3', 'VXTileA4'], 73), -3);
  for (const n of [3, -3]) {
    const points = [], quads = [];
    const buf = { quad(p, uv, shades, normal) {
      points.push(...p); quads.push(uv);
      assert.ok(shades.every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
    } };
    plankFace(buf, [[0, 1.2, 0], [0, 0.3, 0], [1.5, 0.3, 0], [1.5, 1.2, 0]], [0, 0.8, 1, 0.2], 1, 0.6, [0, 0, 1], n, 0.2, 0.8, T);
    assert.equal(quads.length, 7);
    assert.ok(points.some(p => p[2] < -0.02));
    assert.ok(points.every(([x, y, z]) => x >= 0 && x <= T && y >= 0.299 && y <= 1.2 && z <= 0));
    assert.ok(quads.every(([u, v, r, b]) => u < r && v > b && b > 0.199 && v <= 0.8));
  }
});

test('broken tread fragments follow the cut, stay inside the tile and rebuild identically', () => {
  for (const across of [true, false]) {
    const cell = { x: 1, y: 2, ramp: true, across, steps: true, crushed: true, floor: 3, depth: 0.28,
      rise: across ? 0.75 : -0.75, colours: [[0, 0, 0]] };
    cell.surface = excavation(cell);
    const mesh = ruinGeometry([cell]), again = ruinGeometry([cell]);
    const p = mesh.attributes.position;
    assert.deepEqual(p.array, again.attributes.position.array);
    assert.ok(p.count > 16 * 6);
    for (let i = 16 * 6; i < p.count; i++) {
      const u = p.getX(i) / T - 1.5, v = p.getZ(i) / T - 2.5;
      assert.ok(Math.abs(u) < 0.5 && Math.abs(v) < 0.5);
      const height = p.getY(i) - excavationHeight(cell.surface, u, v);
      assert.ok(height >= -1e-5 && height < 0.066);
    }
    mesh.dispose(); again.dispose();
  }
});

test('opening a forest reveals a leafy cut edge and removing the neighbour removes that relief', () => {
  const cell = { x: 1, y: 1, floor: 0, colours: [[120, 120, 120]], surface: 'wood' };
  const g = ruinGeometry([cell], x => x === 2 ? 3 : 0, x => x === 2 && 'forest');
  const p = g.attributes.position, c = g.attributes.color;
  const open = ruinGeometry([cell], () => 0, () => false);
  let bark = 0, leaves = 0;
  for (let i = open.attributes.position.count; i < p.count; i++) {
    assert.ok(p.getX(i) >= 2 * T - 0.33 && p.getX(i) <= 2 * T + 0.02);
    if (c.getX(i) > c.getY(i)) bark++;
    if (p.getY(i) > 2.4 && c.getY(i) > c.getX(i)) leaves++;
  }
  assert.ok(bark && leaves);
  g.dispose();
  open.dispose();
});

test('an opening between wood and masonry exposes only the surviving timber side as boards', () => {
  const cell = { x: 1, y: 1, floor: 0, colours: [[120, 120, 120]], surface: 'stone' };
  const g = ruinGeometry([cell], (x, y) => y === 1 ? 2 : 0, x => x === 2);
  const p = g.attributes.position, c = g.attributes.color;
  let red = 0, grey = 0;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0.1) continue;
    if (p.getX(i) > 1.5 * T) { assert.ok(c.getX(i) > c.getY(i)); red++; }
    else { assert.equal(c.getX(i), c.getY(i)); grey++; }
  }
  assert.ok(red && grey);
  g.dispose();
});

test('a high cut takes the whole shade, a low cut passes under it and neither digs the pavement', async t => {
  const tiles = names.slice();
  tiles[5] = '地中海Tile_D';
  const { b, grid, prop, combat } = await chaosRoom(t, ['.....', '.12..', '.34..', '.....'], { solidArt: true, tiles });
  const object = b.overheads[0];
  assert.equal(object.model.look.style, 'shadeLeft');
  assert.equal(prop(1, 2), undefined);
  combat.solids = { dig: () => assert.fail('cutting canvas cannot open a route'), remove() {} };
  const slice = { x: 2 * T, z: 3.5 * T, y: 1, d: [0, 0, -1], n: [0, 1, 0], u: [1, 0, 0],
    from: 0, to: 4, half: 0.62, stroke: Symbol() };
  assert.equal(b.blade(slice, 10), 0);
  assert.equal(b.blade({ ...slice, y: 2.85 }, 10), 1);
  assert.ok(b.state.get(b.key(object)).broken);
  assert.ok(object.parts.some(p => p.saved));
  b.restore(-Infinity);
  assert.ok(!object.parts.some(p => p.saved));
  assert.equal(grid.tile(1, 1, 2), 37);
  assert.equal(b.blade({ ...slice, x: T + 0.12, stroke: Symbol() }, 10), 1);
  assert.ok(b.state.get(b.key(object)).broken);
  b.restore(-Infinity);
});

test('the raised bear motif on a maze mass breaks as one wall and rewinds on both exposed sides', async t => {
  const { c, mesh } = await chaosRoom(t, ['.mmmm.', '.mmmm.', '.mmmm.', '.mmmm.', '......'],
    { solidArt: true, tiles: ['','','','','','Inside_C'] });
  const parts = mesh.wallParts(1, 3);
  const indices = () => parts.flatMap(p => Array.from(p.geometry.index.array.slice(p.start, p.start + p.count)));
  const before = indices();
  assert.ok(before.length > 36 * 6 * 2);
  assert.ok(c.clearTile(1, 3, {}, { power: 10 }));
  c.flush();
  assert.notDeepEqual(indices(), before);
  c.undo(-Infinity);
  assert.deepEqual(indices(), before);
});

test('a barred wall keeps the metal frame and masonry in the same rewind record', async t => {
  const tiles = names.slice();
  tiles[5] = 'InsideBhai2a2';
  const { c, mesh } = await chaosRoom(t, ['wwwwww', '......', '......'], { solidArt: true, tiles });
  assert.equal(mesh.wallSurface(2, 0), 'metal');
  const area = x => drawnOver(mesh, x, 0);
  const original = [area(2), area(3)];
  assert.ok(mesh.wallParts(2, 0).reduce((n, p) => n + p.count, 0) >= 6 * 40);
  assert.ok(c.clearTile(2, 0, { x: 3.75, z: 2.25 }, { power: 4 }));
  c.flush();
  assert.deepEqual([area(2), area(3)], [0, original[1]]);
  c.undo(-Infinity);
  assert.deepEqual([area(2), area(3)], original);
});

test('the bevels of a timber wall disappear and rewind with their own section', async t => {
  const tiles = names.slice();
  tiles[2] = 'VXTileA3';
  const { c, mesh } = await chaosRoom(t, ['wwwwww', '......', '......'], { solidArt: true, tiles });
  const parts = mesh.wallParts(2, 0);
  assert.ok(parts.reduce((n, p) => n + p.count, 0) > 6 * 9);
  const area = x => drawnOver(mesh, x, 0);
  const original = [area(2), area(3)];
  assert.ok(c.clearTile(2, 0, { x: 3.75, z: 2.25 }, { power: 4 }));
  c.flush();
  assert.deepEqual([area(2), area(3)], [0, original[1]]);
  c.undo(-Infinity);
  assert.deepEqual([area(2), area(3)], original);
});

test('timber facades throw splinters at the same wear threshold as stone', async t => {
  const { c, mesh, breach } = await chaosRoom(t, ['wwwwww', '......', '......']);
  assert.equal(mesh.wallSurface(2, 0), 'wood');
  const chips = [];
  breach.makeDebris = () => ({ throwBlock: (...args) => chips.push(args[5]), dispose() {} });
  const from = { x: 3.75, z: 2.25 };
  assert.ok(c.clearTile(2, 0, from, { power: 3.9 }));
  assert.equal(c.removed(2, 0), null);
  assert.ok(c.clearTile(2, 0, from, { power: 0.1 }));
  assert.ok(c.cell(2, 0));
  assert.ok(chips.length > 0 && chips.every(k => k === 'splinter'));
});

test('a region fence uses its timber finish and clears the enclosing rails with the blocked cell', async t => {
  const { c, mesh, breach } = await chaosRoom(t, ['.....', '..r..', '.....']);
  const before = drawnOver(mesh, 2, 1, 0.55);
  assert.ok(before > 0);
  const chips = [];
  breach.makeDebris = () => ({ throwBlock: (...args) => chips.push(args[5]), dispose() {} });
  assert.ok(c.clearTile(2, 1, { x: 0, z: T }, { power: 1.2 }));
  assert.ok(chips.length > 0 && chips.every(k => k === 'splinter'));
  assert.equal(drawnOver(mesh, 2, 1, 0.55), 0);
  breach.clear({ step: true });
  assert.equal(drawnOver(mesh, 2, 1, 0.55), before);
});

test('edge rails have thickness, outward normals and one restorable span in both directions', async t => {
  const { mesh } = await room(t, ['........', '.|...-..', '........']);
  for (const [x, z, a, b] of [[1, 1, 2, 1], [5, 1, 5, 2]]) {
    const parts = mesh.railParts(x, z, a, b);
    assert.ok(parts.length);
    assert.equal(mesh.railFinish(a, b, x, z).surface, 'wood');
    const normal = new THREE.Vector3(), edge = new THREE.Vector3();
    const offsets = [];
    for (const p of parts) {
      const { position, normal: normals } = p.geometry.attributes;
      const idx = p.geometry.index.array;
      for (let i = p.start; i < p.start + p.count; i += 3) {
        const [u, v, w] = [0, 1, 2].map(j => new THREE.Vector3().fromBufferAttribute(position, idx[i + j]));
        offsets.push(x === a ? u.z : u.x);
        assert.ok(edge.subVectors(v, u).cross(w.sub(u)).dot(normal.fromBufferAttribute(normals, idx[i])) > 0);
      }
      const before = idx.slice(p.start, p.start + p.count);
      hidePart(p);
      assert.ok(idx.subarray(p.start, p.start + p.count).every(k => k === before[0]));
      showPart(p);
      assert.deepEqual(idx.subarray(p.start, p.start + p.count), before);
    }
    assert.ok(Math.max(...offsets) - Math.min(...offsets) > 0.1);
  }
});

test('overlapping parts of one blade stroke apply wear once to the same wood', async t => {
  const { b, prop, broken } = await chaosRoom(t, ['.....', '.c...', '.....']);
  const plane = { x: 1.5 * T, y: 0.7, z: 2.5 * T, d: [0, 0, -1], n: [0, 1, 0], u: [1, 0, 0], stroke: Symbol(), from: 0, to: 3, half: 2 };
  assert.equal(b.blade(plane, 1), 1);
  assert.equal(b.blade({ ...plane, from: 1 }, 1), 0);
  assert.equal(b.state.get(b.key(prop(1, 1))).wear, 1);
  assert.equal(b.blade({ ...plane, stroke: Symbol() }, 1), 1);
  assert.ok(broken(1, 1));
});

test('Chaos removes only the struck wall indices, then restores the original geometry', async t => {
  const { mesh, c, breach } = await chaosRoom(t, ['#######', '#.....#', '#.....#', '#######']);
  const area = x => drawnOver(mesh, x, 0);
  const before = [area(2), area(3)];
  assert.ok(before.every(n => n > 0));
  assert.ok(c.clearTile(2, 0, { x: 3, z: 2 }));
  c.flush();
  assert.equal(area(2), 0); assert.equal(area(3), before[1]);
  const g = [...c.plots.values()][0].geometry;
  assert.ok(g.getAttribute('position').count > 96);
  assert.ok(g.getAttribute('position').array.every(Number.isFinite));
  breach.clear({ step: true });
  assert.deepEqual([area(2), area(3)], before);
});

test('Chaos removes a real rail in either direction, and a broken table no longer blocks movement', async t => {
  const { mesh, c, hit, breach } = await chaosRoom(t, ['........', '.|...t..', '........']);
  assert.ok(mesh.railParts(2, 1, 1, 1).length);
  assert.equal(G.map.playerEdgePassable(1, 1, 6), false);
  const area = () => drawnOver(mesh, 1.5, 1, 0.1);
  assert.ok(area() > 0);
  assert.ok(c.ray(new THREE.Vector3(3.6, 1.5, 2.25), { x: -1, z: 0 }, 1, 0, 2));
  assert.ok(G.map.playerEdgePassable(1, 1, 6));
  assert.equal(area(), 0);
  G.map.blockedCells = new Set(mesh.lyingCells);
  assert.equal(G.map.playerEdgePassable(4, 1, 6), false);
  assert.ok(hit(5, 1, 5));
  assert.ok(G.map.playerEdgePassable(4, 1, 6));
  breach.clear({ step: true });
  assert.ok(area() > 0);
  assert.equal(G.map.playerEdgePassable(4, 1, 6), false);
});

test('indexed fracture keeps the topology and UVs of the expanded surface', () => {
  const shape = new THREE.BoxGeometry(1, 1.8, 0.4, 5, 8, 2);
  const expanded = shape.toNonIndexed();
  const split = (g, flat, flesh) => {
    let seed = 5;
    return fracture(g, 7, { flat, flesh, rand: () => (seed = seed * 16807 % 2147483647) / 2147483647 });
  };
  for (const [flat, flesh] of [[false, false], [true, false], [false, true]]) {
    const indexed = split(shape, flat, flesh), plain = split(expanded, flat, flesh);
    assert.ok(indexed.length > 1);
    assert.equal(indexed.length, plain.length);
    indexed.forEach((part, i) => {
      assert.deepEqual(part.centre, plain[i].centre);
      for (const key of ['position', 'normal', 'color', 'uv']) {
        assert.deepEqual(part.geometry.attributes[key].array, plain[i].geometry.attributes[key].array);
      }
      assert.equal(part.geometry.attributes.uv.array.some(u => u <= -2), flesh);
      part.geometry.dispose(); plain[i].geometry.dispose();
    });
  }
  expanded.dispose(); shape.dispose();
});

test('blood follows the stroke, spreads at contact and recycles its capped mesh', t => {
  const root = new THREE.Group(), spray = new BloodSpray(root), body = new THREE.Object3D();
  t.after(() => spray.dispose());
  const cut = { x: 0, y: 1, z: 0, n: [0, 1, 0], u: [1, 0, 0] };
  spray.burst(body, 2, [cut]);
  const sum = spray.drops.reduce((v, d) => v.add(d.v), new THREE.Vector3());
  assert.ok(sum.x > 20 && Math.abs(sum.y) < 8);
  const first = spray.drops[0];
  for (let i = 0; i < 90 && !first.landed; i++) spray.update(1 / 60, () => 0.3);
  assert.ok(first.landed);
  assert.ok(Math.abs(first.p.y - 0.306) < 1e-6);
  const width = () => new THREE.Vector3().fromArray(spray.mesh.instanceMatrix.array).length();
  const initial = width();
  spray.update(0.12, () => 0.3);
  assert.ok(width() > initial);
  for (let i = 0; i < 8; i++) spray.burst(body, 2, [cut]);
  const pool = new Set(spray.drops);
  assert.equal(pool.size, 192);
  assert.ok(spray.mesh.geometry.index.count / 3 <= 36);
  for (let i = 0; i < 40; i++) {
    spray.burst(body, 2, [cut]);
    spray.update(0.04, () => 0);
  }
  assert.ok(spray.drops.every(d => pool.has(d)));
  assert.equal(root.children.length, 1);
  assert.ok(spray.mesh.instanceMatrix.array.every(Number.isFinite));
  spray.clear();
  spray.burst(body, 2, [cut]);
  assert.ok(spray.drops.every(d => pool.has(d)));
});

test('Cleave splits a turned, hovering enemy on both drawn planes and the pieces can be cut again', async t => {
  const { b } = await chaosRoom(t, ['.....', '.....', '.....']);
  const g = new THREE.BoxGeometry(1.4, 2, 0.8).translate(0, 1, 0), original = g.attributes.position.array.slice();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: new THREE.Texture() }));
  mesh.rotation.y = 0.42; mesh.position.y = 0.1; mesh.scale.setScalar(1.05);
  const e = { mesh, solid: true, hover: 0.4, w: 1.4, h: 2, worldPos: p => p.set(3, 0, 3) };
  const flat = { x: 3, y: 1.3, z: 3, n: [0, 1, 0], drawing: Symbol() };
  assert.ok(b.shatterEnemy(e, [flat, { ...flat, n: [1, 0, 0] }]));
  assert.equal(b.chunks.all.length, 4);
  assert.equal(b.blood.mesh.count, 32);
  assert.ok(b.chunks.all.every(c => c.mesh.geometry.attributes.uv.array.includes(-1)));
  for (let i = 0; i < 9; i++) b.blood.burst(mesh, 2, [flat]);
  assert.equal(b.blood.mesh.count, 192, 'crowd kills share one capped pool');
  for (let i = 0; i < 30; i++) b.blood.update(0.05, () => 0);
  assert.ok(b.blood.drops.some(d => d.landed));
  for (let i = 0; i < 35; i++) b.blood.update(0.05, () => 0);
  assert.equal(b.blood.mesh.count, 0);
  assert.deepEqual(g.attributes.position.array, original);
  const signs = new Set();
  for (const c of b.chunks.all) {
    const sx = Math.sign(c.v.x), sy = Math.sign(c.v.y);
    signs.add([sx, sy].join());
    const pos = c.mesh.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const p = new THREE.Vector3().fromBufferAttribute(pos, i).applyQuaternion(c.q).add(c.p);
      assert.ok((p.x - 3) * sx >= -1e-5 && (p.y - 1.3) * sy >= -1e-5);
    }
  }
  assert.equal(signs.size, 4);
  const c = b.chunks.all[0], skin = c.own;
  assert.equal(b.slice(c, flat), false);
  const next = { ...flat, drawing: Symbol(), d: [0, 0, 1], u: [1, 0, 0], half: 5, from: -5, to: 5, gap: 0.3, y: c.p.y };
  b.sound = b.spray = () => assert.fail('no stone impact on a repeated enemy cut');
  assert.ok(b.slice(c, next, b.chunks, c.p));
  assert.equal(skin.n, 5);
  assert.ok(b.chunks.all.every(part => part.kind === 'flesh'));
  const drops = b.blood.mesh.count;
  assert.ok(drops > 0 && drops <= 9);
  b.chunks.shatter(b.chunks.all[0], 2);
  assert.ok(b.blood.mesh.count > drops && b.blood.mesh.count <= drops + 9);
  b.restore(-Infinity);
  assert.equal(b.blood.mesh.count, 0);
  b.chunks.clear();
  assert.equal(skin.n, 0);
});

test('a defeated creature breaks into textured physics fragments with independent lifetimes', async t => {
  const { b } = await chaosRoom(t, ['.....', '.....', '.....']);
  const map = new THREE.Texture(), mat = new THREE.MeshLambertMaterial({ map });
  const e = { mesh: new THREE.Mesh(new THREE.PlaneGeometry(1, 2), mat), w: 1, h: 2, worldPos: p => p.set(3, 0, 3) };
  assert.equal(b.shatterEnemy({ ...e, hidden: true }), false);
  assert.equal(b.shatterEnemy({ ...e, puppet: true }), false);
  assert.equal(b.shatterEnemy({ ...e, offStage: true }), false);
  mat.visible = false;
  assert.equal(b.shatterEnemy(e), false);
  mat.visible = true;
  assert.ok(!b.blood);
  assert.ok(b.shatterEnemy(e));
  assert.ok(b.chunks.all.length >= 5);
  const part = b.chunks.all[0], texture = part.mesh.material.map;
  assert.notEqual(texture, map);
  assert.ok(b.chunks.all.every(c => c.own.flesh));
  assert.ok(b.chunks.all.some(c => c.mesh.geometry.attributes.uv.array.some(u => u <= -2)));
  // A soft piece should lose nearly all of its vertical speed on contact.
  part.p.y = 0.02;
  part.v.set(0, -5, 0);
  b.chunks.update(0.02, () => 0, () => -Infinity);
  assert.ok(part.v.y >= 0 && part.v.y < 0.3);
  let disposed = 0;
  texture.addEventListener('dispose', () => disposed++);
  b.chunks.clear();
  assert.equal(disposed, 1);
});

test('Chaos breaks props under live event art without erasing an actor or opening its route', async t => {
  const { b, c, mesh, hit, broken } = await chaosRoom(t, ['.....', '.c.b.', '.....']);
  const ev = { page: {}, characterName: 'Villager', x: 1, y: 1, priorityType: 1, list: [{ code: 101 }] };
  const trigger = { ...ev, characterName: '!Flame', x: 3 };
  G.map.eventList = [ev, trigger];
  const before = structuredClone(G.map.eventList);
  for (const x of [1, 3]) {
    assert.ok(hit(x, 1, 8));
    assert.ok(broken(x, 1));
    assert.ok(!c.cell(x, 1));
  }
  assert.equal(mesh.isSolid(3, 1), true);
  assert.deepEqual(G.map.eventList, before);
  b.restore(-Infinity);
  assert.equal(broken(1, 1), false);
  assert.equal(broken(3, 1), false);
});

test('a crater takes a freestanding crate off the map until rewind', async t => {
  const rows = Array(13).fill('.'.repeat(13));
  rows[6] = '......c......';
  const { b, breach, combat, broken } = await chaosRoom(t, rows);
  combat.breakables = b;
  b.time = breach.time = 1;
  breach.crater({ x: 6.5 * T, z: 6.5 * T }, 3, true, null, { quiet: true, scale: 1 });
  assert.ok(G.floorAt(6, 6) < -0.3);
  assert.ok(broken(6, 6));
  assert.equal(breach.craters.length, 1);
  breach.undo(0, []);
  b.restore(0);
  assert.equal(broken(6, 6), false);
});

test('a falling section can break an ordinary sandbox prop once and spares a marked exit', async t => {
  const { b, broken } = await chaosRoom(t, ['.......', '..c.c..', '.......']);
  G.sandbox = { active: true };
  G.view.analysis = { exits: [{ x: 4, y: 1 }] };
  const hit = () => b.landOn({ x: 3.5 * T, y: 0.3, z: 1.5 * T }, 2.2, 11, 8);
  b.time = 3;
  hit();
  assert.ok(broken(2, 1));
  assert.equal(broken(4, 1), false);
  const used = b.debris.thrown;
  hit();
  assert.equal(b.debris.thrown, used);
  b.restore(0);
  assert.equal(broken(2, 1), false);
});
