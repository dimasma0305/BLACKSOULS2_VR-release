import { F, isA1, isWallSide, isWallType } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

export const pumpkinSheet = 'かぼちゃの家Ｂ';
export const shellSheet = 'オイスターＢ';

export function gourdMargin(grid, x, y, t) {
  const k = t & 255;
  if (grid.tileset.tileset_names[5 + (t >> 8)] === shellSheet &&
      [153, 161, 231, 244, 245, 247, 252, 253, 254, 255].includes(k) && grid.anyPassable(x, y))
    return 'transparent sea passage';
}

export function gourdSurface(grid, x, y, t) {
  if (!t || t >= 1024 || grid.flag(t) & (F.ALL | F.STAR)) return false;
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if (sheet === shellSheet && [129, 147, 155].includes(k)) return 'pale stone paving';
  if (sheet !== pumpkinSheet) return false;
  // The oval welcome mat is on the approach to the writing counter.
  const pair = k === 163 ? 1 : k === 164 ? -1 : 0;
  if (pair && grid.tile(x + pair, y, 2) === t + pair) return 'braided mat';
  if (k >= 225 && k <= 243 && k % 8 >= 1 && k % 8 <= 3) {
    const a = x - (k % 8), row = t - (k % 8);
    // Rail art has already been lifted into props when the mesh samples
    // the floor. Match the three remaining strips across the lane.
    if (grid.tile(a + 1, y, 2) === row + 1 && grid.tile(a + 2, y, 2) === row + 2 &&
        grid.tile(a + 3, y, 2) === row + 3) return 'stair tread';
  }
  return false;
}

function pumpkinRoom(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, pumpkinSheet, 'gourd');
  const mask = (x, y) => grid.flag(grid.tile(x, y, 2)) & (F.ALL | F.STAR);
  const wall = (x, y) => isWallSide(grid.tile(x, y, 0));
  const loose = { onLedge: true };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k < 0) continue;
    if (k === 5 || k === 7) {
      if (wall(x, y) && !wall(x, y + 1)) rect(x, y, k, 1, 2, 'gourdCupboard', 2.43, 0.62);
    } else if (k === 8 && mask(x, y) === F.STAR) {
      rect(x, y, k, 1, 3, 'gourdBed', 1.41, 0.69, { depth: 2 });
    } else if (k === 32) {
      stamp(x, y, [[32, 33], [42, 43], [50, 51]], 'gourdBed', 1.41, 0.69, { depth: 3 });
    } else if (k === 35 && !mask(x, y)) rect(x, y, k, 1, 1, 'gourdCushion', 0.32, 0.48, loose);
    else if (k === 37) rect(x, y, k, 1, 1, 'gourdStand', 0.67, 0.59);
    else if (k === 23 || k === 38 || k === 39 || k === 54 || k === 55) {
      if (mask(x, y) === F.STAR && mask(x, y + 1) === F.ALL)
        rect(x, y, k, 1, 2, k === 23 ? 'gourdGarland' : 'gourdVine', k === 23 ? 2.12 : 1.92, 0.54);
    } else if (k === 60 && wall(x, y))
      rect(x, y, k, 1, 2, 'gourdBloom', 0.97, 0.39);
    else if (k === 69)
      rect(x, y, k, 3, 1, 'gourdTable', 0.91, 0.61);
    else if (k === 88 || k === 96)
      rect(x, y, k, 3, 1, 'gourdSofa', 1.42, 0.63, loose);
    else if (k === 91)
      rect(x, y, k, 1, 1, 'gourdSeat', 1.42, 0.59, loose);
    else if (k === 92 && wall(x, y))
      rect(x, y, k, 2, 2, 'gourdShelf', 2.32, 0.67);
    else if ((k === 104 || k === 105 || k === 113) && !wall(x, y))
      rect(x, y, k, 1, 1, 'gourdPumpkin', 1.01, 0.57);
    else if (k === 106 || k === 107)
      rect(x, y, k, 1, 2, 'gourdLantern', 1.41, 0.56);
    else if (k === 149 && wall(x, y))
      rect(x, y, k, 3, 2, 'gourdHearth', 2.37, 0.67);
    else if (k === 152)
      rect(x, y, k, 3, 3, 'gourdPot', 2.02, 0.73, { depth: 3 });
    else if (k === 166)
      rect(x, y, k, 2, 2, 'gourdKegs', 1.52, 0.56);
    else if (k === 171 || k === 195) {
      // Two mirror-image vineyard trellises. The corner upper tile is
      // fully transparent and the opposite lower edge is walkable.
      if (isA1(grid.tile(x, y, 0)) && rect(x, y, k, 2, 3, 'gourdTrellis', 2.75, 0.63)) {
        const p = pieces.at(-1);
        p.y = y + 1;
        p.feet = [[x, p.y], [x + 1, p.y], [x + Number(k === 171), y + 2]];
        p.anchor = p.feet[0];
      }
    } else if (k === 181) rect(x, y, k, 1, 1, 'gourdCrate', 1.19, 0.63);
    else if (k === 182 && wall(x, y)) rect(x, y, k, 2, 2, 'gourdCrate', 1.99, 0.69);
    else if (k >= 224 && k <= 244 && (k % 8 === 0 || k % 8 === 4)) {
      // The rails are painted over both wall caps and vertical courses.
      // Mount on the stair side without moving the original cliff.
      const sign = k % 8 === 0 ? 1 : -1;
      if (gourdSurface(grid, x + sign, y, grid.tile(x + sign, y, 2)) === 'stair tread' &&
          rect(x, y, k, 1, 1, 'gourdRail', k === 232 || k === 236 ? 1.02 : 1.39, 0.24, loose)) {
        const p = pieces.at(-1);
        p.x += sign * 0.595;
        p.anchor = [x + sign, y];
      }
    }
  }
}

