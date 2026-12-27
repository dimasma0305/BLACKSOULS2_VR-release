import * as THREE from 'three';
import { whole } from '../core/bit-by-bit.js';
import { smooth } from './normals.js';

// ---- a body in parts -------------------------------------------------------------------------------------
// Its surface shared out among n places in it, each share given a thickness, dark within and torn at the edge.
// flat: parts keep to one side of it each, as boards do. -> [{ geometry (about its own middle), centre, half: [x, y, z] }]. rand: 0-1
export function fracture(source, n, how) { return whole(fracturing(source, n, how)); }
// the same a little at a time: a large model takes several frames' worth
export function* fracturing(source, n, { thick = 0.05, flat = false, rand = Math.random, flesh = false } = {}) {
  // Work directly on indexed geometry. Only the finished fragments need
  // independent corners. Preserve Three's unpacking of interleaved buffers.
  const src = source.index && source.attributes.position.isInterleavedBufferAttribute ? source.toNonIndexed() : source;
  const P = src.getAttribute('position'), N = src.getAttribute('normal'), C = src.getAttribute('color'), U = src.getAttribute('uv');
  const ix = src.index?.array, corners = ix ? ix.length : P.count, tris = corners / 3;
  if (!tris) return [];
  const mid = new Float32Array(tris * 3);
  for (let i = 0; i < corners; i += 3) {
    const a = 3 * (ix ? ix[i] : i), b = ix ? 3 * ix[i + 1] : a + 3, c = ix ? 3 * ix[i + 2] : a + 6;
    for (let j = 0; j < 3; j++) mid[i + j] = (P.array[a + j] + P.array[b + j] + P.array[c + j]) / 3;
  }
  // (which way each bit faces counts as distance too, where boards are wanted)
  if (flat) source.boundingSphere || source.computeBoundingSphere();
  const aside = flat ? source.boundingSphere.radius * 0.75 : 0, face = new Float32Array(tris * 3);
  if (flat) for (let i = 0; i < corners; i += 3) {
    const start = 3 * (ix ? ix[i] : i);
    for (let a = 0; a < 3; a++) face[i + a] = N.array[start + a] * aside;
  }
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
  const pa = P.array, na = N.array, ca = C?.array, cn = C?.itemSize || 3, ids = new Map(), id = new Int32Array(P.count), pairs = new Map(), other = new Int32Array(corners).fill(-1);
  // (small whole numbers as names: many times faster to look up)
  source.boundingBox || source.computeBoundingBox();
  const lo = source.boundingBox.min, hi = source.boundingBox.max, fine = 1000 / (Math.max(hi.x - lo.x, hi.y - lo.y, hi.z - lo.z) || 1);
  for (let i = 0, j = 0; i < P.count; i++, j += 3) {
    if (i % 6000 === 0) yield;
    const k = Math.round((pa[j] - lo.x) * fine) << 20 | Math.round((pa[j + 1] - lo.y) * fine) << 10 | Math.round((pa[j + 2] - lo.z) * fine), had = ids.get(k);
    if (had === undefined) { id[i] = ids.size; ids.set(k, id[i]); } else id[i] = had;
  }
  for (let i = 0, many = ids.size; i < corners; i++) {
    if (i % 6000 === 0) yield;
    const j = i % 3 === 2 ? i - 2 : i + 1;
    const x = id[ix ? ix[i] : i], y = id[ix ? ix[j] : j], k = x < y ? x * many + y : y * many + x, had = pairs.get(k);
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
    const vert = (corner, deep, k, way) => {
      const i = ix ? ix[corner] : corner, j = i * 3, o = w * 3;
      for (let a = 0; a < 3; a++) { pos[o + a] = pa[j + a] - na[j + a] * deep; nor[o + a] = way ? na[j + a] * way : n3[a]; col[o + a] = ca ? ca[i * cn + a] * k : k; }
      // On the torn edge use the same untextured interior as a Cleave cap.
      if (flesh && way !== 1) {
        // Encode the original UV below -2 so gaps between limbs stay clear.
        uv[w * 2] = U ? -2 - U.getX(i) : -1;
        uv[w * 2 + 1] = U ? U.getY(i) : 0;
        col[o] = (way ? 0.19 : 0.36) * k; col[o + 1] = 0.005 * k; col[o + 2] = 0.017 * k;
      } else if (U) { uv[w * 2] = U.getX(i); uv[w * 2 + 1] = U.getY(i); }
      w++;
    };
    for (const t of list) {
      const i = t * 3;
      vert(i, 0, 1, 1); vert(i + 1, 0, 1, 1); vert(i + 2, 0, 1, 1);
      if (whole) continue;
      vert(i + 2, thick, 0.42, -1); vert(i + 1, thick, 0.42, -1); vert(i, thick, 0.42, -1);
      for (let a = i; a < i + 3; a++) {
        if (other[a] >= 0 && whose[Math.floor(other[a] / 3)] === who) continue;
        const b = a === i + 2 ? i : a + 1, A = (ix ? ix[a] : a) * 3, B = (ix ? ix[b] : b) * 3, ex = pa[B] - pa[A], ey = pa[B + 1] - pa[A + 1], ez = pa[B + 2] - pa[A + 2];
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
