// Autotile wall families, including the sides paired with roof tiles.
// Positive counts run horizontally, negative counts stand vertically.
// Keep warm brick, soil and plaster on the same sheets out of the wood pass.
const boards = new Map([
  ['VXTileA3', { 56: 4, 73: -3, 78: 2, 79: -4 }],
  ['VXTileA4', { 104: 4, 105: 3, 106: -4, 109: -3 }],
  ['Inside_A4', { 104: -4, 105: 2, 106: -3, 127: -3 }],
  ['Outside_A3', { 63: -4, 72: 2, 73: -3, 74: -2, 75: -4, 78: -4, 79: -4 }],
  ['ウィンターベル (4)', { 76: 2, 77: 3 }],
  ['クリミア', { 94: 4, 105: 3, 109: 3, 120: 4, 121: 4, 122: -4 }],
  ['Outside_A4', {}], ['Dungeon_A4', {}], ['InsideA4hai2', {}],
  ['雪国 (7)', {}], ['雪国 (8)', {}], ['ビリングズゲート２', {}],
]);

export function wallBoards(names, kind) {
  const sheet = boards.get(names[kind < 80 ? 2 : 3]);
  return sheet && (sheet[kind] || 0);
}

export function isGrille(sheet, tile) {
  if (sheet === 'クリミア (5)') return [200, 208, 216, 224, 232].includes(tile & 255);
  return sheet === 'InsideBhai2a2' && [201, 208, 209, 210, 216, 217, 218, 224, 225, 226].includes(tile & 255);
}

// Shallow raised trim. Local x runs along the face, y down it and depth
// out from the original wall. These quads share the wall's destruction owner.
export function wallTrim(quad, corners, normal, timber, { post, sill, cap, grille, lattice, crest }) {
  const [nx, , nz] = normal;
  const point = (x, y, d) => [
    corners[0][0] + (corners[3][0] - corners[0][0]) * x + nx * d,
    corners[0][1] + (corners[1][1] - corners[0][1]) * y,
    corners[0][2] + (corners[3][2] - corners[0][2]) * x + nz * d,
  ];
  const beam = (l, t, r, b, depth) => {
    // Leave a narrow joint so adjoining sections don't share coplanar
    // end caps. Each exposed end stays inside its own damage cell.
    l = Math.max(l, 0.003);
    r = Math.min(r, 0.997);
    const face = [point(l, t, depth), point(l, b, depth), point(r, b, depth), point(r, t, depth)];
    const back = [point(l, t, -0.025), point(l, b, -0.025), point(r, b, -0.025), point(r, t, -0.025)];
    quad(timber, face, [1, 0.64, 0.64, 1], normal);
    const sides = [[-nz, 0, nx], [0, -1, 0], [nz, 0, -nx], [0, 1, 0]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(timber, [face[i], back[i], back[j], face[j]], [0.68, 0.46, 0.46, 0.68], sides[i]);
    }
  };
  // Rusty grilles set into solid masonry. Keep the wall behind the bars
  // and close their exposed ends when the next section is destroyed.
  if (crest) {
    for (let i = 0; i < 5; i++) {
      const u = (i + 0.5) / 5;
      beam(u - 0.022, 0.013, u + 0.022, 0.38, 0.085);
    }
    beam(0, 0.113, 1, 0.16, 0.109);
    beam(0, 0.34, 1, 0.406, 0.11);
    return;
  }
  if (grille) {
    for (let k = 0; k < 6; k++) beam((k + 0.32) / 6, 0, (k + 0.68) / 6, 1, 0.108);
    for (const t of [0.008, 0.925]) beam(0, t, 1, t + 0.067, 0.145);
    return;
  }
  if (post) beam(0, 0, 0.1, 1, 0.073);
  if (sill) beam(0, 0.89, 1, 1, 0.082);
  if (cap) beam(0, 0, 1, 0.09, 0.082);
  if (lattice) {
    quad(lattice, [point(0.19, 0.15, 0.028), point(0.19, 0.84, 0.028),
      point(0.81, 0.84, 0.028), point(0.81, 0.15, 0.028)], [1, 0.76, 0.76, 1], normal);
    beam(0.12, 0.82, 0.88, 0.89, 0.14);
    beam(0.14, 0.12, 0.86, 0.17, 0.09);
  }
}

// Cut recessed V joints into the textured face. The highest point remains
// the original contact plane for cracks, stains and player collision.
// Each quad goes into the parent wall's existing batch and damage range.
export function plankFace(buf, corners, uv, top, bottom, normal, count, v0, v1, size) {
  const vertical = count < 0, n = Math.abs(count);
  const [u, vt, u1, vb] = uv, [nx, , nz] = normal;
  const start = vertical ? 0 : 1 - v1, end = vertical ? 1 : 1 - v0;
  const point = (x, y, depth) => [
    corners[0][0] + (corners[3][0] - corners[0][0]) * x - nx * depth,
    corners[0][1] + (corners[1][1] - corners[0][1]) * y,
    corners[0][2] + (corners[3][2] - corners[0][2]) * x - nz * depth,
  ];
  const strip = (a, b, da, db) => {
    if (a >= end || b <= start) return;
    const l = Math.max(a, start), r = Math.min(b, end);
    const slope = (db - da) / (b - a);
    const d0 = da + (l - a) * slope, d1 = da + (r - a) * slope;
    const lo = (l - start) / (end - start), hi = (r - start) / (end - start);
    const x0 = vertical ? lo : 0, x1 = vertical ? hi : 1;
    const y0 = vertical ? 0 : lo, y1 = vertical ? 1 : hi;
    const p = [point(x0, y0, d0), point(x0, y1, vertical ? d0 : d1),
      point(x1, y1, d1), point(x1, y0, vertical ? d1 : d0)];
    const t = slope / size, len = Math.hypot(1, t);
    const face = vertical ? [(nx + nz * t) / len, 0, (nz - nx * t) / len] : [nx / len, -t / len, nz / len];
    const m = top + (bottom - top) * y0, k = top + (bottom - top) * y1;
    const c0 = 1 - d0 * 14, c1 = 1 - d1 * 14;
    buf.quad(p, [u + (u1 - u) * x0, vt + (vb - vt) * y0, u + (u1 - u) * x1, vt + (vb - vt) * y1],
      [m * c0, k * (vertical ? c0 : c1), k * c1, m * (vertical ? c1 : c0)], face);
  };
  const bevel = 0.019, depth = 0.024;
  let last = 0;
  for (let i = 1; i < n; i++) {
    const seam = i / n;
    strip(last, seam - bevel, 0, 0);
    strip(seam - bevel, seam, 0, depth);
    strip(seam, seam + bevel, depth, 0);
    last = seam + bevel;
  }
  strip(last, 1, 0, 0);
}
