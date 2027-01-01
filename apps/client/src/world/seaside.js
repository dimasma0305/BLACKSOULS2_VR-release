import { F, isWallType } from './tiles.js';
import { plasterFrame } from './district-walls.js';

export const seaSheet = '地中海Tile_C';
const returnEnds = new Set([0, 1, 6, 7, 24, 26, 32, 33, 35, 37]);
const rails = new Set([128, 129, 130, 131, 134, 138, 139, 140, 142]);
const courses = new Set([3, 4, 11, 19, 27, 29, 35, 36, 37, 41, 42, 43, 44, 64, 66, 168, 169,
  170, 173, 174, 175, 184, 185, 186, 187, 188, 189, 192, 194, 195, 196, 197, 201, 210, 216, 218]);
const crest = k => k >= 160 && k <= 167 || k >= 187 && k <= 189 || k === 210;

// Roofless returns drawn over void and over A4 walls are part of the
// structural cell. They must keep its height, breakage and rewind range.
export function seasideCourse(grid, x, y, sheet, tile) {
  if (sheet !== seaSheet || !tile) return null;
  const k = tile & 255;
  // The middle of the arch is fully transparent. A rim here would have
  // no source pixels for hit testing and leave a permanent obstacle.
  if (k === 28 && grid.anyPassable(x, y) && grid.tile(x, y - 1, 2) === tile - 8 &&
      grid.tile(x + 1, y, 2) === tile + 1) return 'transparent plaster margin';
  if (k === 249 && grid.anyPassable(x, y) && y > 0 && grid.tile(x, y - 1, 2) === tile - 8 &&
      grid.tile(x - 1, y, 2) === tile - 1 && grid.tile(x + 1, y, 2) === tile + 1)
    return 'open plaster portal threshold';
  const ground = grid.tile(x, y, 1) || grid.tile(x, y, 0);
  if (k === 254 && grid.anyPassable(x, y) &&
      (isWallType(ground) || grid.tile(x, y + 1, 2) === tile - 19)) return 'plaster stair tread';
  if ((k === 6 || k === 7) && !ground && grid.tile(x, y + 1, 2) === tile + (k === 6 ? 21 : 22))
    return 'plaster wall return';
  if ((crest(k) || courses.has(k) || [245, 247, 253, 255].includes(k)) && !grid.anyPassable(x, y) &&
      (!ground || isWallType(ground) || k === 27 || k === 29)) return 'plaster wall return';
  return null;
}

// The upper edge of a cliff is painted on the *last walkable* row.
// Ordinary three-high shops already have an owner in coastal-town or
// district-walls. Never take a piece out of a complete painted strip.
function overCliff(frame, x, y) {
  for (let j = 1; j <= 2; j++) {
    const k = frame(x, y + j);
    if (k === 20 || k === 21 || k >= 48 && k <= 53 || k >= 176 && k <= 183 || k >= 227 && k <= 229)
      return false;
    if (k < 0 || !plasterFrame(k, false)) break;
  }
  return true;
}

