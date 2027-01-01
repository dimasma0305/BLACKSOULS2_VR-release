// Ten powers of the cheat book (game/skill-library.js: their numbers, world/power-view.js: how they look), of the kind the heroes and
// villains of animated tales have. The ideas alone: no name, picture, sound or line of any of them is in here. They go by the rules
// cheat-magic.js has for all of the book - paid in MP, never in co-op or on a stage, no boss moved, nothing of the story's stepped over.
import { G } from '../core/globals.js';
import { $data } from '../data/data.js';
import { T } from '../world/mapmesh.js';
import { tr } from '../ui/i18n.js';
import { cheatOf, spellType, waveOf } from '../game/skill-library.js';
import { between, sheetOf, smooth } from '../world/cheat-forms.js';
import { clamp01 } from '../world/great-forms.js';
import { lineOfSight, nextStep, resolveCircle } from '../world/collision.js';
import { buildIconModel } from './weapons.js';
import { footprint } from '../game/destruction-library.js';
import { levy } from './cheat-cost.js';
import { army, worth } from '../game/shadow-army.js';
import { R, V, at3, every, fly, grown, meet, toHand } from './cheat-tools.js';

const UP = V(0, 1, 0);
const cellOf = p => [Math.round(p.x / T - 0.5), Math.round(p.z / T - 0.5)];
export const inside = p => G.map.validW(...cellOf(p));
export const right = d => { const l = Math.hypot(d.x, d.z) || 1; return V(-d.z / l, 0, d.x / l); };
export const bodyHigh = e => at3(e.worldPos(V()), (e.hover || 0) + (e.h || 1.8) * 0.55);
export const fights = e => e.alive && !e.hidden && !e.puppet && !e.inPlay && !!(e.battle || G.sandbox?.active);

// ---- gone without a trace ------------------------------------------------------------------------------------
// every loose thing within r m of a place, whatever it was part of
export function devour(me, p, r) {
  const m = me.combat, b = m.breakables;
  for (const o of me.great.pieces()) o.pull(p, r + 0.6, 0, 0, { eat: r });
  for (const o of [m.breach?.chunks, b?.chunks]) o?.pull?.(p, r + 0.6, 0, 0, { eat: r });
  for (const o of [...(b?.adrift || [])]) if (o.p.distanceTo(p) < r + 0.5) b.sink(o);
}
// a ball r m round in the middle of things, and all that was there is not there any more. way: unit vector it goes
function erase(me, s, p, r, way) {
  const m = me.combat, b = m.breach, w = me.works, base = r / footprint(spellType(s.c)), y = me.floor(p.x, p.z), low = V(p.x, y, p.z), up = p.y - r - y;
  for (const { e } of me.great.foes(p, r + 0.3)) {
    const foot = e.worldPos(V()).y + (e.hover || 0);
    if (s.hit.has(e) || foot > p.y + r || foot + (e.h || 1.8) < p.y - r) continue;
    s.hit.add(e); me.hurt(s, e, s.c.share * (0.4 + 0.6 * s.go), p);
  }
  if (up < 3.5) m.breakables?.sweep?.(low, base, false, spellType(s.c));
  w?.bore?.([p.clone()], base * 1.2, null, true, spellType(s.c));
  if (b?.chaos?.on) { if (up < 2.2) b.chaos.blast(low, base, 7, spellType(s.c)); } else if (!w && b?.on && up < 2.2) b.level(at3(low, 1), [Math.max(p.y, low.y + 0.9)], { x: way.x, z: way.z }, 5, Math.min(6, r + 0.8));
  // (the ground, as deep as the ball reaches into it)
  if (b?.on && up < -0.15 && !b.wet?.(low)) b.trenchesSoon([[low, { way: Math.atan2(way.z, way.x), half: r * 0.75, r: Math.min(1.9, r * 0.62), depth: Math.min(1.6, -up), run: 0, fling: 0, much: 0, split: true }]]);
  else if (up < 0.4 && G.scenery?.water && b?.wet?.(low)) b.parts(low, { way: Math.atan2(way.z, way.x), half: r, r: r * 0.6 });
  s.trail.push({ p: p.clone(), r: r + 0.9, at: s.t, n: 0 });
  devour(me, p, r + 0.5); G.scenery?.gust(low, r * 2.5);
}

// ---- the weapons one owns --------------------------------------------------------------------------------------
// (the game's kinds of weapon that strike rather than cut: axes and clubs)
const SWORD = 4, MODELS = new Map(), HEAVY = new Set([1, 8]);
// one weapon as it is held, its shape alone, its point along -Z and its middle at 0
function modelOf(icon, wtype) {
  if (MODELS.has(icon)) return MODELS.get(icon);
  let geo = null, long = 1;
  try {
    const g = buildIconModel(icon, { kind: 'weapon', wtype, hand: 'right' });
    if (g) {
      g.updateMatrixWorld(true); const o = g.children[0]; geo = o.geometry.clone().applyMatrix4(o.matrixWorld); o.geometry.dispose(); o.material.dispose();
      geo.computeBoundingBox(); const { min, max } = geo.boundingBox; geo.translate(-(min.x + max.x) / 2, -(min.y + max.y) / 2, -(min.z + max.z) / 2); long = Math.max(0.2, max.z - min.z);
    }
  } catch { /* a picture that is not there: a plain lance in its place */ }
  if (typeof document !== 'undefined') MODELS.set(icon, { geo, long });
  return { geo, long };
}
// all there is in the bag and in the hands, by picture
export function arsenal() {
  const party = G.state?.party, ids = new Map();
  for (const w of party?.leader?.()?.weapons?.() || []) if (w) ids.set(w.id, w);
  // (the sandbox's bag is empty: there it is every weapon of the game)
  if (G.sandbox?.active) for (const w of $data.weapons || []) if (w?.name) ids.set(w.id, w);
  for (const [id, n] of party?.container?.('weapon') || []) if (n > 0 && $data.weapons?.[id]) ids.set(id, $data.weapons[id]);
  const kinds = new Map();
  for (const w of ids.values()) if (w.icon_index > 0 && !kinds.has(w.icon_index)) kinds.set(w.icon_index, w.wtype_id);
  // (no more than so many kinds at once: another choice each time)
  const list = [...kinds].sort(() => R()).slice(0, 14).map(([icon, wtype]) => ({ key: icon, wtype, heavy: HEAVY.has(wtype), ...modelOf(icon, wtype) }));
  return { list: list.length ? list : [{ key: 0, wtype: SWORD, heavy: false, geo: null, long: 1.4 }], owned: ids.size };
}

// ---- what the mind takes hold of ---------------------------------------------------------------------------------
export const homes = me => [me.works?.slabs, me.combat.breach?.chunks, me.combat.breakables?.chunks].filter(o => o?.all);
export const sizeOf = o => Math.max(0.25, Math.min(4, o.reach || o.r || 0.5));
// (what the mind holds does not break as it is moved: slabs.js)
const grip = (h, on) => { if (h?.home && 'asleep' in h.o) h.o.gripped = on; };
const lives = h => (h.e ? h.e.alive : h.own ? true : h.air ? h.air.adrift.includes(h.o) : h.home.all.includes(h.o));
const where = h => (h.e ? bodyHigh(h.e) : h.own ? h.p : h.o.p);
// the loose thing one looks at (near: only what is within so many m of that place, and new)
function lookedAt(me, o, d, far, near = null) {
  let best = null, least = Infinity;
  const v = V(), all = homes(me).flatMap(home => home.all.map(q => ({ o: q, home }))), b = me.combat.breakables;
  for (const q of b?.adrift || []) all.push({ o: q, air: b });
  for (const h of all) {
    const q = h.o, r = sizeOf(q);
    if (q.unmade || q.sink || q.held || r < 0.28) continue;
    if (near) { const n = q.p.distanceTo(near.p); if (n < near.r + r && (q.age ?? q.t ?? 0) < 1.5 && n - r * 3 < least) { least = n - r * 3; best = { ...h, r }; } continue; }
    v.copy(q.p).sub(o); const on = v.dot(d), off = Math.sqrt(Math.max(0, v.lengthSq() - on * on)) - r * 0.85;
    if (on < 0.6 || on > far || off > 0.7) continue;
    const score = Math.max(0, off) * 4 + on * 0.12 - r * 0.8;
    if (score < least) { least = score; best = { ...h, r }; }
  }
  return best;
}

