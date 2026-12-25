// The great spells' rules (setting: greatSpells): which of the game's own skills shows as what - a black hole, a storm, a
// field of fire, a garden that heals - and the numbers and motion of each. No spell is made up here: a form is only how one
// of the game's skills goes; its blows, its cost and what it brings stay the skill's own (combat/great-spells.js), drawn by
// world/great-view.js. No drawing and no game state in here. Places are world metres.
//   CAST: goes instead of the shot - LAND: seen where the game's own blow lands - GIFT: about whoever is helped
import { beat, drawn } from './art-moves.js';
export const CAST = {
  breath: { life: 1.5, range: 8.5, reach: 1.7, tick: 0.12 },
  hole: { life: 3.2, reach: 6, end: 3.6, high: 2.3, pull: 4.2, core: 1.4 },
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
  cloud: { life: 3.2, reach: 2 }, slumber: { life: 2.8, reach: 2 }, dial: { life: 2, reach: 1.7 }, cut: { life: 1.25, reach: 1, speed: 38, high: 2.1, wide: 0.8, dig: 2.6 },
  sweep: { life: 0.85, reach: 3.5 }, thrust: { life: 0.6, reach: 4.5, every: 0.13 }, quake: { life: 2.2, reach: 3.2, rise: 0.18, high: 1.7 }, blast: { life: 1.3, reach: 2.6 },
  // (those that are no magic: arms-looks.js. every: s from one stroke to the next; push: how hard it throws one back)
  slash: { life: 0.7, reach: 2 }, combo: { life: 0.62, reach: 1.7, every: 0.14 }, cleave: { life: 1.3, reach: 1.7, fall: 0.17 }, claw: { life: 0.65, reach: 1.6, every: 0.2 }, bite: { life: 0.7, reach: 1.1, every: 0.26 },
  rush: { life: 0.9, reach: 2.4, push: 0.16 }, bash: { life: 0.75, reach: 1.5, push: 0.1 }, nick: { life: 0.4, reach: 0.95 }, break: { life: 0.95, reach: 1.5 }, shot: { life: 0.9, reach: 0.6, every: 0.13 }, shatter: { life: 0.8, reach: 1.1 },
};
export const GIFT = {
  garden: { life: 6, reach: 3.6 }, dawn: { life: 3.2, reach: 2.2 }, spring: { life: 3.4, reach: 2.6 }, cleanse: { life: 1.5, reach: 3.6 }, bless: { life: 2.8, reach: 1.15 }, ward: { life: 2.4, reach: 1.1 },
  haste: { life: 2.2, reach: 1.7 },
};
// a weapon in the hand (BLACK SOULS II's kinds: axe, claws, spear, sword, katana, bow, dagger, hammer, staff, gun): how an art of
// no other known kind goes with it
export const BY_WEAPON = { 1: 'cleave', 2: 'claw', 3: 'thrust', 4: 'slash', 5: 'slash', 6: 'shot', 7: 'combo', 8: 'cleave', 9: 'bash', 10: 'shot' };
// the skills that strike with steel, body or shot: at once, at whoever is before one - none of them flies as a spell does
export const BLADED = new Set(['slash', 'combo', 'cleave', 'claw', 'bite', 'rush', 'bash', 'thrust', 'sweep', 'cut', 'shot', 'quake', 'drain']);
// how the ground tears under such a blow: [{ wait (s into it), x, z, way, half, r, bow, depth, run, fling, much }], each along the
// blade's own way (craters.js trench). s: { x, z (where it strikes), dx, dz (the way it goes), turn (the side it comes from), len };
// n strokes; mp: what it costs - how deep
// lean: under a stroke across, the blade goes on down away from whoever deals it
export function tears(name, s, n = 1, mp = 0) { const on = Math.atan2(s.dz, s.dx); return torn(name, s, n, mp).map(o => ({ ...o, lean: 0.7 * Math.sin(on - o.way) })); }
function torn(name, s, n, mp) {
  const on = Math.atan2(s.dz, s.dx), m = 0.85 + Math.min(0.6, mp / 45), k = s.k || 1, side = s.turn < 0 ? -1 : 1, out = [];
  const across = (i, { half, r, bow, tilt = 0.3, off = 0, run = 0.12, wait = 0.05, fling = 3.6 }) => { const w = i % 2 ? -side : side; out.push({ wait, x: s.x + s.dx * off, z: s.z + s.dz * off, way: on + w * (Math.PI / 2 - tilt), half: half * k, r: r * m, bow: -w * bow * k, run, fling, much: 1 }); };
  const ahead = (from, to, more) => out.push({ x: s.x + s.dx * (from + to) / 2, z: s.z + s.dz * (from + to) / 2, way: on, half: (to - from) / 2, bow: 0, much: 1, ...more });
  // (a skill with strokes of its own: under each of them that is not level, along or across as it falls)
  if (s.move?.strokes) {
    const deep = name === 'cleave' || s.move.look === 'heavy';
    strokesOf(name, s, n).filter(o => !level(o)).slice(0, 4).forEach((o, i) => {
      if (Math.abs(o.roll) > 1.3) { ahead(-0.9, 1.6 + mp * 0.05, { wait: o.wait, r: (deep ? 0.6 : 0.4) * m, depth: (deep ? 0.75 : 0.45) * m, run: 0.1, fling: 3.4, much: 1.5 }); return; }
      const w = o.side, tilt = 0.25 + 0.55 * Math.min(1, Math.abs(Math.tan(o.roll)) / 2);
      out.push({ wait: o.wait, x: s.x + s.dx * 0.3 * (i % 3 - 1), z: s.z + s.dz * 0.3 * (i % 3 - 1), way: on + w * (Math.PI / 2 - tilt), half: (deep ? 1.35 : 1.05) * o.k * k, r: (deep ? 0.5 : 0.36) * m, bow: -w * 0.3 * k, run: 0.1, fling: 3.8, much: 1 });
    });
    return out;
  }
  // (a charge, a thrust and a spin have no slant of their own and open the ground all the same)
  if (name !== 'cleave' && WAYS[name] && (name === 'cut' ? strokesOf(name, s).every(level) : level(s))) return out;
  if (name === 'slash') across(0, { half: 1.25, r: 0.42, bow: 0.4 });
  else if (name === 'combo') for (let i = 0; i < Math.min(5, n); i++) across(i, { half: 0.95, r: 0.36, bow: 0.25, tilt: 0.35 + 0.3 * (i % 3), off: 0.55 * ((i % 3) - 1), wait: 0.04 + i * LAND.combo.every, run: 0.09 });
  else if (name === 'claw') for (let i = -1; i <= 1; i++) across(0, { half: 1.15 - 0.2 * Math.abs(i), r: 0.27, bow: 0.25, tilt: 0.6, off: i * 0.68, wait: 0.03 + (i + 1) * 0.02, run: 0.1 });
  else if (name === 'cleave') ahead(-0.9, 1.9 + mp * 0.06, { wait: LAND.cleave.fall, r: 0.62 * m, depth: 0.8 * m, run: 0.1, fling: 3.4, much: 1.7 });
  else if (name === 'thrust') ahead(-1.1, 1.7 + mp * 0.03, { wait: 0.04, r: 0.3, depth: 0.5 * m, run: 0.07, fling: 7 });
  else if (name === 'rush') ahead(-1.9, 1, { wait: 0, r: 0.6, depth: 0.34 * m, run: 0.16, fling: 5, much: 1.7 });
  else if (name === 'sweep') {
    const R = 2.5, half = 1.35, bow = R - Math.sqrt(R * R - half * half);
    for (let i = 0; i < 4; i++) { const a = on + side * (i * 1.45 - 1.1); out.push({ wait: 0.05 + i * 0.07, x: s.x + Math.cos(a) * (R - bow), z: s.z + Math.sin(a) * (R - bow), way: a + side * Math.PI / 2, half, r: 0.4 * m, bow: -side * bow, run: 0.08, fling: 4.5, much: 0.9 }); }
  } else if (name === 'cut') {
    // (the longest that fits, from where it starts: whole)
    const far = Math.max(2, s.len), lines = strokesOf(name, s).filter(o => !level(o)), seen = new Set();
    // (two along one line open it once)
    for (const o of lines) if (!seen.has(o.yaw || 0)) { seen.add(o.yaw || 0); const a = on + (o.yaw || 0); out.push({ wait: o.wait, x: s.x + Math.cos(a) * far / 2, z: s.z + Math.sin(a) * far / 2, way: a, half: far / 2 - 0.3, r: 0.34 + 0.012 * mp, depth: 0.5 + 0.022 * mp, bow: 0, run: far / LAND.cut.speed, fling: 5, much: 0.9 + mp * 0.02, whole: true }); }
  }
  return out;
}
// how each stroke of a blade is turned to one who looks along it (rad; 0: level, -PI / 2: straight down), for what is seen of it,
// the ground and the stone it goes through alike. combo: one after another
export const ROLL = { slash: -0.62, claw: -0.8, cleave: -1.5, cut: Math.PI / 2, combo: [-0.6, -0.75, -0.1, -1.2, -0.45, -0.9, 0.2, -1.4] };
// each skill's own way, by its number: falling, rising (over 0), nearly level, steep. The others get one of WAYS by their number
const TURNS = { 76: -0.62, 101: 0.5, 53: -1, 64: -1.5, 69: 0.9, 77: -1.2, 83: -1.5, 67: -0.8, 117: -0.2, 317: 0.6, 84: Math.PI / 2, 99: 1.05, 103: 0.06, 95: 2.05, 151: Math.PI / 2, 170: 0.72, 171: 1.05, 896: Math.PI / 2 };
const WAYS = { slash: [-0.62, -0.06, 0.55, -1.05, -0.35], cleave: [-1.05, -1.5, 0.9, -1.25], claw: [-0.8, -0.2, 0.6, -1.2], cut: [Math.PI / 2, 1.05, 0.06, 2.05] };
export function rollOf(name, id = 0) { return WAYS[name] ? TURNS[id] ?? WAYS[name][(id * 7 + (id >> 2)) % WAYS[name].length] : ROLL[name] ?? 0; }
// a stroke that passes level over the ground, and leaves it whole
export const level = s => s.roll !== undefined && Math.abs(Math.sin(s.roll)) < 0.3;
// the strokes of a blow, n of them: [{ wait, roll, side (1 | -1: which way over), k, look, ... }] - the skill's own (art-moves.js),
// else those of its kind. What is seen of it, the hand, the ground and what stands in the way all go by them
const FELL = { slash: 0.05, combo: 0.05, claw: 0.04, cleave: LAND.cleave.fall, cut: 0 };
export function strokesOf(name, s, n = 1) {
  const m = s.move, side = s.turn < 0 ? -1 : 1, from = drawn(s) + (FELL[name] ?? 0.05), every = beat(s, LAND[name]?.every ?? 0.2);
  if (name === 'cut') return (m?.lines || [{ roll: s.roll ?? Math.PI / 2, side: 1 }]).map(o => ({ k: 1, yaw: 0, ...o, look: o.look || m?.look || 'steel', wait: drawn(s) + (o.wait || 0) }));
  if (!(name in FELL)) return [];
  const own = m?.strokes, many = own ? Math.max(m.seen || 0, Math.min(8, n)) : name === 'combo' ? Math.min(8, n) : name === 'slash' ? 1 : Math.min(4, n);
  return Array.from({ length: many }, (_, i) => {
    const o = own ? own[(i + (s.first || 0)) % own.length] : { roll: name === 'combo' ? ROLL.combo[(i + (s.lead || 0)) % 8] : s.roll ?? ROLL[name], side: i % 2 ? -1 : 1 };
    return { k: 1, ...o, side: side * o.side, look: o.look || m?.look || 'steel', wait: from + i * every };
  });
}
// the planes such a blow cuts through what stands there: [{ wait, x, y, z (its middle), u (the way of the stroke), n (square to the
// plane), d (the way it goes), roll, half, from, to (along d), gap }]. floor: the ground's height; up: the stroke's over it
export function planes(name, s, n = 1, floor = 0, up = 1.1) {
  const side = s.turn < 0 ? -1 : 1, k = s.k || 1, d = [s.dx, 0, s.dz], right = [-s.dz, 0, s.dx], out = [];
  const add = (roll, w, more) => {
    const c = Math.cos(roll) * w, e = Math.sin(roll), u = [right[0] * c, e, right[2] * c], m = [-right[0] * e, c, -right[2] * e], off = more.off || 0;
    out.push({ wait: 0.05, x: s.x + m[0] * off, y: floor + up + m[1] * off, z: s.z + m[2] * off, u, n: m, d, roll: Math.atan2(e, c), from: -1.8, to: 1.1, gap: 0.27, ...more });
  };
  const HALF = { slash: 1.8, combo: 1.5, claw: 1.5, cleave: 2.6 }, list = name === 'cut' ? [] : strokesOf(name, s, n);
  for (const o of list) {
    const upright = Math.abs(Math.cos(o.roll)) < 0.17, roll = upright ? Math.sign(o.roll) * Math.PI / 2 : o.roll, half = HALF[name] * k * o.k;
    if (name === 'claw') for (let i = -1; i <= 1; i++) add(roll, o.side, { half: half - 0.2 * Math.abs(i), off: i * 0.9, wait: o.wait + (i + 1) * 0.02, to: 0.7 });
    else add(roll, o.side, { half, wait: o.wait, to: { combo: 0.8, cleave: 1.7 }[name] ?? 1.1, gap: name === 'cleave' ? 0.3 : 0.27 });
  }
  if (name === 'sweep') out.push({ wait: 0.1, x: s.x, y: floor + 1.25, z: s.z, u: right, n: [0, 1, 0], d, roll: 0, half: LAND.sweep.reach * k, from: -LAND.sweep.reach * k, to: LAND.sweep.reach * k, gap: 0.26, round: true });
  else if (name === 'cut') {
    // (it leans about the line it draws on the ground; a level one goes at the height it was swung at)
    for (const o of strokesOf(name, s)) {
      const flat = level(o), a = o.yaw || 0, was = [d[0], d[2]];
      [d[0], d[2]] = [s.dx * Math.cos(a) - s.dz * Math.sin(a), s.dz * Math.cos(a) + s.dx * Math.sin(a)]; [right[0], right[2]] = [-d[2], d[0]];
      add(o.roll, 1, { wait: o.wait, half: flat ? 1.7 : 40, from: 0, to: s.len + 1.5, gap: 0.27, open: flat ? 0 : 0.05, d: [...d], yaw: a, flat });
      [d[0], d[2]] = was; [right[0], right[2]] = [-s.dz, s.dx];
    }
  }
  return out;
}
// whether a place is in such a plane's way; rag: 0-1, how far it breaks out just there. An upright cut gapes wider the higher up (open)
export function inPlane(o, x, y, z, rag = 0) {
  const a = x - o.x, b = y - o.y, c = z - o.z, far = a * o.d[0] + c * o.d[2], on = a * o.u[0] + b * o.u[1] + c * o.u[2];
  if (o.round ? Math.hypot(a, c) > o.half : far < o.from || far > o.to || Math.abs(on) > (o.fan ? Math.min(o.half, 0.4 + o.fan * far) : o.half)) return false;      // (fan: it widens with the way it goes)
  return Math.abs(a * o.n[0] + b * o.n[1] + c * o.n[2]) < o.gap + 0.1 * rag + (o.open || 0) * Math.max(0, b);
}
// how many strokes are seen of it
export function strikes(skill) { return Math.min(8, blowsOf(skill).all); }
export const FORMS = { ...LAND, ...GIFT, ...CAST };

