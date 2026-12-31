import { terrainIndex } from '../world/destruction-cpu.js';
// Walls that give way (setting: breakWalls): enough strong blows, spells or explosions on one spot
// break a hole through the wall there, and one can walk, see and shoot through it. Only where the far side is a place one
// could walk to anyway at that moment (world/tunnels.js planBreach): a shortcut, never a way past the story. Cracks show on
// a wall that will give. One to where nobody may go yet breaks too, but stays choked with its own stones; out of any other only pieces are blown (world/bites.js). Whole again when the area is left; nothing of it is saved.
// The same blows on the ground blow craters in it (world/craters.js), to walk down into and out of again: never under a
// thing, an event, water, stairs or by a wall or a drop, so nothing is ever cut off by one.
// What kind of magic it was shows: each leaves its own scar on the ground (world/scars.js).
// Not in co-op (the others would still have the wall), and not on maps that go round.
import * as THREE from 'three';
import { FloorMarker } from './telegraph.js';
import { Glows } from '../world/glows.js';
import { VisualDebris } from '../world/visual-debris.js';
import { BitByBit, whole } from '../core/bit-by-bit.js';
import { G, magicOn } from '../core/globals.js';
import { Chaos, eventBarrier } from './chaos.js';
import { ruinGeometry } from '../world/ruins.js';
import { footprint, destructionOf, LIMITS, SUPPORT_DROP, workSlice } from '../game/destruction-library.js';
import { TS } from '../world/tiles.js';
import { worldFx } from '../world/worldfx.js';
import { clearEdgeCache } from '../world/collision.js';
import { crownGeometry, dropSkin, waterSkin } from '../world/splash.js';
import { Debris, POND, blocksOf, T, PX } from '../world/debris.js';
import { isVisible, isWater } from '../world/tiles.js';
import { GREAT, PIT, along, cellOf, dig, dip, earthGeometry, earthMaterial, earthTiles, impactGrid, isGreat, isLoose, planCrater, planSlab, planTrench, reachOf, sandOf, spanOf, stuffOf, underOf, widened } from '../world/craters.js';
import { EarthJobs } from '../world/earth-jobs.js';
import { astray, freed, freeing, patchAllowed, rememberLand, landOf, landing, showLand, FINE, LAND } from '../world/land.js';
import { bite, biteGeometry, planBite, setBites } from '../world/bites.js';
import { setStains, stain, stainable } from '../world/stains.js';
import { richSurface } from '../world/surface.js';
import { SCARS, pool, poolMesh, samples, scar, scarMaterial, scarSheet, scarOf, setMarks, stained, standing, standingMaterial } from '../world/scars.js';
import { boltOf, scorchAt } from '../world/bolt-marks.js';
import { WATER } from '../world/water.js';
import { shotStyle } from '../game/skilljudge.js';
import { Chunks, block, chunkMaterial, groundDrawn, plateBatch, sods } from '../world/chunks.js';
import { tornPicture } from '../world/masonry.js';
import { DIRS, HOLE, planBreach, canWalk, setHoles, tunnelGeometry, wallToughness } from '../world/tunnels.js';

const AGAIN = 0.3, FEWEST = 2;                        // s between two blows that count; the least power a wall feels
const cellKey = (x, y) => `${x},${y}`;
// what a skill or item does to the ground: 'fire', 'ice'... or null, a plain blast (a bite or blow only borrows water's look)
export function groundKind(obj) {
  if (!obj) return null;
  const kind = scarOf(shotStyle(obj));
  return destructionOf(obj).type === 1 && kind === 'water' ? null : kind;
}
// Only ground flooded by a previous crater takes both a water and a soil hit.
const floodedFloor = (env, at) => G.scenery?.water?.open?.length && env.floor(at.x, at.z) !== null;

function shapeDepth(plan, like, deep, level = null) {
  const huge = isGreat(plan);
  // (pressed level, by so much more than it is already: law-magic.js)
  if (huge && level !== null) { plan.level = true; plan.depth = Math.min(GREAT.deepest, 0.9 * Math.max(0, level) + deep); return; }
  if (like) plan.depth = huge ? plan.depth * (0.55 + 0.45 * Math.min(1, like.flat)) : Math.min(PIT.deepest, plan.depth * like.flat);
  if (huge && deep) plan.depth = Math.min(GREAT.deepest, Math.max(plan.depth, deep));
}

const earthOf = earthMaterial;
const CLEAR = 0.75, eyeAt = new THREE.Vector3();                                         // m about the eyes that loose pieces keep out of
const PLOT = 6;                                                                        // tiles of broken earth to a mesh, each way
const plot = (x, y) => `${Math.floor(x / PLOT)},${Math.floor(y / PLOT)}`;
const WORK = 4;                                                                        // ms of a frame for digging that is under way
// broken stone: the wall's own colours over the sandbox's raw stone picture
const rubbleStone = (ground = false) => {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: typeof document === 'undefined' ? null : tornPicture() });
  return worldFx(ground ? richSurface(material) : stainable(material, 'rubble'), 'map');
};

let cracks = null;
function crackTexture() {
  if (cracks) return cracks;
  const n = 128, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  let seed = 11;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  const run = (x, y, a, w, k) => {
    for (let i = 0; i < k; i++) {
      const nx = x + Math.cos(a) * 7, ny = y + Math.sin(a) * 7;
      g.lineWidth = w; g.strokeStyle = 'rgba(8,6,6,0.92)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (rand() - 0.5) * 1.1; w *= 0.84;
      if (rand() < 0.3 && k > 3) run(x, y, a + (rand() < 0.5 ? 0.9 : -0.9), w * 0.8, k - i - 2);
    }
  };
  for (let i = 0; i < 9; i++) run(n / 2, n / 2, i * 0.7 + rand() * 0.4, 5, 9);
  // (none in the middle: the hollow is there)
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(n / 2, n / 2, n * 0.24, 0, 6.2832); g.fill();
  cracks = new THREE.CanvasTexture(cv);
  return cracks;
}

export class Breach {
  jobs = new EarthJobs();
  surfaces = [];
  // Prefix identity matters: healing can remove an earlier crater without
  // changing the last one. Never use a cached floor for a different branch.
  remember(list, land) {
    if (!list.length || this.surfaces.at(-1)?.list === list) return;
    this.surfaces.push({ list, land });
    let tiles = 0;
    for (let i = this.surfaces.length - 1; i >= 0; i--) {
      tiles += this.surfaces[i].land.tiles.size;
      if (tiles > 24000 || this.surfaces.length - i > 20) {
        this.surfaces.splice(0, i + 1);
        break;
      }
    }
  }
  reuse(list) {
    for (let i = this.surfaces.length - 1; i >= 0; i--) {
      const row = this.surfaces[i];
      if (list.length === row.list.length && list.every((c, j) => c === row.list[j])) {
        rememberLand(list, row.land);
        return true;
      }
    }
    return false;
  }
  constructor(combat, { debris = parent => new Debris(parent), palette = null } = {}) {
    this.combat = combat; this.makeDebris = debris; this.palette = palette || ((x, y) => this.colours(x, y));
    this.worn = new Map(); this.holes = []; this.cells = new Map(); this.time = 0; this.since = 0; this.debris = null; this.group = null;
    this.craters = []; this.yieldedForHit = false; this.contacts = new Set(); this.earth = null; this.tiles = new Map(); this.dugAt = -9; this.tones = new Map(); this.bites = []; this.bowls = new Map(); this.faces = new Map();
    this.kind = null; this.blood = false; this.scars = []; this.sheets = new Map(); this.chunks = null; this.stains = []; this.works = new BitByBit();
  }
  get on() { return !!this.chaos?.on && !this.chaos.loop || magicOn('breakWalls') && !G.coop?.active && !!G.map?.grid && !G.terrain?.set && !G.map.loopX && !G.map.loopY; }
  startChaos() {
    if (this.chaos || !G.map?.grid) return;
    // A solo arrival can be delayed until the view is ready or the player reaches land.
    if (!G.view?.mesh || !G.map.playerChar || G.coop?.active || G.coop?.phantom || G.terrain?.set || G.swim?.swimming) {
      this.pendingChaos = G.map.grid;
      return;
    }
    this.pendingChaos = null;
    if ((G.map.loopX || G.map.loopY) && !G.view.loop?.copies?.length && !G.map.eventList.some(eventBarrier)) return;
    // Close any fallback routes before recording the safe return tile.
    if (this.holes.length) this.clear({ step: true });
    if (this.combat.breakables?.state?.size) this.combat.breakables.clear();
    this.chaos = new Chaos(this, rubbleStone(true));
    // Removing any wall reveals a new floor and the sides of its neighbours.
    // Compile both lighting variants before the first breach can hide the
    // original geometry, including on ordinary non-looping maps.
    if (G.shaders && G.three?.scene) {
      const floor = new THREE.Mesh(ruinGeometry([]), this.chaos.material);
      G.worldTone?.patch(floor.material);
      floor.castShadow = floor.receiveShadow = true;
      floor.userData.blastShadow = floor.userData.reflectBlast = true;
      G.shaders.ahead(floor, G.three.scene, G.three.camera);
      if (G.three.renderer?.isWebGPURenderer) {
        floor.receiveShadow = false;
        G.shaders.ahead(floor, G.three.scene, G.three.camera);
      }
      floor.geometry.dispose();
    }
  }

  // ---- what the rest of the game asks (gamemap.js, collision.js, main.js) ----------------------------------
  cell(x, y) { return this.chaos?.on ? this.chaos.cell(x, y) : this.cells.get(cellKey(x, y)) || null; }
  // from one cell to the next: true along a hole, false through its side, null where no hole has a say
  edge(x, y, x2, y2) {
    if (this.chaos) return this.chaos.edge(x, y, x2, y2);
    if (!this.cells.size) return null;
    const a = this.cell(x, y), b = this.cell(x2, y2);
    if (!a && !b) return null;
    const h = a || b, on = ([cx, cy]) => h.way.some(c => c[0] === cx && c[1] === cy);
    return (!a || !b || a === b) && on([x, y]) && on([x2, y2]);
  }
  floorAt(fx, fy) {
    const ground = this.contactLand || (this.craters.length ? landOf(this.craters) : null);
    const active = this.chaos?.on;
    const demolished = active && this.chaos.cell(Math.round(fx), Math.round(fy));
    if (demolished?.wall) return demolished.floor + (ground ? ground.at((fx + 0.5) * T, (fy + 0.5) * T) : 0);
    if (active) {
      const local = this.chaos.dentFloor(fx, fy);
      if (local !== null) return local;
      const water = G.scenery?.water;
      // Exposing an old lake floor changes its support height, never the
      // authored water tiles used for passage and event checks.
      if (water?.lowered || water?.shallows) {
        const x = (G.map.wrapFX(fx) + 0.5) * T, z = (G.map.wrapFY(fy) + 0.5) * T;
        // Debris can fly past a non-looping edge. Check both axes before
        // flattening, otherwise column w reads column 0 of the next row.
        const cx = Math.floor(x / T), cy = Math.floor(z / T);
        if (cx >= 0 && cx < water.w && cy >= 0 && cy < water.h) {
          const id = cx + cy * water.w;
          const tile = water.lowered && water.byCell.get(id);
          const exposed = tile?.lake && !tile.wade && tile.lake.surface < tile.level;
          if (exposed || (water.shallows && water.hollow.get(id)?.wade)) {
            const bed = water.still(x, z);
            if (bed) return exposed ? Math.max(bed.y, bed.level) : bed.y;
          }
        }
      }
      if (this.chaos.loop) return null;
    }
    const h = this.cells.size ? (active ? demolished : this.cell(Math.round(fx), Math.round(fy))) : null;
    if (!h) {
      // (over water nobody stands on the bed: swim.js)
      if (!ground) return null;
      const x = (fx + 0.5) * T, z = (fy + 0.5) * T, water = G.scenery?.water;
      if (water?.hasBank ? water.hasBank(x, z) : water?.lay?.(x, z)) return null;
      const v = ground.at(x, z);
      return v ? this.ground(fx, fy) + v : null;
    }
    const [x0, z0, x1, z1] = h.line, k = ((fx + 0.5) * T - x0) * (x1 - x0) + ((fy + 0.5) * T - z0) * (z1 - z0);
    return h.floor + (h.end - h.floor) * Math.min(1, Math.max(0, k / ((x1 - x0) ** 2 + (z1 - z0) ** 2)));
  }

