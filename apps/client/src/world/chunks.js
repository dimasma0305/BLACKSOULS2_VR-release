// Real fragments (combat/breakables.js, combat/breach.js): a thing breaks into parts of its own body, and the ground comes up
// in plates that fitted together, its own drawing on top and earth beneath. Each is one body that flies, tumbles, knocks,
// comes to lie on a side and goes to pieces if it is struck again. Everything is made of what was there; no pictures of ours.
import * as THREE from 'three';
import { whole } from '../core/bit-by-bit.js';
import { smooth } from './normals.js';
import { worldFx } from './worldfx.js';
import { TS } from './tiles.js';
import { POND } from './debris.js';
import { hullOf } from './physics.js';
import { along, underOf } from './craters.js';
import { STEP } from './land.js';

const T = 1.5, GRAVITY = 14, TAU = Math.PI * 2;
const v1 = new THREE.Vector3(), q1 = new THREE.Quaternion(), ax = new THREE.Vector3(), up = new THREE.Vector3();
const R = () => Math.random() - 0.5;

// ---- a body in parts -------------------------------------------------------------------------------------
// Its surface shared out among n places in it, each share given a thickness, dark within and torn at the edge.
// flat: parts keep to one side of it each, as boards do. -> [{ geometry (about its own middle), centre, half: [x, y, z] }]. rand: 0-1
export function fracture(source, n, how) { return whole(fracturing(source, n, how)); }
// the same a little at a time: a large model takes several frames' worth
export function* fracturing(source, n, { thick = 0.05, flat = false, rand = Math.random } = {}) {
  const src = source.index ? source.toNonIndexed() : source, P = src.getAttribute('position'), N = src.getAttribute('normal'), C = src.getAttribute('color'), U = src.getAttribute('uv'), tris = P.count / 3;
  if (!tris) return [];
  const mid = new Float32Array(tris * 3);
  for (let t = 0; t < tris; t++) for (let a = 0; a < 3; a++) mid[t * 3 + a] = (P.array[t * 9 + a] + P.array[t * 9 + 3 + a] + P.array[t * 9 + 6 + a]) / 3;
  // (which way each bit faces counts as distance too, where boards are wanted)
  if (flat) source.boundingSphere || source.computeBoundingSphere();
  const aside = flat ? source.boundingSphere.radius * 0.75 : 0, face = new Float32Array(tris * 3);
  if (flat) for (let t = 0; t < tris; t++) for (let a = 0; a < 3; a++) face[t * 3 + a] = N.array[t * 9 + a] * aside;
  // (places far from one another, so that no part is a sliver; each bit goes with the nearest)
  const far = new Float32Array(tris).fill(1e9), whose = new Int32Array(tris);
  let seeds = 0;
  yield;
  for (let t = Math.floor(rand() * tris); seeds < Math.min(n, tris); seeds++) {
    if (seeds % 4 === 3) yield;
    const x = mid[t * 3], y = mid[t * 3 + 1], z = mid[t * 3 + 2], u = face[t * 3], v = face[t * 3 + 1], w = face[t * 3 + 2];
    let most = -1;
    for (let i = 0, j = 0; i < tris; i++, j += 3) {
      const d = (mid[j] - x) ** 2 + (mid[j + 1] - y) ** 2 + (mid[j + 2] - z) ** 2 + (flat ? (face[j] - u) ** 2 + (face[j + 1] - v) ** 2 + (face[j + 2] - w) ** 2 : 0);
      if (d < far[i]) { far[i] = d; whose[i] = seeds; }
      const r = far[i] * (0.6 + 0.4 * rand());
      if (r > most) { most = r; t = i; }
    }
    if (most < 1e-6) { seeds++; break; }
  }
  // the edges where two parts met, or where it was open: there they are closed
  const pa = P.array, na = N.array, ca = C?.array, cn = C?.itemSize || 3, ids = new Map(), id = new Int32Array(P.count), pairs = new Map(), other = new Int32Array(P.count).fill(-1);
  // (small whole numbers as names: many times faster to look up)
  source.boundingBox || source.computeBoundingBox();
  const lo = source.boundingBox.min, hi = source.boundingBox.max, fine = 1000 / (Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) || 1);
  for (let i = 0, j = 0; i < P.count; i++, j += 3) {
    if (i % 6000 === 0) yield;
    const k = Math.round((pa[j] - lo.x) * fine) << 20 | Math.round((pa[j + 1] - lo.y) * fine) << 10 | Math.round((pa[j + 2] - lo.z) * fine), had = ids.get(k);
    if (had === undefined) { id[i] = ids.size; ids.set(k, id[i]); } else id[i] = had;
  }
  for (let i = 0, many = ids.size; i < P.count; i++) {
    if (i % 6000 === 0) yield;
    const x = id[i], y = id[i % 3 === 2 ? i - 2 : i + 1], k = x < y ? x * many + y : y * many + x, had = pairs.get(k);
    if (had === undefined) pairs.set(k, i); else { other[i] = had; other[had] = i; pairs.delete(k); }
  }
  // what hangs together, going only from bits to those that are `like` them: [[which, how many bits]], and of whom each bit is
  const joined = like => {
    const own = new Int32Array(tris).fill(-1), found = [], stack = [];
    for (let s = 0; s < tris; s++) {
      if (own[s] >= 0) continue;
      let many = 0;
      own[s] = found.length; stack.push(s);
      while (stack.length) {
        const t = stack.pop();
        many++;
        for (let i = t * 3; i < t * 3 + 3; i++) { const o = other[i] < 0 ? -1 : Math.floor(other[i] / 3); if (o >= 0 && own[o] < 0 && like(o, t)) { own[o] = own[s]; stack.push(o); } }
      }
      found.push([own[s], many]);
    }
    return { own, found };
  };
  // (a thing made of boards comes apart into its boards; only what is one large body is cut)
  yield;
  const made = joined(() => true);
  yield;
  if (made.found.length > 3) for (let t = 0; t < tris; t++) if (made.found[made.own[t]][1] < Math.max(80, tris * 0.2)) whose[t] = seeds + made.own[t];
  const { own, found } = joined((o, t) => whose[o] === whose[t]);
  const kept = new Map(found.sort((a, b) => b[1] - a[1]).slice(0, Math.max(34, Math.ceil(n * 1.5))).filter(([, many], i) => !i || many * 90 > tris).map(([k], i) => [k, i]));
  for (let t = 0; t < tris; t++) whose[t] = kept.get(own[t]) ?? -1;
  const shares = Array.from({ length: kept.size }, () => []), rims = shares.map(() => 0);
  for (let t = 0; t < tris; t++) if (whose[t] >= 0) { shares[whose[t]].push(t); for (let i = t * 3; i < t * 3 + 3; i++) if (other[i] < 0 || whose[Math.floor(other[i] / 3)] !== whose[t]) rims[whose[t]]++; }
  const out = [], n3 = [0, 0, 0];
  for (let who = 0; who < shares.length; who++) {
    const list = shares[who];
    if (!list.length) continue;
    if (who % 4 === 0) yield;
    const whole = !rims[who], size = whole ? list.length * 3 : (list.length + rims[who]) * 6, pos = new Float32Array(size * 3), nor = new Float32Array(size * 3), col = new Float32Array(size * 3), uv = new Float32Array(size * 2);
    let w = 0;
    // corner i of it, `deep` within, as dark as k, facing `way` (its own: 1, turned: -1, 0: as n3 says)
    const vert = (i, deep, k, way) => {
      const j = i * 3, o = w * 3;
      for (let a = 0; a < 3; a++) { pos[o + a] = pa[j + a] - na[j + a] * deep; nor[o + a] = way ? na[j + a] * way : n3[a]; col[o + a] = ca ? ca[i * cn + a] * k : k; }
      if (U) { uv[w * 2] = U.getX(i); uv[w * 2 + 1] = U.getY(i); }
      w++;
    };
    for (const t of list) {
      const i = t * 3;
      vert(i, 0, 1, 1); vert(i + 1, 0, 1, 1); vert(i + 2, 0, 1, 1);
      if (whole) continue;
      vert(i + 2, thick, 0.42, -1); vert(i + 1, thick, 0.42, -1); vert(i, thick, 0.42, -1);
      for (let a = i; a < i + 3; a++) {
        if (other[a] >= 0 && whose[Math.floor(other[a] / 3)] === who) continue;
        const b = a === i + 2 ? i : a + 1, A = a * 3, B = b * 3, ex = pa[B] - pa[A], ey = pa[B + 1] - pa[A + 1], ez = pa[B + 2] - pa[A + 2];
        n3[0] = ey * na[A + 2] - ez * na[A + 1]; n3[1] = ez * na[A] - ex * na[A + 2]; n3[2] = ex * na[A + 1] - ey * na[A];
        const l = Math.hypot(...n3) || 1; n3[0] /= l; n3[1] /= l; n3[2] /= l;
        vert(a, 0, 0.6, 0); vert(a, thick, 0.45, 0); vert(b, 0, 0.6, 0); vert(b, 0, 0.6, 0); vert(a, thick, 0.45, 0); vert(b, thick, 0.45, 0);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.push(centred(g));
  }
  return out;
}
export function centred(g) {
  g.computeBoundingBox();
  const centre = g.boundingBox.getCenter(new THREE.Vector3()), size = g.boundingBox.getSize(new THREE.Vector3()), at = g.getAttribute('position'), P = at.array;
  let far = 0;
  for (let i = 0; i < P.length; i += 3) { const x = P[i] -= centre.x, y = P[i + 1] -= centre.y, z = P[i + 2] -= centre.z; far = Math.max(far, x * x + y * y + z * z); }
  at.needsUpdate = true; if (!g.getAttribute('normal')) smooth(g);
  g.boundingBox.min.sub(centre); g.boundingBox.max.sub(centre); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.sqrt(far));
  return { geometry: g, centre, half: [size.x / 2, size.y / 2, size.z / 2] };
}

