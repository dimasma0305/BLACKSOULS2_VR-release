import { F } from './tiles.js';

// A row in a city sheet is eight tiles wide. The gables above these
// facades are painted in perspective. The roof takes their place in 3D.
// [bottom left, width, drawing height, wall rows below the eave]
const drawings = {
  City_TileB: [[56, 3, 8, 4], [40, 3, 6, 2], [43, 5, 6, 3], [99, 5, 7, 3], [248, 8, 7, 5]],
  City_TileC: [[66, 6, 9, 5], [122, 6, 7, 3], [192, 3, 9, 5], [197, 3, 6, 4],
    [248, 8, 5, 3]],
  City_TileD: [[72, 8, 10, 6], [120, 4, 6, 2], [124, 4, 6, 3], [200, 5, 10, 6], [205, 3, 10, 6],
    [189, 3, 8, 5]],
  City_TileE: [[219, 5, 6, 4]],
};

export function cityMaterials(names) {
  const shingles = names.indexOf('City_TileC', 5), stone = names.indexOf('City_TileE', 5);
  if (shingles < 5) {
    const sheet = names.indexOf('City_TileD', 5);
    if (sheet < 5) return null;
    const offset = (sheet - 5) * 256;
    return { sheet, roof: offset + 26, side: offset + 166, ochre: true };
  }
  const offset = (shingles - 5) * 256;
  // The two interior maps omit the castle sheet. Use the stone between
  // the windows from the house sheet there.
  return { sheet: shingles, roof: offset + 12, side: stone >= 5 ? (stone - 5) * 256 + 156 : offset + 68 };
}

export function cityTile(names, tile) {
  return tile > 0 && tile < 1024 && Object.hasOwn(drawings, names[5 + (tile >> 8)]);
}

// The river houses use a water bed beneath the ground floor. Require
// an actual vertical course, never a lone flag or a star over the quay.
export function riverHouse(grid, x, y, tile) {
  if (!tile || tile >= 1024 || grid.tileset.tileset_names[5 + (tile >> 8)] !== 'City_TileC' ||
      (tile & 255) < 136 || [139, 147].includes(tile & 255) || grid.flag(tile) & F.STAR) return false;
  return (tile & 255) >= 144 && grid.tile(x, y - 1, 2) === tile - 8 ||
    (tile & 255) < 248 && grid.tile(x, y + 1, 2) === tile + 8;
}

// Stone courses against a building or across a moat continue the
// curtain walls. Walkable stretches already belong to bridgeSides.
export function cityFort(names, tile) {
  if (tile <= 0 || tile >= 1024) return 0;
  const sheet = 5 + (tile >> 8), t = tile & 255;
  if (names[sheet] === 'City_TileD' && names.includes('City_TileE') &&
      (t === 224 || t === 227 || t === 233 || t === 234 || t === 241 || t === 242)) return sheet;
  if (names[sheet] !== 'City_TileE') return 0;
  return (t >= 144 && t <= 175 || t >= 185 && (t % 8 === 1 || t % 8 === 2)) ? sheet : 0;
}

export const MERLON_HEIGHT = 0.34;

// One closed merlon for each exposed edge, inset far enough for the
// perpendicular block at a corner. Its crown meets the original solid top.
export function merlon(quad, corners, normal, size, stone, cap) {
  const [nx, , nz] = normal;
  const point = (u, v, h) => [
    corners[0][0] + u * (corners[3][0] - corners[0][0]) - nx * v * size,
    corners[0][1] + h * size,
    corners[0][2] + u * (corners[3][2] - corners[0][2]) - nz * v * size,
  ];
  const light = [1, 0.8, 0.8, 1], dark = [0.76, 0.56, 0.56, 0.76];
  const level = h => [point(0.22, -0.012, h), point(0.78, -0.012, h), point(0.78, 0.21, h), point(0.22, 0.21, h)];
  const [a, b, c, d] = level(MERLON_HEIGHT), [e, f, g, j] = level(-0.01);
  quad(stone, [a, e, f, b], light, normal);
  quad(stone, [c, g, j, d], dark, [-nx, 0, -nz]);
  quad(stone, [d, j, e, a], dark, [-nz, 0, nx]);
  quad(stone, [b, f, g, c], dark, [nz, 0, -nx]);
  quad(cap, [a, b, c, d], light, [0, 1, 0]);
  quad(cap, [j, g, f, e], dark, [0, -1, 0]);
}

function gable(panels, group, wallRows, tile, mixed = false, landmark = null) {
  const radius = group.length / 2;
  const run = { cells: group.flatMap(c => c.rows), city: true, wallRows, mixed, landmark };
  for (const [column, { rows }] of group.entries()) {
    const middle = radius - column;
    const pitch = landmark === 'chapel' ? 1.92 : Math.min(0.91, 2.6 / radius);
    const rise = t => 0.1 + (radius - Math.abs(t - middle)) * pitch;
    for (const i of rows) panels.set(i, { run, along: false, middle, rise, tile,
      front: group[column].front, faces: group[column].faces });
  }
}

