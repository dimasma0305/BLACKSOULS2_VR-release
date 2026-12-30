// Swimming (setting swimming): the deep water of a map can be gone into, and out of again. The rule that keeps the story whole is
// that of the walls one breaks (tunnels.js): one climbs out only where one could have walked to anyway, this moment, from where one
// went in. The passage of the map itself is not touched: only the player's own steps ask here (entities/player.js edgeBlocked).
import { G } from '../core/globals.js';
import { tr } from '../ui/i18n.js';
import { DIRS } from './tunnels.js';
import { WATER, lakeBed, toneOf } from './water.js';
import { TS, isA1, isVisible } from './tiles.js';

const T = 1.5;
export const SWIM = { eye: 0.3, bob: 0.035, pace: 0.62, climb: 1.4, drop: 4, step: 0.6, look: 500, again: 3 };   // m; look: cells a frame
const keyOf = (x, y) => `${x},${y}`;

// where one can walk to from a cell, a few cells at a time: step(n) looks at n more, done says all is known
export class Reach {
  constructor(from, next) { this.next = next; this.seen = new Set([keyOf(...from)]); this.queue = [from]; this.at = 0; }
  get done() { return this.at >= this.queue.length; }
  step(n) {
    for (; n > 0 && !this.done; n--) {
      const [x, y] = this.queue[this.at++];
      for (const d of [2, 4, 6, 8]) {
        const to = this.next(x, y, d);
        if (to && !this.seen.has(keyOf(...to))) { this.seen.add(keyOf(...to)); this.queue.push(to); }
      }
    }
  }
}

export class Swim {
  constructor() { this.mesh = null; this.cells = new Map(); this.home = null; this.land = null; this.reach = this.known = null; this.time = 0; this.stroke = 0; this.toldAt = -99; this.bed = null; }
  get on() { return (G.settings.swimming !== false || !!G.sandbox?.active) && !G.coop?.active && !G.coop?.phantom && !!G.map?.grid && !!G.view?.mesh?.waters && !G.terrain?.set && !G.map.loopX && !G.map.loopY; }
  get swimming() { return !!this.home; }

