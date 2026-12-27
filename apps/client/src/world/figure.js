// A person made of the four sides a character sheet draws, as one smooth body with one skin.
//  - the four drawings are first made to agree (oneFace): a sheet draws the eye again in its profile, and a body wearing both
//    has three of them. The face belongs to the front drawing, which is laid round the head; the profile keeps hair and cheek
//  - the outline from the front and the one from the side, cut through each other and rounded, are the shape (shapeOf), and its
//    surface is one smooth net (netOf)
//  - lines and folds of the drawing are pressed into it, hair stands out over the face (reliefOf)
//  - the skin is painted anew, finer than the sheet, each side running over into the next (skinOf)
// Only numbers here: no three.js, no canvas. Pictures are RGBA arrays, y down; a body stands on y 0, x across, +z to the front.
import { SEEN } from './solidify.js';
import { paintSkin } from './painted-relief.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DEG = 180 / Math.PI;

// ---- the drawings ---------------------------------------------------------------------------------
// a drawing as numbers easy to work on: rgb and what is drawn
const sheetOf = p => {
  const n = p.w * p.h, on = new Uint8Array(n), c = new Float32Array(n * 3);
  let x0 = p.w, x1 = -1, y0 = p.h, y1 = -1;
  for (let i = 0; i < n; i++) if (p.px[i * 4 + 3] > SEEN) {
    on[i] = 1;
    for (let k = 0; k < 3; k++) c[i * 3 + k] = p.px[i * 4 + k];
    const x = i % p.w, y = (i / p.w) | 0;
    x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
  }
  return { w: p.w, h: p.h, on, c, x0, x1, y0, y1 };
};
const lum = (c, i) => c[i * 3] * 0.3 + c[i * 3 + 1] * 0.59 + c[i * 3 + 2] * 0.11;
const far = (a, i, r, g, b) => Math.abs(a[i * 3] - r) + Math.abs(a[i * 3 + 1] - g) + Math.abs(a[i * 3 + 2] - b);
const box = (c, i) => (c[i * 3] >> 5) << 6 | (c[i * 3 + 1] >> 5) << 3 | c[i * 3 + 2] >> 5;
const HEAD = 0.62;                                           // the part of a sheet's little person that is its head, at the most

// the colour of the face: what the front of the head has much of and the back of it has not. null: no face to be told
export function faceColour(front, back) {
  const seen = new Uint32Array(512), there = new Map(), end = p => p.y0 + (p.y1 - p.y0) * HEAD;
  let all = 0;
  for (let y = back.y0; y < end(back); y++) for (let x = back.x0; x < back.x1; x++) { const i = y * back.w + x; if (back.on[i]) seen[box(back.c, i)]++; }
  for (let y = front.y0; y < end(front); y++) for (let x = front.x0; x < front.x1; x++) {
    const i = y * front.w + x;
    if (!front.on[i]) continue;
    all++;
    const k = box(front.c, i);
    if (seen[k] > 3 || lum(front.c, i) < 60) continue;
    const t = there.get(k) || [0, 0, 0, 0];
    t[0]++; for (let j = 0; j < 3; j++) t[j + 1] += front.c[i * 3 + j];
    there.set(k, t);
  }
  let best = null;
  for (const t of there.values()) if (!best || t[0] > best[0]) best = t;
  return best && best[0] > all * 0.06 ? best.slice(1).map(v => v / best[0]) : null;
}
// of that colour, or the same in the shade
const isOf = (face, c, i) => {
  if (far(c, i, face[0], face[1], face[2]) < 70) return true;
  const a = c[i * 3] / Math.max(1, face[0]), b = c[i * 3 + 1] / Math.max(1, face[1]), d = c[i * 3 + 2] / Math.max(1, face[2]), lo = Math.min(a, b, d), hi = Math.max(a, b, d);
  return lo > 0.45 && hi < 1.15 && hi - lo < 0.24;
};

// takes the eye, the brow and the mouth off a profile: what lies in its face, between skin and skin or between skin and the
// edge it looks to, becomes skin. ahead: 1, it looks to the right; -1, to the left. -> how many pixels it was
export function oneFace(side, face, ahead) {
  const { w, on, c } = side, end = Math.round(side.y0 + (side.y1 - side.y0) * HEAD), REACH = Math.max(3, Math.round((side.x1 - side.x0) * 0.2));
  let n = 0;
  for (let turn = 0; turn < 2; turn++) {
    const put = [];
    for (let y = side.y0; y < end; y++) for (let x = side.x0; x < side.x1; x++) {
      const i = y * w + x;
      if (!on[i] || isOf(face, c, i)) continue;
      // the nearest skin towards the back of the head, and towards the front (or the edge there)
      let behind = -1, before = -1, edge = false;
      for (let k = 1; k <= REACH && behind < 0; k++) { const j = i - k * ahead, u = x - k * ahead; if (u < 0 || u >= w || !on[j]) break; if (isOf(face, c, j)) behind = j; }
      if (behind < 0) continue;
      for (let k = 1; k <= REACH && before < 0; k++) { const j = i + k * ahead, u = x + k * ahead; if (u < 0 || u >= w || !on[j]) { edge = k <= 3; break; } if (isOf(face, c, j)) before = j; }
      if (before < 0 && !edge) continue;
      put.push([i, before < 0 ? behind : lum(c, before) > lum(c, behind) ? before : behind]);
    }
    if (!put.length) break;
    const was = put.map(([, j]) => [c[j * 3], c[j * 3 + 1], c[j * 3 + 2]]);
    put.forEach(([i], k) => { for (let j = 0; j < 3; j++) c[i * 3 + j] = was[k][j]; });
    n += put.length;
  }
  return n;
}