// Match whole elevations before counter flags can turn a smithy into
// tables or an underlying hedge can swallow a church. Each course is
// [first tile, ...] from the top down. Faces are sampled bottom up.
const landmarks = [
  // The foundation of this inn wraps to the other half of the sheet.
  // Its clipped left hand stair can also appear beside just half a shop.
  ['City_TileC', 'inn', 6, [74, 82, 90, 98, 106, 114, 122, 130], [130, 122, 114, 106]],
  ['City_TileC', 'inn', 8, [[null, 89, 90, 91, 92, 93, 94, 95], 96, 104, 112, 120, [null, 129, 130, 131, 132, 133, 134, 135]],
    [[120, 129, 130, 131, 132, 133, 134, 135], [112, 121, 122, 123, 124, 125, 126, 127],
      [104, 113, 114, 115, 116, 117, 118, 119], [96, 105, 106, 107, 108, 109, 110, 111]]],
  ['City_TileC', 'inn', 4, [80, 88, 96, 104, 112, 120, 128],
    [[120, 129, 130, 131], [112, 121, 122, 123], [104, 113, 114, 115], [96, 105, 106, 107]]],
  ['City_TileC', 'tenement', 4, [[221, 222, 223, 220], [229, 230, 231, 228],
    232, 240, [252, 249, 250, 255]], [[252, 249, 250, 255], 240, 232]],
  ['City_TileC', 'tenement', 4, [220, 228, 232, 240, 248], [248, 240, 232]],
  ['City_TileC', 'tenement', 3, [[192, 194, 195], [200, 202, 203], [208, 210, 211],
    [216, 218, 219], [224, 226, 227]], [[224, 226, 227], [216, 218, 219], [208, 210, 211], [200, 202, 203]]],
  ['City_TileC', 'dormer', 3, [136, 144, 141, 149, 157, 181, 189], [189, 181, 157]],
  ['City_TileD', 'cooperage', 4, [84, 92, 100, 108, 116, [null, 125, 126, 127]],
    [[116, 125, 126, 127], [108, 117, 118, 119]]],
  ['City_TileD', 'guildhall', 8, [0, 8, 16, 24, 32, 40, [68, 69, 70, 71, 68, 69, 70, 71],
    [76, 77, 78, 79, 76, 77, 78, 79]], [[76, 77, 78, 79, 76, 77, 78, 79], [68, 69, 70, 71, 68, 69, 70, 71], 40, 32]],
  ['City_TileC', 'dormer', 3, [136, 144, 152, 160, 168, 165, 173], [173, 165, 168]],
  ['City_TileC', 'dormer', 3, [136, 144, 141, 149, 157, 165, 173], [173, 165, 157]],
  ['City_TileC', 'dormer', 3, [136, 144, 152, 160, 168, 176, 184, 192], [192, 184, 176, 168, 160]],
  ['City_TileC', 'dormer', 3, [136, 144, 152, 160, 168, 176, 184], [184, 176, 168, 160]],
  ['City_TileE', 'chapel', 3, [43, 51, 59, 67, 75, 83, 91], [91, 83, 75, 67, 59, 51, 43]],
  ['City_TileE', 'balcony', 5, [179, 187, [211, 212, 213, 214, 199], [219, 220, 221, 222, 207]],
    [155, [219, 220, 221, 222, 207], [211, 212, 213, 214, 199]]],
  ['City_TileB', 'smithy', 8, [128, 136, 144, 152, 160, 168, 176, 184, [null, 193, 194, 195, 196, 197, 198, 199]],
    [[184, 193, 194, 195, 196, 197, 198, 199], [176, 185, 186, 187, 188, 189, 190, 191],
      [168, 169, 170, 179, 180, 181, 182, 183], [160, 161, 162, 173, 172, 165, 174, 173]]],
  ['City_TileD', 'watchhouse', 3, [133, 141, 149, 157, 165, 173, 181, 189], [189, 181, 173, 165, 157]],
  ['City_TileD', 'watchhouse', 2, [[133, 135], [141, 143], [149, 151], [157, 159], [165, 167], [173, 175]],
    [[173, 175], [165, 167], [157, 159]]],
  // These narrow versions omit the opening entirely. Leave the
  // three-column through arch to the market's walkable townArch.
  ['City_TileD', 'gatePier', 2, [[197, 199], [205, 207], [213, 215], [221, 223]],
    [[221, 223], [213, 215]]],
  ['City_TileD', 'gatePier', 1, [197, 205, 213, 221], [221, 213]],
];

export function cityLandmarks(grid, panels, materials, eligible) {
  const tips = new Set();
  if (!materials) return tips;
  const { w, h, tileset: { tileset_names: names } } = grid;
  for (const [name, kind, width, courses, art] of landmarks) {
    const layer = names.indexOf(name, 5);
    if (layer < 5) continue;
    const base = (layer - 5) * 256;
    const cell = (row, col) => Array.isArray(row) ? row[col] : row + col;
    for (let y = 0; y <= h - courses.length; y++) next: for (let x = 0; x < w; x++) {
      // Only the outer half of the smithy is visible on the west edge.
      const start = kind === 'smithy' && !x && grid.tile(0, y, 2) === base + 131 ? 3 : 0;
      const first = cell(courses[0], start) === null ? start + 1 : start;
      if (x + width - start > w || grid.tile(x + first - start, y, 2) !== base + cell(courses[0], first)) continue;
      if (kind === 'watchhouse' && width === 2 && grid.tile(x, y + 6, 2) === base + 181) continue;
      if (kind === 'gatePier' && width === 1 && x !== w - 1) continue;
      const group = [], cap = [];
      for (let col = start; col < width; col++) {
        const a = x + col - start, rows = [];
        for (let j = 0; j < courses.length; j++) {
          const b = y + j, i = a + b * w, t = cell(courses[j], col);
          if (grid.tile(a, b, 2) !== (t === null ? 0 : base + t) || panels.has(i)) continue next;
          if (t === null) continue;
          const overhang = grid.flag(base + t) & F.STAR;
          if (overhang && (kind === 'chapel' || kind === 'cooperage' || kind === 'dormer' && j > 1)) continue next;
          if (overhang || kind === 'inn' && t === 128 && grid.anyPassable(a, b) ||
              kind === 'guildhall' && j < 3 && grid.anyPassable(a, b)) cap.push(i);
          else if (grid.anyPassable(a, b) || !eligible(i)) continue next;
          else rows.push(i);
        }
        // The last column of the balcony is a painted overhang.
        if (!rows.length && kind === 'balcony' && col === width - 1) continue;
        if (!rows.length) continue next;
        group.push({ rows, front: rows.at(-1), faces: art.map(row => base + cell(row, col)) });
      }
      for (const i of cap) tips.add(i);
      gable(panels, group, art.length, materials.roof, false, kind);
    }
  }
  truncatedTowers(grid, panels, materials, eligible, tips);
  return tips;
}

