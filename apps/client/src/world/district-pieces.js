import { F } from './tiles.js';

// The south edge of the map sometimes clips off both piers of a gate.
// Only its paired roof courses remain, drawn over walkable paving.
export function districtPieces(grid, pieces, occupied) {
  const { w, h } = grid;
  const sheet = grid.tileset.tileset_names.indexOf('City_TileD', 5);
  if (sheet < 5) return;
  const base = (sheet - 5) * 256;
  const at = (x, y) => grid.tile(x, y, 2) - base;
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w; x++) {
    const t = at(x, y);
    const eaves = y === h - 2 && t === 197;
    if (!eaves && t !== 228 && t !== 245) continue;
    const open = t !== 245;
    const column = (a, first) => a < w && [0, 1].every(j => {
      const k = first + j * 8;
      return at(a, y + j) === k && !occupied.has(a + (y + j) * w) &&
        grid.anyPassable(a, y + j) === open && (!open || !eaves && j || grid.flag(base + k) & F.STAR);
    });
    if (!column(x, t)) continue;
    let width = 1;
    if (t === 228) {
      if (!column(x + 1, 229)) continue;
      width = 2;
    }
    if (eaves) while (column(x + width, 197 + width % 3)) width++;
    const cols = [], cells = [];
    for (let a = x; a < x + width; a++) {
      cols.push([grid.tile(a, y + 1, 2), grid.tile(a, y, 2)]);
      for (const b of [y, y + 1]) {
        cells.push([a, b]);
        occupied.add(a + b * w);
      }
    }
    const style = eaves ? 'districtEaves' : open ? 'districtGate' : 'districtBrace';
    pieces.push({ style, model: 'scenery', district: true, interior: true,
      x: x + (width - 1) / 2, y: y + 0.5, w: width, depth: 2, anchor: [x, y + 1],
      preserveLane: open, onLedge: open, cells, feet: cells, cols, high: 2.86, radius: 0.48 });
  }
}

export function districtTargets(prop, piece) {
  if (!piece.onLedge) return;
  // The arch and the narrow posts can take a hit, never the air beneath.
  const { x, y, w } = piece;
  prop.targets = piece.feet.map(([a, b]) => [a, b, 2.38, 3.74, 0.54]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    prop.targets.push([x + sx * (w / 2 - 0.085), y + sz * 0.81, 0, 2.48, 0.105]);
}
