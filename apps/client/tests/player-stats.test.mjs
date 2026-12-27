import test from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { GameActor, GameState } from '../src/game/state.js';
import { blastRadii, impact } from '../src/combat/impact.js';

globalThis.addEventListener ||= () => {};
const { Coop } = await import('../src/network/coop.js');
const base = [100, 50, 10, 10, 10, 10, 40, 5];
const edits = [200, 100, 65, 7, 125, 12, 55, 8];
function setup(t) {
  const saved = { ...G }, data = { ...$data };
  t.after(() => { Object.assign(G, saved); Object.assign($data, data); });
  Object.assign($data, {
    actors: [null, { id: 1, features: [], equips: [], note: '' }],
    classes: [null, { features: [], params: { xsize: 8, ysize: 2, data: [...base, ...base] } }],
    weapons: [null, { features: [], params: [0, 0, 100, 0, 0, 0, 0, 0] }],
    states: [null],
  });
  G.state = new GameState();
  G.coop = Object.create(Coop.prototype);
  G.state.party.actors = [1];
  const a = G.state.actor(1);
  a.hp = 35; a.mp = 20;
  return a;
}
const stats = a => base.map((_, i) => a.param(i));
const unchanged = () => Array(8).fill(null);

const opening = [450, 90, 16, 16, 16, 16, 32, 32];
const second = [500, 100, 17, 17, 17, 17, 35, 35];
function openingGame(t) {
  setup(t);
  $data.system = { party_members: [1], start_map_id: 185 };
  $data.actors[1] = { id: 1, class_id: 13, equips: [], features: [], note: '<限界変動:2,99999>' };
  $data.actors[2] = { id: 2, class_id: 1, equips: [], features: [] };
  const table = first => ({ xsize: 8, ysize: 3, data: new Int16Array([...base, ...first, ...second]) });
  $data.classes[12] = { params: table(opening) };
  $data.classes[13] = {
    params: table([9999, 9999, 600, 600, 999, 600, 999, 999]),
    features: [{ code: 51, data_id: 1 }, ...[0, 2, 3, 4, 5, 6, 7].flatMap(data_id =>
      [9, data_id === 3 ? 4 : 3].map(value => ({ code: 21, data_id, value })))],
    learnings: [{ level: 2, skill_id: 3 }],
  };
  G.state = new GameState();
  G.state.newGame();
  return G.state.party.leader();
}

test('the opening actor grows into the shared level-two row and retains skills and equipment rights', t => {
  const a = openingGame(t);
  assert.deepEqual(stats(a), opening);
  assert.deepEqual([a.hp, a.mp, a.bareParam(2)], [450, 90, 16]);
  assert.ok(a.featuresSet(51).includes(1));
  a.changeExp(a.expForLevel(2));
  assert.deepEqual(stats(a), second);
  assert.ok(a.skills.includes(3));
  assert.equal($data.classes[13].params.data[8], 9999);
  assert.equal($data.classes[13].features.length, 15);
  G.state.party.addActor(2);
  G.state.party.removeActor(1);
  assert.deepEqual(stats(G.state.party.leader()), base);
});

test('a different class profile sharing the same IDs is left alone', t => {
  openingGame(t);
  $data.classes[13] = { ...$data.classes[13], features: [] };
  const a = new GameActor(1);
  assert.equal(a.openingActor, false);
  assert.equal(a.mhp, 9999);
});

test('legacy opening saves keep resource fractions and explicit stat edits through reload and growth', t => {
  openingGame(t);
  const save = G.state.toJSON(), raw = save.actors[0];
  delete raw.openingCurve;
  raw.hp = 89991; raw.mp = 3333;
  raw.playerStats = { offsets: [0, 0, 42 - 16200, 0, 0, 0, 0, 0], hp: raw.hp, mp: raw.mp };
  const state = GameState.fromJSON(save);
  const a = state.actor(1);
  assert.deepEqual([a.hp, a.mp, a.atk], [150, 30, 42]);
  const next = JSON.parse(JSON.stringify(state.toJSON()));
  assert.deepEqual([next.actors[0].hp, next.actors[0].mp], [89991, 3333], 'export uses original pools');
  const b = GameState.fromJSON(next).actor(1);
  assert.deepEqual([b.hp, b.mp, b.atk], [150, 30, 42]);
  b.changeLevel(2);
  assert.equal(b.atk, 43);
  b.applyStats(unchanged(), true);
  assert.deepEqual(stats(b), second);
});

