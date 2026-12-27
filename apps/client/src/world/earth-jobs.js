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
    if (!this.secondary && this.pending.size && (data.network || data.layout) &&
        globalThis.navigator?.hardwareConcurrency >= 4 && typeof Worker !== 'undefined') {
      this.other ||= Object.assign(new EarthJobs(), { secondary:true });
      if (!this.other.failed && this.other.pending.size < this.pending.size) {
        const job = this.other.request(data, transfer);
        if (job) return job;
      }
    }
    if (this.failed || typeof Worker === 'undefined' || this.pending.size >= 32) return null;
    try {
      if (!this.worker) {
        this.layout = null;
        this.worker = new Worker(new URL('./earth-worker.js', import.meta.url), { type: 'module' });
        this.worker.onerror = this.worker.onmessageerror = () => this.close(true);
        this.worker.onmessage = ({ data: { id, value } }) => {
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
      this.worker.postMessage({ id: job.id, ...data }, transfer);
      return job;
    } catch { this.close(true); return null; }
  }
  *result(job, frames = 5) {
    if (!job) return null;
    for (let i = 0; i < frames && !job.done && (!job.until || performance.now() < job.until); i++) yield NEXT_FRAME;
    (job.owner || this).pending.delete(job.id);
    if (job.value) this.completed++; else this.missed++;
    return job.value ?? null;
  }
  *dig(before, plan, list, deep) {
    if (typeof Worker === 'undefined' || this.failed) return null;
    const input = packLand(before, plan);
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
    const input = packLand(land);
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
