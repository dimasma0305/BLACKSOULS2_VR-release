// The great spells (setting: greatSpells; always in the sandbox): BLACK SOULS II's own skills, each shown as what it is - a
// spell of darkness a black hole, a storm a storm, a healing light a garden that mends the ground (world/great-forms.js says
// which is which and has the numbers, world/great-view.js draws them). They are used like any skill, and what they do to a
// foe is the skill's own: the game's damage, element, states and MP, and as many blows as it always had (blow) - only
// when and where each falls follows the form. A boss is struck but never moved; nothing goes through a wall. What breaks
// around, breaks only where those settings are on. Not in co-op, nor on a stage play's stage.
//   cast: goes instead of the shot (DEEDS) - lands: where a blow of the game's own has landed - gives: on whoever is helped
import * as THREE from 'three';
import { G, magicOn } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { lineOfSight, resolveCircle } from '../world/collision.js';
import { CAST, FORMS, GIFT, LAND, beside, blowsOf, cutHeight, emblemOf, formOf, holePull, holeSize, lead, sizeOf, strewn, tornadoCarry, tornadoStep } from '../world/great-forms.js';
import { GreatView } from '../world/great-view.js';
import { COLORS, greatForm, skillFlavor } from '../game/skilljudge.js';
import { shotStyleOf } from './shotlooks.js';
import { signature } from './spellart.js';

const R = () => Math.random() - 0.5, MOST = 36;
const at3 = (s, y = 0) => new THREE.Vector3(s.x, (s.y || 0) + y, s.z);
const EMBLEM = [[0xff5a28, 0xffd890], [0x5a90ff, 0xe8e0c0], [0xa060ff, 0xc8f0ff], [0x50e0a8, 0xf0fff0], [0xffc040, 0xfff6d8]];
const GIFTS = { garden: [0x9adf50, 0xffe890], dawn: [0xffd880, 0xffffff], spring: [0x3a90ff, 0xc8f4ff], cleanse: [0x80f0c0, 0xffffff] };
const WHIRL = { fire: [0xd83a08, 0xffb040], ice: [0x6fb4dc, 0xf0fbff], wet: [0x1f5f8f, 0xcfeaf6], water: [0x1f5f8f, 0xcfeaf6], thunder: [0x2c2f4c, 0xe8ecff] };

export class GreatSpells {
  constructor(combat, { view = root => new GreatView(root) } = {}) {
    this.combat = combat; this.makeView = view; this.view = null;
    this.live = []; this.seen = new Map(); this.time = 0; this.known = new WeakMap();
  }
  get on() { return magicOn('greatSpells') && !G.coop?.active && !!G.map?.grid && !G.terrain?.set; }
  // a skill's form, or null
  form(obj) {
    if (!obj || obj.__class === 'RPG::Item' || 'itype_id' in obj) return null;
    let f = this.known.get(obj);
    if (f === undefined) {
      const flavor = skillFlavor(obj);
      f = formOf(obj, { style: shotStyleOf(obj), known: greatForm(obj), brings: flavor === COLORS.poison ? 'poison' : flavor === COLORS.sleep ? 'sleep' : null });
      this.known.set(obj, f);
    }
    return f;
  }
  goes(obj) { return this.on && !!CAST[this.form(obj)]; }

