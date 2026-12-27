// Water that is moved: where magic strikes a lake (water.js) the water round it is reckoned as columns that push their neighbours,
// for as long as it takes to come to rest. A blast presses it away down to the bed, it stands up all round, runs over the shore and
// comes back; something that draws lifts it into a hill; a blade holds it apart; frost keeps it as it stood. The rules alone, no
// picture: shallow water between nodes, each m² of it as deep as `h`, `q` what flows from a node to the next (m²/s).
// Looks only: nothing here says where one can go.
import { waveStep, paintSurface } from './surface-cpu.js';
import { WaveGPU } from './wave-gpu.js';

export const WAVES = {
  n: 128, cell: 0.375,                                // nodes each way, m between two: those the bed of a lake is made of
  step: 1 / 60, most: 3,                              // s; steps a frame at most
  fast: 13, film: 0.012,                              // m/s; m: less than that is no water any more
  soak: 0.045, back: 0.1, wait: 3,                    // m/s that goes into dry land; how a lake finds its level again (share a s), s after the last blow
  edge: 10, long: 60,                                 // nodes at the rim where it comes to rest, s after which it must
  melt: 14,                                           // s ice stands
};
const G = 9.8, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Waves {
  constructor({ n = WAVES.n, cell = WAVES.cell } = {}) {
    this.n = n; this.cell = cell; this.on = false; this.x0 = 0; this.z0 = 0; this.pulls = []; this.time = 0; this.left = 0; this.struck = 0;
    for (const k of ['bed', 'h', 'qx', 'qz', 'rest', 'foam', 'next', 'ice', 'head']) this[k] = new Float32Array(n * n);
    this.block = new Uint8Array(n * n); this.calm = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const e = WAVES.edge, d = Math.min(i, j, n - 1 - i, n - 1 - j); this.calm[j * n + i] = d < e ? 7 * (1 - d / e) ** 2 : 0; }
    this.data = new Float32Array(n * n * 4);          // for the picture: surface (m), depth (m), foam, ice
  }
  // about a place (m). probe(x, z): what is there - { bed, level: where its water stands, or null on dry land, dry: none has come
  // there yet } - or null where nothing gets through. What moves already goes on
  begin(x, z, probe) {
    this.gpu?.invalidate();
    const { n, cell } = this, half = n >> 1, i0 = Math.round(x / cell) - half, j0 = Math.round(z / cell) - half;
    this.struck = this.time;
    if (this.on && Math.abs(i0 - this.x0) < half * 0.4 && Math.abs(j0 - this.z0) < half * 0.4) return false;
    if (this.on) {
      const di = i0 - this.x0, dj = j0 - this.z0;
      const was = this.shiftBuffer ||= new Float32Array(n*n);
      const start = Math.max(0, -di), end = Math.min(n, n-di);
      for (const k of ['h', 'qx', 'qz', 'foam', 'ice', 'rest']) {
        const a = this[k];
        was.set(a);
        a.fill(k === 'h' ? NaN : 0);
        if (start < end) for (let j = Math.max(0, -dj); j < Math.min(n, n - dj); j++) {
          const row = (j+dj)*n+di;
          a.set(was.subarray(row+start, row+end), j*n+start);
        }
      }
    } else { this.h.fill(NaN); for (const k of ['qx', 'qz', 'foam', 'ice']) this[k].fill(0); this.pulls = []; this.time = this.left = this.struck = 0; }
    this.x0 = i0; this.z0 = j0; this.on = true;
    this.read(probe);
    return true;
  }
  // the bed as it is now; the water over it stays what it was. box: { x, z, r } - only there (m)
  read(probe, box = null) {
    this.gpu?.invalidate();
    this.revision = (this.revision || 0) + 1;
    const { n, cell, bed, h, rest, block } = this, at = (v, o, up) => clamp(up ? Math.ceil(v / cell) - o : Math.floor(v / cell) - o, 0, n - 1);
    const grid = cell === WAVES.cell && probe.grid;
    const i0 = box ? at(box.x - box.r, this.x0) : 0, i1 = box ? at(box.x + box.r, this.x0, 1) : n - 1, j0 = box ? at(box.z - box.r, this.z0) : 0, j1 = box ? at(box.z + box.r, this.z0, 1) : n - 1;
    // Each grid sample depends only on its own previous depth. Finish
    // each 4x4 tile while its shore, heights and flood state are cached.
    // Ordinary probes retain row order. Conserve over the full edit once.
    for (let row = j0; row <= j1;) {
      const endY = grid ? Math.min(j1, row + 3 - ((this.z0+row) & 3)) : row;
      for (let col = i0; col <= i1;) {
        const endX = grid ? Math.min(i1, col + 3 - ((this.x0+col) & 3)) : i1;
        for (let j = row; j <= endY; j++) for (let i = col, k = j * n + col; i <= endX; i++, k++) {
          const o = grid ? grid(this.x0+i, this.z0+j) : probe((this.x0 + i) * cell, (this.z0 + j) * cell);
          block[k] = o ? 0 : 1;
          if (!o) { h[k] = rest[k] = 0; bed[k] = 0; continue; }
          const previous = rest[k];
          bed[k] = o.bed; rest[k] = o.level == null ? 0 : Math.max(0, o.level - o.bed);
          // A connected crater gains only the newly opened volume. Preserve
          // existing wave displacement, including troughs left by a blade.
          if (!(h[k] >= 0)) h[k] = o.dry ? 0 : rest[k];
          else if (this.conserve && !o.dry) h[k] = Math.max(0,h[k]+rest[k]-previous);
          else if (o.flood && rest[k] > previous) h[k] += rest[k] - previous;
          if (rest[k] > 0 && (i === 0 || j === 0 || i === n - 1 || j === n - 1)) h[k] = rest[k];
        }
        col = endX + 1;
      }
      row = endY + 1;
    }
    if(this.conserve) this.limitVolume();
  }
  // An edit can expose an old trough. Clipping its negative depth, moving
  // the grid and relaxing its boundary must not create an extra crest.
  // Keep troughs, ice, and the seam with the static surface in place.
  limitVolume() {
    const {h,rest,ice,n}=this;
    let over=0,spare=0;
    for(let k=0;k<h.length;k++) {
      const d=h[k]-rest[k];
      over+=d;
      if(d>0 && ice[k]<=.12) spare+=d;
    }
    if(over<.0001 || !spare) return;
    const scale=Math.min(1,over/spare);
    for(let k=0;k<n*n;k++) {
      if(h[k]>rest[k] && ice[k]<=.12) h[k]-=(h[k]-rest[k])*scale;
    }
  }
  stop() { this.gpu?.invalidate(); this.on = false; this.pulls = []; }

  // ---- what moves it -----------------------------------------------------------------------------------------
  // pressed down (head > 0, m of water) or lifted (head < 0) within r m; swirl: m/s² round it; eat: m/s that goes for good;
  // way, half: along a line that long instead (a blade); one: instead of the last such there
  press(o) {
    this.gpu?.invalidate();
    this.struck = this.time;
    // (one that is asked anew every frame does not add to itself)
    if (o.one) this.pulls = this.pulls.filter(p => !p.one || Math.hypot(p.x - o.x, p.z - o.z) > o.r);
    if (this.pulls.length > 40) this.pulls.shift(); this.pulls.push({ swirl: 0, eat: 0, head: 0, ...o, left: o.for ?? 0.2 });
  }
  // still from now on, r m round
  freeze(x, z, r) {
    this.gpu?.invalidate();
    const { n, cell, ice, h } = this;
    this.struck = this.time;
    this.each(x, z, r * 1.25, (k, d, a) => { const w = r * (0.86 + 0.14 * Math.sin(a * 5 + x) + 0.1 * Math.sin(a * 11 + z)); if (d < w && h[k] > 0.02) { ice[k] = Math.max(ice[k], clamp((w - d) / (r * 0.35), 0, 1) ** 0.5); this.qx[k] = this.qz[k] = 0; } });
    return n * cell;
  }
  // the ice there bursts. How much of it there was (m²)
  crack(x, z, r) {
    this.gpu?.invalidate();
    if (r > this.cell * 12) {
      let i = 0;
      while (i < this.ice.length && this.ice[i] <= 0.12) i++;
      if (i === this.ice.length) return 0;
    }
    let n = 0;
    this.each(x, z, r * 1.25, (k, d, a) => { if (this.ice[k] > 0.12 && d < r * (0.85 + 0.2 * Math.sin(a * 5 + z) + 0.15 * Math.sin(a * 9 + x))) { this.ice[k] = 0; n++; } });
    return n * this.cell ** 2;
  }
  // nodes within r m: (which, how far, at what angle)
  each(x, z, r, fn, angle = true) {
    const { n, cell } = this, i0 = Math.max(0, Math.ceil((x - r) / cell) - this.x0), i1 = Math.min(n - 1, Math.floor((x + r) / cell) - this.x0), j0 = Math.max(0, Math.ceil((z - r) / cell) - this.z0), j1 = Math.min(n - 1, Math.floor((z + r) / cell) - this.z0);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (this.x0 + i) * cell - x, dz = (this.z0 + j) * cell - z, d = Math.hypot(dx, dz); if (d <= r) fn(j * n + i, d, angle ? Math.atan2(dz, dx) : 0, dx, dz); }
  }
  // An explosion pushes on the same nodes over multiple fixed steps.
  // Cache only the geometric weights, never the changing depth or foam.
  // Keep scratch outside snapshots and retire it on recenter or branching.
  pressure(p, reach, dt) {
    const {n, cell, x0, z0, head, h, foam} = this;
    const cache = this.pressures ||= new WeakMap();
    let patch = cache.get(p);
    if (!patch || patch.x0 !== x0 || patch.z0 !== z0) {
      const span = Math.min(n, Math.ceil(2*reach/cell)+1);
      const nodes = new Uint32Array(span*span), weights = new Float64Array(nodes.length);
      let count = 0;
      this.each(p.x, p.z, reach, (k, d) => {
        const s = d/p.r;
        nodes[count] = k;
        weights[count++] = Math.exp(-s*s*(p.head < 0 ? 1 : 1.6));
      }, false);
      cache.set(p, patch = {x0, z0, nodes, weights, count});
    }
    const {nodes, weights, count} = patch;
    for (let i = 0; i < count; i++) {
      const k = nodes[i], w = weights[i];
      head[k] += p.head*w;
      if (p.eat) h[k] = Math.max(0, h[k]-p.eat*w*dt);
      if (p.head > 1) foam[k] = Math.min(1.4, foam[k]+w*dt*1.6);
    }
  }
  forces(dt) {
    const { head, h, qx, qz, foam } = this;
    if (this.pressed) head.fill(0);
    this.pressed = this.pulls.length > 0;
    for (const p of this.pulls) {
      const line = p.half > 0, a = line ? Math.cos(p.way) : 0, b = line ? Math.sin(p.way) : 0, reach = line ? p.half + p.r * 2 : p.r * (p.head < 0 ? 2.2 : 1.5);
      if (!line && !p.swirl && !p.one && reach > this.cell*8) this.pressure(p, reach, dt);
      else this.each(p.x, p.z, reach, (k, d, turn, dx, dz) => {
        if (line) { const u = Math.max(0, Math.abs(dx * a + dz * b) - p.half), v = -dx * b + dz * a; d = Math.hypot(u, v); }
        const s = d / p.r, w = Math.exp(-s * s * (p.head < 0 ? 1 : 1.6));
        head[k] += p.head * w;
        if (p.eat) h[k] = Math.max(0, h[k] - p.eat * w * dt);
        if (p.swirl) { const l = d || 1, m = p.swirl * h[k] * Math.exp(-((s - 0.8) ** 2) * 2) * dt; qx[k] -= dz / l * m; qz[k] += dx / l * m; }
        if (p.head > 1) foam[k] = Math.min(1.4, foam[k] + w * dt * 1.6);
      }, false);
      p.left -= dt;
    }
    this.pulls = this.pulls.filter(p => p.left > 0);
  }

  // ---- how it goes -------------------------------------------------------------------------------------------
  update(dt) {
    if (!this.on) return false;
    this.left = Math.min(this.left + dt, WAVES.step * WAVES.most);
    let went = false;
    while (this.on && this.left >= WAVES.step) {
      this.left -= WAVES.step;
      if (!this.gpu?.apply(this)) this.go(WAVES.step);
      went = true;
    }
    if (went && this.on) {
      if(this.conserve) this.limitVolume();
      this.paint();
      if (this.useGPU && !this.pulls.length && this.n === WAVES.n && this.cell === WAVES.cell) {
        this.gpu ||= WaveGPU.create(WAVES);
        this.gpu?.predict(this);
      }
    }
    return went;
  }
  go(dt) {
    const { n, cell, bed, h, qx, qz, rest, block, foam, ice, head, calm } = this, k = G * dt / cell;
    this.time += dt;
    this.forces(dt);
    const quiet = this.time - this.struck, back = quiet > WAVES.wait ? WAVES.back * Math.min(8, 1 + (quiet - WAVES.wait) * 0.12) : 0, late = quiet > WAVES.long * 0.6 ? 2 : 0;
    const offset = this.useWasm === false ? null : waveStep(this, dt, back, late);
    if (offset !== null) {
      if (!this.pulls.length && quiet > 1.5 && (offset < 0.014 || quiet > WAVES.long)) this.stop();
      return this.foam;
    }
    // Match the parallel solver: sample viscosity from a single instant.
    // In-place neighbour reads used to favour the direction of the scan.
    const oldX = this.oldX ||= new Float32Array(n * n);
    const oldZ = this.oldZ ||= new Float32Array(n * n);
    oldX.set(qx); oldZ.set(qz);
    // what pushes from node to node
    for (let j = 0, i, o = 0; j < n; j++) for (i = 0; i < n; i++, o++) {
      const y = bed[o] + h[o], solid = block[o] || ice[o] > 0.12;
      for (let side = 0; side < 2; side++) {
        const q = side ? qz : qx, p = side ? o + n : o + 1;
        if (solid || (side ? j : i) === n - 1 || block[p] || ice[p] > 0.12) { q[o] = 0; continue; }
        if (h[o] <= 0 && h[p] <= 0) { q[o] = 0; continue; }
        const y2 = bed[p] + h[p], deep = Math.min(4, Math.max(y, y2) - Math.max(bed[o], bed[p]));
        if (deep <= 0.002) { q[o] = 0; continue; }
        let v = q[o] - k * deep * (y2 + head[p] - y - head[o]);
        // (thick enough that it does not stand in needles)
        if (i && j && i < n - 1 && j < n - 1) {
          const prev = side ? oldZ : oldX;
          v += 0.07 * (prev[o - 1] + prev[o + 1] + prev[o - n] + prev[o + n] - 4 * prev[o]);
        }
        // (grass and earth hold it back more than a lake's bed)
        const land = rest[o] <= 0 && rest[p] <= 0;
        v /= 1 + dt * ((land ? 0.7 : 0.12) + (land ? 0.05 : 0.012) * Math.abs(v) / (deep * deep) + calm[o]);
        const most = deep * WAVES.fast;
        q[o] = v > most ? most : v < -most ? -most : v;
      }
    }
    // (none gives more than it has)
    const give = this.next, m = dt / cell;
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
      const out = Math.max(0, qx[o]) + Math.max(0, qz[o]) + (i ? Math.max(0, -qx[o - 1]) : 0) + (j ? Math.max(0, -qz[o - n]) : 0);
      give[o] = out * m > h[o] ? h[o] / (out * m) : 1;
    }
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
      if (qx[o]) qx[o] *= qx[o] > 0 ? give[o] : give[o + 1];
      if (qz[o]) qz[o] *= qz[o] > 0 ? give[o] : give[o + n];
    }
    let off = 0;
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
      if (block[o]) continue;
      let v = h[o] + m * ((i ? qx[o - 1] : 0) - qx[o] + (j ? qz[o - n] : 0) - qz[o]);
      const r = rest[o];
      // The surrounding lake is rendered at its resting height. Join it
      // exactly at the last row, even while a wave crosses the boundary.
      if (r > 0 && (i === 0 || j === 0 || i === n - 1 || j === n - 1)) v = r;
      else if (r > 0) { if (ice[o] <= 0.12) v += (r - v) * Math.min(1, dt * (back + late + calm[o])); }
      else if (v > 0) v = Math.max(0, v - dt * (WAVES.soak + v * 0.45 + late * 0.2));
      h[o] = v > 0 ? v : 0;
      if (ice[o] > 0) ice[o] = Math.max(0, ice[o] - dt / WAVES.melt);
      const a = r > 0 ? Math.abs(h[o] - r) : h[o] > WAVES.film ? 1 : 0;
      if (a > off) off = a;
    }
    this.froth(dt);
    if (!this.pulls.length && quiet > 1.5 && (off < 0.014 || quiet > WAVES.long)) this.stop();
    return foam;
  }
  // foam: where it is fast or falls over itself; it goes along with the water, and thins out
  froth(dt) {
    const { n, cell, bed, h, qx, qz, foam, next } = this, keep = Math.exp(-0.8 * dt);
    for (let j = 1; j < n - 1; j++) for (let i = 1, o = j * n + 1; i < n - 1; i++, o++) {
      const d = h[o];
      if (d < WAVES.film) { next[o] = 0; continue; }
      const u = (qx[o] + qx[o - 1]) / 2 / Math.max(0.08, d), w = (qz[o] + qz[o - n]) / 2 / Math.max(0.08, d), fast = Math.sqrt(u * u + w * w);
      const x = clamp(i - u * dt / cell, 0, n - 1.001), z = clamp(j - w * dt / cell, 0, n - 1.001), a = Math.floor(x), b = Math.floor(z), f = x - a, g = z - b, c = b * n + a;
      let v = fast < 0.02 ? foam[o] : (foam[c] * (1 - f) + foam[c + 1] * f) * (1 - g) + (foam[c + n] * (1 - f) + foam[c + n + 1] * f) * g;
      const steep = Math.max(Math.abs(bed[o + 1] + h[o + 1] - bed[o - 1] - h[o - 1]) * (h[o + 1] > 0.02 && h[o - 1] > 0.02 ? 1 : 0), Math.abs(bed[o + n] + h[o + n] - bed[o - n] - h[o - n]) * (h[o + n] > 0.02 && h[o - n] > 0.02 ? 1 : 0)) / (2 * cell);
      // (never all white by its own running alone)
      v = v * keep + dt * Math.max(0, 1 - v / 0.8) * (Math.min(1.2, Math.max(0, fast - 1.9) * 0.36) + Math.min(3, Math.max(0, steep - 0.5) * 2.6) * Math.min(1, fast * 0.5));
      next[o] = v > 1.3 ? 1.3 : v;
    }
    for (let i = 0; i < n; i++) next[i] = next[i * n] = next[i * n + n - 1] = next[(n - 1) * n + i] = 0;
    this.foam = next; this.next = foam;
  }
  // how it is drawn. (where a node is dry its surface goes on level from its neighbours', into the ground)
  paint() {
    if (this.useWasm !== false && paintSurface(this)) return;
    const { n, bed, h, block, foam, ice, data } = this;
    for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) {
      const q = o * 4, d = h[o];
      if (d > WAVES.film && !block[o]) { data[q] = bed[o] + d; data[q + 1] = d; } else {
        let y = 0, m = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = o + b * n + a; if (i + a < 0 || i + a >= n || j + b < 0 || j + b >= n || h[p] <= WAVES.film || block[p]) continue; y += bed[p] + h[p]; m++; }
        if (block[o]) { data[q] = m ? y / m : 0; data[q + 1] = m ? 0.3 : -1; } else { data[q] = Math.min(m ? y / m : Infinity, bed[o] - 0.02); data[q + 1] = m ? data[q] - bed[o] : -1; }
      }
      data[q + 2] = foam[o]; data[q + 3] = ice[o];
    }
  }
  // the water at any spot (m): { level, y, vx, vz, ice }, or null where it is not reckoned
  at(x, z) {
    if (!this.on) return null;
    const { n, cell, bed, h } = this, u = x / cell - this.x0, v = z / cell - this.z0;
    if (!(u >= 0 && v >= 0 && u < n - 1 && v < n - 1)) return null;
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = j * n + i, mix = l => (l[o] * (1 - a) + l[o + 1] * a) * (1 - b) + (l[o + n] * (1 - a) + l[o + n + 1] * a) * b;
    const y = mix(bed), d = mix(h), k = Math.max(0.15, d);
    return { level: y + d, y, vx: this.qx[o] / k, vz: this.qz[o] / k, ice: this.ice[o] };
  }
  // all of it (m³)
  get much() { let s = 0; for (const v of this.h) s += v; return s * this.cell ** 2; }
}

