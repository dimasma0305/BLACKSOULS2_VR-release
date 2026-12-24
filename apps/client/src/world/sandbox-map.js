// The sandbox's own field (game/sandbox.js): laid out here, tile by tile, out of the outdoor tile pictures the original
// uses - no map of the game's. A meadow with a lake, a snowy corner, a wood round it, a walled ruin, crates and rocks, and
// room for the buildings of loose stones (world/stones.js). Its tile rules are its own as well (what can be walked on,
// the ground's kind by the original's terrain tags), so it needs those pictures and nothing else of the game's data.
import { TILE } from './tiles.js';

export const SANDBOX_MAP = 9990;                       // (the game's own maps end at 999)
export const SANDBOX_SHEETS = ['Outside_A1', 'Outside_A2', '', 'Outside_A4', '', 'Outside_B', '', '', ''];
export const TIMES = ['day', 'night'], WEATHERS = ['none', 'rain', 'storm', 'snow'];
export const FIELD = { w: 60, h: 56, start: [30, 45, 8] };

const A2 = k => TILE.A2 + k * 48, A4 = k => TILE.A4 + k * 48;
const GRASS = A2(0), PATH = A2(1), COBBLE = A2(2), SAND = A2(16), SNOW = A2(24), LAKE = TILE.A1, TOP = A4(0), SIDE = A4(8);
const FLAT = [GRASS, PATH, COBBLE, SAND, SNOW, LAKE, TOP];
// pictures two tiles high or more: [dx, dy, tile, overhead]
const OAK = [[0, 0, 112, 1], [1, 0, 113, 1], [0, 1, 120], [1, 1, 121]], POPLAR = [[0, 0, 93, 1], [0, 1, 101]];
const SNOWY = [[0, 0, 128, 1], [1, 0, 129, 1], [0, 1, 136], [1, 1, 137]], FIR = [[0, 0, 157, 1], [0, 1, 165]];
const THINGS = { crate: 116, box: 124, fruit: 118, barrel: 77, pot: 80, tub: 81, stump: 92, rock: 95, boulder: 103, bush: 102 };

// the shape of an autotile floor by which of the eight round it are the same ground (the original's own table)
export function floorShape(same) {
  const l = !same(-1, 0), t = !same(0, -1), r = !same(1, 0), b = !same(0, 1);
  const tl = !same(-1, -1), tr = !same(1, -1), br = !same(1, 1), bl = !same(-1, 1);
  if (l && t && r && b) return 46;
  if (l && t && r) return 42;
  if (l && t && b) return 43;
  if (l && r && b) return 44;
  if (t && r && b) return 45;
  if (l && r) return 32;
  if (t && b) return 33;
  if (l && t) return 34 + br;
  if (t && r) return 36 + bl;
  if (r && b) return 38 + tl;
  if (l && b) return 40 + tr;
  if (l) return 16 + tr + 2 * br;
  if (t) return 20 + br + 2 * bl;
  if (r) return 24 + bl + 2 * tl;
  if (b) return 28 + tl + 2 * tr;
  return tl + 2 * tr + 4 * br + 8 * bl;
}
const wallShape = same => !same(-1, 0) + 2 * !same(0, -1) + 4 * !same(1, 0) + 8 * !same(0, 1);

export function sandboxTileset() {
  const flags = new Uint16Array(8192), all = (from, v) => flags.fill(v, from, from + 48), tag = n => n << 12;
  flags[0] = 0x10;
  all(GRASS, tag(2)); all(PATH, tag(1)); all(COBBLE, tag(3)); all(SAND, tag(3)); all(SNOW, tag(7)); all(LAKE, 0x0f | tag(4));
  all(TOP, 0x0f); all(SIDE, 0x0f);
  for (const tree of [OAK, POPLAR, SNOWY, FIR]) for (const [, , id, over] of tree) flags[id] = over ? 0x10 : 0x0f;
  for (const id of Object.values(THINGS)) flags[id] = 0x0f;
  // (trees: pictures that stand, never a block of wall however many touch - mapmesh.js)
  const trees = new Set([OAK, POPLAR, SNOWY, FIR].flat().map(t => t[2]));
  return { id: SANDBOX_MAP, name: 'sandbox', mode: 1, note: '', tileset_names: [...SANDBOX_SHEETS], flags: { data: flags }, trees };
}

// time and weather, as a map's own note tells them (atmosphere.js, skylook.js)
export function sandboxNote({ time = 'day', weather = 'none' } = {}) {
  const tone = time === 'night' ? '-68, -68, 0, 68' : '0, 0, 0, 0';
  return `<色調 ${tone}>\n<天候 ${WEATHERS.includes(weather) ? weather : 'none'},${weather === 'none' ? 0 : 5}>`;
}

