// The cheat magic (game/skill-library.js: the book of it and its numbers, world/cheat-view.js: how it looks): spells for playing with
// the world that BLACK SOULS II does not have. Taken in hand from Skills, the spell book or
// a quick slot. Readying is free, casting costs MP. In the story too, but never in co-op or on a stage play's stage.
// Damage uses the caster's stats and the game's own combat rules. Bosses resist forced movement. Walls go by the
// rules of breach.js, what stands by those of breakables.js, and one only comes down where one could have walked to.
import * as THREE from 'three';
import { alongRay, spellContact } from './field-enemies.js';
import { G } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { tr } from '../ui/i18n.js';
import { CHEATS, blowOf, canPay, chargedShare, cheatOf, cheatSkill, enemyBlow, recoveryOf, registerEffects, spellType, spend, waveOf } from '../game/skill-library.js';
import { between, doomAt, furrow, sheetOf, slash, smooth, winding } from '../world/cheat-forms.js';
import { clamp01, inPlane } from '../world/great-forms.js';
import { lineOfSight } from '../world/collision.js';
import { CheatView, KINDS } from '../world/cheat-view.js';
import { areaProfile } from '../world/area-profiles.js';
import { RewindScene } from '../world/rewind-scene.js';
import { RewindMotion } from '../world/rewind-motion.js';
import { POND } from '../world/debris.js';
import { scarOf } from '../world/scars.js';
import { DEEDS as GREAT } from './great-spells.js';
import { blastArrival, blastPlan, blastRadii, destructionOf, footprint, LIMITS } from '../game/destruction-library.js';
import { cheatPrice } from './cheat-cost.js';
import { R, V, at3, every, fly, grown, meet, shoot, toHand } from './cheat-tools.js';
import { POWERS, forget, lure, returns, stand, watch } from './power-magic.js';
import { WONDERS } from './wonder-magic.js';
import { LEGENDS, meets } from './legend-magic.js';
import { LAWS, again, repeats } from './law-magic.js';

const MOST = 56, SLOW = 0.02, SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const WARM = { view: null };

export class CheatMagic {
  constructor(combat, { view = root => new CheatView(root) } = {}) {
    this.combat = combat; this.makeView = view; this.view = null; this.last = null; this.told = '';
    this.rest();
  }
  rest() { this.live = []; this.soon = []; this.falls = []; this.time = 0; this.slowedBy = 0; this.act = null; this.cool = 0; this.asked = 0; this.flow = 1; this.still = null; this.brush = null; this.slow = 0; this.shade = null; this.tone = null; this.shots = 0; this.shotAt = -9;
    this.fallen = []; this.counted = new WeakSet(); this.knives = []; this.oath = null; this.mirage = null; this.split = null; this.trance = null; this.armed = []; this.echo = null; this.limit = null; this.looping = false;
    this.motion = new RewindMotion(); this.sceneMotion = new RewindScene(); this.sampleIn = this.samplePhase = this.sampleGroups = 0;
    this.castClock = 0; this.readyAt = new Map(); this.downTill = this.slump = 0; }
  // the powers' part in what others do (power-magic.js): whom an enemy goes for, who else a blow can land on, whether one falls
  lure(e) { return lure(this, e); }
  stand() { return stand(this); }
  returns() { return returns(this); }
  // an enemy's blow is about to land: true, it does not (legend-magic.js)
  meets(e, how) { return meets(this, e, how); }
  // a move of the player's just made, that a time loop makes again (law-magic.js): deed(k), k of its strength
  loops(deed, how) { return again(this, deed, how); }
  get on() { return !G.coop?.active && !G.coop?.phantom && !!G.map?.grid && !G.map.transferring && !G.terrain?.set; }
  get great() { return this.combat.great; }
  get works() { return G.sandbox?.works || null; }
  // the world stands (all but still) while time is stopped or lines are being drawn
  get stopped() { return this.flow < 0.1; }

  // ---- in the hand -----------------------------------------------------------------------------------------
  // all of one's strength is gone: one lies there and can do nothing (combat.js restrainCheck; player.js lowers the eyes by `slump`)
  get down() { return this.castClock < this.downTill; }
  cooling(c) { return Math.max(0, (this.readyAt.get(c.id) || 0) - this.castClock); }
  take(id) {
    const c = cheatOf(id), m = this.combat;
    if (!c) return false;
    if (!this.on || m.playerDead || m.spectating) { G.ui?.toast?.(tr(G.coop?.active ? '협동 플레이에서는 쓸 수 없습니다' : '여기서는 쓸 수 없습니다')); G.audio?.playSystemSe(3); return false; }
    if (m.ready?.cheat === c) return true;
    if (this.act) this.drop(this.act);
    if (!m.readyUsable(cheatSkill(id), 'cheat')) return false;
    m.ready.cheat = c; this.last = id; this.cool = Math.max(0.12, this.cooling(c)); this.asked = 0; this.dry = false;
    return true;
  }
  pick(turn) { const i = CHEATS.findIndex(c => c.id === this.last); return this.take(CHEATS[(i + turn + CHEATS.length) % CHEATS.length].id); }
  say(c) {
    const price = c ? cheatPrice(c) : null;
    const text = c ? [tr(c.name), price.label, tr(c.how), G.vr ? '' : tr('휠: 다음 마법'), G.vr ? '' : 'Q ✕'].filter(Boolean).join(' · ') : '';
    if (text !== this.told || price?.mp !== this.toldMP || price?.enough !== this.toldEnough) {
      this.told = text; this.toldMP = price?.mp; this.toldEnough = price?.enough;
      G.ui?.setHint?.(text || null, c, price);
    }
  }
  // each frame it is in the hand (combat.js updateReady)
  hold(r, dt) {
    const c = r.cheat, m = this.combat, input = G.input, pressed = G.vr ? input.xrPressed('right', 0) : input.attackPressed(), held = G.vr ? input.xrHeld('right', 0) : input.mouseHeld(0);
    if (!this.on) { m.cancelReady(); return; }
    const a = this.aim(c.range || 40);
    r.marker.setVisible(!this.act && c.aims !== false);
    r.marker.setPose(a.at.x, a.at.y, a.at.z, 0);
    r.fx.visible = !this.act;
    if (this.act) {
      const s = this.act, D = DEEDS[s.id];
      if (D.hand) D.hand(this, s, { pressed, held, a, dt }); else if (!held) this.release(s);
      return;
    }
    // (pressed a moment too soon is still asked for)
    if (!held || pressed) this.dry = false;
    if (this.dry) return;
    this.asked = pressed ? 0.25 : Math.max(0, this.asked - dt);
    if (this.cool > 0 || m.staggered?.() || !(this.asked > 0 || held && c.every)) return;
    this.asked = 0;
    this.begin(c, a);
  }
  // One payment per cast, never per target, projectile impact or burn.
  pay(c, { check = false, sustain = false } = {}) {
    const { actor, mp, upkeep } = cheatPrice(c), due = sustain ? upkeep : mp;
    if (!canPay(actor, { mp: due })) {
      this.dry = true;
      G.ui?.toast?.(tr('MP가 부족합니다'));
      G.audio?.playSystemSe?.(3);
      return false;
    }
    if (!check && due) spend(actor, { mp: due });
    return true;
  }
  // Use unscaled play time, even when Time Stop is running with the book
  // put away. A second press to rewind must not reset the payment clock.
  sustain(dt) {
    const clock = this.still || this.act;
    const c = this.still ? cheatOf('time') : this.act?.c;
    if (!c?.upkeep) return;
    clock.mpTime = (clock.mpTime || 0) + dt;
    while (clock.mpTime > 1 + 1e-8) {
      clock.mpTime -= 1;
      if (this.pay(c, { sustain: true })) continue;
      if (this.still) {
        if (this.act) this.drop(this.act);
        this.letGo();
      } else this.release(this.act);
      break;
    }
  }
  begin(c, a) {
    const m = this.combat;
    if (!c || cheatOf(c.id) !== c || !this.on || m.playerDead || m.spectating || this.cooling(c) > 1e-8) return null;
    // off: called for again it only ends. settled: it takes its own price, and only for what it goes on to do
    const D = DEEDS[c.id], settled = !!D.settled?.(this);
    if (D.off?.(this)) { this.cool = Math.max(this.cool, recoveryOf(c)); return null; }
    a ||= this.aim(c.range || 40);
    if (m.fracture?.active) {
      // Check both resources before committing either. A drawn Cleave or
      // sustained channel is one cast. Time Stop cannot nest inside another.
      if (c.stopsTime || !m.playerActionReady(true) || !settled && !this.pay(c, { check: true })) {
        this.dry = true;
        return null;
      }
      if (!m.beginPlayerAction(true, { recovery: recoveryOf(c) })) return null;
    }
    if (!settled && !this.pay(c, { check: c.payOnFull })) return null;
    if (this.still && !c.stopsTime) this.letGo();
    const s = this.add(D.form, c, a.at, { id: c.id, life: Infinity, held: true, free: true, settled, dx: a.fx, dz: a.fz });
    this.act = s;
    D.begin?.(this, s, a);
    if (c.way === 'tap' && this.act === s) this.release(s);
    return s;
  }
  release(s) {
    if (this.act === s) this.act = null;
    s.held = false; this.cool = Math.max(this.cool, recoveryOf(s.c));
    this.readyAt.set(s.id, this.castClock + this.cool);
    const a = this.aim(s.c.range || 40);
    if (this.echo) repeats(this, s, a, DEEDS);
    DEEDS[s.id].release?.(this, s, a);
    if (s.life === Infinity && !s.goes) this.fade(s);
  }
  // put away before it was done
  drop(s) { if (this.act === s) this.act = null; s.held = false; DEEDS[s.id].drop?.(this, s); if (!s.gone && !(s.stays && s.goes)) this.fade(s, 0.25); }
  fade(s, k = 0.35) { s.spent = true; s.life = Math.min(s.life, s.t + k); }
  over(s) { if (!s || s.gone) return; s.gone = true; this.loose(s); DEEDS[s.id]?.end?.(s.by || this, s); }
  add(form, c, at, more = {}) {
    const s = { form, c, destruction: destructionOf(c), t: 0, k: 1, r: 0.1, x: at.x, y: at.y || 0, z: at.z, life: 1, ca: new THREE.Color(c.a), cb: new THREE.Color(c.b), arms: 5, turn: Math.random() < 0.5 ? -1 : 1, roll: 0, lead: 0, seed: Math.random() * 9, emblem: 0, obj: blowOf(c, c.share), ...more };
    if (this.live.length >= MOST) this.over(this.live.find(o => !o.id) || this.live[0]);
    this.live.push(s);
    return s;
  }
  // Travel, world impacts and non-free effects advance together. Only the
  // deliberate slow-motion windups run on the player's unslowed clock.
  get worldTime() { return this.time - this.slowedBy; }
  cue(wait, fn) { this.soon.push({ at: this.time + wait, fn, cue: true }); }
  after(wait, fn) {
    if (wait > 0) this.soon.push({ at: this.worldTime + wait, fn });
    else if (!this.combat.fracture?.defer(fn)) fn();
  }

  // ---- where -----------------------------------------------------------------------------------------------
  head() { return G.player.headWorld(V()); }
  floor(x, z) { return G.floorAt(x / T - 0.5, z / T - 0.5); }
  // from the eye the way one looks - or from the hand the way it points
  ray() {
    const right = G.vr ? G.input.controllers.right : null, o = V(), d = V(0, 0, -1);
    if (right) { right.ray.updateWorldMatrix(true, false); o.setFromMatrixPosition(right.ray.matrixWorld); d.transformDirection(right.ray.matrixWorld); }
    else { G.three.camera.getWorldPosition(o); d.applyQuaternion(G.three.camera.getWorldQuaternion(new THREE.Quaternion())); }
    return { o, d };
  }
  // what is at a place: 'out' of the map, the 'floor', a 'wall', a 'stone' of a building - or nothing
  solid(p) {
    const x = p.x / T - 0.5, y = p.z / T - 0.5, cx = Math.round(x), cy = Math.round(y), w = this.works;
    if (!G.map.validW(cx, cy)) return 'out';
    if (p.y <= G.floorAt(x, y)) return 'floor';
    if (!w?.has(cx, cy) && p.y < (G.solidTopAt?.(cx, cy) ?? -Infinity) * T) return 'wall';
    return w?.stops(p) ? 'stone' : null;
  }
  body(p, r = 0.25, targets = this.combat.allTargets()) {
    for (const e of targets) {
      const w = e.worldPos(V()), up = e.hover || 0;
      if (e.alive && !e.hidden && Math.hypot(p.x - w.x, p.z - w.z) < (e.hr || 0) * T + r && p.y > w.y + up - r && p.y < w.y + up + e.h + r) return e;
    }
    return null;
  }
  // a tree or the like that stands there
  tall(p) {
    const b = this.combat.breakables, fx = p.x / T - 0.5, fy = p.z / T - 0.5;
    if (!b?.on) return null;
    return [...b.near(fx, fy, 1)].find(o => o.tall && b.cylinders(o, fx, fy).some(c => Math.hypot(p.x - c.x, p.z - c.z) < Math.min(c.r, 0.5) && p.y > c.y && p.y < c.y + c.h)) || null;
  }
  // along the way one looks: { o, d, p (where it ends), at (the floor there), e, what, fx, fz (the way, level) }
  aim(range = 40) {
    const { o, d } = this.ray(), p = o.clone(), l = Math.hypot(d.x, d.z) || 1e-3, at = V();
    let e = null, what = null, t = 0.3;
    const targets = alongRay(this.combat.allTargets(), o, d, range, T, 0.3);
    for (; t <= range; t += 0.25) {
      p.copy(o).addScaledVector(d, t);
      if ((e = this.body(p, 0.3, targets)) || (what = this.solid(p))) break;
    }
    if (what === 'wall' || what === 'out' || what === 'stone') p.addScaledVector(d, -0.35);
    at.copy(e ? e.worldPos(at) : p);
    // (seen over the edge of the map: the last ground before it)
    for (let i = 0; i < 80 && !G.map.validW(Math.round(at.x / T - 0.5), Math.round(at.z / T - 0.5)); i++) at.addScaledVector(d, -0.5);
    at.y = this.floor(at.x, at.z);
    return { o, d, p, at, e, what, fx: d.x / l, fz: d.z / l, far: t };
  }
  hand(out = V()) {
    const h = this.head(), { d } = this.ray(), l = Math.hypot(d.x, d.z) || 1;
    if (G.vr) { const right = G.input.controllers.right; if (right) return right.grip.getWorldPosition(out); }
    return out.set(h.x + d.x * 0.75 - d.z / l * 0.3, h.y + d.y * 0.75 - 0.27, h.z + d.z * 0.75 + d.x / l * 0.3);
  }
  put(s, p) { s.x = p.x; s.y = p.y; s.z = p.z; }
  // under the open sky, where there is room to go up
  open() { return areaProfile(G.map.map, { mapId: G.map.mapId, tileset: G.map.grid.tileset }).outdoor !== false; }

