// Keep the map batched until a cut succeeds. Adjacent cells leave together
// in modest sections so a single stroke cannot create a map-sized collider.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { centred } from './chunks.js';
import { halve } from './halve.js';
import { inPlane } from './great-forms.js';
import { T } from './debris.js';

export function* sections(hits) {
  const at = (x, y) => x + ',' + y;
  const left = new Map(hits.map(h => [at(h.wx, h.wy), h]));
  for (const [key, h] of left) {
    left.delete(key);
    const group = [h];
    // Rectangular footprints keep physics hulls out of recessed doors.
    let width = 1;
    while (width < 3 && left.has(at(h.wx + width, h.wy))) width++;
    for (let row = 0; row < 3; row++) {
      const keys = [];
      for (let i = row ? 0 : 1; i < width; i++) keys.push(at(h.wx + i, h.wy + row));
      if (!keys.every(k => left.has(k))) break;
      for (const k of keys) { group.push(left.get(k)); left.delete(k); }
    }
    yield group;
  }
}

// Cap each cell independently before joining halves. Otherwise coincident
// edges of adjoining columns can make one ambiguous ring across the roof.
export function splitSection(masonry, hits, o, chunks) {
  const { columns, material, blank } = masonry;
  const origin = new THREE.Vector3(o.x, o.y, o.z), n = new THREE.Vector3(...o.n).normalize();
  const tiles = hits.map(h => h.tile);
  const building = { tiles, blank, stroke: o.stroke, drawing: o.drawing };
  const follow = (o.follow || []).slice(0, 2).map(line => ({ line, p: new THREE.Vector3(line.x, line.y, line.z), n: new THREE.Vector3(...line.n) }));
  const sides = Array.from({ length: 2 << follow.length }, () => []);
  for (const { tile, wx, wy } of hits) {
    const [r, g, b] = tile.colours[0];
    const heart = new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(1.25);
    for (const block of columns(tile)) {
      block.translate((wx - tile.x) * T, 0, (wy - tile.y) * T);
      const halves = halve(block, origin, n, heart, blank);
      block.dispose();
      // Each bit of the index records the side of one drawn plane. Only
      // the already released volume is affected. No extra wear or damage.
      for (const { line, p, n: normal } of follow) {
        const offset = halves.length;
        halves.length *= 2;
        for (let i = 0; i < offset; i++) {
          const g = halves[i];
          if (!g) continue;
          g.computeBoundingSphere();
          const { center: a, radius: r } = g.boundingSphere;
          const reach = { ...line, from: line.from - r, to: line.to + r, gap: r, half: line.half + r, fan: 0 };
          if (line.fan) reach.half = Math.min(reach.half, r + 0.4 + line.fan * ((a.x - p.x) * line.d[0] + (a.z - p.z) * line.d[2]));
          if (!inPlane(reach, a.x, a.y, a.z)) continue;
          [halves[i], halves[i + offset]] = halve(g, p, normal, heart, blank);
          g.dispose();
        }
      }
      halves.forEach((part, i) => { if (part) sides[i].push(part); });
    }
  }
  sides.forEach((parts, i) => {
    if (!parts.length) return;
    const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
    if (parts.length > 1) for (const part of parts) part.dispose();
    const f = centred(geometry);
    // Exact seams can produce a paper-thin cap on one side.
    if (Math.min(...f.half) < 0.008) { geometry.dispose(); return; }
    const sign = i & 1 ? -1 : 1, up = sign * n.y, push = 1.3 + up;
    const v = new THREE.Vector3(o.d[0] * push, 1.55, o.d[2] * push).addScaledVector(n, sign * 2.4);
    if (o.impulse) v.addScaledVector(new THREE.Vector3(o.d[0], 0.7, o.d[2]), o.impulse);
    follow.forEach((plane, j) => {
      const mask = 2 << j;
      if (sides[i ^ mask].length) v.addScaledVector(plane.n, i & mask ? -1.4 : 1.4);
    });
    v.y = Math.max(0.25, v.y);
    // A broad section tips under its weight. A thin offcut turns much
    // faster under the same stroke. Keep the spell's added impulse intact.
    const radius = geometry.boundingSphere.radius;
    const inertia = Math.min(1.1, 1.55 / (1 + radius * 0.48));
    if (!o.impulse) v.multiplyScalar(inertia);
    const w = new THREE.Vector3(v.z, sign * 0.4, -v.x).multiplyScalar(0.75 * inertia);
    const c = chunks.add(f, f.centre, { material, v, w, rgb: tiles[0].colours[0], tough: 16, lean: 0.04 });
    c.building = building;
  });
}
