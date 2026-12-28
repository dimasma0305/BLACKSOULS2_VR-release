// The great spells (setting: greatSpells; always in the sandbox): BLACK SOULS II's own skills, each shown as what it is - a
// spell of darkness a black hole, a storm a storm, a healing light a garden that mends the ground (world/great-forms.js says
// which is which and has the numbers, world/great-view.js draws them). They are used like any skill, and what they do to a
// foe is the skill's own: the game's damage, element, states and MP, and as many blows as it always had (blow) - only
// when and where each falls follows the form. A boss is struck but never moved; nothing goes through a wall. What breaks
// around, breaks only where those settings are on. Not in co-op, nor on a stage play's stage.
//   cast: goes instead of the shot (DEEDS) - lands: where a blow of the game's own has landed - gives: on whoever is helped
import * as THREE from 'three';
import { spellContact } from './field-enemies.js';
import { destructionOf } from '../game/destruction-library.js';
import { G, magicOn } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { lineOfSight, sightOver, resolveCircle } from '../world/collision.js';
import { BLADED, CAST, FORMS, GIFT, LAND, strokesOf, tears, beside, blowsOf, strikes, level, planes, rollOf, emblemOf, formOf, holePull, holeSize, lead, sizeOf, strewn, tornadoCarry, tornadoStep } from '../world/great-forms.js';
import { beat, drawn, moveOf } from '../world/art-moves.js';
import { GreatView } from '../world/great-view.js';
import { treeMaterials } from '../world/trees.js';
import { propMaterials } from '../world/props.js';
import { COLORS, greatForm, skillFlavor } from '../game/skilljudge.js';
import { shotStyleOf } from './shotlooks.js';
import { groundKind } from './breach.js';
import { rehearsal } from './stoneworks.js';
import { artSample, signature } from './spellart.js';
import { POND } from '../world/debris.js';
import { readyBolt } from '../world/bolt-marks.js';
import { rehearseScars } from '../world/scars.js';

const R = () => Math.random() - 0.5, MOST = 36;
const at3 = (s, y = 0) => new THREE.Vector3(s.x, (s.y || 0) + y, s.z);
const EMBLEM = [[0xff5a28, 0xffd890], [0x5a90ff, 0xe8e0c0], [0xa060ff, 0xc8f0ff], [0x50e0a8, 0xf0fff0], [0xffc040, 0xfff6d8]];
const GIFTS = { garden: [0x9adf50, 0xffe890], dawn: [0xffd880, 0xffffff], spring: [0x3a90ff, 0xc8f4ff], cleanse: [0x80f0c0, 0xffffff] };
// (how the ground tears under each: great-forms.js tears.) dig: a hole, m; power, wide: how hard things about it are struck; wall: a wall too
const ARM = {
  slash: { power: 2, wide: 1.1, sound: ['Slash1', 70, 85] }, combo: { power: 2, wide: 1.1, sound: ['Slash2', 65, 115] },
  cleave: { power: 4, wide: 1.5, wall: 3, shake: 0.7, sound: ['Earth3', 80, 90] }, claw: { power: 2, wide: 1, sound: ['Slash10', 70, 110] },
  bite: { dig: 0.62, power: 2, wide: 0.9, sound: ['Bite', 75, 90] }, rush: { power: 4, wide: 1.6, wall: 3, shake: 0.6, sound: ['Blow3', 80, 80] }, bash: { dig: 0.72, power: 3, wide: 1.2, wall: 2, shake: 0.4, sound: ['Blow1', 80, 85] },
  shot: { power: 3, wide: 0.6, wall: 1, sound: ['Gun1', 60, 100] }, cut: { power: 5, wide: 1, sound: ['Slash10', 75, 75] },
  thrust: { power: 3, wide: 0.8, wall: 2, sound: ['Slash2', 70, 90] }, sweep: { power: 3, wide: 2.6, sound: ['Wind7', 85, 80] },
};
// how one that goes instead of the shot is seen where it only lands
const L0 = { cleave: LAND.cleave.fall };
const AS_LAND = { hole: 'implode', stars: 'nova', beam: 'nova', rain: 'nova', moon: 'drain', inferno: 'pillar', swarm: 'implode', breath: 'nova', tornado: 'nova', thunder: 'nova', glacier: 'nova' };
// what magic that strikes at one place does to what stands there (never more than the setting of each allows). power, wide: how
// hard, and m about it; shaft: m wide, a light that comes down through a roof; draw: it pulls things in, and lets them go
const TOLL = {
  nova: { power: 3, wide: 1.7 }, blast: { power: 4, wide: 2 }, pillar: { power: 3, wide: 1.2, shaft: 0.75 }, implode: { power: 3, wide: 1.5, draw: 2.8 }, drain: { power: 2, wide: 0.9 },
};
const WHIRL = { fire: [0xd83a08, 0xffb040], ice: [0x6fb4dc, 0xf0fbff], wet: [0x1f5f8f, 0xcfeaf6], water: [0x1f5f8f, 0xcfeaf6], thunder: [0x2c2f4c, 0xe8ecff] };

// (a tree or a thing that is cut is no longer drawn with all the others, and that takes another shader)
function woodSample() {
  const g = new THREE.Group(), quad = new THREE.PlaneGeometry(1, 1);
  quad.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 3));
  for (const m of [...Object.values(treeMaterials()), ...Object.values(propMaterials())]) { const mesh = new THREE.Mesh(quad, m); mesh.receiveShadow = true; g.add(mesh); }
  return g;
}
const WARM = { view: null, light: null, wood: null };                          // the one that keeps the shaders (prepare)
export class GreatSpells {
  constructor(combat, { view = root => new GreatView(root) } = {}) {
    this.combat = combat; this.makeView = view; this.view = null;
    this.live = []; this.seen = new Map(); this.time = 0; this.known = new WeakMap(); this.theirs = new WeakMap(); this.soon = [];
  }
  get on() { return magicOn('greatSpells') && !G.coop?.active && !!G.map?.grid && !G.terrain?.set; }
  // a skill's form, or null
  form(obj, foe = false) {
    if (!obj || obj.__class === 'RPG::Item' || 'itype_id' in obj) return null;
    const known = foe ? this.theirs : this.known; let f = known.get(obj);
    // (an art goes as the weapon in the hand does)
    const weapon = foe ? 0 : G.state?.party?.leader?.()?.weapons?.()?.[0]?.wtype_id || 0;
    if (f && typeof f === 'object') f = f.weapon === weapon ? f.form : undefined;
    if (f === undefined) {
      const flavor = skillFlavor(obj);
      f = formOf(obj, { style: shotStyleOf(obj), known: greatForm(obj), brings: flavor === COLORS.poison ? 'poison' : flavor === COLORS.sleep ? 'sleep' : null, weapon });
      known.set(obj, destructionOf(obj).type === 2 ? f : { form: f, weapon });
    }
    return f;
  }
  goes(obj) { return this.on && !!CAST[this.form(obj)]; }

