import { F, isWallSide, isWallTop } from './tiles.js';
import { toySheet } from './diorama.js';

const festival = 'クイーン・ランド (5)';
const boards = 'クイーン・ランド (3)';
const rides = 'クイーン・ランド';
const midway = 'クイーン・ランド５';
const picnic = 'クイーン・ランド６';

// Each number is the first frame in one painted row. Some artists omit
// a row or continue a drawing on the right half of the same sheet.
const groups = new Map([
  [festival, [
    ['leftKnight', 2, [77, 85, 93], 2],
    ['rightKnight', 2, [166, 174, 182], 2],
    ['pinkParasol', 3, [197, 205, 221], 2],
    ['redPavilion', 5, [0, 8, 16, 24, 32], 2],
    ['roseBower', 5, [80, 88, 96], 2],
    ['balloonBunch', 2, [229, 237], 1],
    ['blueBalloon', 1, [245, 253], 1],
    ['goldBalloon', 1, [246, 254], 1],
    ['fairBench', 3, [210, 218], 1],
    ['flowerBarrow', 2, [208, 216], 1],
  ]],
  [boards, [
    ['balloonGate', 4, [64, 72, 80, 88], 3],
    ['balloonGate', 4, [100, 108, 116], 2],
    ['balloonGate', 4, [224, 232, 240], 2],
  ]],
  [rides, [
    ['roundabout', 7, [48, 56, 64, 72, 80, 88, 96, 104], 3],
    ['roseCup', 3, [27, 35, 43], 1],
    ['mintCup', 3, [3, 11, 19], 1],
    ['scarletCup', 3, [0, 8, 16], 1],
    ['giantTeapot', 3, [6, 14, 22, 30], 2],
    ['cornCart', 3, [145, 153, 161], 1],
    ['flowerCart', 3, [225, 233, 241, 249], 1],
    ['scarletBalloon', 1, [220, 228], 1],
  ]],
  ['クイーン・ランド (6)', [
    ['fairWillow', 4, [2, 10, 18, 26, 34], 3],
    ['tripleLamp', 1, [128, 136, 144], 2],
  ]],
]);

// The two Queensland fairgrounds have their own sheets. Match the
// footprint independently of the perspective projection. Artwork over
// a lane or a wall never turns it into one of the ride's solid feet.
const attractions = new Map([
  [midway, [
    ['swingRide', 8, [160, 168, 176, 184, 192, 200, 208, 216, 224, 232, 240, 248]],
    ['crownRide', 8, [144, 152, 64, 72, 80, 88, 96, 104, 112, 120]],
    ['roundabout', 5, [0, 8, 16, 24, 32, 40, 48, 56]],
  ]],
  [picnic, [
    ['ochreTent', 5, [128, 136, 144, 152, 160, 168]],
    ...[133, 165, 197, 229].map(k => ['cafeParasol', 3, [k, k + 8, k + 16, k + 24]]),
    ...[241, 242, 244, 249, 250, 251].map(k => ['cafeChair', 1, [k]]),
  ]],
  [toySheet, [
    ...[35, 36, 37, 38, 39, 40].map(k => ['fairCounter', 1, [k]]),
    ['biscuitTray', 1, [219]], ['biscuitTray', 1, [225]],
    ['roseTrellis', 1, [236, 244]], ['roseTrellis', 1, [239, 247]],
    ['stoneBeast', 1, [51, 59, 61]], ['puppetStage', 1, [1, 9]],
    ['candyCart', 2, [18, 26]], ['pastryCart', 2, [20, 28]],
    ['candyCart', 2, [4, 12]], ['pastryCart', 2, [6, 14]], ['sodaCart', 2, [16, 24]],
    ['fairWell', 1, [22, 30]],
  ]],
]);

export function fairSheet(name) {
  return attractions.has(name) || groups.has(name);
}

