import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {candidate,planVisibility,packVisibility,streamOffset} from '../src/core/gpu-visibility.js';
import {impactGrid} from '../src/world/craters.js';
import {hidePart,showPart,quadRuns} from '../src/world/breakables.js';
import {ordinaryGeometryChunks,billboardGeometryChunks} from '../src/world/map-geometry.js';
import {plant} from '../src/world/trees.js';
import {VisualDebris} from '../src/world/visual-debris.js';

const eye=new T.Vector3();
const item=o=>({o,m:o.material});
function packed(plan) {
  const params=new Float32Array(plan.jobs.length*28);
  const out={params,info:new Uint32Array(params.buffer),ids:new Uint32Array(Math.ceil(plan.total/64)*64),
    src:new Float32Array(plan.floats),args:new Uint32Array(plan.jobs.length*5)};
  packVisibility(plan,new T.Matrix4(),out);
  return out;
}

test('visibility keeps near occluders, custom draws and transparent effects on their original paths',()=>{
  const m=new T.MeshLambertMaterial(), g=new T.BoxGeometry(1,1,1,4,4,4);
  const o=new T.Mesh(g,m);
  o.userData.occlusion=true; g.computeBoundingSphere();
  assert.equal(candidate(item(o),eye),-1);
  o.matrixWorld.makeTranslation(20,0,0);
  assert.equal(candidate(item(o),eye),0);
  assert.equal(planVisibility([item(o)],eye),undefined);
  g.setDrawRange(1,12);
  assert.equal(candidate(item(o),eye),-1);
  g.setDrawRange(0,Infinity); m.transparent=true;
  assert.equal(candidate(item(o),eye),-1);
  m.transparent=false; o.renderOrder=2;
  assert.equal(candidate(item(o),eye),-1);
});

test('merge visible plots with matching transforms only, then repack a rewound crater',()=>{
  const mat=new T.MeshLambertMaterial(), make=cx=>new T.Mesh(impactGrid([{cx,cy:1,floor:0}],()=>[35,45,56]),mat);
  const a=make(1), b=make(2), loop=make(3);
  loop.matrixWorld.makeTranslation(32,0,0);
  const plan=()=>planVisibility([item(a),item(b),item(loop)],eye,true);
  let p=plan(), batch=packed(p);
  assert.deepEqual(p.jobs.map(j=>j.n),[2,1]);
  assert.deepEqual([...batch.src.slice(0,6)],[1.5,0,1.5,3,0,1.5]);
  assert.equal(batch.params[20],0.75);
  assert.equal(streamOffset(p.jobs[0],'soil'),48);
  assert.equal(streamOffset(p.jobs[1],'patchTile'),72);
  assert.equal(batch.args[0],a.geometry.index.count);
  assert.equal(batch.args[1],0);
  assert.equal(batch.ids[3],0xffffffff);
  b.geometry=make(5).geometry;
  p=plan(); batch=packed(p);
  assert.equal(batch.src[3],7.5);
});

test('repeated trees keep world transforms, seat identity and colors across break and restore',()=>{
  const g=new T.BoxGeometry(),m=new T.MeshLambertMaterial();
  const tree=(x,color)=>{
    const o=new T.InstancedMesh(g,m,1); o.name='tree';
    o.matrixWorld.makeTranslation(x,0,0); o.setColorAt(0,new T.Color(color));
    return o;
  };
  const a=tree(5,0xff0000), b=tree(8,0x00ff00), copy=b.clone();
  const plan=()=>planVisibility([a,b].filter(o=>o.visible).map(item),eye,true);
  const initial=plan(), data=packed(initial);
  assert.equal(initial.jobs.length,1);
  assert.equal(data.src[28],3);
  assert.deepEqual([...data.src.slice(32)],[1,0,0,0,1,0]);
  assert.equal(streamOffset(initial.jobs[0],'instanceColor'),128);
  const part={seat:b,i:0};
  hidePart(part,()=>[copy]);
  assert.equal(plan().total,1);
  assert.ok(!copy.visible && !b.visible);
  showPart(part,()=>[copy]);
  assert.ok(copy.visible && b.visible);
  assert.deepEqual(packed(plan()).src,data.src);
  b.visible=false;
  hidePart(part); showPart(part);
  assert.equal(b.visible,false);
});

