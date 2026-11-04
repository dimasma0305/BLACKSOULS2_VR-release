import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { ScreenFx } from '../src/ui/screen.js';

globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');

test('attack footprints cover whole circles, lines and multipart attacks with one grounded animation', t => {
  const previous = { ...G }; t.after(() => Object.assign(G, previous));
  const combat = Object.create(CombatSystem.prototype), calls = [];
  G.floorAt = () => 4; G.screen = { playAnimationOn: (...args) => calls.push(args) };
  const origin = { x: 0, z: 0 };
  assert.deepEqual(combat.areaSpan({ shape: 'circle', ox: 2, oz: 3, r: 8 }, origin), { x: 2, z: 3, w: 16 });
  assert.deepEqual(combat.areaSpan({ shape: 'line', len: 10, width: 2, aim: 0 }, origin), { x: 5, z: 0, w: 10 });
  const span = combat.partsSpan([{ shape: 'circle', x: -3, z: 0, r: 2 }, { shape: 'circle', x: 4, z: 0, r: 2 }]);
  assert.deepEqual(span, { x: 0.5, z: 0, w: 11 });
  combat.playAreaAnim(17, span);
  assert.equal(calls.length, 1); assert.deepEqual(calls[0][0].toArray(), [0.5, 5, 0]);
  assert.deepEqual(calls[0][2], { world: true, area: true, size: 11, ground: 4 });
  combat.playAreaAnim(0, span); combat.playAreaAnim(17, null); assert.equal(calls.length, 1);
});

test('area animations scale once at their original feet/head anchor while self-effects stay small', t => {
  const previous = { ...G }, animations = $data.animations;
  t.after(() => { Object.assign(G, previous); $data.animations = animations; });
  G.settings = { skillAnims: 'all' }; G.three = { scene: new THREE.Scene() };
  G.player = { headWorld: out => out.set(100, 1.6, 100), forwardVec: () => new THREE.Vector3(0, 0, -1) };
  $data.animations = [null, { position: 2, frames: [], frame_max: 1, timings: [] }];
  const screen = Object.assign(Object.create(ScreenFx.prototype), { anims: [] });
  screen.playAnimationOn(new THREE.Vector3(0, 1, 0), 1, { area: true, ground: 3, size: 20 });
  assert.equal(screen.anims[0].visList.length, 1); assert.equal(screen.anims[0].vis.group.position.y, 3);
  assert.ok(screen.anims[0].vis.group.scale.x > 5, 'a wide attack is no longer capped to a small sprite');
  screen.playAnimationOn({ isPlayer: true }, 1);
  assert.equal(screen.anims[1].vis.group.scale.x, 0.45);
  screen.clearAnims(); assert.equal(G.three.scene.children.length, 0);
});
