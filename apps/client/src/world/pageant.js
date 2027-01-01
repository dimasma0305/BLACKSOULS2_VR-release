import { F, isWallSide } from './tiles.js';
import { ossuarySheet } from './vault.js';
import { toySheet } from './diorama.js';
import { tileDrawing } from './tile-drawing.js';

const quay = 'クイーン・ランド (6)', rides = 'クイーン・ランド', signs = 'クイーン・ランド (3)';
const midway = 'クイーン・ランド６', cliff = 'クイーン・ランド (4)';
const spore = '7770a614bb33469e1ef6504c5c2ded4b_f1dd98d9deb7e0ad5d83115b22ff5ea9';
export const pageantSheets = [quay, rides, signs, midway, cliff, toySheet, spore, ossuarySheet];

export function pageantSurface(grid, x, y, t) {
  if (!(t > 0 && t < 1024) || grid.flag(t) & (F.STAR | F.ALL)) return false;
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if (sheet === spore && k >= 8 && k <= 10) return 'stair tread';
  if (sheet === midway && k === 170) return 'tent threshold';
  if (sheet === quay) {
    if ([130, 131, 138, 139].includes(k)) return 'bridge paving';
    if (k === 34) return 'transparent floor mask';
  }
  // Blank tiles remove a collision from the layer below. The faint
  // left edge of frame 15 is three pixels of a neighbouring drawing.
  if (sheet === ossuarySheet && [15, 34, 35, 38, 39].includes(k)) return 'passage mask';
  return false;
}

function harbour({ rect }, x, y, k) {
  if (k === 6) rect(x, y, k, 2, 4, 'pageantCanopy', 3.57, 0.17, { depth: 2, onLedge: true });
  if (k === 32 || k === 33) rect(x, y, k, 1, 1, 'pageantSpout', 1.29, 0.29, { onLedge: true });
  if (k === 145 || k === 161)
    rect(x, y, k, 3, 2, 'pageantBoat', 1.32, 0.76, { depth: 2, onLedge: true });
  if (k === 150 || k === 159) rect(x, y, k, 1, 1, 'pageantCrate', 1.176, 0.68);
  if (k === 199) rect(x, y, k, 1, 2, 'pageantOre', 1.336, 0.652);
  if (k === 167) rect(x, y, k, 1, 1, 'pageantBarrel', 1.326, 0.519, { onLedge: true });
}

function fair({ rect, stamp }, x, y, k) {
  if (k === 47) {
    // A raised track spans water, roof and roadway. The moving event
    // remains independent of the supports beneath it.
    stamp(x, y, [Array(4).fill(47), Array(4).fill(55)],
      'pageantRail', 2.331, 0.37, { onLedge: true });
  }
  if (k === 145) rect(x, y, k, 3, 3, 'cornCart', 2.608, 0.77, { depth: 3 });
  if (k === 236 || k === 238) rect(x, y, k, 1, 2, 'pageantBalloon', 2.19, 0.52, { onLedge: true });
}

function directions(grid, { at, rect, stamp }, x, y, k) {
  if (k >= 8 && k <= 15 && at(x, y + 1) === k + 8) {
    const depth = grid.anyPassable(x, y) || isWallSide(grid.tile(x, y, 0)) ? 1 : 2;
    rect(x, y, k, 1, 2, 'pageantSign', 2.31, 0.266, { depth });
  }
  if ([1, 2, 4, 5, 6, 22, 24, 25, 26].includes(k))
    rect(x, y, k, 1, 1, 'pageantSign', 1.39, 0.25, { onLedge: grid.anyPassable(x, y) });
  if (k === 30) stamp(x, y, [[30, 31], [38, null], [46, null]],
    'pageantSign', 3.12, 0.234, { depth: 2 });
}

export function pageantPieces(grid, pieces, occupied) {
  for (const sheet of [quay, rides, signs, midway, cliff, toySheet]) {
    if (!grid.tileset.tileset_names.includes(sheet)) continue;
    const drawing = tileDrawing(grid, pieces, occupied, sheet, 'pageant');
    const { at, rect, stamp } = drawing;
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = at(x, y);
      if (k < 0) continue;
      const start = pieces.length;
      if (sheet === quay) harbour(drawing, x, y, k);
      if (sheet === rides) fair(drawing, x, y, k);
      if (sheet === signs) directions(grid, drawing, x, y, k);
      if (sheet === midway && [37, 38, 61].includes(k)) {
        const pattern = k === 38 ? [38, 46, 70, 78] : [k, k + 8, k + 16];
        stamp(x, y, pattern.map(value => [value]), 'pageantFence', 1.65, 0.145,
          { depth: pattern.length, onLedge: true });
      }
      if (sheet === cliff && k === 0 && rect(x, y, k, 3, 3, 'pageantCastle', 4.32, 0.746, { depth: 3 })) {
        // The island floats in an authored void. The lower apron and
        // west corner must stay passable, including the painted lip.
        const p = pieces.at(-1);
        p.depth = 2;
        p.y = y + 0.5;
        p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b));
        if (!p.feet.length) {
          p.feet = [[x + 1, y + 1]];
          p.onLedge = p.keepBed = true;
        }
        p.anchor = p.feet[0];
      }
      if (sheet === toySheet && k === 154) rect(x, y, k, 2, 2, 'pageantFireplace', 2.482, 0.717);
      if (pieces.length > start && !pieces.at(-1).onLedge) pieces.at(-1).flatBase = true;
    }
  }
}

export function pageantTargets(prop, { style, x, y, high, pose, feet }) {
  if (style === 'pageantCanopy') {
    prop.targets = feet.map(([a, b]) => [a, b, 2.28, 3.18, 0.83]);
    for (const side of [-1, 1]) for (const edge of [-1, 1])
      prop.targets.push([x + side * 0.862, y + edge * 0.822, 0, 2.36, 0.138]);
    prop.targets.push([x, y, 3.04, high, 0.694]);
  }
  if (style === 'pageantRail') {
    prop.targets = feet.map(([a, b]) => [a, b, 2.04, high, 0.796]);
    prop.targets.push([x - 1.86, y - 0.35, 0, 2.1, 0.159]);
  }
  if (style === 'pageantOre' || style === 'pageantCrate') prop.seatHeight = high;
  if (style === 'pageantFence')
    prop.targets = feet.flatMap(([a, b]) => [-1, 0, 1].map(j => [a + (pose === 38 ? -0.41 : 0.41),
      b + j / 3, 0, high, 0.257]));
  if (style === 'pageantBalloon')
    prop.targets = [[x, y, 0, 0.79, 0.107], [x, y, 0.73, high, 0.576]];
  if (style === 'pageantSign') {
    const rear = pose === 25 || pose === 26;
    const a = pose === 30 ? x - 0.5 : x, b = rear ? y - 0.38 : y;
    prop.targets = [[a, b, 0, high, 0.16]];
    for (const j of [-1, 0, 1])
      prop.targets.push([a + (pose === 30 ? 1 : 0) + j * 0.29, b, high - 0.82, high, 0.267]);
  }
}
