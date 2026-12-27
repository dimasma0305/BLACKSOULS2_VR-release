import { jobArray } from '../world/destruction-cpu.js';
// The sandbox's buildings of loose stones (world/stones.js has the rules): drawn, and joined to the game's blows, shots,
// magic, fire and walking. Only there while the sandbox is (game/sandbox.js); breach.js and great-spells.js pass on what
// strikes, collision.js, gamemap.js and main.js ask what stands.
import * as THREE from 'three';
import { footprint, SUPPORT_DROP, workSlice } from '../game/destruction-library.js';
import { G } from '../core/globals.js';
import { EarthJobs } from '../world/earth-jobs.js';
import { unpackShape } from '../world/fragment-buffers.js';
import { BitByBit } from '../core/bit-by-bit.js';
import { clearEdgeCache } from '../world/collision.js';
import { Debris, T } from '../world/debris.js';
import { masonry, pieceTone, stoneGeometry, stoneSheet } from '../world/masonry.js';
import { SLAB, Slabs, bulkOf } from '../world/slabs.js';
import { Solids } from '../world/physics.js';
import { pieces, shapes } from '../world/severing.js';
import { STONE, PER, Stones, BUILDINGS, burnsUp, chunkOf } from '../world/stones.js';
import { parting } from '../world/halve.js';
import { inPlane } from '../world/great-forms.js';

const MAX = 24000, RUBBLE = 2000;                      // stones there can be; pieces lying about
const BURN = 9, BURN_STEP = 0.35;                     // s a tile of wood burns; how often a piece of it gives
const SHADE = 0.09;                                       // s between two drawings of the shadows while stones move
const MAKE = 4, LATE = 14;                                // ms a frame for the drawings of what broke off; frames a wall waits for them
const FELLS = 5, HEAVY = 14;                           // how often what falls may break what it falls on; the least stones that does
const DUST = [0xa39a8c, 0x9c8466, 0x9d7768, 0xd8d2c6, 0x6d6872], PIECE = ['rock', 'splinter', 'tile', 'rock', 'rock'];

