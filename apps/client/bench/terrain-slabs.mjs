// Node 24. Run with an optional path to a saved pre-change client src.
// These are CPU work times, not rendered frames or Rapier simulation times.
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

async function fixture(root) {
  const get = file => import(new URL('world/' + file + '.js', root));
  const { Slab, Slabs } = await get('slabs');
  const { scarGeometry } = await get('scars');
  const { landOf } = await get('land');
  const { dipOf } = await get('craters');
  const bed = {x: 30, z: 32, r: 16, depth: 5, floor: 0, keep: []};
  const mark = {...bed, kind: 'fire'};
  const cuts = Array.from({length: 7}, (_, i) => ({x:30,z:32,r:0.6,half:14,way:i*0.86,bow:0.7,lean:-0.4,depth:1,floor:0,keep:[]}));
  const history = [bed, ...cuts];
  landOf(history);
  const bank = (x,z) => x >= 30 && x < 33 ? {level:-0.09,y:-0.2,k:0.5} : null;
  const ok = (x,z) => z < 54 || x < 39;
  const ends = (x,z) => !ok(x,z);
  const options = {grid:{valid: (x,z) => x>=0 && z>=0}, cellPermissions:true, ends, lay:bank,
    calm:(x,z) => x < 28.5 || (x >= 34.5 && z < 52.5)};
  const stones = [];
  for(let i=0;i<12;i++) for(let j=0;j<4;j++) for(let k=0;k<10;k++) {
    stones.push({i,j,k,b:1,mat:0,floor:1.5});
  }
  return (compare) => {
    const ms = {};
    function time(key, f) {
      const start = performance.now(), result = f();
      ms[key] = performance.now() - start;
      return result;
    }
    const heights = time('trench', () => {
      const grid = new Float32Array(160 * 160);
      for (const c of cuts) for (let i=0; i<160; i++) for (let j=0; j<160; j++) {
        grid[i*160+j] += dipOf(c, 15+i*0.1875, 17+j*0.1875);
      }
      return grid;
    });
    const g = time('scorch', () => scarGeometry(mark, history, ok, options));
    const slabs = new Slabs({solids:{on:true,remove(){}},random:()=>0.37});
    const hits = [];
    for(let i=0; i<5; i++) {
      const slab = new Slab(stones);
      slabs.join(slab);
      hits.push([slab,slab.p.clone().addScalar((i-2)*0.25),8+i]);
    }
    time('fracture', () => {
      for (const hit of hits) assert.ok(slabs.crack(...hit));
    });
    const colliders = time('colliders', () => slabs.all.map(s=>s.shapes()));
    const state = compare && {heights, indices:g.index.array, attributes:
      Object.fromEntries(Object.entries(g.attributes).map(([k,v])=>[k,v.array])),
      bodies:slabs.all.map(s=>[s.home.toArray(),s.bulk,s.stones.map(o=>[o.i,o.j,o.k,o.parts])]), colliders};
    g.dispose();
    return {ms, state};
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
    const {ms, state} = runs[name](i === -3);
    sample[name] = state;
    if (i >= 0) (results[name] ||= []).push(ms);
  }
  if (i === -3) {
    if (sample.before) assert.deepEqual(sample.after, sample.before);
    console.log('triangles, bodies',sample.after.indices.length/3,sample.after.bodies.length);
  }
}
for (const [name, rows] of Object.entries(results)) {
  console.log(name, 'median ms', Object.fromEntries(Object.keys(rows[0]).map(k =>
    [k, +rows.map(r => r[k]).sort((a,b) => a-b)[5].toFixed(3)])));
}
