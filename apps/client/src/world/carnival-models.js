import * as THREE from 'three';

const [oak, umber, gilt, brass, linen, red, wine, amber, blue, mint, rose, leaf, green, ink] = [
  0x9d6943, 0x543521, 0xf3c462, 0xad7337, 0xf6e6c9, 0xd53b39, 0x83152b,
  0xf29b26, 0x4d82cc, 0x60cdb2, 0xe586b4, 0x668738, 0x32613a, 0x24252d,
].map(n => new THREE.Color(n));
const flags = [red, linen, blue, amber, rose, mint];
const spin = a => new THREE.Matrix4().makeRotationZ(a);

function finial(s, round, x, top) {
  round(s, x, 0, 0, [[0, 0, umber], [0.122, 0, brass], [0.122, 0.13, brass], [0.063, 0.21, oak],
    [0.052, top - 0.22, oak], [0.083, top - 0.18, brass], [0.077, top - 0.115, brass],
    [0.054, top - 0.053, gilt], [0, top, gilt]], 8);
}

function fairPennants(s, round, pose, wide) {
  const end = wide - 0.14, n = Math.round(wide * 6), sag = pose < 10 ? 0.03 : 0.25;
  for (const x of [-end, end]) finial(s, round, x, 3.52);
  const point = t => [(t * 2 - 1) * end, 3.34 - sag * 4 * t * (1 - t), 0];
  for (let i = 0; i < n; i++) {
    const a = point(i / n), b = point((i + 1) / n);
    const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1];
    s.beam([x, y, 0], [Math.hypot(dx, dy) / 2 + 0.003, 0.019, 0.021], brass, spin(Math.atan2(dy, dx)));
    // Two folded leaves with backs, visible from below and from either side.
    const ridge = [x, y, 0.019], tip = [x + 0.027, y - 0.463, i % 2 ? 0.085 : 0.119];
    const tint = flags[(i + pose) % flags.length];
    s.tri(a, tip, ridge, tint);
    s.tri(ridge, tip, b, tint);
    s.tri(ridge, tip, a, tint);
    s.tri(b, tip, ridge, tint);
  }
}

function fairCurtain(s, round, pose) {
  const dir = pose === 228 ? 1 : -1;
  const hook = -dir * 0.483;
  finial(s, round, hook, 3.68);
  s.beam([0, 3.492, 0], [0.637, 0.059, 0.064], brass);
  // Pleats flare out from the tie near the outer jamb. Neither half
  // projects into the doorway or connects to the other curtain.
  for (let j = 0; j < 8; j++) {
    const lo = hook + dir * (0.051 + j * 0.05), hi = dir * (j - 3.5) * 0.139;
    const z = 0.063 + j % 2 * 0.052, c = j % 2 ? red : wine;
    const drop = 0.9 + j * 0.023, dx = hi - lo;
    s.beam([(lo + hi) / 2, drop + (3.49 - drop) / 2, z],
      [0.079, Math.hypot(dx, 3.49 - drop) / 2, 0.044], c, spin(-Math.atan2(dx, 3.49 - drop)));
    const base = dir * (j - 5) * 0.088;
    s.beam([(base + lo) / 2, drop / 2 + 0.06, z],
      [0.061, Math.hypot(lo - base, drop - 0.12) / 2, 0.045], c, spin(-Math.atan2(lo - base, drop - 0.12)));
  }
  s.beam([-dir * 0.258, 0.994, 0.098], [0.281, 0.071, 0.089], gilt, spin(dir * 0.34));
}

function fairStandard(s, round) {
  finial(s, round, 0, 3.61);
  s.beam([0, 3.363, 0], [0.677, 0.061, 0.068], brass);
  for (let i = -4; i <= 4; i++) {
    const h = 1.774 + 0.119 * Math.abs(i);
    s.beam([i * 0.125, 3.38 - h / 2, i % 2 ? 0.092 : 0.118],
      [0.064, h / 2, 0.04], Math.abs(i) === 4 ? amber : i % 2 ? red : wine);
  }
  for (const x of [-0.253, 0, 0.253]) {
    const y = x ? 2.526 : 2.718;
    s.beam([x, y, 0.156], [0.108, 0.108, 0.038], gilt, spin(Math.PI / 4));
  }
  s.beam([0, 2.337, 0.156], [0.298, 0.097, 0.043], gilt);
}

function fairBlossoms(s, round, pose) {
  for (let j = 0; j < 6; j++) {
    const a = j * 2 * Math.PI / 5, r = j ? 0.34 : 0;
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = j ? 0.169 : 0.27;
    const petals = pose === 7 ? j % 2 ? rose : red : j % 2 ? amber : gilt;
    round(s, x, 0, z, [[0.051, 0, green], [0.176, y * 0.52, green], [0.063, y, leaf],
      [0.053, y + 0.057, amber], [0, y + 0.091, linen]], 7);
    const point = (i, r, h) => [x + r * Math.cos(i), y + h, z + r * Math.sin(i)];
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + a, root = [x, y, z];
      const l = point(angle - 0.445, 0.129, 0.052), tip = point(angle, 0.178, 0.074);
      const r = point(angle + 0.445, 0.129, 0.052);
      s.tri(root, r, tip, petals);
      s.tri(root, tip, l, petals);
      s.tri(root, tip, r, petals);
      s.tri(root, l, tip, petals);
    }
  }
}

function fairNotice(s) {
  for (const x of [-0.465, 0.465]) {
    s.beam([x, 0.06, 0], [0.102, 0.06, 0.314], ink);
    s.beam([x, 0.417, 0], [0.059, 0.386, 0.071], oak);
  }
  s.beam([0, 0.98, 0], [0.607, 0.498, 0.089], oak);
  s.beam([0, 0.98, 0], [0.532, 0.43, 0.1], green);
  s.beam([0, 0.859, 0.102], [0.414, 0.019, 0.01], gilt);
  // The small green OPEN board behind the pavilion.
  const letters = [[7, 5, 5, 5, 7], [7, 5, 7, 4, 4], [7, 4, 7, 4, 7], [9, 13, 11, 9, 9]];
  for (const [j, rows] of letters.entries()) for (const [i, bits] of rows.entries()) {
    const width = j === 3 ? 4 : 3;
    for (let n = 0; n < width; n++) if (bits & (1 << n))
      s.beam([-0.411 + (4 * j + width - n - 1) * 0.055, 1.262 - i * 0.063, 0.106],
        [0.027, 0.031, 0.012], linen);
  }
}

export const carnivalModels = { fairPennants, fairCurtain, fairStandard, fairBlossoms, fairNotice };