export function seasidePieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(seaSheet, 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256, at = (x, y) => y * grid.w + x;
  const frame = (x, y) => {
    const t = grid.valid(x, y) && grid.tile(x, y, 2);
    return t && (t >> 8) + 5 === layer ? t - base : -1;
  };
  function add(style, x, y, pose, high, cells, feet = [[x, y]], options = {}) {
    if (cells.some(c => occupied.has(at(...c)))) return;
    for (const c of cells) occupied.add(at(...c));
    const cols = Array.from({ length: options.w || 1 }, (_, i) => cells
      .filter(([a]) => a === feet[0][0] + i).map(c => grid.tile(...c, 2)));
    pieces.push({ style, model: 'scenery', x, y, cells, feet, cols, w: 1, depth: 1, high, radius: 0.73,
      anchor: feet[0], pose, preserveLane: true, keepBed: true, foundation: true,
      interior: true, seaside: true, standKey: 'seaside:' + style + ':' + feet[0], ...options });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0 || occupied.has(at(x, y))) continue;
    const cell = [[x, y]], ground = grid.tile(x, y, 1) || grid.tile(x, y, 0);
    const pass = grid.anyPassable(x, y), flags = grid.flag(base + k);
    const wall = isWallType(ground);
    // The central stripe is the shadow of the lintel. Nobody stands
    // on it. Only the gold feet belong to the collision footprint.
    if (k === 64 && frame(x + 1, y) === 65 && frame(x + 2, y) === 66 &&
        frame(x, y + 1) === 141 && frame(x + 2, y + 1) === 143 &&
        !grid.anyPassable(x, y + 1) && !grid.anyPassable(x + 2, y + 1) && grid.anyPassable(x + 1, y + 1)) {
      const feet = [[x, y + 1], [x + 2, y + 1]];
      add('azureArch', x + 1, y + 1, k, 4.32, [...feet, [x, y], [x + 1, y], [x + 2, y]], feet,
        { w: 3, anchor: [x + 1, y + 1] });
    } else if (k === 162 && frame(x, y + 1) === 170 && frame(x, y + 2) === 178 &&
        pass && grid.anyPassable(x, y + 1) && grid.anyPassable(x, y + 2)) {
      add('azureArch', x, y + 2, k, 4.47, [[x, y + 2], [x, y + 1], [x, y]], [[x, y + 2]], { onLedge: true });
    } else if (k === 201 && frame(x, y + 1) === 224 && pass && grid.anyPassable(x, y + 1)) {
      add('azureArch', x, y + 1, k, 3.04, [[x, y + 1], [x, y]], [[x, y + 1]], { onLedge: true });
    } else if (k === 244 && frame(x, y + 1) === 252 && wall && !pass && grid.anyPassable(x, y + 1)) {
      // Leave the door event and its interaction tile inside the frame.
      add('azureArch', x, y + 1, k, 3.04, [[x, y + 1], [x, y]], [[x, y + 1]], { onLedge: true, lane: 1 });
    } else if ((k === 116 || k === 117) && wall && !pass && isWallType(grid.tile(x, y + 1, 0)) &&
        grid.anyPassable(x, y + 2) && frame(x + (k === 116 ? 1 : -1), y) === 233 - k) {
      add('seaNiche', x, y + 1, k, 2.76, cell, [[x, y + 1]], { onLedge: true, lane: 1 });
    } else if (k === 174 && wall && frame(x, y + 1) === 175 && isWallType(grid.tile(x, y + 2, 0)) &&
        frame(x, y + 2) < 0 && grid.anyPassable(x, y + 3)) {
      // The cat and paw emblems are painted inside a thick roof.
      // Mount them on the exposed face of the same wall column.
      add('seaNiche', x, y + 2, k, 2.76, [[x, y + 1], [x, y]], [[x, y + 2]], { onLedge: true, lane: 1 });
    } else if (rails.has(k) && ground && (!pass || k === 130 || k === 131)) {
      // The ordinary balcony runs belong to walkways. End standards
      // and short lengths above a solid parapet use the raised bed.
      const water = k === 140 && frame(x, y + 1) === 148;
      add('azureRail', x, y, k, 1.12, cell, cell, { onLedge: pass || wall || water,
        anchor: water ? [x, y + 1] : [x, y] });
    } else if ((k === 68 || k === 70 || k === 126) && pass && frame(x + 1, y) === k + 1 && grid.anyPassable(x + 1, y)) {
      const pair = [[x, y], [x + 1, y]];
      add('limeSteps', x + 0.5, y, k, 0.37, pair, pair, { w: 2, onLedge: true });
    } else if (k >= 234 && k <= 236 && pass && [245, 247, 253, 254, 255].includes(frame(x, y - 1))) {
      add('limeSteps', x, y, k, 0.28, cell, cell, { onLedge: true });
    } else if ((k === 225 || k === 226) && !pass && ground) {
      add('plasterRim', x, y, k, 1.48, cell);
    } else if (pass && ground && (returnEnds.has(k) || crest(k) || k === 4 || k === 36 || k === 41 || k === 42 ||
        (k === 168 || k === 169) && frame(x, y - 1) >= 0) &&
        overCliff(frame, x, y) && (wall || flags & F.ALL || frame(x - 1, y) >= 0 || frame(x + 1, y) >= 0 ||
          isWallType(grid.tile(x, y + 1, 0)))) {
      add('plasterRim', x, y, k, k >= 160 ? 0.74 : 0.38, cell, cell, { onLedge: true });
    }
  }
}

export function seasideTargets(prop, piece) {
  const { x, y, pose, style, high } = piece;
  if (style === 'azureArch') {
    const span = piece.w === 3 ? 1 : 0.43, row = pose === 244 ? y + 0.34 : y;
    prop.targets = [-1, 1].map(d => [x + d * span, row, 0, high, piece.w === 3 ? 0.67 : 0.21]);
    prop.targets.push([x, row, 2.29, high, 0.84]);
  } else if (style === 'seaNiche') {
    prop.targets = [[x, y + 0.51, 0, high, 0.59]];
  } else if (style === 'plasterRim' && pose >= 225) {
    prop.targets = [[x + (pose === 225 ? 0.32 : -0.32), y, 0, high, 0.41]];
  } else if (style === 'azureRail' || style === 'plasterRim') {
    const post = pose >= 128 && pose <= 131;
    const dir = pose === 24 || pose === 130 || pose === 128 ? -1 : pose === 26 || pose === 129 || pose === 131 ? 1 : 0;
    prop.edgeRail = true;
    prop.targets = (post ? [0] : [-0.31, 0, 0.31]).map(d =>
      [x + (dir ? dir * 0.412 : d), y + (post ? 0.408 : dir ? d : 0.412), 0, high, post ? 0.17 : 0.294]);
  }
}
