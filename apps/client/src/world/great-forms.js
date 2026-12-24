// The great spells' rules (setting: greatSpells): which of the game's own skills shows as what - a black hole, a storm, a
// field of fire, a garden that heals - and the numbers and motion of each. No spell is made up here: a form is only how one
// of the game's skills goes; its blows, its cost and what it brings stay the skill's own (combat/great-spells.js), drawn by
// world/great-view.js. No drawing and no game state in here. Places are world metres.
//   CAST: goes instead of the shot - LAND: seen where the game's own blow lands - GIFT: about whoever is helped
export const CAST = {
  breath: { life: 1.5, range: 8.5, reach: 1.7, tick: 0.12 },
  hole: { life: 2.6, reach: 6, end: 3.6, high: 1.5, pull: 4.2, core: 1.4 },
  tornado: { life: 6, reach: 1.9, high: 5.5, speed: 3, first: 0.5, tick: 0.75, hold: 2.1, again: 2, lift: 2.4, seek: 9 },
  inferno: { life: 2.1, reach: 3.4, rings: [[0.12, 0, 1], [0.34, 0.5, 6], [0.58, 1, 10]] },
  thunder: { life: 1.7, reach: 1.6, high: 6.5, first: 0.6, every: 0.22, wide: 2.6 },
  glacier: { life: 3.4, reach: 1.5, first: 0.18, every: 0.17, rise: 0.16, high: 2.3 },
  beam: { life: 1.9, reach: 1.6, range: 15, first: 0.25, last: 1.35 },
  rain: { life: 1.5, reach: 1.4, first: 0.1, every: 0.15, fall: 0.32, wide: 2.2, high: 7 },
  stars: { life: 3.2, reach: 2.6, first: 0, every: 0.32, fall: 1.05, wide: 3.4, from: [-7, 20, -6] },
  swarm: { life: 3, reach: 1.7, speed: 8, seek: 7 },
  moon: { life: 2.4, reach: 2.4, high: 3.6, first: 1 },
};
export const LAND = {
  nova: { life: 0.9, reach: 2.5 }, pillar: { life: 1.2, reach: 0.9 }, implode: { life: 0.75, reach: 1.6 }, drain: { life: 1.1, reach: 1 }, curse: { life: 1.5, reach: 1.6 },
  cloud: { life: 3.2, reach: 2 }, slumber: { life: 2.8, reach: 2 }, dial: { life: 2, reach: 1.7 }, cut: { life: 0.95, reach: 1, speed: 38, high: 2.1, low: 1.8, lean: 0.3, wide: 0.8, dig: 2.6 },
  sweep: { life: 0.5, reach: 3.5 }, thrust: { life: 0.45, reach: 4.5 }, quake: { life: 2.2, reach: 3.2, rise: 0.18, high: 1.7 }, blast: { life: 1.3, reach: 2.6 },
};
export const GIFT = {
  garden: { life: 6, reach: 3.6 }, dawn: { life: 3.2, reach: 2.2 }, spring: { life: 3.4, reach: 2.6 }, cleanse: { life: 1.5, reach: 3.6 }, bless: { life: 2.8, reach: 1.15 }, ward: { life: 2.4, reach: 1.1 },
  haste: { life: 2.2, reach: 1.7 },
};
export const FORMS = { ...LAND, ...GIFT, ...CAST };

const smooth = k => k * k * (3 - 2 * k);
export const clamp01 = v => Math.min(1, Math.max(0, v));
// in the sandbox a spell held in the hand grows: this much bigger after `full` s
export const GROW = { full: 1.4, most: 1.7 };
export const sizeOf = held => 1 + (GROW.most - 1) * smooth(clamp01((held || 0) / GROW.full));

// a skill's form: BLACK SOULS II's own number for it (known - skilljudge.js), else its fields. style: what its shot looks
// like (shotlooks.js); brings: 'poison' | 'sleep' | null, what its states are. Null: none - it goes as it always did
export function formOf(skill, { style = 'arcane', known = null, brings = null } = {}) {
  if (!skill || !(skill.id > 7) || style === 'bullet' || style === 'knife') return null;
  const fx = skill.effects || [], has = c => fx.some(e => e.code === c), type = skill.damage?.type || 0, scope = skill.scope || 0;
  if (scope >= 7) {
    if (known) return known;
    if (scope === 9 || scope === 10 || fx.some(e => e.code === 22 && e.data_id === 1)) return 'dawn';
    if (type === 3 || fx.some(e => e.code === 11 && (e.value1 > 0 || e.value2 > 0))) return 'garden';
    if (type === 4 || fx.some(e => e.code === 12 && (e.value1 > 0 || e.value2 > 0))) return 'spring';
    const up = fx.filter(e => e.code === 31);
    if (up.length) return up.every(e => e.data_id === 6) ? 'haste' : 'bless';
    if (has(21)) return 'ward';
    return has(22) ? 'cleanse' : type ? 'ward' : null;
  }
  if (!scope) return null;
  if (known) return known;
  if (!type) {
    if (brings === 'poison') return 'cloud';
    if (brings === 'sleep') return 'slumber';
    const down = fx.filter(e => e.code === 32);
    if (down.length && down.every(e => e.data_id === 6)) return 'dial';
    return down.length || has(33) || has(34) ? 'curse' : null;
  }
  if (![1, 2, 5, 6].includes(type)) return null;
  if (skill.hit_type !== 2) return scope === 2 ? 'sweep' : skill.damage.element_id === 2 ? 'drain' : null;
  if (type > 2) return 'drain';
  const all = scope === 2, one = scope === 1;
  switch (style) {
    case 'fire': return one ? 'pillar' : 'inferno';
    case 'ice': return 'glacier';
    case 'thunder': return 'thunder';
    case 'wind': return 'tornado';
    case 'dark': return all ? 'hole' : one ? 'implode' : 'rain';
    case 'poison': return 'cloud';
    case 'blood': return 'drain';
    case 'earth': return 'quake';
    default: return all && (skill.repeats || 1) > 1 ? 'beam' : all || one ? 'nova' : (skill.mp_cost || 0) >= 60 ? 'stars' : 'rain';
  }
}
// what a blessing or a curse is about: 0 the sword, 1 the shield, 2 the star (magic), 3 the wing (speed), 4 all of them
export function emblemOf(skill) {
  const kinds = new Set((skill?.effects || []).filter(e => e.code === 31 || e.code === 32).map(e => ({ 2: 0, 3: 1, 4: 2, 5: 2, 6: 3 }[e.data_id] ?? 4)));
  return kinds.size === 1 ? [...kinds][0] : 4;
}
// how many blows are the skill's own: each: on everyone reached (scope 2), else `all` of them, one at a time
export function blowsOf(skill) {
  const each = Math.min(64, Math.max(1, Math.trunc(skill?.repeats) || 1)), n = skill?.scope >= 3 && skill.scope <= 6 ? skill.scope - 2 : 1;
  return { each, all: each * n };
}

