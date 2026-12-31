import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { CHEATS, blowOf, cheatSkill, waveOf } from '../src/game/skill-library.js';
import { DestructionStats, LIMITS, blastPlan, destructionOf, skillBurst, surfaceOf, SURFACES } from '../src/game/destruction-library.js';
import { Chunks } from '../src/world/chunks.js';
import { Debris } from '../src/world/debris.js';
import { RewindMotion } from '../src/world/rewind-motion.js';
import { BloodSpray } from '../src/combat/enemy-death.js';
import { FractureCache, copyParts } from '../src/world/fracture-cache.js';
import { packShape, unpackShape } from '../src/world/fragment-buffers.js';
import { fracture } from '../src/world/fracture.js';

const V = (...args) => new THREE.Vector3(...args);
const col = new THREE.Color(0xff6060);
function scene(t) {
  const { combat, floorAt, breach } = G;
  t.after(() => { Object.assign(G, { combat, floorAt, breach }); });
  G.breach = { chaos: { on: true } };
  G.floorAt = () => 0;
  const stats = new DestructionStats();
  stats.begin(V());
  G.combat = { destruction: stats };
  const debris = new Debris(new THREE.Group());
  t.after(() => debris.dispose());
  return { stats, debris };
}

test('all 52 registered spells, menu proxies and damage shares resolve the same frozen rules', t => {
  scene(t);
  assert.equal(CHEATS.length, 52);
  for (const c of CHEATS) {
    const rule = destructionOf(c);
    assert.ok(Object.isFrozen(rule), c.id);
    assert.equal(destructionOf(cheatSkill(c.id)), rule, c.id);
    assert.equal(destructionOf(blowOf(c, c.share)), rule, c.id);
    assert.equal(rule.type, c.blade ? 1 : 2);
    assert.equal(rule.damaging, c.share > 0);
    assert.equal(rule.mode === 'support', !c.share);
    assert.equal(rule.mode === 'cut', !!c.sever);
    const wave = waveOf(c), plans = [1, 30, 99].map(level =>
      blastPlan(c, wave, { level, atk: level * 5, mat: level * 5 }));
    assert.ok(plans[0].scale < plans[1].scale && plans[1].scale <= plans[2].scale);
    for (const p of plans) if (wave) {
      assert.equal(p.front.outer, Math.min(56, wave[0] * p.scale));
      assert.equal(p.front.core, p.front.outer / 2);
      assert.equal(p.front.stone, p.front.outer * 0.75);
    }
  }
});

test('native skills resolve live types, preserve caster and fire each receiver once on damaging bursts only', () => {
  const at = V(), caster = {}, calls = [];
  const m = { breakables: { blast: (...args) => calls.push(args) }, breach: { blast: (...args) => calls.push(args) } };
  const skill = { id: 1, damage: {} };
  for (const hit of [0, 1, 2]) for (let type = 0; type <= 6; type++) {
    skill.hit_type = hit; skill.damage.type = type;
    skillBurst(m, skill, at, 0, 4, 2, caster);
    skillBurst(m, skill, at, 3, 4, 2, caster);
    assert.deepEqual(calls.splice(0), [1,2,5,6].includes(type)
      ? [[at, 3, 4, caster, hit], [at, 3, 2, skill, caster]] : []);
  }
});

test('detail changes only disposable chips and keeps cuttable pieces, recuts and unknown floors interactive', t => {
  const { stats, debris } = scene(t);
  const add = (x, size, keep) => debris.throwBlock(V(x), V(), size, col, 6, 'rock', keep);
  add(8, 0.1); add(25, 0.1); add(26, 0.1); add(100, LIMITS.fragment); add(40, 0.1, true);
  stats.pressure = 1;
  add(9, 0.08); add(9, 0.12);
  G.floorAt = () => NaN;
  add(45, 0.1);
  assert.deepEqual(debris.blocks.map(b => b.simple), [false, true, false, false, true, true]);
  stats.end();
  assert.equal(stats.report().frames, 1);
  assert.equal(stats.report().visual, 2);
  assert.equal(debris.visual.geometry.instanceCount, 2);
  assert.equal(debris.visual.mesh.parent, debris.root);
  assert.equal(debris.blocks.length + stats.visual, 8);
});

test('visual chips rewind without CPU pose tracks, branch before a new impact and stay bounded', t => {
  const { debris } = scene(t);
  const add = () => debris.throwBlock(V(40, 2, 0), V(), 0.1, col);
  add();
  const pool = debris.visual, geo = pool.geometry;
  pool.advance(1); add(); pool.advance(1);
  new RewindMotion().play({ debris, time: 2 }, 0.5);
  assert.equal(pool.clock.value, 0.5);
  add(); pool.advance(0.1);
  assert.equal(geo.attributes.shape.getX(1), 0);
  assert.ok(geo.attributes.shape.getX(2) > 0);
  assert.equal(geo.attributes.launch.getW(2), 0.5);
  assert.equal(debris.blocks.length, 0);
  for (let i = 0; i < LIMITS.graphics; i++) add();
  assert.equal(geo.instanceCount, LIMITS.graphics);
  pool.advance(5); assert.equal(pool.mesh.visible, false);
  pool.seek(4); assert.equal(pool.mesh.visible, true);
  pool.clear(); assert.equal(geo.instanceCount, 0);
});