// ---- the ground in plates --------------------------------------------------------------------------------
// The ground from r0 to r1 m round (x, z), cut into plates that fit one another. picture: { u(x), v(z), blank: [u, v] } where a
// place is in the drawing of the ground (blank: a white spot of it); ok(x, z); tone(x, z) [r, g, b] 0-255. lies(x, z): how high the
// ground is there by now: where it was dug before there is no turf left on them.
export function plates(x, z, r0, r1, picture, ok, tone, { seed = 1, most = 26, lies = null } = {}) {
  const hash = (i, j, k) => { const n = Math.sin(i * 127.1 + j * 311.7 + k * 74.7 + seed * 13.13) * 43758.5453; return n - Math.floor(n); };
  // (however great the blow, no plate is larger than a cart: of the many of a great one some are made, spread over it)
  const wide = Math.min(1.7, Math.max(0.55, r1 / 3.4)), rings = Math.max(1, Math.round((r1 - r0) / wide)), out = [], step = (r1 - r0) / rings, c = new THREE.Color();
  // (the corners of a ring's plates are its neighbours' too: jogged by their own place, not by whose they are)
  const point = (ring, a) => { const k = Math.round(a / TAU * 720) % 720, r = Math.max(0, r0 + ring * step + (ring && ring < rings ? (hash(k, ring, 1) - 0.5) * step * 0.6 : (hash(k, ring, 1) - 0.5) * 0.25)), t = a + (hash(k, ring, 2) - 0.5) * Math.min(0.22, 0.5 * wide / Math.max(0.1, r)); return [x + Math.cos(t) * r, z + Math.sin(t) * r]; };
  const count = ring => Math.max(3, Math.round(TAU * (r0 + (ring + 0.5) * step) / (wide * 1.25))), all = Array.from({ length: rings }, (_, i) => count(i)).reduce((a, b) => a + b, 0), share = 1.35 * most / all;
  for (let ring = 0; ring < rings; ring++) {
    const mid = r0 + (ring + 0.5) * step, n = Math.max(3, Math.round(TAU * mid / (wide * 1.25))), turn = hash(ring, 0, 3) * TAU;
    for (let i = 0; i < n; i++) {
      if (hash(ring, i, 17) > share) continue;
      const a0 = turn + i / n * TAU, a1 = turn + (i + 1) / n * TAU, line = [], cuts = 3;
      for (let k = 0; k <= cuts; k++) line.push(point(ring + 1, a0 + (a1 - a0) * k / cuts));
      if (r0 + ring * step < 0.08) line.push([x, z]); else for (let k = cuts; k >= 0; k--) line.push(point(ring, a0 + (a1 - a0) * k / cuts));
      const cx = line.reduce((s, p) => s + p[0], 0) / line.length, cz = line.reduce((s, p) => s + p[1], 0) / line.length;
      if (!ok(cx, cz)) continue;
      const deep = 0.14 + 0.2 * hash(ring, i, 4) + 0.05 * Math.min(8, r1), pos = [], col = [], uv = [], rgb = tone(cx, cz), m = line.length;
      const low = line.map((p, k) => { const w = 0.58 + 0.3 * hash(k, ring * 40 + i, 5); return [cx + (p[0] - cx) * w, -deep * (0.6 + 0.6 * hash(k, ring * 40 + i, 6)), cz + (p[1] - cz) * w]; });
      const put = (p, tint, u) => { pos.push(...p); col.push(tint.r, tint.g, tint.b); uv.push(...u); };
      const earth = k => c.setRGB(0.42 * k, 0.30 * k, 0.195 * k, THREE.SRGBColorSpace).clone(), sunk = lies?.(cx, cz) || 0, bare = sunk < TURF, white = bare ? earth(1.05) : new THREE.Color(1, 1, 1);
      const top = k => [line[k][0], 0, line[k][1]], tu = k => (bare ? picture.blank : [picture.u(line[k][0]), picture.v(line[k][1])]), cu = bare ? picture.blank : [picture.u(cx), picture.v(cz)];
      for (let k = 0; k < m; k++) {
        const o = (k + 1) % m, lit = 0.75 + 0.6 * hash(k, i, 7), mx = (line[k][0] + line[o][0]) / 2;
        put([cx, 0, cz], white, cu); put(top(o), white, tu(o)); put(top(k), white, tu(k));
        put(top(k), earth(lit), picture.blank); put(top(o), earth(lit), picture.blank); put(low[k], earth(lit * 0.7), picture.blank);
        put(low[k], earth(lit * 0.7), picture.blank); put(top(o), earth(lit), picture.blank); put(low[o], earth(lit * 0.6), picture.blank);
        put([cx + (mx - cx) * 0.1, -deep * 1.25, cz], earth(0.5), picture.blank); put(low[k], earth(0.55), picture.blank); put(low[o], earth(0.55), picture.blank);
      }
      if (!bare) grass(put, c, picture.blank, rgb, 16, (a, b) => { const k = Math.floor(a * m), w = 0.25 + 0.68 * b; return [cx + (line[k][0] - cx) * w, 0, cz + (line[k][1] - cz) * w]; }, (b, k) => hash(b, i, k));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      const made = centred(g); made.centre.y += sunk;
      out.push({ ...made, rgb: bare ? SOILED : rgb, d: mid });
    }
  }
  while (out.length > most) out.splice(Math.floor(hash(out.length, 1, 16) * out.length), 1)[0].geometry.dispose();
  return out;
}
// (grass keeps standing on it) at(a, b): a spot of its top, a, b 0-1; hash(which, for what)
const green = rgb => rgb[1] > rgb[0] * 1.06 && rgb[1] > rgb[2] * 1.1;
function grass(put, c, blank, rgb, n, at, hash, tone = null) {
  if (!tone && !green(rgb)) return;
  for (let b = 0; b < n; b++) {
    const [x, y, z] = at(hash(b, 11), hash(b, 12)), t = hash(b, 13) * TAU, h = 0.1 + 0.14 * hash(b, 14), dx = Math.cos(t) * 0.02, dz = Math.sin(t) * 0.02;
    if (tone && !green(rgb = tone(x, z))) continue;
    const leaf = c.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace).multiplyScalar(0.8 + 0.6 * hash(b, 15)).clone();
    for (const s of [1, -1]) { put([x - dx * s, y, z - dz * s], leaf, blank); put([x + dx * s, y, z + dz * s], leaf, blank); put([x + dz * 2.5, y + h, z - dx * 2.5], leaf, blank); }
  }
}
const TURF = -0.1, SOILED = [104, 75, 49];
// a body made of flat sides, each turned outward. heart: a place within it
function solid(heart, rgb) {
  const pos = [], col = [], uv = [], c = new THREE.Color(), under = underOf(rgb).map(v => Math.min(1, v / 255));
  const put = (p, tint, u) => { pos.push(...p); col.push(tint.r, tint.g, tint.b); uv.push(...u); };
  return {
    put, c, soil: k => c.setRGB(under[0] * k, under[1] * k, under[2] * k, THREE.SRGBColorSpace).clone(),
    // corners in order round it: [[p, tint, uv]]
    side(...q) {
      const [a, b, d] = q.map(o => o[0]), n = [(b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]), (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])];
      if (n[0] * (a[0] - heart[0]) + n[1] * (a[1] - heart[1]) + n[2] * (a[2] - heart[2]) < 0) q.reverse();
      for (let i = 1; i + 1 < q.length; i++) { put(...q[0]); put(...q[i]); put(...q[i + 1]); }
    },
    made() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      return centred(g);
    },
  };
}
// What a blade slices off the ground along its cut c (craters.js planTrench): wedges as long as a foot or two, turf above, the
// smooth cut on one side. before, after: the ground (land.js Land). -> as plates; u: 0-1 how far along the cut each is, side: to which it falls
export function sods(c, before, after, picture, ok, tone, { seed = 1, stride = 1 } = {}) {
  const hash = (i, k) => { const n = Math.sin(i * 127.1 + k * 74.7 + seed * 13.13) * 43758.5453; return n - Math.floor(n); }, out = [], a = Math.cos(c.way), b = Math.sin(c.way);
  const at = (u, s) => { const [x, z] = along(c, u); return [x - b * s, z + a * s]; }, wide = u => c.r * (1 - 0.72 * u * u);
  for (let from = -0.9, i = 0; from < 0.82; i++) {
    const to = Math.min(0.9, from + (0.5 + 0.6 * hash(i, 1)) / c.half), mid = (from + to) / 2;
    if (i % stride !== Math.floor(stride / 2)) { from = to; continue; }
    for (const side of [-1, 1]) {
      const w = wide(mid), deep = (c.lean || 0) * 0.7 * w, edge = side * w * 0.95;
      if (Math.abs(edge - deep) < 0.17) continue;
      const ends = [from, to].map((u, e) => { const j = (hash(i * 2 + e, 2 + side) - 0.5) * 0.16 / c.half, k = wide(u) / w; return [at(u + j, edge * k), at(u - j, deep * k)]; });
      const heart = at(mid, (edge + deep) / 2);
      if (!ok(...heart)) continue;
      const lies = p => before.at(p[0], p[1]), low = p => Math.min(lies(p) - 0.05, after.at(p[0], p[1])), thick = ends.map(([, p]) => lies(p) - low(p));
      if (Math.max(...thick) < 0.13) continue;
      const sunk = lies(heart), bare = sunk < TURF, rgb = tone(...heart), g = solid([heart[0], sunk - Math.max(...thick) * 0.3, heart[1]], rgb), top = bare ? g.soil(1.05) : new THREE.Color(1, 1, 1);
      const O = ends.map(([p]) => [p[0], lies(p), p[1]]), M = ends.map(([, p]) => [p[0], lies(p), p[1]]), B = ends.map(([, p], e) => [p[0], M[e][1] - Math.max(0.1, thick[e] * 0.95), p[1]]), Q = O.map(p => [p[0], p[1] - 0.05, p[2]]);
      const skin = p => [p, top, bare ? picture.blank : [picture.u(p[0]), picture.v(p[2])]], raw = (p, k) => [p, g.soil(k * (0.9 + 0.25 * hash(i, 5 + side))), picture.blank];
      g.side(skin(O[0]), skin(O[1]), skin(M[1]), skin(M[0]));
      g.side(raw(M[0], 1.25), raw(M[1], 1.25), raw(B[1], 0.8), raw(B[0], 0.8));
      g.side(raw(Q[0], 1), raw(Q[1], 1), raw(B[1], 0.6), raw(B[0], 0.6));
      g.side(raw(O[0], 1.1), raw(O[1], 1.1), raw(Q[1], 1), raw(Q[0], 1));
      for (const e of [0, 1]) g.side(raw(O[e], 1.15), raw(M[e], 1.15), raw(B[e], 0.7), raw(Q[e], 0.95));
      if (!bare) grass(g.put, g.c, picture.blank, rgb, 14, (p, q) => { const k = 0.1 + 0.8 * p, l = 0.12 + 0.76 * q; return [0, 1, 2].map(n => (O[0][n] * (1 - k) + O[1][n] * k) * (1 - l) + (M[0][n] * (1 - k) + M[1][n] * k) * l); }, (n, k) => hash(n + i * 31, k + side));
      out.push({ ...g.made(), rgb: bare ? underOf(rgb) : rgb, u: (mid + 1) / 2, side });
    }
    from = to;
  }
  return out;
}
// Ground that cuts have gone all the way round, in one piece (land.js freed): its outline without the steps of the grid
export function block(p, was, picture, tone) {
  const key = (i, j) => (i + 32768) * 65536 + j + 32768, cells = [...p.points].map(k => [Math.floor(k / 65536) - 32768, k % 65536 - 32768]), next = new Map(), spot = new Map();
  if (!cells.length) return null;
  const corner = (i, j) => { const k = key(i, j); if (!spot.has(k)) spot.set(k, [(i - 0.5) * STEP, (j - 0.5) * STEP]); return k; }, edges = [];
  for (const [i, j] of cells) {
    corner(i, j); corner(i + 1, j); corner(i, j + 1); corner(i + 1, j + 1);
    for (const [a, b, q, r] of [[-1, 0, [0, 0], [0, 1]], [1, 0, [1, 0], [1, 1]], [0, -1, [0, 0], [1, 0]], [0, 1, [0, 1], [1, 1]]]) if (!p.points.has(key(i + a, j + b))) { const k = key(i + q[0], j + q[1]), l = key(i + r[0], j + r[1]); edges.push([k, l]); for (const [x, y] of [[k, l], [l, k]]) { if (!next.has(x)) next.set(x, []); next.get(x).push(y); } }
  }
  for (let n = 0; n < 3; n++) { const now = [...next].map(([k, by]) => { const s = spot.get(k); return [k, [0, 1].map(a => s[a] * 0.5 + 0.5 * by.reduce((m, o) => m + spot.get(o)[a], 0) / by.length)]; }); for (const [k, s] of now) spot.set(k, s); }
  const rgb = tone(p.x, p.z), g = solid([p.x, -p.depth / 2, p.z], rgb), white = new THREE.Color(1, 1, 1), jag = k => { const n = Math.sin(k * 0.0137) * 43758.5453; return n - Math.floor(n); };
  const top = k => { const [x, z] = spot.get(k); return [[x, Math.max(-0.2, was.at(x, z)), z], white, [picture.u(x), picture.v(z)]]; };
  const low = (k, tint) => { const [x, z] = spot.get(k), w = 0.86 + 0.1 * jag(k); return [[p.x + (x - p.x) * w, -p.depth * (0.82 + 0.3 * jag(k + 7)), p.z + (z - p.z) * w], g.soil(tint * (0.85 + 0.3 * jag(k + 3))), picture.blank]; };
  for (const [i, j] of cells) {
    const [a, b, c, d] = [key(i, j), key(i + 1, j), key(i + 1, j + 1), key(i, j + 1)];
    for (const q of [[a, d, c], [a, c, b]]) for (const k of q) g.put(...top(k));
    for (const q of [[a, c, d], [a, b, c]]) for (const k of q) g.put(...low(k, 0.65));
  }
  for (const [a, b] of edges) {
    // (outward: away from the cell it bounds)
    const [pa] = top(a), [pb] = top(b), q = [[pa, g.soil(1.2), picture.blank], [pb, g.soil(1.2), picture.blank], low(b, 0.8), low(a, 0.8)];
    const mx = (pa[0] + pb[0]) / 2, mz = (pa[2] + pb[2]) / 2, nx = pb[2] - pa[2], nz = pa[0] - pb[0], l = Math.hypot(nx, nz) || 1, out = !p.points.has(key(Math.round((mx + nx / l * STEP * 0.6) / STEP), Math.round((mz + nz / l * STEP * 0.6) / STEP)));
    const s = out ? q.reverse() : q;
    for (const k of [0, 1, 2, 0, 2, 3]) g.put(...s[k]);
  }
  grass(g.put, g.c, picture.blank, rgb, Math.min(90, cells.length), (a, b) => { const [i, j] = cells[Math.floor(a * cells.length)], x = (i + b - 0.5) * STEP, z = (j + (a * 97.3 % 1) - 0.5) * STEP; return [x, Math.max(-0.2, was.at(x, z)), z]; }, (n, k) => jag(n * 91 + k * 1013 + p.points.size), tone);
  return { ...g.made(), rgb };
}
// the map's own drawing of a stretch of ground (cells x0..x1, y0..y1) as a texture, a white strip beside it
export function groundPicture(...of) { return whole(groundDrawn(...of)); }
export function* groundDrawn(draw, x0, y0, x1, y1) {
  const w = x1 - x0 + 1, h = y1 - y0 + 1, cv = document.createElement('canvas');
  cv.width = w * TS + 8; cv.height = h * TS;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(w * TS, 0, 8, h * TS);
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) draw(g, x0 + x, y0 + y, x * TS, y * TS); yield; }
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.anisotropy = 4;
  return { map, u: x => (x / T - x0) * TS / cv.width, v: z => 1 - (z / T - y0) / h, blank: [(w * TS + 4) / cv.width, 0.5] };
}
// (where a plate broke it is earth: in grains as big as the map's pixels, dark under the turf, with roots and small stones)
const SOIL = `
#ifdef USE_MAP
if (min(sampledDiffuseColor.r, min(sampledDiffuseColor.g, sampledDiffuseColor.b)) > 0.985) {
  vec3 g1 = floor(vChunk * 21.3333 + 0.013), g2 = floor(vChunk * 7.1111 + 0.37);
  float near = 1.0 - smoothstep(9.0, 26.0, length(vBsView));
  float a = fract(sin(dot(g1, vec3(12.9898, 78.233, 37.719))) * 43758.5453), b = fract(sin(dot(g2, vec3(39.346, 11.135, 83.155))) * 43758.5453);
  float down = smoothstep(0.05, -0.22, vChunk.y);
  diffuseColor.rgb *= mix(vec3(0.82, 0.80, 0.78), vec3(1.5, 1.42, 1.32), down) * (1.0 + ((a - 0.5) * 0.55 + (b - 0.5) * 0.4) * near);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.095, 0.072), step(0.955, a) * 0.7 * near);
}
#else
{
  vec3 g1 = floor(vChunk * 21.3333 + 0.013), g2 = floor(vChunk * 7.1111 + 0.37);
  float near = 1.0 - smoothstep(9.0, 26.0, length(vBsView));
  diffuseColor.rgb *= 1.0 + ((fract(sin(dot(g1, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5) * 0.42 + (fract(sin(dot(g2, vec3(39.346, 11.135, 83.155))) * 43758.5453) - 0.5) * 0.3) * near;
}
#endif
`;
export function chunkMaterial(map = null) {
  const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  mat.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vChunk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvChunk = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vChunk;').replace('#include <color_fragment>', `#include <color_fragment>\n${SOIL}`);
  };
  mat.customProgramCacheKey = () => 'chunk';
  return worldFx(mat, 'map');
}

