import { G } from '../core/globals.js';
import { canPay, cheatSkill, skillCosts } from '../game/skill-library.js';

// The book, wheel, quick slots and actual cast all quote the same cost.
// Resuming time is always possible, even with an empty MP bar.
export function cheatPrice(c) {
  const actor = G.state?.party?.leader?.();
  const free = !!G.sandbox?.free?.(actor);
  const costs = skillCosts(actor, cheatSkill(c.id), { free, resuming: !!G.combat?.cheat?.still });
  const { least, mp, upkeep } = costs;
  return { actor, mp, upkeep, free, enough: canPay(actor, costs), label: c.all && !free ? `MP ${least}+ (100%)` : `MP ${mp}${upkeep ? ` + ${upkeep}/s` : ''}` };
}
