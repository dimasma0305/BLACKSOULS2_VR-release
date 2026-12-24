// A body for a flat drawing. The game's art is 2D; here its own pixels say what stands behind them, so a thing can be walked
// round. Three ways, by what the art tells:
//  - a character sheet has a person from four sides: the outline from the front and the one from the side, cut through each
//    other, are the person, and each side is painted with its own drawing (fourSided + bodyMesh)
//  - a small thing drawn once is as thick, pixel by pixel, as it is far to its edge (thickOf + bodyMesh)
//  - a big painting (a battle picture, a tree) swells smoothly the same way (swell)
// Only numbers here: no three.js, no canvas. Pictures are RGBA arrays, y down; bodies stand on y 0, x across, +z to the front.
export const SEEN = 100;                                     // alpha over this is drawn (as the held weapons' voxels)
const drawnAt = (p, x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && p.px[(y * p.w + x) * 4 + 3] > SEEN;

// a picture in cells of `step` pixels: a cell is filled where a third of it is drawn
export function cellsOf(p, step = 1) {
  const w = Math.ceil(p.w / step), h = Math.ceil(p.h / step), on = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0, all = 0;
    for (let j = y * step; j < Math.min(p.h, (y + 1) * step); j++) for (let i = x * step; i < Math.min(p.w, (x + 1) * step); i++) { all++; if (drawnAt(p, i, j)) n++; }
    if (n * 3 > all || n && step === 1) on[y * w + x] = 1;
  }
  return { w, h, on };
}
const rowRuns = (c, y) => {
  const out = [];
  for (let x = 0, a = -1; x <= c.w; x++) {
    const f = x < c.w && c.on[y * c.w + x];
    if (f && a < 0) a = x;
    if (!f && a >= 0) { out.push([a, x]); a = -1; }
  }
  return out;
};
const boundsOf = c => {
  let x0 = c.w, x1 = -1, y0 = c.h, y1 = -1, sum = 0, n = 0;
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) if (c.on[y * c.w + x]) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sum += x + 0.5; n++; }
  return n ? { x0, x1: x1 + 1, y0, y1: y1 + 1, mid: sum / n, n } : null;
};

// how alike two drawings are, outline and colours (0 .. 1): four rows all alike are one drawing, not a person turning round
export function alike(a, b) {
  if (a.w !== b.w || a.h !== b.h) return 0;
  let same = 0, any = 0;
  for (let i = 0; i < a.px.length; i += 4) {
    const p = a.px[i + 3] > SEEN, q = b.px[i + 3] > SEEN;
    if (!p && !q) continue;
    any++;
    if (p && q && Math.abs(a.px[i] - b.px[i]) + Math.abs(a.px[i + 1] - b.px[i + 1]) + Math.abs(a.px[i + 2] - b.px[i + 2]) < 48) same++;
  }
  return any ? same / any : 1;
}

// how much of their colours two drawings share (0 .. 1): four sides of one body are painted from one box
export function sameColours(a, b) {
  const count = p => { const m = new Map(); let n = 0; for (let i = 0; i < p.px.length; i += 4) if (p.px[i + 3] > SEEN) { const k = (p.px[i] >> 5) << 6 | (p.px[i + 1] >> 5) << 3 | p.px[i + 2] >> 5; m.set(k, (m.get(k) || 0) + 1); n++; } return [m, n]; };
  const [m, n] = count(a), [o, q] = count(b);
  if (!n || !q) return 0;
  let s = 0;
  for (const [k, v] of m) s += Math.min(v / n, (o.get(k) || 0) / q);
  return s;
}

