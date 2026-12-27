import { kernel, destructionStats } from './destruction-cpu.js';
import { NEXT_FRAME } from '../core/bit-by-bit.js';
import { rememberLand } from './land.js';
import { packLand, unpackLand } from './earth-buffers.js';

// Owned by one map. A reply can only fill its request, never change the
// scene. The consuming generator also owns the exact input history.
export class EarthJobs {
  pending = new Map();
  serial = 0;
  completed = 0;
  missed = 0;
  warm() {
    if (!this.worker) this.request({ network: [] });
  }
  request(data, transfer = []) {
    // Independent support and mesh jobs can overtake each other. Every
    // result still belongs to its originating queue and map.
    if (this.failed || typeof Worker === 'undefined') return null;
    const available = !!(!this.secondary && (data.network || data.layout) &&
      globalThis.navigator?.hardwareConcurrency >= 4 && !this.other?.failed);
    const count = this.pending.size, other = this.other?.pending.size || 0;
    const route = kernel ? kernel.api.route(count,other,available) :
      available && other < count && other < 32 ? 2 : count < 32 ? 1 : 0;
    if (!route) return null;
    if (route === 2) {
      this.other ||= Object.assign(new EarthJobs(), { secondary:true });
      const job = this.other.request(data, transfer);
      if (job) return job;
      if (count >= 32) return null;
    }
    try {
      if (!this.worker) {
        this.layout = null;
        this.worker = new Worker(new URL('./earth-worker.js', import.meta.url), { type: 'module' });
        this.worker.onerror = this.worker.onmessageerror = () => this.close(true);
        this.worker.onmessage = ({ data: { id, value, simd } }) => {
          if (simd) destructionStats.workerMeshes++;
          const job = this.pending.get(id);
          if (!job) return;
          this.pending.delete(id);
          job.done = true;
          job.value = value;
          job.then?.(value);
        };
      }
      const job = { id: ++this.serial, owner: this };
      if (data.layout) {
        // Messages on one worker are ordered. Only send the immutable
        // arrangement again when a building was added or the field changed.
        if (data.layout === this.layout) data = { ...data, layout: true };
        else this.layout = data.layout;
      }
      this.pending.set(job.id, job);
      const owned = transfer.filter(t=>t instanceof ArrayBuffer);
      if (owned.length < transfer.length) destructionStats.sharedJobs++;
      this.worker.postMessage({ id: job.id, ...data }, owned);
      return job;
    } catch { this.close(true); return null; }
  }
  *result(job, frames = 5) {
    if (!job) return null;
    for (let i = 0; ; i++) {
      const now = job.until ? performance.now() : 0, limit = job.until || Infinity;
      if (kernel ? !kernel.api.wait_frame(!!job.done,i,frames,now,limit) :
        job.done || i >= frames || now >= limit) break;
      yield NEXT_FRAME;
    }
    (job.owner || this).pending.delete(job.id);
    if (job.value) this.completed++; else this.missed++;
    return job.value ?? null;
  }
  *dig(before, plan, list, deep) {
    if (typeof Worker === 'undefined' || this.failed) return null;
    const input = packLand(before, plan, null, true);
    const job = this.request({ plan, deep, input }, [input.heights.buffer, input.meta.buffer]);
    const result = yield* this.result(job);
    if (!result) return null;
    rememberLand(list, unpackLand(result, before));
    return result.loose;
  }
  basin(water, land, list) {
    if (!this.worker || this.failed || land.tiles.size < 192 || land.tiles.size > 5000) return null;
    const basin = water?.basinPlan?.(list);
    if (!basin) return null;
    const input = packLand(land, null, null, true);
    return this.request({ input, basin }, [input.heights.buffer, input.meta.buffer]);
  }
  *rebuild(list) {
    if (!this.worker || this.failed || list.length < 3) return;
    const result = yield* this.result(this.request({ history: list }), 3);
    if (result) rememberLand(list, unpackLand(result));
  }
  close(failed = false) {
    this.other?.close(failed); this.other = this.layout = null;
    this.worker?.terminate(); this.worker = null;
    for (const job of this.pending.values()) job.done = true;
    this.pending.clear(); this.failed = failed;
  }
}
