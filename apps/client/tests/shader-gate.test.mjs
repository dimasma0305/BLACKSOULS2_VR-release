import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ShaderGate } from '../src/core/shader-gate.js';
import { smooth } from '../src/world/normals.js';
import { halve } from '../src/world/halve.js';
import { fracture, fracturing } from '../src/world/chunks.js';
import { Stones } from '../src/world/stones.js';

// a renderer that makes a program for each kind of material, done when `ready` says so
function world({ shadows = false } = {}) {
  const props = new WeakMap(), asked = [], w = { ready: true, time: 0, asked };
  const get = o => { if (!props.has(o)) props.set(o, {}); return props.get(o); };
  const made = new Map();
  w.renderer = {
    shadowMap: { enabled: shadows }, properties: { get }, target: null, getRenderTarget() { return this.target; }, setRenderTarget(t) { this.target = t; },
    compile(from, camera, scene) {
      from.traverse(o => {
        if (!o.material) return;
        asked.push({ o, m: o.material, fog: scene.fog, into: this.target });
        const k = o.material.type + o.material.uuid; if (!made.has(k)) made.set(k, { taken: 0, isReady: () => w.ready, getUniforms() { this.taken++; w.time += 3; }, getAttributes() {} });
        get(o.material).programs = new Map([[k, made.get(k)]]);
      });
    },
  };
  w.gate = new ShaderGate(w.renderer, { most: 4, now: () => w.time });
  w.scene = new THREE.Scene(); w.camera = new THREE.PerspectiveCamera();
  w.look = o => w.gate.look(w.scene, w.camera, o);
  w.mesh = (m = new THREE.MeshBasicMaterial()) => { const o = new THREE.Mesh(new THREE.BoxGeometry(), m); w.scene.add(o); return o; };
  return w;
}

test('what is new is left out of the picture until its shaders are there, and never again', () => {
  const w = world(), a = w.mesh(); w.ready = false;
  w.look(); assert.equal(a.layers.mask, 0); assert.ok(!w.gate.idle);
  w.look(); assert.equal(w.asked.length, 1, 'asked for once');
  w.ready = true; w.look(); assert.equal(a.layers.mask, 1); assert.ok(w.gate.idle);
  w.ready = false; w.look(); assert.equal(a.layers.mask, 1, 'seen once');
  const b = w.mesh(a.material); w.look(); assert.equal(b.layers.mask, 1, 'its shaders are there already');
});
test('a copy of something that waits is seen once it can be, and what is thrown away holds up nobody', () => {
  const w = world(), a = w.mesh(); w.ready = false; w.look();
  const copy = a.clone(); assert.equal(copy.layers.mask, 0); w.scene.add(copy);
  w.ready = true; w.look(); assert.deepEqual([a.layers.mask, copy.layers.mask], [1, 1]);
  const c = w.mesh(); w.ready = false; w.look(); w.renderer.properties.get(c.material).programs = undefined; w.look();
  assert.equal(c.layers.mask, 1); assert.ok(w.gate.idle);
});
test('hidden things are not asked for until they are shown', () => {
  const w = world(), a = w.mesh(); a.visible = false;
  w.look(); assert.equal(w.asked.length, 0); a.visible = true; w.look(); assert.equal(w.asked.length, 1);
});
test('only a few are taken over in one frame, all of them behind the black screen', () => {
  const w = world(), l = Array.from({ length: 6 }, () => w.mesh());
  w.look(); const seen = () => l.filter(o => o.layers.mask === 1).length;
  assert.ok(seen() > 0 && seen() < 6, `${seen()}`); const first = seen(); w.look(); assert.ok(seen() > first);
  w.look({ unhurried: true }); assert.equal(seen(), 6);
});
test('samples are made ahead without being in the world', () => {
  const w = world(), s = new THREE.Group(); s.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())); w.ready = false;
  w.gate.ahead(s, w.scene, w.camera); assert.ok(!w.gate.idle); w.look(); assert.ok(!w.gate.idle);
  w.ready = true; w.look(); assert.ok(w.gate.idle);
});
test('the shaders of shadows are waited for too: one of each kind, into a picture and without fog', () => {
  const w = world({ shadows: true }); w.scene.fog = new THREE.Fog(0, 1, 9);
  const a = w.mesh(), b = w.mesh(), c = w.mesh(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), own = w.mesh(), plain = w.mesh();
  for (const o of [a, b, c, own]) o.castShadow = true;
  own.customDepthMaterial = new THREE.MeshDepthMaterial();
  w.look(); const d = w.asked.filter(q => q.m.type === 'MeshDepthMaterial');
  assert.equal(d.length, 3, 'a and b share theirs'); assert.ok(d.some(q => q.m === own.customDepthMaterial)); assert.ok(!d.some(q => Object.getPrototypeOf(q.o) === plain));
  for (const q of d) { assert.equal(q.fog, null); assert.ok(q.into); }
  assert.equal(d[0].m.side, THREE.BackSide, 'turned as three turns it'); assert.equal(w.renderer.target, null, 'put back');
  assert.ok(w.scene.fog);
});

test('the ways a surface looks are those three finds', () => {
  for (const g of [new THREE.SphereGeometry(1, 12, 8), new THREE.TorusGeometry(1, 0.3, 6, 9).toNonIndexed()]) {
    const mine = smooth(g.clone()).getAttribute('normal').array, theirs = g.clone(); theirs.computeVertexNormals(); const t = theirs.getAttribute('normal').array;
    for (let i = 0; i < t.length; i++) assert.ok(Math.abs(mine[i] - t[i]) < 1e-4);
  }
});
test('a body with an index is parted as one without', () => {
  const g = new THREE.SphereGeometry(1, 14, 9), p = new THREE.Vector3(0.1, 0.2, 0), n = new THREE.Vector3(1, 1, 0).normalize(), a = halve(g, p, n, new THREE.Color(1, 0, 0)), b = halve(g.toNonIndexed(), p, n, new THREE.Color(1, 0, 0));
  for (const i of [0, 1]) { assert.equal(a[i].attributes.position.count, b[i].attributes.position.count); assert.deepEqual(Object.keys(a[i].attributes).sort(), Object.keys(b[i].attributes).sort()); }
  for (const [i, s] of [[0, 1], [1, -1]]) { const q = a[i].attributes.position; for (let k = 0; k < q.count; k++) assert.ok(((q.getX(k) - p.x) * n.x + (q.getY(k) - p.y) * n.y) * s > -1e-5); }
});
test('a thing broken a little at a time breaks as it would at once', () => {
  const rnd = () => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; }, g = new THREE.SphereGeometry(1, 30, 20);
  const once = fracture(g, 9, { rand: rnd() }), work = fracturing(g, 9, { rand: rnd() }); let steps = 0, r; do { r = work.next(); steps++; } while (!r.done);
  assert.ok(steps > 6, `${steps} steps`); assert.deepEqual(r.value.map(o => o.geometry.attributes.position.count), once.map(o => o.geometry.attributes.position.count));
});
test('a building that lost its foot comes down, and its neighbour stands', () => {
  const f = new Stones(); f.build('tower', 0, 0); f.build('tower', 12, 0); f.time = 1;
  const mine = f.own[0], low = mine.filter(s => s.k === 0); for (const s of low) s.gone = 1;
  const fell = f.settle(new Set([0, 1]));
  assert.equal(fell.length, mine.filter(s => !s.lost).length - low.length); assert.ok(fell.every(s => s.b === 0)); assert.equal(f.settle(new Set([0, 1])).length, 0);
});
