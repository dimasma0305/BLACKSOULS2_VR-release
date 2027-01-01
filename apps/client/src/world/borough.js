import { F, isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';
import { cityLandmarks, cityMaterials, cityRoofs } from './townhouses.js';
import { cityFronts, cityMask } from './city-fronts.js';

const wreck = 'TileC_exterior', town = 'City_TileB', tea = 'RoyalTileset-TileC';
const mine = 'VXTileEkaidan', lift = 'InsideChai1', grove = 'do9';
export const boroughSheets = [wreck, town, tea, mine, lift, grove];

// townhouses.js joins a three-column return to the wider dormer. The
// shingles behind that walkable seam are themselves its alignment key.
// They keep their normal terrain owner and must stay in the render grid.
function dormerSupport(grid, x, y) {
  const names = grid.tileset.tileset_names;
  const front = (names.indexOf('City_TileC', 5) - 5) * 256;
  const trim = (names.indexOf('City_TileE', 5) - 5) * 256;
  if (front < 0 || trim < 0 || y + 2 >= grid.h) return false;
  const slot = grid.tile(x, y + 1, 2) - trim - 187;
  return slot >= 0 && slot < 3 && grid.tile(x, y + 2, 2) === front + [26, 27, 29][slot] &&
    !!(grid.flag(trim + 187 + slot) & F.STAR);
}

// Floor art owns the original floor's break/restore range. In particular
// do not replace the VX tracks across water with blocking track meshes.
export function boroughSurface(grid, x, y, t) {
  if (!(t > 0 && t < 1024)) return false;
  const name = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  const flat = !(grid.flag(t) & (F.ALL | F.STAR));
  if (name === town && k === 136 && dormerSupport(grid, x, y)) return 'town dormer support';
  if (name === mine && flat) {
    if (k === 102) return 'plank path';
    if (k === 119) return 'coil of rope';
    if (k >= 125 && k <= 127 || [133, 134, 135, 141, 142, 143, 149, 150, 151, 157, 158].includes(k))
      return 'mine track';
  }
  if (name === lift && flat && [23, 48, 49, 56].includes(k)) return 'floor litter';
  if (name === lift && k === 42) return 'shaft marks';
  if (name === grove && flat && k === 221) return 'fallen leaves';
  return false;
}

// Only the clipped ends of incomplete house drawings are loose pieces.
// Ask the same roof and facade rules that construct whole houses before
// interpreting repeated shingles, upper storeys, or shop signs in isolation.
function reservedTown(grid, occupied) {
  const materials = cityMaterials(grid.tileset.tileset_names), panels = new Map();
  const source = Object.assign(Object.create(grid), {
    tile: (x, y, z) => z === 2 && occupied.has(x + y * grid.w) ? 0 : grid.tile(x, y, z),
  });
  const all = () => true;
  const overhangs = cityLandmarks(source, panels, materials, all);
  cityRoofs(source, panels, materials, all, overhangs);
  const fronts = cityFronts(source, panels, all);
  const taken = new Set(occupied);
  for (const key of panels.keys()) taken.add(key);
  for (const key of fronts.keys()) taken.add(key);
  for (const key of overhangs) taken.add(key);
  return taken;
}

function highStreet({ at, stamp, rect }, x, y, k) {
  if (cityMask(town, k)) return;
  if (k === 106) {
    rect(x, y, k, 4, 3, 'boroughPorch', 3.42, 0.713, { depth: 3, onLedge: true });
  } else if ([64, 73, 80, 88, 105].includes(k)) {
    rect(x, y, k, 1, 1, 'boroughTrade', 2.086, 0.179);
  } else if (k === 134) rect(x, y, k, 2, 7, 'boroughGable', 5.92, 0.74, { depth: 5 });
  else if (k === 1 && at(x + 1, y) === 2)
    stamp(x - 1, y, [[null, 1, 2], [8, 9, 10], [16, 17, 18]], 'boroughGable', 4.421, 0.74, { depth: 2 });
  else if (k === 74)
    stamp(x - 1, y, [[null, 74], [81, 82], [89, 90], [97, 98]],
      'boroughStair', 3.51, 0.72, { depth: 4 });
  else if ([1, 2, 136].includes(k) || k >= 51 && k <= 55 || k === 59 || k >= 200 && k <= 207) {
    const rows = k === 202 && at(x, y + 3) === 226 && at(x, y + 2) === 218 ? 4 :
      (k >= 51 && k <= 55 || k >= 200) && at(x, y + 1) === k + 8 ? 2 : 1;
    rect(x, y, k, 1, rows, 'boroughEave', rows === 4 ? 4.37 : 3.35, 0.75, { depth: rows });
  }
}

function flotsam({ stamp, rect }, x, y, k) {
  const pair = (w, h, style, high, radius, depth = h) =>
    rect(x, y, k, w, h, 'borough' + style, high, radius, { depth });
  if (k === 23) pair(1, 2, 'Well', 1.287, 0.674);
  if (k === 25 || k === 64 || k === 120) pair(2, 1, 'Rail', k === 120 ? 1.94 : 1.322, 0.23);
  if (k === 30) pair(1, 1, 'Box', 1.112, 0.625);
  if (k === 40 || k === 41) pair(1, 3, 'Timber', 1.138, 0.265);
  if (k === 44) pair(3, 2, 'Hedge', 2.17, 0.759);
  if (k === 47) pair(1, 2, 'Briar', 1.96, 0.381);
  if (k === 50) pair(2, 1, 'Box', 1.112, 0.625);
  if (k === 60) pair(1, 2, 'Wheel', 1.392, 0.581);
  if (k === 61) pair(1, 1, 'Hay', 0.891, 0.581);
  if (k === 92 || k === 108 || k === 191) pair(1, 1, 'Urn', 1.096, 0.442);
  if (k === 96) pair(2, 2, 'Arch', 3.574, 0.42);
  if (k === 98 || k === 99 || k === 106) pair(1, 1, 'Sack', 0.813, 0.391);
  if (k === 100 || k === 168 || k === 171) pair(k === 168 ? 2 : 1, 1, 'Timber', 1.138, 0.266);
  if (k === 101) pair(3, 1, 'Wain', 1.469, 0.74);
  if (k === 109) pair(1, 3, 'Stakes', 2.456, 0.481);
  if (k === 133) pair(2, 2, 'Net', 1.947, 0.185, 1);
  if (k === 135 || k === 143) pair(1, 1, 'Drum', k === 143 ? 0.706 : 1.112, 0.543);
  if (k === 150) pair(1, 3, 'Chain', 1.11, 0.225);
  if (k === 161) pair(2, 1, 'Chain', 1.11, 0.225);
  if (k === 189) stamp(x, y, [[189, 190, null], [197, 198, 199], [205, 206, 207], [213, 214, 215]],
    'boroughCrane', 4.28, 0.732);
  if (k === 210 || k === 212) pair(1, 4, 'Spire', k === 210 ? 4.884 : 4.322, 0.711);
  if (k === 221 || k === 229) pair(1, 1, 'Merlon', 1.412, 0.612);
  if (k === 222) pair(2, 2, 'Grate', 0.093, 0.75);
}

function refreshment({ at, stamp, rect }, x, y, k) {
  const item = (name, high, radius, w = 1, h = 1) =>
    rect(x, y, k, w, h, 'borough' + name, high, radius);
  if (k === 0 || k === 2) rect(x, y, k, 2, 3, 'boroughWardrobe', 2.793, 0.737, { depth: 2 });
  if (k === 24 || k === 32) item('Hat', 0.518, 0.439);
  if (k === 26) item('Coat', 1.923, 0.406, 1, 2);
  if (k === 31) item('Hanger', 1.843, 0.2);
  if (k === 45 || k === 46) item('Plant', k === 46 ? 1.976 : 1.201, 0.447, 1, k === 46 ? 2 : 1);
  if (k === 80 || k === 88 || k === 89) item('Book', k === 80 ? 0.172 : 0.26, 0.429);
  if (k === 130) item('Cupboard', 2.698, 0.724, 2, 3);
  if ([136, 137, 144, 145, 152, 153, 160, 161, 168, 169, 170, 177, 178].includes(k))
    item('Dish', [144, 152, 160, 168, 169].includes(k) ? 0.336 : 0.198, 0.428);
  if ([142, 143, 150, 166].includes(k)) item('Bottles', 0.798, 0.41);
  if (k === 156) stamp(x - 1, y, [[null, 156], [154, 164], [162, 163]],
    'boroughCupboard', 2.698, 0.712);
  if (k === 154) item('Cupboard', 2.698, 0.706, 1, 2);
  if (k === 172) item('Sack', 0.813, 0.473);
  if (k === 173 && at(x, y + 1) === 181) item('Sack', 1.186, 0.464, 1, 2);
}

function underground({ rect }, x, y, k) {
  if (k === 101 || k === 103) rect(x, y, k, 1, 1, 'boroughWalkway', 0.883, 0.227);
  if (k === 5 || k === 13) rect(x, y, k, 1, 1, 'boroughFungus', 0.617, 0.381);
  if (k === 16 || k === 20) rect(x, y, k, 1, 1, 'boroughRocks', 0.916, 0.462);
  if (k === 21) rect(x, y, k, 1, 2, 'boroughStalagmite', 1.897, 0.472);
}

function elevator({ rect, stamp }, x, y, k, grid) {
  if (k === 10) rect(x, y, k, 1, 1, 'boroughPanel', 1.333, 0.266);
  if (k === 16) rect(x, y, k, 2, 2, 'boroughDesk', 1.083, 0.712);
  if (k === 34) rect(x, y, k, 2, 1, 'boroughShelf', 1.428, 0.388);
  if (k === 44) rect(x, y, k, 1, 1, 'boroughBox', 1.112, 0.623);
  if (k === 55 || k === 57 || k === 63)
    rect(x, y, k, 1, 1, 'boroughBottles', 0.798, 0.424);
  if (k === 69) rect(x, y, k, 1, 2, 'boroughPortal', 2.624, 0.163, { depth: 2 });
  if (k === 101 && grid.anyPassable(x, y))
    stamp(x, y, [[101], [70], [78]], 'boroughPortal', 3.175, 0.163, { depth: 3 });
  if (k === 132 || k === 133) rect(x, y, k, 1, 2, 'boroughBaluster', 1.415, 0.29, { depth: 2 });
  if (k === 144) rect(x, y, k, 1, 1, 'boroughFrame', 2.627, 0.182);
  if (k === 197) rect(x, y, k, 2, 2, 'boroughWindow', 2.299, 0.184, { depth: 2 });
}

function fitFootprint(grid, piece) {
  // Some drawers, arch feet and wardrobe shadows extend into an open
  // aisle. Only the solid part is the footprint, never the perspective lip.
  const solid = piece.feet.filter(([a, b]) => !grid.anyPassable(a, b));
  if (solid.length) {
    piece.feet = solid;
    piece.anchor = solid[0];
    if (piece.style === 'boroughWardrobe' || piece.style === 'boroughArch') {
      piece.y = piece.anchor[1];
      piece.depth = 1;
    }
  }
  if (!solid.length || piece.feet.every(([x, y]) => isWallType(grid.tile(x, y, 0)) || grid.isTableTop(x, y)))
    piece.onLedge = piece.keepBed = true;
  if (!piece.onLedge) piece.flatBase = true;
}

export function boroughPieces(grid, pieces, occupied) {
  for (const sheet of boroughSheets) {
    if (!grid.tileset.tileset_names.includes(sheet)) continue;
    const reserved = sheet === town ? reservedTown(grid, occupied) : occupied;
    const drawing = tileDrawing(grid, pieces, reserved, sheet, 'borough');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = drawing.at(x, y);
      if (k < 0) continue;
      const n = pieces.length;
      if (sheet === wreck) flotsam(drawing, x, y, k);
      if (sheet === town && !(k === 136 && dormerSupport(grid, x, y))) highStreet(drawing, x, y, k);
      if (sheet === tea) refreshment(drawing, x, y, k);
      if (sheet === mine) underground(drawing, x, y, k);
      if (sheet === lift) elevator(drawing, x, y, k, grid);
      if (sheet === grove && (k === 222 || k === 223))
        drawing.rect(x, y, k, 1, 1, 'boroughSprout', k === 222 ? 0.283 : 0.484, 0.185);
      if (pieces.length === n) continue;
      const piece = pieces.at(-1);
      fitFootprint(grid, piece);
      if (reserved !== occupied) for (const [a, b] of piece.cells) occupied.add(a + b * grid.w);
    }
  }
}

