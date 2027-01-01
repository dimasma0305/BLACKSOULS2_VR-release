import { F, isWallSide, isWallType, isWater } from './tiles.js';

const fair = 'クイーン・ランド (5)';
const flags = new Set([5, 6, 13, 14, 21, 22, 29, 30]);

// Both outer corners of the spire drawing have zero alpha. A few
// isolated copies remain along the outer walls after complete matches.
export function carnivalMargin(grid, x, y, tile) {
  const k = tile & 255;
  if ((k === 160 || k === 162) && grid.tileset.tileset_names[5 + (tile >> 8)] === fair &&
      (grid.flag(tile) & (F.STAR | F.ALL)) === F.STAR && grid.anyPassable(x, y))
    return 'transparent spire corner';
  return null;
}

// Fit the clipped and split drawings after the full attractions. A strip
// of flags or a flower patch must never turn an open lane into a solid.
export function carnivalPieces(grid, pieces, occupied) {
  const layer = grid.tileset.tileset_names.indexOf(fair, 5);
  if (layer < 5) return;
  const offset = 256 * (layer - 5), key = (x, y) => x + grid.w * y;
  const at = (x, y) => grid.valid(x, y) && !occupied.has(key(x, y)) ? grid.tile(x, y, 2) - offset : -1;
  const bed = (x, y) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
  const flag = k => grid.flag(offset + k) & (F.STAR | F.ALL);

  function place(style, pose, high, radius, cells, feet, options = {}) {
    const left = Math.min(...cells.map(p => p[0])), w = Math.max(...cells.map(p => p[0])) - left + 1;
    const cols = Array.from({ length: w }, () => []);
    for (const [x, y] of cells) {
      occupied.add(key(x, y));
      cols[x - left].unshift(grid.tile(x, y, 2));
    }
    const [a, b] = feet[0];
    pieces.push({ style, pose, model: 'scenery', x: left + (w - 1) / 2, y: b, w, depth: 1,
      high, radius, cells, feet, cols, anchor: [a, b], standKey: 'midway:' + cells[0],
      preserveLane: true, keepBed: true, onLedge: true, interior: true, carnival: true, ...options });
  }

  // The painted flower cart crosses the B-E sheet's centre seam. Its
  // wheel is in the left bank, two columns of flowers in the right bank.
  for (const cart of pieces) if (cart.style === 'flowerBarrow' && cart.w === 2) {
    const x = cart.x - 1.5, y = cart.y;
    if (at(x, y - 1) !== 87 || at(x, y) !== 95 || flag(87) !== F.STAR || flag(95) !== F.ALL ||
        grid.tile(x + 1, y, 2) !== offset + 216 || bed(x, y) !== bed(x + 1, y)) continue;
    // Keep the original two-column cart's damage identity when restoring a save.
    cart.standKey = 'stand:' + cart.feet[0];
    cart.w = 3;
    cart.x -= 0.5;
    cart.cells.push([x, y - 1], [x, y]);
    cart.feet.unshift([x, y]);
    cart.cols.unshift([offset + 95, offset + 87]);
    cart.preserveLane = true;
    occupied.add(key(x, y - 1));
    occupied.add(key(x, y));
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0 || !bed(x, y)) continue;
    if (flags.has(k)) {
      // Wall-mounted flags already belong to the facade's damage mesh.
      const lane = grid.anyPassable(x, y);
      const run = [];
      for (let i = x; i < x + 4; i++) {
        const frame = at(i, y), below = bed(i, y);
        if (!flags.has(frame) || flag(frame) !== F.STAR || !below || isWallType(below) ||
            grid.anyPassable(i, y) !== lane) break;
        // The stone crowns at the gate have different support heights.
        if (i !== x && (below === 1605 || bed(x, y) === 1605)) break;
        run.push([i, y]);
      }
      if (run.length) place('fairPennants', k, 3.52, 0.7, run, run);
    } else if ((k === 7 || k === 31) && !flag(k) && grid.anyPassable(x, y) && !isWallType(bed(x, y))) {
      place('fairBlossoms', k, 0.361, 0.56, [[x, y]], [[x, y]]);
    } else if (k === 247 && at(x, y + 1) === 255 && flag(k) === F.ALL && flag(255) === F.ALL &&
        bed(x, y) === 1605 && bed(x, y + 1) === 1605) {
      place('fairStandard', k, 3.61, 0.57, [[x, y], [x, y + 1]], [[x, y + 1]]);
    } else if ((k === 227 || k === 228) && at(x, y + 1) === k + 8 && flag(k) === F.ALL && flag(k + 8) === F.ALL) {
      // Follow the jamb out of the thick wall. Both drawn halves face
      // south and leave the entrance and the event between them clear.
      let face = y + 1;
      while (face + 1 < grid.h && !grid.anyPassable(x, face + 1)) face++;
      if (face + 1 >= grid.h || face > y + 4) continue;
      place('fairCurtain', k, 3.68, 0.57, [[x, y], [x, y + 1]], [[x, face]],
        { y: face + 0.54, anchor: [x, face + 1], courtMount: 0 });
    } else if (k === 234 && flag(k) === F.ALL && !(grid.flag(bed(x, y)) & F.ALL)) {
      place('fairNotice', k, 1.48, 0.61, [[x, y]], [[x, y]],
        { keepBed: false, onLedge: false, foundation: true, flatBase: true });
    } else if (k === 38 && [38, 46, 54, 70].every((t, i) => at(x, y + i) === t && flag(t) === F.ALL) &&
        isWallType(bed(x, y + 3))) {
      place('redTurret', 4, 4.34, 0.8, [[x, y], [x, y + 1], [x, y + 2], [x, y + 3]], [[x, y + 3]]);
    } else if (k === 119 && [119, 240, 241].every((t, i) => at(x + i, y) === t &&
        at(x + i, y + 1) === t + 8 && flag(t) === F.ALL && !flag(t + 8) &&
        isWater(bed(x + i, y)) && grid.anyPassable(x + i, y + 1))) {
      // The painted seat projects into Griffy's event. The actual bench
      // sits on the bank behind that lane, including its damage targets.
      const feet = [[x, y], [x + 1, y], [x + 2, y]];
      place('fairBench', k, 1.555, 0.698, [...feet, ...feet.map(([u]) => [u, y + 1])], feet,
        { anchor: [x + 1, y + 1] });
    } else if (k === 160 && at(x + 1, y) === 161 && !isWallSide(bed(x, y))) {
      // A missing tip over a separate flower tile. Check the complete
      // extended shaft and its three-cell base before consuming anything.
      if (!grid.valid(x + 2, y) || !grid.anyPassable(x + 2, y) || at(x + 2, y) === 162 ||
          flag(k) !== F.STAR || flag(161) !== F.STAR) continue;
      const cells = [[x, y], [x + 1, y]];
      let b = y + 1;
      const shaft = [168, 176, 184];
      while (at(x, b + shaft.length) === 184) shaft.push(184);
      shaft.push(192);
      for (const row of shaft) {
        for (let i = 0; i < 3; i++) {
          const t = row + i;
          if (at(x + i, b) === t && flag(t) === (row === 192 ? i === 1 ? F.ALL : 0 : F.STAR))
            cells.push([x + i, b]);
        }
        b++;
      }
      if (cells.length === 2 + shaft.length * 3)
        place('whiteTurret', shaft.length + 1, 5.21 + (shaft.length - 4) * 0.87, 0.74, cells,
          [[x + 1, b - 1]], { keepBed: false, onLedge: false });
    }
  }
}

export function carnivalTargets(prop, piece) {
  const { x, y, w, high, style } = piece;
  if (style === 'fairPennants') {
    prop.targets = piece.feet.map(([a, b]) => [a, b, 2.38, 3.42, 0.71]);
    for (const sign of [-1, 1]) prop.targets.push([x + sign * (w / 2 - 0.093), y, 0, high, 0.14]);
    prop.supports = w === 1 ? piece.feet : [piece.feet[0], piece.feet.at(-1)];
  } else if (style === 'fairCurtain') {
    prop.targets = [[x, y, 0, high, 0.57]];
  }
}