// A cropped watchhouse can have just one blocked course. Fit it before
// small islands of masonry are classified as independent picture props.
function truncatedTowers(grid, panels, materials, eligible, tips) {
  const { w, h } = grid, sheet = grid.tileset.tileset_names.indexOf('City_TileD', 5);
  if (sheet < 5) return;
  const base = (sheet - 5) * 256;
  const at = (x, y) => grid.tile(x, y, 2) - base;
  for (let y = 0; y < h - 1; y++) next: for (let x = 0; x < w; x++) {
    if (at(x, y) !== 133 || !(grid.flag(base + 133) & F.STAR)) continue;
    const height = y === h - 3 && at(x, y + 2) === 149 ? 3 : 2;
    const bridge = y + height < h && [209, 210].includes(at(x, y + 2));
    if (!bridge && y + height !== h) continue;
    const full = x + 2 < w && at(x + 1, y) === 134;
    const offsets = full ? [0, 1, 2] : x + 1 < w && at(x + 1, y) === 135 ? [0, 2] : [0];
    if (offsets.length === 1 && (x + 1 >= w || at(x + 1, y + 1) !== 157)) continue;
    const group = [], stars = [];
    for (const [c, offset] of offsets.entries()) {
      const a = x + c, rows = [];
      if (bridge && ![209, 210].includes(at(a, y + 2))) continue next;
      for (let j = 0; j < height; j++) {
        const i = a + (y + j) * w, k = 133 + offset + j * 8;
        if (at(a, y + j) !== k || panels.has(i) || tips.has(i)) continue next;
        // Against the void both rows have real masonry. Only collapse
        // the top strip into the ridge when drawn over a street.
        if (!j && !bridge && grid.flag(base + k) & F.STAR) { stars.push(i); continue; }
        if (!eligible(i) || grid.anyPassable(a, y + j)) continue next;
        rows.push(i);
      }
      group.push({ rows, front: rows.at(-1), faces: [] });
    }
    for (const i of stars) tips.add(i);
    gable(panels, group, 3, materials.roof, false, 'watchhouse');
  }
}

// These ridge tiles carry VX's counter bit even high above street level.
// A complete paired course is structural. A lone tile can still be a table.
export function shopRoof(grid, x, y) {
  const t = grid.tile(x, y, 2);
  if ((t & 255) < 200 || (t & 255) > 207 || grid.tileset.tileset_names[5 + (t >> 8)] !== 'City_TileB') return false;
  const pair = (a, roof) => (roof & ~7) === (t & ~7) && grid.tile(a, y + 1, 2) === roof + 8 &&
    !grid.anyPassable(a, y) && !grid.anyPassable(a, y + 1);
  return pair(x, t) && (pair(x - 1, grid.tile(x - 1, y, 2)) || pair(x + 1, grid.tile(x + 1, y, 2)));
}

