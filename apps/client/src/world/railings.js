import { F } from './tiles.js';

// Edge furniture shares the map atlas, lighting and chunk batches. Only the
// finish is inferred from artwork. The grid owns passage and break strength.
const timber = { surface: 'wood', colours: [[111, 77, 47], [151, 113, 72], [79, 54, 40]] };
const iron = { surface: 'metal', colours: [[76, 76, 74], [116, 113, 101], [62, 54, 47]] };
export const timberTone = ([r, g, b]) => r > g * 1.1 && g > b * 1.1 && r - b > 20 && g > r * 0.53;
export const railFinish = (rgb, region) => region || timberTone(rgb) ? timber : iron;

export const frostStone = { surface: 'stone', colours: [[90, 100, 126], [153, 174, 202], [221, 235, 249]] };

// The snowy rock sheet uses directional passage on the lip of a drift.
// A full obstacle, region fence or walkable centre is a different object.
export function driftEdge(sheet, tile, flag) {
  const k = tile & 255;
  return sheet === 'ウィンターベル (6)' && k >= 128 && k <= 156 && k % 8 < 5 &&
    !(flag & F.STAR) && (flag & F.ALL) !== 0 && (flag & F.ALL) !== F.ALL;
}

// One independent strip per crossing. Identical end profiles meet even
// on a slope. Closed caps stay in the same damage range as the snow.
export function snowBank(emit, x, y, east, start, end, size, rock, snow, ice) {
  const point = (u, h, d) => [
    (x + (east ? 1 + d : u)) * size, start + (end - start) * u + h * size,
    (y + (east ? 1 - u : 1 + d)) * size,
  ];
  const face = (material, a, b, c, d) => {
    const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2];
    const i = c[0] - a[0], j = c[1] - a[1], k = c[2] - a[2];
    const nx = v * k - w * j, ny = w * i - u * k, nz = u * j - v * i;
    const length = Math.hypot(nx, ny, nz);
    const shade = 0.78 + (0.26 * ny + 0.08 * nz - 0.16 * nx) / length;
    emit(material, [a, b, c, d], [shade, shade, shade, shade], [nx / length, ny / length, nz / length]);
  };
  const section = (u, h, r) => {
    const side = sign => [point(u, -0.028, sign * r), point(u, h - 0.16, sign * (r - 0.034)),
      point(u, h - 0.119, sign * r), point(u, h - 0.064, sign * (r - 0.009)),
      point(u, h, sign * 0.057)];
    return [side(1), side(-1)];
  };
  const layers = [rock, ice, snow, snow];
  let a = section(0, 0.584, 0.154);
  for (let i = 1; i <= 4; i++) {
    const q = ((x * 17 + y * 13 + i * 11) % 7) / 7;
    const b = i === 4 ? section(1, 0.584, 0.154) : section(i / 4, 0.526 + q * 0.134, 0.146 + q * 0.036);
    for (const [j, mat] of layers.entries()) {
      face(mat, a[0][j + 1], a[0][j], b[0][j], b[0][j + 1]);
      face(mat, b[1][j + 1], b[1][j], a[1][j], a[1][j + 1]);
      if (i === 1) face(mat, a[1][j + 1], a[1][j], a[0][j], a[0][j + 1]);
      if (i === 4) face(mat, b[0][j + 1], b[0][j], b[1][j], b[1][j + 1]);
    }
    face(snow, a[1][4], a[0][4], b[0][4], b[1][4]);
    face(rock, a[0][0], a[1][0], b[1][0], b[0][0]);
    a = b;
  }
}