test('original opening saves keep death and empty MP and do not affect selected backgrounds', t => {
  openingGame(t);
  const state = new GameState();
  const actors = [null, { class_id: 13, hp: 0, mp: 0 }, { class_id: 1, hp: 75, mp: 25 }];
  state.importRmSave(new Map([['actors', { data: actors }], ['party', { actors: [2] }]]), 'test');
  assert.deepEqual([state.actor(1).hp, state.actor(1).mp], [0, 0]);
  assert.deepEqual([state.actor(2).hp, state.actor(2).mp], [75, 25]);
  assert.deepEqual(state.party.actors, [2]);
});

test('solo adjustments persist, preserve pool fractions and reset without undoing growth', t => {
  const a = setup(t);
  assert.equal(a.toJSON().playerStats, undefined);
  assert.equal(a.applyStats(edits), true);
  assert.deepEqual(stats(a), edits);
  assert.deepEqual([a.hp, a.mp], [70, 40]);
  const save = JSON.parse(JSON.stringify(G.state.toJSON()));
  assert.deepEqual([save.actors[0].hp, save.actors[0].mp], [35, 20]);
  G.state = GameState.fromJSON(save);
  const loaded = G.state.party.leader();
  assert.deepEqual(stats(loaded), edits);
  assert.deepEqual([loaded.hp, loaded.mp], [70, 40]);
  loaded.addParam(2, 12);
  assert.equal(loaded.atk, 77);
  loaded.applyStats(unchanged(), true);
  assert.equal(loaded.atk, 22);
  assert.deepEqual([loaded.hp, loaded.mp], [35, 20]);
  assert.equal(loaded.toJSON().playerStats, undefined);
  assert.equal(a.atk, 65);
});

test('stats respect caps, reject bad edits atomically and never revive or refill empty pools', t => {
  const a = setup(t);
  for (const n of [0, 0.5, Infinity, a.paramMax(2) + 1]) {
    assert.equal(a.applyStats(edits.with(2, n)), false);
    assert.deepEqual(stats(a), base);
  }
  a.hp = a.mp = 0;
  a.applyStats(edits.with(1, 0).with(2, a.paramMax(2)));
  a.addParam(2, 5);
  a.applyStats(unchanged().with(1, 50));
  a.addParam(2, -5);
  assert.equal(a.atk, a.paramMax(2));
  assert.deepEqual([a.hp, a.mp], [0, 0]);
  const save = a.toJSON();
  save.playerStats.offsets = ['bad'];
  assert.deepEqual(stats(GameActor.fromJSON(save)), base);
});

test('edited offense and equipment still strengthen player magic and physical destruction', t => {
  const a = setup(t);
  G.breach = { chaos: { on: true } };
  const weak = blastRadii(34), light = impact(1);
  a.applyStats(edits);
  const strong = blastRadii(34), heavy = impact(1);
  assert.ok(strong.outer > weak.outer && strong.stone > weak.stone && strong.core > weak.core);
  assert.ok(heavy > light);
  a.equips[0] = { kind: 'weapon', id: 1 };
  assert.equal(a.atk, 165);
  assert.ok(impact(1) > heavy);
});

test('co-op suspends edits for guest and home, keeps resource shares and restores solo saves', t => {
  const a = setup(t);
  a.applyStats(edits);
  G.coop.setRole('guest');
  assert.deepEqual(stats(a), base);
  assert.deepEqual([a.hp, a.mp], [35, 20]);
  assert.equal(a.applyStats(edits), false);
  const saved = JSON.parse(JSON.stringify(G.state.toJSON()));
  G.coop.home = { state: G.state };
  G.state = GameState.fromJSON(saved);
  const guest = G.state.party.leader();
  assert.deepEqual(stats(guest), base);
  guest.hp = 25;
  G.coop.setRole(null);
  assert.deepEqual(stats(a), edits);
  assert.deepEqual([a.hp, a.mp, guest.hp], [70, 40, 50]);
  assert.equal(GameActor.fromJSON(saved.actors[0]).hp, 70);
});