// the same without a face to go by (a mask, a beast): small marks of colours that only the front of the head has are its eyes
// and its mouth; on the profile they take the colour round them
// how far out they lie on the front (0 its middle .. 1 its edge): marks.out, the last of them marks.last
export function marksOf(front, back, face = null) {
  const seen = headColours(back), marks = new Map(), top = Math.round(front.y0 + (front.y1 - front.y0) * HEAD), at = [];
  let all = 0;
  for (let y = front.y0; y < top; y++) {
    let a = -1, b = -1;
    for (let x = front.x0; x < front.x1; x++) if (front.on[y * front.w + x]) { if (a < 0) a = x; b = x + 1; }
    for (let x = Math.max(0, a); x < b; x++) {
      const i = y * front.w + x, k = box(front.c, i);
      if (!front.on[i]) continue;
      all++;
      if (seen.has(k) || face && isOf(face, front.c, i)) continue;
      marks.set(k, (marks.get(k) || 0) + 1);
      at.push([k, Math.abs(x + 0.5 - (a + b) / 2) / ((b - a) / 2)]);
    }
  }
  for (const [k, n] of marks) if (n >= all * 0.08) marks.delete(k);
  const out = at.filter(([k]) => marks.has(k)).map(([, u]) => u).sort((a, b) => a - b);
  marks.out = out.length ? out[out.length >> 1] : 0.5;
  marks.last = out.length ? out[Math.floor(out.length * 0.88)] : 0.7;
  return marks;
}
export function oneMask(side, marks) {
  const { w, h, on, c } = side, top = s => Math.round(s.y0 + (s.y1 - s.y0) * HEAD), mark = i => marks.has(box(c, i)), put = new Uint8Array(w * h);
  let n = 0;
  for (let y = side.y0; y < top(side); y++) for (let x = side.x0; x < side.x1; x++) { const i = y * w + x; if (on[i] && mark(i)) { put[i] = 1; n++; } }
  // (much of the profile: that is a colour of its own, no eye)
  if (!n || n > (side.x1 - side.x0) * (top(side) - side.y0) * 0.14) return 0;
  // (the dark ring of an eye goes with it)
  for (let y = side.y0; y < top(side); y++) for (let x = side.x0 + 1; x < side.x1 - 1; x++) { const i = y * w + x; if (on[i] && !put[i] && lum(c, i) < 60 && [1, -1, w, -w].filter(d => put[i + d] === 1).length) put[i] = 2; }
  // (and the gleam in it: what beside it is far from the colours round them both)
  for (let y = side.y0; y < top(side); y++) for (let x = side.x0; x < side.x1; x++) {
    const i = y * w + x;
    if (!on[i] || put[i] || ![1, -1, w, -w].some(d => put[i + d] === 1)) continue;
    const l = [];
    for (let b = -3; b < 4; b++) for (let a = -3; a < 4; a++) { const X = x + a, Y = y + b, j = Y * w + X; if ((a || b) && X >= 0 && Y >= 0 && X < w && Y < h && on[j] && put[j] !== 1) l.push(lum(c, j)); }
    if (l.length && Math.abs(l.sort((a, b) => a - b)[l.length >> 1] - lum(c, i)) > 70) put[i] = 3;
  }
  for (let left = 1, turn = 0; left && turn < 12; turn++) {
    left = 0;
    const next = [];
    for (let i = 0; i < put.length; i++) if (put[i]) {
      const near = [1, -1, w, -w].map(d => i + d).filter(j => j >= 0 && j < put.length && on[j] && !put[j]);
      if (!near.length) { left++; continue; }
      next.push([i, [0, 1, 2].map(k => near.reduce((n, j) => n + c[j * 3 + k], 0) / near.length)]);
    }
    for (const [i, own] of next) for (let k = 0; k < 3; k++) c[i * 3 + k] = own[k];
    for (const [i] of next) put[i] = 0;
    if (!next.length) break;
  }
  return n;
}

