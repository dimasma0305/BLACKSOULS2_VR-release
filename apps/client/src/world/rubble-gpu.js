// The browser owns a separate compute device. The native host lends its
// render device. No gameplay, map passage or damage depends on compute.
import { rubbleShader } from './rubble-shader.js';

export const HEADS = 4096, CELL = 0.55, SMALL = 0.11;

const IN = 28, OUT = 16;
let loading, engine;
export const rubbleDevice = () => engine?.device;

// Dawn's native JS adapter exposes synchronous pipeline creation only.
// Keep compilation in the loading phase on either host.
export async function computePipeline(device, module, entryPoint) {
  const desc = { layout: 'auto', compute: { module, entryPoint } };
  return device.createComputePipelineAsync ? device.createComputePipelineAsync(desc) : device.createComputePipeline(desc);
}

export function loadRubbleGPU(sharedDevice = null) {
  return loading ||= prepare(sharedDevice).catch(() => false);
}
async function prepare(sharedDevice) {
  let device = sharedDevice;
  if (!device) {
    const adapter = await globalThis.navigator?.gpu?.requestAdapter();
    if (!adapter || adapter.info?.isFallbackAdapter || adapter.isFallbackAdapter) return false;
    device = await adapter.requestDevice();
  }
  let lost = false;
  const disable = () => { lost = true; if (engine?.device === device) engine = null; };
  device.lost?.then(disable);
  device.addEventListener('uncapturederror', disable);
  try {
    const module = device.createShaderModule({ code: rubbleShader(HEADS, CELL, SMALL) });
    const pipeline = await computePipeline(device, module, 'step');
    const context = { device, pipeline };
    // Warm the actual dispatch and readback while loading. A driver may
    // accept a pipeline yet fail at first use. Check a free-fall step too.
    const trial = new RubbleGPU(context, 1);
    try {
      trial.input.set([0, 10, 0, 0.1], 0);
      trial.input[11] = 1;
      trial.input.set([0.05, 0.05, 0.05, 0], 16);
      trial.input.set([0, 0, 1 / 60, 14], 20);
      trial.grid.fill(-1);
      await trial.submit(1);
      const y = new Float32Array(trial.read.getMappedRange())[1];
      trial.read.unmap();
      if (lost || Math.abs(y - (10 - 14 / 3600)) > 0.0001 || !Number.isFinite(y)) {
        if (!sharedDevice) device.destroy();
        return false;
      }
    } finally { trial.dispose(); }
    engine = context;
    return true;
  } catch (error) {
    if (!sharedDevice) device.destroy();
    console.warn('Rubble compute unavailable', error);
    return false;
  }
}

