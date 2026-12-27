import { computePipeline, rubbleDevice } from './rubble-gpu.js';
import { prepareSurfaceCPU } from './surface-cpu.js';
import { waveShader } from './wave-shader.js';

let compiled;
const kernels = [['edges', 0, 1], ['limitFlow', 0, 1, 2], ['integrate', 0, 1, 2, 3], ['bubbles', 0, 3, 4]];
export function prepareWaves(settings) {
  if (typeof window !== 'undefined') void prepareSurfaceCPU();
  const device = rubbleDevice();
  if (!device || compiled?.device === device) return compiled?.loading;
  const target = compiled = { device };
  const module = device.createShaderModule({ code: waveShader(settings) });
  return target.loading = Promise.all(kernels.map(([entryPoint]) => computePipeline(device, module, entryPoint)))
    .then(pipelines => { target.pipelines = pipelines; }).catch(() => { target.failed = true; });
}

// The game consumes the prediction only on the *next* 60 Hz step. Never
// wait for a mapping or advance a clock twice. An edit invalidates the ticket.
export class WaveGPU {
  static create(settings) {
    if (!compiled || compiled.device !== rubbleDevice()) prepareWaves(settings);
    if (!compiled?.pipelines) return null;
    try { return new WaveGPU(compiled, settings); } catch { return null; }
  }
  constructor({ device, pipelines }, settings) {
    this.device = device; this.settings = settings;
    this.hits = this.late = this.serial = 0;
    const n = settings.n ** 2, u = globalThis.GPUBufferUsage;
    this.input = new Float32Array(9 * n + 2);
    const storage = (k, flags = 0) => device.createBuffer({ size: k * 4, usage: u.STORAGE | flags });
    const buffers = this.buffers = [storage(this.input.length, u.COPY_DST), storage(n * 2), storage(n),
      storage(n * 4), storage(n * 4, u.COPY_SRC)];
    // A late mapping must not block the next prediction. A slot stays owned
    // by its ticket until mapAsync resolves, even on a grid change or rewind.
    this.slots = Array.from({length:2}, () => ({
      read:device.createBuffer({ size: n * 16, usage: u.MAP_READ | u.COPY_DST }), busy:false
    }));
    this.passes = pipelines.map((pipeline, i) => [pipeline, device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: kernels[i].slice(1).map(binding => ({ binding, resource: { buffer: buffers[binding] } })),
    })]);
  }
  invalidate() {
    this.serial++;
    if (this.ready) { this.ready.read.unmap(); this.ready = null; }
  }
  dispose() {
    this.invalidate(); this.dead = true;
    for (const b of this.buffers) b.destroy();
    for (const slot of this.slots) slot.read.destroy();
  }
  predict(w) {
    if (this.dead || this.ready || this.device !== rubbleDevice() || w.pulls.length) return;
    const slot = this.slots.find(s => !s.busy);
    if (!slot) return;
    const { device, input, buffers, settings } = this, n = w.h.length;
    const id = ++this.serial;
    this.time = w.time;
    const quiet = w.time + settings.step - w.struck;
    let offset = 0;
    for (const a of [w.bed, w.h, w.qx, w.qz, w.rest, w.foam, w.ice, w.calm, w.block]) {
      input.set(a, offset); offset += n;
    }
    input[offset] = quiet > settings.wait ? settings.back * Math.min(8, 1 + (quiet - settings.wait) * 0.12) : 0;
    input[offset + 1] = quiet > settings.long * 0.6 ? 2 : 0;
    try {
      device.queue.writeBuffer(buffers[0], 0, input);
      const cmd = device.createCommandEncoder();
      for (const [pipeline, group] of this.passes) {
        const pass = cmd.beginComputePass();
        pass.setPipeline(pipeline); pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(n / 64); pass.end();
      }
      cmd.copyBufferToBuffer(buffers[4], 0, slot.read, 0, n * 16);
      device.queue.submit([cmd.finish()]);
      slot.busy = true;
      slot.read.mapAsync(globalThis.GPUMapMode.READ).then(() => {
        slot.busy = false;
        if (id === this.serial && !this.dead) this.ready = slot;
        else if (!this.dead) slot.read.unmap();
      }).catch(() => { this.dead = true; });
    } catch { this.dead = true; }
  }
  apply(w) {
    if (!this.ready || this.dead || this.time !== w.time || this.device !== rubbleDevice() || w.pulls.length) {
      if (this.slots.some(s => s.busy)) this.late++;
      this.invalidate();
      return false;
    }
    const { h, qx, qz, rest, ice, foam } = w, s = this.settings;
    try {
      const a = new Float32Array(this.ready.read.getMappedRange());
      for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { this.dead = true; return false; }
      let off = 0;
      for (let i = 0, k = 0; i < h.length; i++, k += 4) {
        h[i] = a[k]; qx[i] = a[k + 1]; qz[i] = a[k + 2]; foam[i] = a[k + 3];
        if (ice[i] && !w.block[i]) ice[i] = Math.max(0, ice[i] - s.step / s.melt);
        off = Math.max(off, rest[i] > 0 ? Math.abs(h[i] - rest[i]) : h[i] > s.film ? 1 : 0);
      }
      w.time += s.step; this.hits++;
      const quiet = w.time - w.struck;
      if (quiet > 1.5 && (off < 0.014 || quiet > s.long)) w.stop();
      return true;
    } catch { this.dead = true; return false; }
    finally { this.invalidate(); }
  }
}
