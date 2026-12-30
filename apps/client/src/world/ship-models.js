import * as THREE from 'three';

const oak = new THREE.Color(0x84522f), pine = new THREE.Color(0xb37d43), pitch = new THREE.Color(0x48291b);
const iron = new THREE.Color(0x454044), gold = new THREE.Color(0xd1a05b), rope = new THREE.Color(0x553522);
const linen = new THREE.Color(0xe6d5b8), seam = new THREE.Color(0xc5ae91);

function line(s, a, b, r, color) {
  const dir = new THREE.Vector3().subVectors(new THREE.Vector3(...b), new THREE.Vector3(...a));
  const half = dir.length() / 2;
  const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  s.beam(a.map((v, i) => (v + b[i]) / 2), [r, half + 0.01, r], color,
    new THREE.Matrix4().makeRotationFromQuaternion(rot));
}

function canvas(s, width, y, drop, belly) {
  // Bow under wind pressure between the two spars. Taper the corners
  // and cut a shallow scallop into the foot of each canvas panel.
  const point = (i, j) => {
    const u = i / 8 - 1, v = j / 5;
    return [width * u * (1 - 0.064 * v),
      y - v * (drop - (1 - u * u) * 0.422 + (i % 2) * 0.061),
      0.24 + belly * Math.sin(v * Math.PI) * (1 - u * u * 0.58)];
  };
  for (let i = 0; i < 16; i++) for (let j = 0; j < 5; j++) {
    const a = point(i, j), b = point(i, j + 1), c = point(i + 1, j + 1), d = point(i + 1, j);
    const tint = i === 0 || i === 15 || j === 4 ? seam : linen;
    s.tri(a, b, c, tint); s.tri(a, c, d, tint);
    s.tri(c, b, a, tint); s.tri(d, c, a, tint);
    if (i % 4 === 0) line(s, a, b, 0.023, seam);
    if (i === 15) line(s, d, c, 0.023, seam);
    if (j === 4) line(s, b, c, 0.041, rope);
  }
  s.beam([0, y, 0.232], [width + 0.436, 0.106, 0.111], oak);
  for (const side of [-1, 1]) {
    const end = side * (width + 0.254);
    s.beam([end, y, 0.232], [0.081, 0.131, 0.146], gold);
    line(s, [end, y, 0.221], [0, y + 1.131, 0], 0.039, rope);
    line(s, point(side < 0 ? 0 : 16, 5), [end, y, 0.232], 0.032, rope);
  }
}

function squareRig(s, round) {
  round(s, 0, 0, 0, [[0, 0, iron], [0.635, 0, iron], [0.615, 0.422, iron],
    [0.451, 0.511, oak], [0.201, 16.37, oak], [0.215, 16.61, gold], [0, 16.68, gold]], 12);
  for (let i = 0; i < 8; i++) {
    const r = 0.48 - i * 0.031;
    round(s, 0, i * 2.013 + 0.76, 0, [[r - 0.058, 0, pitch], [r, 0.022, gold],
      [r, 0.148, iron], [r - 0.053, 0.169, pitch]]);
  }
  canvas(s, 9.42, 10.326, 5.48, 1.142);
  canvas(s, 6.43, 15.347, 3.76, 0.704);
  round(s, 0, 11.112, 0, [[0, 0, pitch], [0.498, 0, pitch], [1.286, 0.439, oak],
    [1.372, 0.502, pine], [1.391, 1.201, oak], [1.435, 1.245, gold], [1.241, 1.245, pine],
    [1.21, 0.617, pitch], [0, 0.617, pitch]], 16);
  for (const side of [-1, 1]) {
    for (const off of [-0.55, 0.55])
      line(s, [side * 0.21, 11.59, -0.14], [side * 10.32, 0.84, off - 0.6], 0.049, rope);
    for (let i = 1; i <= 16; i++) {
      const t = i / 17, x = side * (0.21 + 10.11 * t);
      s.beam([x, 11.59 - 10.75 * t, -0.14 - 0.46 * t], [0.031, 0.038, 0.55 * t + 0.02], rope);
    }
  }
}

