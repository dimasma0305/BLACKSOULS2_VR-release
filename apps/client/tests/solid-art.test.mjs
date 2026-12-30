import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { alike, bodyMesh, cellsOf, formOf, fourSided, oneSided, rimOf, sameColours, skinMesh, swell, thickOf } from '../src/world/solidify.js';
import { evenOf, greenOf, solidPictures, trunkOf } from '../src/world/picture-bodies.js';
import { shapeOfPicture, shapeOfTile } from '../src/world/shape-list.js';
import { propModel, turnOf } from '../src/world/props.js';
import { bodyKind, follow, MOST_ASIDE, paintedBody, paintingBody, sheetBody, turned, turnTo, WAY } from '../src/entities/solid-bodies.js';
import { CharacterSprite } from '../src/entities/sprites.js';
import { G } from '../src/core/globals.js';
import { tr } from '../src/ui/i18n.js';

// a drawing from a rule: at(x, y) -> [r, g, b, a?] or nothing
const picture = (w, h, at) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = at(x, y); if (c) px.set([c[0], c[1], c[2], c[3] ?? 255], (y * w + x) * 4); }
  return { px, w, h };
};
const canvasOf = p => ({ width: p.w, height: p.h, getContext: () => ({ getImageData: (X, Y, w, h) => ({ data: picture(w, h, (x, y) => { const k = ((Y + y) * p.w + X + x) * 4; return [...p.px.slice(k, k + 4)]; }).px }) }) });
const RED = [220, 40, 40], BLUE = [40, 60, 220], GREEN = [60, 200, 60], BROWN = [120, 80, 40];
// one frame of a person: 16 wide seen from the front, 8 seen from the side (which leans to one hand), each side with its colour
const face = (w, from, to, colour) => (x, y) => (y >= 4 && x >= from && x < to ? (y < 10 ? [230, 190, 150] : colour) : null);
const people = picture(96, 128, (x, y) => {
  const fx = x % 32, fy = y % 32, row = Math.floor(y / 32);
  return [face(32, 5, 27, RED), face(32, 11, 20, RED), face(32, 12, 21, RED), face(32, 5, 27, RED)][row](fx, fy) && (fy < 10 ? [230, 190, 150] : row === 0 ? RED : row === 3 ? [200, 40, 60] : fy > 24 ? [210, 45, 30] : RED);
});
const info = { fw: 32, fh: 32, single: true, object: false, tile: false };
const box = g => { g.computeBoundingBox(); return g.boundingBox; };
// every edge between two faces is used once each way: nothing can be seen through
const closed = g => {
  const p = g.position, at = i => p.slice(i * 3, i * 3 + 3).map(v => v.toFixed(3)).join();
  let sum = [0, 0, 0];
  for (let k = 0; k < g.index.length; k += 3) {
    const [a, b, c] = [0, 1, 2].map(j => g.index[k + j]).map(i => p.slice(i * 3, i * 3 + 3)), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]);
    sum = [sum[0] + u[1] * w[2] - u[2] * w[1], sum[1] + u[2] * w[0] - u[0] * w[2], sum[2] + u[0] * w[1] - u[1] * w[0]];
  }
  void at;
  return sum.every(v => Math.abs(v) < 1e-6);
};

test('four sides of one drawing become one closed body as wide and as deep as they show it', () => {
  const view = row => picture(32, 32, (x, y) => { const k = ((row * 32 + y) * 96 + x) * 4; return people.px[k + 3] ? [...people.px.slice(k, k + 4)] : null; });
  const mesh = bodyMesh(fourSided({ front: view(0), left: view(1), right: view(2), back: view(3) }));
  const xs = mesh.position.filter((_, i) => i % 3 === 0), ys = mesh.position.filter((_, i) => i % 3 === 1), zs = mesh.position.filter((_, i) => i % 3 === 2);
  assert.equal(Math.max(...xs) - Math.min(...xs), 22);
  assert.equal(Math.max(...zs) - Math.min(...zs), 9);
  assert.equal(Math.min(...ys), 0); assert.equal(Math.max(...ys), 28);
  assert.ok(closed(mesh), 'its faces close it all round');
  assert.deepEqual([...new Set(mesh.view)].sort(), [0, 1, 2, 3], 'each side is painted by its own drawing');
  for (let i = 0; i < mesh.uv.length; i += 2) assert.ok(mesh.uv[i] >= 0 && mesh.uv[i] <= 32 && mesh.uv[i + 1] >= 0 && mesh.uv[i + 1] <= 32);
});

