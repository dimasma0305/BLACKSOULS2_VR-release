// Raise broad light patches and recess painted creases. Compare to a local
// baseline so that dark creatures retain just as much volume as light ones.
// Only visible paint is sampled. Thin details and the closing rim keep their silhouette.
export function paintedRelief(p, mesh, cell) {
  const { position, normal, uv } = mesh,
    { w, h, px } = p;
  const radius = Math.max(1, Math.round(cell * 0.77));
  const light = (x, y, fallback) => {
    if (x < 0 || x >= w || y < 0 || y >= h) return fallback;
    const k = 4 * (y * w + x);
    if (px[k + 3] < 100) return fallback;
    return (px[k] * 0.27 + px[k + 1] * 0.59 + px[k + 2] * 0.14) / 255;
  };
  for (let i = 0, k = 0; i < position.length; i += 3, k += 2) {
    const z = position[i + 2];
    if (z <= 0 || normal[i + 2] <= 0.05) continue;
    const x = Math.min(w - 1, Math.floor(uv[k])),
      y = Math.min(h - 1, Math.floor(uv[k + 1]));
    const c = light(x, y, -1);
    if (c < 0) continue;
    const l = light(x - radius, y, c),
      r = light(x + radius, y, c),
      up = light(x, y - radius, c),
      down = light(x, y + radius, c);
    const d = radius * 3,
      broad = (light(x - d, y, c) + light(x + d, y, c) + light(x, y - d, c) + light(x, y + d, c)) * 0.25;
    const raised = (c + (l + r + up + down) * 0.25) * 0.5 - broad;
    const influence = Math.min(1, z / (cell * 2)) * normal[i + 2];
    position[i + 2] += influence * cell * raised * 1.4;
    const nx = normal[i] + (l - r) * influence * 0.63,
      ny = normal[i + 1] + (down - up) * influence * 0.63;
    const scale = 1 / Math.hypot(nx, ny, normal[i + 2]);
    normal[i] = nx * scale;
    normal[i + 1] = ny * scale;
    normal[i + 2] *= scale;
  }
  return mesh;
}

// Smooth enlarged steps in a tiny character sheet while retaining ink lines,
// eyes and sharp changes of palette. No filtering between separate atlas views.
export function paintSkin(rgb, w, h, fine) {
  if (fine < 2) return rgb;
  const W = w * fine,
    H = h * fine,
    out = new Float32Array(rgb.length);
  const stride = W * 3,
    offsets = [-3, 3, -stride, stride],
    far = fine === 4 ? 2 : 1;
  out.set(rgb);
  for (let y = far; y < H - far; y++)
    for (let x = far; x < W - far; x++) {
      const i = (y * W + x) * 3;
      let red = 0,
        green = 0,
        blue = 0,
        n = 0;
      for (const step of offsets) {
        const j = i + step * far;
        const dr = rgb[j] - rgb[i],
          dg = rgb[j + 1] - rgb[i + 1],
          db = rgb[j + 2] - rgb[i + 2];
        const weight = 1 / (1 + (dr * dr + dg * dg + db * db) / 9100);
        red += dr * weight;
        green += dg * weight;
        blue += db * weight;
        n += weight;
      }
      const t = 1 / (1.33 + n);
      out[i] += red * t;
      out[i + 1] += green * t;
      out[i + 2] += blue * t;
    }
  // A small tent filter across the reconstructed view softens diagonals.
  // Leave the centre of a one-pixel eye intact at four samples per pixel.
  const tmp = new Float32Array(out.length);
  for (let i = 3; i < out.length - 3; i++) tmp[i] = (out[i - 3] + 2 * out[i] + out[i + 3]) * 0.25;
  for (let y = 1; y < H - 1; y++)
    for (let i = y * stride + 3; i < (y + 1) * stride - 3; i++) out[i] = (tmp[i - stride] + 2 * tmp[i] + tmp[i + stride]) * 0.25;
  // Restore local contrast around pen lines after interpolation. Clamp to
  // the source range so a bright edge cannot leave a white halo.
  if (fine === 4) {
    for (let y = 2; y < H - 2; y++)
      for (let i = y * stride + 6; i < (y + 1) * stride - 6; i++) {
        const a = tmp[i - 6],
          b = tmp[i + 6],
          c = tmp[i - stride * 2],
          d = tmp[i + stride * 2];
        const v = out[i] + 0.6 * (out[i] - (a + b + c + d) * 0.25);
        out[i] = Math.max(Math.min(tmp[i], a, b, c, d), Math.min(Math.max(tmp[i], a, b, c, d), v));
      }
  }
  return out;
}
