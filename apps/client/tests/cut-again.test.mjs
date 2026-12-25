// What a blade has parted can be parted again: halves that lie about, felled trunks, pieces of a building, rubble.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { parting, halve } from '../src/world/halve.js';
import { Chunks, centred } from '../src/world/chunks.js';
import { Debris } from '../src/world/debris.js';
import { Slab, Slabs } from '../src/world/slabs.js';
import { Breakables } from '../src/combat/breakables.js';
import { Solids, loadPhysics } from '../src/world/physics.js';
await loadPhysics();

const flat = { x: 0, y: 1.1, z: 0, u: [1, 0, 0], n: [0, 1, 0], d: [0, 0, -1], half: 1.8, from: -1.8, to: 1.1, gap: 0.27 }, upright = { ...flat, u: [0, 1, 0], n: [1, 0, 0] };
const lying = (half, x = 0, y = half[1], z = -0.6) => ({ p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion(), half });
const reach = (c, n) => c.half.reduce((s, h, i) => s + h * Math.abs(n.getComponent(i)), 0);

test('a loose piece is cut along the blade where that passes through it', () => {
  const c = lying([0.8, 0.2, 0.2], 0.3), m = parting(upright, c);
  assert.ok(Math.abs(m.n.x) > 0.99 && Math.abs(m.p.x) < 1e-6, 'at the line itself, not at the middle of the piece');
  assert.equal(parting(upright, lying([0.8, 0.2, 0.2], 2)), null, 'beside it'); assert.equal(parting(upright, lying([0.3, 0.2, 0.2], 0, 0.2, -4)), null, 'too far off');
  const end = parting(upright, lying([0.8, 0.2, 0.2], 0.7)); assert.ok(end.p.x > 0.15, 'never a mere shaving');
});

test('a level stroke cuts what lies on the ground across, not into two sheets', () => {
  for (const half of [[0.7, 0.05, 0.3], [0.2, 0.05, 0.8], [0.3, 0.3, 0.3], [1.5, 0.15, 0.15]]) {
    const c = lying(half), m = parting(flat, c); assert.ok(m, `${half}`);
    assert.ok(reach(c, m.n) >= Math.max(...half) * 0.29, `${half}: ${m.n.toArray()}`); assert.ok(Math.abs(m.p.clone().sub(c.p).dot(m.n)) < reach(c, m.n) * 0.63);
  }
  assert.equal(parting({ ...flat, y: 3.4 }, lying([0.3, 0.3, 0.3])), null, 'one that goes by high above');
  const round = { ...flat, half: 3, from: -3, to: 3, round: true }; for (const [x, z] of [[2, 0], [-2, 1], [0, 2]]) assert.ok(parting(round, lying([0.4, 0.1, 0.4], x, 0.1, z)));
});

// the cutting of breakables.js alone, on real bodies
function bench() {
  const root = new THREE.Group(), b = Object.create(Breakables.prototype), bits = [];
  Object.assign(b, { combat: { root }, time: 1, logs: [], debris: null, sound() {}, spray() {} });
  b.chunks = new Chunks(root, { most: 80, broke: c => bits.push(c) });
  const add = (w, h, d, at) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(0.6), 3)); const c = b.chunks.add(centred(g), at, { v: new THREE.Vector3(), w: new THREE.Vector3(), tough: 13, kind: 'splinter' }); c.age = 1; c.rest = true; return c; };
  const settle = () => { for (let i = 0; i < 240; i++) b.chunks.update(1 / 60, () => 0, () => -Infinity); b.time += 1; };
  return { b, bits, add, settle };
}

test('a half is cut again and again, down to bits, and nothing of it is lost on the way', () => {
  const { b, bits, add, settle } = bench(); add(1.6, 0.5, 0.5, new THREE.Vector3(0, 0.25, -0.6));
  const seen = [];
  for (let n = 0; n < 30 && b.chunks.all.length; n++) {
    const c = b.chunks.all.reduce((x, y) => ((n < 10 ? y.r > x.r : y.r < x.r) ? y : x)), before = b.chunks.all.length, o = { ...(n % 2 ? flat : upright), x: c.p.x, z: c.p.z + 0.5, y: n % 2 ? 1.1 : 0.5 };
    if (n % 2) o.n = [0, 1, 0];
    assert.ok(b.slice(c, o), `cut ${n}`); seen.push(b.chunks.all.length - before); settle();
  }
  assert.ok(seen.filter(k => k === 1).length >= 8, `parted ${seen}`); assert.ok(bits.length, 'the smallest go to bits');
});

test('a swing cuts the loose pieces it reaches instead of smashing them, and the same swing does not cut its own halves', () => {
  const { b, bits, add } = bench(); G.sandbox = null; add(1.2, 0.4, 0.4, new THREE.Vector3(0, 0.2, -0.8)); add(1.2, 0.4, 0.4, new THREE.Vector3(6, 0.2, -0.8));
  const near = c => Math.hypot(c.x, c.z) - c.r < 1.6;
  assert.equal(b.swathe(near, upright), 1); assert.equal(b.chunks.all.length, 3); assert.equal(bits.length, 0);
  assert.equal(b.swathe(near, upright), 0, 'too fresh'); for (const c of b.chunks.all) c.age = 1; b.time += 1;
  assert.ok(b.swathe(near, flat) >= 1); assert.ok(b.chunks.all.length >= 4);
});

