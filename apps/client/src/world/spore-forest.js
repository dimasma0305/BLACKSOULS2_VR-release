import { F, isWallSide } from './tiles.js';

// The first two sheets share a layout. In the third sheet the seedlings,
// fruiting bodies and shelf fungi are different drawings at the same IDs.
// A frame locates its original drawing even if part of the cap was painted
// over by a neighbouring stem. Never fill missing cells in the source map.
const frames = new Map();
export const spores = new Map();
export const sporeSheet = name => frames.has(name);

// Radius, lip height, crown rise and stem radius in metres.
function register(sheet, k, w, h, form, color, r, lip, rise, stem) {
  const style = 'spore' + sheet + '_' + k;
  const shape = { style, form, color, r, lip, rise, stem, w, h };
  spores.set(style, shape);
  const name = 'きのこTile0' + sheet;
  if (!frames.has(name)) frames.set(name, new Map());
  const tiles = frames.get(name);
  for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
    // Several smaller drawings occupy the unused corners below a cap.
    if (sheet !== 3 && (k === 40 && v >= 3 && u === 3 || k === 44 && v >= 3 && !u ||
        k === 202 && v >= 4 && u !== 2 && u !== 3 || k === 80 && v >= 3 && (!u || u === 3))) continue;
    const frame = k + v * 8 + u;
    if (tiles.has(frame)) throw new Error('Overlapping spore frame ' + style);
    tiles.set(frame, { shape, u, v });
  }
}

const red = 0xb63331, purple = 0x8052ab, brown = 0x985636, pale = 0xe6dcca;
const green = 0x59804a, blue = 0x3e7cb5, cyan = 0x39b5bb, pink = 0xe4a4b2;
for (const sheet of [1, 2]) {
  const alt = sheet === 2;
  const add = (...args) => register(sheet, ...args);
  add(0, 4, 5, 'veil', alt ? 0xe2b435 : 0xca5231, 2.65, 3.73, 2.64, 0.59);
  add(4, 4, 5, 'pearl', alt ? 0xb33951 : brown, 2.42, 3.81, 2.49, 0.76);
  add(40, 4, 5, 'pearl', alt ? blue : 0xb21821, 2.76, 4.12, 1.91, 0.65);
  add(44, 4, 5, 'pleat', alt ? green : brown, 2.57, 3.51, 1.84, 0.57);
  add(67, 2, 2, 'pleat', alt ? green : brown, 1.12, 1.44, 0.8, 0.23);
  add(80, 4, 5, 'pearl', alt ? 0x51339b : brown, 2.73, 4.09, 1.82, 0.66);
  add(84, 4, 5, 'ruffle', alt ? 0xa78cca : 0x91a377, 2.64, 4.18, 1.48, 0.42);
  for (const k of [104, 107]) add(k, 1, 3, 'pearl', alt ? purple : brown, 0.73, 1.8, 0.85, 0.22);
  add(128, 2, 4, 'bud', alt ? 0x98d684 : pink, 1.08, 2.79, 1.4, 0.18);
  add(130, 2, 5, 'bud', alt ? 0x98d684 : pink, 1.35, 3.65, 1.57, 0.21);
  add(133, 3, 4, 'veil', pale, 2.04, 2.83, 1.84, 0.62);
  add(148, 1, 2, 'bud', pale, 0.68, 1.05, 1.01, 0.29);
  add(164, 1, 2, 'spiral', alt ? cyan : red, 0.72, 1.25, 0.92, 0.24);
  add(165, 3, 3, 'spiral', alt ? cyan : red, 1.93, 2.11, 1.63, 0.52);
  add(168, 3, 4, 'cup', alt ? cyan : 0xdc7026, 1.93, 3.92, 0.46, 0.34);
  add(179, 2, 3, 'cup', alt ? cyan : 0xdc7026, 1.18, 2.62, 0.31, 0.2);
  add(189, 1, 1, 'cluster', alt ? green : red, 0.64, 0.73, 0.56, 0.13);
  add(190, 2, 2, 'cluster', alt ? green : red, 1.22, 1.48, 1.12, 0.19);
  add(207, 1, 1, 'spot', alt ? purple : 0x903733, 0.68, 0.62, 0.67, 0.21);
  for (const k of [200, 201]) add(k, 1, 4, 'bud', alt ? k === 200 ? green : pink : k === 200 ? pale : cyan, 0.58, 2.91, 1.7, 0.16);
  add(202, 5, 6, 'spot', alt ? purple : 0xbd504d, 3.21, 4.26, 2.66, 0.93);
  add(231, 1, 4, 'bud', alt ? purple : pale, 0.56, 3.09, 1, 0.158);
  add(232, 3, 3, 'lattice', red, 1.72, 1.54, 1.67, 0.55);
  for (const k of [235, 238]) add(k, 1, 3, 'bud', alt ? purple : pale, 0.51, 2.33, 0.74, 0.146);
}

