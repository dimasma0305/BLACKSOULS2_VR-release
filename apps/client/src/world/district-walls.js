import { wallTrim } from './timber-walls.js';
import { karst } from './wall-relief.js';

// Only for solid masses. Staircases, the walking deck, the college
// gate, the bell passage and the furniture on these sheets are separate.
const hull = new Set([
  4, 5, 11, 12, 13, 18, 19, 20, 21, 26, 27, 28, 33, 34, 35, 40, 41, 42, 48, 49, 50, 56, 57, 64, 65,
  129, 137, 138, 145, 146, 147, 148, 153, 154, 155, 156, 157, 163, 164, 165, 172, 173, 174,
  181, 182, 189, 190, 191, 198, 199, 206, 207,
]);
const bulkhead = new Set([
  72, 73, 74, 75, 76, 80, 81, 82, 83, 84, 88, 92, 96, 97, 98, 99, 100,
  104, 105, 106, 107, 108, 112, 120, 211, 212, 213, 214, 215, 219, 220, 221, 222, 223,
  231, 235, 236, 237, 238, 239, 240, 241, 243, 244, 245, 246, 247, 248, 249,
]);
// Curved ribs and cabins are split across several sheets. Skip the
// guns, dining settings, passage overlays and ladder artwork.
const shipWalls = new Map([
  ['PirateShipInsideC_set', new Set([0, 8, 16, 17, 18, 24, 25, 32, 33, 40, 41,
    48, 49, 50, 51, 52, 57, 58, 59, 60, 68, 84, 88, 89, 90, 91, 92, 96, 97, 98, 99, 100,
    108, 116, 118, 119, 124, 128, 135, 136, 137, 142, 143, 144, 151, 152, 159, 160, 166, 167,
    168, 200, 208, 216, 224, 228, 236, 244])],
  ['PirateShipInsideD_set', new Set([44, 45, 52, 53, 56, 57, 58, 61, 64, 65, 66, 69, 72, 73,
    80, 88, 96, 97, 104, 105, 108, 113, 114, 115, 116, 117, 118, 124, 125, 126, 160, 161, 162,
    164, 167, 168, 169, 177, 178, 179, 185, 186, 187, 216, 217, 222, 223, 224, 225, 230, 231,
    232, 233, 238, 239, 240, 241, 246, 247, 248, 249, 254, 255])],
  ['PirateShipInsideAlt', new Set([0, 1, 9, 10, 13, 20, 21, 28, 29, 32, 34, 35, 36, 40, 41, 42])],
  ['PirateShipInsideE', new Set([...hull, 25, 29, 36, 37, 43, 44, 45, 51, 52, 58,
    66, 72, 73, 74, 80, 81, 88, 89, 96, 97, 104, 105, 112, 113, 130, 139, 140, 162, 166, 170, 171, 180, 183, 197, 214,
    215, 222, 223, 230, 231, 238, 239, 246, 247])],
]);
export function districtCourse(sheet, tile) {
  const k = tile & 255;
  if (shipWalls.get(sheet)?.has(k)) return sheet === 'PirateShipInsideC_set' ? 'bulkhead' : 'hull';
  if (sheet === 'do2' && (k >= 24 && k <= 26 || k === 59 || k === 67)) return 'autumn';
  if (sheet === 'オックス・ウォード (2)' && k >= 24 && k <= 60) {
    if ((k & 7) <= 2 && k <= 42) return 'college';
    if ((k & 7) === 3 || (k & 7) === 4) return 'pier';
  }
  if (sheet === '地中海Tile_C' && (k === 20 || k === 21 || k >= 48 && k <= 53 ||
      k >= 176 && k <= 183 && k !== 178 || k >= 227 && k <= 229)) return 'plaster';
  if (sheet === '地中海Tile_D' && (k >= 16 && k <= 20 || k >= 40 && k <= 44)) return 'plasterReturn';
  if (sheet === 'PirateShipInsideB_set') {
    if (k === 210 || k === 218 || k === 227) return 'bulkhead';
    if (hull.has(k)) return 'hull';
    if (bulkhead.has(k)) return 'bulkhead';
  }
  return null;
}

export function plasterFrame(k, end) {
  return end ? k <= 44 && (k & 7) <= 4 :
    k <= 21 && ((k & 7) === 4 || (k & 7) === 5) || k >= 32 && k <= 53 && (k & 7) <= 5 ||
    k >= 160 && k <= 183 || k >= 187 && k <= 189 ||
    k >= 195 && k <= 197 || k >= 209 && k <= 213 || k >= 217 && k <= 221 || k >= 227 && k <= 229;
}

