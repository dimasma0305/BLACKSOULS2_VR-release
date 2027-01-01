// Ten legends of the cheat book (game/skill-library.js: their numbers, world/legend-view.js: how they look): a blow that cracks the air,
// a giant that stands about its caster, a body that moves by itself, a world of rubber, a touch that turns things into bombs, a room where
// cuts do not hurt yet, a black fire nothing puts out, a coin shot as a bolt, stone that takes a shape and a row of giants on the march.
// Ideas alone, as in power-magic.js, and by the same rules: paid in MP, never in co-op or on a stage, no boss held or moved, no way
// opened that the map keeps shut. Nothing of the world is touched while time stands.
import { G } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { cheatOf, spellType } from '../game/skill-library.js';
import { between, sheetOf, slash, smooth } from '../world/cheat-forms.js';
import { clamp01 } from '../world/great-forms.js';
import { cheatPrice, levy } from './cheat-cost.js';
import { footprint } from '../game/destruction-library.js';
import { POWERS, bodyHigh, devour, fights, homes, inside, right, sizeOf } from './power-magic.js';
import { R, V, at3, every, fly, grown, meet, toHand } from './cheat-tools.js';

// What the blast tools take is multiplied by the caster's strength in them; what is measured out here goes by it within bounds.
const strength = c => footprint(spellType(c)), size = c => Math.min(1.4, Math.max(0.5, strength(c)));
const still = me => !!me.combat.fracture?.active;
const low = (me, x, z) => V(x, me.floor(x, z), z);
const hurtable = e => e.alive && !e.hidden && !e.untargetable;
const level = d => { const l = Math.hypot(d.x, d.z) || 1; return V(d.x / l, 0, d.z / l); };
// let go: at once, or - time stands - when it runs again. True: later
const later = (me, s, a, deed) => { s.goes = true; return !!me.combat.fracture?.defer(() => { if (!s.gone) deed(me, s, a); }); };
const adrift = me => [...homes(me).flatMap(h => h.all), ...(me.combat.breakables?.adrift || [])].filter(o => o.v && !o.sink && !o.held && !o.unmade);
const wake = o => { if ('asleep' in o) o.asleep = false; if ('rest' in o) { o.rest = false; o.low = 0; } if ('free' in o) o.free = 0; };
// one thing and no more is not there any longer: no fire, no stones, nothing left of it to lie about
function vanish(me, s, at, r) {
  const m = me.combat, b = m.breach, type = spellType(s.c), k = strength(s.c), low1 = low(me, at.x, at.z), up = at.y - r - low1.y;
  if (up < 2) m.breakables?.sweep?.(low1, r * 0.8 / k, false, type);
  me.works?.bore?.([at3(at)], r / k, null, true, type);
  if (b?.chaos?.on && up < 1) b.chaos.blast(low1, r / k, 7, type);
  if (at.y - low1.y < 0.6 && !b?.wet?.(low1)) me.pit(low1, r * 0.7 / k, null, { type, quiet: true });
  for (const t of [0, 0.05, 0.16, 0.4]) me.after(t, () => devour(me, at, r + 0.9));
}
const standing = (me, id) => me.live.find(s => s.id === id && !s.spent && !s.gone);

// ---- what combat.js asks: an enemy's blow is about to land. True: it does not ------------------------------------------------
export function meets(me, e, { certain = false, delayed = false } = {}) {
  if (!me.on || certain || delayed || still(me)) return false;
  const s = me.trance;
  if (s && !s.spent && !s.gone) {
    if (!levy(s.c)) { LEGENDS.trance.wake(me, s); return false; }
    LEGENDS.trance.slip(me, s, e); return true;
  }
  const g = standing(me, 'giant');
  if (!g || g.t < g.c.full) return false;
  // (its guard is paid blow by blow, and without that it is no guard)
  if (!levy(g.c)) { me.drop(g); return false; }
  g.hit = g.t; me.great.sound('Blow8', 80, 55, g); me.great.sound('Sword4', 60, 50, g); me.great.shake(g, 0.35); G.input.haptic?.('left', 0.6, 80);
  return true;
}

