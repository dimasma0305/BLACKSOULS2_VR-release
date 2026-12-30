import { F, isWallSide, isWallTop, isA2, isRoof } from './tiles.js';

const bits = F.ALL | F.STAR;
const singles = new Map([
  [5, ['caveCaps', 0.31]], [13, ['caveCaps', 0.93]],
  [16, ['caveShale', 0.32]], [18, ['crystalCluster', 1.37]], [20, ['caveShale', 1.17]],
  [24, ['caveShale', 0.63]], [26, ['crystalCluster', 1.37]], [28, ['scatteredBones', 0.43]],
  [105, ['oreTray', 0.84]], [106, ['oreTray', 0.84]], [113, ['bullion', 0.72]],
  [114, ['beamPile', 0.92]], [119, ['deckCoil', 0.23]], [159, ['crossBeams', 0.55]],
  [174, ['slateChips', 0.16]], [203, ['mossCapital', 1.11]],
  [211, ['mossCapital', 0.81]], [213, ['slateChips', 0.67]],
  [238, ['seaChest', 1.19]], [240, ['seaChest', 1.03]], [241, ['seaChest', 1.09]],
  [249, ['lostHarness', 1.08]],
]);

// Each row grows down the map. The blocked courses carry the weight.
// The caps of an arch may overlap walls or animated event pages.
export function cryptPieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf('VXTileE', 5);
  if (layer < 5) return;
  const base = 256 * (layer - 5);
  const key = (x, y) => x + y * grid.w;
  const at = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(key(x, y))) return -1;
    const t = grid.tile(x, y, 2);
    return t && (t >> 8) === layer - 5 ? t - base : -1;
  };
  const bed = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const flags = k => grid.flag(base + k) & bits;
  const row = (k, w) => Array.from({ length: w }, (_, i) => k + i);

  function claim(x, y, frames, style, high, options = {}) {
    const w = frames[0].length, cols = Array.from({ length: w }, () => []), cells = [], feet = [];
    for (let j = 0; j < frames.length; j++) for (let i = 0; i < w; i++) {
      const k = frames[j][i], a = x + i, b = y + j;
      if (k == null) continue;
      if (at(a, b) !== k) return;
      const f = flags(k);
      const required = options.flag ? options.flag(i, j, k) : options.open ? 0 : F.ALL;
      if (f !== required) return;
      cols[i].unshift(base + k);
      cells.push([a, b]);
      if (options.foot ? options.foot(i, j, k) : f === F.ALL || options.open) feet.push([a, b]);
    }
    if (!feet.length) return;
    const start = feet[0][1], end = feet.at(-1)[1];
    for (const [a, b] of cells) occupied.add(key(a, b));
    pieces.push({ style, model: 'scenery', crypt: true, pose: options.pose ?? frames[0][0], cells, feet, cols,
      anchor: options.anchor || feet.at(-1), x: x + (w - 1) / 2, y: options.anchor?.[1] ?? (start + end) / 2,
      w, depth: end - start + 1,
      high, preserveLane: true, keepBed: options.keep, foundation: true, boardFloor: options.bank,
      onLedge: options.open || options.hung, clearBelow: options.open });
  }

  function arcade(x, y) {
    const caps = [], course = [], foot = [], plinth = [];
    let posts = 0;
    for (let i = 0; i < 9; i++) {
      const a = x + i, k = at(a, y), mid = at(a, y + 1);
      if (k < 176 || k > 178 || ![179, 180, 184, 185, 186, 208].includes(mid)) break;
      const lower = at(a, y + 2), last = at(a, y + 3);
      const post = mid === 179 ? 187 : mid === 180 ? 188 : mid === 185 ? 193 : 0;
      if (post && lower !== post) return;
      if (post) posts |= 1 << i;
      caps.push(k); course.push(mid);
      foot.push(post || (lower === 192 || lower === 194 ? lower : null));
      plinth.push(post && last === post + 8 || !post && (last === 194 || last === 202) ? last : null);
      if (mid === 180 || k === 178) break;
    }
    // Two complete returns also occur as isolated, broken ends.
    const w = caps.length, left = course[0] === 179, right = course.at(-1) === 180;
    const short = w === 2 && (left && course[1] === 186 || right && course[0] === 184);
    const span = course.slice(1, -1).join(',');
    if (!(short || left && right && ['186,184', '186,208,184', '186,184,186,184,185,186,184'].includes(span))) return;
    if (caps[0] === 178 || caps.at(-1) === 176 || caps.slice(1, -1).some(k => k !== 177)) return;
    if (short && isWallSide(bed(x + Number(right), y + 2))) return;
    claim(x, y, [caps, course, foot, plinth], 'cryptArc', 4.52, {
      pose: posts, bank: true, flag: (i, j, k) => j < 2 ? F.STAR : [192, 194, 202].includes(k) ? 0 : F.ALL,
    });
  }

  // A solitary pier can already have been claimed by the masonry pass.
  // Keep its exact footprint, and attach both returns to the same owner.
  function centerPier(x, y) {
    if (at(x + 2, y) !== 178 || at(x + 2, y + 1) !== 186 ||
        at(x, y + 2) !== 192 || at(x + 2, y + 2) !== 194 ||
        [176, 178, 184, 186].some(k => flags(k) !== F.STAR) || flags(192) || flags(194)) return;
    const p = pieces.find(p => p.style === 'mossWall' && p.x === x + 1 && p.y === y + 2.5 &&
      p.cols[0].length === 4 && p.cols[0].every((t, j) => t === base + 201 - j * 8));
    if (!p) return;
    Object.assign(p, { style: 'cryptArc', pose: 2, w: 3, crypt: true, high: 4.52, anchor: [x + 1, y + 3] });
    p.cols = [[192, 184, 176].map(k => base + k), p.cols[0], [194, 186, 178].map(k => base + k)];
    for (const a of [x, x + 2]) for (let b = y; b <= y + 2; b++) {
      p.cells.push([a, b]);
      occupied.add(key(a, b));
    }
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    const b = bed(x, y), below = at(x, y + 1), f = flags(k);
    const upper = { flag: (i, j) => j ? F.ALL : F.STAR, bank: true };
    if (k >= 176 && k <= 178 && (below === 179 || below === 184)) {
      arcade(x, y);
      if (occupied.has(key(x, y))) continue;
    }
    if (k === 176 && below === 208 && b === 1589 && bed(x, y + 1) === b &&
        pieces.some(p => p.style === 'pondPier' && p.x === x - 1 && p.cells[0][1] === y) &&
        pieces.some(p => p.style === 'pondPier' && p.x === x + 1 && p.cells[0][1] === y)) {
      claim(x, y, [[k], [208]], 'gateCrown', 3.73,
        { flag: () => F.STAR, foot: (i, j) => j === 1, hung: true, keep: true, anchor: [x, y + 3] });
    } else if (k === 176 && below === 184) {
      centerPier(x, y);
    } else if (k === 178 && below === 180 && isWallSide(b) && bed(x, y + 3) === 1555) {
      claim(x, y, [[178], [180], [188], [196]], 'cryptArc', 4.52,
        { pose: 1, flag: (i, j) => j < 2 ? F.STAR : F.ALL, foot: (i, j) => j === 3 });
    } else if (k >= 130 && k <= 132 && below === k + 8 && !isWallSide(bed(x, y + 1))) {
      claim(x, y, [[k], [below]], 'cryptRail', 1.55, upper);
    } else if (k === 146) {
      claim(x, y, [row(146, 3), row(154, 3)], 'memorialSlab', 2.91, upper);
    } else if ([17, 19, 21, 160, 161, 204].includes(k) && below === k + 8 && !isWallSide(bed(x, y + 1))) {
      const [style, high] = k === 160 ? ['shrine', 2.74] : k === 161 ? ['pillar', 2.69] :
        k === 204 ? ['splinterColumn', 2.48] : k === 19 ? ['crystal', 2.32] : ['caveShale', 2.62];
      claim(x, y, [[k], [below]], style, high, upper);
    } else if (k === 162 && f === F.ALL && b === 1544 && grid.tile(x, y - 1, 2) === base + 170) {
      claim(x, y, [[k]], 'coffin', 1.91);
    } else if (k === 80 && b === 1571) {
      claim(x, y, [row(80, 3), row(88, 3), row(96, 3)], 'treasureMound', 2.82);
    } else if (k === 99 && at(x, y + 1) === 107 && flags(107) === F.ALL && isA2(b)) {
      claim(x, y, [[99, 100], [107, 108], [115, 116]], 'wreckDeck', 1.47);
    } else if (k === 101 && flags(102) === F.ALL && isA2(b)) {
      claim(x, y, [[101, 102, 103], [109, 110, 111]], 'wreckDeck', 1.47);
    } else if (k === 222 && below === 230 && !isWallSide(bed(x, y + 1))) {
      claim(x, y, [[222], [230]], 'decayedShelf', 2.63, { foot: (i, j) => j === 1, bank: true });
    } else if (k === 223 && !b && !bed(x, y + 1)) {
      claim(x, y, [[223], [231]], 'ruinCasement', 2.85);
    } else if (k === 228 && b === 5936) {
      claim(x, y, [[228, 229], [236, 237]], 'clothCounter', 2.81, { bank: true });
    } else if (k === 242 && b === 1555) {
      claim(x, y, [[242], [250]], 'displayHarness', 2.49, upper);
    } else if ([135, 142, 157, 158].includes(k) && !f && !isWallSide(b)) {
      claim(x, y, [[k]], 'mineTrack', 0.12, { open: true, keep: true });
    } else if (k === 255 && !f && !isWallSide(b)) {
      claim(x, y, [[k]], 'looseNotes', 0.051, { open: true, keep: true });
    } else if (singles.has(k) && !isWallSide(b) && (!isRoof(b) || k === 119 || k === 114) &&
        (f === F.ALL || !f && [5, 16, 119, 174].includes(k))) {
      const [style, high] = singles.get(k);
      claim(x, y, [[k]], style, high, { bank: isWallTop(b), open: !f });
    }
  }
}

export function cryptTargets(p, prop) {
  const { x, y, w, style, pose, high, feet } = p;
  if (p.clearBelow) prop.clearBelow = true;
  if (style === 'cryptArc') {
    for (let i = 0; i < w; i++) if (!(pose & (1 << i)))
      prop.targets.push([x + i - (w - 1) / 2, y, 2.47, high, 0.75]);
  } else if (style === 'gateCrown') {
    prop.clearBelow = true;
    prop.targets = [[x, y, 2.48, high, 0.75]];
    prop.supports = [[x - 1, y], [x + 1, y]];
  } else if (style === 'wreckDeck') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, (pose === 99 ? b !== y : a !== x) ? high : 0.39]);
  }
}