// ---- how they go -----------------------------------------------------------------------------------------
export class Chunks {
  // broke(chunk, hard): one that went to pieces - the smaller ones are the caller's to throw
  constructor(parent, { most = 60, broke = () => {}, solids = null } = {}) {
    this.solids = solids;
    this.root = new THREE.Group(); this.root.name = 'chunks'; parent.add(this.root);
    this.all = []; this.most = most; this.broke = broke; this.plain = chunkMaterial();
  }
  // at: its middle; own: a material that goes with the last chunk that has it ({ material, n })
  add({ geometry, half }, at, { v, w, turn = null, material = this.plain, own = null, scale = 1, rgb = [120, 110, 100], tough = 7, kind = 'rock', sunk = 0.8, lean = 0.1 }) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true; mesh.scale.setScalar(scale);
    if (turn) mesh.quaternion.copy(turn);
    mesh.position.copy(at);
    this.root.add(mesh);
    if (own) own.n = (own.n || 0) + 1;
    const h = half.map(k => Math.max(0.015, k * scale)), c = { mesh, p: mesh.position, q: mesh.quaternion, v: v.clone(), w: w.clone(), half: h, r: Math.hypot(...h), scale, size: 1, rest: false, low: 0, age: 0, own, rgb, tough, kind, sunk, lean, held: false, on: null };
    this.all.push(c);
    // (over the most: those that have lain longest sink away)
    // (of the longest there, the small ones: what is large can still be cut up)
    for (let over = this.all.filter(o => !o.sink).length - this.most; over > 0; over--) {
      const old = this.all.filter(o => !o.sink && !o.held && o !== c).slice(0, 12);
      if (!old.length) break;
      old.reduce((a, b) => (b.r < a.r * 0.7 ? b : a)).sink = 0.001;
    }
    return c;
  }
  remove(c) {
    const i = this.all.indexOf(c);
    if (i < 0) return;
    this.all.splice(i, 1); this.solids?.remove(c.body); for (const o of this.all) if (o.on === c) { o.on = null; o.rest = false; o.low = 0; } c.mesh.removeFromParent(); c.mesh.traverse(m => m.geometry?.dispose());
    if (c.own && --c.own.n <= 0) { c.own.material.map?.dispose(); c.own.material.dispose(); }
  }
  shatter(c, hard = 1) { this.remove(c); this.broke(c, hard); }
  // with the physics (world/physics.js) one is a body among the others; in the grip of a black hole, or sinking away, it goes by hand.
  // True: it is seen to
  bodied(c, dt) {
    const { solids } = this;
    if (c.body?.dead) c.body = null;
    if (c.held || c.sink) { if (c.body) { solids.remove(c.body); c.body = null; } c.free = 0.2; return false; }
    if (!c.body) {
      if (c.rest || (c.free = (c.free || 0) - dt) > 0) return false;
      // (a little less than it seems, or those that were one body a moment ago would burst apart)
      const how = { dense: c.kind === 'splinter' ? 0.7 : 2.2, reach: c.r, grip: 0.7 };
      c.body = solids.add(c, [{ hull: hullOf(c.mesh.geometry, c.scale * 0.93) }], how) || solids.add(c, [{ box: c.half.map(h => h * 0.93) }], how);
      if (!c.body) return false;
    }
    if (c.rest) return true;
    c.age += dt;
    const { hit, lost } = c.body, pond = POND.at?.(c.p.x, c.p.z);
    if (lost) { this.remove(c); return true; }
    if (pond && c.p.y < pond.level && !c.wet) { c.wet = true; POND.splash?.(c.p.x, c.p.z, pond.level, c.r * 2, c.v.length()); }
    if (hit > c.tough && c.r > 0.25 && c.age > 0.15) this.shatter(c, hit / c.tough);
    return true;
  }
  update(dt, floorAt, wallAt) {
    for (const c of [...this.all]) {
      if (this.solids?.on && this.bodied(c, dt)) continue;
      if (c.sink) { c.sink += dt; c.p.y -= dt * 0.5; if (c.sink > 1.2) { this.remove(c); continue; } if (c.rest) continue; }
      if (c.rest) continue;
      c.age += dt; c.held = false;
      c.v.y -= GRAVITY * dt;
      const pond = POND.at?.(c.p.x, c.p.z);
      if (pond && c.p.y < pond.level) {
        if (!c.wet) { c.wet = true; POND.splash?.(c.p.x, c.p.z, pond.level, c.r * 2, c.v.length()); c.v.multiplyScalar(0.35); }
        const drag = Math.max(0, 1 - 2.6 * dt); c.v.multiplyScalar(drag); c.w.multiplyScalar(drag); c.v.y += GRAVITY * 0.6 * dt;
      }
      const nx = c.p.x + c.v.x * dt, nz = c.p.z + c.v.z * dt, fast = c.v.length();
      if (wallAt(nx, nz, c.p.y) > c.p.y + 0.08) { if (fast > c.tough && c.r > 0.25) { this.shatter(c, fast / c.tough); continue; } c.v.x *= -0.3; c.v.z *= -0.3; } else { c.p.x = nx; c.p.z = nz; }
      const was = c.p.y;
      c.p.y += c.v.y * dt;
      const turn = c.w.length();
      if (turn > 1e-4) c.q.premultiply(q1.setFromAxisAngle(ax.copy(c.w).divideScalar(turn), turn * dt)).normalize();
      // how far it reaches down as it is turned, and which side of it is nearest to lying flat
      const least = Math.min(...c.half);
      let under = 0, flat = 0, best = -1;
      for (let a = 0; a < 3; a++) { const k = Math.abs(v1.set(+(a === 0), +(a === 1), +(a === 2)).applyQuaternion(c.q).y); under += k * c.half[a]; if (k > best && c.half[a] <= least * 1.25) { best = k; flat = a; } }
      const top = wallAt(c.p.x, c.p.z, was);
      let floor = Math.max(pond ? pond.y : floorAt(c.p.x, c.p.z), top <= was + 0.05 ? top : -Infinity);
      // (on those that lie there already, one deep, and off them to the side: heaps spread, they do not grow into towers)
      c.on = null;
      for (const o of this.all) if (o !== c && o.rest && !o.sink && !o.on) {
        const dx = c.p.x - o.p.x, dz = c.p.z - o.p.z, d = Math.hypot(dx, dz), h = o.p.y + Math.min(...o.half) * 0.7;
        if (d < (o.r + c.r) * 0.4 && o.p.y < was && h > floor) { floor = h; c.on = o; if (c.p.y < h + under) { const k = 2.2 * dt / (d || 1); c.v.x += (dx || R()) * k; c.v.z += (dz || R()) * k; } }
      }
      floor += under * c.sunk;
      if (c.p.y > floor) { c.low = Math.max(0, c.low - dt); continue; }
      const hit = -c.v.y;
      c.p.y = floor;
      if (hit > c.tough && c.r > 0.25 && c.age > 0.15) { this.shatter(c, hit / c.tough); continue; }
      if (hit > 0) c.v.y = hit > 1.4 ? hit * 0.24 : 0;
      const k = hit > 1.4 ? 0.62 : Math.max(0, 1 - 7 * dt);
      c.v.x *= k; c.v.z *= k; c.low += dt;
      if (hit > 1.4) { c.w.x += c.v.z * 1.8; c.w.z -= c.v.x * 1.8; }
      c.w.multiplyScalar(Math.max(0, 1 - 9 * dt));
      up.set(+(flat === 0), +(flat === 1), +(flat === 2)).applyQuaternion(c.q);
      if (up.y < 0) up.negate();
      const off = Math.acos(Math.min(1, up.y));
      if (off > c.lean) c.q.premultiply(q1.setFromAxisAngle(ax.set(-up.z, 0, up.x).normalize(), Math.min(off - c.lean, (3 + 5 * Math.sin(off)) * dt))).normalize();
      if (c.low > 0.15 && Math.hypot(c.v.x, c.v.z) < 0.25 && off < c.lean + 0.04 || c.low > 3) { c.rest = true; c.v.set(0, 0, 0); c.w.set(0, 0, 0); }
    }
  }
  // as Debris.spare
  spare(eye, r, dt) {
    for (const c of this.all) {
      const dx = c.p.x - eye.x, dz = c.p.z - eye.z, d = c.p.distanceTo(eye), near = r + c.r * 0.8;
      if (d >= near || c.held) continue;
      const flat = Math.hypot(dx, dz) || 1e-3, on = Math.min(near - d, 7 * dt);
      c.p.x += dx / flat * on; c.p.z += dz / flat * on; if (c.rest) { c.rest = false; c.low = 0; }
    }
  }
  wake(x, z, r) { for (const c of this.all) if (c.rest && Math.hypot(c.p.x - x, c.p.z - z) < r) { c.rest = false; c.low = 0; } }
  // As Debris.pull. hold: within so many m of the middle they are not gone but held, small, till let go
  pull(at, reach, force, dt, { eat = 0, swirl = 0, up: rise = 0, hold = 0 } = {}) {
    let n = 0;
    for (const c of [...this.all]) {
      const dx = at.x - c.p.x, dy = at.y - c.p.y, dz = at.z - c.p.z, d = Math.hypot(dx, dy, dz) || 1e-3;
      if (d >= reach || c.sink) continue;
      if (!hold && eat && d < eat) { this.remove(c); n++; continue; }
      const k = Math.max(0.15, 1 - d / reach);
      if (c.rest) { if (Math.max(force * (hold ? 0.75 : Math.max(0, dy / d)), rise) * k < GRAVITY * 0.35) continue; c.rest = false; c.low = 0; c.w.set(R() * 7, R() * 5, R() * 7); }
      const a = force * k * dt / d, w = swirl * k * dt / d;
      c.v.x += dx * a - dz * w * 2; c.v.y += dy * a + (rise * k + (hold ? GRAVITY * (0.75 + 0.45 * k) : 0)) * dt; c.v.z += dz * a + dx * w * 2;
      if (hold) holdTo(c, dx, dy, dz, d, hold, dt);
      c.mesh.scale.setScalar(c.scale * c.size);
      c.low = 0; c.age = 1;
    }
    return n;
  }
  // all that is near is thrown outward in a ring
  burst(at, reach, speed) { for (const c of this.all) { const d = c.p.distanceTo(at); if (d < reach) { c.rest = false; c.low = 0; c.size = 1; c.mesh.scale.setScalar(c.scale); ring(c, at, speed); c.w.set(R() * 14, R() * 10, R() * 14); } } }
  // blown away from a place, those nearest it in pieces
  blast(at, r, power) {
    for (const c of [...this.all]) {
      const dx = c.p.x - at.x, dz = c.p.z - at.z, d = Math.hypot(dx, dz);
      if (c.held || d > r + c.r || c.age < 0.35) continue;       // (held: in a black hole)
      if (power >= 2 && d < r * 0.55) { this.shatter(c, power / 2); continue; }
      const k = (1.5 + power) * (1 - 0.6 * d / (r + c.r));
      c.rest = false; c.low = 0; c.v.x += dx / (d || 1) * k; c.v.z += dz / (d || 1) * k; c.v.y += k * 0.9; c.w.set(R() * 9, R() * 6, R() * 9);
    }
  }
  // hit(cylinder): is it struck. Returns how many were
  strike(hit, most = 3) {
    let n = 0;
    for (const c of [...this.all]) {
      if (n >= most) break;
      if (c.sink || c.age < 0.35 || !hit({ x: c.p.x, z: c.p.z, r: Math.max(0.2, c.r * 0.7), y: c.p.y - c.r, h: c.r * 2 + 0.7 }, c)) continue;
      this.shatter(c, 1); n++;
    }
    return n;
  }
  get moving() { return this.all.some(c => !c.rest); }
  clear() { for (const c of [...this.all]) this.remove(c); }
  dispose() { this.clear(); this.plain.dispose(); this.root.removeFromParent(); }
}
// near the middle of a hole: round it, slower and smaller, not through it
export function holdTo(c, dx, dy, dz, d, hold, dt) {
  if (d > hold * 2.4) { c.size = Math.min(1, c.size + dt); return; }
  c.held = true;
  c.v.multiplyScalar(Math.max(0, 1 - 4 * dt)); c.v.x += (dx * 6 - dz * 9) * dt; c.v.y += dy * 8 * dt; c.v.z += (dz * 6 + dx * 9) * dt;
  c.size += (Math.max(0.3, Math.min(1, d / (hold * 2.4))) - c.size) * Math.min(1, 6 * dt);
}
export function ring(c, at, speed) {
  const dx = c.p.x - at.x, dz = c.p.z - at.z, far = Math.hypot(dx, dz), a = far > 0.25 ? Math.atan2(dz, dx) + R() * 0.5 : Math.random() * TAU, k = speed * (0.65 + 0.7 * Math.random());
  c.v.set(Math.cos(a) * k, k * (0.35 + 0.35 * Math.random()), Math.sin(a) * k);
}
