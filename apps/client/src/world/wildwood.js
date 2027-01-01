import { isWallSide, isWallTop, isWallType, F } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

export const wildwoodSheets = ['名無しの森', '名無しの森 (2)', '名無しの森 (3)', 'do7', 'do10'];
const [wood, winter, harvest, house, grass] = wildwoodSheets;

export function wildwoodMaterial(style) {
  switch (style) {
    case 'wildwoodCleft': case 'wildwoodBank': case 'wildwoodRock':
    case 'wildwoodBone': case 'wildwoodTower': return 'stone';
    case 'wildwoodCage': case 'wildwoodSpade': return 'metal';
    case 'wildwoodWindow': return 'glass';
    case 'wildwoodSedge': case 'wildwoodCrop': case 'wildwoodStraw':
    case 'wildwoodHedge': case 'wildwoodBundle': return 'plant';
    default: return 'wood';
  }
}

// These frames of do10 have no pixels. Some mark blocked floor between
// cliff sections. Give those a visible lip and leave actual walls alone.
function blank(k) {
  return k === 113 || k === 114 || k === 121 || k === 122 || k >= 204 && k <= 207 ||
    k === 212 || k === 213 || k === 220 || k === 221 || k === 228 || k === 229 ||
    k === 236 || k === 237 || k === 245;
}

export function wildwoodSurface(grid, x, y, tile) {
  const sheet = grid.tileset.tileset_names[5 + (tile >> 8)], k = tile & 255;
  if (sheet === grass && blank(k)) return 'empty cliff marker';
  if (sheet === wood && (k === 27 || k === 28) && grid.anyPassable(x, y)) return 'forest shade';
  if (sheet === house && (k === 3 || k === 7 || k === 41 || k === 42) && grid.anyPassable(x, y))
    return 'wooden gallery floor';
  return null;
}

const raised = { onLedge: true };
function withFeet(p, feet) {
  p.feet = feet;
  p.anchor = feet[0];
}

function grove(draw, x, y, k, wall) {
  const { at, rect } = draw;
  const plant = (style, high, radius, w = 1, h = 1, options) =>
    rect(x, y, k, w, h, style, high, radius, options);
  if (k >= 1 && k <= 4 || k === 33 || k === 41)
    plant('wildwoodCleft', k === 41 ? 2.6 : 3.6, 0.75);
  else if (k === 59 || k === 60) {
    let n = 1;
    while (n < 3 && at(x, y + n) === k) n++;
    if (at(x, y + n) === k + 8) n++;
    draw.stamp(x, y, Array.from({ length: n }, (_, i) => [at(x, y + i)]),
      'wildwoodStand', 4.64, 0.56, { depth: n });
  } else if (k === 67 || k === 68) plant('wildwoodStand', 4.64, 0.56);
  else if (k === 134) plant('wildwoodCypress', 2.63, 0.52, 1, 2);
  else if (k === 156 || k === 164) plant('wildwoodRock', k === 156 ? 1.24 : 0.84, 0.6);
  else if (k === 79) plant('wildwoodHedge', 0.66, 0.41, 1, 3, { depth: 3, ...raised });
  else if (k === 92) plant('wildwoodHedge', 0.66, 0.41, 3, 1, raised);
  else if (k === 91 || k === 150 || k === 157) plant('wildwoodSedge', 0.57, 0.38, 1, 1, raised);
  else if (k === 97 && !wall && at(x, y + 2) === 81 && at(x, y + 3) === 81)
    draw.stamp(x, y, [[97], [113]], 'wildwoodBank', 1.24, 0.73, { depth: 2 });
}

// These special trees have different middles from their common cousins.
// Claim the matching crown too, so the normal forest pass cannot spawn
// a second tree on the same trunk when part of the drawing has changed.
function tree(draw, pieces, x, y, pose, pattern, style, high) {
  // Some crowns omit a transparent corner on the first row. Never
  // claim a different drawing where a branch, trunk or foot is missing.
  const rows = pattern.slice();
  rows[0] = pattern[0].map((f, i) =>
    (i === 0 || i === 4) && draw.at(x + i, y) !== f ? null : f);
  if (!draw.stamp(x, y, rows, style, high, 0.73, { pose })) return;
  const p = pieces.at(-1);
  withFeet(p, p.feet.filter(([a]) => a === x + 2 || style === 'wildwoodGallows' && a > x + 2));
}

