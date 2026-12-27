import { meshNormals } from './destruction-cpu.js';
// Which way each corner of a surface looks, from the faces about it: the same as three's computeVertexNormals, on the bare numbers.
// Much of what breaks is made while one plays, and there the other way took longer than all the rest.
import * as THREE from 'three';

import { whole } from '../core/bit-by-bit.js';

export function smooth(g) { return whole(smoothSteps(g)); }
export function* smoothSteps(g) {
  const at = g.getAttribute('position'), P = at.array, I = g.index?.array, count = I ? g.index.count : at.count, old = g.getAttribute('normal');
  const N = old?.array instanceof Float32Array && old.count === at.count ? old.array.fill(0) : new Float32Array(at.count * 3);
  if (meshNormals(P,I,N,count)) {
    if (old?.array === N) old.needsUpdate = true; else g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    return g;
  }
  for (let i = 0; i + 2 < count; i += 3) {
    if (i && i % 24576 === 0) yield;
    const a = (I ? I[i] : i) * 3, b = (I ? I[i + 1] : i + 1) * 3, c = (I ? I[i + 2] : i + 2) * 3;
    const ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  if (old?.array === N) old.needsUpdate = true; else g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}
