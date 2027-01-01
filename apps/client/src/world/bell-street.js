import { F, isA1, isWallType } from './tiles.js';

export const streetSheet = 'ウィンターベル (7)';
const stock = new Map([
  [22, ['snowSack', 0.71]], [33, ['snowSack', 0.71]], [35, ['snowSack', 0.71]],
  [79, ['snowJar', 0.91]], [92, ['snowJar', 0.91]], [98, ['bellStores', 1.05]],
  [99, ['snowBasin', 0.65]], [106, ['snowBasin', 0.65]], [107, ['snowJar', 0.91]],
  [108, ['snowBasin', 0.65]], [135, ['snowCask', 1.14]], [143, ['snowCask', 1.14]],
  [221, ['snowCask', 1.14]],
]);

export function streetSurface(grid, x, y, sheet, tile) {
  if (sheet !== streetSheet || !grid.anyPassable(x, y)) return null;
  const k = tile & 255;
  if (k === 145 && grid.tile(x - 1, y, 2) === tile - 1 && grid.tile(x + 1, y, 2) === tile + 1 &&
      grid.tile(x, y - 1, 2) === tile - 8) return 'open snowy threshold';
  if (k === 12 && grid.tile(x, y, 0) === 4786 && !grid.tile(x - 1, y, 2) && !grid.tile(x + 1, y, 2))
    return 'landing plank';
  return null;
}

