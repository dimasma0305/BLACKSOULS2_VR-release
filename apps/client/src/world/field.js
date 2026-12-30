import { F, autotileKind, isRoof, isWallSide, isWallTop, isWater } from './tiles.js';
import { gardenTile } from './garden.js';

// A complete drawing can live on grass in one district and on top of
// a passable A4 bank in another. Only the drawing owns the prop.
const standing = new Map([
  [87, ['parkFern', 0.59]], [100, ['oldStump', 0.54, 5]], [102, ['wildBush', 1.04]],
  [105, ['hollowStump', 0.41]], [132, ['snowSack', 0.73]], [133, ['snowJar', 0.95]],
  [134, ['snowCask', 1.15]], [135, ['frostCrate', 1.31]], [142, ['snowSign', 1.58]],
  [156, ['frostStump', 0.85]], [159, ['winterRock', 1.16]], [160, ['snowman', 1.89]],
  [162, ['fallenPine', 0.63]], [164, ['frostBush', 0.86]], [166, ['frostBush', 0.86]],
  [167, ['ochreRock', 1.21]], [173, ['dwarfPalm', 1.69]], [177, ['thornBush', 1.15]],
  [179, ['oldStump', 0.66, 13]], [181, ['hydrangea', 0.96]], [182, ['parkFern', 0.59, 34]],
  [185, ['snowBundle', 0.91]], [202, ['parkFern', 0.59, 34]],
]);
const low = new Map([
  [110, ['fieldGreens', 0.34]], [111, ['fieldGreens', 0.34]], [148, ['snowStones', 0.094]],
  [154, ['frostGrass', 0.36]], [163, ['parkRock', 0.24, 77]], [170, ['toadstools', 0.33]], [171, ['toadstools', 0.33]],
  [175, ['parkFern', 0.49]],
]);

// A5 can be the solid face of a cliff. Apply the climbing foliage
// to the exposed course only, without replacing a whole bank with a prop.
export function fieldBank(grid, x, y, tile) {
  const k = tile & 255;
  if (k !== 87 && !(k >= 192 && k <= 195 || k >= 200 && k <= 203)) return false;
  const base = grid.tile(x, y, 0);
  return base >= 1536 && base < 2048 && (grid.flag(base) & F.ALL) === F.ALL;
}

// A blocked A5 drawing can be either a thick cliff or a narrow root
// standing in front of one. Only the finished elevation graph can say
// which it is. Leave vertical courses to fitWall and keep floor plants
// out of the generic upright stack pass.
export function bankPlant(grid, x, y, tile, flat, pieces, consumed) {
  if (!fieldBank(grid, x, y, tile) || (grid.flag(tile) & (F.ALL | F.STAR)) !== F.ALL) return;
  const k = tile & 255, i = x + y * grid.w, cells = [[x, y]], col = [tile];
  const vine = k >= 192 && k <= 194;
  if (vine && grid.tile(x, y + 1, 2) === tile + 8 && flat(x, y + 1) &&
      fieldBank(grid, x, y + 1, tile + 8) && (grid.flag(tile + 8) & (F.ALL | F.STAR)) === F.ALL) {
    cells.push([x, y + 1]);
    col.unshift(tile + 8);
    consumed[i + grid.w] = 1;
  }
  consumed[i] = 1;
  const depth = cells.length;
  pieces.push({ model: 'scenery', interior: true, style: vine ? 'bankRoots' : 'parkFern',
    high: vine ? depth + 0.27 : 0.59, pose: vine ? k + depth * 8 : 34, x, y: y + (depth - 1) / 2,
    anchor: cells[0], feet: cells, cells, cols: [col], w: 1, depth });
}

export function fieldPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('Outside_B', 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256, index = (x, y) => x + y * grid.w;
  const at = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(index(x, y))) return -1;
    const t = grid.tile(x, y, 2);
    return t && t >> 8 === slot - 5 ? t - offset : -1;
  };
  const base = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const flags = k => grid.flag(offset + k) & (F.ALL | F.STAR);
  function claim(style, high, pose, cells, feet, w = 1, depth = 1, onLedge = false) {
    const cols = Array.from({ length: w }, () => []);
    for (const [x, y] of cells) {
      cols[x - cells[0][0]].unshift(grid.tile(x, y, 2));
      occupied.add(index(x, y));
    }
    const [x, y] = feet[0];
    pieces.push({ style, high, pose, cells, feet, cols, w, depth, anchor: feet[0],
      x: x + (w - 1) / 2, y: y + (depth - 1) / 2, model: 'scenery', interior: true,
      foundation: true, fieldProp: true, preserveLane: true, keepBed: onLedge, onLedge });
  }
  function tent(x, y, k) {
    const cells = [], feet = [], snow = k === 232;
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      const a = x + i, b = y + j, frame = k + 8 * j + i;
      const door = j === 2 && i === 1;
      if (at(a, b) !== frame || flags(frame) !== (!j ? F.STAR : door ? 0 : F.ALL)) return;
      const bed = base(a, b);
      if (!bed || (snow ? !isRoof(bed) : isWallSide(bed) || grid.flag(bed) & F.ALL)) return;
      cells.push([a, b]);
      if (j && !door) feet.push([a, b]);
    }
    claim('campTent', 3.24, k, cells, feet, 3, 2, snow);
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 208 || k === 232) {
      tent(x, y, k);
      continue;
    }
    const bed = base(x, y), f = flags(k), cell = [[x, y]];
    if (!bed || isWallSide(bed) || grid.isTableTop(x, y)) continue;
    // The meadow already batches the dry grass. The sewer uses this
    // drawing on wet ground, which the meadow deliberately skips.
    if (k === 154 && gardenTile(grid, x, y, k + offset)) continue;
    if (k === 160 && !isWallTop(bed)) continue;
    if (k >= 189 && k <= 191 && f === F.ALL && isWater(grid.tile(x, y, 0))) {
      claim('fieldLily', 0.29, k, cell, cell, 1, 1, true);
      continue;
    }
    if ((k === 144 || k === 64 || k === 66) && f === F.ALL && (isRoof(bed) || isWallTop(bed))) {
      claim('roofFlue', 1.24, k, cell, cell, 1, 1, true);
      continue;
    }
    if (isRoof(bed) || (grid.flag(bed) & F.ALL) === F.ALL) continue;
    if (k === 157 && f === F.STAR && at(x, y + 1) === 158 && at(x, y + 2) === 165 &&
        flags(158) === F.ALL && flags(165) === F.ALL && isWallTop(bed) &&
        [1, 2].every(j => autotileKind(base(x, y + j)) === autotileKind(bed) && !(grid.flag(base(x, y + j)) & F.ALL))) {
      const feet = [[x, y + 1], [x, y + 2]];
      claim('snowFir', 4.25, k, [...cell, ...feet], feet, 1, 2);
    } else if (k === 194 && f === F.ALL) {
      const paired = at(x, y + 1) === 202 && flags(202) === F.ALL && base(x, y + 1) &&
        !(grid.flag(base(x, y + 1)) & F.ALL) && !isWallSide(base(x, y + 1));
      if (paired) cell.push([x, y + 1]);
      claim('beanVine', paired ? 2.32 : 1.32, cell.length, cell, cell, 1, cell.length);
    } else {
      const plan = f === F.ALL ? standing.get(k) : !f && low.get(k);
      if (plan) claim(plan[0], plan[1], plan[2] ?? k, cell, cell, 1, 1, !f || !!(grid.flag(bed) & F.ALL));
    }
  }
}
