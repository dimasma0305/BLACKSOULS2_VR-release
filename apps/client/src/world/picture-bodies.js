// The map's upright pictures (mapmesh.js: trees, statues, lamps, posts) as bodies instead of cards that turn to the viewer.
// A picture is several tiles' quads about one middle; what they draw together swells (solidify.js swell), and every quad
// becomes small squares of that skin, front and back. A leafy tree is round as if turned on a lathe, a quarter of
// it painted by each of its four sides; a crate shows its drawing on all four; a barrel or a post is round too; a bare one's boughs are there a second time, crosswise about its one round trunk.
import { HALF } from './shape-list.js';
import { readTree } from './trees.js';
import { readProp } from './props.js';
import { cellsOf, deepest, flatAt, formOf, rimOf, swell } from './solidify.js';

const SEEN = 127;                                            // alpha over this is drawn: as the map's material cuts it (alphaTest .5)
const BUDGET = 60000;                                        // squares a map may have of them: past it they are coarser
const SIZES = [4, 8, 16];                                    // pixels a square, finest first (they divide a tile's 32)

// src: the billboards' buffer (pos: offsets from center; uv; idx), atlas: its canvas, trees: centres ("x,z") of trees,
// shapes: centre -> its shape set by hand (shape-list.js), or 'slim': it stands across a way or was drawn as a fence, out: a buffer with pos, uv, col, nrm, idx, n. T metres a tile of TS pixels.
// -> where each of src's quads starts in out, in quads (one more at the end), or null where nothing can be read
export function solidPictures(src, atlas, trees, out, { T, TS, budget = BUDGET, shapes: set = null }) {
  const quads = src.n / 4, W = atlas.width, H = atlas.height, groups = new Map();
  if (!quads) return [0];
  const tile = document.createElement('canvas');
  tile.width = tile.height = TS;
  const ctx = tile.getContext('2d', { willReadFrequently: true }), read = new Map();
  const pixelsAt = (sx, sy) => {
    const k = sx + sy * 65536;
    if (!read.has(k)) { ctx.clearRect(0, 0, TS, TS); ctx.drawImage(atlas, sx, sy, TS, TS, 0, 0, TS, TS); read.set(k, ctx.getImageData(0, 0, TS, TS).data); }
    return read.get(k);
  };
  const all = [];
  for (let q = 0; q < quads; q++) {
    const p = q * 12, c = [src.center[p], src.center[p + 1], src.center[p + 2]], key = c.join();
    const it = { q, c, x: Math.round(src.pos[p] / T * TS), y: Math.round(src.pos[p + 1] / T * TS), y0: src.pos[p + 4], sx: Math.round(src.uv[q * 8] * W), sy: Math.round((1 - src.uv[q * 8 + 1]) * H) };
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(it); all.push(it);
  }
  // each different drawing once: a wood is a few trees many times over
  const shapes = new Map();
  for (const [key, list] of groups) {
    const x0 = Math.min(...list.map(i => i.x)), y1 = Math.max(...list.map(i => i.y)), w = Math.max(...list.map(i => i.x)) + TS - x0, h = y1 - Math.min(...list.map(i => i.y)) + TS;
    const named = trees.has(`${list[0].c[0]},${list[0].c[2]}`), kin = trees.get?.(`${list[0].c[0]},${list[0].c[2]}`) || null, told = kin ? null : set?.get(`${list[0].c[0]},${list[0].c[2]}`) || null, made = told?.startsWith('model:') ? told.slice(6) : null, as = made ? null : told, slim = as === 'slim', id = `${named}/${told}/${w}/${h}/` + list.map(i => `${i.x - x0}:${y1 - i.y}:${i.sx}:${i.sy}`).join();
    if (!shapes.has(id)) {
      const px = new Uint8ClampedArray(w * h * 4);
      for (const i of list) {
        const t = pixelsAt(i.sx, i.sy), ox = i.x - x0, oy = y1 - i.y;
        for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (t[(y * TS + x) * 4 + 3] > SEEN) { const a = ((oy + y) * w + ox + x) * 4, b = (y * TS + x) * 4; for (let k = 0; k < 4; k++) px[a + k] = t[b + k]; }
      }
      const p = { px, w, h }, cells = Math.min(48, Math.max(w, h) / 2), full = fullOf(p), green = greenOf(p) > 0.45;
      // (its boughs go crosswise too, about its trunk as it bends; of a drawing all to one side of its foot they do not)
      const trunk = as ? null : named || green || branchy(p) ? trunkOf(p) : null, even = trunk ? evenOf(p, trunk.mid) : 0;
      const leafy = !as && green || named && even > 0.6 && full > 0.42, tree = even > (leafy ? 0.5 : 0.15);      // (snowed under: not green)
      // (a crooked tree's rows say nothing of its depth; a wall's piece or an arch is as thick as a board)
      const form = tree || slim ? null : formOf(cellsOf(p), as), box = form && (form.kind === 'box' || !as && full > 0.92) ? boxOf(form, TS, p) : null;
      const skin = HALF[as] ? { at: () => HALF[as], lean: PANEL.lean } : box ? { at: () => box.half, lean: PANEL.lean } : slim && full > 0.5 || full > 0.92 ? PANEL : tree && leafy ? lathe(p, trunk.mid)
        : form?.kind === 'round' ? pressed(turnedOn(Float32Array.from({ length: h }, (_, y) => form.radius[y] || 0), new Float32Array(h).fill((form.x0 + form.x1) / 2)), deepest(form) / ((form.x1 - form.x0) / 2))
          : swell(p, slim ? { cells, round: 0.8, most: 0.25 } : tree ? { cells, round: 0.75, most: 0.4 } : { cells, round: 1.15, most: 0.6 });
      // (one that can be told for a tree is grown as one - trees.js; a wood drawn in one piece is not)
      const complete = made === 'armchair' ? list.length === 2 && w === TS && h === 2 * TS : list.length === 1;
      const thing = made && out.trees && complete ? readProp(p, made, T / TS) : null;
      const grown = thing || (out.trees && kin ? readTree(p, trunk.mid, leafy, T / TS, kin) : out.trees && !as && w <= 5 * TS && h <= 9 * TS && (tree || greenOf(p) > 0.7 && w <= 2 * TS && h <= 2 * TS && full > 0.45) ? readTree(p, trunk.mid, leafy, T / TS) : null);
      shapes.set(id, { ...p, tree, leafy, trunk, grown, id, light: tree && leafy ? evenLight(p) : null, uses: 0, area: list.length, skin, box });
    }
    const shape = shapes.get(id);
    shape.uses++;
    if (shape.grown) out.trees.push({ x: list[0].c[0], y: list[0].c[1] + Math.min(...list.map(i => i.y0)) + (shape.grown.foot || 0), z: list[0].c[2], id: shape.id, look: shape.grown });
    for (const i of list) { i.shape = shape; i.ox = i.x - x0; i.oy = y1 - i.y; i.x0 = x0; }
  }
  // the finest squares the map can bear: what takes the most of them gets coarser ones first (a tree there two hundred times),
  // a barrel keeps its roundness
  const cost = s => (s.grown ? 0 : 1) * s.uses * s.area * (TS / s.size) ** 2 * (s.tree ? 3 : 2) * 0.6;
  const list = [...shapes.values()];
  for (const s of list) s.size = SIZES[0];
  for (let sum = list.reduce((n, s) => n + cost(s), 0); sum > budget;) {
    const s = list.filter(o => o.size < (o.area > 4 && !o.box ? SIZES[2] : SIZES[1])).sort((x, y) => cost(y) - cost(x))[0];
    if (!s) break;
    sum -= cost(s); s.size *= 2; sum += cost(s);
  }
  const masks = new Map();
  // the rim of each, a list for each of its tiles
  for (const s of shapes.values()) if (s.skin && !s.grown && !s.box && !(s.tree && s.leafy)) {
    s.rim = new Map();
    const { size } = s;
    rimOf(s, size > 4 || s.tree ? 2 : 1, (x0, y0, x1, y1, nx, ny, u, v) => {
      const a = flatAt(s.skin, x0, y0, size), b = flatAt(s.skin, x1, y1, size), t = Math.floor(u / TS) + Math.floor(v / TS) * 64;
      if (a + b < 0.6) return;
      if (!s.rim.has(t)) s.rim.set(t, []);
      // (its colour is a little further in: a drawing's outline is black, its side is not)
      let cu = u, cv = v;
      for (let k = 1; k <= 3; k++) {
        const a1 = u - nx * k, b1 = v + ny * k;
        if (a1 < 0 || b1 < 0 || Math.floor(a1 / TS) + Math.floor(b1 / TS) * 64 !== t || !(s.px[(Math.floor(b1) * s.w + Math.floor(a1)) * 4 + 3] > SEEN)) break;
        cu = a1; cv = b1;
      }
      s.rim.get(t).push([x0, y0, a + 0.7, x1, y1, b + 0.7, nx, ny, cu, cv]);
    });
  }
  const starts = [], unit = T / TS;
  const close = () => { out.idx.push(out.n, out.n + 1, out.n + 2, out.n, out.n + 2, out.n + 3); out.n += 4; };
  const put = (corners, uvs, normals) => {
    for (let v = 0; v < 4; v++) {
      const c = corners[v], n = normals[v];
      out.pos.push(c[0], c[1], c[2]); out.uv.push(uvs[v][0], uvs[v][1]); out.nrm.push(n[0], n[1], n[2]); out.col.push(1, 1, 1);
    }
    close();
  };
  // a box's ends and its top: its own drawing again, as much of it as the box is deep
  const sides = (i, mask, n) => {
    const { shape, c } = i, { size, box } = shape, k = box.half * 2 / box.span, left = i.x - i.ox;
    const uvOf = (x, y) => [(i.sx + x - i.ox) / W, 1 - (i.sy + y - i.oy) / H];
    for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
      if (!mask[gy * n + gx]) continue;
      const xa = i.ox + gx * size, xb = xa + size, ya = i.oy + gy * size, yb = ya + size, up = y => c[1] + i.y0 + (TS - (y - i.oy)) * unit, uvs = [uvOf(xa, ya), uvOf(xa, yb), uvOf(xb, yb), uvOf(xb, ya)];
      for (const [side, from] of [[-1, box.x0], [1, box.x1 - box.span]]) {
        if (xa < from || xb > from + box.span) continue;
        const x = c[0] + (left + (side < 0 ? box.x0 : box.x1)) * unit, za = c[2] + ((xa - from) * k - box.half) * -side * unit, zb = c[2] + ((xb - from) * k - box.half) * -side * unit;
        put([[x, up(ya), za], [x, up(yb), za], [x, up(yb), zb], [x, up(ya), zb]], uvs, Array(4).fill([side, 0, 0]));
      }
      if (ya >= box.y0 && yb <= box.y0 + box.deep) {
        const y = up(box.top), at = v => c[2] + ((v - box.y0) / box.deep * 2 - 1) * box.half * unit, xl = c[0] + (left + xa) * unit, xr = c[0] + (left + xb) * unit;
        put([[xl, y, at(ya)], [xl, y, at(yb)], [xr, y, at(yb)], [xr, y, at(ya)]], uvs, Array(4).fill([0, 1, 0]));
      }
    }
  };
  for (const i of all) {
    starts.push(out.n / 4);
    if (i.shape.grown) continue;
    const { shape, c } = i, { size } = shape, n = TS / size, mk = `${i.sx},${i.sy},${size}`;
    let mask = masks.get(mk);
    if (!mask) {
      const px = pixelsAt(i.sx, i.sy);
      mask = new Uint8Array(n * n);
      for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) if (px[(y * TS + x) * 4 + 3] > SEEN) mask[Math.floor(y / size) * n + Math.floor(x / size)] = 1;
      masks.set(mk, mask);
    }
    const at = (x, y) => (shape.skin ? shape.skin.at(i.ox + x, i.oy + y) : 0) * unit, lean = (x, y) => (shape.skin ? shape.skin.lean(i.ox + x, i.oy + y) : [0, 0, 1]);
    for (let turn = 0; turn < (shape.tree ? 2 : 1); turn++) for (const side of [1, -1]) for (let gy = 0; gy < n; gy++) for (let gx = 0; gx < n; gx++) {
      if (!mask[gy * n + gx]) continue;
      const xa = gx * size, xb = xa + size, ya = gy * size, yb = ya + size;
      if (shape.tree && shape.leafy) {                       // (its own quarter, and the leaves that stick out)
        const away = Math.abs(i.ox + xa + size / 2 - shape.skin.mid(i.oy + ya + size / 2)), r = shape.skin.radius(i.oy + ya + size / 2);
        if (away > r * Math.SQRT1_2 + size * 0.3 && away < r - size * 0.5) continue;
      } else if (turn) {                                     // (what is within the trunk is there already)
        const y = Math.min(shape.h - 1, Math.floor(i.oy + ya + size / 2)), { mid, wide } = shape.trunk;
        if (Math.abs(i.ox + xa + size / 2 - mid[y]) < wide[y] - size * 0.5) continue;
      }
      // (both sides are split along the same line, as flatAt has it)
      const px = side > 0 ? [xa, xa, xb, xb] : [xb, xa, xa, xb], py = side > 0 ? [ya, yb, yb, ya] : [yb, yb, ya, ya], light = shape.light;
      for (let v = 0; v < 4; v++) {
        const x = px[v], y = py[v], deep = at(x, y) * side, up = i.y0 + (TS - y) * unit, l = lean(x, y);
        if (turn) {
          const row = Math.min(shape.h - 1, i.oy + y), m = shape.leafy ? shape.skin.mid(i.oy + y) : shape.trunk.mid[row];
          // (a bough begins where the trunk ends, and that is less deep than it is wide)
          let away = i.ox + x - m;
          if (!shape.leafy) away -= Math.sign(away) * Math.min(Math.abs(away), Math.max(0, shape.trunk.wide[row] - shape.skin.at(m, row)));
          out.pos.push(c[0] + (i.x + m - i.ox) * unit + deep, c[1] + up, c[2] - away * unit); out.nrm.push(l[2] * side, l[1], -l[0]);
        } else { out.pos.push(c[0] + (i.x + x) * unit, c[1] + up, c[2] + deep); out.nrm.push(l[0], l[1], l[2] * side); }
        const lit = light ? light(i.ox + x, i.oy + y) : 1;
        out.uv.push((i.sx + x) / W, 1 - (i.sy + y) / H); out.col.push(lit, lit, lit);
      }
      close();
    }
    if (shape.box) sides(i, mask, n);
    for (const [x0, y0, a, x1, y1, b, nx, ny, u, v] of shape.rim?.get(i.ox / TS + i.oy / TS * 64) || []) {
      const pt = (x, y, z) => [c[0] + (i.x + x - i.ox) * unit, c[1] + i.y0 + (TS - (y - i.oy)) * unit, c[2] + z * unit], at1 = [(i.sx + u - i.ox) / W, 1 - (i.sy + v - i.oy) / H];
      put([pt(x0, y0, -a), pt(x1, y1, -b), pt(x1, y1, b), pt(x0, y0, a)], [at1, at1, at1, at1], Array(4).fill([nx, ny, 0]));
    }
  }
  starts.push(out.n / 4);
  return starts;
}
// where a tree's trunk is in each row of its drawing, and half how wide: followed up and down from where it stands clear of its
// roots, along what is drawn over (under) the row before
export function trunkOf(p) {
  const mid = new Float32Array(p.h), wide = new Float32Array(p.h), on = (x, y) => x >= 0 && x < p.w && p.px[(y * p.w + x) * 4 + 3] > SEEN;
  const start = Math.min(p.h - 1, Math.round(p.h * 0.72));
  const row = (y, m, hw) => {
    let best = null, far = Infinity, from = -1;
    for (let x = 0; x <= p.w; x++) {
      if (on(x, y)) { if (from < 0) from = x; continue; }
      if (from < 0) continue;
      const d = m === null ? -(x - from) : Math.max(0, from - m, m - x);
      if (d < far) { far = d; best = [from, x]; }
      from = -1;
    }
    if (!best) return [m, hw === null ? null : Math.max(0, hw - 1.5)];
    if (m === null) return [(best[0] + best[1]) / 2, (best[1] - best[0]) / 2];
    // (roots and boughs to one side pull it only slowly, and make it no wider)
    const to = far > p.w / 5 ? m : m + Math.max(-0.5, Math.min(0.5, ((best[0] + best[1]) / 2 - m) * 0.1)), w = Math.max(0, Math.min(to - best[0], best[1] - to));
    return [to, hw + Math.max(-1.5, Math.min(0.75, w - hw))];
  };
  const first = row(start, null, null);
  if (first[0] === null) { mid.fill(p.w / 2); return { mid, wide }; }
  for (const dir of [-1, 1]) for (let y = start, now = first; y >= 0 && y < p.h; y += dir) { now = y === start ? first : row(y, ...now); mid[y] = now[0]; wide[y] = now[1]; }
  return { mid, wide };
}
// a tree's crown and trunk as if turned on a lathe: round its trunk in every row, as far as the row is drawn to both sides
export function lathe(p, mids) {
  const on = (x, y) => x >= 0 && x < p.w && p.px[(y * p.w + x) * 4 + 3] > SEEN, raw = new Float32Array(p.h);
  for (let y = 0; y < p.h; y++) {
    let l = 0, r = 0;
    for (let x = 0; x < p.w; x++) if (on(x, y)) { l = Math.max(l, mids[y] - x); r = Math.max(r, x + 1 - mids[y]); }
    raw[y] = Math.min(l, r);
  }
  return turnedOn(raw, mids);
}
// raw: how far round it goes in each row, about mids
function turnedOn(raw, mids) {
  const p = { h: raw.length };
  const rs = raw.map((_, y) => { let n = 0, sum = 0; for (let k = -3; k <= 3; k++) { const v = raw[y + k]; if (v !== undefined) { sum += v; n++; } } return Math.min(sum / n, raw[y] + 1) * 0.93; });
  const row = y => Math.max(0, Math.min(p.h - 1, y)), between = (a, y) => { const f = row(y), i = Math.floor(f), j = Math.min(p.h - 1, i + 1); return a[i] + (a[j] - a[i]) * (f - i); };
  const radius = y => between(rs, y), mid = y => between(mids, y);
  return {
    radius, mid,
    at: (x, y) => { const d = x - mid(y), r = radius(y); return Math.sqrt(Math.max(0, r * r - d * d)); },
    lean: (x, y) => {
      const r = Math.max(1, radius(y)), d = Math.max(-1, Math.min(1, (x - mid(y)) / r)), z = Math.sqrt(1 - d * d), up = Math.max(-1, Math.min(1, (radius(y + 3) - radius(y - 3)) / 6)), l = Math.hypot(1, up);
      return [d / l, up / l, z / l];
    },
  };
}
// the light drawn into a crown - bright to one side, dark to the other - taken out again (x, y -> how much brighter): four
// quarters of it side by side would be striped, and the sun lights it here
export function evenLight(p) {
  const N = 8, sum = new Float32Array(N * N), n = new Float32Array(N * N);
  let all = 0, count = 0;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const k = (y * p.w + x) * 4;
    if (p.px[k + 3] <= SEEN) continue;
    const v = (p.px[k] * 0.3 + p.px[k + 1] * 0.59 + p.px[k + 2] * 0.11) ** 2, i = Math.floor(y / p.h * N) * N + Math.floor(x / p.w * N);
    sum[i] += v; n[i]++; all += v; count++;
  }
  const mean = all / Math.max(1, count), at = (i, j) => { const k = Math.max(0, Math.min(N - 1, j)) * N + Math.max(0, Math.min(N - 1, i)); return n[k] < 4 ? 1 : Math.max(0.6, Math.min(2.4, (mean / (sum[k] / n[k])) ** 0.7)); };
  return (x, y) => {
    const fx = x / p.w * N - 0.5, fy = y / p.h * N - 0.5, i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
}
// a box a tile deep at the most, on whole squares of the coarsest size a thing gets
const boxOf = (f, TS, p) => {
  const q = SIZES[1], x0 = Math.floor(f.x0 / q) * q, x1 = Math.ceil(f.x1 / q) * q, y1 = Math.ceil(f.y1 / q) * q, span = Math.min(x1 - x0, TS);
  // (its top is where most of it begins: a book that sticks out of a pile does not lift the lid)
  let top = f.y0;
  for (; top < f.y1 - 1; top++) { let n = 0; for (let x = f.x0; x < f.x1; x++) if (p.px[(top * p.w + x) * 4 + 3] > SEEN) n++; if (n > (f.x1 - f.x0) * 0.85) break; }
  const y0 = Math.floor(top / q) * q;
  return { x0, x1, y0, top, span, deep: Math.min(span, y1 - y0), half: Math.min((f.x1 - f.x0) / 2, TS / 2 - 1) };
};
// less deep than it is round
const pressed = (s, k) => (k >= 1 ? s : { at: (x, y) => s.at(x, y) * k, lean: s.lean });
// a drawing without an outline - a piece of bark, a pane: evenly thick
const PANEL = { at: () => 4, lean: () => [0, 0, 1] };
const fullOf = p => { let n = 0; for (let k = 3; k < p.px.length; k += 4) if (p.px[k] > SEEN) n++; return n / (p.w * p.h); };
// how much of it is alike to both sides of its trunk (0 .. 1)
export function evenOf(p, mid) {
  let both = 0, any = 0;
  const on = (x, y) => x >= 0 && x < p.w && p.px[(y * p.w + x) * 4 + 3] > SEEN;
  for (let y = 0; y < p.h; y++) for (let d = 0.5; d < p.w; d++) {
    const a = on(Math.floor(mid[y] - d), y), b = on(Math.floor(mid[y] + d), y);
    if (a || b) { any++; if (a && b) both++; }
  }
  return any ? both / any : 0;
}
// how much of a drawing is green (0 .. 1)
export function greenOf(p) {
  let n = 0, green = 0;
  for (let k = 0; k < p.px.length; k += 4) if (p.px[k + 3] > SEEN) { n++; if (p.px[k + 1] > p.px[k] * 1.05 && p.px[k + 1] > p.px[k + 2] * 1.1) green++; }
  return n ? green / n : 0;
}
// is it a bare tree by its looks: tall, brown and all branches (its outline long for what it covers)
export function branchy(p) {
  let r = 0, g = 0, b = 0, n = 0, rim = 0;
  const on = (x, y) => x >= 0 && y >= 0 && x < p.w && y < p.h && p.px[(y * p.w + x) * 4 + 3] > SEEN;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (on(x, y)) {
    const k = (y * p.w + x) * 4;
    r += p.px[k]; g += p.px[k + 1]; b += p.px[k + 2]; n++;
    if (!on(x - 1, y) || !on(x + 1, y) || !on(x, y - 1) || !on(x, y + 1)) rim++;
  }
  return n > 0 && (p.h >= 64 && r > g && g > b * 1.05 && rim / n > 0.22);
}

