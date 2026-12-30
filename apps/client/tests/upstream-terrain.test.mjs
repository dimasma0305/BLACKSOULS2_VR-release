import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { initAssets } from '../src/data/assets.js';
import { MapGrid, buildMapMesh, T } from '../src/world/mapmesh.js';
import { eventPieces, pieceTile, buildMapView, meshHintOptions } from '../src/world/mapbuild.js';
import { analyzeMap, fallRouteOf } from '../src/world/mapanalysis.js';
import { GameMap, PlayerChar } from '../src/world/gamemap.js';
import { Player } from '../src/entities/player.js';
import { CharacterSprite } from '../src/entities/sprites.js';
import { ScreenFx } from '../src/ui/screen.js';

const cmd = (code, ...parameters) => ({ code, parameters });
const route = (dir, n = 5, speed = 4) => ({ repeat: false, skippable: false, list: [cmd(37), cmd(32), cmd(29, speed), ...Array.from({ length: n }, () => cmd(dir)), cmd(0)] });
const page = (list = [], tile = 0) => ({ trigger: 1, priority_type: tile ? 1 : 0, move_type: 0, through: false, condition: {}, graphic: { character_name: '', tile_id: tile }, list });
function gridFixture(w = 9, h = 12) {
  const data = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  flags[0] = 16; flags[8000] = 15; flags[200] = flags[201] = 15;
  for (let i = 0; i < w * h; i++) data[i] = 2816;
  const map = { width: w, height: h, data: { data }, events: new Map(), note: '', parallax_name: '', parallax_show: false };
  const grid = new MapGrid(map, { flags: { data: flags }, tileset_names: Array(9).fill('') });
  return { map, grid, data, flags };
}
async function environment(t) {
  const previous = { ...G }, common = $data.commonEvents, doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => { Object.assign(G, previous); $data.commonEvents = common;
    if (doc) Object.defineProperty(globalThis, 'document', doc); else delete globalThis.document; });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 32, height: 32, getContext: () => new Proxy({
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
    getImageData(_x, _y, w, h) { const data = new Uint8ClampedArray(w * h * 4); for (let i = 0; i < data.length; i += 4) data.set([112, 120, 132, 255], i); return { data }; },
  }, { get: (object, key) => key in object ? object[key] : () => {} }) }) } });
  $data.commonEvents = []; G.coop = null; G.combat = null;
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: [] }));
  await initAssets();
}

test('the wreck backdrop leaves the gap unwalkable without a room wall or simulated pool', async t => {
  await environment(t);
  const { grid, flags, data } = gridFixture();
  grid.tileset.tileset_names[0] = 'VXTileA1';
  grid.tileset.tileset_names[7] = 'mapc_01';
  data.fill(0, 0, grid.w * 4);
  const rows = [[0, 69, 70], [0, 77, 78], [84, 85, 86, 87], [92, 93, 94, 95]];
  for (const [y, row] of rows.entries()) for (const [x, k] of row.entries()) if (k) {
    data[2 * grid.w * grid.h + 2 + x + y * grid.w] = 512 + k;
    flags[512 + k] = k === 77 || k === 78 ? 15 : 16;
  }
  const before = data.slice();
  const mesh = await buildMapMesh(grid, { solidArt: true });
  try {
    assert.ok(mesh.props.some(p => p.hung && p.feet.length === 4));
    for (let x = 1; x <= 6; x++) {
      assert.ok(mesh.isVoid(x, 3));
      assert.equal(mesh.solidTopAt(x, 3), -Infinity);
      assert.equal(mesh.floorParts(x, 3).length, 0);
      assert.equal(grid.anyPassable(x, 3), false);
      assert.equal(grid.anyPassable(x, 4), true);
    }
    assert.equal(mesh.waters.length, 0);
    assert.deepEqual(data, before);
  } finally { mesh.dispose(); }
});

test('scripted upward and sideways carrying preserves the floor while true downward falls remain pits', async t => {
  await environment(t); const f = gridFixture();
  for (const [id, dir, x] of [[1, 4, 2], [2, 3, 4], [3, 1, 6]]) f.map.events.set(id, { id, x, y: 6, pages: [page([cmd(205, -1, route(dir, 5, 6))])] });
  const analysis = analyzeMap(f.map, f.grid);
  assert.equal(analysis.pits.has(2 + 6 * f.grid.w), false); assert.equal(analysis.pits.has(4 + 6 * f.grid.w), false);
  assert.equal(analysis.pits.has(6 + 6 * f.grid.w), true);
  assert.deepEqual(fallRouteOf(route(4, 5, 6)), { dir: 4, n: 5, slide: false });
});

