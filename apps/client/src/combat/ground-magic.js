// Magic that stays on the ground (setting: groundMagic). A fire, ice, lightning or water skill
// that strikes the ground - the player's, a companion's or an enemy's - leaves its element there (world/ground-magic.js
// has the rules, world/ground-magic-view.js the look), and what lies there acts on whoever stands in it:
//   fire       burns, a share of the skill's own blow every second, by the target's resistances
//   ice        slows whoever walks on it
//   lightning  runs through water and strikes everyone standing in it
// It never opens or shuts a way, touches no event, wakes no monster that is not fighting yet, and leaves the player and
// the companions at least 1 HP, as the game's own slip damage does. It is gone with the map. Not in co-op: what each
// player's world would do to the same monster has to be agreed first.
import * as THREE from 'three';
import { spellContact } from './field-enemies.js';
import { G, magicOn } from '../core/globals.js';
import { T } from '../world/mapmesh.js';
import { isWater } from '../world/tiles.js';
import { isFoliageTile } from '../world/foliage.js';
import { isTreeCell } from '../world/tree-list.js';
import { shotStyle } from '../game/skilljudge.js';
import { GroundField } from '../world/ground-magic.js';
import { GroundMagicView } from '../world/ground-magic-view.js';

export const BURN_EVERY = 1, BURN_GRACE = 0.5;       // s between burns; before the first (time to step out)
const BURN_SHARE = 0.12, ARC_SHARE = 0.35;           // of the skill's own damage
const BURN_CAP = 0.05, ARC_CAP = 0.08;               // of max HP, at most, on the player and the companions
const SLOW = 0.55, OFF_GROUND = 0.45;                // walking on ice; a body this high (m) over the floor is not on it
const SPOT = 0.8, AREA_MAX = 2.4;                    // how far (tiles) a single blow and the widest area reach
const FALL = 2.6;                                    // m: magic that ends higher than this over the floor leaves nothing on it
const CHARGE_TIME = 0.45, SAME_BOLT = 0.4;
const ELEMENT = { 3: 'fire', 4: 'ice', 5: 'thunder', 6: 'water', 12: 'fire' };

// the element an item or skill leaves on the ground, by its number in the database (water has none of its own beyond two
// spells: those that look it, but not the bites and blows that borrow its picture)
export function groundElement(obj) {
  if (!obj) return null;
  const el = ELEMENT[obj.damage?.element_id | 0];
  if (el) return el;
  return obj.hit_type !== 1 && shotStyle(obj) === 'water' ? 'water' : null;
}

// what the map's ground is, for the rules: by the game's own terrain tags (its footstep sounds) - 2 grass, 4 water,
// 5 acid, 7 snow -, the tree sheets and the first water autotile
export function mapGround() {
  const tiles = new Map();
  let grid = null;
  const look = (x, y) => {
    const ids = [0, 1, 2].map(z => grid.tile(x, y, z)), tag = grid.terrainTag(x, y), names = grid.tileset?.tileset_names;
    const tree = ids.some(id => isFoliageTile(id, names) || isTreeCell(id, names));
    const pond = isWater(ids[0]) && ids[0] < 2048 + 48 && ![5, 7].includes(tag) && !grid.isDamage(x, y) && !ids[1] && !ids[2];
    const water = tag === 4 || pond;
    const grass = !water && (tag === 2 || tree);
    return { water, grass, snow: tag === 7, open: water || grass || grid.anyPassable(x, y) };
  };
  return {
    at(x, y) {
      const m = G.map;
      if (!m?.grid) return null;
      if (m.grid !== grid) { grid = m.grid; tiles.clear(); }
      if (!m.validW(x, y)) return null;
      const wx = m.wrapX(x), wy = m.wrapY(y);
      if ((G.solidTopAt?.(wx, wy) ?? -Infinity) > -Infinity) return null;
      const h = G.floorAt(wx, wy) / T;
      // (a stage set lies over the map there: its boards, nothing of the map's)
      if (G.terrain?.setAt?.(wx, wy)) return { x: wx, y: wy, h, grass: false, water: false, snow: false };
      const k = wx + wy * grid.w;
      let c = tiles.get(k);
      if (!c) tiles.set(k, c = look(wx, wy));
      return c.open ? { x: wx, y: wy, h, grass: c.grass, water: c.water, snow: c.snow } : null;
    },
    raining() { const w = G.screen?.weather; return !!w && w.target > 0 && ['rain', 'storm'].includes(w.type); },
  };
}

export class GroundMagic {
  constructor(combat, { env = mapGround(), random = Math.random, view = parent => new GroundMagicView(parent) } = {}) {
    this.combat = combat;
    this.field = new GroundField(env, { random });
    this.makeView = view; this.view = null;
    this.time = 0; this.charges = []; this.chargeId = 0; this.set = null;
    this.burns = new WeakMap(); this.shocks = new WeakMap();
  }
  get on() { return magicOn('groundMagic') && !G.coop?.active && !!G.map?.grid; }
  clear() {
    this.field.clear(); this.charges = [];
    this.burns = new WeakMap(); this.shocks = new WeakMap();
    this.view?.dispose(); this.view = null;
  }

