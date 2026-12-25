// Where one kind of ground meets another - grass and sand, a path, snow - the original's tiles often meet in a straight line
// with square corners, which seen from the ground looks cut with a knife. With the richer scenery on they run into each other
// instead: steps of tiles become curves, and one thins out into the other in patches, with single tufts and grains far out.
// The colours are the two drawings' own, only shared out anew. What the original drew with an edge of its own (a path with grass hanging over it) is left as it is, and so is what
// was built: only ground that lies loose goes over another. Looks only - no cell changes what it is.
import { TILE, TS, isA1, isVisible } from './tiles.js';

export const EDGE = { period: 3, wide: 12, fine: 3, by: 9, little: 2.4,
  soft: 1.5, hard: 0.12 };                            // how far the change goes, of a tile each way: loose ground, and paving      // how many tiles it goes on unrepeated; its waves and how far they go (px)
const A2 = TILE.A2, A3 = TILE.A3 ?? TILE.A2 + 48 * 32;
const plain = id => (id >= 2048 ? id - (id - 2048) % 48 : id);                  // an autotile with nothing else beside it
const loose = id => id >= A2 && id < A3;

const dice = (x, y, k) => { let n = Math.imul(x + 13, 374761393) ^ Math.imul(y + 71, 668265263) ^ Math.imul(k + 5, 0x27d4eb2d); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
// uneven, -1..1, the same again after every `round` steps
function wave(x, y, size, round, k) {
  const gx = x / size, gy = y / size, x0 = Math.floor(gx), y0 = Math.floor(gy), m = v => ((v % round) + round) % round, ease = t => t * t * (3 - 2 * t), fx = ease(gx - x0), fy = ease(gy - y0);
  const at = (i, j) => dice(m(i), m(j), k);
  return ((at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy) * 2 - 1;
}
// how far a pixel of the map (px) looks aside before it asks whose ground it is
export function aside(x, y) {
  const span = EDGE.period * TS, a = span / EDGE.wide, b = span / EDGE.fine;
  return [wave(x, y, span / Math.round(a), Math.round(a), 1) * EDGE.by + wave(x, y, span / Math.round(b), Math.round(b), 2) * EDGE.little,
    wave(x, y, span / Math.round(a), Math.round(a), 3) * EDGE.by + wave(x, y, span / Math.round(b), Math.round(b), 4) * EDGE.little];
}
export function meanOf(px) {
  const s = [0, 0, 0]; let n = 0;
  for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 100) { n++; for (let j = 0; j < 3; j++) s[j] += px[i + j]; }
  return n > px.length / 16 ? s.map(v => v / n) : null;
}
// paved, by its colour: grey
const paved = m => Math.max(...m) - Math.min(...m) < 26 && Math.max(...m) < 200;
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// draw(ctx, id, x, y): one tile's drawing. level(x, y): how high flat ground lies there, or null where there is none (a wall,
// a slope, a drop); open(x, y): it lies out of doors
export function borders(grid, draw, { level, open = () => true, make = () => document.createElement('canvas') }) {
  const cv = make(); cv.width = cv.height = TS;
  const ctx = cv.getContext('2d', { willReadFrequently: true }), pics = new Map(), known = new Map(), made = new Map();
  const picture = ids => {
    const k = ids.join(',');
    if (!pics.has(k)) {
      ctx.clearRect(0, 0, TS, TS);
      for (const id of ids) draw(ctx, id, 0, 0);
      let px = null;
      try { px = ctx.getImageData(0, 0, TS, TS).data; } catch { /* unreadable: left as it is */ }
      pics.set(k, px && { px, mean: meanOf(px) });
    }
    return pics.get(k);
  };
  // the ground of a cell: its own whole drawing (without the edges an autotile has there), or null
  const ground = (x, y) => {
    if (!grid.valid(x, y)) return null;
    const i = x + y * grid.w;
    if (known.has(i)) return known.get(i);
    const ids = [grid.tile(x, y, 0), grid.tile(x, y, 1)].filter(isVisible);
    let g = null;
    if (ids.length && !ids.some(isA1)) {
      const base = ids.map(plain), pic = picture(base);
      if (pic?.mean) g = { key: base.join(','), ids, px: pic.px, mean: pic.mean, loose: loose(ids[ids.length - 1]) };
    }
    known.set(i, g);
    return g;
  };
  // does one run into the other: both loose ground out of doors, of different looks, and no edge of its own drawn between them
  const meets = (a, b, side) => {
    if (a.key === b.key || !(a.loose || b.loose) || far(a.mean, b.mean) < 16) return false;
    const [dx, dy] = side;
    const drawn = (g, other, ox, oy) => {
      if (g.ids.join(',') === g.key || !(ox || oy)) return false;
      const px = picture(g.ids)?.px;
      if (!px) return true;
      let n = 0;
      for (let t = 0; t < TS; t++) for (const d of [0, 2]) {
        const x = ox > 0 ? TS - 1 - d : ox < 0 ? d : t, y = oy > 0 ? TS - 1 - d : oy < 0 ? d : t, i = (y * TS + x) * 4, c = [px[i], px[i + 1], px[i + 2]];
        if (px[i + 3] < 100 || far(c, other.mean) < far(c, g.mean) * 0.8) n++;
      }
      return n > TS * 0.5;
    };
    return !drawn(a, b, dx, dy) && !drawn(b, a, -dx, -dy);
  };
  const cell = (x, y) => {
    const own = level(x, y) === null ? null : ground(x, y);
    if (!own || !open(x, y)) return null;
    const round = []; let any = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const h = dx || dy ? level(x + dx, y + dy) : null, g = h !== null && Math.abs(h - level(x, y)) < 0.01 ? ground(x + dx, y + dy) : null;
      const other = g && open(x + dx, y + dy) && meets(own, g, dx && dy ? [0, 0] : [dx, dy]) ? g : null;
      round.push(other); any ||= !!other;
    }
    // (a corner alone counts only if a side beside it does not say otherwise)
    if (!any) return null;
    for (const [c, a, b] of [[0, 1, 3], [2, 1, 5], [6, 7, 3], [8, 7, 5]]) if (round[c] && !round[a] && !round[b]) {
      const [cx, cy] = [c % 3 - 1, (c / 3 | 0) - 1];
      for (const [sx, sy] of [[cx, 0], [0, cy]]) { const s = ground(x + sx, y + sy); if (!s || s.key !== own.key) round[c] = null; }
    }
    if (!round.some(Boolean)) return null;
    const m = v => ((v % EDGE.period) + EDGE.period) % EDGE.period;
    return { own, round, key: `${own.key}|${round.map(g => g?.key || '').join(';')}|${m(x)},${m(y)}`, x: m(x), y: m(y) };
  };
  return {
    ground,
    // null, or { key, canvas }: what goes over that cell's own drawing
    of(x, y) {
      const c = cell(x, y);
      if (!c) return null;
      if (!made.has(c.key)) made.set(c.key, { key: c.key, canvas: over(c) });
      return made.get(c.key).canvas ? made.get(c.key) : null;
    },
  };
  function over({ own, round, x, y }) {
    const out = make(); out.width = out.height = TS;
    const g = out.getContext('2d'), im = g.createImageData(TS, TS); let n = 0;
    for (let j = 0; j < TS; j++) for (let i = 0; i < TS; i++) {
      const [ax, ay] = aside(x * TS + i + 0.5, y * TS + j + 0.5), px = (i + 0.5 + ax) / TS - 0.5, py = (j + 0.5 + ay) / TS - 0.5;
      // (between the middles of the four cells nearest: whose share is greatest)
      const x0 = Math.max(-1, Math.min(0, Math.floor(px))), y0 = Math.max(-1, Math.min(0, Math.floor(py))), fx = Math.min(1, Math.max(0, px - x0)), fy = Math.min(1, Math.max(0, py - y0));
      let best = null, most = 0, mine = 0;
 const share = new Map();
      for (const [cx, cy, w] of [[x0, y0, (1 - fx) * (1 - fy)], [x0 + 1, y0, fx * (1 - fy)], [x0, y0 + 1, (1 - fx) * fy], [x0 + 1, y0 + 1, fx * fy]]) {
        const o = round[(cy + 1) * 3 + cx + 1];
        if (!o) { mine += w; continue; }
        const v = (share.get(o.key) || 0) + w;
        share.set(o.key, v);
        if (v > most) { most = v; best = o; }
      }
      if (!best || !best.loose) continue;
      // (patchy: little clumps first, then between them; the further out the fewer)
      const X = x * TS + i + 0.5, Y = y * TS + j + 0.5, span = EDGE.period * TS, soft = paved(best.mean) || paved(own.mean) ? EDGE.hard : EDGE.soft;
      const clump = wave(X, Y, 4, span / 4, 6) * 0.5 + wave(X, Y, 2, span / 2, 7) * 0.35 + (dice(X | 0, Y | 0, 8) * 2 - 1) * 0.3, over = most - mine + clump * (0.25 + soft * 0.42);
      const at = Math.min(1, Math.max(0, over / soft + 0.5)), much = at * at * (3 - 2 * at);
      if (much < 0.04) continue;
      const k = (j * TS + i) * 4;
      if (best.px[k + 3] < 200) continue;
      im.data[k] = best.px[k]; im.data[k + 1] = best.px[k + 1]; im.data[k + 2] = best.px[k + 2]; im.data[k + 3] = Math.round(255 * much); n++;
    }
    if (!n) return null;
    g.putImageData(im, 0, 0);
    return out;
  }
}
