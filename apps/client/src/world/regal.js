import { F, isWallType } from './tiles.js';

export const regalSheet = 'tilec_interior';
export const studySheet = 'tileb_interior';

// At the scripted drop in Red Castle, the small portraits run down
// passable wall tiles. Move the artwork onto the empty masonry beside
// the slope, preserving both the movement grid and the touch events.
function gallery(grid, at, base, x, y, shifted) {
  const art = new Map();
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
    const a = x + i + (j >> 1), b = y + j, mount = x + i - 2;
    const k = 240 + (j & 1) * 8 + (j & 2) + i;
    if (at(a, b) !== k || !grid.anyPassable(a, b) || !isWallType(grid.tile(a, b, 0)) ||
        !grid.valid(mount, b) || grid.tile(mount, b, 2) || grid.anyPassable(mount, b) ||
        !isWallType(grid.tile(mount, b, 0))) return;
    art.set(a + b * grid.w, 0);
    art.set(mount + b * grid.w, base + k);
  }
  for (const [cell, tile] of art) shifted.set(cell, tile);
}

const study = new Map([
  [8, ['regalRushStool', 0.51]], [249, ['regalFootrest', 0.57]], [254, ['regalFlowers', 1.27]],
  [240, ['regalUrn', 0.95]], [241, ['regalUrn', 1.04]], [248, ['regalUrn', 0.95]],
  [235, ['regalDiningChair', 1.26, Math.PI]], [242, ['regalDiningChair', 1.26, 0]],
  [244, ['regalDiningChair', 1.26, Math.PI / 2]], [245, ['regalDiningChair', 1.26, -Math.PI / 2]],
  [251, ['regalFern', 2.03]],
]);

export function studyPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(studySheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const flag = t => grid.flag(t) & (F.ALL | F.STAR);
  const ground = (x, y) => {
    const t = grid.tile(x, y, 1) || grid.tile(x, y, 0);
    return t && !isWallType(t) && !flag(t);
  };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), k = t - base, i = x + y * grid.w;
    if (!study.has(k) || occupied.has(i) || !ground(x, y)) continue;
    const [style, high, pose = k] = study.get(k);
    const open = k === 8 && !flag(t);
    // The isolated chair by the restaurant wall uses the upper tile
    // as its foot. Its lower margin must stay open.
    const upper = k === 244 && !flag(t) && flag(t - 8) === F.ALL && ground(x, y - 1);
    if (!upper && !open && flag(t) !== F.ALL) continue;
    const anchor = [x, upper ? y - 1 : y], cells = [[x, y]], col = [t];
    if (k === 251 || k >= 242 && k <= 245) {
      if (grid.tile(x, y - 1, 2) !== t - 8 || occupied.has(i - grid.w) || !upper && flag(t - 8) !== F.STAR) continue;
      cells.push([x, y - 1]);
      col.push(t - 8);
      occupied.add(i - grid.w);
    }
    occupied.add(i);
    pieces.push({ style, pose, model: 'scenery', interior: true, regal: true,
      high, w: 1, depth: 1, x, y: anchor[1], anchor, cells, feet: [anchor], cols: [col],
      standKey: 'study:' + anchor, preserveLane: true, foundation: !open, flatBase: !open, onLedge: open, keepBed: open });
  }
}

// Width, authored rows, first supporting row and physical height. The
// seat of the throne and the near edge of the bed have live event pages.
const plans = new Map([
  [0, ['regalPalm', 1, 2, 1, 1.81]],
  [1, ['regalFlowers', 1, 2, 1, 1.27]],
  [2, ['regalFlowers', 1, 2, 1, 1.27]],
  [30, ['regalMissal', 2, 2, 1, 1.46]],
  [32, ['regalSettee', 3, 2, 1, 1.42]],
  [45, ['regalLion', 2, 2, 1, 1.94]],
  [48, ['regalSettee', 3, 1, 0, 1.42]],
  [61, ['regalLion', 2, 2, 1, 1.94]],
  [64, ['regalChair', 1, 1, 0, 1.42]],
  [77, ['regalChimera', 2, 2, 1, 2.45]],
  [106, ['regalStool', 1, 1, 0, 0.57]],
  [116, ['regalBench', 1, 2, 0, 0.57]],
  [120, ['regalBench', 2, 1, 0, 0.57]],
  [161, ['regalAngel', 3, 3, 2, 3.93]],
  [164, ['regalPrayer', 1, 2, 1, 2.53]],
  [165, ['regalBed', 3, 4, 2, 3.27]],
  [179, ['regalCrown', 1, 1, 0, 1.31]],
  [184, ['regalThrone', 3, 5, 3, 4.32]],
  [198, ['regalBed', 2, 4, 0, 3.27]],
]);

