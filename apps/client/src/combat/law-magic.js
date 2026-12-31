// Three laws of the cheat book (game/skill-library.js: their numbers, world/law-view.js: how they look): weight, that lays a whole
// quarter flat; place, that is folded so that far is near; and the moment, that comes round again with all one did in it. By the same
// rules as legend-magic.js: paid in MP, never in co-op or on a stage, no boss held or moved, no way opened that the map keeps shut.
import { G } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { spellType, waveOf } from '../game/skill-library.js';
import { between } from '../world/cheat-forms.js';
import { clamp01 } from '../world/great-forms.js';
import { blastRadii, footprint } from '../game/destruction-library.js';
import { POWERS, right } from './power-magic.js';
import { V, at3, every, grown, toHand } from './cheat-tools.js';
import { levy } from './legend-magic.js';

const strength = c => footprint(spellType(c));
const still = me => !!me.combat.fracture?.active;
const low = (me, x, z) => V(x, me.floor(x, z), z);
const hurtable = e => e.alive && !e.hidden && !e.untargetable;
const spot = c => V((c.x + 0.5) * T, 0, (c.y + 0.5) * T);
const DROP = 0.7;

// ---- the moment that comes round again ---------------------------------------------------------------------------------------
// The book's own spells that are over once they are let go, and leave their caster where they are. begins: those that do it all at once
const ECHOED = new Set(['fire', 'wind', 'spear', 'void', 'beam', 'tide', 'heaven', 'rift', 'bounce', 'rail', 'forge', 'crush']), BEGINS = new Set(['lightning', 'vermilion']);
// A move of the player's just made is made again, `echoes` times, by the after-images that stand about the place. deed(k): the move, at k
// of its strength. cost: MP on top of the toll - a number or, asked for as the first of them comes, a function. burst: one of many shots,
// which are paid for together. True: it will be
export function again(me, deed, { at = me.head(), way = me.ray().d, plane = null, kind = 'cut', cost = 0, burst = false, gap, times } = {}) {
  const s = me.echo;
  if (!s || s.gone || s.spent || me.looping || !me.on) return false;
  const c = s.c, n = times || c.echoes, wait = gap || c.gap, more = burst && me.castClock - s.shot < 0.25, o = { at: at3(at), way: way.clone(), a: Math.atan2(way.x, way.z), plane, kind }, move = { paid: more };
  if (burst) s.shot = me.castClock;
  for (let i = 1; i <= n; i++) me.after(i * wait, () => {
    if (me.echo !== s || s.gone || s.spent || me.combat.playerDead || move.over) return;
    if (!move.paid) { move.paid = true; if (!levy(c, c.toll + (typeof cost === 'function' ? cost() : cost))) { move.over = true; LAWS.echo.ends(me, s); return; } }
    if (!more) LAWS.echo.shows(me, s, o, i);
    // (what a repeated move sets off is not repeated)
    me.looping = true; try { deed(c.part); } finally { me.looping = false; }
  });
  return true;
}
// a spell of the book let go: again from the same hand, as strong as it had grown, on its way to the same place
const copy = v => (v?.isVector3 ? v.clone() : v instanceof Set ? new Set() : v instanceof Map ? new Map() : Array.isArray(v) ? v.slice() : v);
export function repeats(me, s, a, deeds) {
  const begins = BEGINS.has(s.id);
  if (!me.echo || s.by || me.looping || !begins && !ECHOED.has(s.id)) return false;
  const D = deeds[s.id], ray = me.ray(), hand = me.hand(), head = me.head(), aim = { ...a, o: a.o.clone(), d: a.d.clone(), p: a.p.clone(), at: a.at.clone() }, was = {};
  for (const [k, v] of Object.entries(s)) if (!['c', 'ca', 'cb', 'obj', 'destruction'].includes(k)) was[k] = copy(v);
  return again(me, k => {
    // (it sees and holds what its caster did then, and leaves the book, the hand and the waiting alone)
    const own = Object.create(me, {
      ray: { value: () => ({ o: ray.o.clone(), d: ray.d.clone() }) }, head: { value: () => head.clone() }, hand: { value: (out = V()) => out.copy(hand) },
      aim: { value: () => ({ ...aim, o: aim.o.clone(), d: aim.d.clone(), p: aim.p.clone(), at: aim.at.clone() }) }, release: { value() {} }, rise: { value: () => false }, land: { value() {} },
      act: { value: null, writable: true }, cool: { value: 0, writable: true }, shots: { value: 0, writable: true }, slow: { value: 0, writable: true },
    });
    const o = me.add(D.form, s.c, at3(was), begins ? { id: s.id, life: Infinity, held: false, goes: true } : {}), at = {};
    if (!begins) for (const [key, v] of Object.entries(was)) at[key] = copy(v);
    Object.assign(o, at, { by: own, part: k, gone: false, held: begins, spent: false, life: Infinity });
    if (begins) D.begin(own, o, own.aim()); o.held = false; D.release?.(own, o, own.aim());
    if (o.life === Infinity && !o.goes) me.fade(o);
  }, { kind: 'spell', cost: Math.round(s.c.mp * 0.5) * 2, gap: me.echo.c.slow, times: 2 });
}

