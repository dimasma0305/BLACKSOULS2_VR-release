// Run from the repository root with Node 24. These are specified hit sequences,
// independent of aim, timing jitter, knockback, secondary terrain effects or HP caps.
import { CHEATS, cheatSkill, skillCosts } from '../src/game/skill-library.js';
globalThis.location = { search: '?lang=en' };
const { tr } = await import('../src/ui/i18n.js');
globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const combat = Object.create(CombatSystem.prototype);
const magic = new CheatMagic(combat);
// (no greatest HP: the blow alone. The part of it that a blow takes besides is given for itself, foe_hp and boss_hp)
const target = { def: 20, mdf: 20, mhp: 0, pdr: 1, mdr: 1, elementRate: () => 1 };
const swing = { hit_type: 1, damage: { type: 1, formula: 'a.atk * 4 - b.def * 2', element_id: 0, variance: 0 } };
const repeat = (n, share) => Array(n).fill(share);

function sample(c) {
  const hit = c.share;
  switch (c.id) {
    case 'fire': return ['Full fireball', [c.opening ? hit : hit * 1.5]];
    case 'wind': return ['Full gust', [c.opening ? hit : hit * 1.2]];
    case 'singularity': return ['Full release', [c.opening ? hit : hit * (0.35 + 0.5 * c.size[1] / 1.4)]];
    case 'frost': return ['8 ticks', repeat(8, hit)];
    case 'tornado': return ['4 pulses (3 s)', repeat(4, hit)];
    case 'cleave': return ['3 overlapping cuts', repeat(3, hit)];
    case 'shrine': return ['7 wide cuts + finisher only', [...repeat(7, hit), c.last]];
    case 'gaze': return ['1 pulse', [hit]];
    case 'spear': return ['Full direct + blast', [hit * 0.4, hit * 0.85]];
    case 'constellation': return ['12 bolts', repeat(12, hit)];
    case 'vermilion': return ['11 shots incl. finisher', [...repeat(10, hit), c.last]];
    case 'ward': return ['Opening shove', [hit]];
    case 'armory': return ['20 light hits at +5%', repeat(20, hit * 1.05)];
    case 'mind': return ['Collision at strength 1', [hit]];
    case 'arise': return ['1 soldier strike', [hit]];
    case 'punch': return ['Full downward punch at full MP', [hit]];
    case 'mark': return ['Knife + warp', [hit * 0.3, hit]];
    case 'beam': return ['10 beam ticks (1 s)', repeat(10, hit)];
    case 'grove': return ['Initial hit + 7 squeezes', [hit, ...repeat(7, c.squeeze)]];
    case 'dragon': return ['2 passes + full dive', [c.pass, c.pass, hit]];
    case 'petals': return ['6 ticks', repeat(6, hit)];
    case 'rift': return ['Full near hit, without the waves', [hit]];
    case 'giant': return ['Slam', [hit * 1.7]];
    case 'trance': return ['1 counter', [hit]];
    case 'bounce': return ['Full direct + blast (no rebounds)', [hit * 0.5, hit]];
    case 'bomb': return ['Its carrier', [hit]];
    case 'chamber': return ['6 cuts resolved together', [hit * c.many]];
    case 'pyre': return ['2 ticks (1 s)', [hit, hit]];
    case 'forge': return ['4 cannon hits', repeat(c.shots, hit * 0.7)];
    case 'march': return ['1 contact', [hit]];
    case 'crush': return ['Full press', [hit]];
    case 'warp': return ['Arrival', [hit]];
    default: return hit ? ['Full single hit', [hit]] : ['Utility, no direct damage', []];
  }
}

const rows = [];
// For a v0.2.58 checkout only, model the old loss of follow-up damage
// when the target resisted restraint. The old library also applies its 0.4.
const legacy = process.argv.includes('--legacy-control');
for (const [level, atk, mat, mp] of [[1, 45, 10, 100], [30, 94, 55, 132], [99, 209, 160, 205]]) {
  const actor = { level, atk, mat, mp };
  const basic = combat.computeDamage(actor, target, swing);
  for (const c of CHEATS) {
    const [sampleName, hits] = sample(c);
    const total = boss => {
      const enemy = { boss, alive: true, b: target };
      let damage = 0;
      combat.applyUsableToEnemy = (e, skill) => { damage += combat.computeDamage(actor, e.b, skill); };
      let contacts = hits;
      if (legacy && boss) {
        if (c.id === 'grove') contacts = [c.share];
        if (c.id === 'zero') contacts = [c.share * 0.45];
        if (c.id === 'drift') contacts = [c.share * 0.6];
      }
      for (const share of contacts) magic.hurt({ c }, enemy, share, { x: 0, y: 0, z: 0 });
      return damage;
    };
    const part = i => +hits.reduce((n, share) => n + (c.fate ? c.fate[i] * share / c.share : 0), 0).toFixed(3);
    const cost = skillCosts(actor, cheatSkill(c.id));
    rows.push({ level, atk, mat, basic, id: c.id, name: tr(c.name), sample: sampleName,
      mp: cost.mp, upkeep: cost.upkeep, normal: total(false), boss: total(true), foe_hp: part(0), boss_hp: part(1) });
  }
}
console.log(JSON.stringify(rows, null, 2));
