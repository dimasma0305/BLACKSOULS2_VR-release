import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Worker } from 'node:worker_threads';
import { once } from 'node:events';
import { Quaternion, Vector3 } from 'three';
import { WorkerSolids, loadPhysics } from '../src/world/physics.js';
import { Stones, supportNet } from '../src/world/stones.js';
import { stoneGeometry } from '../src/world/masonry.js';
import { shapes } from '../src/world/severing.js';
import { Solids } from '../src/world/rigid-world.js';
import { physicsPage, sweptPatches, destructionStats, kernel, prepareDestruction, terrainIndex, jobArray } from '../src/world/destruction-cpu.js';

const bytes=name=>readFileSync(new URL('../src/world/'+name+'.wasm', import.meta.url));
function replay() {
  const f=new Stones();
  f.build('tower',1,2,1.25);
  f.build('hut',12,8);
  const net=supportNet(f.own[0]);
  const ids=list=>list.map(s=>[s.i,s.j,s.k,s.b,s.parts]);
  const geometry=()=>{
    const list=f.own[0].filter(s=>s.gone===null);
    const g=stoneGeometry(list,(i,j,k)=>f.now(i,j,k),(i,j,k)=>f.was(i,j,k));
    const result=[g.groups,...Object.values(g.attributes).map(a=>a.array)];
    g.dispose();
    return result;
  };
  const pristine=geometry();
  f.time=1;
  const hit=f.blast({x:2,y:3,z:6},2.1);
  const damaged=geometry();
  f.time=2;
  const cut=f.sever([.6,.8,0,6],()=>true,true);
  const pieces=cut.loose.map(o=>[ids(o.stones),shapes(o.stones)]);
  const partial=f.restore(2);
  f.time=3;
  const next=f.blast({x:6,y:4,z:9},999999);
  assert.equal(f.standing(),0);
  f.restore(1);
  assert.deepEqual(geometry(),pristine);
  return {net,pristine,damaged,out:ids(hit.out),fell:ids(hit.fell),pieces,partial,next:ids(next.out)};
}

test('SIMD tower, blade hulls, support loss and an extreme blast across a rewind agree with JS',async()=>{
  const expected=replay();
  assert.ok(await prepareDestruction(bytes('destruction-shared')));
  assert.deepEqual(replay(),expected);
  for(const key of ['support','collapse','blast','clip','triangles']) assert.ok(destructionStats[key],key);
});

test('both built modules maintain job priority, timeouts and the worker capacity limit',async()=>{
  for(const name of ['destruction','destruction-shared']) {
    const {instance:{exports:api}}=await WebAssembly.instantiate(bytes(name));
    assert.equal(api.route(32,31,1),2);
    assert.equal(api.route(32,32,1),0);
    assert.equal(api.route(2,0,0),1);
    assert.equal(api.wait_frame(0,0,1,5,6),1);
    assert.equal(api.wait_frame(0,1,1,5,6),0);
    assert.equal(api.wait_frame(0,0,1,6,6),0);
  }
  const jobs=[false,false,true,true].map(radial=>({work:{radial}}));
  assert.equal(terrainIndex(jobs,true),2);
  assert.equal(terrainIndex(jobs,false),4);
  assert.equal(terrainIndex(jobs.slice(-2),true),1);
});

test('the swept Rapier patch order matches negative coordinates and hash collisions',()=>{
  const page=physicsPage(256,20);
  const solver=new Solids({floorAt:()=>0});
  const old=[],now=[];
  solver.patch=(x,y)=>old.push([x,y]);
  solver.beginSweep();
  for(let i=0;i<256;i++) {
    const p1={x:i%19-13,z:(i>>3)-14},v={x:3-i%8,z:i%20-9},reach=i%5+1;
    solver.feel({p1,v,reach});
    page.state.set([i,p1.x,2,p1.z,0,0,0,1,v.x,0,v.z],i*20);
    page.radii[i]=reach;
  }
  assert.ok(sweptPatches({patch:(x,y)=>now.push([x,y])},page,256,1/60,6));
  assert.deepEqual(now,old);
});

test('a worker can step real Rapier over the shared WASM page and hand it back',async t=>{
  if(!kernel.shared) return t.skip('private memory run');
  const page=physicsPage(64,20), snapshot=jobArray(Float32Array,4096);
  assert.ok(snapshot.buffer instanceof SharedArrayBuffer);
  assert.ok(page.state.buffer instanceof SharedArrayBuffer);
  const worker=new Worker(new URL('../bench/rigid-thread.mjs',import.meta.url));
  t.after(()=>worker.terminate());
  assert.equal((await once(worker,'message'))[0].ready,true);
  const state=page.state;
  state.set([1,0,4,0,0,0,0,1,0,-5,0,0,0,0,0,0,-Infinity,0]);
  for(let i=0;i<4;i++) {
    const commands=i===0 ? [['add',1,[{box:[.25,.25,.25]}],{}]] : [];
    // A returned hit is not the rewind flag of the next packet.
    state.set([0,-Infinity,0],15);
    worker.postMessage({state:i?null:state,shared:true,count:1,commands,gravity:1,walker:[null],dt:1/60,busy:false});
    const [reply]=await once(worker,'message');
    assert.equal(reply.count,1);
    assert.equal(reply.shared,true);
    assert.equal(reply.state,undefined);
  }
  assert.ok(state[2]<4);
});

test('a pending Rapier page cannot replace a branch and resizes only after acknowledgement',async t=>{
  await loadPhysics();
  const original=globalThis.Worker;
  globalThis.Worker=class {
    postMessage(packet,transfer) {this.packet=structuredClone(packet,{transfer});}
    terminate() {}
  };
  t.after(()=>{if(original) globalThis.Worker=original;else delete globalThis.Worker;});
  const world=new WorkerSolids({floorAt:()=>0});
  t.after(()=>world.clear());
  const worker=world.thread.worker;
  worker.onmessage({data:{ready:true}});
  function add(i) {
    const o={p:new Vector3(i,4,1),q:new Quaternion(),v:new Vector3(),w:new Vector3()};
    world.add(o,[{box:[.25,.25,.25]}]);
    return o;
  }
  const first=add(0);
  for(let i=1;i<32;i++) add(i);
  world.update(1/60);
  const initial=worker.packet.state;
  assert.equal(worker.packet.shared,kernel.shared);
  world.branch();
  first.p.y=20;
  world.update(1/60);
  assert.equal(world.thread.stats.sent,1);
  assert.equal(initial[2],4);
  initial[2]=-20;
  const reply=(count,state)=>worker.onmessage({data:{count,cost:0,shared:kernel.shared,state:kernel.shared?undefined:state}});
  reply(32,initial);
  world.update(1/60);
  assert.equal(first.p.y,20);
  const next=worker.packet.state;
  if(kernel.shared) {
    assert.equal(next,null);
    assert.equal(initial[2],20);
    assert.equal(initial[15],1);
  }
  for(let i=32;i<140;i++) add(i);
  world.update(1/60);
  assert.equal(world.thread.stats.sent,2);
  reply(0,next);
  world.update(1/60);
  assert.ok(worker.packet.state.length>=140*20);
  assert.equal(worker.packet.state[2],20);
});