export function boroughTargets(prop, { x, y, style, pose, high, feet }) {
  if (style === 'boroughCrane') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, 1.89, 0.716]);
    prop.targets.push([x + 0.67, y, 1.774, high, 0.408], [x - 0.36, y, 2.73, high, 0.719],
      [x - 0.986, y, 1.03, 3.973, 0.369]);
  }
  if (style === 'boroughPorch')
    prop.targets = feet.map(([a, b]) => [a, b, 2.21, high, 0.779]);
  if (style === 'boroughPortal' || style === 'boroughArch') {
    const dx = style === 'boroughArch' ? 0.887 : 0.417;
    prop.targets = [-1, 1].map(side => [x + dx * side, y, 0, high, 0.18]);
    prop.targets.push([x, y, 2.164, high, 0.749]);
  }
  if (style === 'boroughWalkway') {
    const a = x + (pose === 101 ? 0.35 : -0.35);
    prop.targets = [-1, 0, 1].map(j => [a, y + j / 3, 0, high, 0.268]);
  }
  if (style === 'boroughRail' || style === 'boroughChain' || style === 'boroughBaluster')
    prop.targets = feet.flatMap(([a, b]) => [-1, 0, 1].map(j =>
      pose === 150 ? [a, b + j / 3, 0, high, 0.25] : [a + j / 3, y, 0, high, 0.25]));
  if (['boroughBox', 'boroughSack', 'boroughUrn', 'boroughDrum', 'boroughDesk', 'boroughCupboard',
    'boroughPlant', 'boroughBottles', 'boroughDish', 'boroughGrate'].includes(style))
    prop.seatHeight = high;
}