function oldTrees(draw, pieces, x, y, k, sheet) {
  const { at } = draw;
  const body = start => Array.from({ length: 5 }, (_, j) =>
    Array.from({ length: 5 }, (_, i) => start + 8 * j + i));
  if (sheet === winter) {
    if (k === 142 && at(x - 1, y + 2) === 149 && at(x + 1, y + 2) === 167)
      tree(draw, pieces, x - 3, y - 2, k, [[128, 129, 130, 131, 132], [136, 137, 138, 139, 140],
        [144, 145, 146, 142, 151], [152, 153, 141, 158, 159], [null, 161, 149, 166, 167]], 'wildwoodGibbet', 6.17);
    else if (k === 133 && at(x + 2, y + 4) === 165)
      tree(draw, pieces, x, y, k, [[133, 134, 130, 131, 132], [136, 137, 138, 139, 140],
        [144, 145, 146, 222, 223], [152, 153, 157, 230, 231], [160, 161, 165, 238, 239]], 'wildwoodGallows', 6.17);
    else if (k === 143 && at(x, y + 1) === 162) {
      const rows = body(128);
      rows[3][2] = 143;
      tree(draw, pieces, x - 2, y - 3, k, rows, 'wildwoodHollow', 6.17);
    }
  } else if ((k === 1 || k === 2) && at(x, y + 1) === 42) {
    const rows = body(8);
    rows[3][2] = k;
    tree(draw, pieces, x - 2, y - 3, k, rows, 'wildwoodFace', 6.63);
  } else if (k === 49 && at(x + 1, y + 1) === 58) {
    const rows = body(8);
    rows[0][2] = 55;
    rows[1][1] = 54;
    rows[3] = [32, 49, 50, 51, 36];
    rows[4] = [40, 57, 58, 59, 44];
    tree(draw, pieces, x - 1, y - 3, k, rows, 'wildwoodDoor', 6.63);
  }
}

function deadWood(draw, x, y, k, wall) {
  const { rect } = draw;
  if (k === 6) rect(x, y, k, 1, 2, 'wildwoodBranch', 0.21, 0.31, { depth: 2, ...raised });
  else if (k === 30 || k === 254) rect(x, y, k, 2, 1, 'wildwoodBranch', 0.21, 0.31, raised);
  else if (k === 237) rect(x, y, k, 1, 3, 'wildwoodBranch', 0.21, 0.31, { depth: 3, ...raised });
  else if (k === 190) rect(x, y, k, 1, 1, 'wildwoodSedge', 0.57, 0.37, raised);
  else if (k === 215) rect(x, y, k, 1, 1, 'wildwoodRook', 1.43, 0.39);
  else if (k === 189) rect(x, y, k, 1, 1, 'thornBush', 1.1, 0.55);
  else if (k === 36) draw.stamp(x, y, [[36, 37], [44, 45], [54, 55]], 'crookedTree', 4.34, 0.59);
  else if (k === 68) rect(x, y, k, 2, 2, 'crookedTree', 4.34, 0.59);
  else if ((k === 2 || k === 3) && !wall) rect(x, y, k, 1, 1, 'wildwoodWeb', 0.85, 0.47, raised);
}

function farm(draw, x, y, k, wall) {
  const { rect, stamp } = draw;
  if (k === 45) rect(x, y, k, 1, 1, 'wildwoodRock', 0.84, 0.51);
  else if (k === 52 || k === 53) rect(x, y, k, 1, 2, 'wildwoodTower', 2.6, 0.55);
  else if (k === 63 && wall) rect(x, y, k, 1, 3, 'wildwoodFence', 1.96, 0.61, raised);
  else if (k === 102 || k === 118) rect(x, y, k, 2, 2, 'strawGuard', 2.528, 0.57);
  else if (k === 184) stamp(x, y, [[184, 194], [192, 193]], 'hayrick', 2.044, 0.63);
  else if (k === 200) rect(x, y, k, 3, 2, 'wildwoodShed', 2.55, 0.67);
  else if (k === 216 || k === 217) rect(x, y, k, 1, 1, 'wildwoodLogs', 0.8, 0.56);
  else if (k === 195 || k === 203 || k === 204 || k === 211) rect(x, y, k, 1, 1, 'wildwoodSpade', 1.71, 0.35);
  else if (k === 196 || k === 186) rect(x, y, k, 1, 1, 'wildwoodBundle', 0.56, 0.33, k === 186 ? raised : {});
  else if (k === 252) rect(x, y, k, 1, 1, 'wildwoodBox', 0.32, 0.36, raised);
  else if (k >= 128 && k <= 179 && ![131, 132, 133, 135, 139, 140, 141, 147, 148, 149, 155, 156, 157].includes(k))
    rect(x, y, k, 1, 1, 'wildwoodCrop', 0.97, 0.4, raised);
}

function lodge(draw, pieces, x, y, k) {
  const { rect, stamp, at } = draw;
  if (k === 72) {
    // The missing corner is open ground. The skull, ribs, limbs and
    // tail all belong to the same body. Use just the blocked cells as feet.
    const skeleton = Array.from({ length: 7 }, (_, j) =>
      Array.from({ length: 8 }, (_, i) => !j && i === 7 ? null : 72 + 8 * j + i));
    if (!stamp(x, y, skeleton, 'wildwoodBone', 3.52, 0.57, { depth: 7 })) return;
    const p = pieces.at(-1);
    withFeet(p, p.feet.filter(([a, b]) => {
      const f = 72 + a - x + 8 * (b - y);
      return f >= 80 && f !== 86 && f !== 87 && f !== 95 && f !== 117 && f <= 122;
    }));
  } else if (k === 134) {
    stamp(x, y, [[134, 135, 132], [142, 143, 141], [147, 166, 151], [155, 156, 159], [163, 164, 167]],
      'wildwoodCage', 4.58, 0.63, { depth: 2 });
  } else if (k === 49 || k === 50)
    stamp(x, y, [[k], [57], [57]], 'wildwoodGallery', 2.86, 0.71, { depth: 2 });
  else if (k === 35 && at(x, y - 1) === 7)
    stamp(x, y, [[35, 36, 37], [35, 36, 37], [35, 36, 37]], 'wildwoodPorch', 3.85, 0.45, { depth: 3, ...raised });
  else if (k === 17)
    stamp(x, y, [[17], [6], [25]], 'wildwoodWindow', 2.31, 0.52, raised);
  else if (k === 5) rect(x, y, k, 1, 1, 'wildwoodWindow', 2.31, 0.52, raised);
}