// { map, works, start }: works are the buildings [{ kind, x, y }] by their north-west cell
export function sandboxField(sky = {}) {
  const { w, h, start } = FIELD, n = w * h, data = new Int16Array(n * 4), used = new Set();
  let seed = 20261;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const put = (x, y, z, id) => { if (inside(x, y)) data[x + y * w + z * n] = id; };
  const at = (x, y, z) => data[x + y * w + z * n];
  const take = (x, y, dx = 1, dy = 1) => { for (let j = 0; j < dy; j++) for (let i = 0; i < dx; i++) used.add(`${x + i},${y + j}`); };
  const free = (x, y) => inside(x, y) && !used.has(`${x},${y}`);
  const rect = (x0, y0, x1, y1, z, id) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(x, y, z, id); };

  rect(0, 0, w - 1, h - 1, 0, GRASS);
  const wave = (x, y) => Math.sin(x * 0.9) * 0.05 + Math.cos(y * 1.1) * 0.05;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (Math.hypot((x - 59) / 20, (y - 3) / 16) + wave(x, y) < 1) put(x, y, 0, SNOW);
    const lake = Math.hypot((x - 13) / 8.2, (y - 30) / 6.4) + wave(x, y);
    if (lake < 1) { put(x, y, 0, LAKE); take(x, y); } else if (lake < 1.22) put(x, y, 0, SAND);
  }
  // the way up from where one starts, and the paved yards the buildings stand in
  rect(29, 24, 31, 46, 1, PATH); rect(14, 42, 29, 43, 1, PATH); rect(31, 33, 40, 34, 1, PATH);
  take(28, 24, 5, 23); take(14, 41, 16, 4); take(31, 32, 10, 4);
  const works = [{ kind: 'tower', x: 28, y: 13 }, { kind: 'tower', x: 39, y: 17 }, { kind: 'wall', x: 19, y: 17 }, { kind: 'hut', x: 10, y: 41 }, { kind: 'chess', x: 33, y: 26 }, { kind: 'table', x: 37, y: 47 }];
  rect(26, 11, 33, 23, 1, COBBLE); rect(37, 15, 44, 22, 1, COBBLE); rect(33, 18, 37, 20, 1, COBBLE); rect(17, 16, 28, 19, 1, COBBLE);
  take(25, 10, 21, 14); take(16, 15, 12, 6); take(8, 39, 9, 8);
  rect(32, 25, 39, 30, 1, COBBLE); take(32, 24, 9, 8); take(36, 46, 9, 5);
  // the ruin: a room of the map's own kind of wall, open to the south
  const [rx, ry, rw, rh] = [41, 28, 9, 9];
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    const gate = x >= 4 && x <= 5, ends = x === 0 || x === rw - 1;
    if (y === 0 || ends && y < rh - 2 || y === rh - 3 && !gate) put(rx + x, ry + y, 0, TOP);
    else if (y <= 2 && !ends || y >= rh - 2 && !gate) put(rx + x, ry + y, 0, SIDE);
  }
  rect(rx + 1, ry + 3, rx + rw - 2, ry + rh - 4, 1, COBBLE);
  take(rx - 1, ry - 1, rw + 2, rh + 3);

  const place = (picture, x, y) => { for (const [dx, dy, id] of picture) { put(x + dx, y + dy, 2, id); used.add(`${x + dx},${y + dy}`); } };
  const fits = (picture, x, y) => picture.every(([dx, dy]) => free(x + dx, y + dy));
  const white = (x, y) => at(x, y, 0) === SNOW;
  take(start[0] - 3, start[1] - 3, 7, 7);
  // the wood round it all, thinner toward the middle
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
    const rim = Math.min(x, y, w - 2 - x, h - 2 - y), chance = rim < 2 ? 1 : rim < 5 ? 0.62 : rim < 9 ? 0.16 : 0.03;
    if (rand() > chance) continue;
    const big = rand() < 0.65, tree = inside(x, y) && white(x, y) ? (big ? SNOWY : FIR) : big ? OAK : POPLAR;
    if (fits(tree, x, y)) place(tree, x, y);
  }
  // crates, barrels, pots: a yard of them to one side of the way, a few in the ruin and by the hut, rocks about
  const thing = (name, x, y) => { put(x, y, 2, THINGS[name]); used.add(`${x},${y}`); };
  [['crate', 34, 40], ['crate', 35, 40], ['box', 36, 41], ['barrel', 38, 40], ['barrel', 38, 42], ['pot', 34, 43], ['tub', 36, 43], ['fruit', 40, 41], ['crate', 40, 43],
    ['crate', 43, 32], ['barrel', 47, 32], ['pot', 48, 33], ['barrel', 17, 40], ['stump', 18, 45], ['crate', 9, 46]].forEach(t => thing(...t));
  for (let k = 0; k < 26; k++) {
    const x = 6 + Math.floor(rand() * (w - 12)), y = 6 + Math.floor(rand() * (h - 12));
    if (free(x, y)) thing(['rock', 'boulder', 'bush', 'stump'][k % 4], x, y);
  }
  // every ground and wall drawn with its edges
  const base = data.slice();
  for (let z = 0; z < 2; z++) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const id = base[x + y * w + z * n], same = (dx, dy) => !inside(x + dx, y + dy) || base[x + dx + (y + dy) * w + z * n] === id;
    if (FLAT.includes(id)) put(x, y, z, id + floorShape(same));
    else if (id === SIDE) put(x, y, z, id + wallShape(same));
  }
  return {
    works, start,
    map: { display_name: '', tileset_id: SANDBOX_MAP, tileset: sandboxTileset(), width: w, height: h, scroll_type: 0, specify_battleback: false, battleback1_name: '', battleback2_name: '',
      autoplay_bgm: true, bgm: { name: '', volume: 0, pitch: 100 }, autoplay_bgs: true, bgs: { name: '', volume: 0, pitch: 100 }, disable_dashing: false, encounter_list: [], encounter_step: 30,
      parallax_name: '', parallax_loop_x: false, parallax_loop_y: false, parallax_sx: 0, parallax_sy: 0, parallax_show: false, note: sandboxNote(sky), data: { data }, events: new Map() },
  };
}