  // ---- what it does ------------------------------------------------------------------------------------------
  hurt(s, e, share, at, cuts = null) {
    if (!e?.alive || e.hidden || e.untargetable || e.offStage || e.puppet || !(share > 0)) return;
    // (part: one that only comes round again)
    this.combat.applyUsableToEnemy(e, enemyBlow(s.c, share * (s.part ?? 1), e), at3(at), { seen: true, canCounter: false, canReflect: false, knock: 0, cuts });
  }
  hurtAll(s, at, r, share, { fling = 0, toss = 0 } = {}) {
    if (r > 1.5) r = 1.5 + (r - 1.5) * footprint(spellType(s.c));
    const near = this.great.foes(at, r);
    for (const { e, d } of near) { this.hurt(s, e, share, at); if (fling) this.great.fling(e, at, d, fling); if (toss) this.great.toss(e, toss); }
    return near;
  }
  // held where it is, so that it does nothing of its own (great-spells.js clears it when the spell is over)
  // Damage can build up on a boss without ever assigning it to e.swept.
  catchForDamage(s, e) { return e.boss ? !!e.battle && e.alive : this.seize(s, e); }
  seize(s, e) { if (!e.alive || this.great.heavy(e) || e.swept && e.swept !== s || !spellContact(this.combat, e)) return false; e.swept = s; return true; }
  loose(s) { for (const e of this.combat.enemies || []) if (e.swept === s) e.swept = null; }
  // the ground dug, as wide as it is asked and the place allows (craters.js). deep: at least so deep, m; quiet: nothing flies about
  pit(at, r, kind = null, more = {}) {
    const b = this.combat.breach;
    // On wrapping ground the travelling shock already digs its own bowl.
    if (b?.on || b?.chaos?.on && (!more.shock || b.wet(at))) b.craterSoon(at3(at), r, kind, { great: true, ...more });
  }
  // A great blast, in the order it is seen: at its heart all is gone at once (dig: m), what stood there goes down into the hole; then
  // it runs outward - stones torn from walls (stone), trees thrown down (trees), a moment later the further they are.
  // fire: m of the cloud that climbs from it; tear: how it goes for what stands
  havoc(s, at, { dig = 3, stone = dig * 1.3, trees = dig * 2, kind = scarOf(s.c.style), burnt = kind === 'fire', deep = 0, fire = 0, quiet = false, cracks = 0, wave = null, level = false } = {}) {
    const m = this.combat, b = m.breach, w = this.works, y = this.floor(at.x, at.z), low = V(at.x, y, at.z);
    const { type, scale, front } = blastPlan(s.c, wave);
    if (front) {
      // sweep, digging, strike, fell and Chaos each apply their own scale.
      // Pass base metres there and final metres to the renderer and debris.
      dig = (level ? front.stone * 0.92 : front.core) / scale;
      if (stone > 0) stone = front.stone / scale;
      trees = front.outer / scale;
      this.shock(s, at, front.outer, wave[1], wave[2] * Math.sqrt(scale));
    }
    const core = dig * scale, reach = stone * scale, born = this.worldTime;
    if (kind) b?.stain?.(at3(low, 1.6), Math.max(3, reach), kind);
    if (dig > 1.2) m.breakables?.sweep?.(low, dig * 1.02, burnt, type); else m.breakables?.blast(low, dig, 5, undefined, type);
    w?.sink?.(low, dig * 0.9, !!front, type);
    // Plan against the exposed foundations once the inner wave has passed.
    const early = front && !quiet ? b?.impactDirt?.(low, core, kind) ?? 0 : 0;
    const delayed = front && stone > 0 && b?.chaos?.on && !b.chaos.loop && !w;
    const contact = delayed ? b.openGround?.(low, core, null, { great: true, shock: true, kind, deep: deep * (level ? 1 : scale), level }) : null;
    const splitAt = this.worldTime + 0.15;
    const excavate = () => {
      this.pit(low, dig, kind, { deep: level ? deep / scale : deep, level, quiet, type, scale, shock: !!front, early, contact });
      // A delayed overworld bowl must enter the queue before its radial cracks.
      if (cracks) this.crack(low, core, Math.round(cracks * scale), type, splitAt - this.worldTime);
    };
    if (!delayed) excavate();
    if (b?.on || b?.chaos?.on) {
      b.kind = kind; b.chunks?.blast(low, reach, 5);
      if (b.sheets?.size) b.crunch((x, z, q, k) => Math.hypot(x - at.x, z - at.z) < core + k * 0.5);
      // (the map's own walls, a side to a frame)
      if (b.chaos?.on) b.chaos.blast(low, stone, front ? 7 : 6, type, undefined, front && { ...front, life: wave[1], elapsed: () => this.worldTime - born, excavate: delayed ? excavate : null });
      else if (!w) [...SIDES, [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]].forEach(([x, z], i) => this.after(0.017 * i, () => b.level(at3(low, 1), i < 4 && stone > 6 ? [y + 0.9, y + 2.3] : [y + 1], { x, z }, 5, Math.min(12, stone))));
    }
    // (from low down: a building loses its foot on this side, and the rest of it comes over)
    if (w && stone > 0) for (let i = 1, steps = Math.min(8, Math.max(1, Math.ceil((reach - core * 0.8) / 1.6))); i <= steps; i++) {
      const q = dig * 0.8 + (stone - dig * 0.8) * i / steps;
      this.after(front ? blastArrival(q * scale, front.outer, wave[1]) : 0.05 * i, () => w.strike(V(at.x, y + Math.min(2.2, 0.25 * q * scale), at.z), q, null, undefined, type));
    }
    if (trees > dig) this.fell(low, trees, burnt, 32, wave?.[1], type);
    if (fire) this.add('cloud', s.c, low, { r: fire * scale, limit: front?.outer, life: 3.4 + 0.24 * fire, day: this.day(), hot: s.c.element === 3 || kind === 'fire' ? 1 : 0.4 });
    G.scenery?.gust(low, core * 2);
    this.topple(at, reach);
  }
  // what stands about a place goes over, away from it, as the wall of air comes to it (update: a few a frame)
  fell(at, r, burnt = false, speed = 32, life = 0, type = 2) {
    const b = this.combat.breakables;
    if (!b?.on) return;
    r *= footprint(type);
    b.mostLogs = 32;
    const hits = b.within(at, r), large = r >= 28 && hits.length > 12;
    const stride = Math.ceil(hits.length / 12), from = at3(at);
    for (let i = 0; i < hits.length; i++) {
      const { d, prop } = hits[i];
      // Spread a dozen whole trees across the wave. The rest shatter on contact.
      const splinters = large && !(prop.tree && i % stride === 0);
      this.falls.push({ at: this.worldTime + (life ? blastArrival(d, r, life) : d / speed), prop, from, power: d < r * 0.6 ? 6 : 3.4, burnt, type, splinters });
    }
    this.falls.sort((x, y) => x.at - y.at);
  }
  fallDue() {
    if (!this.falls.length || this.falls[0].at > this.worldTime) return;
    const end = performance.now() + 4;
    let n = 0;
    do {
      const o = this.falls[n++];
      this.combat.breakables?.strike(o.prop, o.power, o.from, null, o.type, undefined, o.splinters);
    } while (n < this.falls.length && this.falls[n].at <= this.worldTime && performance.now() < end);
    this.falls.splice(0, n);
  }
  // the ground splits, out from a hole's edge
  crack(at, r, n, type, wait = 0.15) {
    const turn = Math.random() * 6.283;
    const b = this.combat.breach;
    if (b?.on) this.after(wait, () => {
      const list = [];
      for (let i = 0; i < n; i++) {
        const a = turn + (i + 0.4 * R()) / n * 6.283, half = 2.2 + 2.4 * Math.random(), d = r * 1.15 + half;
        const p = V(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d);
        p.y = this.floor(p.x, p.z);
        if (!POND.at?.(p.x, p.z)) list.push([p, { type, way: a + 0.3 * R(), half, r: 0.4, bow: R(), run: 0.18, fling: 2, much: 0.6, split: true, wide: r >= 14 }]);
      }
      b.trenchesSoon(list);
    });
  }
  day() { return G.sandbox?.active ? (G.sandbox.sky?.time === 'night' ? 0.25 : 1) : this.open() ? 0.8 : 0.45; }
  // all that stands within r m of a place, by the rules of each. dig: and the ground; stone: how much of a building
  wreck(s, at, r, power, { dig = 0, stone = r * 0.6, kind = scarOf(s.c.style), high = 0.9 } = {}) {
    const m = this.combat, b = m.breach, w = this.works, y = this.floor(at.x, at.z), low = V(at.x, y, at.z), mid = V(at.x, Math.max(at.y ?? y, y + high), at.z);
    if (kind) b?.stain?.(mid, Math.min(4, r), kind);
    const { type } = s.destruction || destructionOf(s.c);
    m.breakables?.blast(low, r, power, undefined, type);
    if (dig > 0) this.pit(low, dig, kind, { type });
    if (b?.on || b?.chaos?.on) {
      b.kind = kind; b.chunks?.blast(low, r, power);
      if (b.sheets?.size) b.crunch((x, z, q, k) => Math.hypot(x - at.x, z - at.z) < r + k * 0.5);
      if (b.chaos?.on) b.chaos.blast(low, r, power, type);
      else if (power >= 2) for (const [x, z] of SIDES) b.level(mid, [mid.y], { x, z }, power, Math.min(r, 4.5));
    }
    if (stone > 0) w?.strike(mid, stone, null, undefined, type);
    G.scenery?.gust(low, r * 2);
    this.topple(at, r);
  }
  // fire, ice or thunder over the ground, as wide as asked
  spread(s, at, r) {
    r *= footprint(spellType(s.c));
    const g = this.combat.groundMagic, obj = blowOf(s.c, s.c.share);
    if (!g?.on || !s.c.element) return;
    g.burst(obj, at3(at), Math.min(r, 3.4));
    if (r > 3.6) for (let i = 0; i < 6; i++) this.after(0.06 * (i + 1), () => { const a = i * 1.047 + s.seed, p = V(at.x + Math.cos(a) * (r - 2), 0, at.z + Math.sin(a) * (r - 2)); p.y = this.floor(p.x, p.z); g.burst(obj, p, 2.4); });
  }
  kindle(s, at, r) {
    r *= footprint(spellType(s.c));
    const b = this.combat.breakables;
    if (!b?.on) return;
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5;
    for (const o of b.near(fx, fy, Math.min(8, Math.ceil(r / T)))) { const c = o.tall && b.cylinders(o, fx, fy)[0]; if (c && Math.hypot(c.x - at.x, c.z - at.z) < r) b.kindle(o, { user: G.state?.party?.leader(), e: null, obj: blowOf(s.c, s.c.share) }); }
  }
  // drawn to a place: what lies about, what stands there, the ground
  draw(mid, reach, force, dt, { swirl = 5, up = 0, tear = reach * 0.7, hold = 0, eat = 0 } = {}) {
    if (this.combat.fracture?.active) return;
    const m = this.combat;
    for (const b of this.great.pieces()) b.pull(mid, reach, force, dt, { swirl, up, eat });
    m.breach?.chunks?.pull(mid, reach, force, dt, { swirl, up, hold, eat });
    m.breach?.tug?.(mid, reach, force, dt, { swirl, eat });
    m.breakables?.pull?.(mid, reach, force, dt, { swirl, up, hold, eat, tear });
  }
  // stones thrown about from a place
  spew(at, n, speed) {
    const d = this.works?.debris || this.combat.breach?.debris || this.combat.breakables?.debris, c = new THREE.Color();
    for (let i = 0; i < n && d; i++) { const a = Math.random() * 6.283, v = speed * (0.35 + Math.random()); d.throwBlock(V(at.x + Math.cos(a) * 1.4, at.y, at.z + Math.sin(a) * 1.4), V(Math.cos(a) * v, 3.5 + speed * 0.75 * Math.random(), Math.sin(a) * v), 0.12 + 0.5 * Math.random() ** 2, c.setHex(i % 3 ? 0x5c5248 : 0x857868), 9, 'rock'); }
  }
  throwOut(mid, r, speed) { for (const b of [this.combat.breakables, this.combat.breach?.chunks]) b?.burst?.(at3(mid), r, speed); }
  // a stroke out of the sky: it seeks the highest thing there
  bolt(s, at, { k = 1, high = 24, r = s.c.reach || 1.7, share = 0, dig = 0.6 } = {}) {
    if (this.combat.fracture?.defer(() => this.bolt(s, at, { k, high, r, share, dig }))) return;
    const top = this.works?.peak(at.x, at.z, 2), p = V(at.x, this.floor(at.x, at.z), at.z), m = this.combat;
    this.add('stroke', s.c, top && top.y > p.y + 1.5 ? top : p, { k, high, life: 0.5 });
    if (top && top.y > p.y + 1.5) this.works.split(top, 0.4 * k);
    this.great.sound('Thunder4', 90, 90 + 30 * Math.random(), p);
    if (share) this.hurtAll(s, p, r, share);
    // Resolve the foot of the bolt with the flash and target hit.
    this.after(0, () => {
      const wood = this.near(p, 1.3);
      m.breach?.stain?.(at3(p, 1.4), 1.6 * k, 'thunder');
      m.breakables?.blast(p, 1.1 * k, 5, undefined, spellType(s.c)); if (dig) this.pit(p, dig * k, 'thunder', { type: spellType(s.c) }); m.groundMagic?.burst(blowOf(s.c, s.c.share), p, 1.6 * k); m.breach?.chunks?.blast(p, 1.5 * k, 3);
      if (wood) this.kindle(s, p, 2.6);
      m.spawnGlow?.(at3(p, 0.5), { color: 0xcfe0ff, size: 3 * k, life: 0.22, grow: 1.6 });
    });
    this.great.shake(p, 0.35 * k, 18);
  }
  near(at, r) { const b = this.combat.breakables; return !!b?.on && [...b.near(at.x / T - 0.5, at.z / T - 0.5, 2)].some(o => o.tall && b.cylinders(o, at.x / T - 0.5, at.z / T - 0.5).some(c => Math.hypot(c.x - at.x, c.z - at.z) < r)); }
  // a wall of air and dust, and all that is loose goes with it
  shock(s, at, r, life = 0.9, tall = 2.4, shockBorn = this.worldTime) {
    this.add('shock', s.c, V(at.x, this.floor(at.x, at.z), at.z), { r, life, tall, shockBorn });
    for (const b of this.great.pieces()) b.kick?.(at.x, this.floor(at.x, at.z), at.z, R() * 9, R() * 9);
    for (let d = 2.5; d < r; d += 3) this.after(blastArrival(d, r, life) - (this.worldTime - shockBorn), () => G.scenery?.gust(at3(at), d + 2));
  }
  blaze(s, at, k) { const g = this.add('blast', s.c, V(at.x, this.floor(at.x, at.z), at.z), { k: k * footprint(spellType(s.c)), life: 1 + 0.25 * k }); return g; }
  flash(rgb, a, frames) { G.screen?.startFlash?.({ red: rgb[0], green: rgb[1], blue: rgb[2], alpha: a }, frames); }