test('the real map builder makes a continuous blood-stream chute without cutting away the neighboring cliff', async t => {
  await environment(t); const f = gridFixture();
  for (let y = 3; y < 8; y++) for (let x = 0; x < f.grid.w; x++) f.data[x + y * f.grid.w] = 8000;
  const event = { id: 1, x: 4, y: 3, pages: [page([cmd(205, -1, route(1))])] };
  f.map.events.set(1, event); const before = f.data.slice();
  const { mesh, ana } = await buildMapView({ ...f, mapId: 9999, events: [event], seeds: [[4, 1]], extra: { analysisOnly: true } });
  assert.equal(ana.falls[0].slide, true); assert.equal(ana.pits.has(4 + 3 * f.grid.w), false);
  assert.ok(mesh.floorAt(4, 2) > mesh.floorAt(4, 8));
  let prior = mesh.floorAt(4, 2.5);
  for (let y = 2.55; y < 8; y += 0.05) {
    const height = mesh.floorAt(4, y);
    assert.ok(height <= prior + 1e-5); assert.ok(prior - height < 0.1, 'the chute has no vertical floor jump'); prior = height;
  }
  for (let y = 3; y < 8; y++) { assert.equal(mesh.isSolid(4, y), false); assert.equal(mesh.isPit(4, y), false); }
  assert.equal(mesh.isSolid(0, 5), true); assert.deepEqual(f.data, before);
});

test('player routes choose carrying, visible slides and actual falls without losing native speed bookkeeping', async t => {
  await environment(t); const pc = new PlayerChar(), calls = [];
  Object.assign(pc, { x: 4, y: 3 });
  Object.assign(G, { state: {}, map: { grid: gridFixture().grid, eventList: [] },
    view: { analysis: { falls: [{ x: 4, y: 3, dir: 1, slide: true }] } },
    player: { startScriptedFall: () => calls.push('fall'), startCarry: () => calls.push('carry') } });
  const speed = { revision: 0 };
  pc.forceMoveRoute(route(1), speed); assert.deepEqual(calls, []); assert.equal(pc.sceneMoveSpeed, speed);
  pc.forceMoveRoute(route(4, 5, 6)); assert.deepEqual(calls, ['carry']);
  G.view.analysis.falls = []; pc.forceMoveRoute(route(1, 5, 6)); assert.deepEqual(calls, ['carry', 'fall']);
});

test('a tile event joins its map artwork only while stationary and rebuilds when its active picture changes', async t => {
  await environment(t); const f = gridFixture(); f.data[4 + 3 * f.grid.w + 2 * f.grid.w * f.grid.h] = 200;
  const p = page([], 201), event = { id: 1, x: 4, y: 4, pages: [p] };
  const before = f.data.slice();
  assert.equal(pieceTile(f.grid, 4, 4, p), 201); assert.equal(pieceTile(f.grid, 4, 4, p, true), 0);
  assert.equal(pieceTile(f.grid, 4, 4, { ...p, through: true }), 0);
  assert.equal(pieceTile(f.grid, 4, 4, { ...p, move_type: 1 }), 0);
  const pieces = eventPieces(f.grid, [event]);
  const mesh = await buildMapMesh(f.grid, { analysisOnly: true, eventPieces: pieces });
  assert.equal(mesh.eventPieces.get(1), 201); assert.deepEqual(f.data, before);
  assert.equal(eventPieces(f.grid, [event, { id: 2, pages: [page([cmd(205, 1, route(3))])] }]).size, 0, 'scene actors keep their own movable pictures');
  let rebuilt = 0;
  const game = Object.assign(Object.create(GameMap.prototype), { grid: f.grid, exitRevision: 0, exitPages: new WeakMap(), sceneActors: new Set() });
  G.onMapTilesChanged = () => rebuilt++;
  const runtime = { ...event, page: p, erased: false, tileId: 201, priorityType: 1, through: false, piece: 201 };
  game.onEventPageChanged(runtime); assert.equal(rebuilt, 0);
  runtime.page = { ...p, graphic: { tile_id: 202 } }; game.onEventPageChanged(runtime);
  assert.equal(rebuilt, 1); assert.equal(runtime.piece, 202);
});

test('an incomplete grille stays independent and identical tiles on new pages refresh the model', async t => {
  await environment(t);
  const { grid, data } = gridFixture();
  grid.tileset.tileset_names[5] = 'Inside_B';
  data[4 + 3 * grid.w + 2 * grid.w * grid.h] = 200;
  const p = page([], 252), event = { id: 1, x: 4, y: 4, pages: [p, page([], 252)] };
  const mesh = await buildMapMesh(grid, { analysisOnly: true, eventPieces: eventPieces(grid, [event]) });
  assert.equal(mesh.eventPieces.has(1), false);
  let rebuilt = 0;
  const runtime = { ...event, page: p, tileId: 252, priorityType: 1, piece: 252 };
  const game = Object.assign(Object.create(GameMap.prototype), { grid, exitRevision: 0, exitPages: new WeakMap([[runtime, p]]) });
  G.onMapTilesChanged = () => rebuilt++;
  game.onEventPageChanged(runtime);
  assert.equal(rebuilt, 0);
  runtime.page = event.pages[1];
  game.onEventPageChanged(runtime);
  assert.equal(rebuilt, 1);
});