  // ---- the ground ------------------------------------------------------------------------------------------
  // the bank of a lake at a spot (m), or null (water.js)
  lay(x, z) { return G.scenery?.water?.lay?.(x, z) || null; }
  // (as the map has it, m)
  ground(fx, fy) { return G.view.mesh.floorAt(fx, fy) * T; }
  groundEnv(digging = false) {
    const works = digging && G.sandbox?.active && G.sandbox.works?.undermine ? G.sandbox.works : null;
    const props = digging && this.chaos?.on ? this.combat.breakables : null;
    const bases = [], feet = new Set();
    // Collect only cells visited by this plan. Test them against the committed
    // heightfield, never the preview or the nominal radius of the effect.
    const collapse = (land, at, radius) => {
      if (bases.length) works.undermine(land, bases, at, radius);
      if (feet.size) props.undermine(land, feet, at);
    };
    const m = G.map, mesh = G.view.mesh, g = m.grid, kept = new Set();
    for (const e of G.view?.analysis?.exits || []) kept.add(cellKey(e.x, e.y));
    const fights = new Set((this.combat.enemies || []).map(e => e.ev).filter(Boolean));
    for (const ev of m.eventList || []) if (!ev.erased && ev.page && !fights.has(ev)) kept.add(cellKey(ev.x, ev.y));
    const fine = new Map(), exposed = [];
    const hasGround = (x, y) => isVisible(g.tile(x, y, 0)) || !!mesh.backing?.has(x, y);
    const beside = (x, y, floor) => {
      if (!m.validW(x, y) || mesh.isSolid(x, y)) return 'none';
      // (a lake's bank goes down with the ground it belongs to)
      const bank = this.lay((x + 0.5) * T, (y + 0.5) * T);
      // (a puddle one can walk through is left as it stands, and the ground goes down round it)
      const wade = m.grid.anyPassable(x, y) && isWater(g.tile(x, y, 0)) && !mesh.isPit(x, y) && !mesh.isSlope?.(x, y) && !this.cell(x, y) && Math.abs(this.ground(x, y) - floor) <= 0.3;
      if (wade && (!bank || bank.wade)) return 'keep';
      if (bank) return !bank.wade && Math.abs(bank.level + WATER.sunk - floor) < 0.1 ? 'shore' : null;
      if (mesh.isPit(x, y) || mesh.isSlope?.(x, y) || isWater(g.tile(x, y, 0)) || !hasGround(x, y) || this.cell(x, y)) return null;
      return Math.abs(this.ground(x, y) - floor) > 0.3 ? 'none' : 'keep';
    };
    const bare = (x, y) => !!this.combat.breakables?.gone?.(x, y) || this.chaos?.cell(x, y)?.wall === false;
    const cell = (x, y, k, under) => m.validW(x, y) && !this.cells.has(k) && (works || !G.sandbox?.works?.field.stands(x, y)) && !kept.has(k) && (m.grid.anyPassable(x, y) || bare(x, y) || under) && !mesh.isSolid(x, y) && !mesh.isPit(x, y) &&
      !mesh.isSlope?.(x, y) && !mesh.bridgeSurface?.(x, y) && (!mesh.isStackCell(x, y) || bare(x, y) || under) && !isWater(g.tile(x, y, 0)) && hasGround(x, y);
    // The far side of the bank belongs to the water solver. Mask it
    // locally instead of shrinking a whole blast to fit the strip of sand.
    const lake = (x, y, floor) => {
      const water = G.scenery?.water;
      const tile = m.validW(x, y) && water?.byCell?.get(x + y * water.w);
      return tile && !tile.wade && Math.abs(tile.level + WATER.sunk - floor) < 0.1 &&
        !kept.has(cellKey(x, y)) && !mesh.isPit(x, y) && !mesh.isSlope?.(x, y);
    };
    return { beside, lake, exposed, collapse, floor: (x, z) => {
      const cx = cellOf(x), cy = cellOf(z), k = cellKey(cx, cy);
      const ruin = this.chaos?.cell(cx, cy);
      if (ruin?.wall) {
        if (!this.chaos.safe(cx, cy) || kept.has(k)) return null;
        if (!fine.has(k)) { exposed.push([cx, cy]); fine.set(k, true); }
        return ruin.floor;
      }
      if (!fine.has(k)) {
        const under = props?.supportsAt?.(cx, cy);
        const open = cell(cx, cy, k, !!under);
        fine.set(k, open);
        if (open && works?.field.stands(cx, cy)) bases.push([cx, cy]);
        if (open && under) for (const p of under) feet.add(p);
      }
      return fine.get(k) ? this.ground(x / T - 0.5, z / T - 0.5) : null;
    } };
  }
  // The same two tile layers supply colours(). Reuse their material
  // classification rather than reading a canvas for each point of a blast.
  soilOf(plan) {
    const m = G.map, g = m.grid, water = G.scenery?.water;
    const kinds = this.sandTypes ??= new Map();
    return sandOf(plan, (x, y) => {
      if (!m.validW(x, y)) return false;
      const base = g.tile(x, y, 0);
      if (isWater(base)) {
        const bank = water?.spots?.get(x + y * water.w);
        return bank?.ground && stuffOf(bank.ground) === 'sand';
      }
      const key = base + 16384 * g.tile(x, y, 1);
      if (!kinds.has(key)) kinds.set(key, stuffOf(this.tone((x + 0.5) * T, (y + 0.5) * T)) === 'sand');
      return kinds.get(key);
    });
  }
  // (a great blast on a wall or a tree: the nearest open ground it reaches, or null)
  nearest(at, far, env) {
    for (let d = 1.2; d <= far; d += 0.6) for (let i = 0, n = Math.ceil(d * 5); i < n; i++) {
      const a = i / n * 6.2832, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d;
      if (env.floor(x, z) !== null && Math.abs(env.floor(x, z) - (at.y ?? 0)) < 2.5 && planCrater(x, z, 1.4, env)) return { x, y: at.y, z, d };
    }
    return null;
  }
  // chain: one of a row, dug at once with the rest
  // kind: what magic it was, which shapes it and leaves its scar
  // great: it may be as wide as it is asked (craters.js GREAT); deep: at least so deep, m; quiet: nothing flies about
  crater(at, r, chain = false, kind = this.kind, more = {}) { this.works.finish(); return whole(this.digging(at, r, chain, kind, more)); }
  // the same a little at a time over the next frames: a great one takes far longer than a frame has. then(): when it is there
  craterSoon(at, r, kind = this.kind, more = {}, then = null) {
    const scale = more.scale ?? footprint(more.type ?? (more.great ? 2 : 0), more.caster), radius = r * scale;
    const contact = more.contact ?? this.openGround(at, radius, null, { ...more, kind, deep: (more.deep || 0) * scale });
    const work = this.digging({ x: at.x, y: at.y, z: at.z }, r, true, kind, { ...more, contact });
    work.shock = more.shock && radius >= 14;
    this.queueGround(work, result => { this.closeGround(contact); then?.(result); });
  }
  // Only the last job may be a cosmetic pass. Its unfinished sheet is just scratch
  // arrays at every yield, so a fresh hit can safely discard it. Never interrupt
  // a terrain edit: the next one needs the committed heights and collision mesh.
  queueGround(work, then = null) {
    const list = this.works.list, painting = list.at(-1)?.work.paint;
    if (painting) list.pop();
    // Keep the head (possibly mid-edit) and the order of paid hits. Only
    // unstarted radial cracks and their loose turf can wait for a new core.
    const insertion = terrainIndex(list,!!work.shock);
    let index = insertion ?? list.length;
    if (insertion === null && work.shock) while (index > 1 && list[index - 1].work.radial) index--;
    list.splice(index, 0, { work, then });
    if (painting) this.paintSoon();
  }
  paintSoon() {
    if (this.works.list.at(-1)?.work.paint) return;
    const work = this.scarring();
    work.paint = true;
    this.works.add(work);
  }
  // for a spell that digs as it goes: not while the last hole is still being made
  digOn(at, r, kind = this.kind, type = 0) { if (this.works.idle || this.works.list[0].work.paint) this.craterSoon(at, r, kind, { type }); }
  *digging(at, r, chain, kind, { great = false, deep = 0, quiet = false, caster, type = great ? 2 : 0, shock = false, early = 0, contact = null, level = false, scale = footprint(type, caster) } = {}) {
    if ((!this.on && !this.chaos?.on) || !G.view?.mesh || !chain && this.time - this.dugAt < 0.12) return false;
    r *= scale; deep *= scale;
    // Strike the bridge surface before considering the water or void below.
    if (this.chaos?.on && G.view.mesh.bridgeSurface?.(cellOf(at.x), cellOf(at.z))) {
      yield* this.chaos.excavate(at, r, Math.max(deep, r * 0.4));
      return true;
    }
    const wet = this.douse(at, r, kind, false, { great, deep, quiet });
    // A lake strike can already have spent the slice on a wave-grid read.
    // Keep the immediate impulse, check the budget before planning the bank.
    if (wet && this.works.busy) yield;
    if (this.chaos?.on && this.chaos.loop) {
      if (!wet) yield* this.chaos.excavate(at, r, Math.max(deep, r * 0.4));
      return true;
    }
    if (this.chaos?.on && !wet && G.view.mesh.isSlope?.(cellOf(at.x), cellOf(at.z))) {
      const damaged = this.chaos.dent(cellOf(at.x), cellOf(at.z), r * 2);
      if (!great) return damaged;
    }
    const env = this.groundEnv(true);
    // Flooding leaves the original ground underneath a second strike.
    if (wet && !floodedFloor(env, at)) {
      // (in the shallows the shore beside it goes as well; a great blast tears all the shore it reaches)
      if (great) { const o = this.nearest(at, r * 0.8, env); if (!o) return false; r = Math.max(1.6, r - o.d * 0.8); at = o; } else {
        if (!(this.lay(at.x, at.z)?.near < 1.4)) return false;
        const far = [0.4, 0.8, 1.2, 1.6].find(d => (at = this.ashore(at, d) || at).landed);
        if (!far) return false;
      }
    }
    const like = SCARS[kind]; env.great = great; env.shock = shock; env.level = level;
    // (at the foot of a thing, or a step beside what stays: the ground next to it gives)
    if (env.floor(at.x, at.z) === null) { const by = this.beside(at, 0.9, env); if (by) at = by; }
    let had = -dip(this.craters, at.x, at.z), plan = planCrater(at.x, at.z, great ? r : widened(r * (like?.dig || 1), had), env);
    if (!plan && great) { const o = this.nearest(at, r * 0.75, env); if (o) { r = Math.max(1.6, r - o.d * 0.7); at = o; had = -dip(this.craters, at.x, at.z); plan = planCrater(at.x, at.z, r, env); } }
    const huge = plan && isGreat(plan);
    const defer = this.works.busy && (shock || this.works.list.at(-1)?.work.paint);
    if (!plan) { if (like) yield* this.marking(at, r * 0.9, kind, env, undefined, defer); return false; }
    shapeDepth(plan, like, deep, level ? -dip(this.craters, plan.x, plan.z) : null);
    this.soilOf(plan);
    if (env.exposed?.length) plan.exposed = env.exposed;
    plan.born = this.time;
    this.dugAt = this.time;
    const before = landOf(this.craters), dug = plan, loose = [];
    let list = dig(this.craters, plan), wake = plan.r * PIT.rim + 1;
    yield;
    const islands = this.works.busy && huge ? yield* this.jobs.dig(before, plan, list, SUPPORT_DROP) : null;
    // Overlapping blasts can close the last strip of ground around a patch.
    // Only release newly enclosed ground on this floor, once per impact.
    if (before.tiles.size) {
      const after = yield* landing(list);
      const open = (x, z) => {
        const floor = env.floor(x, z);
        return floor !== null && Math.abs(floor - plan.floor) < 0.02 && !after.tile(cellOf(x), cellOf(z))?.none;
      };
      const patches = islands || (yield* freeing(after, plan, open, { before, deep: SUPPORT_DROP }));
      for (const p of patches) {
        if (islands && !patchAllowed(p, open)) continue;
        p.born = plan.born;
        list = dig(list, p);
        yield* landing(list);
        wake = Math.max(wake, Math.hypot(p.x - at.x, p.z - at.z) + p.r + 1);
        if (!quiet && loose.length < 4) loose.push([p, after, [at, { collapse: true }, { way: Math.atan2(at.z - p.z, at.x - p.x), floor: p.floor }]]);
        yield;
      }
    }
    yield* this.laying(list, () => this.closeGround(contact));
    env.collapse(landOf(list), at, plan.r);
    this.wakeAll(at, wake);
    if (loose.length) this.queueGround(this.sodding([], loose, env, before, landOf(list)));
    yield;
    // Throw the plates before baking a scorch sheet across the entire impact.
    if (like) yield* this.marking(dug, dug.r, kind, env, undefined, defer);
    else if (defer && this.scars.length) this.paintSoon();
    else yield* this.scarring(env);
    yield;
    // (a small hole throws up crumbs, no plates)
    if (kind || dug.r > 0.95 || had > 0.3) yield* this.upheave(dug, before, env, kind, chain && !huge || quiet);
    if (quiet) return [cellOf(at.x), cellOf(at.z)];
    yield;
    const spot = new THREE.Vector3(at.x, plan.floor + 0.2, at.z), cell = [cellOf(at.x), cellOf(at.z)];
    const top = this.tone(at.x, at.z), sandy = isLoose(top), c = new THREE.Color();
    const count = Math.min(huge ? 260 : 999, ((chain ? 8 : 12) + 14 * plan.r) * (sandy ? 2.6 : 1));
    this.spray(spot, plan.r, kind, top, huge, count - early);
    if (sandy) this.pour(dug, top, chain ? 0.5 : 1);
    for (let i = 0; i < 5; i++) this.combat.spawnGlow?.(spot, { color: sandy ? c.setRGB(top[0] / 255 * 0.9, top[1] / 255 * 0.9, top[2] / 255 * 0.9, THREE.SRGBColorSpace).getHex() : 0x8a7760, size: plan.r, life: 0.9, grow: 2, normal: true, grav: -0.4, opacity: 0.35, vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 0.6 + Math.random(), (Math.random() - 0.5) * 2.5) });
    G.scenery?.gust(spot, plan.r * 2.5);
    this.sound(spot, 'Earth3', Math.min(100, 60 + 8 * plan.r));
    return cell;
  }
  // Spend part of the existing chip budget at contact, even while the wave
  // is clearing foundations. Only loose dirt from a real, exposed floor.
  impactDirt(at, r, kind) {
    if (!this.on || !G.view?.mesh || this.wet(at)) return 0;
    const floor = this.groundEnv().floor(at.x, at.z);
    if (floor === null) return 0;
    const count = Math.min(32, Math.floor(3 * r));
    const spot = new THREE.Vector3(at.x, floor + dip(this.craters, at.x, at.z) + 0.2, at.z);
    this.spray(spot, Math.min(r, 2.5), kind, this.tone(at.x, at.z), true, count);
    return count;
  }
  spray(spot, r, kind, top, huge, count) {
    this.debris ||= this.makeDebris(this.combat.root);
    const low = underOf(top), sandy = isLoose(top);
    const colours = [top, low, sandy ? top.map(v => v * 0.85) : low.map(v => v * 0.74)].map(k => stained(k, kind)), v = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, d = Math.random() * r * 0.8, skin = !sandy && i % 5 === 0, k = sandy ? colours[i % 3] : colours[skin ? 0 : 1 + i % 2], out = 1 + 2.6 * Math.random();
      p.set(spot.x + Math.cos(a) * d, spot.y + Math.random() * 0.3, spot.z + Math.sin(a) * d);
      v.set(Math.cos(a) * out, 2.2 + 3.4 * Math.random(), Math.sin(a) * out); if (huge) v.multiplyScalar(1.5 + 0.09 * r);
      this.debris.throwBlock(p, v, sandy ? 0.025 + 0.07 * Math.random() ** 2 : PX * (skin ? 0.7 + 0.9 * Math.random() : 0.8 + (huge ? 9 : 3.2) * Math.random() ** 2), c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.75 + 0.45 * Math.random()), 6, kind === 'ice' ? 'ice' : sandy ? 'earth' : 'rock');
    }
  }
  // The land comes away in slabs, each of them out of a hole of its own: n of them within r m of a place, `size` as large as they come,
  // thrown up at `up` m/s. None is taken from under whoever looks on, `clear` m round
  wrench(at, r, n = 1, how = {}) { if (this.works.list.length < 3) { this.tornAt = this.time; this.queueGround(this.wrenching({ x: at.x, z: at.z }, r, n, how)); } }
  // (while it goes on for a while the work is spread evenly: there is no hurry then)
  get tearing() { return this.time - (this.tornAt ?? -9) < 0.5 && this.works.list.length < 3; }
  *wrenching(at, r, n, { size = 1, up = 7, inward = 0, clear = 3.4 } = {}) {
    if (!this.on || !G.view?.mesh) return 0;
    const scale = footprint(2);
    r *= scale; size *= Math.sqrt(scale); n = Math.max(1, Math.round(n * scale));
    const env = this.groundEnv(true), pc = G.map.playerChar, me = [((pc?.fx ?? -99) + 0.5) * T, ((pc?.fy ?? -99) + 0.5) * T], taken = [];
    let all = this.craters;
    for (let i = 0; i < n * 5 && taken.length < n; i++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d, R = size * (0.75 + 1.25 * Math.random() ** 1.5), floor = env.floor(x, z), was = landOf(all);
      // (ground that is whole comes first; what is dug already only as a smaller lump)
      if (floor === null || Math.hypot(x - me[0], z - me[1]) < clear + R || was.at(x, z) < -0.35 && Math.random() < 0.75) continue;
      const p = planSlab(x, z, R, floor, (px, pz) => env.floor(px, pz) === floor);
      if (!p) continue;
      p.born = this.time; all = dig(all, p); yield* landing(all); taken.push([p, was]);
      yield;
    }
    if (!taken.length) return 0;
    yield* this.laying(all);
    env.collapse(landOf(all), at, r);
    for (const [p] of taken) this.wakeAll(p, p.r + 1);
    yield* this.scarring(env);
    if (typeof document === 'undefined' || !G.view.mesh.drawer) return taken.length;
    this.debris ||= this.makeDebris(this.combat.root);
    const R = () => Math.random() - 0.5, q = new THREE.Vector3(), v = new THREE.Vector3(), col = new THREE.Color();
    for (const [p, was] of taken) {
      const pic = yield* this.pictured(p.x - p.r - 0.3, p.z - p.r - 0.3, p.x + p.r + 0.3, p.z + p.r + 0.3), f = block(p, was, pic, (x, z) => this.tone(x, z));
      if (!f) { pic.map.dispose(); continue; }
      const own = { material: chunkMaterial(pic.map), n: 0, blank: pic.blank }, dx = at.x - p.x, dz = at.z - p.z, l = Math.hypot(dx, dz) || 1, rgb = underOf(this.tone(p.x, p.z));
      this.loose.add(f, f.centre.clone().setY(f.centre.y + p.floor + 0.05), { v: new THREE.Vector3(dx / l * inward + R(), up * (0.8 + 0.4 * Math.random()), dz / l * inward + R()), w: new THREE.Vector3(R() * 1.6, R() * 0.8, R() * 1.6), material: own.material, own, rgb: f.rgb, tough: 7 + 3 * Math.random(), sunk: 0.7, lean: 0.4 });
      // (crumbs run off it all round, and dust stands in the hole)
      for (let i = 0, m = Math.round(8 + 9 * p.r); i < m; i++) {
        const a = Math.random() * 6.283, k = 0.7 + 0.5 * Math.random();
        this.debris.throwBlock(q.set(p.x + Math.cos(a) * p.r * 0.8, p.floor + 0.1 * Math.random(), p.z + Math.sin(a) * p.r * 0.8), v.set(Math.cos(a) * 1.2 + R(), up * 0.55 * Math.random(), Math.sin(a) * 1.2 + R()), 0.06 + 0.24 * Math.random() ** 2, col.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace).multiplyScalar(k), 6, 'rock');
        if (i % 6 === 0) this.combat.spawnGlow?.(q, { color: 0x8a7760, size: 0.7 + p.r * 0.5, life: 1, grow: 2, normal: true, grav: -0.3, opacity: 0.3, vel: new THREE.Vector3(R(), 0.7 + Math.random(), R()) });
      }
      this.sound(q.set(p.x, p.floor, p.z), 'Earth3', Math.min(85, 45 + 18 * p.r));
      yield;
    }
    return taken.length;
  }
  // whatever lies within r m falls again: the floor under it changed
  wakeAll(at, r) {
    this.combat.solids?.dig(at.x, at.z, r);
    const b = this.combat.breakables, w = G.sandbox?.works;
    for (const o of [this.debris, this.chunks, b?.chunks, b?.debris, w?.debris]) o?.wake?.(at.x, at.z, r);
    w?.slabs?.wake?.(at.x, at.z, r);
  }
  // the ground torn open along a blade's way (rad): half m to each end, bow m to one side. run: s the blade takes from one end to
  // the other - the tear follows it, and earth flies the way it went (fling: m/s along it, side: across). Whether there was any
  trench(at, how) { this.works.finish(); return whole(this.trenching([[at, how]])) > 0; }
  // several, a little at a time. list: [[at, how], ..]
  trenchesSoon(list) {
    if (!list.length) return;
    const radial = list.every(([, spec]) => spec.split && spec.wide);
    const contacts = radial ? [] : list.map(([at, spec]) => {
      const scale = Math.sqrt(footprint(spec.type ?? 1));
      return this.openGround(at, (spec.r ?? 0.45) * scale, { ...spec, half: spec.half * scale, depth: spec.depth && spec.depth * scale });
    });
    // A rail or sword may cross several adjacent samples in a single
    // simulation step. Commit those heights and rebuild their plots once.
    const tail = this.works.list.at(-1)?.work;
    if (!radial && tail?.cuts && tail.tick === this.time && tail.cuts.length + list.length <= 12 && !tail.started) {
      tail.cuts.push(...list);
      tail.contacts.push(...contacts);
      return;
    }
    const cuts = list.slice(), close = () => { for (const c of contacts) this.closeGround(c); };
    const work = this.trenching(cuts, close, this.time);
    if (!radial) Object.assign(work, { cuts, contacts, tick: this.time });
    work.radial = radial;
    this.queueGround(work, close);
  }
  *trenching(list, close = null, start = this.time) {
    if (close) this.works.list[0].work.started = true;
    if ((!this.on && !this.chaos?.on) || !G.view?.mesh) return 0;
    const env = this.groundEnv(true), cut = [];
    let patches = 0;
    let all = this.craters; const first = landOf(all);
    for (const [at, spec] of list) {
      const scale = Math.sqrt(footprint(spec.type ?? 1));
      const how = { ...spec, half: spec.half * scale, r: (spec.r ?? 0.45) * scale, depth: spec.depth && spec.depth * scale };
      const { way, half, r = 0.45, bow = 0, lean = 0, depth, run = 0.12, whole: full = false } = how, deep = -dip(all, at.x, at.z);
      if (!G.view.mesh.bridgeSurface?.(cellOf(at.x), cellOf(at.z)) && this.wet(at)) {
        this.parts(at, { way, half, r, depth });
        if (!floodedFloor(env, at)) continue;
      }
      if (this.chaos?.on) {
        const seen = new Set();
        for (let u = -half; u <= half; u += T / 3) {
          const x = G.map.wrapX(cellOf(at.x + Math.cos(way) * u)), y = G.map.wrapY(cellOf(at.z + Math.sin(way) * u));
          const k = cellKey(x, y);
          if (seen.has(k) || !this.chaos.localFloor(x, y)) continue;
          seen.add(k);
          if (this.chaos.dent(x, y, 3 * scale)) patches++;
        }
        if (this.chaos.loop) continue;
      }
      const c = planTrench(at.x, at.z, { way, half, r: widened(r, deep), bow, lean, depth, whole: full }, env);
      if (!c) continue;
      this.soilOf(c);
      c.open = run > 0 ? 0 : 1; c.born = this.time; all = dig(all, c); yield* landing(all); cut.push([at, how, c]);
      yield;
    }
    if (!cut.length) return patches;
    // (what the cuts go all the way round is loose: freed)
    const loose = [];
    // (cracks about a blast free nothing: `split`)
    for (const o of cut) if (!o[1].split) for (const p of freed(yield* landing(all), o[2], (x, z) => env.floor(x, z) !== null && Math.abs(env.floor(x, z) - o[2].floor) < 0.02)) { p.born = this.time; loose.push([p, landOf(all), o]); all = dig(all, p); yield* landing(all); yield; }
    yield* this.laying(all, () => {
      close?.();
      for (const o of cut) {
        const rip = this.tear(...o, first);
        // If the cut is already open, do not show the intact floor a second time.
        if (!o[1].split && this.time - start >= rip.run) { rip.run = 0.001; rip.c.open = 1; }
        (this.rips ||= []).push(rip);
      }
    });
    const origin = cut[0][0];
    const reach = Math.max(...cut.map(([, , c]) => Math.hypot(c.x - origin.x, c.z - origin.z) + reachOf(c)));
    env.collapse(landOf(all), origin, reach);
    this.wakeAll(origin, reach + 1);
    if (this.works.busy && this.scars.length) this.paintSoon();
    else yield* this.scarring(env);
    // (the slices a moment later: a blow is not to hold the picture up)
    const turf = this.sodding(cut, loose, env, first, landOf(all));
    turf.radial = cut.every(([, spec]) => spec.split && spec.wide);
    this.queueGround(turf);
    return cut.length + patches;
  }
  // a held blade that reaches the ground (o: great-forms.js bladePlane, whose middle is before the eyes at `head`; more: how much
  // further it goes, m): a cut about as long as the blade is
  furrow(o, head, more, power = 1) {
    if ((!this.on && !this.chaos?.on) || !G.view?.mesh) return false;
    const dx = o.x - head.x, dy = o.y - head.y, dz = o.z - head.z, far = Math.hypot(dx, dy, dz);
    if (!(dy < -0.3 * far)) return false;
    // (one leans down after a cut that is there already)
    const own = dip(this.craters, head.x, head.z); let at = null;
    for (let t = Math.min(0.6, far); t <= far + more && !at; t += 0.08) { const x = head.x + dx / far * t, z = head.z + dz / far * t; if (head.y + dy / far * t <= G.floorAt(x / T - 0.5, z / T - 0.5) + 0.06 + Math.min(0.9, Math.max(0, own - dip(this.craters, x, z)))) at = { x, z }; }
    const l = Math.hypot(o.n[0], o.n[2]);
    if (!at || l < 0.15 || this.solid(cellOf(at.x), cellOf(at.z))) return false;
    const way = Math.atan2(o.n[0], -o.n[2]);
    // Keep the stroke length and plane. Spend extra force on the cross-section.
    const size = 0.3 * Math.sqrt(power);
    this.trenchesSoon([[at, { way, half: 0.72, r: size, depth: size, run: 0.07, fling: 2.6, much: 0.6, lean: 0.7 * Math.sin(Math.atan2(o.d[2], o.d[0]) - way) }]]);
    return true;
  }
  tear(at, { run = 0.12, fling = 3, side = 0, much = 1 }, c, was) {
    const top = this.tone(at.x, at.z), low = underOf(top), sandy = isLoose(top);
    this.sound(new THREE.Vector3(at.x, c.floor, at.z), 'Earth3', Math.min(95, 45 + 22 * c.r + 6 * c.half));
    return { c, was, sods: [], t: 0, run: Math.max(run, 0.001), fling, side, sandy, rgb: [top, low, sandy ? top.map(v => v * 0.85) : low.map(v => v * 0.74)], left: Math.round((22 + 26 * c.half) * much * Math.min(1.5, c.r / 0.45) * (sandy ? 1.8 : 1)) };
  }
  // no blade is under way in it any more
  still() { for (const o of this.rips || []) this.dropped(o); this.rips = []; }
  dropped(o) { for (const f of o.sods) { f.geometry.dispose(); if (--f.own.n <= 0) { f.own.material.map?.dispose(); f.own.material.dispose(); } } o.sods = []; }
  tearOn(dt) {
    this.debris ||= this.makeDebris(this.combat.root);
    const p = new THREE.Vector3(), v = new THREE.Vector3(), col = new THREE.Color(), R = () => Math.random() - 0.5;
    for (const o of this.rips) {
      const from = Math.min(1, o.t / o.run); o.t += dt; const to = Math.min(1, o.t / o.run), c = o.c;
      c.open = to;
      for (const f of o.sods.filter(f => f.u <= to)) this.heave(f, o);
      o.sods = o.sods.filter(f => f.u > to);
      const n = Math.round(o.left * (to - from)), a = Math.cos(c.way), b = Math.sin(c.way);
      for (let i = 0; i < n; i++) {
        const u = 2 * (from + (to - from) * Math.random()) - 1, [x, z] = along(c, u), s = i % 2 ? 1 : -1, wide = c.r * (1 - 0.6 * u * u), k = o.rgb[o.sandy ? i % 3 : i % 5 ? 1 + i % 2 : 0], on = o.fling * (0.4 + 0.9 * Math.random()), off = s * (0.7 + 1.6 * Math.random()) + o.side;
        p.set(x - b * s * wide * 0.5, c.floor + 0.08 + 0.15 * Math.random(), z + a * s * wide * 0.5);
        v.set(a * on - b * off + R(), 1.8 + 3.6 * Math.random() * Math.min(1.4, 0.6 + c.r), b * on + a * off + R());
        this.debris.throwBlock(p, v, o.sandy ? 0.025 + 0.07 * Math.random() ** 2 : PX * (0.8 + (2.2 + 2.6 * c.r) * Math.random() ** 2), col.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.75 + 0.45 * Math.random()), 7, o.sandy ? 'earth' : 'rock');
        if (i % 6 === 0) this.combat.spawnGlow?.(p, { color: o.sandy ? col.getHex() : 0x8a7760, size: 0.4 + c.r, life: 0.8, grow: 2.2, normal: true, grav: -0.3, opacity: 0.32, vel: new THREE.Vector3(v.x * 0.35, 0.5 + Math.random(), v.z * 0.35) });
      }
    }
    this.rips = this.rips.filter(o => { const on = o.t < o.run && this.craters.includes(o.c); if (!on) this.dropped(o); return on; });
    this.show();
  }
  // the map's own drawing of a stretch of ground (m)
  *pictured(x0, z0, x1, z1) {
    const m = G.map, mesh = G.view.mesh;
    // Reuse the two immutable tile layers for repeated ground fragments.
    // Read live tile IDs and the border every time, including after rewind.
    if (this.pictureDrawer !== mesh.drawer) {
      this.pictureDrawer = mesh.drawer;
      this.pictureTiles = new Map();
    }
    const cache = this.pictureTiles;
    return yield* groundDrawn((g, x, y, px, py) => {
      if (!m.validW(x, y)) return;
      const base = m.grid.tile(x, y, 0), over = m.grid.tile(x, y, 1), key = base + 16384 * over;
      let tile = cache.get(key);
      if (!tile && cache.size < 128) {
        tile = document.createElement('canvas');
        tile.width = tile.height = TS;
        const ctx = tile.getContext('2d');
        mesh.drawer.draw(ctx, base, 0, 0);
        mesh.drawer.draw(ctx, over, 0, 0);
        cache.set(key, tile);
      }
      if (tile) g.drawImage(tile, px, py);
      else {
        mesh.drawer.draw(g, base, px, py);
        mesh.drawer.draw(g, over, px, py);
      }
      const edge = mesh.border?.of(x, y);
      if (edge) g.drawImage(edge.canvas, px, py);
    }, cellOf(x0), cellOf(z0), cellOf(x1), cellOf(z1));
  }
  get loose() { return this.chunks ||= new Chunks(this.root, { solids: this.combat.solids, most: 90, broke: (o, hard) => this.crumbs(o, hard) }); }
  // what a blade took out of the ground lies beside its cut in slices, and what it cut round comes out in one piece: bodies like
  // any other, to be cut again. cut: [[at, how, c]], loose: [[what was freed, the ground before, the cut that freed it]]
  *sodding(cut, loose, env, first, after) {
    if (typeof document === 'undefined' || !G.view.mesh.drawer) return;
    const all = [...cut.map(o => o[2]), ...loose.map(o => o[0])], far = c => reachOf(c) + 0.3, solid = (x, z) => env.floor(x, z) !== null, tone = (x, z) => this.tone(x, z);
    const pic = yield* this.pictured(Math.min(...all.map(c => c.x - far(c))), Math.min(...all.map(c => c.z - far(c))), Math.max(...all.map(c => c.x + far(c))), Math.max(...all.map(c => c.z + far(c))));
    const own = { material: chunkMaterial(pic.map), n: 0, blank: pic.blank };
    // A radial burst can otherwise spawn hundreds of turf bodies, more than can stay
    // in play. Keep every trench, thinning loose turf only on the shock's split lines.
    const splitStride = Math.max(1, Math.ceil(cut.filter(([, spec]) => spec.split && spec.wide).length / 2));
    for (const [, spec, c] of cut) {
      const rip = this.rips?.find(o => o.c === c);
      const stride = spec.split && spec.wide ? splitStride : 1;
      for (const f of sods(c, first, after, pic, solid, tone, { seed: Math.random() * 90, stride })) { own.n++; f.own = own; if (rip) rip.sods.push(f); else this.heave(f, { c, fling: 3, side: 0 }); }
      yield;
    }
    for (const [p, was, [, how, c]] of loose) {
      const f = block(p, was, pic, tone);
      if (!f) continue;
      const a = Math.cos(c.way), b = Math.sin(c.way), k = 0.5 + 0.12 * (how.fling || 3);
      this.loose.add(f, f.centre.clone().setY(f.centre.y + c.floor + 0.05), { v: new THREE.Vector3(a * k, how.collapse ? -0.5 : 1.7 + 1.6 * p.depth, b * k), w: new THREE.Vector3(b * 0.7, (Math.random() - 0.5) * 0.6, -a * 0.7), material: own.material, own, rgb: f.rgb, tough: 9, sunk: 0.7, lean: 0.4 });
      yield;
    }
    if (!own.n) { own.material.map?.dispose(); own.material.dispose(); }
  }
  // a slice of it is turned over to the side, as a plough does
  heave(f, { c, fling, side }) {
    const a = Math.cos(c.way), b = Math.sin(c.way), R = () => Math.random() - 0.5, off = f.side * (1.5 + 1.3 * Math.random()) + side * 0.4, on = fling * (0.12 + 0.2 * Math.random());
    f.own.n--;
    this.loose.add(f, f.centre.clone().setY(f.centre.y + c.floor + 0.04), { v: new THREE.Vector3(a * on - b * off + R() * 0.4, 1.9 + 1.5 * Math.random(), b * on + a * off + R() * 0.4), w: new THREE.Vector3(a, 0, b).multiplyScalar(f.side * (1.6 + 2.2 * Math.random())).add(new THREE.Vector3(R(), R(), R())), material: f.own.material, own: f.own, rgb: f.rgb, tough: (isLoose(f.rgb) ? 3.4 : 5) + 3 * Math.random(), sunk: 0.6, lean: 0.3 });
  }
  // the ground that was there comes up in plates that fitted together: blown out, or - gently - let loose
  *upheave(c, before, env, kind, gentle) {
    if (typeof document === 'undefined' || !G.view.mesh.drawer) return;
    const out = c.r * 1.02, pic = yield* this.pictured(c.x - out - 0.3, c.z - out - 0.3, c.x + out + 0.3, c.z + out + 0.3);
    const list = yield* plateBatch(c.x, c.z, out * 0.3, out, pic, (x, z) => env.floor(x, z) !== null && !isLoose(this.tone(x, z)), (x, z) => this.tone(x, z), { seed: Math.random() * 90, most: gentle ? 14 : isGreat(c) ? 28 : 12, lies: (x, z) => before.at(x, z) });
    // (what was at its middle is crumbs: a blow leaves its hole open)
    if (!list.length) { pic.map.dispose(); return; }
    const own = { material: chunkMaterial(pic.map), n: 0, blank: pic.blank }, v = new THREE.Vector3(), w = new THREE.Vector3(), p = new THREE.Vector3(), R = () => Math.random() - 0.5;
    if (kind) own.material.color.setRGB(...stained([255, 255, 255], ['fire', 'thunder', 'dark'].includes(kind) ? kind : null).map(k => 0.35 + 0.65 * k / 255));
    for (const f of list) {
      p.copy(f.centre).setY(c.floor + f.centre.y + 0.06);
      const a = Math.atan2(p.z - c.z, p.x - c.x), huge = isGreat(c) ? 1.2 + 0.05 * c.r : 1, k = gentle ? 0.5 : (2.3 + 2.2 * Math.random()) * (1.45 - 0.5 * f.d / out) * Math.min(1.5, 0.7 + 0.25 * c.r) * huge;
      v.set(Math.cos(a) * k + R(), gentle ? 1.8 + 1.4 * Math.random() : (2.6 + 3.2 * Math.random()) * huge * Math.min(1.45, 0.75 + 0.2 * c.r) * (1.25 - 0.45 * f.d / out), Math.sin(a) * k + R());
      // (its outer edge last: it turns over outward)
      w.set(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(gentle ? 0.8 : 2 + 4 * Math.random()).add(new THREE.Vector3(R(), R(), R()).multiplyScalar(gentle ? 1 : 2.5));
      this.loose.add(f, p, { v, w, plate: true, material: own.material, own, rgb: f.rgb, tough: (2.7 + 3.4 * Math.random()) * huge, sunk: 0.42, lean: 0.12 + 0.5 * Math.random() });
    }
  }
  // sand and snow: thrown up in a curtain that falls again, and trickling back down the sides for a while
  pour(c, rgb, much) {
    const col = new THREE.Color(), p = new THREE.Vector3();
    for (let i = 0, n = Math.round((9 + 9 * c.r) * much); i < n; i++) {
      const a = Math.random() * 6.283, d = c.r * (0.2 + 0.6 * Math.random()), out = (0.8 + 1.7 * Math.random()) * Math.min(1.5, 0.6 + 0.4 * c.r), k = 0.72 + 0.3 * Math.random();
      this.combat.spawnGlow?.(p.set(c.x + Math.cos(a) * d, c.floor + 0.05, c.z + Math.sin(a) * d), { color: col.setRGB(rgb[0] / 255 * k, rgb[1] / 255 * k, rgb[2] / 255 * k, THREE.SRGBColorSpace).getHex(), size: 0.3 + 0.45 * Math.random() * Math.min(2, c.r), life: 0.55 + 0.4 * Math.random(), grow: 1.7, normal: true, opacity: 0.5, grav: 8,
        vel: new THREE.Vector3(Math.cos(a) * out, 2.4 + 2.6 * Math.random() * Math.min(1.5, 0.6 + 0.4 * c.r), Math.sin(a) * out) });
    }
    this.pours = [...(this.pours || []).filter(o => this.craters.includes(o.c)).slice(-5), { c, rgb, until: this.time + 2.6 }];
  }
  trickle(dt) {
    for (const o of this.pours) {
      if (this.time > o.until || !this.craters.includes(o.c)) { this.pours = this.pours.filter(q => q !== o); continue; }
      if (Math.random() > dt * 34 * (o.until - this.time) / 2.6) continue;
      const a = Math.random() * 6.283, x = o.c.x + Math.cos(a) * o.c.r * 0.95, z = o.c.z + Math.sin(a) * o.c.r * 0.95, k = 0.75 + 0.3 * Math.random();
      if (POND.at?.(x, z)) continue;
      this.debris?.throwBlock(new THREE.Vector3(x, o.c.floor + 0.08, z), new THREE.Vector3(-Math.cos(a) * (0.6 + Math.random()), 0.1, -Math.sin(a) * (0.6 + Math.random())), 0.03 + 0.05 * Math.random(), new THREE.Color().setRGB(o.rgb[0] / 255 * k, o.rgb[1] / 255 * k, o.rgb[2] / 255 * k, THREE.SRGBColorSpace), 3, 'rock');
    }
  }
  // the nearest ground that can be dug, within r m
  beside(at, r, env) {
    for (let d = 0.3; d <= r; d += 0.3) for (let a = 0; a < 12; a++) { const x = at.x + Math.cos(a * 0.5236) * d, z = at.z + Math.sin(a * 0.5236) * d; if (env.floor(x, z) !== null) return { x, y: at.y, z }; }
    return null;
  }
  ashore(at, d) {
    for (let a = 0; a < 12; a++) { const x = at.x + Math.cos(a * 0.5236) * d, z = at.z + Math.sin(a * 0.5236) * d; if (!POND.at?.(x, z) && this.groundEnv().floor(x, z) !== null) return { x, y: at.y, z, landed: true }; }
    return null;
  }
  // the water of a lake there as it lies when nothing moves it - whether or not any is left just now -, or null
  wet(at) { const w = G.scenery?.water, o = w?.still ? w.still(at.x, at.z) : POND.at?.(at.x, at.z); return o && o.level - o.y >= 0.12 ? o : null; }
  // a blade through a lake: it stands open to the bed, which is cut too, and claps shut. way (rad), half: m to each end
  parts(at, { way, half, r = 0.45, depth = 0, dug = true }) {
    const w = G.scenery?.water, o = this.wet(at);
    if (!o || !w?.strike) return false;
    w.strike(at.x, at.z, Math.max(0.55, r * 1.5), { way, half, shallows: !!this.chaos?.on, depth: dug ? Math.max(0.45, depth || r * 1.3) : 0, born: this.time });
    this.shards(at, half * 0.7, o.level);
    for (let u = -half + 0.6, i = 0; u < half; u += 1.5, i++) {
      const x = at.x + Math.cos(way) * u, z = at.z + Math.sin(way) * u;
      if (this.wet({ x, z })) G.scenery.throwUp?.(x, z, o.level, 0.75 + 0.5 * Math.random(), 0.4 + 0.3 * r);
    }
    this.sound(new THREE.Vector3(at.x, o.level, at.z), 'Water3', 85);
    return true;
  }
  // the ground is shaken: a lake within r m sends waves
  jolt(o, r = 4, force = 1) {
    if (!this.on || !G.scenery?.water?.stir) return;
    for (let d = 0; d <= r; d += 1) for (let i = 0; i < (d ? 10 : 1); i++) {
      const x = o.x + Math.cos(i * 0.628) * d, z = o.z + Math.sin(i * 0.628) * d, w = this.wet({ x, z });
      if (!w) continue;
      if (G.scenery.water.stir(x, z)) G.scenery.water.waves.press({ x, z, r: 1.6 + 0.5 * force, head: 7 * force * (1 - 0.5 * d / (r + 1)), for: 0.12 });
      for (let k = 0; k < 3; k++) G.scenery.throwUp?.(x + Math.random() - 0.5, z + Math.random() - 0.5, w.level, 0.5 + 0.4 * force * Math.random(), 0.4);
      return;
    }
  }
  // something flies low over a lake: it leaves a furrow in it
  wake(p, r = 0.5) {
    const o = this.on && this.wet(p), w = G.scenery?.water, up = o ? p.y - o.level : 9;
    if (up > 1.8 || up < -0.6 || !w?.stir || this.time - (this.wokeAt ?? -9) < 0.03) return;
    this.wokeAt = this.time;
    if (w.stir(p.x, p.z)) w.waves.press({ x: p.x, z: p.z, r: 0.5 + r, head: 5.5 * (1 - Math.max(0, up) / 2.2), for: 0.09 });
    if (Math.random() < 0.25) G.scenery.throwUp?.(p.x, p.z, o.level, 0.35 + 0.3 * r, 0.2 + 0.2 * r);
  }
  // what draws the ground and all that lies about draws a lake too (o: { x, y, z } high over it): it stands up in a hill under it, turns
  // round it, and runs up to it in drops. To be asked every frame
  tug(o, reach, force, dt, { swirl = 0, eat = 0 } = {}) {
    if (!this.on || !(force > 0)) return false;
    let at = this.wet(o) ? o : null;
    for (let d = 1.5; d <= Math.min(9, reach * 0.6) && !at; d += 1.5) for (let i = 0; i < 8 && !at; i++) { const p = { x: o.x + Math.cos(i * 0.785) * d, z: o.z + Math.sin(i * 0.785) * d }; if (this.wet(p)) at = p; }
    if (!at) return false;
    const w = this.wet(at), up = Math.max(0, (o.y ?? w.level) - w.level), r = Math.min(7, 0.7 + reach * 0.24), high = Math.min(5.5, force * 0.085, 0.8 + r * 0.8, 1.2 + up * 0.75);
    G.scenery?.water?.lift?.(at.x, at.z, r, high, { swirl: swirl * 1.6, eat: eat ? 0.5 : 0 });
    this.pearls = (this.pearls || 0) + dt * 14 * r;
    for (; this.pearls > 1; this.pearls--) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r * 1.3, x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d, now = POND.at?.(x, z);
      if (!now || now.level - now.y < 0.05) continue;
      const t = 0.7 + 0.5 * Math.random();
      this.combat.spawnGlow?.(new THREE.Vector3(x, now.level + 0.05, z), { color: Math.random() < 0.4 ? 0xe6f2f6 : 0x9cc3d0, size: 0.07 + 0.16 * Math.random() ** 2, life: t, grow: 0.7, normal: true, opacity: 0.75, grav: -2, vel: new THREE.Vector3((o.x - x) * 0.5 / t - Math.sin(a) * swirl * 0.4, Math.min(9, 1.5 + up * 0.8), (o.z - z) * 0.5 / t + Math.cos(a) * swirl * 0.4) });
    }
    return true;
  }
  // magic into the water: it is pressed away, thrown up and comes back in waves, the bed is dug, and fire goes out in steam, lightning
  // runs over it, frost holds the waves as they stood. True if there was a lake
  douse(at, r, kind, again = false, { great = false, deep = 0, quiet = false } = {}) {
    const lies = this.wet(at);
    if (!lies) return false;
    if (!again && !great && this.time - (this.dousedAt ?? -9) < 0.1) return true;
    this.dousedAt = this.time;
    const now = POND.at?.(at.x, at.z) || lies, w = { level: now.level, y: now.y }, body = Math.min(1, (w.level - w.y) / 0.5);
    if ((this.on || this.chaos?.on) && r > 0.55) G.scenery?.water?.strike?.(at.x, at.z, great ? r : Math.min(3.2, r * 1.15), { kind, born: this.time, shallows: !!this.chaos?.on, soft: quiet, force: kind === 'wind' ? 0.7 : 1, depth: kind === 'wind' || kind === 'ice' || quiet && !great ? 0 : great ? Math.min(6, Math.max(deep, r * 0.42)) : Math.min(1.2, 0.34 * r) });
    this.shards(at, r, w.level);
    if (quiet) return true;
    if (great) this.fountain(at, r, w, body, kind);
    if (body < 0.2) return true;
    const glow = (p, o) => this.waterGlow(p, o), V = (x, y, z) => new THREE.Vector3(x, y, z), R = () => Math.random() - 0.5, big = Math.min(2.4, 0.5 + r);
    G.scenery?.water?.ripple(at.x, at.z, Math.min(1.6, 0.6 + 0.5 * r)); G.scenery?.water?.ripple(at.x + 0.3 * R(), at.z + 0.3 * R(), 0.6);
    if (!great) G.scenery?.throwUp?.(at.x, at.z, w.level, Math.min(1.7, 0.45 + 0.42 * r), Math.min(1.1, 0.25 + 0.3 * r));
    if (kind === 'fire' || kind === 'holy') for (let i = 0; i < 12; i++) glow(V(at.x + R() * r, w.level + 0.5 * big, at.z + R() * r), { color: 0xe4eaec, size: 0.7 * big, life: 1.4 + Math.random(), grow: 2.4, normal: true, opacity: 0.32, grav: -0.5, vel: V(R() * 0.8, 0.9 + Math.random(), R() * 0.8) });
    if (kind === 'ice') for (let i = 0; i < 9; i++) glow(V(at.x + R() * r * 2, w.level + 0.08, at.z + R() * r * 2), { color: 0xd8f0fa, size: 0.6 * big, life: 1.8, grow: 1.8, normal: true, opacity: 0.28, grav: 0, vel: V(R() * 0.7, 0.1, R() * 0.7) });
    if (kind === 'thunder') for (let i = 0; i < 26; i++) { const a = Math.random() * 6.283, d = Math.random() * r * 2.4; glow(V(at.x + Math.cos(a) * d, w.level + 0.03, at.z + Math.sin(a) * d), { color: i % 3 ? 0x9fc4ff : 0xffffff, size: 0.05 + 0.1 * Math.random(), life: 0.12 + 0.4 * Math.random(), grow: 0.4, grav: 0, vel: V(Math.cos(a) * 3, 0.1, Math.sin(a) * 3) }); }
    this.sound(V(at.x, w.level, at.z), 'Water3', 75);
    return true;
  }
  // a great blast in a lake: a wall of water all round and a pillar in the middle, spray hanging over it, mud and stones of the bed
  fountain(at, r, w, body, kind) {
    const V = (x, y, z) => new THREE.Vector3(x, y, z), R = () => Math.random() - 0.5, k = Math.min(1, r / 8), c = new THREE.Color();
    if (body > 0.15) {
      G.scenery?.throwUp?.(at.x, at.z, w.level, (1.6 + 2.6 * k) * (0.5 + 0.5 * body), r * 0.62);
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + r, d = r * 0.45; G.scenery?.throwUp?.(at.x + Math.cos(a) * d, at.z + Math.sin(a) * d, w.level, (0.9 + 1.7 * k) * (0.6 + 0.5 * Math.random()) * body, r * 0.2); }
      for (let i = 0; i < 40 + 44 * k; i++) {
        const a = Math.random() * 6.283, d = Math.random() * r * 0.9, up = 2 + (4 + 7 * k) * Math.random();
        this.waterGlow(V(at.x + Math.cos(a) * d, w.level + 0.4, at.z + Math.sin(a) * d), { color: kind === 'dark' ? 0x8d93a6 : 0xe2edf1, size: 1.1 + r * 0.32 * Math.random(), life: 1.1 + 1.5 * Math.random(), grow: 1.9, normal: true, opacity: 0.55, grav: 3.4, vel: V(Math.cos(a) * (0.6 + 2 * Math.random()), up, Math.sin(a) * (0.6 + 2 * Math.random())) });
      }
    }
    this.debris ||= this.makeDebris(this.combat.root);
    for (let i = 0, n = 16 + 34 * k; i < n; i++) {
      const a = Math.random() * 6.283, d = Math.random() * r * 0.6, out = 1 + (3 + 3 * k) * Math.random(), m = 0.6 + 0.5 * Math.random(), s = i % 4 ? [86, 72, 54] : [104, 100, 94];
      this.debris.throwBlock(V(at.x + Math.cos(a) * d, w.level + 0.15, at.z + Math.sin(a) * d), V(Math.cos(a) * out, 4 + (4 + 5 * k) * Math.random(), Math.sin(a) * out), 0.06 + 0.42 * Math.random() ** 3, c.setRGB(s[0] / 255 * m, s[1] / 255 * m, s[2] / 255 * m, THREE.SRGBColorSpace), 8, 'rock');
    }
    if (kind === 'fire' || kind === 'holy') for (let i = 0; i < 26; i++) { const t = 0.25 + i * 0.11; (this.steam ||= []).push({ born: this.time, at: this.time + t, x: at.x + R() * r * 1.5, z: at.z + R() * r * 1.5, y: w.level, s: r }); }
    this.sound(V(at.x, w.level, at.z), 'Dive', 95);
  }
  // ice that burst just now: lumps and splinters of it, which float
  shards(at, r, level) {
    const n = Math.min(46, (G.scenery?.water?.burst || 0) * 0.7), c = new THREE.Color();
    if (n < 1) return;
    G.scenery.water.burst = 0;
    this.debris ||= this.makeDebris(this.combat.root);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * r, m = 0.85 + 0.15 * Math.random();
      this.debris.throwBlock(new THREE.Vector3(at.x + Math.cos(a) * d, level + 0.2, at.z + Math.sin(a) * d), new THREE.Vector3(Math.cos(a) * 3 * Math.random(), 3 + 5 * Math.random(), Math.sin(a) * 3 * Math.random()), 0.12 + 0.5 * Math.random() ** 2, c.setRGB(0.66 * m, 0.84 * m, 0.93 * m, THREE.SRGBColorSpace), 8, i % 3 ? 'rock' : 'board');
      const D = this.debris, b = D.blocks?.[(D.next + D.max - 1) % D.max];
      if (b) b.floats = true;
    }
    this.sound(new THREE.Vector3(at.x, level, at.z), 'Ice4', 90);
  }
  // Delayed steam follows the impact clock, even after newer hits.
  waterGlow(pos, options, born = this.time) {
    const sprite = this.combat.spawnGlow?.(pos, options);
    if (sprite) sprite.waterBorn = born;
  }
  // steam off water that something hot went into, for a while
  steaming() {
    this.steam = this.steam.filter(o => {
      if (o.at > this.time) return true;
      this.waterGlow(new THREE.Vector3(o.x, o.y + 0.3, o.z), { color: 0xe8eef0, size: 1.1 + o.s * 0.22, life: 2.2 + Math.random(), grow: 2.3, normal: true, opacity: 0.3, grav: -0.5, vel: new THREE.Vector3((Math.random() - 0.5) * 0.9, 1.3 + Math.random(), (Math.random() - 0.5) * 0.9) }, o.born);
      return false;
    });
  }
  // a plate broken: earth, and some of what grew on it
  crumbs(o, hard) {
    const c = new THREE.Color(), v = new THREE.Vector3(), p = new THREE.Vector3(), k = Math.min(1.5, 0.6 + 0.4 * hard);
    this.debris ||= this.makeDebris(this.combat.root);
    for (let i = 0, n = Math.round(6 + 10 * o.r); i < n; i++) {
      const rgb = i % 3 ? underOf(o.rgb) : o.rgb, d = 0.7 + 0.5 * Math.random();
      this.debris.throwBlock(p.set(o.p.x + (Math.random() - 0.5) * o.r, o.p.y + 0.1, o.p.z + (Math.random() - 0.5) * o.r), v.set((Math.random() - 0.5) * 3 * k, (0.6 + 1.6 * Math.random()) * k, (Math.random() - 0.5) * 3 * k), 0.06 + 0.2 * Math.random() * Math.min(1, o.r * 1.5), c.setRGB(rgb[0] / 255 * d, rgb[1] / 255 * d, rgb[2] / 255 * d, THREE.SRGBColorSpace));
    }
    if (o.r > 0.3) this.combat.spawnGlow?.(o.p.clone(), { color: 0x6a5a48, size: 0.5, life: 0.6, grow: 2, normal: true, grav: -0.4, opacity: 0.3 });
  }
  // ---- what kind of magic did it ---------------------------------------------------------------------------
  // the ground marked, whether it is dug or not (a breath of fire, a spell that ends at someone's feet)
  scorch(at, r, obj) {
    const kind = groundKind(obj);
    if (!kind || !this.on || !G.view?.mesh) return;
    this.blood = shotStyle(obj) === 'blood';
    this.stain(at, r * 1.15, kind);
    // (a beam or a breath is asked for at many spots at once: the first is heard and seen most)
    if (this.wet(at)) { const soon = this.time - (this.dousedAt ?? -9) < 0.1; this.douse(at, r, kind, soon, { quiet: soon }); return; }
    const f = G.floorAt(at.x / T - 0.5, at.z / T - 0.5);
    if ((at.y ?? f) - f > 2.6 || this.scars.some(s => s.kind === kind && this.time - s.born < 0.4 && s.r >= r * 0.9 && Math.hypot(s.x - at.x, s.z - at.z) < s.r * 0.7)) return;
    this.mark(at, r, kind);
  }
  // a cut in the ground, r m long each way, along `way` (rad), of so many lines
  gash(at, r, way, lines = 1) {
    if (!this.on || !G.view?.mesh || POND.at?.(at.x, at.z)) return;
    const a = ((way % 6.2832) + 6.2832) % 6.2832;
    this.mark({ x: at.x, z: at.z }, r, 'gash', undefined, lines * 10 + a);
  }
  // what stands about a place takes on the look of the magic that struck there (world/stains.js); looks only
  stain(at, r, kind = this.kind) {
    if (!kind || !this.on || !G.solidTopAt) return;
    const x = cellOf(at.x), y = cellOf(at.z), n = Math.min(3, Math.ceil(r / T)), floor = G.floorAt(at.x / T - 0.5, at.z / T - 0.5);
    let near = false;
    for (let j = -n; j <= n && !near; j++) for (let i = -n; i <= n && !near; i++) near = this.solid(x + i, y + j) || !!G.sandbox?.works?.has(x + i, y + j);
    if (!near) for (const p of this.combat.breakables?.near?.(at.x / T - 0.5, at.z / T - 0.5, n) || []) if (p.tall) { near = true; break; }
    if (near) this.stains = stain(this.stains, { x: at.x, y: Math.max(at.y ?? floor, floor + 0.7), z: at.z, r, kind, born: this.time });
  }
  mark(at, r, kind, env = this.groundEnv(), seed = undefined) { this.works.finish(); whole(this.marking(at, r, kind, env, seed)); }
  *marking(at, r, kind, env, seed = undefined, defer = false) {
    const cx = cellOf(at.x), cy = cellOf(at.z), dug = env.floor(at.x, at.z), floor = dug ?? (G.map.validW(cx, cy) ? this.ground(cx, cy) : null);
    if (floor === null || dug === null && env.beside(cx, cy, floor) !== 'keep') return;
    this.scars = scar(this.scars, { x: at.x, z: at.z, floor, r, kind, born: this.time, blood: this.blood, seed, soil: kind === 'gash' ? underOf(this.tone(at.x, at.z)) : null });
    if (defer) {
      this.refreshMarks();
      this.paintSoon();
    } else yield* this.scarring(env);
  }
  // a second into a map the shaders of all kinds are made ready, beside the game: once for each sort of light there is
  warmUp(dt) {
    if ((this.settled = (this.settled || 0) + dt) < 1 || !G.shaders) return;
    this.warm = G.view?.mesh; this.settled = 0;
    this.jobs.warm();
    if (!this.samples) {
      this.samples = samples();
      const map = new THREE.CanvasTexture(document.createElement('canvas'));
      for (const m of [chunkMaterial(map), chunkMaterial(), earthOf()]) this.samples.add(new THREE.Mesh(this.samples.children[0].geometry, m));
      const preview = new THREE.Mesh(impactGrid([], null), earthOf(true));
      preview.receiveShadow = true;
      this.samples.add(preview);
      this.samples.add(new THREE.Mesh(crownGeometry(), waterSkin()), new THREE.InstancedMesh(this.samples.children[0].geometry, dropSkin(), 1));
      if (G.three.renderer.isWebGPURenderer) {
        // These otherwise compile on the first destructive hit, including
        // the single-sample variants in the planar reflection.
        const effects = new THREE.Group();
        for (const splash of this.samples.children.slice(-2)) splash.userData.reflectBlast = true;
        new FloorMarker(effects, {shape:'circle', r:1});
        Glows.sample(effects, map);
        VisualDebris.sample(effects);
        effects.add(new THREE.Sprite(new THREE.SpriteMaterial({map, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending})));
        for (const tex of [null,map]) {
          const chip = new THREE.Mesh(this.samples.children[0].geometry,chunkMaterial(tex));
          chip.receiveShadow = true; chip.userData.blastShadow = true;
          effects.add(chip);
        }
        effects.traverse(o => { if (o.material) o.userData.reflectBlast = true; });
        this.samples.add(effects);
      }
      // (as they will be in the scene, or these are other shaders than the ones drawn; kept, so that none is made twice)
      this.samples.traverse(o => { if (o.material) G.worldTone?.patch(o.material); });
    }
    G.shaders.ahead(this.samples, G.three.scene, G.three.camera);
  }
  // the sheets of those there are; one whose ground was dug since is laid again
  layScars(env = null) { whole(this.scarring(env)); }
  // Remove superseded sheets right away. Otherwise a burn can hang over
  // the new hole while its replacement is waiting for the radial cuts.
  refreshMarks() {
    setMarks(this.scars); this.singe();
    for (const [s, sheet] of this.sheets) if (!this.scars.includes(s)) this.lift(s, sheet);
  }
  *scarring(env = null) {
    if (this.waits) { this.waits.scars = true; return; }
    this.refreshMarks();
    for (const s of this.scars) {
      const reach = s.r * SCARS[s.kind].wide, near = this.craters.filter(c => Math.hypot(c.x - s.x, c.z - s.z) < reach + spanOf(c) * PIT.rim), old = this.sheets.get(s);
      if (old && old.near.length === near.length && near.every((c, i) => c === old.near[i])) continue;
      env ||= this.groundEnv();
      const water = G.scenery?.water;
      const hasBank = water?.hasBank ? (x, z) => water.hasBank(x, z) : (x, z) => this.lay(x, z);
      const fine = new Map(), ok = (x, z) => {
        const cx = cellOf(x), cy = cellOf(z), k = cx * 65536 + cy;
        const bank = this.lay(x, z);
        if (bank) return Math.abs(bank.level + WATER.sunk - s.floor) < 0.55 && bank.level - bank.y < 0.6;
        if (!fine.has(k)) { const h = env.floor(x, z); fine.set(k, h === null ? env.beside(cx, cy, s.floor) === 'keep' : Math.abs(h - s.floor) < 0.05); }
        return fine.get(k);
      };
      // (up to a wall, or a ledge; before stairs and the like it fades out)
      const edges = new Map();
      const ends = (x, z) => {
        // Bank membership and dry permissions are cell properties. The
        // exact water depth still controls softness at each vertex in ok().
        const cx = cellOf(x), cy = cellOf(z), k = cx * 65536 + cy;
        if (!edges.has(k)) edges.set(k, !hasBank(x, z) && !ok(x, z) && env.beside(cx, cy, s.floor) === null);
        return edges.get(k);
      };
      // (asked once for a cell and those round it: that is further than the fading reaches)
      const still = new Map(), calm = (x, z) => {
        const cx = cellOf(x), cy = cellOf(z), k = cx * 65536 + cy;
        if (!still.has(k)) {
          let all = true;
          for (let i = -1; i <= 1 && all; i++) for (let j = -1; j <= 1 && all; j++) { const ax = (cx + i + 0.5) * T, az = (cy + j + 0.5) * T; all = !hasBank(ax, az) && !ends(ax, az); }
          still.set(k, all);
        }
        return still.get(k);
      };
      const g = yield* scarSheet(s, this.craters, ok, { lay: (x, z) => this.lay(x, z), ends, calm, hasBank, grid: G.map.grid, cellPermissions: true });
      if (old) { old.mesh.geometry.dispose(); old.mesh.geometry = g; old.near = near; continue; }
      const mesh = new THREE.Mesh(g, scarMaterial(s)), sheet = { mesh, near, extra: [], parts: [] };
      mesh.name = 'scar'; mesh.receiveShadow = true; mesh.renderOrder = -2;
      this.root.add(mesh);
      const up = standing(s, ok, (x, z) => { const b = this.lay(x, z), v = dip(this.craters, x, z); return b ? b.y + v * b.k : s.floor + v; }, (x, z) => this.tone(x, z));
      if (up) {
        const crown = new THREE.Mesh(up.geometry, standingMaterial(s.kind));
        crown.name = 'scar crown'; crown.castShadow = crown.receiveShadow = true;
        this.root.add(crown); sheet.crown = crown; sheet.parts = up.parts; sheet.extra.push(crown);
      }
      const bowl = s.kind === 'water' && this.craters.find(c => !c.half && Math.hypot(c.x - s.x, c.z - s.z) < c.r * 0.5), wet = bowl && pool(s, bowl, this.craters);
      if (wet) { sheet.pool = poolMesh(wet, bowl.x, bowl.z); sheet.pool.renderOrder = 2; this.root.add(sheet.pool); sheet.extra.push(sheet.pool); }
      this.sheets.set(s, sheet);
    }
  }
  // the grass along the branches of a lightning's mark
  singe() {
    const burns = this.scars.filter(s => s.kind === 'thunder'), k = burns.map(s => `${s.x},${s.z},${s.r}`).join(), meadow = G.scenery?.meadow;
    if (!meadow || k === (meadow.burns || '')) return;
    meadow.burns = k;
    meadow.singe(burns.map(s => { const b = boltOf(s.seed), R = s.r * SCARS.thunder.wide; return { x: s.x, z: s.z, r: R, at: (x, z) => scorchAt(b, (x - s.x) / R, (z - s.z) / R) }; }));
  }
  lift(s, sheet) {
    for (const m of [sheet.mesh, ...sheet.extra]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.sheets.delete(s);
  }
  // they cool, melt and dry; smoke, sparks, cold and dark breath over the fresh ones
  age(dt) {
    for (const [s, sheet] of this.sheets) {
      const old = this.time - s.born, u = sheet.mesh.material.userData.scar, lasts = SCARS[s.kind].lasts;
      u.age.value = old; u.now.value = this.time % 1000;
      if (sheet.crown && s.kind === 'ice') { const k = Math.min(1, old * 3.2) * (1 - Math.min(1, Math.max(0, (old - lasts * 0.5) / (lasts * 0.45)))); sheet.crown.position.y = s.floor * (1 - k); sheet.crown.scale.y = Math.max(0.001, k); sheet.crown.visible = k > 0.01; }
      if (sheet.pool) { const k = Math.min(1, old * 0.8) * (1 - Math.min(1, Math.max(0, (old - lasts * 0.55) / (lasts * 0.45)))); sheet.pool.userData.now.value = this.time % 1000; sheet.pool.material.opacity = 0.72 * k; sheet.pool.visible = k > 0.01; }
      if (lasts && old > lasts) { this.scars = this.scars.filter(o => o !== s); this.lift(s, sheet); setMarks(this.scars); continue; }
      this.breathe(s, old, dt);
    }
  }
  breathe(s, old, dt) {
    const often = { fire: [9, 7], ice: [7, 3.5], thunder: [1.4, 26], dark: [6, 6], holy: [4, 7], poison: [9, 4], wind: [1.2, 9], water: [1, 7] }[s.kind];
    if (!often || old > often[0] || Math.random() > often[1] * dt * Math.min(1.6, s.r)) return;
    const a = Math.random() * 6.283, d = Math.sqrt(Math.random()) * s.r, up = new THREE.Vector3((Math.random() - 0.5) * 0.5, 1, (Math.random() - 0.5) * 0.5);
    const at = new THREE.Vector3(s.x + Math.cos(a) * d, 0, s.z + Math.sin(a) * d);
    at.y = G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 0.12;
    const spark = (color, size, life) => this.combat.spawnGlow?.(at, { color, size, life, grow: 0.4, grav: -1.4, vel: up.multiplyScalar(1.2 + Math.random()) });
    const smoke = (color, size, opacity, life = 1.6) => this.combat.spawnGlow?.(at, { color, size, life, grow: 2.2, normal: true, grav: -0.5, opacity, vel: up.multiplyScalar(0.55) });
    if (s.kind === 'fire') { if (Math.random() < 0.45) spark(0xff8a30, 0.08, 1); else smoke(0x2a2522, 0.6, 0.3); }
    else if (s.kind === 'ice') smoke(0xcfe6f2, 0.8, 0.16, 2);
    else if (s.kind === 'thunder') { if (Math.random() < 0.7) spark(0x9ab8ff, 0.16 + 0.2 * Math.random(), 0.16); else smoke(0x403c44, 0.5, 0.25); }
    else if (s.kind === 'dark') { if (Math.random() < 0.5) spark(s.blood ? 0xb01020 : 0x7a35d8, 0.12, 1.1); else smoke(0x120a18, 0.7, 0.35); }
    else if (s.kind === 'holy') spark(0xffe2a0, 0.09, 1.3);
    else if (s.kind === 'poison') smoke(0x6f8a24, 0.5, 0.2);
    else smoke(s.kind === 'wind' ? 0x9a8868 : 0x9fb0b4, 0.7, 0.2);
  }
  // ice and slabs that stand there break where someone treads, strikes or blasts. hit(x, z, y, r): is it so
  crunch(hit) {
    let n = 0;
    for (const [s, sheet] of this.sheets) {
      if (!sheet.parts.length || !sheet.crown.visible) continue;
      const left = sheet.parts.filter(p => !hit(p.x, p.z, p.y, p.r));
      if (left.length === sheet.parts.length) continue;
      const pos = sheet.crown.geometry.getAttribute('position'), c = new THREE.Color();
      this.debris ||= this.makeDebris(this.combat.root);
      for (const p of sheet.parts) if (!left.includes(p)) {
        for (let i = p.from; i < p.to; i++) pos.setXYZ(i, p.x, s.floor - 1, p.z);
        for (let i = 0; i < 7; i++) this.debris.throwBlock(new THREE.Vector3(p.x + (Math.random() - 0.5) * p.r, p.y + 0.1 + 0.5 * Math.random(), p.z + (Math.random() - 0.5) * p.r), new THREE.Vector3((Math.random() - 0.5) * 3, 1 + 2 * Math.random(), (Math.random() - 0.5) * 3),
          0.07 + 0.16 * Math.random() * Math.min(1.5, p.r * 2 + 0.4), c.setRGB(p.rgb[0] / 255, p.rgb[1] / 255, p.rgb[2] / 255, THREE.SRGBColorSpace), 6, s.kind === 'ice' ? 'ice' : 'rock');
        if (n++ < 2) this.sound(new THREE.Vector3(p.x, p.y, p.z), s.kind === 'ice' ? 'Ice5' : 'Earth3', 45);
      }
      sheet.parts = left; pos.needsUpdate = true;
    }
    return n;
  }
  // (cut: a blade does it, which goes through what lies there - breakables.js swing)
  swipe(hitTest, cut = false) { if (!cut) this.chunks?.strike(hitTest); return this.sheets.size ? this.crunch((x, z, y, r) => hitTest({ x, z, y: y - 0.1, r: 0.25 + r * 0.5, h: 1.25 })) : 0; }
  // the ground itself comes up round a place in lumps (a black hole - great-spells.js)
  clods(at, reach, n, obj = null) {
    if (!this.on || !G.view?.mesh) return;
    const env = this.groundEnv(), kind = groundKind(obj), v = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    this.debris ||= this.makeDebris(this.combat.root);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, d = reach * (0.25 + 0.75 * Math.sqrt(Math.random())), x = at.x + Math.cos(a) * d, z = at.z + Math.sin(a) * d, h = env.floor(x, z);
      if (h === null) continue;
      const k = Math.random() < 0.5 && isLoose(this.tone(x, z)) ? this.tone(x, z) : stained(underOf(this.tone(x, z)), Math.random() < 0.3 ? kind : null), dark = 0.7 + 0.4 * Math.random();
      this.debris.throwBlock(p.set(x, G.floorAt(x / T - 0.5, z / T - 0.5) + 0.12, z), v.set(-Math.cos(a) * 1.5, 2.6 + 2 * Math.random(), -Math.sin(a) * 1.5), 0.05 + 0.3 * Math.random() ** 3, c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace).multiplyScalar(dark));
      if (i % 4 === 0) this.combat.spawnGlow?.(p.clone(), { color: 0x6a5a48, size: 0.6, life: 0.7, grow: 2, normal: true, grav: -1.5, opacity: 0.3 });
    }
  }
  bankTile(t) {
    const water = G.scenery?.water;
    return t.shore && water?.previewBanks && water.spots.has(t.cx + t.cy * water.w);
  }
  // Publish the blast footprint before the detailed plots finish. The live
  // surface stays out of history so the blow is never applied twice.
  openGround(at, radius, cut = null, { great = false, shock = false, kind, deep = 0, level = false } = {}) {
    if (!this.on || this.repair || !G.view?.mesh) return null;
    const env = this.groundEnv(true);
    if (this.wet(at) && !floodedFloor(env, at)) return null;
    env.great = great; env.shock = shock; env.level = level;
    // Use the same nearby floor as the queued edit for impacts on a wall.
    if (great && env.floor(at.x, at.z) === null) at = this.beside(at, 0.9, env) || at;
    const sand = !great && env.floor(at.x, at.z) !== null && stuffOf(this.tone(at.x, at.z)) === 'sand';
    const had = sand ? -dip(this.craters, at.x, at.z) : 0;
    let plan = cut ? planTrench(at.x, at.z, {
      way: cut.way, half: Math.min(sand ? 3 : 1.4, cut.half), r: sand ? Math.min(1, widened(radius, had)) : Math.min(0.55, radius),
      depth: sand ? cut.depth : Math.min(0.45, cut.depth ?? radius), bow: cut.bow, lean: cut.lean,
    }, env) : planCrater(at.x, at.z, great ? radius :
      sand ? widened(radius * (SCARS[kind]?.dig || 1), had) : Math.min(1.65, radius), env);
    if (!plan && great) {
      const by = this.nearest(at, Math.min(radius, shock ? 28 : GREAT.most) * 0.75, env);
      if (by) plan = planCrater(by.x, by.z, Math.max(1.6, radius - by.d * 0.7), env);
    }
    if (!plan) return null;
    if (!cut && (great || sand)) shapeDepth(plan, SCARS[kind], deep, level ? -dip(this.craters, plan.x, plan.z) : null);
    this.soilOf(plan);
    if (env.exposed.length) plan.exposed = env.exposed;
    // Another blast can hit a crater that is already below ordinary bedrock.
    if (!cut && radius > PIT.most) plan.deepBed = true;
    this.contacts.add(plan);
    this.contactChanged = true;
    return plan;
  }
  closeGround(plan) {
    if (!this.contacts.delete(plan)) return;
    this.appliedContacts = null;
    this.contactChanged = true;
    if (!this.contacts.size && this.contactLand) this.cancelContacts();
  }
  // The full mesh is built from the last committed tiles. Only hide plots
  // replaced by the live cut, so an overlapping edit can finish independently.
  removeContacts() {
    if (!this.contactLand) return;
    for (const mesh of this.contactMeshes) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    for (const mesh of this.hiddenGround) mesh.visible = true;
    this.appliedContacts = this.contactLand = this.contactMeshes = this.hiddenGround = null;
    this.contactChanged = true;
  }
  cancelContacts() {
    this.contacts.clear(); this.yieldedForHit = false;
    if (this.contactLand) {
      this.removeContacts();
      G.scenery?.water?.previewBanks?.(landOf(this.craters), this.contacts);
      this.show();
    }
    if (!this.craters.length) this.unearth();
  }
  showContacts() {
    if (!this.contactChanged) return;
    // Appending an impact only needs the new displacement. A commit or
    // cancellation invalidates this prefix and rebases the remaining hits.
    const applied = this.appliedContacts, previous = this.contactLand;
    this.removeContacts();
    this.contactChanged = false;
    if (!this.contacts.size) return;
    const base = landOf(this.craters);
    let land = applied ? previous : base, wide = false;
    for (const plan of this.contacts) {
      wide ||= isGreat(plan);
      if (applied?.has(plan)) continue;
      land = isGreat(plan) ? land.impact(plan) : whole(land.with(plan));
    }
    G.scenery?.water?.previewBanks?.(land, this.contacts);
    this.ensureEarth();
    this.appliedContacts = new Set(this.contacts);
    this.contactLand = land; this.hiddenGround = []; this.contactMeshes = [];
    const hide = key => {
      const old = this.earth.userData.plots.get(key);
      if (old) { old.visible = false; this.hiddenGround.push(old); }
    };
    const add = mesh => {
      mesh.receiveShadow = true; mesh.matrixAutoUpdate = false;
      this.earth.add(mesh); this.contactMeshes.push(mesh);
    };
    if ((wide || this.gridPlots) && G.three?.renderer?.capabilities?.maxVertexTextures !== 0) {
      // Include unchanged neighbours in a replaced plot, leaving distant
      // meshes alone. Vertex displacement puts these outside the unit grid.
      const touched = new Set();
      for (const [id, t] of land.tiles) {
        if (base.tiles.get(id) === t) continue;
        // Committed grid plots already sample this frame's displacement.
        // Only changed coverage, material ownership or floor needs a mesh.
        const old = this.tiles.get(id);
        if (t.none || this.bankTile(t)) {
          if (!old) continue;
        } else if (old?.patch && old.patch.floor === t.floor) continue;
        touched.add(plot(t.cx, t.cy));
      }
      for (const key of touched) hide(key);
      if (touched.size) {
        const tiles = [];
        for (const t of land.tiles.values()) if (!t.none && touched.has(plot(t.cx, t.cy)) && !this.bankTile(t)) tiles.push(t);
        if (tiles.length) {
          const mesh = new THREE.Mesh(impactGrid(tiles, (x, z) => this.tone(x, z)), this.impactSoil ||= earthOf(true));
          mesh.frustumCulled = false;
          add(mesh);
        }
      }
    } else {
      for (const [key, geometry] of whole(this.groundMeshes(land, new Map(this.tiles), false))) {
        hide(key);
        if (geometry) add(new THREE.Mesh(geometry, this.soil));
      }
    }
    this.show();
  }
  // several at once: the ground is laid anew only when all of them are dug
  together(fn) {
    if (this.waits) { fn(); return; }
    this.works.finish();
    const w = this.waits = {};
    try { fn(); } finally { this.waits = null; }
    if (w.earth) this.layEarth();
    if (w.scars) this.layScars();
  }
  layEarth() { whole(this.laying(this.craters)); }
  // (the ground opens only when the earth under it is made)
  // then(): when it does
  *laying(list, then = null) {
    const tiles = this.works.busy ? new Map(this.tiles) : this.tiles;
    const land = yield* landing(list);
    this.remember(list, land);
    if (this.waits) { this.craters = list; then?.(); this.waits.earth = true; return; }
    const water = G.scenery?.water;
    // A recorded Land is immutable. Connectivity depends on that exact
    // floor and the authored banks, never on the current wave or waterline.
    const known = this.basins?.get(land);
    const cached = known?.water === water ? known?.edges : null;
    const flood = !cached && this.works.busy ? this.jobs.basin(water, land, list) : null;
    const made = yield* this.groundMeshes(land, tiles);
    // Keep the live contact surface in place while the worker finishes.
    // Give the worker one frame before repeating a large flood on the CPU.
    const edges = cached || (flood ? yield* this.jobs.result(flood, 1) : null);
    if (!cached && edges) (this.basins ||= new WeakMap()).set(land, { water, edges });
    // Commit water, mesh and collision together with a fresh budget if
    // preparing these plots has already used this slice.
    if (this.works.busy && flood) yield;
    this.removeContacts();
    this.tiles = tiles; this.craters = list; then?.(); this.show();
    G.scenery?.water?.dig?.(list, water === G.scenery?.water ? edges : null);
    this.installGround(made);
  }
  *groundMeshes(land, tiles, allowGrid = true) {
    const grid = G.map?.grid, tone = (x, z) => this.tone(x, z);
    // The water mesh owns the bank. Dry tiles can stay on the displaced
    // grid even when the same blast reaches a lake.
    const instanced = allowGrid && land.tiles.size >= LIMITS.terrainTiles &&
      (Math.max(grid?.w || 0, grid?.h || 0) + 1) * FINE < LAND.view &&
      G.three?.renderer?.capabilities?.maxVertexTextures !== 0 &&
      (!!G.scenery?.water?.previewBanks || !Array.from(land.tiles.values()).some(t => t.shore));
    const changed = yield* earthTiles(land, tone, (x, z) => this.lay(x, z), tiles, instanced, t => this.bankTile(t));
    const plots = new Map(), made = [];
    for (const [x, y] of changed) plots.set(plot(x, y), []);
    for (const t of tiles.values()) if (t.patch || t.idx.length) plots.get(plot(t.cx, t.cy))?.push(t.patch || t);
    // (each plot of it is a mesh of its own, so that a blow makes only what is about it anew)
    for (const [k, parts] of plots) {
      if (instanced && parts.length) {
        const g = impactGrid(parts, tone);
        // The local grid is displaced into world space in the vertex shader.
        const bounds = new THREE.Box3(), p = new THREE.Vector3();
        for (const { cx, cy, floor } of parts) {
          bounds.expandByPoint(p.set(cx * T, floor - 20, cy * T));
          bounds.expandByPoint(p.set((cx + 1) * T, floor + 3, (cy + 1) * T));
        }
        g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
        made.push([k, g]);
      } else made.push([k, parts.length ? earthGeometry(parts) : null]);
      yield;
    }
    return made;
  }
  ensureEarth() {
    if (!this.earth) { this.earth = new THREE.Group(); this.earth.name = 'craters'; this.earth.userData.plots = new Map(); this.root.add(this.earth); }
    this.soil ||= earthOf();
  }
  installGround(made) {
    this.ensureEarth();
    const had = this.earth.userData.plots;
    for (const [k, g] of made) {
      let m = had.get(k);
      if (!g) { if (m) { m.removeFromParent(); m.geometry.dispose(); had.delete(k); } continue; }
      this.gridPlots = !!g.isInstancedBufferGeometry;
      const material = this.gridPlots ? this.impactSoil ||= earthOf(true) : this.soil;
      if (m) { m.geometry.dispose(); m.geometry = g; m.material = material; continue; }
      had.set(k, m = new THREE.Mesh(g, material)); m.receiveShadow = true; m.matrixAutoUpdate = false; this.earth.add(m);
    }
  }
  unearth() {
    if (!this.earth) return;
    this.earth.removeFromParent(); for (const m of this.earth.children) m.geometry.dispose();
    this.impactSoil?.dispose(); this.impactSoil = null;
    this.soil?.dispose(); this.soil = null; this.earth = null; this.gridPlots = false;
  }
  // the map's own floor is left out where it is gone: as far as a blade that still goes through it has come
  show(land = this.contactLand || landOf(this.craters)) {
    if (this.collectingSurface) { this.nextSurface = land; return; }
    const g = G.map?.grid, pc = G.map?.playerChar;
    showLand(land, { w: g?.w || 0, h: g?.h || 0, x: ((pc?.fx || 0) + 0.5) * T, z: ((pc?.fy || 0) + 0.5) * T, opening: (this.rips || []).filter(o => (o.c.open ?? 1) < 1) });
  }
  // the ground's own colour at a spot (its tile's middling one)
  tone(x, z) {
    const water = G.scenery?.water;
    if (water?.spots) {
      const cx = cellOf(x), cy = cellOf(z);
      const bank = cx >= 0 && cy >= 0 && cx < water.w && cy < water.h && water.spots.get(cx + cy*water.w);
      if (bank?.ground) return bank.ground;
    } else {
      const bank = this.lay(x, z);
      if (bank?.ground) return bank.ground;
    }
    const cx = cellOf(x), cy = cellOf(z), k = cellKey(cx, cy);
    let t = this.tones.get(k);
    if (!t) {
      const all = G.map.validW(cx, cy) ? this.palette(cx, cy) : [[96, 80, 60]];
      // palette() shares immutable layer combinations. Keep distinct
      // backing and border samples separate, even if the tile IDs match.
      const averages = this.toneAverages ||= new WeakMap();
      t = averages.get(all);
      if (!t) {
        t = [0, 1, 2].map(i => all.reduce((n, c) => n + c[i], 0) / all.length);
        averages.set(all, t);
      }
      this.tones.set(k, t);
    }
    return t;
  }

  // ---- blows on it ---------------------------------------------------------------------------------------
  env() {
    const m = G.map, mesh = G.view?.mesh, g = m.grid, exits = new Set((G.view?.analysis?.exits || []).map(e => cellKey(e.x, e.y)));
    // (a monster on the way can be run past; a boss there is a way shut)
    const fights = new Set((this.combat.enemies || []).filter(e => !e.boss).map(e => e.ev).filter(Boolean)), stop = new Set(exits), stands = new Set();
    for (const ev of m.eventList || []) {
      if (ev.erased || !ev.page) continue;
      stands.add(cellKey(ev.x, ev.y));
      if (this.chaos?.hides(ev)) continue;
      // (what stops one, or starts something as one steps on it: the walk round must not need to pass it)
      const scene = [1, 2].includes(ev.trigger) && (ev.list || []).some(c => c.code !== 0);
      if (!fights.has(ev) && (scene || ev.priorityType === 1 && !ev.through)) stop.add(cellKey(ev.x, ev.y));
    }
    const wall = (x, y) => m.validW(x, y) && !this.cell(x, y) && mesh.isSolid(x, y) && !mesh.isStackCell(x, y) && !mesh.isPit(x, y) &&
      mesh.solidHeight(x, y) >= 0.9 && !(mesh.lyingCells || []).includes(x + y * g.w);
    const step = (x, y, d) => {
      const nx = m.loopX ? m.wrapX(x + DIRS[d][0]) : x + DIRS[d][0], ny = m.loopY ? m.wrapY(y + DIRS[d][1]) : y + DIRS[d][1];
      return !stop.has(cellKey(nx, ny)) && m.playerEdgePassable(x, y, d) ? [nx, ny] : null;
    };
    return {
      step, wall, open: (x, y) => m.validW(x, y) && m.walkable(x, y) && !mesh.isSolid(x, y) && !mesh.isPit(x, y),
      busy: (x, y) => exits.has(cellKey(x, y)) || stands.has(cellKey(x, y)),
      level: (x, y) => G.floorAt(x, y) / T,
      joined: (a, b) => canWalk(a, b, step) && canWalk(b, a, step),       // (and back: a ledge one drops from is no way up)
    };
  }
  // the wall face a point lies on or just behind: { near, d, cell } - dir: the way the blow went (x, z)
  faceAt(at, dir, reach = 0.9) {
    const l = Math.hypot(dir.x, dir.z);
    if (l < 1e-4 || dir.y < 0 && -dir.y > l * 1.5) return null;
    const ux = dir.x / l, uz = dir.z / l;
    let last = null;
    for (let s = -1.1; s <= reach; s += 0.08) {
      const x = Math.round((at.x + ux * s) / T - 0.5), y = Math.round((at.z + uz * s) / T - 0.5);
      if (last && x === last[0] && y === last[1]) continue;
      if (last && this.solid(x, y) && !this.solid(...last)) {
        const dx = x - last[0], dy = y - last[1];
        if (Math.abs(dx) + Math.abs(dy) !== 1) return null;                 // (the very corner)
        if (at.y > (G.solidTopAt(x, y)) * T + 0.1) return null;             // (over it)
        return { near: last, cell: [x, y], d: dx > 0 ? 6 : dx < 0 ? 4 : dy > 0 ? 2 : 8 };
      }
      last = [x, y];
    }
    return null;
  }
  solid(x, y) { return (G.solidTopAt?.(x, y) ?? -Infinity) > -Infinity; }
  // obj: the skill or item it was, if any
  // line: { turn, thin, r } of a blade's stroke, which leaves a gash and no round hollow
  hit(at, dir, power, reach, obj = null, line = null, caster) {
    this.of(obj);
    if (obj && !line) this.stain(at, 0.45 + 0.2 * power);
    this.line = line;
    const res = this.into(at, dir, power, reach, caster, destructionOf(obj).type);
    this.line = null;
    return res;
  }
  // a blade over a wall's face: a gash along its stroke, no more than seen
  score(at, dir, line, reach = 0.9, power = 1) {
    if (this.chaos?.on) return this.chaos.ray(at, dir, reach, 0.65, power);
    if (!this.on || !G.view?.mesh) return false;
    const f = this.faceAt(at, dir, reach);
    if (!f || G.sandbox?.works?.has(...f.cell) || this.combat.breakables?.on && G.view.mesh.isBlock?.(...f.cell) || this.storied(f) || this.holes.some(h => h.choked && h.cells.some(c => c[0] === f.cell[0] && c[1] === f.cell[1]))) return false;
    const [dx, dy] = DIRS[f.d], face = { x: (f.near[0] + 0.5 + dx * 0.5) * T, z: (f.near[1] + 0.5 + dy * 0.5) * T }, spot = new THREE.Vector3(dx ? face.x : at.x, at.y, dy ? face.z : at.z);
    this.of(null); this.faceColours(f.cell, spot, [dx, dy]); this.line = line;
    const cut = this.bite(f.near, f.cell, f.d, spot, line.r); this.line = null;
    if (cut) { this.chips(f.cell, new THREE.Vector3(cut.x, cut.y, cut.z), [-dx, -dy], 14, 0.5); this.sound(spot, 'Hammer', 40); }
    return !!cut;
  }
  // something of the story's is to be seen on that wall
  storied({ near, cell }) { return (G.map.eventList || []).some(e => !e.erased && (e.characterName || e.tileId) && [near, cell].some(c => c[0] === e.x && c[1] === e.y)); }
  of(obj) { this.kind = groundKind(obj); this.blood = !!obj && this.kind === 'dark' && shotStyle(obj) === 'blood'; }
  into(at, dir, power, reach, caster, type = this.line ? 1 : 0) {
    if (power >= FEWEST && G.sandbox?.works?.hit(at, dir, power, reach, caster, type)) return true;       // (the sandbox's buildings - stoneworks.js)
    if (this.chaos?.on && this.chaos.ray(at, dir, reach ?? 0.9, 1.1, power, type, caster)) return true;
    if (this.chaos?.on && this.chaos.localFloor(G.map.wrapX(cellOf(at.x)), G.map.wrapY(cellOf(at.z))) && dir.y < 0 && at.y - G.floorAt(at.x / T - 0.5, at.z / T - 0.5) <= 0.3) return this.chaos.dentAt(at, power, type, caster);
    if (!this.on || power < FEWEST || !G.view?.mesh) return false;
    const f = this.faceAt(at, dir, reach);
    // (a tile of loose stones is no wall of the map's: where none stood in the way there is nothing to hollow out)
    if (f && (G.sandbox?.works?.has(...f.cell) || this.combat.breakables?.on && G.view.mesh.isBlock?.(...f.cell))) return false;      // (nor is a table: breakables.js)
    if (f) return this.chaos?.on ? false : this.wear(f, at, power);
    // (none before it: into the ground, if that is where it went)
    if (!(dir.y < 0) || !G.floorAt || at.y - G.floorAt(at.x / T - 0.5, at.z / T - 0.5) > 0.3) return false;
    return !!this.crater(at, 0.3 + 0.22 * power, false, this.kind, { caster, type });
  }
  // Combine overlapping ground marks from repeated hits in one 0.2 s slice.
  // Keep this on the terrain queue, without flushing unrelated explosions.
  criticalDent(at, radius, type, caster) {
    if (!this.on || at.y > G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 1.5) return;
    const slot = Math.floor(this.time * 5);
    if (this.dents?.slot !== slot) this.dents = { slot, cells: new Set() };
    const key = cellKey(cellOf(at.x), cellOf(at.z));
    if (this.dents.cells.has(key)) return;
    this.dents.cells.add(key);
    this.craterSoon(at, radius, 'earth', { caster, type, quiet: true });
  }
  // a charged blow on the screen's view: at the wall before one, or, looking down, into the ground there
  swing(head, look, reach, power = 2) {
    this.of(null);
    if (G.sandbox?.works?.hit(head, look, power, reach)) return true;
    if (!this.on && !this.chaos?.on) return false;
    if (look.y > -0.6) return this.level(head, [head.y - 0.4], { x: look.x, y: 0, z: look.z }, power, reach);
    const down = (head.y - G.floorAt(head.x / T - 0.5, head.z / T - 0.5)) / -look.y;
    const p = head.clone().addScaledVector(look, down);
    if (this.chaos?.on && this.chaos.localFloor(G.map.wrapX(cellOf(p.x)), G.map.wrapY(cellOf(p.z)))) return this.chaos.dentAt(p, power, 1);
    return !!this.crater(p, 0.75 * Math.sqrt(power / 2));
  }
  // a blow at the height it is dealt, else at what is low before it: a desk, a ledge
  level(at, heights, dir, power, reach) {
    const low = G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 0.3;
    return [...heights, low].some(y => this.into(new THREE.Vector3(at.x, y, at.z), dir, power, reach));
  }
  // an explosion or spell at a spot: the nearest wall on each side within its reach
  blast(at, r, power = 3, obj = null, caster) {
    this.of(obj);
    if (r > 0) this.stain(at, Math.min(3, r));
    if (r > 0) this.chunks?.blast(at, r, power);
    if (r > 0 && this.sheets?.size) this.crunch((x, z, y, w) => Math.hypot(x - at.x, z - at.z) < r + w * 0.5);
    if (r > 0) G.sandbox?.works?.blast(at, r, power, caster, destructionOf(obj).type);
    if (!this.on || !(r > 0)) {
      if (this.chaos?.on && this.chaos.loop) this.chaos.blast(at, r, power, destructionOf(obj).type, caster);
      return;
    }
    const y = Math.max(at.y ?? 0, G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 0.8);
    if (this.chaos?.on) this.chaos.blast(at, r, power, destructionOf(obj).type, caster);
    else for (const [dx, dy] of Object.values(DIRS)) this.level(at, [y], { x: dx, z: dy }, power, Math.min(r, 3 * T));
    if ((at.y ?? 0) < y + 0.6) this.crater(at, 0.35 + r * 0.22 * power, false, this.kind, { caster, type: destructionOf(obj).type });
  }
  wear({ near, cell, d }, at, power) {
    const k = `${cellKey(...cell)}:${d}`;
    let w = this.worn.get(k);
    if (w && this.time - w.at < AGAIN) return false;
    // (one choked with its own stones already)
    if (this.holes.some(h => h.choked && h.cells.some(c => c[0] === cell[0] && c[1] === cell[1]))) return false;
    const plan = planBreach(near, d, this.env()), choked = !plan.cells && !!plan.shut;
    if (choked) Object.assign(plan, plan.shut);
    if (!w) this.worn.set(k, w = { near, cell, d, wear: 0, at: 0, since: this.time });
    w.at = this.time;
    const [dx, dy] = DIRS[d], face = new THREE.Vector3((near[0] + 0.5 + dx * 0.5) * T, 0, (near[1] + 0.5 + dy * 0.5) * T);
    face.y = G.floorAt(...near) + 1.25;
    // (where it was struck, a piece goes out of it)
    const spot = new THREE.Vector3(dx ? face.x : at.x, Math.max(at.y ?? face.y, face.y - 0.8), dy ? face.z : at.z);
    this.faceColours(cell, spot, [dx, dy]);
    // (something of the story's to be seen on it: only chips)
    const kept = plan.why === 'busy' && this.storied({ near, cell });
    const hollow = kept ? null : this.bite(near, cell, d, spot, this.line?.r || 0.24 + 0.13 * power);
    this.chips(cell, hollow ? new THREE.Vector3(hollow.x, hollow.y, hollow.z) : face, [-dx, -dy], hollow ? 10 + 8 * power : 5, hollow ? 0.5 + 0.1 * power : 0.5);
    this.sound(face, plan.cells ? 'Earth3' : 'Hammer', plan.cells ? 60 : 45);
    if (this.holes.length >= HOLE.max) this.close(this.holes.find(h => h.choked));
    if (!plan.cells || this.holes.length >= HOLE.max) { w.why = plan.why || 'full'; return false; }
    w.wear += power;
    if (w.wear < wallToughness(plan.cells.length + (plan.blind ? 2 : 0))) { this.crack(w, hollow || face, [dx, dy], hollow ? hollow.r * 4 : 0.6 + 1.5 * w.wear / wallToughness(plan.cells.length)); return true; }
    this.open(near, d, plan, face, w, choked);
    return true;
  }
  // one nobody can be in is wall again, for there to be room for another
  close(h) {
    if (!h) return;
    h.mesh.removeFromParent(); h.mesh.geometry.dispose(); h.mesh.material.dispose();
    this.holes = this.holes.filter(o => o !== h);
    this.changed();
  }

  // ---- it breaks -----------------------------------------------------------------------------------------
  get root() { return this.group ||= this.makeRoot(); }
  makeRoot() { const g = new THREE.Group(); g.name = 'breaches'; this.combat.root.add(g); return g; }
  // the stretch of even wall a cell's face is in: { x, z: its middle, nx, nz: the way it looks, lo, hi: along it, floor, top }
  stretch(near, cell, d) {
    const [dx, dy] = DIRS[d], sx = Math.abs(dy), sy = Math.abs(dx), top = G.solidTopAt(...cell), floor = G.floorAt(...near);
    const even = k => {
      const c = [cell[0] + sx * k, cell[1] + sy * k], n = [near[0] + sx * k, near[1] + sy * k];
      return this.solid(...c) && !this.solid(...n) && !this.cell(...c) && !this.cell(...n) && Math.abs(G.solidTopAt(...c) - top) < 0.3 && Math.abs(G.floorAt(...n) - floor) < 0.3;
    };
    let a = 0, b = 0;
    while (a > -2 && even(a - 1)) a--;
    while (b < 2 && even(b + 1)) b++;
    // (along it as planBite measures: side * (nz, -nx))
    const nx = -dx, nz = -dy, s = nz * sx - nx * sy, ends = [s * (a - 0.5) * T, s * (b + 0.5) * T];
    return { x: (cell[0] + 0.5 - dx * 0.5) * T, z: (cell[1] + 0.5 - dy * 0.5) * T, nx, nz, lo: Math.min(...ends), hi: Math.max(...ends), floor, top: top * T };
  }
  bite(near, cell, d, at, r) {
    const face = this.stretch(near, cell, d), plan = planBite(at, r, face, this.line);
    if (!plan) return null;
    const was = this.bites;
    this.bites = bite(was, plan, face);
    const made = this.bites.find(b => !was.includes(b)) || this.bites.find(b => Math.hypot(b.x - plan.x, b.y - plan.y, b.z - plan.z) < b.r * 0.9 + 0.1);
    if (made) { made.cell = cell; made.since ??= this.time; made.kind = this.kind || made.kind; }
    this.layBites();
    return made || null;
  }
  // the bowls of those there are, and no others
  layBites() {
    setBites(this.bites);
    for (const [b, mesh] of this.bowls) if (!this.bites.includes(b)) { mesh.removeFromParent(); mesh.geometry.dispose(); this.bowls.delete(b); }
    for (const b of this.bites) if (!this.bowls.has(b)) {
      const mesh = new THREE.Mesh(biteGeometry(b, this.palette(...b.cell).map(c => stained(c, b.kind))), this.stone ||= rubbleStone());
      mesh.name = 'bite'; mesh.receiveShadow = true;
      this.root.add(mesh); this.bowls.set(b, mesh);
    }
  }
  heal(whole) { const left = this.bites.filter(b => !whole(b)); if (left.length < this.bites.length) { this.bites = left; this.layBites(); } }
  crack(w, face, [dx, dy], size) {
    if (!w.mark) {
      w.mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      w.mark.rotation.y = Math.atan2(-dx, -dy);
      this.root.add(w.mark);
    }
    w.mark.position.set(face.x - dx * 0.02, face.y, face.z - dy * 0.02);
    w.mark.scale.setScalar(size);
  }
  open(near, d, plan, face, w, choked = false) {
    const [dx, dy] = DIRS[d], n = plan.cells.length, sx = face.x, sz = face.z;
    const tall = Math.min(...plan.cells.map(c => G.solidTopAt(...c) * T)), floor = G.floorAt(...near), open = tall - floor < HOLE.open;
    const hole = { since: this.time, near, far: plan.far, cells: plan.cells, way: [near, ...plan.cells, plan.far], line: [sx, sz, sx + dx * n * T, sz + dy * n * T],
      floor, end: choked ? floor : G.floorAt(...plan.far), choked, blind: !!plan.blind, high: open ? tall - floor : HOLE.high, open, tops: plan.cells.map(c => G.solidTopAt(...c) * T - floor), seed: 1 + (near[0] * 31 + near[1] * 17 + d) % 97 };
    hole.colours = this.palette(...plan.cells[0]);
    hole.mesh = new THREE.Mesh(new THREE.BufferGeometry(), rubbleStone());
    hole.mesh.name = 'breach'; hole.mesh.receiveShadow = hole.mesh.castShadow = true;
    this.root.add(hole.mesh);
    this.holes.push(hole);
    this.heal(b => { const l = hole.line, k = Math.min(1, Math.max(0, ((b.x - l[0]) * dx + (b.z - l[1]) * dy) / (n * T))); return Math.hypot(b.x - l[0] - dx * n * T * k, b.z - l[1] - dy * n * T * k) < b.r + HOLE.half; });
    // (nobody goes through a choked one: to all but the eye it is wall)
    if (!choked) for (const c of plan.cells) this.cells.set(cellKey(...c), hole);
    this.changed();
    this.unmark(w); this.worn.delete(`${cellKey(...w.cell)}:${d}`);
    this.chips(plan.cells[0], face, [-dx, -dy], 70, 1); this.chips(plan.cells[0], new THREE.Vector3(hole.line[2], face.y, hole.line[3]), [dx, dy], 40, 1);
    if (open) this.topple(hole, [dx, dy]);
    for (const [x, z] of [[hole.line[0], hole.line[1]], [hole.line[2], hole.line[3]]]) for (let i = 0; i < 4; i++) {
      this.combat.spawnGlow?.(new THREE.Vector3(x, floor + 0.4 + 0.5 * i, z), { color: 0x9a8f80, size: 1.2, life: 0.9, grow: 2.4, normal: true, grav: -0.3, opacity: 0.4, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.3, (Math.random() - 0.5) * 1.5) });
    }
    G.scenery?.gust(face, 5);
    this.sound(face, 'Earth9', 85); this.sound(face, 'Crash', 80);
    G.input?.haptic?.('right', 1, 260);
  }
  // what was over the hole comes down out of it, to both sides
  topple(hole, [dx, dy]) {
    const p = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color(), l = hole.line, n = Math.min(90, 26 * hole.cells.length * hole.high / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random(), side = (Math.random() - 0.5) * 1.7, out = a < 0.5 ? -1 : 1, k = hole.colours[Math.floor(Math.random() * hole.colours.length)];
      p.set(l[0] + (l[2] - l[0]) * a + dy * side, hole.floor + 1 + (hole.high - 1) * Math.random(), l[1] + (l[3] - l[1]) * a + dx * side);
      v.set(dx * out * 2.6 * Math.random() + dy * side, 1.2 * Math.random(), dy * out * 2.6 * Math.random() + dx * side);
      this.debris.throwBlock(p, v, 0.16 + 0.3 * Math.random(), c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.8 + 0.4 * Math.random()));
    }
  }
  // what is beside each hole now: more of the wall, a part of one, or nothing (tunnels.js); two side by side are one gap
  fit() {
    const cut = (x, y) => this.holes.some(o => o.cells.some(c => c[0] === x && c[1] === y));
    for (const h of this.holes) {
      const [x0, z0, x1, z1] = h.line, len = Math.hypot(x1 - x0, z1 - z0), ux = Math.round((z1 - z0) / len), uz = Math.round(-(x1 - x0) / len);
      const sides = [-1, 1].map(s => {
        const beside = h.cells.map(([x, y]) => this.solid(x + ux * s, y + uz * s) && !cut(x + ux * s, y + uz * s)), n = beside.filter(Boolean).length;
        return n === beside.length ? 'rock' : n ? 'thin' : 'air';
      });
      if (h.sides?.join() === sides.join()) continue;
      h.sides = sides;
      h.mesh.geometry.dispose(); h.mesh.geometry = tunnelGeometry(h, h.colours);
    }
  }
  changed() { this.fit(); setHoles(this.holes); clearEdgeCache(); }
  sound(at, name, volume) { G.audio?.playSe(G.seAt(name, volume, 90 + Math.random() * 20), at); }
  // the wall's own colours where it was struck, off the picture on that face
  faceColours(cell, at, [dx, dy]) {
    const k = cellKey(...cell);
    if (this.faces.has(k)) return;
    this.faces.set(k, null);
    const ray = new THREE.Raycaster(new THREE.Vector3(at.x - dx * 0.4, at.y, at.z - dy * 0.4), new THREE.Vector3(dx, 0, dy), 0, 0.8), walls = [];
    G.view.mesh.group?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.material?.userData?.billboard && !o.material?.userData?.picture && o.material?.map?.image?.getContext) walls.push(o); });
    const hit = ray.intersectObjects(walls, false).find(h => h.uv && Math.abs(h.face.normal.y) < 0.5);
    if (!hit) return;
    const img = hit.object.material.map.image, n = 24, cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, Math.round((((hit.uv.x % 1) + 1) % 1) * img.width) - n / 2, Math.round((1 - hit.uv.y) * img.height) - n / 2, n, n, 0, 0, n, n);
    const out = blocksOf(ctx.getImageData(0, 0, n, n).data, n, n, 4).map(b => [b.r, b.g, b.b]).filter(c => c[0] + c[1] + c[2] > 60);
    if (out.length > 3) this.faces.set(k, out);
  }
  colours(x, y) {
    const face = this.faces.get(cellKey(x, y));
    if (face) return face;
    // A large impact can touch thousands of identical tiles. Keep exact
    // autotile IDs and never share location-specific backing or wall faces.
    const mesh = G.view.mesh, grid = G.map.grid, base = grid.tile(x,y,0), top = grid.tile(x,y,1);
    const backed = mesh.backing?.has(x,y), key = base + top * 65536;
    const palettes = this.palettes ||= new Map();
    if (!backed && palettes.has(key)) return palettes.get(key);
    if (!this.paletteContext) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = TS;
      this.paletteContext = cv.getContext('2d', { willReadFrequently: true });
    }
    const ctx = this.paletteContext;
    ctx.clearRect(0,0,TS,TS);
    mesh.drawer.draw(ctx, base, 0, 0);
    mesh.drawer.draw(ctx, top, 0, 0);
    if (backed) ctx.drawImage(mesh.border.of(x, y).canvas, 0, 0);
    const out = blocksOf(ctx.getImageData(0, 0, TS, TS).data, TS, TS, 4).map(b => [b.r, b.g, b.b]).filter(c => c[0] + c[1] + c[2] > 60);
    const result = out.length ? out : [[112, 104, 96], [88, 82, 78]];
    if (!backed) palettes.set(key, result);
    return result;
  }
  chips(cell, at, [ox, oz], count, force, colours = this.palette(...cell), kind = 'rock') {
    this.debris ||= this.makeDebris(this.combat.root);
    const p = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const side = (Math.random() - 0.5) * 1.3 * force, k = colours[Math.floor(Math.random() * colours.length)];
      p.set(at.x + ox * 0.12 + oz * side, at.y + (Math.random() - 0.5) * 2 * force, at.z + oz * 0.12 + ox * side);
      v.set(ox * (1 + 3 * Math.random()) * force + (Math.random() - 0.5) * 2, 1 + 3 * Math.random() * force, oz * (1 + 3 * Math.random()) * force + (Math.random() - 0.5) * 2);
      this.debris.throwBlock(p, v, PX * (1.2 + 3.6 * Math.random() * (0.4 + 0.6 * force)), c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace), 6, kind);
    }
  }
  unmark(w) { if (w.mark) { w.mark.removeFromParent(); w.mark.geometry.dispose(); w.mark.material.dispose(); w.mark = null; } }
  // where one stands inside a hole now is wall again next time (a save, the setting turned off): the floor before it
  outside(x, y) { return this.chaos?.near(x, y) || this.cell(x, y)?.near || [x, y]; }
  // as it was a moment ago (`time` then, and the craters there were): the sandbox made whole. A hole with
  // anyone still in it stays
  // While the clock runs backwards keep the visible mesh and its collision together.
  // Work against a private tile cache. A newer request can discard an unfinished
  // surface without leaving half its tiles marked as already on screen.
  rewind(since) {
    this.cancelContacts();
    this.undo(since, null, true);
    if (this.repair) { this.repair.since = since; return; }
    // An unfinished forward blast must not spawn fresh turf while time runs backwards.
    if (!this.works.idle) this.works.drop();
    else if (!this.craters.some(c => c.born >= since) && !this.scars.some(s => s.born >= since)) return;
    const request = this.repair = { since };
    this.works.add(this.repairing(request), () => { this.repair = null; });
  }
  *repairing(request) {
    for (;;) {
      const since = request.since;
      const list = this.craters.filter(c => (c.born ?? -Infinity) < since);
      if (list.length !== this.craters.length) {
        this.still();
        if (!list.length) {
          this.craters = []; this.show(); this.tiles.clear(); G.scenery?.water?.dig?.([]); this.unearth();
        } else {
          if (!this.reuse(list)) yield* this.jobs.rebuild(list);
          if (request.since < since && list.some(c => c.born >= request.since)) continue;
          const work = this.laying(list);
          for (let step = work.next(); !step.done; step = work.next()) {
            yield step.value;
            if (request.since < since && list.some(c => c.born >= request.since)) { work.return(); break; }
          }
          if (this.craters !== list) continue;
        }
      }
      this.scars = this.scars.filter(s => s.born < request.since);
      if (this.craters.some(c => c.born >= request.since)) continue;
      const marks = this.scarring();
      while (!marks.next().done) {
        yield;
        if (this.craters.some(c => c.born >= request.since) || this.scars.some(s => s.born >= request.since)) break;
      }
      // The clock can cross many display samples without undoing another
      // edit. Only restart when the target actually invalidates a sheet.
      if (!this.craters.some(c => c.born >= request.since) &&
          !this.scars.some(s => s.born >= request.since)) return;
    }
  }
  undo(since, craters, playback = false) {
    this.dents = null;
    if (this.chaos && since < Infinity) this.chaos.undo(since);
    // (what is all to be whole again is not dug to its end first)
    if (since === -Infinity) { this.surfaces.length = 0; this.cancelContacts(); this.works.drop(); this.repair = null; } else if (!playback) this.works.finish();
    for (const [k, w] of this.worn) if (w.since >= since) { this.unmark(w); this.worn.delete(k); }
    const bodies = [G.map.playerChar, ...(this.combat.enemies || []).filter(e => e.alive)];
    const shut = this.holes.filter(h => h.since >= since && !bodies.some(b => this.cell(Math.round(b.fx), Math.round(b.fy)) === h));
    if (shut.length) {
      for (const h of shut) { h.mesh.removeFromParent(); h.mesh.geometry.dispose(); h.mesh.material.dispose(); for (const c of h.cells) this.cells.delete(cellKey(...c)); }
      this.holes = this.holes.filter(h => !shut.includes(h));
      this.changed();
    }
    this.heal(b => b.since >= since);
    if (since < Infinity) {
      if (this.steam?.length) this.steam = this.steam.filter(o => o.born < since);
      this.combat.rewindWaterFx?.(since);
    }
    G.scenery?.water?.mend?.(since, null, 0, playback);
    this.stains = this.stains.filter(s => s.born < since);
    if (playback) return;
    const marks = this.scars.length;
    this.scars = this.scars.filter(s => s.born < since);
    if (this.craters === craters) { if (marks > this.scars.length) this.layScars(); return; }
    this.craters = craters;
    this.still();
    if (craters.length) { this.reuse(craters); this.layEarth(); }
    else { this.show(); this.tiles.clear(); G.scenery?.water?.dig?.([]); this.unearth(); }
    this.layScars();
  }
  // the craters and hollows round a place filled in (a healing light - great-spells.js)
  fill(x, z, r) {
    this.chaos?.undo(-Infinity, t => {
      const a = this.chaos.loop ? G.map.nearX(t.x, x / T - 0.5) : t.x;
      const b = this.chaos.loop ? G.map.nearY(t.y, z / T - 0.5) : t.y;
      return Math.hypot((a + 0.5) * T - x, (b + 0.5) * T - z) <= r;
    });
    G.scenery?.water?.mend?.(0, { x, z }, r);
    this.heal(b => Math.hypot(b.x - x, b.z - z) <= r);
    this.scars = this.scars.filter(s => Math.hypot(s.x - x, s.z - z) > r);
    this.stains = this.stains.filter(s => Math.hypot(s.x - x, s.z - z) > r + s.r * 0.5);
    const left = this.craters.filter(c => Math.hypot(c.x - x, c.z - z) > r + (isGreat(c) ? c.r * 0.5 : 0));
    if (left.length < this.craters.length) this.undo(Infinity, left); else this.layScars();
  }
  clear({ step = false } = {}) {
    this.dents = null;
    this.jobs.close(); this.surfaces.length = 0; this.basins = null;
    this.cancelContacts(); this.works.drop(); this.repair = null; this.steam = null;
    G.scenery?.water?.mend?.(-Infinity);
    if (step && (this.holes.length || this.chaos)) {
      const pc = G.map?.playerChar;
      if (pc) {
        const x = Math.round(pc.fx), y = Math.round(pc.fy), near = this.chaos?.near(x, y) || this.cell(x, y)?.near;
        if (near) { pc.moveto(...near); G.player?.teleportTo?.(...near, pc.direction); }
      }
    }
    this.chaos?.dispose(); this.chaos = null; this.pendingChaos = null;
    for (const w of this.worn.values()) this.unmark(w);
    this.heal(() => true); this.stone?.dispose(); this.stone = null;
    for (const h of this.holes) { h.mesh.removeFromParent(); h.mesh.geometry.dispose(); h.mesh.material.dispose(); }
    const had = this.holes.length;
    if (this.craters.length) { this.craters = []; this.still(); this.show(); }
    this.unearth();
    this.chunks?.dispose(); this.chunks = null;
    this.stains = setStains([], 0);
    this.scars = []; setMarks([]); for (const [s, sheet] of [...this.sheets]) this.lift(s, sheet);
    this.sandTypes?.clear(); this.palettes?.clear(); this.tones.clear(); this.faces.clear(); this.tiles.clear();
    this.worn.clear(); this.holes = []; this.cells.clear();
    if (had) this.changed();
    this.group?.removeFromParent(); this.group = null;
    this.debris?.dispose(); this.debris = null;
  }
  // whoever walks through loose pieces kicks them, of whatever they are
  kick(dt) {
    const pc = G.map?.playerChar, was = this.trod;
    if (!pc || !(dt > 0) || !G.floorAt) return;
    const x = (pc.fx + 0.5) * T, z = (pc.fy + 0.5) * T;
    this.trod = { x, z };
    if (!was || Math.hypot(x - was.x, z - was.z) > 1) return;
    const vx = (x - was.x) / dt, vz = (z - was.z) / dt;
    if (Math.hypot(vx, vz) > 0.4) for (const d of [this.debris, this.combat.breakables?.debris, G.sandbox?.works?.debris]) d?.kick?.(x, G.floorAt(pc.fx, pc.fy), z, vx, vz);
    // (thin ice and loose slabs do not bear anyone)
    if (this.sheets.size && Math.hypot(vx, vz) > 0.4) this.crunch((px, pz, py, r) => Math.hypot(px - x, pz - z) < 0.3 + r * 0.5 || (this.combat.enemies || []).some(e => e.alive && e.battle && !(e.hover > 0.5) && Math.hypot((e.fx + 0.5) * T - px, (e.fy + 0.5) * T - pz) < 0.3 + r * 0.5));
  }
  update(dt, paused) {
    if (this.chaos && !this.chaos.on && (!G.terrain?.set || G.coop?.active || G.coop?.phantom)) {
      const sameMap = this.chaos.grid === G.map?.grid;
      this.clear({ step: sameMap });
      if (sameMap) this.startChaos();
    } else if (this.pendingChaos && this.pendingChaos === G.map?.grid) this.startChaos();
    if (!paused) {
      this.kick(dt);
      const eye = G.player?.headWorld?.(eyeAt), b = this.combat.breakables;
      if (eye) for (const d of [this.debris, this.chunks, b?.debris, b?.chunks, G.sandbox?.works?.debris]) d?.spare?.(eye, CLEAR, dt, G.player?.footing?.impact);
    }
    if (!this.on && !this.chaos?.on) { if ((this.holes.length || this.craters.length || this.worn.size || this.bites.length || this.scars.length || this.stains.length || this.debris) && !G.terrain?.set) this.clear({ step: true }); return; }
    if (paused) return;
    this.time += dt;
    const start = performance.now();
    this.chaos?.update();
    this.advanceGround(performance.now() - start);
    if (this.warm !== G.view?.mesh) this.warmUp(dt);
    if (this.sheets.size) this.age(dt);
    if (this.stains.length || this.stained) { this.stains = setStains(this.stains, this.time); this.stained = this.stains.length; }
    if (this.craters.length && astray((G.map.playerChar?.fx || 0) * T, (G.map.playerChar?.fy || 0) * T)) this.show();
    if (this.pours?.length) this.trickle(dt);
    if (this.steam?.length) this.steaming();
    if (this.rips?.length) this.tearOn(dt);
    if (this.chunks?.all.length) this.chunks.update(Math.min(dt, 0.05), (x, z) => G.floorAt(x / T - 0.5, z / T - 0.5), (x, z, y) => G.sandbox?.works?.topUnder(x, z, y) ?? G.solidTopAt(Math.round(x / T - 0.5), Math.round(z / T - 0.5)) * T);
    this.debris?.update(Math.min(dt, 0.05), (x, z) => G.floorAt(x / T - 0.5, z / T - 0.5),
      G.sandbox?.works?.rubbleWalls?.() ?? ((x, z, y) => G.sandbox?.works?.topUnder(x, z, y) ?? G.solidTopAt(Math.round(x / T - 0.5), Math.round(z / T - 0.5)) * T));
  }
  advanceGround(wallMs) {
    if (this.works.idle) { this.since = this.time; this.showContacts(); return; }
    // Give an incoming wide hit the frame. Its contact surface already
    // supplies both walking heights and rendering. Do not also start a
    // second ground scan. Alternate under continuous fire to avoid starvation.
    const hit = this.contactChanged && this.contacts.size && [...this.contacts].some(isGreat);
    if (hit && !this.yieldedForHit) {
      this.yieldedForHit = true;
      this.showContacts();
      return;
    }
    this.yieldedForHit = false;
    const start = this.combat.effectsStart, pressure = this.combat.destruction?.pressure || 0;
    const available = workSlice(WORK, 0.65, start);
    const limit = this.tearing ? WORK * 0.7 : WORK;
    const budget = hit ? 0.65 : Math.max(1, limit - Math.min(2, wallMs) - pressure * 1.5);
    // A commit and an overlapping preview can occur in one update. Publish
    // collision and water in order, but pack only the final visible texture.
    this.collectingSurface = true;
    try {
      this.works.go(Math.min(available, budget));
      this.showContacts();
    } finally {
      this.collectingSurface = false;
      const surface = this.nextSurface;
      this.nextSurface = null;
      if (surface) this.show(surface);
    }
  }
}