// what a drawing's outline says of its depth: 'box' (straight sides, as good as all of it drawn: a crate, a chest, a shelf - as
// deep as it is wide), 'round' (the same to both sides of its middle and whole across: a barrel, a pot, a post, a stump - as if
// turned on a lathe) or null (anything else). With its bounds; rows: from where to where each is drawn. c: cellsOf
// as: a shape set by hand (shape-list.js)
export function formOf(c, as = null) {
  const b = boundsOf(c);
  if (!b) return null;
  const w = b.x1 - b.x0, h = b.y1 - b.y0, near = Math.max(1, w * 0.07), nearY = Math.max(1, h * 0.07), rows = [];
  let straight = 0, level = 0, both = 0, any = 0, gaps = 0;
  for (let y = b.y0; y < b.y1; y++) {
    let l = -1, r = -1, n = 0;
    for (let x = b.x0; x < b.x1; x++) if (c.on[y * c.w + x]) { if (l < 0) l = x; r = x + 1; n++; }
    rows[y] = l < 0 ? null : [l, r];
    if (l < 0) continue;
    if (l - b.x0 <= near && b.x1 - r <= near) straight++;
    gaps += r - l - n;
    for (let x = b.x0; x < b.x1; x++) { const p = c.on[y * c.w + x], q = c.on[y * c.w + b.x0 + b.x1 - 1 - x]; if (p || q) any++; if (p && q) both++; }
  }
  for (let x = b.x0; x < b.x1; x++) {
    let t = -1, e = -1;
    for (let y = b.y0; y < b.y1; y++) if (c.on[y * c.w + x]) { if (t < 0) t = y; e = y + 1; }
    if (t >= 0 && t - b.y0 <= nearY && b.y1 - e <= nearY) level++;
  }
  const full = b.n / (w * h), kind = as === 'box' || as === 'round' ? as : as ? null : w < 4 || h < 4 ? null : full > 0.9 && straight / h > 0.85 && level / w > 0.85 ? 'box'
    : both / any > 0.82 && gaps / b.n < 0.1 && full > 0.5 ? 'round' : null;
  return { ...b, kind, rows, radius: kind === 'round' ? radiiOf(b, rows) : null };
}
// how far round a round thing goes in each row. Its foot and its lid are drawn as curves, for they are seen from above: the
// rows there are as round as the ones they curve from, not a point
const radiiOf = (b, rows) => {
  const mid = (b.x0 + b.x1) / 2, r = new Float32Array(rows.length), most = (b.x1 - b.x0) / 2, end = Math.min(Math.round((b.x1 - b.x0) * 0.2), Math.floor((b.y1 - b.y0) / 4));
  for (let y = b.y0; y < b.y1; y++) r[y] = rows[y] ? Math.max(mid - rows[y][0], rows[y][1] - mid) : r[y - 1] || 0;
  for (const [from, dir] of [[b.y0, 1], [b.y1 - 1, -1]]) {
    if (r[from + dir] < most * 0.3) continue;                // (a peak, a finial)
    for (let i = end - 1; i >= 0; i--) r[from + dir * i] = Math.max(r[from + dir * i], r[from + dir * (i + 1)]);
  }
  return r;
};
// the most a round thing is deep each way, in cells: as much as it is wide - but a wide and low one is no wheel lying there
export const deepest = f => { const w = f.x1 - f.x0, h = f.y1 - f.y0; return w > h * 1.4 ? Math.max(h * 0.6, w * 0.3) : w / 2; };