const smooth = k => k * k * (3 - 2 * k);
export const clamp01 = v => Math.min(1, Math.max(0, v));
// in the sandbox a spell held in the hand grows: this much bigger after `full` s
export const GROW = { full: 1.4, most: 1.7 };
export const sizeOf = held => 1 + (GROW.most - 1) * smooth(clamp01((held || 0) / GROW.full));

// a skill's form: BLACK SOULS II's own number for it (known - skilljudge.js), else its fields. style: what its shot looks
// like (shotlooks.js); brings: 'poison' | 'sleep' | null, what its states are. Null: none - it goes as it always did
export function formOf(skill, { style = 'arcane', known = null, brings = null, weapon = 0 } = {}) {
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
  if (skill.hit_type !== 2) {
    if (scope === 2) return 'sweep';
    if (skill.damage.element_id === 2 || type > 2) return 'drain';
    const by = BY_WEAPON[weapon];
    if (strikes(skill) > 1) return ['claw', 'shot', 'thrust'].includes(by) ? by : 'combo';
    return by && by !== 'combo' ? by : (skill.mp_cost || 0) >= 20 ? 'cleave' : 'slash';
  }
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
// how far a place is from a line: { along, off }
export function beside({ x, z, dx, dz }, px, pz) { return { along: (px - x) * dx + (pz - z) * dz, off: Math.abs((px - x) * dz - (pz - z) * dx) }; }
// places strewn over a round of ground, evenly and never twice the same (a sunflower's seeds, set off by `seed`)
export function strewn(n, r, seed = 0) { return Array.from({ length: n }, (_, i) => { const a = i * 2.39996 + seed, d = r * Math.sqrt((i + 0.5) / n); return [Math.cos(a) * d, Math.sin(a) * d]; }); }
// a falling star's place t s into its fall, over (0, 0, 0) at the end
export function starAt(t) { const { fall, from } = CAST.stars, k = 1 - clamp01(t / fall); return from.map(v => v * k); }
