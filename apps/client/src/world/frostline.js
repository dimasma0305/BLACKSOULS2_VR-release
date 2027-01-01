import { F, isRoof, isWallSide, isWallTop } from './tiles.js';
import { frostlineFixture } from './frostline-fixtures.js';
import { tileDrawing } from './tile-drawing.js';

export const frostlineSheets = ['雪国 (2)', '雪国 (3)', '雪国 (4)', 'ウィンターベル', 'ウィンターベル (11)', 'かまくらTile', '雪仕様吊橋タイル'];
const [village, fort, road, chains, cave, huts, crossing] = frostlineSheets;
const ledge = { onLedge: true };

export function frostlineMaterial(style) {
  if (style === 'frostlineCrystal' || style === 'frostlineDome') return 'ice';
  if (style === 'frostlineChain' || style === 'frostlineLamp') return 'metal';
  if (style === 'frostlineFlue' || style === 'frostlineOven') return 'stone';
  if (style === 'frostlineSweet' || style === 'frostlineBauble') return 'glass';
  return 'wood';
}

export function frostlineSurface(grid, x, y, t) {
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if (sheet === road && k >= 240 && k <= 242 && grid.anyPassable(x, y)) return 'empty snow overlay';
  if (sheet === chains && k >= 32 && k <= 39 && grid.anyPassable(x, y)) return 'chain walkway';
  return null;
}

function keepFeet(piece, test) {
  const sites = piece.feet.filter(([x, y]) => test(x, y));
  if (!sites.length) return;
  piece.feet = sites;
  piece.anchor = sites[0];
}

// Five walkable slivers on the outer right of the northern trestle
// belong to its diagonal brace. They do not form a second bridge.
function brace(grid, pieces, occupied, draw) {
  for (const p of pieces) {
    if (p.style !== 'snowTrestle' || p.pose !== -1) continue;
    const cells = [[5, -2, 153], [6, -2, 154], [5, -1, 161], [6, -1, 162], [5, 0, 169]];
    if (!cells.every(([dx, dy, k]) => draw.at(p.x + dx, p.y + dy) === k && grid.anyPassable(p.x + dx, p.y + dy))) continue;
    for (const [dx, dy] of cells) {
      const x = p.x + dx, y = p.y + dy;
      occupied.add(x + y * grid.w);
      p.cells.push([x, y]);
      p.cols.at(-1).push(grid.tile(x, y, 2));
    }
    p.preserveLane = true;
  }
}

function street(draw, grid, x, y, k) {
  const { rect, stamp } = draw;
  if (k === 72) rect(x, y, k, 5, 2, 'frostlineSleigh', 2.07, 0.61);
  else if (k === 208 || k === 210) rect(x, y, k, 2, 3, 'frostlineLamp', 3.67, 0.44);
  else if (k === 129) rect(x, y, k, 2, 2, 'frostlineFlue', 2.08, 0.61, ledge);
  else if (k === 189 && !isWallSide(grid.tile(x, y, 0))) rect(x, y, k, 1, 1, 'frostlineBauble', 1.09, 0.56);
  else if (k === 96) rect(x, y, k, 3, 4, 'frostlineGable', 4.76, 0.71, { depth: 4, ...ledge });
  else if (k === 133) rect(x, y, k, 3, 5, 'frostlineGable', 4.76, 0.71, { depth: 5 });
  else if (k === 91) stamp(x, y,
    [[91, 92, 93, 94], [99, 100, 101, 102], [107, 108, 109, null], [115, 116, 117, null], [123, 124, 125, null]],
    'frostlineBear', 4.82, 0.64, { depth: 2 });

}