// One outstanding step per pool. The frame loop never waits for a mapping.
// If it misses its deadline, the CPU takes over and late data is discarded.
export class RubbleGPU {
  static create(max) {
    if (!engine) return null;
    try { return new RubbleGPU(engine, max); } catch { engine = null; return null; }
  }
  constructor(context, max) {
    const { device, pipeline } = this.context = context;
    const usage = globalThis.GPUBufferUsage;
    const buffer = (size, usage) => device.createBuffer({ size, usage });
    this.input = new Float32Array(max * IN);
    this.grid = new Int32Array(HEADS + max);
    this.refs = new Array(max);
    this.src = buffer(this.input.byteLength, usage.STORAGE | usage.COPY_DST);
    this.hash = buffer(this.grid.byteLength, usage.STORAGE | usage.COPY_DST);
    this.dst = buffer(max * OUT * 4, usage.STORAGE | usage.COPY_SRC);
    this.read = buffer(max * OUT * 4, usage.MAP_READ | usage.COPY_DST);
    this.group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
      entries: [this.src, this.hash, this.dst].map((buffer, binding) => ({ binding, resource: { buffer } })) });
    this.steps = this.late = this.cool = this.carry = 0;
  }
  send(pool, dt, gravity, pond, floorAt, wallAt) {
    if (this.context !== engine || this.failed || this.busy) return false;
    if (this.cool > 0) { this.cool--; return false; }
    const { blocks } = pool, n = blocks.length;
    pool.sort();
    this.grid.set(pool.heads); this.grid.set(pool.links, HEADS);
    const a = this.input;
    for (let i = 0; i < n; i++) {
      const b = this.refs[i] = blocks[i], k = i * IN;
      a[k] = b.x; a[k + 1] = b.y; a[k + 2] = b.z; a[k + 3] = b.size;
      a[k + 4] = b.vx; a[k + 5] = b.vy; a[k + 6] = b.vz; a[k + 7] = +b.rest;
      b.q.toArray(a, k + 8);
      a[k + 16] = b.half[0]; a[k + 17] = b.half[1]; a[k + 18] = b.half[2];
      if (b.rest || !b.size) continue;
      const water = pond.at?.(b.x, b.z), wet = water && b.y < water.level;
      if (wet && !b.wet) {
        b.wet = true;
        pond.splash?.(b.x, b.z, water.level, b.size, Math.hypot(b.vx, b.vy, b.vz));
        b.vx *= 0.35; b.vz *= 0.35; b.vy = (b.vy - gravity * dt) * 0.3 + gravity * dt;
        a[k + 4] = b.vx; a[k + 5] = b.vy; a[k + 6] = b.vz;
      }
      // Terrain and live water are owned by the map. Query them at the
      // predicted horizontal position, including current and water drag.
      const drift = wet && (water.vx || water.vz) ? (b.floats ? 3 : 1.6) * dt : 0;
      const drag = wet ? (1 - 3.2 * dt) * (1 - drift) : 1;
      const x = b.x + (b.vx * drag + (water?.vx || 0) * drift) * dt;
      const z = b.z + (b.vz * drag + (water?.vz || 0) * drift) * dt;
      let top = wallAt(x, z, b.y);
      const wall = top > b.y + 0.05;
      if (wall) top = wallAt(b.x, b.z, b.y);
      if (!water && b.air > 0 && b.y > b.land + 2.5) b.air--;
      else { b.land = water ? water.y : floorAt(wall ? b.x : x, wall ? b.z : z); b.air = 4; }
      b.w.toArray(a, k + 12); a[k + 15] = b.low; a[k + 19] = b.lean + Math.round((b.grip ?? 0.55) * 100);
      a[k + 20] = top <= b.y + 0.05 ? Math.max(b.land, top) : b.land;
      // Sign carries wall contact. The integer part marks simplified
      // fragments and the fractional part is their floor restitution.
      a[k + 21] = (wall ? 1 : -1) * ((b.simple ? 1 : 0) + (b.bounce ?? 0.28)); a[k + 22] = dt; a[k + 23] = gravity;
      a[k + 24] = water?.vx || 0; a[k + 25] = water?.vz || 0;
      a[k + 26] = wet ? (b.floats ? 1.5 : 0.55) : 0; a[k + 27] = b.age + dt;
    }
    this.n = n; this.sent = dt; this.wait = 0;
    try {
      this.busy = this.pending = true;
      this.submit(n).then(() => {
        this.busy = false;
        if (this.pending) this.ready = true; else if (!this.failed) this.read.unmap();
      }).catch(() => { this.failed = true; this.busy = false; });
      return true;
    } catch { this.failed = true; this.pending = this.busy = false; return false; }
  }
  submit(n) {
    const { device, pipeline } = this.context;
    device.queue.writeBuffer(this.src, 0, n * IN === this.input.length ? this.input : this.input.subarray(0, n * IN));
    device.queue.writeBuffer(this.hash, 0, this.grid);
    const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass();
    pass.setPipeline(pipeline); pass.setBindGroup(0, this.group);
    pass.dispatchWorkgroups(Math.ceil(n / 64)); pass.end();
    const bytes = n * OUT * 4;
    encoder.copyBufferToBuffer(this.dst, 0, this.read, 0, bytes);
    device.queue.submit([encoder.finish()]);
    return this.read.mapAsync(globalThis.GPUMapMode.READ, 0, bytes);
  }
  cancel() {
    this.pending = false; this.carry = 0;
    if (this.ready) { this.ready = false; this.read.unmap(); }
  }
  receive(pool, dt) {
    if (!dt) { this.cancel(); return 0; }
    if (!this.pending) return dt;
    const elapsed = dt + this.carry;
    if (!this.ready || this.failed || this.context !== engine) {
      // Displays can tick faster than a round trip to the device. Carry time
      // into the next dispatch and draw a short prediction between samples.
      if (!this.failed && this.context === engine && elapsed <= 1 / 30 && ++this.wait <= 3) {
        this.carry = elapsed; return 0;
      }
      this.cancel(); this.late++; this.cool = 8;
      return Math.min(0.05, elapsed + this.sent);
    }
    const a = this.input;
    try {
      const out = new Float32Array(this.read.getMappedRange(0, this.n * OUT * 4));
      for (let i = 0; i < this.n; i++) {
        const k = i * IN, j = i * OUT, b = this.refs[i];
        // Never resurrect a recycled, sliced, eaten, kicked or rewound chip.
        if (b !== pool.blocks[i] || b.rest || a[k + 7] || !b.size || Math.fround(b.size) !== a[k + 3] ||
          Math.fround(b.x) !== a[k] || Math.fround(b.y) !== a[k + 1] || Math.fround(b.z) !== a[k + 2]) continue;
        const dx = b.vx - a[k + 4], dy = b.vy - a[k + 5], dz = b.vz - a[k + 6];
        b.x = out[j]; b.y = out[j + 1]; b.z = out[j + 2];
        b.vx = out[j + 4] + dx; b.vy = out[j + 5] + dy; b.vz = out[j + 6] + dz;
        b.rest = !!out[j + 3] && Math.abs(dx) + Math.abs(dy) + Math.abs(dz) < 0.0001;
        b.q.fromArray(out, j + 8); b.w.fromArray(out, j + 12);
        b.low = out[j + 15]; b.age = a[k + 27]; b.held = false;
        pool.repose(b);
        const wake = out[j + 7] - 1;
        if (wake >= 0 && this.refs[wake] === pool.blocks[wake] && this.refs[wake].rest) pool.stir(this.refs[wake]);
      }
      this.steps++;
    } catch (error) { this.failed = true; console.warn('Rubble readback failed', error); }
    finally { this.cancel(); }
    return Math.min(0.05, elapsed);
  }
  dispose() {
    this.failed = true; this.cancel(); this.refs.length = 0;
    for (const buffer of [this.src, this.hash, this.dst, this.read]) buffer.destroy();
  }
}