function hullCourse(s, round, X, pose) {
  const row = (pose >> 4) - 1, start = pose & 15, front = row < 9;
  const high = front ? 1.28 + (8 - row) * 0.168 : 0.82 + (row - 30) * 0.136;
  const half = front ? Math.max(1, row - 1) : 7 - Math.max(0, Math.floor((row - 31) / 2));
  // Rows narrow towards the prow and stern. Chamfer exposed corners
  // while keeping the sawn ends of adjoining sections closed.
  const west = start <= 8 - half, east = start + Math.round(X / 0.75) >= 8 + half;
  const end = front ? -1 : 1;
  const face = (a, b, c, d, m) => { s.tri(a, b, c, m); s.tri(a, c, d, m); };
  function strake(bottom, top, lip, color) {
    const corners = h => {
      const w = X + lip;
      return [[-w + (west && front ? 0.57 : 0), h, -0.75], [-w + (west && !front ? 0.57 : 0), h, 0.75],
        [w - (east && !front ? 0.57 : 0), h, 0.75], [w - (east && front ? 0.57 : 0), h, -0.75]];
    };
    const lo = corners(bottom), hi = corners(top);
    face(...hi, color); face(lo[3], lo[2], lo[1], lo[0], pitch);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(hi[i], lo[i], lo[j], hi[j], color);
    }
  }
  for (let i = 0; i < 5; i++) {
    const y = -0.272 + (high + 0.272) * i / 5;
    strake(y, y + (high + 0.272) / 5, i % 2 ? -0.009 : -0.001, i === 3 ? pitch : i % 2 ? pine : oak);
  }
  strake(high, high + 0.101, 0, pine);
  for (let i = -2; i <= 2; i++) {
    const inset = i * end > 0 ? i * end * 0.115 + 0.064 : 0;
    s.beam([(west - east) * inset, high + 0.109, i * 0.3],
      [X - (west + east) * inset - 0.017, 0.017, 0.14], (row + i) % 3 ? oak : pine);
  }
  if (west || east) {
    const x = (east ? 1 : -1) * (X - 0.431);
    s.beam([x, high + 0.239, -end * 0.325], [0.132, 0.235, 0.139], pitch);
    s.beam([x, high + 0.479, -end * 0.325], [0.148, 0.039, 0.15], gold);
  }
}

function shipBulwark(s, round, X, side) {
  s.beam([0, 0.064, 0], [X - 0.005, 0.277, 0.746], oak);
  const x = side * (X - 0.182);
  for (let i = 0; i < 3; i++) s.beam([x, 0.449 + i * 0.246, 0],
    [0.108, 0.118, 0.75], i === 1 ? pitch : oak);
  for (const z of [-0.592, 0.592])
    s.beam([x - side * 0.109, 0.718, z], [0.091, 0.42, 0.095], iron);
  s.beam([x, 1.091, 0], [0.184, 0.075, 0.75], pine);
}

function deckGrating(s, round, X) {
  s.beam([0, 0.062, 0], [X - 0.029, 0.136, 0.712], pitch);
  for (const d of [-1, 1]) {
    s.beam([0, 0.269, d * 0.657], [X - 0.021, 0.136, 0.08], oak);
    s.beam([d * (X - 0.092), 0.269, 0], [0.069, 0.136, 0.612], oak);
  }
  for (let x = 0.284 - X; x < X - 0.17; x += 0.244)
    s.beam([x, 0.34, 0], [0.041, 0.036, 0.621], iron);
  for (let z = -0.48; z <= 0.5; z += 0.24) s.beam([0, 0.32, z], [X - 0.141, 0.052, 0.029], iron);
}

function cargo(s, round, X, pose, style) {
  const locker = style === 'sternLocker', h = locker ? 0.841 : 1.183;
  for (let x = 0.75 - X; x < X; x += 1.5) {
    s.beam([x, h * 0.5, 0], [0.701, h * 0.5, 0.687], oak);
    for (const side of [-1, 1]) {
      const color = locker ? iron : pine;
      s.beam([x + side * 0.529, h * 0.5, 0], [0.064, h * 0.5 + 0.018, 0.718], color);
      for (const y of [0.092, h - 0.092])
        s.beam([x, y, 0.701 * side], [0.714, 0.066, 0.032], color);
      if (!locker) line(s, [x - 0.517, 0.109, 0.706 * side], [x + 0.517, h - 0.109, 0.706 * side], 0.067, pine);
      else s.beam([x, 0.541, 0.696 * side], [0.092, 0.123, 0.039], gold);
    }
  }
}