function bakery(draw, x, y, k) {
  const { rect, stamp } = draw;
  if (k === 0) {
    // Snow ridge, two pitches and the arched window form one roof.
    // The upper three courses overlap a separate stone wall.
    const rows = [0, 8, 16, 24, 88, 96, 104, 72, 80].map(f => [f, f + 1, f + 2, f + 3, f + 4]);
    rows[7].fill(null, 2);
    rows[8].fill(null, 2);
    stamp(x, y, rows, 'frostlineHall', 6.48, 0.73, { depth: 6, pose: 0 });
  } else if (k === 74) rect(x, y, k, 3, 2, 'frostlineGable', 4.76, 0.71, { depth: 2 });
  else if (k === 128) rect(x, y, k, 2, 6, 'frostlineOven', 5.46, 0.68, { depth: 4 });
  else if (k === 141) stamp(x - 3, y, [[null, null, null, 141, 142, 143],
    [150, 150, 150, 149, 150, 151], [150, 150, 150, 157, 158, 159],
    [157, 190, 191, 165, 166, 167], [null, 198, 199, 173, 174, 175]],
    'frostlineEave', 3.55, 0.72, { depth: 4, pose: 141 });
  else if (k === 205 || k === 206) rect(x, y, k, k === 205 ? 1 : 2, 1, 'frostlineSweet', 0.69, 0.45);
  else if (k === 214) rect(x, y, k, 2, 3, 'frostlineBiscuit', 3.12, 0.64);
  else if (k === 232) stamp(x, y, [[232, 233, 234, 235], [240, 241, 242, 243], [248, 249, 250, 248]],
    'frostlineSled', 1.93, 0.67, ledge);
}

export function frostlinePieces(grid, pieces, occupied) {
  const { tileset_names: names } = grid.tileset;
  for (const sheet of frostlineSheets) {
    if (sheet === road || !names.includes(sheet, 5)) continue;
    const draw = tileDrawing(grid, pieces, occupied, sheet, 'frostline');
    if (sheet === crossing) {
      brace(grid, pieces, occupied, draw);
      continue;
    }
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = draw.at(x, y);
      if (k < 0) continue;
      const count = pieces.length;
      if (sheet === village) street(draw, grid, x, y, k);
      else if (sheet === fort) bakery(draw, x, y, k);
      else if (sheet === huts && k === 51 && grid.anyPassable(x + 1, y + 1) && grid.anyPassable(x + 1, y + 2))
        draw.rect(x, y, k, 3, 3, 'frostlineDome', 3.35, 0.68, { depth: 3 });
      else if (sheet === cave && [34, 40, 41, 51].includes(k))
        draw.rect(x, y, k, 1, k === 34 ? 3 : k === 51 ? 1 : 2, 'frostlineCrystal',
          k === 34 ? 3.57 : k === 51 ? 1.02 : 1.89, 0.47, ledge);
      else if (sheet === chains && k >= 32 && k <= 39 && draw.at(x, y + 1) === k + 8 &&
          grid.anyPassable(x, y) && !grid.anyPassable(x, y + 1) && !grid.tile(x, y, 0) && !grid.tile(x, y, 1)) {
        // The upper drawing is the only walkable floor above the void.
        // Its neighbour carries the lower rail, not another walkable tile.
        if (draw.rect(x, y + 1, k + 8, 1, 1, 'frostlineChain', 1.157, 0.28, ledge)) {
          const p = pieces.at(-1);
          p.y = y + 0.44;
          p.anchor = [x, y];
        }
      }
      if (pieces.length === count) continue;
      const p = pieces.at(-1);
      if (p.style === 'frostlineDome' || p.style === 'frostlineSled')
        keepFeet(p, (a, b) => !grid.anyPassable(a, b));
      if (p.style === 'frostlineHall' || p.style === 'frostlineOven' || p.style === 'frostlineEave') {
        // Two courses painted down the slope cross a much higher
        // retaining wall. Only the level courtyard holds these buildings.
        const overhang = p.style === 'frostlineOven' ? 1 : 2;
        p.y -= overhang / 2;
        p.depth -= overhang;
        if (p.style === 'frostlineEave') {
          p.x -= 0.5;
          p.w--;
          p.cols.at(-2).push(...p.cols.pop());
        }
        keepFeet(p, (a, b) => b <= p.y + (p.depth - 1) / 2 && !grid.anyPassable(a, b) &&
          !isWallSide(grid.tile(a, b, 0)) && !(grid.flag(grid.tile(a, b, 2)) & F.STAR));
      }
      if (p.style === 'frostlineBear') p.x -= 0.5;
      // Some lower courses are blocked standing footprints even though
      // the painted shadows above or beside them pass over open ground.
      if (['frostlineBear', 'frostlineEave', 'frostlineBiscuit'].includes(p.style)) {
        for (const [a, b] of p.cells) {
          if (!grid.anyPassable(a, b) && (grid.flag(grid.tile(a, b, 2)) & (F.ALL | F.STAR)) === F.ALL &&
              !isWallSide(grid.tile(a, b, 0)) && !isRoof(grid.tile(a, b, 0)) &&
              !p.feet.some(([u, v]) => u === a && v === b)) p.feet.push([a, b]);
        }
      }
    }
  }
}

