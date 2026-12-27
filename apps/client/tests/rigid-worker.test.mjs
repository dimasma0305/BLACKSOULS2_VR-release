import { Slab, Slabs } from '../src/world/slabs.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3, Quaternion } from 'three';
import { readFileSync } from 'node:fs';
import { Solids, loadPhysics } from '../src/world/physics.js';
import { RigidStep } from '../src/world/rigid-step.js';
import { prepareSurfaceCPU, playSurface } from '../src/world/surface-cpu.js';
import { Waves } from '../src/world/waves.js';

await loadPhysics();
const thing=()=>({p:new Vector3(2,3,2),q:new Quaternion(),v:new Vector3(),w:new Vector3(),rest:false});
const shape=[{box:[.25,.25,.25]}];

// Deliver a real solver result only when explicitly asked. Transferring the
// backing store catches reuse of a detached buffer, even in Node.
function fixture(t,floorAt=()=>0) {
  const original=globalThis.Worker;
  globalThis.Worker=class {
    step=new RigidStep();
    postMessage(value,transfer) {
      assert.ok(!this.packet);
      this.packet=structuredClone(value,{transfer});
    }
    finish() {
      const data=this.step.advance(this.packet);
      this.packet=null;
      this.onmessage({data:structuredClone(data,{transfer:[data.state.buffer]})});
    }
    terminate() { this.step.solver.clear(); }
  };
  const s=new Solids({threaded:true,floorAt}), worker=s.thread.worker;
  worker.onmessage({data:{ready:true}});
  t.after(()=>{s.clear(); if (original) globalThis.Worker=original; else delete globalThis.Worker;});
  return {s,worker};
}

test('the worker owns steps and ground contacts, then wakes a pile after a dig',t=>{
  let y=0;
  const {s,worker}=fixture(t,()=>y);
  const a=thing(), b=thing();
  b.p.y=4;
  a.body=s.add(a,shape); b.body=s.add(b,shape);
  s.stand('wall',[{box:[.25,2,2],at:[4,1,2]}]);
  const tick=()=>{s.update(1/60);worker.finish();};
  for(let i=0;i<220;i++) tick();
  assert.equal(s.world,undefined);
  assert.ok(a.rest && b.rest);
  assert.ok(Math.abs(a.p.y-.25)<.03 && Math.abs(b.p.y-.75)<.03);
  y=-2; s.dig(2,2,5);
  for(let i=0;i<150;i++) tick();
  assert.ok(b.p.y< -1);
  assert.equal(worker.step.solver.walls.size,1);
  s.stand('wall',[]);
  tick();
  assert.equal(worker.step.solver.walls.size,0);
});

test('in-flight poses cannot undo an impulse, a removed slab or a branch in time',t=>{
  const {s,worker}=fixture(t);
  const a=thing(), b=thing();
  b.p.x=10;
  a.body=s.add(a,shape); b.body=s.add(b,shape);
  s.update(1/60);
  a.v.x+=5;
  s.remove(b.body);
  s.update(1/60);
  assert.equal(s.thread.stats.sent,1);
  worker.finish();
  s.update(1/60);
  assert.equal(a.v.x,5);
  s.branch(); a.p.set(1,7,1); a.v.set(0,0,0);
  worker.finish();
  s.update(1/60);
  assert.equal(a.p.y,7);
  assert.equal(a.v.x,0);
  worker.finish(); s.update(1/60);
  assert.ok(Math.abs(a.p.y-7)<.02);
  assert.equal(worker.step.solver.all.size,1);
  assert.equal(b.p.y,3);
});

test('a worker failure recovers the visible body and wall on the local solver',t=>{
  const {s,worker}=fixture(t);
  const a=thing(); a.body=s.add(a,shape);
  s.stand('wall',[{box:[.5,1,.5],at:[8,1,4]}]);
  s.update(1/60);
  worker.onerror();
  for(let i=0;i<180;i++) s.update(1/60);
  assert.ok(s.world && s.all.has(a.body));
  assert.ok(a.rest && Math.abs(a.p.y-.25)<.03);
  assert.equal(s.walls.size,1);
});

test('WASM replay matches solver arrays and painted water at wet, dry and blocked edges',async()=>{
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('../src/world/surface.wasm',import.meta.url))));
  const w=new Waves(), ref=new Waves(), keys=['h','qx','qz','foam','ice'];
  const a={}, b={}, f=.348;
  for (const k of keys) {
    a[k]=Float32Array.from(w.h,(_,i)=>i%11===0?i%19/19:0);
    b[k]=Float32Array.from(w.h,(_,i)=>i%7===0?i%31/31:0);
    ref[k].set(a[k].map((v,i)=>v+(b[k][i]-v)*f));
  }
  for (let i=0;i<w.h.length;i++) {
    w.bed[i]=ref.bed[i]=i%41/41-1;
    w.block[i]=ref.block[i]=+(i%5===0);
  }
  ref.useWasm=false;
  ref.paint();
  assert.ok(playSurface(w,a,b,f,keys));
  for (const k of [...keys,'data']) assert.deepEqual(w[k],ref[k],k);
  w.data.fill(NaN);
  w.paint();
  for (const k of [...keys,'data']) assert.deepEqual(w[k],ref[k],k);
});

test('slab volume tests run on the physics worker and survive fallback after a rewind',t=>{
  const {s,worker}=fixture(t);
  const slabs=new Slabs({solids:s});
  const slab=new Slab(Array.from({length:4},(_,i)=>({i,j:0,k:0,floor:3,mat:0})));
  slab.colliders=Array.from({length:4},(_,i)=>({at:[i*.5-.75,0,0],box:[.25,.25,.25]}));
  slabs.join(slab);
  s.bulk=()=>assert.fail('convex volume ran on the main thread');
  slabs.ready();
  assert.equal(slab.body.how.slabBulk,slab.bulk);
  assert.equal(s.world,undefined);
  s.update(1/60);
  worker.finish();
  const initial=worker.step.bodies.get(slab.body.id);
  assert.equal(initial.list.length,1);
  assert.ok(Math.abs(initial.bulk-slab.bulk)<.001);
  s.branch();
  slab.p.y=9;
  delete s.bulk;
  worker.onerror();
  s.update(1/60);
  assert.ok(slab.p.y>8.9);
  assert.equal(slab.body.list.length,1);
  assert.equal(slab.body.bulk,initial.bulk);
});
