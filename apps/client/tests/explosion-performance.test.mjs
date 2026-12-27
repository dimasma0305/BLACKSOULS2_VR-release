import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { FLAT } from '../src/world/land.js';
import { dipOf, planCrater, sandOf } from '../src/world/craters.js';
import { prepareSurfaceCPU, impactGrid } from '../src/world/surface-cpu.js';
import { Waves } from '../src/world/waves.js';
import { Breakables } from '../src/combat/breakables.js';
import { Debris } from '../src/world/debris.js';

test('batching mixed beach blasts keeps protected cells and detached snapshots identical to JS', async () => {
  const env = {floor:()=>0, great:true, shock:true, beside:()=>null};
  const hits = [33,37,41].map(x => {
    const c = planCrater(x,47,28,env);
    c.keep = Array.from({length:15}, (_,i)=>[10+i,26,i%2===0]);
    return sandOf(c,(i,j)=>i+j<48);
  });
  const expected = hits.reduce((l,c)=>l.impact(c),FLAT);
  const firstJS = FLAT.impact(hits[0]);
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('../src/world/surface.wasm',import.meta.url))));
  assert.equal(typeof impactGrid(160000).preview,'function');
  const first = FLAT.impact(hits[0]);
  const result = first.impact(hits[1]).impact(hits[2]);
  assert.deepEqual(result,expected);
  assert.deepEqual(first,firstJS);
  assert.deepEqual(first.impact(hits[1]),firstJS.impact(hits[1]));
});

test('sparse and dense slope indices agree at and around protected tile boundaries', () => {
  const keep = Array.from({length:12},(_,i)=>[i-6, i%3, false]);
  const c = {x:0,z:0,r:18,depth:6,keep};
  const dense = {...c, keep:[...keep,...Array.from({length:96},(_,i)=>[i+40,0,false])]};
  for (let x=-10;x<10;x+=0.375) for (let z=-3;z<8;z+=0.375)
    assert.equal(dipOf(c,x,z),dipOf(dense,x,z));
});

test('tile reads match sequential reads across a partial box, negative origin and grid shift',()=>{
  const a = new Waves({n:31}), b = new Waves({n:31});
  const probe = (x,z)=>x>3 && z<0 ? null : {bed:x-z,level:0,dry:z>1,flood:x<2};
  const fast = Object.assign((x,z)=>probe(x,z),{grid:(i,j)=>probe(i*a.cell,j*a.cell)});
  a.conserve=b.conserve=true;
  for (const x of [-1.125,5.25]) {
    a.begin(x,-1.5,probe); b.begin(x,-1.5,fast);
    for (const w of [a,b]) w.h[4]=3.25;
    const box = {x,z:-1,r:2.4};
    a.read(probe,box); b.read(fast,box);
    for (const k of ['bed','h','rest','block']) assert.deepEqual(a[k],b[k]);
  }
});

test('cached blast pressure follows moving water and a new branch without caching foam or depth',()=>{
  const a = new Waves({n:48}), b = new Waves({n:48}), probe = ()=>({bed:-2,level:0});
  for (const w of [a,b]) {
    w.begin(0,0,probe);
    for (const x of [0,4]) w.press({x,z:-2,r:7,head:18,eat:2.4,for:0.4,one:w===b && x===0});
  }
  // A renewed source always uses the point-wise path.
  for (const p of b.pulls) p.one=true;
  for (let i=0;i<12;i++) {
    if (i===4) for (const w of [a,b]) w.begin(7,-1,probe);
    if (i===8) a.pulls=a.pulls.map(p=>({...p}));
    for (const w of [a,b]) w.forces(1/60);
    for (const k of ['head','foam','h']) assert.deepEqual(a[k],b[k]);
  }
  a.ice.fill(0);
  assert.equal(a.crack(7,-1,12),0);
  a.ice.fill(1);
  assert.ok(a.crack(7,-1,12)>0);
});

test('wide prop search preserves scan order, multi-cell ties, restoration and map wrapping',t=>{
  const {map,view}=G;
  t.after(()=>Object.assign(G,{map,view}));
  const props=[[[3,2],[2,1]],[[0,0]],[[2,1]],[[5,4]]].map((feet,kind)=>({feet,kind}));
  G.map={wrapX:x=>G.map.loopX?(x+60)%6:x,wrapY:y=>y};
  G.view={mesh:{props}};
  const b=Object.assign(Object.create(Breakables.prototype),{byCell:new Map(),state:new Map(),looks:new Map(),
    pictures:new Map(),prefetch:new Set(),works:{drop(){}},musing:{drop(){}}});
  assert.deepEqual([...b.near(2,2,8)],[props[1],props[0],props[2],props[3]]);
  b.state.set(b.key(props[0]),{broken:true});
  assert.deepEqual([...b.near(2,2,8)],[props[1],props[2],props[3]]);
  b.state.clear();
  G.map.loopX=true;
  assert.deepEqual([...b.near(-4,2,3)],[props[1],props[0],props[2],props[3]]);
});

test('debris draws the same quaternion and position on landing and after a turn',()=>{
  const pool=new Debris(new THREE.Group(),5);
  pool.throwBlock(new THREE.Vector3(1,0,1),new THREE.Vector3(),0.23,new THREE.Color());
  const b=pool.blocks[0];
  for (let i=0;i<18;i++) {
    pool.update(1/60,()=>0,()=>-Infinity);
    const matrix=new THREE.Matrix4().compose(new THREE.Vector3(b.x,b.y,b.z),b.q,new THREE.Vector3(...b.half).multiplyScalar(2));
    assert.deepEqual(pool.meshes[0].instanceMatrix.array,new Float32Array(matrix.elements));
  }
});
