import { F, isWallType } from './tiles.js';

// Pose encodes the source drawing, including a truncated side where the
// longer run meets a perpendicular wall. Dimensions are in metres.
export const rampartHeight = pose => pose === 198 ? 2.82 : pose === 228 ? 5.48 : pose === 220 ? 3.82 : 3.39;

export function rampartPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf('Outside_C', 5);
  if (slot < 5) return;
  const offset = 256 * (slot - 5), index = (x, y) => x + y * grid.w;
  const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - offset : -1;

  function read(x, y, side, ochre) {
    const col = [];
    const take = (k, flag = F.ALL) => {
      const v = y + col.length, t = offset + k;
      if (at(x, v) !== k || (grid.flag(t) & (F.STAR | F.ALL)) !== flag || occupied.has(index(x, v))) return false;
      col.push(t);
      return true;
    };
    if (ochre) {
      if (!take(198 + side) || !take(206 + side) || !take(214 + side) ||
          !isWallType(grid.tile(x, y + 2, 0))) return;
    } else {
      if (!take(204 + side, F.STAR) || !take(212 + side)) return;
      if (take(245 - side)) return col;
      while (take(220 + side) || take(228 + side)) { /* repeat the shaft */ }
      if (col.length < 3 || !take(236 + side)) return;
    }
    return col;
  }

  for (let y = 0; y < grid.h - 2; y++) for (let x = 0; x + 1 < grid.w; x++) {
    const k = at(x, y), ochre = k === 198;
    if (!ochre && k !== 204) continue;
    const a = read(x, y, 0, ochre), b = read(x + 1, y, 1, ochre);
    if (!a || !b) continue;
    const partial = a.length !== b.length, rows = Math.max(a.length, b.length);
    if (!ochre && (rows < 4 || partial && Math.min(a.length, b.length) !== 3 ||
        !partial && a.slice(2).some((t, i) => b[i + 2] !== t + 1))) continue;
    const pose = ochre ? 198 : partial ? 220 : a.includes(offset + 228) ? 228 : 204;
    const w = partial ? 1 : 2, left = x + (a.length < b.length ? 1 : 0), end = y + rows - 1;
    const depth = partial ? 1 : 2, cells = [], feet = [];
    for (const [side, column] of [a, b].entries()) for (let j = 0; j < column.length; j++) {
      cells.push([x + side, y + j]);
      occupied.add(index(x + side, y + j));
    }
    for (let j = 0; j < depth; j++) for (let i = 0; i < w; i++) feet.push([left + i, end - j]);
    // Keep the original wall and its destruction record under the cap.
    // The star crest over a traversable terrace has no collision or target.
    pieces.push({ model: 'scenery', style: 'rampartTower', pose, high: rampartHeight(pose),
      x: left + (w - 1) / 2, y: end - (depth - 1) / 2, w, depth, anchor: feet[0],
      cols: [a.reverse(), b.reverse()], cells, feet, radius: 0.72, interior: true,
      preserveLane: true, keepBed: true, onLedge: true, standKey: 'rampart:' + cells[0] });
  }
}
