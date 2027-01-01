// Relief on exposed masonry only. The original picture supplies the UVs.
// All four edges return to the contact plane so any neighbour can break.
const teddy = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 4, 2, 3, 2, 4, 0],
  [0, 2, 6, 8, 6, 2, 0],
  [0, 1, 4, 6, 4, 1, 0],
  [0, 2, 1, 5, 1, 2, 0],
  [0, 1, 4, 2, 4, 1, 0],
  [0, 0, 0, 0, 0, 0, 0],
];
export const karst = [
  [0, 0, 0, 0, 0],
  [0, 5, 2, 4, 0],
  [0, 2, 7, 1, 0],
  [0, 1, 4, 5, 0],
  [0, 0, 0, 0, 0],
];
export const glacial = [
  [0, 0, 0, 0, 0],
  [0, 2, 1, 4, 0],
  [0, 6, 2, 5, 0],
  [0, 3, 1, 2, 0],
  [0, 0, 0, 0, 0],
];

// These are plan-view cuts through the cave ceiling. The black centre
// and transparent edges must never be wrapped around the tunnel walls.
// Leave the stone path (137), separate crystals and portals alone.
export function cavernFace(sheet, tile) {
  if (sheet !== 'ウィンターベル (8)') return null;
  const k = tile & 255;
  if (k !== 193 && k >= 184 && k <= 218 && (k & 7) <= (k < 208 ? 4 : 2)) return 'ice';
  if (k === 43 || k === 44 || k >= 89 && k <= 107 && (k & 7) >= 1 && (k & 7) <= 3) return 'basalt';
  return null;
}
const skulls = [
  [0, 0, 0, 0],
  [0, 5, 2, 0],
  [0, 2, 5, 0],
  [0, 0, 0, 0],
];

// Engaged columns have no separate walkable footprint. Continue the
// projecting ribs up the shaft, with a wider band at the painted joint.
const pilaster = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 0, 9, 11, 9, 0, 0],
  [0, 1, 11, 13, 11, 1, 0],
  [0, 1, 11, 13, 11, 1, 0],
  [0, 0, 9, 11, 9, 0, 0],
  [0, 0, 9, 11, 9, 0, 0],
  [0, 0, 0, 0, 0, 0, 0],
];
const courses = [0, 0.004, 0.22, 0.38, 0.42, 0.996, 1];

export function columnCourse(sheet, tile) {
  if (sheet === 'Dungeon_B') return (tile & 255) === 88;
  if (sheet === 'Dungeon_C') return [0, 8, 28, 32, 36, 62, 63, 70, 71].includes(tile & 255);
  return sheet === 'TileE_exterior' && [242, 243, 250, 251].includes(tile & 255);
}

// Transparent passage masks on a reused A5 sheet in slot C. Only the
// igloo draws its snow floor against the inside of the perimeter.
export function maskRole(mapId, sheet, tile) {
  if (sheet !== 'A5_おばけ改編①') return null;
  const t = tile & 255;
  if (t === 80 && [173, 174, 274].includes(mapId)) return 'parallax wall mask';
  if (t === 80 && mapId === 195) return 'white corridor mask';
  if (t === 8 && (mapId === 17 || mapId === 207)) return 'horizon mask';
  if (t === 8 && mapId === 341) return 'igloo wall';
  return null;
}

export function nightmareEye(sheet, tile, bed) {
  return sheet === '少女の悪夢' && (bed === 1545 || bed === 1561 || bed === 1569) &&
    [196, 197, 204, 205].includes(tile & 255);
}

// The artist splits a large iris across two tiles. Close the cut edge
// on each half so either tile can disappear independently and rewind.
export function lensCap(buf, uv, x, y, z, size, frame, light) {
  const [u0, v0, u1, v1] = uv, half = frame === 196 || frame === 204;
  const n = 8, rows = half ? 4 : 8;
  const center = half ? frame === 196 ? 1 : 0 : 0.5;
  const U = i => u0 + (u1 - u0) * i / n, V = j => v0 + (v1 - v0) * j / rows;
  const point = (i, j) => {
    const a = (i / n - 0.5) * 2, b = (j / rows - center) * (half ? 1.44 : 2);
    const bulge = Math.max(0, 1 - a * a - b * b);
    return [x + size * i / n, y + size * (half ? 0.194 : 0.128) * bulge, z + size * j / rows];
  };
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < rows; j++) {
      const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
      const dx = (a[1] + b[1] - c[1] - d[1]) * n / (2 * size);
      const dz = (a[1] + d[1] - b[1] - c[1]) * rows / (2 * size);
      const l = Math.hypot(dx, 1, dz), tint = light * (1 - 0.24 * dz / l);
      buf.quad([a, b, c, d], [U(i), V(j), U(i + 1), V(j + 1)], [tint, tint, tint, tint], [dx / l, 1 / l, dz / l]);
    }
    if (half) {
      const row = center * rows, a = point(i, row), b = point(i + 1, row);
      // Drop the shared edge just below the base at the ends, avoiding
      // a zero-area first or last triangle where the rim meets the cap.
      const cut = p => [p[0], y - 0.002, p[2]];
      const side = center ? [a, cut(a), cut(b), b] : [b, cut(b), cut(a), a];
      buf.quad(side, [U(i), V(row), U(i + 1), V(row)], [0.45, 0.31, 0.31, 0.45], [0, 0, center ? 1 : -1]);
    }
  }
}

export function snowRim(sheet, tile) {
  return sheet === 'ウィンターベル (10)' && [72, 73, 74, 80, 82].includes(tile & 255);
}