test('faces look outward and show the drawing the right way round', () => {
  // left half red, right half blue, seen from the front
  const p = picture(16, 16, x => (x < 8 ? RED : BLUE)), mesh = bodyMesh(oneSided(p, thickOf(cellsOf(p))));
  assert.ok(closed(mesh));
  for (let q = 0; q < mesh.uv.length / 2; q += 4) {
    const v = [0, 1, 2, 3].map(i => mesh.position.slice((q + i) * 3, (q + i) * 3 + 3)), a = v[1].map((n, i) => n - v[0][i]), b = v[2].map((n, i) => n - v[0][i]);
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], given = mesh.normal.slice(q * 3, q * 3 + 3);
    assert.ok(n[0] * given[0] + n[1] * given[1] + n[2] * given[2] > 0, 'the light falls on the side that is seen');
    if (Math.abs(n[2]) > 0) {
      const mx = (v[0][0] + v[2][0]) / 2 + 8, u = (mesh.uv[q * 2] + mesh.uv[q * 2 + 4]) / 2;
      assert.ok(Math.abs(mx - u) < 1e-6, 'front and back show each pixel where it is');
    }
  }
});

test('a drawing seen from the front alone is thin at its rim and thick in its middle, flat below when it lies', () => {
  const p = picture(32, 32, (x, y) => (Math.hypot(x - 15.5, y - 15.5) < 14 ? GREEN : null)), half = thickOf(cellsOf(p));
  assert.ok(half[16 * 32 + 16] > half[16 * 32 + 2] * 2);
  assert.equal(half[0], 0);
  const lying = bodyMesh(oneSided(p, half, { flat: true })), zs = lying.position.filter((_, i) => i % 3 === 2);
  assert.equal(Math.min(...zs), 0); assert.ok(Math.max(...zs) > 2);
  assert.equal(oneSided(picture(8, 8, () => null), new Float32Array(64)), null, 'nothing drawn, no body');
});

test('a painting swells: a wing stays thin, a trunk is thick, its rim closes it', () => {
  const p = picture(120, 120, (x, y) => ((x > 40 && x < 80) || (y > 50 && y < 56) ? BROWN : null)), s = swell(p);
  assert.ok(s.at(60, 60) > s.at(10, 53) * 2);
  assert.ok(s.at(60, 60) > 8 && s.at(60, 60) <= 60);
  assert.equal(s.at(5, 5), 0);
  const open = skinMesh(p, s, 4), shut = skinMesh(p, s, 4, 1);
  assert.ok(shut.index.length > open.index.length);
  assert.equal(swell(picture(8, 8, () => null)), null);
  // (one drawn up to its picture's edge is closed there too)
  const sides = [0, 0, 0, 0];
  rimOf(picture(10, 6, () => RED), 1, (_a, _b, _c, _d, nx, ny) => { sides[nx < 0 ? 0 : nx > 0 ? 1 : ny > 0 ? 2 : 3]++; });
  assert.deepEqual(sides, [6, 6, 10, 10]);
});

test('sheets are told apart: people, things drawn once, marks and different things on one sheet', () => {
  const cv = canvasOf(people);
  assert.equal(bodyKind('$test-person', cv, info, 0), 'person');
  assert.equal(bodyKind('!$test-object', cv, { ...info, object: true }, 0), 'thing');
  assert.equal(bodyKind('$test-hexagram', cv, info, 0), null);
  const mixed = canvasOf(picture(96, 128, (x, y) => { const c = [RED, GREEN, GREEN, BLUE][Math.floor(y / 32)], from = [4, 10, 2, 14][Math.floor(y / 32)]; return x % 32 >= from && x % 32 < from + 14 && y % 32 > 5 ? c : null; }));
  assert.equal(bodyKind('$test-mixed', mixed, info, 0), 'thing');
  assert.equal(bodyKind('$test-empty', canvasOf(picture(96, 128, () => null)), info, 0), null);
  assert.ok(sameColours(picture(8, 8, () => RED), picture(8, 8, () => BLUE)) === 0 && alike(picture(8, 8, () => RED), picture(8, 8, () => RED)) > 0.99);
});

