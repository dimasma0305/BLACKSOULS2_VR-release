import { F, isWallType } from './tiles.js';
import { snowCover, snowfield } from './snowfield.js';
import { manor, chains } from './manor.js';
import { insideSheet } from './inside.js';
import { regalSheet } from './regal.js';
import { hallSheet } from './frost-hall.js';
import { quadSheet } from './quad.js';
import { foundrySheet, foundrySurface } from './foundry.js';

export const lutwidge = 'ラドウィッジ下層 (3)';
export const works = 'InsideChai2';
export function fixtureSheet(sheet) {
  if (sheet === 'B_おばけ改編③' || sheet === '食肉園 (7)' || sheet === '食肉園 (5)' ||
      sheet === '病棟' || sheet === '古い羊の店') return true;
  if (sheet === 'B_おばけ改変②' || sheet === '子供部屋 (2)') return true;
  if (sheet === '食肉園 (8)') return true;
  if (sheet === 'Inside_B' || sheet === 'TileE_interior2') return true;
  if (foundrySheet(sheet) || sheet === 'VXTileC' || sheet === 'クリミア (6)') return true;
  if (sheet === hallSheet || sheet === regalSheet || sheet === quadSheet) return true;
  return sheet === insideSheet || sheet === manor || sheet === chains || sheet === works || sheet === lutwidge || sheet === 'FW_Horror_Tile-C' || sheet === 'クインランド' || sheet === 'VXTileD' || sheet === 'VXTileE' ||
    sheet === 'Outside_B' || sheet === 'ウィンターベル (1)' || sheet === 'クリミア (5)';
}

// Paper, dried spills and small chips belong to the surface below.
// Ignore the wall versions here, where the same art spans several courses.
export function millSurface(grid, x, y, tile) {
  const sheet = grid.tileset.tileset_names[5 + (tile >> 8)], k = tile & 255;
  if (foundrySheet(sheet)) return foundrySurface(grid, x, y, tile);
  if (sheet === quadSheet) {
    const floor = grid.tile(x, y, 0);
    if (k === 153 && grid.tile(x, y - 1, 2) === tile + 16) return 'empty fence margin';
    if ([189, 190, 191, 197].includes(k) && (floor >= 3200 && floor < 3296 ||
        floor === 4064 && grid.tile(x, y, 1) === 3920)) return 'nest litter';
    if ((k === 252 || k >= 227 && k <= 229 && floor === 4092) && grid.anyPassable(x, y)) return 'stone landing';
  }
  if (sheet === regalSheet && grid.anyPassable(x, y) && !isWallType(grid.tile(x, y, 0))) {
    if ([16, 17, 18, 19, 24, 25, 26, 27].includes(k)) return 'hide rug';
    if ([99, 100, 107, 108].includes(k)) return 'woven rug';
  }
  if (sheet === hallSheet) {
    if ([234, 235, 236, 242, 243, 244].includes(k) && grid.anyPassable(x, y)) return 'ice carpet';
    if (k === 10 && grid.anyPassable(x, y)) return 'ice landing';
    if ([8, 9, 11, 12, 16, 17, 19, 20, 24, 28].includes(k) && grid.tile(x, y, 0) === 1559)
      return 'ice stair surface';
  }
  if (sheet === insideSheet) {
    if (k === 204) return 'empty boiler margin';
    if (k === 207 && grid.anyPassable(x, y) && !isWallType(grid.tile(x, y, 0))) return 'broken masonry foot';
  }
  if (sheet === chains && k >= 128 && k <= 146 && k % 8 < 3 && !(grid.flag(tile) & (F.STAR | F.ALL)) && !isWallType(grid.tile(x, y, 0)))
    return 'ritual circle';
  if (sheet === manor && !isWallType(grid.tile(x, y, 0)) && grid.anyPassable(x, y)) {
    if (k === 81 || k === 82) return 'cage shadow';
    if (k >= 26 && k <= 28) return 'scattered soot';
  }
  if (sheet === snowfield && snowCover(sheet, tile, grid.flag(tile)) && !isWallType(grid.tile(x, y, 0))) return 'snow cover';
  if (sheet === 'FW_Horror_Tile-C' && !isWallType(grid.tile(x, y, 0))) {
    if (k === 124 && grid.flag(tile) & F.STAR) return 'floor spatter';
    if (k === 166 && grid.anyPassable(x, y)) return 'scattered eyes';
  }
  if (sheet === works) {
    if (k === 184) return 'empty ceiling margin';
    if ([114, 115, 116, 122, 123, 124].includes(k)) return 'doorway backing';
    if (isWallType(grid.tile(x, y, 0))) return null;
    if ([3, 5, 6, 7, 11, 12, 13, 14, 89].includes(k)) return 'loose papers';
    if (k >= 17 && k <= 23 || k >= 25 && k <= 31 || [61, 62, 63, 69, 70, 71, 79, 80, 81].includes(k))
      return 'floor damage';
    if ([137, 145, 159, 165, 166, 167, 247, 253, 254, 255].includes(k)) return 'ground stain';
  }
  if (sheet === lutwidge && k === 121 && isWallType(grid.tile(x, y, 0)) &&
      grid.anyPassable(x, y) && grid.tile(x - 1, y, 2) === tile - 1 && grid.tile(x + 1, y, 2) === tile + 1)
    return 'doorway backing';
  if (sheet === lutwidge && !isWallType(grid.tile(x, y, 0))) {
    if ([6, 21, 22, 23, 29, 30, 31, 38, 39].includes(k)) return 'ground cover';
    if (k === 14 || k === 95) return 'earth and chips';
  }
  return null;
}
const solid = F.ALL, star = F.STAR;
const bottles = new Set([35, 40, 43, 46, 48, 50, 53, 54, 56, 134, 135, 151]);