// ---- a person from four sides ---------------------------------------------------------------------
// views: { front, left, right, back } of the same size - left: the one facing left on the sheet. lead: which leg is ahead in
// a stride (-1 the left one of the front drawing, 1 the right one, 0 neither). -> a grid to be meshed, or null
// square: with its corners, as a crate has them
export function fourSided({ front, left, right, back }, { step = 1, lead = 0, square = false } = {}) {
  const f = cellsOf(front, step), s = cellsOf(right, step), fb = boundsOf(f), sb = boundsOf(s);
  if (!fb || !sb) return null;
  const { w, h } = f, d = s.w, fill = new Uint8Array(w * h * d);
  // (the side drawing may sit a pixel or two higher: its rows are matched from head to foot. Its middle is the body's)
  const rowOf = y => Math.max(sb.y0, Math.min(sb.y1 - 1, Math.round(sb.y0 + (y - fb.y0) * (sb.y1 - sb.y0 - 1) / Math.max(1, fb.y1 - fb.y0 - 1))));
  const rows = new Int16Array(h).fill(-1);
  let last = [[Math.floor(sb.mid) - 1, Math.floor(sb.mid) + 1]];
  for (let y = fb.y0; y < fb.y1; y++) {
    const across = rowRuns(f, y), sy = rowOf(y);
    let deep = rowRuns(s, sy);
    rows[y] = sy;
    if (!across.length) continue;
    if (!deep.length) deep = last; else last = deep;
    // two legs seen from the front and two from the side are two legs, not four
    const pairs = across.length === 2 && deep.length === 2 && lead
      ? [[across[0], deep[lead < 0 ? 1 : 0]], [across[1], deep[lead < 0 ? 0 : 1]]]
      : across.flatMap(a => deep.map(b => [a, b]));
    for (const [[x0, x1], [z0, z1]] of pairs) {
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2, rz = (z1 - z0) / 2;
      for (let x = x0; x < x1; x++) for (let z = z0; z < z1; z++) {
        // (round, but not quite: a pixel person keeps some corners)
        const u = Math.abs(x + 0.5 - cx) / rx, v = Math.abs(z + 0.5 - cz) / rz;
        // (1: painted from the front or the back, 2: from its side - by which way out of the body is nearer. A cell has one of
        // them on all its faces, or the two drawings would show in stripes from a corner)
        if (square || rx < 2 || rz < 2 || (u * u * u + v * v * v) <= 1) fill[(y * w + x) * d + z] = u > v ? 2 : 1;
      }
      // (the outline as drawn is kept, from the front and from the side)
      for (let x = x0; x < x1; x++) fill[(y * w + x) * d + Math.min(z1 - 1, Math.floor(cz))] ||= 1;
      for (let z = z0; z < z1; z++) fill[(y * w + Math.min(x1 - 1, Math.floor(cx))) * d + z] ||= 2;
    }
  }
  return { w, h, d, fill, step, mid: sb.mid, rows, views: { front, left, right, back } };
}

// ---- a thing drawn once -----------------------------------------------------------------------------
// how far each cell is to the drawing's edge, in cells (1 at the edge; 0: not drawn)
export function edgeOf(c) {
  const { w, h, on } = c, at = new Float32Array(w * h), D = Math.SQRT2;
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : at[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) at[y * w + x] = on[y * w + x] ? Math.min(get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + D, get(x + 1, y - 1) + D) : 0;
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) if (on[y * w + x]) at[y * w + x] = Math.min(at[y * w + x], get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + D, get(x - 1, y + 1) + D);
  return at;
}
// how thick the drawing is, cell by cell: half of it, in cells. most: never more than that; share: of its width
// form: as its outline says (formOf); else pixel by pixel
export function thickOf(c, { share = 0.4, most = 16, least = 1, form = true, as = null } = {}) {
  const b = form ? formOf(c, as) : boundsOf(c), out = edgeOf(c);
  if (!b) return out;
  if (b.kind === 'box') return out.map(v => (v ? Math.max(least, Math.min(most, (b.x1 - b.x0) / 2)) : 0));
  if (b.kind === 'round') {
    const flat = Math.min(1, deepest(b) / ((b.x1 - b.x0) / 2)), mid = (b.x0 + b.x1) / 2;
    for (let i = 0; i < out.length; i++) if (out[i]) {
      const a = (i % c.w) + 0.5 - mid, R = b.radius[Math.floor(i / c.w)];
      out[i] = Math.max(least, Math.sqrt(Math.max(0, R * R - a * a)) * flat);
    }
    return out;
  }
  const cap = Math.max(least, Math.min(most, Math.min(b.x1 - b.x0, (b.y1 - b.y0) * 1.5) * share));
  for (let i = 0; i < out.length; i++) if (out[i]) {
    // (a quarter round at the rim, then flat: a box stays a box, a ball is a ball)
    const t = Math.min(1, out[i] / cap);
    out[i] = Math.max(least, cap * Math.sqrt(t * (2 - t)));
  }
  return out;
}
// the grid of a drawing with a thickness (half, in cells)
// (flat: it lies on something - its back is flat, all of it on the front)
export function oneSided(p, half, { step = 1, flat = false } = {}) {
  const c = cellsOf(p, step), { w, h } = c;
  let deep = 0;
  for (let i = 0; i < half.length; i++) if (c.on[i]) deep = Math.max(deep, half[i]);
  const r = Math.max(1, Math.ceil(deep)), d = flat ? r : r * 2, mid = flat ? 0 : r, fill = new Uint8Array(w * h * d);
  let any = false;
  for (let i = 0; i < c.on.length; i++) if (c.on[i]) { any = true; const n = Math.max(1, Math.round(half[i])); fill.fill(1, i * d + (flat ? 0 : mid - n), i * d + mid + n); }
  return any ? { w, h, d, fill, step, mid, rows: null, views: { front: p } } : null;
}