test('a body keeps the size its flat picture had, is made once, and its painted shadow is no part of it', () => {
  const cv = canvasOf(picture(96, 128, (x, y) => { const fx = x % 32; return y % 32 < 8 ? null : fx >= 6 && fx < 20 ? BROWN : fx >= 20 && fx < 30 ? [0, 0, 0, 128] : null; }));
  const how = { how: 'thing', row: 0, pattern: 1, w: 1.5, h: 1.5 }, a = sheetBody('!test-chest', cv, info, 0, how);
  assert.equal(sheetBody('!test-chest', cv, info, 0, how), a);
  assert.deepEqual(a.parameters, { width: 1.5, height: 1.5 });
  const b = box(a);
  assert.ok(Math.abs(b.max.x - (20 - 16) / 32 * 1.5) < 1e-5, 'the half clear black beside it is a shadow on the ground');
  assert.ok(b.min.y === 0 && b.max.z > 0.1 && b.min.z < -0.1);
  const lying = box(sheetBody('!test-chest', cv, info, 0, { ...how, how: 'lying' }));
  assert.ok(lying.min.y > 0 && lying.max.y < 0.4 && lying.max.z - lying.min.z > 1);
});

test('battle pictures become bodies, a portrait without an outline a thin panel, what cannot be read stays flat', () => {
  const p = picture(100, 200, (x, y) => (Math.abs(x - 50) < 20 && y > 10 ? RED : null)), g = paintingBody(canvasOf(p), 1, 2), b = box(g);
  assert.ok(b.max.z - b.min.z > 0.2, `it has depth: ${b.max.z - b.min.z}`); assert.ok(Math.abs(b.min.y) < 0.02 && b.max.y <= 2.001);
  assert.deepEqual(g.parameters, { width: 1, height: 2 });
  const uv = g.getAttribute('uv').array;
  assert.ok(uv.every(v => v >= 0 && v <= 1));
  assert.notEqual(paintingBody(canvasOf(p), 1, 2), undefined);
  const panel = box(paintingBody(canvasOf(picture(96, 96, () => BLUE)), 0.8, 0.8));
  assert.ok(Math.abs(panel.max.z - panel.min.z - 0.04) < 1e-6);
  assert.equal(paintingBody(null, 1, 1), null);
  assert.equal(paintingBody({ width: 4, height: 4, getContext() { throw new Error('tainted'); } }, 1, 1), null);
});

test('turning takes the short way round, and one drawn from the front never shows its back for long', () => {
  assert.ok(Math.abs(turned(3, -3) - (Math.PI * 2 - 6)) < 1e-9);
  assert.equal(turnTo(null, WAY[6], 0.1), WAY[6]);
  let a = 0;
  for (let i = 0; i < 60; i++) a = turnTo(a, WAY[8], 1 / 60);
  assert.ok(Math.abs(turned(a, WAY[8])) < 0.01);
  assert.equal(follow(null, 2, 0.1), 2);
  assert.ok(Math.abs(turned(follow(0, Math.PI - 0.01, 0.001), Math.PI - 0.01)) <= MOST_ASIDE + 1e-9);
  let e = 0;
  for (let i = 0; i < 120; i++) e = follow(e, 1, 1 / 60);
  assert.ok(Math.abs(e - 1) < 1e-6);
});

test('the pieces of what falls keep their colours and stand on their foot', () => {
  const g = paintedBody(picture(24, 32, (x, y) => (x > 5 && x < 18 ? (y < 16 ? GREEN : BROWN) : null)), 10), c = g.getAttribute('color').array, b = box(g);
  assert.equal(b.min.y, 0); assert.equal(b.max.y, 32);
  let green = 0, brown = 0;
  for (let i = 0; i < c.length; i += 3) if (c[i + 1] > c[i]) green++; else brown++;
  assert.ok(green > 0 && brown > 0);
  assert.equal(paintedBody(picture(8, 8, () => null)), null);
});

