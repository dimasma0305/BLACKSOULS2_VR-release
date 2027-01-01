import { isWallTop } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';

const arches = '心臓の庭園', lake = '心臓の庭園3';
const gates = [12, 36, 56, 84, 136, 184, 208, 212, 232, 236];

// The umber threshold is also used on its own as a path between the
// roses. A complete vaulted opening claims its own copy first.
export function heartwaySurface(grid, x, y, t) {
  return (t & 255) === 202 && grid.tileset.tileset_names[5 + (t >> 8)] === arches &&
    grid.anyPassable(x, y) && 'garden threshold';
}

function gateways(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, arches, 'heartway');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (!gates.includes(k)) continue;
    const stone = k === 184 || k === 208 || k === 232;
    const lip = isWallTop(grid.tile(x, y + 2, 0));
    if (!rect(x, y, k, 4, 3, stone ? 'heartwayVault' : 'heartwayRose', stone ? 4.52 : 4.45, 0.51, { onLedge: lip })) continue;
    const p = pieces.at(-1);
    p.feet = p.feet.filter(([a]) => a === x || a === x + 3);
    p.anchor = [x + 1, y + 2];
    p.flatBase = !lip;
  }
}

function ponds(grid, pieces, occupied) {
  const { at, rect } = tileDrawing(grid, pieces, occupied, lake, 'heartway');
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 56 || k === 80) {
      if (!rect(x, y, k, 5, 3, 'heartwayLog', 1.04, 0.55, { depth: 3 })) continue;
      const p = pieces.at(-1);
      p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b));
      if (!p.feet.length) {
        p.onLedge = p.keepBed = true;
        p.feet = [[p.x, p.y]];
      }
      p.anchor = [p.x, p.y];
      p.flatBase = true;
    } else if (k === 47 || k === 61 || k === 78 || k === 94 || k === 107) {
      const width = k === 47 ? 1 : k === 107 || k === 61 ? 3 : 2;
      const depth = k === 47 ? 1 : k === 107 ? 3 : 2;
      rect(x, y, k, width, depth, 'heartwayPads', k === 47 || k === 78 ? 0.085 : 0.397,
        0.44, { depth, onLedge: true });
    }
  }
}

export function heartwayPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  if (names.includes(arches)) gateways(grid, pieces, occupied);
  if (names.includes(lake)) ponds(grid, pieces, occupied);
}

export function heartwayTargets(prop, { style, x, y, high, feet }) {
  if (style === 'heartwayPads') return;
  prop.supports = feet;
  if (style === 'heartwayLog') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, high, 0.62]);
    return;
  }
  prop.targets = [];
  for (const sign of [-1, 1]) {
    prop.targets.push([x + sign * 1.5, y, 0, 3.05, 0.53],
      [x + sign * 1.18, y, 2.65, 4.06, 0.51],
      [x + sign * 0.432, y, 3.31, high, 0.689]);
  }
}
