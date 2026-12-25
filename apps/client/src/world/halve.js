// A body cut in two by a blade (combat/breakables.js): its own triangles parted along a plane, and the wound closed with what is
// inside it. What is made of open cards (leaves) is only parted. Numbers alone, no drawing here.
import * as THREE from 'three';

// p, n: a point of the plane and its way, in the geometry's own space; heart: the colour of the wound, or null (none is made).
// -> [what lies the way n points, the rest], null where there is nothing
// blank: where the wound is in the body's drawing, if that must be a certain spot of it (earth: chunks.js plates)
export function halve(source, p, n, heart = null, blank = null) {
  const names = Object.keys(source.attributes), ix = source.index?.array, P = source.getAttribute('position'), corners = ix ? source.index.count : P.count;
  const at = names.map(k => { const a = source.getAttribute(k); return { k, a, n: a.itemSize, raw: plain(a) }; }), size = at.reduce((s, o) => s + o.n, 0), offs = {};
  at.reduce((s, o) => { offs[o.k] = s; return s + o.n; }, 0);
  const po = offs.position, no = offs.normal, co = offs.color, tu = offs.uv, pr = at.find(o => o.k === 'position').raw;
  // whole triangles are only noted (by their first corner), and copied row by row at the end; out: what is new, corner by corner
  const out = [[], []], kept = [new Uint32Array(corners / 3 + 1), new Uint32Array(corners / 3 + 1)], many = [0, 0];
  const edges = [], v = [new Float64Array(size), new Float64Array(size), new Float64Array(size)], d = [0, 0, 0];
  const put = (to, w) => { for (let i = 0; i < size; i++) to.push(w[i]); };
  const between = (a, b, k) => { const w = new Float64Array(size); for (let i = 0; i < size; i++) w[i] = a[i] + (b[i] - a[i]) * k; return w; };
  for (let t = 0; t + 2 < corners; t += 3) {
    let up = 0;
    for (let c = 0; c < 3; c++) {
      const q = (ix ? ix[t + c] : t + c) * 3;
      d[c] = (pr[q] - p.x) * n.x + (pr[q + 1] - p.y) * n.y + (pr[q + 2] - p.z) * n.z;
      if (Math.abs(d[c]) < 1e-6) d[c] = 1e-6;
      if (d[c] > 0) up++;
    }
    if (up === 0 || up === 3) { const s = up ? 0 : 1; kept[s][many[s]++] = t; continue; }
    for (let c = 0; c < 3; c++) { const q = ix ? ix[t + c] : t + c; let w = 0; for (const o of at) for (let i = 0; i < o.n; i++) v[c][w++] = o.raw[q * o.n + i]; }
    // (one corner is alone on its side)
    const one = up === 1 ? d.findIndex(x => x > 0) : d.findIndex(x => x < 0), a = v[one], b = v[(one + 1) % 3], c = v[(one + 2) % 3];
    const ab = between(a, b, d[one] / (d[one] - d[(one + 1) % 3])), ac = between(a, c, d[one] / (d[one] - d[(one + 2) % 3])), mine = out[up === 1 ? 0 : 1], other = out[up === 1 ? 1 : 0];
    put(mine, a); put(mine, ab); put(mine, ac);
    put(other, ab); put(other, b); put(other, c); put(other, ab); put(other, c); put(other, ac);
    edges.push([ab, ac]);
  }
  if (heart && edges.length > 2) close(edges);
  // the wound: each ring of the cut filled from its middle
  function close(list) {
    const ids = new Map(), up = [], id = w => { const k = `${Math.round(w[po] * 2e3)},${Math.round(w[po + 1] * 2e3)},${Math.round(w[po + 2] * 2e3)}`; if (!ids.has(k)) { ids.set(k, up.length); up.push(up.length); } return ids.get(k); };
    list = list.filter(([a, b]) => id(a) !== id(b));          // (the plane goes just by a corner)
    const root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, ends = list.map(([a, b]) => [id(a), id(b)]), rings = new Map(), many = new Map();
    for (const [a, b] of ends) { up[root(a)] = root(b); many.set(a, (many.get(a) || 0) + 1); many.set(b, (many.get(b) || 0) + 1); }
    list.forEach((e, i) => { const r = root(ends[i][0]); if (!rings.has(r)) rings.set(r, []); rings.get(r).push(i); });
    // (a barrel is a wall and two lids that only touch: what is open belongs together)
    const loose = [], whole = [];
    for (const ring of rings.values()) if (ring.some(i => many.get(ends[i][0]) === 1 || many.get(ends[i][1]) === 1)) loose.push(...ring); else whole.push(ring);
    if (loose.length > 2) {
      // (and one that has no underside, which nobody sees, is shut there too: each open end is joined to the nearest)
      const open = loose.flatMap(i => [0, 1].filter(k => many.get(ends[i][k]) === 1).map(k => list[i][k])).slice(0, 80), pairs = [], used = new Set();
      for (let i = 0; i < open.length; i++) for (let j = 0; j < i; j++) pairs.push([Math.hypot(open[i][po] - open[j][po], open[i][po + 1] - open[j][po + 1], open[i][po + 2] - open[j][po + 2]), i, j]);
      for (const [, i, j] of pairs.sort((a, b) => a[0] - b[0])) if (!used.has(i) && !used.has(j)) { used.add(i).add(j); loose.push(list.push([open[i], open[j]]) - 1); }
      whole.push(loose);
    }
    for (const ring of whole) {
      if (ring.length < 3) continue;
      const mid = new Float64Array(size);
      for (const i of ring) for (const w of list[i]) for (let k = 0; k < size; k++) mid[k] += w[k] / ring.length / 2;
      for (const i of ring) for (const [to, s] of [[out[0], -1], [out[1], 1]]) {
        const [a, b] = list[i], ex = a[po] - mid[po], ey = a[po + 1] - mid[po + 1], ez = a[po + 2] - mid[po + 2], fx = b[po] - mid[po], fy = b[po + 1] - mid[po + 1], fz = b[po + 2] - mid[po + 2];
        const right = ((ey * fz - ez * fy) * n.x + (ez * fx - ex * fz) * n.y + (ex * fy - ey * fx) * n.z) * s > 0;
        for (const [w, tone] of right ? [[mid, 1.08], [a, 0.8], [b, 0.8]] : [[mid, 1.08], [b, 0.8], [a, 0.8]]) {
          const c = Float64Array.from(w);
          if (no !== undefined) { c[no] = n.x * s; c[no + 1] = n.y * s; c[no + 2] = n.z * s; }
          if (co !== undefined) { c[co] = heart.r * tone; c[co + 1] = heart.g * tone; c[co + 2] = heart.b * tone; }
          if (blank && tu !== undefined) { c[tu] = blank[0]; c[tu + 1] = blank[1]; }
          put(to, c);
        }
      }
    }
  }
  return out.map((list, s) => {
    const more = list.length / size, whole = many[s] * 3;
    if (!more && !whole) return null;
    const g = new THREE.BufferGeometry();
    for (const o of at) {
      const arr = new Float32Array((whole + more) * o.n), from = offs[o.k], m = o.n, raw = o.raw;
      let w = 0;
      for (let i = 0; i < many[s]; i++) for (let c = 0; c < 3; c++) { const q = (ix ? ix[kept[s][i] + c] : kept[s][i] + c) * m; for (let k = 0; k < m; k++) arr[w++] = raw[q + k]; }
      for (let i = 0; i < more; i++) for (let k = 0; k < m; k++) arr[w++] = list[i * size + from + k];
      g.setAttribute(o.k, new THREE.BufferAttribute(arr, m));
    }
    return g;
  });
}
// an attribute's numbers as they are meant, one after another
function plain(a) {
  if (!a.isInterleavedBufferAttribute && !a.normalized) return a.array;
  const out = new Float32Array(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) out[i * a.itemSize + k] = a.getComponent(i, k);
  return out;
}

