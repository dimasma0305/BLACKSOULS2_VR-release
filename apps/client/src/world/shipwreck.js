import { F, isWater } from './tiles.js';

// The ship fills three different sheets. The 16-column stern continues
// below the deck on D. Its painted sail, shadows and mast also cross the
// shore. Keep the interactive crate and dock events on their own layer.
export function wreckDrawing(grid, pieces, occupied, boards, events, overlays) {
  const names = grid.tileset.tileset_names;
  const b = names.indexOf('PirateShipB', 5), c = names.indexOf('PirateShipC', 5);
  const d = names.indexOf('PirateShipD', 5);
  if (b < 5 || c < 5 || d < 5) return;
  const B = (b - 5) * 256, C = (c - 5) * 256, D = (d - 5) * 256;
  const at = (x, y) => y * grid.w + x;
  const projected = new Set();
  for (let y = 0; y + 40 <= grid.h; y++) for (let x = 0; x + 16 <= grid.w; x++) {
    const tile = (u, v) => grid.tile(x + u, y + v, 2);
    if (tile(7, 0) !== B + 198 || tile(8, 0) !== B + 129 || tile(7, 8) !== B + 39 ||
        tile(8, 8) !== C + 128 || tile(7, 22) !== C + 119 || tile(8, 22) !== C + 240 ||
        tile(7, 24) !== D + 7 || tile(8, 24) !== D + 128) continue;
    // Require the two intact bottom bands before replacing the projection.
    const stern = (u, v) => D + (v - 24) * 8 + (u < 8 ? u : u + 120);
    if (![30, 31].every(v => Array.from({ length: 16 }, (_, u) => u)
      .every(u => tile(u, v) === stern(u, v)))) continue;
    const frame = (u, v, t) => {
      if (v >= 24) return t === stern(u, v) || v === 27 && u === 10 && t === B + 8;
      if (v < 8) return t === B + (u < 8 ? 198 + v * 8 + u - 7 : 129 + v * 8 + u - 8);
      if (v === 14 || v === 15) {
        if ((u <= 0 || u >= 15) && t === C + (v - 14) * 8 + (u <= 0 ? u + 51 : u + 37)) return true;
      }
      if (u < 0 || u >= 16) return false;
      if (u === 0 && (v === 8 || v === 18 || v === 19)) return t === C + (v - 8) * 8 + 3;
      if (u === 15 && (v === 8 || v === 19)) return t === C + (v - 8) * 8 + 4;
      if (t >= B + 3 && t <= B + 15) return true;
      return t === (u < 8 && v < 20 ? B + 32 : C) + (v - 8) * 8 + (u >= 8 ? 120 + u : u);
    };
    const rows = new Map();
    for (let v = 0; v < 40; v++) {
      const spar = v === 14 || v === 15;
      for (let u = spar ? -3 : 0; u < (spar ? 19 : 16); u++) {
        const a = x + u, z = y + v, i = at(a, z);
        if (!grid.valid(a, z) || occupied.has(i)) continue;
        const t = tile(u, v);
        if (!t || !frame(u, v, t)) continue;
        const open = grid.anyPassable(a, z);
        const shadow = grid.flag(t) & F.STAR;
        // Preserve passable deck detail even where the bed is water.
        // Beyond the gunwale only the yardarm's shadow crosses the sea.
        if (open || shadow) {
          if (open && u >= 0 && u < 16 && v >= 8 && v <= 29 &&
              (!shadow || !isWater(grid.tile(a, z, 0)))) boards.set(i, d);
          projected.add(i);
          continue;
        }
        if ((grid.flag(t) & F.ALL) !== F.ALL) continue;
        const style = v === 22 && (u === 7 || u === 8) ? 'squareRig' :
          v <= 8 || v >= 30 ? 'hullCourse' : u < 3 || u >= 13 ? 'shipBulwark' :
            v >= 23 && v <= 26 ? 'sternLocker' : v === 13 || v === 20 || v === 21 || t === B + 8 ? 'deckCargo' : 'deckGrating';
        if (!rows.has(v)) rows.set(v, new Map());
        rows.get(v).set(u, style);
        if (v > 8 && v < 30) boards.set(i, d);
      }
    }
    const duplicate = events?.get(at(x + 4, y + 18));
    if (duplicate?.overhead && duplicate.tile === B + 116 && tile(4, 18) === duplicate.tile &&
        rows.get(22)?.get(7) === 'squareRig' && rows.get(22).get(8) === 'squareRig')
      overlays.push({ ...duplicate, style: 'squareRig' });
    for (const [v, row] of rows) {
      for (const [u, style] of row) {
        const width = style === 'hullCourse' ? 4 : style === 'deckGrating' ? 3 : 2;
        let n = 1;
        while (n < width && row.get(u + n) === style) n++;
        const cells = [], cols = [];
        for (let j = 0; j < n; j++) {
          row.delete(u + j);
          cells.push([x + u + j, y + v]);
          cols.push([tile(u + j, v)]);
          occupied.add(at(x + u + j, y + v));
        }
        const pose = style === 'hullCourse' ? (v + 1) * 16 + u : style === 'shipBulwark' ? (u < 3 ? -1 : 1) : 0;
        pieces.push({ style, model: 'scenery', pose, x: x + u + (n - 1) / 2, y: y + v,
          w: n, depth: 1, feet: cells, anchor: cells[0], cells, cols, foundation: true, wreck: true });
      }
    }
  }
  return projected;
}

export function rigTargets(prop) {
  const { x, y } = prop;
  // The yardarms sit clear of the deck. Only the foot of the mast
  // occupies the two source cells, even when the canvas spans 14 tiles.
  prop.w = 14;
  prop.targets = [[x, y, 0, 16.68, 0.53], [x, y, 11.11, 12.36, 1.43]];
  for (let j = -6; j <= 6; j++) {
    prop.targets.push([x + j, y + 0.39, 4.77, 10.59, 0.863]);
    if (Math.abs(j) <= 4) prop.targets.push([x + j, y + 0.19, 11.43, 15.46, 0.805]);
  }
}
