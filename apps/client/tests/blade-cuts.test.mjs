// A blade breaks what stands in its way along its own line: which way each skill goes, and what is left on both sides of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { HALL, world } from './helpers/spell-world.mjs';
import { inPlane, level, planes, rollOf, tears } from '../src/world/great-forms.js';
import { halve, meets } from '../src/world/halve.js';
import { BITE, bite, planBite } from '../src/world/bites.js';
import { MEADOW, drawn } from '../src/world/meadow.js';
import { blocksOf } from '../src/world/debris.js';
import { deskWay } from '../src/combat/deskswing.js';

const at = (o = {}) => ({ x: 0, z: 0, dx: 0, dz: -1, turn: 1, k: 1, len: 9, ...o });
const size = g => { g.computeBoundingBox(); return g.boundingBox; };
// the volume a closed surface holds: wrong at once if a side is missing or turned
const volume = g => { const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); v += a.dot(b.cross(c)) / 6; } return v; };

test('the skills do not all swing the same way, and one skill always swings as it did', () => {
  for (const form of ['slash', 'cleave', 'claw', 'cut']) {
    const ways = new Set(Array.from({ length: 40 }, (_, i) => rollOf(form, 200 + i)));
    assert.ok(ways.size >= 4, `${form}: ${[...ways]}`); assert.equal(rollOf(form, 217), rollOf(form, 217));
  }
  assert.ok(rollOf('slash', 76) < 0 && rollOf('slash', 101) > 0, 'one falls, the other rises');
  assert.ok(level({ roll: rollOf('cut', 103) }) && !level({ roll: rollOf('cut', 84) }));
  const lead = [0, 3].map(n => planes('combo', at({ lead: n }), 3).map(o => o.roll)); assert.notDeepEqual(lead[0], lead[1]);
});

test('what a blade breaks lies along its line: upright, level or slanted', () => {
  const [up] = planes('cut', at({ roll: Math.PI / 2 }), 1, 0, 0), [flat] = planes('cut', at({ roll: 0.05 }), 1, 0, 1.4), [fall] = planes('slash', at({ roll: -0.6 }), 1, 0, 1.2);
  assert.ok(inPlane(up, 0, 4, -5) && !inPlane(up, 1.5, 1.4, -5)); assert.ok(inPlane(flat, 1.2, 1.4, -5) && !inPlane(flat, 0, 4, -5));
  assert.ok(inPlane(fall, 0, 1.2, -0.5)); assert.notEqual(inPlane(fall, 1, 1.2 + Math.tan(0.6), -0.5), inPlane(fall, 1, 1.2 - Math.tan(0.6), -0.5), 'one side high, the other low');
  assert.equal(tears('cut', at({ roll: 0.05 })).length, 0, 'a level one leaves the ground whole'); assert.equal(tears('cut', at({ roll: Math.PI / 2 })).length, 1);
  for (const f of ['rush', 'thrust', 'sweep', 'combo']) assert.ok(tears(f, at({ roll: rollOf(f, 300) })).length, `${f} has no slant and opens the ground`);
});

test('a blow into the open goes as high as one aims', t => {
  const w = world(t, HALL), head = new THREE.Vector3(6, 1.6, 9), aim = dy => { w.combat.readyAim = () => ({ origin: head, dir: new THREE.Vector3(1, dy, 0).normalize(), point: new THREE.Vector3(9, 0, 9) }); return w.great.aimed({ floor: 0 }, head, 2); };
  assert.ok(Math.abs(aim(0) - 1.6) < 1e-6); assert.ok(aim(0.6) > 2.7 && aim(-0.4) < 0.9); assert.ok(aim(-9) >= 0.35 && aim(9) <= 3.6);
});

test('a body cut in two gives two closed ones that are the whole together', () => {
  const box = new THREE.BoxGeometry(1, 2, 1); box.setAttribute('color', new THREE.BufferAttribute(new Float32Array(72).fill(0.5), 3)); box.clearGroups();
  for (const n of [new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.5, 0.8, 0.1).normalize(), new THREE.Vector3(1, 0, 0)]) {
    const [a, b] = halve(box, new THREE.Vector3(0.1, 0.2, 0), n, new THREE.Color(1, 0.5, 0));
    assert.ok(Math.abs(volume(a) + volume(b) - 2) < 1e-4 && volume(a) > 0.2 && volume(b) > 0.2, `${volume(a)} + ${volume(b)}`);
  }
  const [top, foot] = halve(box, new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(0, 1, 0), new THREE.Color());
  assert.ok(Math.abs(size(top).min.y - 0.25) < 1e-5 && Math.abs(size(foot).max.y - 0.25) < 1e-5);
  assert.deepEqual(halve(box, new THREE.Vector3(0, 9, 0), new THREE.Vector3(0, 1, 0)).map(Boolean), [false, true], 'missed: whole');
});