function fitAttractions(grid, pieces, occupied) {
  for (const [sheet, layouts] of attractions) {
    const layer = grid.tileset.tileset_names.indexOf(sheet, 5);
    if (layer < 5) continue;
    const offset = (layer - 5) * 256, heads = new Map(layouts.map(row => [row[2][0], row]));
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const head = grid.tile(x, y, 2) - offset, layout = heads.get(head);
      if (!layout) continue;
      const [style, w, rows] = layout;
      if (style === 'fairCounter' && !(grid.flag(offset + head) & F.COUNTER)) continue;
      if (x + w > grid.w || y + rows.length > grid.h) continue;
      const cells = [], feet = [], cols = Array.from({ length: w }, () => []);
      const carousel = style === 'roundabout', swing = style === 'swingRide', crown = style === 'crownRide';
      // This version of the carousel is clipped on the eastern edge.
      if (carousel && x + w !== grid.w) continue;
      const complete = rows.every((first, j) => cols.every((col, i) => {
        const a = x + i, b = y + j, t = grid.tile(a, b, 2);
        if (crown && j >= 8 && (i < 3 || i > 5) || swing && first + i === 215 && !t) return true;
        if (t !== offset + first + i || occupied.has(a + grid.w * b)) return false;
        const lower = grid.tile(a, b, 1) || grid.tile(a, b, 0);
        if (!lower) return false;
        cells.push([a, b]);
        col.unshift(t);
        const blocked = (grid.flag(t) & (F.ALL | F.STAR)) === F.ALL;
        if (carousel) {
          if (!isWallTop(lower) && !isWallSide(lower)) return false;
          if (j === 4) feet.push([a, b]);
        } else if (blocked && !isWallSide(lower) && !isWallTop(lower) && !(grid.flag(lower) & F.ALL)) feet.push([a, b]);
        return true;
      }));
      if (!complete || !feet.length) continue;
      const top = Math.min(...feet.map(p => p[1])), end = Math.max(...feet.map(p => p[1]));
      const anchor = feet.find(([a]) => a === x + Math.floor(w / 2)) || feet[0];
      for (const [a, b] of cells) occupied.add(a + grid.w * b);
      pieces.push({ style, model: 'scenery', cells, feet, cols, w, anchor,
        x: x + (w - 1) / 2, y: crown ? y + 4.5 : carousel ? y + 3.5 : (top + end) / 2,
        depth: crown ? 10 : carousel ? 5 : end - top + 1, fair: true, pose: head,
        onLedge: carousel, foundation: true, preserveLane: true, keepBed: true });
    }
  }
}

