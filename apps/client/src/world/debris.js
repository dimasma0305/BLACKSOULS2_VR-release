// What a broken thing leaves (breakables.js, breach.js, stoneworks.js): rough pieces in the colours of what it was, that
// fly, tumble, knock against one another and come to rest on a side of their own, on the floor or on a heap; and the stump
// that stays where it stood. A few instanced draws; no lights, and nothing that stops anyone: who walks through kicks them.
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import { RubbleGPU, CELL, HEADS, SMALL } from './rubble-gpu.js';
import { G } from '../core/globals.js';
import { chipDetail, chipOf, FULL, LIMITS, VISUAL } from '../game/destruction-library.js';
import { VisualDebris } from './visual-debris.js';
import { TS } from './tiles.js';

export const T = 1.5;                                 // metres a tile (mapmesh.js)
export const MAX_BLOCKS = 1200;
// (how heavy loose pieces are: the sandbox can make them light - game/sandbox.js)
import { WEIGHT, POND } from './medium.js';
export { WEIGHT, POND };
const GRAVITY = 14, BOUNCE = 0.28, GRIP = 0.55, STILL = 0.3;
const SPLIT = LIMITS.fragment;                                   // m: what a blade still cuts in two
const at3 = new THREE.Vector3(), go3 = new THREE.Vector3();
const KINDS = 5;
// how long a piece is each way, of its size: stone, wood, a roof's tile
const FORMS = { glass: [[1.3, 0.08, 0.72], [0.74, 0.06, 0.45]], metal: [[1.1, 0.16, 0.46], [0.81, 0.42, 0.25]], rock: [[1, 0.78, 0.86], [1, 0.55, 0.8], [0.9, 0.86, 0.94], [1, 0.62, 0.66]], splinter: [[1.7, 0.2, 0.34], [1.35, 0.26, 0.26], [1.9, 0.16, 0.5]], tile: [[1, 0.2, 0.8], [0.8, 0.18, 0.62]] };
const axis = new THREE.Vector3(), turnBy = new THREE.Quaternion(), way = new THREE.Vector3();
// how a piece lies: its three ways, kept beside it
function frame(b) {
  const { x, y, z, w } = b.q, a = b.ax ||= new Float64Array(9);
  a[0] = 1 - 2 * (y * y + z * z); a[1] = 2 * (x * y + z * w); a[2] = 2 * (x * z - y * w);
  a[3] = 2 * (x * y - z * w); a[4] = 1 - 2 * (x * x + z * z); a[5] = 2 * (y * z + x * w);
  a[6] = 2 * (x * z + y * w); a[7] = 2 * (y * z - x * w); a[8] = 1 - 2 * (x * x + y * y);
}
// how far it reaches along (x, y, z), as the round body that fits in it - a tile is thin one way and wide the others - and, into
// `out`, which way its side there faces
function reachOf(b, x, y, z, out) {
  const a = b.ax, h = b.half;
  let sum = 0;
  for (let i = 0; i < 3; i++) {
    const k = i * 3, c = (a[k] * x + a[k + 1] * y + a[k + 2] * z) / h[i], g = c / h[i];
    sum += c * c; out.x += a[k] * g; out.y += a[k + 1] * g; out.z += a[k + 2] * g;
  }
  return 1 / Math.sqrt(sum || 1);
}
const face = { x: 0, y: 0, z: 0 }, HOLDS = 0.35, LOOK = 90, TRIES = 5, CROWD = 420;       // HOLDS: how much upward a side must face to carry; LOOK: pieces looked after a frame; CROWD: so many moving at once are each held apart every other step
const slot = (x, y, z) => ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) % HEADS;

