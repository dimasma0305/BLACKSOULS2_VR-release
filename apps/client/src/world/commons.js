import { F, isWater, isWallType, isWallSide, isWallTop } from './tiles.js';

const mask = F.STAR | F.ALL;
const single = new Map([
  [34, ['parkFern', 0.59]], [40, ['parkSign', 1.65]], [41, ['parkSign', 1.65]],
  [42, ['ivyStump', 0.93]], [43, ['cutStump', 0.74]], [44, ['cutStump', 0.74]], [45, ['axeBlock', 1.36]],
  [48, ['parkSign', 1.65]], [49, ['parkSign', 1.65]],
  [51, ['parkShrub', 1.06]], [52, ['parkShrub', 1.06]], [59, ['parkShrub', 1.06]], [60, ['parkShrub', 1.06]],
  [76, ['parkRock', 0.83]], [77, ['parkRock', 0.24]],
  [93, ['parkTrough', 0.69]], [94, ['parkTrough', 0.96]], [95, ['parkTrough', 0.96]],
  [109, ['parkCactus', 1.22]], [110, ['parkCactus', 1.34]], [111, ['parkCactus', 1.51]],
  [117, ['parkShrub', 0.68]], [118, ['parkFern', 0.49]], [119, ['parkFern', 0.49]],
  [122, ['parkLogs', 0.73]], [126, ['parkShrub', 0.49]], [127, ['parkShrub', 0.49]],
  [148, ['produceBox', 1.01]], [154, ['produceBox', 1.01]], [156, ['produceBox', 1.01]],
]);