// All trim is emitted into the same wall range as the picture behind it.
// Limit the relief to one course so a vertical cut can remove one side
// of a doorway without leaving a suspended frame on the missing side.
export function cityRelief(quad, cr, panel, row, stone, wood, metal) {
  const frame = panel.faces[row] & 255;
  const x = cr[0][0], y = cr[1][1], z = cr[0][2], w = cr[3][0] - x, h = cr[0][1] - y;
  const ledge = (l, b, r, t, d, tex) => {
    const back = [[l, t], [l, b], [r, b], [r, t]].map(([u, v]) => [x + w * u, y + v * h, z]);
    const front = back.map(([a, c]) => [a, c, z + d]);
    quad(tex, front, [1, 0.73, 0.73, 1], [0, 0, 1]);
    const normal = [[-1, 0, 0], [0, -1, 0], [1, 0, 0], [0, 1, 0]];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(tex, [front[i], back[i], back[j], front[j]], [0.89, 0.51, 0.51, 0.89], normal[i]);
    }
  };
  switch (panel.run.landmark) {
    case 'gatePier':
      for (const u of [0.03, 0.84]) ledge(u, 0, u + 0.13, 1, 0.12, stone);
      if (row) ledge(0, 0.88, 1, 1, 0.19, wood);
      else ledge(0, 0, 1, 0.14, 0.19, stone);
      break;
    case 'watchhouse':
      if (frame >= 157 && frame <= 159) ledge(0, 0.03, 1, 0.16, 0.18, wood);
      if (frame === 166) ledge(0.16, 0.045, 0.84, 0.15, 0.22, stone);
      if (frame === 181 || frame === 189) ledge(0.012, 0, 0.14, 1, 0.17, stone);
      if (frame === 183 || frame === 191) ledge(0.86, 0, 0.988, 1, 0.17, stone);
      if (frame === 190) for (const h of [0.2, 0.71]) ledge(0.057, h, 0.943, h + 0.065, 0.06, metal);
      break;
    case 'inn':
      if (frame >= 129 && frame <= 135) {
        for (const u of [0.025, 0.895]) ledge(u, 0, u + 0.08, 1, 0.13, stone);
        ledge(0, 0.87, 1, 1, 0.17, wood);
      }
      if (frame >= 121 && frame <= 127) {
        ledge(0, 0.02, 1, 0.14, 0.33, wood);
        for (const u of [0.04, 0.35, 0.66, 0.9]) ledge(u, 0.12, u + 0.06, 0.57, 0.3, wood);
        ledge(0, 0.53, 1, 0.61, 0.33, wood);
      }
      if ([120, 112, 104].includes(frame)) for (let j = 0; j < 4; j++) {
        const d = 0.42 - (120 - frame) / 64 - j * 0.03;
        ledge(0.04, j / 4, 0.96, (j + 1) / 4, d, wood);
      }
      break;
    case 'tenement':
      if (row === 2) {
        ledge(0, 0.018, 1, 0.115, 0.175, wood);
        for (const u of [0.08, 0.84]) {
          ledge(u, 0, u + 0.08, 0.08, 0.205, wood);
          ledge(u, 0.028, u + 0.08, 0.055, 0.212, metal);
        }
      }
      if (row === 0) ledge(0, 0, 1, 0.077, 0.1, stone);
      break;
    case 'aisle':
      if (frame % 8 === 0 || frame % 8 === 1 || frame % 8 === 7) {
        const l = frame % 8 === 7 || frame >= 128 ? 0.79 : 0.018;
        ledge(l, 0, l + 0.19, 1, 0.26, stone);
        ledge(l - 0.018, 0.042, l + 0.208, 0.162, 0.31, stone);
      }
      if (!row) ledge(0, 0, 1, 0.129, 0.211, stone);
      break;
    case 'chapel':
      if (panel.middle !== 0.5) {
        const u = panel.middle > 0.5 ? 0.046 : 0.747;
        ledge(u, 0, u + 0.207, 1, 0.24, stone);
        if (!(row % 2)) ledge(u - 0.039, 0.03, u + 0.246, 0.165, 0.31, stone);
      } else {
        if (row === 4 || row === 6) ledge(0.025, 0.065, 0.975, 0.145, 0.157, stone);
        if (row === 0) for (const u of [0.03, 0.716]) for (const v of [0.25, 0.78])
          ledge(u, v, u + 0.254, v + 0.039, 0.045, metal);
      }
      break;
    case 'balcony':
      if (row === 1) {
        ledge(0, 0.242, 1, 0.342, 0.39, wood);
        ledge(0, 0.829, 1, 0.902, 0.34, wood);
        for (const u of [0.032, 0.902]) ledge(u, 0.344, u + 0.066, 0.824, 0.326, wood);
      }
      break;
    case 'cooperage':
      if (frame === 118 || frame === 119) {
        ledge(0, 0.685, 1, 0.803, 0.4, wood);
        ledge(0, 0.611, 1, 0.691, 0.32, metal);
      }
      if (frame === 125) {
        ledge(0, 0, 1, 0.17, 0.31, stone);
        ledge(0, 0.17, 1, 0.31, 0.17, stone);
      }
      break;
    case 'smithy':
      if (frame === 185 || frame === 186) {
        ledge(0, 0, 1, 0.235, 0.34, stone);
        ledge(0, 0.232, 1, 0.298, 0.38, metal);
      }
      if (frame === 190 || frame === 191) {
        for (let i = 0; i < 5; i++) ledge(0.02 + i / 5, 0.054, 0.066 + i / 5, 0.58, 0.184, wood);
        ledge(0, 0.58, 1, 0.65, 0.22, wood);
      }
      if (frame === 195 || frame === 196 || frame === 189) {
        for (let i = 0; i < 5; i++) {
          const v = (i + (frame === 196 ? 5 : 0)) / 10;
          ledge(i / 5, 0, (i + 1) / 5, v + 0.074, 0.32, stone);
          ledge(i / 5, v + 0.074, (i + 1) / 5, v + 0.1, 0.36, wood);
        }
      }
      break;
  }
}

// Brothel Street alternates C's plaster and D's shop fronts under a
// common ridge. The upper storeys even repeat the two-row street door.
// Match the bands, including clipped houses facing away from the map.
function terraceBand(names, tile) {
  const t = tile & 255;
  switch (names[5 + (tile >> 8)]) {
    case 'City_TileB':
      if (t >= 200) return t < 216 ? 1 : 2;
      if (t >= 128) return t < 152 ? 1 : 2;
      if (t >= 106 && t % 8 >= 2 && t % 8 < 6) return t < 122 ? 1 : 2;
      return 0;
    case 'City_TileC':
      if (t >= 192) return t >= 220 && t < 232 && t % 8 >= 4 ? 1 : 2;
      if (t === 100) return 1;
      return t % 8 >= 2 && t < 72 ? (t < 32 ? 1 : 2) : 0;
    case 'City_TileD':
      if (t >= 133 && t <= 191 && t % 8 >= 5) return t < 157 ? 1 : 2;
      if (t >= 80 && t <= 123 && t % 8 <= 3) return t < 104 ? 1 : 2;
      return t < 80 ? (t < 32 ? 1 : 2) : 0;
    default: return 0;
  }
}

export function terraceFace(names, tile, row, side) {
  if (terraceBand(names, tile) !== 2) return side;
  const t = tile & 255;
  if (row >= 2 && names[5 + (tile >> 8)] === 'City_TileD' && t >= 64 && t < 80 && t % 8 < 4) return tile + 4;
  return tile;
}