test('a long piece is cut where it was struck, wherever its middle lies', () => {
  const { b, add } = bench(); G.sandbox = null; add(5, 0.3, 0.3, new THREE.Vector3(2.3, 0.15, -0.8));
  assert.equal(b.swathe(c => Math.hypot(c.x, c.z) - c.r < 1.1, upright), 1);
  const long = b.chunks.all.map(c => Math.max(...c.half) * 2).sort((x, y) => x - y); assert.ok(long[0] < 1.2 && long[1] > 3.8, `${long}`);
});

test('earth keeps the look of earth in the wound', () => {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), [a] = halve(g, new THREE.Vector3(), new THREE.Vector3(1, 0, 0), null, [0.9, 0.5]), [c] = halve(g, new THREE.Vector3(), new THREE.Vector3(1, 0, 0), new THREE.Color(), [0.9, 0.5]);
  const blank = o => { const u = o.attributes.uv; let n = 0; for (let i = 0; i < u.count; i++) if (Math.abs(u.getX(i) - 0.9) < 1e-6 && u.getY(i) === 0.5) n++; return n; }; assert.equal(blank(a), 0); assert.ok(blank(c) >= 9);
});

test('a piece of a building is parted without losing a stone, and may lie there to be parted again', () => {
  const loose = [], gone = [], solids = new Solids({ floorAt: () => 0 }), slabs = new Slabs({ solids, random: () => 0.4, crumbled: s => loose.push(...s), gone: s => gone.push(s) });
  const stones = []; for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) for (let j = 0; j < 2; j++) stones.push({ i, j, k, b: 1, floor: 0, mat: 0 });
  slabs.join(new Slab(stones)); const count = () => new Set([...loose, ...slabs.all.flatMap(s => s.stones)].map(s => `${s.i},${s.j},${s.k}`)).size, run = n => { for (let i = 0; i < n; i++) { slabs.ready(); solids.update(1 / 60); slabs.update(1 / 60); } };
  run(200);
  assert.equal(slabs.all.length, 1, 'it lies as one'); assert.ok(slabs.all[0].asleep);
  for (let n = 0; n < 6; n++) {
    const s = slabs.all.reduce((a, b) => (b.stones.length > a.stones.length ? b : a)), box = slabs.box(s), was = slabs.all.length, m = parting({ ...upright, x: box.p.x, y: 0.5, z: box.p.z + (n % 2 ? 0 : 0.5), n: n % 2 ? [0, 0, 1] : [1, 0, 0], u: [0, 1, 0], d: n % 2 ? [1, 0, 0] : [0, 0, -1] }, box);
    assert.ok(m && slabs.part(s, m.p, m.n), `cut ${n}`); assert.ok(slabs.all.length + loose.length > was); assert.equal(count(), 36);
    run(240);
    assert.equal(count(), 36);
  }
  assert.ok(gone.length >= 6); assert.equal(slabs.part(slabs.all[0], new THREE.Vector3(99, 0, 0), new THREE.Vector3(1, 0, 0)), false);
});

test('rubble in the blade\'s way is halved, down to chips', () => {
  const d = new Debris(new THREE.Group(), 200); d.throwBlock(new THREE.Vector3(0, 0.2, -0.6), new THREE.Vector3(), 0.5, new THREE.Color(1, 0.5, 0.25)); d.throwBlock(new THREE.Vector3(3, 0.2, -0.6), new THREE.Vector3(), 0.5, new THREE.Color());
  const go = () => { for (let i = 0; i < 300; i++) d.update(1 / 60, () => 0, () => -Infinity); }; go();
  const bulk = () => d.blocks.reduce((s, b) => s + (b.x < 1.5 ? b.half[0] * b.half[1] * b.half[2] : 0), 0), was = bulk(), o = { ...upright, x: d.blocks[0].x }; let all = 0;
  assert.equal(d.cleave(o, x => x < 1.5), 1); assert.equal(d.blocks.length, 3); assert.ok(bulk() > was * 0.9 && bulk() <= was); assert.equal(d.cleave(o, () => true), 0, 'not its own halves');
  const col = new THREE.Color(); d.meshes[2].getColorAt(0, col); assert.ok(Math.abs(col.g - 0.5) < 1e-3, 'its own colour');
  // (across its longest side: how a piece is shaped is chance, and none is cut into sheets)
  const long = b => { const a = b.half.indexOf(Math.max(...b.half)) * 3; return [b.ax[a], b.ax[a + 1], b.ax[a + 2]]; };
  for (let n = 0; n < 20; n++) { go(); for (const b of [...d.blocks]) all += d.cleave({ ...upright, x: b.x, y: b.y, z: b.z, n: long(b) }, x => x < 2); }
  assert.ok(all > 2); assert.ok(d.blocks.filter(b => b.x < 1.5).every(b => Number.isFinite(b.x + b.y + b.z)));
});