// Where a blade (great-forms.js planes) goes through something upright: c { x, z, r, y (its foot), h }. What is low is met all the
// same, at its upper part, and a tall thing no lower than its foot. thin: how near its middle an upright cut must pass.
// -> { p, n (up, where it has an up), steep, off (m the plane passes beside its middle) }, or null. sure: it was hit, only say where
export function meets(o, c, { thin = c.r, sure = false } = {}) {
  const a = c.x - o.x, b = c.z - o.z, far = a * o.d[0] + b * o.d[2], flip = o.n[1] < 0 ? -1 : 1, n = new THREE.Vector3(...o.n).multiplyScalar(flip), steep = n.y < 0.3;
  if (!sure && (o.round ? Math.hypot(a, b) > o.half + c.r * 0.6 : far < o.from - c.r || far > o.to + c.r)) return null;
  if (steep) {
    const off = a * n.x + b * n.z + (c.y + c.h / 2 - o.y) * n.y;
    if (!sure && Math.abs(off) > thin) return null;
    // (it passes through it, if only at its edge)
    const most = c.r * 0.45, p = new THREE.Vector3(c.x, c.y + c.h / 2, c.z).addScaledVector(n, -(sure || thin <= c.r ? Math.max(-most, Math.min(most, off)) : off));
    return { p, n, steep, off };
  }
  const y = o.y - (a * n.x + b * n.z) / n.y, along = a * o.u[0] + b * o.u[2] + (y - o.y) * o.u[1];
  if (!sure && (!o.round && Math.abs(along) > o.half + c.r || y > c.y + c.h + 1.1 || y < c.y - 0.8)) return null;
  return { p: new THREE.Vector3(c.x, Math.min(c.y + Math.max(0.2, c.h * 0.68), Math.max(c.y + Math.min(0.28, c.h * 0.4), y)), c.z), n, steep, off: 0 };
}

