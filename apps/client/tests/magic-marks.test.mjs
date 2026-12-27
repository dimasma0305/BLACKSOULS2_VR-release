import test from 'node:test';
import assert from 'node:assert/strict';
import { MOST_STAINS, STAINS, STAIN_KINDS, left, setStains, stain } from '../src/world/stains.js';
import { SCAR_KINDS } from '../src/world/scars.js';
import { STONE, Stones } from '../src/world/stones.js';
import { StoneWorks, rehearsal } from '../src/combat/stoneworks.js';
import { G } from '../src/core/globals.js';

const at = (x, kind = 'fire', born = 0) => ({ x, y: 1, z: 0, r: 1, kind, born, seed: 1 });

test('every kind of magic that marks the ground marks what stands too, but wind and a blade', () => {
  assert.deepEqual(SCAR_KINDS.filter(k => !STAIN_KINDS[k]).sort(), ['gash', 'wind']);
  assert.equal(new Set(Object.values(STAIN_KINDS).map(k => k.n)).size, Object.keys(STAIN_KINDS).length);
  assert.deepEqual(stain([], at(0, 'wind')), []);
  assert.deepEqual(stain([], { ...at(0), r: 0 }), []);
});

test('a mark over one of its kind is that one again; another kind lies over it', () => {
  let list = stain([], at(0));
  list = stain(list, at(0.2, 'fire', 5));
  assert.equal(list.length, 1); assert.equal(list[0].born, 5); assert.ok(list[0].r > STAIN_KINDS.fire.wide);
  assert.equal(stain(list, at(0.2, 'ice', 6)).length, 2);
  for (let i = 0; i < 60; i++) list = stain(list, at(0, 'fire', 5 + i));
  assert.ok(list[0].r <= 5);
});

test('there are never more than the shaders have room for, and the oldest fades first', () => {
  let list = [];
  for (let i = 0; i < 40; i++) { list = stain(list, at(i * 20, 'fire', i * 0.01)); assert.ok(list.length <= MOST_STAINS); }
  assert.ok(list[0].ends !== undefined && list.at(-1).ends === undefined);
  const now = setStains(list, 0.4 + 5);
  assert.ok(now.length < list.length && now.every(s => s.ends === undefined));
  assert.equal(STAINS.stainCount.value, now.length);
});

test('frost melts, water dries, soot stays', () => {
  for (const kind of Object.keys(STAIN_KINDS)) {
    const s = stain([], at(0, kind))[0], { lasts } = STAIN_KINDS[kind];
    assert.equal(left(s, 1), 1); assert.equal(left(s, 1000), lasts ? 0 : 1, kind);
  }
  assert.deepEqual(setStains(stain([], at(0, 'ice')), 100), []);
  assert.equal(STAINS.stainCount.value, 0);
});

test('a light goes right through a wall, and leaves the rest of it standing', () => {
  const f = new Stones(); f.build('wall', 0, 0);
  const all = f.standing(), z = 1.5 * STONE, { out, fell } = f.bore(Array.from({ length: 8 }, (_, i) => ({ x: 2, y: 1.2, z: z - 1.4 + i * 0.4 })), 0.6);
  assert.ok(out.length >= 3 && out.length < 40);
  for (let j = 0; j < 3; j++) assert.equal(f.now(3, j, 2), false);
  assert.equal(f.standing(), all - out.length - fell.length); assert.ok(f.standing() > all * 0.8);
  assert.equal(new Set(out).size, out.length);
  assert.deepEqual(f.bore([{ x: 90, y: 1, z: 90 }], 1), { out: [], fell: [] });
});

test('a wind takes only stones that lie open, the topmost first, and no more than it is asked for', () => {
  const f = new Stones(); f.build('tower', 0, 0);
  const list = f.open(3, 3, 3, 9, () => 0);
  assert.equal(list.length, 9); assert.ok(list.every(s => !f.now(s.i, s.j, s.k + 1)));
  assert.deepEqual(f.open(80, 80, 3, 9), []);
});

function works(t) {
  const saved = { floorAt: G.floorAt, solidTopAt: G.solidTopAt, scenery: G.scenery, audio: G.audio };
  t.after(() => Object.assign(G, saved));
  Object.assign(G, { floorAt: () => 0, solidTopAt: () => -Infinity, scenery: null, audio: null });
  const view = { show() {}, slab() {}, drop() {}, place() {}, dispose() {} }, thrown = [];
  const w = new StoneWorks({ root: null, enemies: [] }, { view: () => view, debris: () => ({ throwBlock: (p, v) => thrown.push(v.clone()), update() {}, dispose() {} }), random: () => 0.5 });
  w.build('tower', 2, 2);
  return { w, thrown };
}