function boundSpar(s, round) {
  round(s, 0, 0, 0, [[0, 0, iron], [0.45, 0, iron], [0.45, 0.32, gold], [0.34, 0.38, oak],
    [0.234, 5.14, oak], [0.25, 5.19, pine], [0, 5.21, pine]], 12);
  for (const y of [0.64, 2.18, 4.36]) for (let i = 0; i < 4; i++) {
    const r = 0.365 - y * 0.02;
    round(s, 0, y + i * 0.077, 0, [[r - 0.06, 0, pitch], [r, 0.035, gold], [r - 0.05, 0.081, oak]]);
  }
}

function quayCounter(s, round, w, pose, style, d) {
  for (const x of [0.13 - w, w - 0.13]) for (const z of [0.13 - d, d - 0.13]) {
    s.beam([x, 0.444, z], [0.088, 0.444, 0.088], pitch);
    s.beam([x, 0.187, z], [0.095, 0.037, 0.095], iron);
  }
  for (const sign of [-1, 1]) {
    s.beam([sign * (w - 0.114), 0.709, 0], [0.051, 0.163, d - 0.203], oak);
    s.beam([0, 0.709, sign * (d - 0.114)], [w - 0.203, 0.163, 0.051], oak);
  }
  for (let z = -d + 0.1875; z < d; z += 0.375) s.beam([0, 0.928, z], [w, 0.064, 0.183], pine);
}

function foreRig(s, round, w, pose, style, d) {
  if (pose === 2) quayCounter(s, round, w, pose, style, d);
  boundSpar(s, round);
  const reach = w - 0.17;
  s.beam([0, 4.58, 0], [reach, 0.083, 0.086], oak);
  for (const sign of [-1, 1]) {
    line(s, [0, 5.08, 0], [reach * sign, 4.58, 0], 0.028, rope);
    line(s, [reach * sign, 4.58, 0], [reach * sign * 0.76, 0.13, 0.28], 0.039, rope);
    if (!pose) {
      line(s, [0, 3.33, 0], [sign * reach, 0.19, 0.08], 0.113, pine);
      for (let j = 0; j < 8; j++) {
        const u = (j + 0.5) / 8;
        s.beam([sign * reach * u / 2, 3.31 - 3.11 * u, 0], [reach * u / 2, 0.188, 0.051], j % 2 ? oak : pitch);
      }
    }
  }
  canvas(s, reach * 0.77, 4.41, 0.99, 0.153);
}

function watchBasket(s, round, w) {
  boundSpar(s, round);
  for (const sign of [-1, 1]) {
    line(s, [0, 0.89, 0], [sign * (w - 0.16), 0.11, 0], 0.097, oak);
    line(s, [0, 4.5, 0], [sign * (w - 0.17), 0.28, 0], 0.039, rope);
  }
  s.beam([0, 0.116, 0], [w - 0.03, 0.113, 0.63], pitch);
  round(s, 0, 3.7, 0, [[0, 0, pitch], [0.54, 0, oak], [1.31, 0.49, oak],
    [1.34, 0.56, gold], [1.34, 0.65, pine], [0, 0.65, pine]], 16);
  for (let j = 0; j < 16; j++) {
    const a = j * Math.PI / 8, x = 1.27 * Math.sin(a), z = 1.27 * Math.cos(a);
    s.beam([x, 4.92, z], [0.058, 0.59, 0.058], oak);
    for (const y of [4.56, 5.42]) s.beam([x, y, z], [0.27, 0.078, 0.07], y > 5 ? pine : pitch,
      new THREE.Matrix4().makeRotationY(a));
  }
}