export function fairPieces(grid, pieces, occupied) {
  fitAttractions(grid, pieces, occupied);
  for (const [sheet, layouts] of groups) {
    const layer = grid.tileset.tileset_names.indexOf(sheet, 5);
    if (layer < 5) continue;
    const offset = (layer - 5) * 256;
    const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - offset : -1;
    const byHead = new Map(layouts.map(layout => [layout[2][0], layout]));
    for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
      const head = at(x, y);
      let layout = byHead.get(head);
      const clipped = sheet === festival && (head === 161 && x === 0 || head === 160 && x === grid.w - 2);
      if (sheet === festival) {
        if (head >= 144 && head <= 151 || head >= 195 && head <= 196 || head >= 202 && head <= 204)
          layout = ['fairBowl', 1, [head], 0];
        if (clipped) layout = ['whiteTurret', 2, [0, 8, 16, 24, 32].map(v => v + head), 4];
        else if (head === 160 || head === 37) {
          const rows = [head, head + 8, head + 16, head + 24];
          while (at(x, y + rows.length) === head + 24) rows.push(head + 24);
          rows.push(head + 32);
          layout = [head === 160 ? 'whiteTurret' : 'redTurret', 3, rows, rows.length - 1];
        }
      }
      if (!layout) continue;
      const [style, w, rows, start] = layout;
      if (x + w > grid.w || y + rows.length > grid.h) continue;
      const cells = [], feet = [], cols = Array.from({ length: w }, () => []);
      const balloon = style.endsWith('Balloon') || style === 'balloonBunch';
      const gate = style === 'roseBower' || style === 'balloonGate';
      const turret = style.endsWith('Turret');
      const complete = rows.every((row, j) => cols.every((col, d) => {
        const a = x + d, b = y + j;
        // The teapot handle is in the other half of the sheet.
        const frame = row + d + (style === 'giantTeapot' && d === 2 ? 120 : 0);
        // One blank corner can be omitted at the very tip of the cone.
        if (frame === 162 && turret && !j && !grid.tile(a, b, 2)) {
          col.unshift(0);
          return true;
        }
        if (at(a, b) !== frame || occupied.has(a + b * grid.w)) return false;
        const t = frame + offset, flag = grid.flag(t);
        col.unshift(t);
        cells.push([a, b]);
        if (j < start) return turret || !(flag & F.ALL) || isWallSide(grid.tile(a, b, 0));
        if (style === 'cornCart' && j === 1 && isWallSide(grid.tile(a, b, 0))) return true;
        const solid = (flag & (F.STAR | F.ALL)) === F.ALL;
        if (gate && solid !== (d === 0 || d === w - 1)) return false;
        if (turret && solid !== (frame === 193 || frame === 70)) return false;
        if (balloon && !solid) return false;
        if (solid) {
          if (!grid.tile(a, b, 0) || isWallSide(grid.tile(a, b, 0))) return false;
          feet.push([a, b]);
        }
        return true;
      }));
      if (!complete || !feet.length) continue;
      // The canopy projects over a neighbouring sign. Keep the sign's
      // collision and damage separate from the three blocked cart columns.
      if (style === 'flowerCart' && [224, 232, 240].every((k, j) =>
        at(x - 1, y + j) === k && !(grid.flag(offset + k) & F.ALL) &&
        !occupied.has(x - 1 + (y + j) * grid.w))) {
        for (let j = 0; j < 3; j++) cells.push([x - 1, y + j]);
      }
      const top = Math.min(...feet.map(p => p[1])), end = Math.max(...feet.map(p => p[1]));
      const depth = end - top + 1;
      for (const [a, b] of cells) occupied.add(a + b * grid.w);
      pieces.push({ style, model: 'scenery', cells, feet, cols, w, depth,
        x: turret ? feet[0][0] : x + (w - 1) / 2, y: (top + end) / 2, fair: true, gate, balloon,
        pose: style === 'fairBowl' ? head : turret || gate ? rows.length : 0 });
    }
  }
}

export function fairTargets(prop, piece, exposed) {
  const { feet, x, y, w, depth, gate, balloon } = piece;
  prop.depth = depth;
  if (piece.style === 'swingRide' || piece.style === 'crownRide') {
    const swing = piece.style === 'swingRide';
    prop.targets = [[x, y, 0, 6.6, swing ? 1.53 : 0.97], [x, y, 5.68, 8.92, 5.63]];
    if (swing) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4;
      prop.targets.push([x + 2.41 * Math.cos(a), y + 2.41 * Math.sin(a), 1.82, 5.9, 0.74]);
    } else for (const [dx, dz] of [[-2.54, 0.52], [2.54, 0.52], [0, 3.5]])
      prop.targets.push([x + dx, y + dz, 0, 6.13, 1.08]);
  } else if (piece.onLedge) {
    prop.hung = prop.overheadOnly = true;
    prop.supports = feet;
    prop.targets = [[x, y, 0, 4.4, 3.61], [x, y, 4.4, 6.41, 2.5]];
  } else if (piece.style === 'ochreTent') {
    prop.targets = feet.map(([a, b]) => [a, b, 0, 3.42]);
    prop.targets.push([x, y, 3.1, 5.6, 3.35]);
  }
  if (gate) {
    prop.targets = feet.slice();
    for (let i = 1; i < w - 1; i++) prop.targets.push([x + i - (w - 1) / 2, y, 2.73, 4.72]);
  }
  // Some balloons are deliberately suspended over a drop. A hit must
  // never grant passage through the backdrop or a solid terrace below.
  if (balloon && feet.some(([a, b]) => !exposed(a, b))) {
    prop.hung = prop.overheadOnly = true;
    prop.supports = feet;
    prop.targets = feet.slice();
  }
}