function terraces(grid, panels, materials, eligible) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  const columns = new Map();
  for (let x = 0; x < w; x++) {
    let rows = [], last = -2, roof = 0;
    for (let y = 0; y <= h; y++) {
      const i = x + y * w;
      const t = y < h ? grid.tile(x, y, 2) : 0;
      const band = t && !panels.has(i) && eligible(i) && !grid.anyPassable(x, y) && terraceBand(names, t);
      if (!band && rows.length) {
        if (roof && (rows.length >= 4 || rows.length === 3 && y > last + 1)) {
          const end = rows.at(-1), walls = y - 1 - last;
          const foot = grid.tile(x, y - 1, 2);
          // Clipped shops stop at the upstairs windows. Keep the same
          // column's beams and stall below, without adding a second door.
          const shop = walls === 1 && names[5 + (foot >> 8)] === 'City_TileB' &&
            (foot & 248) === 216 && roof === foot - 8 && grid.tile(x, y - 3, 2) === foot - 16;
          columns.set(end, { rows, walls, sheet: roof >> 8, start: (roof & 255) % 8,
            front: end, faces: shop ? [foot + 32, foot + 24, foot] : undefined });
        }
        rows = [];
        last = -2;
        roof = 0;
      }
      if (!band) continue;
      if (band === 1) {
        if (rows.length && last === y - 1 && (grid.tile(x, y - 1, 2) >> 8) === (t >> 8)) roof = t;
        last = y;
      }
      rows.push(i);
    }
  }
  for (const [end, col] of columns) {
    const group = [col];
    for (let dx = 1; dx < 8 && end % w + dx < w; dx++) {
      const next = columns.get(end + dx);
      if (!next || next.sheet !== col.sheet || next.start < group.at(-1).start) break;
      group.push(next);
      columns.delete(end + dx);
    }
    if (group.length < 2 && (end % w !== w - 1 || col.rows.length < 5)) continue;
    const height = Math.min(6, Math.max(3, ...group.map(c => c.walls)));
    gable(panels, group, height, materials.roof, true);
  }
}

// A clipped elevation can have a complete lower storey and no ridge,
// or just the ridge where a neighbouring house covers the front. Ranges
// describe columns of one drawing, never a whole sheet. The final two
// entries are the first wall row and the upstairs row used for repeated
// doors. Exclude shop signs, lamps, arch passages and painted side wings.
const elevations = {
  City_TileB: [
    [0, 2, 0, 7, 4], [3, 7, 0, 5, 3], [3, 7, 6, 12, 8],
    [0, 7, 25, 31, 27],
  ],
  City_TileC: [
    [2, 7, 0, 8, 4], [2, 7, 9, 15, 13],
    [0, 2, 17, 24, 20], [5, 7, 17, 24, 19],
    [0, 3, 25, 28, 25], [4, 7, 27, 31, 29],
  ],
  City_TileD: [
    [0, 7, 0, 9, 4, 4], [0, 3, 10, 15, 13],
    [4, 7, 10, 15, 13], [0, 4, 16, 25, 20], [5, 7, 16, 23, 19],
  ],
};

// Borrow only the matching upstairs windows when a roof or adjacent
// house has cropped a storefront. Never invent a door or a sign.
function finishStorey(sheet, foot, faces) {
  const k = foot & 255, offset = foot - k, col = k & 7;
  if (sheet === 'City_TileD' && (k >= 72 && k <= 79 || k >= 56 && k <= 63)) {
    if (faces.length === 2) faces.push(offset + 40 + col, offset + 32 + col);
  } else if (sheet === 'City_TileC' && k >= 224 && k <= 227) {
    for (let i = faces.length; i < 5; i++) faces.push(foot - i * 8);
  } else if (sheet === 'City_TileC' && k >= 26 && k <= 31 && !faces.length) {
    faces.push(foot + 40, foot + 32, foot + 24, foot + 16, foot + 8);
  } else if (sheet === 'City_TileC' && k >= 66 && k <= 71 && faces.length === 2) {
    faces.push(foot - 16, foot - 24, foot - 32);
  }
}

