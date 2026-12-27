// How loose things move (world/slabs.js, world/chunks.js): every piece is one rigid body of Rapier's, so that they knock, lean on,
// slide off and lie on one another and on what stands. Here is only the bridge to it. A piece keeps its own p, q, v, w and whether it
// lies still; whoever changes those (a blast, a storm, a kick) need not know of the bodies. Looks and breakage only: nothing here
// changes where one can walk.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { slabShapes } from './slab-shapes.js';
import { WEIGHT, POND } from './medium.js';

let R = null, asked = null;
// the engine is fetched once, behind the first loading screen. False: there is none, and pieces go as they did without it
export const loadPhysics = () => asked ||= import('@dimforge/rapier3d-compat').then(async m => { const r = m.default?.init ? m.default : m; await r.init(); R = r; rehearse(); return true; }).catch(e => { console.warn('physics', e); return false; });
export const physicsReady = () => !!R;

const T = 1.5, GRAVITY = 14, STEP = 1 / 60, MOST = 3, CROWD = 170;    // s one step is; the most of them in a frame; bodies and their parts that make a crowd
const BLOCK = 4, FINE = 16;                             // cells along a patch of ground; how finely an uneven one is felt
const patchOffsets = [];
for (const fine of [FINE, FINE/2]) {
  const wide = BLOCK*T;
  patchOffsets[fine] = Float64Array.from({length:fine+1}, (_,i) => Math.min(wide-.001, Math.max(.001, i/fine*wide)));
}
const KEEP = 160;                                       // patches kept at once
const FIXED = 1, HEAVY = 2, LIGHT = 4, WALKER = 8;
const groups = (is, meets) => (is << 16) | meets;
const v1 = new THREE.Vector3(), WAY = { x: 0, y: 0, z: 0 };
const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z) < 1e-5;

