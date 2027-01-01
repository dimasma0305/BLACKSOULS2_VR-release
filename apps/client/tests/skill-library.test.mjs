import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { G } from '../src/core/globals.js';
import { blastRadii, footprint } from '../src/combat/impact.js';
import { CHEATS, canPay, chargedShare, cheatOf, defineSpells, enemyBlow, registerEffects, scaleNativeDamage, skillCosts, skillOf, spellType, spend, waveOf } from '../src/game/skill-library.js';
import { evalFormula } from '../src/game/rubyexpr.js';

test('early release earns partial damage and holding past full charge stops adding damage', () => {
  for (const id of ['fire', 'wind', 'singularity', 'gather', 'zenith', 'nadir']) {
    const c = cheatOf(id);
    const partial = chargedShare(c, 0.5);
    assert.equal(chargedShare(c, -0.01), c.opening, id);
    assert.ok(0 < c.opening && c.opening < partial && partial < c.share, id);
    assert.equal(chargedShare(c, 1.01), c.share, id);
  }
});

test('the mechanics guide lists each registered spell once with its base MP and upkeep', () => {
  const guide = readFileSync(new URL('../../../docs/game-mechanics.md', import.meta.url), 'utf8');
  const table = guide.split('| Spell ID |')[1].split('\n\n')[0];
  const rows = table.split('\n').slice(2).map(line => {
    const [, id, base, upkeep] = line.split('|').map(cell => cell.trim());
    return [id.replaceAll('`', ''), Number(base), upkeep === '—' ? 0 : Number(upkeep)];
  });
  assert.deepEqual(rows.sort(), CHEATS.map(c => [c.id, c.mp, c.upkeep || 0]).sort());
});

test('registration rejects invalid definitions and missing effects before any cast', () => {
  const fire = cheatOf('fire');
  assert.throws(() => defineSpells([fire, fire]), /unique id/);
  for (const change of [{ mp: 0 }, { upkeep: -1 }, { wait: Infinity }, { share: NaN }, { last: -1 },
    { knock: NaN }, { pass: 0 }, { squeeze: Infinity }, { way: 'other' },
    { payOnFull: true, full: 0 }, { all: true, upkeep: 1 }, { wave: [-1, 1, 1] }, { waveGain: 1 }]) {
    assert.throws(() => defineSpells([{ ...fire, ...change }]), /Invalid spell/);
  }
  assert.throws(() => registerEffects({}), /Missing spell effect/);
  assert.throws(() => { cheatOf('explosion').wave[0] = 500; }, TypeError);
  assert.throws(() => enemyBlow({ ...fire }, 1, {}), /Invalid spell hit/);
});

test('native IDs stay in the current database and only fixed native damage or drain needs scaling', () => {
  const skill = { id: 1, __class: 'RPG::Skill', damage: { type: 1, formula: '50' } };
  const db = [null, skill];
  assert.equal(skillOf('skill', 1, db), skill);
  assert.equal(skillOf('skill', 'fire', db), null);
  assert.equal(skillOf('cheat', 1, db), null);
  assert.equal(skillOf('cheat', 'fire', db).cheat, cheatOf('fire'));
  assert.equal(db.length, 2);
  for (const type of [1, 2, 5, 6]) assert.ok(scaleNativeDamage({ ...skill, damage: { type, formula: '50' } }));
  assert.equal(scaleNativeDamage({ ...skill, __class: 'RPG::Item' }), false);
  assert.equal(scaleNativeDamage({ ...skill, damage: { type: 3, formula: '50' } }), false);
  assert.equal(scaleNativeDamage({ ...skill, damage: { type: 1, formula: '4 * a.atk' } }), false);
});

test('native costs preserve the last HP and free casting spends nothing', () => {
  const a = { hp: 10, mp: 12, tp: 5, skillHpCost: () => 10, skillMpCost: s => s.mp_cost / 2 };
  const s = { mp_cost: 20, tp_cost: 4 };
  assert.equal(canPay(a, skillCosts(a, s)), false);
  a.hp++;
  spend(a, skillCosts(a, s, { free: true }));
  assert.deepEqual([a.hp, a.mp, a.tp], [11, 12, 5]);
  const costs = skillCosts(a, s);
  assert.equal(canPay(a, costs), true);
  spend(a, costs);
  assert.deepEqual([a.hp, a.mp, a.tp], [1, 2, 1]);
});

test('every spell respects live MP, offence, defence and wave limits at three stat tiers', t => {
  const old = G.breach;
  t.after(() => { G.breach = old; });
  G.breach = { chaos: { on: true } };
  const target = { def: 20, mdf: 60 };
  const waves = { explosion: 46, singularity: 35, gather: 46, zenith: 42, gaze: 17, spear: 28, vermilion: 20, nadir: 40, mind: 20, punch: 48, dragon: 26, drift: 24, crush: 56 };
  for (const [level, atk, mat] of [[1, 10, 8], [30, 80, 100], [99, 100000, 90000]]) {
    const actor = { level, atk, mat, mp: 100 };
    for (const c of CHEATS) {
      const s = skillOf('cheat', c.id);
      const quote = skillCosts(actor, s);
      assert.equal(quote.mp, c.all ? Math.max(c.mp, actor.mp) : c.mp); // (all: whatever there is)
      assert.equal(quote.upkeep, c.upkeep || 0);
      assert.equal(skillCosts(actor, s, { free: true }).mp, 0);
      const blade = ['armory', 'punch', 'flash', 'cleave', 'shrine', 'heaven', 'petals', 'trance', 'chamber'].includes(c.id);
      const specialty = blade ? 0.8 * atk + 0.2 * mat : 0.8 * mat + 0.2 * atk;
      const raw = 2 * (Math.max(atk, mat) + specialty), defense = blade ? target.def : target.mdf;
      const base = Math.max(raw / (1 + defense / 100), raw - 2 * defense);
      for (const share of [c.share, c.last, c.pass, c.squeeze, c.knock].filter(n => n !== undefined)) {
        const hit = enemyBlow(c, share);
        const expected = base * share;
        assert.ok(Math.abs(evalFormula(hit.damage.formula, actor, target) - expected) < 1e-6, c.id);
        // whom it lands on: never less than the blow itself, and never less than its part of their greatest HP
        for (const e of [{ boss: false }, { boss: true }]) for (const mhp of [1, 5e6]) {
          const v = evalFormula(enemyBlow(c, share, e).damage.formula, actor, { ...target, mhp }), part = c.fate ? mhp * c.fate[+e.boss] * share / c.share : 0;
          assert.ok(Math.abs(v - Math.max(expected, part)) <= 1e-5 * mhp + 1e-6, `${c.id} ${v} ${part}`);
        }
      }
      const wave = waveOf(c);
      assert.equal(wave?.[0], waves[c.id], c.id);
      if (!wave) continue;
      const gain = wave[0] - waveOf(c, 0)[0];
      assert.equal(waveOf(c, 0.5)[0], wave[0] - gain / 2);
      assert.equal(spellType(c), blade ? 1 : 2);
      const scale = footprint(spellType(c), actor), outer = Math.min(56, waves[c.id] * scale);
      assert.deepEqual(blastRadii(wave[0], scale), { outer, core: outer / 2, stone: outer * 0.75 });
    }
  }
});
