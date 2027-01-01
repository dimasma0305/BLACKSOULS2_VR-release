// The shadows one has taken in with Arise (combat/power-magic.js): kept with the game's state, and so with the save, the map one goes to
// next and the sandbox's own copy. Each is whose outline it has (id: the monster's number, 0: nobody's), how large it stood (h, r: m), and
// how hard it strikes. out: they walk with one. Nothing of the story reads any of it.
import { G } from '../core/globals.js';

export const MOST_SHADOWS = 10;
export function army() {
  const st = G.state;
  if (!st) return { out: false, list: [] };
  if (!Array.isArray(st.shadows?.list)) st.shadows = { out: false, list: [] };
  return st.shadows;
}
// (read from a save: nothing in it is taken on trust)
export function shadowsFrom(a) {
  const num = (v, lo, hi, or) => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or);
  const list = (Array.isArray(a?.list) ? a.list : []).filter(q => q && typeof q === 'object').slice(0, MOST_SHADOWS)
    .map(q => ({ id: Math.trunc(num(q.id, 0, 99999, 0)), h: num(q.h, 0.9, 6, 1.9), r: num(q.r, 0.2, 0.9, 0.35), boss: !!q.boss, power: num(q.power, 0.5, 3, 1) }));
  return list.length ? { out: !!a.out, list } : null;
}
// (how hard: by how much more there was of it than of the one who took it down; a boss's always the hardest)
export const worth = (e, mhp) => (e.boss ? 3 : +Math.min(2, Math.max(0.7, 1 + 0.35 * Math.log2(Math.max(1, e.b?.mhp || 1) / Math.max(1, mhp || 1)))).toFixed(2));