  // ---- blades of any length ----------------------------------------------------------------------------------
  // all a blade's flat way goes through (o: cheat-forms.js sheetOf). fast: m/s it runs out at; dug: and the ground
  sever(s, original, { share = s.c.share, fast = 140, dug = true, great = true, struck = null, things = true } = {}) {
    const m = this.combat, w = this.works, len = Math.min(original.to, 60 * footprint(1));
    const o = { ...original, to: len, stroke: Symbol('stroke') };
    const first = w?.reach(o) ?? null;
    if (first !== null) this.after(first / fast, () => { if (w.cleave(o, great) > 30) this.great.sound('Earth9', 85, 80, at3(o)); });
    for (const e of m.allTargets()) {
      const p = this.great.feet(e), d = (p.x - o.x) * o.d[0] + (p.z - o.z) * o.d[2], r = Math.max(0.35, (e.hr || 0) * T), foot = p.y + (e.hover || 0);
      if (struck?.has(e) || d < 0 || d > len) continue;
      const crosses = plane => {
        const reach = { ...plane, gap: r + 0.1, from: 0 };
        for (let y = foot + 0.1; y <= foot + e.h; y += 0.2) if (inPlane(reach, p.x, y, p.z)) return true;
        return false;
      };
      if (!crosses(o)) continue;
      struck?.add(e);
      // A lethal first line must still leave the other drawn cuts on the body.
      // Damage is resolved once per arriving stroke, never for the whole drawing.
      const cuts = s.c.id === 'cleave' || s.c.id === 'flash' ? (s.cuts?.length ? s.cuts.map(c => c.o).filter(crosses) : [o]) : null;
      this.after(d / fast, () => this.hurt(s, e, share, o, cuts));
    }
    // (what stands along it, in pieces of its way small enough to look through)
    if (things) for (let d = 5; d < len + 5; d += 10) {
      const half = o.fan ? o.fan * Math.min(d + 5, len) + 0.4 : o.half, n = Math.min(3, Math.ceil((half - 5.5) / 11));
      for (let i = -Math.max(0, n); i <= Math.max(0, n); i++) this.after((d - 5) / fast, () => {
        const q = { ...o, x: o.x + o.u[0] * i * 11, y: o.y + o.u[1] * i * 11, z: o.z + o.u[2] * i * 11, from: Math.max(o.from, d - 5), to: Math.min(d + 5, len), half: Math.min(5.7, Math.max(0.6, half - Math.abs(i) * 11 + 5.5)), fan: 0 };
        if (q.to > q.from) m.breakables?.bladeSoon(q, 6);
      });
    }
    // the ground, a wall of the map's, water
    const cut = dug && furrow(o, this.floor(o.x, o.z)), end = this.wall(o, len);
    if (cut) for (const d of [5, 12]) if (d <= len) this.after(d / fast, () => {
      const p = V(cut.x + cut.dx * d, 0, cut.z + cut.dz * d);
      if (!G.map.validW(Math.round(p.x / T - 0.5), Math.round(p.z / T - 0.5)) || end && Math.hypot(p.x - o.x, p.z - o.z) > end.far) return;
      p.y = this.floor(p.x, p.z);
      m.breach?.trenchesSoon?.([[p, { way: Math.atan2(cut.dz, cut.dx), half: 3.6, r: 0.5, run: 0.06, fling: 5 }]]);
    });
    const chaos = m.breach?.chaos;
    if (chaos?.on && s.c.id === 'cleave') {
      // The next line arrives in 70 ms, while new debris is still immune
      // to loose-piece hits. Finish the drawing on newly released stone.
      const next = s.cuts?.findIndex(c => c.o === original);
      if (next >= 0) o.follow = s.cuts.slice(next + 1).map(c => ({ ...c.o, to: Math.min(c.o.to, len) }));
      chaos.cleave(o, (distance, run) => this.after(distance / fast, run));
    }
    else if (end) this.after(end.far / fast, () => { const line = { turn: o.roll, thin: 0.13, r: 2.6 }; if (!m.breach?.hit?.(end.p, V(o.d[0], 0, o.d[2]), 4, undefined, null, line)) m.breach?.score?.(end.p, V(o.d[0], 0, o.d[2]), line); });
    for (let d = 3; d < len; d += 6) this.after(d / fast, () => G.scenery?.gust(V(o.x + o.d[0] * d, this.floor(o.x + o.d[0] * d, o.z + o.d[2] * d), o.z + o.d[2] * d), 5));
  }
  wall(o, len) {
    if (this.works) return null;
    for (let d = 0.8; d < len; d += 0.4) { const p = V(o.x + o.d[0] * d, o.y + (o.slope || 0) * d, o.z + o.d[2] * d), what = this.solid(p); if (what) return what === 'wall' ? { p: p.addScaledVector(V(o.d[0], 0, o.d[2]), -0.4), far: d } : null; }
    return null;
  }

  // ---- time ----------------------------------------------------------------------------------------------------
  capture(force = false, first = 0, stride = 1) {
    if (!first || force) this.sceneMotion.capture(this.combat, force);
    this.motion.capture(this.combat.breakables, force, first, stride);
    this.motion.capture(this.combat.breach, force, first, stride);
    this.motion.capture(this.works, force, first, stride);
  }
  recordMotion(dt) {
    // A synchronous freeze or release still captures every track. In motion,
    // spread large chip pools across up to four frames per sample interval.
    this.sceneMotion.time += dt;
    this.sampleIn -= dt;
    if (this.sampleIn <= 0 && !this.samplePhase) {
      this.sampleIn = 1 / LIMITS.historyHz;
      this.sampleGroups = Math.min(4, Math.max(1, Math.ceil(this.sampleIn / dt)));
      this.samplePhase = 0;
    }
    if (!this.sampleGroups) return;
    this.capture(false, this.samplePhase, this.sampleGroups);
    if (++this.samplePhase >= this.sampleGroups) this.samplePhase = this.sampleGroups = 0;
  }
  halt() {
    const m = this.combat;
    m.dodgeStep = null;
    this.capture(true);
    this.still = { back: 0, next: 0, b: m.breakables?.time || 0, q: m.breach?.time || 0, w: this.works?.time || 0 };
  }
  rewindFrame(s, dt) {
    const o = this.still, speed = winding(s.down - 0.3);
    if (!o.back) this.combat.clearDodge?.();
    s.speed = -Math.min(14, speed);
    o.back += speed * dt;
    const m = this.combat;
    if (!o.finished) {
      this.sceneMotion.play(m, o.back);
      this.motion.play(m.breakables, o.b - o.back);
      this.motion.play(m.breach, o.q - o.back);
      this.motion.play(this.works, o.w - o.back);
      if (o.back - o.next >= 0.08 && every(s, 'next', 0.075)) this.wind(o.back);
    }
    if (o.back > 12 && !o.cleared) { m.groundMagic?.field?.clear(); o.cleared = true; }
  }
  finishStroke() {
    const o = this.still;
    if (o && !o.finished && o.back > o.next) this.wind(o.back);
  }
  letGo() {
    this.finishStroke();
    const o = this.still;
    if (o?.back) {
      this.combat.solids?.branch?.();
      this.sceneMotion.resume(o.back);
      this.capture(true);
    }
    this.still = null;
    if (o) for (const s of this.live) if (s.id === 'time') { s.speed = 1; this.fade(s, 0.6); }
  }
  // as it was `back` s ago
  wind(back, o = this.still) {
    const m = this.combat, q = m.breach, since = o.q - back, playback = o === this.still;
    if (playback) {
      if (!o.next) this.falls.length = this.soon.length = 0;
      o.next = back;
      o.finished = back > Math.max(o.b, o.q, o.w, this.sceneMotion.time);
    }
    if (m.breakables?.on) m.breakables.restore(o.b - back);
    if (q?.on || q?.chaos?.on) {
      if (playback && q.rewind) q.rewind(since);
      else {
        // Return is an immediate restoration, independent of the held Time spell.
        q.works.finish();
        const left = q.craters.filter(c => (c.born ?? -Infinity) < since);
        q.undo(since, left.length === q.craters.length ? q.craters : left);
      }
    }
    this.works?.restore(o.w - back, playback); this.unmake(back);
    if (back > 1.5 && !o.swept) {
      o.swept = true;
      if (!playback) this.sweep();
      const f = m.groundMagic?.field;
      if (f && back > 12) f.clear(); else if (f?.cells.size) { f.cells.clear(); f.revision++; }
    }
  }
  // what lies about goes back to where it came from
  sweep() {
    const m = this.combat, floor = (x, z) => this.floor(x, z);
    m.breakables?.settle?.(); m.breach?.chunks?.clear();
    for (const b of [m.breakables?.debris, m.breach?.debris, this.works?.debris].filter(Boolean)) { b.visual?.clear(); b.pull(V(), 1e5, 0, 0, { eat: 1e5 }); b.update?.(0, floor, floor); }
  }
  // all that was broken, burnt or dug here whole again
  whole() {
    const m = this.combat;
    this.falls.length = this.soon.length = 0;
    if (m.breakables?.on) m.breakables.restore(-Infinity);
    if (m.breach?.on || m.breach?.chaos?.on) m.breach.undo(-Infinity, []);
    this.works?.restore(-Infinity); m.groundMagic?.field?.clear(); this.unmake(); this.sweep();
  }

  // ---- oneself in the air -----------------------------------------------------------------------------------------
  rise(top) {
    const p = G.player;
    if (G.vr || p.air || p.carry || G.swim?.active) return false;
    if (!this.open()) top = Math.min(top, 1.6);
    p.air = { y: p.jumpY || 0, from: p.jumpY || 0, top, t: 0, phase: 'up', cheat: true };
    p.jumpY = 0; p.jumpV = 0;
    return true;
  }
  land(sink = 7) { const a = G.player?.air; if (a?.cheat) { a.phase = 'float'; a.sink = sink; } }
  // loose stones stand about there: no place to come down in
  built(x, y) { const w = this.works, h = this.floor((x + 0.5) * T, (y + 0.5) * T); return !!w?.stops && [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].some(([a, b]) => [0.6, 1.4].some(up => w.stops(V((x + 0.5) * T + a, h + up, (y + 0.5) * T + b)))); }
  // the last cell on the straight way to a place one could walk to: nothing shut, nothing of the story's stepped over
  walk(to) {
    const m = G.map, pc = m.playerChar;
    let x = Math.round(pc.fx), y = Math.round(pc.fy);
    const gx = Math.round(m.nearX?.(to.x / T - 0.5, x) ?? to.x / T - 0.5), gy = Math.round(m.nearY?.(to.z / T - 0.5, y) ?? to.z / T - 0.5), busy = (a, b) => (m.eventList || []).some(e => !e.erased && e.page && e.x === a && e.y === b && (e.list?.length > 1 || !e.through));
    for (let n = 0; n < 60 && (x !== gx || y !== gy); n++) {
      const dx = Math.sign(gx - x), dy = Math.sign(gy - y), across = Math.abs(gx - x) >= Math.abs(gy - y), ways = [across, !across].map(k => (k ? dx && [dx, 0, dx > 0 ? 6 : 4] : dy && [0, dy, dy > 0 ? 2 : 8])).filter(Boolean);
      const go = ways.find(([a, b, d]) => m.playerEdgePassable(x, y, d) && !busy(x + a, y + b) && !this.built(x + a, y + b));
      if (!go) break;
      x += go[0]; y += go[1];
    }
    return { x, y };
  }