export function wildwoodPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  for (const sheet of wildwoodSheets) {
    if (!names.includes(sheet, 5)) continue;
    const draw = tileDrawing(grid, pieces, occupied, sheet, 'wildwood');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = draw.at(x, y);
      if (k < 0) continue;
      const lower = grid.tile(x, y, 0), wall = isWallSide(lower);
      if (sheet === wood) grove(draw, x, y, k, wall);
      else if (sheet === house) lodge(draw, pieces, x, y, k);
      else if (sheet === winter || sheet === harvest) {
        if (sheet === winter && (k === 133 || k === 142 || k === 143) ||
            sheet === harvest && (k === 1 || k === 2 || k === 49))
          oldTrees(draw, pieces, x, y, k, sheet);
        else if (sheet === winter) deadWood(draw, x, y, k, wall);
        else farm(draw, x, y, k, wall);
      } else if (k === 180 || k === 188 || k === 189 || k === 196 || k === 197) {
        draw.rect(x, y, k, 1, 1, 'wildwoodStraw', 0.38, 0.41, raised);
      } else if (blank(k) && !isWallType(lower) && !isWallTop(lower) && lower &&
          (grid.flag(grid.tile(x, y, 2)) & (F.ALL | F.STAR)) === F.ALL &&
          (grid.flag(grid.tile(x, y, 1) || lower) & F.ALL) !== F.ALL)
        draw.rect(x, y, k, 1, 1, 'wildwoodRock', 0.84, 0.63);
    }
  }
}

export function wildwoodTargets(prop, piece) {
  const { x, y, style, high, feet } = piece;
  if (style === 'wildwoodPorch') {
    prop.targets = feet.map(([a, b]) => [a, b, 2.39, high, 0.74]);
    for (const d of [-1, 1]) for (const e of [-1, 1]) prop.targets.push([x + 1.36 * d, y + 1.33 * e, 0, 2.48, 0.153]);
  } else if (style === 'wildwoodBone') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, Math.abs(a - x) <= 1.5 && b <= y + 1 ? high : 1.28, 0.71]);
  } else if (style === 'wildwoodGibbet' || style === 'wildwoodGallows' || style === 'wildwoodHollow' ||
      style === 'wildwoodFace' || style === 'wildwoodDoor') {
    prop.targets = [[x, y, 0, high, 0.79], [x - 1, y, 2.75, high, 1.25], [x + 1, y, 2.75, high, 1.25]];
    if (style === 'wildwoodGallows') prop.targets.push([x + 1.5, y, 0, 3, 0.91]);
  } else if (style === 'strawGuard') prop.targets = [[x, y, 0, high, 0.55]];
}

export function wildwoodMounts(grid, occupied, hidden, mounts) {
  const { w, tileset: { tileset_names: names } } = grid;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const i = y * w + x;
    if (occupied.has(i) || hidden.has(i)) continue;
    const t = grid.tile(x, y, 2), k = t & 255, sheet = names[5 + (t >> 8)];
    if (sheet === grass && blank(k)) {
      // Do not read past the source sheet, paint missing tiles onto the
      // floor or extrude transparent art in front of an existing wall.
      hidden.add(i);
      continue;
    }
    if (!isWallSide(grid.tile(x, y, 0)) || grid.anyPassable(x, y) || mounts.has(i)) continue;
    if (sheet === winter && (k === 2 || k === 3)) {
      hidden.add(i);
      const side = grid.anyPassable(x + 1, y) ? 'E' : grid.anyPassable(x - 1, y) ? 'W' : 'top';
      mounts.set(i, { sheet, tiles: [t], side, bottom: 0.64 });
    } else if (sheet === harvest && (k === 48 || k === 56)) {
      const end = i + w;
      if (k === 48 && grid.valid(x, y + 1) && grid.tile(x, y + 1, 2) === t + 8 &&
          isWallSide(grid.tile(x, y + 1, 0)) && !grid.anyPassable(x, y + 1) &&
          !occupied.has(end) && !hidden.has(end) && !mounts.has(end)) {
        hidden.add(i);
        hidden.add(end);
        mounts.set(end, { sheet, tiles: [t, t + 8], bottom: 0.29, high: 1.65 });
      } else {
        hidden.add(i);
        mounts.set(i, { sheet, tiles: [t], bottom: 0.74 });
      }
    } else if (sheet === house && k === 39) {
      hidden.add(i);
      mounts.set(i, { sheet, tiles: [t], bottom: 1.33 });
    }
  }
}
