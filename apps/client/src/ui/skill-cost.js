import { G } from '../core/globals.js';
import { skillCosts } from '../game/skill-library.js';
import { tr } from './i18n.js';

// A borrowed weapon's costs were evaluated while the preview equipment was active.
// For all other views use the current actor and the skill's effective stage.
export function skillCostText(actor, skill, status, compact = false) {
  const { hp, mp, tp } = status?.costs || skillCosts(actor, status?.skill || skill, { free: G.sandbox?.free?.(actor) });
  if (compact) return mp ? `MP ${mp}` : hp ? `HP ${hp}` : tp ? `TP ${tp}` : '';
  return [['HP', hp], ['MP', mp], ['TP', tp]].filter(([, value]) => value > 0)
    .map(([label, value]) => `${label} ${value}`).join(' · ') || tr('소모 없음');
}
