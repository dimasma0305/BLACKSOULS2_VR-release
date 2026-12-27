// Run from the repository root with Node 24. No game data or save is loaded.
// This times CPU simulation and rewind recording only. No renderer or WebGPU.
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { DestructionStats } from '../src/game/destruction-library.js';
import { Debris } from '../src/world/debris.js';
import { RewindMotion } from '../src/world/rewind-motion.js';

const floor = G.floorAt = () => 0, wall = () => -Infinity;
const eye = new THREE.Vector3(0, 1.6, 0);
const color = new THREE.Color(0x786752);
const samples = 9, frames = 90, dt = 1 / 60;
function run(tiered, mixed) {
  let seed = 13;
  const rand = () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
  const stats = new DestructionStats();
  G.combat = { destruction: stats };
  stats.begin(tiered ? eye : null);
  const debris = new Debris(new THREE.Group()), history = new RewindMotion();
  const body = { debris, time: 0 };
  const start = performance.now();
  for (let i = 0; i < 1200; i++) {
    const r = (mixed ? 3 + 48 * Math.sqrt(rand()) : 30 + 20 * rand());
    const a = rand() * Math.PI * 2;
    const p = new THREE.Vector3(r * Math.sin(a), 1 + rand() * 3, r * Math.cos(a));
    const v = new THREE.Vector3(rand() * 6 - 3, rand() * 6, rand() * 6 - 3);
    debris.throwBlock(p, v, mixed && i % 5 === 0 ? 0.31 : 0.06 + 0.1 * rand(), color);
  }
  const launch = performance.now();
  for (let f = 0; f < frames; f++) {
    body.time += dt;
    debris.update(dt, floor, wall);
    history.capture(body);
  }
  const end = performance.now();
  for (let f = 1; f <= 45; f++) history.play(body, body.time - f * dt);
  const back = performance.now();
  debris.dispose();
  return { full: stats.full, simple: stats.simple, visual: stats.visual,
    launchMs: launch - start, stepMs: (end - launch) / frames, rewindMs: (back - end) / 45 };
}
for (const mixed of [true, false]) {
  const rows = [[], []];
  for (let i = -3; i < samples; i++) for (const tier of [i & 1, 1 - (i & 1)]) {
    const result = run(tier, mixed);
    if (i >= 0) rows[tier].push(result);
  }
  console.log(mixed ? 'Mixed blast, 20% large pieces' : 'Distant fine chips');
  console.table(rows.map((list, tier) => ({ detail: tier ? 'tiered' : 'full',
    ...Object.fromEntries(Object.keys(list[0]).map(key => [key,
      +list.map(o => o[key]).sort((a,b) => a - b)[samples >> 1].toFixed(4)])) })));
}
