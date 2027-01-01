import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location ??= { search: '?lang=en' };
const { G } = await import('../src/core/globals.js');
const { cheatOf } = await import('../src/game/skill-library.js');
const { setLang, tr } = await import('../src/ui/i18n.js').then(m => ({ setLang: m.setLang || (() => {}), tr: m.tr }));
const { SpellEffects, activeSpell, activeSpells, paintSpellRows, spellRowsHeight, spellsKey, switchedOn } = await import('../src/ui/spell-effects.js');
const { entryStatus } = await import('../src/ui/quickslots.js');
const { spellRow } = await import('../src/ui/cheat-menu.js');
setLang('en');

function book(t) {
  const saved = { state: G.state, combat: G.combat, sandbox: G.sandbox, time: G.time, coop: G.coop, map: G.map };
  t.after(() => Object.assign(G, saved));
  const actor = { hp: 100, mhp: 100, mp: 100, mmp: 100, mcr: 1, atk: 50, mat: 50, level: 10 };
  const me = { on: true, live: [], armed: [], knives: [], oath: null, limit: null, trance: null, echo: null, mirage: null, still: null, down: false, downTill: 0, castClock: 0, cooling: () => 0 };
  G.state = { party: { leader: () => actor } }; G.combat = { cheat: me }; G.sandbox = null; G.time = 0; G.coop = null;
  const live = (id, more = {}) => { const s = { id, c: cheatOf(id), t: 0, life: Infinity, ...more }; me.live.push(s); return s; };
  return { actor, me, live, shown: id => activeSpell(id) };
}

test('nothing is listed while no spell goes on, or there is no book at all', t => {
  const { me } = book(t); assert.deepEqual(activeSpells(), []); assert.equal(spellRowsHeight(0), 0); me.live.push({ id: 'fire', c: cheatOf('fire'), t: 0, life: 1 }); assert.deepEqual(activeSpells(), [], 'a blow is not a state');
  G.combat = {}; assert.deepEqual(activeSpells(), []); G.combat = null; assert.deepEqual(new SpellEffects().update(0), []);
});

test('Return by Death reads Ready for as long as it stands, and warns when the next return is the last', t => {
  const { me, actor, shown } = book(t), c = cheatOf('return'); assert.equal(shown('return'), null); me.oath = { c };
  assert.equal(shown('return').value, tr('준비됨')); assert.ok(!shown('return').low); assert.equal(actor.mp, 100, 'to look costs nothing');
  actor.mp = c.toll; assert.ok(!shown('return').low); actor.mp = c.toll - 1; assert.equal(shown('return').value, tr('마지막 한 번')); assert.ok(shown('return').low);
  G.sandbox = { free: () => true }; assert.equal(shown('return').value, tr('준비됨'), 'free magic pays for any number');
});

test('what is paid by the second shows its price and warns before the bar is empty; fading, it is gone', t => {
  const { me, actor, live, shown } = book(t);
  for (const [id, slot] of [['infinity', 'limit'], ['trance', 'trance'], ['echo', 'echo']]) {
    const s = me[slot] = live(id), c = cheatOf(id); actor.mp = 100; assert.match(shown(id).value, new RegExp(String(c.upkeep))); assert.ok(!shown(id).low); actor.mp = c.upkeep * 5 - 1; assert.ok(shown(id).low, id); s.spent = true; assert.equal(shown(id), null, id);
  }
  actor.mp = 100; const g = live('giant'); assert.ok(shown('giant')); g.gone = true; assert.equal(shown('giant'), null); me.still = { back: 0 }; assert.ok(shown('time'));
});

