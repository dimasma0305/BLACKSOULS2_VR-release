import assert from 'node:assert/strict';
import test from 'node:test';
import { whole } from '../src/core/bit-by-bit.js';
import { StonesView } from '../src/combat/stoneworks.js';
import { Stones } from '../src/world/stones.js';
import { Slab } from '../src/world/slabs.js';
import { shapes } from '../src/world/severing.js';
import { scarGeometry } from '../src/world/scars.js';

test('worker slab colliders agree with local cuts and a dropped slab ignores a late reply', async t => {
  for (const key of ['postMessage','onmessage','Worker']) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    t.after(() => { if (old) Object.defineProperty(globalThis, key, old); else delete globalThis[key]; });
  }
  await import('../src/world/earth-worker.js');
  globalThis.Worker = class {};
  let reply;
  globalThis.postMessage = (data, transfer) => { reply = structuredClone(data, {transfer}); };
  const field = new Stones();
  field.build('tower', 0, 0);
  const cut = field.sever([0.6,0.8,0,4], () => true, true);
  const slab = new Slab(cut.loose.sort((a,b)=>b.bulk-a.bulk)[0].stones);
  const view = Object.create(StonesView.prototype);
  view.jobs = {
    request(data) {
      globalThis.onmessage({data:{id:1,...data}});
      return {value:reply.value};
    },
    *result(job) { return job.value; }
  };
  slab.unmade = true;
  const job = view.submit(slab,field);
  assert.ok(job?.value?.colliders.some(c=>c.hull));
  whole(view.shape(slab,field,job)).dispose();
  assert.deepEqual(slab.colliders, shapes(slab.stones,slab.home));
  assert.deepEqual(slab.shapes(), slab.shapes());
  assert.equal(slab.colliders,null);
  const late = view.submit(slab,field);
  view.drop(slab);
  whole(view.shape(slab,field,late)).dispose();
  assert.equal(slab.colliders,null);
});

test('cell shortcuts preserve scar triangles, normals and fading at wet and protected edges', () => {
  const bed = {x: 3,z: 4,r: 4,depth: 1,floor: 0,keep: []};
  const mark = {...bed,kind:'fire',seed:0};
  const ok = (x,z) => x<4.5 || z<6;
  const opts = {grid:{valid:(x,z)=>x>=0&&z>=0},ends:(x,z)=>!ok(x,z),calm:()=>false,
    lay:x=>x>=0&&x<1.5 ? {level:-0.09,y:-0.2,k:0.5}:null};
  const g = scarGeometry(mark,[bed],ok,opts);
  const fast = scarGeometry(mark,[bed],ok,{...opts,cellPermissions:true});
  assert.ok(g.index.count>0);
  assert.deepEqual(fast.index.array,g.index.array);
  for (const [key,a] of Object.entries(g.attributes)) assert.deepEqual(fast.attributes[key].array,a.array);
  fast.dispose();
  g.dispose();
});