// ---- the map's pictures -----------------------------------------------------------------------------------------------
const T = 1.5, TS = 32;
const sheetEnv = (t, p) => {
  const doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  t.after(() => { if (doc) Object.defineProperty(globalThis, 'document', doc); else delete globalThis.document; });
  let from = [0, 0];
  const ctx = { clearRect() {}, drawImage(_c, x, y) { from = [x, y]; }, getImageData: (_x, _y, w, h) => ({ data: picture(w, h, (x, y) => { const k = ((from[1] + y) * p.w + from[0] + x) * 4; return [...p.px.slice(k, k + 4)]; }).px }) };
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ getContext: () => ctx }) } });
};
const buffer = () => ({ pos: [], uv: [], col: [], nrm: [], idx: [], center: [], n: 0 });
// A two-row picture about the middle of its foot, from the sheet's top left.
const place = (b, cx, cz, W, H) => {
  const cols = W === TS ? 1 : 2;
  for (let r = 0; r < 2; r++) for (let c = 0; c < cols; c++) {
    const x0 = (c - cols / 2) * T, y0 = (1 - r) * T, u = [c * TS / W, (c + 1) * TS / W], v = [1 - r * TS / H, 1 - (r + 1) * TS / H];
    b.pos.push(x0, y0 + T, 0, x0, y0, 0, x0 + T, y0, 0, x0 + T, y0 + T, 0);
    b.uv.push(u[0], v[0], u[0], v[1], u[1], v[1], u[1], v[0]);
    for (let i = 0; i < 4; i++) b.center.push(cx, 0, cz);
    b.n += 4;
  }
};
const reach = (o, from, to, axis) => { let a = Infinity, b = -Infinity; for (let i = from * 4; i < to * 4; i++) { const v = o.pos[i * 3 + axis]; a = Math.min(a, v); b = Math.max(b, v); } return b - a; };

test('a standing picture of the map is a body where it stands, and each of its tiles is still found', t => {
  const p = picture(64, 64, (x, y) => (Math.abs(x - 32) < 14 && y > 6 ? [120, 120, 130] : null));
  sheetEnv(t, p);
  const src = buffer(), out = buffer();
  place(src, 6, 9, 64, 64); place(src, 15, 9, 64, 64);
  const starts = solidPictures(src, { width: 64, height: 64 }, new Set(), out, { T, TS });
  assert.equal(starts.length, 9); assert.equal(starts[8], out.n / 4);
  assert.ok(starts.every((s, i) => !i || s > starts[i - 1]));
  assert.ok(reach(out, starts[0], starts[4], 2) > 0.3, 'it has depth');
  for (let i = 0; i < starts[4] * 4; i++) assert.ok(Math.abs(out.pos[i * 3] - 6) <= T + 1e-6 && Math.abs(out.pos[i * 3 + 2] - 9) < T);
  assert.equal(out.idx.length, out.n / 4 * 6);
  for (const v of out.pos) assert.ok(Number.isFinite(v));
  const coarse = buffer();
  solidPictures(src, { width: 64, height: 64 }, new Set(), coarse, { T, TS, budget: 10 });
  assert.ok(coarse.n < out.n, 'a full map gets coarser bodies');
  assert.deepEqual(solidPictures(buffer(), { width: 64, height: 64 }, new Set(), buffer(), { T, TS }), [0]);
});

test('a leafy tree is as full from its side as from its front', t => {
  const p = picture(64, 64, (x, y) => (Math.hypot(x - 32, y - 24) < 22 ? [40, 150, 40] : Math.abs(x - 32) < 5 && y > 30 ? BROWN : null));
  sheetEnv(t, p);
  const src = buffer(), out = buffer();
  place(src, 6, 9, 64, 64);
  const starts = solidPictures(src, { width: 64, height: 64 }, new Set(['6,9']), out, { T, TS });
  const wide = reach(out, 0, starts[4], 0), deep = reach(out, 0, starts[4], 2);
  assert.ok(deep > wide * 0.85, `${deep} of ${wide}`);
  assert.ok(greenOf(p) > 0.45);
  const { mid } = trunkOf(p);
  assert.ok(mid.every(m => Math.abs(m - 32) < 2)); assert.ok(evenOf(p, mid) > 0.85);
});