function furledSail(s, round, w) {
  // Hang a continuous fabric fold under the yard. Sweep its cross
  // section down in the middle and gather it at each rope binding.
  for (const sign of [-1, 1]) {
    const x = sign * (w - 0.142);
    s.beam([x, 1.81, 0], [0.115, 1.81, 0.119], pitch);
    s.beam([x, 0.31, 0], [0.137, 0.31, 0.14], iron);
    line(s, [x, 2.63, 0], [x - sign * 0.73, 3.49, 0], 0.073, pine);
  }
  s.beam([0, 3.51, 0], [w, 0.128, 0.149], oak);
  const folds = Math.max(2, Math.round(w / 1.35)), n = folds * 8;
  function point(i, j) {
    const u = i / n, a = j * Math.PI / 4, depth = 0.123 + 0.485 * Math.sin(i % 8 * Math.PI / 8);
    return [(2 * u - 1) * (w - 0.17), 3.411 - depth * (1 - Math.cos(a)), 0.229 * Math.sin(a)];
  }
  for (let i = 0; i < n; i++) {
    if (!(i % 8)) s.beam([point(i, 0)[0], 3.391, 0], [0.049, 0.26, 0.24], rope);
    for (let j = 0; j < 8; j++) {
      const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1);
      const tint = j === 2 || j === 5 ? seam : linen;
      s.tri(a, c, b, tint); s.tri(c, a, d, tint);
    }
  }
  s.beam([w - 0.17, 3.391, 0], [0.049, 0.26, 0.24], rope);
}

function helmStand(s, round) {
  s.beam([0, 0.086, 0], [0.62, 0.086, 0.423], pitch);
  s.beam([0, 0.701, 0], [0.129, 0.632, 0.11], oak);
  const tilt = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  round(s, 0, 1.166, 0.249, [[0.46, -0.058, oak], [0.53, -0.058, pine], [0.53, 0.058, gold],
    [0.46, 0.058, oak], [0.46, -0.058, pitch]], 16, tilt);
  for (let i = 0; i < 4; i++) s.beam([0, 1.166, 0.249], [0.69, 0.039, 0.04], pine,
    new THREE.Matrix4().makeRotationZ(Math.PI * i / 4));
  round(s, 0, 1.166, 0, [[0, 0, iron], [0.116, 0, iron], [0.115, 0.329, gold], [0, 0.34, gold]], 8, tilt);
}

function bronzeVent(s, round) {
  s.beam([0, 0.36, 0], [0.63, 0.36, 0.591], pitch);
  for (let i = -3; i <= 3; i++) s.beam([0, 0.74, i * 0.151], [0.58, 0.032, 0.038], gold);
  for (const sign of [-1, 1]) {
    s.beam([sign * 0.565, 0.747, 0], [0.071, 0.072, 0.615], iron);
    round(s, sign * 0.481, 0.75, 0, [[0.061, 0, oak], [0.061, 0.21, gold], [0.097, 0.26, gold], [0, 0.26, oak]], 7);
  }
}

function cargoHatch(s) {
  for (const x of [-1.54, 1.54]) s.beam([x, 0.517, 0], [0.62, 0.517, 0.641], oak);
  for (const y of [0.16, 0.51, 0.86]) s.beam([0, y, 0], [0.927, 0.098, 0.62], pine);
  for (const x of [-2.12, -0.92, 0.92, 2.12])
    s.beam([x, 0.557, 0], [0.085, 0.557, 0.701], iron);
}

// Low shoals on the wreck sea. Alternate the dark back and pale belly
// around a tapered spindle, then split the tail into two fins.
function fishBank(s, round, w, pose) {
  const back = new THREE.Color(0x284452), belly = new THREE.Color(0x93a6a7);
  const fin = new THREE.Color(0x566879), eye = new THREE.Color(0x171924);
  const n = Math.round(w / 0.75);
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) {
    const a = (j % 2 ? Math.PI : 0) + Math.sin(i + j * 7 + pose) * 0.61;
    const x = i * 1.5 + 0.75 - w + (j % 2 ? 0.28 : -0.28);
    const z = (Math.floor(j / 2) - 1) * 0.413;
    const y = 0.031 + (j === 2 || j === 3 ? 0.152 : 0.041);
    const point = (u, v, d) => [x + u * Math.cos(a) - d * Math.sin(a), y + v, z + u * Math.sin(a) + d * Math.cos(a)];
    const nose = point(0.389, 0, 0), tail = point(-0.279, 0, 0);
    const ring = [point(0.073, 0.129, 0), point(0.073, 0, 0.129), point(0.073, -0.11, 0), point(0.073, 0, -0.129)];
    for (let k = 0; k < 4; k++) {
      const u = ring[k], v = ring[(k + 1) % 4], tint = k === 1 || k === 2 ? belly : back;
      s.tri(nose, u, v, k === 0 ? fin : tint);
      s.tri(tail, v, u, tint);
    }
    for (const side of [-1, 1]) {
      const end = point(-0.406, 0.054, side * 0.12), mid = point(-0.358, 0.022, 0);
      s.tri(tail, mid, end, fin); s.tri(tail, end, mid, fin);
    }
    s.beam(point(0.25, 0.053, 0), [0.024, 0.021, 0.024], eye);
  }
}

