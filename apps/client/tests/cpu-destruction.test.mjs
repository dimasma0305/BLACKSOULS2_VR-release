import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { whole } from '../src/core/bit-by-bit.js';
import { prepareSurfaceCPU } from '../src/world/surface-cpu.js';
import { FLAT } from '../src/world/land.js';
import { packLand, unpackLand } from '../src/world/earth-buffers.js';
import { sandOf } from '../src/world/craters.js';
import { Stones } from '../src/world/stones.js';
import { StoneWorks } from '../src/combat/stoneworks.js';
import { Solids } from '../src/world/rigid-world.js';
import { Water } from '../src/world/water.js';

test('committed sand and protected tiles match JS across interleaved WASM previews and a rewind branch', async () => {
  const hit = x => sandOf({x, z: 8, r: 12, floor: 0, depth: 5, keep: [[4, 4, true], [6, 5, false]]}, i => i < 9);
  const a = hit(10), b = hit(12);
  const base = whole(FLAT.with(a)), before = packLand(base), expected = whole(base.with(b));
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('../src/world/surface.wasm', import.meta.url))));
  const job = base.with(b);
  let n = 0, result;
  do {
    result = job.next();
    if (++n % 12 === 0) FLAT.impact(a);
  } while (!result.done);
  assert.deepEqual(result.value.tiles, expected.tiles);
  assert.deepEqual(packLand(base), before);
  const changes = packLand(result.value, b, base);
  assert.deepEqual(packLand(unpackLand(changes, base)), packLand(expected));
  assert.deepEqual(whole(base.with(b)), expected);
  assert.equal(result.value.tile(4,4).none, true);
});

test('sparse blast visits each stone once in row order and rewind invalidates on new losses', () => {
  const f = new Stones();
  f.build('hut', 40, 35);
  f.build('wall', 2, 7);
  const all = f.standing();
  f.time = 2;
  const blast = () => f.blast({x: 7, y: 2, z: 12}, 10000);
  const { out, fell } = blast();
  assert.equal(out.length, all);
  assert.equal(fell.length, 0);
  assert.equal(out[0].b, 1);
  assert.equal(f.standing(), 0);
  assert.equal(f.restore(3), 0);
  assert.equal(f.restore(2.01), 0);
  assert.equal(f.restore(2), all);
  assert.equal(f.restore(1), 0);
  f.time = 1;
  f.clearCell(2, 7);
  assert.ok(f.restore(1) > 0);
  assert.equal(f.standing(), all);
  f.build('tower', 20, 16);
  assert.equal(blast().out.length, f.all.size);
});

test('only dirty colliders change and full destruction, rewind and regrowth replace them', () => {
  const field = new Stones(), seen = [];
  field.build('tower', 2, 2);
  field.build('hut', 42, 40);
  const w = Object.assign(Object.create(StoneWorks.prototype), {
    field, firm: new Map(), stood: -1,
    solids: {on: true, stand: (id, shapes) => seen.push([id, shapes.length])}
  });
  w.stand();
  const initial = new Map(seen);
  seen.length = 0;
  field.time = 4;
  field.blast({x: 5, y: 2, z: 5}, 15);
  w.stand();
  assert.ok(seen.length && seen.length < initial.size);
  assert.ok(seen.every(([, n]) => !n));
  const removed = seen.map(([id]) => id).sort();
  for (const mode of ['restore', 'regrow']) {
    seen.length = 0;
    if (mode === 'restore') field.restore(4);
    else field.regrow(5, 5, 20);
    w.stand();
    assert.deepEqual(seen.map(([id]) => id).sort(), removed);
    assert.ok(seen.every(([id, n]) => initial.get(id) === n));
    field.blast({x: 5, y: 2, z: 5}, 15);
    w.stand();
  }
});

test('repeated sweeps reuse a contact only until dig or the next dispatch', () => {
  let height = 0;
  const s = new Solids({floorAt: () => height});
  const body = {p1: {x: 3, z: 3}, v: {x: 0, z: 0}, reach: 0.1};
  s.installPatch = () => [];
  const patch = s.patch.bind(s);
  let probes = 0;
  s.patch = (...args) => { probes++; patch(...args); };
  s.beginSweep();
  s.feel(body); s.feel(body);
  assert.equal(probes, 1);
  height = -3;
  s.dig(3, 3, 1);
  s.feel(body);
  assert.equal(s.patches.get(0).h[0], -3);
  s.beginSweep();
  s.feel(body);
  assert.equal(probes, 3);
  body.v.x = -100;
  s.feel(body);
  assert.ok(s.patches.has(-65536));
});

test('frozen piles reconnect from the bottom and unsupported cycles fall together', () => {
  const s = new Solids({floorAt: () => 0}), rows = [];
  for (let i = 0; i < 100; i++) {
    const b = {body: {}, frozen: true, support: new Set()};
    rows.push(b); s.frozen.add(b); s.all.add(b);
  }
  for (let i = 0; i < 99; i++) rows[i].support.add(rows[i + 1]);
  rows[99].support.add('ground');
  s.touching = b => b.support;
  const falling = [];
  s.doubt = b => falling.push(b);
  s.audit(100);
  assert.equal(falling.length, 0);
  rows[99].support = new Set([rows[98]]);
  rows[99].on = null;
  s.audit(100);
  assert.deepEqual(falling, rows);
});

test('a wave cannot wet a dry crater beyond a lake or lower an exposed land tile twice', () => {
  const water = Object.assign(Object.create(Water.prototype), {
    group: {}, w: 8, h: 8, byCell: new Map([[0, {level: 0}]]), spots: new Map(),
    waves: {on: true, at: () => ({level: 1, y: -2, vx: 2})},
    strikes: [{x: 3, z: 3, r: 9, reach: 11, depth: 2}], cellAt: () => null
  });
  assert.equal(water.at(0.5, 0.5).vx, 2);
  assert.equal(water.at(3, 3), null);
  assert.equal(water.deeper(3, 3), 0);
});

test('partial rewind restores a cut even after crossing an empty interval and recasting', () => {
  const f = new Stones();
  f.build('tower', 2, 2);
  const count = f.standing();
  f.time = 1;
  const cut = () => f.sever([0, 1, 0, 1.25], () => true);
  assert.ok(cut().cut.length > 0);
  const broken = f.standing();
  assert.ok(broken < count);
  f.time = 3;
  f.blast({x: 6, y: 1, z: 6}, 80);
  assert.equal(f.standing(), 0);
  assert.ok(f.restore(3));
  assert.equal(f.standing(), broken);
  assert.equal(f.restore(2), 0);
  assert.ok(f.restore(1));
  assert.equal(f.standing(), count);
  assert.ok(f.own[0].every(s => !s.parts));
  f.time = 0.5;
  assert.ok(cut().cut.length > 0);
  assert.equal(f.standing(), broken);
  assert.ok(f.restore(0.5));
  assert.equal(f.standing(), count);
});

test('bulk rewind crack marks and dirty chunks match the per-stone algorithm',()=>{
  const f=new Stones();
  f.build('tower',2,2);
  const missing=f.own[0].filter((s,i)=>i%5!==0);
  assert.ok(missing.length>96);
  for(const s of missing) s.gone=1;
  const result=fn=>{
    f.collisions.clear(); f.stale.clear();
    for(const s of f.own[0]) s.hurt=false;
    fn();
    return [f.own[0].map(s=>s.hurt),[...f.collisions],[...f.stale]];
  };
  assert.deepEqual(result(()=>f.restoreCracks(0,missing)),result(()=>f.bruise(missing)));
});
