import { loadRubbleGPU, RubbleGPU } from '../../client/src/world/rubble-gpu.js';
import { WaveGPU, prepareWaves } from '../../client/src/world/wave-gpu.js';
import { Waves, WAVES } from '../../client/src/world/waves.js';
import { createResident } from './resident.js';
import { latency, round, physics } from './physics.js';
import { sandboxSnapshots } from './scene.js';
import { createRenderer } from './renderer.js';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const ms = start => Math.round((performance.now() - start) * 100) / 100;

async function checkWater() {
  await prepareWaves(WAVES);
  const compute = WaveGPU.create(WAVES);
  if (!compute) throw new Error('Cannot create water compute passes');
  const a = new Waves(), b = new Waves();
  for (const w of [a, b]) {
    w.begin(0, 0, () => ({ bed: -1, level: 0 }));
    w.press({ x: 0, z: 0, r: 4, head: 7, for: WAVES.step });
    w.go(WAVES.step);
  }
  let error = 0;
  try {
    for (let i = 0; i < 16; i++) {
      if (i === 4) for (const w of [a, b]) w.freeze(3, 0, 2);
      if (i === 8) for (const w of [a, b]) w.crack(3, 0, 3);
      compute.predict(a);
      b.go(WAVES.step);
      const deadline = performance.now() + 2000;
      while (compute.busy && !compute.dead && performance.now() < deadline) await sleep(1);
      if (!compute.apply(a)) throw new Error('Water step failed');
      for (let k = 0; k < a.h.length; k++) error = Math.max(error, Math.abs(a.h[k] - b.h[k]));
    }
    if (!(error < 0.0001)) throw new Error('Water diverged by ' + error);
    return error;
  } finally { compute.dispose(); }
}

// A transfer-inclusive latency sample, deliberately waiting for a mapping
// between submissions. The actual game never blocks on the GPU like this.
async function checkRubble() {
  const count = 1024, pool = RubbleGPU.create(count);
  if (!pool) throw new Error('Cannot create rubble compute passes');
  pool.grid.fill(-1);
  for (let i = 0; i < count; i++) {
    pool.input.set([i % 32, 10, i >> 5, 0.1], i * 28);
    pool.input[i * 28 + 11] = 1;
    pool.input.set([0.05, 0.05, 0.05, 0, 0, 0, 1 / 60, 14], i * 28 + 16);
  }
  const times = [];
  try {
    for (let j = 0; j < 35; j++) {
      const start = performance.now();
      await pool.submit(count);
      const out = new Float32Array(pool.read.getMappedRange());
      for (let i = 0; i < count; i++) {
        if (!(Math.abs(out[16 * i + 1] - (10 - 14 / 3600)) < 0.0001)) throw new Error('Incorrect free fall');
      }
      pool.read.unmap();
      if (j >= 5) times.push(ms(start));
    }
    times.sort((a, b) => a - b);
    return { median: times[15], p95: times[28] };
  } finally { pool.dispose(); }
}

async function exercise(device, render, effects, batches, rigid, format, width, height, host) {
  const target = device.createTexture({ size: { width, height }, format, usage: GPUTextureUsage.RENDER_ATTACHMENT });
  const view = target.createView();
  const { history, poses } = rigid;
  const draw = (frame, rewind = null, surface = null) => {
    history.read(frame, poses);
    effects.bodies(poses);
    render.draw(batches, 0.26 + frame * 0.004, effects, rewind, surface);
  };
  try {
    effects.reset();
    // Verify exact GPU playback independently of the timing run. No mapping
    // in the measured loop. Reverse both visual and physical bodies.
    for (let i = 0; i < 8; i++) draw(i);
    const checkpoint = await effects.verify();
    for (let i = 8; i < 22; i++) draw(i);
    for (let i = 20; i >= 7; i--) draw(i, i);
    const restored = await effects.verify();
    if (!checkpoint.sample.every((v, i) => v === restored.sample[i])) throw new Error('GPU rewind mismatch');
    effects.reset();
    const costs = [];
    // Offscreen, same colour/depth formats. One fence per 30 steps to
    // include completion costs without timing window presentation or sleep.
    for (let batch = 0; batch < 6; batch++) {
      const t = performance.now();
      for (let i = 0; i < 30; i++) draw(batch * 30 + i, null, view);
      if (await device.queue.onSubmittedWorkDone() === false) throw new Error('Frame submission failed');
      if (batch) costs.push((performance.now() - t) / 30);
    }
    const end = await effects.verify();
    if (end.sample[1] === checkpoint.sample[1]) throw new Error('Frozen debris');
    // Repeat with the interactive solver and rewind recording live instead
    // of playing the CPU trajectory back. Identical draw and fence cadence.
    const live = [];
    effects.reset();
    host.reset(rigid.heights, rigid.initial);
    try {
      for (let batch = 0; batch < 6; batch++) {
        const t = performance.now();
        for (let i = 0; i < 30; i++) {
          const frame = batch * 30 + i;
          host.tick(poses);
          history.record(frame, poses);
          effects.bodies(poses);
          render.draw(batches, 0.26 + frame * 0.004, effects, null, view);
        }
        if (await device.queue.onSubmittedWorkDone() === false) throw new Error('Live frame submission failed');
        live.push(performance.now() - t);
      }
    } finally { host.dispose(); }
    const final = await effects.verify();
    if (final.visible !== end.visible) throw new Error('Mismatched culling');
    const first = round(live.shift());
    return { chips: effects.count, visible: end.visible, historyBytes: effects.historyBytes,
      msPerFrame: latency(costs), total: round(costs.reduce((sum, c) => sum + c * 30, 0)),
      warmupMs: first, liveMs: round(live.reduce((a, b) => a+b, 0)) };
  } finally { target.destroy(); }
}

export async function runCheck(device, context, format, width, height, host) {
  const errors = [];
  device.addEventListener('uncapturederror', e => errors.push(String(e.error)));
  if (!await loadRubbleGPU(device)) throw new Error('Rubble initialization failed');
  const rubbleMs = await checkRubble();
  const waterError = await checkWater();
  const render = createRenderer(device, context, format, width, height);
  const stages = [];
  const scenes = sandboxSnapshots(host);
  let rigid, stress, terrainError;
  const effects = createResident(device, format, render.camera, host);
  let flat;
  try {
    for (;;) {
      const build = performance.now();
      const step = scenes.next();
      if (step.done) break;
      const { phase, count, meshes } = step.value;
      const buildMs = ms(build);
      const batches = render.prepare(meshes);
      if (phase === 'initial') flat = batches[0];
      if (step.value.land) {
        const terrain = effects.terrain(step.value.land, ...flat);
        terrainError = await effects.checkTerrain(step.value.land, terrain[0]);
        if (host.pack) batches[0] = terrain;
        rigid = physics(host, step.value.land);
        stress = await exercise(device, render, effects, batches, rigid, format, width, height, host);
      }
      const start = performance.now();
      for (let f = 0; f < 15; f++) {
        render.draw(batches, 0.26 + (stages.length * 15 + f) * 0.008);
        await sleep(8);
      }
      if (await device.queue.onSubmittedWorkDone() === false) throw new Error('GPU submission failed');
      if (errors.length) throw new Error(errors.join(', '));
      stages.push({ phase, count, triangles: batches.reduce((sum, [, n]) => sum + n / 3, 0), buildMs, elapsed: ms(start) });
    }
    return { workers: host.workers, rubbleMs, waterError, terrainError, stages, physics: rigid.report, stress };
  } finally { effects.dispose(); render.dispose(); }
}