// broken stone: the hull of points on a rough box, each side a little lighter or darker than the next. One metre each way
function rough(seed) {
  let n = seed * 7919 + 13;
  const rand = () => ((n = (n * 48271) % 2147483647) / 2147483647), points = [];
  for (let i = 0; i < 8; i++) {
    const c = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], cut = rand() < 0.45;
    // (some corners are knocked off)
    for (let k = 0; k < (cut ? 3 : 1); k++) points.push(new THREE.Vector3(...c.map((v, a) => v * 0.5 * (cut && a === k ? 0.35 + 0.25 * rand() : 0.84 + 0.16 * rand()))));
  }
  const g = new ConvexGeometry(points), p = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(p.count * 3), tones = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${nor.getX(i).toFixed(2)},${nor.getY(i).toFixed(2)},${nor.getZ(i).toFixed(2)}`;
    if (!tones.has(k)) tones.set(k, 0.78 + 0.3 * rand());
    col.fill(tones.get(k), i * 3, i * 3 + 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

// Collision already expanded the quaternion into three axes. Use the
// same basis for live prediction and history, including a hidden slot.
function writePose(a,j,b,predict) {
  if (!b.size) { a.fill(0,j,j+16); a[j+15]=1; return; }
  for (let k=0;k<3;k++) {
    const d=j+k*4, s=b.half[k]*2, p=k*3;
    a[d]=b.ax[p]*s; a[d+1]=b.ax[p+1]*s; a[d+2]=b.ax[p+2]*s; a[d+3]=0;
  }
  a[j+12]=b.x+b.vx*predict; a[j+13]=b.y+b.vy*predict; a[j+14]=b.z+b.vz*predict; a[j+15]=1;
}

export class Debris {
  constructor(parent, max = MAX_BLOCKS) {
    this.seed = 1561; this.max = max; this.blocks = []; this.next = 0; this.watch = 0; this.turn = 0; this.dirty = false;
    this.material = new THREE.MeshLambertMaterial({ vertexColors: true });
    // (block n is drawn by mesh n % KINDS)
    this.meshes = Array.from({ length: KINDS }, (_, i) => {
      const mesh = new THREE.InstancedMesh(rough(i + 1), this.material, Math.ceil(max / KINDS));
      mesh.name = 'debris'; mesh.count = 0; mesh.frustumCulled = false; mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.setColorAt(0, new THREE.Color(1, 1, 1));
      return mesh;
    });
    this.heads = new Int32Array(HEADS); this.links = new Int32Array(max);
    this.stumps = new THREE.Group();
    this.stumpMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.root = new THREE.Group(); this.root.name = 'breakables';
    this.root.add(...this.meshes, this.stumps);
    parent.add(this.root);
  }
  get count() { return this.meshes.reduce((n, m) => n + m.count, 0); }
  // Cosmetic rotations have a separate sequence so cheaper chips consume
  // no combat rolls and replay doesn't need to generate any new poses.
  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }
  motes(at, v, size, color, kind, gravity) {
    const floor = G.floorAt?.(at.x / T - 0.5, at.z / T - 0.5);
    if (!Number.isFinite(floor)) return;
    (this.visual ||= new VisualDebris(this.root)).add(at, v, size, color, 6, kind, floor, gravity);
  }
  // Above capacity the oldest blocks go first.
  throwBlock(at, vel, size, color, spin = 6, kind = 'rock', keep = false) {
    const stats = G.combat?.destruction;
    const detail = chipDetail(at, size, keep, stats, this);
    const lake = G.scenery?.water;
    if (detail === VISUAL && G.floorAt && (!POND.at?.(at.x, at.z) ||
        size < 0.1 && lake?.waves?.on && lake.waves.at(at.x, at.z))) {
      const floor = G.floorAt(at.x / T - 0.5, at.z / T - 0.5);
      if (Number.isFinite(floor)) {
        (this.visual ||= new VisualDebris(this.root)).add(at, vel, size, color, spin, kind, floor, GRAVITY * WEIGHT.k);
        stats.visual++;
        return;
      }
    }
    if (stats) { if (detail === FULL) stats.full++; else stats.simple++; }
    const i = this.next; this.next = (i + 1) % this.max;
    // (what lay on the one it takes the place of: looked after)
    if (this.blocks[i]?.rest) this.watch = this.max * 2;
    const forms = kind === 'ice' ? FORMS.glass : FORMS[kind] || FORMS.rock, form = forms[Math.floor(this.random() * forms.length)], R = () => this.random() - 0.5;
    // Keep the same fields on dry, wet, sleeping and GPU-updated chips.
    // Changing the layout mid-flight slows every hot loop over the pool.
    this.blocks[i] = { ax: new Float64Array(9), big: 0, land: 0, air: 0, held: false, tries: 0, wet: false,
      simple: detail !== FULL, grip: chipOf(kind).grip, bounce: chipOf(kind).bounce, x: at.x, y: at.y, z: at.z, vx: vel.x, vy: vel.y, vz: vel.z, size, half: form.map(k => k * size / 2), r: size * (form[0] + form[1] + form[2]) / 6 * 0.92,
      q: new THREE.Quaternion(R(), R(), R(), R() || 0.1).normalize(), w: new THREE.Vector3(R(), R(), R()).multiplyScalar(2 * spin), rest: false, set: false, low: 0, age: 0, floats: kind === 'splinter', lean: kind === 'rock' ? 0.04 + 0.4 * this.random() ** 1.6 : 0.03 };
    const mesh = this.meshes[i % KINDS], n = Math.floor(i / KINDS);
    mesh.count = Math.max(mesh.count, n + 1);
    mesh.setColorAt(n, color); mesh.instanceColor.needsUpdate = true;
    frame(this.blocks[i]);
    const b = this.blocks[i]; b.big = Math.max(b.half[0], b.half[1], b.half[2]);
    this.dirty = true; this.launched = (this.launched || 0) + 1; this.thrown = (this.thrown || 0) + 1;
  }
  // Don't run a second forward pool scan, rebuild the spatial grid, or
  // recompute a matrix from a quaternion we just expanded for collision.
  playHistory(tracks,time) {
    this.gpu?.cancel();
    // Slots only disappear during a hold. Keep the live indices packed,
    // and resolve each history once instead of walking a sparse pool and
    // probing the WeakMap every frame. Launches, branches and transfers
    // invalidate the list, even when the ring wraps at the same length.
    let pass=this.playback;
    if (!pass || pass.source!==tracks || pass.thrown!==this.thrown) {
      const slots=this.playSlots ||= new Uint32Array(this.max);
      const rows=[];
      for (let i=0;i<this.blocks.length;i++) {
        const b=this.blocks[i], track=b.size && tracks.get(b);
        if (!track) continue;
        slots[rows.length]=i;
        rows.push(track);
      }
      pass=this.playback={source:tracks, thrown:this.thrown, slots, rows};
    }
    const {slots,rows}=pass;
    let changed=0, live=0;
    for (let n=0;n<rows.length;n++) {
      const i=slots[n], b=this.blocks[i], track=rows[n];
      if (!b.size) continue;
      const mesh=this.meshes[i%KINDS], a=mesh.instanceMatrix.array, j=Math.floor(i/KINDS)*16;
      if (time<=track.born) {
        b.size=0; b.rest=b.set=true;
        a.fill(0,j,j+16); a[j+15]=1;
      } else {
        // Contacts belong to the discarded future, even when a sleeping
        // track can keep the same pose across several rewind samples.
        slots[live]=i;
        rows[live++]=track;
        b.air = 0; b.held = false;
        if (!track.play(b,time,true)) continue;
        frame(b);
        writePose(a,j,b,0);
        b.set=b.rest;
      }
      changed|=1<<(i%KINDS);
    }
    rows.length=live;
    if (changed) {
      this.sorted = -1; this.dirty=true; this.watch=this.max*2;
      for (let k=0;k<KINDS;k++) if (changed & (1<<k)) {
        const mesh=this.meshes[k], attr=mesh.instanceMatrix;
        while (mesh.count && !this.blocks[(mesh.count-1)*KINDS+k]?.size) mesh.count--;
        attr.clearUpdateRanges();
        if (mesh.count) attr.addUpdateRange(0,mesh.count*16);
        attr.needsUpdate=true;
      }
    }
  }
  repose(b) { this.settledGrid = false; frame(b); b.set = false; this.dirty = true; }
  // floorAt(x, z): the floor there in metres; wallAt(x, z, y): the top of a wall there, or -Infinity (y: how high the piece is)
  update(dt, floorAt, wallAt) {
    this.launched = 0;
    if (dt > 0) this.playback = null;
    this.visual?.advance(dt);
    if (this.gpu) dt = this.gpu.receive(this, dt);
    let crowd = 0;
    for (let i = 0; i < this.blocks.length; i++) if (!this.blocks[i].rest) crowd++;
    this.crowd = crowd;
    const moving = crowd > 0;
    if (dt > 0 && moving) {
      if (crowd > CROWD) this.gpu ||= RubbleGPU.create(this.max);
      if (crowd <= CROWD || !this.gpu?.send(this, dt, GRAVITY * WEIGHT.k, POND, floorAt, wallAt)) {
        const steps = dt > 0.026 && crowd < CROWD ? 2 : 1;
        for (let n = 0; n < steps; n++) this.step(dt / steps, floorAt, wallAt);
      }
    }
    if (moving) { this.watch = this.max * 2; this.settledGrid = false; }
    if (dt > 0 && this.watch > 0) this.lookAfter(floorAt, wallAt);
    if (!moving && !this.dirty && !this.moving) return;
    const predict = this.gpu?.carry || 0;
    this.dirty = false;
    let changed = 0;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (b.rest && b.set) continue;
      const mesh = this.meshes[i % KINDS];
      writePose(mesh.instanceMatrix.array, Math.floor(i / KINDS)*16, b, b.rest ? 0 : predict);
      changed |= 1 << (i % KINDS);
      b.set = b.rest;
    }
    for (let k = 0; k < KINDS; k++) if (changed & (1<<k)) {
      const m = this.meshes[k], a = m.instanceMatrix;
      a.clearUpdateRanges();
      if (m.count) a.addUpdateRange(0, m.count * 16);
      a.needsUpdate = true;
    }
    // (none is drawn for those that are gone)
    if (!moving) this.meshes.forEach((mesh, k) => { while (mesh.count > 0 && !this.blocks[(mesh.count - 1) * KINDS + k]?.size) mesh.count--; });
  }
  // whatever lies still lies on something: a few are asked each frame, for as long as anything here has changed. One with nothing
  // under it falls again; one that will not come to rest anywhere is gone
  lookAfter(floorAt, wallAt) {
    if (!this.moving && (!this.settledGrid || this.sorted !== this.thrown)) {
      this.sort();
      this.settledGrid = true;
    }
    const n = this.blocks.length;
    for (let k = Math.min(LOOK, n); k > 0; k--, this.watch--) {
      const i = this.turn = (this.turn + 1) % n, b = this.blocks[i];
      if (!b.rest || !b.size || b.size < SMALL && b.tries > 1 || this.carried(b, i, floorAt, wallAt)) continue;
      if ((b.tries = (b.tries || 0) + 1) > TRIES) { b.size = 0; b.set = false; this.dirty = true; } else this.stir(b);
    }
  }
  carried(b, i, floorAt, wallAt) {
    const pond = POND.at?.(b.x, b.z);
    if (pond && b.y < pond.level + 0.3) return true;
    const under = Math.abs(b.ax[1]) * b.half[0] + Math.abs(b.ax[4]) * b.half[1] + Math.abs(b.ax[7]) * b.half[2], foot = b.y - under * 0.94, top = wallAt(b.x, b.z, b.y);
    if (foot < Math.max(floorAt(b.x, b.z), top <= b.y + 0.05 ? top : -Infinity) + 0.05) return true;
    return this.about(b, i, o => { const t = this.touch(b, o, 0.05); return !!t && t.y > HOLDS * 0.8; });
  }
  // the pieces near enough to one to touch it, till `fn` says yes
  about(b, i, fn) {
    const R = Math.min(CELL, b.big + this.big + 0.05), { heads, links, blocks } = this, bx = b.x, by = b.y, bz = b.z, big = b.big + 0.05;
    const x1 = Math.floor((bx + R) / CELL), y1 = Math.floor((by + R) / CELL), z1 = Math.floor((bz + R) / CELL);
    for (let x = Math.floor((bx - R) / CELL); x <= x1; x++) for (let y = Math.floor((by - R) / CELL); y <= y1; y++) for (let z = Math.floor((bz - R) / CELL); z <= z1; z++) {
      for (let n = heads[slot(x, y, z)]; n >= 0; n = links[n]) {
        if (n === i) continue;
        const o = blocks[n], dx = bx - o.x, dy = by - o.y, dz = bz - o.z, r = big + o.big;
        if (dx * dx + dy * dy + dz * dz < r * r && o.size && fn(o)) return true;
      }
    }
    return false;
  }
  // do two touch (or nearly: slack, m): how deep, and which way the first is pushed out; or null
  touch(b, o, slack = 0) {
    const dx = b.x - o.x, dy = b.y - o.y, dz = b.z - o.z, d2 = dx * dx + dy * dy + dz * dz, most = b.big + o.big + slack;
    if (d2 >= most * most) return null;
    const d = Math.sqrt(d2) || 1e-3, ux = d2 ? dx / d : 0, uy = d2 ? dy / d : 1, uz = d2 ? dz / d : 0;
    face.x = face.y = face.z = 0;
    const near = reachOf(b, ux, uy, uz, face) + reachOf(o, ux, uy, uz, face) + slack;
    if (d >= near) return null;
    const l = Math.hypot(face.x, face.y, face.z) || 1, x = face.x / l, y = face.y / l, z = face.z / l;
    return { x, y, z, deep: (near - d) * Math.max(0.1, ux * x + uy * y + uz * z) };
  }
  sort() {
    this.sorted = this.thrown;
    const all = this.blocks, { heads, links } = this;
    heads.fill(-1); this.big = 0;
    for (let i = 0; i < all.length; i++) {
      const b = all[i];
      if (b.simple || b.size < SMALL) continue;
      if (b.big > this.big) this.big = b.big;
      const h = slot(Math.floor(b.x / CELL), Math.floor(b.y / CELL), Math.floor(b.z / CELL));
      links[i] = heads[h]; heads[h] = i;
    }
  }
  step(dt, floorAt, wallAt) {
    const all = this.blocks, crowded = this.crowd > CROWD, beat = this.beat = (this.beat || 0) ^ 1;
    this.sort();
    for (let i = 0; i < all.length; i++) {
      const b = all[i];
      if (b.rest) continue;
      b.vy -= GRAVITY * WEIGHT.k * dt; b.age += dt;
      // (in water: struck, slowed, and stone sinks to the bed while wood comes up again)
      const pond = POND.at?.(b.x, b.z);
      if (pond && b.y < pond.level) {
        if (!b.wet) { b.wet = true; POND.splash?.(b.x, b.z, pond.level, b.size, Math.hypot(b.vx, b.vy, b.vz)); b.vx *= 0.35; b.vy *= 0.3; b.vz *= 0.35; }
        const drag = Math.max(0, 1 - 3.2 * dt); b.vx *= drag; b.vz *= drag; b.vy = b.vy * drag + GRAVITY * WEIGHT.k * (b.floats ? 1.5 : 0.55) * dt; b.w.multiplyScalar(drag);
        // (carried along where it runs)
        if (pond.vx || pond.vz) { const k = Math.min(1, (b.floats ? 3 : 1.6) * dt); b.vx += (pond.vx - b.vx) * k; b.vz += (pond.vz - b.vz) * k; }
      }
      const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
      const was = b.y;
      let top = wallAt(nx, nz, was);                 // (a table's top, a low wall's: it comes to rest on that)
      if (top > was + 0.05) { b.vx *= -BOUNCE; b.vz *= -BOUNCE; top = wallAt(b.x, b.z, was); } else { b.x = nx; b.z = nz; }
      b.y += b.vy * dt;
      const turn = b.w.length();
      if (turn > 1e-4) b.q.premultiply(turnBy.setFromAxisAngle(axis.copy(b.w).divideScalar(turn), turn * dt)).normalize();
      frame(b);
      // how far its lowest side is under its middle, as it is turned now, and which of its sides is nearest to lying flat
      const least = Math.min(b.half[0], b.half[1], b.half[2]);
      let under = 0, flat = 0, best = -1;
      for (let a = 0; a < 3; a++) {
        const k = Math.abs(b.ax[a * 3 + 1]);
        under += k * b.half[a];
        // (a board or a tile does not stay on its edge)
        if (k > best && b.half[a] <= least * 1.5) { best = k; flat = a; }
      }
      // (high up in the air the floor under it is asked for now and then)
      const high = !pond && b.air > 0 && b.y > b.land + 2.5;
      if (high) b.air--; else { b.land = pond ? pond.y : floorAt(b.x, b.z); b.air = 4; }
      const floor = Math.max(b.land, top <= was + 0.05 ? top : -Infinity) + under * 0.94;
      let held = false;
      if (b.y <= floor) { b.y = floor; held = true; this.land(b, 0, 1, 0, 0); }
      if (b.size >= SMALL && !b.simple) { if (!crowded || (i & 1) === beat) b.held = this.meet(b, i); held = b.held || held; }
      if (!held) { b.low = Math.max(0, b.low - dt); continue; }
      b.low += dt;
      // on something: it rolls while it is quick, then falls onto that side (few lie quite flat: lean)
      const fast = Math.hypot(b.vx, b.vz), up = way.set(+(flat === 0), +(flat === 1), +(flat === 2)).applyQuaternion(b.q);
      if (up.y < 0) up.negate();
      if (fast > 0.7) { const k = Math.min(1, 9 * dt), r = Math.max(0.06, under); b.w.x += (b.vz / r - b.w.x) * k; b.w.z += (-b.vx / r - b.w.z) * k; b.w.y *= 1 - k * 0.5; }
      else {
        b.w.multiplyScalar(Math.max(0, 1 - 12 * dt));
        const off = Math.acos(Math.min(1, up.y));
        if (off > b.lean + 0.01) {
          b.q.premultiply(turnBy.setFromAxisAngle(axis.set(-up.z, 0, up.x).normalize(), Math.min(off - b.lean, 9 * dt))).normalize();
          frame(b);
        }
        if (b.low > 0.12 && Math.abs(b.vy) < 1 && fast < STILL && (off <= b.lean + 0.02 || b.low > 1.5)) { b.rest = true; b.set = false; b.vx = b.vy = b.vz = 0; }
      }
      if (b.low > 4 || b.wet && b.age > 9 || b.age > 7 && fast < 1.5) { b.rest = true; b.set = false; b.vx = b.vy = b.vz = 0; }
    }
  }
  // it struck something that lies the way (nx, ny, nz) from it and goes `over` m/s upward itself
  land(b, nx, ny, nz, over) {
    const into = b.vx * nx + (b.vy - over) * ny + b.vz * nz;
    if (into >= 0) return;
    const back = -into * (1 + (into < -1.2 ? b.bounce ?? BOUNCE : 0));
    b.vx += nx * back; b.vy += ny * back; b.vz += nz * back;
    const k = Math.min(1, into < -1.2 ? b.grip ?? GRIP : Math.min(0.12, (b.grip ?? GRIP) * 0.24));
    b.vx *= 1 - k * ny * ny; b.vz *= 1 - k * ny * ny;
    if (into < -1.2) { b.w.x += b.vz * 3; b.w.z -= b.vx * 3; }
  }
  // the pieces about one: none lies in another. True if it is held up by one
  meet(b, i) {
    let held = false;
    this.about(b, i, o => {
      const t = this.touch(b, o);
      if (!t) return false;
      const { x: ux, y: uy, z: uz, deep } = t, into = (b.vx - o.vx) * ux + (b.vy - o.vy) * uy + (b.vz - o.vz) * uz, share = o.rest ? 0.8 : 0.45;
      b.x += ux * deep * share; b.z += uz * deep * share; if (uy > 0) b.y += uy * deep * share;
      if (into < 0) {
        const heavy = o.size ** 3 / (o.size ** 3 + b.size ** 3);
        // (a hard knock moves one that lay still, and what lay on it)
        if (o.rest && into < -2.4 && heavy < 0.8) this.stir(o);
        const j = -into * (into < -1.5 ? 1.2 : 1) * (o.rest ? 1 : heavy);
        b.vx += ux * j; b.vy += uy * j; b.vz += uz * j;
        if (!o.rest) { const k = -into * (1 - heavy); o.vx -= ux * k; o.vy -= uy * k; o.vz -= uz * k; }
        b.vx *= 0.93; b.vz *= 0.93;
      }
      if (uy > HOLDS) held = true;
      return false;
    });
    return held;
  }
  // one that lay still falls again, and those on it
  stir(b) {
    if (this.sorted !== this.thrown) this.sort();
    const list = [b];
    for (let n = 0; n < list.length && n < 60; n++) {
      const a = list[n];
      if (!a.rest || !a.size) continue;
      a.rest = a.set = false; a.low = a.age = 0;
      if (a.size < SMALL) continue;
      // (those that lie are where they were sorted in)
      this.about(a, -1, o => { if (o.rest && o.y > a.y + 0.04 && Math.hypot(o.x - a.x, o.y - a.y, o.z - a.z) < (o.r + a.r) * 1.15) list.push(o); return false; });
    }
  }
  // a blade goes through them (o: great-forms.js planes; within(x, y, z): is that in its way): each that lies across it is two
  // from then on, down to chips. Returns how many were cut
  cleave(o, within, most = 30) {
    const [nx, ny, nz] = o.n, col = new THREE.Color(); let cut = 0;
    for (let i = 0, n = this.blocks.length; i < n && cut < most; i++) {
      const b = this.blocks[i];
      if (!(b.size >= SPLIT) || !b.rest && b.age < 0.1 || !within(b.x, b.y, b.z)) continue;
      let far = 0, axis = 0, best = -1;
      for (let a = 0; a < 3; a++) { const k = Math.abs(b.ax[a * 3] * nx + b.ax[a * 3 + 1] * ny + b.ax[a * 3 + 2] * nz) * b.half[a]; far += k; if (k > best) { best = k; axis = a; } }
      const off = (b.x - o.x) * nx + (b.y - o.y) * ny + (b.z - o.z) * nz;
      // (nor into sheets: only across a side that is long enough)
      if (Math.abs(off) > far * 0.85 || b.half[axis] < b.big * 0.4) continue;
      this.meshes[i % KINDS].getColorAt(Math.floor(i / KINDS), col);
      if (b.rest) this.stir(b);
      const x = b.ax[axis * 3], y = b.ax[axis * 3 + 1], z = b.ax[axis * 3 + 2], h = b.half[axis] / 2, half = b.half.slice(), size = b.size * 0.8, side = Math.sign(x * nx + y * ny + z * nz) || 1;
      half[axis] = h * 0.97;
      this.throwBlock(at3.set(b.x - x * h, b.y - y * h, b.z - z * h), go3.set(b.vx - nx * side * 1.1, b.vy + 1, b.vz - nz * side * 1.1), size, col, 3, 'rock', true);
      const c = this.blocks[(this.next + this.max - 1) % this.max];
      if (c === b) continue;
      c.half = half.slice(); c.r = b.r * 0.8; c.big = Math.max(...half); c.q.copy(b.q); c.floats = b.floats; c.lean = b.lean; frame(c);
      Object.assign(b, { x: b.x + x * h, y: b.y + y * h, z: b.z + z * h, vx: b.vx + nx * side * 1.1, vy: b.vy + 1, vz: b.vz + nz * side * 1.1, half, size, r: b.r * 0.8, big: c.big, rest: false, set: false, low: 0, age: 0 });
      cut++;
    }
    return cut;
  }
  // nothing lies or flies right before someone's eyes: what comes within r m of them is moved aside, quickly but not at once
  spare(eye, r, dt) {
    for (const b of this.blocks) {
      if (!b.size) continue;
      const dx = b.x - eye.x, dy = b.y - eye.y, dz = b.z - eye.z, near = r + b.big, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 >= near * near) continue;
      const d = Math.sqrt(d2), flat = Math.hypot(dx, dz) || 1e-3, on = Math.min(near - d, 7 * dt);
      if (b.rest) this.stir(b);
      b.x += dx / flat * on; b.z += dz / flat * on; b.vx = b.vx * 0.8 + dx / flat * 0.6; b.vz = b.vz * 0.8 + dz / flat * 0.6;
    }
  }
  // someone at a place (their feet) going (vx, vz) m/s: what lies before them is kicked aside
  kick(x, y, z, vx, vz) {
    const v = Math.hypot(vx, vz);
    if (v < 0.4) return;
    for (const b of this.blocks) {
      if (!b.size || b.y > y + 0.9 || b.y < y - 0.4) continue;
      const dx = b.x - x, dz = b.z - z, reach = 0.42 + b.r;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach || dx * vx + dz * vz < 0) continue;
      const d = Math.hypot(dx, dz);
      if (d > reach) continue;
      if (b.rest) this.stir(b);
      const k = Math.min(v, 5) * 0.55 * Math.min(1, 0.22 / b.size);
      b.vx = Math.max(-4, Math.min(4, vx / v * k + dx / (d || 1) * k)); b.vz = Math.max(-4, Math.min(4, vz / v * k + dz / (d || 1) * k)); b.vy = Math.max(b.vy, 0.25 * k);
    }
  }
  // the floor under a place changed: what lay there falls again
  wake(x, z, r) { this.watch = this.max * 2; for (const b of this.blocks) if (b.rest && b.size && Math.hypot(b.x - x, b.z - z) < r) { b.rest = b.set = false; b.low = b.age = 0; b.vx = b.vz = b.vy = 0; } }
  // drawn toward a place: force m/s2 at its middle, none `reach` m off. swirl: also round it, up: also lifted; what comes
  // within `eat` m is gone. Returns how many
  pull(at, reach, force, dt, { eat = 0, swirl = 0, up: rise = 0 } = {}) {
    let gone = 0;
    for (const b of this.blocks) {
      if (!b.size) continue;
      const dx = at.x - b.x, dy = at.y - b.y, dz = at.z - b.z, d = Math.hypot(dx, dy, dz);
      if (d >= reach) continue;
      if (d < eat) { b.size = 0; b.rest = true; b.set = false; this.dirty = true; gone++; continue; }
      const k = 1 - d / reach;
      if (b.rest) {
        if (Math.max(force * (dy > 0 ? dy / d : 0), rise) * k < GRAVITY * 0.5) continue;      // (too far to be stirred)
        b.rest = b.set = false; b.vx = b.vy = b.vz = 0; b.w.set(3.6, 3, -3.6);
      }
      b.low = b.age = 0;
      const n = d || 1, a = force * k * dt / n, w = swirl * k * dt / n;
      b.vx += dx * a - dz * w * 2; b.vz += dz * a + dx * w * 2; b.vy += dy * a + rise * k * dt;
    }
    return gone;
  }
  get moving() { return this.blocks.some(b => !b.rest); }
  // (material: its own, and not this one's to do away with - trees.js; more: other parts of it, [geometry, material])
  addStump(geometry, at, material = this.stumpMaterial, more = [], own = false) {
    const mesh = new THREE.Mesh(geometry, material);
    for (const [g, m] of more) { const part = new THREE.Mesh(g, m); part.castShadow = true; part.userData.own = own; mesh.add(part); }
    mesh.position.copy(at);
    this.stumps.add(mesh);
    return mesh;
  }
  removeStump(mesh) { this.stumps.remove(mesh); mesh.geometry.dispose(); for (const c of mesh.children) if (c.userData.own) c.geometry.dispose(); }
  dispose() {
    this.visual?.dispose(); this.visual = null;
    this.gpu?.dispose(); this.gpu = null;
    this.root.parent?.remove(this.root);
    for (const s of [...this.stumps.children]) this.removeStump(s);
    for (const m of this.meshes) { m.dispose(); m.geometry.dispose(); }
    this.material.dispose(); this.stumpMaterial.dispose();
    this.blocks = []; this.playback = null;
  }
}

// a thing's drawing cut into blocks n pixels wide: [{ u, v, r, g, b }], u and v its middle in pixels (v from the top)
export function blocksOf(px, w, h, n) {
  const out = [];
  for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) {
    let r = 0, g = 0, b = 0, c = 0;
    for (let j = y; j < Math.min(h, y + n); j++) for (let i = x; i < Math.min(w, x + n); i++) {
      const k = (j * w + i) * 4;
      if (px[k + 3] > 100) { r += px[k]; g += px[k + 1]; b += px[k + 2]; c++; }
    }
    if (c * 2 >= n * n) out.push({ u: x + n / 2, v: y + n / 2, r: r / c, g: g / c, b: b / c });
  }
  // (a drawing's outlines are black, the thing itself is not: such a piece has the colour of the rest)
  const light = o => o.r * 0.3 + o.g * 0.59 + o.b * 0.11, mean = out.reduce((s, o) => s + light(o), 0) / (out.length || 1), own = out.filter(o => light(o) >= mean * 0.6);
  if (own.length) out.forEach((o, i) => { if (light(o) < mean * 0.6) { const p = own[(i * 7) % own.length]; o.r = p.r; o.g = p.g; o.b = p.b; } });
  return out;
}

const rand = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
// the pixels that stay standing of an upright drawing: its lowest rows, torn along the top; of one lying (a tabletop): its
// drawing with holes in it. dark: charred. A new array
export function stumpPixels(px, w, h, { lying = false, seed = 0, dark = false } = {}) {
  const out = Uint8ClampedArray.from(px);
  let bottom = h;
  const row = y => { for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 100) return true; return false; };
  while (bottom > 0 && !row(bottom - 1)) bottom--;
  let top = 0;
  while (top < bottom && !row(top)) top++;
  const left = Math.max(2, Math.min(5, (bottom - top) * 0.1)), torn = Math.max(2, Math.min(7, (bottom - top) * 0.14));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    const gone = lying ? rand((x >> 2) + seed, (y >> 2) + seed * 3) < 0.4 : y < bottom - left - Math.floor(rand((x >> 1) + seed, 7) * torn);
    if (gone) out[k + 3] = 0;
    else if (dark) { out[k] *= 0.28; out[k + 1] *= 0.25; out[k + 2] *= 0.25; }
  }
  return out;
}
export const PX = T / TS;                             // metres a pixel
