import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Debris } from '../src/world/debris.js';
import { RewindMotion } from '../src/world/rewind-motion.js';

test('debris interpolates between samples and leaves the scene only at its own birth', () => {
  const motion = new RewindMotion(), debris = new Debris(new THREE.Group(), 10);
  const owner = { time: 2, debris };
  const add = () => debris.throwBlock(new THREE.Vector3(0, 2, 0), new THREE.Vector3(1, 0, 0), 0.2, new THREE.Color());
  add(); motion.capture(owner);
  const first = debris.blocks[0];
  first.x = 4; first.vx = 3;
  owner.time = 3; add(); motion.capture(owner);
  const second = debris.blocks[1];
  owner.time = 4; first.x = 6; second.y = 0; motion.capture(owner);
  first.air = 4; first.held = true;
  motion.play(owner, 3.5);
  assert.equal(first.air, 0);
  assert.equal(first.held, false);
  assert.equal(first.x, 5); assert.equal(second.y, 1);
  motion.play(owner, 2.5);
  assert.equal(first.x, 2); assert.equal(first.vx, 2);
  assert.equal(second.size, 0);
  assert.ok(first.size > 0);
  motion.play(owner, 1.9);
  assert.equal(first.size, 0);
  assert.equal(debris.count, 0);
  debris.dispose();
});

test('rewinding a long fall keeps a bounded history and a new trajectory after release', () => {
  const motion = new RewindMotion();
  const piece = { p: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), v: new THREE.Vector3(), age: 0 };
  const owner = { chunks: { all: [piece] } };
  for (let i = 0; i <= 200; i++) {
    owner.time = i / 8; piece.p.x = i; motion.capture(owner);
  }
  assert.equal(motion.tracks.get(piece).count, 128);
  motion.play(owner, 23.0625);
  assert.equal(piece.p.x, 184.5);
  piece.p.x = 1000; owner.time = 26; motion.capture(owner, true);
  motion.play(owner, 25.99);
  assert.ok(piece.p.x > 970);
});

test('a held rewind retires expired slots and a branch can reuse them with different tracks',()=>{
  const motion=new RewindMotion(), debris=new Debris(new THREE.Group(),5);
  const owner={time:0,debris};
  const add=x=>debris.throwBlock(new THREE.Vector3(x,2,0),new THREE.Vector3(),.2,new THREE.Color());
  for(let i=0;i<5;i++) {
    owner.time=i+1; add(i); motion.capture(owner,true);
  }
  owner.time=6; motion.capture(owner,true);
  motion.play(owner,4.5);
  assert.equal(debris.playback.rows.length,4);
  motion.play(owner,2.5);
  assert.equal(debris.playback.rows.length,2);
  motion.capture(owner,true);
  assert.equal(debris.playback,null);
  owner.time=7; add(99); motion.capture(owner,true);
  owner.time=8; debris.blocks[0].x=103; motion.capture(owner,true);
  motion.play(owner,7.5);
  assert.equal(debris.blocks[0].x,101);
  motion.play(owner,6.5);
  assert.equal(debris.blocks[0].size,0);
  motion.play(owner,0);
  assert.equal(debris.count,0);
  debris.dispose();
});
