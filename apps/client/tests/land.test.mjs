// The ground as it is dug (world/land.js): nothing is used up by digging, blades take slices off it, and what they go round comes out.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { GREAT, PIT, dig, dip, dipOf, earthTiles, planCrater, planSlab, planTrench } from '../src/world/craters.js';
import { DUG, FLAT, LAND, STEP, warmImpact, freed, landOf, showLand } from '../src/world/land.js';
import { Chunks, block, plateBatch, plates, sods } from '../src/world/chunks.js';
import { tears } from '../src/world/great-forms.js';
import { whole } from '../src/core/bit-by-bit.js';
import { Breach } from '../src/combat/breach.js';
import { G } from '../src/core/globals.js';
import { PLAIN, lying, paint } from '../src/world/spell-paint.js';

const T = 1.5, env = { floor: () => 0 }, picture = { u: x => x, v: z => z, blank: [0, 0] }, grassy = () => [80, 150, 50];
const wet = (list, p) => dig(list, p);

test('ground loss wakes resting slabs by their edges and drops what was resting on them', () => {
  const chunks = new Chunks(new THREE.Group());
  const slab = (x, y) => chunks.add({ geometry: new THREE.BoxGeometry(), half: [1, 0.2, 1] },
    new THREE.Vector3(x, y, 0), { v: new THREE.Vector3(), w: new THREE.Vector3() });
  const base = slab(2, 0.2), upper = slab(2.6, 0.6), far = slab(8, 0.2);
  base.rest = upper.rest = far.rest = true;
  upper.on = base;
  chunks.wake(0, 0, 1);
  chunks.update(0.05, () => -2, () => -Infinity);
  assert.ok(base.p.y < 0.2 && upper.p.y < 0.6);
  assert.equal(far.rest, true);
  chunks.clear();
});

test('impact preparation and scratch reuse leave the active texture and earlier bowls alone', t => {
  t.after(() => showLand(FLAT));
  const c = { x: 30, z: 30, r: 12, depth: 5, floor: 0, keep: [[20, 23, true]] };
  const first = FLAT.impact(c);
  showLand(first, { w: 42, h: 42 });
  const texture = DUG.dugMap.value, bytes = texture.image.data.slice();
  const before = first.at(30, 30);
  warmImpact();
  assert.equal(DUG.dugMap.value, texture);
  assert.deepEqual(texture.image.data, bytes);
  const next = first.impact({ ...c, x: 31.5, r: 25 });
  assert.ok(next.at(30, 30) < before);
  assert.equal(first.at(30, 30), before);
  assert.equal(next.at(30.75, 35.25), 0);
  const replay = FLAT.impact({ ...c });
  assert.deepEqual(replay.tiles, first.tiles);
});

test('a wide shock keeps its radius and records only protected tiles and banks', () => {
  const env = {
    great: true, shock: true,
    floor: (x, z) => z === 30.75 && x >= 35 && x < 41 ? null : 0,
    beside: x => ({ 23: 'none', 24: 'keep', 25: 'shore' })[x] ?? null,
  };
  const c = planCrater(30, 30, 100, env);
  assert.equal(c.r, 28);
  assert.deepEqual(c.keep, [[23, 20, true], [24, 20, false], [26, 20, true]]);
  assert.equal(c.shore, true);
  assert.equal(Math.abs(dipOf(c, 36.75, 30.75)), 0);
});

test('slicing up plate generation does not alter the ejected meshes', () => {
  const args = [50, 50, 4, 14, picture, () => true, grassy, { seed: 3, most: 28 }];
  const job = plateBatch(...args);
  assert.equal(job.next().done, false);
  const result = whole(job);
  const reference = plates(...args);
  assert.equal(result.length, reference.length);
  result.forEach((f, i) => {
    assert.deepEqual(f.centre, reference[i].centre);
    assert.deepEqual(f.geometry.attributes.position.array, reference[i].geometry.attributes.position.array);
    f.geometry.dispose(); reference[i].geometry.dispose();
  });
});

test('a crater in the opening garden does not repeat beyond the playable map', t => {
  t.after(() => showLand(FLAT));
  showLand(landOf([planCrater(15.75, 14.25, 2, env)]), { w: 20, h: 20, x: 15.75, z: 14.25 });
  assert.deepEqual(DUG.dugView.value.toArray(), [15, 15, 15, 15]);
});