// ---- those that rise ------------------------------------------------------------------------------------------------
// one soldier of shadow: the enemies see it as they see a companion (allies.js struckable), and it takes so many blows. Then it gets up
// again, as long as its caster can pay for it
const BLOWS = 6, AGAIN = 1.4, SKINS = new WeakMap();
// a scene plays: they are not part of it
const scene = () => { const it = G.map?.interpreter; return !!it?.running?.() && it.waitMode !== 'battle'; };
class Shade {
  constructor(me, s, from, at) {
    Object.assign(this, { me, s, from, fx: at.fx, fy: at.fy, h: from?.h || 1.9, r: Math.min(0.9, from?.r || 0.35), power: from?.power || 1, geo: null, map: null, life: BLOWS * (from?.boss ? 3 : 1), up: 0, t: 0, dir: 0, swing: 9, hurtT: 9, think: 0, go: null, foe: null, next: 0.9 + 0.5 * Math.random(), bob: Math.random() * 6 });
    this.stands = true; this.fighter = true; this.remote = false; this.actor = null; this.gone = false;
    // (its own outline, as soon as there is one; a plain knight's until then)
    const skin = SKINS.get(from); if (skin) Object.assign(this, skin);
    else if (from?.id) me.combat.battlerSkin?.(from.id)?.then(k => { if (k) { SKINS.set(from, k); Object.assign(this, k); } });
  }
  get alive() { return !this.gone && this.life > 0 && this.t > 0.8 && !this.s.gone && !this.s.spent && !this.s.hushed; }
  living() { return []; }
  worldPos(out = V()) { return out.set((this.fx + 0.5) * T, this.me.floor((this.fx + 0.5) * T, (this.fy + 0.5) * T), (this.fy + 0.5) * T); }
  chest(out = V()) { this.worldPos(out); out.y += this.h * 0.6; return out; }
  takeHit(e) {
    if (!this.alive) return;
    this.life--; this.hurtT = 0;
    if (e) this.move(this.fx - e.fx, this.fy - e.fy, 0.4);
    this.me.combat.spawnGlow?.(this.chest(), { color: 0x7a40ff, size: 0.9, life: 0.3, grow: 2 });
    if (this.life <= 0) { this.up = AGAIN; this.me.great.dust(this.worldPos(), 3, 0.9, 0x1c1030); this.me.great.sound('Darkness1', 60, 130, this.worldPos()); }
  }
  move(dx, dy, far) { const l = Math.hypot(dx, dy) || 1; [this.fx, this.fy] = resolveCircle(this.fx + dx / l * far, this.fy + dy / l * far, 0.3); this.dir = Math.atan2(dx, dy); }
  step(dt, foes, pc) {
    this.t += dt; this.swing += dt; this.hurtT += dt;
    // (it gets up when its caster can pay for it, however long that takes)
    if (this.up > 0 && (this.up -= dt) <= 0) {
      if (!levy(this.s.c)) { this.up = 0.5; return; }
      Object.assign(this, { up: 0, life: BLOWS * (this.from?.boss ? 3 : 1), t: 0, foe: null }); this.me.great.sound('Darkness3', 50, 90, this.worldPos());
    }
    if (!this.alive) return;
    const c = this.s.c, me = this.me;
    if ((this.think -= dt) <= 0) {
      this.think = 0.35 + 0.15 * Math.random();
      if (!this.foe?.alive || Math.random() < 0.2) this.foe = foes.filter(e => e.alive && Math.hypot(e.fx - pc.fx, e.fy - pc.fy) * T < c.range).sort((a, b) => Math.hypot(a.fx - this.fx, a.fy - this.fy) - Math.hypot(b.fx - this.fx, b.fy - this.fy))[0] || null;
      // (with no one to fight: to its place in the ranks, or to its caster where there is no room for ranks)
      const o = this.place, near = Math.hypot(pc.fx - this.fx, pc.fy - this.fy), free = o && lineOfSight(pc.fx, pc.fy, o.fx, o.fy);
      const to = this.foe || (free ? (Math.hypot(o.fx - this.fx, o.fy - this.fy) > 0.4 ? o : null) : near > 2.6 ? pc : null);
      if (!to) this.dir = this.s.heading;
      this.go = to && (lineOfSight(this.fx, this.fy, to.fx, to.fy) ? { x: to.fx, y: to.fy } : nextStep(this.fx, this.fy, to.fx, to.fy, 20));
      // (left behind: it sinks away and comes up again beside one)
      if (Math.hypot(pc.fx - this.fx, pc.fy - this.fy) * T > c.range + 6) { this.fx = pc.fx; this.fy = pc.fy; this.t = 0; this.foe = null; return; }
    }
    const foe = this.foe, d = foe ? Math.hypot(foe.fx - this.fx, foe.fy - this.fy) * T : Infinity, reach = 1.1 + this.r + (foe ? (foe.hr || 0.3) * T : 0);
    if (foe && d < reach) {
      this.dir = Math.atan2(foe.fx - this.fx, foe.fy - this.fy);
      if ((this.next -= dt) > 0) return;
      this.next = c.beat * (0.85 + 0.3 * Math.random()); this.swing = 0;
      me.after(0.16, () => {
        if (!this.alive || !foe.alive) return;
        const p = this.chest(), q = bodyHigh(foe), side = right(q.clone().sub(p));
        me.add('streak', this.s.c, p, { from: q.clone().addScaledVector(side, -0.9).add(V(0, 0.55 * R() + 0.3, 0)), to: q.clone().addScaledVector(side, 0.9).add(V(0, 0.55 * R() - 0.3, 0)), wide: 0.07, life: 0.22, dark: 0.8 });
        me.hurt(this.s, foe, +(c.share * this.power).toFixed(3), p); me.great.sound('Slash1', 45, 75 + 20 * Math.random(), p);
      });
      return;
    }
    if (this.go && this.swing > 0.35) { const dx = this.go.x - this.fx, dy = this.go.y - this.fy, l = Math.hypot(dx, dy); if (l > 0.08) this.move(dx, dy, Math.min(l, c.speed * dt / T)); }
  }
}

// ---- one foe as another sees it, taken for the caster ------------------------------------------------------------------
class Mistaken {
  constructor(me, foe) { this.me = me; this.foe = foe; this.stands = true; this.fighter = true; this.remote = false; this.actor = null; this.decoy = true; this.gone = false; }
  get alive() { return this.foe.alive; }
  get fx() { return this.foe.fx; }
  get fy() { return this.foe.fy; }
  get r() { return Math.max(0.35, (this.foe.hr || 0.3) * T); }
  get h() { return this.foe.h || 1.8; }
  living() { return []; }
  worldPos(out = V()) { return this.foe.worldPos(out); }
  chest(out = V()) { this.foe.worldPos(out); out.y += this.h * 0.6; return out; }
  // (its own blows pass through it, and those of anyone who sees clearly)
  spares(e) { return !e || e === this.foe || !this.me.mirage?.fooled?.has(e); }
  takeHit(e, skill) {
    const m = this.me.combat, f = this.foe;
    if (this.spares(e) || !f.alive || ![1, 5].includes(skill?.damage?.type)) return;
    const own = m.computeDamage(e.b, f.b, skill), dmg = own > 0 ? Math.max(own, Math.ceil(f.b.mhp * this.me.mirage.c.turned[f.boss ? 1 : 0])) : 1;
    m.applyResourceDamage(e.b, f.b, { ...skill, damage: { ...skill.damage, type: 1 } }, dmg);
    f.flash = 0.18; if (f.bar) f.bar.visible = true; f.drawBar?.();
    const p = f.worldPos(V()); m.popup(p.setY(p.y + this.h * 0.8), String(dmg), '#e0b0ff');
    m.checkEnemyDeath(f);
  }
}
// oneself, where one is not
class Ghost {
  constructor(me, at) { Object.assign(this, { me, fx: at.x, fy: at.y, r: 0.35, h: 1.7, t: 0, broke: 0, stands: true, fighter: true, remote: false, actor: null, decoy: true, gone: false }); }
  get alive() { return !this.broke; }
  living() { return []; }
  worldPos(out = V()) { return out.set((this.fx + 0.5) * T, this.me.floor((this.fx + 0.5) * T, (this.fy + 0.5) * T), (this.fy + 0.5) * T); }
  chest(out = V()) { this.worldPos(out); out.y += 1; return out; }
  spares(e) { return !e || !this.me.mirage?.fooled?.has(e); }
  takeHit() { if (this.broke) return; this.broke = this.t; this.me.great.sound('Crash', 55, 150, this.worldPos()); }
}