test('a barrel, whose lids only touch its wall, is closed all the same', () => {
  const [side, lid] = [new THREE.CylinderGeometry(0.4, 0.4, 1, 12, 1, true).toNonIndexed(), new THREE.CircleGeometry(0.39, 12).rotateX(-Math.PI / 2).translate(0, 0.5, 0).toNonIndexed()], g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.Float32BufferAttribute([...side.attributes[k].array, ...lid.attributes[k].array], 3));
  const open = halve(g, new THREE.Vector3(), new THREE.Vector3(1, 0, 0)), shut = halve(g, new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Color());
  assert.ok(shut[0].attributes.position.count > open[0].attributes.position.count);
  // (nor has it an underside: the wound is whole down there as well)
  const p = shut[0].attributes.position, no = shut[0].attributes.normal; let area = 0;
  for (let i = 0; i < p.count; i += 3) if (no.getX(i) < -0.999) { const [a, b, c] = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(p, i + k)); if (Math.max(Math.abs(a.x), Math.abs(b.x), Math.abs(c.x)) < 1e-4) area += b.sub(a).cross(c.sub(a)).length() / 2; }
  assert.ok(Math.abs(area - 0.8) < 0.02, `${area} m2 of 0.8`);
});

test('a blade meets a trunk where it passes, a low thing all the same, and not what is beside it', () => {
  const [o] = planes('slash', at({ roll: -0.05 }), 1, 0, 1.3), trunk = { x: 0.2, z: -0.8, r: 0.2, y: 0, h: 5 };
  const hit = meets(o, trunk); assert.ok(!hit.steep && Math.abs(hit.p.y - 1.3) < 0.15);
  assert.ok(meets(o, { ...trunk, h: 0.6 }).p.y < 0.6); assert.equal(meets(o, { ...trunk, x: 4 }), null); assert.equal(meets(o, { ...trunk, z: -6 }), null);
  const [up] = planes('cut', at({ roll: Math.PI / 2 }), 1, 0, 0); assert.ok(meets(up, trunk, { thin: 1 }).steep); assert.equal(meets(up, { ...trunk, x: 1.5 }, { thin: 1 }), null);
});

test('a groove in a wall keeps the way of the blade, and crossing ones stay two', () => {
  const face = { x: 0, z: 0, nx: 0, nz: 1, lo: -6, hi: 6, floor: 0, top: 5 }, cut = turn => planBite({ x: 0, y: 2, z: 0 }, 1.2, face, { turn, thin: 0.15, r: 1.2 });
  assert.ok(cut(0.4).thin < 0.3 && cut(0.4).turn === 0.4 && cut(0.4).r > 1);
  let list = bite([], cut(0.4), face); list = bite(list, cut(0.4), face); assert.equal(list.length, 1);
  list = bite(list, cut(-1), face); assert.equal(list.length, 2); assert.ok(list.every(b => b.r <= BITE.long));
});

test('the cuts of a held weapon go different ways, and a thrust is none', () => {
  assert.equal(deskWay('thrust'), null); const ways = [0, 1, 2, 3].map(deskWay);
  assert.ok(ways.every(w => Math.abs(w.s.length() - 1) < 0.2)); assert.ok(ways.some(w => w.s.y < -0.4) && ways.some(w => Math.abs(w.s.y) < 0.3));
});

test('pieces have the colours of the thing, not of its black outline', () => {
  const px = new Uint8ClampedArray(16 * 16 * 4); for (let i = 0; i < 256; i++) { const edge = i % 16 < 4; px.set(edge ? [4, 3, 5, 255] : [170, 110, 60, 255], i * 4); }
  const all = blocksOf(px, 16, 16, 4); assert.equal(all.length, 16); assert.ok(all.every(b => b.r > 150));
});

test('grass is left out only where it can no longer be seen', () => {
  assert.equal(drawn(100, 0), 100); assert.equal(drawn(100, MEADOW.far * (1 - MEADOW.thin)), 100); assert.equal(drawn(100, MEADOW.far), 0); assert.equal(drawn(100, 99), 0);
  // (tuft i of 100 is gone, by the shader, at far * (1 - thin * i / 100))
  for (let d = 0; d < MEADOW.far; d += 0.5) for (let i = drawn(100, d); i < 100; i++) assert.ok(d >= MEADOW.far * (1 - MEADOW.thin * i / 100) - 1e-9);
});

test('the shaders are prepared once a map, never in a fight, and strike nobody', t => {
  const w = world(t, HALL), foe = w.enemy(8, 6); let made = 0; G.view = { mesh: {} }; G.three = { camera: {}, scene: {}, renderer: {} }; G.shaders = { ahead: () => { made++; } }; t.after(() => { delete G.shaders; });
  Object.defineProperty(w.combat, 'inCombat', { value: true, configurable: true, writable: true }); for (let i = 0; i < 400; i++) w.great.prepare(); assert.equal(made, 0);
  w.combat.inCombat = false; for (let i = 0; i < 600; i++) w.great.prepare(); assert.ok(made > 35, String(made)); assert.equal(w.great.toMake.length, 0);
  const once = made; for (let i = 0; i < 300; i++) w.great.prepare(); assert.equal(made, once); assert.equal(foe.b.hp, foe.b.mhp); assert.equal(w.great.live.length, 0);
});
