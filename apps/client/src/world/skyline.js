// Distant silhouettes for the living sky only. Paint once at area load.
// R is ridge density, G is a sunlit rock face, B is lamplight, A is cover.
// All layers wrap horizontally. Row zero is the horizon.
import * as THREE from 'three';

const W = 4096, H = 192, wrap = x => x & (W - 1);

// Displace midpoints round a closed circle, with sharper breaks higher up.
function range(rand, base, amplitude, span, decay) {
  const line = new Float32Array(W);
  for (let i = 0; i < W; i += span) line[i] = base + rand() * amplitude;
  for (let s = span >> 1; s; s >>= 1) {
    amplitude *= decay;
    for (let x = s; x < W; x += 2 * s) {
      line[x] = (line[x - s] + line[wrap(x + s)]) * 0.5 + (rand() - 0.5) * amplitude;
    }
  }
  return line;
}

export function skyline({ name, mapId = 0, tall }) {
  if (!tall) return null;
  let seed = (mapId + 113) >>> 0;
  for (const c of name || '') seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const data = new Uint8Array(W * H * 4);
  const coast = name === 'coast', snow = name === 'snow', town = name === 'town';
  const span = (x, lo, hi, shade, light = 0, lamp = 0) => {
    const end = Math.min(H - 1, Math.round(hi));
    let p = (wrap(x) + W * Math.max(0, Math.round(lo))) * 4;
    for (let y = Math.max(0, Math.round(lo)); y < end; y++, p += W * 4) {
      data[p] = shade; data[p + 1] = light; data[p + 2] = lamp; data[p + 3] = 255;
    }
  };
  const peaks = range(rand, 55, 85, 256, 0.63);
  const hills = range(rand, 36, 48, 128, 0.58);
  const wood = range(rand, 17, 32, 128, 0.51);
  const rock = range(rand, 0, 1, 32, 0.55);
  for (let x = 0; x < W; x++) {
    const top = Math.min(H - 1, Math.round(peaks[x]));
    span(x, 0, top, 109);
    // Diagonal folds disappear into the mist at the foot of each ridge.
    for (let y = Math.max(0, Math.round(hills[x])); y < top; y++) {
      const u = wrap(x + Math.round((top - y) * 0.62));
      const slope = (peaks[u] - peaks[wrap(u - 14)]) / 22 + rock[u] * 0.35;
      const p = (x + W * y) * 4;
      const cap = snow && y > Math.max(88, top - 6 - 18 * slope - rock[u] * 9);
      data[p] = cap ? 48 : Math.max(35, 109 - (top - y) * 0.8);
      data[p + 1] = cap ? 150 : 29 * Math.max(0, Math.min(1, slope)) * Math.max(0, 1 - (top - y) / 56);
    }
    span(x, 0, hills[x], 148);
  }

  // A broken viaduct with cut-through arches. Leave the distant range
  // visible through the openings, even when it straddles the panorama seam.
  function arcade(left, y, count) {
    for (let i = 0; i < count * 25; i++) {
      const u = i % 25 - 12;
      const opening = Math.abs(u) < 10 ? y - 15 + Math.sqrt(100 - u * u) : 0;
      span(left + i, opening, y + (i % 6 < 3 ? 1 : 0), 166);
    }
  }
  function tower(cx, base, width, height, spire) {
    const roof = base + height;
    for (let x = -width; x <= width; x++) {
      const shade = x < 0 ? 196 : 181;
      span(cx + x, base - 4, roof, shade);
      span(cx + x, roof - 4, roof + 1, 205);
      if (spire) span(cx + x, roof, roof + spire * (1 - Math.abs(x) / width) ** 1.6, 194);
      else if ((x + width) % 5 < 3) span(cx + x, roof, roof + 4, 192);
    }
    for (let x = -width + 3; x <= width - 2; x += 4) {
      for (let y = roof - 13; y > base; y -= 13) {
        if (rand() < 0.45) span(cx + x, y, y + 5, 145, 0, 240);
      }
    }
    if (spire) span(cx, roof + spire - 2, roof + spire + 7, 191);
  }
  // One high keep and smaller roof clusters. Coastlines stay open.
  if (!coast) {
    const groups = town ? 8 : name === 'cemetery' ? 5 : 4;
    const first = Math.floor(rand() * W);
    for (let i = 0; i < groups; i++) {
      const cx = wrap(first + Math.floor(i * W / groups + rand() * 160));
      const level = Math.max(65, Math.round(hills[cx]));
      if (i === 0 || town) arcade(cx + 37, level - 3, i === 0 ? 6 : 3);
      for (let x = -76; x <= 76; x++) {
        span(cx + x, 0, level - Math.max(0, Math.abs(x) - 40) * 1.5 + rand() * 4, 185);
      }
      for (let j = 0; j < 10; j++) {
        const offset = Math.floor(rand() * 86) - 43;
        tower(cx + offset, level - 4, 3 + Math.floor(rand() * 6), 9 + rand() * 14, rand() * 19);
      }
      tower(cx, level, 12, i ? 25 : 44, i ? 20 : 42);
      tower(cx - 19, level, 6, 30, 29);
      tower(cx + 24, level, 8, 27, i ? 0 : 40);
      if (!i) tower(cx + 37 + 25 * 6, 0, 9, level + 9, 0);
    }
  }
  for (let x = 0; x < W; x++) {
    const ground = wood[x];
    span(x, 0, ground, 212);
    if (coast || rand() > 0.32) continue;
    const h = 6 + rand() * (name === 'cemetery' ? 32 : 20);
    const width = Math.ceil(h * (name === 'cemetery' ? 0.09 : 0.19));
    for (let j = -width; j <= width; j++) {
      span(x + j, ground - 4, ground + h * (1 - Math.abs(j) / width) - rand() * 4, 213 + rand() * 21);
    }
  }
  const texture = new THREE.DataTexture(data, W, H);
  texture.wrapS = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