export const LEGENDS = {
  // the air itself is struck, and cracks; behind it the ground, the houses and the lake
  rift: {
    form: 'rift',
    begin(me, s) { Object.assign(s, { go: 0, way: me.ray().d.clone(), from: me.hand() }); toHand(me, s); me.great.sound('Earth4', 80, 50, s); },
    step(me, s, dt) {
      if (s.held) {
        s.go = grown(s); toHand(me, s); s.way.copy(me.ray().d); me.tint(-20, -16, -8, 60, s.go);
        if (every(s, 'hum', 0.4)) me.great.sound('Earth4', 40 + 45 * s.go, 50, s);
        if (!still(me) && every(s, 'grit', 0.12)) { const h = me.head(); me.combat.breach?.clods?.(low(me, h.x, h.z), 3, 1 + Math.round(2 * s.go), null); me.great.shake(s, 0.05 + 0.12 * s.go); }
        return;
      }
      if (s.let === undefined || !(dt > 0)) return;
      // (the whole place leans, to one side and then to the other, and what is loose goes with it)
      const t = s.t - s.let, much = Math.sin(clamp01(t / 3.2) * Math.PI) * s.go, side = Math.sin(t * 2.3) * much;
      if (t > 3.4) return;
      for (const o of adrift(me)) {
        const on = (o.p.x - s.from.x) * s.flat.x + (o.p.z - s.from.z) * s.flat.z;
        if (on < 1.5 || on > s.far) continue;
        wake(o); o.v.x += s.side.x * side * 15 * dt; o.v.z += s.side.z * side * 15 * dt;
      }
      for (const { e } of me.great.foes(s.mid, s.far * 0.5)) if (hurtable(e) && e.battle && !me.great.heavy(e)) me.great.shift(e, e.fx + s.side.x * side * 2.2 * dt / T, e.fy + s.side.z * side * 2.2 * dt / T);
      if (every(s, 'groan', 0.55)) { me.great.sound('Earth9', 60 * much + 15, 50, s); me.great.shake(s, 0.3 * much, 60); }
    },
    release(me, s, a) {
      if (later(me, s, a, LEGENDS.rift.release)) return;
      const c = s.c, m = me.combat, b = m.breach, k = strength(c), h = me.head(), { d } = me.ray(), flat = level(d), side = right(flat), go = s.go = Math.max(0.15, s.go), far = between(c.far, go, 1) * Math.sqrt(size(c)), hit = new Set();
      Object.assign(s, { let: s.t, free: false, life: s.t + 4.2, from: h.clone(), way: d.clone(), flat, side, far, mid: h.clone().addScaledVector(flat, far * 0.5) }); me.put(s, h.clone().addScaledVector(d, 2.3).add(V(0, -0.1, 0)));
      me.flash([235, 245, 255], 100 + 90 * go, 10); me.great.sound('Crash', 100, 60, s); me.great.sound('Explosion2', 95, 45, s); me.great.sound('Earth9', 100, 45, s); me.great.shake(s, 0.8 + 0.6 * go, 90); G.input.haptic?.('right', 1, 320);
      for (let x = 2.4, i = 0; x < far; x += 2.6, i++) me.after(0.05 + x / 30, () => {
        const wide = 1.2 + x * c.fan, n = Math.min(3, 1 + Math.floor(wide / 3.4));
        for (const { e } of me.great.foes(h, x + 1.6)) {
          const p = me.great.feet(e), on = (p.x - h.x) * flat.x + (p.z - h.z) * flat.z, off = Math.abs((p.x - h.x) * side.x + (p.z - h.z) * side.z);
          if (hit.has(e) || !hurtable(e) || on < -0.4 || off > 1.2 + on * c.fan + (e.hr || 0) * T) continue;
          hit.add(e); me.hurt(s, e, +(c.share * (0.4 + 0.6 * go) * (1 - 0.4 * x / far)).toFixed(3), h); me.great.toss(e, 1.5); me.great.fling(e, h, 1, 0.3);
        }
        for (let j = 0; j < n; j++) {
          const w = n === 1 ? R() * 0.5 : (j / (n - 1) * 2 - 1) * 0.8 + R() * 0.2, p = low(me, h.x + flat.x * x + side.x * w * wide, h.z + flat.z * x + side.z * w * wide);
          if (!inside(p)) continue;
          const r = (1.2 + 0.5 * go + x * 0.03);
          if (i % 2 === j % 2) b?.trenchesSoon?.([[p, { way: Math.atan2(flat.z, flat.x) + w * 0.5 + R() * 0.7, half: 1.9 + R() * 0.6, r: 0.42 + 0.25 * go, bow: R(), run: 0.08, fling: 5, much: 0.7, split: true }]]);
          m.breakables?.blast(p, r / k, 5, undefined, spellType(s.c)); if (b?.chaos?.on) b.chaos.blast(p, r / k, 7, spellType(s.c)); else if (me.solid(at3(p, 1)) === 'wall') b?.hit?.(at3(p, 1), flat, 5);
          // (from low down, so that a house loses its foot and comes over)
          me.works?.strike({ x: p.x, y: p.y + 0.7, z: p.z }, (r + 0.5) / k, { x: flat.x * 3, y: 1, z: flat.z * 3 }, undefined, spellType(s.c));
          if (b?.wet?.(p) && i % 2 === 0) b.douse(p, 2.6, 'earth', true); else b?.jolt?.(p, 7, 2 + go);
          G.scenery?.gust(p, 5);
        }
        if (i % 2) me.great.dust(low(me, h.x + flat.x * x, h.z + flat.z * x), 3, 1.6 + x * 0.04); if (i % 3 === 0) me.great.sound('Earth3', 90, 50 + 3 * i, h);
      });
      if (go > 0.6) me.after(0.2, () => me.fell(low(me, s.mid.x, s.mid.z), far * 0.32 / k, false, 26));
      if (go > 0.3 && me.open()) me.after(0.9, () => LEGENDS.rift.sea(me, s));
    },
    // the shock has gone out to both sides, and the sea comes back from there: a wall of water from the left and one from the right, which
    // meet where the ground was split. They keep clear of the one who called them. (wonder-magic.js moves them: the Great Tide's own water)
    sea(me, s) {
      if (s.gone) return;
      const c = cheatOf('tide'), go = s.go, wide = Math.min(24, s.far * 0.38), done = new Set(), pair = {}; let any = false;
      me.great.sound('Water5', 100, 45, s); me.great.sound('Earth9', 100, 40, s);
      for (const side of [-1, 1]) {
        let far = 0, at = null;
        for (let d = 34; d >= 9 && !at; d -= 2.5) { const p = low(me, s.mid.x + s.side.x * side * d, s.mid.z + s.side.z * side * d); if (inside(p) && me.solid(at3(p, 5)) !== 'wall') { at = p; far = d; } }
        if (!at) continue; any = true;
        me.add('surge', c, at, { id: 'tide', goes: true, free: false, held: false, let: 0, life: Infinity, go, dx: -s.side.x * side, dz: -s.side.z * side, wide, high: between(s.c.sea, go, 1) * (0.9 + 0.2 * Math.random()), tall: 0.1, run: 0, far: far + 1, near: 4, at: -9, from: s.from.clone(), done, pair,
          pace: 17, blow: c.share * 0.6, over: 5, gap: 3, rise: 0.8, meets: true });
      }
      if (any) me.great.shake(s, 0.7, 70);
    },
  },

  // a giant of light about its caster: it strikes when one says so, and stops what comes
  giant: {
    form: 'guardian',
    begin(me, s) { Object.assign(s, { fresh: true, turn: 1, n: 0, swing: null, hit: -9, down: null, next: 0 }); LEGENDS.giant.stand(me, s, 1); me.great.sound('Saint6', 80, 50, s); me.great.sound('Darkness2', 80, 50, s); me.flash([200, 220, 255], 110, 16); me.great.shake(s, 0.5); },
    stand(me, s, near) { const h = me.head(), l = level(me.ray().d), w = Math.atan2(l.x * s.dz - l.z * s.dx, l.x * s.dx + l.z * s.dz) * near, dx = s.dx * Math.cos(w) + s.dz * Math.sin(w), dz = s.dz * Math.cos(w) - s.dx * Math.sin(w), q = Math.hypot(dx, dz) || 1; s.dx = dx / q; s.dz = dz / q; me.put(s, low(me, h.x, h.z)); },
    step(me, s, dt) {
      if (s.spent) { LEGENDS.giant.stand(me, s, 0.2); return; }
      LEGENDS.giant.stand(me, s, Math.min(1, dt * 7)); me.tint(-6, 0, 16, 26, clamp01(s.t * 1.5));
      if (every(s, 'hum', 1.1)) me.great.sound('Saint1', 34, 45, s);
      const w = s.swing;
      if (!w || still(me)) return;
      w.t += dt;
      if (!w.done && w.t >= w.at) { w.done = true; LEGENDS.giant.lands(me, s, w); }
      if (w.t > w.at + 0.5) s.swing = null;
    },
    // a touch: a stroke across; held a moment: one from above
    hand(me, s, { pressed, held, dt }) {
      if (s.fresh) { if (!held) s.fresh = false; return; }
      if (pressed && s.t >= s.c.full && s.t >= s.next) s.down = 0;
      if (s.down === null) return;
      if (held) { s.down += dt; return; }
      const heavy = s.down > 0.45; s.down = null; s.next = s.t + (heavy ? 1.15 : 0.7);
      if (me.combat.fracture?.defer(() => { if (!s.gone && !s.spent) LEGENDS.giant.strike(me, s, heavy); })) return;
      LEGENDS.giant.strike(me, s, heavy);
    },
    strike(me, s, heavy) {
      s.turn = -s.turn; s.n++; s.swing = { t: 0, at: heavy ? 0.42 : 0.24, heavy, side: s.turn, roll: [-0.3, 0.5, -0.75, 0.15][s.n % 4], done: false }; me.great.sound('Wind7', 95, heavy ? 40 : 55, s);
    },
    lands(me, s, w) {
      const c = s.c, m = me.combat, k = strength(c), h = me.head(), { d } = me.ray(), flat = level(d), far = c.reach * size(c), hit = new Set();
      if (w.heavy) {
        const a = me.aim(far), on = Math.max(3.2, Math.min(far, Math.hypot(a.at.x - h.x, a.at.z - h.z))), at = low(me, h.x + flat.x * on, h.z + flat.z * on); s.mark = at;
        me.havoc(s, at, { dig: 1.9, stone: 4, trees: 4.5, kind: 'earth', burnt: false, cracks: 3 }); me.hurtAll(s, at, 3.4, +(c.share * 1.7).toFixed(3), { fling: 0.4, toss: 1.4 }); me.shock(s, at, 7, 0.6, 1.8);
        me.great.sound('Explosion2', 95, 50, at); me.great.shake(at, 0.8, 40); G.input.haptic?.('right', 1, 200); return;
      }
      for (const { e } of me.great.foes(h, far)) {
        const p = me.great.feet(e), x = p.x - h.x, z = p.z - h.z, l = Math.hypot(x, z) || 1;
        if (!hurtable(e) || l > 1.4 && (x * flat.x + z * flat.z) / l < 0.42) continue;
        hit.add(e); me.hurt(s, e, c.share, h); const u = right(flat); me.great.fling(e, { x: p.x + u.x * w.side, z: p.z + u.z * w.side }, 1, 0.45); me.great.toss(e, 0.8);
      }
      const [q0, q1] = slash([flat.x, Math.max(-0.25, Math.min(0.4, d.y)), flat.z], w.roll * w.side, 1.9), sheet = sheetOf(V(h.x, h.y + 0.5, h.z), q0, q1, far, 0.34);
      if (sheet) me.sever(s, sheet, { share: 0, fast: 90, great: true, struck: hit });
      for (let i = -2; i <= 2; i++) { const a = i * 0.36, x = flat.x * Math.cos(a) - flat.z * Math.sin(a), z = flat.z * Math.cos(a) + flat.x * Math.sin(a), p = low(me, h.x + x * far * 0.7, h.z + z * far * 0.7); if (inside(p)) { m.breakables?.blast(p, 1.7 / k, 5, undefined, spellType(s.c)); if (m.breach?.chaos?.on) m.breach.chaos.blast(p, 1.5 / k, 6, spellType(s.c)); G.scenery?.gust(p, 6); } }
      me.great.sound('Sword5', 95, 45, s); me.great.sound('Earth9', 70, 80, s); me.great.shake(s, 0.45, 30); G.input.haptic?.('right', 0.8, 110);
    },
    release(me, s) { s.goes = true; s.swing = null; me.fade(s, 0.9); me.great.sound('Saint6', 60, 40, s); },
    drop(me, s) { LEGENDS.giant.release(me, s); },
  },

  // the body moves before the mind does: blows pass by, and are answered. The hand is free for anything else meanwhile
  trance: {
    form: 'trance',
    // (called for again: it ends, and costs nothing)
    off(me) { const s = me.trance; if (!s || s.gone || s.spent) return false; LEGENDS.trance.wake(me, s); return true; },
    begin(me, s) { const h = me.head(); me.put(s, low(me, h.x, h.z)); Object.assign(s, { goes: true, mpTime: 0, ghosts: [], again: 0, slowed: -9 }); me.trance = s; me.flash([235, 240, 255], 130, 12); me.great.sound('Saint5', 90, 90, s); me.great.sound('Wind5', 70, 90, s); me.shock(s, s, 4, 0.6, 1.6); },
    step(me, s, dt) {
      const h = me.head(); me.put(s, low(me, h.x, h.z));
      if (s.spent) return;
      if (!s.handed && s.t > 0.05) { s.handed = true; if (me.combat.ready?.cheat === s.c) me.combat.cancelReady(); }
      me.tint(-8, -4, 10, 46, clamp01(s.t * 2)); if (every(s, 'hum', 1.6)) me.great.sound('Saint1', 26, 90, s);
      s.ghosts = s.ghosts.filter(g => s.t - g.t < 0.8);
      s.mpTime += dt;
      while (s.mpTime > 1) { s.mpTime -= 1; if (!levy(s.c, s.c.upkeep)) { LEGENDS.trance.wake(me, s); return; } }
    },
    slip(me, s, e) {
      const h = me.head(), at = low(me, h.x, h.z), p = e?.alive ? me.great.feet(e) : null, way = p ? level(V(p.x - at.x, 0, p.z - at.z)) : level(me.ray().d), u = right(way); s.turn = -s.turn;
      // (the rest of the same flurry goes by with it)
      G.player.invuln = Math.max(G.player.invuln || 0, 0.28);
      for (const k of [0.55, 1.15]) s.ghosts.push({ x: at.x + u.x * s.turn * k, y: at.y, z: at.z + u.z * s.turn * k, a: Math.atan2(way.x, way.z), t: s.t + (k - 0.55) * 0.12, side: s.turn });
      if (s.ghosts.length > 12) s.ghosts.splice(0, s.ghosts.length - 12);
      me.great.sound('Wind7', 70, 150, at); G.input.haptic?.('left', 0.25, 30);
      if (s.t - s.slowed > 1.4) { s.slowed = s.t; me.slow = 0.12; }
      if (!p || s.t < s.again || !hurtable(e) || Math.hypot(p.x - at.x, p.z - at.z) > s.c.range + (e.hr || 0) * T) return;
      s.again = s.t + 0.35; const mid = bodyHigh(e); me.hurt(s, e, s.c.share, h); me.great.fling(e, h, 1, 0.25);
      for (let i = 0; i < 3; i++) { const q = V(R() * 1.4, 0.5 + R(), R() * 1.4); me.add('streak', s.c, mid, { from: mid.clone().sub(q), to: mid.clone().add(q), wide: 0.05, life: 0.25, dark: 0 }); }
      me.great.sound('Blow8', 80, 120, mid); me.great.shake(mid, 0.2);
    },
    wake(me, s) { if (me.trance === s) me.trance = null; me.fade(s, 0.6); me.great.sound('Down1', 70, 80, s); },
    release(me, s) { s.goes = true; },
    end(me, s) { if (me.trance === s) me.trance = null; },
  },

  // a fist of rubber as large as a house, and where it came down all is rubber for a while
  bounce: {
    form: 'elastic',
    begin(me, s) { Object.assign(s, { go: 0, way: me.ray().d.clone(), from: me.hand(), r: 0.2, bodies: new Map() }); LEGENDS.bounce.draw(me, s); me.great.sound('Up4', 80, 60, s); },
    draw(me, s) { me.hand(s.from); s.way.copy(me.ray().d); s.r = between(s.c.size, s.go, 1) * Math.sqrt(size(s.c)); me.put(s, s.from.clone().addScaledVector(right(s.way), 0.8 + s.r * 1.35).addScaledVector(s.way, 1 + s.r * 1.6).add(V(0, 0.3 + s.r * 0.7, 0))); },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) { s.go = grown(s); LEGENDS.bounce.draw(me, s); if (every(s, 'hum', 0.3)) me.great.sound('Up4', 40 + 30 * s.go, 60 + 60 * s.go, s); return; }
      if (s.let === undefined || s.spent || !(dt > 0)) return;
      me.hand(s.from);
      if (!s.at) {
        let e = null; const from = at3(s);
        const end = fly(me, s, dt, p => p.distanceTo(from) > 0.2 && ((e = me.body(p, s.r * 0.8)) || meet(me, p, s.r * 0.6))) || s.t - s.let > c.range / c.speed;
        if (end) LEGENDS.bounce.lands(me, s, e);
        return;
      }
      // (the arm comes back; the place goes on)
      const f = s.at, t = s.t - f.t, m = me.combat; s.back = clamp01((t - 0.12) / 0.35);
      if (every(s, 'beat', 0.62)) {
        const n = s.beats = (s.beats || 0) + 1, high = 6.4 * Math.max(0.35, 1 - 0.09 * n);
        for (const o of adrift(me)) if (Math.hypot(o.p.x - f.x, o.p.z - f.z) < f.r && o.p.y < me.floor(o.p.x, o.p.z) + sizeOf(o) + 1.2) { wake(o); o.v.set(o.v.x * 0.6 + R() * 2.4, high * (0.7 + 0.5 * Math.random()), o.v.z * 0.6 + R() * 2.4); }
        for (const { e } of me.great.foes(f, f.r)) if (hurtable(e) && !s.bodies.has(e) && s.bodies.size < 12 && me.catchForDamage(s, e)) s.bodies.set(e, { v: 7.2, n: 0, height: e.lift || 0 });
        G.scenery?.gust(at3(f), f.r); m.breach?.jolt?.(f, 5, 1.2); me.great.sound('Up4', 55, 60 + 10 * (n % 3), f);
      }
      for (const [e, b] of s.bodies) {
        if (b.over || !e.alive) { if (e.swept === s) e.swept = null; continue; }
        // Resolve the three impacts on the same arc even for grounded bosses.
        b.v -= 17 * dt; b.height = Math.max(0, b.height + b.v * dt);
        if (e.swept === s) e.lift = b.height;
        if (b.height > 0 || b.v > 0) continue;
        // (three times it comes down, and then it has its feet again)
        me.hurt(s, e, c.knock, f); me.great.sound('Blow8', 45, 130, f); b.v = 6.4 - 1.3 * b.n; if (++b.n >= 3) { b.over = true; if (e.swept === s) e.swept = null; }
      }
      // what is shot into it goes back where it came from
      for (const p of m.projectiles) {
        const x = p.mesh?.position;
        if (p.owner !== 'enemy' || !(p.life > 0) || !x || Math.hypot(x.x - f.x, x.z - f.z) > f.r || x.y > f.y + 4) continue;
        me.great.sound('Reflection', 70, 130, x); if (p.enemy && p.skill) m.reflectOntoEnemy(p.enemy, p.skill, { shot: p }); else { p.life = 0; p.struck = true; }
      }
    },
    lands(me, s, e) {
      const c = s.c, go = s.go, at = low(me, s.x, s.z), high = s.y - at.y > s.r + 2.2, k = 0.4 + 0.6 * go; if (e) me.hurt(s, e, +(c.share * k * 0.5).toFixed(3), s.from);
      s.at = { x: at.x, y: at.y, z: at.z, r: between(c.reach, go, 1) * size(c), t: s.t }; s.life = s.t + c.life; s.beat = s.t + 0.25;
      if (high) me.wreck(s, at3(s), 2 + 2 * go, 5, { stone: 2 + 3 * go, kind: 'earth' }); else me.havoc(s, at, { dig: 0.8 + 1.5 * go, stone: 2 + 3 * go, trees: 3 + 4 * go, kind: 'earth', burnt: false, cracks: 0 });
      me.hurtAll(s, at, 2 + 2.6 * go, +(c.share * k).toFixed(3), { fling: 0.4, toss: 1.4 }); me.throwOut(at, 6, 9); me.shock(s, at, s.at.r, 0.7, 1.6);
      me.great.sound('Blow8', 100, 45, at); me.great.sound('Down4', 80, 120, at); me.great.shake(at, 0.5 + 0.4 * go, 45); G.input.haptic?.('right', 0.9, 160);
    },
    release(me, s, a) {
      if (later(me, s, a, LEGENDS.bounce.release)) return;
      LEGENDS.bounce.draw(me, s); const to = me.aim(s.c.range).p.clone().sub(at3(s)); if (to.lengthSq() < 4) to.copy(me.ray().d); s.v = to.normalize().multiplyScalar(s.c.speed); s.way.copy(to);
      Object.assign(s, { let: s.t, free: false, go: Math.max(0.12, s.go) }); me.great.sound('Wind7', 95, 60, s); me.great.sound('Bow1', 90, 50, s);
    },
    end(me, s) { s.bodies?.clear(); },
    drop(me, s) { me.loose(s); },
  },

  // what one points at is a bomb from now on. It waits for its word
  bomb: {
    form: 'mine',
    // (one at a time. With it laid the word itself is free)
    settled: me => me.armed.length > 0,
    begin(me, s) { toHand(me, s); if (s.settled) { s.word = true; return; } me.great.sound('Switch2', 60, 70, s); },
    step(me, s) {
      if (!s.set || s.spent) return;
      if (s.e) { if (s.e.alive && !s.e.hidden) me.put(s, bodyHigh(s.e)); else s.e = null; }
      if (every(s, 'tick', 1)) me.great.sound('Cursor1', 22, 70, s);
    },
    release(me, s, a) {
      if (later(me, s, a, LEGENDS.bomb.release)) return;
      if (s.word) { me.fade(s, 0.2); me.great.sound('Switch2', 95, 50, s); G.input.haptic?.('right', 0.8, 60); for (const o of me.armed.splice(0)) me.after(0.12, () => LEGENDS.bomb.blows(me, o)); return; }
      const c = s.c, q = me.aim(c.range); let at = q.e ? bodyHigh(q.e) : q.what === 'out' || q.far >= c.range ? at3(q.at, 0.3) : q.p.clone(), tree = null;
      if (!q.e) for (let t = 0.6; !tree && t < Math.min(q.far, c.range); t += 0.3) { const p = q.o.clone().addScaledVector(q.d, t); if ((tree = me.tall(p))) at = p; }
      Object.assign(s, { set: true, free: false, stays: true, e: q.e || null, on: q.e ? 'foe' : tree ? 'tree' : q.what, life: Infinity }); me.put(s, at); me.armed.push(s); me.combat.spawnGlow?.(at.clone(), { color: c.b, size: 0.9, life: 0.3, grow: 1.6 }); me.great.sound('Cursor1', 80, 60, at); G.input.haptic?.('right', 0.4, 40);
    },
    blows(me, s) {
      if (s.gone) return;
      const c = s.c, e = s.e?.alive ? s.e : null, at = e ? bodyHigh(e) : at3(s), m = me.combat; me.fade(s, 0.1);
      if (e) { me.hurt(s, e, c.share, at); if (!e.alive) e.timer = 9; }
      // (those who stood touching it)
      for (const { e: o } of me.great.foes(at, c.reach)) if (o !== e && hurtable(o) && Math.abs(bodyHigh(o).y - at.y) < c.reach + 1) { me.hurt(s, o, +(c.share * (e ? c.beside : 0.6)).toFixed(3), at); me.great.fling(o, at, 1, 0.3); }
      vanish(me, s, at, e ? Math.max(1.2, Math.min(c.reach, e.h * 0.5)) : c.reach);
      for (const [size1, life, color] of [[3.4, 0.22, 0xffffff], [2.4, 0.45, c.b], [1.4, 0.8, c.a]]) m.spawnGlow?.(at.clone(), { color, size: size1, life, grow: 1.5 });
      for (let i = 0; i < 26; i++) m.spawnGlow?.(at.clone().add(V(R(), R() * 1.4, R())), { color: i % 2 ? c.a : 0xffffff, size: 0.07 + 0.08 * Math.random(), life: 0.7 + 0.8 * Math.random(), grow: 0.4, grav: -0.5, vel: V(R() * 1.2, 0.6 + Math.random(), R() * 1.2) });
      me.flash([255, 225, 240], 30, 5); me.great.sound('Explosion1', 90, 140, at); me.great.sound('Saint3', 55, 140, at); me.great.shake(at, 0.35, 30); G.input.haptic?.('right', 0.7, 90); G.scenery?.gust(low(me, at.x, at.z), 4);
    },
    drop(me, s) { if (!s.set) me.fade(s, 0.1); },
    end(me, s) { me.armed = me.armed.filter(o => o !== s); },
  },

  // a room of one's own: what is cut in it is only parted, and one can change places with what is there. Then it closes
  chamber: {
    form: 'chamber',
    begin(me, s) { const h = me.head(); me.put(s, low(me, h.x, h.z)); Object.assign(s, { fresh: true, reach: 0.5, go: 0, owed: new Map(), down: null, next: 0, n: 0 }); me.great.sound('Barrier', 90, 60, s); me.great.sound('Saint2', 60, 90, s); },
    step(me, s, dt) {
      const c = s.c; if (s.spent) return;
      // (as wide as the first press was long)
      if (s.fresh) s.go = grown(s);
      s.want = between(c.reach, s.go, 1) * size(c); s.reach += (s.want - s.reach) * Math.min(1, dt * 7); me.tint(-14, 2, 10, 34, clamp01(s.t * 2));
      if (every(s, 'hum', 1.2)) me.great.sound('Saint1', 28, 70, s);
      if (s.t > c.most) me.release(s);
    },
    within: (s, p) => Math.hypot(p.x - s.x, p.z - s.z) < s.reach + 0.4,
    hand(me, s, { pressed, held, dt }) {
      if (s.fresh) { if (!held) s.fresh = false; return; }
      if (pressed && s.t >= s.next) s.down = 0;
      if (s.down === null) return;
      if (held) { s.down += dt; if (s.down < 0.4) return; }
      const far = s.down >= 0.4; s.down = null; s.next = s.t + (far ? 0.5 : 0.24);
      const act = () => { if (!s.gone && !s.spent) LEGENDS.chamber[far ? 'swap' : 'cut'](me, s); };
      if (!me.combat.fracture?.defer(act)) act();
    },
    cut(me, s) {
      const c = s.c, h = me.head(), { d } = me.ray(), flat = level(d), far = s.reach * 1.9, roll = [-0.35, 1.25, 0.6, -1.1, 0.05, 1.55][s.n++ % 6], [q0, q1] = slash(d.toArray(), roll, 1.5), sheet = sheetOf(h, q0, q1, far, 0.26);
      if (!LEGENDS.chamber.within(s, h)) { me.great.sound('Cancel2', 60, 90, s); return; }
      for (const { e } of me.great.foes(s, s.reach)) { const p = me.great.feet(e), x = p.x - h.x, z = p.z - h.z, l = Math.hypot(x, z) || 1; if (hurtable(e) && (x * flat.x + z * flat.z) / l > 0.7) { s.owed.set(e, Math.min(c.many, (s.owed.get(e) || 0) + 1)); me.combat.spawnGlow?.(bodyHigh(e), { color: c.b, size: 0.8, life: 0.3, grow: 1.4 }); } }
      const a = V(...q0), b = V(...q1); me.add('streak', c, h, { from: h.clone().addScaledVector(a, 5), to: h.clone().addScaledVector(b, 5), wide: 0.07, life: 0.32 }); me.great.sound('Sword5', 80, 110 + 40 * Math.random(), s); G.input.haptic?.('right', 0.4, 40);
      if (sheet) me.sever(s, sheet, { share: 0, fast: 160, great: true, struck: new Set(s.owed.keys()), dug: false });
    },
    swap(me, s) {
      const pl = G.player, a = me.aim(s.reach * 2), h = me.head(), here = low(me, h.x, h.z), no = () => { me.great.sound('Cancel2', 60, 90, s); };
      let to = null, e = a.e && hurtable(a.e) && a.e.battle && !me.great.heavy(a.e) ? a.e : null, o = null;
      if (e) to = me.great.feet(e); else {
        let least = 0.9; for (const q of adrift(me)) { const v = q.p.clone().sub(a.o), on = v.dot(a.d); if (on < 1.5 || on > a.far + 1.5) continue; const off = Math.sqrt(Math.max(0, v.lengthSq() - on * on)) - sizeOf(q) * 0.6; if (off < least) { least = off; o = q; } }
        if (o) to = o.p;
      }
      if (!to || !LEGENDS.chamber.within(s, to) || !LEGENDS.chamber.within(s, h) || !pl.canMove()) { no(); return; }
      // only to where one could have walked from here, and near enough to where it was
      const b = POWERS.mark.reach(me, to), pc = G.map.playerChar, was = { x: pc.fx, y: pc.fy };
      if (Math.hypot(b.x - (to.x / T - 0.5), b.y - (to.z / T - 0.5)) > 1.6) { no(); return; }
      pl.teleportTo(b.x, b.y); if (pl.air) pl.air = null; pl.invuln = Math.max(pl.invuln || 0, 0.35);
      if (e) { e.fx = was.x; e.fy = was.y; e.knock.x = e.knock.y = 0; } else { wake(o); o.p.set(here.x, here.y + sizeOf(o) + 0.4, here.z); o.v.set(0, 1, 0); }
      for (const p of [here, low(me, to.x, to.z)]) for (let i = 0; i < 2; i++) me.add('streak', s.c, p, { from: at3(p, 0), to: at3(p, 2.4), bend: V(R() * 1.5, 0, R() * 1.5), wide: 0.06, life: 0.35 });
      me.flash([190, 240, 255], 90, 6); me.great.sound('Flash1', 85, 110, s); G.input.haptic?.('right', 0.5, 60);
    },
    // closed: all that was only parted comes apart, and hurts
    release(me, s, a) {
      if (s.closed) return; s.closed = true; s.goes = true;
      const done = () => {
        const c = s.c; if (s.gone) return; me.fade(s, 0.5); me.great.sound('Switch2', 90, 60, s);
        for (const [e, n] of s.owed) { if (!hurtable(e)) continue; me.hurt(s, e, +(c.share * n).toFixed(3), s); me.great.toss(e, 0.5 + 0.12 * n); const p = bodyHigh(e); for (let i = 0; i < Math.min(4, n); i++) { const q = V(R(), R(), R()).normalize(); me.add('streak', c, p, { from: p.clone().sub(q), to: p.clone().add(q), wide: 0.05, life: 0.3 }); } }
        if (s.owed.size) { me.great.sound('Sword5', 100, 60, s); me.great.shake(s, 0.5, 40); me.flash([210, 245, 255], 100, 8); }
        for (const o of adrift(me)) if (LEGENDS.chamber.within(s, o.p)) { wake(o); o.v.add(V(R() * 5, 2 + 2 * Math.random(), R() * 5)); }
      };
      if (!me.combat.fracture?.defer(done)) done();
    },
    drop(me, s) { LEGENDS.chamber.release(me, s); },
  },

  // black fire, where one looks. No water and no wind puts it out: only its time does
  pyre: {
    form: 'blackfire',
    begin(me, s) {
      toHand(me, s); Object.assign(s, { list: [], on: new Map(), since: new Map(), hot: new Map(), turn1: 0, stays: true });
      // (one fire: what burns already goes on burning in it)
      const old = me.live.find(o => o.id === 'pyre' && o !== s && !o.gone); if (old) { for (const q of old.list) s.list.push({ ...q, t: q.t - old.t }); for (const e of old.on.keys()) s.on.set(e, Infinity); me.over(old); }
      me.great.sound('Darkness2', 80, 70, s); me.great.sound('Fire1', 80, 50, s); },
    step(me, s, dt) {
      const c = s.c, m = me.combat, b = m.breach, k = strength(c);
      if (s.spent || still(me) || !(dt > 0)) return;
      if (s.held) {
        me.tint(-18, -34, -30, 40, clamp01(s.t * 2)); toHand(me, s);
        // (the eye pays for it as well: HP for as long as one looks, and it shuts before it would cost one's life)
        s.sore = (s.sore || 0) + dt; const { actor, free } = cheatPrice(c);
        while (s.sore >= 0.5) {
          s.sore -= 0.5; if (free || !actor) continue;
          const due = Math.max(1, Math.round(actor.mhp * c.strain * 0.5)); if (actor.hp <= due) { me.dry = true; me.release(s); return; }
          actor.hp -= due; me.great.sound('Blow8', 18, 60, s);
        }
        if (s.t > 1.5 && !free) me.tint(26, -6, -6, 0, clamp01((s.t - 1.5) / 4));
        if (every(s, 'look', 0.13)) {
          const a = me.aim(c.range), e = a.e && hurtable(a.e) ? a.e : null; let p = null;
          if (e) s.on.set(e, Infinity); else if (a.what && a.what !== 'out') { p = a.what === 'floor' ? at3(a.at) : a.p.clone(); const w = a.what === 'floor' && b?.wet?.(p); if (w) p.y = w.level; }
          // (it creeps out from where one looks, further the longer one looks)
          if (p) { const w = Math.min(2.4, s.t * 0.9), u = right(level(me.ray().d)), n = R() * w; p.x += u.x * n; p.z += u.z * n; if (a.what === 'floor') { const f = level(me.ray().d), o = R() * w; p.x += f.x * o; p.z += f.z * o; if (!b?.wet?.(p)) p.y = me.floor(p.x, p.z); } else p.y = Math.max(me.floor(p.x, p.z), p.y + R() * w); }
          if (p && inside(p)) LEGENDS.pyre.light(me, s, p, 0.85 + 0.5 * Math.random());
        }
      }
      // (ash: there is nothing left of them to burn)
      for (const e of s.on.keys()) if (!e.alive) { s.on.delete(e); const p = e.worldPos(V()); for (let i = 0; i < 14; i++) m.spawnGlow?.(at3(p, 0.2 + 1.4 * Math.random()).add(V(R() * 0.6, 0, R() * 0.6)), { color: 0x2a1016, size: 0.1, life: 1 + Math.random(), grow: 0.5, grav: -0.25, vel: V(R() * 0.5, 0.5, R() * 0.5) }); }
      if (s.list.length || s.on.size) { if (every(s, 'roar', s.held ? 0.5 : 1.8)) me.great.sound('Fire2', s.held ? 55 : 36, 50, s.list[s.list.length - 1] || s); } else if (!s.held) { me.fade(s, 0.3); return; }
      const lit = [...s.on.keys()].filter(e => s.t > (s.since.get(e) ?? -1) + c.spread).map(e => ({ e, p: me.great.feet(e) })), here = me.head();
      for (const e of m.allTargets()) {
        if (!hurtable(e)) continue;
        const p = me.great.feet(e), r = (e.hr || 0) * T, near = s.list.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r + (e.hr || 0) * T && q.y < p.y + (e.h || 1.8) + 0.4 && q.y > p.y - 0.8);
        // (whoever steps in it burns from then on, and so does whoever touches one who burns. Not those far from its caster, who would
        // otherwise be called to fights out of sight)
        if (!s.on.has(e) && !e.puppet && !e.inPlay && Math.hypot(p.x - here.x, p.z - here.z) < 45 && (near || lit.some(q => Math.hypot(q.p.x - p.x, q.p.z - p.z) < 0.55 + r + (q.e.hr || 0) * T && Math.abs(q.p.y - p.y) < 1.6))) { s.on.set(e, Infinity); s.since.set(e, s.t); me.great.sound('Fire1', 60, 60, p); }
        if (s.on.has(e) && s.t >= (s.hot.get(e) || 0)) { s.hot.set(e, s.t + c.beat); me.hurt(s, e, c.share, p); }
      }
      // (it eats what it stands on, one patch at a time)
      if (s.list.length && every(s, 'eat', 0.12)) {
        const q = s.list[s.turn1++ % s.list.length]; if (s.t - q.t > c.eats) return;
        const at = V(q.x, me.floor(q.x, q.z), q.z), up = q.y - at.y;
        if (up < 1.6) { m.breakables?.blast(at, q.r * 0.8 / k, 1.6, undefined, spellType(s.c)); if (s.turn1 % 3 === 0 && !b?.wet?.(at)) b?.digOn?.(at, 0.55, 'dark', spellType(s.c)); }
        me.works?.strike({ x: q.x, y: q.y, z: q.z }, 0.42 / k, null, undefined, spellType(s.c)); b?.stain?.(at3(q), 1.3, 'dark'); if (b?.chaos?.on && q.n++ > 2) { q.n = 0; b.chaos.blast(at, 0.8 / k, 2, spellType(s.c)); }
      }
    },
    light(me, s, p, r) {
      const c = s.c, old = s.list.find(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.75);
      if (old) { old.r = Math.min(1.5, old.r + 0.05); return; }
      s.list.push({ x: p.x, y: p.y, z: p.z, r, t: s.t, until: Infinity, a: Math.random() * 9, n: 0 }); if (s.list.length > c.most) s.list.shift();
    },
    release(me, s) { s.goes = true; s.free = false; },
    // (the book put away while one still looks: what burns goes on burning)
    drop(me, s) { LEGENDS.pyre.release(me, s); },
  },

  // a coin off the thumb, and then it is a line of light from here to the horizon
  rail: {
    form: 'rail',
    begin(me, s) { toHand(me, s); Object.assign(s, { go: 0, way: me.ray().d.clone(), from: me.hand(), len: 0 }); me.great.sound('Bell1', 80, 150, s); me.great.sound('Thunder1', 50, 130, s); },
    step(me, s) {
      if (!s.held) {
        if (s.let === undefined) return;
        if (s.travel < s.len) LEGENDS.rail.advance(me, s);
        if (s.t > s.let + 1.2) me.fade(s, 0.2);
        return;
      }
      s.go = grown(s); toHand(me, s); s.way.copy(me.ray().d); me.tint(-22, -18, 0, 40, s.go);
      if (every(s, 'spit', 0.28)) { me.great.sound('Thunder1', 35 + 35 * s.go, 130, s); G.input.haptic?.('right', 0.15 + 0.4 * s.go, 40); }
    },
    // Use the same leading edge for the beam, props, enemies and masonry.
    advance(me, s) {
      const { from, way, len, c } = s, m = me.combat;
      const start = from.clone().addScaledVector(way, s.travel);
      s.travel = Math.min(len, (s.t - s.let) * c.speed);
      const end = from.clone().addScaledVector(way, s.travel);
      m.breakables?.ray?.(start, end, 6, 2, s.touched, from);
      if (me.works) {
        const line = [];
        for (; s.sample <= s.travel; s.sample += 0.7) {
          const q = from.clone().addScaledVector(way, s.sample);
          if (me.works.has(Math.round(q.x / T - 0.5), Math.round(q.z / T - 0.5))) line.push(q);
        }
        if (line.length) me.works.bore(line, s.bore, { x: way.x * 14, y: 2.5, z: way.z * 14 }, false, spellType(s.c));
      }
      while (s.targets.length && s.targets[0][0] <= s.travel) {
        const [, e] = s.targets.shift();
        if (!hurtable(e)) continue;
        me.hurt(s, e, +(c.share * (0.35 + 0.65 * s.go)).toFixed(3), from);
        me.great.fling(e, from, 1, 0.6 * s.go); me.great.toss(e, 0.7);
      }
    },
    release(me, s, a) {
      if (later(me, s, a, LEGENDS.rail.release)) return;
      const c = s.c, m = me.combat, b = m.breach, k = strength(c), go = Math.max(0.2, s.go), from = me.hand(), aim = me.aim(c.range), d = aim.p.clone().sub(from); if (d.lengthSq() < 4) d.copy(me.ray().d); d.normalize();
      const flat = level(d), wide = (0.35 + 0.55 * go) * Math.sqrt(size(c)); let len = 1; const p = V();
      // (through houses and hills of rubble alike; only the end of the map, or the ground, ends it)
      for (; len < c.far * (0.5 + 0.5 * go); len += 0.5) { p.copy(from).addScaledVector(d, len); if (!inside(p) || p.y < me.floor(p.x, p.z) - 0.2) break; }
      const end = from.clone().addScaledVector(d, len), v = V(), hit = []; Object.assign(s, { let: s.t, free: false, go, len, way: d.clone(), from: from.clone(), end, wide }); me.put(s, from);
      for (const e of m.allTargets()) { if (!hurtable(e)) continue; v.copy(bodyHigh(e)).sub(from); const on = v.dot(d), off = Math.sqrt(Math.max(0, v.lengthSq() - on * on)); if (on > 0 && on < len + 0.5 && off < wide + Math.max((e.hr || 0) * T, (e.h || 1.8) * 0.45)) hit.push([Math.min(len, on), e]); }
      Object.assign(s, { travel: 0, sample: 0.8, bore: wide * 1.5 / k, touched: new Set(), targets: hit.sort((a, b) => a[0] - b[0]) });
      for (let x = 2.2, i = 0; x < len + 1.5; x += 2.6, i++) me.after(Math.min(x, len) / c.speed, () => {
        const q = from.clone().addScaledVector(d, Math.min(x, len)), g = low(me, q.x, q.z), up = q.y - g.y; if (!inside(q)) return;
        if (up < 2.8) { if (b?.chaos?.on) b.chaos.blast(g, (wide + 0.5) / k, 7, spellType(s.c)); else if (me.solid(q) === 'wall') b?.hit?.(q, flat, 5); }
        if (up < 2.2 && !b?.wet?.(g)) b?.trenchesSoon?.([[g, { way: Math.atan2(flat.z, flat.x), half: 1.7, r: 0.32 + 0.3 * go, depth: Math.max(0.2, 0.9 * go - up * 0.3), run: 0, fling: 7, much: 0.6 }]]); else b?.wake?.(q, 1.4);
        if (up < 3) { G.scenery?.gust(g, 6); if (i % 2) b?.stain?.(g, 1.2, 'thunder'); if (b?.wet?.(g) && i % 2) b.douse(g, 1.6, 'thunder', true); }
      });
      if (len < c.far * 0.48 || me.solid(end) === 'floor') me.after(len / c.speed, () => { const g = low(me, end.x, end.z); if (inside(g)) { me.havoc(s, g, { dig: 1 + 1.4 * go, stone: 1.6 + 1.8 * go, trees: 2 + 2 * go, kind: 'thunder', burnt: true, cracks: 3 }); me.hurtAll(s, g, 2.4, c.share * 0.3 * go, { fling: 0.3, toss: 0.8 }); } });
      me.flash([220, 235, 255], 100 + 90 * go, 9); me.great.sound('Thunder9', 100, 90, s); me.great.sound('Laser', 95, 70, s); me.great.sound('Explosion1', 80, 70, s); me.great.shake(s, 0.6 + 0.5 * go, 60); G.input.haptic?.('right', 1, 200);
    },
  },

  // the ground does as it is told: thorns for a touch, a fist for a breath, a cannon for as long as it takes
  forge: {
    form: 'forge',
    begin(me, s, a) { Object.assign(s, { go: 0, stage: 0, list: [], shells: [], shapes: [], r: 1.2 }); me.put(s, a.at); me.great.sound('Blow8', 70, 140, s); me.great.sound('Thunder1', 60, 90, s); },
    step(me, s, dt) {
      const c = s.c, m = me.combat;
      if (s.held) {
        const a = me.aim(c.range), near = 1 - Math.exp(-dt * 9), was = s.stage; s.go = grown(s); s.stage = s.t >= c.full ? 2 : s.t >= c.half ? 1 : 0; s.x += (a.at.x - s.x) * near; s.z += (a.at.z - s.z) * near; s.y = me.floor(s.x, s.z); s.r = 1.2 + 0.9 * s.stage;
        if (s.stage !== was) { me.great.sound('Switch2', 80, 80 + 30 * s.stage, s); G.input.haptic?.('right', 0.5, 50); }
        return;
      }
      if (s.let === undefined || !(dt > 0)) return;
      const t = s.t - s.let, g = s.gun;
      if (g && !g.gone && !s.spent && (g.shots < c.shots || g.kick > 0)) {
        const a = me.aim(60), d = a.p.clone().sub(V(g.x, g.y + 1.08, g.z)).normalize(); g.way.lerp(d, Math.min(1, dt * 6)).normalize(); g.kick = Math.max(0, g.kick - dt * (g.shots < c.shots ? 3 : 1));
        if (g.shots < c.shots && t > 0.9 + g.shots * 0.85) {
          g.shots++; g.kick = 1; const q = V(g.x, g.y + 1.08, g.z).addScaledVector(g.way, 1.6); s.shells.push({ p: q, v: g.way.clone().multiplyScalar(38).add(V(0, 2.4, 0)), t: 0 });
          me.great.sound('Explosion1', 100, 70, q); me.great.dust(q, 4, 1.4); me.great.shake(q, 0.5, 30); m.spawnGlow?.(q.clone(), { color: 0xffb060, size: 2.2, life: 0.2, grow: 1.7 }); G.scenery?.gust(low(me, q.x, q.z), 5);
        }
      }
      for (const o of s.shells) {
        if (o.over) continue; o.t += dt; const n = Math.max(1, Math.ceil(o.v.length() * dt / 0.4)); let end = o.t > 3.5;
        for (let i = 0; i < n && !end; i++) { o.v.y -= 11 * dt / n; o.p.addScaledVector(o.v, dt / n); end = !!meet(me, o.p, 0.35); }
        if (!end) continue; o.over = true; const at = low(me, o.p.x, o.p.z), up = o.p.y - at.y;
        if (up < 3) me.havoc(s, at, { dig: 1.5, stone: 3, trees: 3.4, kind: 'earth', burnt: false, cracks: 2 }); else me.wreck(s, o.p.clone(), 2.8, 5, { stone: 3, kind: 'earth' });
        me.hurtAll(s, at, 2.8, +(c.share * 0.7).toFixed(3), { fling: 0.35, toss: 1.1 }); me.spew(at3(o.p), 10, 6); me.great.sound('Explosion2', 90, 70, at); me.great.shake(at, 0.5, 40);
      }
      // (it is stone like any other now: it stands until something breaks it, and it is in the way of foes and of what they throw)
      const up = s.shapes.filter(q => !q.gone); if (!up.length && s.shells.every(o => o.over)) { me.fade(s, 0.1); return; }
      me.bar(s, up.filter(q => t > q.t + 0.15 && q.high > 1));
    },
    release(me, s, a) {
      if (later(me, s, a, LEGENDS.forge.release)) return;
      const c = s.c, m = me.combat, k = strength(c), h = me.head(), q = me.aim(c.range), at = at3(q.at); at.y = me.floor(at.x, at.z); Object.assign(s, { let: s.t, free: false, life: Infinity, stays: true, made: me.time }); me.put(s, at);
      // (only so many at once: the oldest falls apart)
      const old = me.live.filter(o => o.id === 'forge' && o !== s && !o.gone && !o.spent && o.shapes?.length); if (old.length >= c.most) { const o = old[0]; for (const q of o.shapes) if (!q.gone) me.crumble(o, q); me.fade(o, 0.1); }
      me.great.sound('Thunder4', 80, 130, s); me.great.sound('Earth9', 95, 70, s); me.flash([255, 220, 150], 80, 8); G.input.haptic?.('right', 0.8, 120);
      if (s.stage === 2) {
        const l = level(me.ray().d), u = right(l), spot = [2.8, -2.8, 0].map(w => low(me, h.x + l.x * 2.6 + u.x * w, h.z + l.z * 2.6 + u.z * w)).find(p => inside(p) && me.solid(at3(p, 1)) === null) || low(me, h.x + l.x * 2.6, h.z + l.z * 2.6);
        s.gun = { x: spot.x, y: spot.y, z: spot.z, shots: 0, kick: 0, way: me.ray().d.clone() }; s.shapes.push(Object.assign(s.gun, { t: 0, r: 0.85, high: 1.7, hard: 8, born: s.t })); m.breach?.clods?.(spot, 1.6, 8, null); me.great.dust(spot, 5, 1.4); me.great.shake(spot, 0.5); return;
      }
      if (s.stage === 1) {
        s.fist = { high: c.fist * Math.sqrt(size(c)), a: Math.atan2(h.x - at.x, h.z - at.z) }; s.shapes.push(Object.assign(s.fist, { x: at.x, y: at.y, z: at.z, t: 0.1, r: s.fist.high * 0.2, hard: 12 }));
        me.after(0.08, () => {
          if (s.gone) return; const r = 2.4;
          me.hurtAll(s, at, r, c.share, { fling: 0.1, toss: 2.6 }); m.breakables?.blast(at, r / k, 6, undefined, spellType(s.c)); if (m.breach?.chaos?.on) m.breach.chaos.blast(at, 2.2 / k, 7, spellType(s.c));
          me.works?.bore?.([0.5, 1.7, 2.9, 4.1, 5.3, 6.5].filter(y => y < s.fist.high * 1.15).map(y => at3(at, y)), 1.7 / k, { x: 0, y: 12, z: 0 }, false, spellType(s.c)); me.pit(at, 1.7 / k, 'earth', { type: spellType(s.c) }); m.breach?.clods?.(at, 2.4, 12, null); me.crack(at, 1.8, 5);
          me.great.dust(at, 6, 2); me.great.sound('Blow8', 100, 50, at); me.great.shake(at, 0.8, 40); me.shock(s, at, 6, 0.6, 1.6);
        }); return;
      }
      const l = level(V(at.x - h.x, 0, at.z - h.z)), far = Math.min(c.range, Math.max(3.5, Math.hypot(at.x - h.x, at.z - h.z) + 1)), u = right(l), hit = new Set();
      for (let x = 2.2, i = 0; x < far; x += 1.15, i++) {
        const w = R() * 1.1, p = low(me, h.x + l.x * x + u.x * w, h.z + l.z * x + u.z * w), last = x + 1.15 >= far; if (!inside(p) || me.solid(at3(p, 1)) === 'wall') break;
        const o = { x: p.x, y: p.y, z: p.z, t: x / 24, high: (1.2 + 1.1 * Math.random() + (last ? 1.4 : 0)) * Math.sqrt(size(c)), a: Math.random() * 6.28, lean: 0.25 + 0.3 * Math.random(), way: Math.atan2(l.x, l.z), r: 0.32 }; s.list.push(o); s.shapes.push(o);
        me.after(o.t, () => {
          if (s.gone) return;
          for (const { e } of me.great.foes(p, 1.1 + (last ? 0.6 : 0))) if (!hit.has(e) && hurtable(e)) { hit.add(e); me.hurt(s, e, +(c.share * 0.6).toFixed(3), h); me.great.toss(e, 1.3); me.great.fling(e, h, 1, 0.15); }
          m.breakables?.blast(p, 0.9 / k, 4, undefined, spellType(s.c)); me.works?.strike({ x: p.x, y: p.y + 0.8, z: p.z }, 0.8 / k, { x: l.x * 2, y: 4, z: l.z * 2 }, undefined, spellType(s.c)); if (m.breach?.chaos?.on && i % 2 === 0) m.breach.chaos.blast(p, 0.9 / k, 5, spellType(s.c));
          if (i % 2 === 0) me.pit(p, 0.55 / k, 'earth', { quiet: true, type: spellType(s.c) }); m.breach?.clods?.(p, 0.9, 3, null); if (m.breach?.wet?.(p)) m.breach.douse(p, 0.9, 'earth', true); if (i % 3 === 0) { me.great.sound('Earth3', 85, 90, p); me.great.shake(p, 0.25, 18); }
        });
      }
    },
  },

  // they come from behind, step over whoever called them, and go on
  march: {
    form: 'march',
    begin(me, s) {
      const c = s.c, h = me.head(), l = level(me.ray().d), u = right(l), tall = me.open() ? c.tall : c.indoors; Object.assign(s, { goes: true, free: false, life: 90, wayX: l.x, wayZ: l.z, tall, list: [], due: [], hot: new Map() }); me.put(s, low(me, h.x, h.z));
      const stride = s.stride = tall * 0.46; s.speed = Math.max(3.6, tall * 0.3);
      // (rank behind rank; what the first has not trodden flat the next ones do)
      for (let j = 0; j < c.ranks; j++) for (let i = 0; i < c.many; i++) {
        const row = i - (c.many - 1) / 2 + (j % 2 ? 0.5 : 0), back = tall * (0.75 + 0.22 * Math.abs(row) + 0.6 * j) + R(), w = row * tall * 0.52, high = tall * (0.9 + 0.2 * Math.random()), x = h.x - l.x * back + u.x * w, z = h.z - l.z * back + u.z * w;
        s.list.push({ x, z, y: h.y - 1.6, h: high, go: Math.random() * stride, n: null, far: Math.min(c.far, tall * 16) + back, on: 0, t: 0.15 * Math.abs(row) + 0.5 * j, k: i, rank: j, gone: false });
      }
      for (const q of s.list) q.y = LEGENDS.march.ground(me, q, me.floor(h.x, h.z));
      me.flash([255, 170, 110], 130, 24); me.great.sound('Monster3', 100, 45, s); me.great.sound('Earth9', 100, 45, s); me.great.shake(s, 1, 60);
    },
    ground: (me, q, was) => (inside(q) ? me.floor(q.x, q.z) : was),
    step(me, s, dt) {
      const c = s.c, m = me.combat, k = strength(c); if (!(dt > 0) || s.spent) return;
      me.tint(26, -4, -20, 30, clamp01(s.t) * 0.8); let left = 0;
      for (const q of s.list) {
        if (q.gone || s.t < q.t + 0.9) { if (!q.gone) left++; continue; }
        const d = s.speed * dt; q.go += d; q.on += d; q.x += s.wayX * d; q.z += s.wayZ * d; q.y += (LEGENDS.march.ground(me, q, q.y) - q.y) * Math.min(1, dt * 3);
        if (q.on > q.far || q.on > q.far * 0.5 && !inside(q)) { q.gone = s.t; continue; } left++;
        const n = Math.floor(q.go / s.stride - 0.5); if (q.n === null) q.n = n; else if (n > q.n) { q.n = n; LEGENDS.march.foot(me, s, q, n % 2 ? 1 : -1); }
      }
      // (what its body meets on the way, higher up)
      if (every(s, 'wade', 0.16)) { const q = s.list[(s.w = (s.w || 0) + 1) % s.list.length]; if (!q.gone && inside(q) && s.t > q.t + 0.9) { me.works?.strike({ x: q.x, y: q.y + Math.min(30, q.h * (0.3 + 0.35 * Math.random())), z: q.z }, Math.min(4.5, q.h * 0.15) / k, { x: s.wayX * 5, y: 1, z: s.wayZ * 5 }, undefined, spellType(s.c)); if (m.breach?.chaos?.on) m.breach.chaos.blast(low(me, q.x, q.z), Math.min(3.5, q.h * 0.1) / k, 6, spellType(s.c)); } }
      // (one hole at a time, or the whole row would stop the game for a moment)
      if (s.due.length && every(s, 'break', 0.035)) { const p = s.due.shift(); me.works.bore([p], Math.min(3.4, s.tall * 0.19) / k, { x: s.wayX * 7, y: 2, z: s.wayZ * 7 }, false, spellType(s.c)); if (every(s, 'crash', 0.5)) me.great.sound('Crash', 90, 60, p); }
      if (every(s, 'call', 3.1)) me.great.sound('Monster3', 80, 40 + 20 * Math.random(), s.list.find(q => !q.gone) || s);
      // the heat that comes off them: whoever is near one is scalded
      if (every(s, 'steam', 0.5)) for (const e of m.allTargets()) if (hurtable(e) && fights(e)) { const p = me.great.feet(e); if (s.list.some(q => !q.gone && s.t > q.t + 0.9 && Math.hypot(q.x - p.x, q.z - p.z) < q.h * 0.3)) { me.hurt(s, e, +(c.share * c.steam).toFixed(3), p); m.spawnGlow?.(bodyHigh(e), { color: 0xffe0d0, size: 0.8, life: 0.5, grow: 2.2, grav: -0.3 }); } }
      if (!left) me.fade(s, 1.6);
    },
    foot(me, s, q, side) {
      const c = s.c, m = me.combat, b = m.breach, k = strength(c), h = q.h, u = right(V(s.wayX, 0, s.wayZ)), p = low(me, q.x + s.wayX * h * 0.22 + u.x * side * h * 0.075, q.z + s.wayZ * h * 0.22 + u.z * side * h * 0.075), pc = me.head(), r = h * 0.15;
      if (!inside(p)) return;
      for (const { e } of me.great.foes(p, r + 0.5)) if (hurtable(e) && s.t >= (s.hot.get(e) || 0)) { s.hot.set(e, s.t + 0.6); me.hurt(s, e, c.share, p); me.great.fling(e, p, 1, 0.35); me.great.toss(e, 0.7); }
      me.great.dust(p, 3, r * 0.9); if (q.rank) { me.great.sound('Earth9', 60, 45, p); me.great.shake(p, 0.25, 45); return; }
      m.breakables?.blast(p, r * 1.15 / k, 6, undefined, spellType(s.c)); if (b?.chaos?.on) b.chaos.blast(p, r / k, 7, spellType(s.c)); me.works?.strike({ x: p.x, y: p.y + 1, z: p.z }, r * 1.1 / k, { x: s.wayX * 4, y: 1, z: s.wayZ * 4 }, undefined, spellType(s.c));
      // (a house in the way: it goes straight through, legs and all)
      if (me.works?.bore && s.due.length < 160) for (let on = h * 0.04; on < h * 0.46; on += Math.min(3, h * 0.13)) { const x = q.x + s.wayX * on, z = q.z + s.wayZ * on, top = me.works.has(Math.round(x / T - 0.5), Math.round(z / T - 0.5)) ? me.works.peak?.(x, z, 2)?.y ?? q.y + h * 0.74 : -Infinity; for (let y = q.y + Math.min(1.3, h * 0.1); y < Math.min(top + 1, q.y + h * 0.76); y += Math.max(0.9, Math.min(4.2, h * 0.21))) s.due.push(V(x, y, z)); }
      // (never the ground one stands on, and not twice the same)
      if (!q.rank && Math.hypot(p.x - pc.x, p.z - pc.z) > r + 1.8) { if (b?.wet?.(p)) b.douse(p, r, 'earth', true); else me.pit(p, r * 0.62 / k, 'earth', { type: spellType(s.c) }); }
      b?.clods?.(p, r, 4, null); b?.jolt?.(p, 6, 2); G.scenery?.gust(p, r * 4); me.great.sound('Earth9', 95, 50 + 15 * Math.random(), p); me.great.shake(p, 0.55 * Math.min(1, h / 9), 45);
    },
    release(me, s) { s.goes = true; },
  },
};
