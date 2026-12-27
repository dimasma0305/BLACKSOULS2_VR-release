import { prepareDestruction } from './destruction-cpu.js';
import { packShape, unpackShape } from './fragment-buffers.js';
import { fracture } from './fracture.js';

void prepareDestruction();

globalThis.onmessage = ({ data: { shape, n, options } }) => {
  const buffers = [];
  const result = fracture(unpackShape(shape), n, options).map(({ geometry, centre, half }) => {
    const packed = packShape(geometry);
    for (const [array] of Object.values(packed.attrs)) buffers.push(array.buffer);
    return { packed, centre: centre.toArray(), half, radius: geometry.boundingSphere.radius };
  });
  globalThis.postMessage(result, buffers);
};
