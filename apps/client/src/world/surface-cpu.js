// One synchronous step when a pressure source or a late GPU prediction
// requires the CPU. The simulation owns the arrays, including on rewind.
const cells = 128 * 128;
const inputs = ['bed','h','qx','qz','rest','foam','ice','calm','block','head'];
let loading, kernel;
export function prepareSurfaceCPU(bytes) {
  return loading ||= (async () => {
    try {
      if (!bytes) {
        const response = await fetch(new URL('./surface.wasm', import.meta.url));
        if (!response.ok) return false;
        bytes = await response.arrayBuffer();
      }
      const { instance: { exports: api } } = await WebAssembly.instantiate(bytes);
      const fields = Array.from({length:13}, (_,i) => new Float32Array(api.memory.buffer,api.base()+i*cells*4,cells));
      kernel = { fields, preview:api.preview, packed:new Float32Array(api.memory.buffer,api.base(),11*cells),
        playback:api.playback, image:new Float32Array(api.memory.buffer,api.terrain(),cells*4), step:api.step, limit:api.limit,
        grid:new Float32Array(api.memory.buffer,api.terrain(),416*416) };
      return true;
    } catch { return false; }
  })();
}

export function waveStep(w, dt, back, late) {
  if (!kernel || dt !== 1/60 || w.n !== 128 || w.cell !== 0.375) return null;
  const { fields, step } = kernel;
  try {
    for (let i=0; i<inputs.length; i++) fields[i].set(w[inputs[i]]);
    const off = step(back,late,Math.exp(-0.8*dt));
    if (!Number.isFinite(off)) throw new Error('Invalid wave result');
    w.h.set(fields[1]); w.ice.set(fields[6]);
    w.qx.set(fields[10]); w.qz.set(fields[11]); w.foam.set(fields[12]);
    return off;
  } catch {
    kernel = null;
    return null;
  }
}

export function impactGrid(size) {
  return kernel && size >= 4096 && size <= kernel.grid.length ? kernel : null;
}

// With zero interpolation the playback kernel only reads these five
// inputs. Keep the solver arrays in place and copy out just the image.
export function paintSurface(w) {
  if (!kernel?.playback || w.n !== 128) return false;
  const {fields, image, playback} = kernel;
  try {
    fields[0].set(w.h);
    fields[3].set(w.foam);
    fields[4].set(w.ice);
    fields[10].set(w.bed);
    fields[11].set(w.block);
    playback(0);
    w.data.set(image);
    return true;
  } catch {
    kernel = null;
    return false;
  }
}

export function playSurface(w,a,b,f,keys) {
  if (!kernel?.playback || w.n!==128 || !w.data || keys.length!==5) return false;
  const {fields,image,playback}=kernel;
  try {
    for (let i=0;i<5;i++) {
      fields[i].set(a[keys[i]]);
      if (f) fields[i+5].set(b[keys[i]]);
    }
    fields[10].set(w.bed); fields[11].set(w.block);
    playback(f);
    for (let i=0;i<5;i++) w[keys[i]].set(fields[i]);
    w.data.set(image);
    return true;
  } catch {
    kernel=null;
    return false;
  }
}
