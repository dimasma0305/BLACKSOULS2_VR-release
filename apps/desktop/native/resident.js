import { HEADS, CELL, SMALL } from '../../client/src/world/rubble-gpu.js';
import { rubbleShader } from '../../client/src/world/rubble-shader.js';
import { residentShader, fragments } from './resident-shader.js';

// A bounded arena for one sandbox. Only the final validation pass maps
// buffers. Per tick the host supplies a camera and interactive body poses.
export function createResident(device, format, camera, host, count = 4096) {
  const u = GPUBufferUsage, queue = device.queue, buffers = [];
  const allocate = (size, usage) => {
    const b = device.createBuffer({ size, usage });
    buffers.push(b);
    return b;
  };
  const rw = u.STORAGE | u.COPY_DST | u.COPY_SRC;
  const frames = 16, bytes = count * 64;
  const input = allocate(count * 112, rw), grid = allocate((HEADS + count) * 4, rw);
  const state = allocate(bytes, rw), heights = allocate(481 * 449 * 4, rw);
  const args = allocate(16, rw | u.INDIRECT), visible = allocate(32 * count, rw);
  const rigid = allocate(32 * 192, rw);
  const history = allocate(frames * bytes, u.COPY_DST | u.COPY_SRC);
  const read = allocate(16 + bytes, u.MAP_READ | u.COPY_DST);
  const stamps = new Int32Array(frames).fill(-1);

  const module = device.createShaderModule({ code: residentShader(HEADS, CELL) });
  const physics = device.createShaderModule({ code: rubbleShader(HEADS, CELL, SMALL) });
  const drawModule = device.createShaderModule({ code: fragments });
  const bind = (pipeline, list) => device.createBindGroup({
    layout: pipeline.getBindGroupLayout(0),
    entries: list.flatMap((buffer, binding) => buffer ? [{ binding, resource: { buffer } }] : []),
  });
  const dispatch = (entryPoint, list, size = count, code = module) => {
    const pipe = device.createComputePipeline({ layout: 'auto', compute: { module: code, entryPoint } });
    const group = bind(pipe, list);
    return cmd => {
      const pass = cmd.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(Math.ceil(size / 64));
      pass.end();
    };
  };
  const clear = dispatch('clearGrid', [null, grid, null, null, args], HEADS);
  const sort = dispatch('bin', [input, grid, null, heights]);
  const step = dispatch('step', [input, grid, state], count, physics);
  const publish = dispatch('publish', [input, null, state, null, args, visible, camera]);
  const pipe = device.createRenderPipeline({
    layout: 'auto', vertex: { module: drawModule, entryPoint: 'vertex' },
    fragment: { module: drawModule, entryPoint: 'fragment', targets: [{ format }] },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'less' },
  });
  const chips = bind(pipe, [visible, camera]), slabs = bind(pipe, [rigid, camera]);
  const seed = new Float32Array(count * 28);
  for (let i = 0; i < count; i++) {
    const a = i * 2.399963, r = Math.sqrt(i / count) * 13;
    const x = Math.sin(a), z = Math.cos(a), k = i * 28;
    // A small band behind the camera exercises GPU culling.
    const size = i % 5 ? 0.075 : 0.12;
    seed.set([45 + x * r, 1 + i % 20 * 0.19, 18 + z * r + (i % 17 ? 0 : 63), size,
      x * 4, i % 8 * 0.6, z * 4, 0, 0, 0, 0, 1, x * 6, 2, z * 5, 0,
      size, size, size, 70.04, 0, -0.28, 1 / 60, 14], k);
  }
  const patch = new Float32Array(481 * 449);
  const transforms = new Float32Array(192 * 8);
  const samples = [[90,36], [94,40], [90,56], [100,36], [95,57], [130,66]];
  const probe = allocate(samples.length * 48, u.COPY_DST | u.MAP_READ);
  let last = -1, bodyCount = 0;
  return {
    count, historyBytes: frames * bytes,
    reset() {
      queue.writeBuffer(input, 0, seed);
      stamps.fill(-1);
      last = -1;
    },
    bodies(poses) {
      if (poses.length !== transforms.length) throw new Error('Unexpected body count');
      transforms.set(poses);
      bodyCount = poses.length / 8;
      for (let i = 0; i < transforms.length; i += 8) {
        transforms[i] += 45;
        transforms[i+2] += 18;
      }
      queue.writeBuffer(rigid, 0, transforms);
    },
    terrain(land, flat, n) {
      // Copy only committed tiles into the height field. The shader expands
      // the actual 8-per-tile field to vertices and computes all normals.
      patch.fill(0);
      for (const { cx, cy, h } of land.tiles.values()) {
        if (cx < 0 || cy < 0 || cx >= 60 || cy >= 56) continue;
        for (let y = 0; y < 8; y++) patch.set(h.subarray(y*8, y*8+8), (cy*8+y)*481 + cx*8);
      }
      queue.writeBuffer(heights, 0, patch);
      const target = allocate(flat.size, rw | u.VERTEX);
      const deform = dispatch('deform', [null, null, null, heights, null, null, null, target], n);
      const cmd = device.createCommandEncoder();
      cmd.copyBufferToBuffer(flat, 0, target, 0, flat.size);
      deform(cmd);
      queue.submit([cmd.finish()]);
      return [target, n];
    },
    async checkTerrain(land, target) {
      const cmd = device.createCommandEncoder();
      for (const [i,[x,z]] of samples.entries()) {
        cmd.copyBufferToBuffer(target, (z*180+x)*6*48, probe, i*48, 48);
      }
      queue.submit([cmd.finish()]);
      await probe.mapAsync(GPUMapMode.READ);
      try {
        const data = new Float32Array(probe.getMappedRange());
        let error = 0;
        for (const [i,[x,z]] of samples.entries()) {
          const expect = land.at(x/2,z/2), offset = i*12;
          if (data[offset] !== x/2 || data[offset+2] !== z/2) throw new Error('Mismatched terrain address');
          error = Math.max(error, Math.abs(expect-data[offset+1]));
        }
        if (!(error < 0.0001)) throw new Error('Ground and collision disagree by ' + error);
        return error;
      } finally { probe.unmap(); }
    },
    simulate(cmd, rewind = null) {
      clear(cmd);
      if (rewind == null) {
        sort(cmd);
        step(cmd);
        const slot = ++last % frames;
        stamps[slot] = last;
        cmd.copyBufferToBuffer(state, 0, history, slot * bytes, bytes);
      } else {
        if (rewind < 0 || rewind > last || stamps[rewind % frames] !== rewind) throw new Error('Expired GPU frame');
        cmd.copyBufferToBuffer(history, (rewind % frames) * bytes, state, 0, bytes);
        last = rewind;
      }
      publish(cmd);
    },
    draw(pass) {
      pass.setPipeline(pipe);
      pass.setBindGroup(0, chips);
      host.draw(pass, args);
      if (bodyCount) {
        pass.setBindGroup(0, slabs);
        pass.draw(36, bodyCount);
      }
    },
    async verify() {
      const cmd = device.createCommandEncoder();
      cmd.copyBufferToBuffer(args, 0, read, 0, 16);
      cmd.copyBufferToBuffer(state, 0, read, 16, bytes);
      queue.submit([cmd.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      try {
        const data = read.getMappedRange(), counts = new Uint32Array(data, 0, 4);
        const sample = new Float32Array(data, 16).slice();
        if (counts[0] !== 36 || !counts[1] || counts[1] >= count || !sample.every(Number.isFinite))
          throw new Error('Invalid GPU dispatch ' + counts);
        return { sample, visible: counts[1] };
      } finally { read.unmap(); }
    },
    dispose() { for (const b of buffers) b.destroy(); },
  };
}