test('alternate Castletown keeps blocked snow at street level without opening it for travel', async t => {
  await environment(t);
  const { grid, data, flags } = gridFixture();
  flags[3008] = 32271;
  const area = grid.w * grid.h;
  for (let y = 2; y <= 7; y++) for (let x = 2; x <= 6; x++) data[area + x + y * grid.w] = 3008;
  for (const map of [409, 410]) {
    const street = map === 409 ? 2960 : 3728;
    flags[street] = 7695;
    for (let x = 2; x <= 6; x++) data[area + x + 7 * grid.w] = street;
    const mesh = await buildMapMesh(grid, { ...meshHintOptions(map), analysisOnly: true, solidArt: true });
    assert.equal(mesh.isSolid(4, 4), false);
    assert.equal(mesh.floorAt(4, 4), mesh.floorAt(1, 4));
    assert.equal(mesh.isSolid(4, 7), false);
    assert.equal(mesh.floorAt(4, 7), mesh.floorAt(4, 4));
    assert.equal(grid.anyPassable(4, 7), false);
    assert.equal(grid.anyPassable(4, 4), false);
  }
});

test('a hanging chasm stays open between walkable tops instead of building walls in the gaps', async t => {
  await environment(t); const f = gridFixture(7, 8); f.data.fill(0);
  for (const x of [2, 4]) { f.data[x + 2 * 7] = 2816; for (let y = 3; y <= 5; y++) f.data[x + y * 7] = 8000; }
  const mesh = await buildMapMesh(f.grid, { analysisOnly: true, openSky: true, abyss: [[0, 0, 6, 7, 12, 'hang']] });
  assert.equal(mesh.isSolid(3, 2), false); assert.equal(mesh.isSolid(2, 4), false);
  assert.equal(mesh.isSolid(4, 4), false); assert.equal(mesh.isPit(2, 2), false);
});

test('carried characters rise over a crossed wall with the player and return to normal after landing', async t => {
  await environment(t); const pc = { x: 4, y: 5 }, carrier = { x: 4, y: 4, moveRouteForcing: true, moveRoute: route(4) };
  G.map = { eventList: [carrier] }; G.floorAt = () => 2; G.view = { mesh: { solidTopAt: () => 5 } };
  const player = G.player = Object.assign(Object.create(Player.prototype), { carry: null });
  player.startCarry(pc, { dir: 4, n: 5 }); assert.ok(player.carry.carriers.has(carrier));
  assert.ok(player.updateCarry(0.4) > 0); const y = player.updateCarry(0.4); assert.ok(y >= 5 * T - 2);
  player.carry.phase = 'down'; for (let i = 0; i < 60 && player.carry; i++) player.updateCarry(1 / 30);
  assert.equal(player.carry, null);
  const character = { ...carrier, id: 1, isEvent: true, page: {}, characterName: '', tileId: 201, realX: 4, realY: 4, x: 4, y: 4 };
  G.view.mesh.eventPieces = new Map([[1, 201]]);
  const sprite = new CharacterSprite(character, new THREE.Group(), {});
  sprite.key = sprite.graphicKey();
  sprite.mesh = new THREE.Mesh(new THREE.PlaneGeometry(T, T), new THREE.MeshBasicMaterial()); sprite.group.add(sprite.mesh);
  sprite.place(new THREE.Vector3()); assert.equal(sprite.group.visible, false, 'joined tile artwork is drawn once by the map');
});

for (const scenario of ['landing', 'new state', 'new map', 'later fade']) test(`short-fall recovery respects screen ownership: ${scenario}`, t => {
  const previous = { ...G }, callbacks = [];
  t.after(() => Object.assign(G, previous));
  t.mock.method(globalThis, 'setTimeout', callback => { callbacks.push(callback); return 0; });
  Object.assign(G, { vr: false, emotes: null, combat: null, state: {}, settings: { eyeHeight: 1.6 },
    input: { mouse: { dx: 0, dy: 0 } }, ui: {},
    map: { transferring: false, playerChar: { x: 1, y: 1, fx: 1, fy: 1, moveRouteForcing: false, moving: () => false } },
    screen: Object.assign(Object.create(ScreenFx.prototype), { fadeOuts: 0 }) });
  const player = Object.assign(Object.create(Player.prototype), {
    rig: new THREE.Group(), camera: new THREE.PerspectiveCamera(), canMove: () => false,
    dialogueCamera: { update() {} }, teleportTo() {}, yaw: 0, pitch: 0, bumpCooldown: 0,
    dodge: { cooldown: 0 }, invuln: 0, scriptedFall: { t: 0 }, fallV: 1.5,
  });
  player.update(1 / 60);
  assert.ok(G.screen.brightness > 0 && G.screen.brightness < 255, 'short falls need recovery before reaching full black');
  const dark = G.screen.brightness;
  if (scenario === 'new state') G.state = {};
  if (scenario === 'new map') G.map = { ...G.map };
  if (scenario === 'later fade') G.screen.fadeOut(60);
  assert.equal(callbacks.length, 1); callbacks[0]();
  assert.equal(G.screen.fadeTarget, scenario === 'landing' ? 255 : scenario === 'later fade' ? 0 : dark);
});
