import { F, isA1, isWallSide, isWallTop, isWallType } from './tiles.js';

const coast = '地中海Tile_';
export const coastalSheet = name => name === coast + 'C' || name === coast + 'D' || name === coast + 'E';
const rectangle = (start, w, h) => Array.from({ length: h }, (_, j) =>
  Array.from({ length: w }, (_, i) => start + i + j * 8));

// The mill sometimes runs off the left or right edge of the map.
// Its two middle columns and the window must always be present.
const tower = [[null, 146, 147, null], ...rectangle(153, 4, 4),
  [[185, 189], 186, 187, [188, 190]], [[193, 197], 194, 195, [196, 198]],
  [[201, 205], 202, 203, [204, 206]]];
const chapel = [...rectangle(72, 4, 5), [112, [113, 116], [114, 117], 115],
  [120, [121, 183, 0], [122, 183, 0], 123]];
const portico = rectangle(64, 5, 8);
const plainTower = tower.slice(1);
const belfry = [...rectangle(155, 5, 5), [104, 236, 237, 238, 108],
  [112, 244, 245, 246, 116], [120, 252, 253, 254, 124]];
const arches = [[184, 185, 186], [192, 193, 194], [[200, 203], null, [202, 205]]];
const bench = rectangle(157, 3, 2);
const beds = [[7], [15]], blossoms = [[30], [31]];
const cask = [[248]], double = [[241], [249]], stack = [[224], [232], [240], [248]];
const ledge = [[109], [117], [125]], short = [[109], [125]];
const flowerBed = [[130]];

// These three rows are a single section seen from the south. Only the
// bottom row blocks the player. On cliffs and empty backgrounds the
// existing masonry renderer owns the entire strip instead.
const plasterFeet = new Set([20, 21, 48, 49, 50, 51, 52, 53, 176, 177, 182, 183, 227, 228, 229]);
const plasterHeads = new Set([4, 5, 32, 33, 34, 35, 36, 37, 160, 161, 162, 163, 164, 165, 166, 167,
  187, 188, 189, 209, 210, 211, 212, 213]);
const plasterMids = new Set([12, 13, 40, 41, 42, 43, 44, 45, 168, 169, 170, 171, 172, 173, 174, 175,
  195, 196, 197, 217, 218, 219, 220, 221]);

