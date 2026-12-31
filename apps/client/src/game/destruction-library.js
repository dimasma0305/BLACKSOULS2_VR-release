// Shared rules for database skills, book spells and the pieces they leave.
// World effects use metres. Combat remains the sole owner of HP and rewards.
import { G } from '../core/globals.js';

// The contact receiver applies physical impact once. Do not multiply reach
// or the number of contacts. A fast, uncharged VR swing keeps its usual bite.
export const swingWear = (charged, strong = false) => charged ? 1 + 3 * charged : strong ? 2 : 1;

export function bookDestruction(c) {
  const mode = c.share === 0 ? 'support' : c.sever ? 'cut' : c.wave ? 'wave' : 'contact';
  return Object.freeze({ mode, type: c.blade ? 1 : 2, damaging: c.share > 0, wave: c.wave, gain: c.waveGain || 0 });
}

const native = [0, 1, 2].map(type => [false, true].map(damaging =>
  Object.freeze({ type, damaging, mode: damaging ? 'contact' : 'support' })));

// Resolve against live damage data. A replacement database or state skill
// should never inherit the old entry's permissions from an ID cache.
export function destructionOf(skill) {
  const c = skill?.cheat || skill;
  if (c?.destruction) return c.destruction;
  if (typeof c?.id === 'string' && typeof c.share === 'number') return bookDestruction(c);
  const damaging = [1, 2, 5, 6].includes(skill?.damage?.type);
  return (native[skill?.hit_type] || native[0])[damaging ? 1 : 0];
}

export function waveOf(c, fraction = 1) {
  const { wave, gain } = destructionOf(c);
  if (!wave || !gain) return wave || null;
  const [base, life, height] = wave;
  return [base + gain * Math.max(0, Math.min(1, fraction)), life, height];
}

// Shock radius in metres, lifetime in seconds and height in metres.
// The expanding dust wall and the arrival of each hit use inverse curves.
const EASE = 2.4;
export const blastProgress = fraction => 1 - (1 - Math.max(0, Math.min(1, fraction))) ** EASE;
export const blastArrival = (distance, radius, life) => life * (1 - Math.max(0, 1 - distance / radius) ** (1 / EASE));

export function blastPlan(skill, wave, caster) {
  const { type } = destructionOf(skill), scale = footprint(type, caster);
  return { type, scale, front: wave && blastRadii(wave[0], scale) };
}

// Area damage and its marks share the same impact, including delayed casts.
// The receivers apply caster scaling once, before their map-specific checks.
export function skillBurst(combat, skill, at, radius, props = 3, ground = props, caster) {
  const rule = destructionOf(skill);
  if (!rule.damaging || !(radius > 0)) return;
  combat.breakables?.blast(at, radius, props, caster, rule.type);
  combat.breach?.blast(at, radius, ground, skill, caster);
}

// A confirmed critical hits the material around the victim. Never replay a
// spell's area, cast its effects again or run a second combat damage roll.
// Keep the caster argument absent on player hits: Chaos uses it to protect
// scripted events from enemies, as well as to resolve their own stats.
export function criticalImpact(combat, skill, at, windup = 0, caster) {
  const b = combat.breach, chaos = b?.chaos;
  if (!chaos?.on || !at || !Number.isFinite(at.x) || !Number.isFinite(at.z)) return;
  const { type, damaging } = destructionOf(skill);
  if (!damaging) return;
  const power = 2 + 2 * windup, radius = 1.8;
  combat.breakables?.blast?.(at, radius, power, caster, type);
  chaos.blast?.(at, radius, power, type, caster);
  G.sandbox?.works?.blast?.(at, radius, power, caster, type);
  b.criticalDent?.(at, 0.75 + 0.35 * windup, type, caster);
}

// A shallow nick leaves the footing intact. Use the committed terrain for
// props, the lowest course of masonry and the perimeter of loose turf.
export const SUPPORT_DROP = 0.3;
export function unsupported(land, tile, x, z, base) {
  return !!tile && !tile.none && tile.floor + land.at(x, z) <= base - SUPPORT_DROP;
}

// Render detail can change. Strength, travel, cut planes and quest gates cannot.
export const FULL = 0, SIMPLE = 1, VISUAL = 2;
export const LIMITS = Object.freeze({ near: 8, far: 25, fragment: 0.17, graphics: 4096, fading: 24, terrainTiles: 192, plateBodies: 6, historyHz: 16, chipsHz: 8 });
export function detailAt(p, important = false, eye = G.combat?.destruction?.eye) {
  if (important || !eye) return FULL;
  const d = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2;
  return d <= LIMITS.near ** 2 ? FULL : d <= LIMITS.far ** 2 ? SIMPLE : VISUAL;
}

