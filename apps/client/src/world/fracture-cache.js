import * as THREE from 'three';
import { packShape, unpackShape } from './fragment-buffers.js';

export function copyParts(parts) {
  return parts.map(f => ({ ...f, half: [...f.half], centre: f.centre.clone(), geometry: f.geometry.clone() }));
}

// One speculative job at a time. A miss on the impact frame always uses the
// synchronous cutter. Browsers without workers use the idle generator.
export class FractureCache {
  prepare(shape, n, options, accept) {
    if (this.disabled || typeof Worker === 'undefined' ||
        Object.values(shape.attributes).some(a => a.isInterleavedBufferAttribute)) return false;
    if (this.busy) return true;
    try {
      const worker = this.worker ||= new Worker(new URL('./fracture-worker.js', import.meta.url), { type: 'module' });
      this.busy = true;
      worker.onerror = () => { this.disabled = true; this.clear(); };
      worker.onmessage = ({ data }) => {
        if (this.worker !== worker) return;
        this.busy = false;
        worker.onmessage = null;
        accept(data.map(({ packed, centre, half, radius }) => {
          const geometry = unpackShape(packed);
          geometry.boundingBox = new THREE.Box3(new THREE.Vector3(...half).negate(), new THREE.Vector3(...half));
          geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radius);
          return { geometry, half, centre: new THREE.Vector3(...centre) };
        }));
      };
      worker.postMessage({ shape: packShape(shape), n, options });
      return true;
    } catch {
      this.disabled = true;
      this.clear();
      return false;
    }
  }
  clear() {
    this.worker?.terminate();
    this.worker = null;
    this.busy = false;
  }
}
