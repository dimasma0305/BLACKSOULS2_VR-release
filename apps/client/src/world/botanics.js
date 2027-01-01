import { F } from './tiles.js';

export const botanicSheet = 'treesrestaffmar11_soruve';

export function botanicMargin(grid, x, y, t) {
  if (grid.tileset.tileset_names[5 + (t >> 8)] !== botanicSheet || (grid.flag(t) & (F.ALL | F.STAR))) return null;
  const k = t & 255;
  if (k === 132 && !grid.tile(x, y, 1) && (grid.flag(grid.tile(x, y, 0)) & F.ALL) === F.ALL) return 'transparent lift lane';
  if (k === 174 || k === 182 || k === 190) return 'transparent planter margin';
  return null;
}

// Single stamps have two different roles on this sheet. The little wild
// plants are walkable even over a blocked planting bed. A vase has a foot.
const singles = new Map();
function group(style, high, radius, solid, ...frames) {
  for (const frame of frames) singles.set(frame, { style, high, radius, solid });
}
group('gardenRosette', 0.74, 0.61, true, 70);
group('gardenRosette', 0.52, 0.52, true, 71);
group('gardenRosette', 0.36, 0.43, false, 156, 193, 199, 213, 214);
group('gardenRosette', 0.25, 0.34, false, 157, 165, 192, 223);
group('gardenMushroom', 0.33, 0.39, false, 126, 242, 243);
group('gardenMushroom', 0.48, 0.49, false, 119, 127, 220, 251);
group('gardenBlossom', 0.56, 0.5, false, 164, 194, 197, 203, 204, 205, 206, 207, 211, 212, 215);
group('gardenPot', 0.61, 0.49, true, 102);
group('gardenPot', 0.81, 0.32, true, 188);
group('gardenPot', 0.96, 0.48, true, 237);
group('gardenPot', 1.06, 0.48, true, 231, 233, 234, 235, 238);

export function botanicPieces(grid, pieces, occupied) {
  const slot = grid.tileset.tileset_names.indexOf(botanicSheet, 5);
  if (slot < 5) return;
  const base = (slot - 5) * 256;
  const at = (x, y) => grid.valid(x, y) && !occupied.has(x + y * grid.w) ? grid.tile(x, y, 2) - base : -1;

  // Collect a complete drawing before masking its art. Only the rooted
  // cells own movement, even when the leaves overhang a wall or switch.
  function place(x, y, rows, style, pose, high, radius, solid = true) {
    const cells = [], feet = [], cols = rows[0].map(() => []);
    for (const [j, row] of rows.entries()) for (const [i, k] of row.entries()) {
      cols[i].unshift(k ? base + k : 0);
      if (!k) continue;
      const a = x + i, b = y + j;
      if (at(a, b) !== k) return;
      const flags = grid.flag(base + k) & (F.ALL | F.STAR);
      const foot = j === rows.length - 1 || style === 'gardenShrub';
      if (foot ? flags !== (solid ? F.ALL : 0) : flags !== F.STAR && flags !== 0) return;
      cells.push([a, b]);
      if (foot) feet.push([a, b]);
    }
    const anchor = feet.at(-1), first = feet[0];
    const w = anchor[0] - first[0] + 1, depth = anchor[1] - first[1] + 1;
    const bed = grid.tile(...anchor, 1) || grid.tile(...anchor, 0);
    const raised = (grid.flag(bed) & F.ALL) === F.ALL;
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    pieces.push({ style, model: 'scenery', interior: true, botanic: true, pose, high, radius, w, depth,
      x: first[0] + (w - 1) / 2, y: first[1] + (depth - 1) / 2, anchor, cells, feet, cols,
      standKey: 'garden:' + anchor, preserveLane: true, keepBed: raised, onLedge: !solid || raised,
      foundation: solid && !raised });
  }

  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const k = at(x, y);
    if (k === 201) place(x, y, [[201, 202], [209, 210]], 'gardenFern', k, 1.46, 0.72);
    else if (k === 78) {
      // All six cells form a solid thicket. Only a real map edge can
      // crop it. A missing row inside the map is not a smaller plant.
      const rows = [[78, 79], [86, 87], [94, 95]].slice(0, grid.h - y);
      place(x, y, rows, 'gardenShrub', k, rows.length === 1 ? 1.25 : 2.56, 0.74);
    } else if (k === 172) {
      // 188, immediately to the left of this pot in one arrangement,
      // is an independent seedling. The third column is transparent.
      place(x, y, [[172, 173], [180, 181], [0, 189]], 'gardenPalm', 189, 3.14, 0.48);
    } else if (k === 200) place(x, y, [[200], [208]], 'gardenPalm', 208, 2.11, 0.48);
    else if (k >= 216 && k <= 219) place(x, y, [[k], [k + 8]], 'gardenPot', k + 8, 1.86, 0.46);
    else if (singles.has(k)) {
      const { style, high, radius, solid } = singles.get(k);
      place(x, y, [[k]], style, k, high, radius, solid);
    }
  }
}

export function botanicTargets(prop, { style, pose, x, y, high }) {
  // Reach the crown without giving the adjacent walkway a low blocker.
  if (style === 'gardenPalm' && pose === 189) prop.targets.push([x - 0.57, y, 1.64, high, 0.73]);
}
