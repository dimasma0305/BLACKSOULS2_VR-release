import * as T from 'three';

// Low-frequency reflected light from the map palette. Bake only albedo,
// never silhouettes or contact shadows from destructible houses.
function texture(bytes, w, h) {
  const t = new T.DataTexture(bytes, w, h);
  t.magFilter = t.minFilter = T.LinearFilter;
  t.needsUpdate = true;
  return t;
}
const neutral = texture(new Uint8Array([255,255,255,255]),1,1);
export const bounce = { map: { value: neutral }, extent: { value: new T.Vector2(1,1) } };

export function clearBounce() {
  if (bounce.map.value !== neutral) bounce.map.value.dispose();
  bounce.map.value = neutral;
  bounce.extent.value.set(1,1);
}

export function bakeBounce(grid, pixels) {
  clearBounce();
  const w = Math.ceil(grid.w / 4), h = Math.ceil(grid.h / 4);
  if (!w || !h) return;
  const data = new Uint8Array(w * h * 4).fill(255);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
    const px = pixels(Math.min(grid.w - 1, x * 4 + 2), Math.min(grid.h - 1, z * 4 + 2));
    if (!px) continue;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < px.length; i += 4 * 13) {
      if (px[i+3] < 128) continue;
      r += px[i]; g += px[i+1]; b += px[i+2]; n++;
    }
    if (!n) continue;
    const high = Math.max(r,g,b,1), k = 4 * (x + z * w);
    data[k] = 226 + 29 * r / high;
    data[k+1] = 226 + 29 * g / high;
    data[k+2] = 226 + 29 * b / high;
  }
  bounce.extent.value.set(w * 6, h * 6);
  bounce.map.value = texture(data,w,h);
}
