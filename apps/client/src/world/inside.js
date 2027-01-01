import { F, isWallType, isWallSide } from './tiles.js';

export const insideSheet = 'Inside_C';

const paired = new Map([
  [168, ['housePlant', 2.19]], [169, ['housePlant', 2.19]], [170, ['parlorTree', 1.89]],
  [171, ['votiveStatue', 2.48]], [184, ['parlorTree', 1.89]], [185, ['parlorTree', 1.89]],
  [187, ['readingStand', 1.32]], [200, ['parlorTree', 1.89]],
]);
const loose = new Map([
  [2, ['teaPot', 0.48]], [37, ['berryCake', 0.6]], [59, ['boundVolume', 0.14]],
  [98, ['coinPouch', 0.48]], [118, ['wrappedGift', 0.8]], [119, ['wrappedGift', 0.8]],
  [125, ['cardPacks', 0.18]],
]);
for (const k of [8, 9, 10, 11, 12, 13, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27, 29, 30, 31, 101, 102, 103])
  loose.set(k, ['cellarService', k >= 101 ? 0.37 : 0.58]);
for (const k of [32, 33, 34, 35, 36, 38, 39, 43, 44, 45, 46, 47, 51, 53, 54])
  loose.set(k, ['supperPlate', 0.31]);
for (const k of [82, 83, 86, 91, 92, 93, 95]) loose.set(k, ['shopSupplies', 0.54]);
for (const k of [104, 105, 106, 107]) loose.set(k, ['produceBasket', 0.71]);
for (const k of [156, 158, 159, 160, 166]) loose.set(k, ['dressForm', k === 156 ? 1.28 : 1.78]);

export function insidePieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(insideSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const at = (x, y) => grid.valid(x, y) && !occupied.has(x + grid.w * y) ? grid.tile(x, y, 2) - base : -1;
  const mask = k => grid.flag(base + k) & (F.STAR | F.ALL);
  const wall = (x, y) => isWallType(grid.tile(x, y, 0)) || isWallType(grid.tile(x, y, 1));
  function place(x, y, pose, [style, high], raised, height = 1) {
    const cells = [], col = [], anchor = [x, y];
    for (let i = 0; i < height; i++) {
      col.push(base + at(x, y - i));
      cells.push([x, y - i]);
      occupied.add(x + grid.w * (y - i));
    }
    pieces.push({ style, pose, model: 'scenery', interior: true, high, w: 1, depth: 1, x, y,
      standKey: 'inside:' + anchor,
      anchor, cells, feet: [anchor], cols: [col], preserveLane: true, onLedge: raised, keepBed: raised,
      flatBase: !raised, foundation: !raised });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0 || k > 255) continue;
    const flags = mask(k);
    // A directional fence belongs to the edge, never the centre of the
    // walkable terrace. Preserve the authored one-way passage beneath it.
    if ([224, 225, 226, 228, 229, 230, 234, 235, 242, 243].includes(k) &&
        !isWallSide(grid.tile(x, y, 0)) && !isWallSide(grid.tile(x, y, 1))) {
      const side = k >= 234;
      if (flags === F.ALL || (side ? flags === (k % 2 ? 4 : 2) : flags & F.STAR))
        place(x, y, k, [side ? 'balconyReturn' : 'gallerySpindles', 1.05], flags !== F.ALL);
      continue;
    }
    if (wall(x, y)) continue;
    const supported = [0, 1].some(z => (grid.flag(grid.tile(x, y, z)) & (F.ALL | F.STAR)) === F.ALL);
    if (paired.has(k - 8) && flags === F.ALL && at(x, y - 1) === k - 8 && mask(k - 8) === F.STAR) {
      place(x, y, k - 8, paired.get(k - 8), supported, 2);
    } else if ((k === 248 || k === 249) && flags === F.ALL && mask(k - 8) === F.ALL &&
        [1, 2].every(d => at(x, y - d) === k - 8 && wall(x, y - d))) {
      place(x, y, k, ['galleryPillar', 3.03], supported, 3);
    } else if (loose.has(k) && (flags === F.ALL || flags === 0 || flags === 4)) {
      // A counter remains independently solid and destructible. Loose
      // glasses with passable flags must not acquire a new obstacle.
      const [style, high] = loose.get(k);
      const stand = !supported && flags === F.ALL && (style === 'berryCake' || style === 'supperPlate' || style === 'cardPacks');
      place(x, y, stand ? k + 256 : k, [style, high + (stand ? 0.62 : 0)], supported || flags !== F.ALL);
    }
  }
}