export function regalPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(regalSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  let panels;
  const portraitArt = new Map();
  const at = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(x + grid.w * y)) return -1;
    const t = grid.tile(x, y, 2);
    return t ? t - base : -1;
  };
  function place(x, y, k, style, w, h, first, high) {
    const cells = [], feet = [], cols = [];
    const side = k === 35 || k === 36;
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = 0; j < h; j++) {
        // The angel's wings overhang empty floor either side of the plinth.
        if (k === 161 && j === 2 && i !== 1) continue;
        const a = x + i, b = y + j;
        const frame = k + i + 8 * (side ? j === h - 1 ? 2 : Math.min(1, j) : j);
        if (at(a, b) !== frame) return;
        const flag = grid.flag(base + frame) & (F.STAR | F.ALL);
        const floor = grid.tile(a, b, 0), support = grid.tile(a, b, 1);
        if (j < first) {
          const backdrop = k === 165 || k === 184 || k === 30;
          if (backdrop ? !isWallType(floor) || !(flag === F.ALL || k === 165 && !j && !flag) : flag !== F.STAR) return;
        } else if (k === 116 || side && j === h - 1 && !flag) {
          if (flag || !grid.anyPassable(a, b) || isWallType(floor)) return;
          if (!side) feet.push([a, b]);
        } else {
          if (flag !== F.ALL || !floor || isWallType(floor) || isWallType(support) || grid.flag(floor) & F.ALL ||
              support && !grid.isTableTop(a, b)) return;
          feet.push([a, b]);
        }
        cells.push([a, b]);
        col.unshift(base + frame);
      }
      cols.push(col);
    }
    const anchor = feet[feet.length - 1], depth = anchor[1] - y - first + 1;
    const raised = k === 116 || grid.isTableTop(...anchor);
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style, pose: k, model: 'scenery', interior: true, regal: true, high, w, depth,
      x: x + (w - 1) / 2, y: anchor[1] - (depth - 1) / 2, anchor, cells, feet, cols,
      standKey: 'regal:' + anchor, preserveLane: true, keepBed: raised, onLedge: raised,
      foundation: !raised, flatBase: !raised });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 240) gallery(grid, at, base, x, y, portraitArt);
    // The dungeon uses the same four-row altarpiece on a two-course
    // wall. Fold the finial above the void and the roof row onto the
    // upper course. Never extend the wall or change its passage flags.
    if (k === 180 && !grid.tile(x, y, 0) && !grid.tile(x, y, 1) &&
        [187, 188, 187, 195, 196, 197, 203, 204, 205].every((frame, j) => {
          const a = x - 1 + j % 3, b = y + 1 + Math.floor(j / 3);
          return at(a, b) === frame && isWallType(grid.tile(a, b, 0));
        })) {
      panels ??= new Map();
      portraitArt.set(x + y * grid.w, 0);
      for (let i = -1; i <= 1; i++) panels.set(x + i + (y + 3) * grid.w, [
        base + 204 + i, base + 196 + i, base + (i ? 187 : 188), i ? 0 : base + 180,
      ]);
    }
    if (plans.has(k)) place(x, y, k, ...plans.get(k));
    if (k === 35 || k === 36) {
      let n = 1;
      while (at(x, y + n) === k + 8) n++;
      if (n > 1) place(x, y, k, 'regalSettee', 1, n + 1, 0, 1.42);
    }
  }
  return { panels, portraitArt: portraitArt.size ? portraitArt : null };
}

export function regalTargets(prop, piece) {
  const { style, pose, high, x, y, feet } = piece;
  if (style === 'regalAngel') {
    prop.targets = [[x, y, 0, high, 0.65], [x - 0.88, y, 2.61, 3.84, 0.81], [x + 0.88, y, 2.61, 3.84, 0.81]];
  } else if (style === 'regalBed') {
    prop.seatHeight = 0.74;
    // The bedposts, mattress and tester break together. A hit in the
    // air between the curtains should reach the back of the bed.
    prop.targets = feet.flatMap(([a, b]) => [[a, b, 0, 0.82], [a, b, 2.87, high]]);
    for (const dx of [-1, 1]) for (const dz of [-1, 1])
      prop.targets.push([x + dx * (piece.w / 2 - 0.17), y + dz * (piece.depth / 2 - 0.18), 0.81, 2.88, 0.34]);
  } else if (style === 'regalThrone') {
    prop.seatHeight = 0.78;
    prop.targets = feet.map(([a, b]) => [a, b, 0, b < y ? high : a === x ? 0.79 : 1.32]);
  } else if (style === 'regalSettee' || style === 'regalChair') {
    prop.seatHeight = 0.58;
    const [u, v] = pose === 35 ? [-1, 0] : pose === 36 ? [1, 0] : [0, pose === 48 ? 1 : -1];
    prop.targets = feet.flatMap(([a, b]) => [[a, b, 0, 0.79], [a + 0.31 * u, b + 0.31 * v, 0.77, high, 0.54]]);
  } else if (style === 'regalBench' || style === 'regalStool' || style === 'regalFootrest') prop.seatHeight = 0.57;
  else if (style === 'regalRushStool') prop.seatHeight = 0.51;
  else if (style === 'regalDiningChair') prop.seatHeight = 0.65;
}
