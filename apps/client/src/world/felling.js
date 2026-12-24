// A tall thing cut or blown from its foot: how it goes over, and what it comes to lie on (combat/breakables.js). Numbers
// alone: a = how far it leans (0 upright, a quarter turn flat).
export const FALL = { push: 0.55, pull: 3.4, flat: Math.PI / 2 - 0.06, samples: 5 };

// log: { x, y, z (its foot), dx, dz (the way it goes), long, thick, a, w (how fast), down }; top(x, z): the height of what
// is there - floor, or a wall's or a thing's top. Returns true at the moment it comes to rest
export function lean(log, dt, top) {
  if (log.down) return false;
  log.w += FALL.pull * Math.max(0.12, Math.sin(log.a)) * dt / Math.sqrt(Math.max(1, log.long / 2));
  const to = Math.min(FALL.flat, log.a + log.w * dt), step = 0.05;
  for (let a = log.a; a < to;) {
    a = Math.min(to, a + step);
    if (rests(log, a, top)) { log.down = true; return true; }
    log.a = a;
  }
  if (log.a >= FALL.flat) { log.down = true; return true; }
  return false;
}
function rests(log, a, top) {
  for (let i = 1; i <= FALL.samples; i++) {
    const s = log.long * i / FALL.samples, x = log.x + log.dx * Math.sin(a) * s, z = log.z + log.dz * Math.sin(a) * s;
    if (log.y + Math.cos(a) * s < top(x, z) + 0.02 && a > 0.12) return true;
  }
  return false;
}
// a drawing half as fine (each two by two pixels one), for a thing that is seen moving
export function coarse(px, w, h) {
  const W = w >> 1, H = h >> 1, out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const k = ((y * 2 + j) * w + x * 2 + i) * 4; if (px[k + 3] > 100) { r += px[k]; g += px[k + 1]; b += px[k + 2]; n++; } }
    if (n >= 2) out.set([r / n, g / n, b / n, 255], (y * W + x) * 4);
  }
  return { px: out, w: W, h: H };
}