// ---- what cheat-magic.js, combat.js and allies.js ask ---------------------------------------------------------------------
// whom an enemy goes for in place of the caster, or null
export function lure(me, e) {
  const s = me.mirage, o = s && !s.gone && !s.spent && s.fooled.get(e);
  if (!o) return null;
  if (!o.to?.alive || s.t > o.till) {
    let best = null, near = s.c.reach;
    for (const f of me.combat.enemies) if (f !== e && fights(f) && !f.untargetable) { const d = Math.hypot(f.fx - e.fx, f.fy - e.fy) * T; if (d < near && lineOfSight(e.fx, e.fy, f.fx, f.fy)) { near = d; best = f; } }
    o.to = best ? s.seen.get(best) || s.seen.set(best, new Mistaken(me, best)).get(best) : s.ghost?.alive ? s.ghost : null; o.till = s.t + 3;
  }
  return o.to;
}
// those besides the companions an enemy's blow can land on
export function stand(me) {
  const out = [];
  for (const s of me.live) if (s.id === 'arise') for (const q of s.list) if (q.alive) out.push(q);
  const s = me.mirage;
  if (s && !s.gone && !s.spent) { for (const o of s.fooled.values()) if (o.to?.alive && !out.includes(o.to)) out.push(o.to); }
  return out;
}
// the caster falls: back to a moment before it, if that was asked for. True: no one died
export function returns(me) {
  const o = me.oath, it = G.map?.interpreter, m = me.combat, actor = G.state?.party?.leader?.();
  if (!o || !me.on || !actor || !o.past.length || it?.running?.() && it.waitMode !== 'battle') return false;
  me.oath = null;
  const was = o.past.find(p => me.time - p.t <= o.c.back) || o.past[o.past.length - 1], back = me.time - was.t;
  // (as an automatic revival does it - combat.js autoRevivePlayer: what one had on one goes with the fall)
  actor.die(); actor.removeState(1); actor.hp = Math.min(actor.mhp, Math.max(was.hp, Math.ceil(actor.mhp * o.c.least)));
  const timers = G.state.system?.stateTimers;
  if (timers) for (const k of Object.keys(timers)) if (!actor.isState(+k)) delete timers[k];
  G.player.teleportTo(was.fx, was.fy); G.player.invuln = Math.max(G.player.invuln || 0, 1.6);
  if (G.player.air) G.player.air = null;
  if (me.act) me.drop(me.act);
  const h = me.head(), s = me.add('oath', o.c, V(h.x, me.floor(h.x, h.z), h.z), { id: 'return', life: 1.7, goes: true, back: true, free: true, go: 1 });
  for (const [e, fx, fy] of was.foes) if (e.alive && !me.great.heavy(e)) { e.fx = fx; e.fy = fy; e.lift = 0; }
  // (only those one fights already: to wake up picks no quarrel)
  for (const { e } of me.great.foes(h, 16)) if (e.battle && me.seize(s, e)) e.lift = 0;
  for (const p of m.projectiles) if (p.owner === 'enemy') p.life = 0;
  me.wind(back, { b: m.breakables?.time || 0, q: m.breach?.time || 0, w: me.works?.time || 0 });
  me.flash([20, 0, 30], 230, 26); me.great.sound('Bell3', 95, 45, s); me.great.sound('Darkness3', 90, 60, s); G.input.haptic?.('left', 0.9, 160); G.input.haptic?.('right', 0.9, 160);
  // (it goes on holding, for as long as each return can be paid)
  if (levy(o.c)) me.oath = { c: o.c, next: 0, past: [] };
  G.ui?.toast?.(tr(me.oath ? '죽음에서 돌아왔습니다' : '귀환의 맹세가 풀렸습니다'));
  return true;
}
// each frame, whatever is in the hand
export function watch(me, dt) {
  const m = me.combat;
  for (const e of m.enemies || []) {
    if (e.state !== 'dying' || me.counted.has(e) || e.puppet || e.fadeOnly) continue;
    me.counted.add(e);
    me.fallen.push({ fx: e.fx, fy: e.fy, at: me.time, who: { id: e.b?.enemyId || 0, h: Math.min(6, e.h || 1.8), r: Math.min(0.9, (e.hr || 0.3) * T), boss: !!e.boss, power: worth(e, G.state?.party?.leader?.()?.mhp) } });
    if (me.fallen.length > 16) me.fallen.shift();
  }
  // (they come along: through a door, out of a fall, out of a save)
  const a = G.state?.shadows;
  if (a?.out && a.list.length && me.time > 1 && !scene() && !me.live.some(s => s.id === 'arise' && !s.gone && !s.spent)) musters(me, a.list);
  const o = me.oath;
  if (o) {
    if (me.time >= o.next && !m.fracture?.active && !me.still) {
      const pc = G.map.playerChar, actor = G.state?.party?.leader?.();
      o.next = me.time + 0.25;
      if (actor?.hp > 0 && !G.player.air && !G.player.carry) o.past.push({ t: me.time, fx: pc.fx, fy: pc.fy, hp: actor.hp, foes: (m.enemies || []).filter(e => e.alive && e.battle).map(e => [e, e.fx, e.fy]) });
      while (o.past.length > 1 && me.time - o.past[0].t > o.c.back + 0.5) o.past.shift();
    }
  }
  const k = me.split;
  if (k) { k.t += dt; const wide = smooth(k.t / 0.7) * (1 - smooth((k.t - k.stay) / 14)) * k.k; G.sky?.split?.(k.x, k.z, wide); if (k.t > k.stay + 14) me.split = null; }
}
export const forget = me => { if (me.split) G.sky?.split?.(1, 0, 0); };

// (a step ahead and to the side, where there is room)
const ahead = (me, pc) => { const { fx, fz } = me.aim(9), [x, y] = resolveCircle(pc.fx + fx * 1.7 - fz * 0.8, pc.fy + fz * 1.7 + fx * 0.8, 0.3); return lineOfSight(pc.fx, pc.fy, x, y) ? { fx: x, fy: y } : { fx: pc.fx, fy: pc.fy }; };

// the army stands about its caster. s: the spell it was called with, or none: it came along
function musters(me, list, s = null, where = null) {
  const c = cheatOf('arise'), h = me.head(), pc = G.map.playerChar, at = V(h.x, me.floor(h.x, h.z), h.z); if (!s) { const { d } = me.ray(), l = Math.hypot(d.x, d.z) || 1; s = me.add('army', c, at, { id: 'arise', dx: d.x / l, dz: d.z / l }); }
  const old = me.live.find(o => o.id === 'arise' && o !== s && !o.gone && !o.spent), had = new Map((old?.list || []).map(q => [q.from, q]));
  Object.assign(s, { goes: true, free: false, stays: true, life: Infinity }); me.put(s, at);
  s.list = list.map((q, i) => {
    const was = had.get(q); if (was) { was.s = s; return was; }
    const w = Math.atan2(-(s.dz || 0), -(s.dx || 0)) + (i / list.length - 0.5) * 2.6, d = 1.8 + 0.6 * (i % 3), spot = where?.get(q), [x, y] = spot ? [spot.fx, spot.fy] : resolveCircle(pc.fx + Math.cos(w) * d, pc.fy + Math.sin(w) * d, 0.3);
    // (none to be seen of it where the walls are too near: it comes up in its caster's own place)
    return new Shade(me, s, q, spot || lineOfSight(pc.fx, pc.fy, x, y) ? { fx: x, fy: y } : { fx: pc.fx, fy: pc.fy });
  });
  if (old) { old.list = []; me.over(old); }
  return s;
}

