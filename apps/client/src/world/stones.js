import { supportLinks, unsupportedRows, radialHits } from './destruction-cpu.js';
// Buildings of loose stones, for the sandbox: the rules alone. Every wall fills whole tiles with stones half a metre wide,
// three to a tile each way. A blast takes out those round it; what nothing holds up any more comes down. While a tile has
// stones at the height of a body nobody passes it. Drawn and joined to the game by combat/stoneworks.js.
import { unsupported } from '../game/destruction-library.js';
import { STONE, halved, midOf, pieces, settled } from './severing.js';
export { STONE };
export const PER = 3;                                  // stones to a tile
export const STONE_KINDS = ['stone', 'wood', 'roof', 'white', 'black'];
export const HOLDS = [3, 6, 5, 4, 4];                  // how many stones out from one that stands a kind can hang; some one or two more
const grip = s => HOLDS[s.mat] + ((Math.imul(s.i * 7 + s.j * 31 + s.k * 101, 2654435761) >>> 28) % 3);
// Same mass ratios as detached slabs in Rapier. Normalize to stone so
// homogeneous masonry keeps its historical overload threshold.
export const STONE_DENSITY = [2.4, 0.7, 1.6, 2.6, 2.6];
const SOFT = [1, 1.3, 1.25, 0.95, 0.95];               // how much wider a blast tears each
export const burnsUp = s => s.mat === 1 || s.mat === 2;
const GONE = -1, FREE = 1e9;
const BODY = [1, 3], FEW = 9;                          // the layers a body fills; a tile with no more left there is open
const MOST_PARTS = 6;                                 // a stone cut into so many is not cut any more
const CRUSH = 0.3;                                     // a layer with less than this of itself left gives under what is on it

const key = (i, j, k) => i + j * 512 + k * 262144;
const cellKey = (x, y) => x + y * 512;
export const CHUNK = PER * 4;                          // stones along a side of what is drawn at once
const TALL = 14;                                       // ... and up
export const chunkOf = (i, j, k) => Math.floor(i / CHUNK) + Math.floor(j / CHUNK) * 512 + Math.floor(k / TALL) * 262144;

