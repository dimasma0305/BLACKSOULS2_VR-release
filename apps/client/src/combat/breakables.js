// Things that break (setting: breakables): the map's free-standing things - crates, barrels, pots, chairs, tables, statues
// and trees (world/breakables.js has the rules, world/debris.js the pieces) - take the player's blows and shots, magic and
// explosions of either side, and fire on the ground beside them. A tall one goes over whole, away from the blow, and lies
// there (world/felling.js); a tree that has caught fire burns on by itself and drops fire where it comes down.
// What it leaves breaks too: its stump, the trunk that lies there. With nothing left of it one can walk where it stood, if
// that joins no two places one could not go between already (world/clearings.js). A black hole tears things up whole and
// draws them in, trees with their roots. What someone or something of the story's is seen standing on does not break - that
// itself is never touched. All of it is whole again when the area is left; nothing is saved. Shots go on through as they
// did past these things before.
// Not in co-op: the others would still see them standing.
import * as THREE from 'three';
import { G, magicOn } from '../core/globals.js';
import { F, TS, isWater } from '../world/tiles.js';
import { hidePart, showPart, materialOf, toughness } from '../world/breakables.js';
import { Debris, blocksOf, stumpPixels, T, PX } from '../world/debris.js';
import { coarse, lean } from '../world/felling.js';
import { inPlane } from '../world/great-forms.js';
import { groundElement } from './ground-magic.js';
import { FractureCache, copyParts } from '../world/fracture-cache.js';
import { destructionOf, enemySource, footprint, impact, surfaceOf, SURFACES, unsupported } from '../game/destruction-library.js';
import { voxelGeometryOf } from './weapons.js';
import { stumpOf } from '../world/trees.js';
import { wreckOf } from '../world/props.js';
import { paintedBody } from '../entities/solid-bodies.js';
import { Clearings } from '../world/clearings.js';
import { BitByBit, whole } from '../core/bit-by-bit.js';
import { BloodSpray, fragmentMaterial, woundUV } from './enemy-death.js';
import { Chunks, centred, fracture, fracturing, holdTo, ring } from '../world/chunks.js';
import { halve, meets, parting } from '../world/halve.js';
import { clearEdgeCache } from '../world/collision.js';
import { PLAYER_BLOCK_REGIONS, SWITCH_PASS } from '../world/mapanalysis.js';
import { DIRS, HOLE } from '../world/tunnels.js';

const AGAIN = 0.35;                                   // s: one swing passing through counts once
// A long Cleave is delivered in overlapping strips with a shared stroke id.
const repeated = (st, o, time) => o?.stroke && st.by?.stroke === o.stroke || time - st.at < AGAIN && (!o || st.by === o);
const BURN_THROUGH = 1.6, BURN_STEP = 0.2;            // s beside a fire until wood gives way; how often looked at
const NEAR = 3;                                       // tiles looked round a blow
const FOOT_RADIUS = 0.46 * T, BLAST_BODY_RANGE = 8 * T;
const BLOCKS = 48, CHIPS = 4;
const BURN_TALL = 5, MAX_ALIGHT = 10, MAX_PASS = 3;    // s a tree burns; how many at once; from tree to tree so many times
const MAX_LOGS = 14, THICK = 5;                       // felled things lying about; how thick (coarse pixels)
const STUMP = { tall: 3, small: 2 }, LOG = 4;         // blows a stump, a lying trunk takes
const LEAST = 0.13, MOST_CUT = 4;                    // m, half its length: what is shorter goes to bits; loose pieces one swing goes through
const WAYS = 3;                                       // how many ways a model that stands about often is cut up
const RIP = 4;                                        // a blow this hard takes the roots as well: no stump
const MAX_ADRIFT = 26, WEIGHT = 14;                   // things torn up and in the air at once; how they fall (m/s2)

const v3 = new THREE.Vector3(), q4 = new THREE.Quaternion();

export class Breakables {
  constructor(combat, { debris = parent => new Debris(parent), pixels = null } = {}) {
    // blades that pass through a great deal, and what is thought out while nothing happens
    this.works = new BitByBit(); this.musing = new BitByBit();
    this.combat = combat; this.makeDebris = debris; this.pixels = pixels || (prop => this.draw(prop));
    this.mesh = null; this.byCell = new Map(); this.state = new Map(); this.looks = new Map(); this.pictures = new Map();
    this.waitingRestore = new Set();
    this.overheads = [];
    this.debris = null; this.time = 0; this.burnAt = 0; this.logs = []; this.fireId = 0; this.fires = []; this.adrift = []; this.chunks = null; this.cuts = new WeakMap(); this.bodies = new WeakMap(); this.prefetch = new FractureCache(); this.thoughts = null;
    this.ways = new Clearings(() => this.wayEnv(), clearEdgeCache);
  }
  get chaos() { const c = this.combat.breach?.chaos; return c?.on ? c : null; }
  get on() { return !!this.chaos || magicOn('breakables') && !G.coop?.active && !!G.map?.grid && !G.terrain?.set; }
  key(prop) {
    // A switch can replace the whole drawing while reusing the event IDs.
    if (prop.eventKey) return prop.eventKey;
    if (prop.eventTiles) return 'events:' + prop.eventTiles.map(p => p.id).join(',');
    // Two independently drawn objects may share a foot and elevation.
    if (prop.damageKey) return prop.damageKey;
    return `${prop.kind}:${prop.feet[0][0]},${prop.feet[0][1]}${prop.hung ? `:${prop.base}` : ''}`;
  }
  copies(seat) {
    const out = [];
    for (const c of G.view?.loop?.copies || []) c.obj.traverse(o => { if (o.isInstancedMesh && o.userData.seats === seat.userData.seats) out.push(o); });
    return out;
  }
  // the map's things: again whenever its 3D view is built again, what was broken broken still
  sync() {
    const mesh = G.view?.mesh || null;
    if (mesh === this.mesh) return;
    this.prefetch.clear();
    this.mesh = mesh; this.byCell.clear(); this.occupiedRows = null; this.looks.clear(); this.pictures.clear(); this.works.drop(); this.musing.drop();
    const old = this.state;
    this.state = new Map();
    this.overheads = [];
    this.bySupport = new Map();
    for (const prop of mesh?.props || []) {
      for (const [x, y] of prop.supports || []) {
        const k = `${x},${y}`;
        if (!this.bySupport.has(k)) this.bySupport.set(k, []);
        this.bySupport.get(k).push(prop);
      }
      if (prop.targets) this.overheads.push(prop);
      if (!prop.overheadOnly) for (const [x, y] of prop.feet) {
        const k = `${x},${y}`;
        if (this.byCell.has(k)) this.byCell.get(k).push(prop); else this.byCell.set(k, [prop]);
      }
      const st = old.get(this.key(prop));
      if (!st) continue;
      st.prop = prop; this.state.set(this.key(prop), st); old.delete(this.key(prop));
      if (st.broken) this.hide(prop);
    }
    // A high-stat wave can cover more tiles than the entire map. Walk
    // occupied cells in the original row order to preserve ties and rolls.
    this.occupiedRows = Array.from(this.byCell, ([key, props]) => {
      const [x, y] = key.split(',').map(Number);
      return {x, y, props};
    }).sort((a,b) => a.y-b.y || a.x-b.x);
    for (const st of old.values()) { this.drop(st); this.ways.close(st.prop.feet); }
  }
  // A suspended span may hang from one surviving anchor. Its final
  // support breaking is a world event, not a second player attack.
  lostSupport(x, y, from) {
    if (!this.bySupport?.size || !this.chaos) return;
    for (const prop of this.bySupport.get(`${x},${y}`) || []) {
      if (!prop.supports.every(([a, b]) => this.chaos.removed(a, b))) continue;
      const k = this.key(prop), st = this.state.get(k) || { prop, wear: 0, at: this.time, heat: 0 };
      if (st.broken || !this.allowed(prop)) continue;
      this.state.set(k, st);
      this.smash(st, this.middle(prop), from, false, 1, null, true);
    }
  }
  // ---- where nothing is left ----------------------------------------------------------------------
  // (asked by gamemap.js, collision.js and main.js)
  cell(x, y) { return this.ways.cell(x, y); }
  edge(x, y, x2, y2) { return this.ways.edge(x, y, x2, y2); }
  outside(x, y) { return this.ways.size && this.ways.cell(x, y) ? this.ways.outside(x, y) : [x, y]; }
  wayEnv() {
    const m = G.map, mesh = G.view?.mesh, env = this.combat.breach?.env?.(), g = m.grid;
    const plain = (x, y) => { const r = g.region?.(x, y) || 0; return !PLAYER_BLOCK_REGIONS.includes(r) && !SWITCH_PASS[r]; };
    const flat = (x, y) => m.validW(x, y) && plain(x, y) && !m.blockedCells?.has(x + y * g.w) && !mesh.isSolid(x, y) && !mesh.isPit(x, y);
    const wrap = (x, y) => [m.wrapX(x), m.wrapY(y)];
    return {
      wrap, step: env?.step || (() => null), busy: (x, y) => !env || !flat(x, y) || env.busy(x, y),
      side: (x, y, d) => {
        const [nx, ny] = wrap(x + DIRS[d][0], y + DIRS[d][1]);
        return flat(nx, ny) && m.walkable(nx, ny) && !G.arena?.blocksCell?.(nx, ny) && g.passable(nx, ny, 10 - d, m.tilesAt?.(nx, ny)) &&
          Math.abs(G.floorAt(nx, ny) - G.floorAt(x, y)) <= HOLE.step * T;
      },
    };
  }
  // is there nothing left of what stood on a cell (its ground can be dug - breach.js)
  gone(x, y) {
    const here = this.byCell.get(`${x},${y}`);
    return !!here?.length && here.every(p => {
      const st = this.state.get(this.key(p));
      return st?.broken && !st.stump || this.chaos && !this.look(p).drawn;
    });
  }
  vacate(prop) {
    if (prop.eventTiles && this.chaos?.on) {
      for (const { x, y, id, tile, pageIndex } of prop.eventTiles) {
        const e = this.chaos.events(x, y).find(e => e.id === id && e.tileId === tile);
        if (pageIndex >= 0 && e?.event?.pages?.[pageIndex] !== e?.page) continue;
        if (e && !this.chaos.sealed(x, y) && this.chaos.inert(e)) this.chaos.strike([e], x, y, {}, 1.2, true, false);
      }
    }
    if (prop.overheadOnly) return;
    this.combat.solids?.dig((prop.feet[0][0] + 0.5) * T, (prop.feet[0][1] + 0.5) * T, 1);
    if (this.chaos) {
      for (const [x, y] of prop.feet) if (this.gone(x, y)) {
        if (prop.model?.look?.fixed) {
          // A hull may stand on an intact roof, a flooded street or open
          // water. Only the street can regain a path around the obstruction.
          const g = G.map.grid, ground = g.tile(x, y, 0);
          if (this.mesh.isSolid(x, y) || this.mesh.isVoid?.(x, y)) continue;
          if (isWater(ground)) {
            if (!(g.flag(ground) & (F.ALL | F.STAR)) && !g.tile(x, y, 1) && !this.chaos.anchored(x, y) &&
                !this.chaos.sealed(x, y) && !G.map.tilesAt?.(x, y, true)) this.ways.add([[x, y]]);
            continue;
          }
        }
        this.chaos.clearTile(x, y, {}, { force: true, quiet: true });
      }
    } else if (!prop.hung && !this.open(prop)) this.ways.add(prop.feet.filter(([x, y]) => this.gone(x, y)));
  }
  // what stands, or lies, within r m of a place, the nearest first: [{ d, prop }] (for a blast that runs outward - cheat-magic.js)
  within(at, r) {
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5, out = [];
    if (this.on) for (const prop of this.near(fx, fy, Math.ceil(r / T) + 1)) {
      // A shock travels along the floor. Don't rasterize the whole forest to find its distance.
      let d = Infinity;
      for (const [x, y] of prop.targets || prop.feet) d = Math.min(d, Math.hypot(at.x - (G.map.nearX(x, fx) + 0.5) * T, at.z - (G.map.nearY(y, fy) + 0.5) * T));
      if (d < r) out.push({ d, prop });
    }
    return out.sort((a, b) => a.d - b.d);
  }
  // all of it gone at once, in splinters - no body is made of any, it is the heart of a great blast. Returns how much there was
  sweep(at, r, burnt = false, type = 2) {
    // At low power even the centre of a blast must overcome material strength.
    if (impact(type) < 0.85) { this.blast(at, r, 5, undefined, type); return 0; }
    r *= footprint(type); this.combat?.cheat?.topple?.(at, r);
    const from = new THREE.Vector3(at.x, this.floorAt(at.x, at.z), at.z), list = this.within(at, r).filter(o => this.allowed(o.prop) && (o.d < 2 || G.sandbox?.active || !this.walled({ x: at.x, y: from.y + 1, z: at.z }, this.middle(o.prop, from.x / T - 0.5, from.z / T - 0.5).setY(from.y + 1))));
    for (const { prop } of list) {
      const k = this.key(prop), st = this.state.get(k) || { prop, wear: 0, heat: 0 };
      Object.assign(st, { broken: true, burnt, alight: null, at: this.time, brokeAt: this.time }); this.state.set(k, st);
      this.hide(prop); this.pieces(prop, this.middle(prop, from.x / T - 0.5, from.z / T - 0.5), from, list.length > 14 ? 9 : 18, 2.1, burnt, false, r >= 14); this.vacate(prop); this.over(prop, from, burnt, r >= 14);
    }
    for (const st of this.state.values()) {
      if (!st.stump && !st.log && !st.twin) continue;
      const near = (x, z) => Math.hypot(at.x - x, at.z - z) < r;
      for (const log of [st.log, st.twin]) if (log && [0.2, 0.7].some(q => { const p = this.along(log, log.long * q); return near(p.x, p.z); })) { this.scatter(log, 10, 1.8); this.debris?.removeStump(log.mesh); log.gone = true; this.unlog(log); }
      const c = st.stump && this.cylinders(st.prop, from.x / T - 0.5, from.z / T - 0.5)[0];
      if (c && near(c.x, c.z)) { this.debris.removeStump(st.stump); st.stump = null; this.vacate(st.prop); }
    }
    return list.length;
  }
  // someone in a cell of it: it cannot stand up again round them
  held(prop) {
    // A player in the underpass does not occupy the bridge above it.
    // A gate with even one blocking page must still wait for clearance.
    if (prop.hung && prop.overheadOnly && !prop.block &&
        (prop.eventTiles?.length ? prop.eventTiles.every(p => p.priority === 2) : prop.clearBelow)) return false;
    if (this.chaos) return prop.feet.some(([x, y]) => this.chaos.occupied(x, y));
    if (!this.ways.size) return false;
    const on = b => prop.feet.some(([x, y]) => this.ways.cell(x, y) && G.map.wrapX(Math.round(b.fx)) === x && G.map.wrapY(Math.round(b.fy)) === y);
    return [G.map.playerChar, ...(this.combat.enemies || []).filter(e => e.alive)].some(b => b && on(b));
  }
  // what is left of it gone
  drop(st) {
    if (st.stump) this.debris?.removeStump(st.stump);
    for (const log of [st.log, st.twin]) if (log) { this.debris?.removeStump(log.mesh); this.logs = this.logs.filter(l => l !== log); }
    st.stump = st.log = st.twin = null;
  }
  hide(prop) { for (const p of prop.parts) hidePart(p, seat => this.copies(seat)); this.block(prop, false); G.scenery?.invalidateLighting?.(); }
  show(prop) { for (const p of prop.parts) showPart(p, seat => this.copies(seat)); this.block(prop, true); G.scenery?.invalidateLighting?.(); }
  // (a table or a stone that is part of the ground: shots, steps and pieces ask the map's view whether it is there)
  block(prop, there) {
    if (!prop.block || !there && this.chaos?.anchored(...prop.feet[0])) return;
    this.mesh?.setBlock?.(...prop.feet[0], there);
    clearEdgeCache();
  }
  // what broke since a moment (`time` then) stands again (the sandbox made whole)
  restore(since) {
    if (since === -Infinity) this.debris?.visual?.clear();
    this.works.drop();
    this.blood?.clear();
    for (const [k, st] of this.state) {
      if (st.at < since && !(st.brokeAt >= since)) continue;
      if (this.held(st.prop)) { if (st.broken) this.waitingRestore.add(st); continue; }
      this.waitingRestore.delete(st);
      if (st.broken) this.show(st.prop);
      this.drop(st); this.ways.close(st.prop.feet);
      this.state.delete(k);
    }
    if (since === -Infinity) this.settle();
  }
  // those broken round a place whole again
  regrow(x, z, r) {
    for (const [k, st] of this.state) {
      const c = this.cylinders(st.prop, x / T - 0.5, z / T - 0.5)[0];
      if (!c || Math.hypot(c.x - x, c.z - z) > r || this.held(st.prop)) continue;
      if (st.broken) this.show(st.prop);
      this.drop(st); this.ways.close(st.prop.feet);
      this.state.delete(k);
    }
  }
  // nothing more in the air
  settle() { this.blood?.clear(); this.chunks?.clear(); for (const o of this.adrift) this.debris?.removeStump(o.mesh); this.adrift = []; }
  // all of it whole again (another area, or the setting turned off)
  clear() {
    // (turned off where something stood: one steps out of its place first)
    const pc = this.mesh && this.mesh === G.view?.mesh && G.map?.playerChar, in_ = pc && this.ways.cell(G.map.wrapX(Math.round(pc.fx)), G.map.wrapY(Math.round(pc.fy)));
    if (in_) { const to = this.ways.outside(in_.x, in_.y); pc.moveto?.(...to); G.player?.teleportTo?.(...to, pc.direction); }
    this.prefetch.clear(); this.cuts = new WeakMap(); this.bodies = new WeakMap();
    this.works.drop(); this.musing.drop(); this.ways.clear(); this.settle(); this.chunks?.dispose(); this.chunks = null;
    for (const st of this.state.values()) if (st.broken && this.mesh === G.view?.mesh) this.show(st.prop);
    this.overheads.length = 0;
    this.waitingRestore.clear(); this.state.clear(); this.logs = []; this.fires = []; this.byCell.clear(); this.bySupport?.clear(); this.occupiedRows = null; this.looks.clear(); this.pictures.clear(); this.mesh = null;
    this.blood?.dispose(); this.blood = null;
    this.debris?.dispose(); this.debris = null;
  }

