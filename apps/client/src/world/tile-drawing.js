// A partial drawing never reserves cells. Rows are top down, only the
// bottom depth rows touch the ground. All matching happens before removal.
export function tileDrawing(grid, pieces, occupied, sheet, family) {
  const { w, tileset: { tileset_names: names } } = grid;
  function at(x, y) {
    if (!grid.valid(x, y) || occupied.has(x + y * w)) return -1;
    const t = grid.tile(x, y, 2);
    return t && names[5 + (t >> 8)] === sheet ? t & 255 : -1;
  }
  function stamp(x, y, pattern, style, high, radius, options = {}) {
    const { depth = 1, onLedge = false, pose = pattern[0][0] } = options;
    const width = pattern[0].length, height = pattern.length;
    const cells = [], feet = [], cols = [];
    for (let a = 0; a < width; a++) {
      const col = [];
      for (let b = height - 1; b >= 0; b--) {
        const frame = pattern[b][a];
        if (frame == null) continue;
        if (at(x + a, y + b) !== frame) return false;
        const cell = [x + a, y + b];
        cells.push(cell);
        col.push(grid.tile(...cell, 2));
        if (b >= height - depth) feet.push(cell);
      }
      cols.push(col);
    }
    if (!feet.length) return false;
    for (const [a, b] of cells) occupied.add(a + b * w);
    pieces.push({ [family]: true, interior: true, model: 'scenery', style, high, radius, pose,
      x: x + (width - 1) / 2, y: y + height - (depth + 1) / 2, w: width, depth,
      anchor: feet[0], cells, feet, cols, standKey: family + ':' + cells[0],
      onLedge, keepBed: onLedge, preserveLane: true, foundation: true });
    return true;
  }
  function rect(x, y, k, width, height, ...args) {
    const pattern = Array.from({ length: height }, (_, j) =>
      Array.from({ length: width }, (_, i) => k + i + j * 8));
    return stamp(x, y, pattern, ...args);
  }
  return { at, stamp, rect };
}
