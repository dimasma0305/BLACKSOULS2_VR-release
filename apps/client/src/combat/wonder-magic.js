// Eight wonders of the cheat book (game/skill-library.js: their numbers, world/wonder-view.js: how they look): a beam that is steered,
// a wave of the sea, a forest out of the ground, a dragon that is led by the eye, a cold that stops all, a sword as long as a street,
// a storm of petals and a place without weight. Ideas alone, as in power-magic.js, and by the same rules: paid in MP, never in co-op
// or on a stage, no boss held or moved, no way opened that the map keeps shut. Nothing of the world is touched while time stands.
import { G } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { spellType, waveOf } from '../game/skill-library.js';
import { between, sheetOf, smooth } from '../world/cheat-forms.js';
import { clamp01 } from '../world/great-forms.js';
import { blastArrival, footprint } from '../game/destruction-library.js';
import { bodyHigh, homes, inside, right, sizeOf } from './power-magic.js';
import { R, V, at3, every, grown, toHand } from './cheat-tools.js';

// What the blast tools take is multiplied by the caster's strength in them; what is measured out here goes by it within bounds.
const strength = c => footprint(spellType(c)), size = c => Math.min(1.4, Math.max(0.5, strength(c)));
const still = me => !!me.combat.fracture?.active;
const low = (me, x, z) => V(x, me.floor(x, z), z);
const free = (me, x, z) => { const cx = Math.round(x / T - 0.5), cy = Math.round(z / T - 0.5); return G.map.validW(cx, cy) && !(G.solidTopAt?.(cx, cy) > -Infinity); };
const hurtable = e => e.alive && !e.hidden && !e.untargetable;
// let go: at once, or - time stands - when it runs again. True: later
const later = (me, s, a, deed) => { s.goes = true; return !!me.combat.fracture?.defer(() => { if (!s.gone) deed(me, s, a); }); };
// loose things and those thrown up, whatever they were part of
const adrift = me => [...homes(me).flatMap(h => h.all), ...(me.combat.breakables?.adrift || [])].filter(o => o.v && !o.sink && !o.held && !o.unmade);
const wake = o => { if ('asleep' in o) o.asleep = false; if ('rest' in o) { o.rest = false; o.low = 0; } if ('free' in o) o.free = 0; };
const cutShot = (me, p) => { p.life = 0; p.struck = true; me.combat.spawnGlow?.(p.mesh.position.clone(), { color: 0xffffff, size: 0.5, life: 0.2, grow: 1.6 }); };