// each building: [w, h] tiles and the stones of it, by stone from its north-west corner
const ring = (w, h, fn) => { for (let j = 0; j < h * PER; j++) for (let i = 0; i < w * PER; i++) {
  const edge = i < PER || j < PER || i >= (w - 1) * PER || j >= (h - 1) * PER;
  fn(i, j, edge, Math.min(i, j, w * PER - 1 - i, h * PER - 1 - j));
} };
// one tile's worth of a turned piece: how far out from its middle (in stones, 0-1) it is filled at each height
const turned = (add, x, y, mat, rings) => rings.forEach((full, k) => { for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
  const out = Math.abs(i - 1) + Math.abs(j - 1);
  if (full === 'crown' ? out === 2 : out <= full) add(x * PER + i, y * PER + j, k, mat);
} });
const CHESS = { pawn: [2, 2, 1, 1, 2, 2, 1], rook: [2, 2, 2, 2, 2, 1, 1, 2, 2, 'crown'], queen: [2, 2, 2, 1, 1, 1, 1, 1, 2, 1, 2, 'crown'] };
export const BUILDINGS = {
  tower: { size: [4, 4], stones(add) {
    ring(4, 4, (i, j, edge, rim) => {
      if (!edge) return;
      const door = j >= 9 && i >= 3 && i <= 5, slit = rim <= 2 && (i === 5 || j === 5);
      for (let k = 0; k < 14; k++) if (!(door && k < 5) && !(slit && !door && k >= 7 && k <= 8)) add(i, j, k, 0);
      if (rim === 0 && (i + j) % 4 < 2) add(i, j, 14, 0);
    });
  } },
  // the great tower: walls thicker at the foot, a floor of boards and a white course to each storey, a steep roof
  spire: { size: [6, 6], stones(add) {
    ring(6, 6, (i, j, _edge, rim) => {
      const door = j >= 15 && i >= 7 && i <= 10, middle = i === 8 || i === 9 || j === 8 || j === 9;
      for (let k = 0; k < 30; k++) {
        const storey = k % 10;
        if (rim <= (k < 5 ? 2 : 1)) { if (!(door && k < 6) && !(middle && k > 9 && storey >= 4 && storey <= 6)) add(i, j, k, storey === 9 && rim === 0 ? 3 : 0); }
        else if (storey === 9 && rim <= 5) add(i, j, k, 1);
      }
      for (let k = rim ? 29 : 30; k < 32; k++) add(i, j, k + rim, 2);
      if (rim === 8) for (let k = 0; k < 38; k++) add(i, j, k, 0);        // (the post in the middle, which bears the roof)
    });
  } },
  wall: { size: [8, 1], stones(add) {
    for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) {
      const gate = i >= 9 && i <= 14;
      for (let k = gate ? 5 : 0; k < 7; k++) add(i, j, k, 0);
      if (j !== 1 && i % 4 < 2) add(i, j, 7, 0);
    }
  } },
  hut: { size: [5, 4], stones(add) {
    ring(5, 4, (i, j, edge) => {
      const door = i >= 6 && i <= 8 && j >= 9;
      if (edge) for (let k = door ? 5 : 0; k < 5; k++) add(i, j, k, 1);
      // (each course of the roof lies half on the one below)
      for (let k = 0; k < 6; k++) if (j === k || j === k + 1 || j === 11 - k || j === 10 - k) add(i, j, 5 + k, 2);
      if ((i < 2 || i > 12) && Math.min(j, 11 - j) > 0) for (let k = 5; k < 5 + Math.min(j, 11 - j); k++) add(i, j, k, 1);
    });
  } },
  // an old room, its roof gone and its walls half down: what fell long ago (the last of add) is missing from the start
  ruin: { size: [9, 9], stones(add) {
    ring(9, 9, (i, j, edge, rim) => {
      if (!edge || j >= 24 && i >= 12 && i <= 17) return;
      const window = j < 3 && (i >= 6 && i <= 8 || i >= 18 && i <= 20), a = Math.atan2(j - 13, i - 13);
      // (never between a knee and a chest high: what one cannot pass is seen to be shut)
      let high = Math.round(6.2 + 1.5 * Math.sin(a * 2 + 0.6) + 1.1 * Math.sin(a * 5 + 1) + (((i * 7 + j * 13) % 5) - 2) * 0.35 - rim * 0.3);
      if (i > 23 && j > 9 && j < 15) high = (i + j) % 3 ? 1 : 0;
      else high = Math.max(4, Math.min(8, high));
      for (let k = 0; k < 8; k++) if (!(window && k >= 3 && k <= 5)) add(i, j, k, 0, k >= high);
    });
  } },
  keep: { size: [9, 8], stones(add) {
    ring(9, 8, (i, j, edge, rim) => {
      const corner = (i < 6 || i > 20) && (j < 6 || j > 17), gate = j > 17 && i >= 11 && i <= 15, slit = rim <= 2 && (i + j * 2) % 9 === 4;
      if (!edge && !corner) return;
      const inner = corner && !edge, high = corner ? 13 : 8;
      if (inner && (i === 5 || i === 21) && (j === 5 || j === 18)) return;
      for (let k = 0; k < high; k++) if (!(gate && k < 5) && !(slit && !corner && k === 5) && !(inner && k < 11)) add(i, j, k, 0);
      if (rim === 0 && (i + j) % 3 < 2) add(i, j, high, 0);
    });
  } },
  pyramid: { size: [6, 6], stones(add) {
    ring(6, 6, (i, j, _edge, rim) => { for (let k = 0; k <= rim; k++) add(i, j, k, (i + j) % 11 === 5 ? 3 : 0); });
  } },
  colonnade: { size: [9, 3], stones(add) {
    for (const x of [0, 2, 4, 6, 8]) for (const y of [0, 2]) turned(add, x, y, 3, [2, 1, 1, 1, 1, 1, 1, 2]);
    for (let i = 0; i < 27; i++) for (const j of [1, 7]) { add(i, j, 8, 3); if (i % 3 !== 2) add(i, j, 9, 3); }
  } },
  chess: { size: [7, 4], stones(add) {
    ['rook', 'pawn', 'queen', 'pawn'].forEach((piece, n) => { turned(add, n * 2, 0, 4, CHESS[piece]); turned(add, 6 - n * 2, 3, 3, CHESS[piece]); });
  } },
  table: { size: [7, 3], stones(add) {
    for (const x of [0, 2, 4, 6]) for (const y of [0, 2]) turned(add, x, y, 1, [1, 0, 0, 0, 1]);
    turned(add, 3, 1, 1, [2, 1, 1, 1, 1]);
    for (let i = 0; i < 21; i++) for (let j = 0; j < 9; j++) add(i, j, 5, j === 0 || j === 8 || i === 0 || i === 20 ? 3 : 1);
    // (laid for tea: a pot in the middle, a cup at each place)
    for (const i of [2, 6, 14, 18]) for (const j of [2, 6]) add(i, j, 6, 3);
    for (let i = 9; i < 12; i++) for (let j = 3; j < 6; j++) for (let k = 6; k < 8; k++) add(i, j, k, 3);
    add(10, 4, 8, 4); add(12, 4, 7, 3); add(8, 4, 7, 3);
  } },
};
export const BUILDING_KINDS = Object.keys(BUILDINGS);