// ---- the grid's faces -------------------------------------------------------------------------------
// paint: which pixel of which view a face shows. The faces of a row that go on into each other, picture and all, are one.
// -> { position, uv (pixels of the view), view (0 front, 1 left, 2 right, 3 back), normal, index } in pixels
const VIEWS = ['front', 'left', 'right', 'back'];
export function bodyMesh(g) {
  const { w, h, d, fill, step, mid, rows, views } = g, sideOn = !!views.right;
  const pos = [], uv = [], view = [], nrm = [], idx = [];
  const at = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < w && y < h && z < d && fill[(y * w + x) * d + z];
  const H = views.front.h, W = views.front.w;
  let n = 0;
  // the cell of a view a face shows, or the nearest drawn one of its row (the outlines of two sides never match to the pixel)
  const nearest = new Map();
  const cellIn = (v, u, y) => {
    const p = views[VIEWS[v]], k = v * 1e6 + y * 1000 + u;
    let r = nearest.get(k);
    if (r !== undefined) return r;
    r = null;
    const mx = c => Math.min(p.w - 1, c * step + (step >> 1)), my = Math.min(p.h - 1, y * step + (step >> 1));
    for (let i = 0; i < p.w / step && r === null; i++) for (const c of i ? [u - i, u + i] : [u]) if (c >= 0 && c * step < p.w && drawnAt(p, mx(c), my)) { r = c; break; }
    nearest.set(k, r);
    return r;
  };
  const rect = (v, u, y) => {
    const c = cellIn(v, u, y);
    return c === null ? null : [v, c, y];
  };
  const front = (x, y) => rect(0, x, y), back = (x, y) => rect(3, w - 1 - x, y) || front(x, y);
  // from the east one sees the side that looks left on the sheet, from the west the one that looks right
  const east = (x, y, z) => (rows[y] >= 0 && rect(1, d - 1 - z, rows[y])) || front(x, y), west = (x, y, z) => (rows[y] >= 0 && rect(2, z, rows[y])) || front(x, y);
  const paint = (k, x, y, z) => {
    if (!sideOn) return front(x, y);
    const own = at(x, y, z);
    if (k < 2 ? own === 1 : own === 1 || k > 3) return (k === 0 || k !== 1 && z + 0.5 >= mid) ? front(x, y) : back(x, y);
    return (k === 2 || k !== 3 && x + 0.5 >= w / 2) ? east(x, y, z) : west(x, y, z);
  };
  const X = x => x * step - W / 2, Y = y => H - y * step, Z = z => (z - mid) * step;
  // which way out of the body a corner looks: away from what is filled round it. Light then runs over it as over something
  // round, not in a stripe for every step of its outline
  const corners = new Map();
  const outOf = p => {
    const x = Math.round((p[0] + W / 2) / step), y = Math.round((H - p[1]) / step), z = Math.round(p[2] / step + mid), key = (y * 512 + x) * 512 + z;
    let o = corners.get(key);
    if (o) return o;
    let a = 0, b = 0, c = 0;
    for (let j = -2; j < 2; j++) for (let i = -2; i < 2; i++) for (let k = -2; k < 2; k++) if (at(x + i, y + j, z + k)) { a -= i + 0.5; b += j + 0.5; c -= k + 0.5; }
    const l = Math.hypot(a, b, c) || 1;
    corners.set(key, o = [a / l, b / l, c / l]);
    return o;
  };
  const quad = (a, b, c, e, norm, v, u0, v0, u1, v1) => {
    for (const p of [a, b, c, e]) {
      const o = outOf(p), x = norm[0] * 0.3 + o[0], y = norm[1] * 0.3 + o[1], z = norm[2] * 0.3 + o[2], l = Math.hypot(x, y, z) || 1;
      pos.push(p[0], p[1], p[2]); nrm.push(x / l, y / l, z / l); view.push(v);
    }
    uv.push(u0, v0, u0, v1, u1, v1, u1, v0);                                                                  // TL, BL, BR, TR
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    n += 4;
  };
  // the way a run goes and what it looks like there
  const faces = [
    { dir: [0, 0, 1], run: 'x', flip: false, put: (x0, x1, y, z) => [[X(x0), Y(y), Z(z + 1)], [X(x0), Y(y + 1), Z(z + 1)], [X(x1), Y(y + 1), Z(z + 1)], [X(x1), Y(y), Z(z + 1)]] },
    { dir: [0, 0, -1], run: 'x', flip: true, put: (x0, x1, y, z) => [[X(x1), Y(y), Z(z)], [X(x1), Y(y + 1), Z(z)], [X(x0), Y(y + 1), Z(z)], [X(x0), Y(y), Z(z)]] },
    { dir: [1, 0, 0], run: 'z', flip: true, put: (z0, z1, y, x) => [[X(x + 1), Y(y), Z(z1)], [X(x + 1), Y(y + 1), Z(z1)], [X(x + 1), Y(y + 1), Z(z0)], [X(x + 1), Y(y), Z(z0)]] },
    { dir: [-1, 0, 0], run: 'z', flip: false, put: (z0, z1, y, x) => [[X(x), Y(y), Z(z0)], [X(x), Y(y + 1), Z(z0)], [X(x), Y(y + 1), Z(z1)], [X(x), Y(y), Z(z1)]] },
    { dir: [0, 1, 0], run: 'z', flip: false, put: (z0, z1, y, x) => [[X(x), Y(y), Z(z0)], [X(x), Y(y), Z(z1)], [X(x + 1), Y(y), Z(z1)], [X(x + 1), Y(y), Z(z0)]] },
    { dir: [0, -1, 0], run: 'z', flip: false, put: (z0, z1, y, x) => [[X(x), Y(y + 1), Z(z1)], [X(x), Y(y + 1), Z(z0)], [X(x + 1), Y(y + 1), Z(z0)], [X(x + 1), Y(y + 1), Z(z1)]] },
  ];
  faces.forEach((f, k) => {
    const along = f.run === 'x', len = along ? w : d, lanes = along ? d : w, [dx, dy, dz] = f.dir;
    for (let y = 0; y < h; y++) for (let l = 0; l < lanes; l++) {
      let from = -1, first = null, prev = null, grow = null;
      const end = to => {
        if (from < 0) return;
        // (left to right as it is seen: the picture runs the way the run does, against it, or stays on one pixel)
        const flip = f.flip, a = flip ? prev : first, b = flip ? first : prev;
        let u0 = a[1] * step, u1 = (b[1] + 1) * step;
        if (b[1] < a[1]) { u0 = (a[1] + 1) * step; u1 = b[1] * step; }
        else if (k === 1 && !sideOn && a[1] === b[1]) [u0, u1] = [u1, u0];
        quad(...f.put(from, to, y, l), f.dir, first[0], u0, first[2] * step, u1, (first[2] + 1) * step);
        from = -1; grow = null;
      };
      for (let i = 0; i < len; i++) {
        const x = along ? i : l, z = along ? l : i;
        const p = at(x, y, z) && !at(x + dx, y - dy, z + dz) ? paint(k, x, y, z) : null;
        if (!p) { end(i); continue; }
        if (from >= 0) {
          const step1 = p[1] - prev[1];
          if (p[0] !== prev[0] || p[2] !== prev[2] || Math.abs(step1) > 1 || grow !== null && step1 !== grow) end(i); else grow = step1;
        }
        if (from < 0) { from = i; first = p; }
        prev = p;
      }
      end(len);
    }
  });
  if (!n) return null;
  return { position: pos, uv, view, normal: nrm, index: idx };
}

