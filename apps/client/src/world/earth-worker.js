import { prepareDestruction, destructionStats } from './destruction-cpu.js';
import { whole } from '../core/bit-by-bit.js';
import { packLand, unpackLand } from './earth-buffers.js';
import { freed, landOf } from './land.js';
import { connected } from './basin.js';
import { stoneGeometry } from './masonry.js';
import { packShape } from './fragment-buffers.js';
import { supportNet } from './stones.js';
import { shapes } from './severing.js';
import { prepareSurfaceCPU } from './surface-cpu.js';

// Give terrain jobs their own scratch. Until it loads the JS solver is exact.
void prepareSurfaceCPU();
void prepareDestruction();

let field;
globalThis.onmessage = ({ data: { id, input, plan, deep, stones, layout, network, basin, history } }) => {
  try {
    if (history) {
      const value = packLand(landOf(history));
      globalThis.postMessage({ id, value }, [value.heights.buffer, value.meta.buffer]);
    } else if (basin) {
      const { banks, water, w, h, sunk } = basin;
      const spots = new Map(banks.map(([bank, level]) => [bank, { bank, level, dug: true }]));
      const flood = connected({ w, h, spots, byCell: new Set(water) }, unpackLand(input), spots.keys(), sunk);
      const value = new Int32Array(flood.size * 2);
      let i = 0;
      for (const [cell, tile] of flood) { value[i++] = cell; value[i++] = tile.source.bank; }
      globalThis.postMessage({ id, value }, [value.buffer]);
    } else if (network) {
      const value = supportNet(network);
      globalThis.postMessage({ id, value }, [value.beside.buffer, value.grip.buffer]);
    } else if (layout) {
      const before = destructionStats.clip+destructionStats.triangles;
      const key = (x, y, z) => x + y * 512 + z * 262144;
      if (layout !== true) {
        field = new Map();
        for (let i = 0; i < layout.length; i += 2) field.set(layout[i], { mat: layout[i + 1] });
      }
      const has = new Set(), list = [];
      const { rows, parts } = stones;
      for (let p = 0; p < rows.length; p += 6) {
        const s = { i: rows[p], j: rows[p+1], k: rows[p+2], floor: rows[p+3], mat: rows[p+4], hurt: !!rows[p+5] };
        has.add(key(s.i,s.j,s.k));
        list.push(s);
      }
      for (const [index, planes] of parts) list[index].parts = planes;
      const g = stoneGeometry(list, (i, j, k) => has.has(key(i, j, k)),
        (i, j, k) => i < 0 || j < 0 || k < 0 ? undefined : field.get(key(i, j, k)));
      const value = packShape(g);
      value.attrs.look = [g.attributes.look.array, 1, false];
      value.groups = g.groups;
      value.sphere = [g.boundingSphere.center.toArray(), g.boundingSphere.radius];
      const transfer = Object.values(value.attrs).map(([a]) => a.buffer);
      if (stones.home) {
        value.colliders = shapes(list, stones.home);
        for (const part of value.colliders) if (part.hull) transfer.push(part.hull.buffer);
      }
      globalThis.postMessage({ id, value, simd: destructionStats.clip+destructionStats.triangles > before }, transfer);
    } else {
      const before = unpackLand(input), land = whole(before.with(plan));
      const value = packLand(land, plan, before);
      // Map permissions are rechecked on the main thread before release.
      value.loose = before.tiles.size ? freed(land, plan, () => true, { before, deep }) : [];
      globalThis.postMessage({ id, value }, [value.heights.buffer, value.meta.buffer]);
    }
  } catch { globalThis.postMessage({ id, value: null }); }
};
