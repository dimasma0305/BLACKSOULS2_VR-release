import { F, isWallSide, isWallType } from './tiles.js';
import { fitWall, wallFixture } from './wall-fixtures.js';

export const starlightSheet = 'TileE_interior2';

// Sashes painted over empty space in the Chaos Dungeon. The two-colour
// glass at 67 has a stepped masonry backing. All-wall copies, including
// the library and clock tower, stay with their own wall courses.
export const windowFrames = new Map([
  [0, { rows: ['.', '.'], high: 2.24 }],
  [1, { rows: ['.', '.'], high: 1.69 }],
  [22, { rows: ['..', '..'], high: 2.67 }],
  [67, { rows: ['..', '##', '##', '.#'], high: 5.47 }],
  [69, { rows: ['..', '..', '..'], high: 3.71 }],
]);

export function starlightPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(starlightSheet, 5);
  if (slot < 5) return;
  const offset = (slot - 5) * 256;
  function place(x, y, pose, { rows, high }) {
    const w = rows[0].length, end = y + rows.length - 1;
    if (!grid.valid(x + w - 1, end)) return;
    const cells = [], feet = [], supports = [], cols = Array.from({ length: w }, () => []);
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const a = x + i, b = y + j, t = offset + pose + 8 * j + i;
      if (occupied.has(a + b * grid.w) || grid.tile(a, b, 2) !== t ||
          (grid.flag(t) & (F.STAR | F.ALL)) !== F.ALL || grid.tile(a, b, 1)) return;
      const wall = grid.tile(a, b, 0);
      if (rows[j][i] === '#') {
        if (!isWallSide(wall) || (grid.flag(wall) & (F.STAR | F.ALL)) !== F.ALL) return;
        supports.push([a, b]);
      } else {
        if (wall) return;
        // Exclude each blank from automatic room closure. The upper
        // drawing will not become a second wall behind the window.
        feet.push([a, b]);
      }
      cells.push([a, b]);
      cols[i].unshift(t);
    }
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style: 'starWindow', model: 'scenery', starlight: true, interior: true,
      x: x + (w - 1) / 2, y: end + (supports.length ? 0.62 : 0), anchor: [x, end],
      w, depth: 1, pose, high, cells, feet, supports, cols, standKey: 'starlight:' + cells[0],
      preserveLane: true, keepBed: true, onLedge: true });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t) continue;
    const frame = windowFrames.get(t - offset);
    if (frame) place(x, y, t - offset, frame);
  }
}

export function starlightTargets(prop, piece) {
  const { anchor: [left, end], w, y, high, supports } = piece;
  prop.feet = piece.feet.filter(([, b]) => b === end);
  prop.supports = supports.length ? supports : prop.feet;
  prop.targets = Array.from({ length: w }, (_, i) => [left + i, y, 0, high, 0.72]);
}