  // ---- magic strikes the ground -----------------------------------------------------------------
  // at: world position; r: tiles; source: { obj, user (battler), e (the enemy that cast it), struck (whom it hit itself) }
  strike(obj, at, r, source) {
    const element = this.on && groundElement(obj);
    if (!element || !at) return null;
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5;
    // (one's own fire is never lit under one's own feet - it can still come round through the grass)
    const pc = element === 'fire' && !source.e && this.bodies().find(b => b.player);
    const own = pc && this.field.env.at(Math.round(pc.fx), Math.round(pc.fy));
    const res = this.field.strike(element, fx, fy, Math.min(r, AREA_MAX), { ...source, obj }, own ? c => c.x === own.x && c.y === own.y : null);
    const spot = new THREE.Vector3(at.x, G.floorAt(fx, fy) + 0.2, at.z);
    if (res.steam.length) this.steam(res.steam);
    if (res.changed.length) this.sound(element, spot);
    if (res.charged.length) this.discharge(res.charged, { ...source, obj }, spot);
    return res;
  }
  // a shot of either side that ended without striking a body (combat.js finishProjectiles): on the floor under it, or -
  // stopped by a wall - at the foot of the wall on its own side
  shotEnded(p) {
    if (!this.on || p.hit || p.shielded || p.aoe || p.ghost || !['player', 'enemy', 'mirror'].includes(p.owner)) return;
    const obj = p.usable || p.skill;
    if (!groundElement(obj)) return;
    const at = p.mesh.position.clone(), back = p.vel?.clone().setY(0);
    if (back?.lengthSq() > 1e-6) {
      back.normalize().multiplyScalar(-0.35 * T);
      for (let i = 0; i < 3 && !this.field.env.at(Math.round(at.x / T - 0.5), Math.round(at.z / T - 0.5)); i++) at.add(back);
    }
    if (at.y - G.floorAt(at.x / T - 0.5, at.z / T - 0.5) > FALL) return;
    this.strike(obj, at, SPOT, p.owner === 'enemy' ? this.enemySource(p.enemy) : { user: G.state.party.leader() });
  }
  // an enemy a skill has just landed on (combat.js applyUsableToEnemy): the ground at its feet
  landed(e, obj, by = null) {
    if (!this.on || (e.hover || 0) > FALL) return;
    this.strike(obj, e.worldPos(new THREE.Vector3()), SPOT, { user: by || G.state.party.leader(), struck: e });
  }
  burst(obj, at, radius) { if (this.on) this.strike(obj, at, radius / T, { user: G.state.party.leader() }); }
  // an enemy's attack over an area of the floor (areaSpan: its middle and how wide it is, m)
  enemyArea(e, skill, span) { if (this.on && span) this.strike(skill, { x: span.x, y: 0, z: span.z }, span.w / 2 / T, this.enemySource(e)); }
  enemySource(e) { return { user: e?.b || null, e: e || null }; }

