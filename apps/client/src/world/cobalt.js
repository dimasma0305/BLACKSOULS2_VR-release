import { F, isA1, isWallSide, isWallTop } from './tiles.js';

const sheet = '地中海Tile_E';

// Run after coastalPieces. Complete cask stacks and their support rules
// stay with that pass. These partial drawings need their own footprints.
export function cobaltPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(sheet, 5);
  if (slot < 5) return;
  const base = 256 * (slot - 5);
  const index = (x, y) => x + grid.w * y;
  const frame = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
  const match = (x, y, k, flag) => frame(x, y) === k && !occupied.has(index(x, y)) &&
    (grid.flag(base + k) & (F.STAR | F.ALL)) === flag;
  const supported = (x, y) => {
    const floor = grid.tile(x, y, 0);
    return floor && !grid.tile(x, y, 1) && !isA1(floor) && !isWallSide(floor) &&
      (grid.flag(floor) & F.ALL) !== F.ALL;
  };

  function add(x, y, style, pose, cells) {
    const anchor = [x, y], lid = style === 'cobaltLid', rail = style === 'cobaltRail';
    // The long run crosses a change of roof height. A separate model
    // and damage key per post keep both ends on their own support.
    const mounted = lid || rail && isWallTop(grid.tile(x, y, 0));
    for (const c of cells) occupied.add(index(...c));
    const col = cells.filter(([a]) => a === x).map(c => grid.tile(...c, 2));
    pieces.push({ style, model: 'scenery', interior: true, cobalt: true, x, y, pose, w: 1, depth: 1,
      high: lid ? 0.15 : rail ? 1.25 : 1.18, radius: lid ? 0.52 : 0.59,
      cells, feet: [anchor], anchor, cols: [col], preserveLane: true,
      onLedge: mounted, keepBed: mounted || pose !== 200, foundation: true, standKey: 'cobalt:' + anchor });
  }

  function railing(x, y, first) {
    if (!match(x, y, first, F.STAR)) return;
    let end = y + 1;
    while (frame(x, end) === first + 8) end++;
    if (end === y + 1 || !match(x, end, first + 16, F.ALL)) return;
    const panels = [];
    for (let v = y + 1; v <= end; v++) {
      const k = v === end ? first + 16 : first + 8;
      if (!match(x, v, k, F.ALL) || !supported(x, v)) return;
      const cells = [[x, v]];
      if (v === y + 1) cells.push([x, y]);
      if (first === 111 && frame(x + 1, v) === 102) {
        // The blue run casts a painted shadow into the lane. Hide it
        // with the matching post, never add it to targets or collision.
        if (!match(x + 1, v, 102, 0) || !grid.anyPassable(x + 1, v)) return;
        cells.push([x + 1, v]);
      }
      panels.push({ v, k, cells });
    }
    for (const { v, k, cells } of panels) add(x, v, 'cobaltRail', k, cells);
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = frame(x, y);
    if (k === 110 || k === 111) railing(x, y, k);
    else if (k === 241 && frame(x, y + 1) !== 249 && match(x, y, 241, F.STAR) &&
        supported(x, y) && grid.anyPassable(x, y)) {
      add(x, y, 'cobaltLid', k, [[x, y]]);
    } else if (k === 192 && match(x, y, k, F.STAR) && match(x, y + 1, 200, F.ALL) &&
        match(x, y + 2, 208, 0) && grid.anyPassable(x, y + 2) && supported(x, y + 1)) {
      add(x, y + 1, 'cobaltCask', 200, [[x, y + 1], [x, y], [x, y + 2]]);
    } else if (k === 224 && frame(x, y + 3) !== 248 && match(x, y, k, F.STAR) &&
        match(x, y + 1, 232, F.ALL) && match(x, y + 2, 240, F.ALL) &&
        supported(x, y + 1) && supported(x, y + 2)) {
      // These two barrels are on different terraces, two tiles apart
      // vertically. A single stand would hover over the lower street.
      add(x, y + 1, 'cobaltCask', 232, [[x, y + 1], [x, y]]);
      add(x, y + 2, 'cobaltCask', 240, [[x, y + 2]]);
    }
  }
}

export function cobaltTargets(prop, { style, pose, high, x, y }) {
  if (style !== 'cobaltRail') return;
  const cx = x + (pose % 2 ? 0.1 : -0.1);
  prop.targets = [-0.333, 0, 0.333].map(d => [cx, y + d, 0, high, 0.281]);
}
