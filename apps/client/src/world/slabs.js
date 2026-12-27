// What comes off a building in one piece (combat/stoneworks.js): stones still joined to one another fall together, slide off a cut,
// tip over what is left under them, lie on one another and break where they strike - the harder, the more of them. How they move is
// world/physics.js; here is what a piece is made of and how it comes apart. No drawing here.
import * as THREE from 'three';
import { cornerOf, halved, midOf, pieces, bulkOf, settled, shapes, shapeOf } from './severing.js';
import { slabShapes } from './slab-shapes.js';
import { STONE, STONE_DENSITY } from './stones.js';

// m3 of the least that holds together, and of what is broken no further by a fall; how many at once, and from how many on they break
// into fewer, and the small ones all the way; m/s that breaks one; s one stays smooth
export const SLAB = { least: 0.16, small: 1.1, max: 64, crowd: 20, hard: 5, slick: 2.6 };
const KICK = 0.42;                                     // s after the last cut
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();

export const clusters = stones => pieces(stones);
export const placeOf = (s, out = new THREE.Vector3()) => s.parts ? out.fromArray(midOf(s)) :
  out.set((s.i + 0.5) * STONE, s.floor + s.k * STONE + STONE / 2, (s.j + 0.5) * STONE);

export class Slab {
  // stones: joined (as they were built, with what blades left of them); from: the one it broke off, whose way of moving it keeps
  constructor(stones, from = null) {
    this.stones = stones; this.set = new Map(); this.home = new THREE.Vector3(); this.bulk = 0;        // home: its middle as it was built
    for (const s of stones) {
      this.set.set(s.i + s.j * 512 + s.k * 262144, s);
      if (!s.parts) {
        const mass = STONE**3;
        this.bulk += mass;
        this.home.x += (s.i+.5)*STONE*mass; this.home.y += (s.floor+(s.k+.5)*STONE)*mass; this.home.z += (s.j+.5)*STONE*mass;
        continue;
      }
      const m = midOf(s); this.bulk += m[3]; this.home.x += m[0] * m[3]; this.home.y += m[1] * m[3]; this.home.z += m[2] * m[3]; }
    this.home.divideScalar(this.bulk || 1);
    this.p = this.home.clone(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.w = new THREE.Vector3();
    this.age = 0; this.asleep = false; this.broke = -1; this.struck = from?.struck || 0; this.slick = 0; this.mesh = null; this.body = null;
    this.part = !!from; this.unmade = false;
    let far = 0;
    for (const s of stones) {
      const x=(s.i+.5)*STONE-this.home.x, y=s.floor+(s.k+.5)*STONE-this.home.y, z=(s.j+.5)*STONE-this.home.z;
      far = Math.max(far,x*x+y*y+z*z);
    }
    this.reach = Math.sqrt(far) + STONE * 0.8;
    if (from) {
      this.q.copy(from.q); this.age = this.broke = from.age;
      const r = v2.copy(this.home).sub(from.home).applyQuaternion(from.q);
      this.p.copy(from.p).add(r); this.w.copy(from.w); this.v.copy(from.v).add(v1.copy(from.w).cross(r));
    }
  }
  has(i, j, k) { return this.set.has(i + j * 512 + k * 262144); }
  world(local, out = new THREE.Vector3()) { return out.copy(local).applyQuaternion(this.q).add(this.p); }
  where(s, out = new THREE.Vector3()) { return this.world(placeOf(s, out).sub(this.home), out); }
  speedAt(at, out = new THREE.Vector3()) { return out.copy(this.w).cross(v1.copy(at).sub(this.p)).add(this.v); }
  // a plane in the world (n . x = n . p) as it lies in what it was built as
  plane(p, n) { const q = this.q.clone().invert(), m = n.clone().normalize().applyQuaternion(q), a = p.clone().sub(this.p).applyQuaternion(q).add(this.home); return [m.x, m.y, m.z, m.dot(a)]; }
  takeShapes() {
    const list = this.colliders || shapes(this.stones, this.home);
    this.colliders = null;
    return list;
  }
  shapes(solids = null) {
    return slabShapes(this.takeShapes(), this.bulk, solids);
  }
  get dense() { return STONE_DENSITY[this.stones[this.stones.length >> 1].mat]; }
}

// solids: world/physics.js. crumbled(stones, slab): these are loose pieces now; struck({ slab, at, speed }): it hit something;
// shown(slab) / gone(slab, broken): to draw it anew, or no more
export class Slabs {
  constructor({ solids, crumbled = () => {}, struck = () => {}, shown = () => {}, gone = () => {}, random = Math.random }) {
    Object.assign(this, { solids, crumbled, struck, shown, gone, random }); this.all = [];
  }
  // what came off, by what hangs together ([{ stones, bulk }]). The stones of those too small to hold together are handed back
  add(sets, push) {
    const loose = [];
    for (const set of sets) {
      if (set.bulk < this.least || !this.solids.on) { loose.push(...set.stones); continue; }
      const slab = new Slab(set.stones);
      push?.(slab); this.join(slab);
    }
    return loose;
  }
  get least() { return SLAB.least * (1 + 5 * Math.min(1, Math.max(0, (this.all.length - SLAB.crowd) / SLAB.crowd))); }
  join(slab) {
    this.all.push(slab); this.shown(slab);
    if (this.all.length > SLAB.max) this.crumble(this.all.reduce((a, b) => (b !== slab && b.bulk < a.bulk ? b : a)));
  }
  free(slab) { this.solids.remove(slab.body); slab.body = null; }
  drop(slab, broken = false) { const n = this.all.indexOf(slab); if (n >= 0) { this.all.splice(n, 1); this.free(slab); this.gone(slab, broken); } }
  crumble(slab) { this.drop(slab); this.crumbled(slab.stones, slab); }
  // all of its stones along a plane in two: what hangs together then, or null if all of it is on one side
  split(stones, plane) {
    let cut = false, lo = false, hi = false;
    plane = settled(plane, stones[0].floor);
    const half = STONE / 2 * (Math.abs(plane[0]) + Math.abs(plane[1]) + Math.abs(plane[2]));
    const now = stones.map(s => {
      const far = (s.i + 0.5) * STONE * plane[0] + (s.floor + s.k * STONE + STONE / 2) * plane[1] +
        (s.j + 0.5) * STONE * plane[2] - plane[3];
      const parts = Math.abs(far) < half && halved(s, plane);
      if (parts) { cut = true; return { ...s, of: s.of || s, parts }; }
      if (far > 0) hi = true; else lo = true;
      return s;
    });
    if (!cut && !(lo && hi)) return null;
    const sets = pieces(now);
    return sets.length > 1 ? sets : null;
  }
  // it breaks: the stones at the place it struck are loose, and the rest cracks right through there, a hard blow several times
  crack(slab, at, speed) {
    const r = Math.min(1.3, 0.12 + 0.07 * speed), near = [], rest = [], p = new THREE.Vector3(), R = () => this.random() - 0.5;
    for (const s of slab.stones) (slab.where(s, p).distanceTo(at) < r * (0.8 + 0.4 * ((s.i * 7 + s.j * 13 + s.k * 5) % 10) / 10) ? near : rest).push(s);
    let sets = pieces(rest);
    for (let n = Math.min(slab.bulk > 60 || this.all.length > SLAB.crowd ? (this.all.length > SLAB.crowd * 2 ? 1 : 2) : 3, Math.floor((speed - SLAB.hard) / 2.6) + 1); n > 0; n--) {
      const big = sets.findIndex(o => o.bulk > SLAB.small);
      if (big < 0) break;
      // (through the largest of what is left, between where it was struck and its middle)
      const o = sets[big], mid = new THREE.Vector3(), c = new THREE.Vector3();
      for (const s of o.stones) mid.add(placeOf(s, c));
      mid.divideScalar(o.stones.length).sub(slab.home); slab.world(mid, mid);
      c.copy(at).lerp(mid, 0.45 + 0.5 * this.random());
      const along = v2.copy(mid).sub(at), way = new THREE.Vector3(R(), R(), R()).normalize();
      // (a crack runs away from the blow, so that both sides of it are large)
      if (along.lengthSq() > 0.1) way.addScaledVector(along, -0.8 * way.dot(along) / along.lengthSq()).normalize();
      const parts = this.split(o.stones, slab.plane(c, way));
      if (!parts) continue;
      sets.splice(big, 1, ...parts); sets.sort((a, b) => b.bulk - a.bulk);
    }
    if (!near.length && sets.length < 2) return false;
    this.fall(slab, sets, near, one => { one.v.multiplyScalar(0.85); one.w.x += R() * 0.9; one.w.y += R() * 0.9; one.w.z += R() * 0.9; });
    return true;
  }
  // it is these pieces and loose stones from now on
  fall(slab, sets, loose, push) {
    const { least } = this;
    this.all.splice(this.all.indexOf(slab), 1); this.free(slab);
    for (const set of sets) { if (set.bulk < least) { loose.push(...set.stones); continue; } const one = new Slab(set.stones, slab); push?.(one); this.join(one); }
    if (loose.length) this.crumbled(loose, slab);
    // (last, so that it can be seen until its parts are)
    this.gone(slab, true);
  }
  // a blade goes through it at p, square to n: what is on either side of it is a piece of its own from then on, and they part.
  // False: all of it is on one side
  part(slab, p, n) {
    const way = n.clone().normalize(), sets = this.split(slab.stones, slab.plane(p, way));
    if (!sets) return false;
    this.fall(slab, sets, [], one => {
      const side = v2.copy(one.p).sub(p).dot(way) > 0 ? 1 : -1, k = side * (one.bulk < 3 ? 1.6 : 1);
      one.slick = SLAB.slick; one.broke = one.age + 0.4;
      if (Math.abs(way.y) < 0.35 && this.tall(one)) { const l = Math.hypot(way.x, way.z) * side; this.release(one, [-way.z, 0, way.x], [way.x / l, way.z / l]); this.over(one, way.x / l, way.z / l); return; }
      one.v.x += way.x * k; one.v.z += way.z * k; one.v.y += Math.max(0, way.y * k * 0.6); one.w.x += way.z * k * 0.35; one.w.z -= way.x * k * 0.35;
    });
    return true;
  }
  // it was cut off: if it has not gone anywhere a moment after the last cut, it is pushed out along the blade. Where strokes cross, pieces
  // lie wedged in one another, but that way (dir) no cut holds any of them
  release(slab, dir, away = null) { slab.due = { at: slab.age + KICK, p: slab.p.clone(), away, dir: v1.set(dir[0], 0, dir[2]).normalize().clone(), n: 0 }; }
  urge(slab) {
    const { due } = slab;
    if (slab.p.distanceTo(due.p) > Math.min(1.5, slab.reach * 0.4)) { slab.due = null; return; }
    // (the half of something split: over it goes, away from the other)
    if (due.away && !due.n++) { slab.asleep = false; due.at = slab.age + KICK * 3; this.over(slab, due.away[0], due.away[1], 1.25); return; }
    const v = 2.7 + 0.7 * due.n, side = (due.n + (slab.stones[0].i & 1)) % 2 ? 1 : -1;
    slab.asleep = false; slab.slick = SLAB.slick; this.solids.smooth(slab.body);
    // (no two alike, so that they part from one another too)
    slab.v.x += due.dir.x * v - due.dir.z * side * 0.5; slab.v.z += due.dir.z * v + due.dir.x * side * 0.5; slab.v.y += 0.5;
    slab.w.x += due.dir.z * 0.35; slab.w.z -= due.dir.x * 0.35; slab.w.y += side * 0.3;
    if (++due.n > 3) slab.due = null; else due.at = slab.age + KICK * 2;
  }
  tall(slab) { const { half } = this.box(slab); return half[1] > 1.2 && slab.p.y - half[1] < slab.stones[0].floor + 0.8; }
  // over the edge of its own foot, to a side: just more than it takes to stand on it. A broad one is shoved
  over(slab, dx, dz, more = 1) {
    const { half } = this.box(slab), foot = Math.abs(dx) * half[0] + Math.abs(dz) * half[2], high = half[1];
    const lift = Math.hypot(foot, high) - high, turn = (foot * foot + high * high) * 1.34, w = Math.sqrt(2 * 14 * lift / turn) * 1.22 * more;
    if (w > 1.5) { slab.slick = SLAB.slick; slab.v.set(dx * 1.9, 0, dz * 1.9); return; }
    const spin = Math.max(0.25, w); slab.slick = 0.05;
    slab.w.set(dz * spin, 0, -dx * spin); slab.v.set(dx * spin * high, spin * foot, dz * spin * high);
  }
  // its bounds, as it was built: { p (in the world), q, half }
  box(slab) {
    const lo = [Infinity, Infinity, Infinity], hi = lo.map(v => -v), p = new THREE.Vector3();
    const take = c => c.forEach((v, a) => { lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v); });
    for (const s of slab.stones) if (s.parts) for (const o of s.parts) shapeOf(s, o).points.forEach(take); else { const c = cornerOf(s); take(c); take(c.map(v => v + STONE)); }
    return { p: slab.world(p.set((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2).sub(slab.home), new THREE.Vector3()), q: slab.q, half: hi.map((v, a) => (v - lo[a]) / 2) };
  }
  // before the bodies move
  ready() {
    for (const slab of [...this.all]) if (!slab.body && !slab.unmade) {
      // The worker can run the volume tests alongside collider creation.
      // If every piece might be filtered away, decide here so crumble()
      // still happens on this tick.
      const parts = slab.takeShapes();
      const defer = this.solids.remote && parts.length > 3 &&
        (parts.length <= 40 || parts.some(p => !p.hull || p.hull.length > 72));
      const list = defer ? parts : slabShapes(parts, slab.bulk, this.solids);
      slab.body = this.solids.add(slab, list, { slabBulk: defer ? slab.bulk : undefined, dense: slab.dense, rest: 'asleep', reach: slab.reach, slick: slab.slick > 0, grip: 0.62 });
      if (!slab.body) this.crumble(slab);
    }
  }
  // ... and after
  update(dt, prepared = false) {
    if (!prepared) this.ready();
    let crackedAt = null;
    for (const slab of [...this.all]) {
      const b = slab.body;
      if (!b) continue;
      if (b.dead) { slab.body = null; continue; }
      if (b.lost) { this.drop(slab); continue; }
      if (slab.aftershock && (crackedAt === null || performance.now() - crackedAt < 1.5)) {
        crackedAt ??= performance.now();
        const { stone, speed } = slab.aftershock;
        slab.aftershock = null;
        if (this.crack(slab, slab.where(stone, new THREE.Vector3()), speed)) continue;
      }
      if (slab.asleep && !slab.due) continue;
      slab.age += dt;
      if (slab.due && slab.age > slab.due.at) this.urge(slab);
      if (slab.asleep) continue;
      if (slab.slick > 0 && (slab.slick -= dt) <= 0) this.solids.rough(b);
      if (b.hit < SLAB.hard * 0.5 || slab.age - slab.broke < 0.12) continue;
      const at = this.solids.spot(b, new THREE.Vector3()), speed = b.hit;
      slab.broke = slab.age;
      this.struck({ slab, at, speed });
      if (slab.gripped) continue;                              // (held together by a spell: power-magic.js)
      // (small ones are tougher: they only break when they are thrown)
      if (speed > (slab.bulk > SLAB.small * (this.all.length > SLAB.crowd ? 3 : 1) ? SLAB.hard : SLAB.hard * 2.2)) this.crack(slab, at, speed);
    }
  }
  wake(x, z, r) { for (const s of this.all) if (s.asleep && Math.hypot(s.p.x - x, s.p.z - z) < r + s.reach) s.asleep = false; }
  // as Debris.pull: into a hole, up in a storm. One that comes to its middle is gone, one that comes near falls apart
  pull(at, reach, force, dt, { eat = 0, swirl = 0, up = 0 } = {}) {
    let n = 0;
    for (const s of [...this.all]) {
      const d = s.p.distanceTo(v1.set(at.x, at.y, at.z));
      if (d >= reach) continue;
      if (d < eat) { this.drop(s); n += s.stones.length; continue; }
      if (d < Math.min(reach * 0.45, eat * 1.6 + 4)) { this.crumble(s); continue; }
      const k = (1 - d / reach) * dt / (d || 1), dx = at.x - s.p.x, dy = at.y - s.p.y, dz = at.z - s.p.z;
      s.asleep = false;
      s.v.x += dx * force * k - dz * swirl * k * 2; s.v.z += dz * force * k + dx * swirl * k * 2; s.v.y += dy * force * k + up * k * d;
      s.w.x += dt; s.w.z -= dt;
    }
    return n;
  }
  // thrown away from a blow at a place, the nearest of them broken by it. Returns how many it reached
  blast(at, r, power) {
    let n = 0;
    const p = new THREE.Vector3();
    for (const s of [...this.all]) {
      if (s.unmade || s.age < 0.25 || Math.hypot(s.p.x - at.x, s.p.y - at.y, s.p.z - at.z) > r + s.reach) continue;
      let near = null, far = Infinity;
      for (const o of s.stones) { const d = s.where(o, p).distanceTo(at); if (d < far) { far = d; near = o; } }
      if (far > r) continue;
      n++;
      const away = s.p.clone().sub(at), k = (1.2 + 1.3 * power) / Math.max(1, s.bulk ** 0.4);
      away.y = Math.max(0.4 * away.length(), away.y); away.normalize();
      s.asleep = false; s.v.addScaledVector(away, k); s.w.x += away.z * k * 0.5; s.w.z -= away.x * k * 0.5;
      // All impulses arrive on the wave. Spread the secondary fractures
      // across physics steps when a huge blast hits a whole pile at once.
      const speed = 3 + 3 * power;
      if (r >= 18) s.aftershock = { stone: near, speed: Math.max(speed, s.aftershock?.speed || 0) };
      else this.crack(s, s.where(near, new THREE.Vector3()), speed);
    }
    return n;
  }
  // none may close over someone's eyes: what comes so near to them, moving, falls apart
  spare(eye, r = 0.9, impact) {
    const p = new THREE.Vector3();
    for (const s of [...this.all]) if (!s.asleep && !s.unmade && s.v.lengthSq() > 0.6 && s.p.distanceToSquared(eye) < (s.reach + r) ** 2 && s.stones.some(o => s.where(o, p).distanceToSquared(eye) < r * r)) {
      impact?.(s, p, eye);
      this.crumble(s);
    }
  }
  clear() { for (const s of [...this.all]) this.drop(s); }
  get moving() { return this.all.some(s => !s.asleep); }
}
export { bulkOf };