  // ---- begun -----------------------------------------------------------------------------------------------
  // one more under way: its colours and turn are the skill's own signature (spellart.js)
  add(form, obj, at, more = {}) {
    const sig = signature(obj, this.combat.artStyle?.(obj) || shotStyleOf(obj)), flavor = !obj.damage?.type && obj.scope < 7 && skillFlavor(obj);
    const move = BLADED.has(form) ? moveOf(form, obj.id || 0) : null, tint = GIFTS[form] || (['bless', 'curse'].includes(form) ? EMBLEM[emblemOf(obj)] : null) || move?.tint;
    const s = { form, obj, t: 0, k: 1, x: at.x, y: at.y || 0, z: at.z, life: FORMS[form].life, ca: sig.a, cb: sig.b, arms: sig.arms, turn: sig.turn, roll: rollOf(form, obj.id), lead: (obj.id || 0) % 8, seed: sig.seed + Math.random(), emblem: emblemOf(obj), move, ...more };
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
    const menu = c._menuWeaponContext || null;
    const begin = () => {
      const s = this.add(form, obj, at, { deed: true, k: sizeOf(hold), from: from.clone(), dx: dir.x, dz: dir.z, scope: obj.scope, target: enemy, foes, each: blows.each, left: blows.all, done: new Map(), menu });
      DEEDS[form].begin?.(this, s, { head, dir });
    };
    if (!c.fracture?.defer(begin)) begin();
    return true;
  }
  // the first one stood in the way one looks, though one looks over its head (a hollow is lower than the eye)
  met(head, dir, slope, point) {
    const way = { x: head.x, z: head.z, dx: dir.x, dz: dir.z }, far = beside(way, point.x, point.z).along;
    return this.foes(head, far).map(o => ({ ...o, ...beside(way, (o.e.fx + 0.5) * T, (o.e.fy + 0.5) * T) }))
      .find(o => o.along > 0 && o.along < far && o.off < (o.e.hr || 0) * T + 0.4 && head.y + slope * o.along - (this.feet(o.e).y + (o.e.hover || 0) + o.e.h) < 1.2 && this.clearWay(head, this.feet(o.e)))?.e || null;
  }
  // where a blow of the game's own landed (e: on whom), or its shot ended: only seen - and a great cut cuts
  // way: where it goes ({ x, z }), else as one looks; strokes: how many are seen; fresh: again, though it was just shown
  lands(obj, at, r = 1, e = null, { way = null, fresh = false, strokes = 0, first = 0 } = {}) {
    if (!this.on) return;
    const form = this.form(obj), name = CAST[form] ? ['tornado', 'thunder', 'glacier'].includes(form) ? null : AS_LAND[form] : LAND[form] ? form : null;
    if (!name) return;
    // (once for a spell on everyone, once each for the others, however many times it strikes)
    const key = obj.scope === 2 || !e ? obj : e;
    if (!fresh && this.time - (this.seen.get(key) ?? -9) < Math.max(0.3, 0.14 * strikes(obj))) return;
    if (this.seen.size > 60) this.seen.clear();
    this.seen.set(key, this.time);
    const floor = this.floor(at.x, at.z), look = LAND[name], head = G.player.headWorld(new THREE.Vector3());
    const dir = way ? new THREE.Vector3(way.x, 0, way.z) : G.player.forwardVec().clone().setY(0);
    if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
    dir.normalize();
    const art = this.art, land = () => {
      const s = this.add(name, obj, { x: at.x, y: floor, z: at.z }, { k: Math.max(0.45, r / look.reach), foe: e, up: e ? (e.hover || 0) + e.h * 0.5 : 0.4, dx: dir.x, dz: dir.z, first, hit: { x: at.x, y: floor, z: at.z }, me: { x: head.x, y: head.y, z: head.z } });
      // (the blade is in them already: it is not drawn back first)
      s.quick = art && !fresh;
      if (!ARM[name] && obj.damage?.type || name === 'cloud') this.combat.breach?.scorch?.({ x: at.x, y: e ? floor : at.y, z: at.z }, Math.min(2.6, Math.max(0.55, r * 0.55)), obj);
      s.floor = floor;
      if (name === 'cut') this.cut(s, head);
      if (name === 'sweep') Object.assign(s, { x: head.x, y: this.floor(head.x, head.z), z: head.z, k: 1 });
      // (a cut that was swung at someone and one into the open alike: strikeAll gives no one for it)
      if (ARM[name]) this.arm(s, name, head, !e && !(fresh && obj.scope !== 2 && name !== 'cut'), strokes, fresh || art);
      if (TOLL[name] && destructionOf(obj).damaging) this.toll(s, TOLL[name], at, e);
      if (name === 'thrust') Object.assign(s, { x: head.x, y: head.y - 0.45, z: head.z, k: 1, len: Math.max(LAND.thrust.reach, Math.hypot(at.x - head.x, at.z - head.z) + 1.5) });
      if (name === 'nova') this.combat.breach?.jolt?.(s, 4.5, 1);
      if (name === 'quake') { s.life = this.lasts(s, name, 1); this.quake(s, r); }
      if (s.move?.shake) this.after(drawn(s) + (L0[name] ?? 0.05), () => this.shake(at, s.move.shake * (s.quick ? 0.6 : 1)));
    };
    if (!this.combat.fracture?.defer(land)) land();
  }
  // its shot went through a tree: it bursts there too. Whether it has a way to
  through(obj, at) {
    if (!this.on || destructionOf(obj).type !== 2 || !destructionOf(obj).damaging) return false;
    const form = this.form(obj), L = TOLL[form], low = this.floor(at.x, at.z);
    if (!L) return false;
    const s = this.add(form, obj, { x: at.x, y: low, z: at.z }, { k: 0.8, up: Math.max(0.4, at.y - low), dx: 0, dz: -1 });
    s.floor = low;
    this.toll(s, { ...L, power: Math.max(L.power, 2 + (obj.mp_cost || 0) / 10) }, at, null);
    return true;
  }
  // a spell's stroke on what stands about the place: at, where it met something
  toll(s, L, at, e) {
    const k = Math.min(1.5, 0.85 + (s.obj.mp_cost || 0) / 120) * Math.min(1.3, Math.max(0.8, s.k)), c = this.combat, works = G.sandbox?.works, low = this.floor(at.x, at.z);
    const mid = { x: at.x, y: e ? low + 1 : Math.max(at.y ?? low, low + 0.4), z: at.z };
    const strike = () => {
      c.breach?.stain?.(mid, L.wide * k, groundKind(s.obj));
      c.breakables?.blast({ ...mid, y: low }, L.wide * k, L.power, undefined, destructionOf(s.obj).type);
      const top = L.shaft && works?.peak(mid.x, mid.z, 0.9);
      if (top) { const line = []; for (let y = top.y; y > low; y -= 0.4) line.push({ x: top.x, y, z: top.z }); works.bore(line, L.shaft * k, null, false, destructionOf(s.obj).type); }
      else works?.strike(mid, 0.55 + 0.3 * L.wide * k, null, undefined, destructionOf(s.obj).type);
    };
    if (!L.draw) { strike(); return; }
    // (it draws in for as long as it is seen to, then lets go)
    s.pulls = { mid: at3(mid, 0.4), reach: L.draw * k, till: 0.42, then: () => { strike(); for (const b of [c.breakables, c.breach?.chunks]) b?.burst?.(at3(mid, 0.4), 2.6 * k, 6); } };
    works?.pluck(mid, L.draw * k * 0.6, 7, { swirl: 1.5, up: 2.5, inward: 5 });
  }
  drawn(s, dt) {
    const P = s.pulls, c = this.combat;
    if (s.t >= P.till) { s.pulls = null; P.then(); return; }
    for (const b of this.pieces()) b.pull(P.mid, P.reach, 34, dt, { swirl: 4 });
    c.breach?.chunks?.pull(P.mid, P.reach, 34, dt, { swirl: 4, hold: 0.6 }); c.breakables?.pull?.(P.mid, P.reach, 40, dt, { swirl: 4, hold: 0.6, tear: P.reach * 0.75 });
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
  clearWay(a, b) { return sightOver(a.x / T - 0.5, a.z / T - 0.5, b.x / T - 0.5, b.z / T - 0.5); }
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
  // ... and over open water too (a cut)
  openOver(from, s, most) {
    const at = d => ({ x: from.x + s.dx * d, z: from.z + s.dz * d }), wet = p => POND.at?.(p.x, p.z);
    let d = 0;
    while (d < most) { const a = at(d), b = at(d + 0.5); if (!this.clearWay(a, b) && !(wet(b) || wet(a) && !(G.solidTopAt(Math.round(b.x / T - 0.5), Math.round(b.z / T - 0.5)) > 0.4))) break; d += 0.5; }
    return Math.max(0.8, d);
  }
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
    if (s.cheat) { this.combat.cheat.hurt(s, e, s.c.share, at); return; }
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
    c.breakables?.blast(at3(at), r, power, undefined, destructionOf(this.casting).type);
    if (dig) c.breach?.blast(at3(at), dig, power, this.casting || null);
    G.sandbox?.works?.blast(at3(at, 0.6), r, power, undefined, destructionOf(this.casting).type);
    G.scenery?.gust(at3(at), r * 2);
  }
  pieces() { return [this.combat.breakables?.debris, this.combat.breach?.debris, G.sandbox?.works?.debris, G.sandbox?.works?.slabs].filter(Boolean); }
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
    if (this.combat.breach?.on || this.combat.breach?.chaos?.on) this.combat.breach.fill?.(at.x, at.z, r);
    if (this.combat.breakables?.on) this.combat.breakables.regrow?.(at.x, at.z, r);
    G.sandbox?.works?.regrow(at.x, at.z, r);
  }
  // a great cut along where one looks: its MP is how far it goes, and the greatest leave a ravine behind them
  cut(s, head) {
    const C = LAND.cut, mp = s.obj.mp_cost || 0, len = this.openOver(head, s, this.far(s.obj));
    Object.assign(s, { x: head.x + s.dx * 0.6, z: head.z + s.dz * 0.6, k: 1, side: s.turn, len });
    s.y = this.floor(s.x, s.z);
    const lines = strokesOf('cut', s), aim = this.aimed(s, head, 2.2, 0.3, 2.4);
    s.high = lines.some(level) ? aim : mp >= 25 ? C.high : 1.4;
    s.life = Math.max(s.life, lines[lines.length - 1].wait + len / C.speed + 0.75);
    const works = G.sandbox?.works;
    // (a building parts from top to bottom as the blade comes to it: upright, as the cut in the ground is)
    planes('cut', s, 1, s.y, 0).forEach((o, i) => {
      const flat = o.flat, plane = flat ? { ...o, y: s.y + s.high } : o, [ux, , uz] = o.d, first = works?.reach(plane) ?? null;
      if (first !== null) this.after(o.wait + first / C.speed, () => {
        const n = works.cleave({ ...plane, gap: plane.gap + mp * 0.004 }, true);
        if (n > 30) this.sound('Earth9', 85, 70, s);
      });
      // (what stands in its way parts as it comes there)
      for (let d = 0.8; d <= len; d += 1.3) this.after(o.wait + d / C.speed, () => {
        const at = { x: s.x + ux * d, z: s.z + uz * d };
        at.y = this.floor(at.x, at.z);
        this.combat.breakables?.blade({ ...plane, y: plane.y + at.y - s.y, from: d - 0.9, to: d + 0.6 }, 5); G.scenery?.gust(at3(at), 3);
        if (!i && POND.at?.(at.x, at.z)) this.combat.breach?.parts?.(at, { way: Math.atan2(uz, ux), half: 0.7, r: 0.3 + mp * 0.006, dug: false });
      });
      if (!works) this.after(o.wait + len / C.speed, () => {
        const at = new THREE.Vector3(s.x + ux * len, s.y + (flat ? s.high : 1.5), s.z + uz * len), dir = new THREE.Vector3(ux, 0, uz), line = { turn: o.roll, thin: 0.15, r: 1.4 + mp * 0.02 };
        if (mp >= 25) this.combat.breach?.hit?.(at, dir, 4, undefined, null, line); else this.combat.breach?.score?.(at, dir, line);
      });
    });
    if (mp >= 25) this.after(drawn(s), () => this.shake(s, 0.7));
  }
  // a blow that is no magic, on someone or into the empty air (open): what it does to the ground and to what stands there
  arm(s, name, head, open, strokes, art = false) {
    const L = LAND[name], A = ARM[name], n = s.n = Math.min(8, strokes || strikes(s.obj)), c = this.combat, dx = s.x - head.x, dz = s.z - head.z, d = Math.hypot(dx, dz);
    if (d > 0.4 && name !== 'cut') { s.dx = dx / d; s.dz = dz / d; }
    if (!['sweep', 'cut', 'thrust'].includes(name)) s.k = Math.min(1.5, Math.max(0.85, s.foe ? 0.7 + 0.25 * (s.foe.h || 1.6) : 1.05));
    if (name !== 'cut') s.life = this.lasts(s, name, n);
    if (open && name !== 'shot') s.up = this.aimed(s, head, d);
    if (name === 'shot') { s.from = this.hand({ ...s, from: new THREE.Vector3() }).clone(); if (open) s.up = 0.06; }
    this.after(drawn(s), () => { this.sound(...A.sound, s); G.scenery?.gust(at3(s), s.move?.gust ? 14 : 2 + 2 * (A.power || 1)); });
    if (L.push) for (const { e, d: far } of this.foes(s, 1)) this.fling(e, { x: s.x - s.dx, z: s.z - s.dz }, far + 1, L.push);
    // (a plain attack that costs nothing leaves the ground alone; an art is felt)
    if (!open && !art && !(s.obj.mp_cost > 0 || s.obj.tp_cost > 0)) return;
    // (walls, buildings, trees and things: along the very line that is seen)
    const cuts = name === 'cut' ? [] : planes(name, s, n, s.floor ?? s.y, name === 'cleave' ? Math.max(1.25, s.up ?? 1.25) : s.up ?? 1.1);
    // the ground tears where the blade goes, as it goes, and what stands in its way gives with it
    const list = tears(name, s, n, s.obj.mp_cost || 0);
    for (const o of list) this.after(o.wait, () => {
      let done = c.breach?.trench?.(o, o);
      // (a long one, as far as the ground allows)
      for (let half = o.half - 0.5; o.whole && !done && half > 0.8; half -= 0.5) done = c.breach?.trench?.({ x: s.x + Math.cos(o.way) * half, z: s.z + Math.sin(o.way) * half }, { ...o, half });
      if (!done && !o.whole) c.breach?.gash?.({ x: o.x, z: o.z }, o.half * 0.9, o.way, 1);
      if (name === 'cut' || cuts.length) return;
      const a = Math.cos(o.way), b = Math.sin(o.way), steps = Math.max(1, Math.round(o.half));
      for (let i = -steps; i <= steps; i += 2) c.breakables?.blast(at3({ x: o.x + a * o.half * i / (steps + 1), y: s.floor ?? s.y, z: o.z + b * o.half * i / (steps + 1) }), 0.75, A.power, undefined, destructionOf(s.obj).type);
      G.scenery?.gust(at3(o), 3);
    });
    if (name === 'cut') return;
    for (const o of cuts) this.after(o.wait, () => {
      G.sandbox?.works?.cleave(o, true); c.breakables?.blade(o, A.power + 1);
      if (o.round) return;
      const at = new THREE.Vector3(o.x, o.y, o.z), dir = new THREE.Vector3(s.dx, 0, s.dz), line = { turn: o.roll, thin: name === 'claw' ? 0.11 : 0.16, r: Math.min(o.half, 1.9) };
      if (A.wall) c.breach?.hit?.(at, dir, A.wall, undefined, s.obj, line); else c.breach?.score?.(at, dir, line);
    });
    // (a point goes in where one looks, deeper with every stroke)
    if (name === 'thrust') for (let i = 0; i < Math.min(4, n + 1); i++) this.after(0.04 + i * 0.05, () => {
      const aim = open ? c.readyAim?.() : null, at = aim?.origin || new THREE.Vector3(head.x, head.y - 0.45, head.z), to = aim?.dir || new THREE.Vector3(s.dx, 0, s.dz);
      G.sandbox?.works?.hit?.(at, to, 1.1, L.reach, undefined, destructionOf(s.obj).type);
    });
    this.after(drawn(s) + (L.fall || 0.05), () => {
      const y = s.floor ?? s.y, at = { x: s.x, y, z: s.z };
      if (A.dig) c.breach?.crater?.(at3(at), A.dig * s.k * (0.85 + Math.min(0.5, (s.obj.mp_cost || 0) / 50)), true, null, { type: destructionOf(s.obj).type });
      if (A.power && !cuts.length) { c.breakables?.blast(at3(at), A.wide * s.k, A.power, undefined, destructionOf(s.obj).type); if (name !== 'thrust') G.sandbox?.works?.blast(at3(at, 0.6), A.wide * s.k, A.power, undefined, destructionOf(s.obj).type); }
      if (A.wall && !cuts.length) c.breach?.hit?.(at3(at, 1), new THREE.Vector3(s.dx, 0, s.dz), A.wall, undefined, s.obj);
      if (A.shake) this.shake(at, A.shake);
      if (name === 'rush') for (let i = 0; i < 5; i++) this.dust({ x: at.x - s.dx * i * 0.6, y, z: at.z - s.dz * i * 0.6 }, 1, 0.7);
    });
  }
  // how long it is seen: its own time, all its strokes, and what comes late
  lasts(s, name, n) { const list = strokesOf(name, s, n), last = list.length ? list[list.length - 1].wait : drawn(s) + beat(s, LAND[name].every || 0) * (n - 1); return Math.max(LAND[name].life + last, (s.move?.late || 0) + 0.6, s.move?.spirits ? last + 0.9 : 0); }
  // the strokes a skill is struck with, for the hand (combat/deskswing.js): [{ wait, roll, side }], a thrust { stab }, a spin
  strokes(obj) {
    if (!this.bladed(obj)) return null;
    const name = this.form(obj), move = moveOf(name, obj.id || 0), n = strikes(obj), s = { move, turn: signature(obj, shotStyleOf(obj)).turn, roll: rollOf(name, obj.id), lead: (obj.id || 0) % 8, dx: 0, dz: -1 }, from = drawn(s), every = beat(s, LAND[name].every || 0.13);
    if (name === 'thrust' || name === 'rush' || name === 'bite' || name === 'drain') return Array.from({ length: name === 'thrust' ? Math.min(6, n) : 1 }, (_, i) => ({ wait: from + i * every, stab: true, i }));
    if (name === 'bash' && !move?.strokes || name === 'quake') return [{ wait: from + 0.05, roll: -Math.PI / 2, side: 1 }];
    if (name === 'sweep') return [{ wait: from, roll: 0, side: 1 }, { wait: from + 0.24, roll: 0.35, side: -1 }];
    return name === 'shot' ? null : strokesOf(name === 'bash' ? 'slash' : name, s, n);
  }
  // how high over the ground there one's look passes, d m off: a blow goes where one aims
  aimed(s, head, d, least = 0.35, most = 3.6) {
    // (its way, not the place it ends at: that one is always on the ground)
    const aim = this.combat.readyAim?.(), at = aim?.origin || head, floor = s.floor ?? s.y;
    const y = aim?.dir ? at.y + aim.dir.y / Math.max(0.3, Math.hypot(aim.dir.x, aim.dir.z)) * d : head.y - 0.55;
    return Math.min(most, Math.max(least, y - floor));
  }
  // a moment later (s), as long as the world goes on
  after(wait, fn) { if (wait > 0) this.soon.push({ at: this.time + wait, fn }); else fn(); }
  // a skill that is a blow and no spell: it strikes at once, at whoever is within its reach (m)
  bladed(obj) { return this.on && destructionOf(obj).type !== 2 && BLADED.has(this.form(obj)); }
  reach(obj) { return !this.bladed(obj) ? 0 : { shot: 15, thrust: 5, sweep: 3.5, quake: 3.5, cut: this.far(obj) }[this.form(obj)] || 4.5; }
  far(obj) { return Math.min(16, (obj.scope === 2 ? 10 : 7) + (obj.mp_cost || 0) * 0.2); }
  // whether a skill has a look of its own now (foe: used by one of them)
  shows(obj, foe = false) {
    if (!this.on || !obj) return false;
    const form = this.form(obj, foe);
    return !!form && (obj.scope >= 7 ? !!GIFT[form] || form === 'nova' : !!CAST[form] || !!LAND[form]);
  }
  // it strikes at these (count: each of them, and how often it was picked), n blows each time: its strokes are shown, and when
  // each blow falls is given back: [{ e, wait }] - as many as the skill has, no more
  swung(obj, count, n) {
    const name = this.form(obj), L = LAND[name], as = { move: moveOf(name, obj.id || 0) }, every = beat(as, L.every || 0.12), draw = drawn(as), head = G.player.headWorld(new THREE.Vector3()), hits = [];
    const give = (e, from, m) => { for (let i = 0; i < m; i++) hits.push({ e, wait: from + i * every }); };
    if (name === 'cut') {
      const lines = [];
      for (const [e, times] of count) {
        const at = this.feet(e), dx = at.x - head.x, dz = at.z - head.z, d = Math.hypot(dx, dz) || 1;
        // (one that stands off the line is cut at with a line of its own)
        if (!lines.some(l => { const b = beside(l, at.x, at.z); return b.along > 0 && b.off < 0.7 + (e.hr || 0) * T; })) {
          const way = d > 0.3 ? { x: dx / d, z: dz / d } : null;
          lines.push({ x: head.x, z: head.z, dx: way?.x ?? 0, dz: way?.z ?? 0 });
          if (lines.length <= 5) this.lands(obj, at, 1, null, { way, fresh: true, strokes: n });
        }
        give(e, draw + Math.max(0, d - 1) / L.speed, times * n);
      }
    } else if (obj.scope === 2) {
      this.lands(obj, head, 3.5, null, { fresh: true, strokes: 1 });
      for (const [e, times] of count) give(e, draw, times * n);
    } else {
      let i = 0;
      for (const [e, times] of count) {
        const first = i++, from = first * 0.22, m = times * n;
        this.after(from, () => this.lands(obj, e.worldPos(new THREE.Vector3()), 0.9 * T, e, { fresh: true, strokes: m, first }));
        give(e, from + draw + (L.fall || 0), m);
      }
    }
    return hits;
  }
  // a skill of theirs, where it lands: only seen
  seenAs(obj, at, r = 1, way = null, up) {
    const form = this.form(obj, true), name = AS_LAND[form] || form, L = FORMS[name];
    if (!L || this.time - (this.seen.get(obj) ?? -9) < 0.12) return;
    this.seen.set(obj, this.time);
    const y = this.floor(at.x, at.z), l = way ? Math.hypot(way.x, way.z) || 1 : 1, a = Math.random() * 6.283;
    const s = this.add(name, obj, { x: at.x, y, z: at.z }, { k: Math.min(1.8, Math.max(0.6, BLADED.has(name) && name !== 'quake' ? 0.6 + r * 0.35 : r / (L.reach || 1))), up: up ?? 1.1, dx: way ? way.x / l : Math.cos(a), dz: way ? way.z / l : Math.sin(a), n: Math.min(8, strikes(obj)), quick: true });
    Object.assign(s, { hit: { x: at.x, y, z: at.z }, me: { x: at.x - s.dx * (r + 1), y: y + 1.5, z: at.z - s.dz * (r + 1) } });
    if (BLADED.has(name)) s.life = this.lasts(s, name, s.n);
    if (name === 'cut') Object.assign(s, { x: at.x - s.dx * r, z: at.z - s.dz * r, side: s.turn, len: r * 2, high: 1.2, k: 1 });
    if (name === 'thrust') Object.assign(s, { x: at.x - s.dx * r, y: y + 1.1, z: at.z - s.dz * r, len: r * 2, k: 1 });
    if (name === 'sweep') s.k = r / L.reach;
    if (name === 'shot') s.from = new THREE.Vector3(at.x - s.dx * 1.5, y + s.up, at.z - s.dz * 1.5);
    if (name === 'drain') s.to = { x: at.x - s.dx, y: y + 1.2, z: at.z - s.dz };
    if (name === 'quake') s.list = Array.from({ length: 8 }, (_, i) => { const b = i / 8 * 6.283 + s.seed, d = Math.min(r, 3.5) * (0.6 + 0.4 * (i % 2)); return { x: at.x + Math.cos(b) * d, z: at.z + Math.sin(b) * d, y, t: 0.03 * i, k: 0.5 + 0.4 * Math.random(), a: b * 3, lean: R() * 0.5 }; });
  }
  // a plain blow of the weapon that landed (at: where it met them)
  nick(obj, at, from, k = 1) {
    if (!this.on || this.shows(obj)) return;
    const dx = at.x - (from?.x ?? at.x), dz = at.z - (from?.z ?? at.z), d = Math.hypot(dx, dz) || 1, w = G.state?.party?.leader?.()?.weapons?.()?.[0]?.wtype_id || 0;
    this.add('nick', obj, at, { k, dx: d > 0.05 ? dx / d : 0, dz: d > 0.05 ? dz / d : -1, blunt: !w || w === 9, point: w === 3 || w === 6 || w === 10, turn: (this.flip = -(this.flip || 1)) });
  }
  // someone's stance broken: the air about them bursts like glass
  broken(e, at) {
    const head = G.player.headWorld(new THREE.Vector3()), dx = at.x - head.x, dz = at.z - head.z, d = Math.hypot(dx, dz) || 1;
    this.add('break', { id: 13, effects: [], damage: { type: 1 } }, at, { k: Math.min(1.6, 0.6 + 0.35 * (e.h || 1.6)), dx: dx / d, dz: dz / d, ca: new THREE.Color(0xffb84a), cb: new THREE.Color(0xfff4dc) });
    this.shake(at, 0.5);
  }
  // something thrown that broke here
  tossed(item, at, k = 1) {
    if (!this.on || !item) return;
    const y = this.floor(at.x, at.z); this.add('shatter', item, { x: at.x, y, z: at.z }, { k, up: Math.max(0.1, (at.y ?? y) - y) });
    this.combat.breakables?.blast(at3({ x: at.x, y, z: at.z }), 0.8 * k, 1, undefined, destructionOf(item).type);
  }
  // stone thrust up all about a place
  quake(s, r) {
    const Q = LAND.quake, n = 10, reach = s.obj.scope === 2 ? r : 0.9;
    s.k = 1;
    s.list = Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + s.seed, d = reach * (0.65 + 0.4 * (i % 2)); return { x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d, t: drawn(s) + 0.05 + 0.03 * i, k: (0.6 + 0.5 * Math.random()) * Math.min(1, 0.5 + reach / 4), a: a * 3, lean: R() * 0.5 }; })
      .filter(p => this.clearWay(s, p)).map(p => ({ ...p, y: this.floor(p.x, p.z) }));
    this.after(drawn(s), () => {
    for (const { e } of this.foes(s, reach)) this.toss(e, 0.7);
    if (reach > 1.5) { this.casting = s.obj; this.smash(s, reach, 3, reach * 0.8); this.casting = null; for (const p of s.list) if (Math.random() < 0.4) this.dust(p, 1, 0.9); this.shake(s, 0.7); }
    if (this.combat.breach?.wet?.(s)) { if (reach <= 1.5) this.combat.breach.douse(s, 1.5, null, true); } else this.combat.breach?.jolt?.(s, 3 + reach, 1.3);
    this.sound('Earth3', 75, 100, s);
    });
    s.high = Q.high;
  }

  // the shaders of every form are made while nothing happens, one a few frames: a skill's first use would stop the game for
  // them otherwise. (Kept for good, off the scene: a shader goes with the last that wears it)
  // (now: behind the loading screen, one kind a call)
  prepare(now = false) {
    const mesh = G.view?.mesh, r = G.three?.renderer;
    if (!mesh || !r || !G.shaders) return;
    if (this.readyFor !== mesh) { this.readyFor = mesh; this.toMake = ['plain', 'light', 'wood', 'cuts', 'bolts', ...Object.keys(FORMS), 'arts']; this.wait = 90; }
    if (!this.toMake.length || !now && (this.live.length || this.combat.inCombat || --this.wait > 0)) return;
    this.wait = 5;
    if (this.toMake[0] === 'bolts') { if (!readyBolt() && !(WARM.scars ||= rehearseScars())()) this.toMake.shift(); return; }
    if (this.toMake[0] === 'cuts') { this.cuts ||= G.sandbox?.works && !WARM.cuts ? rehearsal() : () => false; if (!this.cuts()) { WARM.cuts ||= !!G.sandbox?.works; this.cuts = null; this.toMake.shift(); } return; }
    const form = this.toMake.shift(), made = form === 'light' ? (WARM.light ||= artSample()) : form === 'wood' ? (WARM.wood ||= woodSample()) : (WARM.view ||= new GreatView(new THREE.Group())).sample(form);
    if (!made) return;
    G.worldTone && made.traverse(o => { if (o.material) G.worldTone.patch(o.material); });
    G.shaders.ahead(made, G.three.scene, G.three.camera);
  }
  // ---- each frame ------------------------------------------------------------------------------------------
  over(s) { if (!s || s.gone) return; s.gone = true; if (s.deed) { DEEDS[s.form].end?.(this, s); } if (s.held) for (const e of s.held.keys()) this.free(e, s); }
  clear() {
    for (const e of this.combat.enemies || []) if (e.swept) e.swept = null;
    this.live = []; this.soon = []; this.seen.clear();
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
    if (!this.on) { if (this.live.length || this.view || this.soon.length) this.clear(); return; }
    if (!paused) {
      this.time += dt; this.prepare();
      if (this.soon.length) { const now = this.soon.filter(o => o.at <= this.time); this.soon = this.soon.filter(o => o.at > this.time); for (const o of now) o.fn(); }
      for (const s of [...this.live]) {
        if (s.gone) continue;
        s.t += dt;
        // (light on oneself goes where one goes)
        if (s.mine && s.form !== 'garden') { const h = G.player.headWorld(new THREE.Vector3()); s.x = h.x; s.z = h.z; s.y = this.floor(h.x, h.z); }
        if (s.form === 'drain') { const h = G.player.headWorld(new THREE.Vector3()); s.to = { x: h.x + s.dx * 0.3, y: h.y - 0.45, z: h.z + s.dz * 0.3 }; }
        if (s.pulls) this.drawn(s, dt);
        if (s.deed && !s.spent && !this.combat.playerDead) { this.casting = s.obj; DEEDS[s.form].step(this, s, dt); this.casting = null; }
        if (s.t >= s.life) { if (s.deed && !s.spent && !this.combat.playerDead) this.settle(s); this.over(s); }
      }
      if (this.live.length > 1) this.meet();
      this.live = this.live.filter(s => !s.gone);
      for (const e of this.combat.enemies) if (e.swept && !this.live.includes(e.swept) && !this.combat.cheat?.live.includes(e.swept)) e.swept = null;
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

export const DEEDS = {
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
      me.combat.breakables?.blast({ x: head.x + s.dx * d, y: s.y, z: head.z + s.dz * d }, 1.1, 2, undefined, destructionOf(s.obj).type);
      me.combat.breach?.scorch?.({ x: head.x + s.dx * d, z: head.z + s.dz * d }, 0.9 * s.k, s.obj);
      // (it washes over what it ends at, and wears it away)
      if ((s.licks = (s.licks || 0) + 1) % 3 === 0) {
        const end = { x: head.x + s.dx * (len + 0.5), y: head.y - 0.3 + 0.9 * R(), z: head.z + s.dz * (len + 0.5) };
        me.combat.breach?.stain?.({ ...end, y: head.y - 0.2 }, 1.5 * s.k, groundKind(s.obj)); G.sandbox?.works?.strike(end, 0.62 * s.k, { x: s.dx, y: 0.1, z: s.dz }, undefined, destructionOf(s.obj).type);
      }
      G.scenery?.gust(at3(s), 3);
    },
  },
  // it draws in whoever is round it, and what lies about, and strikes as it closes
  hole: {
    begin(me, s) { me.sound('Darkness5', 80, 70, s); },
    step(me, s, dt) {
      const H = CAST.hole, k = s.k, mid = at3(s, H.high);
      for (const { e, d } of me.foes(s, H.reach * k)) {
        if (!e.alive || me.heavy(e) || !spellContact(me.combat, e)) continue;
        const v = Math.min(holePull(d / k, s.t) * k * dt, d);
        if (v > 0) me.shift(e, e.fx + (s.x - (e.fx + 0.5) * T) / d * v / T, e.fy + (s.z - (e.fy + 0.5) * T) / d * v / T);
        if (d < H.core * k && !e.swept) e.swept = s;
        if (e.swept === s) e.lift = Math.min(0.9, (e.lift || 0) + 1.6 * dt);
      }
      const wide = holeSize(s.t), far = Math.min(1, s.t / (H.life * 0.8));
      for (const b of me.pieces()) b.pull(mid, H.reach * k, 30 * wide, dt, { eat: 0.45 });
      me.combat.breach?.chunks?.pull(mid, H.reach * 1.5 * k, 34 * wide, dt, { swirl: 6, hold: 0.8 * k });
      me.combat.breach?.tug?.(mid, H.reach * 1.5 * k, 34 * wide, dt, { swirl: 6 });
      // (what stands there comes up by the roots, the ground after it, and walls stone by stone: the nearest first)
      me.combat.breakables?.pull?.(mid, H.reach * 1.5 * k, 36 * wide, dt, { hold: 0.8 * k, swirl: 6, tear: H.reach * k * (0.35 + 1.0 * far) });
      if (wide > 0.3 && s.t >= (s.rips ??= 0.15)) { s.rips += 0.07; me.combat.breach?.clods?.(s, H.reach * k * (0.35 + 0.5 * far), Math.round(4 * k), s.obj); }
      if (next(s, 0.35, 0.36)) {
        const c = me.combat;
        c.breach?.of?.(s.obj); if ((s.bit || 0) % 2) c.breach?.digOn?.(at3(s), (0.7 + 2 * far) * k, undefined, destructionOf(s.obj).type); else c.breach?.wrench?.(at3(s), H.reach * k * (0.25 + 0.5 * far), 1, { size: 0.7 * k, up: 5, inward: 2 });
        if ((s.bit = (s.bit || 0) + 1) % 3 === 0) c.breach?.blast(at3(s, H.high), H.reach * 0.6 * k, 2, s.obj);
        G.sandbox?.works?.strike?.({ x: s.x, y: mid.y, z: s.z }, (1.1 + 2.3 * far) * k, null, undefined, destructionOf(s.obj).type);
        me.shake(s, 0.18 + 0.2 * far);
      }
      if (s.t < H.life - 0.05) return;
      s.spent = true;
      for (const { e } of me.foes(s, H.end * k)) me.free(e, s);
      const near = me.foes(s, H.end * k), n = s.scope === 2 ? s.each : s.left;
      for (let i = 0; i < n; i++) me.blow(s, s, H.end * k);
      for (const { e, d } of near) me.fling(e, s, d, 0.15);
      me.settle(s);
      me.ground(s, s, H.end * k); me.smash(s, H.end * k, 4, 2.2 * k + 0.5 * (s.fed || 0));
      // (it lets go of all it held)
      for (const b of [me.combat.breakables, me.combat.breach?.chunks]) b?.burst?.(mid, 3.4 * k, 7.5 + 1.5 * k);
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
      tornadoStep(s, dt, { goal: near ? me.feet(near.e) : G.sandbox?.active || s.cheat ? me.look() : null, open: (a, b) => Math.abs(me.floor(b.x, b.z) - s.y) < 1.2 && !((G.solidTopAt?.(Math.round(b.x / T - 0.5), Math.round(b.z / T - 0.5)) ?? -Infinity) > -Infinity) && me.clearWay(a, b) });
      s.y += (me.floor(s.x, s.z) - s.y) * Math.min(1, dt * 6);
      const kind = me.under(s);
      if (WHIRL[kind] && kind !== s.whirl && s.whirl !== 'thunder') { me.whirl(s, kind); me.sound({ fire: 'Fire2', ice: 'Ice1' }[kind] || 'Water3', 80, 80, s); }
      for (const { e } of me.foes(s, W.reach * k)) {
        if (me.heavy(e) || s.held.has(e) || e.swept || s.let.get(e) > s.t || !spellContact(me.combat, e)) continue;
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
      me.combat.breach?.chunks?.pull(at3(s, 1.6), 3.2 * k, 18, dt, { swirl: 11, up: 19 });
      me.combat.breach?.tug?.(at3(s, 2.6), 5 * k, 30, dt, { swirl: 11 });
      me.combat.breakables?.pull?.(at3(s, 2), 3.4 * k, 20, dt, { swirl: 12, up: 22, tear: 2 * k });
      // (stones and tiles go up into it, a few at a time)
      if (G.sandbox?.works && s.t > W.first && s.t >= (s.plucks ??= 0)) { s.plucks = s.t + 0.14; G.sandbox.works.pluck(s, 3.1 * k, Math.round(7 * k)); }
      if (!next(s, W.first, W.tick)) return;
      me.combat.breach?.stain?.(at3(s, 1.4), 1.9 * k, { fire: 'fire', ice: 'ice', thunder: 'thunder', water: 'water', wet: 'water' }[s.whirl] || groundKind(s.obj));
      me.blow(s, s, (W.reach + 0.4) * k);
      me.combat.breach?.hit?.(at3(s, 0.6), new THREE.Vector3(Math.cos(s.a), 0, Math.sin(s.a)), 2, undefined, s.obj);
      // (a furrow where it goes, of what it carries)
      me.combat.breach?.digOn?.(at3(s), 0.95 * k, { fire: 'fire', ice: 'ice', thunder: 'thunder' }[s.whirl] || 'wind', destructionOf(s.obj).type);
      G.sandbox?.works?.blast(at3(s, 1.2 * k), 1.9 * k, 1.5 * k, undefined, destructionOf(s.obj).type);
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
      me.combat.breach?.stain?.(at3(s, 0.8), Math.max(1.4, r * ring[1] * 0.8), groundKind(s.obj) || 'fire');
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
      // (with no one there it seeks what is highest, and runs down it to the ground)
      const works = G.sandbox?.works, top = !e && works?.peak(s.x + 1.6 * R(), s.z + 1.6 * R(), 1.9 * s.k);
      if (top) { Object.assign(at, { x: top.x, y: top.y, z: top.z }); s.over = Math.max(s.over || 0, top.y - s.y); }
      s.bolts.push(at);
      me.blow(s, at, s.scope === 2 ? reach * s.k : 1.2);
      if (top) { works.split(top, 0.46 * s.k); if (s.bolts.length < 4) me.combat.breach?.stain?.({ ...at, y: s.y + (top.y - s.y) * (s.bolts.length % 2 ? 0.65 : 0.3) }, 1.4 * s.k, 'thunder'); at.y = top.y; }
      // (what it breaks at its foot comes a frame later than the seam down the stones: both at once held the game up)
      const foot = () => { const was = me.casting; me.casting = s.obj; me.ground(s, { ...at, y: s.y }, 1.3 * s.k); me.smash({ x: at.x, y: s.y + 0.6, z: at.z }, 1.4 * s.k, 3, 1.1 * s.k); me.casting = was; };
      if (top) me.after(0.001, foot); else foot();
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
        me.combat.breach?.stain?.(at3(p, 1.5), 2.5 * s.k, 'ice');
        me.ground(s, p, 1.4 * s.k); me.smash({ ...p, y: p.y + 0.9 }, 1.9 * s.k, 3, 1.3 * s.k);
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
      for (let d = 1.4; d < s.len + 0.6; d += 1.2) me.combat.breakables?.blast({ x: head.x + s.dx * d, y: me.floor(head.x + s.dx * d, head.z + s.dz * d) + 0.5, z: head.z + s.dz * d }, 1.1, 5, undefined, destructionOf(s.obj).type);
      for (let d = 1.8; d < s.len + 0.4; d += 1.9) me.combat.breach?.scorch?.({ x: head.x + s.dx * d, z: head.z + s.dz * d }, 0.85 * s.k, s.obj);
      me.combat.breach?.hit?.(at3(s), new THREE.Vector3(s.dx, 0, s.dz), 3, undefined, s.obj);
      // (through a wall and on: a hole of its own width)
      G.sandbox?.works?.bore(Array.from({ length: 8 }, (_, i) => ({ x: s.x + s.dx * i * 0.4, y: s.y, z: s.z + s.dz * i * 0.4 })), 0.72 * s.k, { x: s.dx, y: 0, z: s.dz }, false, destructionOf(s.obj).type);
      me.combat.breach?.stain?.(at3(s), 1.4 * s.k, groundKind(s.obj));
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
        me.blow(s, p, D.reach * s.k); me.ground(s, p, 0.8 * s.k); me.smash({ ...p, y: p.y + 0.4 }, 1.3 * s.k, 3, 0.9 * s.k);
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
      me.combat.breakables?.blast(at3(s), 1.3 * s.k, 2, undefined, destructionOf(s.obj).type); me.ground(s, s, 1); me.combat.breach?.scorch?.(at3(s), 0.8 * s.k, s.obj);
    },
  },
  // a dark moon stands over them and draws their life up into itself, and to the caster
  moon: {
    begin(me, s) { me.sound('Darkness5', 70, 110, s); },
    step(me, s, dt) {
      if (s.target?.alive) Object.assign(s, me.feet(s.target));
      const near = me.foes(s, CAST.moon.reach * s.k), M = CAST.moon, mid = at3(s, M.high * 0.8), up = Math.min(1, s.t / 0.8);
      // (what is loose, and what stands there, is drawn up under it, and falls as it goes)
      if (s.t < M.life - 0.35) {
        for (const b of me.pieces()) b.pull(mid, M.reach * 1.9 * s.k, 30 * up, dt, { swirl: 3 });
        me.combat.breach?.chunks?.pull(mid, M.reach * 1.9 * s.k, 34 * up, dt, { swirl: 3, hold: 0.7 * s.k });
        me.combat.breakables?.pull?.(mid, M.reach * 1.9 * s.k, 34 * up, dt, { swirl: 3, hold: 0.7 * s.k, tear: M.reach * s.k * up });
        if (s.t >= (s.lifts ??= 0.3)) { s.lifts += 0.16; me.combat.breach?.clods?.(s, M.reach * 0.7 * s.k, Math.round(3 * s.k), s.obj); G.sandbox?.works?.pluck(s, M.reach * 0.8 * s.k, 5, { swirl: 2, up: 6, inward: 2 }); }
        if (!s.dug && s.t > 0.7) { s.dug = true; me.combat.breach?.of?.(s.obj); me.combat.breach?.craterSoon?.(at3(s), 1.3 * s.k); me.combat.breach?.stain?.(at3(s, 1.2), 2 * s.k, 'dark'); }
      }
      if (!next(s, CAST.moon.first, 0.25)) return;
      for (const e of me.blow(s, s, CAST.moon.reach * s.k, near.map(o => o.e))) { const h = G.player.headWorld(new THREE.Vector3()); me.add('drain', s.obj, me.feet(e), { up: e.h * 0.5, dx: 0, dz: 0, to: { x: h.x, y: h.y - 0.45, z: h.z } }); }
    },
  },
};