test('however much is dug, one more blow still tells, and what was dug first is still there', () => {
  let list = []; let n = 7; const rnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
  list = wet(list, planCrater(80, 80, 1.2, env));
  for (let i = 0; i < 120; i++) {
    const x = 30 + rnd() * 9, z = 30 + rnd() * 9, was = dip(list, x, z), next = dig(list, i % 2 ? planTrench(x, z, { way: rnd() * 3, half: 1.4, r: 0.45 }, env) : planCrater(x, z, 0.9, env));
    if (was > -1.4) assert.ok(dip(next, x, z) < was - 0.04, `blow ${i}: ${was} ${dip(next, x, z)}`);
    list = next;
  }
  assert.ok(dip(list, 80, 80) < -0.3); assert.equal(list.length, 121);
  for (let x = 25; x < 44; x += 0.11) for (const z of [31, 34.3, 37]) { const h = dip(list, x, z); assert.ok(h > -LAND.bed - 1.8 && h < 0.7); assert.ok(Math.abs(h - dip(list, x + 0.11, z)) < 0.11 * LAND.slope * 1.45, 'one can walk out of it'); }
});

test('the ground dug one by one is the ground dug from the whole list, and a former one is not changed by it', () => {
  let list = []; const all = []; for (let i = 0; i < 9; i++) { list = dig(list, planCrater(20 + i * 0.8, 20 + (i % 3), 0.8 + i * 0.1, env)); all.push([list, dip(list, 22, 21)]); }
  for (const [l, v] of all) assert.equal(dip(l, 22, 21), v);
  const anew = landOf([...list]); for (let x = 18; x < 30; x += 0.37) assert.ok(Math.abs(anew.at(x, 21) - dip(list, x, 21)) < 1e-6);
  assert.equal(landOf([]), FLAT);
});

test('what stands in it keeps its height however often it is struck, and great ones have their own depth', () => {
  const by = { floor: (x, z) => (Math.floor(x / T) === 14 && Math.floor(z / T) === 14 ? null : 0), beside: () => 'keep', great: true };
  let list = []; for (let i = 0; i < 10; i++) list = dig(list, planCrater(20, 21.7, 3, by));
  assert.equal(dip(list, 21.75, 21.75), 0); assert.ok(dip(list, 18.6, 21.7) < -1);
  let deep = []; for (let i = 0; i < 6; i++) deep = dig(deep, planCrater(60, 60, GREAT.most, by)); assert.ok(dip(deep, 60, 60) < -5 && dip(deep, 60, 60) > -LAND.great - 1.5);
});

test('ground that cuts have gone round is loose; one with a way left is not', () => {
  const cut = (list, x, z, way) => { const c = planTrench(x, z, { way, half: 1.9, r: 0.36, depth: 0.6 }, env); return [dig(list, c), c]; };
  let list = [], c; for (const [x, z, w] of [[30, 29, 0], [30, 31, 0], [29, 30, Math.PI / 2]]) [list, c] = cut(list, x, z, w);
  assert.equal(freed(landOf(list), c, () => true).length, 0, 'it still hangs by one side');
  [list, c] = cut(list, 31, 30, Math.PI / 2); const [p, ...more] = freed(landOf(list), c, () => true);
  assert.ok(p && !more.length); assert.ok(Math.hypot(p.x - 30, p.z - 30) < 0.4 && p.depth >= 0.2);
  assert.equal(freed(landOf(list), c, x => x < 29.8).length, 0, 'not where nothing may be taken');
  const after = dig(list, p); assert.ok(dip(after, 30, 30) < -0.18); assert.ok(dipOf(p, 30, 30) < 0 && dipOf(p, 33, 33) === 0);
  const b = block(p, landOf(list), picture, grassy); assert.ok(b.half[1] > 0.1 && b.half[0] > 0.3); for (const v of b.geometry.attributes.position.array) assert.ok(Number.isFinite(v));
});