test('what has an end counts down, what is set about is counted, and broken stone is not', t => {
  const { me, live, shown } = book(t), s = me.mirage = live('illusion', { life: 30, t: 0.5 }); assert.match(shown('illusion').value, /30/); assert.ok(shown('illusion').part > 0.9); s.t = 26; assert.match(shown('illusion').value, /4/); assert.ok(shown('illusion').low);
  const gates = [live('warp', { gate: true, life: 90, t: 30 }), live('warp', { gate: true, life: 90, t: 30 })]; live('warp', { life: 1 }); assert.match(shown('warp').value, /60/); gates.forEach(q => { q.spent = true; }); assert.equal(shown('warp'), null, 'the hand that opens them is no gate');
  me.knives.push({}, {}, { spent: true }); assert.equal(shown('mark').value, '×2'); me.armed.push({}); assert.ok(shown('bomb')); me.armed[0].gone = true; assert.equal(shown('bomb'), null);
  const a = live('forge', { shapes: [{}, { gone: true }] }); live('forge', { shapes: [{}] }); assert.equal(shown('forge').value, '×2'); a.shapes[0].gone = true; assert.equal(shown('forge').value, '×1');
  const army = live('arise', { list: [] }); assert.equal(shown('arise'), null); army.list.push({}, {}, {}); assert.equal(shown('arise').value, '×3');
  const fire = live('pyre', { on: new Map(), list: [], held: false }); assert.equal(shown('pyre'), null); fire.on.set({ alive: true }, 1).set({ alive: false }, 1); assert.equal(shown('pyre').value, '×1');
  Object.assign(me, { down: true, downTill: 4, castClock: 1 }); assert.match(shown('explosion').value, /3/); assert.equal(shown('explosion').name, tr('탈진'));
});

test('what has ended is said for a few seconds, whatever ended it, and never of another game', t => {
  const { me } = book(t), fx = new SpellEffects(), c = cheatOf('return'); me.oath = { c }; assert.equal(fx.update(1).length, 1); me.oath = null;
  let [r] = fx.update(2); assert.ok(r.over); assert.equal(r.value, tr('끝남')); assert.equal(fx.update(5).length, 1); assert.equal(fx.update(6.1).length, 0);
  me.oath = { c }; fx.update(7); me.oath = null; fx.update(8); me.oath = { c }; r = fx.update(8.5); assert.equal(r.length, 1); assert.ok(!r[0].over, 'cast again it stands');
  G.state = { party: G.state.party }; me.oath = null; assert.deepEqual(fx.update(9), [], 'another save');
});

test('quick slots and the spell list say that a spell runs', t => {
  const { me } = book(t), slot = id => entryStatus({ kind: 'cheat', id }, { cheat: cheatOf(id), name: cheatOf(id).name, icon_index: 1 }); assert.match(slot('return').sub, /MP/); assert.equal(spellRow(cheatOf('return')).reason, tr('사용 가능'));
  me.oath = { c: cheatOf('return') }; assert.ok(switchedOn('return')); assert.equal(slot('return').sub, tr('켜짐')); assert.ok(slot('return').lit && slot('return').ok); assert.ok(spellRow(cheatOf('return')).reason.startsWith(tr('발동 중')));
  me.knives.push({}); assert.ok(!switchedOn('mark')); assert.match(slot('mark').sub, /MP/, 'another throw still has its price'); assert.ok(spellRow(cheatOf('mark')).reason.includes('×1'));
});

test('the lines fit their height, and the panel is the same until one of them changes', () => {
  const rows = n => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, name: `Spell number ${i} with a long name to be cut`, value: '30s', icon: 1, color: '#ffffff', low: false, part: i % 2 ? 0.5 : null }));
  for (const n of [1, 7, 8, 9, 17]) {
    const texts = [], rects = [], ctx = { measureText: s => ({ width: String(s).length * 12 }), fillText: (s, x, y) => texts.push([s, y]), strokeText() {}, fillRect: (x, y, w, h) => rects.push(y + h) };
    paintSpellRows(ctx, rows(n), 0, { width: 512, font: 'x', drawIcon() {}, fitLabel: (c, s, w) => String(s).slice(0, Math.floor(w / 12)) }); const h = spellRowsHeight(n); assert.ok(Math.max(...rects, ...texts.map(q => q[1] + 8)) <= h, `${n}: ${h}`); assert.ok(h < 384);
    const more = texts.find(q => String(q[0]).startsWith('+')); assert.equal(more?.[0], n > 8 ? `+${n - 7}` : undefined);
  }
  const [a] = rows(1); assert.equal(spellsKey([a]), spellsKey([{ ...a, part: 0.3 }])); assert.notEqual(spellsKey([a]), spellsKey([{ ...a, value: '29s' }])); assert.notEqual(spellsKey([a]), spellsKey([{ ...a, over: true }]));
});
