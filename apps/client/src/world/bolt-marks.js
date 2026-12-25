// The figure lightning burns into the ground: branches that fork and thin out from where it struck, as they are found on
// turf and sand after a storm. Grown at random - a few of them, each turned another way whenever it is used - and drawn once
// into a small sheet: how deep the furrow is, how scorched the ground beside it, how far along the branch.
import * as THREE from 'three';

export const BOLT = { size: 512, kinds: 4, arms: [6, 9], step: 0.034, wide: 0.0085 };

// the branches in a circle of radius 1: [{ x0, z0, x1, z1, w, t }] (w: how wide, t: 0 at the middle, 1 at the tip)
export function boltTree(rand) {
  const out = [], grow = (x, z, way, long, w, t, deep) => {
    // (it strays, but always outward again)
    let drift = 0;
    for (let gone = 0; gone < long;) {
      const s = BOLT.step * (0.5 + rand()), k = gone / long, away = Math.atan2(z, x), off = Math.atan2(Math.sin(away - way), Math.cos(away - way));
      drift = drift * 0.6 + (rand() - 0.5) * 1.15;
      way += drift * 0.55 + (Math.hypot(x, z) > 0.1 ? off * 0.16 : 0);
      const nx = x + Math.cos(way) * s, nz = z + Math.sin(way) * s, now = w * (1 - 0.85 * k ** 1.3), r = Math.hypot(nx, nz);
      if (r > 0.97) return;
      out.push({ x0: x, z0: z, x1: nx, z1: nz, w: Math.max(0.0016, now), t: Math.min(1, t + (1 - t) * k) });
      x = nx; z = nz; gone += s;
      if (deep < 4 && r > 0.07 && rand() < 0.2 - 0.02 * deep) grow(x, z, way + (rand() < 0.5 ? -1 : 1) * (0.4 + 0.75 * rand()), (long - gone) * (0.3 + 0.55 * rand()), now * (0.5 + 0.25 * rand()), t + (1 - t) * k, deep + 1);
    }
  };
  const n = BOLT.arms[0] + Math.floor(rand() * (BOLT.arms[1] - BOLT.arms[0] + 1));
  for (let i = 0; i < n; i++) { const a = (i + (rand() - 0.5) * 0.7) / n * Math.PI * 2; grow(Math.cos(a) * 0.01, Math.sin(a) * 0.01, a, 0.45 + 0.55 * rand(), BOLT.wide * (0.7 + 0.5 * rand()), 0, 0); }
  return out;
}

const made = [], begun = [];
// (in parts: one takes too long to be drawn within a frame)
function* draw(seed) {
  let q = seed * 7919 + 17;
  const rand = () => ((q = (q * 48271) % 2147483647) / 2147483647), S = BOLT.size, data = new Uint8Array(S * S * 4).fill(255);
  for (let i = 0; i < data.length; i += 4) data[i] = data[i + 1] = data[i + 2] = 0;
  if (typeof document !== 'undefined') {
    const tree = boltTree(rand), at = v => (v * 0.5 + 0.5) * S, cv = document.createElement('canvas');
    cv.width = cv.height = S;
    const g = cv.getContext('2d', { willReadFrequently: true });
    const pass = (into, lines) => {
      g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.lineCap = 'round'; g.globalCompositeOperation = 'lighten';
      for (const s of tree) for (const [w, more, v] of lines(s)) { const c = Math.round(255 * v); g.strokeStyle = `rgb(${c},${c},${c})`; g.lineWidth = Math.max(0.7, s.w * S * w + more); g.beginPath(); g.moveTo(at(s.x0), at(s.z0)); g.lineTo(at(s.x1), at(s.z1)); g.stroke(); }
      const px = g.getImageData(0, 0, S, S).data;
      for (let i = 0; i < px.length; i += 4) data[i + into] = px[i];
    };
    yield;
    pass(0, s => [[1, 0, Math.min(1, 0.45 + s.w * 60)], [0.5, 0, 1]]);
    yield;
    // (soft: many strokes, the widest the faintest)
    pass(1, s => [1, 2, 3, 4, 5, 6].map(i => [1 + (7 - i) * 0.55, (7 - i) * 1.5, i / 6 * (1 - 0.5 * s.t)]));
    yield;
    pass(2, s => [[4, 5, 1 - s.t * 0.9]]);
  }
  const map = new THREE.DataTexture(data, S, S);
  map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true;
  return { map, data };
}
// one part more of those not drawn yet; whether any is left (made ready while nothing happens - combat/great-spells.js)
export function readyBolt() {
  const n = Array.from({ length: BOLT.kinds }, (_, i) => i).find(i => !made[i]);
  if (n === undefined) return false;
  const { value, done } = (begun[n] ||= draw(n + 1)).next();
  if (done) { made[n] = value; begun[n] = null; }
  return true;
}
function whole(n) {
  const pen = begun[n] || draw(n + 1);
  for (;;) { const { value, done } = pen.next(); if (done) { begun[n] = null; return value; } }
}
// which one a scar has: { map, data, cos, sin } - kept for good, there are only a few
export function boltOf(seed) {
  const n = Math.floor(Math.abs(seed) * 13) % BOLT.kinds, a = seed * 2.7;
  return { ...(made[n] ||= whole(n)), cos: Math.cos(a), sin: Math.sin(a) };
}
// how scorched it is at a spot of it (x, z: 1 at its end), 0-1
export function scorchAt(b, x, z) {
  const S = BOLT.size, u = Math.floor((x * b.cos - z * b.sin) * 0.5 * S + S / 2), v = Math.floor((x * b.sin + z * b.cos) * 0.5 * S + S / 2);
  return u < 0 || v < 0 || u >= S || v >= S ? 0 : b.data[(v * S + u) * 4 + 1] / 255;
}