// covers the eye of a profile found by hand (face-list.js) with the skin beside it. like: the drawing it was found on (the middle
// step, looking right), for in a stride a body bobs and the eye with it; turned: this one looks to the left
// -> the colours that were the eye's, or null if there is none like it here
export function coverEye(side, eye, like, turned = false) {
  const { w, h, on, c } = side, X = x => (turned ? w - 1 - x : x);
  let best = null;
  for (let dy = -2; dy < 3; dy++) for (let dx = -2; dx < 3; dx++) {
    let sum = 0, n = 0;
    for (let y = eye.y; y < eye.y + eye.h; y++) for (let x = eye.x; x < eye.x + eye.w; x++) {
      const i = y * like.w + x, a = X(x + dx), b = y + dy, j = b * w + a;
      if (y >= like.h || x >= like.w || !like.on[i]) continue;
      n++;
      sum += a < 0 || b < 0 || a >= w || b >= h || !on[j] ? 300 : far(c, j, like.c[i * 3], like.c[i * 3 + 1], like.c[i * 3 + 2]);
    }
    const off = n ? sum / n + (Math.abs(dx) + Math.abs(dy)) * 2 : 0;
    if (!best || off < best.off) best = { off, dx, dy };
  }
  if (!best || best.off > 130) return null;
  const s = eye.sy * like.w + eye.sx, skin = [0, 1, 2].map(k => like.c[s * 3 + k]), was = new Set();
  for (let y = eye.y; y < eye.y + eye.h; y++) for (let x = eye.x; x < eye.x + eye.w; x++) {
    const a = X(x + best.dx), b = y + best.dy, j = b * w + a;
    if (a < 0 || b < 0 || a >= w || b >= h) continue;
    if (on[j] && far(c, j, ...skin) > 60) was.add(box(c, j));
    on[j] = 1;
    for (let k = 0; k < 3; k++) c[j * 3 + k] = skin[k];
  }
  return { was, skin };
}
// where the front has hair beside the face, the profile's cheek lies under it: on a body the two would stand side by side, a
// strand of hair with a second bare face behind it. The hair of the profile is drawn forward over the cheek there, as much of it
// as `keep` leaves (0 .. 1 of the head's depth, from its front). -> the rows that got it
export function underHair(side, front, face, ahead, keep = 0.28) {
  const { w, on, c } = side, end = (side.y1 - side.y0) * HEAD, was = c.slice(), rows = [], all = [];
  for (let i = 0; i < on.length; i++) if (on[i] && !isOf(face, c, i)) all.push(lum(c, i));
  const lowest = Math.min(45, all.sort((a, b) => a - b)[all.length >> 1] * 0.7 || 0);
  for (let y = side.y0; y < side.y0 + end; y++) {
    const f = Math.min(front.h - 1, y - side.y0 + front.y0);
    let a = -1, b = -1, l = -1, r = -1;
    for (let x = 0; x < front.w; x++) if (front.on[f * front.w + x]) { if (a < 0) a = x; b = x; }
    for (let x = 0; x < w; x++) if (on[y * w + x]) { if (l < 0) l = x; r = x; }
    if (a < 0 || l < 0 || b - a < 6) continue;
    // (both of its edges, inside the dark line)
    const at = u => { const i = f * front.w + Math.round(a + (b - a) * u); return isOf(face, front.c, i); };
    if ([0.08, 0.14, 0.86, 0.92].filter(at).length > 1) continue;
    const from = ahead > 0 ? r : l, deep = r - l + 1, X = d => from - d * ahead;
    // (from the front of the head back: where its bare skin ends)
    let last = -1;
    for (let d = 0; d < deep * 0.75; d++) if (isOf(face, was, y * w + X(d))) last = d;
    if (last < deep * keep) continue;
    // (its hair just behind that, without the dark lines in it; there and back again, so that no strand repeats at once)
    const hair = [];
    for (let d = last + 1; d < deep - 1 && hair.length < 6; d++) { const i = y * w + X(d); if (on[i] && lum(was, i) > lowest && !isOf(face, was, i)) hair.push(i); }
    if (!hair.length) continue;
    for (let d = last, n = 0; d >= deep * keep; d--, n++) {
      const t = hair.length > 1 ? n % (hair.length * 2 - 2) : 0, j = hair[t < hair.length ? t : hair.length * 2 - 2 - t] * 3, i = (y * w + X(d)) * 3;
      for (let k = 0; k < 3; k++) c[i + k] = was[j + k];
    }
    rows.push(y);
  }
  return rows;
}
// where on the front the eyes lie whose colours those are, in the rows of the eye: as marksOf
function eyesOn(front, back, eye, was) {
  const seen = headColours(back), own = [...was].filter(k => !seen.has(k)), use = new Set(own.length ? own : was), at = [];
  for (let y = Math.max(0, eye.y - 1); y < Math.min(front.h, eye.y + eye.h + 1); y++) {
    let a = -1, b = -1;
    for (let x = 0; x < front.w; x++) if (front.on[y * front.w + x]) { if (a < 0) a = x; b = x + 1; }
    for (let x = Math.max(0, a); x < b; x++) { const u = Math.abs(x + 0.5 - (a + b) / 2) / ((b - a) / 2); if (u < 0.85 && use.has(box(front.c, y * front.w + x))) at.push(u); }
  }
  at.sort((a, b) => a - b);
  const out = at.length ? at[at.length >> 1] : 0.45;
  return { out, last: Math.min(at.length ? at[Math.floor(at.length * 0.88)] : 1, out + 0.14) };
}

// the dark line round a drawing is where it ends, not a colour of what is drawn: on a body it would be a black seam. It takes
// the colour inside it, a little darker; and the colours go on past the edge, so that the skin never shows a gap
// the colours the back of a head has
const headColours = s => { const m = new Set(), end = s.y0 + (s.y1 - s.y0) * HEAD; for (let y = s.y0; y < end; y++) for (let x = s.x0; x < s.x1; x++) if (s.on[y * s.w + x]) m.add(box(s.c, y * s.w + x)); return m; };
export function withoutLine(s) {
  const { w, h, on, c } = s, was = c.slice(), near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  const drawn = (x, y) => x >= 0 && y >= 0 && x < w && y < h && on[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (!on[i] || drawn(x - 1, y) && drawn(x + 1, y) && drawn(x, y - 1) && drawn(x, y + 1)) continue;
    let r = 0, g = 0, b = 0, n = 0;
    for (const [dx, dy] of near) for (let k = 1; k < 3; k++) {
      const X = x + dx * k, Y = y + dy * k, j = Y * w + X;
      if (!drawn(X, Y) || !drawn(X + 1, Y) || !drawn(X - 1, Y) || !drawn(X, Y + 1) || !drawn(X, Y - 1)) continue;
      const q = 1 / k; r += was[j * 3] * q; g += was[j * 3 + 1] * q; b += was[j * 3 + 2] * q; n += q;
    }
    if (!n) continue;
    const l = (r * 0.3 + g * 0.59 + b * 0.11) / n, own = lum(was, i);
    if (own < l * 0.72) { c[i * 3] = r / n * 0.86; c[i * 3 + 1] = g / n * 0.86; c[i * 3 + 2] = b / n * 0.86; }
  }
  // (outwards, ring by ring)
  const full = on.slice();
  let ring = [];
  for (let i = 0; i < full.length; i++) if (full[i]) ring.push(i);
  while (ring.length) {
    const next = [];
    for (const i of ring) {
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of near.slice(0, 4)) {
        const X = x + dx, Y = y + dy, j = Y * w + X;
        if (X < 0 || Y < 0 || X >= w || Y >= h || full[j]) continue;
        full[j] = 1; next.push(j);
        for (let k = 0; k < 3; k++) c[j * 3 + k] = c[i * 3 + k];
      }
    }
    ring = next;
  }
  return s;
}

