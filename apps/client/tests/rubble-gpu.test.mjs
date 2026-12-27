// Driver-independent coverage for the async handoff. The compute shader itself
// is checked with a hardware adapter in the browser.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Debris } from '../src/world/debris.js';
import { loadRubbleGPU, RubbleGPU } from '../src/world/rubble-gpu.js';

const dt = 1 / 60, step = pool => pool.update(dt, () => 0, () => -Infinity);
function spawn(pool, y = 10) {
  pool.throwBlock(new THREE.Vector3(0, y, 0), new THREE.Vector3(), 0.2, new THREE.Color(), 0);
}

test('dense rubble falls normally without compute support', () => {
  const pool = new Debris(new THREE.Group(), 500);
  for (let i = 0; i < 450; i++) spawn(pool);
  step(pool);
  assert.ok(!pool.gpu && pool.blocks[0].y < 10);
  pool.dispose();
});

test('native compute accepts a synchronous pipeline and never destroys a borrowed render device', async t => {
  const api = await import('../src/world/rubble-gpu.js?native-test');
  const calls = [];
  const device = {
    addEventListener() {},
    createShaderModule() { return 'shader'; },
    createComputePipeline(desc) { calls.push(desc); throw new Error('unsupported'); },
    destroy() { calls.push('destroy'); },
  };
  // Reject the first compilation to exercise cleanup before allocating any buffers.
  t.mock.method(console, 'warn', () => {});
  assert.equal(await api.loadRubbleGPU(device), false);
  assert.deepEqual(calls, [{ layout: 'auto', compute: { module: 'shader', entryPoint: 'step' } }]);
  assert.equal(api.rubbleDevice(), undefined);
});

test('a late readback never blocks a frame or overwrites rewind, a new chip or CPU fallback', async t => {
  const lost = Promise.withResolvers();
  let read, size, unmapped = 0, destroyed = 0;
  const device = {
    lost: lost.promise, addEventListener() {}, createShaderModule() {},
    createComputePipelineAsync: async () => ({ getBindGroupLayout() {} }),
    createBindGroup() {}, queue: { writeBuffer() {}, submit() {} },
    createCommandEncoder: () => ({
      beginComputePass: () => ({ setPipeline() {}, setBindGroup() {}, dispatchWorkgroups() {}, end() {} }),
      copyBufferToBuffer() {}, finish() {},
    }),
    createBuffer: () => ({
      mapAsync(mode, offset, bytes) { size = bytes; if (bytes === 64) return Promise.resolve(); read = Promise.withResolvers(); return read.promise; },
      unmap() { unmapped++; }, destroy() { destroyed++; },
      getMappedRange(offset, bytes) {
        if (size === 64) return new Float32Array([0, 10 - 14 / 3600]).buffer;
        assert.equal(bytes, size);
        const result = new Float32Array(bytes / 4);
        for (let i = 0; i < result.length; i += 16) { result[i + 1] = 8; result[i + 11] = 1; }
        return result.buffer;
      },
    }),
  };
  for (const [target, key, value] of [
    [navigator, 'gpu', { requestAdapter: async () => ({ requestDevice: async () => device }) }],
    [globalThis, 'GPUBufferUsage', {}], [globalThis, 'GPUMapMode', { READ: 1 }],
  ]) {
    const old = Object.getOwnPropertyDescriptor(target, key);
    Object.defineProperty(target, key, { configurable: true, value });
    t.after(() => { if (old) Object.defineProperty(target, key, old); else delete target[key]; });
  }
  assert.ok(await loadRubbleGPU());
  assert.equal(destroyed, 4, "released warmup buffers");
  destroyed = unmapped = 0;
  const pool = new Debris(new THREE.Group(), 500);
  spawn(pool); step(pool);
  assert.ok(!pool.gpu);
  for (let i = 1; i < 450; i++) spawn(pool);
  step(pool); const gpu = pool.gpu;
  assert.ok(gpu.pending);
  read.resolve(); await read.promise;
  pool.next = 2; spawn(pool, 90);
  pool.blocks[3].size = 0; pool.blocks[3].rest = true;
  step(pool);
  assert.equal(pool.blocks[1].y, 8);
  assert.equal(pool.blocks[2].y, 90);
  assert.equal(pool.blocks[3].size, 0);
  pool.blocks[1].y = 6;
  pool.update(0);
  read.resolve(); await read.promise;
  assert.equal(pool.blocks[1].y, 6);
  assert.equal(unmapped, 2);
  step(pool);
  for (let i = 0; i < 4; i++) step(pool);
  assert.ok(gpu.late > 0 && pool.blocks[1].y < 6);
  read.resolve(); await read.promise;
  lost.resolve(); await lost.promise;
  assert.equal(RubbleGPU.create(500), null);
  const y = pool.blocks[1].y;
  step(pool);
  assert.ok(pool.blocks[1].y < y);
  pool.dispose();
  assert.equal(destroyed, 4);
});