  // ---- begun -----------------------------------------------------------------------------------------------
  // one more under way: its colours and turn are the skill's own signature (spellart.js)
  add(form, obj, at, more = {}) {
    const sig = signature(obj, this.combat.artStyle?.(obj) || shotStyleOf(obj)), flavor = !obj.damage?.type && obj.scope < 7 && skillFlavor(obj);
    const tint = GIFTS[form] || (['bless', 'curse'].includes(form) ? EMBLEM[emblemOf(obj)] : null);
    const s = { form, obj, t: 0, k: 1, x: at.x, y: at.y || 0, z: at.z, life: FORMS[form].life, ca: sig.a, cb: sig.b, arms: sig.arms, turn: sig.turn, seed: sig.seed + Math.random(), emblem: emblemOf(obj), ...more };
    if (tint) { s.ca = new THREE.Color(tint[0]); s.cb = new THREE.Color(tint[1]); if (form === 'curse') s.ca.lerp(new THREE.Color(0x200838), 0.45); }
    else if (flavor) { s.ca = new THREE.Color(flavor); s.cb = s.ca.clone().lerp(new THREE.Color(0xffffff), 0.45); }
    if (this.live.length >= MOST) this.over(this.live.find(o => !o.deed) || this.live[0]);
    this.live.push(s);
    return s;
  }
  // a skill paid for and let go. aim: { point, dir, enemy }; hold: how long it was held (the sandbox); foes: those a menu's
  // cast was for. Whether it goes this way (else: the shot, as always)
  cast(obj, { from, aim, hold = 0, foes = null }) {
    if (!this.goes(obj)) return false;
    const c = this.combat, form = this.form(obj), head = G.player.headWorld(new THREE.Vector3()), dir = aim.dir.clone().setY(0), blows = blowsOf(obj);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    const slope = aim.dir.y / dir.length();
    dir.normalize();
    const enemy = aim.enemy || this.met(head, dir, slope, aim.point), at = enemy ? enemy.worldPos(new THREE.Vector3()) : aim.point.clone();
    at.y = this.floor(at.x, at.z);
    const s = this.add(form, obj, at, { deed: true, k: sizeOf(hold), from: from.clone(), dx: dir.x, dz: dir.z, scope: obj.scope, target: enemy, foes, each: blows.each, left: blows.all, done: new Map(), menu: c._menuWeaponContext || null });
    DEEDS[form].begin?.(this, s, { head, dir });
    return true;
  }
  // the first one stood in the way one looks, though one looks over its head (a hollow is lower than the eye)
  met(head, dir, slope, point) {
    const way = { x: head.x, z: head.z, dx: dir.x, dz: dir.z }, far = beside(way, point.x, point.z).along;
    return this.foes(head, far).map(o => ({ ...o, ...beside(way, (o.e.fx + 0.5) * T, (o.e.fy + 0.5) * T) }))
      .find(o => o.along > 0 && o.along < far && o.off < (o.e.hr || 0) * T + 0.4 && head.y + slope * o.along - (this.feet(o.e).y + (o.e.hover || 0) + o.e.h) < 1.2 && this.clearWay(head, this.feet(o.e)))?.e || null;
  }
  // where a blow of the game's own landed (e: on whom), or its shot ended: only seen - and a great cut cuts
  lands(obj, at, r = 1, e = null) {
    if (!this.on) return;
    const form = this.form(obj), name = CAST[form] ? { hole: 'implode', stars: 'nova', beam: 'nova', rain: 'nova', moon: 'drain', inferno: 'pillar', swarm: 'implode', breath: 'nova' }[form] : LAND[form] ? form : null;
    if (!name) return;
    // (once for a spell on everyone, once each for the others, however many times it strikes)
    const key = obj.scope === 2 || !e ? obj : e;
    if (this.time - (this.seen.get(key) ?? -9) < 0.3) return;
    if (this.seen.size > 60) this.seen.clear();
    this.seen.set(key, this.time);
    const floor = this.floor(at.x, at.z), look = LAND[name], head = G.player.headWorld(new THREE.Vector3());
    const dir = G.player.forwardVec().clone().setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    dir.normalize();
    const s = this.add(name, obj, { x: at.x, y: floor, z: at.z }, { k: Math.max(0.45, r / look.reach), foe: e, up: e ? (e.hover || 0) + e.h * 0.5 : 0.4, dx: dir.x, dz: dir.z });
    if (name === 'cut') this.cut(s, head);
    if (name === 'thrust') Object.assign(s, { x: head.x, y: head.y - 0.45, z: head.z, k: 1, len: Math.max(LAND.thrust.reach, Math.hypot(at.x - head.x, at.z - head.z) + 1.5) });
    if (name === 'sweep') Object.assign(s, { x: head.x, y: this.floor(head.x, head.z), z: head.z, k: 1 });
    if (name === 'quake') this.quake(s, r);
  }
  // a skill that helps, used on oneself (or the party): its light on each of them, and what it does for the place
  gives(obj) {
    if (!this.on) return;
    let form = this.form(obj);
    if (!GIFT[form] && form !== 'nova') return;
    const head = G.player.headWorld(new THREE.Vector3()), me = { x: head.x, y: this.floor(head.x, head.z), z: head.z };
    const s = this.add(form, obj, me, { mine: true });
    if (obj.scope === 7 || obj.scope === 8 || obj.scope === 10) for (const al of this.combat.allies?.struckable?.() || []) {
      if (!al.remote) this.add(form === 'garden' || form === 'dawn' ? 'spring' : form, obj, { x: (al.fx + 0.5) * T, y: this.floor((al.fx + 0.5) * T, (al.fy + 0.5) * T), z: (al.fy + 0.5) * T }, { k: 0.6 });
    }
    if (form === 'garden' || form === 'dawn') { this.mend(s, GIFT.garden.reach); this.sound('Saint3', 70, 110, s); }
    if (form === 'cleanse' || form === 'spring') this.douse(s, FORMS[form].reach);
    G.scenery?.gust(at3(s), 3);
  }