function clippedHouses(grid, panels, materials, eligible, overhangs) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  const profile = t => {
    if (!t || t >= 1024) return;
    const col = t & 7, row = (t & 255) >> 3;
    return elevations[names[5 + (t >> 8)]]?.find(([l, r, top, end]) =>
      col >= l && col <= r && row >= top && row <= end);
  };
  const tileAt = i => grid.tile(i % w, Math.floor(i / w), 2);
  const columns = new Map();
  // Work back from the lowest surviving row. Do not absorb a second
  // roof sitting behind this one, even on a shared party wall.
  for (let x = 0; x < w; x++) for (let y = h - 1; y >= 1; y--) {
    const front = x + y * w;
    if (panels.has(front) || !eligible(front) || grid.anyPassable(x, y)) continue;
    const foot = tileAt(front), pattern = profile(foot);
    if (!pattern || grid.flag(foot) & F.STAR) continue;
    const rows = [], faces = [], col = foot & 7;
    let last = Infinity, paired = false;
    for (let b = y; b >= 0 && rows.length < 10; b--) {
      const i = x + b * w, t = tileAt(i), row = (t & 255) >> 3;
      const dormer = pattern === elevations.City_TileC[0] && row <= 3;
      if (((t & 7) !== col && !dormer) || profile(t) !== pattern || panels.has(i) || !eligible(i) ||
          grid.anyPassable(x, b) || grid.flag(t) & F.STAR) break;
      // The shopfront sheets reuse the same two rows for multiple
      // storeys. Keep the actual door only at street level.
      if (row > last && !(row === last + 1 && last >= pattern[4])) break;
      if (row === last - 1) paired = true;
      if (row >= pattern[4] && faces.length < 5) {
        const upstairs = pattern[5] && faces.length >= 2 && row >= 8;
        faces.push(upstairs ? (t & ~255) + (pattern[5] + row % 2) * 8 + col : t);
      }
      rows.push(i);
      last = row;
    }
    if (rows.length < 2 || !paired) continue;
    columns.set(front, { rows, faces, front, col, pattern });
    y -= rows.length - 1;
  }
  for (const [key, first] of columns) {
    const group = [first];
    for (let j = 1; j < 8 && key % w + j < w; j++) {
      const other = columns.get(key + j);
      if (!other || other.pattern !== first.pattern ||
          other.col < group.at(-1).col && first.pattern !== elevations.City_TileC[0]) break;
      group.push(other);
      columns.delete(key + j);
    }
    if (group.length < 2 || group.every(c => !c.faces.length && c.rows.length < 3)) continue;
    // A reworked river frontage repeats the dormer across six columns
    // and has a three-column return behind a walkable strip. The return
    // touches this facade, but neither the strip nor its far bank does.
    if (first.pattern === elevations.City_TileC[0] && group.length === 6 && key % w >= 3 && key >= 3 * w) {
      const b = (names.indexOf('City_TileB', 5) - 5) * 256;
      const e = (names.indexOf('City_TileE', 5) - 5) * 256;
      const c = tileAt(key) & ~255;
      if (b >= 0 && e >= 0 && group.every(({ front }, j) =>
        tileAt(front - w) === c + 18 + j && tileAt(front - 2 * w) === c + 10 + j) &&
        [0, 1, 2].every(j => {
          const k = key - 3 + j;
          return tileAt(k) === c + [26, 27, 29][j] && eligible(k) && !panels.has(k) &&
            !grid.anyPassable(k % w, Math.floor(k / w)) && tileAt(k - 2 * w) === b + 136 &&
            tileAt(k - w) === e + 187 + j && grid.flag(e + 187 + j) & F.STAR;
        })) {
        for (let k = key - 1; k >= key - 3; k--) {
          group.unshift({ rows: [k], faces: [], front: k });
          overhangs.add(k - w);
        }
        for (const { front } of group) {
          const k = front - 3 * w, cap = tileAt(k);
          if ((cap === e + 179 || cap === e + 180) && grid.flag(cap) & F.STAR) overhangs.add(k);
        }
      }
    }
    for (const c of group) {
      const foot = tileAt(c.front);
      finishStorey(names[5 + (foot >> 8)], foot, c.faces);
    }
    const height = Math.max(3, ...group.map(c => c.faces.length));
    gable(panels, group, height, materials.roof, false, 'tenement');
  }
  // Fold the exact continuation of a fitted gable into its ridge.
  // This must not hide the next sign or a star above an unbuilt house.
  for (const [i, panel] of panels) {
    if (!panel.run.city || i < w || panels.has(i - w)) continue;
    const bottom = tileAt(i), family = profile(bottom);
    if (!family) continue;
    for (let k = i - w, expected = bottom - 8; k >= 0 && !panels.has(k); k -= w, expected -= 8) {
      const t = tileAt(k);
      if (t !== expected || profile(t) !== family || !(grid.flag(t) & F.STAR) ||
          ((t & 255) >> 3) >= family[4]) break;
      overhangs.add(k);
    }
  }
  const sheet = names.indexOf('City_TileC', 5);
  if (sheet < 5) return;
  const base = (sheet - 5) * 256;
  cityReturns(grid, panels, materials, eligible, overhangs, base);
  // Narrow skirts are painted down the street beside a house. Project
  // them from the adjacent wall, keeping each piece in its roof batch.
  for (let y = 0; y + 3 < h; y++) for (let x = 0; x < w; x++) {
    const i = x + y * w, t = tileAt(i);
    const north = !y && t === base + 171;
    const side = t === base + 148 ? -1 : t === base + 155 || north ? 1 : 0;
    if (!side || x - side < 0 || x - side >= w) continue;
    const clipped = side < 0 && tileAt(i + 2 * w) === base + 220;
    const rows = north || clipped ? [i, i + w] : [i, i + w, i + 2 * w, i + 3 * w];
    if (!rows.every((k, j) => tileAt(k) === t + j * 8 && grid.flag(t + j * 8) & F.STAR &&
        !panels.has(k) && panels.get(k - side)?.run.city)) continue;
    for (const k of rows) {
      overhangs.add(k);
      const p = panels.get(k - side);
      if (side < 0) p.westEave = true;
      else p.eastEave = true;
    }
  }
}

// An intersecting roof can leave just one column of a drawing visible.
// Work from fitted houses out. Never turn a loose window, walkable eave,
// or an occupied arch into an extra building.
function returnTools(grid, panels, materials, eligible, tips, base) {
  const { w } = grid;
  const frame = i => grid.tile(i % w, Math.floor(i / w), 2) - base;
  const free = i => !panels.has(i) && !tips.has(i) && eligible(i) &&
    !grid.anyPassable(i % w, Math.floor(i / w)) && !(grid.flag(base + frame(i)) & F.STAR);
  const roof = i => panels.get(i)?.run.city && panels.get(i);
  const beside = i => (i % w && roof(i - 1)) || (i % w + 1 < w && roof(i + 1));
  const art = frames => frames.map(k => base + k);
  const add = (p, i, changes) => {
    p.run.cells.push(i);
    panels.set(i, { ...p, ...changes });
  };
  const fit = (rows, faces) => {
    const front = rows.at(-1);
    const side = rows.findLast(r => beside(r));
    if (side == null && !roof(front + w) && !roof(rows[0] - w)) return false;
    const owner = side == null ? null : beside(side);
    if (owner) {
      const right = side % w && roof(side - 1) === owner;
      const height = owner.rise(right ? 1 : 0);
      const rise = u => 0.065 + (height - 0.065) * (right ? 1 - u : u);
      const face = art(faces);
      for (const r of rows) add(owner, r, { middle: right ? 0 : 1, rise, front, faces: face });
    } else gable(panels, [{ rows, front, faces: art(faces) }], 3, materials.roof, false, 'tenement');
    return true;
  };
  return { frame, free, roof, beside, art, add, fit };
}

