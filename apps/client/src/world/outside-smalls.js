import { F, isWallTop, isWallType, isWater } from './tiles.js';

export function outsideSmallPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('Outside_C', 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
  const bed = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const flags = k => grid.flag(base + k) & (F.ALL | F.STAR);
  function place(x, y, style, high, radius, w = 1) {
    const k = at(x, y), pool = style === 'poolSentinel';
    const cells = [], feet = [], cols = [];
    for (let i = 0; i < w; i++) {
      const a = x + i, foot = k + i, head = foot - 8;
      if (at(a, y) !== foot || flags(foot) !== F.ALL) return;
      cells.push([a, y]);
      feet.push([a, y]);
      const col = [base + foot];
      if (k !== 19 && k !== 123) {
        if (at(a, y - 1) !== head || flags(head) !== F.STAR) return;
        cells.push([a, y - 1]);
        col.push(base + head);
      }
      cols.push(col);
    }
    if (cells.some(([a, b]) => occupied.has(a + b * grid.w))) return;
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style, model: 'scenery', interior: true, pose: k, high, radius,
      x: x + (w - 1) / 2, y, w, depth: 1, cells, feet, cols, anchor: feet[0],
      standKey: 'outside:' + feet[0], preserveLane: true, keepBed: pool, onLedge: pool,
      foundation: !pool, fieldProp: k === 91 });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 124) {
      // The eastern half is deliberately absent where both source rows
      // end against a bare bank. Do not expand into the chest beside it.
      const bank = [y - 1, y].every(b => isWallTop(bed(x + 1, b)) && !grid.tile(x + 1, b, 2));
      const w = bank ? 1 : 2;
      if (Array.from({ length: w }, (_, i) => bed(x + i, y)).every(t =>
        t && !isWallType(t) && !isWater(t) && !(grid.flag(t) & (F.ALL | F.STAR))))
        place(x, y, 'harvestStack', bank ? 1.32 : 1.76, 0.66, w);
    } else if (k === 123 && bed(x, y) && !(grid.flag(bed(x, y)) & (F.ALL | F.STAR))) {
      place(x, y, 'harvestStack', 1.08, 0.64);
    } else if (k === 19) {
      // The ordinary column handler already owns the level-ground
      // copies. Keep the directional edge below this broken shaft.
      const floor = bed(x, y), mask = grid.flag(floor) & (F.ALL | F.STAR);
      if (floor && mask && mask < F.ALL && !isWallType(floor) && !isWater(floor))
        place(x, y, 'mossStump', 1.1, 0.58);
    } else if (k === 91 && isWallTop(bed(x, y)) && !(grid.flag(bed(x, y)) & (F.ALL | F.STAR))) {
      place(x, y, 'courtGargoyle', 2.39, 0.55);
    } else if (k === 104 && isWater(bed(x, y)) && bed(x, y - 1) === bed(x, y) &&
        (grid.flag(bed(x, y)) & F.ALL) === F.ALL) {
      // Only the snow-capped figure comes down. The pond keeps its own
      // water, collision, damage and rewind data.
      place(x, y, 'poolSentinel', 2.84, 0.62);
    }
  }
}
