// Each weapon art is struck in its own way (world/art-moves.js): what is seen, the hand, the ground and the walls go by the same
// strokes, and the blows stay the skill's own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HALL, world } from './helpers/spell-world.mjs';
import { ART_MOVES, BLADE, drawn, moveOf } from '../src/world/art-moves.js';
import { BLADED, planes, rollOf, strokesOf, tears } from '../src/world/great-forms.js';
import { DOES, KINDS, cutsOf } from '../src/world/art-view.js';
import { GREAT_FORMS } from '../src/game/bs2ids.js';
import { DeskSwing, artMoves, cutAlong } from '../src/combat/deskswing.js';

// (Mow Down spins: a sweep by its kind of motion)
const FORM = { 81: 'sweep', ...GREAT_FORMS };
const at = (o = {}) => ({ x: 0, z: 0, dx: 0, dz: -1, turn: 1, k: 1, len: 9, ...o });
const as = (id, more) => at({ move: ART_MOVES[id], roll: rollOf(FORM[id], id), ...more });

test('every art with a way of its own is a blade\'s, no two are alike, and all they name is there', () => {
  const seen = new Set();
  for (const [id, m] of Object.entries(ART_MOVES)) {
    assert.ok(BLADED.has(FORM[id]), `${id} ${FORM[id]}`);
    const key = JSON.stringify([FORM[id], m]); assert.ok(!seen.has(key), id); seen.add(key);
    for (const o of [m, ...(m.strokes || []), ...(m.lines || [])]) if (o.look) assert.ok(o.look in BLADE, `${id} ${o.look}`);
    for (const d of m.spirits || []) { assert.ok(DOES[d.does], `${id} ${d.does}`); assert.ok(d.kind === 'pommel' || KINDS.includes(d.kind), `${id} ${d.kind}`); }
    if (m.glints) assert.ok(cutsOf(m.glints).length);
    assert.ok((m.draw || 0) <= 0.45, 'never drawn back for long');
  }
  assert.equal(moveOf('slash', 9999).plain, true); assert.equal(moveOf('thrust', 9999), null);
  assert.ok(new Set(Array.from({ length: 24 }, (_, i) => moveOf('slash', 200 + i).look)).size >= 3, 'the others differ as well');
});

test('the strokes seen, the planes they cut and the ground they open fall at one time and go one way', () => {
  for (const id of [83, 89, 105, 350, 317]) {
    const form = FORM[id], s = as(id), seen = strokesOf(form, s, 2), cut = planes(form, s, 2);
    for (const o of seen) assert.ok(cut.some(c => Math.abs(c.wait - o.wait) < 0.05 && Math.abs(Math.abs(Math.sin(c.roll)) - Math.abs(Math.sin(o.roll))) < 0.02), `${id}`);
    for (const c of tears(form, s, 2)) assert.ok(seen.some(o => Math.abs(c.wait - o.wait) < 1e-6), `${id}: torn when struck`);
  }
  const fan = tears('cut', as(171)); assert.equal(fan.length, 3, 'three winds, three cuts'); assert.equal(new Set(fan.map(o => o.way.toFixed(3))).size, 3);
  assert.equal(tears('cut', as(103)).length, 1, 'down and up along one line'); assert.equal(planes('cut', as(103)).length, 2);
  assert.equal(tears('cut', as(151)).length, 0, 'at the neck: the ground stays');
});

test('skills without strokes of their own are struck as before', () => {
  assert.equal(strokesOf('slash', at({ roll: -0.6 }), 4).length, 1); assert.equal(strokesOf('combo', at({ lead: 2 }), 3).length, 3);
  assert.deepEqual(strokesOf('thrust', at(), 3), []); assert.equal(drawn(at()), 0);
});

for (const id of Object.keys(ART_MOVES).map(Number)) test(`${id} (${FORM[id]}): as many blows as the skill has, none before it is drawn back`, t => {
  const w = world(t, HALL), e = w.enemy(4, 5), skill = w.skill(id, { hit_type: 1, scope: 1, repeats: 3, mp_cost: 4 }); w.great.form = () => FORM[id];
  const plan = w.great.swung(skill, new Map([[e, 1]]), 3);
  assert.equal(plan.length, 3); assert.ok(plan.every(o => o.e === e && o.wait >= drawn({ move: ART_MOVES[id] }) - 1e-9 && o.wait < 1.6), JSON.stringify(plan.map(o => o.wait)));
  w.great.strokes(skill)?.forEach(o => assert.ok(o.stab || Number.isFinite(o.roll)));
});

test('the hand goes through the strokes of an art, and a new blow takes over at once', () => {
  const m = new DeskSwing(), list = [{ wait: 0.4, roll: -Math.PI / 2, side: 1 }, { wait: 0.7, roll: 0.9, side: -1 }], seen = [];
  m.reset?.(); m.blade = true;
  assert.equal(m.play([], 0), false); assert.equal(m.play(list, 10), true); assert.ok(m.playing(10.1));
  for (let t = 10; t < 11.2; t += 1 / 60) if (m.playing(t) && m.cutting(null, 0, t)) seen.push(t - 10);
  assert.ok(seen.length > 4 && seen[0] > 0.3, 'it is held back first'); assert.ok(seen.some(t => t > 0.65) && !seen.some(t => t > 0.53 && t < 0.67), 'two strokes');
  assert.equal(m.playing(12), false);
  const moves = artMoves(list); for (let i = 1; i < moves.length; i++) assert.ok(moves[i].from >= moves[i - 1].end - 1e-9);
  const [rise, fall] = [cutAlong(1.2), cutAlong(-1.2)]; assert.ok(rise.to.y > rise.from.y && fall.to.y < fall.from.y);
});