export function frostlineTargets(prop, piece) {
  const { x, y, style, feet, high, pose } = piece;
  if (style === 'frostlineDome') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, high - 0.77, 0.64]);
    prop.targets.push([x, y, 2.25, high, 1.37], [x, y + 1, 2.22, 2.87, 0.91]);
  } else if (style === 'frostlineLamp') {
    prop.targets = [[x, y, 0, high, 0.257], [x, y, 2.79, high, pose === 208 ? 1.29 : 0.59]];
  } else if (style === 'frostlineChain') {
    prop.supports = [piece.anchor];
    prop.targets = [[x, y, 0, high, 0.48]];
  }
}

// A sloping roof and its walls can occupy several drawing rows.
// Stack the source paintings on the exposed wall of that same column.
// Each support records its own relief so breaches and rewind stay local.
export function frostlineMounts(grid, occupied, hidden, mounts) {
  const names = grid.tileset.tileset_names;
  const key = (x, y) => x + y * grid.w;
  const wall = (x, y) => {
    if (!grid.valid(x, y) || grid.anyPassable(x, y)) return false;
    const lower = grid.tile(x, y, 0);
    return isWallSide(lower) || isWallTop(lower) || isRoof(lower);
  };
  const stacks = new Map();
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2);
    if (!t || occupied.has(key(x, y)) || hidden.has(key(x, y))) continue;
    const k = t & 255, sheet = names[5 + (t >> 8)];
    const kind = frostlineFixture(sheet, k);
    if (!kind || !wall(x, y)) continue;
    const pair = sheet === village && (k === 173 || k === 182 || k === 215 ||
      k >= 228 && k <= 231 || k >= 244 && k <= 246) && grid.tile(x, y + 1, 2) === t + 8;
    const end = pair ? y + 1 : y;
    if (pair && (occupied.has(key(x, end)) || hidden.has(key(x, end)) || !wall(x, end))) continue;
    let front = end;
    while (front - end < 6 && wall(x, front + 1)) front++;
    const id = key(x, front);
    if (mounts.has(id)) continue;
    const tiles = pair ? [t, t + 8] : [t];
    const bottom = kind === 'frostline door' ? 0 :
      kind === 'frostline garland' ? k === 214 ? 2.32 : 3.16 :
      kind === 'frostline sign' ? 2.1 :
      kind === 'frostline icing' ? k === 247 ? 3.04 : 2.04 :
      k === 188 ? 2.03 : sheet === cave ? 0.89 : 0.73;
    for (let a = y; a <= end; a++) hidden.add(key(x, a));
    if (!stacks.has(id)) stacks.set(id, []);
    stacks.get(id).push({ sheet, tiles, bottom, side: !x && k === 203 ? 'W' : 'S' });
  }
  for (const [id, bank] of stacks) mounts.set(id, bank);
}
