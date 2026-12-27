// Run with a saved pre-change client src directory. This measures only
// CPU playback of a fixed history. All captures and checks are untimed.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import * as THREE from 'three';

async function fixture(root) {
  const {Debris}=await import(new URL('world/debris.js',root));
  const {RewindMotion}=await import(new URL('world/rewind-motion.js',root));
  const count=2000;
  const debris=new Debris(new THREE.Group(),count);
  const replay=new RewindMotion(), owner={time:0,debris};
  const tint=new THREE.Color(), axis=new THREE.Vector3(0,1,0);
  for(let tick=0;tick<80;tick++) {
    owner.time=tick/16;
    if(tick%2===0) for(let i=0;i<50;i++) {
      debris.throwBlock(new THREE.Vector3(i,2,tick),new THREE.Vector3(),.2,tint);
    }
    for(const b of debris.blocks) {
      b.x+=.02; b.age+=1/16;
      b.q.setFromAxisAngle(axis,b.age*.7);
      b.vx=b.age; b.vy=1-b.age;
    }
    replay.capture(owner);
  }
  replay.capture(owner,true);
  return {frame:i=>replay.play(owner,owner.time-i*.03),debris};
}

const roots=[pathToFileURL(resolve(process.argv[2])+'/'),new URL('../src/',import.meta.url)];
const times=[[],[]];
for(let trial=-2;trial<7;trial++) {
  const pair=[await fixture(roots[0]),await fixture(roots[1])];
  for(const index of trial%2?[1,0]:[0,1]) {
    const row=pair[index];
    const start=performance.now();
    for(let i=0;i<180;i++) {
      row.frame(i);
      if(trial===-2 && i%20===0) {
        (row.samples||=[]).push(row.debris.meshes.map(m=>[m.count,m.instanceMatrix.array.slice()]));
      }
    }
    const elapsed=performance.now()-start;
    if(trial>=0) times[index].push(elapsed);
    assert.equal(row.debris.count,0);
    row.debris.dispose();
  }
  if(trial===-2) assert.deepEqual(pair[1].samples,pair[0].samples);
}
console.log('Nine draw snapshots matched. Median CPU ms per 180 frames for 2,000 chips, before and after',
  times.map(row=>+row.sort((a,b)=>a-b)[3].toFixed(2)));

// The water crown's position, alpha and normals must also survive a
// reverse traversal and a new launch reusing the same mesh.
const splashes=await Promise.all(roots.map(root=>import(new URL('world/splash.js',root))));
const meshes=splashes.map(m=>m.crownGeometry());
const crownTimes=[[],[]];
for(let trial=-2;trial<7;trial++) {
  for(const index of trial%2?[1,0]:[0,1]) {
    const {shapeCrown}=splashes[index], g=meshes[index];
    const start=performance.now();
    for(let i=0;i<180;i++) shapeCrown(g,Math.abs(90-i)/60,1.4,2.8,trial+10);
    if(trial>=0) crownTimes[index].push(performance.now()-start);
  }
}
for(const seed of [8,12,8]) for(const t of [0,.1,.5,.8,1.2,.5,.1,0]) {
  const high=splashes.map((m,i)=>m.shapeCrown(meshes[i],t,1.4,2.8,seed));
  assert.equal(high[0],high[1]);
  for(const k of ['position','color','normal']) {
    assert.deepEqual(meshes[0].attributes[k].array,meshes[1].attributes[k].array);
  }
}
meshes.forEach(m=>m.dispose());
console.log('24 splash snapshots matched. Median CPU ms per 180 crown frames, before and after',
  crownTimes.map(row=>+row.sort((a,b)=>a-b)[3].toFixed(2)));