test('a blade takes slices off the ground: closed bodies with turf on them, bare ones where it was cut before', () => {
  const c = planTrench(30, 30, { way: 0.4, half: 1.4, r: 0.45, lean: 0.6 }, env), list = dig([], c), first = sods(c, FLAT, landOf(list), picture, () => true, grassy);
  assert.ok(first.length >= 2); let size = 0;
  for (const f of first) {
    assert.ok(f.u > 0 && f.u < 1 && Math.abs(f.side) === 1); size = Math.max(size, ...f.half);
    // (its faces look outward: the volume they enclose is more than nothing)
    const p = f.geometry.attributes.position.array; let v = 0; for (let i = 0; i < 90; i += 9) v += new THREE.Vector3(p[i], p[i + 1], p[i + 2]).dot(new THREE.Vector3(p[i + 3], p[i + 4], p[i + 5]).cross(new THREE.Vector3(p[i + 6], p[i + 7], p[i + 8]))) / 6;
    assert.ok(v > 0.003, String(v));
  }
  assert.ok(size > 0.2); assert.equal(sods(c, FLAT, landOf(list), picture, () => false, grassy).length, 0);
  const d = planTrench(30, 30, { way: 0.4, half: 1.4, r: 0.5 }, env), again = sods(d, landOf(list), landOf(dig(list, d)), picture, () => true, grassy); assert.ok(again.some(f => f.rgb[1] < f.rgb[0]), 'no turf on what lay under it');
});

test('a blade leans away from whoever deals a stroke across, and not at all straight on', () => {
  const s = { x: 0, z: 0, dx: 0, dz: -1, turn: 1, k: 1, len: 9 };
  const [o] = tears('slash', s), n = [-Math.sin(o.way), Math.cos(o.way)]; assert.ok((n[0] * s.dx + n[1] * s.dz) * o.lean > 0.05); assert.ok(Math.abs(tears('cleave', s)[0].lean) < 0.01);
});

test('only the earth about a blow is made anew; the drawing for the shaders opens with the blade', () => {
  const cache = new Map(), tone = () => [90, 80, 60]; let list = dig([], planCrater(10, 10, 1, env)); whole(earthTiles(landOf(list), tone, null, cache));
  const one = [...cache.values()][0]; list = dig(list, planCrater(60, 60, 1, env)); const made = whole(earthTiles(landOf(list), tone, null, cache));
  assert.equal([...cache.values()][0], one); assert.ok(made.length && made.every(([x]) => x > 30));
  const c = planTrench(30, 30, { way: 0, half: 2, r: 0.5 }, env), was = landOf(list); list = dig(list, c);
  const at = x => { const { data, width } = DUG.dugMap.value.image; return THREE.DataUtils.fromHalfFloat(data[(Math.round(30 / STEP) * width + Math.round(x / STEP)) * 4]); };
  c.open = 0.5; showLand(landOf(list), { w: 60, h: 60, opening: [{ c, was }] }); assert.ok(at(29) < -0.1); assert.equal(at(31), 0);
  c.open = 1; showLand(landOf(list), { w: 60, h: 60 }); assert.ok(at(31) < -0.1); assert.equal(DUG.dugOn.value, 1);
  showLand(landOf([planCrater(10, 10, 1, env)]), { w: 60, h: 60 }); assert.equal(at(31), 0); showLand(FLAT); assert.equal(DUG.dugOn.value, 0); assert.ok(PIT.max > 100);
});

test('a held blade cuts the ground it reaches, again and again, and none it does not reach', t => {
  const old = { ...G }; t.after(() => { showLand(FLAT); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); });
  const flat = () => true, mesh = { isSolid: () => false, isPit: () => false, isSlope: () => false, isStackCell: () => false, lyingCells: [], floorAt: () => 0, solidTopAt: () => -Infinity };
  const map = { grid: { w: 30, h: 30, anyPassable: flat, tile: (x, y, z) => (z ? 0 : 2816), inRange: flat, isPassable: flat }, eventList: [], validW: (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30, wrapX: x => x, wrapY: y => y, tilesAt: () => undefined, loopX: false, loopY: false };
  Object.assign(G, { map, settings: { breakWalls: true }, coop: null, terrain: null, arena: null, sandbox: null, scenery: null, input: null, view: { mesh, analysis: { exits: [] } }, seAt: () => ({}), audio: { playSe() {} }, player: null, state: { sw: () => false } });
  const b = G.breach = new Breach({ root: new THREE.Group(), enemies: [], spawnGlow() {} }, { palette: () => [[120, 110, 100]] }); b.crack = () => {}; G.floorAt = (x, y) => b.floorAt(x, y) ?? 0; G.solidTopAt = () => -Infinity;
  const head = { x: 15, y: 1.6, z: 15 }, blade = dy => ({ x: 15, y: 1.6 + 1.3 * dy, z: 15 - 1.3 * Math.sqrt(1 - dy * dy), n: [0.6, 0.4, -0.69], d: [0, 0, -1] });
  assert.equal(b.furrow(blade(-0.1), head, 1), false, 'level'); assert.equal(b.furrow(blade(-0.6), head, 0.2), false, 'too short');
  const low = () => { let m = 0; for (let z = 11; z < 15; z += 0.1) m = Math.min(m, dip(b.craters, 15, z)); return m; }; let was = 0;
  for (let i = 0; i < 3; i++) { assert.equal(b.furrow(blade(-0.75), head, 1), true); b.works.finish(); assert.ok(low() < was - 0.05); was = low(); }
  b.undo(-Infinity, []); assert.equal(low(), 0); assert.equal(DUG.dugOn.value, 0);
});