// Staggered courses meet at the original collision plane. Chamfer the
// joints inward, keeping the snow texture continuous across the seams.
export function iceBlocks(buf, corners, uv, top, bottom, normal) {
  const [x, y, z] = corners[0], [nx, , nz] = normal;
  const point = (i, j, d) => [x + i * (corners[3][0] - x) - nx * d,
    y + j * (corners[1][1] - y), z + i * (corners[3][2] - z) - nz * d];
  const U = i => uv[0] + i * (uv[2] - uv[0]), V = j => uv[1] + j * (uv[3] - uv[1]);
  for (const [a, b, l, r] of [[0, 0.5, 0, 1], [0.5, 1, 0, 0.5], [0.5, 1, 0.5, 1]]) {
    const rect = d => [[l + d, a + d], [l + d, b - d], [r - d, b - d], [r - d, a + d]];
    // The two short blocks below a long one share a T-junction. Keep
    // every perimeter on the same plane and recess only the mortar.
    const outer = rect(0).map(([i, j]) => point(i, j, 0));
    const seam = rect(0.011).map(([i, j]) => point(i, j, 0.022));
    const inner = rect(0.028).map(([i, j]) => point(i, j, 0));
    const tint = j => (top + (bottom - top) * j) * (l ? 0.93 : 1);
    const shade = [tint(a), tint(b), tint(b), tint(a)];
    const region = [U(l), V(a), U(r), V(b)];
    buf.quad(inner, region, shade, normal);
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      buf.quad([outer[k], outer[j], seam[j], seam[k]], region,
        [shade[k] * 0.68, shade[j] * 0.68, shade[j] * 0.51, shade[k] * 0.51], normal);
      buf.quad([seam[k], seam[j], inner[j], inner[k]], region,
        [shade[k] * 0.51, shade[j] * 0.51, shade[j], shade[k]], normal);
    }
  }
}

const bark = [
  [0, 0, 0, 0, 0, 0, 0],
  [0, 3, 1, 5, 2, 3, 0],
  [0, 6, 2, 4, 6, 2, 0],
  [0, 5, 1, 3, 7, 3, 0],
  [0, 1, 6, 1, 6, 2, 0],
  [0, 2, 5, 2, 1, 4, 0],
  [0, 0, 0, 0, 0, 0, 0],
];

export function reliefProfile(sheet, tile) {
  const t = tile & 255;
  if (sheet === 'do8' && (t === 113 || t === 121)) return bark;
  const cavern = cavernFace(sheet, tile);
  if (cavern) return cavern === 'ice' ? glacial : karst;
  if (columnCourse(sheet, tile)) return pilaster;
  if (sheet === 'Inside_C' && t === 113) return teddy;
  if (sheet === 'do5' && (t < 21 && t % 8 < 5 || t >= 24 && t < 37 && t % 8 < 5)) return skulls;
  if (sheet === 'ウィンターベル (8)' && (t < 37 && t % 8 < 5 || t === 193)) return karst;
  if (sheet === 'ウィンターベル (6)' && t >= 128 && t < 165 && t % 8 < 5) return karst;
  if (sheet === '雪国 (10)' && t >= 128 && t <= 163 && t % 8 < 4) return karst;
  return null;
}

// The snowy rim is a single cap, even where neighbouring terrain makes
// the wall taller than the painting. Keep the rock course below it.
export function snowCourse(sheet, tile, top) {
  const t = tile & 255;
  if (sheet !== '雪国 (10)' || t < 128 || t > 163 || t % 8 >= 4) return 0;
  return tile - t + (top ? 128 : Math.max(t - t % 8, 136)) + t % 8;
}

// Curved cliff edges are a plan view, not artwork for a vertical side.
// Use the centre rock on the sides. Preserve original arch and exit tiles.
export function cliffTexture(sheet, tile) {
  const t = tile & 255;
  if (sheet === 'ウィンターベル (8)' && (t === 193 || t < 37 && t % 8 < 5)) return tile - t + 25;
  if (sheet === 'ウィンターベル (6)' && t >= 128 && t < 165 && t % 8 < 5) return tile - t + 153;
  if (sheet === 'do5' && t <= 36 && t % 8 < 5) return tile - t + 25;
  return 0;
}

export function wallRelief(buf, corners, uv, top, bottom, normal, profile, flip) {
  const [x, y, z] = corners[0], [nx, , nz] = normal, [u, v, lastU, lastV] = uv;
  const n = profile.length - 1, height = y - corners[1][1];
  // The end caps of a column occupy a thin seam, keeping long shafts
  // straight while still closing each course after a cut.
  const row = j => profile === pilaster ? courses[j] : j / n;
  const dx = (corners[3][0] - x) / n, dz = (corners[3][2] - z) / n;
  const span = Math.hypot(dx, dz);
  const point = (i, j, depth) => [x + i * dx + depth * nx, y - height * row(j), z + i * dz + depth * nz];
  const depth = (i, j) => profile[j][flip ? n - i : i] * 0.019;
  const U = i => u + (lastU - u) * i / n, V = j => v + (lastV - v) * row(j);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const a = depth(i, j), b = depth(i, j + 1), c = depth(i + 1, j + 1), d = depth(i + 1, j);
    const dy = height * (row(j + 1) - row(j));
    const du = (d + c - a - b) / (2 * span), dv = (b + c - a - d) / (2 * dy);
    const length = Math.hypot(du, dv, 1);
    const face = [(nx - du * nz) / length, dv / length, (nz + du * nx) / length];
    const tint = 1 + 0.3 * Math.max(-1, Math.min(1, dv));
    const hi = (top + (bottom - top) * row(j)) * tint;
    const lo = (top + (bottom - top) * row(j + 1)) * tint;
    buf.quad([point(i, j, a), point(i, j + 1, b), point(i + 1, j + 1, c), point(i + 1, j, d)],
      [U(i), V(j), U(i + 1), V(j + 1)], [hi, lo, lo, hi], face);
  }
}