// a drawing k times as fine, its slanted edges drawn out smoothly instead of in stairs (as Scale2x does it)
export function finer(c, w, h, k) {
  while (k > 1) {
    const W = w * 2, out = new Float32Array(W * h * 2 * 3);
    const at = (x, y) => (clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)) * 3;
    const like = (a, b) => Math.abs(c[a] - c[b]) + Math.abs(c[a + 1] - c[b + 1]) + Math.abs(c[a + 2] - c[b + 2]) < 54;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), d = at(x, y + 1), e = at(x - 1, y), q = [p, p, p, p];
      if (!like(a, d) && !like(e, b)) { if (like(e, a)) q[0] = e; if (like(a, b)) q[1] = b; if (like(e, d)) q[2] = e; if (like(d, b)) q[3] = b; }
      for (let j = 0; j < 4; j++) for (let o = ((y * 2 + (j >> 1)) * W + x * 2 + (j & 1)) * 3, m = 0; m < 3; m++) out[o + m] = (c[q[j] + m] * 3 + c[p + m]) / 4;
    }
    c = out; w = W; h *= 2; k >>= 1;
  }
  return c;
}

// ---- the shape ------------------------------------------------------------------------------------
// where a row of a drawing begins and ends, between the pixels: [from, to] in pixels, the stairs of its outline smoothed out
const softened = s => {
  const { w, h, on } = s, a = new Float32Array(w * h), get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : on[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = 0;
    for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) v += get(x + i, y + j) * (i ? 1 : 2) * (j ? 1 : 2);
    a[y * w + x] = get(x, y) ? Math.max(0.62, v / 16) : Math.min(0.42, v / 16);
  }
  return a;
};
const runsAt = (a, w, h, y) => {
  const j = clamp(Math.floor(y), 0, h - 1), k = clamp(j + 1, 0, h - 1), t = clamp(y - j, 0, 1), out = [];
  if (y < -0.5 || y > h - 0.5) return out;
  const v = x => (x < 0 || x >= w ? 0 : a[j * w + x] * (1 - t) + a[k * w + x] * t);
  for (let x = -1, from = null; x < w; x++) {
    const p = v(x) - 0.5, q = v(x + 1) - 0.5;
    if (p <= 0 && q > 0) from = x + 0.5 + p / (p - q);
    if (p > 0 && q <= 0 && from !== null) { const to = x + 0.5 + p / (p - q); if (to - from > 0.4) out.push([from, to]); from = null; }
  }
  return out;
};
// how far inside the body each point of a grid is (over 0: inside), a cell `step` pixels wide.
// lead: which leg is ahead in a stride (-1 the left one of the front drawing, 1 the right one, 0 neither)
export function shapeOf(front, side, { step = 1, lead = 0 } = {}) {
  const fa = softened(front), sa = softened(side), h = front.h, mid = middleOf(side);
  const over = Math.ceil(5 / step);                          // (rows kept free above the drawing)
  const nx = Math.ceil(front.w / step) + 3, ny = Math.ceil(h / step) + 3 + over, nz = Math.ceil(side.w / step) + 3, f = new Float32Array(nx * ny * nz).fill(-1.6), OUT = 1.6;
  const tall = Math.max(1, front.y1 - front.y0 - 1), rowOf = y => clamp(side.y0 + (y - front.y0) * (side.y1 - side.y0 - 1) / tall, side.y0, side.y1 - 1);
  let last = null;
  for (let j = 0; j < ny; j++) {
    const y = (j - 1 - over) * step - 0.5;                   // (in rows of the drawing: 0 is the middle of the first)
    let across = runsAt(fa, front.w, h, Math.max(y, front.y0 + 0.3));
    if (y < front.y0 + 0.3) {
      // (a head as wide at the top as here was cut off by the edge of its picture, or drawn flat: it is closed with a dome)
      across = across.map(([a, b]) => { const r = (b - a) / 2, up = (front.y0 + 0.3 - y) / Math.min(over * step - 0.5, r * 0.42), q = r > 2.5 && up < 1 ? r * Math.sqrt(1 - up * up) : 0; return [(a + b) / 2 - q, (a + b) / 2 + q]; }).filter(([a, b]) => b - a > 1);
    }
    if (!across.length) continue;
    let deep = runsAt(sa, side.w, side.h, rowOf(y));
    if (!deep.length) deep = last || [[mid - 1.5, mid + 1.5]]; else last = deep;
    if (y < front.y0 + 0.3) { const [a, b] = runsAt(fa, front.w, h, front.y0 + 0.3).reduce((m, r) => (r[1] - r[0] > m[1] - m[0] ? r : m)), t = Math.min(1, (across[0][1] - across[0][0]) / (b - a)); deep = deep.map(([p, q]) => [(p + q) / 2 - (q - p) / 2 * t, (p + q) / 2 + (q - p) / 2 * t]); }
    // two legs seen from the front and two from the side are two legs, not four
    const pairs = across.length === 2 && deep.length === 2 && lead ? [[across[0], deep[lead < 0 ? 1 : 0]], [across[1], deep[lead < 0 ? 0 : 1]]] : across.flatMap(a => deep.map(b => [a, b]));
    for (const [[x0, x1], [z0, z1]] of pairs) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = Math.max(0.9, (x1 - x0) / 2), rz = Math.max(0.9, (z1 - z0) / 2), r = Math.min(rx, rz);
      const i0 = Math.max(0, Math.floor((cx - rx - OUT) / step)), i1 = Math.min(nx - 1, Math.ceil((cx + rx + OUT) / step) + 2), k0 = Math.max(0, Math.floor((cz - rz - OUT) / step)), k1 = Math.min(nz - 1, Math.ceil((cz + rz + OUT) / step) + 2);
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) {
        const u = Math.abs((i - 1) * step - cx) / rx, v = Math.abs((k - 1) * step - cz) / rz, q = Math.pow(Math.pow(u, 2.2) + Math.pow(v, 2.2), 1 / 2.2);
        const d = clamp((1 - q) * r, -OUT, OUT * 1.6), o = (j * nx + i) * nz + k;
        if (d > f[o]) f[o] = d;
      }
    }
  }
  // the steps from row to row evened out; what is thin stays (a staff, a tail)
  const strides = [1, nz, nx * nz], keep = f.slice();
  let a = f;
  for (const s of strides) {
    const b = new Float32Array(a.length), n = a.length;
    for (let i = 0; i < n; i++) b[i] = ((i >= s ? a[i - s] : -OUT) + a[i] * 2 + (i + s < n ? a[i + s] : -OUT)) / 4;
    a = b;
  }
  for (let i = 0; i < a.length; i++) a[i] = Math.max(a[i], keep[i] - 0.4);
  onlyWhole(a, nx, ny, nz);
  // (closed all round)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) if (!i || !j || !k || i === nx - 1 || j === ny - 1 || k === nz - 1) a[(j * nx + i) * nz + k] = -OUT;
  return { nx, ny, nz, f: a, step, mid, rowOf, over };
}
// crumbs that hang in the air beside a body - where the edges of two drawings happen to cross - are no part of it
function onlyWhole(f, nx, ny, nz) {
  const part = new Int32Array(f.length), size = [0], ways = [1, -1, nz, -nz, nx * nz, -nx * nz];
  for (let i = 0; i < f.length; i++) if (f[i] > 0 && !part[i]) {
    const id = size.length, todo = [i];
    let n = 0;
    part[i] = id;
    while (todo.length) { const j = todo.pop(); n++; for (const d of ways) { const k = j + d; if (k >= 0 && k < f.length && f[k] > 0 && !part[k]) { part[k] = id; todo.push(k); } } }
    size.push(n);
  }
  const most = Math.max(...size);
  for (let i = 0; i < f.length; i++) if (part[i] && size[part[i]] < most * 0.02) f[i] = -0.6;
}
const middleOf = s => { let n = 0, sum = 0; for (let i = 0; i < s.on.length; i++) if (s.on[i]) { n++; sum += i % s.w + 0.5; } return n ? sum / n : s.w / 2; };

