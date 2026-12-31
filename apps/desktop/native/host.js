import { dlopen } from 'bun:ffi';
import { dirname, join } from 'node:path';
import { WGPU } from 'electrobun/main';

// Keep the module loaded for the process lifetime. The Rayon pool and
// thread-local Rapier state have native destructors.
export function nativeHost() {
  const { symbols: api } = dlopen(join(dirname(process.execPath), 'souls_physics.dll'), {
    reset: { args: ['u32', 'ptr', 'ptr'], returns: 'bool' },
    tick: { args: ['u32', 'ptr'], returns: 'bool' },
    release_scene: { args: [], returns: 'void' },
    workers: { args: [], returns: 'u32' },
    terrain_base: { args: ['u32', 'u32', 'ptr', 'ptr'], returns: 'bool' },
    mesh: { args: ['u32', 'ptr', 'ptr', 'ptr', 'ptr', 'ptr', 'ptr'], returns: 'bool' },
    blast_mask: { args: ['u32', 'ptr', 'ptr', 'ptr'], returns: 'bool' },
  });
  let arena = new Float32Array(0);
  return {
    workers: api.workers(),
    ground(w, h, colors) {
      const vertices = new Float32Array(w * h * 54 * 12);
      if (!(colors instanceof Float32Array) || colors.length !== w*h*3 || !api.terrain_base(w,h,colors,vertices)) throw new Error('Invalid field');
      return vertices;
    },
    draw(pass, args) {
      WGPU.native.symbols.wgpuRenderPassEncoderDrawIndirect(pass.ptr, args.ptr, 0n);
    },
    reset(h, initial) {
      if (!(h instanceof Float32Array) || !(initial instanceof Float32Array) || h.length !== 1089 || initial.length % 7 || !api.reset(initial.length / 7, h, initial)) throw new Error('Bad physics scene');
    },
    tick(poses) {
      if (!(poses instanceof Float32Array) || poses.length % 8 || !api.tick(poses.length / 8, poses)) throw new Error('Bad pose buffer');
    },
    dispose: () => api.release_scene(),
    pack({ position, normal, color, uv, look }) {
      const n = position.count;
      if (!n) return new Float32Array(0);
      for (const [attr, size] of [[position, 3], [normal, 3], [color, 3], [uv, 2], [look, 1]]) {
        if (attr.count !== n || attr.itemSize !== size || attr.array.length !== n * size || !(attr.array instanceof (size === 1 ? Uint8Array : Float32Array)))
          throw new Error('Unsupported stone layout');
      }
      if (arena.length < n * 12) arena = new Float32Array(n * 12);
      if (!api.mesh(n, position.array, normal.array, color.array, uv.array, look.array, arena)) throw new Error('Mesh packing failed');
      return arena.subarray(0, n * 12);
    },
    prepareBlast(field) {
      // Index once. No JS object crosses a worker boundary.
      const stones = Array.from(field.all.values());
      const rows = new Float64Array(stones.length * 5), mask = new Uint8Array(stones.length);
      for (let i = 0; i < stones.length; i++) {
        const s = stones[i], p = 5 * i;
        rows[p] = s.i; rows[p+1] = s.j; rows[p+2] = s.k; rows[p+3] = s.mat; rows[p+4] = s.floor;
      }
      return (at, radius) => {
        const params = new Float64Array([at.x, at.y, at.z, radius]);
        if (!api.blast_mask(stones.length, rows, params, mask)) throw new Error('Blast job failed');
        return field.take(stones.filter((s, i) => mask[i] && s.gone === null));
      };
    },
  };
}