// ---- a big painting ---------------------------------------------------------------------------------
// a skin over it, tight at its outline: half its thickness at every point (pixels). The square of it solves u'' = -2 with 0
// at the edge, so a limb is round, a wing thin and a trunk thick. most: of the picture's smaller side; round: how full
export function swell(p, { cells = 72, round = 0.8, most = 0.26 } = {}) {
  const step = Math.max(1, Math.max(p.w, p.h) / cells), w = Math.max(1, Math.ceil(p.w / step)), h = Math.max(1, Math.ceil(p.h / step));
  const on = new Uint8Array((w + 2) * (h + 2)), W = w + 2;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (const [a, b] of [[0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75], [0.5, 0.5]]) if (drawnAt(p, Math.floor((x + a) * step), Math.floor((y + b) * step))) n++;
    if (n >= 3) { on[(y + 1) * W + x + 1] = 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  }
  if (x1 < 0) return null;
  const u = new Float32Array(on.length), over = 1.86;
  for (let k = 0; k < 90; k++) {
    let moved = 0;
    for (let y = 1; y <= h; y++) for (let x = 1, i = y * W + 1; x <= w; x++, i++) if (on[i]) {
      const d = ((u[i - 1] + u[i + 1] + u[i - W] + u[i + W] + 2) / 4 - u[i]) * over;
      u[i] += d; if (d > moved || -d > moved) moved = Math.abs(d);
    }
    if (moved < 0.01) break;
  }
  const cap = Math.max(1, Math.min(x1 - x0 + 1, y1 - y0 + 1) * most), deep = new Float32Array(on.length);
  let high = 0;
  for (let i = 0; i < u.length; i++) if (on[i]) { const t = Math.sqrt(Math.max(0, u[i])) * round; deep[i] = cap * Math.tanh(t / cap); high = Math.max(high, deep[i]); }
  // (x, y in pixels) half the thickness there, in pixels
  const at = (x, y) => {
    const fx = Math.max(0, Math.min(w, x / step)) + 0.5, fy = Math.max(0, Math.min(h, y / step)) + 0.5, i = Math.min(w, Math.floor(fx)), j = Math.min(h, Math.floor(fy)), a = fx - i, b = fy - j, k = j * W + i;
    return ((deep[k] * (1 - a) + deep[k + 1] * a) * (1 - b) + (deep[k + W] * (1 - a) + deep[k + W + 1] * a) * b) * step;
  };
  // which way its front looks there (the slope softened: the rim is lit, not black)
  const lean = (x, y) => {
    const e = step, gx = (at(x + e, y) - at(x - e, y)) / (2 * e) * 0.7, gy = (at(x, y + e) - at(x, y - e)) / (2 * e) * 0.7, l = Math.hypot(gx, gy, 1);
    return [-gx / l, gy / l, 1 / l];
  };
  return { at, lean, step, deep: high * step };
}
// the rim of a painting: what closes the gap between the skin in front and the one behind where the drawing ends, seen from
// its side. size: pixels a step. put(x0, y0, x1, y1, nx, ny, u, v): an edge with the drawing on the side away from (nx, ny)
export function rimOf(p, size, put) {
  const w = Math.ceil(p.w / size), h = Math.ceil(p.h / size), half = size >> 1, on = (x, y) => x >= 0 && y >= 0 && x * size + half < p.w && y * size + half < p.h && drawnAt(p, x * size + half, y * size + half);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
    const x0 = x * size, y0 = y * size, x1 = x0 + size, y1 = y0 + size, u = x0 + half + 0.5, v = y0 + half + 0.5;
    if (!on(x - 1, y)) put(x0, y0, x0, y1, -1, 0, u, v);
    if (!on(x + 1, y)) put(x1, y1, x1, y0, 1, 0, u, v);
    if (!on(x, y - 1)) put(x1, y0, x0, y0, 0, 1, u, v);
    if (!on(x, y + 1)) put(x0, y1, x1, y1, 0, -1, u, v);
  }
}
// the skin of a painting as one mesh, front and back, in `cell` pixels a square: uv in pixels of the picture
export function skinMesh(p, s, cell, rim = 0) {
  const nx = Math.ceil(p.w / cell), ny = Math.ceil(p.h / cell), pos = [], uv = [], nrm = [], idx = [];
  const used = new Uint8Array(nx * ny);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[(y * p.w + x) * 4 + 3] > 20) used[Math.floor(y / cell) * nx + Math.floor(x / cell)] = 1;
  for (const side of [1, -1]) {
    const seen = new Map();
    const corner = (i, j) => {
      const k = j * (nx + 1) + i;
      let n = seen.get(k);
      if (n !== undefined) return n;
      const x = Math.min(p.w, i * cell), y = Math.min(p.h, j * cell), d = s.at(x, y), l = s.lean(x, y);
      n = pos.length / 3;
      pos.push(x - p.w / 2, p.h - y, d * side); uv.push(x, y); nrm.push(l[0], l[1], l[2] * side);
      seen.set(k, n);
      return n;
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (used[j * nx + i]) {
      const a = corner(i, j), b = corner(i, j + 1), c = corner(i + 1, j + 1), e = corner(i + 1, j);
      if (side > 0) idx.push(a, b, c, a, c, e); else idx.push(a, c, b, a, e, c);
    }
  }
  if (rim) rimOf(p, rim, (x0, y0, x1, y1, nx, ny, u, v) => {
    const a = flatAt(s, x0, y0, cell), b = flatAt(s, x1, y1, cell), n = pos.length / 3;
    if (a + b < 0.6) return;
    for (const [x, y, z] of [[x0, y0, -a - 0.7], [x0, y0, a + 0.7], [x1, y1, b + 0.7], [x1, y1, -b - 0.7]]) { pos.push(x - p.w / 2, p.h - y, z); uv.push(u, v); nrm.push(nx, ny, 0); }
    idx.push(n, n + 2, n + 1, n, n + 3, n + 2);
  });
  return idx.length ? { position: pos, uv, normal: nrm, index: idx } : null;
}
// how thick the skin is where its squares (cell pixels wide) run straight from corner to corner
export function flatAt(s, x, y, cell) {
  const i = Math.floor(x / cell), j = Math.floor(y / cell), a = x / cell - i, b = y / cell - j, at = (m, n) => s.at((i + m) * cell, (j + n) * cell);
  // (each square is two triangles, split from its top left to its bottom right)
  if (a > b) return at(0, 0) + (at(1, 0) - at(0, 0)) * a + (at(1, 1) - at(1, 0)) * b;
  return at(0, 0) + (at(0, 1) - at(0, 0)) * b + (at(1, 1) - at(0, 1)) * a;
}