// ---- what is dug out of a lake's bed ---------------------------------------------------------------------------
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
export const BED = { deepest: 6.5, least: 0.004 };
// how far down it goes at a spot, 0-1, of a hole { x, z, r, way, half }: a broken edge, a rough bottom
export function scoop(c, x, z) {
  let dx = x - c.x, dz = z - c.z;
  const far = c.r * 1.3 + (c.half || 0);
  if (dx > far || dx < -far || dz > far || dz < -far) return 0;
  if (c.half) { const a = Math.cos(c.way), b = Math.sin(c.way), u = dx * a + dz * b, v = -dx * b + dz * a, l = Math.max(0, Math.abs(u) - c.half); dx = l; dz = v; }
  const d = Math.hypot(dx, dz) / c.r;
  if (d > 1.3) return 0;
  const a = Math.atan2(dz, dx), s = c.x * 1.7 + c.z, e = 1 + (0.09 * Math.sin(a * 3 + s) + 0.07 * Math.sin(a * 7 + s * 2.3) + 0.05 * Math.sin(a * 13 + s)) * Math.min(1, d * 1.6), k = 1 - (d / e) ** 2;
  return k <= 0 ? 0 : k ** 0.8 * (0.88 + 0.24 * hash(Math.round(x * 2.7), Math.round(z * 2.7)));
}
// what is gone at a spot after all of them, m
// Keep sub-threshold depths for subsequent blows. Clamp only the result
// seen by the surface, never the prefix of an overlapping series.
export function bedDepth(list, x, z, start = 0, y = 0) {
  for (let i = start; i < list.length; i++) {
    const c = list[i], k = scoop(c, x, z);
    if (k > 0) y += c.depth * k * (1 - 0.75 * Math.min(1, y / BED.deepest));
  }
  return y;
}
export const visibleDepth = y => y < BED.least ? 0 : Math.min(BED.deepest, y);
export function sunken(list, x, z) { return visibleDepth(bedDepth(list, x, z)); }
