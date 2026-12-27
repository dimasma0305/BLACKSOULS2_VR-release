import { G } from '../core/globals.js';

export function enemySource(e) {
  return e && !e.puppet && !e.inPlay && G.breach?.chaos?.on ? e.b : undefined;
}

// Use live stats for each new telegraph and recovery. Keep early attacks intact.
export function intensity(stat) {
  const extra = Math.max(0, (stat || 0) - 25);
  return extra / (extra + 150);
}

// A full-sized impact at roughly 100 offence and level 30. Gear and buffs
// count immediately. Keep even a starter weapon able to wear down masonry.
export function impact(type = 0, actor = G.state?.party?.leader?.()) {
  if (!actor) return 1;
  const atk = actor.atk || 0, mat = actor.mat || 0;
  const main = type === 1 ? atk : type === 2 ? mat : Math.max(atk, mat);
  const offence = 0.8 * main + 0.2 * (atk + mat - main);
  const raw = 0.24 + offence / 165 + (actor.level || 1) / 180;
  if (raw <= 1.25 || !G.breach?.chaos?.on) return Math.min(1.25, raw);
  return Math.min(4, 1.25 + Math.log1p(raw - 1.25));
}

// Double the radius already covers four times the ground.
export const radiusScale = force => force <= 1 || !G.breach?.chaos?.on ? Math.min(1, force) : Math.sqrt(force);
export const footprint = (type, actor) => radiusScale(impact(type, actor));

// World metres. The visible front reaches light objects, the inner three
// quarters hit masonry and the middle half tears up the ground.
export function blastRadii(wave, scale = footprint(2)) {
  const outer = Math.min(56, wave * scale);
  return { outer, stone: outer * 0.75, core: outer * 0.5 };
}