test('worker shape roundtrip leaves indexed source attached and repeated fractures independent', () => {
  const box = new THREE.BoxGeometry(1, 2, 1, 4, 6, 4);
  const g = unpackShape(structuredClone(packShape(box)));
  assert.deepEqual(g.index.array, box.index.array);
  assert.notEqual(g.index.array.buffer, box.index.array.buffer);
  const parts = fracture(g, 6, { flat: true });
  const copies = copyParts(parts);
  assert.ok(copies.length > 1);
  assert.notEqual(copies[0].geometry.attributes.position.array, parts[0].geometry.attributes.position.array);
  assert.notEqual(copies[0].centre, parts[0].centre);
  assert.equal(new FractureCache().prepare(box, 6, {}, () => {}), false);
});

test('fragment overflow is bounded, protects held pieces and releases retired meshes', () => {
  const chunks = new Chunks(new THREE.Group(), { most: 3 });
  const add = () => chunks.add({ geometry: new THREE.BoxGeometry(), half: [0.1,0.1,0.1] }, V(), { v: V(), w: V() });
  const held = add();
  held.held = true;
  const old = add();
  for (let i = 0; i < 60; i++) add();
  assert.equal(chunks.all.length, 3 + LIMITS.fading);
  assert.equal(old.mesh.parent, null);
  assert.equal(held.mesh.parent, chunks.root);
  assert.ok(!held.sink);
  chunks.clear();
  assert.equal(chunks.fading.size, 0);
  chunks.dispose();
});

test('surface overrides affect debris finish independently of the resistance class', () => {
  for (const name in SURFACES) assert.equal(surfaceOf({ material: name }, 'other'), name);
  assert.equal(surfaceOf({ model: { model: { skin: 'clay' } } }, 'wood'), 'clay');
  assert.equal(surfaceOf({ tree: {} }, 'plant'), 'wood');
  assert.equal(surfaceOf({}, 'other', Array(24).fill([30, 165, 220, 150]).flat()), 'glass');
  assert.equal(surfaceOf({}, 'stone', Array(12).fill([25,25,25,255,235,235,235,255]).flat()), 'metal');
});

test('wall stains release with their wall, and overlapping wet drops form one pool', () => {
  const spray = new BloodSpray(new THREE.Group());
  const send = n => spray.emit(V(1, 1, 1), 1, null, n, new THREE.Quaternion());
  send(1);
  const d = spray.drops[0];
  d.p.set(1.49, 1, 1); d.v.set(1, 0, 0);
  spray.update(0.05, () => 0, () => 2);
  assert.equal(d.wall, 1);
  assert.ok(d.p.x < 1.5);
  spray.update(0.25, () => 0, () => 0);
  assert.equal(spray.mesh.count, 0);
  send(2);
  for (const o of spray.drops) { o.p.set(1, 0.01, 1); o.v.set(0, -1, 0); }
  const r = spray.drops[0].r;
  spray.update(0.05, () => 0);
  assert.equal(spray.mesh.count, 1);
  assert.ok(spray.drops[0].r > r);
  spray.dispose();
});

test('a settled blood pool loses support after excavation, including when the pooled instance is idle', () => {
  const spray = new BloodSpray(new THREE.Group());
  spray.emit(V(1, 1, 1), 1, null, 2, new THREE.Quaternion());
  spray.drops.forEach((drop, i) => { drop.p.set(1 + i, 0.01, 1); drop.v.set(0, -1, 0); });
  spray.update(0.04, () => 0);
  for (let i = 0; i < 12; i++) spray.update(0.02, () => 0);
  assert.equal(spray.mesh.count, 2);
  const crater = x => x < 1.5 ? -1 : 0;
  spray.update(0, crater);
  assert.equal(spray.mesh.count, 2);
  spray.update(0.13, crater);
  assert.equal(spray.mesh.count, 1);
  assert.equal(spray.drops[0].p.x, 2);
  spray.update(0.13, () => 1);
  assert.equal(spray.mesh.count, 0);
  spray.dispose();
});

test('Cleave marks and short movement trails stay inside the blood pool and clear on death or reset', () => {
  const spray = new BloodSpray(new THREE.Group());
  const e = { alive: true, mesh: new THREE.Mesh(), h: 2, x: 0, worldPos: p => p.set(e.x, 0, 1) };
  spray.hit(e, 0.25, null, [{ n: [0,1,0], u: [1,0,0], x: 0, y: 1, z: 1 }]);
  const n = spray.mesh.count;
  e.x = 0.75;
  spray.update(0, () => 0);
  assert.equal(spray.mesh.count, n);
  spray.update(0.15, () => 0);
  assert.equal(spray.mesh.count, n + 1);
  assert.equal(spray.drops[0].p.x, 0.75);
  e.alive = false;
  spray.update(0.01, () => 0);
  assert.equal(spray.trails.size, 0);
  assert.equal(spray.drops.some(d => d.wound), false);
  spray.clear();
  assert.equal(spray.mesh.count, 0);
  spray.dispose();
});

test('under pressure droplets keep wound and stain simulation while fine spray uses reversible instances', t => {
  const { stats } = scene(t);
  stats.busy = true;
  const spray = new BloodSpray(new THREE.Group());
  spray.emit(V(0, 1, 0), 1, null, 24, new THREE.Quaternion());
  assert.equal(spray.mesh.count, 16);
  assert.equal(spray.mist.geometry.instanceCount, 8);
  spray.update(0.01, () => 0);
  assert.equal(spray.mist.clock.value, 0.01);
  spray.clear();
  assert.equal(spray.mist.geometry.instanceCount, 0);
  spray.dispose();
});