export function coastalPieces(grid, pieces, occupied, boards) {
  const names = grid.tileset.tileset_names, at = (x, y) => x + y * grid.w;
  function fit(style, x, y, base, rows, depth, pose = 0) {
    const cells = [], feet = [], cols = [];
    const h = rows.length, width = rows[0].length;
    if (y < 0 || y + h > grid.h) return false;
    for (let i = 0; i < width; i++) {
      const a = x + i;
      if (a < 0 || a >= grid.w) {
        if (style === 'millTower' && (!i || i === 3)) continue;
        return false;
      }
      const col = [];
      for (let j = h - 1; j >= 0; j--) {
        const b = y + j, t = grid.tile(a, b, 2), expected = rows[j][i];
        if (expected === null) {
          if (style === 'coastArch' && !grid.anyPassable(a, b)) return false;
          col.push(0);
          continue;
        }
        // A pair of plain stone wall tiles can replace the lowest
        // doorway panels. They are still part of the original wall.
        if (!t && Array.isArray(expected) && expected.includes(0) && isWallSide(grid.tile(a, b, 0))) {
          col.push(0);
          continue;
        }
        if (t === base || (Array.isArray(expected) ? !expected.includes(t - base) : t !== base + expected) ||
            occupied.has(at(a, b))) return false;
        const foot = style === 'blueBench' ? j === 0 : j >= h - depth;
        if (foot && (grid.flag(t) & (F.ALL | F.STAR)) === F.ALL) {
          if (!grid.tile(a, b, 0) && !grid.tile(a, b, 1)) return false;
          feet.push([a, b]);
        } else if (foot && !grid.anyPassable(a, b) ||
          !foot && style !== 'blueBench' && !(grid.flag(t) & F.STAR) &&
            !(rows === portico && t === base + 114 && grid.anyPassable(a, b))) return false;
        cells.push([a, b]);
        col.push(t);
      }
      cols.push(col);
    }
    const w = cols.length, left = Math.max(x, 0), front = y + h - 1;
    const open = style === 'coastArch' || style === 'azurePortico';
    const required = open ? w - 1 : style === 'millTower' ? w + 2 : style === 'azureDome' ? 2 * w - 2 : w * depth;
    if (feet.length < required || open && !grid.anyPassable(x + (width >> 1), front)) return false;
    if (style === 'blueBench' && feet.some(([, b]) => b !== y)) return false;
    if (style === 'millTower') {
      const alt = (i, k) => i >= 0 && i < grid.w && grid.tile(i, front, 2) === base + k;
      pose = alt(x, 205) ? -1 : alt(x + 3, 206) ? 1 : 0;
    }
    for (const cell of cells) occupied.add(at(...cell));
    const onLedge = feet.every(([a, b]) => isWallTop(grid.tile(a, b, 0)) || isWallSide(grid.tile(a, b, 0)));
    const anchor = open ? [x + (width >> 1), front] : feet[0];
    pieces.push({ style, model: 'scenery', x: left + (w - 1) / 2,
      y: style === 'blueBench' ? y : front - (depth - 1) / 2, w, depth, cols, cells, feet,
      anchor, pose, onLedge, preserveLane: true, keepBed: true, foundation: true, coastal: true,
      rotor: style === 'millTower' ? [x + 2, front - 2] : null });
    return true;
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t || occupied.has(at(x, y))) continue;
    const sheet = names[5 + (t >> 8)], k = t & 255, base = t - k;
    if (sheet === coast + 'E') {
      // The shore end (24–26) is open across the whole width. Farther
      // out only the middle plank is walkable, between two half planks.
      if (k === 32 && x + 2 < grid.w && [0, 1, 2].every(i =>
        grid.tile(x + i, y, 2) === t + i && isA1(grid.tile(x + i, y, 0)) &&
        !grid.tile(x + i, y, 1) && !occupied.has(at(x + i, y)) &&
        grid.anyPassable(x + i, y) === (i === 1))) {
        boards.set(at(x + 1, y), 5 + (t >> 8));
        for (const i of [0, 2]) {
          const a = x + i, cell = [a, y];
          pieces.push({ style: 'jettyRail', model: 'scenery', x: a, y, w: 1, depth: 1,
            feet: [cell], cells: [cell], cols: [[t + i]], anchor: [x + 1, y], pose: 1 - i,
            coastal: true, foundation: true, preserveLane: true, keepBed: true });
          occupied.add(at(a, y));
        }
      }
      if (k === 146) fit('millTower', x - 1, y, base, tower, 2);
      if (k === 153 && grid.tile(x + 1, y - 1, 2) !== base + 146) fit('millTower', x, y, base, plainTower, 2);
      if (k === 157) fit('blueBench', x, y, base, bench, 1);
      if (k === 224) fit('barrelStack', x, y, base, stack, 3, 3);
      if (k === 241) fit('barrelStack', x, y, base, double, 1, 2);
      if (k === 248) fit('openCask', x, y, base, cask, 1);
      if (k === 109 && !fit('plasterPier', x, y, base, ledge, 2, 3))
        fit('plasterPier', x, y, base, short, 1, 2);
    } else if (sheet === coast + 'C') {
      if (k === 72) fit('azureDome', x, y, base, chapel, 2);
      if (k === 184) fit('coastArch', x, y, base, arches, 1);
      const ground = grid.tile(x, y, 0);
      if ((k === 27 || k === 29) && ground && !(grid.flag(ground) & F.ALL) &&
          !grid.tile(x, y, 1) && !isWallType(ground) && !isA1(ground))
        fit('cloisterSide', x, y, base, [[k]], 1, k);
      // The edge of the high terrace carries a load-bearing retaining
      // wall. Keep the cliff mesh when its front drops to another bed.
      if (y >= 2 && plasterFeet.has(k) && (ground !== 1588 || grid.tile(x, y + 1, 0) === ground) &&
          [0, 1, 2].every(j => {
        const bed = grid.tile(x, y - j, 1) || grid.tile(x, y - j, 0);
        return bed && !isWallType(bed) && !isA1(bed) &&
          !(grid.flag(bed) & F.ALL) && grid.anyPassable(x, y - j) === (j > 0);
      })) {
        const head = grid.tile(x, y - 2, 2) - base, mid = grid.tile(x, y - 1, 2) - base;
        if (plasterHeads.has(head) && plasterMids.has(mid))
          fit('plasterWall', x, y - 2, base, [[head], [mid], [k]], 1, head + 256 * mid + 65536 * k);
      }
    } else if (sheet === coast + 'D') {
      if (k === 130 && !grid.tile(x, y, 1) && grid.tile(x, y, 0) && !(grid.flag(grid.tile(x, y, 0)) & F.ALL))
        fit('citrusHedge', x, y, base, flowerBed, 1, 2);
      if (k === 64) fit('azurePortico', x, y, base, portico, 1);
      if (k === 155) fit('azurePortico', x, y, base, belfry, 1, 1);
      if (k === 7) fit('citrusHedge', x, y, base, beds, 1);
      if (k === 30) fit('citrusHedge', x, y, base, blossoms, 1, 1);
    }
  }
}

// A bare mill has no moving event and no blade hit area. The swept
// disk sits in front of the facade, with clearance under the bottom tip.
export function attachSails(mill) {
  for (let i = -2; i <= 2; i++) {
    const span = Math.sqrt(3.54 ** 2 - (1.41 * i) ** 2);
    mill.targets.push([mill.x + i * 0.94, mill.y + 1.21, 5.74 - span, 5.74 + span, 0.715]);
  }
}

export function coastTargets(prop, piece) {
  const { style, feet, depth, x, y, onLedge } = piece;
  prop.depth = depth;
  if (onLedge) {
    prop.supports = feet;
    prop.hung = prop.overheadOnly = true;
  }
  if (style === 'cloisterSide') {
    prop.targets = [-0.244, 0.244].map(d => [x + (piece.pose === 27 ? -0.36 : 0.36), y + d, 0, 1.52, 0.42]);
  } else if (style === 'plasterWall') {
    prop.bellMount = [x, y - 1];
    prop.targets = [[x, y, 0, 4.47, 0.75]];
  } else if (style === 'jettyRail') {
    prop.targets = [-0.24, 0.24].map(d => [x + piece.pose * 0.13, y + d, -0.07, 1.095, 0.417]);
  } else if (style === 'coastArch' || style === 'azurePortico') {
    prop.targets = [...feet, [x, y, 2.55, style === 'coastArch' ? 4.47 : 7.86]];
  } else if (style === 'millTower') {
    prop.targets = [...feet, [x, y + 0.5, 4.25, 7.5, 1.22]];
    prop.rotor = piece.rotor;
  } else if (onLedge) prop.targets = feet.slice();
}