  // ---- helpers ---------------------------------------------------------------------------------------------
  floor(x, z) { return G.floorAt(x / T - 0.5, z / T - 0.5); }
  clearWay(a, b) { return lineOfSight(a.x / T - 0.5, a.z / T - 0.5, b.x / T - 0.5, b.z / T - 0.5); }
  sound(name, volume, pitch, at) { G.audio?.playSe(G.seAt(name, volume, pitch), new THREE.Vector3(at.x, at.y ?? 0, at.z)); }
  // where one looks now, kept within `range` m
  look(range = 14) {
    const aim = this.combat.readyAim(), head = G.player.headWorld(new THREE.Vector3()), p = aim.point.clone(), d = Math.hypot(p.x - head.x, p.z - head.z);
    if (d > range) { p.x = head.x + (p.x - head.x) * range / d; p.z = head.z + (p.z - head.z) * range / d; p.y = this.floor(p.x, p.z); }
    return p;
  }
  // from the hand, or near enough to it
  hand(s) { const h = G.player.headWorld(new THREE.Vector3()); return s.from.set(h.x + s.dx * 0.4 - s.dz * 0.28, h.y - 0.38, h.z + s.dz * 0.4 + s.dx * 0.28); }
  // the way as far as nothing stands in it, m
  open(from, s, most) { let d = 0; while (d < most && this.clearWay(from, { x: from.x + s.dx * (d + 0.6), z: from.z + s.dz * (d + 0.6) })) d += 0.5; return Math.max(0.8, d); }
  foes(at, r) {
    return this.combat.allTargets().map(e => ({ e, d: Math.hypot((e.fx + 0.5) * T - at.x, (e.fy + 0.5) * T - at.z) })).filter(o => o.d < r + (o.e.hr || 0) * T).sort((a, b) => a.d - b.d);
  }
  feet(e) { return { x: (e.fx + 0.5) * T, y: this.floor((e.fx + 0.5) * T, (e.fy + 0.5) * T), z: (e.fy + 0.5) * T }; }
  // one that is struck but stays where it is: a boss, one that holds its place, a rider, one up in the sky, a duel's
  heavy(e) { const c = this.combat; return !!(e.boss || e.stationary || e.pair || e.sky || e.diving || e.landing || e.puppet || c.inDuel(e) || G.theater?.holds?.(e)); }
  // moved without going through anything (as a blow's push - combat.js)
  shift(e, fx, fy) {
    const m = G.map;
    if (!m.walkable(m.wrapX(Math.round(e.fx)), m.wrapY(Math.round(e.fy))) || !lineOfSight(e.fx, e.fy, fx, fy)) return false;
    [e.fx, e.fy] = resolveCircle(fx, fy, Math.min(e.r || 0.3, 0.45));
    return true;
  }
  // carried by a spell this moment: it does nothing of its own (combat.js enemyAI)
  holds(e) { return !!e.swept; }
  free(e, s) { if (e.swept === s) e.swept = null; }
  // thrown off from a place: k tiles a frame at first, slowing (combat.js knock)
  fling(e, at, d, k) {
    if (!e.alive || !e.battle || this.heavy(e)) return;
    const a = d > 0.05 ? Math.atan2((e.fy + 0.5) * T - at.z, (e.fx + 0.5) * T - at.x) : Math.random() * 6.283;
    e.knock.x += Math.cos(a) * k; e.knock.y += Math.sin(a) * k;
  }
  // up off its feet: it comes down by itself (combat.js updateEnemies)
  toss(e, up) { if (e.alive && e.battle && !this.heavy(e) && !e.swept) e.lift = Math.max(e.lift || 0, up); }