const small = (k, w, h, form, color, r, y, top, stem) => register(3, k, w, h, form, color, r, y, top, stem);
small(57, 2, 1, 'cup', 0xd97726, 0.83, 1.02, 0.36, 0.25);
small(51, 1, 2, 'cup', 0xe58935, 0.69, 1.62, 0.41, 0.17);
small(7, 1, 1, 'bud', 0xd1a74f, 0.24, 0.58, 0.24, 0.08);
small(179, 1, 1, 'lattice', red, 0.62, 0.58, 0.62, 0.17);
for (const k of [69, 77, 79]) small(k, 1, 1, 'cluster', red, 0.32, 0.21, 0.27, 0.05);
const buttons = [red, purple, blue, 0xb4aea0, 0x443639, brown];
for (const [i, color] of buttons.entries()) {
  small(1 + i, 1, 1, 'spot', color, 0.65, 0.6, 0.55, 0.2);
  small(9 + i, 1, 1, 'spot', color, 0.64, 0.63, 0.59, 0.19);
}
for (const [i, color] of [brown, 0xca5231, red, green, brown, purple, red, 0x943c36,
  purple, 0x604093, brown, 0x965336, blue, 0x69456f, 0x413534, 0x655450, pale].entries()) {
  const k = [16, 18, 20, 34, 36, 38, 80, 82, 84, 86, 96, 98, 100, 102, 112, 114, 116][i];
  small(k, 2, 2, i > 5 ? 'spot' : ['pearl', 'veil', 'pearl', 'ruffle', 'pearl', 'spiral'][i], color,
    1.25, 1.27, 1.12, 0.36);
}
for (const [k, form, color] of [[128, 'pearl', 0xaa3c59], [131, 'veil', 0xd5a435], [133, 'pearl', blue],
  [144, 'pearl', purple], [146, 'pleat', green], [149, 'ruffle', purple], [162, 'cup', cyan],
  [165, 'veil', pale], [181, 'spiral', cyan], [192, 'bud', purple], [208, 'cup', pale], [210, 'spot', red]])
  small(k, 2, 2, form, color, 1.13, form === 'cup' ? 1.92 : 1.46, 0.91, 0.28);
small(53, 2, 2, 'cluster', red, 1.03, 1.17, 0.92, 0.19);
for (const [k, color] of [[32, pink], [33, pink], [65, pale], [66, cyan], [160, green],
  [161, green], [176, green], [177, pink], [194, purple], [224, pale], [225, pale], [226, pale],
  [227, purple], [228, purple], [229, purple]]) {
  small(k, 1, 2, 'bud', color, 0.56, 1.61, 0.77, 0.15);
}
small(67, 2, 2, 'bud', pale, 1.13, 1.09, 1.45, 0.32);
for (const [k, form, color] of [[22, 'pearl', brown], [23, 'bud', green], [30, 'pearl', red], [31, 'pleat', brown],
  [50, 'bud', pale], [55, 'cluster', red], [60, 'bud', pale],
  [63, 'cluster', red], [70, 'cluster', red], [78, 'cluster', red], [130, 'pearl', purple], [135, 'bud', blue],
  [138, 'pearl', purple], [148, 'pleat', green], [151, 'spiral', cyan], [156, 'pleat', green],
  [159, 'spiral', cyan], [164, 'cup', cyan], [172, 'bud', pale], [178, 'bud', green],
  [186, 'cluster', green], [187, 'cluster', green], [188, 'cluster', green], [195, 'cluster', green],
  [196, 'cluster', green], [203, 'cup', pale], [204, 'spot', red], [212, 'bud', pale], [215, 'bud', pale]])
  small(k, 1, 1, form, color, 0.52, form === 'cup' ? 0.93 : 0.61, 0.51, 0.16);

export function forestPieces(grid, pieces, occupied) {
  const slots = grid.tileset.tileset_names.slice(5).map(name => frames.get(name));
  if (!slots.some(Boolean)) return;
  const groups = new Map();
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = grid.tile(x, y, 2), frame = slots[t >> 8]?.get(t & 255);
    if (!t || !frame || occupied.has(x + y * grid.w)) continue;
    const { u, v, shape } = frame, left = x - u, back = y - v;
    const key = (t >> 8) + '/' + shape.style + '/' + left + '/' + back;
    if (!groups.has(key)) groups.set(key, { shape, left, back, cells: [], roots: [], floor: [] });
    const g = groups.get(key), flags = grid.flag(t) & (F.ALL | F.STAR);
    g.cells.push([x, y]);
    if (flags === F.ALL) g.roots.push([x, y]);
    else if (!flags) g.floor.push([x, y]);
  }
  for (const { shape, left, back, cells, roots, floor } of groups.values()) {
    // An isolated tip at a map boundary has no physical root. Leave
    // such art alone. Tiny ground fruit has a non-blocking footprint.
    const pad = roots.length ? roots : shape.h === 1 ? floor : [];
    if (!pad.length) continue;
    const bed = ([x, y]) => grid.tile(x, y, 1) || grid.tile(x, y, 0);
    const ground = pad.filter(p => bed(p) && !isWallSide(bed(p)));
    if (!ground.length) continue;
    const open = ground.filter(p => !(grid.flag(bed(p)) & F.ALL));
    const feet = open.length ? open : ground;
    const xs = feet.map(p => p[0]), ys = feet.map(p => p[1]);
    const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
    const { style, w, h } = shape;
    const cols = Array.from({ length: w }, () => Array(h).fill(0));
    for (const [a, b] of cells) {
      occupied.add(a + b * grid.w);
      cols[a - left][h - 1 - (b - back)] = grid.tile(a, b, 2);
    }
    const scale = !roots.length ? 0.48 : shape.h <= 2 && shape.w === 2 && pad.length === 1 ? 0.63 : 1;
    pieces.push({ style, model: 'scenery', w, depth: 1, x, y, cells, cols, feet, spore: shape, pose: scale,
      onLedge: !open.length || !roots.length });
  }
}