test('a crate is as deep as it is wide, a barrel is round, and an arch stays thin', t => {
  const deep = (p, opts = {}) => {
    sheetEnv(t, p);
    const src = buffer(), out = buffer();
    place(src, 6, 9, 64, 64);
    const starts = solidPictures(src, { width: 64, height: 64 }, new Set(), out, { T, TS, ...opts });
    for (const v of [...out.pos, ...out.uv]) assert.ok(Number.isFinite(v));
    return { wide: reach(out, 0, starts[4], 0), deep: reach(out, 0, starts[4], 2), up: out.nrm.some((v, i) => i % 3 === 1 && v === 1) };
  };
  const crate = picture(64, 64, (x, y) => (x >= 16 && x < 48 && y >= 32 ? BROWN : null)), a = deep(crate);
  assert.ok(a.deep > a.wide * 0.9 && a.up, `${a.deep} of ${a.wide}, with a top`);
  const barrel = picture(64, 64, (x, y) => (y >= 20 && Math.abs(x - 31.5) < 11 + 5 * Math.sin((y - 20) / 44 * Math.PI) ? BROWN : null)), b = deep(barrel);
  assert.ok(b.deep > b.wide * 0.85, `${b.deep} of ${b.wide}`);
  const arch = picture(64, 64, (x, y) => (y < 34 || x < 8 || x >= 56 ? [120, 120, 130] : null));
  // (a pile of books, one of them sticking out: deep too, its lid on the pile)
  const pile = deep(picture(64, 64, (x, y) => (y > 5 || x > 40 && x < 50 ? BROWN : null)));
  assert.ok(pile.deep > 1.2 && pile.up, `${pile.deep}`);
  assert.ok(deep(arch, { shapes: new Map([['6,9', 'slim']]) }).deep < 0.5);
  // a chest on a character sheet, a wide shelf and a pot too
  assert.equal(formOf(cellsOf(crate)).kind, 'box'); assert.equal(formOf(cellsOf(barrel)).kind, 'round');
  assert.equal(formOf(cellsOf(picture(32, 32, (x, y) => (y > 31 - x ? RED : null)))).kind, null);
  const sheet = (name, p, w) => { const s = box(sheetBody(name, canvasOf(p), { fw: p.w, fh: p.h, tile: true }, 0, { how: 'thing', row: 0, pattern: 0, w, h: w * p.h / p.w })); return [s.max.x - s.min.x, s.max.z - s.min.z]; };
  const [cw, cd] = sheet('t-chest', picture(32, 32, (x, y) => (x > 2 && x < 29 && y > 6 ? BROWN : null)), 1.5);
  assert.ok(Math.abs(cw - cd) < 0.12, `${cd} of ${cw}`);
  const [pw, pd] = sheet('t-pot', picture(32, 32, (x, y) => (Math.hypot(x - 15.5, y - 16) < 13 ? BROWN : null)), 1.5);
  assert.ok(pd > pw * 0.9, `${pd} of ${pw}`);
  const [sw, sd] = sheet('t-shelf', picture(96, 64, () => BROWN), 4.5);
  assert.ok(sd < sw * 0.5 && sd > 1.2, `${sd} of ${sw}`);
});