// ---- place that is folded ------------------------------------------------------------------------------------------------------
// (the last step of the way must be one that could be walked: events, walls and shut doors keep what they keep)
const land = (me, to) => { const c = POWERS.mark.reach(me, to), p = spot(c); p.y = me.floor(p.x, p.z); return Object.assign(p, { cell: c }); };
const put = (me, cell) => { const pl = G.player; pl.teleportTo(cell.x, cell.y); if (pl.air) pl.air = null; pl.invuln = Math.max(pl.invuln || 0, 0.4); };

export const LAWS = {
  // the sky comes down as one, and what stood there is level with the ground
  crush: {
    form: 'crush',
    begin(me, s, a) { Object.assign(s, { go: 0, r: LAWS.crush.wide(s.c, 0), high: 1, seen: 0 }); me.put(s, a.at); me.great.sound('Darkness6', 80, 50, s); me.great.sound('Earth4', 70, 50, s); },
    step(me, s, dt) {
      const c = s.c, m = me.combat;
      if (s.held) {
        s.go = grown(s); const a = me.aim(c.range), near = 1 - Math.exp(-dt * 5); s.x += (a.at.x - s.x) * near; s.z += (a.at.z - s.z) * near; s.y = me.floor(s.x, s.z); s.r = LAWS.crush.wide(c, s.go);
        me.tint(-34, -34, -14, 60, s.go); if (every(s, 'hum', 0.5)) me.great.sound('Earth4', 45 + 45 * s.go, 50, s);
        if (still(me)) return;
        // already all is heavier there: nothing flies, and whoever is in it can hardly stand
        if (every(s, 'weigh', 0.12)) { LAWS.crush.press(me, s, 90); m.breach?.clods?.(at3(s), s.r * 0.8, 2, null); if (s.go > 0.4) me.great.shake(s, 0.06 + 0.12 * s.go, 60); }
        for (const e of m.enemies || []) if (e.swept === s && Math.hypot((e.fx + 0.5) * T - s.x, (e.fy + 0.5) * T - s.z) > s.r + 1) e.swept = null;
        if (s.t > 0.35) for (const { e } of me.great.foes(s, s.r)) if (hurtable(e)) me.seize(s, e);
        return;
      }
      if (s.let === undefined || s.spent || !(dt > 0)) return;
      const t = s.t - s.let;
      if (!s.down) {
        s.high = Math.max(0, 1 - (t / DROP) ** 2.2); me.tint(-40, -40, -16, 80, 1);
        LAWS.crush.top(me, s, s.y + s.high * LAWS.crush.up(s)); LAWS.crush.press(me, s, 200);
        if (t >= DROP) LAWS.crush.lands(me, s);
        return;
      }
      // (it goes on lying there a while: nothing that broke gets up again)
      const on = s.t - s.down; me.tint(-30, -30, -12, 60, clamp01(1 - on / c.stay));
      if (every(s, 'lie', 0.1)) LAWS.crush.press(me, s, 260);
      LAWS.crush.top(me, s, s.y);
      if (on > 0.5) me.loose(s);
      if (on > c.stay) me.fade(s, 0.8);
    },
    // (how high it hangs, m: as it is drawn)
    up: s => Math.min(s.c.tall, 9 + s.r * 0.8),
    wide: (c, go) => blastRadii(waveOf(c, go)[0], strength(c)).stone,
    press(me, s, force) { for (const b of [...me.great.pieces(), me.combat.breach?.chunks]) b?.pull?.(at3(s, -9), s.r + 9, force, 0.03); },
    // the tops of what the sandbox built, wherever the sky has come down to them: a few to a frame, from the highest
    top(me, s, y) {
      const w = me.works; if (!w?.peak || !w.has) return;
      if (!s.tops) { s.tops = []; const n = Math.ceil(s.r / T / 2), cx = Math.floor(s.x / T), cy = Math.floor(s.z / T); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) { const x = cx + i * 2, z = cy + j * 2, p = { x: (x + 1) * T, z: (z + 1) * T }; if (Math.hypot(p.x - s.x, p.z - s.z) < s.r && (w.has(x, z) || w.has(x + 1, z) || w.has(x, z + 1) || w.has(x + 1, z + 1))) s.tops.push(p); } }
      const due = []; for (const p of s.tops) { const top = w.peak(p.x, p.z, 1.6); if (top && top.y > y + 0.4) due.push(top); else if (!top) p.gone = true; }
      s.tops = s.tops.filter(p => !p.gone); due.sort((a, b) => b.y - a.y);
      for (const top of due.slice(0, 5)) w.strike({ x: top.x, y: Math.max(y, top.y - 1.4), z: top.z }, 2.4 / strength(s.c), { x: 0, y: -14, z: 0 }, undefined, spellType(s.c));
    },
    lands(me, s) {
      const c = s.c, k = 0.3 + 0.7 * s.go, at = at3(s), wave = waveOf(c, s.go); s.down = s.t; s.high = 0;
      me.havoc(s, at, { wave, kind: 'earth', deep: between(c.deep, s.go, 1), level: true, quiet: true, cracks: Math.round(3 + 4 * s.go) }); me.great.douse(at, s.r);
      me.combat.breach?.jolt?.(at, 6, 1.4 * k); LAWS.crush.press(me, s, 400);
      me.hurtAll(s, at, s.r / strength(c), c.share * k); me.flash([20, 14, 40], 150, 14);
      me.great.sound('Earth9', 100, 50, at); me.great.sound('Blow8', 95, 50, at); me.great.sound('Explosion1', 80, 50, at); me.great.shake(at, 0.6 + 0.9 * s.go, 90); me.great.dust(at, 8, 3.5); G.input.haptic?.('right', 1, 300);
    },
    release(me, s, a) {
      s.goes = true;
      if (me.combat.fracture?.defer(() => { if (!s.gone) LAWS.crush.release(me, s, a); })) return;
      Object.assign(s, { let: s.t, free: false }); me.great.sound('Wind5', 95, 50, s); me.great.sound('Darkness5', 90, 50, s);
    },
  },

  // two places that touch: at once for oneself, or for as long as the doors stand
  warp: {
    form: 'fold',
    begin(me, s) { Object.assign(s, { go: 0, to: null, two: false }); toHand(me, s); me.great.sound('Saint1', 60, 150, s); },
    step(me, s) {
      if (!s.held) return;
      toHand(me, s); s.go = grown(s);
      if (s.go >= 1 && !s.two) { s.two = true; me.great.sound('Saint5', 70, 130, s); G.input.haptic?.('right', 0.5, 70); }
      if (every(s, 'look', 0.12)) s.to = land(me, me.aim(s.c.range).at);
    },
    release(me, s, a) {
      s.goes = true;
      if (me.combat.fracture?.defer(() => { if (!s.gone) LAWS.warp.release(me, s, a); })) return;
      me.fade(s, 0.12);
      // (not enough for the doors: one goes oneself)
      if (s.two && levy(s.c)) LAWS.warp.open(me, s, a); else LAWS.warp.jump(me, s, a);
    },
    jump(me, s, a) {
      const h = me.head(), from = low(me, h.x, h.z);
      if (!G.player.canMove()) return;
      const to = land(me, a.at); if (Math.hypot(to.x - from.x, to.z - from.z) < 0.8) { me.great.sound('Down1', 50, 130, from); return; }
      put(me, to.cell); const p = me.head(), at = low(me, p.x, p.z), way = V(at.x - from.x, 0, at.z - from.z).normalize();
      me.add('blink', s.c, from, { life: 0.7, way, r: 1.7, out: 0 }); me.add('blink', s.c, at, { life: 0.8, way, r: 2.4, out: 1 });
      // it closes behind one, and all that stood there is drawn to the middle; and it opens before one, and all is thrown out
      me.draw(at3(from, 1), 6, 420, 0.05, { swirl: 0, tear: 2.4 });
      for (const { e, d } of me.great.foes(from, 4.5)) if (hurtable(e)) { const q = me.great.feet(e); me.great.fling(e, { x: q.x * 2 - from.x, z: q.z * 2 - from.z }, d, 0.35); }
      me.hurtAll(s, at, s.c.burst, s.c.share, { fling: 0.4, toss: 0.5 }); me.wreck(s, at, 2, 4, { stone: 2, kind: null, high: 1 }); me.throwOut(at, 3.5, 7);
      G.scenery?.gust(at, 5); G.scenery?.gust(from, 4); me.flash([150, 200, 255], 50, 5);
      me.great.sound('Flash1', 85, 90, at); me.great.sound('Wind7', 90, 60, at); me.great.sound('Absorb2', 60, 140, from); me.great.shake(at, 0.25); G.input.haptic?.('right', 0.8, 90);
    },
    open(me, s, a) {
      const h = me.head(), d = me.ray().d, l = Math.hypot(d.x, d.z) || 1, near = land(me, V(h.x + d.x / l * 2.4, 0, h.z + d.z / l * 2.4)), far = land(me, a.at);
      if (Math.hypot(far.x - near.x, far.z - near.z) < 4) { LAWS.warp.jump(me, s, a); return; }
      for (const o of me.live) if (o.form === 'gate') me.fade(o, 0.4);
      const g = me.add('gate', s.c, near, { id: 'warp', gate: true, goes: true, life: s.c.life, from: near, to: far, free: false, armed: false, way: V(d.x / l, 0, d.z / l), used: -9, passed: new WeakSet() });
      for (const p of [near, far]) { me.shock(g, p, 2.6, 0.5, 1); me.great.sound('Saint5', 80, 70, p); me.combat.breakables?.blast(p, 1.1, 3, undefined, spellType(s.c)); }
      LAWS.warp.stands(me, g);
    },
    // one goes through by walking into it, and again only after stepping out of the other
    stands(me, g) {
      const h = me.head(), at = [g.from, g.to].map(p => Math.hypot(p.x - h.x, p.z - h.z)), i = at[0] < at[1] ? 0 : 1, pl = G.player;
      if (at[i] > 1.25) g.armed = true;
      if (g.armed && at[i] < 0.75 && pl.canMove() && !pl.air) {
        const out = i ? g.from : g.to; g.armed = false; g.used = g.t; put(me, out.cell);
        me.add('blink', g.c, out, { life: 0.5, way: g.way.clone(), r: 1.3, out: 1 }); me.flash([150, 200, 255], 70, 6); me.great.sound('Flash1', 70, 120, out); G.input.haptic?.('right', 0.5, 60);
      }
      // (what flies goes through as well, whoever sent it)
      for (const o of me.combat.projectiles || []) {
        const p = o.mesh?.position; if (!p || !(o.life > 0) || o.dest || g.passed.has(o)) continue;
        for (const [one, two] of [[g.from, g.to], [g.to, g.from]]) {
          const up = p.y - one.y; if (Math.hypot(p.x - one.x, p.z - one.z) > 0.7 || up < 0 || up > 2.5) continue;
          g.passed.add(o); p.set(two.x, two.y + up, two.z); o.track = null; g.used = g.t; me.great.sound('Flash1', 35, 160, two); break;
        }
      }
    },
  },

  // all one does comes round again
  echo: {
    form: 'echo',
    off(me) { const s = me.echo; if (!s || s.gone || s.spent) return false; LAWS.echo.ends(me, s); return true; },
    begin(me, s) { const h = me.head(); me.put(s, low(me, h.x, h.z)); Object.assign(s, { goes: true, mpTime: 0, ghosts: [], shot: -9, beat: -9 }); me.echo = s; me.flash([255, 225, 160], 110, 12); me.great.sound('Bell3', 80, 70, s); me.great.sound('Bell3', 60, 105, s); me.shock(s, s, 4, 0.6, 1.4); },
    step(me, s, dt) {
      const h = me.head(); me.put(s, low(me, h.x, h.z)); if (s.spent) return;
      if (!s.handed && s.t > 0.05) { s.handed = true; if (me.combat.ready?.cheat === s.c) me.combat.cancelReady(); }
      me.tint(12, 6, -14, 26, clamp01(s.t * 2)); s.ghosts = s.ghosts.filter(g => s.t - g.t < 0.75);
      s.mpTime += dt; while (s.mpTime > 1) { s.mpTime -= 1; if (!levy(s.c, s.c.upkeep)) { LAWS.echo.ends(me, s); return; } }
    },
    // one stands at one's right, the next at one's left: where the move was made, never before the eyes
    shows(me, s, o, i) {
      const u = right(o.way), side = i % 2 ? 1 : -1, off = 1.15 + 0.25 * i, l = Math.hypot(o.way.x, o.way.z) || 1, x = o.at.x + u.x * side * off + o.way.x / l * 1.35, z = o.at.z + u.z * side * off + o.way.z / l * 1.35;
      s.ghosts.push({ x, y: me.floor(x, z), z, a: o.a, t: s.t, side, kind: o.kind, plane: o.plane, high: o.at.y }); if (s.ghosts.length > 10) s.ghosts.shift();
      s.beat = s.t; me.great.sound('Bell3', 28, 90 + 15 * i, o.at); if (o.kind === 'cut') me.great.sound('Wind7', 60, 120 + 12 * i, o.at); G.input.haptic?.('right', 0.3, 30);
    },
    ends(me, s) { if (me.echo === s) me.echo = null; me.fade(s, 0.6); me.great.sound('Down1', 70, 90, s); },
    release(me, s) { s.goes = true; },
    end(me, s) { if (me.echo === s) me.echo = null; },
  },
};
// (a gate stands by the same step as the hand that opened it)
const hand = LAWS.warp.step;
LAWS.warp.step = (me, s, dt) => { if (s.gate) { if (!s.spent && dt > 0) LAWS.warp.stands(me, s); } else hand(me, s, dt); };