  // ---- what it is ---------------------------------------------------------------------------------
  draw(prop) {
    // Trees in the same grove usually share a sheet. Keep height and scale per instance.
    const key = prop.cols.map(col => col.join(',')).join('|');
    if (this.pictures.has(key)) return this.pictures.get(key);
    const w = prop.cols.length * TS, h = Math.max(...prop.cols.map(c => c.length)) * TS;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    prop.cols.forEach((col, c) => col.forEach((t, r) => { if (t) this.mesh.drawer.draw(ctx, t, c * TS, h - (r + 1) * TS); }));
    const picture = { px: ctx.getImageData(0, 0, w, h).data, w, h };
    this.pictures.set(key, picture);
    return picture;
  }
  look(prop) {
    let l = this.looks.get(prop);
    if (l) return l;
    const { px, w, h } = this.pixels(prop);
    let top = 0;
    const row = y => { for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 100) return true; return false; };
    while (top < h && !row(top)) top++;
    let { material, drawn } = materialOf(px);
    if (prop.model?.model.skin === 'clay') material = 'other';      // (a brown jar is no wood)
    if (prop.model?.look?.fixed && prop.model.model.skin === 'wood') material = 'wood';
    if (prop.model?.look?.model === 'scenery') {
      // Some solid markers have no ink at all. Count the visible model
      // as present without inventing sprite pixels for the debris palette.
      if (!drawn && prop.model.model.wood?.attributes.position?.count) drawn = 1;
      material = ['wood', 'plant', 'stone'].includes(prop.material) ? prop.material : prop.material === 'metal' ? 'stone' : 'other';
    }
    // The seat and market awnings fold forward from their painted silhouettes.
    // Keep hits and splinters inside the actual height of the 3D frame.
    const scaled = prop.tree || ((prop.model?.look?.model === 'armchair' || prop.model?.look?.fixed) && prop.model);
    const artHeight = Math.max(0.3, (h - top) * PX);
    l = { px, w, h, material, surface: surfaceOf(prop, material, px), drawn, high: prop.kind === 'low' ? prop.h * T : scaled ? scaled.model.high * scaled.size : artHeight };
    l.up = scaled ? l.high / artHeight : 1; l.tree = !!prop.tree;
    this.looks.set(prop, l);
    return l;
  }
  // where it stands, near (fx, fy) on a map that goes round: one upright cylinder a foot cell
  cylinders(prop, fx, fy) {
    const l = this.look(prop), y = prop.base * T;
    return (prop.targets || prop.feet).map(([x, z, low = -0.1, high = l.high, r = FOOT_RADIUS]) => ({
      x: (G.map.nearX(x, fx) + 0.5) * T, z: (G.map.nearY(z, fy) + 0.5) * T,
      r, y: y + low, h: high - low,
    }));
  }
  walkable(x, y) {
    const m = G.map;
    if (!m.validW(x, y)) return false;
    const wx = m.wrapX(x), wy = m.wrapY(y);
    return m.grid.anyPassable(wx, wy) && !m.blockedCells?.has(wx + wy * m.grid.w);
  }
  // standing where one can walk anyway (some chairs)
  open(prop) { return prop.feet.every(([x, y]) => this.walkable(x, y)); }
  // Solo damage hides only the prop geometry. The event keeps its own page and route.
  allowed(prop) {
    if (!this.look(prop).drawn) return false;
    if (this.chaos) return true;
    const own = new Set(prop.cells.map(c => c.join()));
    for (const ev of G.map.eventList || []) {
      if (!ev.erased && (ev.characterName || ev.tileId) && own.has(`${ev.x},${ev.y}`)) return false;
    }
    return true;
  }
  // the whole things within n tiles of (fx, fy)
  near(fx, fy, n = NEAR) {
    this.sync();
    const out = new Set(), x0 = Math.round(fx), y0 = Math.round(fy);
    // An overhead span can be wider than the search radius. Its open
    // cells must never enter byCell, which also controls floor passage.
    for (const p of this.overheads) if (Math.abs(G.map.nearX(p.x, fx) - fx) <= n + p.w / 2 &&
      Math.abs(G.map.nearY(p.y, fy) - fy) <= n + (p.depth || 2) / 2 && !this.state.get(this.key(p))?.broken) out.add(p);
    const rows = this.occupiedRows;
    if (rows && rows.length === this.byCell.size && !G.map.loopX && !G.map.loopY &&
        (2*n+1)**2 > rows.length) {
      for (const cell of rows) {
        if (cell.y < y0-n || cell.x < x0-n || cell.x > x0+n) continue;
        if (cell.y > y0+n) break;
        for (const prop of cell.props) if (!this.state.get(this.key(prop))?.broken) out.add(prop);
      }
      return out;
    }
    // A wave wider than the map need only visit each wrapped cell once.
    const { w = Infinity, h = Infinity } = G.map.grid || {};
    const loX = G.map.loopX ? x0 - n : Math.max(0, x0 - n), loY = G.map.loopY ? y0 - n : Math.max(0, y0 - n);
    const hiX = Math.min(x0 + n, (G.map.loopX ? loX : 0) + w - 1);
    const hiY = Math.min(y0 + n, (G.map.loopY ? loY : 0) + h - 1);
    for (let y = loY; y <= hiY; y++) for (let x = loX; x <= hiX; x++) {
      for (const prop of this.byCell.get(`${G.map.wrapX(x)},${G.map.wrapY(y)}`) || []) if (!this.state.get(this.key(prop))?.broken) out.add(prop);
    }
    return out;
  }
  // a wall between two places (m)
  walled(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dz) / (0.25 * T));
    for (let i = 1; i < n; i++) {
      const x = a.x + dx * i / n, z = a.z + dz * i / n, y = a.y + (b.y - a.y) * i / n;
      // A wall-mounted object must be hittable from the exposed side.
      if (this.chaos && Math.floor(x / T) === Math.floor(b.x / T) && Math.floor(z / T) === Math.floor(b.z / T)) break;
      if (this.wallAt(x, z, y) > y + 0.02 && !this.mesh?.isBlock?.(G.map.wrapX(Math.floor(x / T)), G.map.wrapY(Math.floor(z / T)))) return true;      // (a table shelters nothing)
    }
    return false;
  }
  wallAt(x, z, y = 0) { return G.sandbox?.works?.topUnder(x, z, y) ?? (G.solidTopAt?.(Math.round(x / T - 0.5), Math.round(z / T - 0.5)) ?? -Infinity) * T; }
  floorAt(x, z) { return G.floorAt(x / T - 0.5, z / T - 0.5); }

  // ---- what a broken one leaves --------------------------------------------------------------------
  // the stumps and lying trunks within n tiles: { st, log, cyl: upright cylinders }
  remains(fx, fy, n = NEAR) {
    const out = [], reach = (n + 1) * T, x = (fx + 0.5) * T, z = (fy + 0.5) * T;
    for (const st of this.state.values()) {
      if (!st.broken) continue;
      if (st.stump) {
        const cyl = this.cylinders(st.prop, fx, fy).map(c => ({ ...c, h: st.stump.userData.high + 0.35 }));
        if (cyl.some(c => Math.hypot(c.x - x, c.z - z) < reach)) out.push({ st, log: null, cyl });
      }
      for (const log of [st.log, st.twin]) {
      if (!log || !log.down && this.time - log.at < 0.5) continue;
      const cyl = [];
      for (let s = 0.4; s < log.long; s += 0.7) { const p = this.along(log, s); if (Math.hypot(p.x - x, p.z - z) < reach) cyl.push({ x: p.x, z: p.z, r: 0.3 + log.thick * 0.5, y: p.y - 0.2, h: log.thick + 0.6 }); }
      if (cyl.length) out.push({ st, log, cyl });
      }
    }
    return out;
  }
  // a blow on one of them, at a place
  // (o: a blade's own way through it - great-forms.js planes)
  hew({ st, log }, power, from, at, o = null) {
    if (repeated(st, o, this.time)) return false;
    st.at = this.time; st.by = o;
    if (o && (log ? this.chop(log, at, o) : this.trim(st, o, from))) return true;
    const l = this.look(st.prop), need = log ? LOG : (st.prop.tall ? STUMP.tall : STUMP.small) + (l.material === 'stone' ? 1 : 0);
    const k = log ? 'hewn' : 'dug';
    st[k] = (st[k] || 0) + power;
    if (st[k] < need) {
      if (log) this.scatter(log, 5, 0.6); else this.pieces(st.prop, at, from, 7, 0.6, st.burnt, true);
      this.sound(l.material, at, false);
    } else if (log) { this.crumble(log); this.sound(l.material, at, true); } else this.ruin(st, from);
    return true;
  }
  // the last of it breaks up: nothing stands there any more
  ruin(st, from, burnt = st.burnt) {
    if (!st.stump) return;
    const mid = this.middle(st.prop, from.x / T - 0.5, from.z / T - 0.5);
    const parts = this.parts(st.stump, this.look(st.prop), 5, { from, force: 0.8 });
    this.debris.removeStump(st.stump); st.stump = null;
    this.pieces(st.prop, mid, from, parts ? 12 : 26, burnt ? 0.5 : 0.9, burnt, true);
    this.sound(this.look(st.prop).material, mid, true);
    this.combat.spawnGlow?.(mid.clone().setY(mid.y + 0.25), { color: 0x6b5844, size: 0.7, life: 0.5, grow: 2, normal: true, grav: 0, opacity: 0.4 });
    this.vacate(st.prop);
  }

  // ---- drawn in ------------------------------------------------------------------------------------
  // Toward a place in the air (m), as Debris.pull: what stands within `reach` is strained till it comes up by the roots, and
  // flies there, turning over; what gets within `eat` of the middle is gone. tear: only so near is anything torn up
  pull(at, reach, force, dt, { eat = 0, swirl = 0, up = 0, tear = reach, hold = 0 } = {}) {
    if (!this.on || !(force > 0)) return 0;
    const scale = footprint(2);
    tear *= scale;
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5, n = Math.min(8, Math.ceil(tear / T) + 1);
    let torn = 0, gone = 0;
    const strain = (st, c, need, go) => {
      const d = Math.hypot(at.x - c.x, at.z - c.z);
      if (d > tear || torn || this.adrift.length >= MAX_ADRIFT) return;
      st.pull = (st.pull || 0) + dt * scale * (0.25 + 1 - d / tear) * Math.min(1, force / 20);
      if (st.pull < need) return;
      st.pull = 0; torn++; go();
    };
    for (const prop of this.near(fx, fy, n)) {
      const c = this.cylinders(prop, fx, fy)[0], k = this.key(prop);
      if (Math.hypot(at.x - c.x, at.z - c.z) > tear || !this.allowed(prop) || this.walled({ x: at.x, y: at.y, z: at.z }, { x: c.x, y: c.y + 0.6, z: c.z })) continue;
      let st = this.state.get(k);
      if (!st) this.state.set(k, st = { prop, wear: 0, at: -99, heat: 0 });
      strain(st, c, prop.tall ? 0.5 : 0.18, () => this.uproot(st, at));
    }
    for (const o of this.remains(fx, fy, n)) strain(o.st, o.cyl[0], o.log ? 0.2 : 0.45, () => (o.log ? this.loose(o.st, o.log.mesh, o.log.l, o.log) : this.looseStump(o.st)));
    this.chunks?.pull(at, reach, force, dt, { eat, swirl, up, hold });
    for (const o of [...this.adrift]) {
      const dx = at.x - o.p.x, dy = at.y - o.p.y, dz = at.z - o.p.z, d = Math.hypot(dx, dy, dz) || 1e-3;
      if (d > reach + 2) continue;
      if (!hold && eat && d < eat + 0.35) { this.sink(o); gone++; continue; }
      const k = Math.max(0.15, 1 - d / (reach + 2)), a = force * k * dt / d, w = swirl * k * dt / d;
      o.v.x += dx * a - dz * w * 2; o.v.y += dy * a + (up * k + (hold || eat ? WEIGHT * (0.75 + 0.45 * k) : 0)) * dt; o.v.z += dz * a + dx * w * 2;
      if (hold) holdTo(o, dx, dy, dz, d, hold, dt);
      // (its leaves are stripped off it on the way)
      if (o.leaves && (o.bare = (o.bare || 0) + dt) > 0.7) this.strip(o);
      o.free = 0;
    }
    return gone;
  }
  strip(o) {
    const c = new THREE.Color(), blocks = blocksOf(o.l.px, o.l.w, o.l.h, 4);
    for (let i = 0; i < 40 && blocks.length; i++) {
      const b = blocks[Math.floor(Math.random() * blocks.length)];
      this.pieceView.throwBlock(new THREE.Vector3(o.p.x + (Math.random() - 0.5) * 2.4, o.p.y + (Math.random() - 0.5) * 2.4, o.p.z + (Math.random() - 0.5) * 2.4), o.v.clone().multiplyScalar(0.5).add(v3.set((Math.random() - 0.5) * 4, 2 * Math.random(), (Math.random() - 0.5) * 4)),
        0.05 + 0.09 * Math.random(), c.setRGB(b.r / 255, b.g / 255, b.b / 255, THREE.SRGBColorSpace), 6, 'tile');
    }
    for (const m of o.leaves) m.removeFromParent();
    o.leaves = null;
  }
  // it lets go: what it held flies off in a ring
  burst(at, reach, speed) {
    this.chunks?.burst(at, reach, speed);
    for (const o of this.adrift) if (o.p.distanceTo(at) < reach) { o.size = 1; o.free = 0; ring(o, at, speed); o.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(9); }
  }
  // a body to pieces: real parts of it, thrown off from where they were. False if it cannot be
  parts(mesh, l, n, { from = null, force = 1, above = -Infinity, v = null, own = null } = {}) {
    if (!mesh?.geometry?.getAttribute('position') || !mesh.geometry.getAttribute('normal')) return false;
    const s = mesh.scale.x || 1, thick = Math.min(0.07, 0.03 + 0.02 * n / 6) / s;
    const surface = SURFACES[own?.flesh ? 'flesh' : l.surface || l.material] || SURFACES.other;
    const list = own?.flesh ? this.bodyParts(mesh, n, thick)
      : this.shares(mesh.geometry, mesh.userData.kin, mesh.userData.boards ? Math.max(n, 20) : n, !!mesh.userData.boards, thick);
    if (!list.length) return false;
    this.chunks ||= new Chunks(this.combat.root, { solids: this.combat.solids, most: 80, broke: (c, hard) => this.crumbs(c, hard) });
    const p = new THREE.Vector3(), out = new THREE.Vector3(), mid = this.sum(mesh);
    const avg = own?.flesh ? [146, 24, 45] : l.px ? this.tint(l) : [120, 100, 80];
    const away = from && new THREE.Vector3(mid.x - from.x, 0, mid.z - from.z).normalize();
    const stone = l.material === 'stone', weight = surface.inertia;
    for (const f of list) {
      p.copy(f.centre).multiplyScalar(s).applyQuaternion(mesh.quaternion).add(mesh.position);
      if (p.y < above) { f.geometry.dispose(); continue; }
      out.set(p.x - mid.x, 0, p.z - mid.z);
      if (away) out.addScaledVector(away, 0.7);
      // Large, dense pieces stay close to the impact. Small chips clear
      // the break faster and tumble more. Low pieces skim the ground.
      // Fold a torn sheet around its long axis. Only the private fragment
      // changes, so the next copy and a rewound prop keep the original shape.
      if (surface.kind === 'metal') {
        const g = f.geometry, pos = g.attributes.position;
        const span = Math.max(0.001, f.half[0]);
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i);
          pos.setZ(i, pos.getZ(i) + 0.17 * x * x / span);
        }
        g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
        f.half[2] += 0.17 * span;
      }
      const reach = f.geometry.boundingSphere.radius * s;
      const kick = force * Math.min(1.2, 1.26 / (0.93 + weight * reach));
      out.normalize().multiplyScalar((0.8 + 2.6 * Math.random()) * kick);
      const lift = THREE.MathUtils.clamp(0.74 + (p.y - mid.y) * 0.5, 0.18, 1.15);
      out.y = (0.65 + 2.5 * Math.random()) * kick * lift;
      if (v) out.addScaledVector(v, 0.35);
      this.chunks.add(f, p, { v: out, w: v3.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(11 * kick), turn: mesh.quaternion, scale: s, rgb: avg, kind: surface.kind, tough: own?.flesh ? 13 : stone ? 8 : Math.hypot(...f.half) * s > 0.8 ? 5 : 9,
        own, material: mesh.material === this.debris?.stumpMaterial ? undefined : mesh.material });
    }
    return true;
  }
  canBleed(e, cuts) {
    const mat = e.mesh?.material;
    return (this.chaos || cuts?.length && this.on) && mat?.map && mat.visible &&
      !e.hidden && !e.puppet && !e.offStage && !e.untargetable && !G.coop?.phantom;
  }
  // Combat calls this before death or automatic revival can change HP again.
  bleedEnemy(e, lost, from, cuts = null) {
    if (!(lost > 0 && e.b.hp > 0 && e.b.mhp > 0) || !e.alive || !this.canBleed(e, cuts)) return;
    (this.blood ||= new BloodSpray(this.combat.root)).hit(e, lost / e.b.mhp, from, cuts);
  }
  // A death confirmed by combat. Give the fragments a skin of their own so
  // that fading, disposing or reviving the original cannot change them.
  shatterEnemy(e, cuts = null, from = null) {
    if (!this.canBleed(e, cuts)) return false;
    // A spinning billboard can have near-zero or negative width. Use the
    // underlying pose's height for depth so it still breaks into solid pieces.
    const scale = e.mesh.scale, w = e.w * Math.abs(scale.x), h = e.h * scale.y;
    if (!(w > 0 && h > 0)) return false;
    const shape = e.solid ? e.mesh.geometry.clone().scale(scale.x, scale.y, scale.z)
      : e.deathShape ? e.deathShape.clone().scale(e.w * scale.x, h, e.w * scale.y)
        : new THREE.BoxGeometry(w, h, Math.min(w, h) * 0.18, 8, 12, 1).translate(0, h / 2, 0);
    const material = fragmentMaterial(e.mesh.material.map);
    const body = new THREE.Mesh(shape, material);
    if (!e.solid && e.deathShape) {
      body.userData.source = e.deathShape;
      body.userData.dimensions = [e.w * scale.x, h, e.w * scale.y].join(',');
    }
    body.position.copy(e.worldPos(new THREE.Vector3())).add(e.mesh.position);
    body.position.y += e.hover || 0;
    body.quaternion.copy(e.mesh.quaternion);
    from ||= G.player?.headWorld?.(new THREE.Vector3());
    const sliced = cuts?.length && this.cutEnemy(body, cuts);
    const ok = sliced || this.parts(body, { material: 'other' }, 12,
      { force: 1.35, own: { material, blank: woundUV, flesh: true }, from });
    shape.dispose();
    if (!ok) { material.map.dispose(); material.dispose(); return false; }
    (this.blood ||= new BloodSpray(this.combat.root)).burst(body, h, sliced ? cuts : null, from);
    this.sound('other', body.position, true);
    return true;
  }
  // All strokes share one pose. Keep fragments in that local frame until
  // the last plane has split them, then release each as a re-cuttable body.
  cutEnemy(body, cuts) {
    const inv = body.quaternion.clone().invert(), heart = new THREE.Color(0x910e24);
    const own = { material: body.material, drawing: cuts[0].drawing, blank: woundUV, flesh: true };
    // shatterEnemy already owns a private copy. Keep it for the fallback
    // fracture if none of the drawn planes divides the silhouette.
    const shape = body.geometry;
    if (!shape.hasAttribute('color')) shape.setAttribute('color', new THREE.BufferAttribute(new Float32Array(shape.attributes.position.count * 3).fill(1), 3));
    let pieces = [{ g: shape, kick: new THREE.Vector3(0, 0.43, 0) }];
    for (const o of cuts) {
      const n = new THREE.Vector3(...o.n).normalize(), local = n.clone().applyQuaternion(inv);
      const point = new THREE.Vector3(o.x, o.y, o.z).sub(body.position).applyQuaternion(inv).divideScalar(body.scale.x);
      const next = [];
      for (const part of pieces) {
        let halves = halve(part.g, point, local, heart, own.blank);
        // The combat cylinder can extend beyond a narrow silhouette. Keep
        // the stroke's angle on a lethal graze instead of random shattering.
        if (pieces.length === 1 && (!halves[0] || !halves[1])) {
          halves[0]?.dispose(); halves[1]?.dispose();
          part.g.computeBoundingBox();
          halves = halve(part.g, part.g.boundingBox.getCenter(new THREE.Vector3()), local, heart, own.blank);
        }
        if (!halves[0] || !halves[1]) {
          halves[0]?.dispose(); halves[1]?.dispose();
          next.push(part);
          continue;
        }
        if (part.g !== shape) part.g.dispose();
        halves.forEach((g, i) => next.push({ g, kick: part.kick.clone().addScaledVector(n, i ? -1.65 : 1.65) }));
      }
      pieces = next;
    }
    if (pieces.length < 2) return false;
    for (const { g, kick } of pieces) {
      // Broad sections carry more inertia than narrow offcuts.
      const spin = new THREE.Vector3(kick.z, (Math.random() - 0.5) * 2, -kick.x + kick.y * 0.6);
      const part = this.bit({ g, more: [] }, body, null, kick, spin, { own, kind: SURFACES.flesh.kind, rgb: [146, 24, 45], sunk: 0.8 });
      const response = 1.35 / (0.85 + 0.76 * part.r);
      part.v.multiplyScalar(response);
      part.w.multiplyScalar(response);
    }
    return true;
  }
  // cut up into about n parts. What many are made of (kin: that model's own body) is cut only a few ways, and those are kept
  bodyParts(mesh, n, thick) {
    const { source, dimensions } = mesh.userData;
    if (!source) return fracture(mesh.geometry, n, { thick, flesh: true });
    const known = this.bodies.get(source);
    if (known?.dimensions === dimensions) {
      if (this.combat.destruction) this.combat.destruction.cached++;
      return copyParts(known.parts);
    }
    const parts = fracture(mesh.geometry, n, { thick, flesh: true });
    this.bodies.set(source, { dimensions, parts });
    return copyParts(parts);
  }
  shares(geometry, kin, n, flat, thick) {
    if (!kin) return fracture(geometry, n, { flat, thick });
    const all = this.cuts.get(kin) || {}, k = flat ? 'b' : n < 9 ? 's' : 'l', kept = all[k] ||= [];
    this.cuts.set(kin, all);
    if (!kept.length) kept.push(fracture(kin, n, { flat, thick }));
    else if (this.combat.destruction) this.combat.destruction.cached++;
    return copyParts(kept[Math.floor(Math.random() * kept.length)]);
  }
  // while nothing happens: what is asked of each thing when it is first struck, the nearest first, and one cut of each model
  ponder(ms = 1.2) {
    if (!this.musing.idle) { this.musing.go(ms); return; }
    const t = performance.now(), props = this.mesh?.props;
    if (this.pondered !== this.mesh) { this.pondered = this.mesh; this.thoughts = [...props || []]; }
    while (this.thoughts?.length && performance.now() - t < ms) {
      const p = this.thoughts.pop(); this.look(p);
      const m = p.model?.model, kin = m?.wood;
      const k = m?.skin === 'wood' ? 'b' : 'l';
      if (kin && !(this.cuts.get(kin)?.[k]?.length >= WAYS)) {
        this.thoughts.push(p);
        const all = this.cuts.get(kin) || {}, kept = all[k] ||= []; this.cuts.set(kin, all);
        const options = { flat: m.skin === 'wood', thick: 0.05 / p.model.size };
        const accept = cut => { if (kept.length < WAYS) kept.push(cut); };
        const n = options.flat ? 20 : 9;
        if (!this.prefetch.prepare(kin, n, options, accept)) this.musing.add(fracturing(kin, n, options), accept);
        return;
      }
    }
  }
  sum(mesh) { mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox(); return mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).multiplyScalar(mesh.scale.x || 1).applyQuaternion(mesh.quaternion).add(mesh.position); }
  tint(l) { if (!l.tint) { const b = blocksOf(l.px, l.w, l.h, 4); l.tint = b.length ? ['r', 'g', 'b'].map(k => b.reduce((s, o) => s + o[k], 0) / b.length) : [120, 100, 80]; } return l.tint; }
  // one of those parts broken again: only bits
  // A second cut or blast is a visual effect only. Keep it in the same
  // bounded pool as the first hit, including when a fragment is retired.
  fragmentDrops(c, point, hard) {
    const count = Math.min(9, 2 + Math.round(7 * c.r * Math.min(1, hard)));
    (this.blood ||= new BloodSpray(this.combat.root)).emit(point, c.r * 2, null, count, c.q, null, 0.45);
  }
  crumbs(c, hard) {
    if (c.own?.flesh) return this.fragmentDrops(c, c.p, hard);
    const col = new THREE.Color(), k = Math.min(1.6, 0.6 + 0.4 * hard), n = Math.round(6 + 14 * Math.min(1, c.r));
    for (let i = 0; i < n; i++) {
      const d = 0.75 + 0.5 * Math.random();
      this.pieceView.throwBlock(v3.set(c.p.x + (Math.random() - 0.5) * c.r, c.p.y + 0.1 + (Math.random() - 0.5) * c.r, c.p.z + (Math.random() - 0.5) * c.r).clone(), new THREE.Vector3((Math.random() - 0.5) * 4 * k + c.v.x * 0.2, (0.8 + 2 * Math.random()) * k, (Math.random() - 0.5) * 4 * k + c.v.z * 0.2),
        0.06 + 0.2 * Math.random() * Math.min(1, c.r * 1.6), col.setRGB(c.rgb[0] / 255 * d, c.rgb[1] / 255 * d, c.rgb[2] / 255 * d, THREE.SRGBColorSpace), 6, c.kind);
    }
    if (c.r > 0.3) this.sound(c.kind === 'splinter' ? 'wood' : 'stone', c.p, false);
  }
  supportsAt(x, y) {
    const here = this.byCell.get(`${x},${y}`);
    if (!here?.length || !this.chaos?.safe(x, y) || this.chaos.anchored(x, y)) return null;
    return here.some(p => !p.hung) ? here : null;
  }
  undermine(land, props, at) {
    const from = new THREE.Vector3(at.x, at.y ?? 0, at.z);
    let whole = 0;
    for (const prop of props) {
      const k = this.key(prop);
      let st = this.state.get(k);
      if (prop.hung || st?.broken && !st.stump || !prop.feet.every(([x, y]) => {
        const tile = land.tile(x, y);
        return unsupported(land, tile, (x + 0.5) * T, (y + 0.5) * T, prop.base * T) &&
          this.chaos?.safe(x, y) && !this.chaos.anchored(x, y);
      }) || !this.allowed(prop)) continue;
      if (st?.stump) {
        if (this.adrift.length < MAX_ADRIFT) this.looseStump(st);
        else { this.debris.removeStump(st.stump); st.stump = null; this.vacate(prop); }
        continue;
      }
      if (!st) this.state.set(k, st = { prop, wear: 0, at: this.time, heat: 0 });
      this.debris ||= this.makeDebris(this.combat.root);
      if (whole++ < 6 && this.adrift.length < MAX_ADRIFT) this.uproot(st, from, false);
      else this.smash(st, this.middle(prop), from, !!st.alight, 1, null, true);
    }
  }
  // a whole thing comes out of the ground
  uproot(st, at, digRoots = true) {
    const { prop } = st, l = this.look(prop), mid = this.middle(prop, at.x / T - 0.5, at.z / T - 0.5), body = this.body(prop, l, mid, !!st.alight);
    st.burnt = !!st.alight; st.alight = null; st.broken = true; st.brokeAt = this.time; st.at = this.time;
    this.hide(prop);
    if (body) this.loose(st, body.mesh, l);
    this.pieces(prop, mid, at, body ? 8 : BLOCKS, 0.7, st.burnt, !!body);
    this.over(prop, at, st.burnt);
    this.sound(l.material, mid, true);
    this.vacate(prop);
    if (digRoots && prop.tall) this.combat.breach?.crater?.(mid, Math.min(1.5, 0.55 + 0.3 * prop.w), true, null);      // (its roots leave a hole)
  }
  looseStump(st) { const mesh = st.stump; st.stump = null; this.loose(st, mesh, this.look(st.prop)); this.vacate(st.prop); }
  // a drawn body that lay or stood there is in the air from now on
  loose(st, mesh, l, log = null) {
    if (log) { log.gone = true; this.unlog(log); }
    mesh.geometry.boundingBox || mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox, off = box.getCenter(new THREE.Vector3()), scale = mesh.scale.x, R = () => Math.random() - 0.5;
    const p = off.clone().multiplyScalar(scale).applyQuaternion(mesh.quaternion).add(mesh.position);
    mesh.name = 'adrift';
    this.adrift.push({ mesh, l, off, scale, size: 1, p, q: mesh.quaternion, releasedAt: this.time, r: Math.min(1.2, box.getSize(new THREE.Vector3()).length() * 0.2 * scale), v: new THREE.Vector3(R(), 1.6, R()), w: new THREE.Vector3(R(), R() * 0.6, R()).multiplyScalar(3.2), free: 0, burnt: st.burnt, t: 0, leaves: mesh.children.length ? [...mesh.children] : null });
  }
  sink(o) { this.adrift = this.adrift.filter(a => a !== o); this.debris?.removeStump(o.mesh); }
  // those in the air: let go, they come down and go to pieces
  fly(dt) {
    let dashed = 0;
    for (const o of [...this.adrift]) {
      o.t += dt; o.free += dt;
      o.v.y -= WEIGHT * dt; o.v.multiplyScalar(1 - 0.25 * dt);
      const nx = o.p.x + o.v.x * dt, nz = o.p.z + o.v.z * dt;
      if (this.wallAt(nx, nz, o.p.y) > o.p.y + 0.1) { o.v.x *= -0.3; o.v.z *= -0.3; } else { o.p.x = nx; o.p.z = nz; }
      const floor = this.floorAt(o.p.x, o.p.z) + o.r * 0.6, fast = -o.v.y;
      o.p.y = Math.max(floor, o.p.y + o.v.y * dt);
      if ((o.p.y <= floor && o.free > 0.1 || o.t > 20) && !dashed++) { this.dash(o, fast); continue; }      // (one a frame)
      const turn = o.w.length();
      o.mesh.quaternion.premultiply(q4.setFromAxisAngle(v3.copy(o.w).divideScalar(turn || 1), turn * dt));
      this.placeAirborne(o);
    }
  }
  placeAirborne(o) {
    o.mesh.scale.setScalar(o.scale * o.size);
    o.mesh.position.copy(o.off).multiplyScalar(o.scale * o.size).applyQuaternion(o.mesh.quaternion).negate().add(o.p);
  }
  dash(o, fast) {
    o.mesh.scale.setScalar(o.scale);
    const { l } = o, k = Math.min(1.2, 0.4 + fast * 0.1), whole = this.parts(o.mesh, l, Math.min(16, Math.round(6 + 9 * o.r)), { force: k, v: o.v });
    const blocks = blocksOf(l.px, l.w, l.h, 4), c = new THREE.Color(), dark = o.burnt ? 0.3 : 1;
    for (let i = 0; i < Math.min(whole ? 10 : 40, blocks.length); i++) {
      const b = blocks[Math.floor(Math.random() * blocks.length)];
      this.pieceView.throwBlock(new THREE.Vector3(o.p.x + (Math.random() - 0.5) * 2 * o.r, o.p.y + (Math.random() - 0.3) * o.r, o.p.z + (Math.random() - 0.5) * 2 * o.r),
        new THREE.Vector3((Math.random() - 0.5) * 6 * k + o.v.x * 0.3, (1 + 3 * Math.random()) * k, (Math.random() - 0.5) * 6 * k + o.v.z * 0.3), 4 * PX * (0.6 + 0.8 * Math.random()),
        c.setRGB(b.r / 255 * dark, b.g / 255 * dark, b.b / 255 * dark, THREE.SRGBColorSpace), 6, l.material === 'wood' ? 'splinter' : 'rock');
    }
    this.sound(l.material, o.p, true);
    this.sink(o);
  }

  // ---- what strikes it ----------------------------------------------------------------------------
  // a swing of the player's: hitTest(cylinder), as for the map's people (combat.js swingAtNpcs)
  // o: how the blade goes, where there is one
  swing(hitTest, power = 1, o = null) {
    if (!this.on) return;
    this.combat.breach?.swipe?.(hitTest, !!o);
    const head = G.player.headWorld(new THREE.Vector3()), fx = head.x / T - 0.5, fy = head.z / T - 0.5;
    for (const prop of this.near(fx, fy)) {
      const c = this.cylinders(prop, fx, fy).find(hitTest);
      if (!c) continue;
      const mid = new THREE.Vector3(c.x, c.y + Math.min(c.h * 0.6, 1.2), c.z);
      if (this.walled(head, mid)) continue;
      if (this.strike(prop, power, head, o, 1)) G.input.haptic?.('right', 0.6, 60);
    }
    for (const left of this.remains(fx, fy)) {
      // (low as it is, one that swings at it reaches it)
      const c = left.cyl.map(k => ({ ...k, h: Math.max(k.h, 1.25) })).find(hitTest);
      if (!c) continue;
      const mid = new THREE.Vector3(c.x, c.y + 0.4, c.z);
      if (!this.walled(head, mid) && this.hew(left, power, head, mid, o)) G.input.haptic?.('right', 0.6, 60);
    }
    if (o ? this.swathe(hitTest, o) : this.chunks?.strike(hitTest)) G.input.haptic?.('right', 0.4, 40);
  }
  // the loose pieces about, whoever threw them (the ground's own plates too): [{ c, home }]
  lying(age) { return [this.chunks, this.combat.breach?.chunks].flatMap(home => (home?.all || []).filter(c => !c.sink && !c.held && (c.rest || c.age > age)).map(c => ({ c, home }))); }
  // a held blade goes through what lies there, along its own line: those nearest to that line. How many
  swathe(hitTest, o) {
    const found = [], n = new THREE.Vector3(...o.n), mid = new THREE.Vector3(o.x, o.y, o.z);
    for (const { c, home } of this.lying(0.35)) {
      // (a long one may be struck anywhere along it)
      const a = c.half.indexOf(Math.max(...c.half)), way = new THREE.Vector3(+(a === 0), +(a === 1), +(a === 2)).applyQuaternion(c.q), long = c.half[a], r = Math.max(0.2, c.half[(a + 1) % 3], c.half[(a + 2) % 3]), many = Math.min(4, Math.floor(long / 0.45));
      let best = null;
      for (let i = -many; i <= many; i++) {
        const p = c.p.clone().addScaledVector(way, many ? long * 0.8 * i / many : 0), off = Math.abs(p.clone().sub(mid).dot(n));
        if (hitTest({ x: p.x, z: p.z, r, y: p.y - r, h: r * 2 + 0.7 }) && (!best || off < best.off)) best = { c, home, p, off };
      }
      if (best) found.push(best);
    }
    let cut = 0;
    for (const { c, home, p } of found.sort((a, b) => a.off - b.off).slice(0, MOST_CUT)) if (this.slice(c, o, home, p)) cut++;
    return cut + this.rubble(o, 14);
  }
  // ... and through the pieces of buildings, and the small stones and splinters in its way
  rubble(o, most) {
    const works = G.sandbox?.works; let cut = works?.part?.(o) || 0;
    for (const d of new Set([this.debris, this.combat.breach?.debris, works?.debris])) cut += d?.cleave?.(o, (x, y, z) => inPlane(o, x, y, z), most) || 0;
    return cut;
  }
  // a blade's whole way at once (great-forms.js planes): what stands or lies there is cut where it passes, as it is turned
  blade(o, power = 3) { return whole(this.blading(o, power)); }
  // the same a few things a frame, for a blade that goes through a whole wood
  bladeSoon(o, power) { this.works.add(this.blading(o, power)); }
  *blading(o, power) {
    if (!this.on) return 0;
    const mid = o.round ? 0 : (o.from + o.to) / 2, x = o.x + o.d[0] * mid, z = o.z + o.d[2] * mid, fx = x / T - 0.5, fy = z / T - 0.5;
    // On a diagonal stroke the far corners can lie outside both half extents.
    const wide = o.round ? o.half : Math.hypot((o.to - o.from) / 2, o.half * Math.hypot(o.u[0], o.u[2]));
    const n = Math.ceil(wide / T) + 1;
    let cut = this.combat?.cheat?.hewn?.(c => meets(o, c)) || 0;       // (stone that a spell raised)
    const loose = this.lying(0.08);                       // (not what it cuts loose itself)
    const from = c => (o.round ? new THREE.Vector3(o.x, o.y, o.z) : new THREE.Vector3(c.x - o.d[0] * 1.2, Math.max(o.y, c.y + 0.5), c.z - o.d[2] * 1.2)), open = c => !this.walled(from(c), { x: c.x, y: c.y + 0.6, z: c.z });
    for (const prop of this.near(fx, fy, n)) {
      // (a tree's boughs reach further than its trunk)
      // A blade down the middle of a two-tile crate falls between the two
      // circular foot tests. Project the square onto the blade normal.
      const thin = prop.tree ? Math.max(0.35, prop.w * T * 0.4) :
        prop.model?.look?.fixed ? T * 0.5 * (Math.abs(o.n[0]) + Math.abs(o.n[2])) : undefined;
      const c = this.cylinders(prop, fx, fy).find(k => meets(o, k, { thin }) && open(k));
      if (c && this.strike(prop, power, from(c), o)) { cut++; yield; }
    }
    for (const left of this.remains(fx, fy, n)) { const c = left.cyl.find(k => meets(o, k)); if (c && open(c) && this.hew(left, power, from(c), new THREE.Vector3(c.x, c.y + c.h * 0.4, c.z), o)) { cut++; yield; } }
    for (const { c, home } of loose) if (!c.sink && !c.held && home.all.includes(c) && this.slice(c, o, home)) { cut++; yield; }
    return cut + this.rubble(o, 40);
  }
  // a shot in flight: whatever it passes through, once each
  shot(p) {
    if (!this.on || p.ghost || !['player', 'enemy', 'mirror'].includes(p.owner)) return;
    const at = p.mesh.position, fx = at.x / T - 0.5, fy = at.z / T - 0.5;
    for (const prop of this.near(fx, fy, 1)) {
      if (p.brokeThrough?.has(prop)) continue;
      if (!this.cylinders(prop, fx, fy).some(c => Math.hypot(at.x - c.x, at.z - c.z) < c.r && at.y > c.y && at.y < c.y + c.h)) continue;
      (p.brokeThrough ||= new Set()).add(prop);
      if (this.magic(prop, p)) continue;
      // (a spell bursts on a trunk as on a wall; what is left of it goes on)
      if (prop.tall && p.owner === 'player' && !p.aoe && this.combat.great?.through?.(p.usable, at)) continue;
      this.strike(prop, p.usable || p.skill ? 2 : 1, at.clone().addScaledVector(p.vel || new THREE.Vector3(), -0.1), null, p.usable || p.skill ? destructionOf(p.usable || p.skill).type : 1, p.owner === 'enemy' ? enemySource(p.enemy) : undefined);
    }
    for (const o of this.remains(fx, fy, 1)) {
      const what = o.log || o.st.stump;
      if (p.brokeThrough?.has(what) || !o.cyl.some(c => Math.hypot(at.x - c.x, at.z - c.z) < c.r && at.y > c.y - 0.2 && at.y < c.y + c.h)) continue;
      (p.brokeThrough ||= new Set()).add(what);
      this.hew(o, p.usable || p.skill ? 2 : 1, at.clone().addScaledVector(p.vel || new THREE.Vector3(), -0.1), at.clone());
    }
    this.chunks?.strike((c, o) => at.distanceToSquared(o.p) < (o.r * 0.8 + 0.15) ** 2, 1);
  }
  // fire sets what burns alight and leaves it standing till it has burnt through; cold and water put it out
  magic(prop, p) {
    const el = this.combat.groundMagic?.on && groundElement(p.usable || p.skill);
    if (!el) return false;
    const st = this.state.get(this.key(prop));
    if (el !== 'fire') { if (st?.alight && el !== 'thunder') { st.alight = null; st.heat = 0; } return false; }
    return !!prop.tall && this.kindle(prop, { user: p.owner === 'enemy' ? p.enemy?.b : G.state?.party?.leader(), e: p.owner === 'enemy' ? p.enemy : null, obj: p.usable || p.skill });
  }
  // source: whose fire it is (ground-magic.js)
  kindle(prop, source) {
    const k = this.key(prop), pass = source?.pass || 0;
    let st = this.state.get(k);
    if (st?.broken || st?.alight || pass > MAX_PASS || !['wood', 'plant'].includes(this.look(prop).material) || !this.allowed(prop)) return false;
    let n = 0;
    for (const o of this.state.values()) if (o.alight) n++;
    if (n >= MAX_ALIGHT) return false;
    if (!st) this.state.set(k, st = { prop, wear: 0, at: -99, heat: 0 });
    const at = this.middle(prop);
    Object.assign(st, { alight: source || {}, fire: { id: ++this.fireId, x: at.x, y: at.y, z: at.z, high: this.look(prop).high, wide: prop.w * T * 0.5, t: 0, life: BURN_TALL } });
    this.combat.breach?.stain?.({ x: at.x, y: this.floorAt(at.x, at.z) + 1.6, z: at.z }, 1.5, 'fire');
    G.audio?.playSe(G.seAt('Fire1', 70, 90), this.middle(prop));
    return true;
  }
  middle(prop, fx = G.map.playerChar?.fx ?? prop.x, fy = G.map.playerChar?.fy ?? prop.y) {
    if (prop.model?.look?.fixed) {
      return new THREE.Vector3((G.map.nearX(prop.x, fx) + 0.5) * T, prop.base * T, (G.map.nearY(prop.y, fy) + 0.5) * T);
    }
    const c = this.cylinders(prop, fx, fy);
    return new THREE.Vector3(c.reduce((s, o) => s + o.x, 0) / c.length, prop.base * T, c.reduce((s, o) => s + o.z, 0) / c.length);
  }
  // Untyped shield gun shots keep their original fixed power against stumps.
  ray(from, end, power = 2, type, done = new Set(), origin = from) {
    if (!this.on) return;
    const n = Math.max(1, Math.ceil(from.distanceTo(end) / 0.3)), at = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      at.lerpVectors(from, end, i / n);
      const fx = at.x / T - 0.5, fy = at.z / T - 0.5;
      for (const prop of this.near(fx, fy, 1)) {
        if (done.has(prop) || !this.cylinders(prop, fx, fy).some(c => Math.hypot(at.x - c.x, at.z - c.z) < c.r && at.y > c.y && at.y < c.y + c.h)) continue;
        done.add(prop); this.strike(prop, power, origin, null, type ?? 1);
      }
      for (const o of this.remains(fx, fy, 1)) {
        const what = o.log || o.st.stump;
        if (done.has(what) || !o.cyl.some(c => Math.hypot(at.x - c.x, at.z - c.z) < c.r && at.y > c.y && at.y < c.y + c.h)) continue;
        done.add(what); this.hew(o, type == null ? power : power * impact(type), origin, at.clone());
      }
    }
  }
  // magic or an explosion over a spot of the floor, r metres round it
  blast(at, r, power = 3, caster, type = 2) {
    r *= footprint(type, caster);
    if (power >= 2) this.combat?.cheat?.topple?.(at, r);
    if (!this.on || !(r > 0)) return;
    if (power >= 2) this.crush(at, r);
    this.chunks?.blast(at, r, power);
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5, y = this.floorAt(at.x, at.z) + 1;
    const reach = Math.ceil(r / T) + 1, from = new THREE.Vector3(at.x, y, at.z);
    for (const prop of this.near(fx, fy, reach)) {
      // Test the same foot circles as cylinders() without rasterizing
      // off-radius or shielded props. Large direct hits use the wave's
      // splinter path for distant, fully pulverized props.
      for (const [tx, ty] of prop.targets || prop.feet) {
        const x = (G.map.nearX(tx, fx) + 0.5) * T, z = (G.map.nearY(ty, fy) + 0.5) * T;
        const distance = Math.hypot(at.x - x, at.z - z);
        if (distance >= r + FOOT_RADIUS * 0.5 || this.walled(from, { x, y: prop.base * T + 0.5, z })) continue;
        this.strike(prop, power, from, null, type, caster, distance > BLAST_BODY_RANGE);
        break;
      }
    }
    for (const o of this.remains(fx, fy, reach)) {
      const c = !o.log && o.cyl.find(k => Math.hypot(at.x - k.x, at.z - k.z) < r + k.r * 0.5);
      if (c && !this.walled({ x: at.x, y, z: at.z }, { x: c.x, y: c.y + 0.5, z: c.z })) this.hew(o, power, new THREE.Vector3(at.x, y, at.z), new THREE.Vector3(c.x, c.y + 0.3, c.z));
    }
  }
  strike(prop, power, from, o = null, type = o ? 1 : 2, caster, splinters = false, secondary = false) {
    if (!secondary) power *= impact(type, caster);
    const k = this.key(prop), l = this.look(prop);
    let st = this.state.get(k);
    if (st?.broken || st && repeated(st, o, this.time)) return false;
    if (!this.allowed(prop)) return false;
    if (prop.disperses && !(power > 0)) return false;
    if (!st) this.state.set(k, st = { prop, wear: 0, at: 0, heat: 0 });
    st.at = this.time; st.wear += power; st.by = o;
    const mid = this.middle(prop, from.x / T - 0.5, from.z / T - 0.5);
    if (prop.disperses) this.smash(st, mid, from);
    else if (st.wear < toughness(l.material, prop.cols.length * Math.max(...prop.cols.map(o => o.length)), prop.tall)) {
      this.pieces(prop, mid, from, CHIPS, 0.6);
      this.sound(l.material, mid, false);
    } else this.smash(st, mid, from, !!st.alight, power, o, splinters && power >= RIP && !o);
    return true;
  }

  // ---- it breaks ----------------------------------------------------------------------------------
  smash(st, mid, from, burnt = false, power = 1, o = null, splinters = false) {
    const { prop } = st, l = this.look(prop), source = st.alight;
    st.alight = null;
    st.broken = true; st.burnt = burnt; st.brokeAt = this.time;
    this.hide(prop);
    if (prop.disperses) {
      this.pieces(prop, mid, from, 0, 0);
      return;
    }
    // Large waves throw chips directly instead of building a rigid body only to crumble it.
    if (splinters) {
      this.pieces(prop, mid, from, 7, 2.1, burnt, false, true);
      this.vacate(prop);
      this.over(prop, from, burnt, true);
      return;
    }
    // (a blade goes through it: two parts, and the wound is where it passed)
    if (o && this.sever(st, mid, from, burnt, l, o)) {
      this.over(prop, from, burnt);
      this.sound(l.material, mid, true);
      return;
    }
    if (prop.tall && l.material !== 'other') this.fell(st, mid, from, burnt, source);
    // (what does not go over whole goes to pieces of itself)
    let torn = !!st.log;
    if (!torn) {
      const body = this.body(prop, l, mid, burnt);
      if (body) { torn = this.parts(body.mesh, l, Math.min(14, 6 + Math.round(l.drawn / 200)), { from, force: burnt ? 0.5 : Math.min(1.5, 0.8 + 0.12 * power), above: power < RIP && !prop.hung && !this.open(prop) ? mid.y + Math.min(0.25, l.high * 0.2) : -Infinity }); this.debris.removeStump(body.mesh); }
    }
    this.pieces(prop, mid, from, torn ? 14 : BLOCKS, burnt ? 0.45 : 1, burnt);
    // (where one could walk before, nothing stands in the way; and the hardest blows leave nothing standing)
    if (power < RIP && !prop.hung && !this.open(prop) && (st.stump = this.stump(prop, mid, burnt))) {
      const g = st.stump.geometry;
      g.boundingBox || g.computeBoundingBox();
      st.stump.userData.high = Math.max(0.15, g.boundingBox.max.y * st.stump.scale.y + st.stump.position.y - prop.base * T);
    }
    if (!st.stump) this.vacate(prop);
    this.over(prop, from, burnt);
    this.sound(l.material, mid, true);
    this.combat.spawnGlow?.(mid.clone().setY(mid.y + 0.4), { color: burnt ? 0x302824 : 0xa89c88, size: 0.8 * Math.max(1, prop.w), life: 0.5, grow: 2, normal: true, grav: 0, opacity: 0.4 });
  }
  // what stood on it comes down with it
  over(prop, from, burnt, splinters = false) {
    // The terrace carries the objects above it. A rail only runs along
    // the edge, even when the tree on the terrace has the same tile.
    if (prop.edgeRail) return;
    for (const [x, y] of prop.feet) for (const o of this.byCell.get(`${x},${y}`) || []) {
      if (o === prop || !(o.base > prop.base + 0.2) || this.state.get(this.key(o))?.broken || !this.allowed(o)) continue;
      const k = this.key(o), other = this.state.get(k) || { prop: o, wear: 0, at: this.time, heat: 0 };
      this.state.set(k, other);
      this.smash(other, this.middle(o), from, burnt, 1, null, splinters && (o.hung || this.open(o)));
    }
  }
  // all of it as one body that can be moved, turned as it was seen: { mesh, turn, thick } or null
  body(prop, l, mid, burnt) {
    const tree = prop.tree;
    if (prop.model) {
      const m = prop.model, mesh = this.pieceView.addStump(m.model.wood.clone(), mid.clone().setY(m.foot), m.mats[`p-${m.model.skin}`]);
      mesh.rotation.y = m.turn; mesh.scale.setScalar(m.size); mesh.castShadow = true; mesh.userData.boards = m.model.skin === 'wood'; mesh.userData.kin = m.model.wood;
      return { mesh, thick: m.model.thick, turn: mesh.quaternion.clone() };
    }
    const { px, w, h } = coarse(l.px, l.w, l.h);
    if (burnt) for (let i = 0; i < px.length; i += 4) { px[i] *= 0.3; px[i + 1] *= 0.26; px[i + 2] *= 0.25; }
    const low = prop.kind === 'low', full = G.settings.solidArt !== false && !low;
    const g = tree ? tree.model.wood || tree.model.leaves : full ? paintedBody({ px, w, h }, 24) : voxelGeometryOf(px, w, h, low ? Math.max(1, Math.round(l.high / PX / 2)) : THICK);
    if (!g) return null;
    if (low) g.rotateX(-Math.PI / 2).translate(0, l.high / PX / 4, 0);
    else if (!full && !tree) g.translate(0, h / 2, 0);
    if (!tree) g.scale(PX * 2, PX * 2, PX * 2);
    const eye = prop.turns ? G.player.headWorld(new THREE.Vector3()) : null, face = eye ? Math.atan2(eye.x - mid.x, eye.z - mid.z) : 0;
    // (a grown tree goes as it stood, leaves and all; burnt, there are none left on it)
    const { model, mats } = tree || {}, leafy = tree && !burnt && model.wood && model.leaves;
    const mesh = tree ? this.pieceView.addStump(g.clone(), mid, burnt ? mats.char : model.wood ? mats.wood : mats.leaves, leafy ? [[model.leaves, ['fir', 'palm'].includes(model.kind) ? mats.needles : mats.leaves]] : []) : this.pieceView.addStump(g, mid);
    if (tree) mesh.scale.setScalar(tree.size);
    mesh.castShadow = true; mesh.userData.boards = !!prop.block && !!SURFACES[l.surface || l.material]?.grain;
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), tree ? tree.turn : face);
    mesh.quaternion.copy(turn);
    return { mesh, turn, thick: tree ? model.thick * 2 : THICK * PX };
  }
  // ---- cut in two -----------------------------------------------------------------------------------
  // a drawn body (mesh, and its leaves) parted by a plane (p, n in the world): [upper, lower] as { g, more: [[geometry, material]] },
  // null for a side with nothing in it
  part(mesh, p, n, l, blank = null) {
    const inv = mesh.quaternion.clone().invert(), k = mesh.scale.x || 1, q = p.clone().sub(mesh.position).applyQuaternion(inv).divideScalar(k), way = n.clone().applyQuaternion(inv);
    const heart = new THREE.Color(), [r, g, b] = l?.px ? this.tint(l) : [120, 100, 80], wood = !l || ['wood', 'plant'].includes(l.material);
    heart.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
    if (wood) heart.lerp(new THREE.Color(0.62, 0.42, 0.22), 0.7); else heart.multiplyScalar(1.1);
    const main = halve(mesh.geometry, q, way, heart, blank), more = mesh.children.filter(c => c.geometry).map(c => [halve(c.geometry, q, way), c.material]);
    return [0, 1].map(i => (main[i] ? { g: main[i], more: more.filter(([h]) => h[i]).map(([h, m]) => [h[i], m]) } : (more.forEach(([h]) => h[i]?.dispose()), null)));
  }
  // one of the two as a loose body that falls
  bit({ g, more }, mesh, l, v, w, had = null, home = null) {
    home ||= this.chunks ||= new Chunks(this.combat.root, { solids: this.combat.solids, most: 80, broke: (c, hard) => this.crumbs(c, hard) });
    const f = centred(g), k = mesh.scale.x || 1, p = f.centre.clone().multiplyScalar(k).applyQuaternion(mesh.quaternion).add(mesh.position);
    const c = home.add(f, p, { v, w, turn: mesh.quaternion, scale: k, own: had?.own || null, rgb: had?.rgb || (l?.px ? this.tint(l) : undefined), kind: had?.kind || (l?.material === 'wood' || l?.material === 'plant' ? 'splinter' : 'rock'), tough: Math.max(13, had?.tough || 0), lean: 0.05, ...(had ? { sunk: had.sunk } : {}),
      material: mesh.material === this.debris?.stumpMaterial ? undefined : mesh.material });
    if (had?.building) c.building = had.building;
    for (const [h, m] of more) { h.translate(-f.centre.x, -f.centre.y, -f.centre.z); const leaf = new THREE.Mesh(h, m); leaf.castShadow = true; c.mesh.add(leaf); }
    return c;
  }
  // a whole thing met by a blade. False: it cannot be cut so (it breaks as ever)
  sever(st, mid, from, burnt, l, o) {
    const { prop } = st, c = this.cylinders(prop, mid.x / T - 0.5, mid.z / T - 0.5)[0], body = this.body(prop, l, mid, burnt);
    if (!body) return false;
    const thick = prop.tree ? body.thick * 0.5 * (prop.tree.size || 1) : 0, at = meets(o, { ...c, x: mid.x, z: mid.z, r: prop.tree ? Math.max(0.12, thick) : c.r }, { thin: prop.tree ? Math.max(0.35, prop.w * T * 0.4) : c.r }) || meets(o, { ...c, x: mid.x, z: mid.z, r: prop.tree ? 0.12 : c.r }, { sure: true });
    if (at.steep && prop.model?.look?.fixed) {
      // Reproject onto the real stroke instead of clamping to the radius
      // of a single foot when cutting a wide hull off centre.
      at.p.set(mid.x, mid.y + l.high / 2, mid.z);
      at.p.addScaledVector(at.n, -((at.p.x - o.x) * at.n.x + (at.p.y - o.y) * at.n.y + (at.p.z - o.z) * at.n.z));
    }
    const done = this.cleft(st, body.mesh, at, from, l, { thick: body.thick, burnt, tall: prop.tall && l.high > 2.2, bough: !this.chaos && !!prop.tree && at.steep && Math.abs(at.off) > thick * 1.1, turn: body.turn, stays: !this.chaos && !prop.hung && !this.open(prop) });
    if (!done) { this.debris.removeStump(body.mesh); return false; }
    this.spray(at.p, at.n, l, prop.tall ? 14 : 9, burnt);
    if (!st.stump) this.vacate(prop);
    return true;
  }
  // mesh parted at a plane: what is under the cut stays, what is over it slides off the way the cut slopes, and a cut from top to
  // bottom leaves two halves that fall apart. bough: only what is beside the trunk comes off
  cleft(st, mesh, at, from, l, { thick, burnt, tall, bough = false, turn, stays }) {
    const { p, n, steep } = at, parts = this.part(mesh, p, n, l);
    if (!parts[0] || !parts[1]) { for (const o of parts) if (o) { o.g.dispose(); for (const [g] of o.more) g.dispose(); } return false; }
    const R = () => Math.random() - 0.5, away = v3.set(p.x - from.x, 0, p.z - from.z).normalize().clone(), slope = new THREE.Vector3(n.x, 0, n.z), keep = part => {
      const s = this.pieceView.addStump(part.g, mesh.position, mesh.material, part.more, true);
      s.quaternion.copy(mesh.quaternion); s.scale.copy(mesh.scale); s.castShadow = s.receiveShadow = true; s.userData.boards = mesh.userData.boards;
      s.geometry.computeBoundingBox(); s.userData.high = Math.max(0.15, s.geometry.boundingBox.max.y * s.scale.y + s.position.y - st.prop.base * T);
      st.stump = s;
    };
    const thrown = (part, side) => {
      const out = steep ? slope.clone().normalize().multiplyScalar(side * 1.5).addScaledVector(away, 0.4) : slope.clone().multiplyScalar(2.6).addScaledVector(away, 1.1), k = steep ? 1.6 : 1.2;
      out.y = steep ? 0.6 : 0.9;
      this.bit(part, mesh, l, out, new THREE.Vector3(out.z * k + R(), R() * 1.4, -out.x * k + R()));
    };
    const topple = (part, foot, way, long, key) => {
      const local = foot.clone().sub(mesh.position).applyQuaternion(mesh.quaternion.clone().invert()).divideScalar(mesh.scale.x || 1), m = this.pieceView.addStump(part.g, foot, mesh.material, part.more, true);
      for (const g of [part.g, ...part.more.map(o => o[0])]) g.translate(-local.x, -local.y, -local.z);
      m.scale.copy(mesh.scale); m.castShadow = true; m.name = 'log'; m.userData.boards = mesh.userData.boards;
      const log = st[key] = { st, mesh: m, x: foot.x, y: foot.y, z: foot.z, dx: way.x, dz: way.z, long, thick, a: 0.03, w: burnt ? 0.2 : 0.55, down: false, at: this.time, burnt, source: st.alight, l, turn: turn.clone(), axis: new THREE.Vector3(way.z, 0, -way.x), cut: Math.max(0, foot.y - st.prop.base * T) };
      this.logs.push(log); this.pose(log);
      if (this.logs.length > MAX_LOGS) this.crumble(this.logs[0]);
    };
    if (st.stump === mesh) st.stump = null;
    const base = st.prop.base * T, high = l.high - (p.y - base);
    if (bough) { const beside = at.off > 0 ? 1 : 0; keep(parts[1 - beside]); thrown(parts[beside], beside ? -1 : 1); }
    else if (steep) {
      const foot = mesh.position.clone(), way = slope.clone().normalize();
      if (tall) { topple(parts[0], foot, way, l.high, 'log'); topple(parts[1], foot, way.clone().negate(), l.high, 'twin'); } else { thrown(parts[0], 1); thrown(parts[1], -1); }
    } else {
      if (tall && high > 1.4) topple(parts[0], p, slope.multiplyScalar(1.6).add(away).normalize(), high, 'log'); else thrown(parts[0], 1);
      if (stays) keep(parts[1]); else thrown(parts[1], -0.4);
    }
    this.debris.removeStump(mesh);
    return true;
  }
  // splinters and dust out of the cut
  spray(p, n, l, many, burnt = false) {
    // (a tree's own picture is mostly leaves; what flies from its trunk is wood)
    const [r, g, b] = l.tree ? [128, 92, 58] : this.tint(l), col = new THREE.Color(), wood = ['wood', 'plant'].includes(l.material), R = () => Math.random() - 0.5;
    for (let i = 0; i < many; i++) {
      const d = (burnt ? 0.3 : 1) * (0.8 + 0.5 * Math.random()), at = new THREE.Vector3(p.x + R() * 0.4, p.y + R() * 0.3, p.z + R() * 0.4);
      this.pieceView.throwBlock(at, new THREE.Vector3(R() * 4 + n.x * 1.5, 1 + 2 * Math.random(), R() * 4 + n.z * 1.5), 0.05 + 0.12 * Math.random(), col.setRGB(Math.min(1, r / 255 * d + (wood ? 0.15 : 0)), Math.min(1, g / 255 * d + (wood ? 0.08 : 0)), b / 255 * d, THREE.SRGBColorSpace), 6, wood ? 'splinter' : 'rock');
    }
    this.combat.spawnGlow?.(p.clone(), { color: burnt ? 0x302824 : 0xb8a88c, size: 0.6, life: 0.4, grow: 2, normal: true, grav: 0, opacity: 0.32 });
  }
  // what still stands of something cut again: lower down, or in halves. False: too low for that
  trim(st, o, from) {
    const s = st.stump, mid = this.middle(st.prop, from.x / T - 0.5, from.z / T - 0.5), high = s.userData.high, l = this.look(st.prop), tree = st.prop.tree;
    if (high < 0.55) return false;
    const thick = tree ? tree.model.thick * (tree.size || 1) : 0.4, box = { x: mid.x, z: mid.z, r: Math.max(0.12, thick), y: mid.y, h: high }, at = meets(o, box, { thin: tree ? Math.max(0.35, st.prop.w * T * 0.4) : 0.6 }) || meets(o, box, { sure: true });
    if (!at.steep && at.p.y - mid.y < 0.22) return false;
    if (!this.cleft(st, s, at, from, l, { thick: tree ? tree.model.thick * 2 : THICK * PX, burnt: st.burnt, tall: st.prop.tall && high > 2.2, bough: !!tree && at.steep && Math.abs(at.off) > thick * 1.1, turn: s.quaternion.clone(), stays: true })) return false;
    this.spray(at.p, at.n, l, 10, st.burnt); this.sound(l.material, mid, true);
    if (!st.stump) this.vacate(st.prop);
    return true;
  }
  // a trunk that lies there: in two
  chop(log, at, o) {
    const g = log.mesh.geometry; g.boundingBox || g.computeBoundingBox();
    const k = log.mesh.scale.x || 1, half = g.boundingBox.getSize(new THREE.Vector3()).multiplyScalar(k / 2), mid = g.boundingBox.getCenter(new THREE.Vector3()).multiplyScalar(k).applyQuaternion(log.mesh.quaternion).add(log.mesh.position);
    const m = parting(o, { p: mid, q: log.mesh.quaternion, half: half.toArray() }, at), parts = this.part(log.mesh, m.p, m.n, log.l);
    if (!parts[0] || !parts[1]) { for (const p of parts) if (p) { p.g.dispose(); for (const [g] of p.more) g.dispose(); } return false; }
    parts.forEach((p, i) => { const k = i ? -1 : 1; this.bit(p, log.mesh, log.l, new THREE.Vector3(m.n.x * k, 1.2, m.n.z * k), new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)); });
    this.spray(m.p, m.n, log.l, 12, log.burnt); this.sound(log.l.material, m.p, true);
    log.gone = true; this.debris?.removeStump(log.mesh); this.unlog(log);
    return true;
  }
  // a part that lies about: in two again, as often as one likes, till it is only bits. at: where it was struck, if that is known.
  // False: the blade does not go through it
  slice(c, o, home = this.chunks, at = null) {
    if (o.stroke && c.building?.stroke === o.stroke) return false;
    if (o.drawing && (c.own?.drawing === o.drawing || c.building?.drawing === o.drawing)) return false;
    const m = parting(o, c, at), last = c.last;
    // (the same stroke, looked at a little further on)
    if (!m || last && this.time - last.at < 0.3 && Math.abs(last.n.dot(m.n)) > 0.98 && !at) return false;
    if (Math.max(...c.half) < LEAST) { home.shatter(c, 0.6); return true; }
    const material = c.own?.flesh ? 'flesh' : c.kind === 'splinter' ? 'wood' : 'stone';
    const l = { material, tint: c.rgb, px: true }, parts = this.part(c.mesh, m.p, m.n, l, c.own?.blank ?? c.building?.blank), R = () => Math.random() - 0.5;
    if (!parts[0] || !parts[1]) { for (const p of parts) if (p) { p.g.dispose(); for (const [g] of p.more) g.dispose(); } home.shatter(c, 0.6); return true; }
    // (they jump apart, the small ones further)
    const push = Math.min(2, 0.9 + 0.35 / c.r);
    parts.forEach((p, i) => {
      const k = i ? -push : push, half = this.bit(p, c.mesh, l, new THREE.Vector3(m.n.x * k + c.v.x * 0.5, 1 + 0.5 * push + m.n.y * k * 0.5, m.n.z * k + c.v.z * 0.5), new THREE.Vector3(R(), R(), R()).multiplyScalar(3).add(v3.set(m.n.z * k, 0, -m.n.x * k)), c, home);
      half.last = { n: m.n, at: this.time };
    });
    if (c.own?.flesh) {
      this.fragmentDrops(c, m.p, 0.6);
      home.remove(c);
      return true;
    }
    this.spray(m.p, m.n, l, 5); home.remove(c);
    if (this.time - (this.slicedAt ?? -9) > 0.1) { this.slicedAt = this.time; this.sound(l.material, m.p, false); }
    return true;
  }
  unlog(log) { const { st } = log; if (st.log === log) st.log = null; if (st.twin === log) st.twin = null; this.logs = this.logs.filter(l => l !== log); }
  // it goes over, away from the blow: its own drawing, thick, turned as it was seen
  fell(st, mid, from, burnt, source) {
    const { prop } = st, l = this.look(prop), body = this.body(prop, l, mid, burnt);
    if (!body) return;
    const way = new THREE.Vector3(mid.x - from.x, 0, mid.z - from.z);
    if (way.lengthSq() < 1e-3) { const a = Math.random() * 6.283; way.set(Math.cos(a), 0, Math.sin(a)); }
    way.normalize();
    const { mesh, thick, turn } = body;
    mesh.name = 'log';
    st.log = { st, mesh, x: mid.x, y: mid.y, z: mid.z, dx: way.x, dz: way.z, long: l.high, thick, a: 0.02, w: burnt ? 0.1 : 0.45, down: false, at: this.time, burnt, source, l,
      turn, axis: new THREE.Vector3(way.z, 0, -way.x) };
    this.logs.push(st.log);
    this.pose(st.log);
    if (this.logs.length > (this.mostLogs || MAX_LOGS)) this.crumble(this.logs[0]);
  }
  pose(log) {
    log.mesh.quaternion.setFromAxisAngle(log.axis, log.a).multiply(log.turn);
    // (flat, it lies on its side, not half in the ground)
    log.mesh.position.set(log.x, log.y + log.thick * 0.5 * Math.sin(log.a), log.z);
  }
  // a point of it, s m from its foot
  along(log, s) { return new THREE.Vector3(log.x + log.dx * Math.sin(log.a) * s, log.y + Math.cos(log.a) * s, log.z + log.dz * Math.sin(log.a) * s); }
  // down: leaves and splinters off it, dust, and what stands where it comes down has a blow of it
  landed(log) {
    const { l, st } = log, crown = this.along(log, log.long * 0.7), wide = Math.max(0.6, st.prop.w * T * 0.45);
    this.scatter(log, log.burnt ? 24 : 34, 1);
    for (let i = 1; i <= 4; i++) {
      const p = this.along(log, log.long * i / 4);
      this.combat.spawnGlow?.(p.clone().setY(p.y + 0.2), { color: 0x9a8f7c, size: wide, life: 0.9, grow: 2.2, normal: true, grav: -0.3, opacity: 0.32, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2) });
    }
    G.scenery?.gust(crown, 3.5);
    this.sound(l.material, crown, true);
    G.audio?.playSe(G.seAt('Earth3', 70, 85), crown);
    const head = G.player.headWorld(new THREE.Vector3());
    if (Math.hypot(head.x - crown.x, head.z - crown.z) < 7) G.screen?.hitShake?.(new THREE.Vector3(head.x - crown.x, 0, head.z - crown.z), 0.45, 0.3);
    this.blast({ x: crown.x, y: crown.y, z: crown.z }, wide, 1);
    if (this.chaos) for (let s = 0.3; s <= log.long; s += 0.65) this.chaos.crush(this.along(log, s), Math.max(0.45, log.thick));
    if (log.source && this.combat.groundMagic?.on) {
      const pass = (log.source.pass || 0) + 1;
      for (const s of [0.35, 0.8]) { const p = this.along(log, log.long * s); this.combat.groundMagic.strike(log.source.obj, p, 0.8, { ...log.source, pass }); }
    }
    // (stone does not lie there whole)
    if (l.material === 'stone') this.crumble(log);
  }
  // pieces of its drawing thrown off where it is now
  scatter(log, most, force) {
    const { l } = log, blocks = blocksOf(l.px, l.w, l.h, 4), v = new THREE.Vector3(), c = new THREE.Color(), dark = log.burnt ? 0.3 : 1, side = new THREE.Vector3(1, 0, 0).applyQuaternion(log.turn);
    for (let i = 0; i < Math.min(most, blocks.length); i++) {
      const b = blocks[Math.floor(Math.random() * blocks.length)], p = this.along(log, Math.max(0, (l.h - b.v) * PX * l.up - (log.cut || 0))).addScaledVector(side, (b.u - l.w / 2) * PX * l.up);
      p.y += 0.15 + 0.2 * Math.random();
      v.set((Math.random() - 0.5) * 4 * force, (1 + 2.4 * Math.random()) * force, (Math.random() - 0.5) * 4 * force);
      this.pieceView.throwBlock(p, v, 4 * PX * (0.5 + 0.6 * Math.random()), c.setRGB(b.r / 255 * dark, b.g / 255 * dark, b.b / 255 * dark, THREE.SRGBColorSpace));
    }
  }
  // it falls to pieces
  crumble(log) {
    if (log.gone) return;
    log.gone = true;
    this.scatter(log, this.parts(log.mesh, log.l, Math.min(12, Math.round(4 + log.long * 1.4)), { force: 0.8 }) ? 18 : 60, 0.9);
    this.debris?.removeStump(log.mesh);
    this.unlog(log);
  }
  // A falling section hits the props at the actual contact once. Its
  // kinetic energy has already been paid for by the originating action.
  landOn(at, r, speed, bulk) {
    if (!this.chaos || !(bulk > 0) || !G.sandbox?.active) return;
    const power = Math.min(7, bulk * speed * speed / 60);
    for (const { prop } of this.within(at, r)) {
      if (prop.hung || !prop.feet.every(([x, y]) => !this.chaos.anchored(x, y))) continue;
      const base = prop.base * T;
      if (at.y < base - 0.25 || at.y > base + this.look(prop).high + 0.25) continue;
      this.strike(prop, power, new THREE.Vector3(at.x, at.y, at.z), null, 0, undefined, true, true);
    }
  }
  crush(at, r) {
    for (const log of [...this.logs]) {
      if (this.time - log.at < 0.8) continue;
      const near = [0.15, 0.5, 0.85].some(k => { const p = this.along(log, log.long * k); return Math.hypot(p.x - at.x, p.z - at.z) < r + 0.5; });
      if (near) this.crumble(log);
    }
  }
  get pieceView() { return this.debris ||= this.makeDebris(this.combat.root); }
  // foot: only what is left low down of it, in the colours of its lower part
  pieces(prop, mid, from, most, force, burnt = false, foot = false, shattered = false) {
    // Direct cuts and area sweeps disperse the cloud without rigid shards.
    if (prop.disperses) {
      this.combat.spawnGlow?.(mid, { color: 0xd9edfa, life: 0.43, size: 2.7, grow: 2.2,
        normal: true, opacity: 0.34, grav: 0 });
      return;
    }
    const l = this.look(prop), low = prop.kind === 'low', n = l.drawn > 2500 ? 5 : l.drawn > 700 ? 4 : 3;
    let blocks = (l.chipPalette ||= blocksOf(l.px, l.w, l.h, n)).slice();
    if (foot && !low) { const b = blocks.filter(o => o.v > l.h * 0.62); if (b.length) blocks = [...b, ...b, ...b]; }
    for (let i = 0; i < most && i < blocks.length; i++) {
      const j = i + Math.floor(Math.random() * (blocks.length - i));
      [blocks[i], blocks[j]] = [blocks[j], blocks[i]];
    }
    blocks = blocks.slice(0, most);
    const away = new THREE.Vector3(mid.x - from.x, 0, mid.z - from.z);
    if (away.lengthSq() < 1e-4) away.set(0, 0, 1);
    away.normalize();
    // (one that turns to the viewer is broken as it is seen; the others face south)
    const eye = prop.turns ? G.player.headWorld(new THREE.Vector3()) : null;
    const side = eye ? new THREE.Vector3(mid.z - eye.z, 0, eye.x - mid.x).normalize().negate() : new THREE.Vector3(1, 0, 0);
    const at = new THREE.Vector3(), vel = new THREE.Vector3(), color = new THREE.Color(), dark = burnt ? 0.3 : 1;
    for (const b of blocks) {
      const u = (b.u - l.w / 2) * PX;
      if (low) at.set(mid.x + u, mid.y + l.high, mid.z + (b.v - l.h / 2) * PX);
      else at.copy(mid).addScaledVector(side, u).add(vel.set((Math.random() - 0.5) * 0.4, (l.h - b.v) * PX * l.up, (Math.random() - 0.5) * 0.4));
      if (foot) at.y = mid.y + 0.05 + 0.4 * Math.random();
      const push = (0.6 + 1.8 * Math.random()) * force;
      vel.copy(away).multiplyScalar(push).add(new THREE.Vector3((Math.random() - 0.5) * 2.2 * force, (1 + 2.4 * Math.random()) * force, (Math.random() - 0.5) * 2.2 * force));
      color.setRGB(b.r / 255 * dark, b.g / 255 * dark, b.b / 255 * dark, THREE.SRGBColorSpace);
      // (wood goes to boards and splinters, a jar to shards)
      const kind = SURFACES[l.surface || l.material]?.kind || 'rock';
      if (kind === 'metal' && b === blocks[0]) {
        this.pieceView.motes?.(at, vel, 0.034, new THREE.Color(0xffb53b), 'spark', 10);
        this.combat.spawnGlow?.(at.clone(), { color: 0xffbd66, size: 0.12, life: 0.18, grav: 7, vel: vel.clone().multiplyScalar(1.6) });
      }
      const size = n * PX * (0.6 + 0.4 * Math.random()) * (kind === 'rock' ? 1 : 1.1 + Math.random());
      this.pieceView.throwBlock(at, vel, shattered && b !== blocks[0] ? size * 0.28 : size, color, 6, kind);
    }
  }
  stump(prop, mid, burnt) {
    const l = this.look(prop), low = prop.kind === 'low', seed = prop.feet[0][0] * 7 + prop.feet[0][1];
    if (prop.tree?.model.kind === 'bush') return null;
    if (prop.tree) { const s = this.pieceView.addStump(stumpOf(prop.tree.model, { seed, burnt }), mid, prop.tree.mats.wood); s.receiveShadow = true; s.scale.setScalar(prop.tree.size); return s; }
    if (prop.model) {
      const m = prop.model, s = this.pieceView.addStump(wreckOf(m.model, m.look, { seed, burnt }), mid.clone().setY(m.foot), m.mats[`p-${m.model.skin}`]);
      s.receiveShadow = true; s.castShadow = true; s.rotation.y = m.turn; s.scale.setScalar(m.size);
      return s;
    }
    const px = stumpPixels(l.px, l.w, l.h, { lying: low, seed, dark: burnt });
    const g = voxelGeometryOf(px, l.w, l.h, low ? 2 : 10);
    if (!g) return null;
    if (low) g.rotateX(-Math.PI / 2).translate(0, 1.2, 0).scale(1, 1, prop.d * TS / l.h);
    else g.translate(0, l.h / 2, 0);
    g.scale(PX, PX, PX);
    return this.pieceView.addStump(g, mid);
  }
  sound(material, at, broken) {
    const se = broken ? { wood: ['Crash', 75, 95], stone: ['Earth3', 70, 120], plant: ['Crash', 55, 125], other: ['Break', 75, 100] }[material]
      : { wood: ['Knock', 70, 90], stone: ['Hammer', 55, 120], plant: ['Knock', 50, 120], other: ['Knock', 60, 130] }[material];
    G.audio?.playSe(G.seAt(...se), at);
  }

  // fire on the ground (ground-magic.js) beside what burns
  burn() {
    const field = this.combat.groundMagic?.field;
    this.flames(field);
    if (!field?.fires()) { for (const st of this.state.values()) st.heat = 0; return; }
    const heated = new Set();
    for (const c of field.cells.values()) if (c.kind === 'fire') {
      for (const [dx, dy] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
       for (const prop of this.byCell.get(`${G.map.wrapX(c.x + dx)},${G.map.wrapY(c.y + dy)}`) || []) {
        if (prop?.tall && !heated.has(prop) && Math.abs(prop.base - (c.h ?? prop.base)) <= 0.6 && this.kindle(prop, c.source)) heated.add(prop);
        const left = prop && !heated.has(prop) && this.state.get(this.key(prop));
        if (left?.stump && ['wood', 'plant'].includes(this.look(prop).material)) {
          heated.add(prop);
          if ((left.heat = (left.heat || 0) + BURN_STEP) > BURN_THROUGH * 2) this.ruin(left, this.middle(prop), true);
          continue;
        }
        if (!prop || prop.tall || heated.has(prop) || Math.abs(prop.base - (c.h ?? prop.base)) > 0.6 || !['wood', 'plant'].includes(this.look(prop).material)) continue;
        heated.add(prop);
        const k = this.key(prop);
        let st = this.state.get(k);
        if (st?.broken || !this.allowed(prop)) continue;
        if (!st) this.state.set(k, st = { prop, wear: 0, at: -99, heat: 0 });
        st.heat += BURN_STEP;
        if (st.heat < BURN_THROUGH) continue;
        const mid = this.middle(prop);
        this.smash(st, mid, mid.clone(), true);
       }
      }
    }
    for (const st of this.state.values()) if (!heated.has(st.prop)) st.heat = 0;
  }
  // the trees that have caught: flames up them, till they give way
  flames(field) {
    this.fires = [...this.state.values()].filter(st => st.alight).map(st => st.fire);
    for (const st of [...this.state.values()]) {
      if (!st.alight) continue;
      const { prop } = st, mid = this.middle(prop), l = this.look(prop);
      if (!field || prop.feet.some(([x, y]) => ['ice', 'wet'].includes(field.kindAt?.(x, y))) || field.env?.raining?.() && st.fire.t > 1.5) { st.alight = null; continue; }
      st.fire.t += BURN_STEP;
      const up = Math.min(1, st.fire.t / 1.6), n = 2;
      for (let i = 0; i < n; i++) {
        const y = l.high * (0.12 + 0.85 * up * Math.random()), off = prop.w * T * 0.36 * (y > l.high * 0.4 ? 1 : 0.35);
        this.combat.spawnGlow?.(new THREE.Vector3(mid.x + (Math.random() - 0.5) * 2 * off, mid.y + y, mid.z + (Math.random() - 0.5) * 0.7),
          { color: [0xff7a1c, 0xffa83a, 0xff5210][i % 3], size: 0.75 + 0.7 * Math.random(), life: 0.55, grow: 0.5, grav: -2.4, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.5, 0) });
      }
      if (Math.random() < 0.5) this.combat.spawnGlow?.(new THREE.Vector3(mid.x, mid.y + l.high, mid.z), { color: 0x2c2622, size: 1.3, life: 1.6, grow: 2, normal: true, grav: -1.2, opacity: 0.4, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2, 0) });
      if (st.fire.t < BURN_TALL) continue;
      const a = Math.random() * 6.283;
      this.smash(st, mid, new THREE.Vector3(mid.x + Math.cos(a), mid.y, mid.z + Math.sin(a)), true);
    }
  }
  // cut off above the ground, its foot slides off the stump and drops
  slip(log, dt) {
    if (log.a < 0.22) return;
    const floor = this.floorAt(log.x, log.z), k = 0.9 * dt;
    log.fall = (log.fall || 0) + WEIGHT * dt; log.x += log.dx * k; log.z += log.dz * k;
    log.y = Math.max(floor, log.y - log.fall * dt);
    if (log.y <= floor) { if (log.down) this.pose(log); log.cut = 0; } else if (log.down) this.pose(log);
  }
  update(dt, paused) {
    if (!this.on) { this.blood?.clear(); if (this.state.size || this.debris) { if (G.terrain?.set && magicOn('breakables')) { if (this.debris) this.debris.root.visible = false; } else this.clear(); } return; }
    this.sync();
    if (this.debris) this.debris.root.visible = true;
    if (paused) return;
    this.time += dt;
    // Do not rebuild a prop around somebody. Retry only the original
    // broken instance, without undoing a later hit on a replacement.
    for (const st of this.waitingRestore) {
      const k = this.key(st.prop);
      if (this.state.get(k) === st) {
        if (this.held(st.prop)) continue;
        this.show(st.prop); this.drop(st); this.ways.close(st.prop.feet);
        this.state.delete(k);
      }
      this.waitingRestore.delete(st);
    }
    this.works.go(3);
    if (this.works.idle && this.thoughts?.length !== 0) this.ponder();
    if ((this.burnAt += dt) >= BURN_STEP) { this.burnAt = 0; this.burn(); }
    for (const log of [...this.logs]) {
      if (log.cut > 0) this.slip(log, dt);
      if (log.down) continue;
      const rest = lean(log, dt, (x, z) => Math.max(this.floorAt(x, z), this.wallAt(x, z)));
      this.pose(log);
      if (rest) this.landed(log);
    }
    if (this.blood?.mesh.count || this.blood?.trails.size || this.blood?.mist?.mesh.visible) this.blood.update(dt, (x, z) => this.floorAt(x, z), (x, z, y) => this.wallAt(x, z, y));
    if (this.adrift.length) this.fly(Math.min(dt, 0.05));
    if (this.ways.waiting.length) this.ways.update();
    if (this.chunks?.all.length) this.chunks.update(Math.min(dt, 0.05), (x, z) => this.floorAt(x, z), (x, z, y) => this.wallAt(x, z, y));
    if (!this.debris) return;
    this.debris.update(Math.min(dt, 0.05), (x, z) => this.floorAt(x, z), G.sandbox?.works?.rubbleWalls?.() ?? ((x, z, y) => this.wallAt(x, z, y)));
    if (G.map.loopX || G.map.loopY) for (const st of this.state.values()) if (st.stump) {
      st.stump.position.x = (G.map.nearX(st.prop.x, G.map.playerChar.fx) + 0.5) * T;
      st.stump.position.z = (G.map.nearY(st.prop.y, G.map.playerChar.fy) + 0.5) * T;
    }
  }
}
