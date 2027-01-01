import { F, isWallType } from './tiles.js';

export const hallSheet = 'ウィンターベル (9)';

export function hallFrieze(sheet, frame, bed) {
  return sheet === hallSheet && bed === 1655 && [1, 3, 44, 226].includes(frame & 255);
}

// Original drawing rows, top to bottom. An asterisk hangs above a
// path, a dot is open and a hash blocks. A missing tip or a changed
// centre must not create a new obstacle.
const patterns = new Map([
  [38, ['iceMirror', 3.92, '* # #']],
  [40, ['iceDoor', 5.17, '*** *** *.* #.#']],
  [43, ['iceLancet', 4.95, '* * * #']],
  [47, ['prayingIce', 2.56, '* #']],
  [61, ['wingedIce', 5.32, '*** *** *** ###']],
  [68, ['toyPenguin', 0.62, '.']],
  [72, ['iceCanopy', 7.54, '***** ***** ***** ***** *#.#* #*.*# .#.#.']],
  [93, ['wingedIce', 5.32, '*** *** *** ###']],
  [128, ['cutIcePier', 5.24, '** ** ## ##']],
  [130, ['icePortico', 6.01, '***** ***** ##.## ##.##']],
  [135, ['flutedIce', 4.42, '* * #']],
  [168, ['icePortal', 6.02, '##### ##### ##.## ##.##']],
  [189, ['iceMullion', 5.74, '# # # #']],
  [190, ['iceWindow', 5.74, '# . . #']],
  [191, ['iceMullion', 5.74, '# # # #']],
  [225, ['blueStandard', 3.36, '* * #']],
]);
const flagsOf = { '*': F.STAR, '#': F.ALL, '.': 0 };

export function frostHallPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(hallSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const at = (x, y) => grid.valid(x, y) && !occupied.has(x + grid.w * y) ? grid.tile(x, y, 2) - base : -1;
  const mask = k => grid.flag(base + k) & (F.ALL | F.STAR);

  function place(x, y, rows, style, high, drawing) {
    const k = rows[0][0], w = rows[0].length, h = rows.length, feet = [], cells = [], cols = [];
    const roof = style === 'iceCanopy', toy = style === 'toyPenguin';
    const raised = roof || toy;
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = 0; j < h; j++) {
        const a = x + i, b = y + j, frame = rows[j][i];
        if (at(a, b) !== frame) return;
        const flags = mask(frame), floor = grid.tile(a, b, 0);
        const expected = drawing ? flagsOf[drawing[j][i]] : frame === 208 || frame === 210 ? 0 : F.ALL;
        if (flags !== expected) return;
        // Preserve both the walking strip and any events that use it.
        if ((k === 40 && i === 1 || (k === 130 || k === 168) && i === 2) &&
            j >= h - 2 && !grid.anyPassable(a, b)) return;
        if (roof) {
          if (!isWallType(floor)) return;
          if (j >= h - 2 && flags === F.ALL) feet.push([a, b]);
        } else if (toy) {
          if (flags || !grid.anyPassable(a, b) || isWallType(floor)) return;
          feet.push([a, b]);
        } else if (flags === F.ALL && !isWallType(floor) && !isWallType(grid.tile(a, b, 1)) &&
            !(grid.flag(floor) & F.ALL)) feet.push([a, b]);
        cells.push([a, b]);
        col.unshift(base + frame);
      }
      cols.push(col);
    }
    // A missing pier cannot carry its arch. Do not attach the concealed
    // floor of the landing or an adjacent wall to the destructible prop.
    const bottom = y + h - 1;
    if (!feet.length || roof && feet.length !== 4 || k === 40 && feet.length !== 2 ||
        k === 130 && feet.length !== 6 || k === 168 && feet.length !== 4) return;
    if (k === 40 || k === 130 || k === 168) {
      for (const dx of [-1, 1]) if (!feet.some(([a]) => a === x + (w - 1) / 2 + dx)) return;
    }
    const top = Math.min(...feet.map(([, b]) => b));
    const anchor = feet.find(([, b]) => b === bottom);
    if (!anchor) return;
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style, pose: k, model: 'scenery', interior: true, hall: true, high, w, depth: bottom - top + 1,
      x: x + (w - 1) / 2, y: (top + bottom) / 2, anchor, cells, feet, cols, standKey: 'hall:' + anchor,
      preserveLane: true, onLedge: raised, keepBed: raised, foundation: !toy, flatBase: !raised });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0 || k > 255) continue;
    if (patterns.has(k)) {
      const [style, high, mask] = patterns.get(k), drawing = mask.split(' ');
      place(x, y, drawing.map((row, j) =>
        Array.from(row, (_, i) => k + 8 * j + i)), style, high, drawing);
    } else if (k === 208 || k === 210) {
      place(x, y, [[k], [k + 8], [26], [34]], 'iceParapet', 2.43);
    } else if (k === 217) {
      if (at(x, y + 1) === 26) place(x, y, [[217], [26], [34]], 'iceParapet', 2.43);
      else if (at(x, y + 1) === 44) place(x, y, [[217]], 'iceBalusters', 1.08);
    } else if (k === 25 || k === 27) {
      place(x, y, [[k], [k + 8], [k === 25 ? 35 : 34]], 'iceReturn', 2.39);
    } else if (k === 32 || k === 36) {
      const b = at(x, y + 1);
      if (b === 34 || b === 35) place(x, y, [[k], [b]], 'iceReturn', 1.63);
      else if (at(x, y - 1) === k - 8) place(x, y, [[k]], 'iceEnd', 1.28);
    }
  }
}

export function hallTargets(prop, piece) {
  const { style, x, y, high } = piece;
  if (style === 'iceDoor' || style === 'icePortal' || style === 'icePortico') {
    // The narrow centre is open to arrows and spells below the lintel.
    const low = style === 'iceDoor' ? 2.86 : 3.27;
    prop.targets.push([x, y, low, high, 0.87]);
  } else if (style === 'iceCanopy') {
    prop.targets.push([x, y, 4.13, high, 1.79]);
  } else if (style === 'toyPenguin') prop.targets = [[x, y, 0, high, 0.26]];
}