// (above first: straight up costs nothing)
const SIDES6 = [[0, 0, 1], [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, -1]];
// Constant offsets for the crack halo around a missing stone.
const CRACK = [];
for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) {
  if (Math.abs(i) + Math.abs(j) + Math.abs(k) <= 3) CRACK.push({ i, j, k, offset: key(i, j, k) });
}
// Build only the immutable adjacency. A later hit must always resolve against
// current support, including changes made while the worker was running.
export function supportNet(rows) {
  const net = supportLinks(rows,key,grip);
  if (net) return net;
  const beside = new Int32Array(rows.length * 6).fill(-1), hold = new Uint8Array(rows.length);
  const index = new Map(rows.map((s, n) => [key(s.i, s.j, s.k), n]));
  rows.forEach((s, n) => {
    hold[n] = grip(s);
    for (let q = 0; q < 6; q++) {
      const [i, j, k] = SIDES6[q];
      beside[n * 6 + q] = index.get(key(s.i + i, s.j + j, s.k + k)) ?? -1;
    }
  });
  return { beside, grip: hold };
}

export class Stones {
  constructor() { this.all = new Map(); this.cells = new Map(); this.layers = []; this.kinds = []; this.own = []; this.plots = []; this.time = 0; this.revision = 0; this.chunks = new Map(); this.stale = new Set(); this.collisions = new Set(); }
  // floor: the height of the ground there, m
  build(kind, x, y, floor = 0) {
    const b = BUILDINGS[kind];
    if (!b) return false;
    const layer = [], id = this.layers.length, lost = [], own = this.own[id] = [], plots = new Set();
    b.stones((i, j, k, mat, gone = false) => {
      const s = { i: x * PER + i, j: y * PER + j, k, mat, b: id, floor, gone: gone ? 0 : null, lost: gone }, n = key(s.i, s.j, k);
      if (this.all.has(n)) return;
      this.all.set(n, s); own.push(s); layer[k] = (layer[k] || 0) + (gone ? 0 : 1); s.hurt = false;
      if (gone) lost.push(s);
      const q = chunkOf(s.i, s.j, s.k);
      if (!this.chunks.has(q)) this.chunks.set(q, []);
      this.chunks.get(q).push(s); this.soil(s);
      const ck = cellKey(x + Math.floor(i / PER), y + Math.floor(j / PER));
      if (!this.cells.has(ck)) this.cells.set(ck, { x: x + Math.floor(i / PER), y: y + Math.floor(j / PER), floor, stones: [], body: 0, was: false, top: 0 });
      const c = this.cells.get(ck);
      c.stones.push(s); plots.add(c);
    });
    this.spatial = this.orderedCells = null;
    this.plots[id] = [...plots];
    // (whom each one touches, by which it is held: asked thousands of times when a building breaks)
    for (const s of own) s.beside = SIDES6.map(([di, dj, dk]) => { const o = this.all.get(key(s.i + di, s.j + dj, s.k + dk)); return o && o.b === s.b ? o : null; });
    this.layers.push(layer); this.kinds.push(kind);
    // (what the missing ones held up fell with them)
    if (lost.length) { for (const s of this.settle(new Set([id]))) { s.lost = true; lost.push(s); } this.bruise(lost); }
    for (const c of this.cells.values()) { this.count(c); c.was = c.body > FEW; }
    this.revision++;
    return true;
  }
  count(c) {
    c.body = 0; c.top = 0; c.left = 0;
    for (const s of c.stones) if (s.gone === null) { c.left++; if (s.k >= BODY[0] && s.k <= BODY[1]) c.body++; c.top = Math.max(c.top, s.k + 1); }
  }
  has(x, y) { return this.cells.has(cellKey(x, y)); }
  // whether any stone at all is left in a tile
  stands(x, y) { return (this.cells.get(cellKey(x, y))?.left || 0) > 0; }
  shut(x, y) { const c = this.cells.get(cellKey(x, y)); return !!c && c.body > FEW; }
  // the top of what stands in a tile nobody passes, m
  top(x, y) { const c = this.cells.get(cellKey(x, y)); return c && c.body > FEW ? c.floor + c.top * STONE : -Infinity; }
  // the stone at a place (m), if one stands there
  at(x, y, z) {
    const c = this.cells.get(cellKey(Math.floor(x / STONE / PER), Math.floor(z / STONE / PER)));
    if (!c) return null;
    const s = this.all.get(key(Math.floor(x / STONE), Math.floor(z / STONE), Math.floor((y - c.floor) / STONE)));
    return s && s.gone === null && (!s.parts || s.parts.some(p => p.every(q => q[0] * x + q[1] * y + q[2] * z <= q[3] + 0.02))) ? s : null;
  }
  // what stands there, or stood when it was built (by stone)
  now(i, j, k) { const s = i < 0 || j < 0 || k < 0 ? null : this.all.get(key(i, j, k)); return !!s && s.gone === null; }
  was(i, j, k) { return i < 0 || j < 0 || k < 0 ? undefined : this.all.get(key(i, j, k)); }
  // the top (m) of the stones a point at height y is in, or of the next below it; -Infinity: none
  under(x, z, y) {
    const c = this.cells.get(cellKey(Math.floor(x / STONE / PER), Math.floor(z / STONE / PER)));
    if (!c?.left) return -Infinity;
    const i = Math.floor(x / STONE), j = Math.floor(z / STONE);
    let k = Math.min(c.top - 1, 60, Math.floor((y - c.floor) / STONE));
    while (k >= 0 && !this.now(i, j, k)) k--;
    if (k < 0) return -Infinity;
    while (this.now(i, j, k + 1)) k++;
    const top = c.floor + (k + 1) * STONE;
    // (cut aslant: as high as it is just there)
    if (this.all.get(key(i, j, k)).parts) for (let d = 0.05; d < STONE; d += 0.1) if (this.at(x, top - d, z)) return top - d + 0.05;
    return top;
  }
  // to be drawn anew: the part a stone is in, and those its corners reach
  soil(s) {
    this.collisions.add(chunkOf(s.i, s.j, s.k));
    // Most stones touch one chunk. Mark each affected chunk just once.
    const a = Math.max(0, Math.floor((s.i-2)/CHUNK)), b = Math.floor((s.i+2)/CHUNK);
    const c = Math.max(0, Math.floor((s.j-2)/CHUNK)), d = Math.floor((s.j+2)/CHUNK);
    const e = Math.max(0, Math.floor((s.k-2)/TALL)), f = Math.floor((s.k+2)/TALL);
    for (let i=a;i<=b;i++) for (let j=c;j<=d;j++) for (let k=e;k<=f;k++) this.stale.add(i+j*512+k*262144);
  }
  // During rewind thousands of absent stones in one building share
  // overlapping crack halos. Mark the union in a padded local grid,
  // then visit each destination once. Keep cross-building enclosure
  // tests identical to bruise() and bound scratch on sparse buildings.
  restoreCracks(b, absent) {
    if (absent.length < 96) return this.bruise(absent);
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = 0, y1 = 0, z1 = 0;
    const own = this.own[b];
    for (const s of own) {
      x0 = Math.min(x0,s.i); y0 = Math.min(y0,s.j); z0 = Math.min(z0,s.k);
      x1 = Math.max(x1,s.i); y1 = Math.max(y1,s.j); z1 = Math.max(z1,s.k);
    }
    const dy = x1-x0+5, dz = dy*(y1-y0+5), size = dz*(z1-z0+5);
    if (size > 262144 || x0 < 0 || y0 < 0 || z0 < 0 || x1 >= 510 || y1 >= 510) return this.bruise(absent);
    const marks = new Uint8Array(size), offsets = CRACK.map(d => d.i + d.j*dy + d.k*dz);
    const base = 2-x0 + (2-y0)*dy + (2-z0)*dz;
    for (const s of absent) {
      this.soil(s);
      const key = base + s.i + s.j*dy + s.k*dz;
      let enclosed = true;
      for (const [i,j,k] of SIDES6) {
        const o = this.was(s.i+i,s.j+j,s.k+k);
        if (!o || o.gone === null) { enclosed = false; break; }
      }
      if (!enclosed) for (let n = 0; n < offsets.length; n++) marks[key+offsets[n]] = 1;
    }
    for (const s of own) if (marks[base+s.i+s.j*dy+s.k*dz]) s.hurt = true;
  }
  // stones that came out leave cracks in those about them
  bruise(list) {
    for (const s of list) {
      this.soil(s);
      // (one with nothing left on any side: what is further off is reached from those)
      if (SIDES6.every(([a, b, c]) => { const o = this.was(s.i + a, s.j + b, s.k + c); return o && o.gone !== null; })) continue;
      const start = key(s.i, s.j, s.k);
      for (const d of CRACK) {
        if (s.i + d.i < 0 || s.j + d.j < 0 || s.k + d.k < 0) continue;
        const o = this.all.get(start + d.offset);
        if (o && o.b === s.b) o.hurt = true;
      }
    }
  }
  // whole again, and no crack in it where nothing is missing now
  heal() {
    for (const s of this.all.values()) { if (s.hurt) this.soil(s); s.hurt = false; }
    this.bruise([...this.all.values()].filter(s => s.gone !== null));
  }
  // the first stone on the way from a place, within reach: { s, x, y, z } or null
  along({ x, y, z }, d, reach, back = 0) {
    const l = Math.hypot(d.x, d.y || 0, d.z) || 1;
    for (let t = -back; t <= reach; t += 0.1) {
      const p = { x: x + d.x / l * t, y: y + (d.y || 0) / l * t, z: z + d.z / l * t }, s = this.at(p.x, p.y, p.z);
      if (s) return { s, ...p };
    }
    return null;
  }
  // stones within r metres, the edge of it ragged. Returns { out, fell }: those struck out and those that came down after
  blast({ x, y, z }, r) {
    const out = [], span = Math.ceil(r * 1.3 / STONE / PER) + 1, cx = Math.floor(x / STONE / PER), cy = Math.floor(z / STONE / PER);
    const visit = c => {
      if (!c?.left) return;
      for (const s of c.stones) {
        if (s.gone !== null) continue;
        const d = Math.hypot((s.i + 0.5) * STONE - x, s.floor + (s.k + 0.5) * STONE - y, (s.j + 0.5) * STONE - z);
        if (d <= r * SOFT[s.mat] * (0.82 + 0.3 * (((s.i * 7 + s.j * 13 + s.k * 5) % 10) / 10))) out.push(s);
      }
    };
    // Preserve row order for scatter, including on sparse maps. Large
    // hits must not walk an unbounded square or wrap the packed cell key.
    if ((span * 2 + 1) ** 2 > this.cells.size) {
      this.orderedCells ||= [...this.cells.values()].sort((a, b) => a.y - b.y || a.x - b.x);
      const hits = radialHits(this,x,y,z,r,SOFT,STONE,cx,cy,span);
      if (hits) return this.take(hits);
      for (const c of this.orderedCells) if (Math.abs(c.x - cx) <= span && Math.abs(c.y - cy) <= span) visit(c);
    } else {
      for (let j = cy - span; j <= cy + span; j++) for (let i = cx - span; i <= cx + span; i++) visit(this.cells.get(cellKey(i, j)));
    }
    return this.take(out);
  }
  // those within r m of a line of places, one after another: a bore, a jagged seam
  bore(line, r) {
    const out = new Set();
    for (const { x, y, z } of line) {
      const cx = Math.floor(x / STONE / PER), cy = Math.floor(z / STONE / PER);
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) for (const s of this.cells.get(cellKey(i, j))?.stones || []) {
        if (s.gone === null && Math.hypot((s.i + 0.5) * STONE - x, s.floor + (s.k + 0.5) * STONE - y, (s.j + 0.5) * STONE - z) <= r * SOFT[s.mat] * (0.85 + 0.25 * (((s.i * 7 + s.j * 13 + s.k * 5) % 10) / 10))) out.add(s);
      }
    }
    return this.take([...out]);
  }
  // up to n of those about a place (r m to the side, at any height) that lie open on two sides or more: what a wind can lift off
  open(x, z, r, n, random = Math.random) {
    const list = [], span = Math.ceil(r / STONE / PER), cx = Math.floor(x / STONE / PER), cy = Math.floor(z / STONE / PER);
    for (let j = cy - span; j <= cy + span; j++) for (let i = cx - span; i <= cx + span; i++) for (const s of this.cells.get(cellKey(i, j))?.stones || []) {
      if (s.gone !== null || Math.hypot((s.i + 0.5) * STONE - x, (s.j + 0.5) * STONE - z) > r) continue;
      let bare = this.now(s.i, s.j, s.k + 1) ? 0 : 2;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!this.now(s.i + a, s.j + b, s.k)) bare++;
      if (bare >= 2) list.push([bare + 1.5 * random(), s]);
    }
    return list.sort((a, b) => b[0] - a[0]).slice(0, n).map(o => o[1]);
  }
  take(out) {
    if (!out.length) return { out, fell: [] };
    const touched = new Set();
    for (const s of out) { s.gone = this.time; touched.add(s.b); }
    const fell = [];
    this.finishLoss(touched, out, fell);
    this.revision++;
    return { out, fell };
  }
  // cut through along a blade's own plane (plane: [nx, ny, nz, d]; within(x, y, z): whether the blade gets that far): stones part where
  // it goes, and nothing is lost. What no longer hangs on anything that stands comes off whole, and so does one half of what was split
  // down to the ground: a thing cut through must come apart. great: it goes on to the other side of what it is well into. Returns { cut: stones it went through, loose: [{ stones, bulk, foot }] }
  sever(plane, within, great = false) {
    const cut = [], which = new Set();
    let last = null, p = plane;
    const inside = s => within((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE), whole = great ? this.through(plane, inside) : null;
    const half = STONE/2 * (Math.abs(plane[0]) + Math.abs(plane[1]) + Math.abs(plane[2]));
    for (const s of this.all.values()) {
      if (s.gone !== null || !whole?.has(s) && !inside(s)) continue;
      if (s.floor !== last) p = settled(plane, last = s.floor);
      if (Math.abs((s.i+.5)*STONE*p[0] + (s.floor+(s.k+.5)*STONE)*p[1] + (s.j+.5)*STONE*p[2] - p[3]) >= half) continue;
      if ((s.parts?.length ?? 1) >= MOST_PARTS) continue;
      const parts = halved(s, p);
      if (parts) { this.keep(s); s.parts = parts; cut.push(s); which.add(s.b); }
    }
    const loose = [];
    for (const b of which) {
      const sets = pieces(this.own[b].filter(s => s.gone === null)), firm = sets.filter(o => o.foot);
      loose.push(...sets.filter(o => !o.foot));
      // (of two halves of one thing the greater stays, or, if the cut slants, the one under it; what the blade did not part stands by
      // itself)
      const kept = new Set(), above = o => { let n = 0; for (const s of o.stones) if (s.of) { const m = midOf(s); n += Math.sign((m[0] * p[0] + m[1] * p[1] + m[2] * p[2] - p[3]) * p[1]); } return n > 0 ? 1 : 0; };
      if (Math.abs(p[1]) > 0.2) firm.sort((o, q) => above(o) - above(q) || q.bulk - o.bulk);
      for (const set of firm) {
        const split = set.stones.filter(s => s.of);
        if (!split.length) continue;
        if (split.some(s => kept.has(s.of))) loose.push(set); else for (const s of split) kept.add(s.of);
        // (parted by a slanting cut the one above may stand on the ground too, and would stay where it is: then the wedge goes from
        // under it as well, and its own weight says what becomes of it)
        if (Math.abs(p[1]) > 0.2 && firm.length > 1 && set === firm[0]) loose.push(set);
      }
    }
    for (const set of loose) for (const s of set.stones) this.off(s);
    // (a clean cut crushes nothing: what is left of each course is all it has to carry from now on)
    for (const b of which) { const l = this.layers[b] = this.layers[b].map(() => 0); for (const s of this.own[b]) if (s.gone === null) l[s.k]++; }
    if (which.size) { const fell = this.settle(which, true); if (fell.length) loose.push(...pieces(fell)); for (const o of loose) for (const s of o.stones) this.soil(s); }
    // (both sides still there: the slit is wide enough to be seen)
    const [nx, ny, nz, d] = p, slit = 0.028;
    let opened = false;
    for (const s of cut) {
      this.soil(s);
      if (s.gone !== null || !(s.parts?.length > 1)) continue;
      opened = true;
      s.parts = s.parts.map(part => part.map(q => { const k = q[0] * nx + q[1] * ny + q[2] * nz; return Math.abs(Math.abs(k) - 1) < 1e-6 && Math.abs(q[3] - k * d) < 1e-6 ? [q[0], q[1], q[2], q[3] - slit] : q; }));
    }
    // (what hung by a hair hangs by nothing now)
    if (opened) { const fell = this.settle(which, true); if (fell.length) { for (const s of fell) this.soil(s); loose.push(...pieces(fell)); } }
    if (cut.length) this.revision++;
    return { cut, loose };
  }
  // all the stones a great blade's plane crosses of what it has gone well into - one pillar of many, a wall, a tower with both its walls:
  // whatever hangs together. It goes on to the other side of that, or nothing would come loose
  through(plane, inside) {
    const [nx, ny, nz] = plane;
    let d = plane[3], last = null;
    const met = new Set(), wide = STONE / 2 * (Math.abs(nx) + Math.abs(ny) + Math.abs(nz)), out = new Set(), hit = new Set();
    for (const s of this.all.values()) {
      if (s.gone !== null) continue;
      if (s.floor !== last) d = settled(plane, last = s.floor)[3];
      if (Math.abs((s.i + 0.5) * STONE * nx + (s.floor + (s.k + 0.5) * STONE) * ny + (s.j + 0.5) * STONE * nz - d) < wide) { met.add(s); if (inside(s)) hit.add(s); }
    }
    if (met.size === hit.size) return met;
    for (const one of hit) {
      hit.delete(one);
      const list = [one], seen = new Set(list), crossed = []; let n = 0;
      for (const s of list) {
        if (met.has(s)) { crossed.push(s); if (s === one || hit.delete(s)) n++; }
        for (const o of s.beside) if (o && o.gone === null && o.b === s.b && !seen.has(o)) { seen.add(o); list.push(o); }
      }
      if (n > crossed.length * 0.05) for (const s of crossed) out.add(s);
    }
    return out;
  }
  // it as it is now, to come back to when time does
  keep(s) { (s.past ||= []).push({ at: this.time, parts: s.parts || null }); }
  // a stone, or what a piece has of one, is no longer part of its building
  off(o) {
    const s = o.of || o;
    if (!o.of) { s.gone = this.time; return; }
    const left = (s.parts || []).filter(p => !o.parts.includes(p));
    this.keep(s);
    if (left.length) s.parts = left; else s.gone = this.time;
  }
  // those gone within r m of a place stand again. ground(cell): whether there is ground for them there
  regrow(x, z, r, ground = null) {
    let n = 0;
    for (const c of this.cells.values()) {
      if (Math.hypot((c.x + 0.5) * STONE * PER - x, (c.y + 0.5) * STONE * PER - z) > r + 1 || ground && !ground(c)) continue;
      for (const s of c.stones) { if (s.gone !== null && !s.lost) { s.gone = null; this.soil(s); n++; } if (s.parts) { s.parts = s.past = null; this.soil(s); n++; } }
      this.count(c);
    }
    if (n) { this.weighed(); this.heal(); this.revision++; }
    return n;
  }
  // Only foundations need soil. Arches and roofs rely on connected masonry.
  undermine(land, cells) {
    const out = [];
    for (const [x, y] of cells) {
      const tile = land.tile(x, y);
      if (!tile || tile.none) continue;
      for (const s of this.cells.get(cellKey(x, y))?.stones || []) {
        if (s.gone !== null || s.k !== 0) continue;
        if (unsupported(land, tile, (s.i + 0.5) * STONE, (s.j + 0.5) * STONE, s.floor)) out.push(s);
      }
    }
    return this.take(out);
  }
  // the ground goes from under them: within r m of a place the lowest course is crushed, all that stood on it comes down, and so does
  // what leant on that. Returns { out, fell }
  sink(x, z, r) {
    const out = [], fell = [], wide = STONE * PER;
    for (const c of this.cells.values()) if (c.left && Math.hypot((c.x + 0.5) * wide - x, (c.y + 0.5) * wide - z) <= r) for (const s of c.stones) if (s.gone === null) (s.k < 1 ? out : fell).push(s);
    if (!out.length && !fell.length) return { out, fell };
    const touched = new Set();
    for (const list of [out, fell]) for (const s of list) { s.gone = this.time; touched.add(s.b); }
    this.finishLoss(touched, out, fell);
    this.revision++;
    return { out, fell };
  }
  finishLoss(touched, out, fell) {
    // A blast can swallow the entire structure. Only remaining masonry can
    // carry a load or display a crack. Still dirty its mesh and collision.
    for (const b of touched) if (!this.own[b].some(s => s.gone === null)) {
      for (const c of this.plots[b]) this.count(c);
      touched.delete(b);
    }
    if (touched.size) fell.push(...this.settle(touched));
    for (const s of out) if (!touched.has(s.b)) this.soil(s);
    this.bruise(out.filter(s => touched.has(s.b)));
    for (const s of fell) this.soil(s);
  }
  // the buildings of which anything stands, the nearest to a place first: [{ id, x, z: its middle, r: half as wide as it is, m }]
  houses(x, z) {
    const wide = STONE * PER, out = [];
    this.plots.forEach((cells, id) => {
      const left = cells.filter(c => c.left);
      if (!left.length) return;
      const xs = left.map(c => (c.x + 0.5) * wide), zs = left.map(c => (c.y + 0.5) * wide), [a, b, c, d] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      out.push({ id, x: (a + b) / 2, z: (c + d) / 2, r: Math.hypot(b - a, d - c) / 2 + 0.1 });
    });
    return out.sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z));
  }
  // stones stand again: how full each course of a building was when it was built
  weighed() {
    const now = this.layers.map(l => l.map(() => 0));
    for (const s of this.all.values()) if (s.gone === null) now[s.b][s.k]++;
    this.layers = this.layers.map((l, b) => l.map((n, k) => Math.max(n, now[b][k])));
  }
  // what is no longer held up in these buildings comes down; so does what is left of a tile one can nearly pass already
  // (clean: nothing is crushed by what it carries, it was only cut)
  settle(which, clean = false) {
    const fell = [], drop = s => { if (s.gone === null) { s.gone = this.time; fell.push(s); again.add(s.b); } };
    // (a building holds up nobody but itself: only one that lost something is looked at once more)
    let again = new Set();
    for (let now = [...which]; now.length; now = [...again].filter(b => which.has(b))) {
      again = new Set();
      for (const b of now) {
        const net = this.net(b), { own } = net, layer = this.layers[b];
        const lost = unsupportedRows(net,layer,clean,STONE_DENSITY,CRUSH);
        if (lost) { for (const n of lost) drop(own[n]); }
        else this.unsupportedJS(net,layer,clean,drop);
        for (const c of this.plots[b]) {
          this.count(c);
          if (!c.was || c.body > FEW) continue;
          for (const s of c.stones) if (s.gone === null && s.k <= BODY[1]) drop(s);
          this.count(c);
        }
        // (the rows above take a stone for whole. One that a blade went through holds nothing across the cut: what is left hanging by
        // such a stone alone comes down as well, down to the half of it)
        if (!own.some(s => s.gone === null && s.parts)) continue;
        for (const set of pieces(own.filter(s => s.gone === null))) if (!set.foot) for (const s of set.stones) {
          if (s.of) { this.off(s); this.soil(s.of); fell.push(s); again.add(b); } else drop(s);
        }
      }
    }
    return fell;
  }
  unsupportedJS(net,layer,clean,drop) {
    const { own, beside, grip: far1, far } = net;
    const many = (net.counts ||= new Int32Array(layer.length)).fill(0);
    const weight = clean ? null : (net.weights ||= new Float64Array(layer.length)).fill(0);
    // far: how many stones out from one that stands on the ground; GONE where there is none, FREE while nobody holds it
    let row = net.front ||= [], next = net.back ||= [];
    row.length = next.length = 0;
    for (let n = 0; n < own.length; n++) { const s = own[n]; if (s.gone !== null) { far[n] = GONE; continue; } many[s.k]++; if (weight) weight[s.k] += STONE_DENSITY[s.mat] / STONE_DENSITY[0]; if (s.k === 0) { far[n] = 0; row.push(n); } else far[n] = FREE; }
    // from the ground: straight up costs nothing, sideways or down one stone each
    for (let out = 0; row.length; out++) {
      for (let i = 0; i < row.length; i++) {
        const n = row[i];
        if (far[n] !== out) continue;
        for (let q = 0; q < 6; q++) {
          const o = beside[n * 6 + q], on = q ? out + 1 : out;
          if (o < 0 || far[o] <= on || on > far1[o]) continue;
          far[o] = on; (q ? next : row).push(o);
        }
      }
      const used = row; row = next; next = used; next.length = 0;
    }
    let weak = Infinity;
    // The lowest failed row wins. Clean cuts use connectivity alone.
    for (let k = layer.length - 1, load = 0; k >= 0 && !clean; k--) {
      const capacity = layer[k] || 0;
      const stress = Math.min(0.08, Math.max(0, load / (capacity || 1) - 3) * 0.01);
      if (many[k] < capacity * (CRUSH + stress)) weak = k;
      load += weight[k];
    }
    for (let n = 0; n < own.length; n++) if (far[n] !== GONE && (far[n] === FREE || own[n].k > weak)) drop(own[n]);
  }
  // a building as rows of numbers, which is many times faster to walk through than its stones are
  prepareSupport(jobs) {
    const b = this.own.length - 1, own = this.own[b];
    if (typeof Worker === 'undefined' || own.length < 128 || this.nets?.[b]) return;
    const job = jobs.request({ network: own.map(({ i, j, k, mat }) => ({ i, j, k, mat })) });
    if (job) job.then = value => {
      if (!value || this.own[b] !== own || this.nets?.[b] || own.length !== value.grip.length) return;
      own.forEach((s, n) => { s.n = n; });
      (this.nets ||= [])[b] = { ...value, own, many: own.length, far: new Int32Array(own.length) };
    };
  }
  net(b) {
    const own = this.own[b], had = (this.nets ||= [])[b];
    if (had?.own === own && had.many === own.length) return had;
    own.forEach((s, n) => { s.n = n; });
    const prepared = supportLinks(own,key,grip);
    if (prepared) return this.nets[b] = { ...prepared, own, many:own.length, far:new Int32Array(own.length) };
    const beside = new Int32Array(own.length * 6).fill(-1), hold = new Uint8Array(own.length);
    own.forEach((s, n) => { hold[n] = grip(s); s.beside.forEach((o, q) => { if (o && own[o.n] === o) beside[n * 6 + q] = o.n; }); });
    return this.nets[b] = { own, many: own.length, beside, grip: hold, far: new Int32Array(own.length) };
  }
  // those gone since a moment (`time` then) stand again
  restore(since) {
    // Rewind crosses a handful of distinct breaks over hundreds of frames.
    // A new strike, regrowth or cut changes revision and starts a new branch.
    if (this.checked === this.revision && since > this.latest) return 0;
    let latest = -Infinity;
    const changed = new Set();
    let n = 0;
    for (const s of this.all.values()) {
      if (s.gone !== null && !s.lost && s.gone >= since) { s.gone = null; changed.add(s.b); this.soil(s); n++; }
      if (s.past) while (s.past.length && s.past.at(-1).at >= since) { s.parts = s.past.pop().parts; changed.add(s.b); this.soil(s); n++; }
      if (!s.lost && s.gone !== null) latest = Math.max(latest, s.gone);
      if (s.past?.length) latest = Math.max(latest, s.past.at(-1).at);
    }
    this.latest = latest;
    this.checked = this.revision + (n ? 1 : 0);
    if (!n) return 0;
    // Recalculate support and cracks only in buildings that gained stones.
    // Re-bruising every other ruin can dominate a partial rewind.
    for (const b of changed) {
      const layer = this.layers[b], now = layer.map(() => 0), absent = [];
      for (const s of this.own[b]) {
        if (s.gone === null) now[s.k]++; else absent.push(s);
        if (s.hurt) { this.soil(s); s.hurt = false; }
      }
      for (let i = 0; i < layer.length; i++) layer[i] = Math.max(layer[i], now[i]);
      this.restoreCracks(b, absent);
      for (const c of this.plots[b]) this.count(c);
    }
    this.revision++;
    return n;
  }
  clearCell(x, y) {
    const c = this.cells.get(cellKey(x, y));
    return c ? this.take(c.stones.filter(s => s.gone === null && s.k <= BODY[1])) : { out: [], fell: [] };
  }
  // the tiles with wood standing in them
  wooden() { return [...this.cells.values()].filter(c => c.stones.some(s => s.gone === null && burnsUp(s))); }
  standing() { let n = 0; for (const s of this.all.values()) if (s.gone === null) n++; return n; }
}