const UP = new THREE.Vector3(0, 1, 0);
// Where a blade goes through something loose, however it lies: c { p (its middle), q (as it is turned), half (m each way of its own) }.
// It is cut along the very line of the blade where that passes through it. What lies too low for a level stroke is cut as the hand
// comes down on it: along the same line, as it is seen from above - never into two thin sheets. at: the spot that was struck, if
// that is known (and then it is cut in any case). -> { p, n } or null
export function parting(o, c, at = null) {
  const own = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(k => new THREE.Vector3(...k).applyQuaternion(c.q)), reach = n => own.reduce((s, a, i) => s + Math.abs(a.dot(n)) * c.half[i], 0), long = Math.max(...c.half);
  const mid = new THREE.Vector3(o.x, o.y, o.z), d = new THREE.Vector3(...o.d), u = new THREE.Vector3(...o.u).normalize(), n = new THREE.Vector3(...o.n), to = c.p.clone().sub(mid), flat = new THREE.Vector3(to.x, 0, to.z);
  // (never so near its end that hardly anything comes off)
  const cut = (way, spot) => { const e = reach(way) * 0.62, off = spot.clone().sub(c.p).dot(way); return { p: c.p.clone().addScaledVector(way, Math.max(-e, Math.min(e, off))), n: way }; };
  if (o.round && flat.lengthSq() > 1e-4) { d.copy(flat).normalize(); u.crossVectors(d, UP); }
  const far = to.dot(d), beside = Math.abs(to.dot(u)), off = to.dot(n);
  if (!at && (o.round ? flat.length() - reach(d) > o.half : far + reach(d) < o.from || far - reach(d) > o.to || beside - reach(u) > (o.fan ? Math.min(o.half, 0.4 + o.fan * Math.max(0, far)) : o.half))) return null;
  const level = Math.abs(n.y) > 0.7;
  if (Math.abs(off) < reach(n) * 0.9 && !(level && reach(n) < long * 0.3)) return cut(n, c.p.clone().addScaledVector(n, -off));
  // (how high the blade goes by over it)
  const over = Math.abs(n.y) > 0.3 ? off / -n.y : null;
  if (!at && (over === null || over > 1.3 || over < -reach(UP) - 0.3)) return null;
  const spot = at || c.p, hand = mid.addScaledVector(d, -1.3), ways = [u.clone().cross(spot.clone().sub(hand)), u.clone().cross(UP), own[c.half.indexOf(long)].clone()].filter(w => w.lengthSq() > 0.05).map(w => w.normalize());
  return cut(ways.find(w => reach(w) >= long * 0.3) || ways[ways.length - 1], spot);
}
