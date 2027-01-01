import { isWallSide, isWallTop } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';
import { wardSheet } from './ward.js';

const inn = 'ラドウィッジ下層 (4)';
export const lodgingSheets = [inn, wardSheet];

export function lodgingMaterial(style) {
  switch (style) {
    case 'lodgingPanel': case 'lodgingBasin': case 'lodgingFridge': case 'lodgingTill':
    case 'lodgingStove': case 'lodgingHob': case 'lodgingLocker': return 'metal';
    case 'lodgingUrinal': case 'lodgingJar': case 'lodgingBath': return 'clay';
    case 'lodgingHearth': return 'stone';
    case 'lodgingFern': return 'plant';
    case 'lodgingLight': return 'glass';
    default: return 'wood';
  }
}

const items = {
  220: ['lodgingJar', 0.75, 0.37],
  221: ['lodgingJar', 0.54, 0.25],
  228: ['lodgingLogs', 0.88, 0.59],
  231: ['lodgingCrate', 1.17, 0.63],
  237: ['gardenCask', 1.05, 0.5],
  245: ['gardenCask', 1.05, 0.5],
  250: ['basket', 0.95, 0.47],
  251: ['lodgingFern', 1.04, 0.49],
  252: ['lodgingFern', 1.04, 0.49],
  253: ['lodgingFern', 1.04, 0.49],
};

// A flat menu sign overlaps a roof cap above the register. Its printed
// top remains in the same wall stack as the lower half.
export function lodgingSurface(grid, x, y, t) {
  if (grid.tileset.tileset_names[5 + (t >> 8)] === wardSheet && (t & 255) === 223 &&
      isWallTop(grid.tile(x, y, 0)) && grid.tile(x, y + 1, 2) === t + 8)
    return 'menu board crest';
}