test('debris repacks color streams and clears indirect counts on rewind',()=>{
  const o=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),65);
  o.name='debris'; o.setColorAt(0,new T.Color(0xff0000));
  const plan=()=>planVisibility([item(o)],eye,true);
  const initial=plan(), data=packed(initial);
  assert.equal(data.ids[65],0xffffffff);
  data.args[1]=50;
  o.count=33;
  const now=plan();
  packVisibility(now,new T.Matrix4(),data);
  assert.equal(data.args[1],0);
  assert.equal(data.ids[33],0xffffffff);
  assert.equal(data.src[33*16],1);
  o.count=0;
  assert.equal(plan(),undefined);
});

test('only closed prop boards and outward-wound chip faces lose their backs',()=>{
  const look={kind:'prop',model:'crate',high:1,wide:0.6,dark:[40,40,40],mid:[72,72,72],light:[100,100,100]};
  const group=plant([{id:1,x:0,y:0,z:0,look}]);
  assert.equal(group.at.get('0,0').parts[0].seat.material.side,T.FrontSide);
  assert.equal(group.mats['p-wood'].side,T.DoubleSide);
  assert.equal(group.mats.leaves.side,T.DoubleSide);
  const chips=new VisualDebris(new T.Group(),8);
  assert.equal(chips.mesh.material.side,T.FrontSide);
  const position=chips.geometry.attributes.position;
  const v=i=>new T.Vector3().fromBufferAttribute(position,i);
  for(let i=0;i<12;i+=3) {
    const a=v(i),normal=v(i+1).sub(a).cross(v(i+2).sub(a));
    assert.ok(normal.dot(a)>0);
  }
  chips.dispose();
});

test('density-adaptive 16/32/64-tile chunks preserve breakable indices for ordinary quads and billboards',()=>{
  const pos=[],idx=[];
  const region=(start,count)=>{
    for(let j=0;j<count;j++){
      const x=start+8+16*(j%4), k=pos.length/3;
      for(let i=0;i<4;i++) pos.push(x,i,0);
      idx.push(k,k+1,k+2,k,k+2,k+3);
    }
  };
  region(0,6200); region(64,700); region(128,16);
  const position={array:pos,itemSize:3};
  for(const chunks of [ordinaryGeometryChunks({position},idx,32,2048,true),
    billboardGeometryChunks({position,center:position},idx,32,2048,true)]){
    assert.deepEqual(chunks.map(g=>g.userData.quads.length),[1550,1550,1550,1550,350,350,16]);
    const parts=chunks.flatMap(g=>quadRuns(g,6199,6202));
    assert.equal(parts.reduce((n,part)=>n+part.count,0),18);
    const original=chunks.map(g=>g.index.array.slice());
    for(const p of parts) hidePart(p);
    for(const p of parts) showPart(p);
    assert.deepEqual(chunks.map(g=>g.index.array),original);
  }
});

test('replay keeps unchanged plot uploads and updates a moved, replaced or reordered stream',()=>{
  const mat=new T.MeshLambertMaterial();
  const make=cx=>new T.Mesh(impactGrid([{cx,cy:1,floor:0}],()=>[35,45,56]),mat);
  const a=make(1), b=make(2);
  const chips=new T.InstancedMesh(new T.BoxGeometry(),mat,40);
  chips.name='debris';
  const plan=(list=[chips,a,b])=>planVisibility(list.map(item),eye,true);
  const cache=packed(plan());
  const check=p=>{
    packVisibility(p,new T.Matrix4(),cache);
    const rebuilt=packed(p);
    assert.deepEqual(cache.src,rebuilt.src);
    assert.deepEqual(cache.args,rebuilt.args);
    assert.deepEqual(cache.ids,rebuilt.ids);
    assert.deepEqual(cache.params,rebuilt.params);
  };
  assert.equal(cache.clean,0);
  chips.setMatrixAt(0,new T.Matrix4().makeTranslation(1,2,3));
  check(plan());
  assert.equal(cache.clean,18);
  assert.equal(cache.src[18+12],1);
  a.geometry.attributes.color.setXYZ(0,1,0,0);
  a.geometry.attributes.color.needsUpdate=true;
  check(plan());
  assert.equal(cache.clean,0);
  b.geometry=make(8).geometry;
  check(plan());
  assert.equal(cache.clean,0);
  check(plan([b,a,chips]));
  assert.equal(cache.clean,0);
  check(plan([b,a,chips]));
  assert.equal(cache.clean,18);
});
