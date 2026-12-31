const count = 192, steps = 180;
export const round = x => Math.round(x * 1000) / 1000;
export function latency(values) {
  const samples = [...values].sort((a, b) => a - b);
  return { median: round(samples[samples.length >> 1]), p95: round(samples[Math.ceil(samples.length * 0.95) - 1]) };
}

// Local transforms only. One bounded playback ring, no snapshots of the
// collision world. Metres at 1/1024 precision and normalized rotations.
export class PoseHistory {
  constructor(bodies, capacity) {
    if (!Number.isSafeInteger(bodies) || bodies <= 0 || !Number.isSafeInteger(capacity) || capacity <= 0)
      throw new RangeError('Invalid history size');
    this.capacity = capacity;
    this.length = bodies * 8;
    this.stride = bodies * 7;
    this.frames = new Int32Array(capacity).fill(-1);
    this.data = new Int16Array(capacity * this.stride);
  }
  record(frame, poses) {
    if (frame !== (frame | 0) || frame < 0 || poses.length !== this.length) throw new RangeError('Invalid frame');
    const slot = frame % this.capacity;
    let p = slot * this.stride;
    this.frames[slot] = -1;
    for (let k = 0; k < poses.length; k += 8) {
      for (let j = 0; j < 8; j++) {
        if (j === 3) continue;
        const value = Math.round(poses[k+j] * (j < 3 ? 1024 : 32767));
        if (!(value >= -32768 && value <= 32767)) throw new Error('Invalid local pose');
        this.data[p++] = value;
      }
    }
    this.frames[slot] = frame;
  }
  read(frame, poses) {
    const slot = frame % this.capacity;
    if (poses.length !== this.length || frame < 0 || this.frames[slot] !== frame) throw new Error('Expired frame');
    let p = slot * this.stride;
    for (let k = 0; k < poses.length; k += 8) {
      for (let j = 0; j < 3; j++) poses[k+j] = this.data[p++] / 1024;
      const scale = 1 / Math.hypot(this.data[p], this.data[p+1], this.data[p+2], this.data[p+3]);
      if (!Number.isFinite(scale)) throw new Error('Invalid rotation');
      for (let j = 4; j < 8; j++) poses[k+j] = this.data[p++] * scale;
    }
  }
}

export function physics(host, land) {
  const heights = new Float32Array(33 * 33);
  for (let x = 0; x <= 32; x++) for (let z = 0; z <= 32; z++)
    heights[x * 33 + z] = land.at(37 + x / 2, 10 + z / 2);
  const initial = new Float32Array(count * 7), poses = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const x = (i % 16 - 7.5) * 0.62, z = (Math.floor(i / 16) - 5.5) * 0.62;
    const half = poses[i * 8 + 3] = 0.18 + (i % 5) * 0.012;
    initial.set([x, 1 + i % 7 * 0.22, z, half, x * 0.14, i % 6 * 0.24, z * 0.14], i * 7);
  }
  const history = new PoseHistory(count, steps);
  const costs = [], writes = [], reads = [];
  host.reset(heights, initial);
  let lowest = Infinity;
  try {
    for (let i = 0; i < steps; i++) {
      const start = performance.now();
      host.tick(poses);
      const t = performance.now();
      history.record(i, poses);
      if (i >= 30) { costs.push(t - start); writes.push(performance.now() - t); }
      for (let k = 1; k < poses.length; k += 8) lowest = Math.min(lowest, poses[k]);
    }
  } finally { host.dispose(); }
  if (!(lowest < -1 && lowest > -8)) throw new Error('Missing crater collision: ' + lowest);
  const end = poses.slice();
  for (let i = steps - 1; i >= 0; i--) {
    const start = performance.now();
    history.read(i, poses);
    reads.push(performance.now() - start);
  }
  history.read(steps - 1, poses);
  if (!poses.every((v, i) => Math.abs(v - end[i]) <= 0.0005)) throw new Error('Physics rewind mismatch');
  return { poses, history, initial, heights, report: { bodies: count, steps, lowest: round(lowest), bytes: history.data.byteLength,
    tick: latency(costs), write: latency(writes), rewind: latency(reads),
    stepTotal: round(costs.reduce((a,b) => a + b, 0)) } };
}