export function lodgingPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  for (const sheet of lodgingSheets) {
    if (!names.includes(sheet, 5)) continue;
    const { at, stamp, rect } = tileDrawing(grid, pieces, occupied, sheet, 'lodging');
    const wall = (x, y) => isWallSide(grid.tile(x, y, 0));
    const cap = (x, y) => isWallTop(grid.tile(x, y, 0));
    const open = (x, y) => grid.anyPassable(x, y);
    const raised = { onLedge: true };

    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      if (k < 0) continue;
      const place = (w, h, style, high, radius, opts) => rect(x, y, k, w, h, style, high, radius, opts);
      // A sleeping mat or a round table can end in an entirely passable
      // painted row. Put the feet on the blocked row and own both drawings.
      function tail(w, h, style, high, radius) {
        const foot = y + h - 2;
        if (!grid.valid(x + w - 1, foot + 1)) return;
        const ledge = cap(x, foot);
        if (!place(w, h, style, high, radius, { onLedge: ledge })) return;
        const p = pieces.at(-1);
        p.y--;
        p.feet = p.feet.map(([a]) => [a, foot]);
        p.anchor = p.feet[0];
      }

      if (sheet === inn) {
        if (k === 16 || k === 17 || k === 22 || k === 42) tail(k < 22 ? 1 : 2, 3, 'lodgingCot', 1.04, 0.66);
        else if (k === 40 || k === 56) {
          if (!wall(x, y)) tail(2, 2, 'lodgingCot', 1.04, 0.66);
          else place(2, 2, 'lodgingCot', 1.04, 0.66, open(x, y + 1) && open(x + 1, y + 1) ? raised : {});
        } else if (k === 238) {
          stamp(x, y, [[238, 239], [254, 255]], 'lodgingBath', 0.93, 0.62);
        } else if (k === 7) place(1, 2, 'lodgingFern', 1.96, 0.45);
        else if (k === 1) place(1, 2, 'lodgingChair', 1.25, 0.49);
        else if (k === 4) tail(2, 2, 'lodgingMeal', 1.25, 0.57);
        else if (k === 18 && place(3, 3, 'lodgingMeal', 1.25, 0.62, { depth: 3 })) {
          // Four empty corners of the dining group remain lanes.
          const p = pieces.at(-1);
          p.feet = p.feet.filter(([a, b]) => a === p.x || b === p.y);
          p.anchor = [p.x, p.y];
        } else if (k === 21) place(1, 3, 'lodgingMeal', 1.25, 0.57, { depth: 3 });
        else if (k === 66 || k === 68) place(k === 66 ? 1 : 2, 2, 'lodgingSettee', 1.18, 0.61);
        else if (k === 89) place(1, 2, 'lodgingDesk', 0.91, 0.51, { depth: 2 });
        else if (k === 110 && wall(x, y) && wall(x, y + 1)) place(2, 3, 'lodgingBooks', 2.53, 0.51, raised);
        else if (k === 166 && !wall(x, y)) place(1, 2, 'lodgingLight', 2.31, 0.47, raised);
        else if (k === 196) place(1, 3, 'lodgingStove', 2.92, 0.61);
        else if (k >= 200 && k <= 203) place(1, 2, 'lodgingCounter', k === 201 ? 1.38 : 1.06, 0.64, k === 203 ? raised : {});
        else if (k === 215) place(1, 2, 'lodgingCrate', 1.17, 0.63);
        else if (k === 218) place(2, 2, 'lodgingCrate', 2.34, 0.66);
        else if (k === 222) place(1, 2, 'rumCask', 1.168, 0.51);
        else if (k === 234) place(3, 2, 'lodgingHearth', 2.13, 0.66);
        else if (items[k] && !wall(x, y)) place(1, 1, ...items[k]);
        continue;
      }

      // The upper kitchens sit above a roof with a void immediately north.
      // Only the bottom courses carry a load. Keep the void and cap in place.
      if (k === 0 && cap(x, y + 3) && cap(x, y + 6))
        place(1, 7, 'lodgingPanel', 2.6, 0.58, { onLedge: true, depth: 4 });
      else if (k === 2 && cap(x, y + 1)) stamp(x, y, [[2, 1], [10, 9]], 'lodgingFridge', 2.29, 0.64, raised);
      else if (k >= 4 && k <= 7 && cap(x, y + 1)) place(1, 2, 'lodgingLocker', 2.15, 0.57, raised);
      else if ((k === 168 || k === 170) && cap(x, y + 1)) place(2, 2, 'lodgingHob', 1.95, 0.65, raised);
      else if (k === 56) place(1, 2, 'lodgingChair', 1.25, 0.49, { depth: 2 });
      else if ((k === 63 || k === 87) && wall(x, y) && open(x, y + 2))
        place(1, 3, 'lodgingLocker', 2.15, 0.5, raised);
      else if (k === 77) place(2, 2, 'lodgingSideboard', 1.73, 0.66);
      else if (k === 88) place(2, 3, 'lodgingHutch', 2.51, 0.64);
      else if (k === 90 || k === 91) place(1, 2, 'lodgingSettee', 1.18, 0.61, { depth: 2 });
      else if (k === 93) place(2, 2, 'lodgingSettee', 1.18, 0.61);
      else if (k === 106) place(2, 1, 'lodgingSettee', 1.18, 0.61);
      else if (k === 130) place(1, 2, 'lodgingUrinal', 1.94, 0.47);
      else if (k === 142) place(1, 2, 'lodgingBasin', 1.38, 0.54, raised);
      else if (k === 143) place(1, 3, 'lodgingBath', 0.93, 0.64, { depth: 3 });
      else if (k === 187) place(1, 2, 'lodgingTill', 1.65, 0.64);
      else if (k === 192 || k === 200) place(1, 1, 'lodgingBench', 1.11, 0.61);
      else if (k >= 201 && k <= 203) place(1, 1, 'lodgingCounter', 1.06, 0.63, { pose: k + 256 });
      else if (k === 204 || k === 205) place(1, 1, 'lodgingStool', 0.63, 0.36, raised);
      else if (k === 211 || k === 220) place(1, k === 211 ? 3 : 2, 'lodgingFern', k === 211 ? 2.54 : 1.66, 0.49);
      else if ([239, 244, 247, 252, 253, 254, 255].includes(k) && place(1, 1, 'lodgingDisplay', 1.31, 0.61)) {
        if (k === 244 && at(x + 1, y) === 245 && open(x + 1, y)) {
          const p = pieces.at(-1);
          occupied.add(x + 1 + y * grid.w);
          p.cells.push([x + 1, y]);
          p.cols[0].push(grid.tile(x + 1, y, 2));
        }
      }
    }
  }
}