// A deterministic 32 px grain, top edge highlights, worn foot and fittings.
export function paintRail(ctx, x, y, finish, post) {
  const wood = finish === timber;
  const [r, g, b] = finish.colours[0];
  const stripe = (u, v, w, h, k) => {
    ctx.fillStyle = `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
    if (post) ctx.fillRect(x + v, y + u, h, w);
    else ctx.fillRect(x + u, y + v, w, h);
  };
  let seed = 937;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  // Divert the fibres around a knot. The bar stretches lengthwise, so a
  // much narrower knot in the atlas still looks round on the finished rail.
  for (let u = 0; u < 32; u++) for (let v = 0; v < 32; v++) {
    const dx = (u - (post ? 17 : 10)) * (post ? 3 : 5), dy = v - 17;
    const d = Math.hypot(dx, dy);
    const grain = v + 0.8 * Math.sin(u * 0.25 + v * 0.18) - dy * 0.9 * Math.exp(-d * d / 80);
    let shade = 1.04 + Math.sin(grain * 0.54) * 0.12 + Math.cos(grain * 2.2) * 0.09;
    if (wood) {
      if (d < 4.5) shade = 0.52 + d * 0.08;
      else if (d < 8) shade += Math.cos(d * 2.2) * 0.19;
      if (v === 23 && u > 20 || v === 7 && u < 5) shade *= 0.65;
    } else shade = 0.95 + Math.sin(v * 0.18) * 0.14;
    const bevel = v < 2 ? 1.33 : v >= 29 ? 0.65 : 1;
    stripe(u, v, 1, 1, (shade + (rand() - 0.5) * 0.17) * bevel);
  }
  if (post) {
    stripe(0, 0, 2, 32, 1.35);
    stripe(2, 0, 2, 32, 0.55);
    for (const u of [7, 22]) {
      stripe(u, 0, 4, 32, 0.44);
      stripe(u, 0, 1, 32, 1.45);
      stripe(u + 1, 13, 2, 6, 1.8);
    }
  }
}

// u follows the edge, v goes up, w is the outward normal. Each side owns
// its posts so a lone surviving span is supported at both ends.
export function railing(buf, x, y, east, start, end, T, postUV, barUV, bridge = false, leg = 0, corner = false) {
  const point = (u, v, w) => [
    (x + (east ? 1 + w : u)) * T, start + (end - start) * u + v * T, (y + (east ? 1 - u : 1 + w)) * T,
  ];
  const side = [0.88, 0.64, 0.64, 0.88], face = [1, 0.76, 0.76, 1];
  const box = (u0, u1, v0, v1, depth, post) => {
    const flip = ((x + y) % 2 === 1) !== (v0 > 0.3);
    const uv = post ? postUV : flip ? [barUV[2], barUV[1], barUV[0], barUV[3]] : barUV;
    const a = point(u0, v1, depth), b = point(u0, v0, depth), c = point(u1, v0, depth), d = point(u1, v1, depth);
    const e = point(u0, v1, -depth), f = point(u0, v0, -depth), g = point(u1, v0, -depth), h = point(u1, v1, -depth);
    buf.quad([a, b, c, d], uv, face, east ? [1, 0, 0] : [0, 0, 1]);
    buf.quad([h, g, f, e], uv, face, east ? [-1, 0, 0] : [0, 0, -1]);
    buf.quad([e, a, d, h], barUV, [1.15, 1.1, 1.1, 1.15], [0, 1, 0]);
    if (!post) buf.quad([b, f, g, c], uv, [0.56, 0.56, 0.56, 0.56], [0, -1, 0]);
    buf.quad([e, f, b, a], uv, side, east ? [0, 0, 1] : [-1, 0, 0]);
    buf.quad([d, c, g, h], uv, side, east ? [0, 0, -1] : [1, 0, 0]);
  };
  if (corner) {
    box(-0.063, 0.063, -0.19, 0.62, 0.063, false);
    box(-0.081, 0.081, 0.58, 0.66, 0.081, false);
    return;
  }
  if (bridge) box(0, 1, -0.18, 0.03, 0.11, false);
  if (leg) {
    box(0.422, 0.578, -leg, -0.17, 0.079, false);
    box(0.34, 0.66, -0.27, -0.165, 0.13, false);
    for (let j = 1; j <= leg; j++) box(0.399, 0.601, -j, -j + 0.052, 0.105, false);
  }
  box(0.055, 0.128, 0, 0.6, 0.05, true);
  box(0.872, 0.945, 0, 0.6, 0.05, true);
  box(0, 1, 0.13, 0.216, 0.03, false);
  box(0, 1, 0.411, 0.51, 0.03, false);
}
