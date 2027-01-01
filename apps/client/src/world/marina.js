import { F, isWallSide, isWallTop } from './tiles.js';
import { tileDrawing } from './tile-drawing.js';
import { marinaFixture } from './marina-fixtures.js';

export const marinaSheets = ['地中海Tile_D', '天界 (2)', '深海', 'リポン3', 'Dungeon_C', 'リポン', 'PirateShipB', '6896940'];
const [harbour, chapel, sea, statues, dungeon, altar, pirate, gallery] = marinaSheets;
const raised = { onLedge: true };

export function marinaMaterial(style) {
  return style === 'marinaPilaster' || style === 'marinaCoping' ? 'stone' : 'wood';
}

// Where the coping hangs over bare space, the painted courses themselves
// form the solid cliff above the sloping stone wall. The mesh owns each
// course separately. Treating it as a surface would erase the wall.
export function marinaCrest(grid, x, y, t) {
  if (grid.tileset.tileset_names[5 + (t >> 8)] !== harbour || !(grid.flag(t) & F.STAR) ||
      grid.tile(x, y, 0) || grid.tile(x, y, 1)) return null;
  const k = t & 255;
  if (k === 24) {
    const below = grid.tile(x, y + 1, 2);
    return below === t + 8 ? marinaCrest(grid, x, y + 1, below) : null;
  }
  if (k >= 32 && k <= 34 && isWallSide(grid.tile(x, y + 1, 0)) &&
      !grid.tile(x, y + 1, 2) && !grid.anyPassable(x, y + 1)) return 'terrace wall crest';
  return null;
}

export function marinaSurface(grid, x, y, t) {
  const sheet = grid.tileset.tileset_names[5 + (t >> 8)], k = t & 255;
  if (sheet === harbour) {
    if (k < 4 || k === 51) return 'empty terrace margin';
    if (grid.anyPassable(x, y) && (k >= 21 && k <= 23 || k >= 27 && k <= 29 ||
        k >= 48 && k <= 50 || k >= 58 && k <= 60)) return 'diagonal stair tread';
  } else if (sheet === chapel && grid.anyPassable(x, y)) {
    if (k === 81 || k === 89) return 'marble tread';
    if ([166, 167, 174, 175].includes(k)) return 'stained glass reflection';
  } else if (sheet === statues && [1, 129, 188, 196].includes(k) ||
      sheet === altar && k === 208 || sheet === pirate && k === 158 ||
      sheet === sea && [97, 104, 105, 112, 113, 114].includes(k)) return 'empty drawing margin';
  return null;
}

function terrace(draw, grid, pieces, x, y, k) {
  const { rect } = draw;
  if (k === 155 && grid.anyPassable(x + 2, y + 4) &&
      rect(x, y, k, 5, 5, 'azurePortico', 7.827, 0.66, raised)) {
    // Unlike the belfry variant, the whole front row is above the player.
    // The wall at the back and the walkable aisle remain separate.
    const p = pieces.at(-1);
    p.feet = p.feet.filter(([a]) => a !== p.x);
    p.anchor = [p.x, p.y];
  } else if (k === 128 || k === 130) {
    rect(x, y, k, 1, 1, 'citrusHedge', 1.249, 0.59, { pose: k === 130 ? 1 : 0 });
  } else if (k === 149 || k === 147) {
    rect(x, y, k, 1, 1, 'marinaSeat', k === 147 ? 0.711 : 0.689, 0.48);
  } else if (k === 143 || k === 150 || k === 151) {
    const pose = k === 143 ? Math.PI / 2 : k === 151 ? -Math.PI / 2 : 0;
    rect(x, y, k, 1, 1, 'seaChair', 1.256, 0.47, { pose, onLedge: grid.anyPassable(x, y) });
  } else if ([4, 9, 10, 24, 32, 33, 34].includes(k)) {
    // The thin white returns are trim on top of the existing terraces,
    // never another stair over the sloping A5 tiles underneath.
    // With no bed this is the actual wall crest. Hiding it would remove
    // the upper course on a cliff or split the district plaster drawing.
    if (!grid.tile(x, y, 0) && !grid.tile(x, y, 1)) return;
    const rise = k === 4 || k === 24 ? 2 : 1;
    const foot = grid.tile(x, y + rise, 2);
    if (foot === grid.tile(x, y, 2) + rise * 8 && (grid.flag(foot) & (F.STAR | F.ALL)) === F.ALL &&
        (rise === 1 || grid.tile(x, y + 1, 2) === foot - 8)) return;
    rect(x, y, k, 1, 1, 'marinaCoping', k === 34 || k === 9 ? 0.193 : 0.264, 0.28, raised);
  }
}

