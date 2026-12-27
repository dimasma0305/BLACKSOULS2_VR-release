// Node 24. Run from the repository root. Optional argument is the old src
// directory. Both builds use the same workload, alternating execution order.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

async function fixture(src) {
  const get = file => import(new URL(file + '.js', src));
  const { FLAT } = await get('world/land');
  const { sandOf } = await get('world/craters');
  const { whole } = await get('core/bit-by-bit');
  const { Stones } = await get('world/stones');
  const { Solids } = await get('world/rigid-world');
  const { prepareSurfaceCPU } = await get('world/surface-cpu');
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('world/surface.wasm', src))));
  const field = new Stones();
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    field.build(['tower', 'hut', 'keep', 'spire'][i], 10 + i * 10, 10 + j * 10);
  }
  const count = field.standing();
  const bodies = Array.from({length: 256}, (_, i) => ({
    p1: { x: 24 + i % 16 * 0.4, z: 24 + (i >> 4) * 0.4 },
    v: { x: i % 7 - 3, z: i % 5 - 2 }, reach: 1 + i % 6
  }));
  const solver = new Solids({ floorAt: (x, z) => x - z });
  const simd = src.href === new URL('../src/',import.meta.url).href ? await get('world/destruction-cpu') : null;
  const page = simd?.physicsPage(bodies.length,20);
  if(page) for(const [i,b] of bodies.entries()) {
    page.state.set([0,b.p1.x,0,b.p1.z,0,0,0,1,b.v.x,0,b.v.z],i*20);
    page.radii[i]=b.reach;
  }
  // Only measure the CPU side of contact gathering, without Rapier stepping.
  solver.installPatch = () => [];
  return () => {
    const ms = {};
    function time(name, f) {
      const start = performance.now(), result = f();
      ms[name] = performance.now() - start;
      return result;
    }
    const plans = [33, 37, 41].map(x => sandOf({ x, z: 47, r: 28, floor: 0, depth: 6,
      keep: [[16, 24, true], [20, 22, false], [29, 31, true]] }, i => i < 24));
    const preview = time('preview', () => plans.reduce((a, p) => a.impact(p), FLAT));
    const land = time('terrain', () => plans.reduce((a, p) => whole(a.with(p)), FLAT));
    const losses = time('collapse', () => [10, 20, 30, 40].map((x, i) => {
      field.time = i + 1;
      const {out, fell} = field.blast({x: x * 1.5, y: 1, z: 30}, i === 3 ? 96 : 9);
      return [out.length, fell.length];
    }));
    assert.equal(field.standing(), 0);
    const restored = time('restore', () => {
      let n = 0;
      for (let frame = 180; frame >= 1; frame--) n += field.restore(frame / 30);
      return n;
    });
    assert.equal(restored, count);
    assert.equal(field.standing(), count);
    time('sweeps', () => {
      for (let frame = 0; frame < 180; frame++) {
        solver.time += 1 / 60;
        solver.beginSweep?.();
        if (!page || !simd.sweptPatches(solver,page,bodies.length,1/60,6)) {
          for (const b of bodies) solver.feel(b);
        }
      }
    });
    return {ms, preview: preview.tiles, land: land.tiles, losses, count, patches: [...solver.patches.keys()]};
  };
}

const runs = {after: await fixture(new URL('../src/', import.meta.url))};
if (process.argv[2]) runs.before = await fixture(pathToFileURL(resolve(process.argv[2]) + '/'));
const results = {};
for (let i = -3; i < 11; i++) {
  const order = Object.keys(runs);
  if (i % 2) order.reverse();
  const sample = {};
  for (const name of order) {
    const {ms, ...state} = runs[name]();
    sample[name] = state;
    if (i >= 0) (results[name] ||= []).push(ms);
  }
  if (i === -3) {
    if (sample.before) assert.deepEqual(sample.after, sample.before);
    console.log('standing, [direct, fallen], contact patches', sample.after.count, sample.after.losses, sample.after.patches.length);
  }
}
for (const [name, rows] of Object.entries(results)) {
  console.log(name, 'median ms', Object.fromEntries(Object.keys(rows[0]).map(k =>
    [k, +rows.map(r => r[k]).sort((a,b) => a-b)[5].toFixed(3)])));
}
