import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { HALL, world } from './helpers/spell-world.mjs';
import { CAST, FORMS, GIFT, GROW, blowsOf, emblemOf, formOf, holePull, holeSize, sizeOf, tornadoStep } from '../src/world/great-forms.js';
const { GreatView, LOOKS } = await import('../src/world/great-view.js');
const { GreatSpells } = await import('../src/combat/great-spells.js');
const { entryData } = await import('../src/ui/quickslots.js');

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ~ ${b}`);
const fx = (code, data_id = 0, value1 = 1) => ({ code, data_id, value1, value2: 0 });
const sk = (o = {}) => ({ id: 500, scope: 1, repeats: 1, hit_type: 2, mp_cost: 20, effects: [], ...o, damage: { type: 1, element_id: 0, ...o.damage } });

test('a skill shows as what its own data says it is, never by its name', () => {
  const is = (o, style, form, more) => assert.equal(formOf(sk(o), { style, ...more }), form);
  is({ scope: 2 }, 'dark', 'hole'); is({}, 'dark', 'implode'); is({ scope: 6 }, 'dark', 'rain');
  is({ scope: 2 }, 'fire', 'inferno'); is({}, 'fire', 'pillar'); is({}, 'wind', 'tornado'); is({}, 'ice', 'glacier'); is({}, 'thunder', 'thunder');
  is({ scope: 2, repeats: 4 }, 'soul', 'beam'); is({}, 'soul', 'nova'); is({ scope: 6, mp_cost: 80 }, 'soul', 'stars');
  is({ damage: { type: 5 } }, 'dark', 'drain'); is({ scope: 2, hit_type: 1 }, 'arcane', 'sweep');
  // (no magic: as the weapon in the hand goes, or by its strokes)
  is({ hit_type: 1 }, 'arcane', 'cleave'); is({ hit_type: 1, mp_cost: 5 }, 'arcane', 'slash'); is({ hit_type: 1, repeats: 3 }, 'arcane', 'combo');
  is({ hit_type: 1, mp_cost: 5 }, 'arcane', 'claw', { weapon: 2 }); is({ hit_type: 1 }, 'arcane', 'thrust', { weapon: 3 }); is({ hit_type: 0 }, 'arcane', 'bash', { weapon: 9 }); is({ hit_type: 1, repeats: 3 }, 'arcane', 'combo', { weapon: 8 });
  is({ damage: { type: 0 } }, 'arcane', 'cloud', { brings: 'poison' }); is({ damage: { type: 0 } }, 'arcane', 'slumber', { brings: 'sleep' });
  is({ damage: { type: 0 }, effects: [fx(32, 6)] }, 'arcane', 'dial'); is({ damage: { type: 0 }, effects: [fx(32, 2)] }, 'arcane', 'curse');
  // those that help
  is({ scope: 11, damage: { type: 3 } }, 'arcane', 'garden'); is({ scope: 9, damage: { type: 0 }, effects: [fx(22, 1)] }, 'arcane', 'dawn');
  is({ scope: 11, damage: { type: 4 } }, 'arcane', 'spring'); is({ scope: 7, damage: { type: 0 }, effects: [fx(22, 5)] }, 'arcane', 'cleanse');
  is({ scope: 7, damage: { type: 0 }, effects: [fx(31, 2)] }, 'arcane', 'bless'); is({ scope: 7, damage: { type: 0 }, effects: [fx(31, 6)] }, 'arcane', 'haste'); is({ scope: 11, damage: { type: 0 }, effects: [fx(21, 5)] }, 'arcane', 'ward');
  // the plain blow, a gun's round, something thrown: as they always were; a number the game is known by goes first
  is({ id: 1 }, 'fire', null); is({}, 'bullet', null); is({}, 'knife', null); is({}, 'fire', 'moon', { known: 'moon' });
  assert.equal(emblemOf(sk({ effects: [fx(31, 3)] })), 1); assert.equal(emblemOf(sk({ effects: [fx(31, 2), fx(31, 3)] })), 4);
});

test('every form has its numbers, its look and - going instead of the shot - its deed', () => {
  assert.deepEqual(Object.keys(LOOKS).sort(), Object.keys(FORMS).sort());
  for (const f of Object.values(FORMS)) assert.ok(f.life > 0);
  // (its own fields must not hide the ways of its class)
  const g = new GreatSpells({}), own = Object.keys(g);
  for (const k of Object.getOwnPropertyNames(GreatSpells.prototype)) assert.ok(!own.includes(k), k);
});

test('a hole opens and shuts, a held spell grows, a storm keeps off walls', () => {
  near(holeSize(0), 0); near(holeSize(CAST.hole.life), 0); near(holeSize(1.5), 1);
  assert.equal(holePull(CAST.hole.reach + 1, 1.5), 0); assert.ok(holePull(1, 1.5) > holePull(4, 1.5));
  near(sizeOf(0), 1); near(sizeOf(GROW.full * 2), GROW.most);
  const s = { x: 0, z: 0, a: 0, t: 0, side: 1 };
  for (let i = 0; i < 200; i++) { s.t += 0.05; tornadoStep(s, 0.05, { open: (a, b) => b.x < 3 }); }
  assert.ok(s.x < 3);
});

// ---- no spell strikes more or less than the game has it ------------------------------------------------------
const ROW = [['hole', 'dark'], ['tornado', 'wind'], ['inferno', 'fire'], ['thunder', 'thunder'], ['glacier', 'ice'], ['beam'], ['rain'], ['stars'], ['swarm'], ['moon'], ['breath', 'fire']];
function forced(w, obj, form) { w.great.known.set(obj, form); return obj; }
for (const [form] of ROW) {
  test(`${form}: one, some at random, or all are struck as often as the skill says`, t => {
    for (const [scope, repeats, want] of [[1, 1, [1, 0, 0]], [1, 3, [3, 0, 0]], [2, 1, [1, 1, 1]], [2, 2, [2, 2, 2]], [5, 2, 6]]) {
      const w = world(t, HALL); w.pc.fx = 4; w.pc.fy = 6; w.look.x = 7; w.look.y = 6;
      const foes = [w.enemy(7, 6), w.enemy(7.8, 6.2), w.enemy(7.3, 5.4)], obj = forced(w, w.skill(500, { scope, repeats }), form);
      assert.equal(w.cast(obj, 7, 6, { enemy: foes[0], foes }), true);
      w.go(9);
      const got = foes.map(e => w.struck.filter(s => s.e === e).length);
      if (Array.isArray(want)) assert.deepEqual(got, want, `${form} scope ${scope} x${repeats}`);
      else assert.equal(got.reduce((a, b) => a + b), want, `${form} scope ${scope} x${repeats}`);
      assert.ok(w.struck.every(s => s.v === w.struck[0].v), 'each a whole blow');
      assert.equal(w.great.live.length, 0);
    }
  });
}

test('a boss is struck and stays where it is; a common foe is carried, and set free again', t => {
  const w = world(t, HALL); w.pc.fx = 3; w.pc.fy = 6;
  const boss = w.enemy(9, 6, { boss: true }), foe = w.enemy(9.8, 6.4), obj = forced(w, w.skill(501, { scope: 2 }), 'hole');
  w.look.x = 9; w.look.y = 6; w.cast(obj, 9, 6);
  let held = false; w.go(4, false, () => { held ||= w.great.holds(foe); });
  assert.deepEqual([boss.fx, boss.fy], [9, 6]); assert.ok(held); assert.ok(!foe.swept);
  assert.deepEqual([boss, foe].map(e => w.struck.filter(s => s.e === e).length), [1, 1]);
});

test('looked over, a low one in the way is still the one meant - not one aside, nor behind a wall', t => {
  const w = world(t, HALL); w.pc.fx = 3; w.pc.fy = 6;
  const aside = w.enemy(6, 8), low = w.enemy(8, 6, { h: 1.1 }), obj = forced(w, w.skill(513), 'thunder');
  w.cast(obj, 14, 6); assert.equal(w.great.live[0].target, low); w.go(3);
  assert.deepEqual([aside, low].map(e => w.struck.filter(s => s.e === e).length), [0, 1]);
  low.alive = false; w.great.clear(); w.cast(obj, 14, 6); assert.equal(w.great.live[0].target, null);
});

test('nothing is drawn through a wall', t => {
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? r.slice(0, 10) + '#' + r.slice(11) : r)), w = world(t, rows);
  w.pc.fx = 3; w.pc.fy = 6; const foe = w.enemy(11.4, 6), obj = forced(w, w.skill(502, { scope: 2 }), 'hole');
  w.cast(obj, 8.6, 6); w.go(4);
  assert.ok(foe.fx > 10.5);
});

test('while the game waits, so does the spell; a map left behind takes it along', t => {
  const w = world(t, HALL), foe = w.enemy(8, 6), obj = forced(w, w.skill(503, { scope: 2 }), 'inferno');
  w.cast(obj, 8, 6); w.go(5, true);
  assert.equal(w.struck.length, 0); assert.equal(w.great.live[0].t, 0);
  foe.swept = w.great.live[0]; w.great.clear();
  assert.equal(w.great.live.length, 0); assert.equal(foe.swept, null); assert.ok(w.views.every(v => v.gone));
});

test('turned off, in co-op or on a stage the skill goes as it always did', t => {
  const w = world(t, HALL), obj = forced(w, w.skill(504, { scope: 2 }), 'hole');
  assert.ok(w.great.goes(obj));
  for (const [k, v] of [['settings', { greatSpells: false }], ['coop', { active: true }], ['terrain', { set: {} }]]) {
    const old = G[k]; G[k] = v;
    assert.equal(w.cast(obj, 8, 6), false, k); w.great.lands(obj, w.at(8, 6)); w.great.gives(obj);
    assert.equal(w.great.live.length, 0, k); G[k] = old;
  }
});

test('dead before a blow falls: nothing more is struck', t => {
  const w = world(t, HALL); w.enemy(8, 6);
  w.cast(forced(w, w.skill(505, { scope: 2, repeats: 4 }), 'inferno'), 8, 6); w.combat.playerDead = true; w.go(4);
  assert.equal(w.struck.length, 0); assert.equal(w.great.live.length, 0);
});

test('a shot that lands is seen once for all it strikes, and strikes nothing itself', t => {
  const w = world(t, HALL), a = w.enemy(8, 6), b = w.enemy(9, 6), all = forced(w, w.skill(506, { scope: 2 }), 'cloud'), one = forced(w, w.skill(507), 'pillar');
  w.great.lands(all, w.at(8, 6), 2, a); w.great.lands(all, w.at(9, 6), 2, b); assert.equal(w.great.live.length, 1);
  w.great.lands(one, w.at(8, 6), 1, a); w.great.lands(one, w.at(9, 6), 1, b); assert.equal(w.great.live.length, 3);
  w.go(4); assert.equal(w.struck.length, 0); assert.equal(w.great.live.length, 0);
});

test('a healing light mends what is broken about one; a cleansing one only clears the ground', t => {
  const w = world(t, HALL), done = [];
  w.combat.breach = { on: true, fill: (...a) => done.push(['fill', a[2]]) }; w.combat.breakables = { on: true, regrow: (...a) => done.push(['regrow', a[2]]), blast() {} };
  w.great.gives(forced(w, w.skill(508, { scope: 11, damage: { type: 3 } }), 'garden'));
  assert.deepEqual(done, [['fill', GIFT.garden.reach], ['regrow', GIFT.garden.reach]]);
  const cells = new Map([['a', { x: 1, y: 1 }], ['b', { x: 15, y: 9 }]]);
  w.combat.groundMagic = { on: true, field: { cells, scorched: new Map([['c', { x: 1, y: 1 }]]), revision: 0 } };
  w.great.gives(forced(w, w.skill(509, { scope: 11, damage: { type: 0 } }), 'cleanse'));
  assert.equal(done.length, 2); assert.deepEqual([...cells.keys()], ['b']); assert.equal(w.combat.groundMagic.field.scorched.size, 1);
});

test('lightning runs down a storm; a hole swallows one and pays what it still owed', t => {
  const w = world(t, HALL); w.pc.fx = 3; w.pc.fy = 6; w.look.x = 6; w.look.y = 6;
  const foe = w.enemy(6, 6, { boss: true }), storm = forced(w, w.skill(510, { repeats: 3 }), 'tornado');
  w.cast(storm, 6, 6, { enemy: foe }); const s = w.great.live[0];
  w.cast(forced(w, w.skill(511), 'thunder'), 6, 6, { enemy: foe }); w.go(1); assert.equal(s.whirl, 'thunder');
  w.cast(forced(w, w.skill(512, { scope: 2 }), 'hole'), 5, 6); w.go(6);
  assert.ok(s.gone); assert.equal(w.struck.length, 3 + 1 + 1);
});

test('every form begun keeps its colours, whatever way it goes', t => {
  const w = world(t, HALL);
  for (const form of Object.keys(FORMS)) {
    const obj = forced(w, w.skill(600, { scope: 2 }), form); w.great.clear();
    if (CAST[form]) w.cast(obj, 8, 6); else if (GIFT[form]) w.great.gives(obj); else w.great.lands(obj, w.at(8, 6), 2);
    assert.ok(w.great.live[0].ca.isColor && w.great.live[0].cb.isColor, form);
  }
});

test('blows: the skill\'s own number', () => {
  assert.deepEqual(blowsOf(sk({ scope: 5, repeats: 2 })), { each: 2, all: 6 }); assert.deepEqual(blowsOf(sk({ scope: 2, repeats: 4 })), { each: 4, all: 4 });
});

test('a slot kept from the invented spells is an empty one', () => { assert.equal(entryData({ kind: 'big', id: 'hole' }) || null, null); });

test('each look is made, moves and is let go; no light is declared twice', t => {
  const old = G.settings; G.settings = { ...old }; t.after(() => { G.settings = old; });
  const v = new GreatView(new THREE.Group()), list = [{ x: 1, y: 0, z: 0, t: 0, k: 1, a: 1, lean: 0.2, seed: 3 }, { x: 0, y: 0, z: 1, t: 0.2, k: 1, a: 1, lean: 0, seed: 5 }];
  const live = Object.keys(FORMS).map(form => ({ form, obj: { mp_cost: 30 }, t: 0, k: 1, x: 0, y: 0, z: 0, life: FORMS[form].life, ca: new THREE.Color(0xff8040), cb: new THREE.Color(0xffffff), arms: 5, turn: 1, side: 1, seed: 1, emblem: 0, dx: 1, dz: 0, len: 4, up: 1, scope: 2,
    from: new THREE.Vector3(1, 1, 1), to: { x: 2, y: 1, z: 0 }, list, bolts: [{ x: 0, y: 0, z: 0, t: 0.1, seed: 2 }], high: 2, rise: 0.2 }));
  v.update(0, live);
  v.root.traverse(o => {
    const m = o.material; if (!m?.uniforms) return;
    assert.ok(o.renderOrder < 900, 'never over the status window');
    for (const src of [m.vertexShader, m.fragmentShader]) for (const k of Object.keys(m.uniforms)) {
      // (how deep the ground was dug is asked where a mark is laid down, not where it is painted)
      if (k.startsWith('dug') && src === m.fragmentShader) { assert.ok(!src.includes(k)); continue; }
      const all = src.match(new RegExp(`\\b(?:float|int|sampler2D|vec2|vec3|vec4)\\s+(?:[A-Za-z0-9_]+(?:\\s*=[^,;(){}]*)?,\\s*)*${k}\\b\\s*(?=[;,=])`, 'g')) || [];
      assert.equal(all.length, 1, `${k} declared ${all.length} times: ${all.join(' | ')}`);
    }
  });
  for (let i = 0; i < 80; i++) { for (const s of live) s.t += 0.1; v.update(0.1, live.filter(s => s.t < s.life)); }
  assert.equal(v.shown.size, 0);
  v.root.traverse(o => { if (o.isMesh) for (const n of [...o.position, ...o.scale]) assert.ok(Number.isFinite(n)); });
  v.dispose(); assert.equal(v.root.parent, null);
});