  // One of the skill's own blows on those within r m of a place - on everyone there who has not had all of theirs, or, a
  // skill on one or on some at random, on one of them while there are any left. Never more than the game gives it.
  // Returns those struck at
  blow(s, at, r, who = this.foes(at, r).map(o => o.e)) {
    let hit = [];
    if (s.scope === 2) hit = who.filter(e => (s.done.get(e) || 0) < s.each);
    else if (s.left > 0 && who.length) hit = [who.includes(s.target) ? s.target : who[s.scope === 1 ? 0 : Math.floor(Math.random() * who.length)]];
    for (const e of hit) { s.done.set(e, (s.done.get(e) || 0) + 1); s.left--; this.strike(s, e, at); }
    return hit;
  }
  strike(s, e, at) {
    const c = this.combat, hit = () => c.applyUsableToEnemy(e, s.obj, new THREE.Vector3(at.x, at.y || 0, at.z), { seen: true });
    if (e.alive && !e.hidden) { if (s.menu) c.withMenuWeapon(s.menu, hit); else hit(); }
  }
  // it ends: whoever it was aimed at has what is still coming to them
  settle(s) {
    const owed = s.scope === 2 ? s.foes || [] : s.target ? [s.target] : [];
    for (const e of owed) for (let n = s.scope === 2 ? s.each - (s.done.get(e) || 0) : s.left; n > 0 && e.alive && !e.hidden; n--) { s.left--; this.strike(s, e, s); }
    s.left = 0; s.foes = null;
  }
  // its element on the ground, and what stands there: things, stones and walls (dig: the ground too)
  ground(s, at, r) { this.combat.groundMagic?.burst(s.obj, at3(at), r); }
  smash(at, r, power, dig = 0) {
    const c = this.combat;
    c.breakables?.blast(at3(at), r, power);
    if (dig) c.breach?.blast(at3(at), dig, power);
    G.sandbox?.works?.blast(at3(at, 0.6), r, power);
    G.scenery?.gust(at3(at), r * 2);
  }
  pieces() { return [this.combat.breakables?.debris, this.combat.breach?.debris, G.sandbox?.works?.debris].filter(Boolean); }
  shake(at, k = 1, far = 14) {
    const head = G.player.headWorld(new THREE.Vector3());
    if (Math.hypot(head.x - at.x, head.z - at.z) < far) { G.screen?.hitShake?.(new THREE.Vector3(head.x - at.x, 0, head.z - at.z), k, 0.35); G.input?.haptic?.('right', Math.min(1, k), 140); }
  }
  dust(at, n, size, color = 0x7a6e60) {
    for (let i = 0; i < n; i++) this.combat.spawnGlow?.(new THREE.Vector3(at.x + R() * size, at.y + 0.3, at.z + R() * size), { color, size, life: 1.2, grow: 2, normal: true, grav: -0.3, opacity: 0.35, vel: new THREE.Vector3(R() * 3, 0.8 + Math.random(), R() * 3) });
  }
  // what lies on the ground about a place
  under(s) {
    const g = this.combat.groundMagic;
    if (!g?.on) return null;
    const x = s.x / T - 0.5, y = s.z / T - 0.5;
    return g.field.kindAt(x, y) || (g.field.env?.at(Math.round(x), Math.round(y))?.water ? 'water' : null);
  }
  // fire, ice and wet about a place gone; burnt: the scorched grass stands again too
  douse(at, r, burnt = false) {
    const f = this.combat.groundMagic?.on && this.combat.groundMagic.field;
    if (!f) return;
    let n = 0;
    const near = o => Math.hypot((G.map.nearX?.(o.x, at.x / T - 0.5) ?? o.x) + 0.5 - at.x / T, (G.map.nearY?.(o.y, at.z / T - 0.5) ?? o.y) + 0.5 - at.z / T) * T < r;
    for (const list of burnt ? [f.cells, f.scorched] : [f.cells]) for (const [k, o] of [...list]) if (near(o)) { list.delete(k); n++; }
    if (n) f.revision++;
  }
  // what was burnt, broken or dug there is whole again
  mend(at, r) {
    this.douse(at, r, true);
    if (this.combat.breach?.on) this.combat.breach.fill?.(at.x, at.z, r);
    if (this.combat.breakables?.on) this.combat.breakables.regrow?.(at.x, at.z, r);
    G.sandbox?.works?.regrow(at.x, at.z, r);
  }
  // a great cut along where one looks: its MP is how far it goes, and the greatest leave a ravine behind them
  cut(s, head) {
    const C = LAND.cut, mp = s.obj.mp_cost || 0, len = this.open(head, s, Math.min(16, (s.obj.scope === 2 ? 10 : 7) + mp * 0.2));
    Object.assign(s, { x: head.x + s.dx * 0.6, z: head.z + s.dz * 0.6, k: 1, side: s.turn, len, high: C.high });
    s.y = this.floor(s.x, s.z);
    const on = (x, z) => { const b = beside(s, x, z); return b.along > 0 && b.along < len + 1.5 && b.off < C.wide; }, low = -s.side;
    const n = G.sandbox?.works?.slice(on, (x, z) => cutHeight(s, x, z), { x: s.x + s.dx * 5, y: s.y + C.high, z: s.z + s.dz * 5 }, { x: -s.dz * low * 2.1, y: 0.4, z: s.dx * low * 2.1 }) || 0;
    for (let d = 1.6; d <= len; d += C.dig) {
      const at = { x: s.x + s.dx * d, z: s.z + s.dz * d };
      at.y = this.floor(at.x, at.z);
      this.combat.breakables?.blast(at, 1.1, 5);
      // (a building has been cut already: only the ground here)
      if (mp >= 25) { if (G.sandbox?.works) this.combat.breach?.crater(at3(at), 0.8, true); else this.combat.breach?.blast(at3(at), 0.8, 4); }
      G.scenery?.gust(at3(at), 3);
    }
    if (n > 30) this.sound('Earth9', 85, 70, s);
    if (mp >= 25) this.shake(s, 0.7);
  }
  // stone thrust up all about a place
  quake(s, r) {
    const Q = LAND.quake, n = 10, reach = s.obj.scope === 2 ? r : 0.9;
    s.k = 1;
    s.list = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + s.seed, d = reach * (0.65 + 0.4 * (i % 2)); return { x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d, t: 0.03 * i, k: (0.6 + 0.5 * Math.random()) * Math.min(1, 0.5 + reach / 4), a: a * 3, lean: R() * 0.5 }; })
      .filter(p => this.clearWay(s, p)).map(p => ({ ...p, y: this.floor(p.x, p.z) }));
    for (const { e } of this.foes(s, reach)) this.toss(e, 0.7);
    if (reach > 1.5) { this.smash(s, reach, 3); for (const p of s.list) if (Math.random() < 0.4) this.dust(p, 1, 0.9); this.shake(s, 0.7); }
    this.sound('Earth3', 75, 100, s);
    s.high = Q.high;
  }

  // ---- each frame ------------------------------------------------------------------------------------------
  over(s) { if (!s || s.gone) return; s.gone = true; if (s.deed) { DEEDS[s.form].end?.(this, s); } if (s.held) for (const e of s.held.keys()) this.free(e, s); }
  clear() {
    for (const e of this.combat.enemies || []) if (e.swept) e.swept = null;
    this.live = []; this.seen.clear();
    this.view?.dispose(); this.view = null;
  }
  // what two that meet make: lightning runs down a storm, a black hole swallows one and grows
  meet() {
    const winds = this.live.filter(s => s.form === 'tornado' && !s.gone);
    for (const w of winds) for (const o of this.live) {
      if (o === w || o.gone) continue;
      const d = Math.hypot(o.x - w.x, o.z - w.z);
      if (o.form === 'thunder' && w.whirl !== 'thunder' && o.t > CAST.thunder.first && d < 4) { this.whirl(w, 'thunder'); this.sound('Thunder4', 80, 90, w); }
      else if (o.form === 'hole' && d < CAST.hole.reach * 0.45) { this.settle(w); this.over(w); o.k = Math.min(2.2, o.k + 0.5); o.fed = (o.fed || 0) + 1; this.sound('Darkness6', 90, 60, o); }
      else if (o.form === 'tornado' && winds.indexOf(o) > winds.indexOf(w) && d < 2.2) { this.settle(o); this.over(o); w.k = Math.min(2, w.k + 0.4); w.whirl ||= o.whirl; }
    }
  }
  whirl(s, kind) { s.whirl = kind; s.want = WHIRL[kind].map(c => new THREE.Color(c)); }
  update(dt, paused) {
    if (!this.on) { if (this.live.length || this.view) this.clear(); return; }
    if (!paused) {
      this.time += dt;
      for (const s of [...this.live]) {
        if (s.gone) continue;
        s.t += dt;
        // (light on oneself goes where one goes)
        if (s.mine && s.form !== 'garden') { const h = G.player.headWorld(new THREE.Vector3()); s.x = h.x; s.z = h.z; s.y = this.floor(h.x, h.z); }
        if (s.form === 'drain') { const h = G.player.headWorld(new THREE.Vector3()); s.to = { x: h.x + s.dx * 0.3, y: h.y - 0.45, z: h.z + s.dz * 0.3 }; }
        if (s.deed && !s.spent && !this.combat.playerDead) DEEDS[s.form].step(this, s, dt);
        if (s.t >= s.life) { if (s.deed && !s.spent && !this.combat.playerDead) this.settle(s); this.over(s); }
      }
      if (this.live.length > 1) this.meet();
      this.live = this.live.filter(s => !s.gone);
      for (const e of this.combat.enemies) if (e.swept && !this.live.includes(e.swept)) e.swept = null;
    }
    if (!this.live.length && !this.view) return;
    this.view ||= this.makeView(this.combat.root);
    this.view.update(paused ? 0 : dt, this.live, G.player.headWorld(new THREE.Vector3()));
  }
}

