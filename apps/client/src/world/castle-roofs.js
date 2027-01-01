import { drawRoof } from './roof-lines.js';

// Beyond the two front turrets, a single keep drawing wraps across both
// halves of this sheet. Only the solid portions support roofs. A gap in
// the drawing is never a licence to fill a walkable cell.
function keepWings(grid, panels, eligible, caps, layer, x, y) {
  const { w } = grid, base = (layer - 5) * 256;
  if (x < 0 || y < 0 || !grid.valid(x + 13, y + 14)) return;
  const painted = [];
  for (let v = 0; v < 15; v++) for (let u = 0; u < 14; u++) {
    const t = grid.tile(x + u, y + v, 2);
    if (t === base + (u < 8 ? u : u + 120) + (v + 1) * 8)
      painted.push(x + u + (y + v) * w);
  }
  if (painted.length < 200) return;
  for (const [u, v] of [[-2, 14], [0, 13], [0, 14], [16, 14], [17, 14]]) {
    if (!grid.valid(x + u, y + v)) continue;
    const t = grid.tile(x + u, y + v, 2);
    if (t === base + 120 && grid.flag(t) & 16) caps.add(x + u + (y + v) * w);
  }
  const remaining = new Set();
  for (const i of painted) {
    if (panels.has(i)) continue;
    if (grid.anyPassable(i % w, Math.floor(i / w))) caps.add(i);
    else if (eligible(i)) remaining.add(i);
  }
  for (const first of remaining) {
    const left = first % w, top = Math.floor(first / w);
    let width = 1, depth = 1;
    while (width < 4 && remaining.has(first + width)) width++;
    const row = Array.from({ length: width }, (_, j) => first + j);
    while (row.every(i => remaining.has(i + depth * w))) depth++;
    const cells = [], run = { cells, layer, castle: 'red', wing: true };
    for (let r = 0; r < depth; r++) for (let c = 0; c < width; c++) {
      const i = left + c + w * (top + r);
      remaining.delete(i);
      cells.push(i);
      const height = (u, v) => 0.19 + 1.28 * Math.min(c + u, width - c - u, r + v, depth - r - v);
      panels.set(i, { run, column: c, row: r, height, rise: u => height(u, 0.5) });
    }
  }
}

// Each of these turrets has a two-column crown followed by a variable
// number of masonry courses. A single drawing can span both an autotile
// wall and a mass built from upper-layer art. Never fill its star rows.
const crowns = [
  ['ウィンターベル (7)', 226, 234, [240, 248], 'spire', [218, 210]],
  ['ウィンターベル (7)', 224, 232, [240, 248], 'battlement', [216]],
  ['雪国 (1)', 141, 149, [157, 165, 173, 181], 'slate', [133]],
  ['City_TileE-2 (2)', 81, 89, [97, 105, 113, 121], 'red', []],
  ['City_TileE-2 (2)', 218, 226, [234, 242, 250], 'red', []],
];

export function castleRoofs(grid, panels, eligible) {
  const { w, h, tileset: { tileset_names: names } } = grid;
  const caps = new Set();
  for (const [sheet, first, second, courses, kind, tips] of crowns) {
    const layer = names.indexOf(sheet, 5);
    if (layer < 5) continue;
    const offset = (layer - 5) * 256;
    for (let y = 0; y + 1 < h; y++) for (let x = 0; x + 1 < w; x++) {
      const pair = (r, tile) => grid.tile(x, r, 2) === tile && grid.tile(x + 1, r, 2) === tile + 1;
      if (!pair(y, offset + first) || !pair(y + 1, offset + second)) continue;
      let end = y + 2;
      while (end < h) {
        const t = grid.tile(x, end, 2);
        if (!courses.includes(t - offset) || !pair(end, t)) break;
        end++;
        if (t === offset + courses.at(-1)) break;
      }
      if (kind === 'red' && end - y !== 2 + courses.length) continue;
      const cells = [];
      for (let r = y; r < end; r++) cells.push(r * w + x, r * w + x + 1);
      if (cells.some(i => panels.has(i) || !eligible(i) || grid.anyPassable(i % w, Math.floor(i / w)))) continue;
      for (const [j, tip] of tips.entries()) {
        const r = y - 1 - j;
        if (r < 0 || !pair(r, offset + tip) || ![0, 1].every(u => grid.flag(offset + tip + u) & 16)) break;
        caps.add(r * w + x);
        caps.add(r * w + x + 1);
      }
      const run = { cells, castle: kind, layer };
      for (const i of cells) {
        const column = i % w - x, row = Math.floor(i / w) - y;
        const height = (u, v) => {
          if (kind === 'battlement') return 0.18;
          const distance = Math.min(column + u, 2 - column - u, row + v, end - y - row - v);
          return 0.2 + distance * (kind === 'red' ? 2.6 : kind === 'spire' ? 2.15 : 1.24);
        };
        panels.set(i, { run, column, row, height, rise: t => height(t, 0.5) });
      }
    }
  }
  const layer = names.indexOf('City_TileE-2 (2)', 5);
  if (layer >= 5) {
    // The three front columns end at the edge of the first half-sheet.
    // Keep the door in front of the gatehouse under the event's control.
    const base = (layer - 5) * 256;
    for (let y = 0; y + 5 < h; y++) for (let x = 0; x + 2 < w; x++) {
      if (grid.tile(x, y, 2) !== base + 85) continue;
      const cells = [];
      for (let v = 0; v < 6; v++) for (let u = 0; u < 3; u++) {
        const i = (y + v) * w + x + u;
        if (grid.tile(x + u, y + v, 2) === base + 85 + u + 8 * v &&
            !grid.anyPassable(x + u, y + v) && eligible(i) && !panels.has(i)) cells.push(i);
      }
      if (cells.length !== 18) continue;
      const run = { cells, castle: 'gatehouse', layer };
      for (const i of cells) {
        const middle = 1.5 - (i % w - x);
        panels.set(i, { run, middle, column: i % w - x, rise: u => 0.16 + (1.5 - Math.abs(u - middle)) * 1.42 });
      }
      keepWings(grid, panels, eligible, caps, layer, x - 5, y - 9);
    }
  }
  return caps;
}

