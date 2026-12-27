import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BitByBit, NEXT_FRAME, whole } from '../src/core/bit-by-bit.js';
import { DestructionStats, chipDetail, chipOf, FULL, VISUAL, workSlice } from '../src/game/destruction-library.js';
import { supportNet, Stones } from '../src/world/stones.js';
import { packLand, unpackLand } from '../src/world/earth-buffers.js';
import { EarthJobs } from '../src/world/earth-jobs.js';
import { Waves } from '../src/world/waves.js';
import { landOf, patchAllowed, pointOf, STEP } from '../src/world/land.js';
import { Breach } from '../src/combat/breach.js';

test('backpressure is shared across bursts and never demotes a cuttable or recut chip', () => {
  const stats = new DestructionStats(), p = { x: 5, y: 0, z: 0 };
  stats.busy = true;
  stats.begin({ x: 0, y: 0, z: 0 });
  assert.deepEqual([stats.allowPlate(), stats.allowPlate(), stats.allowPlate()], [true, true, false]);
  assert.equal(workSlice(4, 0.5, 0, 20), 0.5);
  const pool = { crowd: 100 };
  assert.equal(chipDetail(p, 0.13, false, stats, pool), VISUAL);
  assert.equal(chipDetail(p, 0.17, false, stats, pool), FULL);
  assert.equal(chipDetail(p, 0.05, true, stats, pool), FULL);
  assert.ok(chipOf('ice').grip < chipOf('rock').grip);
  assert.ok(chipOf('metal').bounce > chipOf('earth').bounce);
});

test('worker copies preserve locked tiles and exact slopes without taking the live buffer', () => {
  const first = { x: 30, z: 30, r: 14, floor: 1, depth: 4, keep: [[18, 17, true]] };
  const second = { ...first, x: 47, z: 36, depth: 6 };
  const before = landOf([first]), expected = landOf([first, second]);
  const input = packLand(before, second), n = before.at(30, 30);
  const copy = unpackLand(structuredClone(input, { transfer: [input.heights.buffer, input.meta.buffer] }));
  const patch = whole(copy.with(second));
  const result = unpackLand(packLand(patch, second, copy), before);
  assert.equal(before.at(30, 30), n);
  assert.equal(result.tiles.size, expected.tiles.size);
  for (const [k, t] of expected.tiles) {
    const got = result.tiles.get(k);
    assert.equal(!!got.none, !!t.none);
    assert.deepEqual(got.h, t.h);
  }
  const p = { points: new Set([pointOf(0, 1), pointOf(-2, 5)]) };
  assert.equal(patchAllowed(p, x => x !== -2 * STEP), false);
});

test('a worker wait yields the frame and never blocks synchronous queue draining', () => {
  const queue = new BitByBit(() => 0), jobs = new EarthJobs(), job = { id: 1 };
  let done = false;
  queue.add(jobs.result(job, 4), v => { done = v; });
  queue.go(5);
  assert.equal(done, false);
  job.done = true; job.value = 7;
  queue.go(5); assert.equal(done, 7);
  const slow = { id: 2 };
  jobs.pending.set(slow.id, slow);
  const pending = jobs.result(slow);
  assert.equal(pending.next().value, NEXT_FRAME);
  queue.add(pending, v => { done = v; });
  queue.finish(); assert.equal(done, null);
  assert.equal(jobs.pending.size, 0);
});

test('worker support topology agrees with the synchronous solver', () => {
  const field = new Stones();
  field.build('tower', 3, 5);
  const got = supportNet(field.own[0]), expected = field.net(0);
  assert.deepEqual(got.beside, expected.beside);
  assert.deepEqual(got.grip, expected.grip);
});

test('rewind only shares complete matching crater prefixes, with bounded retention', () => {
  const b = new Breach({ root: new THREE.Group() });
  const list = [];
  for (let i = 0; i < 26; i++) {
    list.push({ x: 5, z: 5, r: 1, depth: 0.1, floor: 0, keep: [] });
    b.remember([...list], landOf(list));
  }
  assert.equal(b.surfaces.length, 20);
  const prefix = list.slice(0, 20);
  assert.equal(b.reuse(prefix), true);
  assert.equal(landOf(prefix), b.surfaces.find(r => r.list.length === 20).land);
  assert.equal(b.reuse([{ ...prefix[0] }, ...prefix.slice(1)]), false);
  assert.equal(b.reuse(list.slice(1)), false);
});

test('late wave predictions cannot outlive an impact, a move, ice, or a changed bed', () => {
  const w = new Waves({ n: 16 });
  let cancelled = 0;
  w.gpu = { invalidate: () => cancelled++, apply: () => false };
  w.begin(0, 0, () => ({ bed: -1, level: 0 }));
  w.press({ x: 0, z: 0, r: 2, head: 0.2 });
  w.freeze(0, 0, 1); w.crack(0, 0, 1);
  w.read(() => ({ bed: -2, level: 0 }));
  w.update(1 / 60);
  assert.equal(w.time, 1 / 60);
  assert.ok(w.h.every(Number.isFinite));
  w.stop();
  assert.equal(cancelled, 7);
});
