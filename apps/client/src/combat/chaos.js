// Demolition lasts for this visit only. The normal story planner never sees a chaos
// opening. Collision, shots, saves and the view share the same cleared cells.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { BitByBit } from '../core/bit-by-bit.js';
import { hidePart, showPart } from '../world/breakables.js';
import { clearEdgeCache } from '../world/collision.js';
import { RailDamage } from '../world/rail-damage.js';
import { allRound } from '../world/clearings.js';
import { T } from '../world/debris.js';
import { PIT } from '../world/craters.js';
import { DIRS } from '../world/tunnels.js';
import { isWater, isWaterfall } from '../world/tiles.js';
import { LAND } from '../world/land.js';
import { excavation, excavationHeight, ruinGeometry } from '../world/ruins.js';
import { sections, splitSection } from '../world/building-cuts.js';
import { PLAYER_BLOCK_REGIONS, SWITCH_PASS } from '../world/mapanalysis.js';
import { bladeTrap, boatRole, sceneryBarrier, eventMaterial, tileBarrier } from '../entities/event-scenery.js';
import { cheatOf, enemyBlow } from '../game/skill-library.js';
import { blastArrival, impact, radiusScale, SURFACES } from '../game/destruction-library.js';

const key = (x, y) => x + y * G.map.grid.w;
const plot = (x, y) => `${x >> 3},${y >> 3}`;
const steps = Object.values(DIRS);
const glass = [[134, 206, 255], [210, 240, 255]];
export const invisibleBarrier = e => e.page && !e.erased && !e.through && e.priorityType === 1 &&
  !e.tileId && !e.characterName && e.symbolId == null;
const decoration = e => sceneryBarrier(e, G.map?.sceneActors);
const blade = e => bladeTrap(e, G.map?.sceneActors);
// A move route sets x/y to the destination before the sprite gets there.
const bladeX = e => G.map.wrapX(Math.round(e.realX ?? e.x));
const bladeY = e => G.map.wrapY(Math.round(e.realY ?? e.y));
export const eventBarrier = e => invisibleBarrier(e) || decoration(e);
const inert = e => (e.tileId || e.characterName) ? decoration(e) && boatRole(e, G.map?.sceneActors) !== 'ferry' :
  invisibleBarrier(e) && !e.page.move_type && !(e.list || []).some(c => ![0, 108, 408].includes(c.code));
// A silent gate may change pages when a lever elsewhere is used. Break its
// picture, but give it the same conservative route check as an active script.
function controlled(e) {
  if (e.event?.pages?.length > 1) return true;
  const c = e.page.condition;
  return c && (c.switch1_valid || c.switch2_valid || c.self_switch_valid || c.variable_valid || c.item_valid || c.actor_valid);
}