// the surface of a shape as a net of squares, a corner in every cell it goes through (surface nets). Corners in pixels of the
// drawings: x across, y down, z along the one that looks right
export function netOf(g) {
  const { nx, ny, nz, f, step, over } = g, at = (i, j, k) => f[(j * nx + i) * nz + k], cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], quads = [];
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) {
    let mask = 0, n = 0, x = 0, y = 0, z = 0;
    const v = [];
    for (let c = 0; c < 8; c++) { const d = at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2)); v.push(d); if (d > 0) mask |= 1 << c; }
    if (!mask || mask === 255) continue;
    for (let c = 0; c < 8; c++) for (const b of [1, 2, 4]) if (!(c & b) && (v[c] > 0) !== (v[c | b] > 0)) {
      const t = v[c] / (v[c] - v[c | b]);
      x += (c & 1) + (b === 1 ? t : 0); y += (c >> 1 & 1) + (b === 2 ? t : 0); z += (c >> 2) + (b === 4 ? t : 0); n++;
    }
    cell[(j * nx + i) * nz + k] = pos.length / 3;
    pos.push((i - 1 + x / n) * step, (j - 1 - over + y / n) * step, (k - 1 + z / n) * step);
  }
  const c = (i, j, k) => cell[(j * nx + i) * nz + k];
  for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) for (let k = 1; k < nz - 1; k++) {
    const own = at(i, j, k) > 0;
    // (an edge the surface crosses: the four cells round it are a square, turned to look outwards. y is down here)
    if (own !== at(i + 1, j, k) > 0) { const q = [c(i, j - 1, k - 1), c(i, j, k - 1), c(i, j, k), c(i, j - 1, k)]; quads.push(own ? q.reverse() : q); }
    if (own !== at(i, j + 1, k) > 0) { const q = [c(i - 1, j, k - 1), c(i - 1, j, k), c(i, j, k), c(i, j, k - 1)]; quads.push(own ? q.reverse() : q); }
    if (own !== at(i, j, k + 1) > 0) { const q = [c(i - 1, j - 1, k), c(i, j - 1, k), c(i, j, k), c(i - 1, j, k)]; quads.push(own ? q.reverse() : q); }
  }
  return { pos, quads };
}
// which way the surface looks at each corner of the net, from its squares. (x across, y down, z to the front)
function looks(pos, quads) {
  const n = new Float32Array(pos.length);
  for (const q of quads) {
    const [a, b, c, d] = q.map(v => v * 3), ux = pos[c] - pos[a], uy = pos[c + 1] - pos[a + 1], uz = pos[c + 2] - pos[a + 2], vx = pos[d] - pos[b], vy = pos[d + 1] - pos[b + 1], vz = pos[d + 2] - pos[b + 2];
    const x = -(uy * vz - uz * vy), y = -(uz * vx - ux * vz), z = -(ux * vy - uy * vx);
    for (const v of [a, b, c, d]) { n[v] += x; n[v + 1] += y; n[v + 2] += z; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

// ---- its skin -------------------------------------------------------------------------------------
// how much of what is seen there the side drawing paints (0: all from the front or the back .. 1). The front goes further
// round a head: a face is laid round it
const sideShare = (x, z, turn) => { const l = Math.hypot(x, z); return l < 1e-4 ? 0 : smooth(turn - 10, turn + 10, Math.atan2(Math.abs(x), Math.abs(z)) * DEG); };

// how far each pixel of a drawing stands out (pixels): lines and shade are pressed in, hair lies on the face
// behind: the colours of the back of the head (its hair, its hood)
export function reliefOf(s, face = null, behind = null) {
  const { w, h, on, c } = s, out = new Float32Array(w * h), end = s.y0 + (s.y1 - s.y0) * HEAD;
  for (let y = s.y0; y < s.y1; y++) for (let x = s.x0; x < s.x1; x++) {
    const i = y * w + x;
    if (!on[i]) continue;
    let sum = 0, n = 0, skin = 0;
    for (let j = -2; j < 3; j++) for (let k = -2; k < 3; k++) {
      const X = x + k, Y = y + j, o = Y * w + X;
      if (X < 0 || Y < 0 || X >= w || Y >= h || !on[o]) continue;
      sum += lum(c, o); n++;
      if (face && y < end && isOf(face, c, o)) skin++;
    }
    out[i] = clamp((lum(c, i) - sum / n) / 70, -1, 0.5) * 0.5;
    if (skin && !isOf(face, c, i) && behind?.has(box(c, i))) out[i] += 0.7 * Math.min(1, skin / 6);
  }
  return out;
}
const mixAt = (a, w, h, x, y) => {
  x = clamp(x - 0.5, 0, w - 1); y = clamp(y - 0.5, 0, h - 1);
  const i = Math.min(w - 2, Math.floor(x)), j = Math.min(h - 2, Math.floor(y)), s = x - i, t = y - j, o = j * w + i;
  return (a[o] * (1 - s) + a[o + 1] * s) * (1 - t) + (a[o + w] * (1 - s) + a[o + w + 1] * s) * t;
};

// ---- what was drawn from the front alone ----
// the same drawing without what is in its middle (a face, a lock): each row goes on as it is at its two ends. top, foot: only
// between these rows (0 .. 1)
export function plainOf(p, band = 0.2, spots = true) {
  const px = p.px.slice(), { w, h } = p;
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (p.px[(y * w + x) * 4 + 3] > SEEN) { if (a < 0) a = x; b = x; }
    if (b - a < 8) continue;
    // (inside the dark line round it)
    const n = Math.max(3, Math.round((b - a + 1) * band)), from = a + 2, to = b - 2;
    for (let x = from + n; x <= to - n; x++) {
      const left = x - from < to - x, d = left ? x - from : to - x, t = d % (n * 2 - 2), s = t < n ? t : n * 2 - 2 - t, i = (y * w + x) * 4, j = (y * w + (left ? from + s : to - s)) * 4;
      if (px[i + 3] > SEEN && p.px[j + 3] > SEEN) for (let k = 0; k < 3; k++) px[i + k] = p.px[j + k];
    }
    if (spots) continue;
    // (eyes near its edge: what is much darker than its row, inside the outline)
    const row = [];
    for (let x = from; x <= to; x++) { const i = (y * w + x) * 4; if (px[i + 3] > SEEN) row.push([px[i] + px[i + 1] + px[i + 2], px[i], px[i + 1], px[i + 2]]); }
    const mid = row.sort((c, d) => c[0] - d[0])[Math.floor(row.length * 0.6)];
    for (let x = from; mid && x <= to; x++) { const i = (y * w + x) * 4; if (px[i + 3] > SEEN && px[i] + px[i + 1] + px[i + 2] < mid[0] * 0.75) px.set(mid.slice(1), i); }
  }
  return { ...p, px };
}
// a head from behind: what is on top of it goes on down to its neck
export function hairOf(p) {
  const px = plainOf(p).px, { w, h } = p, drawn = i => p.px[i * 4 + 3] > SEEN;
  let y0 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (drawn(y * w + x)) { if (y0 < 0) y0 = y; y1 = y + 1; break; }
  const tall = y1 - y0, top = Math.round(y0 + tall * 0.09), brow = Math.max(top + 3, Math.round(y0 + tall * 0.24)), neck = Math.round(y0 + tall * 0.57), n = brow - top;
  for (let y = brow; y < neck; y++) {
    const t = (y - brow) % (n * 2 - 2), from = brow - 1 - (t < n ? t : n * 2 - 2 - t);
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (drawn(y * w + x)) { if (a < 0) a = x; b = x; }
    for (let x = a + 1; x < b; x++) {
      let u = x;
      while (!drawn(from * w + u) && u !== w >> 1) u += u < w / 2 ? 1 : -1;
      if (drawn(y * w + x) && drawn(from * w + u)) for (let k = 0; k < 3; k++) px[(y * w + x) * 4 + k] = p.px[(from * w + u) * 4 + k];
    }
  }
  return { ...p, px };
}
// four sides made up from the front and its back: the sides are as the back, narrower
export function sidesFrom(front, back, deep = 0.82) {
  const { w, h } = front, px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (back.px[(y * w + x) * 4 + 3] > SEEN) { if (a < 0) a = x; b = x + 1; }
    if (a < 0) continue;
    const mid = w / 2, half = Math.max(1, (b - a) * deep / 2);
    for (let x = Math.max(0, Math.round(mid - half)); x < Math.min(w, Math.round(mid + half)); x++) {
      const i = (y * w + x) * 4, j = (y * w + Math.min(b - 1, a + Math.floor((x + 0.5 - mid + half) / (half * 2) * (b - a)))) * 4;
      for (let k = 0; k < 4; k++) px[i + k] = back.px[j + k];
    }
  }
  return { front, back, left: { w, h, px }, right: { w, h, px } };
}

// ---- all of it ------------------------------------------------------------------------------------
// the four drawings made to agree, ready to be put on a body. eye: what was found by hand; like: { left, right }, the drawings it was
// found on
export function sidesOf(views, { eye = null, like = null } = {}) {
  const front = sheetOf(views.front), left = sheetOf(views.left), right = sheetOf(views.right), back = sheetOf(views.back);
  if ([front, left, right, back].some(s => s.x1 < 0)) return null;
  // (one longer than it is wide has its eyes at the sides of its head: a horse, a dog)
  const long = right.x1 - right.x0 > (front.x1 - front.x0) * 1.45;
  let face = null, marks = null;
  if (eye) {
    const first = sheetOf(like?.right || views.right), got = eye.none ? null : coverEye(right, eye, first);
    if (eye.left) coverEye(left, eye.left, sheetOf(like?.left || views.left)); else if (!eye.none) coverEye(left, eye, first, true);
    if (got) {
      face = got.skin; marks = eyesOn(front, back, eye, got.was);
      // (people only: a beast's flank is no cheek)
      if (right.w <= 40 && right.x1 - right.x0 < (front.x1 - front.x0) * 1.45) for (const s of [right, left]) if (underHair(s, front, face, s === right ? 1 : -1).length > 3) marks.hair = true;
    }
  } else if (!long) {
    face = faceColour(front, back);
    marks = marksOf(front, back, face);
    for (const s of [right, left]) { if (face) oneFace(s, face, s === right ? 1 : -1); else oneMask(s, marks); }
  }
  return { front, left, right, back, long, face, behind: face && headColours(back), marks };
}
// views: { front, left, right, back }, pictures of one size (left: the one looking left on the sheet).
// fine: how many times finer than the sheet the skin is (1, 2 or 4)
// -> { position, normal, uv (0 .. 1 of the skin, from its top left), index, skin: { px, w, h } } in pixels, or null
export function figureOf(views, { step = 1, lead = 0, fine = 4, eye = null, like = null } = {}) {
  const sides = sidesOf(views, { eye, like });
  if (!sides) return null;
  const { front, left, right, back, long, face, behind, marks } = sides, w = front.w, h = front.h, d = right.w;
  const g = shapeOf(front, right, { step, lead }), { pos, quads } = netOf(g);
  if (!quads.length) return null;
  const four = [front, left, right, back].map(withoutLine), relief = four.map(s => reliefOf(s, face, behind)), { mid, rowOf } = g;
  const head = front.y0 + (front.y1 - front.y0) * HEAD, round = face ? clamp((1 - marks.out / 0.6) / 0.64, 0, 0.32) : 0;
  // (laid round the head, not thrown on it: its eyes then sit a little further round, where the profile has them)
  const halfAt = [];
  for (let y = 0; y < h; y++) { let a = -1, b = -1; for (let x = 0; x < w; x++) if (front.on[y * w + x]) { if (a < 0) a = x; b = x + 1; } halfAt[y] = a < 0 ? null : [(a + b) / 2, (b - a) / 2]; }
  const wrap = (x, y) => { const k = round && round * (1 - smooth(head - 4, head, y)), at = k && halfAt[clamp(Math.floor(y), 0, h - 1)]; if (!at) return x; const u = (x - at[0]) / at[1]; return Math.abs(u) >= 1 ? x : at[0] + at[1] * u * (1 - k * (1 - u * u)); };
  // from which angle on the side is painted by its own drawing (degrees from the front): on a head right behind the front's eye,
  // for there the profile has the cheek
  let edge = marks ? marks.last : 0.7;
  for (let u = 0; round && u < 1; u += 0.02) if (u * (1 - round * (1 - u * u)) >= marks.last) { edge = u; break; }
  const turn = clamp(Math.asin(Math.min(1, edge)) * DEG + 2, marks?.hair ? 58 : 40, 64), turnAt = y => (long && !marks ? 45 : 50 + (turn - 50) * (1 - smooth(head - 3, head + 1, y)));
  // where on a drawing a point is painted: 0 front, 1 left, 2 right, 3 back
  const on = (v, x, y, z) => (v === 0 ? [x, y] : v === 3 ? [w - x, y] : [v === 2 ? z : d - z, rowOf(y - 0.5) + 0.5]);

  // the lines of the drawing are pressed into it
  let nrm = looks(pos, quads);
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2], s = sideShare(nrm[i], nrm[i + 2], turnAt(y)), a = nrm[i + 2] >= 0 ? 0 : 3, b = nrm[i] >= 0 ? 1 : 2;
    const [ax, ay] = on(a, x, y, z), [bx, by] = on(b, x, y, z), up = (mixAt(relief[a], w, h, a ? ax : wrap(ax, ay), ay) * (1 - s) + mixAt(relief[b], d, h, bx, by) * s) * (1 - Math.abs(nrm[i + 1]) * 0.7);
    for (let k = 0; k < 3; k++) pos[i + k] += nrm[i + k] * up;
  }
  // Relax the raised paint along the surface, before splitting the UV seams.
  // Keep the detail at hairlines and eyes, and round off the sheet's square steps.
  const sum = new Float32Array(pos.length), count = new Uint16Array(pos.length / 3);
  for (const q of quads) for (let k = 0; k < 4; k++) {
    const v = q[k], a = q[(k + 1) % 4] * 3;
    count[v]++;
    for (let d = 0; d < 3; d++) sum[3 * v + d] += pos[a + d];
  }
  for (let i = 0; i < pos.length; i++) {
    const n = count[Math.floor(i / 3)];
    if (n) pos[i] += (sum[i] / n - pos[i]) * .36;
  }
  const smoothNrm = nrm;
  nrm = looks(pos, quads);

  // each square is painted from the drawing it looks to most
  const uvOf = [[0, 0], [w, 0], [0, h], [Math.max(w, d), h]], W = (Math.max(w, d) + d) * fine, H = h * 2 * fine;
  uvOf[1][0] = uvOf[3][0] = Math.max(w, d);
  const position = [], normal = [], uv = [], index = [], own = new Map();
  const corner = (v, i) => {
    const key = i * 4 + v;
    let n = own.get(key);
    if (n !== undefined) return n;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], [px, py] = on(v, x, y, z), hi = v === 0 || v === 3 ? w : d;
    n = position.length / 3;
    position.push(x - w / 2, h - y, z - mid); normal.push(nrm[i * 3], -nrm[i * 3 + 1], nrm[i * 3 + 2]);
    uv.push((uvOf[v][0] + clamp(px, 0.5, hi - 0.5)) * fine / W, (uvOf[v][1] + clamp(py, 0.5, h - 0.5)) * fine / H);
    own.set(key, n);
    return n;
  };
  for (const q of quads) {
    let x = 0, y = 0, z = 0;
    for (const i of q) { x += smoothNrm[i * 3]; z += smoothNrm[i * 3 + 2]; y += pos[i * 3 + 1] / 4; }
    const v = sideShare(x, z, turnAt(y)) > 0.5 ? (x > 0 ? 1 : 2) : z >= 0 ? 0 : 3, [a, b, c, e] = q.map(i => corner(v, i));
    index.push(a, b, c, a, c, e);
  }
  return { position, normal, uv, index, skin: skinOf(four, g, { w, h, d, fine, W, H, uvOf, on, turnAt, wrap }) };
}