// This budget is shared by all destruction receivers, even if several spells
// land on the same tick. Never spend it on damage, collision eligibility or MP.
export function workSlice(cap, minimum, start = G.combat?.effectsStart, now = performance.now()) {
  if (start == null) return cap;
  return Math.max(minimum, Math.min(cap, (G.vr ? 5 : 7) - (now - start)));
}
export function chipDetail(p, size, keep, stats, pool) {
  if (keep || size >= LIMITS.fragment || !stats?.eye) return FULL;
  const detail = detailAt(p, false, stats.eye);
  if (detail === VISUAL || detail === SIMPLE && stats.pressure > 0.55 && size < 0.09) return VISUAL;
  // Bound hot pools even at the centre of an explosion. Retain a close
  // envelope of interactive chips and never demote anything already flying.
  const d2 = (p.x - stats.eye.x) ** 2 + (p.y - stats.eye.y) ** 2 + (p.z - stats.eye.z) ** 2;
  if ((pool.crowd || 0) + (pool.launched || 0) >= (stats.busy ? 96 : 240) &&
      (d2 > 16 || size < 0.095)) return VISUAL;
  return detail;
}
const stone = { bounce: 0.28, grip: 0.7, shape: 1 };
export const CHIP = {
  spark: { bounce: 0.34, grip: 0.7, shape: 2.8, life: 0.4 },
  spray: { bounce: 0, grip: 1, shape: 0.8, life: 0.7 },
  dust: { bounce: 0, grip: 1, shape: 1.1, life: 1.1 },
  rock: stone, tile: { bounce: 0.16, grip: 0.74, shape: 1.4 },
  glass: { bounce: 0.13, grip: 0.36, shape: 1.75 }, ice: { bounce: 0.11, grip: 0.12, shape: 1.65 },
  splinter: { bounce: 0.2, grip: 0.72, shape: 2.2 }, earth: { bounce: 0.06, grip: 0.92, shape: 1.18 },
  metal: { bounce: 0.38, grip: 0.52, shape: 1.3 }, flesh: { bounce: 0.015, grip: 0.92, shape: 1.1 },
};
export const chipOf = kind => CHIP[kind] || stone;

// Density, launch inertia, fracture family and visual debris. Damage thresholds
// are kept separately, so inferred surface colour cannot change travel rules.
export const SURFACES = Object.freeze({
  wood:  { density: 0.7, inertia: 0.85, kind: 'splinter', grain: true },
  plant: { density: 0.5, inertia: 0.75, kind: 'splinter' },
  stone: { density: 2.2, inertia: 1.65, kind: 'rock' },
  ice: { density: 0.92, inertia: 0.65, kind: 'ice' },
  earth: { density: 1.6, inertia: 1.2, kind: 'earth' },
  glass: { density: 2.4, inertia: 0.7, kind: 'glass' },
  metal: { density: 5.2, inertia: 2, kind: 'metal' },
  clay:  { density: 1.9, inertia: 0.93, kind: 'tile' },
  flesh: { density: 1.05, inertia: 1.25, kind: 'flesh' },
  other: { density: 2.2, inertia: 0.85, kind: 'rock' },
});
for (const s of Object.values(SURFACES)) Object.freeze(s);

export function surfaceOf(prop, fallback, pixels) {
  const explicit = prop?.material || prop?.model?.model?.skin;
  if (explicit && Object.hasOwn(SURFACES, explicit)) return explicit;
  if (prop?.tree) return 'wood';
  // Infer finishes only on untagged art. Ignore clear edges.
  if (pixels && (fallback === 'other' || fallback === 'stone')) {
    let n = 0, translucent = 0, grey = 0, highlight = 0, dark = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];
      if (a < 40) continue;
      n++;
      if (a < 210 && b > r && g > 110) translucent++;
      if (Math.max(r, g, b) - Math.min(r, g, b) < 20) {
        grey++;
        if (b >= 218) highlight++;
        if (b < 70) dark++;
      }
    }
    if (n > 16 && translucent > n * 0.4) return 'glass';
    if (n > 16 && grey > n * 0.8 && highlight > n * 0.1 && dark > n * 0.25) return 'metal';
  }
  return Object.hasOwn(SURFACES, fallback) ? fallback : 'other';
}

// Fixed-size telemetry, one sample per active frame. Sort only on demand.
export class DestructionStats {
  constructor() { this.times = new Float32Array(240); this.reset(); }
  reset() {
    this.eye = null; this.frames = this.visual = this.full = this.simple = this.cached = 0;
    this.busy = false; this.pressure = 0; this.times.fill(0);
  }
  begin(eye) {
    this.eye = eye; this.start = performance.now();
    this.plates = this.busy ? 2 : LIMITS.plateBodies;
  }
  allowPlate() {
    if (!this.plates) return false;
    this.plates--;
    return true;
  }
  end() {
    const elapsed = performance.now() - this.start;
    this.times[this.frames++ % this.times.length] = elapsed;
    this.pressure += ((elapsed > (G.vr ? 4 : 6) ? 1 : 0) - this.pressure) * 0.08;
    this.busy = this.pressure > (this.busy ? 0.32 : 0.62);
  }
  report() {
    const n = Math.min(this.frames, this.times.length), sorted = this.times.slice(0, n).sort();
    return { frames: this.frames, p50ms: sorted[n >> 1] || 0, p95ms: sorted[Math.floor(n * 0.95)] || 0,
      full: this.full, simple: this.simple, visual: this.visual, cached: this.cached };
  }
}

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