test('only the complete upholstery pair becomes one fixed, open armchair on the floor', t => {
  const names = [, , , , , 'VXTileD', 'Other', 'VXTileD'];
  const shape = tiles => shapeOfPicture([{ tiles }], names);
  assert.equal(shape([76, 68]), 'model:armchair');
  assert.equal(shape([588, 580]), 'model:armchair');
  for (const tiles of [[76], [68], [76, 67], [68, 76], [332, 324]]) assert.equal(shape(tiles), null);
  assert.equal(shapeOfPicture([{ tiles: [76, 68] }, { tiles: [76, 68] }], names), null);
  const p = picture(32, 64, (x, y) => y < 14 ? null : x > 5 && x < 27 && y > 23 ? BLUE : BROWN);
  sheetEnv(t, p);
  const src = buffer(), out = { ...buffer(), trees: [] };
  place(src, 6, 9, 32, 64);
  solidPictures(src, { width: 32, height: 64 }, new Set(), out, { T, TS, shapes: new Map([['6,9', shape([588, 580])]]) });
  assert.equal(out.n, 0, 'no cylinder behind the chair');
  assert.equal(out.trees.length, 1);
  const { look, y } = out.trees[0];
  assert.equal(y, 0); assert.equal(turnOf(look.model, 0.73), 0);
  assert.deepEqual(look.light, BLUE); assert.deepEqual(look.mid, BROWN);
  const { wood, high } = propModel(look);
  assert.ok(high > 1.4 && high < 1.8);
  const mesh = new THREE.Mesh(wood, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  const hit = (x, y, z, dy, dz) => new THREE.Raycaster(new THREE.Vector3(x, y, z), new THREE.Vector3(0, dy, dz)).intersectObject(mesh)[0];
  assert.ok(!hit(0, 0.2, 1, 0, -1), 'clear between the legs');
  assert.ok(hit(0, 1, 1, 0, -1).point.z < -0.15, 'backrest sits behind the seat');
  assert.ok(Math.abs(hit(0, 2, 0, -1, 0).point.y - 0.63) < 0.02, 'horizontal seat cushion');
  assert.ok(hit(0.46, 2, 0, -1, 0).point.y > 0.8, 'raised armrest');
  wood.dispose(); mesh.material.dispose();
});

test('a drawing whose outline misleads has its shape set by hand', t => {
  const p = picture(64, 64, (x, y) => (y >= 32 && x >= 16 && x < 48 && (x < 26 || y > 44) ? RED : null));
  const deep = shape => {
    sheetEnv(t, p);
    const src = buffer(), out = buffer();
    place(src, 6, 9, 64, 64);
    const starts = solidPictures(src, { width: 64, height: 64 }, new Set(), out, { T, TS, shapes: shape && new Map([['6,9', shape]]) });
    return reach(out, 0, starts[4], 2) / T * TS;
  };
  assert.ok(Math.abs(deep('block') - 26) < 3); assert.ok(deep('board') < 11); assert.ok(deep('box') > 28); assert.ok(deep('round') > 20);
  assert.equal(shapeOfTile(3 * 256 + 108, [, , , , , , , , 'VXTileD']), 'block');
  assert.ok(deep(shapeOfTile(35, [, , , , , 'VXTileD'])) < 5, 'a window stays thin');
  assert.equal(shapeOfTile(108, [, , , , , 'Another']), null); assert.equal(shapeOfTile(2048, []), null);
});

// ---- on the map -------------------------------------------------------------------------------------------------------
test('people turn the way they go, not to the viewer; the setting gives the flat pictures back', async t => {
  const before = { ...G }, solid = G.settings.solidArt, clock = { now: 0 };
  t.after(() => { Object.assign(G, before); G.settings.solidArt = solid; });
  G.map = { sceneActors: new Set() }; G.combat = null; G.floorAt = () => 0; G.time = clock.now;
  const c = { characterName: '$test-person', characterIndex: 0, tileId: 0, priorityType: 1, through: false, moveType: 1, x: 1, y: 2, realX: 1, realY: 2, direction: 6, pattern: 1, opacity: 255, page: {}, jumping: () => false };
  const s = new CharacterSprite(c, new THREE.Group(), { isWall: () => false });
  G.settings.solidArt = true; assert.match(s.graphicKey(), /\/3d/);
  c.isEvent = true; G.combat = { fieldLook: ev => ev === c && {} };
  assert.doesNotMatch(s.graphicKey(), /\/3d/, 'a roaming enemy keeps its original field sheet');
  G.combat = null; c.isEvent = false;
  G.settings.solidArt = false; assert.doesNotMatch(s.graphicKey(), /\/3d/);
  c.blendType = 1; G.settings.solidArt = true; assert.doesNotMatch(s.graphicKey(), /\/3d/, 'a light has no body');
  s.dispose();
});

test('the setting is explained in every language', () => {
  const old = G.settings.lang;
  for (const lang of ['ko', 'en', 'ja', 'zh', 'ru']) { G.settings.lang = lang; assert.ok(tr('입체 그림').length > 1); }
  G.settings.lang = old;
});