// how open a black hole is (0-1), t s into its `life`: it grows, stays, and falls in on itself
export function holeSize(t, life = CAST.hole.life) { return smooth(clamp01(t / Math.min(0.5, life * 0.4))) * (1 - smooth(clamp01((t - life + 0.25) / 0.25))); }
// how fast (m/s) something d metres from its middle is drawn in: none past its reach
export function holePull(d, t) { const { reach, pull } = CAST.hole; return d > 1e-3 && d < reach ? pull * (0.35 + 0.65 * (1 - d / reach)) * holeSize(t) : 0; }

// where the storm goes: on the way it was sent, winding a little, bending toward `goal` ({ x, z } or null); a wall
// (open(from, to) false) turns it aside, and where every way is shut it stands. s: { x, z, a, t, side }
export function tornadoStep(s, dt, { goal = null, open = () => true } = {}) {
  const { speed, seek } = CAST.tornado;
  if (goal) {
    const dx = goal.x - s.x, dz = goal.z - s.z, d = Math.hypot(dx, dz), off = Math.atan2(dz, dx) - s.a;
    if (d > 0.3 && d < seek) s.a += Math.max(-1.9 * dt, Math.min(1.9 * dt, Math.atan2(Math.sin(off), Math.cos(off))));
  }
  const way = s.a + 0.35 * Math.sin(s.t * 1.9), step = speed * dt;
  for (const turn of [0, 0.5, -0.5, 1.1, -1.1, 1.8, -1.8, Math.PI]) {
    const a = way + turn * (s.side || 1);
    if (!open(s, { x: s.x + Math.cos(a) * (step + 0.7), z: s.z + Math.sin(a) * (step + 0.7) })) continue;
    if (turn) s.a = a;
    s.x += Math.cos(a) * step; s.z += Math.sin(a) * step;
    return true;
  }
  return false;
}
// someone it has caught, `t` s ago at angle a0 and d0 metres from its middle: where it carries them (r m out, `lift` up)
export function tornadoCarry(t, a0, d0) {
  const { hold, lift } = CAST.tornado, k = clamp01(t / hold);
  return { a: a0 + t * (3 + 3 * k), r: d0 + (1.1 - d0) * smooth(clamp01(t / 0.5)), lift: lift * smooth(clamp01(t / (hold * 0.6))) };
}
// something led across the ground to a place, at most `speed` m/s
export function lead(s, goal, speed, dt) {
  const dx = goal.x - s.x, dz = goal.z - s.z, d = Math.hypot(dx, dz), k = d > 1e-4 ? Math.min(1, speed * dt / d) : 0;
  s.x += dx * k; s.z += dz * k;
}
// the great cut: how high it passes over a place (m over the ground), on the way (dx, dz) from (x, z) - it leans to one side
export function cutHeight({ x, z, dx, dz, side = 1 }, px, pz) { const { high, low, lean } = LAND.cut; return Math.max(low, high + side * lean * ((px - x) * -dz + (pz - z) * dx)); }
// how far a place is from a line: { along, off }
export function beside({ x, z, dx, dz }, px, pz) { return { along: (px - x) * dx + (pz - z) * dz, off: Math.abs((px - x) * dz - (pz - z) * dx) }; }
// places strewn over a round of ground, evenly and never twice the same (a sunflower's seeds, set off by `seed`)
export function strewn(n, r, seed = 0) { return Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + seed, d = r * Math.sqrt((i + 0.5) / n); return [Math.cos(a) * d, Math.sin(a) * d]; }); }
// a falling star's place t s into its fall, over (0, 0, 0) at the end
export function starAt(t) { const { fall, from } = CAST.stars, k = 1 - clamp01(t / fall); return from.map(v => v * k); }
