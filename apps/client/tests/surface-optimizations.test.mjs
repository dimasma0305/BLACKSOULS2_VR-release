import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { prepareSurfaceCPU, impactGrid } from '../src/world/surface-cpu.js';
import { FLAT } from '../src/world/land.js';
import { planCrater } from '../src/world/craters.js';
import { Water } from '../src/world/water.js';
import { VisualDebris } from '../src/world/visual-debris.js';
import { Solids } from '../src/world/physics.js';
import { RewindMotion } from '../src/world/rewind-motion.js';
import { Stones } from '../src/world/stones.js';
import { shapeOf } from '../src/world/severing.js';

test('SIMD build and JS create identical overlapping craters with protected tiles and fixed history',async () => {
  const env = {floor:()=>0, great:true, shock:true, beside:()=>null};
  const a = planCrater(45,18,28,env), b=planCrater(52,18,28,env);
  a.keep.push([28,14,true]); b.keep.push([28,14,true]);
  const js=FLAT.impact(a).impact(b);
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('../src/world/surface.wasm',import.meta.url))));
  assert.ok(impactGrid(160000));
  assert.equal(impactGrid(999999),null);
  const first=FLAT.impact(a), sample=first.at(45,18);
  assert.deepEqual(first.impact(b),js);
  assert.equal(first.at(45,18),sample);
});

test('a live wave replaces the sampled bed, outside the patch still uses strike history',()=>{
  const water=Object.create(Water.prototype);
  let calls=0;
  Object.assign(water,{lying:()=>({level:0,y:-1,pool:true}),strikes:[{}],deeper:()=>{calls++;return 3;},
    waves:{on:true,at:x=>x<10?{level:1,y:-3,vx:2,vz:0,ice:0}:null}});
  assert.equal(water.at(0,0).vx,2);
  assert.equal(calls,0);
  assert.equal(water.at(22,0).y,-4);
  assert.equal(calls,1);
});

test('visual launches retain dirty ranges across skipped frames, wrap and a rewind branch',()=>{
  const pool = new VisualDebris(new THREE.Group(),4);
  const add=()=>pool.add(new THREE.Vector3(),new THREE.Vector3(),.1,new THREE.Color(),2,'rock',0,14);
  add();add();add();pool.advance(1);
  for(const a of pool.attributes) a.onUploadCallback();
  add(); add();
  const {launch,shape}=pool.geometry.attributes;
  assert.deepEqual(launch.updateRanges,[{start:12,count:4},{start:0,count:4}]);
  pool.advance(1);pool.seek(1.5);add();
  assert.equal(shape.getX(3),0);
  assert.equal(shape.getX(0),0);
  assert.equal(shape.updateRanges[0].count,16);
  pool.dispose();
});

test('local digging leaves untouched corner patches in place',()=>{
  const world=Object.create(Solids.prototype), removed=[];
  Object.assign(world,{patches:new Map([[1,{x:9,z:9}],[2,{x:9,z:3}]]),lift:k=>removed.push(k),wake(){}});
  world.dig(0,0,7);
  assert.deepEqual(removed,[2]);
});

test('chip rewind wraps with packed rotations, exact velocity and bounded error',()=>{
  const motion=new RewindMotion();
  const chip={q:new THREE.Quaternion(),w:new THREE.Vector3(),x:0,y:1,z:0,vx:0,vy:-4,vz:0,size:.12};
  const owner={debris:{blocks:[chip],repose(){},update(){}}};
  for(let i=0;i<160;i++) {
    chip.q.setFromAxisAngle(new THREE.Vector3(0,1,0),i/50);
    owner.time=i;motion.capture(owner);
  }
  motion.play(owner,135.5);
  assert.ok(chip.q.angleTo(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),135.5/50))<.0001);
  assert.equal(chip.vy,-4);
  assert.equal(motion.tracks.get(chip).data.byteLength,128*56);
});

test('single-axis Cleave preserves both halves of a stone on a raised floor',()=>{
  const s={i:4,j:6,k:1,floor:2};
  const lo=shapeOf(s,[[0,1,0,2.625]]),hi=shapeOf(s,[[0,-1,0,-2.625]]);
  assert.equal(lo.bulk+hi.bulk,.125);
  assert.equal(lo.mid[1],2.5625);
  assert.equal(hi.mid[1],2.8125);
});

test('overload depends on supported mass while clean cuts ignore it',()=>{
  function drop(mat, clean) {
    const f = new Stones();
    f.build('wall', 0, 0);
    let n = 0;
    for (const s of f.own[0]) {
      if (s.k > 0) s.mat = mat;
      else if ((n++ % 3) !== 0) s.gone = 1;
    }
    return f.settle(new Set([0]),clean).length;
  }
  assert.equal(drop(1,false),0);
  assert.ok(drop(0,false)>200);
  // A few unsupported gate stones can still fall on a clean cut.
  assert.ok(drop(0,true)<10);
});