// Resolve complete drawings before their single-tile variants. All tests
// run against the original map. Only the renderer's view hides these cells.
export function commonPieces(grid, pieces, occupied, apron) {
  const layer = grid.tileset.tileset_names.indexOf('VXTileB', 5);
  if (layer < 5) return;
  const base = (layer - 5) * 256;
  const at = (x, y) => {
    const t = grid.tile(x, y, 2);
    return t && !occupied.has(index(x, y)) ? t - base : -1;
  };
  const index = (x, y) => x + grid.w * y;
  const flags = k => grid.flag(base + k) & mask;
  const bed = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const mounted = (x, y) => !bed(x, y) || (grid.flag(bed(x, y)) & mask) === F.ALL;
  const row = (k, w) => Array.from({ length: w }, (_, i) => k + i);

  function place(x, y, rows, style, high, options = {}) {
    const w = rows[0].length, cells = [], feet = [], cols = Array.from({ length: w }, () => []);
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, k = rows[j][i];
      if (at(a, b) !== k) return;
      const f = flags(k);
      if (f !== F.ALL && f !== F.STAR && f && !options.directional) return;
      if (options.all || (options.row === undefined ? f === F.ALL : options.row === j)) feet.push([a, b]);
      cells.push([a, b]);
      cols[i].unshift(base + k);
    }
    if (!feet.length) return;
    const start = feet[0][1], end = feet.at(-1)[1];
    const hung = options.open || feet.every(([a, b]) => mounted(a, b));
    for (const [a, b] of cells) occupied.add(index(a, b));
    pieces.push({ style, common: true, model: 'scenery', pose: options.pose ?? rows[0][0],
      x: x + (w - 1) / 2, y: (start + end) / 2, w, depth: end - start + 1,
      cells, feet, cols, anchor: feet[0], high, preserveLane: true, onLedge: hung,
      clearBelow: options.open, keepBed: options.keep, foundation: !options.bank });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0 || k >= 256) continue;
    const below = at(x, y + 1), f = flags(k);
    if (k === 164 && f === F.STAR) {
      // The canopy can overlap the warehouse behind the seller. Leave
      // those walls alone, and keep the original open centre for events.
      const front = at(x, y + 3);
      const side = flags(172);
      if ((front === 160 || front === 184) && (side === F.STAR || side === F.ALL) &&
          [0, 1, 2, 3].every(i => {
            const middle = i === 1 || i === 2;
            return flags(164 + i) === F.STAR && flags(front + 16 + i) === F.ALL &&
              [0, 8].every(j => flags(front + j + i) === (middle ? F.STAR : F.ALL) &&
                flags(172 + j + i) === (middle ? F.STAR : side));
          })) {
        place(x, y, [164, 172, 180, front, front + 8, front + 16].map(t => row(t, 4)),
          front === 160 ? 'draperStall' : 'grocerStall', 4.09);
      }
    } else if (k === 224 && below === 232 && f === F.STAR && flags(232) === F.ALL && !isWallSide(bed(x, y + 1))) {
      place(x, y, [[224], [232]], 'poolStatue', 2.58, { keep: mounted(x, y + 1) });
    } else if (k === 240 && at(x + 1, y) === 241 && at(x + 2, y) === 242 &&
        [10, 8, 12].every((bits, i) => flags(k + i) === bits && isWallTop(bed(x + i, y)) &&
          grid.tile(x + i, y + 1, 0) === 1588 && isWater(grid.tile(x + i, y - 1, 0)))) {
      // A turf landing under the original event. The back and side
      // restrictions live on the top drawing, even after a cut.
      place(x, y, [row(240, 3)], 'turfLanding', 0.17, { all: true, directional: true, open: true, keep: true });
      for (let i = 0; i < 3; i++) apron.set(index(x + i, y), 1588);
    } else if ([245, 252, 255].includes(k) && f === F.ALL &&
        isWater(grid.tile(x, y, 0)) && grid.tile(x, y, 1) >= 2144 && grid.tile(x, y, 1) < 2192) {
      place(x, y, [[k]], 'pondCurb', 0.59);
    } else if (k === 104 && f === 0 && (below === 112 || below === 120)) {
      const frames = below === 120 ? [[104], [120]] : [[104], [112], [120]];
      const open = flags(120) === 0;
      if ((open || flags(120) === F.ALL) && (below === 120 || !flags(112)))
        place(x, y, frames, 'parkBench', 1.23, { all: true, open, pose: frames.length });
    } else if (k === 218 && f === F.STAR && flags(220) === F.STAR && flags(227) === F.ALL && flags(228) === F.ALL) {
      place(x, y, [[218, 220], [227, 228]], 'forkHay', 2.17);
    } else if (k === 214 && !f || (k === 221 || k === 223) && f === F.STAR) {
      const rope = k === 214, shirts = [];
      for (let a = x; a < grid.w; a++) {
        const t = at(a, y + Number(rope));
        if (rope && at(a, y) !== 214 || t < 221 || t > 223 || flags(t) !== F.STAR) break;
        shirts.push(t);
      }
      if (shirts.length >= 2) place(x, y, rope ? [shirts.map(() => 214), shirts] : [shirts],
        'linenLine', 3.27, { open: true, row: Number(rope), pose: shirts.reduce((p, t) => p * 3 + t - 221, 0) });
      else if (rope) place(x, y, [[214]], 'linenLine', 3.27, { open: true, all: true, pose: -1 });
    } else if (k === 84 && f === F.STAR && flags(92) === F.STAR && flags(100) === F.ALL) {
      place(x, y, [[84], [92], [100]], 'parkLantern', 3.26, { row: 2, keep: true });
    } else if ((k === 50 || k === 53) && f === F.STAR && flags(k + 8) === F.ALL) {
      const tall = k === 50 && below === 59 && at(x, y + 2) === 59 && at(x, y + 3) === 58;
      const long = k === 53 && below === 60 && at(x, y + 2) === 61;
      const trunk = tall ? [[50], [59], [59], [58]] : long ? [[53], [60], [61]] : [[k], [k + 8]];
      place(x, y, trunk, 'parkCypress', tall ? 5.44 : long ? 4.14 : 3.12,
        { pose: tall ? 59 : long ? 60 : k, bank: true });
    } else if ((k === 226 || k === 234) && below === 233 && f === F.STAR && flags(233) === F.ALL) {
      place(x, y, [[k], [233]], 'gardenUrn', 2.26, { bank: true });
    } else if (k === 106 && below === 114 && f === F.ALL && flags(114) === F.ALL) {
      place(x, y, [[106], [114]], 'parkLogs', 1.63);
    } else if (k === 68 && at(x + 1, y) === 69 && f === F.ALL && flags(69) === F.ALL) {
      place(x, y, [[68, 69]], 'fallenLog', 1.01, { keep: true });
    } else if (k === 233 && f === F.ALL) {
      place(x, y, [[233]], 'gardenUrn', 1.16, { bank: true });
    } else if ([2, 3, 4, 9, 11, 12].includes(k) && !isWallType(bed(x, y)) && (f === F.STAR || f === F.ALL)) {
      place(x, y, [[k]], 'parkSign', 2.49, { row: 0, open: f === F.STAR });
    } else if (single.has(k) && !isWallSide(bed(x, y)) && (f === F.ALL || !f)) {
      const [style, high] = single.get(k);
      place(x, y, [[k]], style, high, { open: !f, all: true, bank: true });
    }
  }
}

export function commonTargets(p, prop, T) {
  const { style, x, y, w, depth, high, feet } = p;
  if (p.clearBelow) prop.clearBelow = true;
  if (style === 'grocerStall' || style === 'draperStall') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, b === y + (depth - 1) / 2 ? 1.26 : 2.51, 0.72]);
    for (let i = 0; i < w; i++) for (let j = 0; j < depth; j++)
      prop.targets.push([x - 1.5 + i, y - (depth - 1) / 2 + j, 2.59, i === 1 || i === 2 ? high : 3.42, 0.78]);
  } else if (style === 'linenLine') {
    prop.targets = feet.map(([a, b]) => [a, b, p.pose === -1 ? 3 : 2.09, high, 0.69]);
    for (const side of [-1, 1]) prop.targets.push([x + side * (w / 2 - 0.088 / T), y, 0, high, 0.14]);
  } else if (style === 'parkCypress' || style === 'parkLantern') {
    prop.targets = [[x, y, 0, high, 0.22], [x, y, style === 'parkLantern' ? 2.24 : 0.81, high, style === 'parkLantern' ? 0.41 : 0.72]];
    if (depth > 1) for (const [a, b] of feet) prop.targets.push([a, b, 0, 0.86, 0.54]);
  }
}