test('a slab leaves a hole of its own shape and depth, whose sides one can walk up, and is taken only where it may be', () => {
  const p = planSlab(30, 30, 1.6, 0, () => true, 5.3), list = dig([], p), was = FLAT;
  assert.ok(p.points.size > 60 && p.r <= 1.6 + STEP + 1e-9); assert.ok(dip(list, 30, 30) < -0.8 && dip(list, 30, 30) >= -p.depth * 1.2);
  for (let a = 0; a < 6.28; a += 0.2) assert.equal(dip(list, 30 + 3.4 * Math.cos(a), 30 + 3.4 * Math.sin(a)), 0, 'nothing beyond it');
  for (let x = 26; x < 34; x += 0.1) assert.ok(Math.abs(dip(list, x + 0.1, 30) - dip(list, x, 30)) < 0.1 * LAND.slope * 1.45);
  const f = block(p, was, picture, grassy); assert.ok(f.half[0] > 0.8 && f.half[1] > 0.3 && f.geometry.getAttribute('position').count > 100);
  assert.equal(planSlab(30, 30, 1.6, 0, x => x < 30, 5.3), null, 'half of it stands under something');
  assert.ok(new Set([1.2, 2.2, 3.2, 4.2].map(q => planSlab(30, 30, 1.6, 0, () => true, q).points.size)).size > 2, 'no two alike');
});

test('a hole is no scooped bowl: its edge is broken, its bottom rough, a great one goes down by ledges', () => {
  const c = planCrater(40, 40, 3, env), rim = []; for (let a = 0; a < 6.28; a += 0.1) { let d = 0; while (dipOf(c, 40 + Math.cos(a) * d, 40 + Math.sin(a) * d) < -0.05) d += 0.02; rim.push(d); }
  assert.ok(Math.max(...rim) - Math.min(...rim) > 0.25 && Math.max(...rim) <= c.r + 0.05);
  const big = planCrater(60, 60, GREAT.most, { ...env, great: true, beside: () => 'keep' }); let flat = 0, steep = 0;
  for (let d = 1.5; d < big.r * 0.8; d += 0.1) { const g = Math.abs(dipOf(big, 60 + d + 0.1, 60) - dipOf(big, 60 + d, 60)) / 0.1; if (g < 0.35) flat++; if (g > 0.9) steep++; }
  assert.ok(flat > 12 && steep > 4, `${flat} ${steep}`);
  for (let a = 0; a < 6.28; a += 0.3) assert.ok(Math.abs(dipOf(big, 60 + 0.2 * Math.cos(a), 60 + 0.2 * Math.sin(a)) - dipOf(big, 60, 60)) < 0.2, 'no star at its middle');
});

test('no plate of a great blast is as large as a house, and there are never too many', () => {
  const list = plates(50, 50, 4, 14, picture, () => true, grassy, { seed: 3, most: 28 });
  assert.ok(list.length > 12 && list.length <= 28); for (const p of list) assert.ok(Math.hypot(p.half[0], p.half[2]) < 2.6);
});

test('what lies on the ground is drawn down into the holes: the shaders know how deep they are', () => {
  let list = []; for (let i = 0; i < 5; i++) list = dig(list, planCrater(60, 60, GREAT.most, { ...env, great: true, beside: () => 'keep' }));
  showLand(landOf(list), { w: 100, h: 100 }); const { image } = DUG.dugMap.value, o = (Math.round(60 / STEP) * image.width + Math.round(60 / STEP)) * 4;
  assert.ok(Math.abs(THREE.DataUtils.fromHalfFloat(image.data[o]) - dip(list, 60, 60)) < 0.02); showLand(FLAT);
  const m = lying(paint(PLAIN, 'varying vec2 at; void main() { float v = 1.0, k = 1.0; vec3 c = vec3(1.0); OUT; }', {}));
  assert.ok(m.vertexShader.includes('dugThere(') && m.uniforms.dugMap === DUG.dugMap && !m.vertexShader.includes(PLAIN));
});