export const POWERS = {
  // one hand draws in, the other drives off; put together there is nothing left where they go
  void: {
    form: 'merge',
    begin(me, s) { Object.assign(s, { go: 0, join: 0, from: V(), to: V(), trail: [], hit: new Set(), far: 0, r: 0.1 }); POWERS.void.hands(me, s); me.great.sound('Darkness2', 80, 120, s); },
    hands(me, s) {
      const { d } = me.ray(), h = me.head(), side = right(d), k = 1 - smooth(s.join), wide = (0.62 + 0.2 * s.go) * k;
      const mid = h.addScaledVector(d, 1.7 + 0.5 * (1 - k)).add(V(0, -0.12 * k, 0));
      s.from.copy(mid).addScaledVector(side, -wide); s.to.copy(mid).addScaledVector(side, wide); me.put(s, mid);
    },
    step(me, s, dt) {
      const c = s.c, m = me.combat;
      if (s.held) {
        s.go = grown(s); s.r = 0.09 + 0.13 * smooth(s.go); POWERS.void.hands(me, s); me.tint(-22, -28, 6, 34, s.go);
        if (every(s, 'hum', 0.4)) { me.great.sound('Wind1', 45 + 25 * s.go, 60, s); if (s.go > 0.5) me.great.sound('Thunder1', 40, 150, s); }
        if (m.fracture?.active) return;
        const at = at3(s).addScaledVector(me.ray().d, 4);
        me.draw(at, 6 + 5 * s.go, 13, dt, { swirl: 4, tear: 0 });
        if (every(s, 'push', 0.2)) for (const { e, d } of me.great.foes(me.head(), 3.4)) me.great.fling(e, me.head(), d, 0.1);
        return;
      }
      for (const q of s.trail) while (q.n < 3 && s.t > q.at + [0.07, 0.22, 0.6][q.n]) { q.n++; devour(me, q.p, q.r); }
      s.trail = s.trail.filter(q => q.n < 3);
      if (s.done) { if (!s.trail.length) me.fade(s, 0.1); return; }
      if (!s.v) {
        s.join = clamp01((s.t - s.let) / 0.36); s.r = 0.09 + 0.13 * s.go + 0.3 * s.join ** 2; POWERS.void.hands(me, s); me.tint(-40, -46, 10, 70, 1);
        if (s.join < 1) return;
        const a = me.aim(c.range); s.v = a.p.clone().sub(at3(s)); if (s.v.lengthSq() < 9) s.v.copy(a.d); s.v.normalize().multiplyScalar(c.speed);
        s.big = Math.min(4.6, between(c.size, s.go, 1) * footprint(spellType(s.c))); s.last = 0; s.flew = s.t; G.input.haptic?.('right', 1, 160);
        me.flash([170, 90, 255], 120, 12); me.great.sound('Explosion2', 90, 55, s); me.great.sound('Darkness5', 95, 80, s); me.great.shake(s, 0.8, 60);
      }
      const l = s.v.length() * dt, n = Math.max(1, Math.ceil(l / 0.5)), p = V(s.x, s.y, s.z), way = s.v.clone().normalize();
      for (let i = 0; i < n && !s.done; i++) {
        p.addScaledVector(s.v, dt / n); s.far += l / n; const r = s.r = s.big * Math.min(1, 0.22 + s.far / 7), y = me.floor(p.x, p.z);
        // (it goes along the ground, half in it, and up and down with it)
        if (p.y < y + r * 0.35) { p.y = y + r * 0.35; if (s.v.y < 0) { s.v.y = 0; if (s.v.lengthSq() < 4) s.done = true; else s.v.setLength(c.speed); way.copy(s.v).normalize(); } }
        if (!inside(p) || s.far > c.range * (0.45 + 0.55 * s.go)) { s.done = true; break; }
        if (s.far - s.last > r * 0.7 && s.far > 1.2) {
          s.last = s.far; erase(me, s, p, r, way);
          s.wall = me.solid(p) === 'wall' ? (s.wall || 0) + 1 : 0; if (s.wall > 3) s.done = true;      // (a wall that no power opens)
        }
      }
      me.put(s, p); if (every(s, 'roar', 0.16)) me.great.sound('Wind2', 85, 50, s); if (every(s, 'quake', 0.12)) me.great.shake(s, 0.3, 30);
      if (s.done) { s.end3 = s.t; me.shock(s, p, s.r * 2.6, 0.7, 1.4); me.great.sound('Absorb2', 90, 60, s); me.combat.spawnGlow?.(p.clone(), { color: 0xc090ff, size: s.r * 3, life: 0.4, grow: 0.3 }); }
    },
    release(me, s) { Object.assign(s, { goes: true, let: s.t, free: false }); s.go = Math.max(0.12, s.go); me.great.sound('Saint2', 80, 60, s); },
  },

  // copies of all one's weapons, out of the air and down on whatever one looks at
  armory: {
    form: 'armory',
    begin(me, s) { const o = arsenal(); Object.assign(s, { kit: o.list, list: [], share: s.c.share * (1 + 0.05 * Math.min(30, o.owned)) }); me.put(s, me.head()); me.great.sound('Saint1', 70, 70, s); me.great.sound('Bell2', 60, 80, s); },
    step(me, s, dt) {
      const c = s.c, h = me.head(), a = me.aim(c.range);
      if (s.held && !me.combat.fracture?.active) {
        me.put(s, h); me.tint(16, 8, -16, 0, clamp01(s.t * 2));
        if (s.list.length < c.most && every(s, 'next', s.t < 0.35 ? 0.018 : 0.11 - 0.07 * smooth((s.t - 0.35) / 1.5))) {
          const k = s.kit[Math.floor(Math.random() * s.kit.length)], side = right(a.d), turn = (Math.random() * 1.45 + 0.05) * (Math.random() < 0.5 ? -1 : 1), out = 1.7 + 2.6 * Math.random(), ahead = 2 + 3.6 * Math.random();
          const p = h.clone().addScaledVector(side, Math.sin(turn) * out * 1.35).add(V(a.fx * ahead, -0.1 + Math.cos(turn) * out * 0.75, a.fz * ahead));
          s.list.push({ k, p, way: a.p.clone().sub(p).normalize(), t: 0, wait: (s.t < 0.35 ? 0.55 : 0.3) + 0.25 * Math.random(), roll: Math.random() * 6, v: null, stuck: 0 });
          if (every(s, 'ring', 0.09)) me.great.sound('Bell1', 30, 120 + 30 * Math.random(), p);
        }
      }
      for (const q of s.list) {
        q.t += dt;
        if (q.stuck) continue;
        if (!q.v) {
          const to = a.p.clone().add(V(R(), R() * 0.5, R()).multiplyScalar(Math.min(7, 1 + 0.16 * a.p.distanceTo(q.p)))).sub(q.p); if (to.lengthSq() < 1) to.copy(a.d);
          q.way.lerp(to.normalize(), Math.min(1, dt * 14)).normalize();
          if (q.t < q.wait && (s.held || q.t < 0.18)) continue;
          q.v = to.multiplyScalar(c.speed); q.way.copy(to).normalize(); q.shot = q.t; if (every(s, 'loose', 0.06)) me.great.sound('Bow1', 45, 70 + 25 * Math.random(), q.p);
        }
        const n = Math.max(1, Math.ceil(c.speed * dt / 0.35));
        for (let i = 0; i < n && !q.stuck && !q.gone; i++) { q.p.addScaledVector(q.v, dt / n); const e = me.body(q.p, 0.15), what = !e && (me.solid(q.p) || me.tall(q.p)); if (e || what) POWERS.armory.lands(me, s, q, e, what); }
        if (q.t - q.shot > 2.4) q.gone = true;
      }
      s.list = s.list.filter(q => !q.gone && !(q.stuck && q.t - q.stuck > c.stay));
      if (!s.held && !s.list.length) me.fade(s, 0.1);
    },
    lands(me, s, q, e, what) {
      const m = me.combat, c = s.c, p = q.p.clone(), heavy = q.k.heavy && every(s, 'heavy', 0.12);
      if (what === 'out') { q.gone = true; return; }
      if (e) { me.hurt(s, e, s.share * (heavy ? 2 : 1), p); me.great.fling(e, p.clone().addScaledVector(q.v, -0.05), 1, heavy ? 0.16 : 0.04); }
      m.spawnGlow?.(p.clone(), { color: 0xffd070, size: heavy ? 1.6 : 0.6, life: 0.2, grow: 1.8 });
      if (every(s, 'clang', 0.06)) me.great.sound(heavy ? 'Earth3' : what === 'stone' || what === 'wall' ? 'Sword4' : 'Sword1', heavy ? 75 : 50, heavy ? 95 : 90 + 40 * Math.random(), p);
      if (heavy) { me.wreck(s, p, 1.5, 4, { dig: p.y - me.floor(p.x, p.z) < 1 ? 0.8 : 0, stone: 1.2, kind: 'earth', high: 0.3 }); me.great.shake(p, 0.25); q.gone = true; return; }
      if (what === 'stone') me.works.strike({ ...p }, 0.6, { ...q.v }, undefined, spellType(c)); else if (what === 'wall') { if (every(s, 'wall', 0.15)) m.breach?.hit?.(p, V(q.way.x, 0, q.way.z), 2, undefined, s.obj); } else m.breakables?.blast(p, 0.55, 2.2, undefined, spellType(c));
      if (what === 'floor' && every(s, 'dig', 0.2)) me.pit(p, 0.4, null, { quiet: true, type: spellType(c) });
      if (e) { q.gone = true; return; }
      q.stuck = q.t; q.p.addScaledVector(q.way, -0.32 * q.k.long); if (q.way.y > -0.35 && what === 'floor') q.way.setY(-0.6).normalize();
    },
    release(me, s) { s.goes = true; s.free = false; me.great.sound('Sword5', 70, 80, s); },
  },

  // there and gone; only when the blade goes home does what it passed come apart
  flash: {
    form: 'iai',
    begin(me, s) { Object.assign(s, { go: 0, from: null, to: null, dash: 0 }); toHand(me, s); me.great.sound('Thunder1', 60, 150, s); me.great.sound('Sword4', 40, 60, s); },
    step(me, s, dt) {
      const pl = G.player, c = s.c;
      if (s.held) { s.go = grown(s); const h = me.head(); me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); me.tint(-34, -30, -10, 60, s.go); if (every(s, 'hum', 0.3)) me.great.sound('Thunder1', 35 + 35 * s.go, 150, s); return; }
      if (!s.b) return;
      if (s.dash < 1) {
        s.dash = Math.min(1, s.dash + dt / 0.11); const k = smooth(s.dash);
        pl.teleportTo(s.a.x + (s.b.x - s.a.x) * k, s.a.y + (s.b.y - s.a.y) * k); pl.invuln = Math.max(pl.invuln || 0, 0.9);
        if (s.dash >= 1) { s.home = s.t + c.hush; me.slow = Math.max(me.slow, c.hush); G.input.haptic?.('right', 0.4, 60); }
        return;
      }
      if (!s.cut && s.t < s.home) { me.tint(-60, -60, -40, 200, 1); return; }
      if (s.cut) return;
      s.cut = true; me.fade(s, 0.9);
      // (the click of the guard on the scabbard)
      me.great.sound('Sword4', 90, 150, s); me.great.sound('Bell1', 60, 160, s); me.flash([255, 240, 170], 130, 9);
      const d = s.way, side = right(d), far = s.len + 5, eye = V(s.from.x, s.from.y + 0.15, s.from.z), hit = new Set(), sheets = [0.1, -0.8, 0.75].slice(0, s.go > 0.45 ? 3 : 1).map(roll => {
        const u = side.clone().multiplyScalar(Math.cos(roll)).addScaledVector(UP, Math.sin(roll)), o = sheetOf(eye, d.clone().addScaledVector(u, -0.2).normalize().toArray(), d.clone().addScaledVector(u, 0.2).normalize().toArray(), far, 0.2);
        return o && Object.assign(o, { fan: 0, half: 2.5, from: 0 });
      }).filter(Boolean);
      s.cuts = sheets.map(o => ({ o }));
      sheets.forEach((o, i) => me.after(0.05 * i, () => { me.sever(s, o, { share: c.share * (0.5 + 0.5 * s.go), fast: 420, great: true, struck: hit, dug: i === 0 }); me.great.sound('Sword5', 90 - 10 * i, 90 + 20 * i, s); }));
      for (let i = 0, n = Math.round(6 + far * 0.7); i < n; i++) me.after(0.012 * i, () => {
        const p = eye.clone().addScaledVector(d, far * (i + 0.5) / n).add(V(0, 0.9 * R(), 0)), a = R() * 3, u = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(UP, Math.sin(a)).multiplyScalar(1.2 + 1.8 * Math.random());
        me.add('streak', c, p, { from: p.clone().sub(u), to: p.clone().add(u), wide: 0.05 + 0.06 * Math.random(), life: 0.32, dark: 0.15 });
      });
      me.great.sound('Thunder4', 80, 120, s); me.great.shake(s, 0.8, 40);
    },
    release(me, s, a) {
      const c = s.c, pl = G.player, pc = G.map.playerChar, h = me.head(), range = c.reach[0] + (c.reach[1] - c.reach[0]) * s.go, to = pl.canMove() ? me.walk(V(h.x + a.fx * range, 0, h.z + a.fz * range)) : { x: pc.fx, y: pc.fy };
      const b = V((to.x + 0.5) * T, 0, (to.y + 0.5) * T), dx = b.x - h.x, dz = b.z - h.z, far = Math.hypot(dx, dz), short = far < T;
      Object.assign(s, { goes: true, a: { x: pc.fx, y: pc.fy }, b: short ? { x: pc.fx, y: pc.fy } : to, way: short ? V(a.fx, 0, a.fz) : V(dx / far, 0, dz / far), len: short ? 0 : far, from: V(h.x, me.floor(h.x, h.z) + 1.1, h.z), dash: 0 });
      s.to = short ? s.from.clone().addScaledVector(s.way, 4) : V(b.x, me.floor(b.x, b.z) + 1.1, b.z); s.let = s.t;
      me.great.sound('Thunder4', 85, 160, s); me.great.sound('Wind7', 90, 150, s); me.flash([255, 235, 140], 110, 6); G.scenery?.gust(at3(s), 6);
    },
  },

  // a thing taken hold of from afar, swung about and thrown
  mind: {
    form: 'grasp',
    begin(me, s, a) {
      Object.assign(s, { go: 0, r: 0.5, hold: null, hot: new Map(), to: V(), speed: 0, from: me.hand(), ask: null });
      const e = a.e; me.great.sound('Saint2', 70, 60, s); me.great.sound('Wind1', 60, 70, s);
      if (e && (fights(e) || e.fieldSymbol?.ordinary) && me.seize(s, e)) { s.hold = { e, r: Math.min(1.4, (e.h || 1.8) * 0.5) }; return; }
      s.hold = lookedAt(me, a.o, a.d, Math.min(s.c.range, a.far + 3));
      if (s.hold || me.combat.fracture?.active) return;
      const m = me.combat, w = me.works, b = m.breakables, f = m.breach; let at = a.what === 'out' || a.far >= s.c.range ? me.head().add(V(a.fx * 7, 0, a.fz * 7)) : a.p.clone();
      at.y = Math.max(me.floor(at.x, at.z), at.y);
      let tree = null; for (let t = 0.6; !tree && t < Math.min(a.far, s.c.range); t += 0.4) tree = me.tall(a.o.clone().addScaledVector(a.d, t));
      if (tree && b.allowed(tree) && !(tree.tall === undefined)) {
        const k = b.key(tree), st = b.state.get(k) || { prop: tree, wear: 0, at: -99, heat: 0 };
        if (!st.broken) { b.state.set(k, st); const n = b.adrift.length; b.uproot(st, a.o); if (b.adrift.length > n) { const o = b.adrift[b.adrift.length - 1]; s.hold = { o, air: b, r: sizeOf(o) }; return; } }
      }
      if (a.what === 'stone' && w) {
        // (cut off flat, and all of it above that comes along)
        const y = Math.max(me.floor(at.x, at.z) + 1.1, at.y - 0.4), l = V(a.fx, 0, a.fz), u = right(l), eye = V(a.o.x, y, a.o.z), sheet = sheetOf(eye, l.clone().addScaledVector(u, -0.6).normalize().toArray(), l.clone().addScaledVector(u, 0.6).normalize().toArray(), a.far + 9, 0.24);
        if (sheet) { w.cleave(sheet, true); me.great.sound('Earth9', 80, 80, at); me.great.shake(at, 0.4, 40); }
        s.ask = { p: at.setY(y + 1.6), r: 5, until: s.t + 0.9 }; return;
      }
      if (a.what === 'wall') f?.hit?.(a.p, V(a.fx, 0, a.fz), 4);
      f?.wrench?.(at, 0.6, 1, { size: 1.15, up: 6, clear: 2.6 }); s.ask = { p: at.setY(at.y + 0.8), r: 2.6, until: s.t + 0.9 };
    },
    step(me, s, dt) {
      const c = s.c, m = me.combat;
      // (the clock stands: it is held, and stays where it is till the clock runs)
      if (m.fracture?.active) { me.hand(s.from); s.go = clamp01(s.t / 0.4); if (s.hold && lives(s.hold)) { me.put(s, where(s.hold)); s.r = s.hold.r; } else me.put(s, me.aim(8).p); return; }
      if (s.ask && !s.hold) {
        s.hold = lookedAt(me, null, null, 0, s.ask);
        // (nothing there will come: a stone of the caster's own)
        if (!s.hold && s.t > s.ask.until) s.hold = { own: true, p: s.ask.p.clone(), v: V(), r: 0.75 };
        if (!s.hold) { me.put(s, s.ask.p); s.r = 0.4; if (!s.held) me.fade(s, 0.2); return; }
        s.ask = null; me.great.shake(s.ask?.p || s, 0.2);
      }
      let h = s.hold;
      // (broken all the same: the greatest part of it that is left)
      if (h && !lives(h) && s.held && !h.e && s.was && (s.lost = (s.lost || 0) + 1) < 6) h = s.hold = lookedAt(me, null, null, 0, { p: s.was, r: 3 });
      if (!h) { if (!s.held) me.fade(s, 0.2); else me.put(s, me.aim(8).p); return; }
      if (!lives(h)) { me.fade(s, 0.25); if (s.held) me.release(s); s.hold = null; return; }
      const p = where(h).clone(), was = s.was || p; s.speed += (p.distanceTo(was) / Math.max(dt, 1e-3) - s.speed) * Math.min(1, dt * 12); s.was = p.clone();
      grip(h, true); s.since ??= s.t; s.lift ??= p.y;
      me.put(s, p); s.r += (h.r - s.r) * Math.min(1, dt * 6); me.hand(s.from); s.go = clamp01(s.t / 0.4); s.own = !!h.own;
      if (s.held) {
        const { o, d } = me.ray(); s.to.copy(o).addScaledVector(d, 4.2 + h.r * 1.7); s.to.y = Math.max(s.to.y, me.floor(s.to.x, s.to.z) + h.r * 0.75);
        // (first straight up, off whatever it stood on, and round to the caster then)
        const up = clamp01((s.t - s.since) / (0.25 + 0.3 * h.r)); if (up < 1 && h.r > 0.9) { s.to.lerp(V(p.x, s.lift + 1.2 + h.r * 1.1, p.z), 1 - smooth((up - 0.6) / 0.4)); }
        if (every(s, 'hum', 0.7)) me.great.sound('Wind1', 40, 60 + 6 * Math.min(10, s.speed), s);
        const v = s.to.clone().sub(p).multiplyScalar(5.5).clampLength(0, 19); POWERS.mind.pull(me, h, v, dt);
        if (s.speed > 6.5) POWERS.mind.swung(me, s, h, p, v);
        return;
      }
      if (!s.thrown) { me.fade(s, 0.2); return; }
      s.air = (s.air || 0) + dt; if (h.own) POWERS.mind.pull(me, h, h.v, dt);
      const e = me.body(p, h.r + 0.1), hit = e && e !== h.e || !h.e && (s.air > 0.08 && s.speed < s.thrown * 0.45 || h.own && meet(me, p, h.r * 0.6)) || h.e && s.air > 0.4;
      if (hit) POWERS.mind.lands(me, s, h, p); else if (s.air > 3) me.fade(s, 0.3);
    },
    // moved on at v m/s
    pull(me, h, v, dt) {
      if (h.e) {
        const e = h.e, p = where(h), y = me.floor(p.x, p.z), fx = p.x + v.x * dt, fz = p.z + v.z * dt; me.great.shift(e, fx / T - 0.5, fz / T - 0.5); e.lift = Math.max(0, Math.min(3.2, (e.lift || 0) + v.y * dt)); if (e.lift < 0.2 && p.y - y < 1) e.lift = 0.2; return;
      }
      if (h.own) { h.v.copy(v); h.p.addScaledVector(v, dt); h.p.y = Math.max(h.p.y, me.floor(h.p.x, h.p.z) + h.r * 0.6); return; }
      const o = h.o; o.v.copy(v); o.w.multiplyScalar(0.94);
      if ('asleep' in o) o.asleep = false; if ('rest' in o) { o.rest = false; o.low = 0; } if (h.air) { o.free = 0; o.t = Math.min(o.t, 5); }
    },
    swung(me, s, h, p, v) {
      const c = s.c, m = me.combat, hard = Math.min(1.4, s.speed / 12) * (0.6 + 0.4 * Math.min(1, h.r / 1.5));
      for (const { e } of me.great.foes(p, h.r + 0.3)) {
        const q = bodyHigh(e); if (e === h.e || Math.abs(q.y - p.y) > h.r + (e.h || 1.8) * 0.6 || s.t < (s.hot.get(e) || 0)) continue;
        s.hot.set(e, s.t + 0.55); me.hurt(s, e, +(c.share * hard).toFixed(3), p); me.great.fling(e, p, 1, 0.3); me.great.toss(e, 0.7); me.great.sound('Blow8', 85, 75, p); me.great.shake(p, 0.35);
      }
      if (every(s, 'crash', 0.11)) { if (p.y - h.r < me.floor(p.x, p.z) + 1.6) m.breakables?.blast(V(p.x, me.floor(p.x, p.z), p.z), h.r + 0.25, 4, undefined, spellType(s.c)); if (me.works && (h.own || h.air) && me.solid(p) === 'stone') me.works.strike({ ...p }, 0.7 + 0.4 * h.r, { ...v }, undefined, spellType(s.c)); G.scenery?.gust(at3(p), h.r * 2 + 1); }
    },
    drop(me, s) { grip(s.hold, false); },
    lands(me, s, h, p) {
      const c = s.c, r = h.r, low = p.y - me.floor(p.x, p.z) < r + 1.4, at = low ? V(p.x, me.floor(p.x, p.z), p.z) : p;
      me.hurtAll(s, at, 1.4 + r, +(c.share * (0.7 + 0.45 * Math.min(2, r))).toFixed(3), { fling: 0.35, toss: 1 });
      if (r > 0.9 && low) me.havoc(s, at, { wave: waveOf(c, r / 3), kind: 'earth', burnt: false, cracks: 3 }); else me.wreck(s, at, 1.4 + r, 4, { dig: low ? 0.7 + 0.5 * r : 0, stone: 1.2 + 0.8 * r, kind: 'earth' });
      if (h.own) me.spew(at3(p, 0.3), 16, 5);
      me.great.dust(at, 4, 1.4); me.great.sound('Earth9', 90, 85, at); me.great.sound('Blow8', 80, 60, at); me.great.shake(at, 0.4 + 0.2 * r, 40); me.loose(s); s.hold = null; me.fade(s, 0.3);
    },
    release(me, s) {
      s.goes = true;
      if (me.combat.fracture?.defer(() => { if (!s.gone) POWERS.mind.release(me, s); })) return;
      const h = s.hold; s.free = false; grip(h, false);
      if (!h || !lives(h)) return;
      const p = where(h).clone(), a = me.aim(60), to = a.p.clone().sub(p); if (to.lengthSq() < 9) to.copy(a.d);
      s.thrown = s.c.speed * (h.r > 2 ? 0.85 : 1); to.normalize().multiplyScalar(s.thrown).y += h.own ? 0 : 1.2; s.was = null; s.speed = s.thrown;
      if (h.e) { me.hurt(s, h.e, s.c.share * 0.6, p); me.loose(s); h.e.lift = Math.max(h.e.lift || 0, 1); me.great.fling(h.e, p.clone().sub(to.clone().normalize()), 1, 0.9); } else POWERS.mind.pull(me, h, to, 0);
      me.great.sound('Wind7', 95, 80, s); G.input.haptic?.('right', 0.9, 90);
    },
  },

  // those that fell get up again, and are on one's own side - from then on, wherever one goes
  arise: {
    form: 'army',
    lying(me) { const c = cheatOf('arise'), pc = G.map.playerChar; return me.fallen.filter(f => Math.hypot(f.fx - pc.fx, f.fy - pc.fy) * T < c.range && me.time - f.at < c.keep); },
    // (only new ones are paid for: to send the army away or call it back is a word)
    settled: me => army().list.length > 0 && !POWERS.arise.lying(me).length,
    begin(me, s) {
      const c = s.c, a = army(), near = POWERS.arise.lying(me), where = new Map(), live = me.live.find(o => o.id === 'arise' && o !== s && !o.gone && !o.spent);
      if (!near.length && live && a.list.length) { a.out = false; for (const q of live.list) me.great.dust(q.worldPos(), 2, 0.8, 0x1c1030); me.fade(live, 0.6); me.over(s); if (me.act === s) me.act = null; me.cool = Math.max(me.cool, c.wait); me.great.sound('Darkness1', 80, 60, me.head()); return; }
      me.fallen = me.fallen.filter(f => !near.includes(f));
      for (const f of near) { a.list.push(f.who); where.set(f.who, f); }
      // (no one lies here, and no one ever did: one's own shadow)
      if (!a.list.length) { const own = { id: 0, h: 1.9, r: 0.35, boss: false, power: 0.8 }; a.list.push(own); where.set(own, ahead(me, G.map.playerChar)); }
      // (the strongest of them stay)
      a.list.sort((x, y) => y.power - x.power); a.list.length = Math.min(a.list.length, c.most); a.out = true;
      musters(me, a.list, s, where);
      for (const q of s.list) if (q.t === 0) { const p = q.worldPos(); me.combat.breach?.clods?.(p, 0.7, 3, null); me.great.dust(p, 2, 1, 0x1c1030); }
      me.flash([70, 20, 140], 110, 16); me.great.sound('Darkness3', 95, 55, s); me.great.sound('Bell2', 70, 45, s); me.great.shake(s, 0.5);
    },
    step(me, s, dt) {
      if (!s.list) return;
      const pc = G.map.playerChar, foes = me.combat.enemies.filter(fights);
      if (s.spent === true || !(dt > 0)) return;
      if ((s.hushed = scene())) return;
      if (s.t < 2) me.tint(-10, -16, 6, 20, clamp01(1 - (s.t - 0.6) / 1.4));
      POWERS.arise.ranks(s, pc);
      for (const q of s.list) q.step(dt, foes, pc);
      // (they do not stand in one another, nor before the caster's eyes)
      for (const q of s.list) { const dx = q.fx - pc.fx, dy = q.fy - pc.fy, d = Math.hypot(dx, dy); if (d < 0.9 + q.r / T && q.t > 0.5) { const w = d > 0.05 ? Math.atan2(dy, dx) : q.bob; [q.fx, q.fy] = resolveCircle(q.fx + Math.cos(w) * 2 * dt, q.fy + Math.sin(w) * 2 * dt, 0.3); } }
      for (const a of s.list) for (const b of s.list) { const dx = a.fx - b.fx, dy = a.fy - b.fy, d = Math.hypot(dx, dy), least = 1.3 * (a.r + b.r) / T; if (a !== b && d < least) { const w = d > 0.01 ? Math.atan2(dy, dx) : a.bob; [a.fx, a.fy] = resolveCircle(a.fx + Math.cos(w) * dt, a.fy + Math.sin(w) * dt, 0.3); } }
    },
    // four abreast behind their caster, by the way last walked, so that they fill no one's view: the tall ones at the back
    ranks(s, pc) {
      const was = s.mark ||= { fx: pc.fx, fy: pc.fy }, dx = pc.fx - was.fx, dy = pc.fy - was.fy, l = Math.hypot(dx, dy);
      if (s.way === undefined) { s.way = { x: s.dx || 0, y: s.dx || s.dz ? s.dz || 0 : -1 }; s.list.slice().sort((a, b) => a.h - b.h).forEach((q, i) => { q.slot = i; }); }
      if (l > 0.8) { if (l < 6) s.way = { x: dx / l, y: dy / l }; s.mark = { fx: pc.fx, fy: pc.fy }; }
      s.heading = Math.atan2(s.way.x, s.way.y);
      for (const q of s.list) { const back = (2.4 + 1.9 * Math.floor(q.slot / 4) + 0.3 * q.h) / T, side = (q.slot % 4 - 1.5) * 1.8 / T; q.place = { fx: pc.fx - s.way.x * back - s.way.y * side, fy: pc.fy - s.way.y * back + s.way.x * side }; }
    },
    release(me, s) { s.goes = true; },
  },

  // Charge controls the strike and its footprint independently of the MP pool.
  punch: {
    form: 'blow',
    begin(me, s, a) { Object.assign(s, { go: 0, way: a.d.clone() }); toHand(me, s); me.great.sound('Wind1', 60, 50, s); },
    step(me, s, dt) {
      if (!s.held) { if (s.t > s.let + 2.4) me.fade(s, 0.3); return; }
      s.go = grown(s); toHand(me, s); s.way.copy(me.ray().d); me.tint(-30, -30, -30, 90, s.go);
      if (every(s, 'hum', 0.35)) me.great.sound('Earth4', 40 + 40 * s.go, 60 + 20 * s.go, s);
      if (every(s, 'grit', 0.12) && !me.combat.fracture?.active) { const h = me.head(); me.combat.breach?.clods?.(V(h.x, me.floor(h.x, h.z), h.z), 2.6, 1 + Math.round(2 * s.go), null); me.great.shake(s, 0.06 + 0.12 * s.go); }
    },
    release(me, s) {
      s.goes = true;
      if (me.combat.fracture?.defer(() => { if (!s.gone) POWERS.punch.release(me, s); })) return;
      const c = s.c, m = me.combat, h = me.head(), { d } = me.ray(), power = 0.4 + 0.6 * s.go, far = c.reach * (0.35 + 0.65 * power), flat = V(d.x, 0, d.z), level = flat.length(), n = Math.round(4 + 10 * power), type = spellType(c), base = footprint(type), hit = new Set();
      flat.divideScalar(level || 1); Object.assign(s, { goes: true, let: s.t, free: false, len: far, power, from: h.clone(), way: d.clone() }); me.put(s, h.clone().addScaledVector(d, 0.8));
      me.flash([255, 255, 255], 90 + 130 * power, 14); me.great.sound('Blow8', 100, 50, s); me.great.sound('Explosion2', 100, 45, s); me.great.sound('Wind5', 100, 60, s); me.great.shake(s, 0.8 + 0.7 * power, 90); G.input.haptic?.('right', 1, 300);
      if (d.y > -0.5) me.split = { x: flat.x, z: flat.z, k: 0.35 + 0.65 * power, t: 0, stay: 16 };
      // looking down: it goes into the ground where one stands
      if (d.y < -0.62) {
        const a = me.aim(12), at = at3(a.at); me.havoc(s, at, { wave: waveOf(c, power), kind: 'earth', burnt: false, cracks: 6 }); me.hurtAll(s, at, 5 + 9 * power, c.share * power, { fling: 0.5, toss: 1.6 }); me.throwOut(at, 9, 15); return;
      }
      for (let i = 1; i <= n; i++) {
        const x = far * (i / n) ** 1.15, wide = (1.6 + 0.2 * x) * (0.6 + 0.4 * power), p = h.clone().addScaledVector(d, x);
        if (!inside(p)) break;
        me.after(x / c.speed, () => {
          const y = me.floor(p.x, p.z), low = V(p.x, y, p.z), up = p.y - y, b = m.breach, r = wide / base;
          for (const { e } of me.great.foes(p, wide + 0.4)) { if (hit.has(e) || Math.abs(bodyHigh(e).y - p.y) > wide + 2) continue; hit.add(e); me.hurt(s, e, +(c.share * power).toFixed(3), h); me.great.fling(e, h, 1, 0.8 * power); me.great.toss(e, 1.4); }
          if (up < wide + 2) {
            me.fell(at3(low).addScaledVector(flat, -wide * 0.4), r * 1.15, false, 60, 0, type);
            if (b?.chaos?.on) b.chaos.blast(low, r, 7, type); else if (!me.works && b?.on) for (const q of [-0.5, 0.5]) b.level(V(p.x - flat.z * wide * q, y + 1, p.z + flat.x * wide * q), [y + 1], { x: flat.x, z: flat.z }, 5, Math.min(7, wide));
            if (b?.on && up < wide * 0.8 && i % 2) b.trenchesSoon([[low, { way: Math.atan2(flat.z, flat.x), half: Math.min(4.5, far / n * 1.15), r: Math.min(2, 0.5 + wide * 0.22), run: 0.05, fling: 7, much: 0.8 }]]);
          }
          me.works?.strike({ x: p.x, y: Math.max(p.y, y + 0.6), z: p.z }, r * 1.2, { x: flat.x * 4, y: 0.5, z: flat.z * 4 }, undefined, type);
          for (const o of me.great.pieces()) for (const q of o.all || []) if (q.v && q.p.distanceTo(p) < wide + 2) { q.v.addScaledVector(d, 9 * power); if ('asleep' in q) q.asleep = false; }
          for (const o of [b?.chunks, m.breakables?.chunks]) for (const q of o?.all || []) if (q.p.distanceTo(p) < wide + 1.5) { q.v.addScaledVector(d, 13 * power); q.v.y += 3; q.rest = false; q.low = 0; }
          G.scenery?.gust(low, wide * 2); if (i % 2) me.great.dust(low, 3, 1.5 + wide * 0.3); if (i % 3 === 0) me.great.sound('Earth9', 90, 60 + 3 * i, low);
        });
      }
      me.shock(s, V(h.x, 0, h.z), 5 + 9 * power, 0.8, 2.2);
    },
  },

  // nothing arrives: the nearer it comes the slower it goes, and then it goes back. The hands are free meanwhile
  infinity: {
    form: 'limit',
    off(me) { const s = me.limit; if (!s || s.gone || s.spent) return false; POWERS.infinity.opens(me, s); return true; },
    begin(me, s) { Object.assign(s, { caught: new Map(), list: [], k: 1, beat: 9, goes: true, mpTime: 0 }); me.limit = s; me.great.sound('Bell2', 70, 130, s); POWERS.infinity.step(me, s, 0); },
    step(me, s, dt = 0) {
      const c = s.c, m = me.combat, h = me.head(), mid = V(h.x, h.y - 0.3, h.z); me.put(s, mid); s.beat += dt;
      if (s.spent || m.fracture?.active) return;
      if (!s.handed && s.t > 0.05) { s.handed = true; if (m.ready?.cheat === c) m.cancelReady(); }
      s.mpTime += dt; while (s.mpTime > 1) { s.mpTime -= 1; if (!levy(c, c.upkeep)) { POWERS.infinity.opens(me, s); return; } }
      G.player.invuln = Math.max(G.player.invuln || 0, 0.16); me.tint(-10, -4, 14, 24, clamp01(s.t * 3));
      s.list.length = 0;
      for (const p of m.projectiles) {
        const x = p.mesh?.position;
        if (p.owner !== 'enemy' || !(p.life > 0) || p.limp || !x) continue;
        const d = x.distanceTo(mid); let was = s.caught.get(p);
        if (!was) {
          if (d > c.reach + (p.vel?.length() || 0) * dt || s.caught.size >= 60) continue;
          s.caught.set(p, was = { at: s.t, vel: p.vel.clone(), speed: p.speed, homing: p.homing, steer: p.steer, accel: p.accel, gravity: p.gravity }); s.beat = 0;
          Object.assign(p, { homing: 0, steer: 0, accel: 0, gravity: 0 }); me.great.sound('Bell1', 45, 60, x);
        }
        // (nothing is left of its way after a while: it drops, and hurts no one any more)
        if (s.t - was.at > c.keep) { s.caught.delete(p); POWERS.infinity.drops(p); me.great.sound('Bell1', 25, 50, x); continue; }
        // (half as fast at half the way, and never there)
        const k = clamp01((d - c.stop) / (c.reach - c.stop)), to = was.vel.dot(V(mid.x - x.x, mid.y - x.y, mid.z - x.z)) > 0;
        p.vel.copy(was.vel).multiplyScalar(to ? k * k * 0.5 : 0); p.speed = p.vel.length();
        // (one who walks on pushes it before them: it is never nearer than that)
        if (d < c.stop * 0.96) { const away = x.clone().sub(mid); if (away.lengthSq() < 1e-4) away.copy(was.vel).negate(); x.copy(mid).add(away.setLength(c.stop)); } p.life += dt; s.list.push({ x: x.x, y: x.y, z: x.z, at: 0, tone: 0.5, k: 1 - k });
      }
      // what is thrown about or falls hangs in the air as well; those on foot come no nearer
      for (const o of [...homes(me).flatMap(q => q.all), ...(m.breakables?.adrift || [])]) {
        const d = o.p.distanceTo(mid) - sizeOf(o) * 0.8;
        if (d > c.reach * 0.8 || o.sink || o.held || !(o.v.lengthSq() > 0.5) && !(o.p.y > me.floor(o.p.x, o.p.z) + sizeOf(o) + 0.3)) continue;
        o.v.multiplyScalar(Math.max(0, 1 - 9 * dt)); o.v.y += 9.8 * dt * clamp01(1.3 - d / c.reach); (s.hung ||= new Set()).add(o); if ('t' in o) o.free = 0;
      }
      // (each step of a foe's towards one is shorter than the one before, and the last is none. They are not pushed away)
      const close = new Map();
      if (dt > 0) for (const { e } of me.great.foes(mid, c.reach)) {
        if (!fights(e) || me.great.heavy(e)) continue;
        const f = me.great.feet(e), dx = f.x - mid.x, dz = f.z - mid.z, d = Math.hypot(dx, dz), was = s.close?.get(e);
        if (was !== undefined && d < was && d > 0.05) { const k = clamp01((was - c.stop) / (c.reach - c.stop)), to = was - (was - d) * k * k; me.great.shift(e, e.fx + dx / d * (to - d) / T, e.fy + dz / d * (to - d) / T); }
        const g = me.great.feet(e); close.set(e, Math.hypot(g.x - mid.x, g.z - mid.z));
      }
      if (dt > 0) s.close = close;
      if (every(s, 'hum', 1.3)) me.great.sound('Saint1', 35, 60, s);
    },
    // out of the air, like any stone: it strikes nobody on its way down (combat.js projectileStep)
    drops(p) { Object.assign(p, { limp: true, homing: 0, steer: 0, accel: 0, track: null, target: null, dest: null, gravity: 9.8, landAt: 0, aoe: 0, life: 3 }); p.vel.set(0, 0, 0); p.speed = 0; },
    // it ends: what hung there falls. Nothing flies back, for nothing was ever struck
    opens(me, s) {
      if (me.limit === s) me.limit = null;
      let n = 0; for (const p of s.caught.keys()) if (p.life > 0) { n++; POWERS.infinity.drops(p); }
      s.caught.clear(); s.list.length = 0;
      for (const o of s.hung || []) { if ('asleep' in o) o.asleep = false; if ('rest' in o) { o.rest = false; o.low = 0; } }
      if (n || s.hung?.size) me.great.sound('Bell1', 50, 50, s);
      me.fade(s, 0.45);
    },
    release(me, s) { s.goes = true; },
    end(me, s) { if (me.limit === s) me.limit = null; },
  },

  // a knife thrown, and then one is where it is
  mark: {
    form: 'kunai',
    begin(me, s, a) {
      const k = POWERS.mark.looked(me);
      if (k) { POWERS.mark.jump(me, s, k); return; }
      toHand(me, s); s.way = a.p.clone().sub(at3(s)); if (s.way.lengthSq() < 1) s.way.copy(a.d); s.way.normalize();
      Object.assign(s, { v: s.way.clone().multiplyScalar(s.c.speed), goes: true, free: false, stays: true, flew: 0, set: false });
      me.knives.push(s); if (me.knives.length > s.c.most) me.fade(me.knives.shift(), 0.4);
      me.great.sound('Wind7', 75, 150, s); G.input.haptic?.('right', 0.4, 40);
    },
    // the mark one looks at, in flight or not: the one nearest to the line of sight, and none that one stands at
    looked(me) {
      const { o, d } = me.ray(), h = me.head(); let best = null, least = Infinity;
      for (const k of me.knives) {
        if (k.gone || k.spent || Math.hypot(k.x - h.x, k.z - h.z) < 1.6) continue;
        const w = V(k.x - o.x, k.y - o.y, k.z - o.z), l = w.length(), off = w.angleTo(d); if (off < Math.max(0.085, Math.atan(0.6 / l)) && off < least) { least = off; best = k; }
      }
      return best;
    },
    step(me, s, dt) {
      if (s.jump) return;
      // (with the spell in hand every mark is seen, through walls too, and the one a press would go to most of all)
      s.shown = me.combat.ready?.cheat === s.c; const was = s.aimed; s.aimed = s.shown && POWERS.mark.looked(me) === s; s.look = me.head().sub(at3(s)); s.off = s.look.length();
      if (s.aimed && !was) { G.input.haptic?.('right', 0.25, 25); me.great.sound('Bell1', 30, 150, s); }
      if (s.set) {
        if (s.e) { if (s.e.alive && !s.e.hidden) me.put(s, bodyHigh(s.e)); else { s.e = null; s.y = me.floor(s.x, s.z) + 0.2; } }
        if (every(s, 'spark', 3)) me.great.sound('Thunder1', 12, 160, s);
        return;
      }
      let e = null, what = null;
      if (!fly(me, s, dt, p => (e = me.body(p, 0.12)) || (what = me.solid(p) || (me.tall(p) ? 'tall' : null))) && s.t < 2.2) return;
      if (!e && !what || what === 'out') { me.put(s, at3(s).addScaledVector(s.v, -dt)); if (s.t >= 2.2) s.y = me.floor(s.x, s.z) + 0.2; }
      Object.assign(s, { set: true, e, life: Infinity }); if (e) me.hurt(s, e, s.c.share * 0.3, s); else at3(s).addScaledVector(s.way, -0.12);
      me.great.sound('Sword4', 60, 140, s); me.combat.spawnGlow?.(at3(s), { color: 0xffe070, size: 0.8, life: 0.25, grow: 1.6 });
    },
    // the cell nearest to it that one could walk to from here: nothing shut, nothing of the story's stepped over
    reach(me, to) {
      const m = G.map, pc = m.playerChar, x0 = Math.round(pc.fx), y0 = Math.round(pc.fy), gx = m.nearX?.(to.x / T - 0.5, x0) ?? to.x / T - 0.5, gy = m.nearY?.(to.z / T - 0.5, y0) ?? to.z / T - 0.5;
      const busy = new Set((m.eventList || []).filter(e => !e.erased && e.page && (e.list?.length > 1 || !e.through)).map(e => `${e.x},${e.y}`)), seen = new Set([`${x0},${y0}`]), line = [[x0, y0]];
      let best = { x: x0, y: y0 }, least = Math.hypot(gx - x0, gy - y0);
      for (let i = 0; i < line.length && i < 6000; i++) {
        const [x, y] = line[i], d = Math.hypot(gx - x, gy - y);
        if (d < least && !me.built(x, y)) { least = d; best = { x, y }; if (d < 0.6) break; }
        for (const [a, b, way] of [[0, 1, 2], [-1, 0, 4], [1, 0, 6], [0, -1, 8]]) {
          const k = `${x + a},${y + b}`; if (seen.has(k) || Math.abs(x + a - x0) > 48 || Math.abs(y + b - y0) > 48 || !m.validW(x + a, y + b) || busy.has(`${m.wrapX(x + a)},${m.wrapY(y + b)}`) || !m.playerEdgePassable(x, y, way)) continue;
          seen.add(k); line.push([x + a, y + b]);
        }
      }
      return best;
    },
    jump(me, s, k) {
      Object.assign(s, { jump: true, goes: true });
      if (me.combat.fracture?.defer(() => { if (!s.gone && !k.gone) POWERS.mark.jump(me, s, k); else me.fade(s, 0.1); })) return;
      const h = me.head(), from = V(h.x, me.floor(h.x, h.z), h.z), pl = G.player;
      Object.assign(s, { jump: true, goes: true, free: false, set: true }); // (the mark stays where it is: one can come back to it)
      if (pl.canMove()) { const b = POWERS.mark.reach(me, k); pl.teleportTo(b.x, b.y); if (pl.air) pl.air = null; }
      const p = me.head(), at = V(p.x, me.floor(p.x, p.z), p.z); pl.invuln = Math.max(pl.invuln || 0, 0.5); me.put(s, at); s.from = from; s.life = 0.6; s.way = V(0, -1, 0);
      me.add('streak', s.c, at, { from: at3(from, 1), to: at3(at, 1), wide: 0.14, life: 0.35, bend: V(R(), 0.6, R()) });
      me.flash([255, 240, 170], 110, 7); me.great.sound('Flash1', 90, 130, at); me.great.sound('Thunder4', 80, 150, at);
      me.hurtAll(s, at, 2.4, s.c.share, { fling: 0.2, toss: 0.6 }); me.combat.breakables?.blast(at, 1.6, 3, undefined, spellType(s.c)); me.combat.breach?.stain?.(at3(at, 1), 1.6, 'thunder'); me.shock(s, at, 4, 0.5, 1.2);
      for (let i = 0; i < 3; i++) { const a = i * 2.094 + s.seed; me.after(0.04 * i, () => me.add('stroke', s.c, V(at.x + Math.cos(a) * 1.6, at.y, at.z + Math.sin(a) * 1.6), { high: 7, k: 0.5, life: 0.3 })); }
    },
    release(me, s) { s.goes = true; },
    end(me, s) { me.knives = me.knives.filter(k => k !== s); },
  },

  // death is asked to wait a few seconds back
  return: {
    form: 'oath',
    begin(me, s) {
      const h = me.head(); me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); Object.assign(s, { goes: true, life: 1.7, go: 0 });
      me.oath = { c: s.c, next: 0, past: [] }; me.great.sound('Darkness2', 80, 60, s); me.great.sound('Bell3', 60, 60, s); me.flash([40, 0, 60], 120, 20);
    },
    step(me, s) { if (s.back) { me.tint(-60, -70, -40, 200, clamp01(1.4 - s.t)); G.player.invuln = Math.max(G.player.invuln || 0, 0.2); } else s.go = clamp01(s.t / 1.2); },
    release(me, s) { s.goes = true; },
  },

  // none of them sees what is there
  illusion: {
    form: 'mirage',
    begin(me, s) {
      const h = me.head(); if (me.mirage && !me.mirage.gone) me.fade(me.mirage, 0.2);
      me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); Object.assign(s, { goes: true, free: false, life: s.c.life, fooled: new Map(), seen: new Map(), list: [], ghost: null, eye: h.clone() }); me.mirage = s;
      POWERS.illusion.fool(me, s); me.flash([210, 230, 255], 130, 10); me.great.sound('Crash', 85, 130, s); me.great.sound('Saint2', 60, 70, s);
    },
    fool(me, s) { for (const { e } of me.great.foes(me.head(), s.c.reach)) if (fights(e) && e.battle && !e.stationary && !s.fooled.has(e)) { s.fooled.set(e, { to: null, till: 0 }); me.combat.spawnGlow?.(bodyHigh(e), { color: 0xc8b0ff, size: 1, life: 0.4, grow: 1.5 }); } },
    step(me, s, dt) {
      const h = me.head(), pc = G.map.playerChar; s.eye.copy(h); me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); me.tint(-6, -14, 10, 26, clamp01((s.life - s.t) * 1.5));
      if (every(s, 'fool2', 0.5)) POWERS.illusion.fool(me, s);
      if (s.ghost) { s.ghost.t += dt; if (s.ghost.broke && s.ghost.t - s.ghost.broke > 0.9) s.ghost = null; }
      // (somewhere about, where one could stand)
      if (!s.ghost && every(s, 'again', 0.4)) for (let i = 0; i < 8; i++) { const a = Math.random() * 6.283, x = pc.fx + Math.cos(a) * 2.8, y = pc.fy + Math.sin(a) * 2.8; if (G.map.walkable(G.map.wrapX(Math.round(x)), G.map.wrapY(Math.round(y))) && lineOfSight(pc.fx, pc.fy, x, y)) { s.ghost = new Ghost(me, { x, y }); break; } }
      s.list = s.ghost ? [s.ghost] : [];
      for (const e of [...s.fooled.keys()]) if (!e.alive) s.fooled.delete(e); else if (every(s, 'glint', 0.35)) me.combat.spawnGlow?.(bodyHigh(e).add(V(R(), 0.8, R())), { color: 0xd8c8ff, size: 0.35, life: 0.5, grow: 0.6 });
    },
    release(me, s) { s.goes = true; },
    end(me, s) { if (me.mirage === s) me.mirage = null; for (const e of s.fooled?.keys() || []) { e.tgt = null; e.tgtUntil = 0; } if (s.t >= s.life - 0.1) me.great.sound('Crash', 60, 110, s); },
  },
};