// the buildings, a part at a time (Stones.chunks): only what changed is made anew
export class StonesView {
  // Keep a bounded copy of pristine GPU-ready chunks. Include every
  // neighbour consulted when generating the rim, even across chunk edges.
  originals = new Map();
  retained = 0;
  releaseOriginals() {
    for (const [q, item] of this.originals) {
      if (this.parts.get(q)?.geometry !== item.geometry) item.geometry.dispose();
    }
    this.originals.clear();
    this.retained = 0;
  }
  geometry(q, list, field) {
    const saved = this.originals.get(q);
    const whole = s => s.gone === null && !s.hurt && !s.parts;
    if (saved && saved.deps.every(whole)) return saved.geometry;
    const deps = !saved && this.retained < 12 * 1024 * 1024 && list.length === field.chunks.get(q).length &&
      list.every(whole) ? new Set(list) : null;
    const geometry = stoneGeometry(list, (i,j,k,s) => s.gone === null, (i,j,k) => {
      const by = field.was(i,j,k);
      if (by && deps) deps.add(by);
      return by;
    });
    if (deps) {
      const bytes = Object.values(geometry.attributes).reduce((n,a) => n + a.array.byteLength, 0);
      const all = [...deps];
      if (this.retained + bytes <= 12 * 1024 * 1024 && all.every(whole)) {
        this.retained += bytes;
        this.originals.set(q, { geometry, deps: all });
      }
    }
    return geometry;
  }
  jobs = new EarthJobs();
  constructor(parent) { this.root = new THREE.Group(); this.root.name = 'stoneworks'; parent.add(this.root); this.parts = new Map(); this.material = masonry(); this.works = new BitByBit(); this.batch = null; this.late = 0; this.waits = new Set(); }
  mesh(geometry) {
    const m = new THREE.Mesh(geometry, this.material);
    m.userData.occlusion = true;
    m.castShadow = m.receiveShadow = true;
    this.root.add(m);
    return m;
  }
  // (when much changed at once the rest waits for the next frames. True when all is shown)
  show(field) {
    // Keep the old stones only where a replacement slab is still being
    // built. A distant falling roof must not hold up a new hole in a wall.
    const start = this.initialized ? performance.now() : Infinity;
    this.initialized = true;
    if (field !== this.cacheField || field.all.size !== this.cacheSize) {
      this.releaseOriginals();
      this.cacheField = field;
      this.cacheSize = field.all.size;
    }
    const slice = workSlice(3, 0.55);
    for (const q of field.stale) {
      if (performance.now() - start > slice) return false;
      if (this.late < LATE && this.waits.size && [...this.waits].some(batch => batch.chunks.has(q))) continue;
      field.stale.delete(q);
      const list = (field.chunks.get(q) || []).filter(s => s.gone === null), old = this.parts.get(q);
      if (old) {
        old.removeFromParent();
        if (old.geometry !== this.originals.get(q)?.geometry) old.geometry.dispose();
        this.parts.delete(q);
      }
      if (list.length) this.parts.set(q, this.mesh(this.geometry(q, list, field)));
    }
    return field.stale.size === 0;
  }
  slab(slab, field) {
    // (made over the next frames, together with all that broke off in this one: it hangs still till then, and what it came off is
    // seen in its place)
    const b = this.batch ||= { slabs: [], old: [], field, chunks: new Set() };
    slab.unmade = true; b.slabs.push(slab);
    if (!slab.part) for (const s of slab.stones) b.chunks.add(chunkOf(s.i, s.j, s.k));
  }
  submit(slab, field) {
    const { stones } = slab;
    if (stones.length >= 96 && typeof Worker !== 'undefined' && !this.jobs.failed) {
      if (this.layoutSize !== field.all.size || this.layoutField !== field) {
        const layout = globalThis.crossOriginIsolated && typeof SharedArrayBuffer !== 'undefined' ?
          new Int32Array(new SharedArrayBuffer(field.all.size * 8)) : new Int32Array(field.all.size * 2);
        let n = 0;
        for (const [key, s] of field.all) { layout[n++] = key; layout[n++] = s.mat; }
        this.layout = layout; this.layoutSize = field.all.size; this.layoutField = field;
      }
      const rows = jobArray(Float64Array,stones.length * 6), parts = [];
      for (let i = 0, p = 0; i < stones.length; i++, p += 6) {
        const s = stones[i];
        rows[p] = s.i; rows[p+1] = s.j; rows[p+2] = s.k; rows[p+3] = s.floor;
        rows[p+4] = s.mat; rows[p+5] = +!!s.hurt;
        if (s.parts) parts.push([i, s.parts]);
      }
      const { x, y, z } = slab.home;
      const job = this.jobs.request({ layout: this.layout, stones: { rows, parts, home: { x, y, z } } }, [rows.buffer]);
      if (job) { job.layout = this.layout; job.until = performance.now() + 40; }
      return job;
    }
  }
  *shape(slab, field, job) {
    const { stones } = slab;
    if (job) {
      // Three frames can be only 12 ms on a 240 Hz display. Bound the
      // wait by both elapsed time and frame count before local fallback.
      const result = yield* this.jobs.result(job, 10);
      if (result && job.layout === this.layout && this.layoutSize === field.all.size) {
        // The worker used the very same snapshot and centre as this mesh.
        // Dropped slabs and late replies must not install future colliders.
        if (slab.unmade) slab.colliders = result.colliders;
        const g = unpackShape(result);
        g.groups = result.groups;
        g.boundingSphere = new THREE.Sphere(new THREE.Vector3().fromArray(result.sphere[0]), result.sphere[1]);
        return g;
      }
    }
    return yield* stoneSheet(stones, (i, j, k) => slab.has(i, j, k), (i, j, k) => field.was(i, j, k));
  }
  *making(b) {
    const made = [];
    const queued = b.slabs.filter(s => s.unmade).map(s => [s, this.submit(s, b.field)]);
    for (const [slab, job] of queued) made.push([slab, yield* this.shape(slab, b.field, job)]);
    for (const [slab, geometry] of made) {
      if (!slab.unmade) { geometry.dispose(); continue; }                 // (it is gone already)
      slab.unmade = false; slab.mesh = this.mesh(geometry); this.place(slab);
    }
    for (const mesh of b.old) this.remove(mesh);
    this.waits.delete(b);
  }
  // each frame
  go(start) {
    if (this.batch) { if (this.batch.chunks.size) this.waits.add(this.batch); this.works.add(this.making(this.batch)); this.batch = null; }
    this.late = this.works.idle ? 0 : this.late + 1;
    // A late mesh must make progress without borrowing up to 14 ms
    // from the same frame as a crater or a crowded physics step.
    const available = workSlice(MAKE, 0.75, start);
    this.works.go(Math.min(available, MAKE));
  }
  remove(mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); }
  // (its drawing is measured from where it was built, as a wall's is: turned about its own middle)
  place(slab) { slab.mesh.quaternion.copy(slab.q); slab.mesh.position.copy(slab.home).applyQuaternion(slab.q).negate().add(slab.p); }
  // broken: its parts take its place as soon as they are made
  drop(slab, broken = false) {
    if (slab.mesh) { if (broken && this.batch) this.batch.old.push(slab.mesh); else this.remove(slab.mesh); }
    slab.mesh = null; slab.unmade = false; slab.colliders = null;
  }
  dispose() { this.releaseOriginals(); this.jobs.close(); this.works.drop(); this.waits.clear(); this.batch = null; this.root.removeFromParent(); this.root.traverse(o => o.geometry?.dispose()); this.parts.clear(); }
}

// the breaking gone through on a wall and a hut nobody sees, a small part at a time: code that runs for the first time is slow, and
// the first great cut would hold the game up for it (great-spells.js prepare). Each call does one part; false: no more
export function rehearsal() {
  let field = new Stones();
  const solids = new Solids({ floorAt: () => 0 }), slabs = new Slabs({ random: () => 0.5, solids }), flat = { x: 3.6, y: 1.6, z: 3, u: [1, 0, 0], n: [0, 1, 0], d: [0, 0, -1], half: 6, from: -6, to: 6, gap: 0.27 };
  const upright = { ...flat, u: [0, 1, 0], n: [1, 0, 0], half: 40 }, none = () => {};
  const drawn = list => stoneGeometry(list, (i, j, k) => field.now(i, j, k), (i, j, k) => field.was(i, j, k)).dispose();
  const cut = o => slabs.add(field.sever([...o.n, o.x * o.n[0] + o.y * o.n[1] + o.z * o.n[2]], (x, y, z) => inPlane({ ...o, gap: 0.45 }, x, y, z), true).loose, none), run = () => { for (let i = 0; i < 6; i++) { slabs.ready(); solids.update(0.02); slabs.update(0.02); } };
  const again = () => { field.time++; slabs.clear(); field.restore(0); };
  const once = [() => { again(); cut(upright); }, run, () => drawn([...field.all.values()].filter(s => s.gone === null).slice(0, 160)), () => { again(); field.blast({ x: 1, y: 1, z: 4 }, 1.4); },
    () => { again(); cut(flat); }, run];
  const parts = [() => field.build('wall', 0, 2), ...once, ...once, ...once, () => { slabs.clear(); field = new Stones(); }, () => field.build('hut', 0, 0), ...once, () => { slabs.clear(); solids.clear(); }];
  return () => { parts.shift()?.(); return parts.length > 0; };
}