export class Chaos {
  constructor(breach, material) {
    this.breach = breach;
    this.combat = breach.combat;
    this.material = material;
    this.mesh = G.view.mesh;
    this.grid = G.map.grid;
    this.loop = !!(G.map.loopX || G.map.loopY);
    this.barriers = new Map();
    this.routes = new Map();
    this.rails = new RailDamage(this);
    this.restore = new Set();
    this.cells = new Map();
    this.dents = new Map();
    this.plots = new Map();
    this.dirty = new Set();
    this.wakePlots = new Set();
    this.work = new BitByBit();
    this.pending = new Set();
    this.fronts = [];
    const pc = G.map.playerChar;
    this.home = [Math.round(pc.fx), Math.round(pc.fy)];
    if (this.loop) this.home = [G.map.wrapX(this.home[0]), G.map.wrapY(this.home[1])];
    this.nextSound = 0;
    this.crushed = new WeakMap();
    clearEdgeCache();
  }
  get on() {
    return this.grid === G.map?.grid && !G.coop?.active && !G.coop?.phantom && !G.terrain?.set && this.loop === !!(G.map.loopX || G.map.loopY);
  }
  // An event can own the route through a wall even after the masonry is gone.
  // Only open cells participate in walking, aiming, ground excavation and saves.
  cell(x, y) {
    const tile = this.removed(x, y);
    return tile?.guarded ? null : tile;
  }
  removed(x, y) {
    if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); }
    return this.grid.valid(x, y) ? this.cells.get(key(x, y)) || null : null;
  }
  inert(e) { return inert(e); }
  anchored(x, y, events = this.events(x, y)) {
    return !!SWITCH_PASS[this.grid.region(x, y)] || events.some(e => !inert(e) || controlled(e)) ||
      !!G.view.analysis?.exits?.some(e => e.x === x && e.y === y);
  }
  occupied(x, y) {
    const on = o => this.loop ? G.map.wrapX(Math.round(o.fx)) === x && G.map.wrapY(Math.round(o.fy)) === y :
      Math.round(o.fx) === x && Math.round(o.fy) === y;
    return on(G.map.playerChar) || this.combat.enemies?.some(e => e.alive && on(e));
  }
  restoreBlocked(b) {
    // A moving blade may still reserve the next cell while drawn in this one.
    return this.occupied(b.x, b.y) || (b.blade && this.occupied(b.blade.x, b.blade.y));
  }
  hides(e) { return this.passes(e) && inert(e); }
  brokenBlade(e) { return !!this.barriers.get(e)?.blade && this.passes(e); }
  sealed(x, y) { return G.arena?.blocksCell?.(x, y) || G.arena?.shuts?.(x, y); }
  current(e, b) {
    return b && b.page === e.page && b.list === e.list &&
      (b.blade || b.boat === 'drifting' || b.x === e.x && b.y === e.y) &&
      (!b.boat || b.boat === boatRole(e, G.map?.sceneActors)) &&
      b.tile === e.tileId && b.name === e.characterName && b.index === e.characterIndex &&
      (b.blade ? blade(e) : eventBarrier(e));
  }
  wreck(e) {
    const b = this.barriers.get(e);
    return !!(b?.boat === 'ferry' && b.broken && this.on && this.current(e, b) && !this.sealed(e.x, e.y));
  }
  passes(e) {
    // Blank, stationary placeholders have no body in the 3D world. Recheck
    // the live page so a replacement NPC or switch gate still owns its cell.
    if (this.emptyEvent(e) && this.on && !this.sealed(e.x, e.y)) return true;
    const b = this.barriers.get(e);
    return !!(b?.broken && b.boat !== 'ferry' && this.on && this.current(e, b) && !this.sealed(e.x, e.y));
  }
  emptyEvent(e) {
    return invisibleBarrier(e) && !controlled(e) && !e.moveRouteForcing && !e.moveType && inert(e);
  }
  // Called only for a rejected crossing. The original grid remains intact
  // for scripted movement, event pages, map transfers and co-op.
  reserved(x, y) {
    const r = this.grid.region(x, y);
    return SWITCH_PASS[r] || G.map.regionCalls?.[r] || G.view.analysis?.exits?.some(e => e.x === x && e.y === y) ||
      G.map.eventList.some(e => e.x === x && e.y === y && e.page && !e.erased && !this.emptyEvent(e) && !this.hides(e));
  }
  clearFloor(x, y) {
    const m = this.mesh;
    if (m.isSolid(x, y) || m.isBlock?.(x, y) ||
        m.isStackCell?.(x, y) || m.isRaisedTop?.(x, y) || m.isCliffAt?.(x, y) ||
        this.grid.isCounter?.(x, y) || !this.safe(x, y)) return false;
    const props = this.combat.breakables;
    if (props?.byCell?.has(x + ',' + y) && !props.gone(x, y)) return false;
    return !this.reserved(x, y);
  }
  freeEdge(x, y, nx, ny) {
    if (!this.on || !this.grid.valid(x, y) || !this.grid.valid(nx, ny) ||
        this.mesh.railFinish?.(x, y, nx, ny) || this.removed(x, y)?.guarded || this.removed(nx, ny)?.guarded) return false;
    return this.clearFloor(x, y) && this.clearFloor(nx, ny) &&
      Math.abs(this.breach.ground(x, y) - this.breach.ground(nx, ny)) <= 0.8;
  }
  near(x, y) {
    if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); }
    if (this.cell(x, y)) return this.home;
    if (this.rails.adjacent(x, y) && ![2, 4, 6, 8].some(d => {
      const [dx, dy] = DIRS[d];
      const a = G.map.wrapX(x + dx), b = G.map.wrapY(y + dy);
      return !this.cell(a, b) && !this.rails.open(x, y, a, b) && G.map.playerEdgePassable(x, y, d);
    })) return this.home;
    for (const b of this.barriers.values()) if (b.broken && b.blocking && b.x === x && b.y === y) return this.home;
    return null;
  }
  forget(e) {
    // A page change can turn an otherwise clear crossing into a gate,
    // even when the previous page had no damage record.
    clearEdgeCache();
    const b = this.barriers.get(e);
    if (!b) return;
    this.removeBarrier(e, b);
    const tile = this.removed(b.x, b.y);
    if (tile?.events.has(e)) {
      if (this.occupied(b.x, b.y)) this.restore.add(tile);
      else this.undo(-Infinity, t => t.x === b.x && t.y === b.y);
    }
  }
  removeBarrier(e, b, wear = 0) {
    this.restore.delete(b);
    if (b.broken && b.tile) clearEdgeCache();
    if (wear) {
      b.broken = false;
      b.wear = wear;
      b.since = b.history.at(-1)[0];
    } else this.barriers.delete(e);
    if (b.sides) {
      const k = key(b.x, b.y), routes = this.routes.get(k);
      routes.delete(b.sides);
      if (!routes.size) this.routes.delete(k);
      b.sides = null;
      clearEdgeCache();
    }
  }
  routeAllows(i, j) {
    const routes = this.routes.get(i);
    if (routes) for (const sides of routes) if (!sides.has(j)) return false;
    return true;
  }
  // A scripted gate may shatter, but it cannot be the first route between
  // two regions. Use the live, two-way walk, excluding touch scenes and exits.
  scriptSides(barrier) {
    const { x, y } = barrier;
    const sides = [];
    for (const [dx, dy] of steps) {
      const a = G.map.wrapX(x + dx), b = G.map.wrapY(y + dy);
      if (!this.grid.valid(a, b) || this.sealed(a, b)) continue;
      if (this.cell(a, b) || !this.mesh.isSolid(a, b) && !this.blocked(a, b)) sides.push([a, b]);
    }
    const step = sides.length > 1 && this.breach.env().step;
    if (step && !allRound(sides, (a, b, dir) => {
      const to = step(a, b, dir);
      return to && to[0] === x && to[1] === y ? null : to;
    })) {
      // The player can enter the broken face and use the original trigger,
      // then leave by the same face. Only a quest page change lifts the seal.
      const pc = G.map.playerChar;
      const distance = ([a, b]) => Math.hypot(G.map.nearX(a, pc.fx) - pc.fx, G.map.nearY(b, pc.fy) - pc.fy);
      sides.sort((a, b) => distance(a) - distance(b));
      sides.length = 1;
      barrier.locked = true;
    }
    barrier.sides = new Set(sides.map(([a, b]) => key(a, b)));
    const k = key(x, y);
    if (!this.routes.has(k)) this.routes.set(k, new Set());
    this.routes.get(k).add(barrier.sides);
    clearEdgeCache();
  }
  // Damage belongs to one page at one position. Never erase the event, set
  // through, start a command list, or let a replacement page inherit damage.
  strike(events, x, y, from, power, quiet, facade) {
    let hit = false, broke = false, look;
    for (const e of events) {
      const boat = boatRole(e, G.map?.sceneActors);
      if (!eventBarrier(e) || this.emptyEvent(e) || facade && !boat && !inert(e)) continue;
      let b = this.barriers.get(e);
      if (!this.current(e, b)) {
        if (b) this.forget(e);
        b = { x, y, page: e.page, list: e.list, tile: e.tileId, name: e.characterName,
          boat, blade: blade(e) ? e : null, blocking: boat !== 'ferry' && (e.priorityType === 1 || tileBarrier(e, this.grid)),
          index: e.characterIndex, wear: 0, history: [] };
        this.barriers.set(e, b);
      }
      if (b.broken) continue;
      if (b.blade) { b.x = x; b.y = y; }
      if (!quiet && (e.tileId || e.characterName)) look = eventMaterial(e);
      hit = true;
      b.since = this.breach.time;
      b.history.push([b.since, b.wear]);
      b.wear += power || 1.2;
      if (b.wear < 1.2) continue;
      // Check before hiding this sprite so the detour cannot go through it.
      if (b.blocking && !b.blade && b.boat !== 'drifting' && (!inert(e) || controlled(e))) this.scriptSides(b);
      b.broken = broke = true;
      if (b.tile && b.blocking) clearEdgeCache();
    }
    if (hit && !quiet) {
      const px = this.loop && Number.isFinite(from.x) ? G.map.nearX(x, from.x / T - 0.5) : x;
      const py = this.loop && Number.isFinite(from.z) ? G.map.nearY(y, from.z / T - 0.5) : y;
      const p = new THREE.Vector3((px + 0.5) * T, from.y ?? this.breach.ground(x, y) + 0.8, (py + 0.5) * T);
      const colours = look?.colours || glass;
      if (broke) this.burst(p, { x, y, colours, surface: look?.surface }, from);
      else this.breach.chips([x, y], p, [0, 0], 5, 0.5, colours, SURFACES[look?.surface || 'glass'].kind);
    }
    return hit;
  }
  safe(x, y, structure = false, wading = false) {
    const m = G.view.mesh;
    return (!this.loop || !!G.view.loop?.copies?.length) && this.grid.valid(x, y) && !m.isVoid?.(x, y) && !m.isPit(x, y) && !m.isSlope?.(x, y) &&
      (wading || !isWater(this.grid.tile(x, y, 0)) || structure && !!this.grid.tile(x, y, 1) && !isWater(this.grid.tile(x, y, 1))) &&
      !this.sealed(x, y) && !G.sandbox?.works?.has(x, y);
  }
  // A walkable A1 channel can meet a breached wall (Serpent God's Altar).
  // Only the untouched bank gets this exception, never a demolished tile over
  // deep water. Require the original passage flag facing the opening.
  bank(x, y, nx, ny) {
    const id = this.grid.tile(x, y, 0);
    if (!isWater(id) || isWaterfall(id) || !this.safe(x, y, false, true) || this.blocked(x, y) ||
        this.mesh.isSolid(x, y) || this.mesh.railFinish?.(x, y, nx, ny) || this.reserved(x, y)) return false;
    const d = x !== nx ? G.map.wrapX(x + 1) === nx ? 6 : 4 : G.map.wrapY(y + 1) === ny ? 2 : 8;
    return this.grid.passable(x, y, d, G.map.tilesAt(x, y, true));
  }
  blocked(x, y) {
    const r = this.grid.region(x, y);
    return !this.grid.anyPassable(x, y) || G.map.blockedCells?.has(key(x, y)) || PLAYER_BLOCK_REGIONS.includes(r) || (SWITCH_PASS[r] && !G.state.sw(SWITCH_PASS[r]));
  }
  edge(x, y, nx, ny) {
    if (!this.on) return null;
    if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); nx = G.map.wrapX(nx); ny = G.map.wrapY(ny); }
    if (this.routes.size && this.grid.valid(x, y) && this.grid.valid(nx, ny)) {
      const i = key(x, y), j = key(nx, ny);
      if (!this.routeAllows(i, j) || !this.routeAllows(j, i)) return false;
    }
    if (!this.cells.size && !this.rails.damage.size) return null;
    if (!this.grid.valid(x, y) || !this.grid.valid(nx, ny)) return null;
    const a = this.removed(x, y), b = this.removed(nx, ny);
    if (a?.guarded || b?.guarded) return null;
    const rail = this.rails.open(x, y, nx, ny);
    if (!a && !b && !rail) return null;
    if (SWITCH_PASS[this.grid.region(x, y)] || SWITCH_PASS[this.grid.region(nx, ny)]) return null;
    // Retain the usual shore, staircase and drop rules beside a floor tile.
    if ((!this.safe(x, y) && (a || !b || !this.bank(x, y, nx, ny))) ||
        (!this.safe(nx, ny) && (b || !a || !this.bank(nx, ny, x, y)))) return a?.wall || b?.wall ? false : null;
    if (rail && (G.map.tilesAt(x, y, true) || G.map.tilesAt(nx, ny, true))) return null;
    // A broken chair on otherwise open floor cannot clear an adjoining fence.
    if (!rail && !a?.wall && !b?.wall) {
      const d = x !== nx ? G.map.wrapX(x + 1) === nx ? 6 : 4 : G.map.wrapY(y + 1) === ny ? 2 : 8;
      if (this.rails.candidate(x, y, nx, ny, d)) return null;
    }
    const open = (i, j) => !G.view.mesh.isSolid(i, j) && (!this.blocked(i, j) || this.clearFloor(i, j));
    return !!(a || open(x, y)) && !!(b || open(nx, ny)) && Math.abs((a?.floor ?? this.breach.ground(x, y)) - (b?.floor ?? this.breach.ground(nx, ny))) <= 0.8;
  }
  // Do not change an event page or erase it. Blank stationary blockers and
  // inert tile decorations disappear only while that very page is inert.
  events(x, y) { return G.map.eventList.filter(e => !e.erased && e.page && e.x === x && e.y === y); }
  clearTile(x, y, from, { force = false, quiet = false, power = 0, barrierOnly = false, slice = false, skipBlades = false } = {}) {
    if (!this.on || !this.grid.valid(x, y) || this.sealed(x, y)) return false;
    const events = G.map.eventList.filter(e => {
      if (e.erased || !e.page) return false;
      if (e.trigger !== 2 || e.moveType !== 3 || !blade(e)) return e.x === x && e.y === y;
      return !skipBlades && bladeX(e) === x && bladeY(e) === y && !this.brokenBlade(e);
    });
    // Enemies can tear down masonry. Event barriers and invisible edges
    // stay under player control, and enemy rubble never casts a player hit.
    if (from.enemy && (events.length || !this.mesh.isSolid(x, y))) return false;
    const m = G.view.mesh, wall = m.isSolid(x, y), b = this.combat.breakables;
    // Breakables already tests the actual structure against the stroke.
    // Charging each hidden tile independently could open a hole in an
    // intact statue. Only vacate() releases the matching event pages.
    // Once vacate has released all joined pages, a subsequent hit may
    // take out the masonry behind them. A page change or rewind puts
    // the guard back. A floor never inherits damage from the furniture.
    if (m.joinedEvents?.size && events.some(e => e.tileId && m.joinedEvents.get(e.id) === e.tileId &&
        !(wall && power > 0 && this.passes(e))))
      return this.strike(events.filter(e => !e.tileId || m.joinedEvents.get(e.id) !== e.tileId),
        x, y, from, power, quiet, slice && wall);
    const hit = this.strike(events, x, y, from, power, quiet, slice && wall);
    // A floating or swinging object owns its body, never the ground below.
    if (events.some(e => blade(e) || boatRole(e, G.map?.sceneActors))) return hit;
    const previous = this.removed(x, y);
    if (previous?.guarded && force && b?.gone(x, y) && !this.anchored(x, y, events) && this.safe(x, y)) {
      previous.guarded = false;
      this.dirty.add(plot(x, y));
      clearEdgeCache();
      return true;
    }
    if (barrierOnly || previous || m.isBlock?.(x, y) && wall) return hit;
    const masonry = wall && this.building(x, y);
    const safe = this.safe(x, y, masonry);
    if (!safe && !masonry) return hit;
    const covered = b?.byCell.has(`${x},${y}`) && !b.gone(x, y);
    const anchored = wall && this.anchored(x, y, events.filter(e => !this.passes(e)));
    if (!wall && (covered || events.some(e => !inert(e) && !invisibleBarrier(e)) ||
        G.view.analysis?.exits?.some(e => e.x === x && e.y === y))) return hit;
    // A second object, a gate, or a water-only foundation must keep its own collision.
    const guarded = wall && (!safe || anchored || covered);
    if (guarded && (!power || from.enemy || !masonry && !m.wallParts?.(x, y)?.length)) return hit;
    if (!wall && !force && !this.blocked(x, y)) return hit;
    const floor = wall ? (from.floor ?? m.solidBaseAt?.(x, y) * T) : this.breach.ground(x, y);
    const base = Number.isFinite(floor) ? floor : this.breach.ground(x, y);
    // Both faces of the same wall share wear. A partial hit consumes the
    // projectile too, but leaves collision and sight completely intact.
    const k = key(x, y), worn = this.breach.worn, old = worn.get(k);
    // Region fences come down with their blocked cell. A directional rail
    // between two passable cells instead takes a hit on the crossing itself.
    let fence;
    if (!wall && !quiet && m.railFinish && PLAYER_BLOCK_REGIONS.includes(this.grid.region(x, y))) {
      for (const [dx, dy] of steps) {
        if (this.grid.valid(x + dx, y + dy)) fence = m.railFinish(x, y, x + dx, y + dy);
        if (fence) break;
      }
    }
    const surface = wall ? m.wallSurface?.(x, y) || 'stone' : fence?.surface || 'glass';
    if (power > 0) {
      const need = wall ? 4 : 1.2, wear = (old?.wear || 0) + power;
      if (wear < need) {
        const w = old || { x, y, since: this.breach.time };
        w.wear = wear; worn.set(k, w);
        if (from.face) {
          const [dx, dz] = from.face;
          const p = new THREE.Vector3((x + 0.5 - dx / 2) * T, Math.max(base + 0.3, from.y ?? base + 1), (y + 0.5 - dz / 2) * T);
          if (wall) {
            if (w.side !== from.faceId) this.breach.unmark(w);
            w.side = from.faceId;
            this.breach.crack(w, p, from.face, 0.45 + wear / need);
          }
          this.breach.chips([x, y], p, [-dx, -dz], 6, 0.55, wall ? this.breach.palette(x, y) : fence?.colours || glass, SURFACES[surface].kind);
          this.breach.sound(p, surface === 'wood' ? 'Knock' : wall ? 'Hammer' : 'Break', 44);
        }
        return true;
      }
    }
    if (old) { this.breach.unmark(old); worn.delete(k); }
    const tile = { x, y, wall, guarded, surface, floor: base, near: this.home, since: this.breach.time, events: new Set(events),
      colours: wall ? this.breach.palette(x, y) : fence?.colours || glass };
    this.cells.set(key(x, y), tile);
    this.hide(tile);
    clearEdgeCache();
    const px = this.loop && Number.isFinite(from.x) ? G.map.nearX(x, from.x / T - 0.5) : x;
    const py = this.loop && Number.isFinite(from.z) ? G.map.nearY(y, from.z / T - 0.5) : y;
    const p = new THREE.Vector3((px + 0.5) * T, base + (wall ? 1.1 : 0.65), (py + 0.5) * T);
    this.breach.wakeAll(p, T);
    if (wall) b?.lostSupport?.(x, y, p);
    if (!quiet) {
      if (wall && slice) {
        this.breach.chips([x, y], p, [0, 0], 5, 0.75, tile.colours, SURFACES[surface].kind);
        if (this.breach.time >= this.nextSound) {
          this.nextSound = this.breach.time + 0.09;
          this.breach.sound(p, surface === 'wood' ? 'Crash' : 'Earth9', 76);
          G.input?.haptic?.('right', 0.8, 85);
        }
      } else if (wall || !hit) this.burst(p, tile, from);
      if (wall && !from.enemy) this.crush(p, 1.65);
    }
    return true;
  }
  // Wrapping floors, ramps and suspended decks use local damage, never a passage override.
  localFloor(x, y) { return this.loop || !!this.mesh.isSlope?.(x, y) || !!this.mesh.bridgeSurface?.(x, y); }
  dentAt(at, power, type, caster) {
    return this.dent(G.map.wrapX(Math.floor(at.x / T)), G.map.wrapY(Math.floor(at.z / T)), power * impact(type, caster));
  }
  canDig(x, y) {
    if (!this.grid.valid(x, y) || this.loop && !G.view.loop?.copies?.length || this.mesh.isSolid(x, y) ||
        this.mesh.isVoid?.(x, y) || this.mesh.isPit(x, y) || this.sealed(x, y) || this.removed(x, y)) return false;
    // A ramp's entire rim stays fixed. Even a scripted stair or a one-way
    // slope can lose its surface without changing how the player gets across.
    if (this.mesh.isSlope?.(x, y)) return true;
    if (this.mesh.bridgeSurface?.(x, y)) return this.grid.anyPassable(x, y) &&
      !this.events(x, y).length && !G.view.analysis?.exits?.some(e => e.x === x && e.y === y);
    return this.loop && !isWater(this.grid.tile(x, y, 0)) && !this.blocked(x, y) &&
      (!this.mesh.isStackCell?.(x, y) || this.combat.breakables?.gone?.(x, y)) &&
      !this.events(x, y).length && !G.view.analysis?.exits?.some(e => e.x === x && e.y === y);
  }
  patchAt(x, y) {
    if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); }
    return this.grid.valid(x, y) ? this.dents.get(key(x, y)) : null;
  }
  dirtyFloor(t) {
    // The maximum depth can affect vertices up to three tiles away.
    const n = t.ramp ? 0 : Math.ceil(LAND.great / (1.6 * T));
    const xs = new Set(), ys = new Set();
    for (let a = -n; a <= n; a++) {
      const x = G.map.wrapX(t.x + a), y = G.map.wrapY(t.y + a);
      if (this.grid.valid(x, t.y)) xs.add(x >> 3);
      if (this.grid.valid(t.x, y)) ys.add(y >> 3);
    }
    for (const x of xs) for (const y of ys) this.dirty.add(x + ',' + y);
    this.wakePlots.add(plot(t.x, t.y));
  }
  profile(t) {
    t.floor = this.breach.ground(t.x, t.y);
    const bridge = this.mesh.bridgeSurface?.(t.x, t.y);
    t.deck = bridge === 'wood';
    t.grate = bridge === 'metal';
    t.ramp = !!bridge || !!this.mesh.isSlope?.(t.x, t.y);
    t.across = !!this.mesh.isCrossStair?.(t.x, t.y);
    t.steps = !!this.mesh.isStairFlight?.(t.x, t.y);
    const dx = t.across ? 0.25 : 0, dy = t.across ? 0 : 0.25;
    t.rise = t.ramp && !bridge ? 2 * (this.breach.ground(t.x + dx, t.y + dy) - this.breach.ground(t.x - dx, t.y - dy)) : 0;
  }
  *excavate(at, r, depth) {
    const seen = new Set(), n = Math.ceil(r / T), cx = Math.floor(at.x / T), cy = Math.floor(at.z / T);
    const left = this.loop ? -n : Math.max(-cx, -n), right = this.loop ? n : Math.min(n, this.grid.w - cx - 1);
    const top = this.loop ? -n : Math.max(-cy, -n), bottom = this.loop ? n : Math.min(n, this.grid.h - cy - 1);
    for (let j = top; j <= bottom; j++) for (let i = left; i <= right; i++) {
      const x = G.map.wrapX(cx + i), y = G.map.wrapY(cy + j);
      if (!this.grid.valid(x, y) || seen.has(key(x, y))) continue;
      const d = Math.hypot(Math.max(0, Math.abs(at.x - (cx + i + 0.5) * T) - T / 2),
        Math.max(0, Math.abs(at.z - (cy + j + 0.5) * T) - T / 2));
      if (d >= r) continue;
      seen.add(key(x, y));
      this.dent(x, y, 1 + depth * 2.5 * (1 - (d / r) ** 2));
      yield;
    }
  }
  dent(x, y, power) {
    if (!this.on || !(power > 0) || !this.canDig(x, y)) return false;
    const k = key(x, y), worn = this.breach.worn, mark = worn.get(k);
    let t = this.dents.get(k);
    const parts = t?.parts || this.mesh.floorParts?.(x, y);
    if (!parts?.length) return false;
    const wear = power + (mark?.wear || 0);
    if (!t && wear < 1) {
      worn.set(k, { x, y, since: mark?.since ?? this.breach.time, wear });
      return true;
    }
    worn.delete(k);
    if (!t) {
      const material = this.mesh.bridgeSurface?.(x, y);
      const colours = material === 'metal' ? [[147, 109, 82], [124, 81, 51], [105, 86, 76]] :
        material === 'stone' ? [[128, 120, 109], [149, 143, 128], [99, 90, 87]] :
        material === 'wood' ? [[127, 86, 50], [153, 121, 85], [114, 85, 63]] :
        this.mesh.backing?.stars ? glass : this.breach.palette(x, y);
      t = { x, y, parts, colours, crushed: true, depth: 0, history: [] };
      this.profile(t);
      this.dents.set(k, t);
    }
    const limit = t.ramp ? Math.min(0.28, Math.max(0.05, (LAND.slope - Math.abs(t.rise) / T) * T / 4)) : LAND.great;
    const cut = t.depth ? wear * 0.38 : 0.22 + Math.max(0, wear - 1.25) * 0.38;
    const next = Math.min(limit, t.depth + cut * (1 - 0.65 * t.depth / limit));
    if (next === t.depth) return false;
    if (t.since !== this.breach.time && t.depth) t.history.push([t.since, t.depth]);
    t.since = this.breach.time;
    t.depth = next;
    this.dirtyFloor(t);
    return true;
  }
  dentFloor(fx, fy) {
    if (!this.dents.size || !this.on) return null;
    const x = Math.round(fx), y = Math.round(fy), t = this.patchAt(x, y);
    if (!t) return null;
    const surface = this.dirty.has(plot(t.x, t.y)) ? excavation(t, (a, b) => this.patchAt(a, b)) : t.surface;
    return excavationHeight(surface, fx - x, fy - y);
  }
  hide(tile) {
    const { x, y, wall } = tile;
    tile.parts = wall ? this.mesh.wallParts?.(x, y) || [] : [];
    for (const [dx, dy] of steps) {
      const a = G.map.wrapX(x + dx), b = G.map.wrapY(y + dy);
      if (!this.grid.valid(a, b)) continue;
      const neighbor = this.cell(a, b);
      if (!tile.guarded && !neighbor?.parts && !this.rails.open(x, y, a, b)) {
        const rail = this.mesh.railParts?.(x, y, a, b);
        if (rail?.length && this.edge(x, y, a, b)) tile.parts.push(...rail);
      }
      if (wall) this.dirty.add(plot(a, b));
    }
    if (wall) this.dirty.add(plot(x, y));
    for (const p of tile.parts) hidePart(p);
  }
  dropPlot(k) {
    const old = this.plots.get(k);
    if (!old) return;
    for (const m of old.copies || []) m.removeFromParent();
    old.removeFromParent(); old.geometry.dispose(); this.plots.delete(k);
  }
  flush() {
    if (!this.dirty.size) return;
    G.scenery?.invalidateLighting?.();
    if (this.loop) this.mesh.meadow?.syncDents((x, y, size) => {
      for (let j = y >> 3; j <= (y + size - 1) >> 3; j++)
        for (let i = x >> 3; i <= (x + size - 1) >> 3; i++)
          if (this.dirty.has(`${i},${j}`)) return true;
      return false;
    }, (x, y) => this.dents.has(key(x, y)));
    const groups = new Map();
    for (const list of [this.cells, this.dents]) for (const t of list.values()) if (t.wall || t.crushed) {
      const k = plot(t.x, t.y);
      if (!this.dirty.has(k)) continue;
      if (t.crushed) t.surface = excavation(t, (x, y) => this.patchAt(x, y));
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(t);
    }
    const height = (x, y) => {
      if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); }
      return this.removed(x, y)?.floor ?? (this.mesh.isSolid(x, y) ? this.mesh.solidTopAt(x, y) * T : this.breach.ground(x, y));
    };
    const timberAt = (x, y) => {
      if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); }
      if (!this.grid.valid(x, y) || this.removed(x, y) || !this.mesh.isSolid(x, y)) return false;
      if (this.mesh.forestAt?.(x, y)) return 'forest';
      return this.mesh.wallSurface?.(x, y) === 'wood';
    };
    for (const k of this.dirty) {
      this.dropPlot(k);
      if (!groups.has(k)) continue;
      const mesh = new THREE.Mesh(ruinGeometry(groups.get(k), height, timberAt), this.material);
      mesh.name = 'ruins'; mesh.userData.occlusion = true; mesh.receiveShadow = mesh.castShadow = true;
      // The map copies share wall buffers. Share the repair geometry too,
      // parented to each copy so it moves with the view across a seam.
      if (this.loop) {
        this.mesh.group.add(mesh);
        mesh.copies = G.view.loop.copies.map(({ obj }) => { const copy = mesh.clone(); obj.add(copy); return copy; });
      } else this.breach.root.add(mesh);
      this.plots.set(k, mesh);
      // A dig can yield across frames. Keep the old floor until its
      // entire replacement is attached, including at a wrap seam.
      for (const t of groups.get(k)) if (t.crushed) for (const p of t.parts) hidePart(p);
    }
    for (const k of this.wakePlots) {
      const [x, y] = k.split(',').map(Number);
      this.breach.wakeAll({ x: (x * 8 + 4) * T, z: (y * 8 + 4) * T }, 10 * T);
    }
    this.wakePlots.clear();
    this.dirty.clear();
  }
  rebind() {
    this.removeSections();
    this.mesh = G.view.mesh;
    for (const [k, t] of this.dents) {
      this.dirtyFloor(t);
      t.parts = this.mesh.floorParts?.(t.x, t.y);
      if (!t.parts?.length || !this.canDig(t.x, t.y)) { this.dents.delete(k); continue; }
      this.profile(t);
    }
    for (const t of this.cells.values()) t.parts = null;
    for (const t of this.cells.values()) this.hide(t);
    this.rails.rebind();
    this.flush();
  }
  update() {
    this.rails.update();
    for (const [e, b] of this.barriers) {
      if (!this.current(e, b)) this.forget(e);
      else if (b.blade) { b.x = bladeX(e); b.y = bladeY(e); }
      else if (b.boat === 'drifting') { b.x = e.x; b.y = e.y; }
    }
    if (this.restore.size) {
      const free = new Set();
      for (const tile of this.restore) if (!this.restoreBlocked(tile)) {
        this.restore.delete(tile);
        free.add(tile);
      }
      if (free.size) this.undo(-Infinity, t => free.has(t));
    }
    if (this.mesh !== G.view.mesh) this.rebind();
    for (const f of this.fronts) {
      const start = f.next;
      const elapsed = f.from.front.elapsed?.() ?? this.breach.time - f.born;
      while (f.next < f.list.length && f.list[f.next].at <= elapsed + 1e-9) f.next++;
      if (f.next > start) this.work.add(this.wave(f.list.slice(start, f.next), f.from));
    }
    if (this.fronts.length) this.fronts = this.fronts.filter(f => f.next < f.list.length);
    this.work.go(2.5);
    this.flush();
  }
  // A trajectory can cross an edge even if both tiles look like open floor.
  ray(at, dir, reach, back = 0, power = 1, type = 1, caster) {
    if (!this.on || !(power > 0)) return false;
    const l = Math.hypot(dir.x, dir.z);
    if (l < 0.001 || -dir.y > l * 1.5) return false;
    const dx = dir.x / l, dz = dir.z / l;
    // Visit exact boundaries as Cleave does. Fixed-distance samples can step
    // diagonally over a short crossing and hit the wrong side of a corner.
    let x = Math.floor((at.x - dx * back) / T), y = Math.floor((at.z - dz * back) / T);
    let tx = dx ? ((x + (dx > 0 ? 1 : 0)) * T - at.x) / dx : Infinity;
    let ty = dz ? ((y + (dz > 0 ? 1 : 0)) * T - at.z) / dz : Infinity;
    x = G.map.wrapX(x); y = G.map.wrapY(y);
    const wear = power * impact(type, caster);
    while (Math.min(tx, ty) <= reach) {
      const px = x, py = y, d = tx <= ty ? dx > 0 ? 6 : 4 : dz > 0 ? 2 : 8;
      if (tx <= ty) { x = G.map.wrapX(x + Math.sign(dx)); tx += T / Math.abs(dx); }
      else { y = G.map.wrapY(y + Math.sign(dz)); ty += T / Math.abs(dz); }
      if (!this.grid.valid(px, py) || !this.grid.valid(x, y)) continue;
      const top = G.solidTopAt(x, y) * T, floor = this.cell(px, py)?.floor ?? this.breach.ground(px, py);
      const barrierOnly = top !== -Infinity && at.y > top + 0.1;
      const from = { ...at, face: DIRS[d], faceId: d, floor, enemy: !!caster };
      if (!caster && this.blocked(x, y) && this.freeEdge(px, py, x, y)) continue;
      if (!barrierOnly && at.y >= floor - 0.15 && at.y <= floor + 2.5 && this.rails.hit(px, py, x, y, d, wear, from)) return true;
      if ((!barrierOnly || at.y <= floor + 2.5) && this.clearTile(x, y, from, { power: wear, barrierOnly })) return true;
      if (top > at.y) return false;
    }
    return false;
  }
  removeSections(restored) {
    const chunks = this.breach.chunks;
    if (!chunks) return;
    for (const c of [...chunks.all]) {
      if (c.building && (!restored || c.building.tiles.some(t => restored.has(t)))) chunks.remove(c);
    }
  }
  // Only contiguous, unguarded masonry carries a stroke into the next
  // cell. clearTile still checks the live page again when the blade arrives.
  building(x, y) {
    return this.mesh.buildingAt?.(x, y) && !this.mesh.isVoid?.(x, y) && !this.mesh.isPit(x, y) &&
      !this.sealed(x, y) && !G.sandbox?.works?.has(x, y) && (!this.loop || !!G.view.loop?.copies?.length);
  }
  *split(group, o, power) {
    if (!this.on || this.breach.chaos !== this) return;
    const released = [];
    for (const hit of group) {
      const { x, y, from } = hit;
      if (this.removed(x, y) || !this.building(x, y)) continue;
      this.clearTile(x, y, from, { power, slice: true });
      const tile = this.removed(x, y);
      if (tile?.wall) released.push({ ...hit, tile });
    }
    for (const part of sections(released)) splitSection(this.mesh.masonry, part, o, this.breach.loose);
    yield;
  }
  // A drawn sheet widens from the eye. Trace across its width, including
  // vertical/slanted cuts, and charge each struck cell only once per stroke.
  // A passability edge has no mesh for CheatMagic.wall() to intersect.
  cleave(o, schedule) {
    if (!this.on) return;
    const hits = new Map(), checked = new Set(), power = 4 * impact(1), fan = o.fan || 0;
    const depth = power < 4 ? 1 : Math.floor(power);
    const buildings = new Map();
    const count = Math.ceil(Math.min(o.half, fan * o.to) / (T * 0.45));
    const barriers = new Set(), blades = new Map();
    for (const e of G.map.eventList) {
      if (e.erased || !e.page) continue;
      if (blade(e)) {
        if (this.brokenBlade(e)) continue;
        const k = key(bladeX(e), bladeY(e));
        if (!blades.has(k)) blades.set(k, []);
        blades.get(k).push({ e, page: e.page });
        barriers.add(k);
      } else if (!e.through && (e.priorityType === 1 || e.tileId)) barriers.add(key(e.x, e.y));
    }
    // Step between tile boundaries so even a thin corner of wall stops a ray.
    for (let i = -count; i <= count; i++) {
      const side = count ? i * fan / count : 0;
      const dx = o.d[0] + side * o.u[0], dz = o.d[2] + side * o.u[2], dy = (o.slope || 0) + side * o.u[1];
      const sx = Math.sign(dx), sy = Math.sign(dz);
      let x = Math.floor(o.x / T), y = Math.floor(o.z / T);
      let tx = dx ? ((x + (dx > 0 ? 1 : 0)) * T - o.x) / dx : Infinity;
      let ty = dz ? ((y + (dz > 0 ? 1 : 0)) * T - o.z) / dz : Infinity;
      if (this.loop) { x = G.map.wrapX(x); y = G.map.wrapY(y); }
      const end = side ? Math.min(o.to, o.half / Math.abs(side)) : o.to;
      let layers = 0;
      while (Math.min(tx, ty) <= end) {
        const px = x, py = y, dist = Math.min(tx, ty), height = o.y + dy * dist;
        const dir = tx <= ty ? sx > 0 ? 6 : 4 : sy > 0 ? 2 : 8;
        if (tx <= ty) { x = G.map.wrapX(x + sx); tx += T / Math.abs(dx); }
        else { y = G.map.wrapY(y + sy); ty += T / Math.abs(dz); }
        if (!this.grid.valid(x, y) || !this.grid.valid(px, py)) break;
        const k = key(x, y), wall = !this.cell(x, y) && this.mesh.isSolid(x, y);
        if (layers && !wall) break;
        if (wall && !buildings.has(k)) buildings.set(k, !!o.n && this.building(x, y));
        const building = wall && buildings.get(k);
        if (layers && !building) break;
        if (building && height < this.mesh.solidBaseAt(x, y) * T) break;
        const floor = this.cell(x, y)?.floor ?? this.breach.ground(x, y);
        const below = !wall && height < floor - 0.15;
        if (this.localFloor(x, y) && !wall && dy < 0 && height <= floor + 0.1 && height - dy * T >= floor && !hits.has(k)) {
          hits.set(k, { x, y, dist, ground: true });
          break;
        }
        const barrierOnly = wall ? height > this.mesh.solidTopAt(x, y) * T + 0.1 : below || height > floor + 2.5;
        const prior = hits.get(k);
        // A barrier spans the approach even above a counter or at the foot
        // of a slope. A ray missing the material cannot damage that material.
        if (barrierOnly) {
          if (layers) break;
          if (!prior && barriers.has(k)) {
            const base = this.cell(px, py)?.floor ?? this.breach.ground(px, py);
            if (height >= base - 0.15 && height <= base + 2.5) {
              hits.set(k, { x, y, dist, from: { x: o.x, y: height, z: o.z }, barrierOnly });
            }
          }
          if (below) break;
          continue;
        }
        if (!wall && this.rails.candidate(px, py, x, y, dir)) {
          const id = -1 - this.rails.id(px, py, x, y);
          if (!hits.has(id) || hits.get(id).dist > dist) hits.set(id, { dist, rail: [px, py, x, y, dir] });
        }
        if (!prior || prior.barrierOnly || prior.dist > dist) {
          const id = k * 10 + dir;
          if (!prior && checked.has(id)) continue;
          checked.add(id);
          if (!wall && !barriers.has(k) && !this.blocked(x, y)) continue;
          const from = { x: o.x, z: o.z, y: height, face: DIRS[dir], faceId: dir,
            floor: layers ? this.mesh.solidBaseAt(x, y) * T : this.cell(px, py)?.floor ?? this.breach.ground(px, py) };
          hits.set(k, { x, y, dist, from, building });
        }
        if (wall && (!building || this.anchored(x, y) || !this.safe(x, y, true) || ++layers >= depth)) break;
      }
    }
    const blocks = [];
    for (const hit of hits.values()) {
      const { x, y, dist, from, rail, barrierOnly, ground, building } = hit;
      if (building) {
        const wx = this.loop ? G.map.nearX(x, o.x / T - 0.5) : x;
        const wy = this.loop ? G.map.nearY(y, o.z / T - 0.5) : y;
        blocks.push({ ...hit, wx, wy });
      } else schedule(dist, () => {
        if (this.breach.chaos !== this) return;
        if (rail) this.rails.hit(...rail, power, o);
        else if (ground) this.dent(x, y, power);
        else if (blades.has(key(x, y))) {
          // Keep the blade caught by the drawing, even if it has moved by
          // the time the cut arrives. Never transfer the cut to a new page.
          for (const { e, page } of blades.get(key(x, y))) {
            if (this.on && e.page === page && blade(e) && !this.sealed(bladeX(e), bladeY(e)))
              this.strike([e], bladeX(e), bladeY(e), from, power, false, false);
          }
        } else this.clearTile(x, y, from, { power, barrierOnly, skipBlades: true });
      });
    }
    for (const group of sections(blocks.sort((a, b) => a.wy - b.wy || a.wx - b.wx))) {
      schedule(Math.min(...group.map(h => h.dist)), () => {
        if (this.breach.chaos === this) this.work.add(this.split(group, o, power));
      });
    }
  }
  blast(at, r, power = 6, type = 2, caster, front = null) {
    if (!this.on || !(r > 0) || !(power > 0)) return;
    const scale = impact(type, caster);
    r *= radiusScale(scale);
    const from = { x: at.x, z: at.z, enemy: !!caster, front, thrown: 0 }, list = [], n = Math.ceil(r / T) + 1;
    // Each travelling front owns its cells. A second paid cast must not
    // lose its hits while the first ring is still expanding.
    const seen = front ? new Set() : this.pending;
    const cx = Math.floor(at.x / T), cy = Math.floor(at.z / T);
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5;
    // On short loops the two fronts meet at a far edge that faces away
    // from the centre on *both* adjacent tiles. Schedule it once, at the
    // distance to the fence itself rather than the nearer side of a tile.
    const lastX = G.map.loopX ? Math.floor(fx + this.grid.w / 2) : Infinity;
    const lastY = G.map.loopY ? Math.floor(fy + this.grid.h / 2) : Infinity;
    const farEdge = (d, ...rail) => {
      if (d > r || !this.rails.candidate(...rail)) return;
      list.push({ rail, d, at: front ? blastArrival(d, front.outer, front.life) : 0, power: power * scale * (1 - 0.4 * d / r) });
    };
    const include = (x, y) => {
      if (!this.grid.valid(x, y) || seen.has(key(x, y))) return;
      const px = this.loop ? G.map.nearX(x, fx) : x, py = this.loop ? G.map.nearY(y, fy) : y;
      const dx = Math.max(0, Math.abs(at.x - (px + 0.5) * T) - T / 2), dy = Math.max(0, Math.abs(at.z - (py + 0.5) * T) - T / 2);
      const d = Math.hypot(dx, dy);
      if (d > r) return;
      seen.add(key(x, y));
      const arrival = front ? blastArrival(d, front.outer, front.life) : 0;
      list.push({ x, y, d, at: arrival, power: power * scale * (1 - 0.4 * d / r) });
      if (!from.enemy && px === lastX) farEdge(Math.hypot((G.map.nearX(px + 0.5, fx) - fx) * T, dy), x, y, G.map.wrapX(x + 1), y, 6);
      if (!from.enemy && py === lastY) farEdge(Math.hypot(dx, (G.map.nearY(py + 0.5, fy) - fy) * T), x, y, x, G.map.wrapY(y + 1), 2);
    };
    if (this.loop && !G.view.loop?.copies?.length) {
      for (const e of G.map.eventList) if (eventBarrier(e)) include(e.x, e.y);
    } else {
      // Once a wave spans a whole axis, every further copy maps back to
      // the same cells. include() measures from the closest copy already.
      const { w, h } = this.grid;
      const x0 = G.map.loopX ? cx - n : Math.max(0, cx - n);
      const y0 = G.map.loopY ? cy - n : Math.max(0, cy - n);
      const x1 = Math.min(cx + n, G.map.loopX ? x0 + w - 1 : w - 1);
      const y1 = Math.min(cy + n, G.map.loopY ? y0 + h - 1 : h - 1);
      for (let y = y0; y <= y1; y++) {
        const row = G.map.wrapY(y);
        for (let x = x0; x <= x1; x++) include(G.map.wrapX(x), row);
      }
    }
    if (!list.length) { front?.excavate?.(); return; }
    list.sort((a, b) => a.d - b.d);
    if (front?.excavate) {
      const outside = list.findIndex(h => h.d > front.core * PIT.rim);
      list[Math.max(0, (outside < 0 ? list.length : outside) - 1)].excavate = front.excavate;
    }
    if (front) this.fronts.push({ list, from, born: this.breach.time, next: 0 });
    else this.work.add(this.wave(list, from));
  }
  *wave(list, from) {
    for (const { x, y, power, d, excavate, rail } of list) {
      if (rail) {
        this.rails.hit(...rail, power, from);
        excavate?.();
        yield;
        continue;
      }
      if (!from.front) this.pending.delete(key(x, y));
      // The farther tile's near edge is touched when the wave enters it.
      // Never bill both sides of one rail, or a side the wave hasn't reached.
      let edge = false;
      if (!from.enemy && !this.mesh.isSolid(x, y)) {
        const cx = G.map.nearX(x, from.x / T - 0.5), cy = G.map.nearY(y, from.z / T - 0.5);
        const dx = from.x < cx * T ? -1 : from.x >= (cx + 1) * T ? 1 : 0;
        const dy = from.z < cy * T ? -1 : from.z >= (cy + 1) * T ? 1 : 0;
        if (dx) edge = this.rails.hit(x, y, G.map.wrapX(x + dx), y, dx > 0 ? 6 : 4, power, from);
        if (dy) edge = this.rails.hit(x, y, x, G.map.wrapY(y + dy), dy > 0 ? 2 : 8, power, from) || edge;
      }
      const masonry = from.front && !this.removed(x, y) && this.building(x, y);
      // Keep the heart clear. Throw a limited number of textured wall
      // sections from the surrounding band, even on a very dense map.
      const eject = masonry && d >= from.front.core * 0.75 && from.thrown < 12;
      const hit = this.clearTile(x, y, from, { power, slice: !!eject });
      if (eject && this.removed(x, y)?.wall) {
        const wx = this.loop ? G.map.nearX(x, from.x / T - 0.5) : x;
        const wy = this.loop ? G.map.nearY(y, from.z / T - 0.5) : y;
        const cx = (wx + 0.5) * T, cz = (wy + 0.5) * T, angle = Math.atan2(cz - from.z, cx - from.x);
        const mid = (this.mesh.solidBaseAt(x, y) + this.mesh.solidTopAt(x, y)) * T / 2;
        const dx = Math.cos(angle), dz = Math.sin(angle);
        splitSection(this.mesh.masonry, [{ tile: this.removed(x, y), wx, wy }], {
          x: cx, y: mid, z: cz, n: [dx, 0.65, dz], d: [dx, 0, dz], impulse: 4 + 5 * (1 - d / from.front.stone),
        }, this.breach.loose);
        from.thrown++;
      }
      if ((!hit && !edge && this.loop) || this.mesh.isSlope?.(x, y) || this.mesh.bridgeSurface?.(x, y)) this.dent(x, y, power);
      excavate?.();
      yield;
    }
  }
  burst(at, tile, from) {
    const { wall, x, y, surface = wall ? 'stone' : 'glass' } = tile, b = this.breach;
    const kind = SURFACES[surface].kind, tint = surface === 'glass' ? 0x8be6ff : surface === 'wood' ? 0xc29160 : 0xb5a591;
    const dir = new THREE.Vector3(at.x - (from.x ?? at.x), 0, at.z - (from.z ?? at.z)).normalize();
    b.chips([x, y], at, [dir.x, dir.z], wall ? 18 : 10, wall ? 1.6 : 1, tile.colours, kind);
    const c = new THREE.Color(), v = new THREE.Vector3();
    for (let i = 0; i < (wall ? 9 : 5); i++) {
      const a = i * 2.4, p = at.clone();
      p.y += Math.random() * (wall ? 1.5 : 0.6) - 0.4;
      v.set(Math.cos(a) * 3, 1 + Math.random() * 4, Math.sin(a) * 3).addScaledVector(dir, 2);
      if (surface !== 'glass') {
        const rgb = tile.colours[i % tile.colours.length];
        c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace);
      } else c.setHex(i % 2 ? 0x82ccff : 0xd8faff);
      b.debris.throwBlock(p, v, wall ? 0.28 + Math.random() * 0.24 : 0.22, c, 5, kind);
      if (i < 3) this.combat.spawnGlow?.(p, { color: tint, size: wall ? 1.2 : 0.6, life: wall ? 0.8 : 0.35, grow: 2, normal: wall, grav: 0, opacity: 0.36, vel: v.clone().multiplyScalar(0.4) });
    }
    if (b.time >= this.nextSound) {
      this.nextSound = b.time + 0.09;
      b.sound(at, surface === 'wood' ? 'Crash' : wall ? 'Earth9' : 'Break', 76);
      G.input?.haptic?.('right', 0.8, 85);
      G.scenery?.gust?.(at, 3);
    }
  }
  crush(at, r) {
    if (!this.on) return;
    for (const e of this.combat.allTargets?.() || []) {
      if (!e.alive || e.hidden || e.untargetable || e.puppet || this.crushed.get(e) > this.breach.time) continue;
      const p = e.worldPos(new THREE.Vector3());
      p.y += e.hover || 0;
      if (Math.abs(p.y - at.y) > 2.5 || Math.hypot(p.x - at.x, p.z - at.z) > r + e.hr * T) continue;
      this.crushed.set(e, this.breach.time + 0.45);
      this.combat.applyUsableToEnemy(e, enemyBlow(cheatOf('wind'), 0.24), at, { seen: true, canCounter: false, canReflect: false, knock: 0, environmental: true });
    }
  }
  undo(since, within = null) {
    if (!within) { this.work.drop(); this.pending.clear(); this.fronts.length = 0; }
    this.rails.undo(since, within);
    for (const [e, b] of this.barriers) {
      if (b.since < since || within && !within(b)) continue;
      if (b.blocking && b.broken && this.restoreBlocked(b)) {
        if (!within) {
          b.restoreSince = Math.min(since, b.restoreSince ?? Infinity);
          this.restore.add(b);
        }
        continue;
      }
      let wear = 0;
      const target = within ? b.restoreSince ?? since : Math.min(since, b.restoreSince ?? Infinity);
      delete b.restoreSince;
      while (b.history.length && b.history.at(-1)[0] >= target) wear = b.history.pop()[1];
      this.removeBarrier(e, b, wear);
    }
    for (const [k, w] of this.breach.worn) if (w.since >= since && (!within || within(w))) {
      this.breach.unmark(w); this.breach.worn.delete(k);
    }
    const removed = [];
    for (const [k, t] of this.dents) {
      if (t.since < since || within && !within(t)) continue;
      this.dirtyFloor(t);
      while (t.history.length && t.since >= since) [t.since, t.depth] = t.history.pop();
      if (t.since < since) continue;
      for (const p of t.parts) showPart(p);
      this.dents.delete(k);
    }
    for (const [k, t] of this.cells) {
      if (t.since < since || within && !within(t)) continue;
      if (!t.guarded && this.occupied(t.x, t.y)) { if (!within) this.restore.add(t); continue; }
      this.restore.delete(t);
      removed.push(t);
      for (const p of t.parts) showPart(p);
      if (t.wall) for (const [dx, dy] of [[0, 0], ...steps]) this.dirty.add(plot(G.map.wrapX(t.x + dx), G.map.wrapY(t.y + dy)));
      this.cells.delete(k);
    }
    for (const { x, y, guarded } of removed) for (const [dx, dy] of steps) {
      if (guarded) continue;
      const neighbor = this.cell(x + dx, y + dy);
      if (!neighbor) continue;
      const rail = this.mesh.railParts?.(x, y, neighbor.x, neighbor.y) || [];
      if (!rail.length || this.rails.open(x, y, neighbor.x, neighbor.y) || !this.edge(x, y, neighbor.x, neighbor.y)) continue;
      for (const p of rail) if (!neighbor.parts.some(q => p.geometry === q.geometry && p.start === q.start)) {
        hidePart(p); neighbor.parts.push(p);
      }
    }
    if (!removed.length) { this.flush(); return; }
    this.removeSections(new Set(removed));
    this.flush(); clearEdgeCache();
    // A rewind can restore every surrounding wall of a deep excavation.
    const pc = G.map.playerChar, x = Math.round(pc.fx), y = Math.round(pc.fy);
    if (this.cell(x, y) && !steps.some(([dx, dy]) => this.edge(x, y, x + dx, y + dy))) {
      pc.moveto(...this.home);
      G.player?.teleportTo?.(...this.home, pc.direction);
    }
  }
  dispose() {
    this.fronts.length = 0;
    this.rails.undo(-Infinity, null, true);
    this.removeSections();
    this.barriers.clear(); this.routes.clear(); this.restore.clear();
    this.work.drop();
    for (const list of [this.cells, this.dents]) for (const t of list.values()) for (const p of t.parts) showPart(p);
    if (this.dents.size) this.mesh.meadow?.syncDents(() => true, () => false);
    this.dents.clear();
    for (const k of this.plots.keys()) this.dropPlot(k);
    this.material.dispose(); this.cells.clear(); this.plots.clear(); clearEdgeCache();
  }
}