export const WONDERS = {
  // light gathered and then poured out: it goes where one looks, but heavily, and nothing it rests on stays
  beam: {
    form: 'lastlight',
    begin(me, s) { Object.assign(s, { go: 0, from: V(), way: me.ray().d.clone(), len: 0, r: 0.1, end: null }); toHand(me, s); me.great.sound('Saint2', 70, 60, s); me.great.sound('Darkness2', 50, 150, s); },
    // (from beside the hand, so that one sees where it goes. On the way to what is looked at)
    mouth(me, s, near = 1) {
      const a = me.aim(s.c.range); me.hand(s.from).addScaledVector(a.d, 0.35); if (!G.vr) s.from.addScaledVector(right(a.d), 0.42).add(V(0, -0.2, 0));
      s.way.lerp(a.p.clone().sub(s.from).normalize(), near).normalize(); me.put(s, s.from);
    },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) {
        s.go = grown(s); WONDERS.beam.mouth(me, s); me.tint(-34, -28, -10, 40, s.go);
        if (every(s, 'hum', 0.45)) me.great.sound('Saint1', 40 + 40 * s.go, 60 + 70 * s.go, s);
        if (s.go >= 1 && every(s, 'full', 0.5)) G.input.haptic?.('right', 0.5, 60);
        if (!still(me)) me.draw(at3(s), 4 + 3 * s.go, 12, dt, { swirl: 5, tear: 0 });
        return;
      }
      if (s.done) return;
      // (heavy: it follows the eye slowly)
      WONDERS.beam.mouth(me, s, Math.min(1, dt * c.turn));
      const p = V(); let far = 0.6, what = null;
      for (; far < c.range; far += 0.5) { p.copy(s.from).addScaledVector(s.way, far); if ((what = me.solid(p))) break; }
      s.len = Math.min(far, s.len + 170 * dt); s.what = s.len >= far ? what : null; s.end = s.from.clone().addScaledVector(s.way, s.len);
      me.tint(10, 14, 26, 0, 1);
      if (every(s, 'tick', 0.1)) WONDERS.beam.burn(me, s);
      if (every(s, 'roar', 0.3)) { me.great.sound('Laser', 80, 55, s); me.great.shake(s, 0.22 + 0.2 * s.go, 60); }
      if (s.t < s.let + s.last) return;
      s.done = true; me.fade(s, 0.35);
      // (all that light goes up at once, in the house it went through if there was one)
      if ((s.hole || s.what && s.what !== 'out') && s.go > 0.5) {
        const end = s.hole ? at3(s.hole).addScaledVector(s.way, 2) : s.end, at = low(me, end.x, end.z), k = s.go;
        me.havoc(s, at, { dig: 3 * k, stone: 5 * k, trees: 7 * k, kind: 'fire', fire: 2.8 * k, cracks: 4 }); me.hurtAll(s, at, 3 + 3 * k, c.share * 4 * k, { fling: 0.35, toss: 1.1 });
        me.great.sound('Explosion2', 95, 65, at); me.great.shake(at, 0.8, 60);
      }
    },
    burn(me, s) {
      const c = s.c, m = me.combat, b = m.breach, type = spellType(c), k = footprint(type), v = V(), e1 = s.end, wide = at => s.r * Math.min(1, 0.25 + at / 7);
      const off = q => { v.copy(q).sub(s.from); const on = v.dot(s.way); return on < 0 || on > s.len + 0.6 ? Infinity : Math.sqrt(Math.max(0, v.lengthSq() - on * on)) - wide(on); };
      for (const e of m.allTargets()) if (hurtable(e) && off(bodyHigh(e)) < Math.max((e.hr || 0) * T, (e.h || 1.8) * 0.45)) { me.hurt(s, e, c.share, s.from); me.great.fling(e, s.from, 1, 0.05); }
      for (const p of m.projectiles) if (p.owner === 'enemy' && p.life > 0 && p.mesh && off(p.mesh.position) < 0.5) cutShot(me, p);
      m.breakables?.ray?.(s.from, e1, 4, type);
      // (as wide as it is: what it only brushes goes too)
      if (me.works) { const list = []; for (let on = 2; on < s.len + 2.4; on += 0.8) { const q = s.from.clone().addScaledVector(s.way, on); if (me.works.has(Math.round(q.x / T - 0.5), Math.round(q.z / T - 0.5))) list.push(q); } if (list.length) s.hole ||= at3(list[0]); if (list.length) me.works.bore(list, s.r * 1.3 / k, { x: s.way.x * 6, y: 2.5, z: s.way.z * 6 }, false, type); }
      if (!s.what || s.what === 'out') { s.mark = null; return; }
      const at = low(me, e1.x, e1.z), near = e1.y - at.y < 1.6, flat = V(s.way.x, 0, s.way.z).normalize();
      m.breakables?.blast(at, s.r * 1.6 / k, 4, undefined, type); m.breach?.stain?.(at3(e1), 1.6 + s.r, 'fire');
      if (b?.chaos?.on) { if (s.what === 'wall' || !near) b.chaos.blast(at, s.r * 1.5 / k, 6, type); } else if (s.what === 'wall' && every(s, 'wall', 0.2)) b?.hit?.(e1, flat, 4, undefined, s.obj);
      // (where it runs over the ground it leaves a furrow, where it stands a pit)
      if (near) {
        const was = s.mark, d = was ? Math.hypot(at.x - was.x, at.z - was.z) : 0;
        // Digging applies its own footprint. Pass the unscaled charge radius.
        if (d > 0.9 && d < 9) {
          const mid = V((at.x + was.x) / 2, at.y, (at.z + was.z) / 2);
          b?.trenchesSoon?.([[mid, { type, way: Math.atan2(at.z - was.z, at.x - was.x), half: d / 2 + 0.5,
            r: 0.55 + 0.45 * s.baseRadius, run: 0, fling: 3, much: 0.4 }]]);
          s.mark = at;
        } else if (!was || d >= 9) s.mark = at;
        else if (every(s, 'pit', 0.3)) b?.digOn?.(at, 0.9 + s.baseRadius, 'fire', type);
      }
      me.kindle(s, at, 1.6 + s.baseRadius);
      if (every(s, 'blaze', 0.2)) { me.blaze(s, at3(e1), 0.28 + 0.2 * s.go); me.great.sound('Fire3', 70, 80, e1); me.throwOut(e1, 3, 8); G.scenery?.gust(at, 7); }
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.beam.release)) return;
      s.go = Math.max(0.12, s.go); const k = smooth(s.go), baseRadius = 0.35 + 1.25 * k;
      Object.assign(s, { let: s.t, free: false, last: 0.45 + 2 * k, baseRadius, r: baseRadius * size(s.c), hole: null }); WONDERS.beam.mouth(me, s); s.tick = s.t;
      me.flash([220, 240, 255], 90 + 100 * k, 14); me.great.sound('Laser', 100, 45, s); me.great.sound('Explosion1', 90, 60, s); me.great.shake(s, 0.5 + 0.5 * k, 60); G.input.haptic?.('right', 1, 400);
    },
  },

  // the sea stands up and runs: all that is not heavy goes with it
  tide: {
    form: 'surge',
    begin(me, s) { Object.assign(s, { go: 0, tall: 0.1, wide: 2 }); WONDERS.tide.stand(me, s); me.great.sound('Water5', 80, 60, s); },
    stand(me, s) {
      const h = me.head(), { d } = me.ray(), l = Math.hypot(d.x, d.z) || 1, c = s.c, k = size(c) * (s.sea ? c.sea : 1);
      s.dx = d.x / l; s.dz = d.z / l; s.wide = between(c.wide, s.go, 1) * k; s.tall = between(c.tall, s.go, 1) * Math.min(1.25, Math.sqrt(k)) * smooth(s.t / 0.5);
      // (its back runs down to one's feet)
      me.put(s, low(me, h.x + s.dx * (2.4 + 1.5 * s.tall), h.z + s.dz * (2.4 + 1.5 * s.tall)));
    },
    step(me, s, dt) {
      const c = s.c, m = me.combat, b = m.breach;
      if (s.held) {
        s.go = grown(s);
        // (a lake close by lends its water)
        if (!s.sea && every(s, 'look', 0.3)) { const h = me.head(); for (let i = 0; i < 16 && !s.sea; i++) { const d = 3 + 4 * (i % 3), w = i * 0.785; s.sea = !!b?.wet?.({ x: h.x + Math.cos(w) * d, z: h.z + Math.sin(w) * d }); } }
        WONDERS.tide.stand(me, s); if (every(s, 'hum', 0.6)) me.great.sound('Water6', 50 + 40 * s.go, 60, s);
        return;
      }
      if (s.spent) { s.tall *= Math.max(0, 1 - dt * 5); return; }
      // (pace, blow, over, gap, rise, meets: a greater sea than its own, legend-magic.js Worldbreaker)
      const pace = s.pace ?? c.speed, over = s.over ?? 1.2, was = s.run, now = s.run = Math.min(s.far, was + pace * dt * (s.rise ? smooth(s.t / s.rise) : 1)), left = 1 - now / s.far;
      s.x += s.dx * (now - was); s.z += s.dz * (now - was); s.tall = s.high * (s.meets ? smooth(s.t / s.rise) : Math.min(1, 0.35 + left * 1.6));
      const y = me.floor(s.x, s.z), end = why => { me.great.sound('Water3', 90, 60, s); if (why) { me.wreck(s, V(s.x, y, s.z), 3, 4, { kind: 'water' }); me.great.shake(s, 0.5, 40); } me.fade(s, 0.6); };
      if (!inside(s)) { end(false); return; }
      if (Math.abs(y - s.y) > Math.max(2.2, over) || me.solid(V(s.x, y + over, s.z)) === 'wall') { end(true); return; }
      s.y += (y - s.y) * Math.min(1, dt * 10);
      for (const { e } of me.great.foes(s, s.wide + 2)) {
        const p = me.great.feet(e), on = (p.x - s.x) * s.dx + (p.z - s.z) * s.dz, side = Math.abs((p.x - s.x) * s.dz - (p.z - s.z) * s.dx);
        // (at first it takes up all who stood between it and the one who sent it)
        if (!hurtable(e) || on > 1.6 || on < -(now < 5 ? s.near : 2.6) || side > s.wide) continue;
        if (!s.done.has(e)) { s.done.add(e); me.hurt(s, e, (s.blow ?? c.share) * (0.45 + 0.55 * s.go), s.from); me.great.toss(e, 0.6); me.great.sound('Dive', 70, 80, p); }
        // (carried, and never through anything)
        if (!me.great.heavy(e) && e.battle) { const v = (pace * 0.95 + Math.max(0, 0.6 - on) * 3) * dt / T; me.great.shift(e, e.fx + s.dx * v, e.fy + s.dz * v); }
      }
      me.draw({ x: s.x + s.dx * 4, y: s.y + 1.2, z: s.z + s.dz * 4 }, s.wide + 4, 16 + 20 * s.go, dt, { swirl: 0, up: 8, tear: 0 });
      b?.wake?.(V(s.x, s.y + 0.4, s.z), 3);
      if (every(s, 'roar', 0.45)) { me.great.sound('Water5', 95, 70, s); me.great.shake(s, 0.25, 24); }
      if (now >= s.far) {
        // (the two of them strike together, once)
        if (s.meets && !s.pair.met) { s.pair.met = true; me.havoc(s, V(s.x, y, s.z), { dig: 0, stone: 5 / strength(c), trees: 9 / strength(c), kind: 'water', burnt: false, cracks: 0 }); b?.clods?.(at3(s), s.wide * 0.5, 14, null); me.great.sound('Explosion2', 95, 50, s); me.great.shake(s, 1, 70); me.shock(s, V(s.x, y, s.z), 16, 1, 3); }
        end(false); return;
      }
      if (now - s.at < (s.gap ?? 1.5)) return;
      s.at = now; const n = Math.ceil(s.wide / 2), f = m.groundMagic, k = strength(c);
      for (let i = -n; i <= n; i++) {
        const w = i / n * s.wide * 0.92, p = low(me, s.x - s.dz * w, s.z + s.dx * w);
        if (!inside(p) || Math.abs(p.y - s.y) > Math.max(2.2, over)) continue;
        G.scenery?.gust(p, 3);
        me.great.douse(p, 2.4);
        if ((i + (s.row || 0)) % 2 === 0) { m.breakables?.blast(p, 1.6 / k, 1.6 + 3.4 * s.go * (0.4 + left), undefined, spellType(s.c)); f?.burst(s.obj, p, 1.9); m.breach?.chunks?.blast(p, 1.6, 2); }
        if (me.works && (i + s.at | 0) % 2 === 0) me.works.strike({ x: p.x, y: p.y + 0.7, z: p.z }, (0.7 + 0.5 * s.go) / k, { x: s.dx * 5, y: 0.6, z: s.dz * 5 }, undefined, spellType(s.c));
        for (const o of m.breakables?.state?.values?.() || []) if (o.alight && o.fire && Math.hypot(o.fire.x - p.x, o.fire.z - p.z) < 2.4) { o.alight = null; o.heat = 0; }
      }
      s.row = (s.row || 0) + 1; b?.stain?.(V(s.x, s.y + 1, s.z), Math.min(5, s.wide), 'water'); b?.clods?.(at3(s), s.wide * 0.6, 3, null);
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.tide.release)) return;
      const c = s.c; WONDERS.tide.stand(me, s); s.high = Math.max(1, s.tall);
      Object.assign(s, { free: false, run: 0, near: 2.4 + 1.5 * s.tall, at: -9, far: between(c.far, s.go, 1) * Math.sqrt(size(c)), from: me.head(), done: new Set() });
      me.great.sound('Water3', 100, 55, s); me.great.sound('Wind5', 80, 60, s); me.great.shake(s, 0.5, 30);
    },
  },

  // trees as old as the world, out of the ground in a breath, and whoever stood there is held in their arms
  grove: {
    form: 'grove',
    begin(me, s) { Object.assign(s, { go: 0, list: [] }); me.great.sound('Earth4', 70, 60, s); me.great.sound('Saint3', 50, 70, s); },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) {
        s.go = grown(s); const a = me.aim(c.range), near = 1 - Math.exp(-dt * 7); s.x += (a.at.x - s.x) * near; s.z += (a.at.z - s.z) * near; s.y = me.floor(s.x, s.z); s.r = between(c.reach, s.go, 1) * size(c);
        if (!still(me) && every(s, 'stir', 0.14)) me.combat.breach?.clods?.(at3(s), s.r * 0.8, 2, null);
        if (every(s, 'hum', 0.6)) me.great.sound('Earth4', 40 + 30 * s.go, 70, s);
        return;
      }
      if (s.let === undefined || s.spent) return;
      const t = s.t - s.let, f = me.combat.groundMagic?.on && me.combat.groundMagic.field;
      for (const q of s.bound || []) {
        const e = q.e; if (q.free) continue;
        if (!e.alive || t > q.t + c.bind) { if (e.swept === s) e.swept = null; q.free = t; continue; }
        if (e.swept === s) e.lift = Math.min(1.15, (e.lift || 0) + 2.6 * dt);
        if (t > q.next) { q.next += 1; me.hurt(s, e, c.squeeze, s); }
      }
      // (fire takes them as it takes any tree, and lets go whom they held)
      if (f && every(s, 'smell', 0.5)) for (const q of s.list) {
        if (q.burnt === undefined && t > q.t + 0.8 && f.kindAt?.(q.x / T - 0.5, q.z / T - 0.5) === 'fire') { q.burnt = t; me.great.sound('Fire1', 80, 80, q); me.after(1.6, () => { if (!s.gone) for (const o of s.bound) if (Math.hypot(o.x - q.x, o.z - q.z) < 2.4) o.t = -99; }); }
      }
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.grove.release)) return;
      const c = s.c, m = me.combat, k = strength(c), n = Math.round(c.trees[0] + (c.trees[1] - c.trees[0]) * s.go), r = s.r = Math.max(s.r, c.reach[0] * size(c)), foes = me.great.foes(s, r).filter(o => hurtable(o.e)), list = [], pc = me.head();
      const plant = (x, z, d) => { if (free(me, x, z) && Math.hypot(x - pc.x, z - pc.z) > 5.5 && list.length < n && !list.some(q => Math.hypot(q.x - x, q.z - z) < 1.7)) list.push({ x, z, y: me.floor(x, z), t: 0.05 + d / 26 + 0.12 * Math.random(), high: (6.5 + 7 * Math.random()) * (0.75 + 0.45 * s.go) * (d < r * 0.35 ? 1.25 : 1), a: Math.random() * 6.28, lean: R() * 0.24 }); };
      for (const { e, d } of foes.slice(0, 6)) { const p = me.great.feet(e), w = Math.random() * 6.28; plant(p.x + Math.cos(w) * 1.1, p.z + Math.sin(w) * 1.1, d); }
      plant(s.x, s.z, 0); for (let i = 0; i < n * 5; i++) { const w = i * 2.4 + s.seed, d = r * Math.sqrt((i % n + 0.6) / n); plant(s.x + Math.cos(w) * d, s.z + Math.sin(w) * d, d); }
      for (const o of me.live) if (o.id === 'grove' && o !== s && !o.held) me.fade(o, 0.8);
      Object.assign(s, { list, let: s.t, free: false, life: s.t + (list.length ? c.life : 0.3), bound: [] });
      for (const { e, d } of foes) me.after(d / 26 + 0.12, () => {
        if (s.gone || !hurtable(e)) return;
        me.hurt(s, e, c.share, s); if (!e.alive) return;
        const p = me.great.feet(e); if (me.catchForDamage(s, e)) s.bound.push({ e, x: p.x, z: p.z, h: e.h || 1.8, t: s.t - s.let, next: s.t - s.let + 1 });
      });
      for (const q of list) me.after(q.t, () => {
        if (s.gone) return;
        me.pit(q, 0.9 / k, 'earth', { quiet: true, type: spellType(s.c) }); m.breach?.clods?.(q, 1.4, 7, null); me.great.dust(q, 3, 1.4); m.breakables?.blast(V(q.x, q.y, q.z), 1.1 / k, 5, undefined, spellType(s.c)); m.breach?.jolt?.(q, 3, 1);
        // (a house that stood there is lifted on it and comes apart)
        if (me.works) { me.works.bore([0.4, 1.6, 2.8, 4, 5.4, 7, 9].filter(y => y < q.high * 0.85).map(y => V(q.x, q.y + y, q.z)), 1 / k, { x: R() * 5, y: 8, z: R() * 5 }, false, spellType(s.c)); }
        if (m.breach?.chaos?.on) m.breach.chaos.blast(q, 1.2 / k, 5, spellType(s.c));
        G.scenery?.gust(V(q.x, q.y, q.z), 5); if (every(s, 'crack', 0.07)) me.great.sound('Earth3', 80, 60 + 30 * Math.random(), q);
      });
      me.great.sound('Earth9', 95, 60, s); me.great.shake(s, 0.6 + 0.4 * s.go, 50); me.shock(s, s, r * 1.1, 0.7, 1.4);
    },
  },

  // a dragon of black fire: it flies where one looks for as long as it is held, and then comes down
  dragon: {
    form: 'wyrm',
    begin(me, s, a) {
      const h = me.head(), side = right(a.d), p = h.clone().addScaledVector(a.d, 2.6).addScaledVector(side, 1.6).add(V(0, -0.5, 0));
      Object.assign(s, { v: a.d.clone().addScaledVector(side, 0.7).add(V(0, 0.45, 0)).normalize().multiplyScalar(s.c.speed), path: Array.from({ length: 46 }, () => p.clone()), hot: new Map(), go: 0, born: 0 }); me.put(s, p);
      me.great.sound('Monster3', 95, 55, s); me.great.sound('Fire8', 80, 60, s); me.flash([60, 10, 110], 90, 12);
    },
    // moved on by its own way, its body drawn after it
    on(me, s, dt) {
      const p = V(s.x, s.y, s.z), l = s.v.length() * dt, n = Math.max(1, Math.ceil(l / 0.35)); let hit = null;
      for (let i = 0; i < n; i++) {
        const q = p.clone().addScaledVector(s.v, dt / n), y = me.floor(q.x, q.z) + 0.75, what = me.solid(q);
        if (what === 'out' || what === 'wall') { hit = what; q.x = p.x; q.z = p.z; q.y = p.y + l / n; if (what === 'wall') s.v.y = Math.abs(s.v.y) + 1; else s.v.multiplyScalar(0.6); }
        if (q.y < y) { q.y = y; if (what === 'floor') hit = 'floor'; }
        if (what === 'stone') hit = 'stone';
        p.copy(q); if (p.distanceTo(s.path[0]) > 0.34) { const last = s.path.pop(); s.path.unshift(last.copy(p)); }
      }
      me.put(s, p); s.born = Math.min(1, s.born + dt / 0.9);
      return hit;
    },
    step(me, s, dt) {
      const c = s.c, m = me.combat;
      if (s.spent || still(me) || !(dt > 0)) return;
      if (s.held) s.go = grown(s);
      const p = V(s.x, s.y, s.z), a = me.aim(c.range);
      if (s.held) {
        // (it winds about the place it is sent to, and time and again goes through it)
        const w = s.t * 4.2, wide = 1.9 * (0.5 - 0.5 * Math.cos(s.t * 5.2)), to = (a.e && hurtable(a.e) ? bodyHigh(a.e) : a.p.clone()).add(V(Math.cos(w) * wide, wide * (0.35 + 0.35 * Math.sin(w * 1.3)), Math.sin(w) * wide)).sub(p);
        s.v.lerp(to.normalize().multiplyScalar(c.speed), Math.min(1, dt * 6.5)); if (s.v.lengthSq() < 1) s.v.copy(a.d); s.v.setLength(c.speed); me.tint(-16, -26, -4, 24, clamp01(s.t * 2));
      } else { const to = s.to.clone().sub(p); if (to.lengthSq() > 4) s.v.lerp(to.normalize().multiplyScalar(c.dive), Math.min(1, dt * 9)).setLength(c.dive); }
      const hit = WONDERS.dragon.on(me, s, dt), y = me.floor(s.x, s.z), up = s.y - y, now = V(s.x, s.y, s.z);
      if (every(s, 'breath', 0.5)) me.great.sound('Fire2', 60, 60, s);
      if (every(s, 'cry', 2.4) && s.t > 1) me.great.sound('Monster3', 70, 60, s);
      for (const e of m.allTargets()) if (hurtable(e) && s.t >= (s.hot.get(e) || 0) && bodyHigh(e).distanceTo(now) < 1.6 + Math.max((e.hr || 0) * T, (e.h || 1.8) * 0.4)) { s.hot.set(e, s.t + c.beat); me.hurt(s, e, c.pass, now); me.great.fling(e, p, 1, 0.12); me.great.sound('Bite', 80, 60, now); }
      if (every(s, 'bite', 0.09)) {
        const k = strength(c), at = V(s.x, y, s.z);
        if (up < 2.4) { m.breakables?.blast(at, 1.2 / k, 3.5, undefined, spellType(s.c)); G.scenery?.gust(at, 4); }
        if (hit === 'stone') me.works?.strike(now.clone(), 1.3 / k, { x: s.v.x * 0.4, y: 2, z: s.v.z * 0.4 }, undefined, spellType(s.c)); if (hit === 'wall') m.breach?.hit?.(now, V(s.v.x, 0, s.v.z).normalize(), 3, undefined, s.obj);
        m.breach?.wake?.(now, 0.9);
      }
      if (every(s, 'burn', 0.3)) { if (up < 2.8) me.combat.groundMagic?.burst(s.obj, V(s.x, y, s.z), 1.5); me.kindle(s, V(s.x, y, s.z), 1.6); m.breach?.stain?.(now, 1.6, 'fire'); }
      if (s.held) return;
      const near = now.distanceTo(s.to) < 1.8, end = near || hit && hit !== 'stone' && s.t - s.let > 0.12 || s.t - s.let > 2.4;
      if (!end) return;
      const at = low(me, s.x, s.z), k = s.go; s.gone1 = s.t; me.fade(s, 0.7);
      me.havoc(s, at, { wave: waveOf(c, k), kind: 'fire', fire: 2.2 + 4 * k, cracks: 4 }); me.hurtAll(s, at, 3.4 + 3.6 * k, c.share * (0.4 + 0.6 * k), { fling: 0.4, toss: 1.3 });
      me.after(0.25, () => { me.spread(s, at, 3 + 3 * k); me.kindle(s, at, 5 + 5 * k); }); me.throwOut(at, 6, 11);
      me.flash([150, 70, 255], 110, 14); me.great.sound('Explosion2', 95, 55, at); me.great.sound('Monster3', 90, 45, at); me.great.shake(at, 0.9, 60);
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.dragon.release)) return;
      const c = s.c, to = me.aim(c.range); s.to = to.e ? me.great.feet(to.e) : at3(to.p); s.to = at3(s.to); if (to.what !== 'stone' && to.what !== 'wall') s.to.y = me.floor(s.to.x, s.to.z) + 0.6;
      Object.assign(s, { let: s.t, free: false }); me.great.sound('Wind7', 95, 60, s); me.great.sound('Monster3', 85, 75, s);
    },
  },

  // a cold with oneself at its heart: the longer it is held the further it goes, and at a snap it all flies apart
  zero: {
    form: 'zero',
    begin(me, s) { const h = me.head(); me.put(s, low(me, h.x, h.z)); Object.assign(s, { go: 0, reach: 0.5, ice: [], spikes: [], spots: null, done: new Set() }); me.great.sound('Ice4', 90, 60, s); me.great.sound('Wind1', 60, 150, s); },
    step(me, s) {
      const c = s.c, m = me.combat, b = m.breach;
      if (s.spent || !s.held) return;
      s.go = grown(s); s.reach = between(c.reach, s.t, c.full) * size(c) * smooth(s.t / 0.5); me.tint(-22, -4, 14, 70 + 60 * s.go, clamp01(s.t * 2));
      if (every(s, 'hum', 0.8)) me.great.sound('Ice1', 50 + 30 * s.go, 70, s);
      if (still(me)) return;
      // the ground, a patch at a time as the cold comes to it
      if (!s.spots) { s.spots = []; const far = c.reach[1] * size(c), n = Math.ceil(far / 2.8); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const x = s.x + (i + (j & 1) * 0.5) * 2.8, z = s.z + j * 2.5, d = Math.hypot(x - s.x, z - s.z); if (d <= far && inside({ x, z })) s.spots.push({ x, z, d }); } s.spots.sort((p, q) => p.d - q.d); }
      for (let n = 0; n < 3 && s.spots.length && s.spots[0].d < s.reach; n++) {
        const o = s.spots.shift(), p = low(me, o.x, o.z);
        if (Math.abs(p.y - s.y) > 3) continue;
        me.great.douse(p, 2); m.groundMagic?.burst(s.obj, p, 1.8); G.scenery?.gust(p, 2.5); if (b?.wet?.(p)) b.douse(p, 2.2, 'ice', true);
        if (o.d > 2.6 && s.spikes.length < 90 && free(me, p.x, p.z)) s.spikes.push({ x: p.x + R() * 1.4, y: p.y, z: p.z + R() * 1.4, k: 0.35 + 0.75 * Math.random() ** 2 * (0.6 + 0.6 * s.go), a: Math.random() * 6.28, at: s.t });
        if (n === 0) b?.stain?.(at3(p, 1), 2.2, 'ice');
      }
      if (every(s, 'creep', 0.15)) for (const o of m.breakables?.state?.values?.() || []) if (o.alight && o.fire && Math.hypot(o.fire.x - s.x, o.fire.z - s.z) < s.reach) { o.alight = null; o.heat = 0; }
      for (const { e, d } of me.great.foes(s, s.reach)) {
        if (d > s.reach || s.done.has(e) || !hurtable(e)) continue;
        if (!me.catchForDamage(s, e)) continue;
        const p = me.great.feet(e); s.done.add(e); s.ice.push({ e, at: s.t, x: p.x, y: p.y + (e.lift || 0), z: p.z, h: e.h || 1.8, r: Math.max(0.45, (e.hr || 0.3) * T) }); me.great.sound('Ice9', 80, 100, p);
      }
      for (const q of s.ice) if (q.e.alive) { const p = me.great.feet(q.e); q.x = p.x; q.z = p.z; } else q.gone = true;
      // (what flies there falls)
      for (const p of m.projectiles) if (p.owner === 'enemy' && p.life > 0 && p.mesh && Math.hypot(p.mesh.position.x - s.x, p.mesh.position.z - s.z) < Math.min(3.5, s.reach)) cutShot(me, p);
      if (s.t > c.most) me.release(s);
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.zero.release)) return;
      const c = s.c, m = me.combat, k = strength(c), d = m.breach?.debris || m.breakables?.debris || me.works?.debris, r = s.reach;
      const delay = 0.12, start = me.worldTime + delay, outer = Math.max(0.01, r * 1.15), life = 0.6;
      const arrival = distance => delay + blastArrival(distance, outer, life);
      Object.assign(s, { let: s.t, free: false }); me.fade(s, 1.1);
      me.great.sound('Switch2', 90, 130, s); me.flash([220, 245, 255], 130, 12); G.input.haptic?.('right', 1, 120);
      for (const { e, d: far } of me.great.foes(s, r)) {
        const q = s.ice.find(o => o.e === e), long = q ? clamp01((s.t - q.at) / 2) : 0;
        me.after(arrival(far), () => { if (e.swept === s) e.swept = null; if (q) q.gone = true; if (hurtable(e)) { me.hurt(s, e, c.share * (0.45 + 0.55 * long), s); me.great.fling(e, s, far, 0.22); } });
      }
      for (const q of [...s.spikes, ...s.ice]) me.after(arrival(Math.hypot(q.x - s.x, q.z - s.z)), () => {
        q.gone = true; const n = q.e ? 12 : 3, y = me.floor(q.x, q.z), tone = m.spawnGlow && V(q.x, y + 0.6, q.z);
        for (let i = 0; i < n && d; i++) d.throwBlock(V(q.x + R(), y + 0.3 + Math.random() * (q.h || 0.9), q.z + R()), V(R() * 7, 2 + 4 * Math.random(), R() * 7), 0.05 + 0.16 * Math.random() ** 2, s.cb.clone().lerp(s.ca, Math.random() * 0.5), 9, 'tile');
        if (q.e) m.spawnGlow?.(tone, { color: 0xd8f4ff, size: 1.6, life: 0.35, grow: 1.8 });
      });
      // what froze goes with it: things and trees, then the skin of the houses
      for (let i = 2.5; i < r; i += 2.4) me.after(arrival(i), () => {
        for (let j = 0, n = Math.min(12, Math.round(i * 1.1)); j < n; j++) {
          const w = (j + 0.5 * (Math.round(i) % 2)) / n * 6.283, p = low(me, s.x + Math.cos(w) * i, s.z + Math.sin(w) * i); if (!inside(p)) continue;
          m.breakables?.blast(p, 1.3 / k, 5, undefined, spellType(s.c)); m.breach?.chunks?.blast(p, 1.6, 4); if (s.go > 0.4) me.works?.strike({ x: p.x, y: p.y + 0.9, z: p.z }, 1.1 / k, null, undefined, spellType(s.c));
          if (m.breach?.chaos?.on && s.go > 0.4 && j % 2 === 0) m.breach.chaos.blast(p, 1.2 / k, 4, spellType(s.c));
        }
        if (every(s, 'ring', 0.05)) me.great.sound('Ice11', 80, 90 + 20 * Math.random(), s);
      });
      me.after(delay, () => { me.shock(s, s, outer, life, 1.8, start); me.great.sound('Crash', 95, 110, s); me.great.sound('Ice10', 95, 80, s); me.great.shake(s, 0.6 + 0.4 * s.go, 50); if (s.go > 0.5) me.crack(at3(s), 2.6, 5); });
    },
    end(me, s) { s.ice.length = 0; },
    drop(me, s) { me.loose(s); },
  },

  // a sword as long as the street, brought down once
  heaven: {
    form: 'heaven',
    begin(me, s) { Object.assign(s, { go: 0, tilt: 1.75, len: 2 }); WONDERS.heaven.stand(me, s); me.great.sound('Saint6', 80, 60, s); me.great.sound('Sword4', 70, 45, s); },
    stand(me, s) {
      const h = me.head(), { d } = me.ray(), l = Math.hypot(d.x, d.z) || 1; s.dx = d.x / l; s.dz = d.z / l;
      me.put(s, V(h.x + s.dx * 1.5, me.floor(h.x, h.z) + 1.15, h.z + s.dz * 1.5)); s.len = between(s.c.reach, s.go, 1) * size(s.c) * smooth(s.t / 0.45);
    },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) {
        s.go = grown(s); WONDERS.heaven.stand(me, s); s.tilt += (1.02 - s.tilt) * Math.min(1, dt * 3.4); me.tint(14, 8, -16, 20, s.go);
        if (every(s, 'hum', 0.6)) me.great.sound('Bell2', 40 + 40 * s.go, 50, s);
        return;
      }
      if (s.spent || s.let === undefined) return;
      // (back over the shoulder, and down)
      const t = s.t - s.let, back = 0.22, fall = 0.2;
      if (t < back) s.tilt = s.from1 + (1.72 - s.from1) * smooth(t / back); else if (!s.fell) { const q = Math.min(1, (t - back) / fall); s.tilt = 1.72 + (s.down - 1.72) * q ** 2.2; if (q >= 1) { s.fell = s.t; WONDERS.heaven.land(me, s); } }
      if (s.fell && s.t > s.fell + 1.3) me.fade(s, 0.8);
    },
    land(me, s) {
      const c = s.c, m = me.combat, b = m.breach, k = strength(c), power = 0.4 + 0.6 * s.go, way = V(s.dx, 0, s.dz), side = right(way), head = V(s.x, s.y + 0.4, s.z), wide = c.wide * (0.6 + 0.4 * s.go), hit = new Set();
      const up = a => [s.dx * Math.cos(a), Math.sin(a), s.dz * Math.cos(a)], sheet = sheetOf(head, up(1.1), up(-0.45), s.len, 0.4);
      for (const e of m.allTargets()) {
        const p = me.great.feet(e), on = (p.x - s.x) * s.dx + (p.z - s.z) * s.dz, off = Math.abs((p.x - s.x) * s.dz - (p.z - s.z) * s.dx);
        if (!hurtable(e) || on < -0.5 || on > s.len + 0.5 || off > wide + (e.hr || 0) * T) continue;
        hit.add(e); me.hurt(s, e, c.share * power * (off < wide * 0.5 ? 1 : 0.6), s); me.great.fling(e, { x: p.x - side.x * (off || 0.1), z: p.z - side.z * (off || 0.1) }, 1, 0.3); me.great.toss(e, 1.1);
      }
      if (sheet) me.sever(s, sheet, { share: 0, fast: 420, great: true, struck: hit, dug: false });
      for (let d = 1.6, i = 0; d < s.len; d += 3, i++) me.after(d / 170, () => {
        const p = low(me, s.x + s.dx * d, s.z + s.dz * d); if (!inside(p)) return;
        b?.trenchesSoon?.([[p, { way: Math.atan2(s.dz, s.dx), half: 1.9, r: 0.75 + 0.6 * s.go, depth: 0.9 + 0.7 * s.go, run: 0, fling: 8, much: 0.9 }]]);
        me.fell(at3(p), wide * 1.4 / k, false, 60, 0, 1); if (b?.chaos?.on) b.chaos.blast(p, wide * 0.8 / k, 7, spellType(s.c));
        for (const q of [-1, 1]) me.works?.strike({ x: p.x + side.x * q * wide * 0.5, y: p.y + 1 + (i % 3) * 1.6, z: p.z + side.z * q * wide * 0.5 }, wide * 0.6 / k, { x: side.x * q * 5, y: 2, z: side.z * q * 5 }, undefined, spellType(s.c));
        for (const o of adrift(me)) if (o.p.distanceTo(p) < wide + 1.6) { const w = o.p.clone().sub(p).dot(side) < 0 ? -1 : 1; wake(o); o.v.addScaledVector(side, w * 6); o.v.y += 3.5; }
        me.great.dust(p, 2, 1.6); G.scenery?.gust(p, wide * 3); if (i % 3 === 0) me.great.sound('Earth9', 90, 60 + 2 * i, p);
      });
      const mid = low(me, s.x + s.dx * s.len * 0.45, s.z + s.dz * s.len * 0.45); me.shock(s, mid, s.len * 0.5, 0.8, 2.2); b?.jolt?.(mid, 8, 2);
      me.flash([255, 240, 200], 90 + 90 * s.go, 12); me.great.sound('Explosion2', 100, 50, s); me.great.sound('Sword5', 100, 45, s); me.great.shake(s, 0.8 + 0.5 * s.go, 90); G.input.haptic?.('right', 1, 260);
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.heaven.release)) return;
      WONDERS.heaven.stand(me, s); const end = me.floor(s.x + s.dx * s.len * 0.6, s.z + s.dz * s.len * 0.6);
      Object.assign(s, { let: s.t, free: false, from1: s.tilt, down: Math.max(-0.35, Math.min(0.35, Math.atan2(end + 0.25 - s.y, s.len * 0.6))) }); me.great.sound('Wind7', 100, 50, s); me.great.sound('Sword4', 90, 60, s);
    },
  },

  // a thousand petals, every one an edge. They go where one looks, and what is thrown at one is cut out of the air
  petals: {
    form: 'petals',
    begin(me, s, a) { const h = me.head(), p = h.clone().addScaledVector(a.d, 1.6); me.put(s, p); Object.assign(s, { v: a.d.clone().multiplyScalar(6), path: Array.from({ length: 24 }, () => p.clone()), hot: new Map(), r: s.c.reach * (0.8 + 0.2 * size(s.c)) }); me.great.sound('Wind1', 70, 120, s); me.great.sound('Sword4', 50, 140, s); },
    step(me, s, dt) {
      const c = s.c, m = me.combat;
      if (s.spent || still(me) || !(dt > 0)) return;
      if (s.held) {
        const a = me.aim(c.range), p = V(s.x, s.y, s.z), to = a.e && hurtable(a.e) ? bodyHigh(a.e) : a.p.clone(); to.y = Math.max(to.y, me.floor(to.x, to.z) + 1.1);
        const want = to.sub(p).multiplyScalar(4.5).clampLength(0, c.speed); s.v.lerp(want, Math.min(1, dt * 7)); p.addScaledVector(s.v, dt);
        if (!inside(p) || me.solid(p) === 'wall') { p.set(s.x, s.y, s.z); s.v.multiplyScalar(0.3); }
        me.put(s, p); if (p.distanceTo(s.path[0]) > 0.55) { const last = s.path.pop(); s.path.unshift(last.copy(p)); }
      }
      const mid = V(s.x, s.y, s.z), y = me.floor(s.x, s.z), k = strength(c);
      for (const e of m.allTargets()) if (hurtable(e) && s.t >= (s.hot.get(e) || 0) && bodyHigh(e).distanceTo(mid) < s.r + Math.max((e.hr || 0) * T, 0.4)) { s.hot.set(e, s.t + c.beat); me.hurt(s, e, c.share, mid); if (every(s, 'slash', 0.1)) me.great.sound('Slash1', 45, 120 + 40 * Math.random(), mid); }
      for (const p of m.projectiles) if (p.owner === 'enemy' && p.life > 0 && p.mesh && p.mesh.position.distanceTo(mid) < s.r + 0.7) { cutShot(me, p); me.great.sound('Sword1', 60, 150, mid); }
      if (every(s, 'shave', 0.13)) { if (s.y - y < 3) { m.breakables?.blast(V(s.x, y, s.z), s.r * 0.6 / k, 1.5, undefined, spellType(s.c)); G.scenery?.gust(V(s.x, y, s.z), s.r * 2); } me.works?.pluck(V(s.x, s.y - 1, s.z), s.r * 0.8, 5, { swirl: 5, up: 2, inward: 0 }); m.breach?.wake?.(mid, 1); }
      if (every(s, 'hum', 0.5)) me.great.sound('Wind1', 50, 140, s);
    },
    // they fly apart, each its own way
    release(me, s, a) {
      if (later(me, s, a, WONDERS.petals.release)) return;
      const c = s.c, mid = at3(s), k = strength(c); Object.assign(s, { let: s.t, free: false }); me.fade(s, 1.2);
      if (s.t < 0.35) return;
      me.hurtAll(s, mid, s.r * 1.7, c.share * 3, { fling: 0.15 }); me.combat.breakables?.blast(low(me, s.x, s.z), s.r * 1.4 / k, 3, undefined, spellType(s.c));
      for (let i = 0; i < 7; i++) { const u = V(R(), R() * 0.7, R()).normalize().multiplyScalar(s.r * 1.5); me.add('streak', c, mid, { from: mid.clone().sub(u), to: mid.clone().add(u), wide: 0.05, life: 0.3, dark: 0 }); }
      me.works?.strike({ ...mid }, s.r * 0.7 / k, null, undefined, spellType(s.c)); me.great.sound('Sword5', 80, 130, s); G.scenery?.gust(at3(mid), 8);
    },
  },

  // nothing has any weight there. And then all of it has again
  drift: {
    form: 'drift',
    begin(me, s) { Object.assign(s, { go: 0, reach: 1, up: new Map(), slam: undefined }); me.great.sound('Saint2', 80, 45, s); me.great.sound('Darkness2', 60, 60, s); },
    step(me, s, dt) {
      const c = s.c, m = me.combat, b = m.breach, k = strength(c);
      if (s.held) { s.go = grown(s); s.reach = between(c.reach, s.t, c.full) * size(c) * smooth(s.t / 0.5); me.tint(-8, -12, 16, 40, s.go * 0.8); if (every(s, 'hum', 1)) me.great.sound('Saint2', 40, 45, s); }
      if (still(me) || !(dt > 0) || s.spent) return;
      const fall = s.slam !== undefined, y = me.floor(s.x, s.z);
      if (!fall) for (const { e } of me.great.foes(s, s.reach)) if (!s.up.has(e) && hurtable(e) && me.catchForDamage(s, e)) s.up.set(e, 1.4 + 1.8 * Math.random());
      for (const [e, high] of s.up) if (e.alive && e.swept === s) e.lift = fall ? Math.max(0, (e.lift || 0) - 24 * dt) : Math.min(high + 0.15 * Math.sin(s.t * 2 + high * 9), (e.lift || 0) + 1.6 * dt);
      if (fall) { if (s.t >= s.slam && !s.hit) { s.hit = true; WONDERS.drift.lands(me, s); } return; }
      if (!s.held) return;
      for (const o of adrift(me)) {
        if (Math.hypot(o.p.x - s.x, o.p.z - s.z) > s.reach) continue;
        const high = me.floor(o.p.x, o.p.z) + 1.6 + sizeOf(o) + ((o.w0 ??= Math.random()) * 5.5) * (0.4 + 0.6 * s.go);
        wake(o); o.v.x *= 1 - 0.8 * dt; o.v.z *= 1 - 0.8 * dt; o.v.y += (9.8 + (high - o.p.y) * 2.4 - o.v.y * 2) * dt; o.w?.multiplyScalar?.(1 - 0.6 * dt);
      }
      const mid = V(s.x, y + 7, s.z); for (const o of me.great.pieces()) if (o !== me.works?.slabs) o.pull(mid, s.reach + 3, 5, dt, { swirl: 0.7, up: 13 });
      m.breakables?.pull?.(mid, s.reach, 9, dt, { swirl: 0.6, up: 4, tear: s.reach * 0.85 / k }); b?.tug?.(mid, s.reach, 26, dt, { swirl: 0.4 });
      // (so many and no more: they all have to be moved)
      if ((s.torn || 0) < 11 && every(s, 'lift', 0.35)) { s.torn = (s.torn || 0) + 1; b?.wrench?.(V(s.x, y, s.z), s.reach * 0.8 / k, 1, { size: 0.8 + 0.5 * s.go, up: 5, clear: 2.6 }); b?.clods?.(V(s.x, y, s.z), s.reach * 0.8, 4, null); }
      if (every(s, 'pluck', 0.2)) me.works?.pluck(V(s.x, y, s.z), s.reach / k, Math.round((s.t < 3 ? 4 : 1) + 5 * s.go), { swirl: 0.6, up: 5, inward: 0 });
      if (every(s, 'rumble', 0.7)) { me.great.sound('Earth4', 60, 60, s); me.great.shake(s, 0.14, 40); G.scenery?.gust(V(s.x, y, s.z), s.reach); }
      if (s.t > c.most) me.release(s);
    },
    lands(me, s) {
      const c = s.c, k = s.go, at = low(me, s.x, s.z); me.loose(s);
      for (const { e, d } of me.great.foes(at, s.reach + 0.5)) { if (!hurtable(e)) continue; const fell = s.up.has(e); me.hurt(s, e, c.share * (0.35 + 0.65 * k) * (fell ? 1 : 0.6), at); me.great.fling(e, at, d, 0.12); }
      me.havoc(s, at, { wave: waveOf(c, k), kind: 'earth', burnt: false, cracks: 5 }); me.great.dust(at, 6, 3);
      me.great.sound('Explosion2', 95, 45, at); me.great.sound('Earth9', 100, 60, at); me.great.shake(at, 0.9 + 0.4 * k, 70); G.input.haptic?.('right', 1, 260);
    },
    release(me, s, a) {
      if (later(me, s, a, WONDERS.drift.release)) return;
      Object.assign(s, { free: false, let: s.t, slam: s.t + 0.2 }); me.after(0.9, () => { if (!s.gone) me.fade(s, 0.3); });
      for (const o of adrift(me)) if (Math.hypot(o.p.x - s.x, o.p.z - s.z) < s.reach + 1) { wake(o); o.v.set(o.v.x * 0.3, -24, o.v.z * 0.3); }
      me.great.sound('Down4', 90, 50, s); me.great.sound('Darkness5', 90, 50, s); me.tint(-40, -40, -40, 60, 1);
    },
    drop(me, s) { me.loose(s); },
  },
};
