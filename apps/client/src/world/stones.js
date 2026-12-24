// Buildings of loose stones, for the sandbox: the rules alone. Every wall fills whole tiles with stones half a metre wide,
// three to a tile each way. A blast takes out those round it; what nothing holds up any more comes down. While a tile has
// stones at the height of a body nobody passes it. Drawn and joined to the game by combat/stoneworks.js.
export const STONE = 0.5, PER = 3;                     // m; stones to a tile
export const STONE_KINDS = ['stone', 'wood', 'roof', 'white', 'black'];
export const HOLDS = [4, 6, 5, 4, 4];                  // how many stones out from one that stands a kind can hang
const SOFT = [1, 1.3, 1.25, 0.95, 0.95];               // how much wider a blast tears each
export const burnsUp = s => s.mat === 1 || s.mat === 2;
const BODY = [1, 3], FEW = 9;                          // the layers a body fills; a tile with no more left there is open
const CRUSH = 0.3;                                     // a layer with less than this of itself left gives under what is on it

const key = (i, j, k) => i + j * 512 + k * 262144;
const cellKey = (x, y) => x + y * 512;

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

export class Stones {
  constructor() { this.all = new Map(); this.cells = new Map(); this.layers = []; this.kinds = []; this.time = 0; this.revision = 0; }
  // floor: the height of the ground there, m
  build(kind, x, y, floor = 0) {
    const b = BUILDINGS[kind];
    if (!b) return false;
    const layer = [], id = this.layers.length;
    b.stones((i, j, k, mat) => {
      const s = { i: x * PER + i, j: y * PER + j, k, mat, b: id, floor, gone: null }, n = key(s.i, s.j, k);
      if (this.all.has(n)) return;
      this.all.set(n, s); layer[k] = (layer[k] || 0) + 1;
      const ck = cellKey(x + Math.floor(i / PER), y + Math.floor(j / PER));
      if (!this.cells.has(ck)) this.cells.set(ck, { x: x + Math.floor(i / PER), y: y + Math.floor(j / PER), floor, stones: [], body: 0, was: false, top: 0 });
      const c = this.cells.get(ck);
      c.stones.push(s);
    });
    this.layers.push(layer); this.kinds.push(kind);
    for (const c of this.cells.values()) { this.count(c); c.was = c.body > FEW; }
    this.revision++;
    return true;
  }
  count(c) {
    c.body = 0; c.top = 0;
    for (const s of c.stones) if (s.gone === null) { if (s.k >= BODY[0] && s.k <= BODY[1]) c.body++; c.top = Math.max(c.top, s.k + 1); }
  }
  has(x, y) { return this.cells.has(cellKey(x, y)); }
  shut(x, y) { const c = this.cells.get(cellKey(x, y)); return !!c && c.body > FEW; }
  // the top of what stands in a tile nobody passes, m
  top(x, y) { const c = this.cells.get(cellKey(x, y)); return c && c.body > FEW ? c.floor + c.top * STONE : -Infinity; }
  // the stone at a place (m), if one stands there
  at(x, y, z) {
    const c = this.cells.get(cellKey(Math.floor(x / STONE / PER), Math.floor(z / STONE / PER)));
    if (!c) return null;
    const s = this.all.get(key(Math.floor(x / STONE), Math.floor(z / STONE), Math.floor((y - c.floor) / STONE)));
    return s && s.gone === null ? s : null;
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
    for (let j = cy - span; j <= cy + span; j++) for (let i = cx - span; i <= cx + span; i++) {
      for (const s of this.cells.get(cellKey(i, j))?.stones || []) {
        if (s.gone !== null) continue;
        const d = Math.hypot((s.i + 0.5) * STONE - x, s.floor + (s.k + 0.5) * STONE - y, (s.j + 0.5) * STONE - z);
        if (d <= r * SOFT[s.mat] * (0.82 + 0.3 * (((s.i * 7 + s.j * 13 + s.k * 5) % 10) / 10))) out.push(s);
      }
    }
    return this.take(out);
  }
  take(out) {
    if (!out.length) return { out, fell: [] };
    for (const s of out) s.gone = this.time;
    const fell = this.settle(new Set(out.map(s => s.b)));
    this.revision++;
    return { out, fell };
  }
  // cut clean through: every building the cut passes over (near(x, z)) loses the course of stones where it goes
  // (height(x, z), m over its ground), and all that is above comes off. Returns { out, fell } as blast does
  slice(near, height) {
    const which = new Set(), out = [], fell = [];
    for (const s of this.all.values()) if (s.gone === null && !which.has(s.b) && near((s.i + 0.5) * STONE, (s.j + 0.5) * STONE)) which.add(s.b);
    if (!which.size) return { out, fell };
    for (const s of this.all.values()) {
      if (s.gone !== null || !which.has(s.b)) continue;
      const over = (s.k + 0.5) * STONE - height((s.i + 0.5) * STONE, (s.j + 0.5) * STONE);
      if (over > STONE * 0.5) fell.push(s); else if (over > -STONE * 0.5) out.push(s);
    }
    for (const s of [...out, ...fell]) s.gone = this.time;
    // (a clean cut crushes nothing: what is left of each course is all it has to carry from now on)
    for (const b of which) this.layers[b] = this.layers[b].map(() => 0);
    for (const s of this.all.values()) if (s.gone === null && which.has(s.b)) this.layers[s.b][s.k]++;
    fell.push(...this.settle(which));
    this.revision++;
    return { out, fell };
  }
  // those gone within r m of a place stand again
  regrow(x, z, r) {
    let n = 0;
    for (const c of this.cells.values()) {
      if (Math.hypot((c.x + 0.5) * STONE * PER - x, (c.y + 0.5) * STONE * PER - z) > r + 1) continue;
      for (const s of c.stones) if (s.gone !== null) { s.gone = null; n++; }
      this.count(c);
    }
    if (n) { this.weighed(); this.revision++; }
    return n;
  }
  // stones stand again: how full each course of a building was when it was built
  weighed() {
    const now = this.layers.map(l => l.map(() => 0));
    for (const s of this.all.values()) if (s.gone === null) now[s.b][s.k]++;
    this.layers = this.layers.map((l, b) => l.map((n, k) => Math.max(n, now[b][k])));
  }
  // what is no longer held up in these buildings comes down; so does what is left of a tile one can nearly pass already
  settle(which) {
    const fell = [], drop = s => { if (s.gone === null) { s.gone = this.time; fell.push(s); } };
    for (let again = true; again;) {
      again = false;
      const before = fell.length, held = new Map(), left = new Map();
      let row = [];
      for (const s of this.all.values()) if (which.has(s.b) && s.gone === null) {
        left.set(`${s.b}:${s.k}`, (left.get(`${s.b}:${s.k}`) || 0) + 1);
        if (s.k === 0) { held.set(s, 0); row.push(s); }
      }
      // from the ground: straight up costs nothing, sideways or down one stone each
      for (let far = 0; row.length; far++) {
        const next = [];
        for (let n = 0; n < row.length; n++) {
          const s = row[n];
          if (held.get(s) !== far) continue;
          for (const [di, dj, dk, cost] of [[0, 0, 1, 0], [1, 0, 0, 1], [-1, 0, 0, 1], [0, 1, 0, 1], [0, -1, 0, 1], [0, 0, -1, 1]]) {
            const o = this.all.get(key(s.i + di, s.j + dj, s.k + dk));
            if (!o || o.gone !== null || o.b !== s.b || far + cost > HOLDS[o.mat] || (held.get(o) ?? Infinity) <= far + cost) continue;
            held.set(o, far + cost); (cost ? next : row).push(o);
          }
        }
        row = next;
      }
      const weak = new Map();
      for (const b of which) this.layers[b].forEach((n, k) => { if ((left.get(`${b}:${k}`) || 0) < n * CRUSH && !weak.has(b)) weak.set(b, k); });
      for (const s of this.all.values()) if (which.has(s.b) && s.gone === null && (!held.has(s) || s.k > (weak.get(s.b) ?? Infinity))) drop(s);
      for (const c of this.cells.values()) if (c.stones.some(s => which.has(s.b))) {
        this.count(c);
        if (c.was && c.body <= FEW) for (const s of c.stones) if (s.gone === null && s.k <= BODY[1]) drop(s);
        this.count(c);
      }
      again = fell.length > before;
    }
    return fell;
  }
  // those gone since a moment (`time` then) stand again
  restore(since) {
    let n = 0;
    for (const s of this.all.values()) if (s.gone !== null && s.gone >= since) { s.gone = null; n++; }
    if (!n) return 0;
    this.weighed();
    for (const c of this.cells.values()) this.count(c);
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
  // a stone hidden by others on every side needs no drawing
  hidden(s) { return [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1]].every(([a, b, c]) => { const o = this.all.get(key(s.i + a, s.j + b, s.k + c)); return o && o.gone === null; }) && s.k > 0; }
}
