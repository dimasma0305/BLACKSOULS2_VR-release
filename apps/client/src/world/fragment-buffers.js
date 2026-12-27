import * as THREE from 'three';

// Shared source buffers stay on the renderer. Only the worker's newly built
// geometry is transferred, never a texture, material, or live scene node.
export function packShape(g) {
  const attrs = {};
  for (const key of ['position', 'normal', 'color', 'uv']) {
    const a = g.attributes[key];
    if (a) attrs[key] = [a.array, a.itemSize, a.normalized];
  }
  return { attrs, index: g.index?.array };
}
export function unpackShape({ attrs, index }) {
  const g = new THREE.BufferGeometry();
  for (const [key, args] of Object.entries(attrs)) g.setAttribute(key, new THREE.BufferAttribute(...args));
  if (index) g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}