function cityReturns(grid, panels, materials, eligible, tips, base) {
  const { w, h } = grid;
  const { frame, free, roof, beside, art, add, fit } = returnTools(grid, panels, materials, eligible, tips, base);
  // Rear courses continue the same roof plane.
  for (let i = w * h - 1; i >= 0; i--) {
    const k = frame(i);
    if (k < 0 || k >= 256 || !free(i)) continue;
    const p = roof(i + w);
    if (!p) continue;
    const below = frame(i + w);
    if ((k >= 220 && k <= 223 && below === k + 8 && (frame(i + 2 * w) === k || roof(i + 2 * w))) ||
        (k >= 228 && k <= 231 && below === k - 8) ||
        (k === 81 || k === 82 || k === 87 || k === 75) && below === k + 8 ||
        (k >= 192 && k <= 195 && below === k + 8) ||
        k === 223 && below === 15 || i < w && (k === 173 || k === 175 || k >= 184 && k <= 186))
      add(p, i);
  }
  // Secondary gables cut off at the south/east map edge. The removed
  // front storey is off the map. Show the backing, never another door.
  const ends = [[220, 228], [232, 240], [192, 200], [2]];
  for (const courses of ends) for (let y = 0; y + courses.length <= h; y++) {
    if (courses.length === 1 && y !== h - 1) continue;
    for (let x = 0; x < w; x++) {
      const group = [];
      for (let a = x; a < Math.min(x + 4, w); a++) {
        const rows = courses.map((_, j) => a + (y + j) * w);
        if (!rows.every((i, j) => frame(i) === courses[j] + a - x && free(i))) break;
        group.push({ rows, front: rows.at(-1), faces: [] });
      }
      if (group.length < 2 || y + courses.length !== h && x + group.length !== w) continue;
      gable(panels, group, 3, materials.roof, false, 'tenement');
    }
  }
  // Clipped columns of plaster, masonry and shopfronts. These are
  // vertical sequences, with separate art for the exposed courses.
  const strips = [
    [[7, 15, 23, 31, 39, 47, 55, 63, 71], [71, 63, 55, 47, 39]],
    [[7, 15, 23, 31, 39, 63, 71], [71, 63, 39]],
    [[7, 15, 23, 31, 39, 47, 55, 42, 50], [50, 42, 39]],
    [[7, 15, 23, 31, 39, 47, 55], [55, 47, 39]],
    [[7, 15, 23, 31], []], [[7, 15, 23], []],
    [[2, 10, 18, 26, 34, 42, 50], [50, 42, 34]], [[2, 10, 18, 26, 34], [34]],
    [[31, 39, 47, 55], [55, 47, 39]], [[39, 47, 55, 63, 71], [71, 63, 55, 47, 39]],
    [[35, 43, 51], [51, 43, 35]], [[58, 66], [66, 58]],
    [[220, 228, 232, 240, 248], [248, 240, 232]], [[240, 248], [248, 240, 232]],
    [[199, 207, 219, 219, 219, 219, 219, 227], [227, 219, 211, 207]],
    [[207, 219, 219, 219, 219, 219, 227], [227, 219, 211, 207]],
    [[219, 219, 219, 66], [66, 219, 211]], [[197, 205, 213], [213, 205, 197]],
    [[167, 175, 204, 204], [204, 175, 167]], [[204, 167, 175, 196], [196, 175, 167]],
    [[188, 196], [196, 188]], [[195, 203], [203, 195]], [[220, 228], []], [[223, 231], []],
    [[96, 104, 112], [112, 104]], [[97, 105, 113], [113, 105]],
  ];
  for (let i = 0; i < w * h; i++) {
    const k = frame(i);
    if (k < 0 || k >= 256 || !free(i)) continue;
    for (const [sequence, faces] of strips) {
      if (sequence[0] !== k) continue;
      const rows = sequence.map((_, j) => i + j * w);
      if (!rows.every((r, j) => r < w * h && frame(r) === sequence[j] && free(r))) continue;
      if (fit(rows, faces)) break;
    }
  }
  for (let i = 0; i < w * h; i++) {
    const k = frame(i);
    if (k < 0 || k >= 256 || panels.has(i) || tips.has(i)) continue;
    const above = roof(i - w), below = roof(i + w);
    if (grid.flag(base + k) & F.STAR) {
      if (k === 74 && below && frame(i + w) === 82) tips.add(i);
      if (k === 179 && i % w && frame(i + w) === 187 && frame(i - 1) === 178 && roof(i - 1)) {
        roof(i - 1).eastEave = true;
        tips.add(i);
      }
      continue;
    }
    if (!free(i)) continue;
    if (above && (k >= 200 && k <= 202 && frame(i - w) === k - 8 ||
        k >= 228 && k <= 231 && frame(i - w) === k + 24 ||
        k >= 165 && k <= 167 && frame(i - w) === k + 19)) {
      const balcony = k >= 200 && k <= 202;
      const faces = balcony ? art([k, k - 8, k - 16, k - 24, k - 32]) :
        k >= 228 ? art([k + 24, k + 16, k + 8]) : art([k, k + 19, k + 11]);
      add(above, i, { front: i, faces });
    } else if (k === 187 && i % w && roof(i - 1) && frame(i - 1) === 186 ||
               (k === 188 || k === 219 || k === 69 || k === 58) && beside(i)) {
      const p = beside(i), faces = k === 187 || k === 188 ? [] : art([k]);
      add(p, i, { front: i, faces, middle: 0, rise: () => 0.1 });
    }
  }
}