// ---- how each that goes instead of the shot goes on: begin(me, s, { head, dir }), step(me, s, dt), end(me, s) ------------
// next(s, first, every): whether the time for the next of several has come
const next = (s, first, every) => { if (s.t < (s.next ??= first)) return false; s.next += every; return true; };
const toward = (me, s) => { const to = me.look(16), h = G.player.headWorld(new THREE.Vector3()), l = Math.hypot(to.x - h.x, to.z - h.z); if (l > 0.3) { s.dx = (to.x - h.x) / l; s.dz = (to.z - h.z) / l; } return h; };
// the places of several blows about the one aimed at: on it, on others near, or strewn over the ground
const spots = (me, s, wide, n) => {
  const near = me.foes(s, wide).map(o => o.e), list = strewn(n, wide * s.k, s.seed);
  s.spots = list.map(([x, z], i) => {
    const e = s.scope === 1 ? s.target || near[0] : s.scope === 2 ? near[i] : i % 2 ? near[Math.floor(Math.random() * near.length)] || s.target : s.target || near[0];
    const at = e ? me.feet(e) : { x: s.x + x, z: s.z + z };
    if (!e && !me.clearWay(s, at)) { at.x = s.x; at.z = s.z; }
    return { ...at, e, y: me.floor(at.x, at.z), seed: Math.random() * 100 };
  });
};
const count = (s, most = 12) => Math.min(most, Math.max(1, s.scope === 2 ? s.each * 3 : s.left));