function tideRoom(grid, pieces, occupied) {
  const { at, rect, stamp } = tileDrawing(grid, pieces, occupied, shellSheet, 'gourd');
  const loose = { onLedge: true };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y), lower = grid.tile(x, y, 0);
    if (k < 0 || isWallSide(lower) && k !== 136) continue;
    const onLedge = grid.anyPassable(x, y) || isWallType(lower);
    if (k === 24) rect(x, y, k, 1, 2, 'reefRock', 1.83, 0.59);
    else if (k === 30) rect(x, y, k, 1, 1, 'coralHead', 0.99, 0.6);
    else if (k === 69) rect(x, y, k, 1, 1, 'reefTuft', 0.66, 0.54);
    else if ([80, 82, 96, 104].includes(k)) rect(x, y, k, 1, 1, 'gourdCoral', 1.33, 0.47, { onLedge });
    else if (k === 86) rect(x, y, k, 1, 2, 'gourdRock', 1.27, 0.6, loose);
    else if (k === 106) rect(x, y, k, 1, 1, 'gourdStick', 0.215, 0.46, loose);
    else if (k >= 107 && k <= 111) rect(x, y, k, 1, 1, 'gourdFlask', 0.263, 0.43, loose);
    else if ((k === 116 || k === 118) && isWallType(grid.tile(x, y + 1, 0)))
      rect(x, y, k, 2, 2, 'driftRoots', 1.73, 0.64, loose);
    else if (k === 122) {
      if (at(x + 1, y) === 123) rect(x, y, k, 2, 1, 'driftRoots', 0.83, 0.57, loose);
      else if (isWallType(lower)) rect(x, y, k, 1, 1, 'gourdStick', 0.215, 0.46, loose);
    } else if (k === 136 || k === 139) {
      const wide = k === 139;
      const pattern = wide ?
        [[139, 137, 137, 131], [144, 145, 145, 146], [152, null, null, 154], [160, null, null, 162]] :
        [[136, 137, 138], [144, 145, 146], [152, null, 154], [160, null, 162]];
      if (stamp(x, y, pattern, 'gourdArch', 4.82, 0.68)) {
        // Only the two jambs touch ground. Leave the event opening and
        // the artist's empty centre tiles with the map.
        pieces.at(-1).flatBase = true;
      }
    } else if (k === 146 && at(x, y - 1) === 155)
      rect(x, y, k, 1, 3, 'gourdRock', 2.68, 0.59);
    else if (k === 157 && isWallType(lower))
      rect(x, y, k, 3, 3, 'coveDinghy', 1.15, 0.69, { depth: 2, onLedge: true });
    else if (k === 190 && at(x + 1, y) === 191)
      rect(x, y, k, 2, 2, 'reefRift', 0.51, 0.71, { depth: 2 });
    else if (k === 190 && !grid.anyPassable(x, y))
      rect(x, y, k, 1, 1, 'reefRift', 0.51, 0.69);
    else if (k === 213 && isWallType(lower))
      rect(x, y, k, 3, 1, 'reefRift', 0.51, 0.71, loose);
  }
}

export function gourdPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (names.includes(pumpkinSheet, 5)) pumpkinRoom(grid, pieces, occupied);
  if (names.includes(shellSheet, 5)) tideRoom(grid, pieces, occupied);
}

export function gourdTargets(prop, { style, x, y, feet, high, pose, w }) {
  if (style === 'gourdSofa' || style === 'gourdSeat') prop.seatHeight = 0.59;
  if (style === 'gourdCushion') prop.seatHeight = high;
  if (style === 'gourdArch') {
    prop.supports = feet;
    for (let i = 1; i < w - 1; i++) prop.targets.push([feet[0][0] + i, y, 2.83, high, 0.723]);
  }
  if (style === 'gourdRail') prop.targets = [-0.26, 0.26].map(d => [x, y + d, 0, high, 0.37]);
  if (style === 'gourdTrellis') prop.targets = feet.slice(0, 2).map(([a, b]) => [a, b, 0, high, 0.69]);
  if (style === 'coveDinghy') prop.targets = feet.map(([a, b]) => [a, y + (b - y) * 0.62, 0, a === x ? 0.85 : high, 0.62]);
  if (style === 'gourdHearth') prop.targets = feet.map(([a, b]) => [a, b, a === x ? 1.55 : 0, high, 0.69]);
  if (style === 'gourdCrate' && pose === 182) prop.targets.push([x, y, 1.19, high, 0.46]);
}