function quayBanister(s, round, w, pose, style, d) {
  const x = pose === 52 ? 0.41 : -0.41;
  const z = d - 0.136;
  for (const sign of [-1, 1]) {
    const h = 1.15 - 0.21 * sign;
    s.beam([x, h / 2, sign * z], [0.112, h / 2, 0.112], pitch);
    s.beam([x, h - 0.12, sign * z], [0.126, 0.045, 0.126], gold);
  }
  for (const y of [0.27, 0.68, 1.15])
    line(s, [x, y + 0.21, -z], [x, y - 0.21, z], y > 1 ? 0.091 : 0.057, y > 1 ? pine : oak);
}

function railCap(s, round, w, pose, style) {
  const end = style === 'sternTip';
  for (const sign of [-1, 1]) {
    const x = end ? -0.59 : sign * (w - 0.107), z = end ? sign * 1.398 : 0.59;
    s.beam([x, 0.534, z], [0.099, 0.534, 0.099], pitch);
    s.beam([x, 0.81, z], [0.108, 0.052, 0.108], iron);
  }
  for (const y of [0.155, 0.439, 0.721, 1.01]) {
    s.beam([end ? -0.59 : 0, y, end ? 0 : 0.59], end ? [0.081, 0.064, 1.5] : [w, 0.064, 0.081],
      y > 1 ? pine : oak);
  }
}

function quaySteps(s, round, w, pose, style, d) {
  for (const x of [-0.49, 0.49]) s.beam([x, 0.063, 0], [0.067, 0.063, d], pitch);
  for (let z = -d + 0.196; z < d; z += 0.375)
    s.beam([0, 0.134, z], [0.548, 0.062, 0.088], pine);
}

function quayLight(s, round, w, pose) {
  const side = pose === 5 ? 1 : -1;
  s.beam([0, 1.19, 0], [0.075, 1.19, 0.077], iron);
  s.beam([side * 0.231, 2.36, 0], [0.331, 0.062, 0.071], iron);
  line(s, [0, 1.93, 0], [side * 0.342, 2.36, 0], 0.037, iron);
  round(s, 0, 0, 0, [[0, 0, iron], [0.211, 0, iron], [0.154, 0.32, gold], [0.102, 0.34, iron]], 8);
  round(s, side * 0.457, 0, 0, [[0, 1.66, pitch], [0.196, 1.74, iron], [0.141, 1.81, linen],
    [0.159, 2.085, gold], [0.204, 2.134, iron], [0.04, 2.274, iron], [0.04, 2.36, gold]], 6);
}

function mooredSkiff(s) {
  s.beam([0, 0.083, 0], [0.398, 0.084, 1.123], pitch);
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const h = 0.147 + j * 0.151, x = sign * (0.42 + 0.07 * j), c = j === 3 ? pine : oak;
      s.beam([x, h, 0], [0.069, 0.081, 0.812], c);
      for (const z of [-1, 1]) line(s, [x, h, z * 0.79], [0, h, z * (1.152 + 0.081 * j)], 0.083, c);
    }
    s.beam([0, 0.496, sign * 0.501], [0.588, 0.047, 0.149], pine);
  }
}

export const shipModels = { squareRig, hullCourse, shipBulwark, deckGrating, deckCargo: cargo, sternLocker: cargo,
  boundSpar, foreRig, watchBasket, furledSail, helmStand, bronzeVent, cargoHatch, quaySteps, quayLight, mooredSkiff,
  quayBanister, railCap, sternTip: railCap, fishBank, quayCounter };