// A wall can be shorter than its drawing. Select only complete banks
// with a matching backing before folding their art onto the exposed
// masonry. The movement grid, doors and damage columns stay in place.
export function starlightMounts(grid, occupied, projection) {
  const slot = grid.tileset.tileset_names.indexOf(starlightSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256, key = (x, y) => x + y * grid.w;
  const banks = new Map();
  const tile = (x, y) => grid.tile(x, y, 2);
  const bits = t => grid.flag(t) & (F.STAR | F.ALL);
  const free = (x, y) => grid.valid(x, y) && !occupied.has(key(x, y)) && !projection.has(key(x, y));
  const bare = (x, y) => free(x, y) && !grid.tile(x, y, 1) && !tile(x, y);
  const masonry = (x, y) => isWallType(grid.tile(x, y, 0));

  function bank(x, y, k, w, h, dy, bottom, high, side = 'S', dx = 0, backing = false) {
    const cells = [], mounts = [];
    for (let i = 0; i < w; i++) {
      const tiles = [];
      for (let j = 0; j < h; j++) {
        const a = x + i, b = y + j, t = base + k + i + j * 8;
        if (!free(a, b) || tile(a, b) !== t || !masonry(a, b) || grid.tile(a, b, 1)) return;
        const mask = bits(t);
        if (k === 98 ? mask : mask !== F.ALL &&
            !(j === 0 && !mask && (k + i === 66 || k + i === 67)) &&
            !(j === 1 && mask === F.STAR && (k === 65 || k === 67))) return;
        cells.push(key(a, b));
        if (side === 'top') mounts.push([key(a, b), { sheet: starlightSheet, tiles: [t], side }]);
        else tiles.push(t);
      }
      if (side === 'top') continue;
      const a = x + dx + i, b = y + dy, id = key(a, b);
      const lower = k !== 69 ? 0 : dy === 7 ? base + 91 + i : i ? base + 27 : 0;
      if (!free(a, b) || !masonry(a, b) || grid.anyPassable(a, b) || banks.has(id) ||
          grid.tile(a, b, 1) || !cells.includes(id) && tile(a, b) !== lower) return;
      for (let j = h; j < dy; j++) {
        const row = y + j;
        if (!free(a, row) || !masonry(a, row) || grid.tile(a, row, 1)) return;
        const under = lower && j >= (dy === 7 ? 4 : 5) ? lower - (dy - j) * 8 : 0;
        if (tile(a, row) !== under) return;
      }
      mounts.push([id, { sheet: starlightSheet, tiles, side, bottom, high, backing: backing && grid.tile(a, b, 0) }]);
    }
    for (const id of cells) projection.add(id);
    for (const [id, mount] of mounts) banks.set(id, mount);
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = tile(x, y), k = t - base;
    if (!t || t >> 8 !== slot - 5 || !free(x, y)) continue;
    if ((k === 65 || k === 67) && bare(x, y + 4) && bare(x + 1, y + 4) && masonry(x, y + 4)) {
      // The staggered library heads include a passable upper tile.
      // Keep the two sides level across the change in wall height.
      bank(x, y, k, 2, 4, 4, 0.25, 3.75);
    } else if (k === 69 && tile(x, y + 4) === base + 67 && tile(x + 1, y + 4) === base + 68) {
      // The clock tower has eight painted rows on a six-course front.
      // Its lower four courses still use the standard casement path.
      bank(x, y, k, 2, 3, 7, 4, 2);
    } else if (k === 69 && tile(x + 1, y + 5) === base + 19 && tile(x + 1, y + 6) === base + 27) {
      bank(x, y, k, 2, 3, 6, 3, 3);
    } else if (k === 49 && !isWallSide(grid.tile(x, y, 0)) && bare(x, y + 5)) {
      bank(x, y, k, 1, 2, 5, 3, 2);
    } else if (k === 2 && bare(x + 1, y + 1) && grid.anyPassable(x + 2, y + 1)) {
      // A buried recess opens east, one column beyond its drawing.
      bank(x, y, k, 1, 2, 1, 0, 2, 'E', 1);
    } else if (k === 98 && bare(x + 1, y + 1)) {
      // The pillar is drawn down the walkable lane. Its buttress
      // belongs to the adjacent wall and must leave the lane clear.
      bank(x, y, k, 1, 4, 1, 0, 2, 'W', 1);
    } else if (k === 51 || k === 53) {
      const dy = k === 51 ? 3 : 4;
      if (bare(x, y + dy + 1) && !grid.tile(x, y + dy + 1, 0))
        bank(x, y, k, 1, 2, dy, 2, 2, 'S', 0, true);
    } else if (k === 6 || k === 33 || k === 35 || k === 65) {
      // On the short cliff caps the front is buried. Fit the glass
      // into the exposed top, one independently breakable light per cell.
      const edge = y + (k === 65 || k === 35 ? 4 : 3);
      if (bare(x, edge) && !grid.tile(x, edge, 0))
        bank(x, y, k, k === 33 || k === 65 ? 2 : 1, k === 65 ? 4 : 2, 0, 0, 1, 'top');
    }
  }
  return banks;
}

// fitWall works in local coordinates with the face looking south.
// Rotate the trim and its original painting together, and let the
// caller record both in the same terrain range as their support.
export function drawStarlight(bank, x, y, T, ref, top, addQuad, color, art) {
  // A wide painting can fit multiple strips into one support. Keep
  // every strip local to that support's break and rewind range.
  if (bank.columns) {
    for (const column of bank.columns) drawStarlight(column, x, y, T, ref, top, addQuad, color, art);
    return;
  }
  if (Array.isArray(bank)) {
    // When a passage splits a painted wall, keep the two tiers in
    // proportion on the shorter face. Never extend a collision column.
    const extent = Math.max(...bank.map(b => b.bottom + b.tiles.length));
    const scale = Math.min(1, (top - ref) / extent);
    for (const light of bank) drawStarlight({ ...light, bottom: light.bottom * scale, high: light.tiles.length * scale },
      x, y, T, ref, top, addQuad, color, art);
    return;
  }
  const { tiles, side = 'S', bottom = 0, high = tiles.length, sheet, backing } = bank;
  const roof = side === 'top', low = roof ? 0 : ref + bottom;
  const span = roof ? 1 : Math.min(high, top - low);
  if (span <= 0) return;
  const turn = ([u, v, z]) => roof ? [u, z, -v] : side === 'W' ? [-z, v, u] :
    side === 'E' ? [z, v, -u] : side === 'N' ? [-u, v, -z] : [u, v, z];
  const origin = [x + (side === 'E' || side === 'N' ? 1 : 0), roof ? top : 0, y + (side === 'W' || side === 'N' ? 0 : 1)];
  function emit(material, points, light, normal) {
    const coords = points.map(p => turn(p).map((v, i) => (origin[i] + v) * T));
    addQuad(material, coords, light, turn(normal));
  }
  const { left = 0, right = 1 } = bank;
  const quad = (a, b, z) => [[left, b, z], [left, a, z], [right, a, z], [right, b, z]];
  const shade = [1, 0.78, 0.78, 1];
  if (backing) emit(art(backing), quad(ref, top, -0.002), shade, [0, 0, 1]);
  tiles.forEach((tile, j) => {
    const a = low + span * (tiles.length - j - 1) / tiles.length, b = low + span * (tiles.length - j) / tiles.length;
    fitWall(wallFixture(sheet, tile), tile, quad(a, b, 0), emit, color, depths => {
      // Avoid repeating a top-to-bottom light gradient on each course of
      // a single, continuous painting. Short edge strips share its scale.
      const light = h => 0.78 + 0.22 * Math.min(1, (h - ref) / bank.lightHeight);
      const tint = bank.lightHeight ? [light(b), light(a), light(a), light(b)] : shade;
      emit(art(tile), quad(a, b, Math.min(...depths)), tint, [0, 0, 1]);
    });
  });
}
