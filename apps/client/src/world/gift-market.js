import { F, isWallType } from './tiles.js';

export const giftSheet = '古い羊の店２';
const regular = (start, width, height) => Array.from({ length: height }, (_, j) =>
  Array.from({ length: width }, (_, i) => start + j * 8 + i));

// The shop uses three different positions for its front counter.
// Each drawing lists the actual frames. A null corner belongs to the
// neighbouring sack or stump and must keep its own destruction state.
const plan = new Map();
function add(style, pattern, mask, high, radius = 0.72) {
  const first = pattern[0][0];
  if (!plan.has(first)) plan.set(first, []);
  plan.get(first).push({ style, pattern, mask, high, radius });
}
for (const k of [132, 134]) add('frostOrchard', regular(k, 2, 3), ['^^', '##', '##'], 3.67);
for (const k of [152, 154, 156, 158]) add('giftFir', regular(k, 2, 3), ['^^', '##', '##'], 3.87);
add('snowBed', regular(136, 2, 2), ['##', '##'], 0.54);
add('hollyLamp', regular(176, 2, 2), ['^^', '.#'], 3.04, 0.34);
add('hollyLamp', regular(178, 2, 2), ['^^', '#.'], 3.04, 0.34);
add('hollyLamp', regular(180, 1, 2), ['^', '#'], 2.75, 0.4);
add('hollyLamp', regular(181, 1, 2), ['^', '#'], 2.75, 0.4);
add('snowBooth', [[67, 68, 69, 70, 71], [75, 232, 233, 234, 79], [83, 240, 241, 242, 87], [null, 248, 249, 250, 95]],
  ['^^^^^', '^###^', '^###^', ' ###.'], 4.27);
add('snowBooth', [[35, 99, 100, 101, 39], [43, 107, 108, 109, 47], [51, 115, 116, 117, 55], [59, 123, 124, 125, 63]],
  ['^^^^^', '^###^', '^###^', '.###.'], 4.27);
add('snowBooth', [...regular(35, 5, 3), [null, 60, 61, 62, 63]],
  ['^^^^^', '^^^^^', '^^.^^', ' ###.'], 4.27);
add('giftWindow', regular(182, 2, 3), ['##', '##', '##'], 3.55);
add('giftWindow', regular(230, 2, 4), ['##', '##', '##', '#.'], 4.02);
add('giftWindow', regular(235, 3, 3), ['###', '###', '.##'], 3.69);
add('snowBooth', regular(96, 3, 4), ['^^^', '###', '###', '###'], 4.27);

export function giftPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(giftSheet, 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256, at = (x, y) => x + grid.w * y;
  const fit = (x, y, { style, pattern, mask, high, radius }) => {
    const width = pattern[0].length, end = y + pattern.length - 1;
    if (!grid.valid(x + width - 1, end)) return;
    const cells = [], feet = [], cols = Array.from({ length: width }, () => []);
    const shop = style === 'giftWindow', booth = style === 'snowBooth';
    for (const [j, row] of pattern.entries()) for (const [i, k] of row.entries()) {
      if (k == null) continue;
      const a = x + i, b = y + j, t = k + offset, flag = mask[j][i];
      if (occupied.has(at(a, b)) || grid.tile(a, b, 2) !== t ||
          (grid.flag(t) & (F.STAR | F.ALL)) !== (flag === '^' ? F.STAR : flag === '#' ? F.ALL : 0)) return;
      if (shop && (b !== end) !== isWallType(grid.tile(a, b, 0))) return;
      if (flag === '#' && (b === end || !shop)) feet.push([a, b]);
      cells.push([a, b]);
      cols[i].unshift(t);
    }
    for (const cell of cells) occupied.add(at(...cell));
    const depth = end - feet[0][1] + 1;
    const lamp = style === 'hollyLamp', pose = booth ? pattern[0][1] : pattern[0][0];
    pieces.push({ style, model: 'scenery', interior: true, gift: true, pose, high, radius,
      x: lamp ? feet[0][0] : x + (width - 1) / 2, y: end - (depth - 1) / 2,
      w: booth ? 3 : lamp ? 1 : width, depth, cells, feet, cols,
      anchor: feet[0], preserveLane: true, foundation: true, standKey: 'gift:' + cells[0] });
    return true;
  };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const shapes = plan.get(grid.tile(x, y, 2) - offset);
    if (shapes) for (const shape of shapes) if (fit(x, y, shape)) break;
  }
}

export function giftTargets(prop, piece) {
  const { x, y, style, high, pose, depth } = piece;
  if (style === 'hollyLamp' && pose < 180)
    prop.targets.push([x + (pose === 176 ? -0.8 : 0.8), y, 2.29, high, 0.53]);
  if (style === 'snowBooth') {
    for (const side of [-1, 1]) for (let j = 0; j < depth; j++)
      prop.targets.push([x + 1.68 * side, y - (depth - 1) / 2 + j, 2.85, 3.54, 0.35]);
  }
  if (style === 'giftWindow' && pose !== 182)
    prop.targets.push([x + (pose === 230 ? 0.5 : -1), y, high - 0.49, high, 0.66]);
}