function sanctuary(draw, grid, x, y, k) {
  const { rect } = draw;
  if (k === 157) rect(x, y, k, 1, 1, 'marinaSeat', 0.569, 0.37, raised);
  else if (k === 226) rect(x, y, k, 1, 2, 'marinaClock', 2.39, 0.424);
  else if (k === 240 && !isWallSide(grid.tile(x, y, 0)))
    rect(x, y, k, 1, 2, 'marinaPew', 1.36, 0.624);
  else if ([16, 40, 44].includes(k) && !isWallSide(grid.tile(x, y - 1, 0)))
    rect(x, y, k, 1, 1, 'marinaPilaster', 0.47, 0.45, raised);
}

// Only the port quarter of the ship is painted at the north-east map
// edge. Leave the blank corners and the rock shelf to their own layer.
function bow(draw, pieces, grid, x, y) {
  if (x + 7 !== grid.w || y !== 0) return;
  const rows = [
    [65, 66, 67, 68, 69, 70, 71], [73, 74, 75, 76, 77, 78, 79],
    [81, 82, 83, 84, 85, 86, 87], [null, 90, 91, 92, 93, 94, 95],
    [null, 98, 99, 100, 101, 102, 103], [null, 106, 107, 108, 109, 110, 111],
    [null, null, 115, 116, 117, 118, 119],
  ];
  if (!draw.stamp(x, y, rows, 'marinaBow', 3.58, 0.706, { depth: 7 })) return;
  const p = pieces.at(-1);
  p.feet = p.feet.filter(([a, b]) => !grid.anyPassable(a, b) && !grid.tile(a, b, 1));
  if (!p.feet.length) {
    p.onLedge = p.keepBed = true;
    p.feet = [[x + 6, y + 3]];
  }
  p.anchor = p.feet[0];
}

export function marinaPieces(grid, pieces, occupied) {
  const names = grid.tileset.tileset_names;
  for (const sheet of marinaSheets) {
    if (sheet === chapel || !names.includes(sheet, 5)) continue;
    const draw = tileDrawing(grid, pieces, occupied, sheet, 'marina');
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const k = draw.at(x, y);
      if (k < 0) continue;
      const before = pieces.length;
      if (sheet === harbour) terrace(draw, grid, pieces, x, y, k);
      else if (sheet === sea && k === 65) bow(draw, pieces, grid, x, y);
      else if (sheet === dungeon) sanctuary(draw, grid, x, y, k);
      else if (sheet === statues && (k === 129 || k === 132))
        draw.rect(x, y, k, 3, 4, k === 129 ? 'birdStatue' : 'serpentStatue', k === 129 ? 5.071 : 5.691, 0.694, { depth: 2 });
      else if (sheet === gallery && (k === 52 || k === 76))
        draw.rect(x, y, k, 1, 3, 'marinaForm', 2.416, 0.392);
      else if (sheet === pirate && k === 24) draw.rect(x, y, k, 1, 1, 'pageantBarrel', 1.326, 0.519);
      else if (sheet === altar && k === 40) draw.rect(x, y, k, 3, 2, 'marinaAltar', 1.46, 0.632);
      if (before === pieces.length) continue;
      const p = pieces.at(-1);
      if (p.style === 'marinaAltar' || p.style === 'marinaPew') {
        // The cloth and seat apron hang over an open foreground row.
        p.y--;
        p.feet = p.cells.filter(([, b]) => b === p.y);
        p.anchor = p.feet[0];
      }
    }
  }
}

