// The cheat magic's rules: geometry for spells that are not in BLACK SOULS II, for playing with the world. The idea of each comes
// from the public spell pages of Small Magic; no code, art or text of that game is in here. The game's own skills stay in lists of
// their own and are never mixed with these. combat/cheat-magic.js performs them, world/cheat-view.js draws them.
// No drawing and no game state in here. Places are world metres.
import { clamp01 } from './great-forms.js';

// Shock radius in metres, lifetime in seconds and height in metres.
// The expanding dust wall and the arrival of each hit use inverse curves.
const EASE = 2.4;
export const blastProgress = fraction => 1 - (1 - clamp01(fraction)) ** EASE;
export const blastArrival = (distance, radius, life) => life * (1 - Math.max(0, 1 - distance / radius) ** (1 / EASE));

// Keep the original imports available to map tools and existing tests.
export { BOSS, CHEATS, blowOf, cheatOf, cheatSkill } from '../game/skill-library.js';

export const smooth = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
// between two sizes, by how long it was held of `full` s
export const between = ([a, b], t, full) => a + (b - a) * smooth(t / full);

const len = v => Math.hypot(v[0], v[1], v[2]) || 1, unit = v => { const l = len(v); return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// The flat sheet from an eye { x, y, z } through a line drawn before it, from the way a to the way b (unit vectors): a blade's way as
// great-forms.js planes gives it, `far` m long. fan: how much wider it grows for each m. Null: it is no line
export function sheetOf(eye, a, b, far = 60, gap = 0.24) {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  if (!(angle > 0.03)) return null;
  const n = unit(cross(a, b)), f = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = unit(w.map((v, i) => v - f[i] * dot(w, f)));
  const flat = Math.hypot(f[0], f[2]);
  if (flat < 0.12) return null;                       // (straight up or down: it meets nothing that stands)
  const d = [f[0] / flat, 0, f[2] / flat], side = u[0] * -d[2] + u[2] * d[0];
  return { wait: 0, x: eye.x, y: eye.y, z: eye.z, u, n, d, roll: Math.atan2(u[1], side || 1e-6), half: 60, from: 0.6, to: far, gap, open: 0, flat: Math.abs(n[1]) > 0.94, fan: Math.tan(Math.min(1.35, angle / 2)) / flat, slope: f[1] / flat };
}
// where such a sheet cuts the floor: { x, z, dx, dz } - the point of it nearest the eye's foot, and its way there -, or null (it is
// level, or passes too far off)
export function furrow(o, floor) {
  const flat = Math.hypot(o.n[0], o.n[2]);
  if (flat < 0.3) return null;
  const k = o.n[1] * (o.y - floor) / (flat * flat), dx = -o.n[2] / flat, dz = o.n[0] / flat, s = dx * o.d[0] + dz * o.d[2] < 0 ? -1 : 1;
  if (Math.abs(k * flat) > 14) return null;
  return { x: o.x + o.n[0] * k, z: o.z + o.n[2] * k, dx: dx * s, dz: dz * s };
}
// a blade's way at any slant ahead of an eye, `off` rad beside where one looks: from the way f, turned `roll` about it, w rad wide
export function slash(f, roll, w = 1.6, off = 0, up = 0) {
  const flat = Math.hypot(f[0], f[2]) || 1e-3, yaw = Math.atan2(f[0], f[2]) + off, pitch = Math.atan2(f[1], flat) + up;
  const g = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], r = unit([-g[2], 0, g[0]]), v = cross(r, g), c = Math.cos(roll), s = Math.sin(roll);
  const u = [0, 1, 2].map(i => r[i] * c + v[i] * s), k = Math.tan(Math.min(1.3, w / 2));
  return [unit(g.map((x, i) => x - u[i] * k)), unit(g.map((x, i) => x + u[i] * k))];
}
// how fast time is wound back (s for each second), the longer it is held the faster
export const winding = t => Math.min(240, 1.05 * 2 ** t);
// doom, by its time: what the sky, the pull and the dark are at (0-1), and whether it has all come back
export function doomAt(t) {
  return { sky: smooth(t / 1.8) * (1 - smooth((t - 10.6) / 1.4)), hole: smooth((t - 1.6) / 2.6) * (1 - smooth((t - 9.6) / 0.4)), pull: smooth((t - 2.2) / 5), lift: smooth((t - 6.4) / 2.6), dark: smooth((t - 8.5) / 0.9) * (1 - smooth((t - 10.4) / 1.6)), back: t >= 9.9 };
}
