// A fence between walkable cells has two faces, but just one pool of wear.
// Store the crossing, never a whole tile. This includes unpainted edges and
// edges across map seams. Keep RPG Maker's original direction flags intact.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { hidePart, showPart } from './breakables.js';
import { clearEdgeCache } from './collision.js';
import { T } from './debris.js';
import { SWITCH_PASS } from './mapanalysis.js';

const glass = [[134, 206, 255], [210, 240, 255]];
const strength = 1.2;

export class RailDamage {
  constructor(chaos) {
    this.chaos = chaos;
    this.damage = new Map();
    this.waiting = new Map();
  }
  // The positive direction from the first tile identifies both faces.
  id(x, y, nx, ny) {
    if (x !== nx) return 2 * (G.map.wrapX(x + 1) === nx ? x : nx) + 2 * y * this.chaos.grid.w;
    return 2 * (x + (G.map.wrapY(y + 1) === ny ? y : ny) * this.chaos.grid.w) + 1;
  }
  open(x, y, nx, ny) {
    return this.damage.size > 0 && this.damage.get(this.id(x, y, nx, ny))?.broken;
  }
  // Only directional flags on ordinary dry ground. Whole-tile blockers,
  // switches, props, exits and scripted barriers retain their own rules.
  candidate(x, y, nx, ny, d) {
    const { grid, mesh } = this.chaos;
    return grid.valid(x, y) && grid.valid(nx, ny) &&
      (!grid.passable(x, y, d) || !grid.passable(nx, ny, 10 - d)) &&
      !mesh.isSolid(x, y) && !mesh.isSolid(nx, ny) &&
      !this.chaos.blocked(x, y) && !this.chaos.blocked(nx, ny);
  }
  permitted(x, y) {
    return this.chaos.safe(x, y) && !SWITCH_PASS[this.chaos.grid.region(x, y)] &&
      !G.view.analysis?.exits?.some(e => e.x === x && e.y === y) &&
      !G.map.eventList.some(e => e.x === x && e.y === y && e.page && !e.erased &&
        !this.chaos.hides(e) && (e.tileId || !this.chaos.inert(e)));
  }
  hit(x, y, nx, ny, d, power, from) {
    const c = this.chaos;
    if (from.enemy || !(power > 0) || !this.candidate(x, y, nx, ny, d) || !c.on || c.freeEdge(x, y, nx, ny)) return false;
    const id = this.id(x, y, nx, ny);
    let rail = this.damage.get(id);
    const floor = c.breach.ground(x, y);
    if (rail?.broken || !this.permitted(x, y) || !this.permitted(nx, ny) ||
        Math.abs(floor - c.breach.ground(nx, ny)) > 0.8) return false;
    if (!rail) {
      const cx = (x + G.map.nearX(nx, x)) / 2, cy = (y + G.map.nearY(ny, y)) / 2;
      rail = { x: cx, y: cy, ends: [x, y, nx, ny], history: [], wear: 0, broken: false };
      this.damage.set(id, rail);
    }
    const p = new THREE.Vector3((G.map.nearX(rail.x, from.x / T - 0.5) + 0.5) * T, floor + 0.65,
      (G.map.nearY(rail.y, from.z / T - 0.5) + 0.5) * T);
    rail.history.push([c.breach.time, rail.wear]);
    rail.wear += power;
    const finish = c.mesh.railFinish?.(x, y, nx, ny);
    if (rail.wear < strength) {
      c.breach.chips([x, y], p, [0, 0], 5, 0.5, finish?.colours || glass, finish?.surface === 'wood' ? 'splinter' : finish?.surface);
      return true;
    }
    rail.broken = true;
    this.hide(rail);
    clearEdgeCache();
    c.breach.wakeAll(p, T);
    c.burst(p, { x, y, colours: glass, ...finish }, from);
    return true;
  }
  hide(rail) {
    rail.parts = this.chaos.mesh.railParts?.(...rail.ends) || [];
    for (const p of rail.parts) hidePart(p);
    if (rail.parts.length) G.scenery?.invalidateLighting?.();
  }
  rebind() {
    for (const rail of this.damage.values()) if (rail.broken) this.hide(rail);
  }
  // A restored segment must not intersect the player or a living enemy.
  occupied(rail) {
    const acrossX = rail.ends[0] !== rail.ends[2];
    const touches = body => Math.abs(G.map.nearX(body.fx, rail.x) - rail.x) < (acrossX ? 0.25 : 0.75) &&
      Math.abs(G.map.nearY(body.fy, rail.y) - rail.y) < (acrossX ? 0.75 : 0.25);
    return touches(G.map.playerChar) || this.chaos.combat.enemies?.some(e => e.alive && touches(e));
  }
  adjacent(x, y) {
    for (const rail of this.damage.values()) {
      const [a, b, u, v] = rail.ends;
      if (rail.broken && (a === x && b === y || u === x && v === y)) return true;
    }
    return false;
  }
  update() {
    for (const [rail, since] of this.waiting) {
      if (!this.occupied(rail)) this.undo(since, r => r === rail);
    }
  }
  undo(since, within, dispose = false) {
    const pc = G.map?.playerChar;
    let checkExit = false;
    for (const [id, rail] of this.damage) {
      const h = rail.history;
      if (h.at(-1)[0] < since || within && !within(rail)) continue;
      if (!dispose && rail.broken && this.occupied(rail)) {
        this.waiting.set(rail, Math.min(since, this.waiting.get(rail) ?? Infinity));
        continue;
      }
      this.waiting.delete(rail);
      while (h.length && h.at(-1)[0] >= since) rail.wear = h.pop()[1];
      if (rail.broken) {
        for (const p of rail.parts) showPart(p);
        if (!dispose && rail.parts.length) G.scenery?.invalidateLighting?.();
        rail.parts = null;
        rail.broken = false;
        if (!dispose) {
          const [a, b, u, v] = rail.ends, x = G.map.wrapX(Math.round(pc.fx)), y = G.map.wrapY(Math.round(pc.fy));
          checkExit ||= a === x && b === y || u === x && v === y;
        }
        clearEdgeCache();
      }
      if (!h.length) this.damage.delete(id);
    }
    if (checkExit && ![2, 4, 6, 8].some(d => G.map.playerEdgePassable(Math.round(pc.fx), Math.round(pc.fy), d))) {
      pc.moveto(...this.chaos.home);
    }
  }
}