// Each plan describes a complete drawing, from top to bottom. Rows above
// the feet can cover the rear wall. A shadow below the last foot stays
// walkable. Neither one is used to sample the standing height.
export function millPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (!names.includes(works, 5) && !names.includes(lutwidge, 5)) return;
  const bed = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const key = (x, y) => x + y * grid.w;
  const counter = (x, y) => grid.isTableTop(x, y) && !grid.counterOnFloorOnly(x, y);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), sheet = names[5 + (t >> 8)];
    if (!t || sheet !== works && sheet !== lutwidge || occupied.has(key(x, y))) continue;
    const k = t & 255, offset = t - k;
    function place(style, high, flags = [solid], w = 1, foot = flags.length - 1, end = foot, rows = null) {
      if (!grid.valid(x + w - 1, y + flags.length - 1)) return;
      const cells = [], feet = [], cols = Array.from({ length: w }, () => []);
      const raised = counter(x, y + foot);
      for (let j = 0; j < flags.length; j++) for (let i = 0; i < w; i++) {
        const a = x + i, b = y + j, tile = grid.tile(a, b, 2);
        if (tile !== offset + (rows ? rows[j] : k + j * 8) + i || occupied.has(key(a, b)) ||
            (grid.flag(tile) & (star | solid)) !== flags[j]) return false;
        if (j >= foot && j <= end) {
          if (isWallType(bed(a, b)) || counter(a, b) !== raised || !bed(a, b) && style !== 'millFence') return false;
          feet.push([a, b]);
        }
        cells.push([a, b]);
        cols[i].unshift(tile);
      }
      const ledge = raised || flags[foot] !== solid;
      for (const cell of cells) occupied.add(key(...cell));
      pieces.push({ model: 'scenery', interior: true, style, high, w, cells, feet, cols, anchor: feet[0],
        x: x + (w - 1) / 2, y: y + (foot + end) / 2, depth: end - foot + 1, pose: k,
        preserveLane: true, foundation: true, onLedge: ledge, keepBed: ledge });
      return true;
    }
    if (sheet === works) {
      if (k === 16) place('millVat', 3.69, [solid, solid, solid], 1, 2, 2, [16, 16, 24]);
      if (k === 152) place('rustTank', 3.87, [star, star, solid, 0], 2, 2);
      if (k === 65 && place('washBowl', 1.31, [solid, 0]) && y >= 2) {
        // The graveyard layers a second sink and mirror immediately
        // above this basin, using a different sheet for both tiles.
        const mirror = grid.tile(x, y - 2, 2), drain = grid.tile(x, y - 1, 2);
        if (names[5 + (mirror >> 8)] === 'InsideBhai2a2' && (mirror & 255) === 9 && drain === mirror + 8 &&
            [1, 2].every(j => !occupied.has(key(x, y - j)) && isWallType(bed(x, y - j)) &&
              (grid.flag(grid.tile(x, y - j, 2)) & (solid | star)) === solid)) {
          const piece = pieces.at(-1);
          piece.style = 'mirrorBowl';
          piece.high = 2.23;
          piece.cols[0].push(drain, mirror);
          for (const b of [y - 2, y - 1]) {
            occupied.add(key(x, b));
            piece.cells.push([x, b]);
          }
        }
      }
      if (k === 66 && !bed(x, y)) place('millFence', 1.28);
      if (k === 94) place('steelTable', 0.96, [star, solid, 0], 2, 1) || place('steelTable', 0.96, [star, solid], 2);
      if (k === 96) place('steelTable', 0.96, [solid, 0], 2);
      if (k === 113) place('cistern', 1.32, [solid, solid]);
      if (k === 138) place('millVent', 2.28, [solid, solid]);
      if (k === 224) place('compressor', 2.24, [solid, solid], 2);
      if (k === 196) place('oilCan', 0.97, [star, solid]);
      if (k === 208 || k === 209) place('safetyStack', 2.06, [solid, solid], 1, 0, 1) ||
        place('safetyPlate', 0.066, [0, 0], 1, 0, 1);
      if (k === 13 || k === 14) place('paperHeap', 0.145);
      if (k === 137) place('stainedRags', 0.19);
      if (k === 0) place('boneHead', 0.42);
      if (k === 127 || k === 158) place('ironBin', 0.92);
      if (bottles.has(k)) place('medicine', 0.66);
    } else {
      if (k === 61 || k === 77) place('townBench', 1.18, [solid, solid], 1, 0, 1);
      if (k === 62) place('townBench', 1.18, [solid, 0], 2);
      if (k === 221 || k === 222) place('barrel', 1.32, [solid, solid]) || place('barrel', 1.32);
      if (k === 223) place('crate', 1.32, [solid, solid]);
      if (k === 241) place('marketCrates', 2.17, [solid, solid], 2) || place('marketCrates', 2.17, [solid], 2);
      if (k === 238) place('townWell', 2.96, [solid, solid], 2);
      if (k === 240) place('townBrazier', 1.75, [solid, 0]);
      if (k === 104) place('townBrazier', 0.682);
      if (k === 211) place('townBanner', 3.39, [star, star, solid]);
      if (k === 213 || k === 214) {
        const side = k === 213 ? 1 : -1;
        if (grid.valid(x + side, y) && isWallType(bed(x + side, y)) && place('streetBracket', 0.85, [star]))
          pieces.at(-1).mount = [x + side, y];
      }
      if (k === 93) place('townLogs', 0.86);
      if (k === 196 || k === 197 || k === 198) place('oakSign', 1.42);
      if (k === 7 || k === 15) place('millStones', 0.83);
      if (k === 8 || k === 16 || k === 24) place('wildBush', 1.04);
      if (k === 5 || k === 13) place('oldStump', k === 5 ? 0.54 : 0.81);
    }
  }
}