// Split each corner along the hip. Every quadrant has its own side
// faces so it can be removed independently, including at the ridge.
export function drawCastleRoof(panel, x, y, size, roof, stone, snow, quad) {
  const { height, eave, column, row, run } = panel;
  if (run.castle === 'gatehouse') return drawRoof(panel, x, y, size, roof, stone, stone, quad);
  const point = (u, v, h) => [(x + u) * size, (eave + h) * size, (y + v) * size];
  const coords = [[0, 0], [0, 1], [1, 1], [1, 0]];
  const sides = [[-1, 0, 0], [0, 0, 1], [1, 0, 0], [0, 0, -1]];
  const ring = (a, b, c, d, lo, hi) => {
    const pts = coords.map(([u, v]) => point(u ? c : a, v ? d : b, hi));
    quad(snow, pts, [1, 0.91, 0.91, 1], [0, 1, 0]);
    for (let k = 0; k < 4; k++) {
      const j = (k + 1) % 4;
      const bottom = i => [pts[i][0], (eave + lo) * size, pts[i][2]];
      quad(stone, [pts[k], bottom(k), bottom(j), pts[j]], [0.89, 0.69, 0.69, 0.89], sides[k]);
    }
  };
  if (run.castle === 'battlement') {
    ring(0, 0, 1, 1, 0, 0.18);
    const l = column ? 0.64 : 0.02;
    ring(l, 0.21, l + 0.34, 0.79, 0.18, 0.53);
    if (!row || row === run.cells.length / 2 - 1) {
      const z = row ? 0.67 : 0.01;
      ring(column ? 0.02 : 0.54, z, column ? 0.46 : 0.98, z + 0.32, 0.18, 0.53);
    }
    return;
  }
  const top = coords.map(([u, v]) => point(u, v, height(u, v)));
  const base = coords.map(([u, v]) => point(u, v, 0));
  const bright = [1, 0.83, 0.83, 1];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    quad(stone, [top[i], base[i], base[j], top[j]], [0.81, 0.47, 0.47, 0.81], sides[i]);
  }
  if (run.wing) {
    const centre = point(0.5, 0.5, height(0.5, 0.5));
    for (let i = 0; i < 4; i++) {
      const a = top[i], b = top[(i + 1) % 4];
      const dx = b[0] - a[0], dz = b[2] - a[2], dy = b[1] - a[1];
      const lift = 2 * centre[1] - a[1] - b[1];
      const nx = -dx * dy - dz * lift, nz = -dz * dy + dx * lift;
      const len = Math.hypot(nx, size * size, nz);
      quad(roof, [a, b, centre, centre], [1, 1, 0.91, 0.91], [nx / len, size * size / len, nz / len]);
    }
    return;
  }
  const corner = row === 0 || row === run.cells.length / 2 - 1;
  const pitch = height(1 - column, row ? 0 : 1) - 0.2;
  const norm = Math.hypot(1, pitch);
  const across = [column ? pitch / norm : -pitch / norm, 1 / norm, 0];
  if (!corner) { quad(roof, top, bright, across); return; }
  const ridge = row ? (column ? 0 : 3) : (column ? 1 : 2);
  for (let i = 0; i < 2; i++) {
    const k = (ridge + 2 * i) % 4;
    const up = [0, 1 / norm, row ? pitch / norm : -pitch / norm];
    quad(roof, [top[k], top[(k + 1) % 4], top[(k + 2) % 4], top[(k + 2) % 4]],
      bright, k % 2 ? across : up);
  }
}