  // the map's deep water: cell -> how high it stands (m)
  read() {
    const mesh = G.view.mesh, g = G.map.grid;
    if (this.mesh === mesh) return;
    this.mesh = mesh; this.cells = new Map(); this.home = null; this.land = null; this.reach = this.known = null;
    const tones = new Map(), tone = id => {
      if (!tones.has(id)) tones.set(id, this.toneAt(mesh, id));
      return tones.get(id);
    };
    for (const c of mesh.waters) {
      if (c.noSwim) continue;
      const thing = g.tile(c.x, c.y, 2);
      // (not lava, not a rock or a post standing in it)
      if (c.wade || (isVisible(thing) && !c.over.includes(thing) && !isA1(thing)) || !tone(c.id)) continue;
      this.cells.set(keyOf(c.x, c.y), c.y0);
    }
    this.bed = lakeBed({ at: (x, y) => (this.cells.has(keyOf(x, y)) ? { level: this.cells.get(keyOf(x, y)), wade: false } : null),
      shore: (x, y) => (G.map.validW(x, y) && !mesh.isSolid(x, y) && !mesh.isPit(x, y) && !this.cells.has(keyOf(x, y)) ? { y: G.floorAt(x, y), tone: [0, 0, 0] } : null) });
  }
  toneAt(mesh, id) {
    const c = document.createElement('canvas');
    c.width = c.height = TS;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    mesh.drawer.draw(ctx, id - (id - 2048) % 48, 0, 0);
    try { return toneOf(ctx.getImageData(0, 0, TS, TS).data); } catch { return null; }
  }
  level(x, y) { return this.cells.get(keyOf(x, y)) ?? null; }
  // water one may be in: nothing of the story's in it, not shut off
  open(x, y) {
    const m = G.map;
    if (this.level(x, y) === null || m.blockedCells?.has(x + y * m.grid.w) || G.arena?.blocksCell?.(x, y) || G.arena?.shuts?.(x, y)) return false;
    return !m.eventList.some(e => e.x === x && e.y === y && !e.erased && e.page && ((e.priorityType === 1 && !e.through) || (e.list || []).some(c => c.code !== 0)));
  }
  // the player's step from one cell to the next: true in, through and out of water, null where water has no say
  edge(x, y, d) {
    if (!this.on) return null;
    this.read();
    const m = G.map, x2 = x + DIRS[d][0], y2 = y + DIRS[d][1], a = this.level(x, y), b = this.level(x2, y2);
    if (a === null && b === null) return null;
    if (!m.validW(x, y) || !m.validW(x2, y2)) return null;
    if (a !== null && b !== null) return (this.open(x2, y2) && Math.abs(a - b) <= SWIM.step) || null;
    const [lx, ly, side] = a === null ? [x, y, d] : [x2, y2, 10 - d];
    // (a fence or a wall between: as on land)
    if (!m.walkable(lx, ly) || G.view.mesh.isSolid(lx, ly) || !m.passableFor(m.playerChar, lx, ly, side)) return null;
    const up = G.floorAt(lx, ly) - (a ?? b);
    if (a === null) return (this.open(x2, y2) && up <= SWIM.drop && !this.fight()) || null;
    return this.ashore(lx, ly, up) || null;
  }
  fight() { return !G.sandbox?.active && (G.combat?.enemies || []).some(e => e.boss && e.alive && e.battle); }
  ashore(x, y, up) {
    if (this.home && x === this.home[0] && y === this.home[1]) return true;
    const m = G.map;
    if (up > SWIM.climb || m.blockedCells?.has(x + y * m.grid.w) || G.arena?.blocksCell?.(x, y) || G.arena?.shuts?.(x, y)) return false;
    if (G.sandbox?.active) return !G.sandbox.works?.shut(x, y);
    const k = keyOf(x, y);
    if (this.reach?.seen.has(k) || this.known?.has(k)) return true;
    if ((this.known || this.reach?.done) && this.time - this.toldAt > 6) { this.toldAt = this.time; G.ui?.toast?.(tr('여기로는 올라갈 수 없습니다')); }
    return false;
  }
  // after each step: in or out of it
  update(dt) {
    this.time += dt;
    this.contact = null;
    if (!this.on) { if (this.home) this.back(); return; }
    this.read();
    const pc = G.map.playerChar, wet = this.level(pc.x, pc.y) !== null;
    this.sample(pc, wet);
    if (!wet) {
      if (this.home) { this.home = null; this.reach = this.known = null; G.audio?.playSe?.(G.seAt('Water1', 60, 110)); }
      this.land = [pc.x, pc.y];
      return;
    }
    if (!this.home) {
      if (!this.land) return;                             // (put down there by the story)
      this.home = this.land; this.known = null; this.start(); this.splashed = false;
    }
    if (!G.sandbox?.active) {
      this.reach.step(SWIM.look);
      if (this.reach.done && this.time - this.began > SWIM.again) { this.known = this.reach.seen; this.start(); }
    }
    const surface = this.contact?.level ?? this.level(pc.x, pc.y);
    if(!this.contact && G.scenery?.water?.at) {
      const still=G.scenery.water.still?.((pc.fx+.5)*T,(pc.fy+.5)*T);
      if(still && still.level<=still.y+.03) { this.last={fx:pc.fx,fy:pc.fy}; return; }
    }
    if (!this.splashed && G.player.floorY < surface - 0.35) { this.splashed = true; G.audio?.playSe?.(G.seAt('Dive', 75, 105)); this.spray(18, 2.6); }
    const at = this.last || pc, went = Math.hypot(pc.fx - at.fx, pc.fy - at.fy) * T;
    this.last = { fx: pc.fx, fy: pc.fy };
    if (went < 1) this.stroke += went;
    if (this.stroke > 1.3) { this.stroke = 0; G.audio?.playSe?.(G.seAt('Water2', 38, 115 + 15 * Math.random())); this.spray(4, 1); }
  }
  // Deep water, flooded craters and walkable shallows all use the live
  // water patch. This changes footing only, never permission to cross.
  sample(pc, deep) {
    const water = G.scenery?.water;
    if (!water?.at || G.player?.footing?.home || G.player?.air || G.player?.carry) return;
    const x = (pc.fx + 0.5) * T, z = (pc.fy + 0.5) * T;
    const tile = water.byCell?.get(pc.x + pc.y * water.w);
    if (!deep && tile && !tile.wade) return;
    if (!deep && !tile && !water.open?.length && !water.waves?.on) return;
    const w = water.at(x, z) || water.waves?.at?.(x, z);
    if (!w || !(w.level - w.y > 0.03) || !deep && !tile && w.level <= G.floorAt(pc.fx, pc.fy) + 0.03) return;
    const frozen = w.ice > 0.12, depth = w.level - w.y;
    const pace = frozen ? 1 : 1 - (1 - SWIM.pace) * Math.min(1, depth / 0.9);
    const vx = w.vx || 0, vz = w.vz || 0;
    const push = frozen ? 0 : Math.min(0.55 * Math.min(depth, 1), 2.4 / (Math.hypot(vx, vz) || 1));
    this.contact = { x, z, level: w.level, bed: w.y, frozen, pace, vx: push ? vx * push : 0, vz: push ? vz * push : 0 };
  }
  start() {
    const way = G.combat?.breach?.env?.().step;
    this.began = this.time;
    this.reach = new Reach(this.home, way || (() => null));
  }
  spray(n, force) {
    const pc = G.map.playerChar, head = G.player.headWorld();
    G.scenery?.water?.ripple?.(head.x, head.z, Math.min(1, 0.22 * force + 0.1));
    const y = (this.contact?.level ?? this.level(pc.x, pc.y)) + 0.04, V = head.constructor;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = 0.35 + 0.35 * Math.random();
      G.combat?.spawnGlow?.(new V(head.x + Math.cos(a) * r, y, head.z + Math.sin(a) * r), { color: 0xcfe6ee, size: 0.05 + 0.06 * Math.random(), life: 0.45 + 0.3 * Math.random(), grow: 0.8, normal: true, opacity: 0.7, grav: 6, vel: new V(Math.cos(a) * force * 0.5, force * (0.5 + 0.6 * Math.random()), Math.sin(a) * force * 0.5) });
    }
  }
  // how high the feet are (m) with the eyes that far above them: on the bed where it is shallow, else afloat
  feet(fx, fy, eye) {
    const c = this.contact;
    if (c && Math.abs(c.x - (fx + 0.5) * T) < 0.01 && Math.abs(c.z - (fy + 0.5) * T) < 0.01) {
      if (c.frozen) return c.level;
      const bob = (G.vr ? 0.4 : 1) * SWIM.bob * Math.sin(this.time * 1.7);
      return Math.max(c.bed, c.level + SWIM.eye - eye + bob);
    }
    const surface = this.level(Math.round(fx), Math.round(fy));
    if (surface === null || !this.home) return null;
    const x = (fx + 0.5) * T, z = (fy + 0.5) * T, w = G.scenery?.water, moved = w?.at?.(x,z) || w?.still?.(x,z), bed = moved ? moved.y : this.bed(x, z, surface).y;
    // (up and down with the waves, and on the ground where a blast has emptied it)
    return Math.max(bed, (moved ? moved.level : surface) + SWIM.eye - eye + (G.vr ? 0.4 : 1) * SWIM.bob * Math.sin(this.time * 1.7));
  }
  // back where one went in: before a scene that moves the player, and when swimming is turned off
  back() {
    const to = this.home;
    this.home = null; this.reach = this.known = null;
    if (to) G.player.teleportTo(...to);
  }
  // (never saved in the water)
  outside(x, y) { return this.home || [x, y]; }
  left() { this.contact = null; this.home = null; this.land = null; this.reach = this.known = null; }
}