export function streetPieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(streetSheet, 5);
  if (layer < 5) return;
  const base = 256 * (layer - 5), at = (x, y) => y * grid.w + x;
  const frame = (x, y) => {
    const tile = grid.tile(x, y, 2);
    return tile && (tile >> 8) + 5 === layer ? tile - base : -1;
  };
  const floor = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const clear = (x, y) => grid.anyPassable(x, y);
  // Dream copies of the same street have blocked paving, sometimes
  // under the whole wagon. Keep that layer and the occupied roof cells.
  // Consume only complete drawings left after the regular shop pass.
  function fit(style, x, y, rows, high, depth = 1, options = {}) {
    const cells = [], feet = [], cols = rows[0].map(() => []), w = cols.length;
    const front = y + rows.length - 1;
    for (let j = rows.length - 1; j >= 0; j--) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, k = rows[j][i];
      if (frame(a, b) !== k || occupied.has(at(a, b))) return;
      cells.push([a, b]);
      cols[i].push(base + k);
      if (b <= front - depth || options.edge && i !== 0) continue;
      if (!floor(a, b) || clear(a, b) !== !!options.open) return;
      feet.push([a, b]);
    }
    // A pottery cart has two shafts pointing east. The covered one
    // faces west. Keep their local origin on the axle, not the handle.
    const pose = options.pose ?? rows[0][0];
    if (style === 'snowCart' || style === 'potteryCart') {
      const a = pose < 0 ? x - 1 : x + w;
      if (frame(a, front) !== (pose < 0 ? 100 : 87) || clear(a, front) || occupied.has(at(a, front))) return;
      cells.push([a, front]);
      feet.push([a, front]);
    }
    const onLedge = options.open || options.lane || feet.every(c =>
      isWallType(floor(...c)) && (grid.flag(floor(...c)) & F.ALL) === F.ALL);
    for (const c of cells) occupied.add(at(...c));
    pieces.push({ style, model: 'scenery', x: x + (options.edge ? 0 : (w - 1) / 2),
      y: front - (depth - 1) / 2, w: options.edge ? 1 : w, depth, cols, cells, feet,
      anchor: feet[0], interior: true, street: true, preserveLane: true, keepBed: true, foundation: true,
      high, radius: 0.74, pose, onLedge: !!onLedge, standKey: 'bell:' + style + ':' + feet[0], ...options });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k < 0 || occupied.has(at(x, y))) continue;
    const below = frame(x, y + 1), ground = floor(x, y);
    if (k === 76 || k === 93) {
      const east = k === 76;
      fit(east ? 'potteryCart' : 'snowCart', x, y, [[k, k + 1, k + 2], [k + 8, k + 9, k + 10]],
        east ? 2.07 : 2.05, 2, { pose: east ? 1 : -1 });
    } else if (k === 109) fit('frostRack', x, y, [[109], [117], [125]], 2.64, 3);
    else if (k === 60) fit('snowCabinet', x, y, [[60], [68]], 2.31, 2);
    else if (k >= 28 && k <= 31) fit('frostPlanter', x, y, [[k]], 1.1);
    else if (stock.has(k)) {
      const [style, high] = stock.get(k);
      fit(style, x, y, [[k]], high, 1, { open: k === 35 });
    } else if (k === 23 && below === 31) {
      // The snowy lip is drawn one row above its plant. If the pot
      // already became a model, give the lip to that same damage owner.
      const plant = pieces.find(p => p.style === 'frostPlanter' && p.x === x && p.y === y + 1);
      if (plant) {
        plant.cells.push([x, y]);
        plant.cols[0].push(base + k);
        occupied.add(at(x, y));
      } else fit('frostPlanter', x, y, [[23], [31]], 1.1);
    } else if (k === 58) fit('bellStores', x, y, [[58, 59]], 1.05);
    else if (k === 6) fit('bellLaundry', x, y, [[6, 7], [14, 15]], 2.66);
    else if (k === 116) fit('bellHook', x, y, [[116], [124]], 2.84);
    else if (k === 120) fit('bellFence', x, y, [[120, 121]], 1.34);
    else if (k === 112) fit('bellFence', x, y, [[112, 113]], 0.98, 1, { open: true });
    else if (k === 114 || k === 115) fit('bellFence', x, y, [[k], [k + 8]], 0.63, 2, { open: true });
    else if (k === 81) fit('bellFence', x, y, [[k]], 0.98, 1, { open: true });
    // Only the roof approach has separate terminal rails. Ordinary
    // crossings already own their full deck and two runs of parapets.
    else if (isWallType(ground) && [0, 2, 16, 18].includes(k) && (k < 16 ? below : frame(x, y - 1)) === (k & 2) + 8 &&
        frame(x + (k & 2 ? -1 : 1), y) === (k < 16 ? 1 : 17))
      fit('bellFence', x, y, [[k]], 1.09, 1, { open: true });
    else if (k === 63) fit('bellArbor', x, y, [[k]], 1.64);
    else if (k === 65) fit('bellBraces', x, y, [[k]], 1.35);
    else if ((k === 48 || k === 49) && below === k + 8 && !isWallType(ground))
      fit('bellBraces', x, y, [[k], [k + 8]], 3.11, 2);
    else if ((k === 56 || k === 57) && !isWallType(ground) && frame(x, y - 1) === k - 8)
      fit('bellBraces', x, y, [[k]], 3.11);
    else if (k === 61 && isWallType(ground)) fit('bellWheel', x, y, [[61]], 2.14, 1, { lane: 1 });
    else if (k === 161 && isWallType(ground)) fit('bellChain', x, y, [[161, 162]], 2.05, 1, { lane: 1 });
    else if (k === 229 && frame(x - 1, y) === 48 && frame(x + 1, y) === 49)
      fit('bellGrate', x, y, [[229]], 2.33, 1, { lane: 2 });
    else if (k === 222) fit('bellGrate', x, y, [[222, 223], [230, 231]], 0.084, 2, { open: true });
    else if (k === 170 && isA1(ground) && isWallType(floor(x, y - 1)))
      fit('bellPorch', x, y, [[k]], 0.49, 1, { anchor: [x, y - 1], onLedge: true });
    else if (k === 212 && isWallType(floor(x, y + 2))) {
      if (y + 3 === grid.h) fit('spire', x, y, [[212], [220], [228]], 4.58);
      else fit('spire', x, y, [[212], [220], [228], [236]], 4.58);
    } else if (k === 216 && clear(x, y + 1) && clear(x + 1, y + 1) &&
        frame(x, y + 3) === 240 && frame(x + 1, y + 3) === 241) {
      // A star crest above a walkable setback cannot become a roof
      // over that lane. Sit the crown on the first solid course.
      fit('bellTurret', x, y, [[216, 217], [224, 225], [232, 233]], 2.21);
    } else if (k === 217 && x === 0 && frame(x, y + 3) === 241)
      fit('bellTurret', x, y, [[217], [225], [233]], 2.21);
    else if (k === 210 && frame(x, y + 4) === 240 && frame(x + 1, y + 4) === 241)
      fit('bellTurret', x, y, [[210, 211], [218, 219], [226, 227], [232, 233]], 4.18);
    else if ((k === 243 || k === 245) && isWallType(ground)) {
      // One copy of the left return ends on a walkable strip.
      fit('bellDrift', x, y, [[k, k + 1], [k + 8, k + 9]], 1.02, 2,
        { edge: k === 243 && clear(x + 1, y + 1) });
    }
  }
}

export function streetTargets(prop, piece) {
  const { style, pose, feet, high, x, y, lane } = piece;
  if (lane) {
    prop.targets = feet.map(([a, b]) => [a, b + lane - 0.5, 0, high, 0.67]);
    prop.supports = feet.map(([a, b]) => [a, b + lane - 1]);
  }
  if (style === 'bellPorch') {
    prop.supports = [piece.anchor];
    prop.targets = [[x, y, 0, high, 0.74], [x, y + 0.41, -0.24, 0.37, 0.5]];
  }
  if (style === 'bellLaundry') prop.targets = [[x, y, 1.26, high, 1.21],
    [x - 0.86, y, 0, high, 0.17], [x + 0.86, y, 0, high, 0.17]];
  if (style === 'bellFence' && piece.open) {
    prop.edgeRail = true;
    const side = pose === 114 ? 0.39 : pose === 115 ? -0.39 : 0;
    prop.targets = feet.flatMap(([a, b]) => [-0.24, 0.24].map(d =>
      [a + (side || d), b + (side ? d : pose < 16 ? -0.39 : 0.39), 0, high, 0.41]));
  }
}