export class StoneWorks {
  constructor(combat, { view = p => new StonesView(p), debris = p => new Debris(p, RUBBLE), random = Math.random } = {}) {
    this.combat = combat; this.field = new Stones(); this.random = random;
    this.view = view(combat.root); this.debris = debris(combat.root);
    this.solids = combat.solids || new Solids({ threaded:true, floorAt: (x, z) => G.floorAt(x / T - 0.5, z / T - 0.5) }); this.own = !combat.solids; this.stood = -1; this.firm = new Map(); this.lying = new Map(); this.lain = false;
    this.shown = -1; this.burning = new Map(); this.burnAt = 0; this.heard = -9; this.dusted = 0; this.unshaded = false; this.shadeAt = 0; this.next = [];
    this.slabs = new Slabs({ random, solids: this.solids,
      crumbled: (stones, slab) => this.crumble(stones, slab), struck: hit => this.next.push(hit),
      shown: slab => { slab.releasedAt = this.time; this.view.slab?.(slab, this.field); }, gone: (slab, broken) => this.view.drop?.(slab, broken) });
  }
  get time() { return this.field.time; }
  // ---- what the rest of the game asks (tiles; heights in tiles, as G.solidTopAt) ---------------------------
  // (a great piece that lies still there shuts a tile as a wall would)
  shut(x, y) { return this.field.shut(x, y) || this.lying.has(x + y * 512); }
  has(x, y) { return this.field.has(x, y); }
  topAt(x, y) { return Math.max(this.field.top(x, y), this.lying.get(x + y * 512) ?? -Infinity) / T; }
  stops(p) { return !!this.field.at(p.x, p.y, p.z); }
  // what a loose piece at a height of y m comes to lie on there, or knocks against: the stones themselves, not their tile
  topUnder(x, z, y) {
    if (this.has(Math.floor(x / T), Math.floor(z / T))) return this.field.under(x, z, y);
    return G.solidTopAt(Math.floor(x / T), Math.floor(z / T)) * T;
  }
  // Within this synchronous debris step map walls are constant by tile.
  // A building can have holes and tilted cuts, so always probe it exactly.
  rubbleWalls() {
    const tops = this.wallTops ||= new Map();
    tops.clear();
    return (x, z, y) => {
      const i = Math.floor(x / T), j = Math.floor(z / T);
      if (this.has(i, j)) return this.field.under(x, z, y);
      const key = i * 65536 + j;
      let top = tops.get(key);
      if (top === undefined) { top = G.solidTopAt(i, j) * T; tops.set(key, top); }
      return top;
    };
  }
  lieOn(x, z, y) { return Math.max(G.floorAt(x / T - 0.5, z / T - 0.5), this.topUnder(x, z, y)); }