// The shingle sheet repeats just an outer roof slope down a whole
// block, or crops out the bays of a wider building. Continue a fitted
// neighbour's pitch, keeping each new cell in its own wall range.
function districtReturns(grid, panels, materials, eligible, tips) {
  const { w, h } = grid, names = grid.tileset.tileset_names;
  const sheet = names.indexOf('City_TileD', 5);
  if (sheet < 5) return;
  const base = (sheet - 5) * 256;
  const plaster = (names.indexOf('City_TileC', 5) - sheet) * 256;
  const shops = (names.indexOf('City_TileB', 5) - sheet) * 256;
  const { frame, free, roof, beside, add, fit } = returnTools(grid, panels, materials, eligible, tips, base);
  const strips = [
    [[64, 72], [72, 64]], [[68, 76], [76, 68]], [[71, 79, 71, 79], [79, 71, 79, 71]],
    [[140, 148, 156, 164, 172], [172, 164]], [[152, 160, 168, 168, 176], [176, 168, 160]],
    [[186, 194, 202], [202, 194, 186]], [[183, 191], [191, 183]],
    [[182, 190, 182, 190, 182, 190], [190, 182]], [[12, 20], []],
  ];
  for (let i = w * h - 1; i >= 0; i--) {
    const k = frame(i);
    if (k < 0 || k >= 208 || !free(i)) continue;
    const below = frame(i + w);
    if (roof(i + w) && (k >= 8 && k <= 11 && below === shops + 51 + k - 8 ||
        k >= 137 && k <= 139 && below === k + 12 || k >= 129 && k <= 131 && below === k + 8)) {
      add(roof(i + w), i);
    } else if (roof(i - w) && (k >= 165 && k <= 167 && frame(i - w) === k + 24 ||
        k === 173 && frame(i - w) === plaster + 219)) {
      add(roof(i - w), i, { front: i, faces: [base + k] });
    } else if ((k === 16 || k === 19) && i + w >= w * h && beside(i)) {
      const rows = [i];
      let r = i - w;
      for (; r >= 0 && frame(r) === k && free(r) && beside(r); r -= w) rows.push(r);
      if (k === 16 && frame(r) === 8 && free(r)) rows.push(r);
      if (rows.length >= 2) fit(rows.reverse(), []);
    }
  }
  for (let i = 0; i < w * h; i++) {
    const k = frame(i);
    if (k < 0 || k >= 208 || !free(i)) continue;
    if (k === 76 && i < w && i + 3 < w && [0, 1, 2, 3].every(c => [i + c, i + c + w]
      .every(r => frame(r) === k + c && free(r)))) {
      const group = [0, 1, 2, 3].map(c => ({ rows: [i + c, i + c + w], front: i + c + w,
        faces: [base + k + c, base + k - 8 + c] }));
      gable(panels, group, 2, materials.roof, false, 'tenement');
      continue;
    }
    if (k === 84 && i % w + 1 < w && frame(i + 1) === 87 && free(i + 1) &&
        frame(i + w) === 197 && frame(i + w + 1) === 199 && beside(i) && beside(i + 1)) {
      fit([i], []);
      fit([i + 1], []);
      continue;
    }
    for (const [course, faces] of strips) {
      if (k !== course[0]) continue;
      const rows = course.map((_, j) => i + j * w);
      if (rows.every((r, j) => r < w * h && frame(r) === course[j] && free(r))) fit(rows, faces);
    }
  }
  for (let i = 0; i < w * h; i++) {
    const k = frame(i);
    if (k < 0 || k >= 208 || panels.has(i) || tips.has(i) || !(grid.flag(base + k) & F.STAR)) continue;
    const b = frame(i + w);
    if (roof(i + w) && (k < 8 && (b === k + 8 || b === k + 12 || k === 7 && b === 23 || k >= 5 && b === plaster + k - 3) ||
        k === 128 && b === 152 || k === 132 && (b === 140 || b === 156) ||
        k === 198 && b === 182)) tips.add(i);
    // A roof lip between two blocks over the void has no walkable
    // pavement beneath it. Close it with the supporting north gable.
    if (k >= 197 && k <= 199 && roof(i - w) && frame(i - w) === shops + 218 + k - 197 &&
        eligible(i) && !grid.anyPassable(i % w, Math.floor(i / w)) && !grid.tile(i % w, Math.floor(i / w), 0))
      add(roof(i - w), i, { front: i, faces: [] });
  }
}

// Run only after the room's elevation and walkable openings are known.
// Never infer a house from a single picture, a star over the street, a
// stair, an arch drawn across a walkable cell, or the backs of two houses.
export function cityRoofs(grid, panels, materials, eligible, overhangs = new Set()) {
  if (!materials) return;
  const { w, h } = grid, names = grid.tileset.tileset_names;
  // Prefer the full tower. Its upper eight rows can also stand alone.
  for (let y = h - 1; y >= 2; y--) {
    let group = [];
    function finish() {
      if (group.length >= 2) {
        gable(panels, group, Math.min(group[0].drawing[3], ...group.map(c => c.rows.length)), materials.roof);
      }
      group = [];
    }
    for (let x = 0; x < w; x++) {
      const bottom = grid.tile(x, y, 2), local = bottom & 255;
      const drawing = drawings[names[5 + (bottom >> 8)]]?.find(([start, span]) => local >= start && local < start + span);
      if (!drawing) { finish(); continue; }
      const rows = [];
      for (let j = 0; j < drawing[2] && j <= y; j++) {
        const i = x + (y - j) * w;
        if (grid.tile(x, y - j, 2) !== bottom - 8 * j || !eligible(i) ||
            panels.has(i) || grid.anyPassable(x, y - j)) break;
        rows.push(i);
      }
      if (rows.length < 3 || group.length && group[0].drawing !== drawing) finish();
      if (rows.length >= 3) group.push({ rows, drawing });
    }
    finish();
  }
  terraces(grid, panels, materials, eligible);
  clippedHouses(grid, panels, materials, eligible, overhangs);
  districtReturns(grid, panels, materials, eligible, overhangs);
}
