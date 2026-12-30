// VX's forest has a crown on A4 row 0 and a matching trunk on row 1.
// The same indices on the dungeon and interior sheets are masonry.
export const forestKind = (sheet, side) => sheet === 'VXTileA4' && side === 90;
export const forestSeed = (x, y) => (Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663)) >>> 0;

// The bottom course of a bark chute sits at the landing. The courses
// above were opened into a drop and no longer form part of this block.
export function rootCourse(sheet, tile, above) {
  return sheet === 'do8' && tile === 1609 && above === 1601;
}

// A canopy can run for a hundred cells between two clearings. A running
// maximum spreads the highest cliff right through the woods in scan order.
// Keep the actual banks as anchors, then advance one ring at a time.
export function levelWoods(w, h, forest, floor, base, top, height) {
  const n = w * h, queue = new Int32Array(n), depth = new Int32Array(n);
  let tail = 0;
  for (let i = 0; i < n; i++) {
    if (!forest(i)) continue;
    depth[i] = -1;
    if (i >= w && floor(i - w) || i < n - w && floor(i + w) ||
        i % w && floor(i - 1) || i % w < w - 1 && floor(i + 1)) {
      depth[i] = 1;
      queue[tail++] = i;
    }
  }
  const anchors = tail;
  for (let head = 0; head < tail; head++) {
    const i = queue[head], d = depth[i], x = i % w;
    let sum = 0, low = 0, count = 0;
    for (const j of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
      if (j < 0 || j >= n || !depth[j]) continue;
      if (depth[j] === -1) {
        depth[j] = d + 1;
        queue[tail++] = j;
      } else if (depth[j] === d - 1) {
        sum += top[j] - height[j];
        low += base[j];
        count++;
      }
    }
    if (!count) continue;
    base[i] = low / count;
    top[i] = sum / count + height[i];
  }
  // Blend where two wavefronts meet inside a continuous grove. Never
  // lower a bank touching the path or bridge an opening in the woods.
  if (anchors === tail) return;
  const next = new Float32Array(tail);
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (let k = anchors; k < tail; k++) {
      const i = queue[k], x = i % w;
      let sum = top[i] * 2, n = 2;
      if (i >= w && depth[i - w]) { sum += top[i - w]; n++; }
      if (i + w < depth.length && depth[i + w]) { sum += top[i + w]; n++; }
      if (x && depth[i - 1]) { sum += top[i - 1]; n++; }
      if (x < w - 1 && depth[i + 1]) { sum += top[i + 1]; n++; }
      next[k] = sum / n;
      if (Math.abs(next[k] - top[i]) > 0.01) changed = true;
    }
    if (!changed) break;
    for (let k = anchors; k < tail; k++) {
      const i = queue[k];
      base[i] += next[k] - top[i];
      top[i] = next[k];
    }
  }
}

export function forestPalette(sample, color) {
  const leaves = (key, x, y, w, h, wash) => sample(3, key, x, y, w, h, wash) || color(67, 96, 37);
  return {
    bark: sample(3, 'elm-bark', 139, 109, 10, 38, 'rgba(67,33,16,0.28)') || color(86, 65, 40),
    shade: sample(3, 'elm-shade', 152, 109, 18, 36) || color(37, 42, 27),
    under: leaves('elm-under', 130, 43, 13, 31, 'rgba(15,28,14,0.68)'),
    leaf: leaves('elm-leaf', 130, 43, 13, 31, 'rgba(32,57,19,0.14)'),
    tip: leaves('elm-tip', 161, 33, 24, 11, 'rgba(43,52,16,0.17)'),
  };
}

// Local coordinates on an exposed face. The trunk flares at the roots
// and forks under a three-part crown. The backing seals the cell, even
// when the next tree is removed. No independent instances to orphan.
export function forestEdge(quad, corners, normal, palette, seed, hedge = false) {
  const [[x, top, z], [, bottom], , [right, , back]] = corners;
  const [nx, , nz] = normal, high = top - bottom;
  if (high < 0.52) return;
  const point = (u, y, d) => [x + (right - x) * u + nx * d, bottom + y, z + (back - z) * u + nz * d];
  const facet = (mat, a, b, c, d, light) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const i = uy * vz - uz * vy, j = uz * vx - ux * vz, k = ux * vy - uy * vx;
    const l = Math.hypot(i, j, k);
    if (l > 1e-6) quad(mat, [a, b, c, d], [light, light * 0.81, light * 0.81, light], [i / l, j / l, k / l]);
  };
  const band = (mat, lower, upper, light) => {
    for (let j = 1; j < lower.length; j++)
      facet(mat, upper[j - 1], lower[j - 1], lower[j], upper[j], light * (j === 1 ? 0.81 : j === 3 ? 0.72 : 1));
  };
  const sway = ((seed % 11) - 5) * 0.025;
  const crown = Math.min(high * (hedge ? 0.91 : 0.41), 1.52);
  if (!hedge && high > 1.3) {
    const ring = (x, y, w, d) => [point(x - w, y, -0.012), point(x - w * 0.48, y, d),
      point(x + w * 0.48, y, d * 0.91), point(x + w, y, -0.012)];
    const base = ring(0.5, 0, 0.472, 0.168), waist = ring(0.5 + sway, 0.413, 0.211, 0.137);
    const fork = ring(0.5 - sway, high - crown * 1.12, 0.152, 0.111);
    band(palette.bark, base, waist, 0.78);
    band(palette.bark, waist, fork, 0.98);
    for (const sign of [-1, 1])
      band(palette.bark, fork, ring(0.5 + 0.316 * sign, high - crown * 0.39, 0.078, 0.052), 0.75);
  }
  for (let j = 0; j < 3; j++) {
    const u = j / 3, v = (j + 1) / 3, a = u + 0.068, b = v - 0.069;
    const drop = crown * (0.66 + (seed + 5 * j) % 7 * 0.052);
    const reach = 0.196 + (seed + 3 * j) % 5 * 0.026;
    const foot = [point(u, high - drop * 0.65, 0), point(a, high - drop, 0.033),
      point(b, high - drop * 0.92, 0.045), point(v, high - drop * 0.72, 0)];
    const mid = [point(u, high - crown * 0.36, 0), point(a, high - drop * 0.46, reach),
      point(b, high - drop * 0.54, reach * 0.93), point(v, high - crown * 0.34, 0)];
    const lift = crown * ((seed + 11 * j) % 9 + 2) * 0.022;
    const crest = [point(u, high, 0), point(a, high + lift, 0.058), point(b, high + lift * 0.87, 0.064), point(v, high, 0)];
    facet(palette.under, foot[3], foot[2], foot[1], foot[0], 0.78);
    band(palette.under, foot, mid, 1.08);
    band((seed + j) % 3 ? palette.leaf : palette.tip, mid, crest, 1.02);
    facet(palette.tip, crest[0], crest[1], crest[2], crest[3], 1.07);
  }
}
