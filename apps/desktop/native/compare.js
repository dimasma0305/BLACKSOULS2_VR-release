import { wasmHost } from './wasm.js';
import { runCheck } from './check.js';

async function compare() {
  const canvas = document.querySelector('canvas');
  const context = canvas.getContext('webgpu');
  const adapter = await navigator.gpu.requestAdapter();
  const device = await adapter.requestDevice();
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format, alphaMode: 'opaque' });
  return runCheck(device, context, format, canvas.width, canvas.height, await wasmHost());
}

compare().then(result => ({ result }), e => ({ error: String(e) }))
  .then(report => fetch('/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report) }));