// A tall wall drawing can run behind another wall, a lane, or a roof.
// Fit it on the exposed side of that same support. Projection removes
// only the paint from the view, leaving authored passage bits intact.
export function lodgingMounts(grid, occupied, hidden, mounts) {
  const key = (x, y) => x + y * grid.w;
  const wall = (x, y) => grid.valid(x, y) && isWallSide(grid.tile(x, y, 0));
  const open = (x, y) => grid.valid(x, y) && grid.anyPassable(x, y);
  for (const sheet of lodgingSheets) {
    const layer = grid.tileset.tileset_names.indexOf(sheet, 5);
    if (layer < 5) continue;
    const base = (layer - 5) * 256;
    const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - base : -1;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      if (k <= 0 || k > 255 || hidden.has(key(x, y)) || occupied.has(key(x, y))) continue;
      function mount(a, b, side, bottom, high, n = 2) {
        const id = key(a, b);
        if (!wall(a, b) || open(a, b) || mounts.has(id)) return;
        const tiles = [];
        for (let i = 0; i < n; i++) {
          const p = key(x, y + i);
          if (at(x, y + i) !== k + 8 * i || occupied.has(p) || hidden.has(p)) return;
          tiles.push(base + k + 8 * i);
        }
        for (let i = 0; i < n; i++) hidden.add(key(x, y + i));
        mounts.set(id, { sheet, tiles, side, bottom, high });
      }
      if (sheet === wardSheet) {
        if (k === 223 && isWallTop(grid.tile(x, y, 0)) && at(x, y + 2) === 63 && at(x, y + 3) === 71)
          mount(x, y + 3, 'S', 1.64, 1.33);
        continue;
      }
      if (!wall(x, y)) continue;
      if ((k === 150 || k === 151) && y === 0 && at(x, y + 1) === k + 8 && wall(x, y + 1)) {
        // The northern edge has no front. Keep the two lights as
        // skylights with an independently breakable tile beneath each.
        const id = key(x, y + 1);
        if (occupied.has(id) || hidden.has(id) || mounts.has(id) || open(x, y + 1)) continue;
        mount(x, y, 'top', 0, 1, 1);
        if (!hidden.has(key(x, y))) continue;
        hidden.add(id);
        mounts.set(id, { sheet, tiles: [base + k + 8], side: 'top' });
      } else if ((k === 134 || k === 135) && wall(x, y + 2)) {
        const edge = k === 134 ? x + 2 : x + 1;
        if (open(edge + 1, y) && open(edge + 1, y + 1)) mount(edge, k === 134 ? y + 1 : y, 'E', 0.3, 1.6);
      } else if (k === 162 && wall(x + 2, y) && open(x + 3, y)) mount(x + 2, y, 'E', 0.2, 1.66);
      else if ((k === 163 || k === 164) && grid.tile(x, y + 2, 0) >= 4064 && grid.tile(x, y + 2, 0) <= 4111)
        mount(x, y + 1, 'S', 1.02, 0.96);
      else if (k === 167 && at(x, y + 3) === 167 && at(x, y + 4) === 175)
        mount(x, y + 7, 'S', 0.55, 2);
      else if (k === 193 && at(x - 1, y) === 194 && open(x + 1, y)) mount(x, y, 'E', 0.52, 1, 1);
      else if ((k === 214 || k === 197) && open(x, y) && occupied.has(key(x, y + 1)))
        mount(x, y + 1, 'N', 1.31, 0.94, 1);
      else if (k === 198 && open(x, y) && open(x + 1, y + 2)) mount(x, y + 2, 'E', 0.67, 1.72);
      else if (k === 199 && open(x, y) && open(x, y + 2)) mount(x + 1, y + 2, 'W', 0.67, 1.72);
    }
  }
}

export function lodgingTargets(prop, piece) {
  const { x, y, style, pose, feet } = piece;
  if (style === 'lodgingBooks' || style === 'lodgingLocker' && (pose === 63 || pose === 87))
    prop.targets = feet.map(([a, b]) => [a, b - 0.27, 0, piece.high, 0.38]);
  if (style === 'lodgingBasin') prop.targets = [[x, y - 0.17, 0, piece.high, 0.51]];
  if (style === 'lodgingChair') prop.targets = [[x, y, 0, piece.high, 0.49]];
  if (style === 'lodgingChair' || style === 'lodgingSettee' || style === 'lodgingBench')
    prop.seatHeight = 0.56;
  if (style === 'lodgingStool') prop.seatHeight = 0.63;
  if (style === 'lodgingMeal') {
    const r = pose === 18 ? 0.985 : 0.557;
    const dx = pose === 21 ? 0 : pose === 4 ? 0.665 : 0.875;
    const dy = pose === 4 ? 0 : 0.875;
    prop.targets = [[x, y, 0, 0.94, r]];
    for (const sign of [-1, 1]) {
      if (dx) prop.targets.push([x + dx * sign, y, 0, 1.25, 0.43]);
      if (dy) prop.targets.push([x, y + dy * sign, 0, 1.25, 0.43]);
    }
  }
}