  // ---- building -------------------------------------------------------------------------------------------
  build(kind, x, y) {
    if (this.field.all.size > MAX * 0.8) return false;
    const [w, h] = BUILDINGS[kind].size;
    if (!this.field.build(kind, x, y, G.floorAt(x + (w - 1) / 2, y + (h - 1) / 2))) return false;
    if (this.view.jobs) this.field.prepareSupport(this.view.jobs);
    this.changed();
    return true;
  }
  // whether a building could stand here now: open level ground, nothing and nobody on it
  fits(kind, x, y) {
    const [w, h] = BUILDINGS[kind].size, m = G.map, base = G.floorAt(x, y), pc = m.playerChar;
    const near = (b, r) => b.fx > x - r && b.fx < x + w - 1 + r && b.fy > y - r && b.fy < y + h - 1 + r;
    if (near(pc, 1.1) || (this.combat.enemies || []).some(e => e.alive && near(e, 0.9))) return false;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cx = x + i, cy = y + j;
      if (!m.validW(cx, cy) || !m.grid.anyPassable(cx, cy) || this.has(cx, cy) || G.breach?.cell(cx, cy) || G.solidTopAt(cx, cy) > -Infinity || Math.abs(G.floorAt(cx, cy) - base) > 0.05) return false;
    }
    return true;
  }
  changed() { clearEdgeCache(); this.unshaded = true; }

  // ---- blows ----------------------------------------------------------------------------------------------
  // a heavy blow or a shot that ended at a place, going dir: into the first stone there
  hit(at, dir, power = 2, reach = 0.9, caster, type) {
    const s = this.field.along(at, dir, reach, 0.5);
    if (s) return this.strike(s, 0.2 + 0.2 * power, dir, caster, type);
    const l = Math.hypot(dir.x, dir.y || 0, dir.z) || 1;
    return power >= 2 && this.slabs.blast(new THREE.Vector3(at.x + dir.x / l * reach * 0.5, at.y + (dir.y || 0) / l * reach * 0.5, at.z + dir.z / l * reach * 0.5), 0.3 + 0.12 * power, power * 0.6) > 0;
  }
  // an explosion or spell at a place, r metres wide
  blast(at, r, power = 3, caster, type) {
    const y = Math.max(at.y ?? 0, G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 0.6);
    return this.strike({ x: at.x, y, z: at.z }, Math.min(r * 0.8, 0.4 + 0.42 * power), null, caster, type);
  }
  strike(at, r, dir, caster, type) {
    r *= footprint(type ?? 0, caster);
    const res = this.field.blast(at, r), hit = this.slabs.blast(new THREE.Vector3(at.x, at.y, at.z), r + 0.2, 1 + r);
    if (!res.out.length) return hit > 0;
    this.scatter(res, at, dir);
    return true;
  }
  // the ground under them is gone, r m round a place (a great crater): whatever stood there goes down into it whole
  sink(at, r, shock = false, type = 2) {
    r *= footprint(type);
    return this.collapse(this.field.sink(at.x, at.z, r), at, r, shock);
  }
  undermine(land, cells, at, r) {
    return this.collapse(this.field.undermine(land, cells), { x: at.x, y: at.y ?? 0, z: at.z }, r, true);
  }
  collapse(res, at, r, shock) {
    if (!res.out.length && !res.fell.length) return 0;
    const count = res.out.length + res.fell.length;
    if (shock && r >= 18 && res.fell.length > 600) {
      // The field already recorded every lost stone for rewind. Pulverize the hot core
      // directly and keep the outer walls and high roof as intact, re-cuttable slabs.
      const rubble = res.out.slice(), fell = [];
      for (const s of res.fell) {
        const dx = (s.i + 0.5) * STONE - at.x, dz = (s.j + 0.5) * STONE - at.z, dy = s.floor + (s.k + 0.5) * STONE - (at.y ?? 0);
        (dx * dx + dy * dy + dz * dz < r * r ? rubble : fell).push(s);
      }
      const stride = Math.max(1, Math.ceil(rubble.length / 240));
      this.scatter({ out: rubble.filter((_, i) => i % stride === 0), fell, pulverized: true }, at);
    } else this.scatter(res, at);
    return count;
  }
  // right through, along a line of places (r m wide): a light, a bolt that runs down it. dir: where the stones go
  // quiet: nothing is left of it, no rubble and no dust - only what it held up comes down
  bore(line, r, dir = null, quiet = false, type = 2) {
    r *= footprint(type);
    const res = this.field.bore(line, r);
    if (!res.out.length) return 0;
    const mid = line[line.length >> 1];
    if (quiet) { this.slabs.add(pieces(res.fell), () => {}); this.disturb(mid); this.changed(); return res.out.length; }
    this.scatter(res, { ...mid }, dir);
    return res.out.length;
  }
  // the highest stone within r m of a place: { x, y (its top), z }, or null
  peak(x, z, r) {
    let best = null;
    const n = Math.ceil(r / T), cx = Math.floor(x / T), cy = Math.floor(z / T);
    for (let j = cy - n; j <= cy + n; j++) for (let i = cx - n; i <= cx + n; i++) for (const s of this.field.cells.get(i + j * 512)?.stones || []) {
      if (s.gone !== null) continue;
      const p = { x: (s.i + 0.5) * STONE, y: s.floor + (s.k + 1) * STONE, z: (s.j + 0.5) * STONE }, d = Math.hypot(p.x - x, p.z - z);
      if (d <= r && (!best || p.y - d * 0.3 > best.y - best.d * 0.3)) best = { ...p, d };
    }
    return best;
  }
  // struck by lightning from the top: a jagged seam down to the ground
  split(top, r = 0.42) {
    const floor = this.floor(top), line = [];
    let x = top.x, z = top.z;
    for (let y = top.y; y > floor; y -= 0.4) { line.push({ x, y, z }); x += (this.random() - 0.5) * 0.62; z += (this.random() - 0.5) * 0.62; }
    return this.bore(line, r);
  }
  floor(p) { return G.floorAt(p.x / T - 0.5, p.z / T - 0.5); }
  // stones torn off by a wind round a place, whole, into it
  pluck(at, r, n, { swirl = 6, up = 5, inward = 2 } = {}) {
    const scale = footprint(2);
    r *= scale; n = Math.max(1, Math.round(n * scale));
    const list = this.field.open(at.x, at.z, r, n, this.random);
    if (!list.length) return 0;
    const { out, fell } = this.field.take(list), p = new THREE.Vector3(), v = new THREE.Vector3();
    for (const s of out) {
      p.set((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE);
      const dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz) || 1;
      v.set(dx / d * inward - dz / d * swirl, up * (0.6 + 0.6 * this.random()), dz / d * inward + dx / d * swirl);
      this.shatter(s, p, v, 2, 1.2);
    }
    if (fell.length) this.scatter({ out: [], fell }, at); else this.changed();
    if (this.random() < 0.3) this.dust(p, out[0].mat, 1, 0.7);
    return out.length;
  }
  // how far along its way the first stone is that a blade meets (m), or null
  reach(o) {
    let near = null;
    for (const s of this.field.all.values()) if (s.gone === null) {
      const x = (s.i + 0.5) * STONE, z = (s.j + 0.5) * STONE;
      if (inPlane(o, x, s.floor + (s.k + 0.5) * STONE, z)) near = Math.min(near ?? Infinity, (x - o.x) * o.d[0] + (z - o.z) * o.d[2]);
    }
    return near;
  }
  // a blade goes through (o: great-forms.js planes): the stones part along its very line, and what hangs on nothing any more slides
  // off or falls. great: what it split down to the ground comes apart too. Returns how many stones it went through or loosened
  cleave(o, great = false) {
    const scale = footprint(1);
    if (scale < 0.8) {
      // A weak blade scores the near face instead of splitting an entire tower.
      const first = this.reach(o);
      if (first === null) return 0;
      o = { ...o, to: Math.min(o.to, first + 0.3 + 3 * scale * scale) };
      great = false;
    }
    const plane = [...o.n, o.x * o.n[0] + o.y * o.n[1] + o.z * o.n[2]], reach = { ...o, gap: 0.45 }, { cut, loose } = this.field.sever(plane, (x, y, z) => inPlane(reach, x, y, z), great);
    if (!cut.length) return 0;
    const at = this.lean(cut, o), n = new THREE.Vector3(...o.n), p = new THREE.Vector3(), R = () => this.random() - 0.5;
    at.y = cut.reduce((k, s) => k + s.floor + (s.k + 0.5) * STONE, 0) / cut.length;
    let bulk = 0;
    const small = this.slabs.add(loose, slab => {
      bulk += slab.bulk; slab.slick = SLAB.slick; slab.broke = 0.5;
      this.send(slab, o, n, great); this.slabs.release(slab, o.d, this.aside(slab, o, n));
    });
    for (const s of small) this.shatter(s, this.middle(s, p), new THREE.Vector3(o.d[0] + R(), 0.6 * this.random(), o.d[2] + R()), 2, 0.8);
    // (chips and dust all along the wound)
    const most = great ? 70 : 26, every = Math.max(1, Math.floor(cut.length / most)), v = new THREE.Vector3();
    for (let i = 0; i < cut.length; i += every) {
      const s = cut[i], off = plane[0] * (s.i + 0.5) * STONE + plane[1] * (s.floor + (s.k + 0.5) * STONE) + plane[2] * (s.j + 0.5) * STONE - plane[3];
      this.middle(s, p).addScaledVector(n, -off); p.x += R() * STONE; p.z += R() * STONE;
      v.set(o.d[0] * 2 * this.random() + R() * 3 + n.x * R() * 2, 0.8 + 2.4 * this.random(), o.d[2] * 2 * this.random() + R() * 3 + n.z * R() * 2);
      this.debris.throwBlock(p, v, 0.05 + 0.15 * this.random() ** 2, pieceTone(s, i), 7, PIECE[s.mat]);
      if (i % (every * 9) === 0) this.dust(p, s.mat, 1, 0.7);
    }
    this.disturb(at); this.rumble('Earth3', Math.min(100, 50 + cut.length / 4 + bulk / 4), at); this.changed();
    return cut.length + loose.reduce((k, q) => k + q.stones.length, 0);
  }
  middle(s, out = new THREE.Vector3()) { return out.set((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE); }
  // the way from the cut to a half of something split from the top down. Null: it slants, and it has no foot on the ground
  aside(slab, o, n) { const foot = slab.stones.some(s => s.k === 0), l = Math.hypot(n.x, n.z), side = slab.home.clone().sub(new THREE.Vector3(o.x, o.y, o.z)).dot(n) > 0 ? 1 : -1; return Math.abs(n.y) > (foot ? 0.93 : 0.35) ? null : [n.x / l * side, n.z / l * side]; }
  // which way what was cut off goes at first: down the slope of a slanting cut by itself; on a level one the blade takes it along; and
  // of what was split from the top down the loose half goes over, away from the other
  send(slab, o, n, great) {
    const up = Math.abs(n.y), side = slab.home.clone().sub(new THREE.Vector3(o.x, o.y, o.z)).dot(n) > 0 ? 1 : -1, { half } = this.slabs.box(slab), k = Math.min(1.4, 2.2 / Math.max(1, slab.bulk ** 0.25)) * (great ? 1 : 0.6);
    if (up > 0.35 && !this.aside(slab, o, n)) {
      // (as far as takes about half of it over the edge)
      const flat = Math.hypot(n.x, n.z), down = flat > 0.04 ? [n.x / flat, n.z / flat] : [o.d[0], o.d[2]], wide = Math.abs(down[0]) * half[0] + Math.abs(down[1]) * half[2];
      const v = great ? Math.min(4.2, Math.sqrt(2 * 1 * wide * 1.15)) * Math.max(0.35, 1 - 1.6 * flat) : k, s = n.y > 0 ? side : -side;
      if (s < 0) return;                                          // (it hung under the cut: it drops)
      const a = Math.sign(n.y) || 1;
      slab.v.set(down[0] * v * (flat > 0.04 ? a : 1), 0, down[1] * v * (flat > 0.04 ? a : 1));
      return;
    }
    this.slabs.over(slab, ...this.aside(slab, o, n));
  }
  // all that lies there may have lost what it lay on
  disturb(at) { this.debris.wake?.(at.x, at.z, 3); this.slabs.wake(at.x, at.z, 6); this.combat.breakables?.chunks?.wake(at.x, at.z, 6); this.combat.breakables?.debris?.wake?.(at.x, at.z, 3); }
  // ... and through what has come off already, in the air or on the ground. Returns how many pieces it parted
  part(o) {
    let n = 0;
    for (const slab of [...this.slabs.all]) {
      // (unmade: this very blade has only just cut it loose)
      if (slab.unmade || slab.age < 0.08 && slab.part || slab.cutAt !== undefined && this.time - slab.cutAt < 0.3 && Math.abs(slab.cutWay.x * o.n[0] + slab.cutWay.y * o.n[1] + slab.cutWay.z * o.n[2]) > 0.98) continue;
      const m = parting(o, this.slabs.box(slab)), p = new THREE.Vector3(), v = new THREE.Vector3(), before = new Set(this.slabs.all), R = () => this.random() - 0.5;
      if (!m || !this.slabs.part(slab, m.p, m.n)) continue;
      for (const s of this.slabs.all) if (!before.has(s)) { s.cutAt = this.time; s.cutWay = m.n; if (!s.due?.away) this.slabs.release(s, o.d); }
      // (chips along the wound)
      let chips = 0;
      for (const s of slab.stones) { if (chips > 12) break; slab.where(s, p); if (Math.abs(p.clone().sub(m.p).dot(m.n)) < STONE * 0.6 && this.random() < 0.5) { chips++; this.debris.throwBlock(p.addScaledVector(m.n, R() * 0.2), v.set(R() * 3, 1 + 2 * this.random(), R() * 3), 0.08 + 0.14 * this.random(), pieceTone(s, 2), 7, PIECE[s.mat]); } }
      this.dust(m.p, slab.stones[0].mat, 1 + slab.stones.length / 30, 0.6); this.rumble('Earth3', Math.min(80, 45 + slab.stones.length / 3), m.p); n++;
    }
    return n;
  }
  // whole again round a place: nobody is walled in by it
  regrow(x, z, r) {
    for (const s of [...this.slabs.all]) if (Math.hypot(s.p.x - x, s.p.z - z) < r + 2) this.slabs.drop(s);
    // (never over a hole in the ground)
    if (this.field.regrow(x, z, r, c => { const h = G.breach?.floorAt?.(c.x, c.y) ?? null; return h === null || h > c.floor - SUPPORT_DROP; })) this.unwall();
  }
  scatter({ out, fell, pulverized = false }, at, dir = null) {
    const p = new THREE.Vector3(), v = new THREE.Vector3(), R = () => this.random() - 0.5;
    const l = dir ? Math.hypot(dir.x, dir.z) || 1 : 1;
    out.forEach((s, n) => {
      p.set((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE);
      const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz) || 1;
      // (struck, they mostly fly on with the blow; blown up, away from it on every side)
      const out3 = dir && this.random() < 0.6 ? [dir.x / l, dir.z / l] : [dx / d, dz / d], k = 1.5 + 3.5 * this.random();
      v.set(out3[0] * k + R(), 1 + 3 * this.random(), out3[1] * k + R());
      // The blast core leaves fine grit around a few large, re-cuttable
      // fragments. Do not apply this distribution to a drawn plane cut.
      const crushed = !dir && (pulverized || out.length >= 220);
      this.shatter(s, p, v, out.length < 60 ? 6 : out.length < 220 ? 4 : 2, 1.6, crushed && n % 5 !== 0);
    });
    // what nothing holds up comes off in one piece, and leans to where it lost its hold
    const lean = this.lean(out, at);
    if (fell.length >= HEAVY) this.dust({ ...lean, y: at.y }, fell[0].mat, 3, 0.55);
    const loose = this.slabs.add(pieces(fell), slab => {
      const dx = lean.x - slab.p.x, dz = lean.z - slab.p.z, d = Math.hypot(dx, dz) || 1, k = (0.3 + 0.25 * this.random()) / (1 + Math.min(1, slab.stones.length / 250));
      slab.w.set(dz / d * k, R() * 0.2, -dx / d * k); slab.v.set(dx / d * 0.3, 0, dz / d * 0.3);
    });
    for (const s of loose) {
      p.set((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE);
      v.set(R() * 1.2, -0.5 * this.random(), R() * 1.2);
      this.shatter(s, p, v, 2, 0.6);
    }
    this.disturb(at);
    this.dust(at, out[0]?.mat ?? fell[0]?.mat ?? 0, 2 + out.length / 9, 0.6 + Math.min(1, out.length / 60));
    this.rumble('Earth3', Math.min(100, 55 + out.length / 2), at);
    this.changed();
  }
  lean(out, at) {
    if (!out.length) return at;
    return { x: out.reduce((n, s) => n + (s.i + 0.5) * STONE, 0) / out.length, z: out.reduce((n, s) => n + (s.j + 0.5) * STONE, 0) / out.length };
  }
  // one stone in n pieces or so: one or two that are large, and what splinters off them
  shatter(s, at, v, n, spread, powder = false) {
    const p = new THREE.Vector3(), u = new THREE.Vector3(), R = () => this.random() - 0.5, whole = s.parts ? Math.max(0.3, Math.cbrt(bulkOf(s) / STONE ** 3)) : 1;
    for (let i = 0; i < n; i++) {
      const size = whole * STONE * (powder ? 0.07 + 0.21 * this.random() ** 2 : i === 0 ? 0.62 + 0.36 * this.random() : i === 1 ? 0.4 + 0.25 * this.random() : 0.1 + 0.24 * this.random() ** 2);
      p.set(at.x + R() * STONE * 0.8, at.y + R() * STONE * 0.8, at.z + R() * STONE * 0.8);
      const k = powder ? 1.65 : i < 2 ? 1 : 1.5;                      // (what is small flies further)
      u.set(v.x * k + R() * spread, v.y * k + R() * spread, v.z * k + R() * spread);
      this.debris.throwBlock(p, u, size, pieceTone(s, i), 7, PIECE[s.mat]);
    }
  }
  // pieces out of something that falls: they go on as it went, and burst apart a little
  crumble(stones, slab) {
    const p = new THREE.Vector3(), v = new THREE.Vector3(), n = stones.length > 80 ? 1 : stones.length > 24 ? 2 : 3;
    for (const s of stones) {
      slab.where(s, p); slab.speedAt(p, v).multiplyScalar(0.55);
      p.y = Math.max(p.y, this.lieOn(p.x, p.z, p.y) + 0.1);
      this.shatter(s, p, v, n, 1.8);
    }
    this.dust(stones.length ? slab.where(stones[Math.floor(stones.length / 2)], p) : slab.p, stones[0]?.mat ?? 0, 1 + stones.length / 10, 0.7);
  }
  // a piece of a wall came down on something: what stands there may give as well
  impact({ slab, at, speed }) {
    const big = slab.stones.length;
    this.rumble(big > 50 ? 'Collapse1' : 'Earth3', Math.min(100, 35 + speed * 5 + big / 6), at);
    this.dust(at, slab.stones[0].mat, 2 + big / 30, 0.8 + Math.min(1.2, big / 120));
    G.scenery?.gust?.(new THREE.Vector3(at.x, at.y, at.z), 2 + Math.min(5, big / 40));
    if (big < HEAVY || slab.struck >= FELLS || speed < 6) return;
    const radius = Math.min(2.4, 0.4 + speed * Math.sqrt(big) * 0.01);
    this.combat.breakables?.crush?.(at, radius);
    if (!slab.landed && G.sandbox?.active) {
      slab.landed = true;
      this.combat.breakables?.landOn?.(at, radius, speed, slab.bulk);
    }
    // (what stands beyond the spot, seen from the middle of what struck it)
    const way = new THREE.Vector3(at.x, at.y, at.z).sub(slab.p).normalize(), hit = this.field.along(at, way, 0.5, 0.1);
    if (!hit) return;
    slab.struck++;
    const res = this.field.blast(hit, 0.3 + 0.06 * Math.min(12, speed));
    if (res.out.length) this.scatter(res, at);
  }
  dust(at, mat, n, size) {
    const R = () => this.random() - 0.5, p = new THREE.Vector3();
    for (let i = 0; i < Math.min(9, n) && this.dusted < 26; i++, this.dusted++) {
      if (i > 0 && this.combat.destruction?.busy) {
        p.set(at.x + R() * size, at.y + R() * size, at.z + R() * size);
        this.debris.motes?.(p, new THREE.Vector3(R() * 2, 0.4 + this.random(), R() * 2), 0.07, new THREE.Color(DUST[mat]), 'dust', 2);
        continue;
      }
      const s = this.combat.spawnGlow?.(p.set(at.x + R() * 1.6 * size, at.y + R() * size, at.z + R() * 1.6 * size), { color: DUST[mat], size: size * (1.3 + 1.3 * this.random()), life: 1.5 + 2 * this.random(), grow: 2.3, normal: true,
        grav: -0.05, opacity: 0.52, vel: new THREE.Vector3(R() * 2.4, 0.25 + 0.5 * this.random(), R() * 2.4) });
      if (s?.material) s.material.rotation = this.random() * 6.28;
    }
  }
  rumble(name, volume, at) {
    if (this.field.time - this.heard < 0.12) return;
    this.heard = this.field.time;
    G.audio?.playSe(G.seAt(name, volume, 78 + 24 * this.random()), new THREE.Vector3(at.x, at.y, at.z));
  }
  // since a moment (`time` then) nothing happened (the sandbox made whole). Nobody is walled in by it
  restore(since, playback = false) {
    if (since === -Infinity) this.debris.visual?.clear();
    if (!playback) this.slabs.clear();
    else for (const slab of this.slabs.all) slab.aftershock = null;
    this.lay(true);
    if (this.field.restore(since)) this.unwall();
  }
  unwall() {
    this.burning.clear();
    for (const b of [G.map.playerChar, ...(this.combat.enemies || []).filter(e => e.alive)]) {
      const x = Math.round(b.fx), y = Math.round(b.fy);
      if (b === G.map.playerChar && G.player?.floorY + (G.player?.jumpY || 0) >= this.field.top(x, y) - 0.05) continue;
      if (this.shut(x, y)) this.field.clearCell(x, y);
    }
    this.changed();
  }

  // ---- fire on the ground beside wood catches it (ground-magic.js) ------------------------------------------
  burn() {
    const fire = this.combat.groundMagic?.field, woods = this.field.wooden(), lit = (x, y) => fire?.kindAt(x, y) === 'fire';
    for (const c of woods) {
      const k = `${c.x},${c.y}`, near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      if (this.burning.has(k)) continue;
      if (near.some(([dx, dy]) => lit(c.x + dx, c.y + dy)) || this.random() < 0.05 && near.some(([dx, dy]) => this.burning.has(`${c.x + dx},${c.y + dy}`))) this.burning.set(k, { c, until: this.time + BURN });
    }
    for (const [k, b] of this.burning) {
      const left = b.c.stones.filter(s => s.gone === null && burnsUp(s));
      if (!left.length || this.time > b.until) { this.burning.delete(k); continue; }
      const s = left[Math.floor(this.random() * left.length)], at = { x: (s.i + 0.5) * STONE, y: s.floor + (s.k + 0.5) * STONE, z: (s.j + 0.5) * STONE };
      const flame = new THREE.Vector3(at.x, at.y + 0.3, at.z);
      this.combat.spawnGlow?.(flame, { color: 0xff8a30, size: 0.7, life: 0.8, grow: 1.4, grav: -0.8, vel: new THREE.Vector3(0, 1, 0) });
      this.combat.spawnGlow?.(flame, { color: 0x3a3532, size: 0.8, life: 1.6, grow: 2.4, normal: true, grav: -0.5, opacity: 0.4, vel: new THREE.Vector3(0, 1.4, 0) });
      const { fell } = this.field.take([s]);
      if (fell.length) this.scatter({ out: [], fell }, at); else this.changed();
    }
  }
  // the bodies of what stands, by the same parts as its drawing: only what changed is made anew
  stand() {
    if (this.stood === this.field.revision || !this.solids.on) return;
    // Rebuild only changed collision chunks. Cleave replaces its part
    // arrays, so identity also distinguishes two different cuts of one stone.
    const { chunks, collisions } = this.field;
    const keys = this.stood < 0 ? chunks.keys() : collisions;
    for (const q of keys) {
      const now = [], previous = this.firm.get(q);
      let same = !!previous;
      for (const s of chunks.get(q)) if (s.gone === null) {
        const i = now.length;
        if (same && (previous.stones[i] !== s || previous.parts[i] !== s.parts)) same = false;
        now.push(s);
      }
      if (same && previous.stones.length === now.length) continue;
      if (now.length) this.firm.set(q, { stones: now, parts: now.map(s => s.parts) });
      else if (!this.firm.delete(q)) continue;
      this.solids.stand(`stones${q}`, now.length ? shapes(now) : []);
    }
    collisions.clear();
    this.stood = this.field.revision;
  }
  // the tiles that great pieces which lie still take up, at the height of a body. None where somebody stands
  lay(none = false) {
    const had = this.lying.size, now = new Map(), many = new Map(), p = new THREE.Vector3();
    if (!none) for (const slab of this.slabs.all) if (slab.asleep && slab.bulk > 1.6) for (const s of slab.stones) {
      slab.where(s, p);
      const x = Math.floor(p.x / T), y = Math.floor(p.z / T), k = x + y * 512, up = p.y - G.floorAt(x, y);
      if (up < 0.4 || up > 2.1) { if (up > 0 && many.has(k)) now.set(k, Math.max(now.get(k), p.y + STONE / 2)); continue; }
      many.set(k, (many.get(k) || 0) + 1); now.set(k, Math.max(now.get(k) ?? -Infinity, p.y + STONE / 2));
    }
    for (const [k, n] of many) if (n < 7) now.delete(k);
    // Keep support under a player standing on the pile. Only suppress
    // nearby horizontal blockers so a collapse cannot enclose somebody.
    this.resting = new Map(now);
    if (now.size) for (const b of [G.map.playerChar, ...(this.combat.enemies || []).filter(e => e.alive)]) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (Math.hypot(b.fx - Math.round(b.fx) - i, b.fy - Math.round(b.fy) - j) < 1.1) now.delete(Math.round(b.fx) + i + (Math.round(b.fy) + j) * 512);
    this.lying = now;
    if (had || now.size) clearEdgeCache();
  }
  update(dt, paused) {
    if (!paused) {
      this.field.time += dt;
      this.debris.update(Math.min(dt, 0.05), (x, z) => G.floorAt(x / T - 0.5, z / T - 0.5), this.rubbleWalls());
      this.stand(); this.slabs.ready(); if (this.own) this.solids.update(Math.min(dt, 0.05));
      this.slabs.update(Math.min(dt, 0.05), true); if (this.slabs.all.length && G.player?.headWorld) this.slabs.spare(G.player.headWorld(new THREE.Vector3()), 0.9, G.player.footing?.impact);
      this.dusted = Math.max(0, this.dusted - 30 * dt);
      for (const hit of this.next.splice(0)) this.impact(hit);
      for (const s of this.slabs.all) if (!s.asleep && s.mesh) this.view.place(s);
      // (the sun's shadows are kept from frame to frame: drawn anew while stones move, and once when all lies still)
      const lively = this.slabs.moving;
      if (lively) this.unshaded = true;
      if (lively !== this.lain) { this.lain = lively; this.lay(lively); }
      if (this.unshaded && G.scenery && (this.time >= this.shadeAt || this.time < this.shadeAt - 1)) { G.scenery.shaded = null; this.shadeAt = this.time + SHADE; this.unshaded = lively; }
      if (this.time >= this.burnAt) { this.burnAt = this.time + BURN_STEP; this.burn(); }
    }
    this.view.go?.(this.combat.effectsStart);
    if (this.shown !== this.field.revision && this.view.show(this.field) !== false) {
      this.shown = this.field.revision; this.field.stale.clear();
      if (!dt || !this.slabs.moving) G.scenery?.invalidateLighting?.();
    }
  }
  dispose() { this.slabs.clear(); this.lying.clear(); this.resting?.clear(); for (const q of this.firm.keys()) this.solids.stand(`stones${q}`, []); if (this.own) this.solids.clear(); this.view.dispose(); this.debris.dispose(); this.burning.clear(); clearEdgeCache(); }
}
export { PER };