export function marinaTargets(prop, piece) {
  const { x, y, high, feet, style } = piece;
  if (style === 'azurePortico') {
    prop.targets.push([x, y, 2.55, high, 0.719]);
  } else if (style === 'marinaCoping') {
    prop.targets = [[x - 0.25, y + 0.33, 0, high, 0.393], [x + 0.25, y + 0.33, 0, high, 0.393]];
  } else if (style.endsWith('Statue')) {
    prop.targets = feet.map(([a, b]) => [a, b, 0, 2.433, 0.636]);
    prop.targets.push([x, y, 2.329, high, 1.179]);
    if (style === 'birdStatue') for (const side of [-1, 1]) prop.targets.push([x + side, y, 3.32, high, 0.623]);
  }
}

// Project contiguous columns once, onto a real face. A stained reflection
// remains on the ground. Its window, by contrast, breaks with its wall.
export function marinaMounts(grid, occupied, hidden, mounts) {
  const names = grid.tileset.tileset_names;
  const key = (x, y) => x + grid.w * y;
  const free = (x, y) => grid.valid(x, y) && !occupied.has(key(x, y)) && !hidden.has(key(x, y));
  const wall = (x, y) => {
    if (!grid.valid(x, y) || grid.anyPassable(x, y)) return false;
    const t = grid.tile(x, y, 0);
    return isWallSide(t) || isWallTop(t);
  };
  const bank = new Map();
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (!free(x, y)) continue;
    const t = grid.tile(x, y, 2), sheet = names[5 + (t >> 8)], k = t & 255;
    if (sheet === sea && (k === 64 || k === 72 || k === 80) && (grid.flag(grid.tile(x, y, 1)) & F.ALL) === F.ALL) {
      // The port edge has three fully transparent tiles on a solid bank.
      // Preserve that bank as well as the walkable water in front of it.
      hidden.add(key(x, y));
      continue;
    }
    const kind = marinaFixture(sheet, k);
    if (!kind) continue;
    const tiles = [t];
    while (tiles.length < 4 && free(x, y + tiles.length)) {
      const f = grid.tile(x, y + tiles.length, 2);
      if ((f >> 8) !== (t >> 8) || marinaFixture(sheet, f & 255) !== kind) break;
      tiles.push(f);
    }
    const shrine = kind === 'marina shrine', foot = kind === 'marina foot';
    let face = shrine ? y + 1 : foot ? y - 1 : y + tiles.length - 1;
    if (!wall(x, face) && !shrine && !foot) face--;
    if (!wall(x, face)) continue;
    let side = shrine ? 'N' : 'S';
    if (!shrine) while (face < y + 7 && wall(x, face + 1)) face++;
    if (kind === 'marina planter' && wall(x, face + 1)) {
      face = y + tiles.length - 1;
      side = wall(x - 1, face) ? 'E' : 'W';
    }
    const id = key(x, face);
    if (mounts.has(id)) continue;
    const bottom = kind === 'marina arcade' ? tiles.at(-1) % 256 === 72 ? 0 : 5 - tiles.length :
      kind === 'marina planter' ? 1.721 :
      kind === 'marina lancet' || kind === 'marina mirror' || kind === 'marina blue velvet' ? 0.784 : 0;
    if (!bank.has(id)) bank.set(id, []);
    bank.get(id).push({ sheet, tiles, side, bottom });
    tiles.forEach((_, i) => hidden.add(key(x, y + i)));
  }
  for (const [i, stack] of bank) mounts.set(i, stack);
}