  // ---- each frame ---------------------------------------------------------------------------------------------------
  clear() {
    // (what is cast once a day is not had back by walking out of the door)
    const long = CHEATS.filter(c => c.rest).map(c => [c.id, this.cooling(c)]).filter(([, left]) => left > 0);
    if (this.live) for (const s of this.live) this.loose(s);
    forget(this);
    if (G.player?.air?.cheat) G.player.air = null;
    if (G.screen) G.screen.cheatTone = null;
    this.rest(); this.say(null); this.readyAt = new Map(long);
    this.view?.dispose(); this.view = null;
  }
  // ---- stone that a spell raised: posts (rampart), thorns, fists and cannons (forge) -------------------------------
  // each: { x, y, z, t: when it rose, r, high, gone }. It breaks as anything else does (breakables.js asks the same of them)
  *stones() {
    for (const s of this.live) {
      const rampart = s.id === 'rampart', now = rampart ? s.t : s.let === undefined ? -1 : s.t - s.let;
      if (s.gone || s.spent || !rampart && s.id !== 'forge') continue;
      for (const p of (rampart ? s.list : s.shapes) || []) if (!p.gone && now > p.t + 0.35) yield [s, p];
    }
  }
  topple(at, r) { for (const [s, p] of [...this.stones()]) if (Math.hypot(p.x - at.x, p.z - at.z) < r + (p.r ?? 0.4)) this.crumble(s, p); }
  // (fn: whether a blade goes through an upright cylinder)
  hewn(fn) { let n = 0; for (const [s, p] of [...this.stones()]) if (fn({ x: p.x, y: p.y, z: p.z, r: p.r ?? 0.35, h: p.high ?? s.high * p.k })) { this.crumble(s, p); n++; } return n; }
  // it stops foes and what they throw (not oneself): s: whose it is, list: what of it stands
  bar(s, list) {
    const m = this.combat;
    for (const e of m.enemies) {
      if (!e.alive || !e.battle || e.swept || this.great.heavy(e)) continue;
      const f = this.great.feet(e), body = Math.min(0.5, (e.hr || 0) * T);
      for (const p of list) { const x = f.x - p.x, z = f.z - p.z, d = Math.hypot(x, z), r = (p.r ?? 0.5) + body; if (d < r && d > 0.01 && (e.hover || 0) < (p.high ?? s.high)) this.great.shift(e, (p.x + x / d * r) / T - 0.5, (p.z + z / d * r) / T - 0.5); }
    }
    for (const q of m.projectiles) if (q.owner === 'enemy' && q.life > 0 && !q.limp) { const c = q.mesh.position, p = list.find(o => Math.hypot(c.x - o.x, c.z - o.z) < (o.r ?? 0.5) + 0.1 && c.y < o.y + (o.high ?? s.high * o.k)); if (p) { q.life = 0; q.landed = true; p.worn = (p.worn || 0) + 1; if (p.worn > (p.hard ?? 2)) this.crumble(s, p); else this.great.dust(p, 1, 0.6); } }
  }
  // what was raised less than `back` s ago was never there
  unmake(back = Infinity) { for (const s of [...this.live]) if ((s.id === 'forge' || s.id === 'rampart') && s.made !== undefined && this.time - s.made < back) this.over(s); }
  crumble(s, p) {
    p.gone = true;
    const d = this.works?.debris || this.combat.breakables?.debris || this.combat.breach?.debris, c = new THREE.Color(), high = p.high ?? s.high * p.k, wide = Math.max(0.35, p.r ?? 0.35), n = wide > 0.6 ? 40 : 16;
    for (let i = 0; i < n && d; i++) d.throwBlock(V(p.x + R() * 2 * wide, p.y + Math.random() * high, p.z + R() * 2 * wide), V(R() * 4, 1 + 2.5 * Math.random(), R() * 4), (0.1 + 0.3 * Math.random()) * (wide > 0.6 ? 1.6 : 1), c.setHex(0x776c5e).multiplyScalar(0.6 + 0.6 * Math.random()), 7, 'rock');
    this.great.dust(p, wide > 0.6 ? 5 : 2, 1.1 + wide); this.great.sound('Earth3', wide > 0.6 ? 90 : 60, wide > 0.6 ? 80 : 120, p);
  }
  // colours over the whole view, each spell its part of them
  tint(r, g, b, gray, k = 1) { const o = this.shade; o.r += r * k; o.g += g * k; o.b += b * k; o.gray += gray * k; }
  // (now: behind the loading screen, one kind a call)
  prepare(now = false) {
    const r = G.three?.renderer, mesh = G.view?.mesh;
    if (!mesh || !r || !G.shaders || !(G.sandbox?.active || this.last || this.wanted || G.state?.quickSlots?.some(s => s?.kind === 'cheat'))) return;
    if (this.readyFor !== mesh) { this.readyFor = mesh; this.toMake = [...KINDS]; this.wait = 40; }
    if (!this.toMake.length || !now && (this.live.some(s => !s.stays) || this.combat.inCombat || this.great.toMake?.length || --this.wait > 0)) return;
    this.wait = 5;
    const made = (WARM.view ||= new CheatView(new THREE.Group())).sample(this.toMake.shift());
    if (!made) return;
    if (G.worldTone) made.traverse(o => { if (o.material) G.worldTone.patch(o.material); });
    G.shaders.ahead(made, G.three.scene, G.three.camera);
  }
  update(dt, paused) {
    const m = this.combat, r = m.ready, frozen = m.fracture?.active;
    this.say(r?.cheat && !paused ? r.cheat : null);
    // (while one reads the book the world stands still, and a frame more or less is not seen)
    if (paused && G.ui?.menuSection === 'cheats') { this.wanted = true; this.prepare(true); }
    if (!this.on || m.playerDead) { if (this.live.length || this.view || this.still || this.brush || this.soon.length || this.falls.length || this.oath || this.split || this.fallen.length) this.clear(); return; }
    if (this.act && r?.cheat !== this.act.c) this.drop(this.act);
    if (!paused) {
      this.castClock += dt;
      this.sustain(dt);
      this.shade = { r: 0, g: 0, b: 0, gray: 0 };
      this.cool = Math.max(0, this.cool - dt); this.slow = Math.max(0, this.slow - dt);
      this.slump += ((this.down ? 1 : 0) - this.slump) * (1 - Math.exp(-dt * (this.down ? 7 : 3))); if (this.slump > 0.01) this.tint(-34, -34, -30, 70, this.slump);
      const want = this.still ? 0 : this.brush || this.slow > 0 ? SLOW : m.dodgeReward?.focus > 0 ? 0.35 : 1;
      this.flow = want < this.flow ? want : Math.min(want, this.flow + dt * 2.2);
      if (this.still) {
        this.tint(-34, -26, 0, 150);
        if (!frozen && m.breach?.repair) m.breach.works.go(3);
      } else if (!frozen && dt * this.flow > 0) this.recordMotion(dt * this.flow);
      if (this.brush) this.tint(-58, -48, -30, 90);
      if (!this.still && !frozen) {
        this.time += dt; this.slowedBy += dt * (1 - this.flow); this.prepare();
        if (this.soon.length) {
          const now = [], later = [];
          for (const o of this.soon) (o.at <= (o.cue ? this.time : this.worldTime) + 1e-9 ? now : later).push(o);
          this.soon = later;
          for (const o of now) o.fn();
        }
        this.fallDue(); watch(this, dt);
      }
      for (const s of [...this.live]) {
        if (s.gone || frozen && s !== this.act) continue;
        const d = s.free ? (this.still && s.id !== 'time' ? 0 : dt) : dt * this.flow;
        // Callbacks can spawn a shock before this loop or during a spell step.
        // Both start at zero on the same tick as the actual impact.
        if (s.shockBorn !== undefined) s.t = this.worldTime - s.shockBorn;
        else s.t += d;
        // A charge that fizzles on early release only pays at full charge.
        if (s.held && s.c.payOnFull && !s.paid && s.t >= s.c.full) {
          const { actor, free, mp } = cheatPrice(s.c);
          if (!this.pay(s.c)) { this.drop(s); continue; }
          // (all: the fuller one was, the more there is in it. free: as of one who was full)
          s.paid = true; if (s.c.all) s.full = free ? 1 : clamp01(mp / (actor?.mmp || mp));
        }
        // (the world in the light of a great fire)
        if (s.form === 'cloud') { const k = clamp01(1 - s.t / (s.life * 0.6)) ** 1.5 * s.hot; this.tint(44, 4, -34, 0, k); }
        if (s.id && !s.spent && (d > 0 || s.free)) DEEDS[s.id].step?.(s.by || this, s, d);
        if (s.t >= s.life) this.over(s);
      }
      this.live = this.live.filter(s => !s.gone);
      const o = this.tone ||= { r: 0, g: 0, b: 0, gray: 0 }, k = 1 - Math.exp(-dt * 9);
      for (const c of Object.keys(o)) o[c] += (this.shade[c] - o[c]) * k;
      if (G.screen) G.screen.cheatTone = Object.values(o).some(v => Math.abs(v) > 0.5) ? o : null;
    }
    if (!this.live.length && !this.view) return;
    this.view ||= this.makeView(m.root);
    this.view.update(paused || frozen ? 0 : dt, this.live);
  }
}

