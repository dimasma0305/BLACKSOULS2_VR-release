import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Waves } from '../src/world/waves.js';
import { Water } from '../src/world/water.js';
import { WaterHistory } from '../src/world/water-history.js';
import { Splashes, crownGeometry, shapeCrown } from '../src/world/splash.js';

function lake(n = 32) {
  const probe = () => ({ bed: -2, level: 0 });
  const waves = new Waves({ n });
  waves.begin(0, 0, probe);
  return Object.assign(Object.create(Water.prototype), {
    waves, group: {}, strikes: [], probe: () => probe, shown() { this.updated = true; },
    liveOwn: { murk: { value: 1.25 }, stand: { value: 0 } },
    liveMat: { color: new THREE.Color() },
    uniforms: { richTime: { value: 0 }, ring: { value: [new THREE.Vector4()] }, ringCount: { value: 0 } },
  });
}

test('Time reverses wave height, currents, foam, ice, delayed frost and the ripple clock', () => {
  const water = lake(), w = water.waves, history = new WaterHistory();
  w.press({ x: 0, z: 0, r: 3, head: 18, for: 0.4 });
  for (let i = 0; i < 6; i++) water.flow(1 / 60);
  const depth = w.h.slice(), current = w.qx.slice(), foam = w.foam.slice();
  assert.ok(current.some(v => v !== 0));
  water.cold = [{ x: 0, z: 0, r: 2, left: 0.05 }];
  history.capture(water, 0.1, false);
  for (let i = 0; i < 12; i++) water.flow(1 / 60);
  assert.ok(w.ice.some(v => v > 0));
  water.ripple(0, 0);
  history.capture(water, 0.3, true);
  history.play(water, 0.1, 0.2);
  assert.ok(water.updated);
  assert.deepEqual(w.h, depth);
  assert.deepEqual(w.qx, current);
  assert.deepEqual(w.foam, foam);
  assert.ok(w.ice.every(v => v === 0));
  assert.equal(water.cold[0].left, 0.05);
  assert.ok(Math.abs(water.uniforms.richTime.value - 0.1) < 1e-6);
  water.probe = () => assert.fail('an unchanged lakebed must not be resampled on release');
  history.resume(water, 0.1);
  assert.equal(water.uniforms.ring.value[0].w, 0);
  assert.equal(history.rows.length, 1);
  water.flow(0.06);
  assert.ok(w.ice.some(v => v > 0));
});

test('water history is bounded, retains the old patch and stops before the first disturbance', () => {
  const water = lake(), w = water.waves, history = new WaterHistory();
  for (let i = 0; i < 90; i++) history.capture(water, i / 8, false);
  assert.equal(history.rows.length, 64);
  const x = w.x0;
  w.begin(50, 50, () => ({ bed: -6, level: 0 }));
  history.capture(water, 12, true);
  history.play(water, 11, 1);
  assert.equal(w.x0, x);
  assert.equal(w.bed[0], -2);
  history.play(water, 0, 12);
  assert.equal(w.on, false);
  assert.deepEqual(w.pulls, []);
});

test('expired water drops and splash crowns travel back, then stay gone after rewinding past launch', t => {
  const s = new Splashes();
  t.after(() => s.dispose());
  s.update(1);
  s.add(3, 4, 0, 0.7, 1);
  s.update(0.1);
  const { x, y } = s.live[0];
  s.update(3);
  assert.equal(s.drops.count, 0);
  s.rewind(3);
  assert.ok(s.drops.count > 0 && s.crowns[0].mesh.visible);
  assert.ok(Math.abs(s.live[0].x - x) < 1e-6 && Math.abs(s.live[0].y - y) < 1e-6);
  s.rewind(3.2);
  s.resume();
  s.update(0.2);
  assert.equal(s.drops.count, 0);
  assert.equal(s.crowns[0].mesh.visible, false);
});

test('a reused splash mesh restores its seeded profile in reverse and on a new branch',t=>{
  const g=crownGeometry();
  t.after(()=>g.dispose());
  const draw=(time,seed)=>{
    shapeCrown(g,time,1.3,2,seed);
    return ['position','color','normal'].map(k=>g.attributes[k].array.slice());
  };
  const first=draw(.4,12);
  draw(.7,12);
  assert.deepEqual(draw(.4,12),first);
  assert.notDeepEqual(draw(.4,15)[0],first[0]);
  assert.deepEqual(draw(.4,12),first);
});

test('holding a historic shoreline avoids a duplicate texture upload but still restores ice',()=>{
  const water=lake(), w=water.waves, history=new WaterHistory();
  let count=0;
  water.uniforms.live={value:{version:0}};
  water.shown=()=>{count++;water.uniforms.live.value.version++;};
  history.capture(water,1,false);
  w.begin(50,50,()=>({bed:-6,level:0}));
  history.capture(water,2,true);
  history.play(water,1.8,.2);
  w.freeze(0,0,3);
  assert.ok(w.ice.some(v=>v>0));
  history.play(water,1.4,.6);
  assert.equal(count,1);
  assert.ok(w.ice.every(v=>v===0));
  water.uniforms.live.value.version++;
  history.play(water,1.2,.8);
  assert.equal(count,2);
  history.resume(water,1.2);
  assert.equal(history.heldRow,null);
});
