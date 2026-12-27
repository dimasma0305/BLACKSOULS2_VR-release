// The same convex-volume test runs on the physics worker or on local
// fallback. Preserve point order because Rapier builds the hull from it.
export function slabShapes(list, bulk, solids) {
  if (solids && list.length > 3 && bulk < 9) {
    let size = 0;
    for (const p of list) size += p.hull ? p.hull.length : 24;
    const hull = new Float32Array(size);
    let i = 0;
    for (const p of list) {
      if (p.hull) {
        hull.set(p.hull, i);
        i += p.hull.length;
      } else {
        for (let n = 0; n < 8; n++) for (let a = 0; a < 3; a++) {
          hull[i++] = p.at[a] + (n >> a & 1 ? 1 : -1) * p.box[a];
        }
      }
    }
    if (solids.bulk(hull) < bulk * (bulk < 1 ? 1.9 : 1.45)) return [{ hull }];
  }
  return list.length > 40 ? list.filter(o => !o.hull || o.hull.length > 72 || solids?.bulk(o.hull) > 0.02) : list;
}
