import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { SpellArt, adorn, glyphPlan, signature, signatureKey, FLIGHTS } from '../src/combat/spellart.js';

function setting(t, settings) {
  const old = G.settings, doc = Object.getOwnPropertyDescriptor(globalThis, 'document');
  G.settings = { fxBrightness: 0.5, ...settings };
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) } });
  t.after(() => { G.settings = old; if (doc) Object.defineProperty(globalThis, 'document', doc); else delete globalThis.document; });
}
const skill = (id, extra = {}) => ({ id, mp_cost: 10, ...extra });

test('no two skills share a look, and a skill always has the same one', () => {
  const seen = new Set();
  for (let id = 1; id < 1200; id++) seen.add(signatureKey(signature(skill(id))));
  assert.equal(seen.size, 1199);
  assert.deepEqual(signature(skill(132), 'fire'), signature(skill(132), 'fire'));
});

test('each has a circle of its own', () => {
  const seen = new Set();
  for (let id = 1; id < 1200; id++) {
    const p = glyphPlan(id, signature(skill(id)).arms);
    for (const l of p.lines) for (const v of l) assert.ok(Math.abs(v) <= 1);
    seen.add(JSON.stringify(p));
  }
  assert.equal(seen.size, 1199);
});

test('the colours stay the element\'s', () => {
  const hue = c => c.getHSL({}).h;
  for (let id = 1; id < 400; id++) {
    const f = hue(signature(skill(id), 'fire').a), w = hue(signature(skill(id), 'water').a);
    assert.ok(f < 0.12 || f > 0.95, `fire ${id}: ${f}`);
    assert.ok(w > 0.5 && w < 0.66, `water ${id}: ${w}`);
  }
});

test('a shot carries its lights along its way and gives them back; guns and blades stay plain', t => {
  setting(t, {});
  const look = new THREE.Group();
  let moved = 0, gone = 0;
  look.userData = { animate: () => moved++, dispose: () => gone++ };
  adorn(look, skill(14), 'soul');
  assert.equal(look.children.length, 1);
  const m = look.children[0];
  look.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 1);
  look.updateMatrixWorld(true);
  look.userData.animate(0.1, { vel: new THREE.Vector3(3, 0, 0) });
  const way = new THREE.Vector3(0, 0, -1).applyQuaternion(m.getWorldQuaternion(new THREE.Quaternion()));
  assert.ok(way.distanceTo(new THREE.Vector3(1, 0, 0)) < 1e-6);
  assert.ok(m.material.uniforms.age.value > 0 && m.material.uniforms.how.value < FLIGHTS.length);
  let freed = 0;
  m.material.addEventListener('dispose', () => freed++);
  look.userData.dispose();
  assert.deepEqual([moved, gone, freed], [1, 1, 1]);
  for (const style of ['bullet', 'knife', null]) { const g = new THREE.Group(); g.userData = {}; adorn(g, skill(14), style); assert.equal(g.children.length, 0); }
  G.settings.spellArt = false;
  const off = new THREE.Group(); off.userData = {};
  assert.equal(adorn(off, skill(14), 'fire').children.length, 0);
});

test('a burst ends by itself, never too many at once, and frees what it drew', t => {
  setting(t, {});
  const root = new THREE.Group(), art = new SpellArt(root);
  art.burst(skill(25), 'soul', new THREE.Vector3(1, 0.2, 1), 2.5, { floor: 0 });
  assert.equal(root.children.length, 1);
  assert.equal(root.children[0].children.length, 2);       // (the lights, the circle on the floor)
  let freed = 0;
  root.children[0].traverse(o => o.isMesh && o.material.addEventListener('dispose', () => freed++));
  for (let i = 0; i < 20; i++) art.update(0.1);
  assert.equal(root.children.length, 0);
  assert.equal(freed, 2);
  for (let i = 1; i < 60; i++) art.cast(skill(i), 'fire', new THREE.Vector3(), new THREE.Vector3(0, 0, -1));
  assert.equal(root.children.length, 20);
  art.clear();
  assert.equal(root.children.length, 0);
  G.settings.spellArt = false;
  art.burst(skill(25), 'soul', new THREE.Vector3(), 2);
  assert.equal(root.children.length, 0);
});