export class Solids {
  // floorAt(x, z): the ground (m); topAt(cx, cy): the top (m) of a wall that fills a cell, or -Infinity
  constructor({ floorAt, topAt = () => -Infinity }) {
    this.floorAt = floorAt; this.topAt = topAt; this.all = new Set(); this.frozen = new Set(); this.patches = new Map(); this.walls = new Map(); this.time = 0; this.left = 0; this.walker = null; this.cost = 0; this.woken = []; this.of = new Map(); this.names = new Map(); this.round = null;
    this.patchVisits = new Int32Array(1024);
    this.patchKeys = new Float64Array(1024);
    this.batch = 0; this.sweeping = false;
    if (R && !this.remote) this.begin();
  }
  get on() { return !!R; }
  begin() { this.world = new R.World({ x: 0, y: -GRAVITY, z: 0 }); this.world.timestep = STEP; this.ground = this.world.createRigidBody(R.RigidBodyDesc.fixed()); }
  // a piece. shapes: [{ box: [hx, hy, hz], at: [x, y, z] } | { hull: Float32Array }] about its own middle; dense: t/m3; rest: the name
  // of its flag for lying still. Returns its body's record, or null
  add(o, shapes, { slabBulk, dense = 2.2, grip = 0.6, bounce = 0.08, slick = false, rest = 'rest', reach = 1 } = {}) {
    if (!R || !shapes.length) return null;
    if (!this.world) this.begin();
    if (slabBulk !== undefined) shapes = slabShapes(shapes, slabBulk, this);
    const body = this.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.p.x, o.p.y, o.p.z).setRotation(o.q).setLinvel(o.v.x, o.v.y, o.v.z).setAngvel(o.w)
      .setAngularDamping(0.25).setLinearDamping(0.02).setCcdEnabled(reach < 0.9));
    let bulk = 0;
    const list = [];
    for (const s of shapes) {
      let d = s.hull ? R.ColliderDesc.convexHull(s.hull) : R.ColliderDesc.cuboid(...s.box);
      if (!d) continue;
      if (s.at) d.setTranslation(...s.at);
      const c = this.world.createCollider(d.setDensity(1).setRestitution(bounce).setFriction(slick ? 0.07 : grip).setFrictionCombineRule(slick ? R.CoefficientCombineRule.Min : R.CoefficientCombineRule.Average), body);
      bulk += c.volume(); list.push(c);
    }
    if (!list.length || !(bulk > 1e-7)) { this.world.removeRigidBody(body); return null; }
    // (what is large weighs less than it would: a house on a pebble would shake)
    const k = dense * Math.min(1.6, Math.max(0.12, bulk ** -0.35)), heavy = bulk > 0.12;
    for (const c of list) { c.setDensity(k); c.setCollisionGroups(groups(heavy ? HEAVY : LIGHT, FIXED | HEAVY | LIGHT | (heavy ? 0 : WALKER))); }
    const b = { o, body, list, rest, reach, slick, grip, hit: 0, still: 0, mean: 1, frozen: false, asleep: false, p0: o.p.clone(), q0: o.q.clone(), p1: o.p.clone(), q1: o.q.clone(), p: o.p.clone(), q: o.q.clone(), v: o.v.clone(), w: o.w.clone(), bulk, mass: k * bulk };
    this.all.add(b); this.of.set(body.handle, b);
    return b;
  }
  // m3 of a hull round some points
  bulk(hull) { const d = R.ColliderDesc.convexHull(hull); if (!d) return Infinity; const c = this.world.createCollider(d.setCollisionGroups(0)), v = c.volume(); this.world.removeCollider(c, false); return v; }
  remove(b) {
    if (!b || !this.all.delete(b) || !b.body) return;
    this.frozen.delete(b);
    for (const o of this.frozen) if (o.p1.distanceToSquared(b.p1) < (o.reach + b.reach) ** 2) this.thaw(o);
    this.of.delete(b.body.handle); this.world.removeRigidBody(b.body); b.body = null;
  }
  // a piece that has come to rest is a part of the ground until something moves it: a whole heap of them costs nothing then, where the
  // engine keeps all that touch one another awake as long as a single one stirs
  freeze(b) { this.frozen.add(b); b.frozen = true; b.on = null; b.told = false; b.body.setBodyType(R.RigidBodyType.Fixed, false); }
  thaw(b) { b.still = 0; b.mean = 1; if (b.frozen) { this.frozen.delete(b); b.frozen = false; b.body.setBodyType(R.RigidBodyType.Dynamic, true); } else b.body.wakeUp(); }
  quiet(b) { return b.frozen || b.body.isSleeping(); }
  // Does everything that lies still lie on something? A few a frame are asked what they touch, a hair lower than they are. Whoever has
  // lost any of what bore it is loose again, and so is a heap that hangs together but on nothing that stands: whatever was taken from
  // under them, and however, nothing stays in the air
  touching(b) {
    const out = new Set();
    this.feel(b);
    for (const c of b.list) {
      const t = c.translation();
      this.world.intersectionsWithShape({ x: t.x, y: t.y - 0.07, z: t.z }, c.rotation(), c.shape, other => { out.add(this.of.get(other.parent()?.handle) || this.names.get(other.handle) || 'ground'); return true; }, undefined, groups(HEAVY, FIXED | HEAVY | LIGHT), undefined, b.body);
    }
    return out;
  }
  audit(few = 3) {
    if (!this.frozen.size) { this.round = null; return; }
    const r = this.round ||= { list: [...this.frozen], i: 0 };
    for (; few > 0 && r.i < r.list.length; r.i++) {
      const b = r.list[r.i];
      if (!this.all.has(b)) { this.frozen.delete(b); continue; }
      if (!b.frozen || !b.body) continue;
      few--;
      const on = this.touching(b), lost = b.on && [...b.on].some(o => !on.has(o));
      b.on = on;
      if (lost) this.doubt(b);
    }
    if (r.i < r.list.length) return;
    this.round = null;
    // (what still moves bears what lies on it until it goes; what was taken away since the round began is not asked)
    // Follow each support edge once, even when a tower froze top first.
    // A cycle with no path to the ground must wake as a whole.
    const dependents = new Map(), held = new Set(), lie = [];
    for (const b of r.list) {
      if (!this.frozen.has(b) || !this.all.has(b) || !b.body || !b.on) continue;
      lie.push(b);
      for (const o of b.on) {
        if (typeof o === 'string' || !o.frozen) { held.add(b); break; }
        let above = dependents.get(o);
        if (!above) dependents.set(o, above = []);
        above.push(b);
      }
    }
    // Set iteration visits newly added dependents, but never visits one twice.
    for (const b of held) {
      const above = dependents.get(b);
      if (above) for (const o of above) held.add(o);
    }
    for (const b of lie) if (!held.has(b)) this.doubt(b);
  }
  // let go, to see whether it falls. (One that did not a moment ago is not asked again so soon, or a heap would never come to rest)
  doubt(b) {
    if (b.sure && b.sure.distanceTo(b.p1) < 0.03 && this.time - b.sureAt < 3) { b.on = null; return; }
    b.sure = b.p1.clone(); b.sureAt = this.time; this.thaw(b);
  }
  // what lies in the way of something fast and heavy enough is loose again before it is struck, or it would stop it like a rock
  warn(b) {
    if (!this.frozen.size) return;
    const fast = b.v.length();
    if (fast < 1.5) return;
    v1.copy(b.p1).addScaledVector(b.v, STEP * 4);
    for (const o of this.frozen) {
      if (o.mass >= b.mass * fast * 0.5) continue;
      const r2 = (o.reach + b.reach) ** 2;
      if (o.p1.distanceToSquared(v1) < r2 || o.p1.distanceToSquared(b.p1) < r2) this.thaw(o);
    }
  }
  // whoever lies against it feels that it moves, or, struck by it, only if the blow is worth it
  stir(b, hit = Infinity) {
    if (!this.frozen.size) return;
    for (const c of b.list) this.world.contactPairsWith(c, other => { const o = this.of.get(other.parent()?.handle); if (o?.frozen && b.mass * hit > o.mass) this.woken.push(o); });
    for (const o of this.woken) if (o.frozen) this.thaw(o);
    this.woken.length = 0;
  }
  // smooth again
  smooth(b) { if (!b || b.slick) return; b.slick = true; for (const c of b.list) { c.setFriction(0.07); c.setFrictionCombineRule(R.CoefficientCombineRule.Min); } }
  // no longer smooth: what was cut has slid far enough
  rough(b) { if (!b?.slick) return; b.slick = false; for (const c of b.list) { c.setFriction(b.grip); c.setFrictionCombineRule(R.CoefficientCombineRule.Average); } }
  // how heavy it is, and how hard to turn about a level axis through its middle
  weight(b) { const i = b.body.principalInertia(); return { m: b.body.mass(), i: Math.max(i.x, i.y, i.z), at: b.body.worldCom() }; }

  // ---- what does not move ----------------------------------------------------------------------------------
  fixed(desc) { return this.world.createCollider(desc.setFriction(0.7).setCollisionGroups(groups(FIXED, HEAVY | LIGHT)), this.ground); }
  // boxes that stand there under a name, instead of those that did: [{ box, at } | { hull }]
  stand(name, shapes) {
    if (!R) return;
    if (!this.world) this.begin();
    for (const c of this.walls.get(name) || []) { this.names.delete(c.handle); this.world.removeCollider(c, true); }
    this.walls.delete(name);
    const made = [];
    for (const s of shapes) { const d = s.hull ? R.ColliderDesc.convexHull(s.hull) : R.ColliderDesc.cuboid(...s.box); if (!d) continue; if (s.at) d.setTranslation(...s.at); const c = this.fixed(d); this.names.set(c.handle, name); made.push(c); }
    if (made.length) this.walls.set(name, made);
  }
  // the ground, and the map's own walls, a patch at a time and only where something moves
  patch(px, pz) {
    // Patch indices are four tiles apart and fit in signed 16 bits.
    const k = px * 65536 + pz, had = this.patches.get(k);
    const x0 = px * BLOCK * T, z0 = pz * BLOCK * T, wide = BLOCK * T;
    const stats = G.combat?.destruction, eye = stats?.eye;
    // Refine distant collision once on approach. Never alternate between
    // resolutions on consecutive frames. Walking always uses the live grid.
    const close = !eye || (x0 + wide / 2 - eye.x) ** 2 + (z0 + wide / 2 - eye.z) ** 2 < 13 ** 2;
    if (had && (!close || had.fine === FINE)) { had.at = this.time; return; }
    if (had) this.lift(k, had);
    const fine = !close && stats.busy ? FINE / 2 : FINE;
    const pool = (this.samples ||= [])[fine] ||= [];
    const offsets = patchOffsets[fine];
    const h = pool.pop() || new Float32Array((fine + 1) ** 2), boxes = [];
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i <= fine; i++) for (let j = 0; j <= fine; j++) {
      // (a hair within, or an edge would be the next patch's)
      const x = x0 + offsets[i], z = z0 + offsets[j], pond = POND.at?.(x, z);
      let y = pond ? pond.y : this.floorAt(x, z);
      if (!Number.isFinite(y)) y = -40;
      h[j + i * (fine + 1)] = y; lo = Math.min(lo, y); hi = Math.max(hi, y);
    }
    for (let i = 0; i < BLOCK; i++) for (let j = 0; j < BLOCK; j++) {
      const cx = px * BLOCK + i, cz = pz * BLOCK + j, top = this.topAt(cx, cz);
      if (!(top > -1e6)) continue;
      const floor = Math.min(this.floorAt((cx + 0.5) * T, (cz + 0.5) * T), top - 0.1);
      if (Number.isFinite(floor)) boxes.push([T / 2, (top - floor + 1) / 2, T / 2, (cx + 0.5) * T, (top + floor - 1) / 2, (cz + 0.5) * T]);
    }
    const list = this.installPatch({ k, fine, h, boxes, lo, hi, x0, z0 });
    this.patches.set(k, { list, fine, h, at: this.time, x: x0 + wide / 2, z: z0 + wide / 2 });
    if (this.patches.size > KEEP) for (const [n, p] of this.patches) if (this.time - p.at > 1) this.lift(n, p);
  }
  installPatch({ fine, h, boxes, lo, hi, x0, z0 }) {
    const wide = BLOCK * T, list = [];
    // Flat ground uses a solid box.
    if (hi - lo < 0.01) list.push(this.fixed(R.ColliderDesc.cuboid(wide / 2, 2, wide / 2).setTranslation(x0 + wide / 2, hi - 2, z0 + wide / 2)));
    else list.push(this.fixed(R.ColliderDesc.heightfield(fine, fine, h, { x: wide, y: 1, z: wide }).setTranslation(x0 + wide / 2, 0, z0 + wide / 2)));
    for (const [x,y,z,i,j,k] of boxes) list.push(this.fixed(R.ColliderDesc.cuboid(x,y,z).setTranslation(i,j,k)));
    return list;
  }
  lift(k, p) {
    for (const c of p.list) this.world.removeCollider(c, false);
    this.patches.delete(k);
    this.patchVisits[(k ^ (k >> 11)) & 1023] = 0;
    if (p.h && this.samples[p.fine].length < KEEP) this.samples[p.fine].push(p.h);
  }
  // the ground is another from now on, r m round a place
  dig(x, z, r) {
    // Keep patches outside the circular impact, including the corners of
    // its bounding square. Walking continues to query the live floor.
    const half = BLOCK*T/2, radius2 = (r + 0.1) ** 2;
    for (const [key,p] of this.patches) {
      const dx = Math.max(0, Math.abs(p.x - x) - half), dz = Math.max(0, Math.abs(p.z - z) - half);
      if (dx*dx + dz*dz <= radius2) this.lift(key, p);
    }
    this.wake(x, z, r + 1);
  }
  wake(x, z, r) { for (const b of this.all) if ((b.p.x-x)**2 + (b.p.z-z)**2 < (r+b.reach)**2) this.thaw(b); }
  // A pile may sweep the same patch hundreds of times. Deduplicate
  // only within one dispatch, in first-contact order. lift() invalidates
  // immediately even on a zero-time dig or a rewind.
  beginSweep() {
    this.sweeping = true;
    if (++this.batch >= 2147483647) { this.patchVisits.fill(0); this.batch = 1; }
  }
  feel(b) {
    const fast = 0.1 + STEP * 2, x = b.p1.x + b.v.x * fast, z = b.p1.z + b.v.z * fast, w = BLOCK * T, r = b.reach + 0.3;
    const right = Math.floor((Math.max(x, b.p1.x) + r) / w), bottom = Math.floor((Math.max(z, b.p1.z) + r) / w);
    const top = Math.floor((Math.min(z, b.p1.z) - r) / w);
    for (let i = Math.floor((Math.min(x, b.p1.x) - r) / w); i <= right; i++) for (let j = top; j <= bottom; j++) {
      const k = i * 65536 + j, slot = (k ^ (k >> 11)) & 1023;
      if (this.sweeping && this.patchVisits[slot] === this.batch && this.patchKeys[slot] === k) continue;
      this.patch(i, j);
      this.patchKeys[slot] = k;
      this.patchVisits[slot] = this.batch;
    }
  }
  // whoever walks here pushes what is light out of the way. Null: nobody
  walk(at, r = 0.3, high = 1.5) {
    if (!R || !this.world) return;
    if (!at) { if (this.walker) { this.world.removeRigidBody(this.walker); this.walker = null; } return; }
    WAY.x = at.x; WAY.y = at.y + high / 2 + 0.05; WAY.z = at.z;
    if (!this.walker) {
      this.walker = this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(WAY.x, WAY.y, WAY.z));
      this.world.createCollider(R.ColliderDesc.capsule(high / 2 - r, r).setFriction(0.2).setCollisionGroups(groups(WALKER, LIGHT)), this.walker);
    } else if (v1.copy(this.walker.translation()).distanceTo(WAY) > 1.2) this.walker.setTranslation(WAY, false);
    else this.walker.setNextKinematicTranslation(WAY);
  }

  // ---- moving ----------------------------------------------------------------------------------------------
  // what others did to a piece since it was last shown
  heed(b) {
    const { o, body } = b;
    if (b.rewound) {
      // One sync on resume. Both interpolation endpoints must start at the
      // rewound pose or the first physics frame snaps back to the future.
      b.rewound = false;
      this.thaw(b);
      body.setTranslation(o.p, true); body.setRotation(o.q, true);
      body.setLinvel(o.v, true); body.setAngvel(o.w, true);
      b.p0.copy(o.p); b.p1.copy(o.p); b.p.copy(o.p);
      b.q0.copy(o.q); b.q1.copy(o.q); b.v.copy(o.v); b.w.copy(o.w);
      if (o[b.rest]) this.freeze(b);
      return;
    }
    if (b.frozen && !(o[b.rest] && near(o.p, b.p) && near(o.v, b.v) && near(o.w, b.w))) this.thaw(b);
    if (!near(o.p, b.p)) { v1.copy(o.p).sub(b.p); b.p0.add(v1); b.p1.add(v1); body.setTranslation(b.p1, true); b.p.copy(o.p); }
    if (!near(o.v, b.v)) { body.setLinvel(o.v, true); b.v.copy(o.v); }
    if (!near(o.w, b.w)) { body.setAngvel(o.w, true); b.w.copy(o.w); }
    if (b.asleep && !o[b.rest]) this.thaw(b);
  }
  update(dt) {
    if (!this.world) return;
    this.time += dt;
    this.beginSweep();
    this.audit(G.combat?.destruction?.busy ? 1 : 3);
    let awake = 0;
    for (const b of this.all) { this.heed(b); b.hit = 0; if (!this.quiet(b)) awake += 2 + b.list.length; }
    if (!awake) { this.sweeping = false; this.left = 0; for (const b of this.all) this.show(b, 1); return; }
    // (a great collapse goes by longer steps: half as many of them)
    const h = this.h = awake > CROWD ? STEP * 2 : awake < CROWD / 2 ? STEP : this.h || STEP;
    this.world.timestep = h; this.world.gravity.y = -GRAVITY * WEIGHT.k;
    this.left += Math.min(dt, STEP * MOST);
    const start = typeof performance === 'undefined' ? 0 : performance.now();
    while (this.left >= h) {
      this.left -= h;
      for (const b of this.all) { if (this.quiet(b)) continue; b.p0.copy(b.p1); b.q0.copy(b.q1); this.feel(b); this.swim(b); this.warn(b); }
      this.world.step();
      for (const b of this.all) {
        if (this.quiet(b)) continue;
        const p = b.body.translation(), v = b.body.linvel(), w = b.body.angvel();
        b.p1.copy(p); b.q1.copy(b.body.rotation());
        // (how hard it was stopped: what its own weight did not do to its speed)
        const hit = Math.hypot(v.x - b.v.x, v.y - b.v.y + GRAVITY * WEIGHT.k * h, v.z - b.v.z) + 0.4 * b.reach * Math.hypot(w.x - b.w.x, w.y - b.w.y, w.z - b.w.z);
        if (hit > b.hit) b.hit = hit;
        b.v.copy(v); b.w.copy(w);
        // (what hardly stirs any more lies. One that begins to lean gathers speed, however slow it is: that is no rest)
        const twice = h > STEP ? 2 : 1, slow = Math.hypot(v.x, v.y, v.z) + Math.min(1, b.reach) * Math.hypot(w.x, w.y, w.z), leans = slow > 0.03 && slow > b.mean * 1.12;
        b.mean += (slow - b.mean) * 0.06 * twice;
        const was = b.still;
        b.still = slow > 0.3 ? Math.max(0, was - 8) : leans ? was : was + (slow < 0.06 ? 4 : 1) * twice;
        if (slow > 0.3 && (was > 0 || !b.told)) { b.told = true; this.stir(b); } else if (hit > 1) this.stir(b, hit);
        if (b.still > 60) this.freeze(b);
        // (a net under it all)
        if (p.y < -80 || !Number.isFinite(p.y)) { b.lost = true; b.body.sleep(); }
      }
      if (start && performance.now() - start > 9) { this.left = Math.min(this.left, h * 0.5); break; }
    }
    this.sweeping = false;
    if (start) this.cost += (performance.now() - start - this.cost) * 0.1;
    const k = this.left / h;
    for (const b of this.all) this.show(b, k);
  }
  show(b, k) {
    const { o } = b, asleep = this.quiet(b);
    if (asleep && b.asleep && o[b.rest]) return;
    if (asleep) { k = 1; b.v.set(0, 0, 0); b.w.set(0, 0, 0); b.p0.copy(b.p1); b.q0.copy(b.q1); }
    b.p.lerpVectors(b.p0, b.p1, k); b.q.slerpQuaternions(b.q0, b.q1, k); b.asleep = o[b.rest] = asleep;
    o.p.copy(b.p); o.q.copy(b.q); o.v.copy(b.v); o.w.copy(b.w);
  }
  // wood floats, stone sinks slowly
  swim(b) {
    const level = b.waterLevel ?? POND.at?.(b.p1.x, b.p1.z)?.level;
    if (b.p1.y < level) { if (b.wet) return; b.body.setLinearDamping(2.4); b.body.setAngularDamping(2.4); b.wet = true; } else if (b.wet) { b.wet = false; b.body.setLinearDamping(0.02); b.body.setAngularDamping(0.25); }
  }
  // where it touches what it struck: the spot that presses hardest, or its lowest point
  spot(b, out = new THREE.Vector3()) {
    let most = -1;
    for (const c of b.list) this.world.contactPairsWith(c, other => this.world.contactPair(c, other, m => {
      for (let i = 0; i < m.numSolverContacts(); i++) { const f = m.contactImpulse(i) || 0, p = f > most && m.solverContactPoint(i); if (p) { most = f; out.set(p.x, p.y, p.z); } }
    }));
    return most >= 0 ? out : out.copy(b.p1).setY(b.p1.y - b.reach * 0.6);
  }
  clear() { for (const b of this.all) { b.dead = true; b.body = null; } this.world?.free(); this.world = null; this.all.clear(); this.frozen.clear(); this.of.clear(); this.patches.clear(); this.patchVisits.fill(0); this.walls.clear(); this.names.clear(); this.round = null; this.walker = null; this.left = 0; }
}