  // ---- what lies there acts ---------------------------------------------------------------------
  // everyone who can stand in it: the player, the companions, the enemies fighting
  bodies() {
    const out = [], leader = G.state?.party?.leader();
    if (leader && !this.combat.playerDead && !this.combat.spectating && !(G.player?.aloft?.())) {
      const head = G.player.headWorld(new THREE.Vector3());
      out.push({ who: leader, player: true, b: leader, fx: head.x / T - 0.5, fy: head.z / T - 0.5 });
    }
    for (const al of this.combat.allies?.struckable?.() || []) {
      const b = !al.remote && al.living?.()[0];
      if (b) out.push({ who: al, ally: al, b, fx: al.fx, fy: al.fy });
    }
    for (const e of this.combat.allTargets()) if ((e.battle || e.fieldSymbol?.ordinary) && !e.puppet && (e.hover || 0) < OFF_GROUND) out.push({ who: e, e, b: e.b, fx: e.fx, fy: e.fy });
    return out;
  }
  hurt(body, source, share, cap, color) {
    const { b } = body, c = this.combat;
    if (!source?.user || !b || b.hp <= 0) return 0;
    const skill = source.obj;
    if (![1, 5].includes(skill.damage?.type) || b.certainty?.(1, skill.hit_type ?? 1)) return 0;     // (no HP to take, or always evaded)
    // (the skill's own blow, with its element and the target's resistances, taken as plain HP damage)
    const blow = { ...skill, damage: { ...skill.damage, type: 1 } };
    let v = c.computeDamage(source.user, b, blow, share);
    if (!(v > 0)) return 0;
    if (!body.e) v = Math.min(v, Math.max(1, Math.floor(b.mhp * cap)), b.hp - 1);
    if (!(v > 0)) return 0;
    if (body.e && !spellContact(c, body.e)) return 0;
    const dealt = c.applyResourceDamage(null, b, blow, v).hpDamage;
    if (body.player) { c.slipHurt(dealt); return dealt; }
    const p = body.who.worldPos(new THREE.Vector3()); p.y += (body.who.h || 1.6) * 0.8;
    c.popup(p, String(dealt), color);
    if (body.e) {
      if (body.e.bar) body.e.bar.visible = true;
      body.e.drawBar();
      c.checkEnemyDeath(body.e);
    }
    return dealt;
  }
  burnAll() {
    if (!this.field.fires()) return;
    for (const body of this.bodies()) {
      const cell = this.field.cellAt(body.fx, body.fy);
      if (cell?.kind !== 'fire' || (cell.source?.e && cell.source.e === body.e)) { this.burns.delete(body.who); continue; }
      const next = this.burns.get(body.who);
      if (next === undefined) { this.burns.set(body.who, this.time + BURN_GRACE); continue; }
      if (this.time < next || (body.player && G.player.invuln > 0)) continue;
      this.burns.set(body.who, this.time + BURN_EVERY);
      this.hurt(body, cell.source, BURN_SHARE, BURN_CAP, '#ff9a40');
    }
  }
  discharge(cells, source, spot) {
    // (the hits of one skill, a moment apart, are one bolt to whoever stands in the water)
    const wet = new Set(cells.map(c => `${c.x},${c.y}`));
    for (const body of this.bodies()) {
      if (body.e && (body.e === source.e || body.e === source.struck)) continue;
      const at = this.field.env.at(Math.round(body.fx), Math.round(body.fy));
      if (!at || !wet.has(`${at.x},${at.y}`) || this.time - (this.shocks.get(body.who) ?? -99) < SAME_BOLT) continue;
      if (body.player && G.player.invuln > 0) continue;
      this.shocks.set(body.who, this.time);
      this.hurt(body, source, ARC_SHARE, ARC_CAP, '#ffff80');
    }
    if (this.charges.some(c => this.time - c.t0 < 0.12)) return;
    this.charges = [...this.charges.slice(-2), { id: ++this.chargeId, t0: this.time, t: 0, life: CHARGE_TIME, cells }];
    this.sound('thunder', spot);
  }
  // how fast one walks there (1: as ever)
  pace(b, fx, fy) {
    return this.on && this.field.kindAt(fx, fy) === 'ice' && (b?.elementRate?.(4) ?? 1) > 0 ? SLOW : 1;
  }
  enemyPace(e) { return (e.hover || 0) < OFF_GROUND ? this.pace(e.b, e.fx, e.fy) : 1; }
  playerPace(fx, fy) { return G.player?.aloft?.() ? 1 : this.pace(G.state?.party?.leader(), fx, fy); }

  sound(element, at) {
    const se = { fire: ['Fire1', 70, 110], ice: ['Ice1', 65, 110], thunder: ['Thunder1', 75, 130], water: ['Water1', 70, 100] }[element];
    if (this.time - (this.lastSound?.[element] ?? -99) < 0.2) return;
    (this.lastSound ||= {})[element] = this.time;
    G.audio?.playSe(G.seAt(...se), at);
  }
  steam(cells) {
    for (const c of cells.slice(0, 8)) {
      const x = G.map.nearX(c.x, G.map.playerChar?.fx ?? c.x), y = G.map.nearY(c.y, G.map.playerChar?.fy ?? c.y);
      this.combat.spawnGlow(new THREE.Vector3((x + 0.5) * T, G.floorAt(c.x, c.y) + 0.3, (y + 0.5) * T),
        { color: 0xb8c4cc, size: 0.7, life: 1.1, grow: 2.2, vel: new THREE.Vector3(0, 0.9, 0), grav: 0, normal: true, opacity: 0.4 });
    }
  }

  update(dt, paused) {
    const set = G.terrain?.set || null;
    if (!this.on || set !== this.set) { this.set = set; if (!this.field.empty || this.view) this.clear(); if (!this.on) return; }
    if (!paused) {
      this.time += dt;
      this.field.update(dt);
      for (const c of this.charges) c.t += dt;
      if (this.charges.some(c => c.t >= c.life)) this.charges = this.charges.filter(c => c.t < c.life);
      this.burnAll();
    }
    const trees = this.combat.breakables?.fires || [];
    if (this.field.empty && !this.charges.length && !trees.length) { if (this.view) this.view.root.visible = false; return; }
    this.view ||= this.makeView(this.combat.root);
    this.view.root.visible = true;
    const m = G.map, pc = m.playerChar, loops = m.loopX || m.loopY;
    this.view.update(this.field, { time: this.time, bright: 0.55 + 0.45 * THREE.MathUtils.clamp(G.settings.fxBrightness ?? 0.5, 0.1, 1), charges: this.charges, trees,
      placeKey: loops ? `${Math.round(pc.fx)},${Math.round(pc.fy)}` : '', place: (x, y) => [m.nearX(x, pc.fx), m.nearY(y, pc.fy)], floorAt: G.floorAt });
  }
}