// Offsets from the upper edge of the painted coping, in source pixels.
// The arched recesses and vines stay on the front of the plaster.
const curves = [
  [18, 13, 12, 13, 18], [18, 23, 24, 23, 18], [18, 13, 12, 13, 18],
  [18, 12, 9, 6, 4], [4, 3, 2, 3, 4], [4, 6, 9, 12, 18],
  [18, 11, 6, 4, 3], [3, 4, 7, 11, 18],
];
const ends = {
  8: [30, 30, 30, 26, 24], 9: [24, 23, 21, 20, 15], 10: [15, 10, 9, 10, 15],
  11: [15, 8, 3, 1, 0], 12: [0, 0, 0, 0, 0], 24: [18, 25, 29, 30, 30],
  33: [0, 1, 4, 8, 15], 34: [15, 10, 9, 10, 15], 35: [15, 20, 22, 23, 24], 36: [24, 27, 30, 30, 30],
};
function coping(quad, cr, material, k, end) {
  const path = end ? ends[k] : k === 4 || k === 5 || k >= 32 && k <= 37 ? [18, 18, 18, 18, 18] :
    curves[k >= 211 && k <= 213 ? k - 208 : k >= 187 && k <= 189 ? k - 187 : k - 160];
  if (!path) return;
  const [[x, y, z], [ , bottom], [right]] = cr;
  const point = (i, h, d) => [x + (right - x) * i / 4, y - (y - bottom) * (path[i] + h) / 32, z + d];
  for (let i = 0; i < 4; i++) {
    const j = i + 1;
    const a = point(i, 0, 0.077), b = point(i, 2, 0.077), c = point(j, 2, 0.077), d = point(j, 0, 0.077);
    quad(material, [a, b, c, d], [1, 0.81, 0.81, 1], [0, 0, 1]);
    const m = (a[1] - d[1]) / (d[0] - a[0]), s = 1 / Math.hypot(1, m);
    quad(material, [point(i, 0, 0), a, d, point(j, 0, 0)], [0.84, 1, 1, 0.84], [m * s, s, 0]);
    quad(material, [b, point(i, 2, 0), point(j, 2, 0), c], [0.65, 0.5, 0.5, 0.65], [-m * s, -s, 0]);
    if (!i) quad(material, [a, point(i, 0, 0), point(i, 2, 0), b], [0.77, 0.6, 0.6, 0.77], [-1, 0, 0]);
    if (j === 4) quad(material, [d, c, point(j, 2, 0), point(j, 0, 0)], [0.77, 0.77, 0.6, 0.6], [1, 0, 0]);
  }
}

// Cache the palette per map. Keep the draw calls in the caller's
// damage range, including the hidden sides exposed by a later cut.
export function districtMaterials(sample, color, plasterArt) {
  const cache = new Map();
  return (kind, layer) => {
    if (cache.has(kind)) return cache.get(kind);
    if (kind === 'autumn') {
      const trim = sample(layer, 'autumn-leaves', 32, 4, 62, 52) || color(156, 121, 51);
      const base = sample(layer, 'autumn-rock', 17, 99, 58, 52) || color(103, 76, 42);
      const palette = { base, trim, boards: 0, rockProfile: karst, face: () => base,
        detail(quad, cr, n, r, last, along) {
          if (r !== last) return;
          // A shallow lip of leaf litter. The rock below uses one
          // continuous image across all the facets of the course.
          const [[x, y, z], , , [right, , back]] = cr;
          const at = (u, drop, out) => [x + u * (right - x) + n[0] * out, y - drop, z + u * (back - z) + n[2] * out];
          const edge = j => at(j / 4, 0.091 + ((along * 4 + j) * 7 % 11) * 0.012, j === 0 || j === 4 ? 0 : 0.145);
          for (let i = 0; i < 4; i++) {
            const a = at(i / 4, 0, 0), b = at((i + 1) / 4, 0, 0);
            const u = edge(i), v = edge(i + 1);
            quad(trim, [a, u, v, b], [1, 0.81, 0.81, 1], [n[0] * 0.8, 0.6, n[2] * 0.8]);
            quad(base, [u, at(i / 4, 0.29, 0), at((i + 1) / 4, 0.29, 0), v],
              [0.76, 0.55, 0.55, 0.76], [n[0] * 0.8, -0.6, n[2] * 0.8]);
          }
        } };
      cache.set(kind, palette);
      return palette;
    }
    const pier = kind === 'pier', ship = kind === 'hull' || kind === 'bulkhead' || kind === 'darkHull';
    const end = kind === 'plasterReturn', white = end || kind === 'plaster';
    const trim = kind === 'darkHull' ? color(111, 74, 31)
      : ship ? sample(layer, 'gunwale', 26, 312, 46, 14) || color(103, 65, 27)
      : white ? color(240, 242, 231) : sample(layer, 'college-cap', 96, 64, 64, 10) || color(163, 153, 145);
    const base = (kind === 'darkHull' ? sample(layer, 'dark-strakes', 34, 348, 28, 44)
      : ship ? sample(layer, 'strakes', 26, 409, 59, 38)
      : end ? sample(layer, 'plaster-return', 30, 159, 62, 30)
      : white ? sample(layer, 'plaster', 12, 31, 68, 61)
      : pier ? sample(layer, 'pier', 112, 101, 32, 44)
      : sample(layer, 'college-bond', 0, 74, 96, 46)) || trim;
    const palette = {
      trim, base, boards: ship ? 4 : 0,
      face(tile) {
        const k = tile & 255;
        if (white && tile && (tile >> 8) + 5 === layer && plasterFrame(k, end))
          return plasterArt(layer, k, end) || base;
        return base;
      },
      detail(quad, cr, normal, r, last, along, tile) {
        if (white) {
          if (r === last && tile && (tile >> 8) + 5 === layer) coping(quad, cr, trim, tile & 255, end);
          if (r === 0) wallTrim(quad, cr, normal, trim, { sill: true });
        } else if (ship) {
          wallTrim(quad, cr, normal, trim, { cap: r === last, sill: r === 0 || r === 2, post: along % 3 === 0 });
        } else {
          if (!pier && r === last) wallTrim(quad, cr, normal, color(49, 43, 48), { crest: true });
          wallTrim(quad, cr, normal, trim, { cap: pier && r === last, sill: r === 0 || r === last || r === 2, post: pier });
        }
      },
    };
    cache.set(kind, palette);
    return palette;
  };
}