const DEEDS = {
  // poured from the hand to where one looks: fire, cold, lightning, poison
  breath: {
    begin(me, s) { me.sound({ fire: 'Fire2', ice: 'Ice4', thunder: 'Thunder1' }[shotStyleOf(s.obj)] || 'Wind1', 75, 85, s); },
    step(me, s) {
      const B = CAST.breath, head = toward(me, s), len = me.open(head, s, B.range * Math.sqrt(s.k)) * Math.min(1, s.t / 0.35);
      me.hand(s); s.x = head.x + s.dx * len; s.z = head.z + s.dz * len; s.y = me.floor(s.x, s.z); s.len = len;
      if (!next(s, 0.12, B.tick) || s.t > s.life - 0.25) return;
      const way = { x: head.x, z: head.z, dx: s.dx, dz: s.dz };
      me.blow(s, head, 0, me.foes(head, len + 1.5).map(o => o.e).filter(e => { const p = me.feet(e), b = beside(way, p.x, p.z); return b.along > -0.3 && b.off < 0.6 + B.reach * s.k * b.along / B.range + (e.hr || 0) * T; }));
      const d = Math.min(len, 2.6 + (len - 2.6) * ((s.t * 3) % 1));
      me.ground(s, { x: head.x + s.dx * d, y: s.y, z: head.z + s.dz * d }, B.reach * s.k * 0.8);
      me.combat.breakables?.blast({ x: head.x + s.dx * d, y: s.y, z: head.z + s.dz * d }, 1.1, 2);
      G.scenery?.gust(at3(s), 3);
    },
  },
  // it draws in whoever is round it, and what lies about, and strikes as it closes
  hole: {
    begin(me, s) { me.sound('Darkness5', 80, 70, s); },
    step(me, s, dt) {
      const H = CAST.hole, k = s.k, mid = at3(s, H.high);
      for (const { e, d } of me.foes(s, H.reach * k)) {
        if (!e.battle || !e.alive || me.heavy(e)) continue;
        const v = Math.min(holePull(d / k, s.t) * k * dt, d);
        if (v > 0) me.shift(e, e.fx + (s.x - (e.fx + 0.5) * T) / d * v / T, e.fy + (s.z - (e.fy + 0.5) * T) / d * v / T);
        if (d < H.core * k && !e.swept) e.swept = s;
        if (e.swept === s) e.lift = Math.min(0.9, (e.lift || 0) + 1.6 * dt);
      }
      for (const b of me.pieces()) b.pull(mid, H.reach * k, 30 * holeSize(s.t), dt, { eat: 0.45 });
      if (next(s, 0.5, 0.5)) { me.combat.breakables?.blast(at3(s), 2 * k, 2); G.sandbox?.works?.blast(at3(s), 2.4 * k, 2 * k); }
      if (s.t < H.life - 0.05) return;
      s.spent = true;
      for (const { e } of me.foes(s, H.end * k)) me.free(e, s);
      const near = me.foes(s, H.end * k), n = s.scope === 2 ? s.each : s.left;
      for (let i = 0; i < n; i++) me.blow(s, s, H.end * k);
      for (const { e, d } of near) me.fling(e, s, d, 0.15);
      me.settle(s);
      me.ground(s, s, H.end * k); me.smash(s, H.end * k, 4, 2.2 * k + 0.5 * (s.fed || 0));
      me.combat.spawnGlow?.(mid, { color: 0x9a60ff, size: 5 * k, life: 0.4, grow: 1.5 });
      me.combat.spellArt?.burst(s.obj, 'dark', mid, 2.6 * k, { floor: s.y });
      me.sound('Explosion2', 80, 70, s); me.shake(s, 0.8);
    },
  },
  // it wanders, takes up whoever it meets and lets them fall; what it goes over it takes up too
  tornado: {
    begin(me, s, { head }) {
      Object.assign(s, { a: Math.atan2(s.dz, s.dx), side: s.turn, held: new Map(), let: new Map() });
      for (const d of [2.6, 1.8, 1, 0]) { s.x = head.x + s.dx * d; s.z = head.z + s.dz * d; if (me.clearWay(head, s)) break; }
      s.y = me.floor(s.x, s.z);
      me.sound('Wind5', 85, 80, s);
    },
    step(me, s, dt) {
      const W = CAST.tornado, k = s.k, near = me.foes(s, W.seek).filter(o => !s.held.has(o.e) && !(s.let.get(o.e) > s.t))[0];
      tornadoStep(s, dt, { goal: near ? me.feet(near.e) : G.sandbox?.active ? me.look() : null, open: (a, b) => Math.abs(me.floor(b.x, b.z) - s.y) < 1.2 && !((G.solidTopAt?.(Math.round(b.x / T - 0.5), Math.round(b.z / T - 0.5)) ?? -Infinity) > -Infinity) && me.clearWay(a, b) });
      s.y += (me.floor(s.x, s.z) - s.y) * Math.min(1, dt * 6);
      const kind = me.under(s);
      if (WHIRL[kind] && kind !== s.whirl && s.whirl !== 'thunder') { me.whirl(s, kind); me.sound({ fire: 'Fire2', ice: 'Ice1' }[kind] || 'Water3', 80, 80, s); }
      for (const { e } of me.foes(s, W.reach * k)) {
        if (!e.battle || me.heavy(e) || s.held.has(e) || e.swept || s.let.get(e) > s.t) continue;
        const p = me.feet(e);
        s.held.set(e, { t: 0, a: Math.atan2(p.z - s.z, p.x - s.x), d: Math.hypot(p.x - s.x, p.z - s.z) }); e.swept = s;
      }
      for (const [e, h] of [...s.held]) {
        h.t += dt;
        if (!e.alive || e.swept !== s) { me.free(e, s); s.held.delete(e); continue; }
        const at = tornadoCarry(h.t, h.a, h.d);
        if (!me.shift(e, (s.x + Math.cos(at.a) * at.r) / T - 0.5, (s.z + Math.sin(at.a) * at.r) / T - 0.5)) me.shift(e, e.fx + (s.x / T - 0.5 - e.fx) * 0.1, e.fy + (s.z / T - 0.5 - e.fy) * 0.1);
        e.lift = at.lift;
        if (h.t >= W.hold) { me.free(e, s); s.let.set(e, s.t + W.again); s.held.delete(e); me.fling(e, s, 1, 0.3); }
      }
      for (const b of me.pieces()) b.pull(at3(s, 1), 3 * k, 16, dt, { swirl: 9, up: 17 });
      if (!next(s, W.first, W.tick)) return;
      me.blow(s, s, (W.reach + 0.4) * k);
      me.combat.breakables?.blast(at3(s), 1.9 * k, 3); me.combat.breach?.hit?.(at3(s, 0.6), new THREE.Vector3(Math.cos(s.a), 0, Math.sin(s.a)), 2);
      G.sandbox?.works?.blast(at3(s, 1.2 * k), 1.9 * k, 1.5 * k);
      G.scenery?.gust(at3(s), 4);
      if (!s.hum || s.t - s.hum > 1.6) { s.hum = s.t; me.sound('Wind2', 65, 80, s); }
    },
    end(me, s) { for (const e of s.held.keys()) me.fling(e, s, 1, 0.3); },
  },
  // the ground opens in rings of fire
  inferno: {
    begin(me, s) { me.sound('Fire8', 85, 80, s); },
    step(me, s) {
      const F = CAST.inferno, i = s.lit || 0, ring = F.rings[i], r = F.reach * s.k;
      if (!ring || s.t < ring[0]) return;
      s.lit = i + 1;
      // (all of its blows by the time the last ring is lit)
      const all = i === F.rings.length - 1;
      for (let n = i ? s.each : 1; n > 0; n--) for (const e of me.blow(s, s, Math.max(1.1, r * ring[1]) + (all ? 0.3 : 0))) me.toss(e, 0.6);
      me.ground(s, s, Math.max(1, r * ring[1]));
      me.smash(s, Math.max(1.2, r * ring[1]), 3 + i, all ? r * 0.7 : 0);
      if (!i && me.under(s) && me.under(s) !== 'fire') me.dust(s, 12, 2.6, 0xdfe8ee);
      me.sound(all ? 'Explosion1' : 'Fire3', 80, 75 + 10 * i, s); me.shake(s, 0.4 + 0.25 * i);
    },
  },
  // a cloud gathers over whoever it is for, and it strikes
  thunder: {
    begin(me, s) { s.bolts = []; me.sound('Thunder9', 60, 70, s); },
    step(me, s, dt) {
      const Z = CAST.thunder, n = s.scope === 2 ? s.each : Math.max(1, s.left + s.bolts.length);
      if (s.target?.alive && !s.bolts.length) lead(s, me.feet(s.target), 9, dt);
      s.y = me.floor(s.x, s.z);
      if (s.bolts.length >= Math.min(8, n) || !next(s, Z.first, Math.min(Z.every, 0.9 / n))) return;
      const reach = s.scope === 1 ? Z.reach : Z.wide, near = me.foes(s, reach * s.k).map(o => o.e), e = near.includes(s.target) ? s.target : near[Math.floor(Math.random() * near.length)];
      const at = { ...(e ? me.feet(e) : { x: s.x, y: s.y, z: s.z }), t: s.t, seed: Math.random() * 100 };
      s.bolts.push(at);
      me.blow(s, at, s.scope === 2 ? reach * s.k : 1.2);
      me.ground(s, at, 1.3 * s.k); me.smash({ ...at, y: at.y + 0.6 }, 1.4 * s.k, 3, 1.1 * s.k);
      me.combat.spawnGlow?.(at3(at, 0.4), { color: 0xd8e4ff, size: 2.8 * s.k, life: 0.2, grow: 1.5 });
      me.sound('Thunder4', 90, 95 + 16 * R(), at); me.shake(at, 0.7);
    },
  },
  // ice stands up out of the ground, one after another
  glacier: {
    begin(me, s) {
      spots(me, s, s.scope === 1 ? 1 : 2.4, count(s, 9));
      s.list = s.spots.map((p, i) => ({ ...p, t: CAST.glacier.first + i * CAST.glacier.every, k: (0.85 + 0.4 * Math.random()) * s.k, a: Math.random() * 6.28, lean: R() * 0.5 }));
      s.high = CAST.glacier.high; s.rise = CAST.glacier.rise;
      me.sound('Ice4', 80, 90, s);
    },
    step(me, s) {
      for (const p of s.list) {
        if (p.up || s.t < p.t) continue;
        p.up = true;
        if (p.e?.alive) Object.assign(p, me.feet(p.e));
        for (const e of me.blow(s, p, CAST.glacier.reach * s.k)) me.toss(e, 0.5);
        me.ground(s, p, 1.4 * s.k); me.smash({ ...p, y: p.y + 0.5 }, 1.2 * s.k, 2);
        me.sound('Ice5', 75, 110 + 30 * R(), p);
      }
      if (s.list.every(p => p.up) && !s.told) { s.told = true; me.settle(s); }
    },
  },
  // one long light from the hand, through everyone in its way
  beam: {
    begin(me, s) { me.sound('Saint5', 80, 120, s); s.len = 0.5; },
    step(me, s) {
      const B = CAST.beam, head = toward(me, s), n = s.scope === 1 ? s.left + (s.shot || 0) : s.each, full = me.open(head, s, B.range);
      s.len = full * Math.min(1, s.t / 0.2); me.hand(s);
      s.x = head.x + s.dx * s.len; s.z = head.z + s.dz * s.len; s.y = head.y - 0.55;
      if (!next(s, B.first, (B.last - B.first) / Math.max(1, n - 1)) || (s.shot || 0) >= n) return;
      s.shot = (s.shot || 0) + 1;
      const way = { x: head.x, z: head.z, dx: s.dx, dz: s.dz };
      me.blow(s, head, 0, me.foes(head, s.len + 1).map(o => o.e).filter(e => { const p = me.feet(e), b = beside(way, p.x, p.z); return b.along > 0 && b.off < B.reach * s.k + (e.hr || 0) * T; }));
      for (let d = 1.4; d < s.len + 0.6; d += 1.2) me.combat.breakables?.blast({ x: head.x + s.dx * d, y: me.floor(head.x + s.dx * d, head.z + s.dz * d) + 0.5, z: head.z + s.dz * d }, 1.1, 5);
      me.combat.breach?.hit?.(at3(s), new THREE.Vector3(s.dx, 0, s.dz), 3);
      G.sandbox?.works?.blast(at3(s), 1.3 * s.k, 4);
      G.scenery?.gust(at3(s), 4); me.shake(head, 0.35);
      me.sound('Magic3', 65, 110, s);
    },
  },
  // lances out of the air
  rain: {
    begin(me, s) { spots(me, s, CAST.rain.wide, count(s)); s.list = s.spots.map((p, i) => ({ ...p, t: CAST.rain.first + i * CAST.rain.every })); },
    step(me, s) {
      const D = CAST.rain;
      for (const p of s.list) {
        if (p.down) continue;
        if (p.e?.alive && s.t < p.t + D.fall * 0.6) Object.assign(p, me.feet(p.e));
        if (s.t < p.t + D.fall) continue;
        p.down = true;
        me.blow(s, p, D.reach * s.k); me.ground(s, p, 0.8 * s.k); me.smash({ ...p, y: p.y + 0.4 }, 0.9 * s.k, 2, 0.9 * s.k);
        me.sound('Magic3', 60, 80 + 40 * R(), p);
      }
    },
  },
  // stars fall
  stars: {
    begin(me, s) { spots(me, s, CAST.stars.wide, count(s, 8)); s.list = s.spots.map((p, i) => ({ ...p, t: i * CAST.stars.every })); s.life = CAST.stars.fall + s.list.length * CAST.stars.every + 0.2; me.sound('Wind7', 80, 60, s); },
    step(me, s) {
      const S = CAST.stars, r = S.reach * s.k;
      for (const p of s.list) {
        if (p.down || s.t < p.t + S.fall) continue;
        p.down = true;
        const near = me.foes(p, r);
        me.blow(s, p, r);
        for (const { e, d } of near) me.fling(e, p, d, 0.16);
        me.ground(s, p, r * 0.7); me.smash(p, r, 5, r * 0.8);
        me.add('blast', s.obj, p, { k: s.k }); me.dust(p, 4, 1.8);
        me.sound('Explosion2', 85, 75 + 20 * R(), p); me.shake(p, 1);
      }
    },
  },
  // a flight of dark wings, from one to the next
  swarm: {
    begin(me, s, { head }) { s.x = head.x + s.dx; s.z = head.z + s.dz; me.sound('Darkness1', 75, 120, s); },
    step(me, s, dt) {
      const W = CAST.swarm, foes = me.foes(s, W.seek).map(o => o.e).filter(e => (s.done.get(e) || 0) < s.each), goal = foes[0] ? me.feet(foes[0]) : me.look();
      if (me.clearWay(s, goal)) lead(s, goal, W.speed, dt); else { s.x += s.dx * W.speed * dt * 0.2; s.z += s.dz * W.speed * dt * 0.2; }
      s.y = me.floor(s.x, s.z);
      if (!next(s, 0.2, 0.18)) return;
      if (me.blow(s, s, W.reach * s.k).length) me.sound('Darkness3', 60, 130, s);
      me.combat.breakables?.blast(at3(s), 1.3 * s.k, 2); me.ground(s, s, 1);
    },
  },
  // a dark moon stands over them and draws their life up into itself, and to the caster
  moon: {
    begin(me, s) { me.sound('Darkness5', 70, 110, s); },
    step(me, s) {
      if (s.target?.alive) Object.assign(s, me.feet(s.target));
      const near = me.foes(s, CAST.moon.reach * s.k);
      if (!next(s, CAST.moon.first, 0.25)) return;
      for (const e of me.blow(s, s, CAST.moon.reach * s.k, near.map(o => o.e))) { const h = G.player.headWorld(new THREE.Vector3()); me.add('drain', s.obj, me.feet(e), { up: e.h * 0.5, dx: 0, dz: 0, to: { x: h.x, y: h.y - 0.45, z: h.z } }); }
    },
  },
};