// everything once, on things nobody sees: the first step of a fresh engine takes a hundred times as long as those after it
function rehearse() {
  const all = new Solids({ floorAt: (x, z) => Math.sin(x) * 0.1 + Math.cos(z) * 0.1 }), hull = new Float32Array([-1, -1, -1, 1, -1, -1, 1, -1, 1, -1, -1, 1, -1, 0.4, -1, 1, 1, -1, 1, 1, 1, -1, 0.4, 1]);
  const piece = (x, y, z) => ({ p: new THREE.Vector3(x, y, z), q: new THREE.Quaternion(), v: new THREE.Vector3(1, 0, 0), w: new THREE.Vector3(0, 1, 0), rest: false });
  all.stand('wall', [{ box: [3, 1, 0.3], at: [1, 1, 1] }, { hull }]);
  for (let i = 0; i < 40; i++) all.add(piece(i % 5 * 1.5, 1.4 + i * 0.3, i % 3), i % 2 ? [{ hull: hull.map(v => v * 0.6) }] : [{ box: [0.6, 0.4, 0.5], at: [0, 0, 0] }, { box: [0.3, 0.8, 0.3], at: [0.9, 0, 0] }], { slick: i % 4 < 2, reach: 1.2 });
  for (let i = 0; i < 90; i++) all.update(STEP);
  for (const b of all.all) all.spot(b);
  all.clear();
}

// a body's own corners, few enough of them, for its hull. scale: how large it is drawn
export function hullOf(geometry, scale = 1, most = 90) {
  const P = geometry.getAttribute('position'), n = P.count, ways = [];
  if (n <= most) { const out = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) out[i] = P.array[i] * scale; return out; }
  // (the outermost each of many ways)
  for (let i = 0; i < most; i++) { const y = 1 - 2 * (i + 0.5) / most, r = Math.sqrt(1 - y * y), a = i * 2.39996; ways.push([Math.cos(a) * r, y, Math.sin(a) * r, -Infinity, 0]); }
  const step = Math.max(1, Math.floor(n / 1400));
  for (let i = 0; i < n; i += step) { const x = P.array[i * 3], y = P.array[i * 3 + 1], z = P.array[i * 3 + 2]; for (const w of ways) { const d = x * w[0] + y * w[1] + z * w[2]; if (d > w[3]) { w[3] = d; w[4] = i; } } }
  const picks = [...new Set(ways.map(w => w[4]))], out = new Float32Array(picks.length * 3);
  picks.forEach((i, k) => { for (let a = 0; a < 3; a++) out[k * 3 + a] = P.array[i * 3 + a] * scale; });
  return out;
}