// ---- how each goes on: form (its look), begin(me, s, aim), step(me, s, dt), release(me, s, aim), drop(me, s), end(me, s);
// hand(me, s, { pressed, held, a, dt }): in place of being let go with the button. s.goes: it goes on by itself once let go --------
export const DEEDS = registerEffects({
  fire: {
    form: 'ember',
    begin(me, s) { me.great.sound('Fire2', 70, 120, s); },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) { s.k = grown(s); s.r = 0.045 + 0.085 * smooth(s.k); toHand(me, s); if (every(s, 'hum', 0.5)) me.great.sound('Fire1', 40 + 30 * s.k, 80 + 40 * s.k, s); return; }
      // (small in the hand, or it would hide all: it swells on its way)
      s.r = Math.min(0.12 + 0.36 * s.k, s.r + dt * 2.2);
      if (every(s, 'lick', 0.05)) G.scenery?.gust(at3(s), 1.5);
      if (!fly(me, s, dt, p => meet(me, p, s.r)) && s.t - s.flew < 4) return;
      const r = between([c.least, c.most], s.k, 1), at = { x: s.x, y: s.y, z: s.z };
      me.blaze(s, at, 0.35 + 0.55 * s.k); const up = at.y - me.floor(at.x, at.z);
      if (s.k > 0.55 && up < 3) me.havoc(s, at, { dig: between(c.dig, s.k, 1), stone: between(c.stone, s.k, 1), trees: r + 2.5 * s.k, fire: 1.2 + 2.6 * s.k }); else me.wreck(s, at, r, 2 + 2 * s.k, { dig: up < 2 ? between(c.dig, s.k, 1) : 0, stone: between(c.stone, s.k, 1), high: 0.4 });
      me.spread(s, at, r); me.kindle(s, at, r + 0.6); me.hurtAll(s, at, r + 0.3, chargedShare(c, s.k), { fling: 0.1 + 0.15 * s.k });
      me.great.sound(s.k > 0.6 ? 'Explosion2' : 'Fire3', 85, 110 - 25 * s.k, at); me.great.shake(at, 0.2 + 0.5 * s.k);
      me.over(s);
    },
    release(me, s, a) { shoot(me, s, a, s.c.speed); me.great.sound('Fire8', 75, 130, s); },
  },

  frost: {
    form: 'jet',
    begin(me, s) { s.from = me.hand(); s.k = 1; me.great.sound('Ice4', 75, 85, s); },
    step(me, s) {
      const c = s.c, a = me.aim(c.range), h = me.hand(s.from), end = a.p.clone(), len = Math.min(c.range, h.distanceTo(end)) * Math.min(1, s.t / 0.3), d = end.sub(h).normalize();
      me.put(s, h.clone().addScaledVector(d, len)); s.y -= 0.3;
      if (every(s, 'hum', 0.7)) me.great.sound('Wind1', 60, 130, s);
      if (!every(s, 'next', c.tick)) return;
      const from = h.clone();
      me.after(0, () => DEEDS.frost.pulse(me, s, from, len, d));
    },
    pulse(me, s, h, len, d) {
      const c = s.c;
      for (const { e } of me.great.foes(h, len + 1.4)) {
        const p = me.great.feet(e), x = p.x - h.x, z = p.z - h.z, on = x * d.x + z * d.z, off = Math.abs(x * d.z - z * d.x);
        if (on > -0.2 && off < 0.5 + 0.16 * on + (e.hr || 0) * T) { me.hurt(s, e, c.share, h); }
      }
      // (along the way in turn, and where it ends)
      const on = s.seed = (s.seed + 0.37) % 1, m = me.combat;
      for (const k of [on, 1]) {
        const p = h.clone().addScaledVector(d, Math.max(1.6, len * k)), low = V(p.x, me.floor(p.x, p.z), p.z), wide = 0.6 + 1.5 * k;
        if (p.y - low.y > 2.4) continue;
        m.groundMagic?.burst(blowOf(c, c.share), low, wide); m.breach?.scorch?.({ x: p.x, z: p.z }, 0.6 + 0.8 * k, blowOf(c, c.share));
        G.scenery?.gust(low, 2.5);
      }
      const p = h.clone().addScaledVector(d, len);
      m.breach?.stain?.(p, 1.6, 'ice');
      for (const o of m.breakables?.state?.values?.() || []) if (o.alight && o.fire && Math.hypot(o.fire.x - p.x, o.fire.z - p.z) < 2.6) { o.alight = null; o.heat = 0; }
    },
  },

  wind: {
    form: 'charge',
    begin(me, s) { me.great.sound('Wind1', 70, 110, s); },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) { s.k = grown(s); s.r = 0.06 + 0.14 * s.k; toHand(me, s); me.draw(at3(s), 3 + 2 * s.k, 9, dt, { swirl: 7, tear: 0 }); return; }
      const was = s.gone2, now = s.gone2 = Math.min(s.far, was + c.speed * (1.15 - 0.5 * was / s.far) * dt);
      s.x = s.from.x + s.dx * now; s.z = s.from.z + s.dz * now; s.wide = s.span * (0.45 + 0.55 * clamp01(now / 6)) * (1 - 0.35 * clamp01(now / s.far - 0.6));
      if (!G.map.validW(Math.round(s.x / T - 0.5), Math.round(s.z / T - 0.5))) { me.fade(s, 0.3); return; }
      const low = me.floor(s.x, s.z), left = 1 - now / s.far, m = me.combat;
      if (Math.abs(low - s.y) > 2.2 || me.solid(V(s.x, low + 1.2, s.z)) === 'wall') { me.wreck(s, V(s.x, low, s.z), 2, 3); me.fade(s, 0.2); return; }
      s.y += (low - s.y) * Math.min(1, dt * 10);
      for (const { e } of me.great.foes(s, s.wide + 1)) {
        const p = me.great.feet(e), on = (p.x - s.x) * s.dx + (p.z - s.z) * s.dz;
        if (s.done.has(e) || on > 1 || on < -2.5) continue;
        s.done.add(e); me.hurt(s, e, chargedShare(c, s.k), s.from); me.great.fling(e, { x: p.x - s.dx, z: p.z - s.dz }, 1, 0.16 + 0.2 * s.k * left); me.great.toss(e, 0.5 + 0.7 * s.k);
      }
      const on = { x: s.x + s.dx * 5, y: s.y + 1.4, z: s.z + s.dz * 5 };
      me.draw(on, s.wide + 5, 20 + 34 * s.k * left, dt, { swirl: 0, up: 13, tear: 0 });
      if (now - (s.at || 0) < 1.5) return;
      s.at = now;
      const n = Math.ceil(s.wide / 2.2);
      for (let i = -n; i <= n; i++) {
        const w = i / Math.max(1, n) * s.wide * 0.85, p = V(s.x - s.dz * w, 0, s.z + s.dx * w); p.y = me.floor(p.x, p.z);
        if (!G.map.validW(Math.round(p.x / T - 0.5), Math.round(p.z / T - 0.5))) continue;
        G.scenery?.gust(p, 3.4);
        if (i % 2 === 0) { m.breakables?.blast(p, 1.6, 1.4 + 3 * s.k * left, undefined, spellType(s.c)); m.breach?.chunks?.blast(p, 1.4, 1.5); }
        me.works?.pluck(p, 1.7, Math.round(1 + 6 * s.k * left), { swirl: 0, up: 3, inward: -1 });
      }
      // (flames run before it)
      const f = m.groundMagic?.on && m.groundMagic.field;
      if (f?.fires()) { let lit = 0; for (const o of [...f.cells.values()]) if (o.kind === 'fire' && lit < 3 && Math.hypot((o.x + 0.5) * T - s.x, (o.y + 0.5) * T - s.z) < s.wide + 1) { lit++; const p = V((o.x + 0.5) * T + s.dx * 2.4, 0, (o.y + 0.5) * T + s.dz * 2.4); p.y = me.floor(p.x, p.z); m.groundMagic.burst(blowOf(FIRE, FIRE.share * 0.25), p, 1.6); for (let i = 0; i < 5; i++) m.spawnGlow?.(at3(p, 0.4), { color: 0xffa040, size: 0.1, life: 0.8, grow: 0.6, grav: -0.6, vel: V(s.dx * 7 + R() * 3, 1 + 2 * Math.random(), s.dz * 7 + R() * 3) }); } }
      m.breach?.clods?.(at3(s), s.wide * 0.6, Math.round(2 + 4 * s.k), null);
      if (now >= s.far) me.fade(s, 0.35);
    },
    release(me, s, a) {
      const c = s.c, h = me.head();
      Object.assign(s, { form: 'gale', t: 0, goes: true, free: false, from: { x: h.x, z: h.z }, dx: a.fx, dz: a.fz, span: c.wide[0] + (c.wide[1] - c.wide[0]) * s.k, far: c.far[0] + (c.far[1] - c.far[0]) * s.k, gone2: 0.6, at: -9, done: new Set(), wide: 1, x: h.x, z: h.z, y: me.floor(h.x, h.z) });
      me.again(s); me.great.sound('Wind5', 90, 85, s); me.great.shake(s, 0.25 + 0.3 * s.k);
    },
  },

  growth: {
    form: 'bloom',
    begin(me, s) { s.k = 0.3; me.great.sound('Saint3', 70, 110, s); },
    step(me, s, dt) {
      if (!s.held) return;
      const c = s.c, a = me.aim(c.range), near = 1 - Math.exp(-dt * 5), r = between(c.reach, s.t, c.full);
      s.x += (a.at.x - s.x) * near; s.z += (a.at.z - s.z) * near; s.y = me.floor(s.x, s.z); s.k = r / 3.2;
      if (!every(s, 'next', c.tick)) return;
      const at = at3(s);
      me.after(0, () => DEEDS.growth.pulse(me, at, r));
      if (every(s, 'hum', 1.4)) me.great.sound('Saint1', 45, 140, s);
    },
    pulse(me, s, r) {
      const m = me.combat;
      me.great.mend(s, r); G.scenery?.gust(s, r);
      const b = m.breakables;
      for (const o of b?.state?.values?.() || []) if (o.alight && o.fire && Math.hypot(o.fire.x - s.x, o.fire.z - s.z) < r) { o.alight = null; o.heat = 0; }
      const heal = Math.max(1, Math.ceil((G.state?.party?.leader?.()?.mat || 0) * 0.12));
      for (const who of G.state?.party?.members?.() || []) if (who.hp > 0 && who.hp < who.mhp) who.hp = Math.min(who.mhp, who.hp + heal);
    },
    release(me, s) { me.fade(s, 2.6); },
  },

  explosion: {
    form: 'sigils',
    begin(me, s) { Object.assign(s, { n: s.c.rings, high: 22, wide: blastRadii(waveOf(s.c)[0]).core, go: 0 }); me.great.sound('Darkness3', 80, 70, s); },
    step(me, s) {
      const c = s.c;
      if (!s.held) return;
      s.go = grown(s); const n = Math.floor(s.go * c.rings);
      me.tint(-30, -44, -56, 20, s.go);
      if (n > (s.n0 || 0)) { s.n0 = n; me.great.sound('Bell3', 60, 70 + 12 * n, s); G.input.haptic?.('right', 0.3 + 0.1 * n, 60); }
      if (s.go < 1) return;
      // it goes by itself: a spark comes down, all holds its breath, and then
      me.release(s); s.go = 1; me.fade(s, 0.75); me.slow = 0.5;
      const at = V(s.x, s.y, s.z), travel = 0.42, power = 0.5 + 0.5 * (s.full ?? 1), free = cheatPrice(c).free;
      if (!free) me.readyAt.set(s.id, me.castClock + c.rest);
      me.add('streak', c, at3(at, 22), { free: true, life: 0.55, travel, from: at3(at, 22), to: at3(at, 0.2), wide: 0.16 });
      me.great.sound('Flash1', 90, 60, at);
      me.cue(travel, () => {
        me.slow = 0; me.flow = 1; me.flash([255, 214, 160], 200, 22);
        me.havoc(s, at, { wave: waveOf(c), fire: c.fire, cracks: 5 });
        me.after(0.3, () => { me.spread(s, at, c.reach); me.kindle(s, at, c.kindle); }); me.hurtAll(s, at, c.reach + 1, +(c.share * power).toFixed(3), { fling: 0.5, toss: 1.6 }); me.throwOut(at, 16, 17);
        me.great.sound('Explosion2', 100, 50, at); me.great.sound('Explosion1', 100, 45, at); me.great.sound('Thunder9', 100, 55, at); me.great.shake(at, 1.6, 90);
        // (and that was everything one had)
        me.downTill = me.castClock + c.down; me.combat.cancelReady?.(); G.input.haptic?.('left', 0.8, 400); G.input.haptic?.('right', 0.8, 400);
      });
    },
    release(me, s) { if (s.go < 1) me.great.sound('Down1', 60, 100, s); },
  },

  singularity: {
    form: 'maw',
    // (before what stands there, not in it: it is to be seen)
    begin(me, s, a) { s.k = 0.1; if (a.what === 'stone' || a.what === 'wall') { const p = V(s.x - a.fx * 2.2, 0, s.z - a.fz * 2.2); p.y = me.floor(p.x, p.z); if (!me.solid(V(p.x, p.y + 1, p.z))) me.put(s, p); } me.great.sound('Darkness5', 90, 60, s); },
    // it climbs as it grows; the ground under it goes first, then trees and houses, ever further out
    step(me, s, dt) {
      const c = s.c, g = me.great, m = me.combat;
      if (!s.held) return;
      const n = grown(s), k = s.k = c.size[0] * smooth(s.t / 0.6) + (c.size[1] - c.size[0]) * n, low = V(s.x, me.floor(s.x, s.z), s.z); s.base ??= low.y;
      s.y = s.base + c.up[0] + (c.up[1] - c.up[0]) * smooth(s.t / (c.full * 0.7));
      const mid = at3(s, 2.3), reach = s.reach = c.reach[0] * smooth(s.t / 1.2) + (c.reach[1] - c.reach[0]) * n, wide = 1.2 + (c.dig * 0.85 - 1.2) * n;
      me.tint(-34, -40, -20, 40, clamp01(k));
      if (m.fracture?.active) { if (s.t >= c.full) me.release(s); return; }
      for (const { e, d } of g.foes(s, reach * 0.8)) {
        if (!me.seize(s, e) || d < 0.05) continue;
        const v = Math.min(d, (2.2 + 5 * (1 - d / reach)) * dt); g.shift(e, e.fx + (s.x - (e.fx + 0.5) * T) / d * v / T, e.fy + (s.z - (e.fy + 0.5) * T) / d * v / T);
        e.lift = Math.min(1.2 * k + 0.3, (e.lift || 0) + 1.5 * dt);
      }
      me.draw(mid, reach + 5, 30 + 16 * k, dt, { swirl: 9, hold: 0.4, tear: Math.min(13, reach * 0.8), eat: 0.4 + 0.5 * k });
      if (every(s, 'rip', 0.08)) m.breach?.clods?.(low, wide * 1.3, Math.round(3 + 4 * k), null);
      if (every(s, 'pick', 0.12)) me.works?.pluck(low, reach, Math.round(12 + 22 * k), { swirl: 4, up: 9, inward: 7 });
      if (every(s, 'trees', 0.25)) { const o = m.breakables?.within?.(low, reach * footprint(spellType(s.c))).find(q => q.d > 11); if (o) m.breakables.strike(o.prop, 6, low, null, spellType(s.c)); }
      if (every(s, 'bite', 0.7)) {
        g.douse(low, reach * 0.8); m.breakables?.sweep?.(low, wide * 0.7, false, spellType(s.c)); me.works?.sink(low, wide * 0.8, false, spellType(s.c)); me.pit(low, wide, 'dark', { quiet: true, type: spellType(s.c) }); m.breach?.stain?.(at3(low, 2), Math.min(9, reach * 0.7), 'dark');
        if (!me.works && m.breach?.on) for (const [x, z] of SIDES) m.breach.level(at3(low, 1), [low.y + 1], { x, z }, 3, Math.min(9, reach * 0.6));
        g.shake(s, 0.15 + 0.12 * k, 30); if (every(s, 'hum', 1.2)) g.sound('Darkness6', 70, 50, s);
      }
      if (s.t >= c.full) me.release(s);
    },
    release(me, s) {
      const c = s.c, k = s.k, g = me.great, mid = at3(s, 2.3), low = V(s.x, me.floor(s.x, s.z), s.z), n = grown(s), r = 3 + 8 * n;
      // all it can reach at once, and then out with it
      s.goes = true; me.slow = 0.22; me.fade(s, 0.4); g.sound('Absorb2', 90, 60, s);
      me.cue(0.2, () => {
        me.loose(s); me.havoc(s, low, { wave: waveOf(c, n), kind: 'dark', cracks: Math.round(6 * n) }); me.throwOut(mid, 7 + 8 * n, 11 + 7 * n);
        me.hurtAll(s, low, r + 1, chargedShare(c, n), { fling: 0.25 + 0.2 * k, toss: 1.4 });
        // (and all that it swallowed)
        me.spew(mid, Math.round(26 + 90 * n), 7 + 11 * n);
        me.combat.spawnGlow?.(mid, { color: 0xb890ff, size: 7 * k, life: 0.45, grow: 1.6 }); g.sound('Explosion2', 95, 65, s); g.shake(s, 0.6 + 0.8 * n, 60);
      });
    },
    drop(me, s) { if (!me.combat.fracture?.active) me.throwOut(at3(s, 2), 5, 4); },
  },

  tornado: {
    form: 'tornado',
    begin(me, s, a) {
      const c = s.c, o = blowOf(c, c.share), f = me.works?.field, h = me.head();
      // (not inside a building, where nobody would see it: before it)
      const near = () => [-2, 0, 2].some(i => [-2, 0, 2].some(j => f.stands(Math.round(s.x / T - 0.5) + i, Math.round(s.z / T - 0.5) + j)));
      for (let n = 0; f && n < 24 && near() && Math.hypot(s.x - h.x, s.z - h.z) > 5; n++) { s.x -= a.fx * 0.8; s.z -= a.fz * 0.8; }
      s.y = me.floor(s.x, s.z);
      for (const other of me.live) if (other.id === 'tornado' && other !== s) me.fade(other, 0.6);
      Object.assign(s, { obj: o, k: c.k * Math.sqrt(footprint(spellType(s.c))), life: c.life, goes: true, free: false, a: Math.atan2(a.fz, a.fx), side: s.turn, held: new Map(), let: new Map(), done: new Map(), scope: 2, each: Infinity, left: Infinity, target: null, foes: null, cheat: true });
      me.bolt(s, s, { k: 1.4, dig: 1 }); me.great.sound('Wind5', 95, 75, s);
    },
    // (it goes as the game's own storms do - great-spells.js -, led by the eye)
    step(me, s, dt) {
      if (dt > 0) GREAT.tornado.step(me.great, s, dt);
      if (every(s, 'howl', 2.2)) me.great.sound('Wind2', 80, 60, s);
      if (every(s, 'flicker', 2.7) && s.t > 2) me.add('stroke', me.c5 ||= cheatOf('lightning'), V(s.x + R() * 2, s.y + 5, s.z + R() * 2), { high: 14, k: 0.7, life: 0.35 });
    },
    release(me, s) { me.act = null; s.held = s.held || new Map(); },
    end(me, s) { if (s.held?.keys) for (const e of s.held.keys()) me.great.fling(e, s, 1, 0.3); },
  },

  time: {
    form: 'clock',
    begin(me, s) {
      s.k = 1; s.first = !me.still; const h = me.head(); me.put(s, V(h.x, me.floor(h.x, h.z), h.z));
      if (s.first) { me.halt(); s.speed = 0.02; me.flash([190, 210, 255], 90, 14); me.great.sound('Bell3', 90, 50, s); me.great.sound('Down4', 70, 60, s); }
    },
    hand(me, s, { held, dt }) {
      if (!held) { me.finishStroke(); s.goes = true; me.release(s); if (!s.wound && !s.first) { me.fade(s, 0.1); me.letGo(); me.great.sound('Up4', 70, 80, s); } else if (!me.live.some(o => o.id === 'time' && o !== s && !o.spent)) s.speed = 0.02; else me.fade(s, 0.1); return; }
      s.down = (s.down || 0) + dt;
      if (s.down < 0.3 || !me.still) return;
      s.wound = true; me.rewindFrame(s, dt);
      for (const o of me.live) if (o.form === 'cloud') { o.t -= dt * 2.5; if (o.t <= 0) me.over(o); }
      if (every(s, 'tick', 0.26)) me.great.sound('Cursor1', 60, Math.min(150, 80 + 12 * s.down), s);
      if (every(s, 'glint', 0.6)) G.input.haptic?.('right', 0.25, 40);
    },
    drop(me, s) { if (s.first && !s.wound) return; me.fade(s, 0.2); },
  },

  cleave: {
    form: 'brush',
    begin(me, s) { const h = me.head(); Object.assign(s, { lines: [], cuts: [], tip: null, cur: { x: 0, y: 0 }, from: null }); me.put(s, h); me.brush = s; me.great.sound('Sword4', 60, 60, s); me.great.sound('Down4', 60, 70, s); DEEDS.cleave.start(me, s); },
    // the way the brush points: over the view that stands still (a hand points by itself)
    way(me, s) {
      if (G.vr) return me.ray().d;
      const q = G.three.camera.getWorldQuaternion(new THREE.Quaternion());
      return V(Math.tan(s.cur.x), Math.tan(s.cur.y), -1).normalize().applyQuaternion(q);
    },
    start(me, s) { const { o } = me.ray(); s.from = { eye: o.clone(), d: DEEDS.cleave.way(me, s) }; },
    hand(me, s, { pressed, held, dt }) {
      if (!G.vr) {
        const w = 0.9, h = 0.6, mouse = G.input.mouse;
        s.cur.x = Math.max(-w, Math.min(w, s.cur.x + (mouse.dx || 0) * 0.0022)); s.cur.y = Math.max(-h, Math.min(h, s.cur.y - (mouse.dy || 0) * 0.0022));
      }
      s.wait = held ? 0 : (s.wait || 0) + dt;
      if (s.wait > s.c.stay) { me.drop(s); return; }
      // (no more lines: it cuts of itself)
      if (s.cuts.length && s.wait > s.c.pause) { me.release(s); return; }
      const d = DEEDS.cleave.way(me, s), out = (eye, way) => eye.clone().addScaledVector(way, 1.4), { o } = me.ray();
      if (pressed && !s.from) DEEDS.cleave.start(me, s);
      s.tip = out(o, d);
      s.lines = s.cuts.map(c => [out(c.eye, c.a), out(c.eye, c.b)]);
      if (!s.from) return;
      if (held) { s.lines.push([out(s.from.eye, s.from.d), s.tip]); return; }
      const o2 = sheetOf(s.from.eye, s.from.d.toArray(), d.toArray(), s.c.far, s.c.gap);
      if (o2 && s.from.d.angleTo(d) > 0.06) { s.cuts.push({ eye: s.from.eye, a: s.from.d, b: d, o: o2 }); me.great.sound('Sword5', 65, 70 + 25 * s.cuts.length, s); }
      // (a touch with nothing drawn yet only takes the brush out)
      else if (s.cuts.length) { s.from = null; me.release(s); return; }
      s.from = null;
      if (s.cuts.length >= s.c.most) me.release(s);
    },
    release(me, s) {
      if (!s.cuts?.length) { me.brush = null; return; }
      Object.assign(s, { goes: true, tip: null, at: s.t, lines: s.cuts.map(c => [c.eye.clone().addScaledVector(c.a, 1.4), c.eye.clone().addScaledVector(c.b, 1.4)]) });
      me.brush = null; me.slow = 0.5; s.life = s.t + 0.75; me.great.sound('Sword5', 95, 60, s);
      const drawing = Symbol('cleave');
      for (const c of s.cuts) c.o.drawing = drawing;
      const frozen = me.combat.fracture?.active;
      s.cuts.forEach((c, i) => {
        const strike = () => {
          me.slow = 0; me.great.sound('Sword5', 100, 70 + 12 * i, s); me.great.sound('Wind7', 80, 60, s); if (!i) { me.flash([235, 245, 255], 110, 8); me.great.shake(c.o, 0.5); }
          me.add('streak', s.c, c.eye, { from: c.eye.clone().addScaledVector(c.a, 9), to: c.eye.clone().addScaledVector(c.b, 9), wide: 0.12, life: 0.4 });
          me.sever(s, c.o, { fast: frozen ? Infinity : 140 });
        };
        if (frozen) me.after(0, strike);
        else me.cue(0.42 + 0.07 * i, strike);
      });
    },
    step(me, s) { if (s.at !== undefined) s.flash = clamp01((s.t - s.at) / 0.7); },
    drop(me, s) { if (me.brush === s) me.brush = null; s.lines = []; s.tip = null; me.great.sound('Cancel2', 60, 90, s); },
  },

  gather: {
    form: 'gather',
    begin(me, s) { Object.assign(s, { high: s.c.high, ball: s.c.size[0], drop: 0, burn: 0, wide: 3 }); me.great.sound('Darkness4', 90, 60, s); me.great.sound('Earth4', 80, 60, s); },
    step(me, s, dt) {
      const c = s.c, g = me.great, m = me.combat, k = s.k2 = s.held ? grown(s) : s.k2 || 0;
      me.tint(-36, -32, -18, 30, s.held ? smooth(s.t / 1.5) : clamp01(1 - (s.t - s.let) / 1.2));
      if (s.held) {
        const mid = at3(s, s.high), r = c.reach[0] + (c.reach[1] - c.reach[0]) * k;
        s.ball = c.size[0] + (c.size[1] - c.size[0]) * k; s.wide = Math.min(r, 14);
        if (m.fracture?.active) return;
        me.draw(mid, s.high + r, 60, dt, { swirl: 3, eat: s.ball + 0.6, tear: Math.min(r, 14) });
        for (const { e } of g.foes(s, r)) if (me.seize(s, e)) e.lift = Math.min(1.2, (e.lift || 0) + 0.7 * dt);
        if (every(s, 'rip', 0.07)) m.breach?.clods?.(at3(s), Math.min(r, 13), Math.round(4 + 6 * k), null);
        if (every(s, 'pick', 0.12)) me.works?.pluck(at3(s), r, Math.round(12 + 26 * k), { swirl: 1, up: 13, inward: 3 });
        // (the land under it comes away in slabs, wider and wider)
        const q = 4 + (c.dig * 0.95 - 4) * k;
        if (s.t > 0.5 && every(s, 'rend', 0.3)) m.breach?.wrench?.(at3(s), q, 1 + Math.round(1.6 * k), { size: 1 + 0.35 * k, up: 8, inward: 1.5 });
        if (s.t > 1.8 && every(s, 'deep', 1.1)) me.pit(s, q * 0.72, null, { quiet: true, type: spellType(s.c) });
        if (every(s, 'dig', 0.8) && s.t > 0.5) { m.breakables?.sweep?.(at3(s), q * 0.8, false, spellType(s.c)); me.works?.sink(at3(s), q * 0.8, false, spellType(s.c)); g.shake(s, 0.2 + 0.3 * k, 40); }
        if (every(s, 'hum', 0.9)) g.sound('Earth2', 70 + 20 * k, 50 + 15 * k, s);
        return;
      }
      const t = s.t - s.let; s.burn = clamp01((t - c.hang * 0.3) / 0.6);
      if (t < c.hang) return;
      s.drop = Math.min(1, ((t - c.hang) / c.fall) ** 2);
      if (s.drop < 1) return;
      const r = 5 + 11 * k, at = { x: s.x, y: s.y, z: s.z };
      me.loose(s); me.flash([255, 200, 140], 200, 24);
      me.havoc(s, at, { wave: waveOf(c, k), kind: 'fire', fire: 4 + (c.fire - 4) * k, cracks: Math.round(4 + 4 * k) }); me.throwOut(at, 14, 15);
      if (m.groundMagic?.on) for (let i = 0; i < 7; i++) me.after(0.06 * i, () => { const a = i * 1.05, d = i ? r * 0.7 : 0, p = V(at.x + Math.cos(a) * d, 0, at.z + Math.sin(a) * d); p.y = me.floor(p.x, p.z); m.groundMagic.burst(blowOf(FIRE, FIRE.share * 0.5), p, 2.6); });
      me.after(0.4, () => me.kindle(s, at, r * 1.6)); me.hurtAll(s, at, r + 1.5, chargedShare(c, k), { fling: 0.55, toss: 1.8 });
      me.spew(at3(at, 0.8), Math.round(70 * k + 20), 13);
      g.sound('Explosion2', 100, 50, at); g.sound('Earth9', 100, 60, at); g.shake(at, 1.5, 90); me.over(s);
    },
    release(me, s) { s.goes = true; s.let = s.t; me.great.sound('Wind5', 90, 60, s); },
    drop(me, s) { if (!me.combat.fracture?.active) me.throwOut(at3(s, s.high), 6, 3); },
  },

  zenith: {
    form: 'zenith',
    begin(me, s, a) { Object.assign(s, { r: s.c.size[0], mark: a.at.clone(), wide: 2 }); me.great.sound('Fire9', 80, 60, s); me.lifted = me.rise(s.c.rise); },
    step(me, s, dt) {
      const c = s.c;
      me.tint(22, -4, -22, 0, clamp01(s.t) * (s.held || !s.done ? 1 : 0));
      if (s.held) {
        const a = me.aim(c.range), h = me.head(); s.k = grown(s); s.r = between(c.size, s.t, c.full); s.mark = a.at; s.wide = 2 + 5 * s.k;
        // (over the place one looks at, at the upper edge of the view: its under side is always seen)
        const up = a.d.clone().multiplyScalar(-a.d.y).add(V(0, 1, 0)).normalize(), far = 3.5 + 1.7 * s.r;
        me.put(s, h.addScaledVector(a.d, far).addScaledVector(up, far * 0.36 + s.r * 0.6)); s.y = Math.max(s.y, me.floor(s.x, s.z) + s.r + 0.3);
        if (every(s, 'hum', 0.8)) me.great.sound('Fire1', 60, 50 + 40 * s.k, s);
        return;
      }
      s.v.copy(V(s.mark.x - s.x, s.mark.y - s.y, s.mark.z - s.z)); const left = s.v.length(), v = Math.min(c.speed, 6 + 34 * (s.t - s.flew));
      if (left > v * dt + 0.2) { const p = at3(s).addScaledVector(s.v.normalize(), v * dt); me.put(s, p); return; }
      const at = { ...s.mark }, k = s.k, r = 4 + 9 * k, wet = POND.at?.(at.x, at.z);
      s.done = true; me.flash([255, 236, 180], 215, 30);
      me.havoc(s, at, { wave: waveOf(c, k), kind: 'fire', fire: 3.5 + (c.fire - 3.5) * k, cracks: Math.round(3 + 4 * k) }); me.after(0.35, () => { me.spread(s, at, r); me.kindle(s, at, r * 1.6); }); me.throwOut(at, 12, 14);
      if (wet) me.great.dust(at, 18, 4, 0xe8f2f6);
      me.hurtAll(s, at, r + 1, chargedShare(c, k), { fling: 0.4, toss: 1.5 }); me.great.sound('Explosion2', 100, 65, at); me.great.sound('Fire3', 95, 60, at); me.great.shake(at, 1.3, 80);
      me.over(s); me.land();
    },
    release(me, s) { s.goes = true; s.thrown = true; s.flew = s.t; s.v = V(); me.great.sound('Wind7', 90, 60, s); },
    drop(me) { me.land(); },
  },

  doom: {
    form: 'doom',
    begin(me, s, a) {
      for (const o of me.live) if (o !== s && o.id) me.fade(o, 0.4);
      const h = me.head();
      Object.assign(s, { life: s.c.life, reach: s.c.reach * footprint(spellType(s.c)), goes: true, eye: h, to: V(a.fx * 0.62, 0.78, a.fz * 0.62).normalize(), sky: 0, hole: 0, pull: 0, big: true });
      me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); me.great.sound('Darkness3', 100, 40, s); me.great.sound('Bell3', 100, 30, s); me.flash([120, 0, 0], 120, 30);
      G.ui?.toast?.(tr('종말'), 0, '#ff5a40', 2.4);
    },
    step(me, s, dt) {
      const g = me.great, m = me.combat, d = doomAt(s.t), h = s.eye = me.head();
      Object.assign(s, { sky: d.sky, hole: d.hole, pull: d.pull }); G.player.invuln = Math.max(G.player.invuln || 0, 0.3);
      me.tint(48, -56, -64, 60, d.sky); me.tint(-255, -255, -255, 0, d.dark * 2);
      if (!d.back && d.pull > 0) {
        const r = 3 + s.reach * d.pull, a = Math.random() * 6.283, q = r * Math.sqrt(Math.random()), p = V(s.x + Math.cos(a) * q, 0, s.z + Math.sin(a) * q), top = at3(s).addScaledVector(s.to, 24);
        p.y = me.floor(p.x, p.z);
        me.draw(V(s.x + s.to.x * 7, top.y, s.z + s.to.z * 7), 60, 60 * d.pull + 14, dt, { swirl: 2, eat: 4, tear: 2 + 10 * d.pull });
        if (every(s, 'rip', 0.05)) m.breach?.clods?.(at3(s), r, Math.round(2 + 7 * d.pull), null);
        if (every(s, 'pick', 0.1)) me.works?.pluck(p, 6, Math.round(10 + 40 * d.pull), { swirl: 1, up: 12, inward: 1 });
        if (every(s, 'tops', 0.24)) { const t = me.works?.peak(p.x, p.z, 5); if (t) me.works.strike(t, 0.9 + 1.6 * d.pull, V(s.to.x, 0, s.to.z), undefined, spellType(s.c)); }
        // (whole pieces of the land, round about oneself, and what stands on them)
        if (s.t > 3 && every(s, 'dig', 0.62)) {
          const n = s.dugs = (s.dugs || 0) + 1, on = n * 2.4 + s.seed, far = 7 + ((n * 7.3) % (s.reach - 7)), o = V(s.x + Math.cos(on) * far, 0, s.z + Math.sin(on) * far), wide = 3.5 + 5 * d.pull * (0.6 + 0.4 * Math.random());
          if (G.map.validW(Math.round(o.x / T - 0.5), Math.round(o.z / T - 0.5))) { o.y = me.floor(o.x, o.z); m.breakables?.sweep?.(o, wide, false, spellType(s.c)); me.works?.sink(o, wide, false, spellType(s.c)); m.breach?.chaos?.blast(o, wide, 7, spellType(s.c)); me.pit(o, wide, 'dark', { quiet: true, type: spellType(s.c) }); }
          g.shake(s, 0.3 + 0.6 * d.pull);
        }
        // (and every house in its turn, the nearest first: by the roots, and up as it is)
        if (me.works && s.t > 4 && every(s, 'house', 0.55)) {
          const o = me.works.field.houses(s.x, s.z).find(q => Math.hypot(q.x - s.x, q.z - s.z) < s.reach && !(s.houses ||= new Set()).has(q.id));
          if (o) { s.houses.add(o.id); me.works.sink(V(o.x, 0, o.z), o.r, false, spellType(s.c)); g.sound('Earth9', 85, 60, s); }
        }
        if (every(s, 'trees', 0.12)) m.breakables?.blast(p, 2.2, 1 + 4 * d.pull, undefined, spellType(s.c));
        if (every(s, 'hum', 1.1)) { g.sound('Earth4', 90, 50 + 10 * d.pull, s); g.sound('Wind2', 80, 60, s); }
        for (const { e } of g.foes(s, s.reach)) { if (!s.took?.has(e) && s.t > 3.4 && me.seize(s, e)) e.lift = (e.lift || 0) + (0.4 + 6 * d.pull) * d.pull * dt; }
        if (s.t > 7.4 && !s.took) { s.took = new Set(); for (const { e } of g.foes(s, s.reach)) { s.took.add(e); me.hurt(s, e, s.c.share, s); } }
        // then oneself
        if (d.lift > 0 && !G.vr) { const pl = G.player; if (!pl.air) me.rise(1); if (pl.air?.cheat) { pl.air.phase = 'hold'; pl.air.t = 0; pl.air.top = me.open() ? 20 * d.lift ** 1.6 : 1.6 * d.lift; } }
      }
      if (d.back && !s.back) {
        s.back = true; me.loose(s); me.whole(); for (const e of m.enemies) if (e.lift > 2) e.lift = 2;
        const a = G.player.air; if (a?.cheat) { a.y = Math.min(a.y, 7); me.land(6); }
        g.sound('Saint3', 90, 60, s);
      }
    },
    end(me) { me.land(); },
  },

  // no wall is closed about it: a house of bone and blades comes up behind its caster, and all that is in its reach is cut, over and over
  shrine: {
    form: 'shrine',
    begin(me, s) { const h = me.head(); s.r = s.c.reach; s.high = me.open() ? 8.5 : 2.6; s.turned = s.seed; me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); me.great.sound('Darkness3', 90, 60, s); me.great.sound('Bell2', 80, 40, s); },
    step(me, s) {
      const c = s.c, g = me.great;
      me.tint(6, -34, -36, 34, clamp01(s.t * 2) * (s.spent ? 0 : 1));
      if (s.held) { if (s.t > c.turn + 0.3) me.release(s); return; }
      const t = s.t - s.let;
      if (t < 0.5) return;
      const left = c.life - t;
      if (s.fast) {
        if (left > 0.35 && every(s, 'thin', 0.04)) DEEDS.shrine.thin(me, s);
        if (left > 1.1 && every(s, 'next', 0.24)) { DEEDS.shrine.cut(me, s, { w: 1.1 }); DEEDS.shrine.flay(me, s, c.share * 0.5); }
        if (left <= 1.1 && left > 0.35 && (s.wides || 0) < 7 && every(s, 'last7', 0.1)) { s.wides = (s.wides || 0) + 1; DEEDS.shrine.cut(me, s, { w: 2.3, yaw: s.wides * 0.898 + s.seed, dug: s.wides % 3 === 0, great: s.wides % 2 === 0 }); DEEDS.shrine.flay(me, s, c.share); }
      } else if (left > 0.9 && every(s, 'next', 0.95)) { for (const k of [0, 2.1, 4.2]) DEEDS.shrine.cut(me, s, { w: 2.2, yaw: s.turned + k, dug: !k, great: true }); s.turned += 0.7; DEEDS.shrine.flay(me, s, c.share * 2); }
      if (left <= 0.3 && !s.ended) {
        s.ended = true; for (const k of [0, 1.571, 3.142, 4.712]) DEEDS.shrine.cut(me, s, { w: 2.5, yaw: s.seed + k, roll: 0.12, dug: !k, great: true });
        DEEDS.shrine.flay(me, s, c.last);
        me.flash([255, 230, 225], 150, 10); me.fell(at3(s), c.reach, false, 60, 0, spellType(c)); g.sound('Sword5', 100, 50, s); g.shake(s, 0.9);
      }
      if (left <= 0) me.fade(s, 0.7);
    },
    // everyone in its reach, wherever they stand: none of it is aimed. (One who is no part of the fight, only where it can see them)
    flay(me, s, share) {
      let shown = 0;
      for (const { e } of me.great.foes(s, s.c.reach)) {
        if (!e.alive || e.hidden || !e.battle && !lineOfSight(s.x / T - 0.5, s.z / T - 0.5, e.fx, e.fy)) continue;
        me.hurt(s, e, share, s);
        if (shown++ < 8) DEEDS.shrine.line(me, s, e.worldPos(V()).add(V(0, (e.hover || 0) + (e.h || 1.8) * (0.3 + 0.5 * Math.random()), 0)), 1.3, 0.1);
      }
    },
    line(me, s, p, long, wide) { const u = V(R(), R() * 0.8, R()).normalize().multiplyScalar(long); me.add('streak', s.c, p, { from: p.clone().sub(u), to: p.clone().add(u), wide, life: 0.2, dark: Math.random() < 0.3 ? 0.9 : 0 }); },
    // (one that is seen and no more)
    thin(me, s) {
      const h = me.head(), a = Math.random() * 6.283, far = 2.5 + 20 * Math.random(), x = h.x + Math.cos(a) * far, z = h.z + Math.sin(a) * far, p = V(x, me.floor(x, z) + 0.3 + 4 * Math.random(), z);
      DEEDS.shrine.line(me, s, p, 0.8 + 0.05 * far, 0.035 + 0.002 * far);
      if (Math.random() < 0.3) me.great.sound('Sword1', 35, 120 + 30 * Math.random(), p);
    },
    // what stands there, a stretch at a time, all the way round
    cut(me, s, { w, yaw = null, roll = R() * 2.6, dug = false, great = false }) {
      if (yaw === null) yaw = s.turned += 2.4;
      const o = V(s.x, s.y + 1.4, s.z), d = V(Math.cos(yaw), 0.05 + 0.08 * R(), Math.sin(yaw)).normalize(), [a, b] = slash(d.toArray(), roll, w, 0, 0), sheet = sheetOf(o, a, b, s.c.reach, 0.16);
      if (!sheet) return;
      const A = V(...a), B = V(...b), far = 9;
      me.add('streak', s.c, o, { from: o.clone().addScaledVector(A, far), to: o.clone().addScaledVector(B, far), bend: V(...sheet.d).multiplyScalar(1.4), wide: great ? 0.3 : 0.14, life: great ? 0.5 : 0.3, dark: 0.35 });
      me.sever(s, sheet, { share: 0, dug, great }); me.great.sound('Sword5', great ? 95 : 60, great ? 60 : 110 + 30 * Math.random(), s); if (great) me.great.shake(s, 0.4);
    },
    release(me, s) { s.goes = true; s.let = s.t; s.fast = s.t >= s.c.turn; me.great.sound(s.fast ? 'Sword4' : 'Darkness5', 90, 60, s); me.great.sound('Earth9', 90, 50, s); me.great.shake(s, 0.5); },
  },

  gaze: {
    form: 'gaze',
    begin(me, s, a) { Object.assign(s, { high: 17, k: 1.7, beat: 9, wide: s.c.reach[0], face: V(-a.fx * 0.75, -0.5, -a.fz * 0.75), blows: 0 }); me.great.sound('Darkness6', 90, 50, s); if (!G.vr) s.rose = false; },
    step(me, s, dt) {
      const c = s.c, h = me.head(); s.beat += dt; s.face.set(h.x - s.x, h.y - s.y - s.high, h.z - s.z).normalize().multiplyScalar(0.8).y -= 0.35;
      me.tint(-34, -52, -26, 40, s.spent ? 0 : clamp01(s.t * 2));
      if (s.held && s.t > 0.6 && !s.rose) { s.rose = true; me.rise(c.rise); }
      if (me.combat.fracture?.active) return;
      for (const { e } of me.great.foes(s, s.wide)) if (s.blows) me.seize(s, e);
      if (s.t > 0.55 + s.blows * c.beat && (s.held || !s.blows)) {
        const n = s.blows++, k = clamp01(n / 7), r = s.wide = c.reach[0] + (c.reach[1] - c.reach[0]) * k, m = me.combat, at = at3(s);
        s.beat = 0;
        // a storey to a blow: the highest of what stands there goes flat
        const w = me.works;
        if (w) for (let i = 0; i < 5; i++) { const a = i * 1.256, d = i ? r * 0.55 : 0, top = w.peak(s.x + Math.cos(a) * d, s.z + Math.sin(a) * d, r * 0.6); if (top) me.after(0.03 * i, () => w.strike({ x: top.x, y: top.y - 0.8, z: top.z }, 2.2 + 1.2 * k, null, undefined, spellType(s.c))); }
        const wave = waveOf(c, k);
        m.breakables?.blast(at, r, 6, undefined, spellType(s.c)); if (n > 1 || !w) me.havoc(s, at, { wave, stone: n > 2 ? r : 0, kind: 'earth', deep: 0.9 + 0.75 * n, cracks: n > 2 && n % 2 ? 3 : 0, burnt: false }); me.great.douse(at, r + 0.5);
        me.hurtAll(s, at, r, c.share); for (const b of me.great.pieces()) b.pull(at3(at, -6), r + 7, 400, 0.02);
        if (w && n <= 1) me.shock(s, at, blastPlan(s.c, wave).front.outer, wave[1], wave[2]);
        me.great.dust(at, 5, 2.4); me.great.sound('Earth9', 95, 55 + 5 * n, at); me.great.sound('Blow8', 90, 50, at); me.great.shake(at, 0.8, 60); m.breach?.chunks?.blast(at, r, 4);
      }
      if (!s.held && s.blows) { me.fade(s, 0.7); me.land(4); }
      if (s.held && s.t > c.most) me.release(s);
    },
    release(me, s) { s.goes = true; if (s.blows) { me.fade(s, 0.7); me.land(4); } },
    drop(me) { me.land(4); },
  },

  spear: {
    form: 'spear',
    begin(me, s, a) { Object.assign(s, { go: 0, n: s.c.rings, way: a.d.clone() }); me.great.sound('Thunder9', 60, 130, s); },
    step(me, s, dt) {
      const c = s.c;
      if (s.held) {
        const a = me.aim(c.range), h = me.head(), l = Math.hypot(a.d.x, a.d.z) || 1;
        s.go = grown(s); if (s.t > 0.4 && !s.rose) { s.rose = true; me.rise(c.rise); }
        me.put(s, V(h.x + a.fx * 1.9 - a.d.z / l * 0.95, h.y + 0.85, h.z + a.fz * 1.9 + a.d.x / l * 0.95)); s.way.copy(a.p).sub(at3(s)).normalize();
        me.tint(-26, -20, 8, 30, s.go);
        if (every(s, 'hum', 0.45 - 0.2 * s.go)) me.great.sound('Thunder1', 45 + 30 * s.go, 120, s);
        return;
      }
      if (s.set) return;
      let hit = null;
      if (!fly(me, s, dt, p => (hit = me.body(p, 0.35) || (me.solid(p) ? 'end' : null))) && s.t - s.flew < 2.5) return;
      const k = s.go, at = V(s.x, me.floor(s.x, s.z), s.z), r = 3 + 5.5 * k;
      s.set = true; s.life = s.t + 1.5; me.put(s, V(s.x, hit === 'end' ? s.y : at.y + 1.2, s.z)); me.land(6);
      me.hurtAll(s, at, 1.4, c.share * 0.4); me.great.sound('Sword5', 90, 60, at); me.great.shake(at, 0.3, 40);
      // and the sky comes down along it
      for (let i = 0; i < 3 + Math.round(3 * k); i++) me.after(0.28 + 0.13 * i, () => me.bolt(s, V(at.x + (i ? R() * r : 0), at.y, at.z + (i ? R() * r : 0)), { k: i ? 0.8 : 1.2 + k, dig: i ? 0.5 : 0, high: 30 }));
      me.after(0.34, () => {
        me.flash([215, 230, 255], 130 + 60 * k, 16); me.havoc(s, at, { wave: waveOf(c, k), cracks: Math.round(3 + 4 * k) }); me.spread(s, at, r + 0.6); me.kindle(s, at, r + 1.5);
        if (me.combat.groundMagic?.on) for (let i = 0; i < 3; i++) { const a = i * 2.1 + s.seed, p = V(at.x + Math.cos(a) * r, 0, at.z + Math.sin(a) * r); p.y = me.floor(p.x, p.z); me.combat.groundMagic.burst(blowOf(FIRE, FIRE.share * 0.25), p, 1.6); }
        me.hurtAll(s, at, r + 0.6, c.share * (0.25 + 0.6 * k), { fling: 0.25 + 0.25 * k, toss: 1 }); me.throwOut(at, 5, 9); me.great.sound('Explosion2', 90, 90, at); me.great.shake(at, 0.5 + 0.5 * k, 50);
      });
    },
    release(me, s, a) { s.flies = true; shoot(me, s, a, s.c.speed); s.way.copy(s.v).normalize(); me.great.sound('Wind7', 95, 80, s); me.great.sound('Thunder4', 80, 120, s); },
    drop(me) { me.land(5); },
  },

  constellation: {
    form: 'stars',
    begin(me, s) { Object.assign(s, { list: [], darts: [] }); me.great.sound('Saint1', 60, 150, s); },
    step(me, s, dt) {
      const c = s.c, h = me.head();
      if (!s.goes) me.put(s, h);
      if (s.held) {
        const { o, d } = me.ray(), p = o.clone().addScaledVector(d, c.off), last = s.list[s.list.length - 1];
        if (s.list.length < c.most && (!last || Math.hypot(p.x - last.x, p.y - last.y, p.z - last.z) > c.apart)) {
          s.list.push({ x: p.x, y: p.y, z: p.z, at: s.t, tone: Math.random() }); me.great.sound('Bell1', 35, 90 + (s.list.length * 7) % 60, p); G.input.haptic?.('right', 0.2, 25);
        }
        return;
      }
      // each looses its own, one after another
      const open = s.list.find(o => !o.out);
      if (open && every(s, 'next', c.volleyInterval)) {
        open.out = s.t; const a = me.aim(40), v = a.p.clone().sub(at3(open)).normalize().multiplyScalar(c.speed * 0.6).add(V(R(), 0.35 + R(), R()).multiplyScalar(13));
        s.darts.push({ p: at3(open), v, tone: open.tone, t: 0, to: a.p.clone() }); me.great.sound('Bow1', 45, 140 + 10 * Math.random(), open);
      }
      const foes = s.darts.length ? me.great.foes(h, 34).map(o => o.e).filter(e => e.alive && !e.hidden && (e.battle || e.fieldSymbol?.ordinary || G.sandbox?.active)) : [], m = me.combat, w = V(), p0 = V();
      s.darts = s.darts.filter((q, i) => {
        q.t += dt;
        if (!q.e?.alive) q.e = foes.length ? foes[(i * 7) % Math.min(foes.length, 6)] : null;
        if (q.e) { q.e.worldPos(w); w.y += (q.e.hover || 0) + (q.e.lift || 0) * T + q.e.h * 0.55; } else w.copy(q.to);
        w.sub(q.p); const far = w.length(); w.multiplyScalar(c.speed / (far || 1)); q.v.lerp(w, Math.min(1, (1.5 + 7 * q.t) * dt)); if (!q.e && far < 1.2) q.v.copy(w);
        const n = Math.max(1, Math.ceil(q.v.length() * dt / 0.35));
        for (let k = 0; k < n; k++) {
          q.p.addScaledVector(q.v, dt / n);
          const e = q.t > 0.05 && me.body(q.p, 0.2), what = !e && q.t > 0.05 && (me.solid(q.p) || me.tall(q.p));
          if (!e && !what) continue;
          if (e) me.hurt(s, e, c.share, q.p);
          m.spawnGlow?.(q.p.clone(), { color: 0xd8c8ff, size: 0.55, life: 0.18, grow: 2 });
          if (what && what !== 'out') { p0.copy(q.p); if (what === 'stone') me.works.strike({ ...p0 }, 0.36, { ...q.v }, undefined, spellType(s.c)); else { m.breakables?.blast(p0, 0.45, 1.2, undefined, spellType(s.c)); if (what === 'floor' && i % 4 === 0) m.breach?.mark?.({ x: p0.x, z: p0.z }, 0.35, 'holy'); else if (what === 'wall') m.breach?.stain?.(p0, 0.6, 'holy'); } }
          if (i % 3 === 0) me.great.sound('Flash1', 40, 140, q.p);
          return false;
        }
        return q.t < 3.5;
      });
      if (!open && !s.darts.length) me.fade(s, 0.3);
    },
    release(me, s) { s.goes = true; s.free = false; },
  },

  vermilion: {
    form: 'ember',
    begin(me, s, a) {
      if (me.time - me.shotAt > 1.6) me.shots = 0;
      me.shotAt = me.time; s.big = ++me.shots >= s.c.count; s.r = s.big ? 0.22 : 0.06; toHand(me, s); shoot(me, s, a, s.c.speed * (s.big ? 0.8 : 1));
      me.great.sound(s.big ? 'Darkness3' : 'Fire1', s.big ? 90 : 60, s.big ? 90 : 150, s); if (s.big) { me.shots = 0; me.cool = s.c.rest; me.flash([60, 0, 0], 120, 10); }
      G.input.haptic?.('right', s.big ? 0.8 : 0.3, 30);
    },
    step(me, s, dt) {
      if (!fly(me, s, dt, p => meet(me, p, s.r + 0.1)) && s.t < 2.5) return;
      const c = s.c, r = s.big ? c.great : c.reach, at = { x: s.x, y: s.y, z: s.z };
      me.blaze(s, at, s.big ? 1.8 : 0.5); if (s.big) me.havoc(s, at, { wave: waveOf(c), kind: 'fire', fire: 5.5, cracks: 4 }); else me.wreck(s, at, r * 0.8, 4, { dig: at.y - me.floor(at.x, at.z) < 1.5 ? 1 : 0, stone: 1.5, kind: null, high: 0.3 });
      me.hurtAll(s, at, r, s.big ? c.last : c.share, { fling: s.big ? 0.4 : 0.05, toss: s.big ? 1.2 : 0 });
      if (s.big) { me.flash([255, 30, 20], 150, 12); me.after(0.09, () => me.flash([0, 0, 0], 170, 10)); me.throwOut(at, 8, 12); }
      me.great.sound(s.big ? 'Explosion2' : 'Fire3', s.big ? 100 : 55, s.big ? 70 : 130, at); me.great.shake(at, s.big ? 0.9 : 0.12, 30); me.over(s);
    },
  },

  nadir: {
    form: 'nadir',
    begin(me, s, a) { const h = me.head(); Object.assign(s, { go: 0, n: s.c.rings, eye: h, to: a.at.clone() }); me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); me.great.sound('Darkness4', 80, 90, s); },
    step(me, s, dt) {
      const c = s.c, h = s.eye = me.head(), pl = G.player;
      if (s.held) {
        s.go = grown(s); const a = me.aim(c.range); s.to.copy(a.at); me.put(s, V(h.x, me.floor(h.x, h.z), h.z)); me.tint(-44, -34, 14, 20, s.go);
        if (s.t > c.short) { if (!s.rose) { s.rose = true; me.rise(c.rise); } me.draw(at3(s, 1.5), 6, 15, dt, { swirl: 5, up: 8, tear: 0 }); if (!me.combat.fracture?.active && every(s, 'rip', 0.12)) me.combat.breach?.clods?.(at3(s), 3.5, 3, null); }
        if (every(s, 'hum', 0.4)) me.great.sound('Thunder1', 45 + 30 * s.go, 80, s);
        return;
      }
      if (!s.fall) return;
      // down: along the straight line, fast
      s.down = Math.min(1, s.down + dt / 0.32); const k = s.down ** 1.6, x = s.a.x + (s.b.x - s.a.x) * k, y = s.a.y + (s.b.y - s.a.y) * k;
      pl.teleportTo(x, y); if (s.up > 0 && !G.vr) pl.air = { y: s.up * (1 - k), from: 0, top: s.up * (1 - k), t: 0, phase: 'hold', cheat: true };
      pl.invuln = Math.max(pl.invuln || 0, 0.4);
      if (s.down < 1) return;
      pl.air = null; const p = me.head(), at = V(p.x, me.floor(p.x, p.z), p.z), g = s.go, r = 4 + 9 * g;
      // (whatever stood over it is burst outward, storey by storey)
      if (me.works) for (let i = 0; i < 7; i++) me.after(0.03 * i, () => me.works?.strike(V(at.x, at.y + 1.5 + 2.6 * i, at.z), 2.6 + 3 * g, null, undefined, spellType(s.c)));
      me.flash([150, 190, 255], 120 + 70 * g, 16); me.havoc(s, at, { wave: waveOf(c, g), cracks: Math.round(4 + 4 * g) }); me.after(0.3, () => { me.spread(s, at, r); me.kindle(s, at, r + 1); }); me.blaze(s, at, 1.2 + 2 * g);
      for (let i = 0; i < 4; i++) me.after(0.05 + 0.07 * i, () => { const a = i * 1.571 + s.seed; me.bolt(s, V(at.x + Math.cos(a) * r * 0.8, at.y, at.z + Math.sin(a) * r * 0.8), { k: 0.8, dig: 0 }); });
      me.hurtAll(s, at, r + 1, chargedShare(c, g), { fling: 0.45, toss: 1.6 }); me.throwOut(at, 12, 14); me.great.sound('Explosion2', 100, 60, at); me.great.sound('Earth9', 95, 60, at); me.great.shake(at, 1.1, 30); me.fade(s, 0.25);
    },
    release(me, s, a) {
      const pl = G.player, c = s.c;
      if (s.t < c.short) {
        // only a leap, the way one looks
        me.fade(s, 0.2); if (!pl.canMove()) return;
        pl.jumpV = 7; pl.knockback(a.fx, a.fz, 6); me.shock(s, s, 4, 0.5, 1.2); me.great.sound('Wind7', 80, 110, s); return;
      }
      const pc = G.map.playerChar, b = me.walk(a.at);
      Object.assign(s, { goes: true, fall: true, down: 0, a: { x: pc.fx, y: pc.fy }, b, up: pl.air?.y || 0, to: V((b.x + 0.5) * T, 0, (b.y + 0.5) * T) }); s.to.y = me.floor(s.to.x, s.to.z); me.great.sound('Wind5', 95, 130, s);
    },
    drop(me) { me.land(6); },
  },

  lightning: {
    form: 'charge',
    begin(me, s, a) { toHand(me, s); s.r = 0.12; s.life = 0.18; s.goes = true; me.bolt(s, a.at, { share: s.c.share, k: 1.25, dig: 1.1 }); G.input.haptic?.('right', 0.6, 50); },
  },

  ward: {
    form: 'bubble',
    begin(me, s) { s.k = s.c.reach; me.great.sound('Barrier', 80, 110, s); DEEDS.ward.step(me, s); },
    step(me, s, dt = 0) {
      const h = me.head(), c = s.c, m = me.combat; me.put(s, V(h.x, h.y - 0.35, h.z)); s.parry = (s.parry ?? 9) + dt;
      if (s.spent) return;
      if (m.fracture?.active) return;
      G.player.invuln = Math.max(G.player.invuln || 0, 0.12);
      for (const p of m.projectiles) {
        if (p.owner !== 'enemy' || p.life <= 0 || p.warded || p.mesh.position.distanceTo(at3(s)) > c.reach + 0.35 + (p.vel?.length() || 0) * 0.03) continue;
        s.parry = 0;
        if (s.t < c.parry && p.enemy && p.skill) { m.reflectOntoEnemy(p.enemy, p.skill, { shot: p }); me.great.sound('Reflection', 90, 110, s); me.great.shake(s, 0.25); }
        else { p.warded = true; p.life = 0; p.struck = true; m.spawnGlow?.(p.mesh.position.clone(), { color: 0x9adfff, size: 0.7, life: 0.25, grow: 1.8 }); me.great.sound('Barrier', 70, 140, s); }
      }
      // (held against someone it puts them off)
      if (every(s, 'push', 0.2)) for (const { e, d } of me.great.foes(s, c.reach + 0.2)) { me.great.fling(e, s, d, 0.09); if (s.t < c.parry && !s.shoved) { s.shoved = true; me.hurt(s, e, c.share, s); } }
      if (s.held && s.t > c.most) me.release(s);
      if (!s.held && s.t >= c.least) me.fade(s, 0.25);
    },
    release(me, s) { s.goes = true; },
  },

  rampart: {
    form: 'rampart',
    begin(me, s, a) {
      const c = s.c, from = me.head(), d = Math.max(2.6, Math.hypot(a.at.x - from.x, a.at.z - from.z)), at = V(from.x + a.fx * d, 0, from.z + a.fz * d);
      const list = [];
      for (let i = 0; i < c.n; i++) {
        const w = (i - (c.n - 1) / 2) * c.wide, bow = -0.045 * w * w, x = at.x - a.fz * w + a.fx * bow, z = at.z + a.fx * w + a.fz * bow, y = me.floor(x, z), cx = Math.round(x / T - 0.5), cy = Math.round(z / T - 0.5);
        if (!G.map.validW(cx, cy) || G.solidTopAt?.(cx, cy) > -Infinity || POND.at?.(x, z)) continue;
        list.push({ x, z, y, t: 0.05 * Math.abs(i - (c.n - 1) / 2), k: 0.85 + 0.35 * Math.random(), a: Math.random() * 6, lean: R() * 0.12 });
      }
      const old = me.live.filter(o => o.id === 'rampart' && o !== s); if (old.length > 2) old[0].life = Math.min(old[0].life, old[0].t + 0.7);
      Object.assign(s, { goes: true, free: false, made: me.time, list, high: c.high, life: list.length ? c.life : 0.01 }); me.put(s, V(at.x, me.floor(at.x, at.z), at.z));
      me.great.sound('Earth3', 95, 80, s); me.great.sound('Earth4', 80, 90, s); me.great.shake(s, 0.4);
      for (const p of list) me.after(p.t, () => {
        me.combat.breach?.clods?.(p, 0.8, 5, null); me.great.dust(p, 1, 0.9); me.combat.breakables?.blast(V(p.x, p.y, p.z), 0.6, 4, undefined, spellType(s.c)); me.works?.strike({ x: p.x, y: p.y + 0.6, z: p.z }, 0.6, null, undefined, spellType(s.c));
        for (const { e, d: q } of me.great.foes(p, 0.7)) { me.great.toss(e, 1.3); me.great.fling(e, p, q, 0.2); if (!s.hit?.has(e)) { (s.hit ||= new Set()).add(e); me.hurt(s, e, c.share, p); } }
      });
    },
    // it stops foes and what they throw (not oneself)
    step(me, s) {
      if (s.life - s.t < 0.6) return;
      me.bar(s, s.list.filter(p => !p.gone && s.t > p.t + 0.1));
    },
  },
  // (the ten of power-magic.js)
  ...POWERS,
  // (the eight of wonder-magic.js)
  ...WONDERS, ...LEGENDS, ...LAWS,
});
const FIRE = cheatOf('fire');
// (shown anew: its look has become another's)
CheatMagic.prototype.again = function again(s) { this.view?.shed?.(s); };
