// Sheet-local artwork matters. Several ships use the ladder flag on
// ordinary decking and some climbing routes are single ropes.
export function ladderStyle(sheet, tile) {
  const k = tile & 255;
  if (sheet === 'do8' && (k === 118 || k === 126 || k === 134)) return 'vine';
  if (sheet === 'ウィンターベル (1)' && k === 201) return 'rope';
  if (sheet === 'VXTileE' && (k === 2 || k === 10)) return 'rope';
  if (sheet === '食肉園 (7)' && (k === 20 || k === 28 || k === 36)) return 'wood';
  if (sheet === 'Outside_B') {
    if (k === 228 || k === 236 || k === 244) return 'iron';
    if (k === 229 || k === 237 || k === 245) return 'rope';
  }
  if (sheet === 'InsideBhai2a2' && (k === 6 || k === 14)) return 'wood';
  if (sheet === 'FW_Horror_Tile-C' && (k === 5 || k === 13 || k === 21)) return 'rope';
  if (sheet === 'Inside_B' && (k === 6 || k === 14) ||
      sheet === 'Dungeon_B' && (k === 5 || k === 14 || k === 22)) return 'rope';
  return null;
}

export function ladderFoot(grid, x, y, tile) {
  const k = tile & 255;
  if (k === 22 && grid.tileset.tileset_names[5 + (tile >> 8)] === 'Dungeon_B')
    return y > 0 && grid.tile(x, y - 1, 2) === tile - 8 && grid.isLadder(x, y);
  if (grid.tileset.tileset_names[5 + (tile >> 8)] === 'do8' && grid.isLadder(x, y))
    return ladderStyle('do8', tile) === 'vine';
  return (k === 244 || k === 245) && grid.tileset.tileset_names[5 + (tile >> 8)] === 'Outside_B' &&
    y > 0 && grid.tile(x, y - 1, 2) === tile - 8 && grid.isLadder(x, y - 1) && grid.anyPassable(x, y);
}

// One floor span contains the original incline, two stiles and the rungs.
// Their ends sit at the same positions whichever direction the route climbs.
export function ladderFlight(buf, ground, rail, shade, x, z, size, start, end, rope) {
  const grade = (end - start) / size, len = Math.hypot(1, grade);
  const normal = [0, 1 / len, -grade / len];
  const point = (u, v, h) => [x + u * size, start + (end - start) * v + h * size, z + v * size];
  const top = (a, b, l, r, h) => [point(l, a, h), point(l, b, h), point(r, b, h), point(r, a, h)];
  buf.quad(top(0, 1, 0, 1, 0), ground, shade, normal);
  const sides = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]];
  const beam = (a, b, l, r, h) => {
    const base = top(a, b, l, r, -0.004), cap = top(a, b, l, r, h);
    buf.quad(cap, rail, [1, 0.85, 0.93, 1.08], normal);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      buf.quad([cap[i], base[i], base[j], cap[j]], rail, [0.8, 0.33, 0.33, 0.8], sides[i]);
    }
  };
  for (const u of [0.115, 0.885]) beam(0.001, 0.999, u - 0.038, u + 0.038, 0.086);
  for (const v of [0.161, 0.661]) {
    if (!rope) beam(v - 0.045, v + 0.045, 0.14, 0.86, 0.067);
    else {
      beam(v - 0.038, v + 0.038, 0.14, 0.86, 0.052);
      for (const u of [0.115, 0.885]) beam(v - 0.056, v + 0.056, u - 0.057, u + 0.057, 0.1);
    }
  }
}

// Heights are in metres. Centre each tread on the continuous walking
// incline. Half treads at the ends meet the landings at their exact height.
export function stairFlight(buf, uv, shade, x, z, size, start, end, across) {
  const steps = Math.min(10, Math.max(1, Math.round(Math.abs(end - start) / 0.17)));
  const rise = (end - start) / steps, down = rise < 0;
  const [u0, vt, u1, vb] = uv;
  const u = t => u0 + (u1 - u0) * t, v = t => vt + (vb - vt) * t;
  // Local coordinates run across the tread and along the flight.
  const point = (w, t, h) => across ? [x + t * size, h, z + (1 - w) * size] : [x + w * size, h, z + t * size];
  const texture = (a, b) => across ? [u(a), vt, u(b), vb] : [u0, v(a), u1, v(b)];
  const [l0, l1, r1, r0] = across ? [shade[1], shade[2], shade[3], shade[0]] : shade;
  const left = across ? [0, 0, 1] : [-1, 0, 0], right = left.map(n => -n);
  const sign = down ? 1 : -1, front = across ? [sign, 0, 0] : [0, 0, sign];
  const skirt = Math.abs(rise) * 0.5 + 0.012;
  for (let j = 0; j <= steps; j++) {
    const a = Math.max(0, (j - 0.5) / steps), b = Math.min(1, (j + 0.5) / steps);
    const h = start + j * rise;
    const l = l0 + (l1 - l0) * j / steps, r = r0 + (r1 - r0) * j / steps;
    const A = point(0, a, h), B = point(0, b, h), C = point(1, b, h), D = point(1, a, h);
    const light = down ? [0.87 * l, l, r, 0.87 * r] : [l, 0.87 * l, 0.87 * r, r];
    // Rotate the vertex order with the flight, keeping the map artwork fixed.
    buf.quad(across ? [D, A, B, C] : [A, B, C, D], texture(a, b),
      across ? [light[3], light[0], light[1], light[2]] : light);
    // Close each side independently. An adjacent stair tile can be destroyed.
    const ha = start + a * (end - start) - skirt, hb = start + b * (end - start) - skirt;
    buf.quad([A, point(0, a, ha), point(0, b, hb), B], texture(a, b), [l, l * 0.5, l * 0.5, l], left);
    buf.quad([C, point(1, b, hb), point(1, a, ha), D], texture(a, b), [r, r * 0.5, r * 0.5, r], right);
    if (j === steps) continue;
    const L = point(0, b, h + rise), R = point(1, b, h + rise);
    const tint = down ? [l * 0.72, l * 0.42, r * 0.42, r * 0.72] : [l * 0.42, l * 0.72, r * 0.72, r * 0.42];
    const band = 0.21 / steps;
    buf.quad(across ? [C, B, L, R] : [B, L, R, C], texture(b - band, b + band),
      across ? [tint[3], tint[0], tint[1], tint[2]] : tint, front);
  }
}