// the four drawings on one sheet, `fine` times finer; near its edge each runs over into the one that goes on there, so that a
// body shows no seam
function skinOf(four, g, { w, h, d, fine, W, H, uvOf, on, turnAt, wrap }) {
  const px = new Uint8ClampedArray(W * H * 4).fill(255), { nx, ny, nz, f, step, over } = g;
  const big = four.map(s => paintSkin(finer(s.c, s.w, s.h, fine), s.w, s.h, fine)), at = (i, j, k) => f[(j * nx + i) * nz + k];
  const pick = (v, x, y) => { const s = four[v], i = clamp(Math.floor((v ? x : wrap(x, y)) * fine), 0, s.w * fine - 1), j = clamp(Math.floor(y * fine), 0, h * fine - 1); return (j * s.w * fine + i) * 3; };
  for (let v = 0; v < 4; v++) {
    const flat = v === 0 || v === 3, across = flat ? w : d, nu = flat ? nx : nz, nd = flat ? nz : nx;
    // the first of the body met looking at it from that side: how far in it is, and how it looks there
    const far = new Float32Array(nu * ny).fill(-1), share = new Float32Array(nu * ny), from = v === 0 || v === 1 ? nd - 2 : 1, way = v === 0 || v === 1 ? -1 : 1;
    for (let j = 1; j < ny - 1; j++) for (let u = 1; u < nu - 1; u++) {
      const get = k => (flat ? at(u, j, k) : at(k, j, u));
      for (let k = from; k > 0 && k < nd - 1; k += way) if (get(k) > 0) {
        const a = get(k - way), b = get(k), t = a / (a - b);
        far[j * nu + u] = (k - way + way * t - 1) * step;
        const [i, z] = flat ? [u, k] : [k, u], gx = at(i - 1, j, z) - at(i + 1, j, z), gz = at(i, j, z - 1) - at(i, j, z + 1);
        share[j * nu + u] = sideShare(gx, gz, turnAt((j - 1 - over) * step));
        break;
      }
    }
    const sample = (a, u, y) => {
      const x = clamp(u / step + 1, 0, nu - 1), t = clamp(y / step + 1 + over, 0, ny - 1);
      const i = Math.min(nu - 2, Math.floor(x)), j = Math.min(ny - 2, Math.floor(t)), p = j * nu + i;
      if (a[p] < 0 || a[p + 1] < 0 || a[p + nu] < 0 || a[p + nu + 1] < 0) return a[Math.round(t) * nu + Math.round(x)];
      const l = x - i, b = t - j;
      return (1 - b) * ((1 - l) * a[p] + l * a[p + 1]) + b * ((1 - l) * a[p + nu] + l * a[p + nu + 1]);
    };
    for (let ty = 0; ty < h * fine; ty++) for (let tx = 0; tx < across * fine; tx++) {
      const x = (tx + 0.5) / fine, y = (ty + 0.5) / fine, o = ((uvOf[v][1] * fine + ty) * W + uvOf[v][0] * fine + tx) * 4, p = pick(v, x, y);
      let r = big[v][p], gg = big[v][p + 1], b = big[v][p + 2];
      // (back from the drawing to the body: its x, or its z)
      const u = v === 0 || v === 2 ? x : across - x, in_ = sample(far, u, y);
      if (in_ >= 0) {
        const s = sample(share, u, y), k = flat ? s : 1 - s;
        if (k > 0.02) {
          const bx = flat ? u : in_, bz = flat ? in_ : u, n = flat ? (bx > w / 2 ? 1 : 2) : bz >= g.mid ? 0 : 3, [ox, oy] = on(n, bx, y, bz), q = pick(n, ox, oy);
          r += (big[n][q] - r) * k; gg += (big[n][q + 1] - gg) * k; b += (big[n][q + 2] - b) * k;
        }
      }
      px[o] = r; px[o + 1] = gg; px[o + 2] = b;
    }
  }
  return { px, w: W, h: H };
}