test('lightning finds the highest stone near and runs down to the ground', t => {
  const { w } = works(t), top = w.peak(4, 4, 2);
  assert.ok(top.y >= 14 * STONE); assert.equal(w.peak(60, 60, 2), null);
  assert.ok(w.split(top) > 10);
  assert.equal(w.field.at(top.x, top.y - 0.1, top.z), null); assert.equal(w.field.at(top.x, 0.2, top.z), null);
});

test('what a wind plucks goes up and round', t => {
  const { w, thrown } = works(t), before = w.field.standing(), n = w.pluck({ x: 6, y: 0, z: 6 }, 3, 5);
  assert.ok(n > 0 && n <= 5); assert.ok(w.field.standing() <= before - n);
  assert.ok(thrown.length && thrown.every(v => v.y > 0));
  assert.equal(w.pluck({ x: 90, y: 0, z: 90 }, 3, 5), 0);
});

test('the rehearsal ends, and touches nothing of the game', () => {
  const go = rehearsal();
  let n = 0;
  while (go()) assert.ok(++n < 60);
  assert.ok(n > 10); assert.equal(go(), false);
});

test('the drawings of lightning are made ready in parts, and are the same ones a scar asks for', async () => {
  const { BOLT, boltOf, readyBolt } = await import('../src/world/bolt-marks.js');
  const early = boltOf(0);
  let n = 0;
  while (readyBolt()) assert.ok(++n < 40);
  assert.ok(n >= BOLT.kinds - 1); assert.equal(boltOf(0).map, early.map);
  assert.equal(new Set([0, 1, 2, 3].map(i => boltOf((i + 0.5) / 13).map)).size, BOLT.kinds);
});

test('a mark is the same whether or not its calm places are felt for', async () => {
  const { scarGeometry, rehearseScars } = await import('../src/world/scars.js');
  const s = { x: 0, z: 0, floor: 0, r: 2, kind: 'fire', born: 0, seed: 1 }, ends = x => x >= 1.5;
  const make = calm => scarGeometry(s, [], x => !ends(x), { ends, calm }).attributes;
  const slow = make(null), fast = make(x => Math.floor(x / 1.5) < 0), at = (g, i) => `${g.position.getX(i).toFixed(3)},${g.position.getZ(i).toFixed(3)}`, all = new Map([...slow.soft.array].map((v, i) => [at(slow, i), v]));
  // (a calm place takes fewer points: those there are fade as the others do)
  assert.ok(fast.soft.count < slow.soft.count); fast.soft.array.forEach((v, i) => { if (all.has(at(fast, i))) assert.equal(v, all.get(at(fast, i))); });
  assert.ok([...slow.soft.array].some(v => v < 1) && [...fast.soft.array].some(v => v < 1) && [...fast.soft.array].some(v => v === 1));
  const go = rehearseScars(); let n = 1;
  while (go()) assert.ok(++n < 40);
});

test('large shoreline marks retain shared corners and wide indices across concurrent builds', async () => {
  const { scarSheet } = await import('../src/world/scars.js');
  const mark = { x: -3, z: 0, floor: 0, r: 15, kind: 'fire' };
  const lay = x => x < 0 ? { level: 0.2, y: 0, k: 1 } : null;
  const make = hasBank => scarSheet(mark, [], () => true, {
    lay, hasBank, ends: () => false, cellPermissions: true,
  });
  const a = make(), b = make(x => x < 0);
  let first, second;
  do {
    first = a.next(); second = b.next();
    assert.equal(first.done, second.done);
  } while (!first.done);
  const g = first.value;
  assert.ok(g.attributes.position.count > 65535);
  assert.ok(g.index.array instanceof Uint32Array);
  assert.equal(g.index.array.some(i => i >= 65535), true);
  assert.ok(g.index.array.every(i => i < g.attributes.position.count));
  assert.deepEqual(g.index.array, second.value.index.array);
  for (const name of ['position', 'uv', 'normal', 'soft'])
    assert.deepEqual(g.attributes[name].array, second.value.attributes[name].array);
});
