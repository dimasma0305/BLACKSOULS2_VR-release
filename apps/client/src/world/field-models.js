import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const dark = rgb(0x392418), timber = rgb(0x78502f), cut = rgb(0xb18551), rope = rgb(0xb99d68);
const brass = rgb(0xc19a54), black = rgb(0x211f25), metal = rgb(0x41444d), blade = rgb(0xb5b3ae);
const snow = rgb(0xe2edf7), ice = rgb(0x93afd4), blue = rgb(0x58729a), stone = rgb(0x88867d);
const zTurn = a => new THREE.Matrix4().makeRotationZ(a);
const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const along = zTurn(-Math.PI / 2);

function frostVine(s, pose) {
  const n = pose === 2 ? 6 : 3;
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? -1 : 1, y = 0.18 + i * 0.347;
    s.beam([0, y, 0.085], [0.041, 0.205, 0.048], ice, zTurn(side * 0.387));
    s.beam([side * 0.261, y + 0.027, 0.115], [0.036, 0.279, 0.042], blue, zTurn(-side * 0.778));
    s.beam([side * 0.435, y + 0.315, 0.143], [0.027, 0.132, 0.033], snow, zTurn(side * 0.184));
    s.beam([side * 0.284, y + 0.163, 0.193], [0.023, 0.124, 0.032], ice,
      new THREE.Matrix4().makeRotationX(0.754));
  }
}

function ridgeTent(s) {
  // The canvas belongs to the same A-frame as the pegs, including
  // the open entrance. Keep the ridge inside the two-tile footprint.
  for (const side of [-1, 1]) {
    const angle = -side * Math.atan2(1.31, 2.15);
    for (const z of [-1.32, 1.32])
      s.beam([-side * 0.605, 1.16, z], [0.048, 1.334, 0.052], timber, zTurn(angle));
    for (let i = -2; i <= 2; i++) {
      const z = i * 0.511;
      s.beam([-side * 0.673, 1.09, z], [0.057, 1.238, 0.257], i % 2 ? ice : snow, zTurn(angle));
      s.beam([-side * 1.289, 0.061, z], [0.087, 0.061, 0.255], blue);
      if (i % 2 === 0) {
        s.beam([-side * 0.7, 1.136, z], [0.026, 1.242, 0.026], rope, zTurn(angle));
        s.beam([-side * 1.388, 0.147, z], [0.038, 0.147, 0.044], dark);
      }
    }
  }
  for (const end of [-1, 1]) {
    const z = end * 1.237, h = end === 1 ? 1.14 : 0.044, w = end === 1 ? 0.607 : 1.25;
    const tri = [[-w, h, z], [w, h, z], [0, 2.123, z]];
    s.tri(...tri, snow);
    s.tri(...tri.reverse(), ice);
  }
  s.beam([0, 2.157, 0], [0.066, 0.063, 1.481], timber);
  s.beam([0, 2.217, 0], [0.092, 0.049, 1.283], snow);
  s.beam([0, 0.026, 0], [1.16, 0.024, 1.24], dark);
}

function snowHoist(s, pose, round) {
  // Only the two right-hand columns support the hoist. The basket
  // hangs over the approach, leaving the route underneath it open.
  for (const side of [-1, 1]) {
    const z = side * 0.475;
    s.beam([0.74, 0.116, z], [1.321, 0.116, 0.126], dark);
    for (const sign of [-1, 1])
      s.beam([0.74 + sign * 0.48, 1.37, z], [0.121, 1.329, 0.09], timber, zTurn(sign * 0.36));
    s.beam([0.74, 2.6, z], [0.664, 0.101, 0.126], dark);
    s.beam([0.74, 2.718, z], [0.685, 0.033, 0.135], snow);
  }
  round(s, 0.74, 1.54, -0.599, [[0, 0, dark], [0.386, 0, timber], [0.386, 1.19, cut], [0, 1.19, dark]], 12, face);
  s.beam([0.13, 3.01, 0], [2.23, 0.113, 0.165], timber, zTurn(-0.52));
  s.beam([0.188, 3.123, 0], [2.203, 0.047, 0.178], snow, zTurn(-0.52));
  s.beam([-1.64, 3.426, 0], [0.029, 0.59, 0.028], rope);
  round(s, -1.64, 1.93, 0, [[0, 0, dark], [0.218, 0, dark], [0.366, 0.165, timber],
    [0.36, 0.399, cut], [0.377, 0.428, metal], [0.32, 0.449, dark], [0, 0.359, dark]], 10);
  for (const side of [-1, 1]) s.beam([-1.64 + side * 0.158, 2.611, 0],
    [0.021, 0.319, 0.022], rope, zTurn(side * 0.551));
}

function spire(s, pose, round) {
  round(s, 0, 0, 0, [[0, 0, stone], [0.69, 0, dark], [0.69, 0.21, stone], [0.584, 0.29, stone],
    [0.584, 2.035, stone], [0.653, 2.11, metal], [0.686, 2.283, metal],
    [0.734, 2.298, ice], [0.58, 2.68, snow], [0.097, 4.332, ice], [0, 4.58, snow]], 12);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    s.beam([Math.sin(a) * 0.566, 1.435, Math.cos(a) * 0.566], [0.094, 0.298, 0.017],
      black, new THREE.Matrix4().makeRotationY(a));
  }
}

function twinLantern(s, pose, round) {
  round(s, 0, 0, 0, [[0, 0, metal], [0.206, 0, black], [0.196, 0.219, metal], [0.073, 0.376, black],
    [0.058, 2.766, metal], [0.129, 2.817, brass], [0.045, 2.912, metal], [0, 3.09, brass]], 10);
  for (const side of [-1, 1]) {
    const x = side * 0.486;
    s.beam([x / 2, 2.694, 0], [0.275, 0.039, 0.043], metal, zTurn(0.317 * side));
    round(s, x, 2.131, 0, [[0, 0, metal], [0.156, 0.143, metal], [0.209, 0.47, rgb(0xe0bc68)],
      [0.238, 0.482, black], [0.048, 0.687, metal], [0, 0.762, brass]], 6);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      s.beam([x + 0.156 * Math.cos(a), 2.442, 0.156 * Math.sin(a)], [0.017, 0.178, 0.017], black);
    }
  }
}

function villageClock(s, pose, round) {
  s.beam([0, 1.86, 0], [1.014, 1.86, 0.669], stone);
  for (const z of [-0.91, 0.91]) {
    const tri = [[-1.184, 3.75, z], [1.184, 3.75, z], [0, 4.718, z]];
    s.tri(...tri, timber);
    s.tri(...tri.reverse(), dark);
  }
  for (const x of [-1, 1]) {
    s.beam([x * 0.987, 1.878, 0], [0.113, 1.875, 0.745], metal);
    s.beam([x * 0.605, 4.236, 0], [0.875, 0.087, 0.961], rgb(0x983727), zTurn(-x * 0.673));
  }
  for (const y of [0.156, 1.15, 2.009, 3.749]) s.beam([0, y, 0], [1.18, 0.116, 0.818], metal);
  s.beam([0, 1.027, 0.685], [0.41, 0.765, 0.056], dark);
  round(s, 0, 2.892, 0.69, [[0, 0, black], [0.704, 0, black], [0.703, 0.11, brass],
    [0.617, 0.139, brass], [0.6, 0.131, rgb(0xe6ddbb)], [0, 0.132, snow]], 24, face);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    s.beam([0.512 * Math.sin(a), 2.892 + 0.512 * Math.cos(a), 0.827], [0.028, 0.065, 0.011], black, zTurn(-a));
  }
  s.beam([0, 3.104, 0.851], [0.022, 0.229, 0.014], black);
  s.beam([-0.131, 2.959, 0.858], [0.155, 0.035, 0.018], black, zTurn(-0.47));
}

function fallenTrunk(s, pose, round) {
  round(s, -1.43, 0.395, 0, [[0, 0, cut], [0.207, 0, rope], [0.282, 0.021, cut],
    [0.38, 0, dark], [0.4, 0.39, timber], [0.348, 2.36, dark], [0.311, 2.666, timber],
    [0.223, 2.637, cut], [0, 2.682, rope]], 11, along);
  for (let i = 0; i < 9; i++) {
    const a = i * Math.PI * 2 / 9, length = 1.17 + (i % 3) * 0.109;
    s.beam([length - 1.32, 0.392 + 0.356 * Math.cos(a), 0.355 * Math.sin(a)],
      [length, 0.034, 0.044], i % 2 ? dark : timber, new THREE.Matrix4().makeRotationX(a));
  }
  s.beam([0.292, 0.797, 0], [0.087, 0.216, 0.083], dark, zTurn(-0.641));
}

function cutStump(s, pose, round, high = 0.68) {
  round(s, 0, 0, 0, [[0, 0, dark], [0.641, 0, dark], [0.469, 0.291, timber], [0.412, high, dark],
    [0.335, high + 0.014, cut], [0.231, high + 0.017, rope], [0, high + 0.018, cut]], 11);
  for (let j = 0; j < 6; j++) {
    const a = j * Math.PI / 3;
    s.beam([0.453 * Math.cos(a), 0.187, -0.453 * Math.sin(a)], [0.28, 0.098, 0.085],
      timber, new THREE.Matrix4().makeRotationY(a).multiply(zTurn(-0.409)));
  }
}

function lostKnife(s) {
  const rot = new THREE.Matrix4().makeRotationY(-0.64);
  s.beam([0, 0.067, 0], [0.292, 0.033, 0.124], blade, rot);
  s.beam([-0.31, 0.065, -0.231], [0.125, 0.031, 0.081], blade, rot.clone().multiply(zTurn(0.129)));
  s.beam([0.24, 0.069, 0.178], [0.036, 0.065, 0.156], brass, rot);
  s.beam([0.421, 0.071, 0.314], [0.191, 0.063, 0.07], black, rot);
  s.beam([-0.112, 0.099, -0.168], [0.215, 0.005, 0.036], rgb(0x801b26), rot);
}

function boardPost(s, pose) {
  const side = pose === 44 ? -1 : 1;
  const wood = rgb(0x583335);
  s.beam([side * 0.381, 0.985, 0], [0.107, 0.985, 0.119], wood);
  s.beam([side * 0.381, 0.126, 0], [0.149, 0.124, 0.156], dark);
  s.beam([0, 1.135, 0.134], [0.75, 0.658, 0.088], dark);
  for (const y of [0.528, 1.744]) s.beam([0, y, 0.226], [0.75, 0.064, 0.038], wood);
  s.beam([side * 0.683, 1.134, 0.224], [0.066, 0.603, 0.033], wood);
  for (const x of [-0.316, 0.316]) {
    s.beam([x - side * 0.041, 1.2, 0.23], [0.242, 0.341, 0.011], rgb(0xddc291));
    for (let i = 0; i < 5; i++) s.beam([x - side * 0.041, 1.444 - i * 0.104, 0.246],
      [i === 4 ? 0.102 : 0.193, 0.017, 0.006], dark);
    s.beam([x - side * 0.041, 0.705, 0.244], [0.189, 0.028, 0.016], brass);
  }
}

function boardCrest(s) {
  const oak = rgb(0x70413b);
  s.beam([0, 1.875, 0.114], [1.535, 0.107, 0.157], dark);
  for (const side of [-1, 1]) {
    s.beam([side * 1.03, 1.984, 0.118], [0.523, 0.056, 0.183], oak);
    s.beam([side * 0.271, 2.093, 0.12], [0.314, 0.064, 0.178], oak, zTurn(-side * 0.447));
    s.beam([side * 1.396, 1.884, 0.26], [0.048, 0.048, 0.034], brass);
  }
  s.beam([0, 2.01, 0.121], [0.271, 0.093, 0.123], dark);
  s.beam([0, 2.118, 0.237], [0.079, 0.079, 0.041], brass, zTurn(0.785));
}

function tideIdol(s, pose, round) {
  const silver = rgb(0x99939d), tarnish = rgb(0x484453);
  round(s, 0, 0, 0, [[0, 0, black], [0.663, 0, black], [0.662, 0.163, tarnish],
    [0.595, 0.219, silver], [0.601, 0.286, tarnish], [0.536, 0.34, silver],
    [0.284, 0.428, tarnish], [0.18, 1.072, tarnish], [0.275, 1.396, silver],
    [0.131, 1.468, tarnish], [0.127, 1.539, silver], [0.182, 1.651, silver],
    [0.152, 1.828, silver], [0, 1.883, tarnish]], 12);
  for (const side of [-1, 1]) {
    s.beam([side * 0.311, 1.291, 0], [0.078, 0.188, 0.079], silver, zTurn(side * 0.52));
    s.beam([side * 0.48, 1.251, 0], [0.064, 0.147, 0.073], silver, zTurn(-side * 0.74));
    s.beam([side * 0.151, 1.779, 0], [0.037, 0.128, 0.042], tarnish, zTurn(-side * 0.63));
    s.beam([side * 0.061, 1.704, 0.159], [0.028, 0.014, 0.02], black);
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 2 * Math.PI / 7;
    s.beam([Math.sin(a) * 0.303, 0.626, Math.cos(a) * 0.303], [0.101, 0.316, 0.094],
      tarnish, new THREE.Matrix4().makeRotationY(a).multiply(new THREE.Matrix4().makeRotationX(-0.531)));
  }
  s.beam([0.559, 1.335, 0.067], [0.034, 0.86, 0.036], silver);
  for (const x of [0.46, 0.655]) s.beam([x, 2.067, 0.066], [0.019, 0.114, 0.023], silver);
  s.beam([0.559, 1.967, 0.067], [0.112, 0.021, 0.021], silver);
}

function shutter(s) {
  const glass = rgb(0x6e9fc1);
  s.beam([0, 1.896, 0.028], [0.364, 0.874, 0.04], glass);
  for (let j = -1; j <= 1; j++) for (const sign of [-1, 1])
    s.beam([0, 1.899 + j * 0.55, 0.079], [0.023, 0.437, 0.017], metal, zTurn(sign * 0.88));
  for (const sign of [-1, 1]) {
    s.beam([0.381 * sign, 1.894, 0.096], [0.046, 0.907, 0.058], dark);
    for (let i = 0; i < 3; i++)
      s.beam([sign * (0.471 + i * 0.109), 1.89, 0.112 + i * 0.039], [0.052, 0.838, 0.043], timber);
    for (const y of [1.24, 2.55]) s.beam([sign * 0.554, y, 0.229], [0.174, 0.033, 0.026], metal);
  }
  for (const y of [0.974, 2.817]) s.beam([0, y, 0.115], [0.502, 0.052, 0.109], dark);
}

function stakeGate(s, pose, round) {
  for (const x of [-0.558, -0.186, 0.186, 0.558]) {
    round(s, x, 0, 0, [[0, 0, dark], [0.18, 0, dark], [0.187, 0.116, timber],
      [0.183, 2.136, timber], [0.168, 2.215, cut], [0, 2.542, cut]], 9);
  }
  for (const y of [0.407, 1.863]) for (const z of [-0.187, 0.187]) {
    s.beam([0, y, z], [0.749, 0.081, 0.049], dark);
    for (const x of [-0.548, 0.548]) s.beam([x, y, z * 1.26], [0.028, 0.028, 0.012], metal);
  }
}

function blueRail(s) {
  const enamel = rgb(0x44668d);
  for (let i = -3; i <= 3; i++)
    s.beam([i * 0.239, 0.481, 0], [0.031, 0.481, 0.031], enamel);
  for (const y of [0.071, 0.94]) s.beam([0, y, 0], [0.75, 0.038, 0.062], enamel);
}

function balconyRail(s, frame, round) {
  const enamel = rgb(0x285085), gloss = rgb(0x6196bc), edge = 0.69;
  const side = frame === 146 || frame === 154 ? -1 : frame === 148 || frame === 156 ? 1 : 0;
  const run = (along, offset) => {
    for (let i = -3; i <= 3; i++) {
      const u = i * 0.226;
      s.beam(along ? [offset, 0.47, u] : [u, 0.47, offset], [0.023, 0.47, 0.023], enamel);
    }
    for (const y of [0.088, 0.91, 0.958]) {
      const h = y > 0.94 ? 0.012 : 0.036;
      s.beam(along ? [offset, y, 0] : [0, y, offset], along ? [0.051, h, 0.75] : [0.75, h, 0.051],
        y > 0.94 ? gloss : enamel);
    }
  };
  if (side) run(true, side * edge);
  if (frame !== 146 && frame !== 148) run(false, edge);
  if (![134, 146, 148].includes(frame)) {
    const x = (side || (frame === 133 || frame === 138 ? -1 : frame === 132 || frame === 135 || frame === 140 ? 1 : 0)) * edge;
    round(s, x, 0, edge, [[0.076, 0, enamel], [0.052, 0.96, enamel], [0.081, 1.008, gloss],
      [0.05, 1.079, enamel], [0, 1.117, gloss]], 6);
  }
}

function pondRail(s) {
  const patina = rgb(0x385053), light = rgb(0x678080);
  s.beam([0, 0.017, 0], [0.238, 0.132, 0.75], black);
  for (const y of [0.244, 0.966]) {
    s.beam([0, y, 0], [0.094, 0.068, 0.75], patina);
    s.beam([0, y + 0.061, 0], [0.105, 0.013, 0.75], light);
  }
  for (const z of [-0.54, 0.54]) s.beam([0, 0.61, z], [0.045, 0.36, 0.044], patina);
  s.beam([0, 0.656, 0], [0.138, 0.58, 0.138], patina);
  for (const y of [0.173, 1.156]) {
    s.beam([0, y, 0], [0.201, 0.088, 0.201], black);
    s.beam([0, y + 0.085, 0], [0.188, 0.029, 0.188], light);
  }
}

// Heights are evaluated at the shared joints, including where the two
// trestles start. Each span has closed ends and owns its own clamps.
function cable(s, y0, z0, y1, z1, radius, color, x = 0) {
  const tilt = new THREE.Matrix4().makeRotationX(Math.atan2(y0 - y1, z1 - z0));
  s.beam([x, (y0 + y1) / 2, (z0 + z1) / 2], [radius, radius, Math.hypot(y1 - y0, z1 - z0) / 2], color, tilt);
}

// Broken courses of blue-green stone. Stagger the joints and vary the
// bearing of each block, with a pale chipped lip on the exposed edges.
function masonry(s, wide) {
  const shades = [0x4d6365, 0x6c8c8c, 0x829d9a, 0x536b73, 0x445359, 0x729594].map(rgb);
  const lip = rgb(0x9eb1a9);
  let n = 0;
  const block = (x, y, z, w, h, d, angle, tilt) => {
    const rot = new THREE.Matrix4().makeRotationY(angle).multiply(zTurn(tilt));
    s.beam([x, y, z], [w, h, d], shades[n++ % shades.length], rot);
    const offset = new THREE.Vector3(-w * 0.21, h, d * 0.91).applyMatrix4(rot);
    s.beam([x + offset.x, y + offset.y, z + offset.z], [w * 0.63, 0.009, 0.018], lip, rot);
  };
  for (let row = 0; row < (wide ? 4 : 2); row++) {
    const count = (wide ? 5 : 2) - row;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 0.526, y = 0.157 + row * 0.295;
      const turn = Math.sin(i * 29 + row * 19 + 1);
      block(x, y, -0.233 + turn * 0.07, 0.263, 0.166, 0.214, turn * 0.69, turn * 0.31);
      if (row < 2 || i === 1) block(x + turn * 0.071, y - 0.041, 0.212, 0.236, 0.153, 0.171, -turn, turn * 0.55);
    }
  }
  for (const side of [-1, 1]) {
    block(side * (wide ? 0.93 : 0.35), 0.19, 0.47, 0.207, 0.105, 0.117, side * 0.43, -side * 0.83);
    block(side * 0.093, 0.073, 0.526, 0.086, 0.067, 0.083, 0.49, 0.2);
  }
}

function tetherRail(s, pose, round) {
  const post = pose === 218 || pose === 222;
  const h = post ? 2.31 : 1.197;
  s.beam([0, -0.052, 0], [0.75, 0.09, 0.188], dark);
  s.beam([0, 0.055, 0], [0.75, 0.046, 0.201], cut);
  // End sockets are deeper and have an iron shoe at the bank.
  const r = post ? 0.185 : 0.077;
  round(s, 0, 0, 0, [[0, -0.142, dark], [r, -0.142, dark], [r, 0.24, metal],
    [r * 0.93, 0.26, timber], [r * 0.9, h, timber], [r * 0.91, h + 0.052, cut], [0, h + 0.052, cut]], 8);
  if (post) {
    for (const y of [1.93, 2.062, 2.291]) s.beam([0, y, 0], [0.171, 0.049, 0.171], metal);
  }
  for (const y of [0.394, 1.08]) {
    const sag = (pose === 220 || pose === 236) ? 0.087 : 0.05;
    const line = (a, b, low, high) => {
      const length = Math.hypot(b - a, high - low);
      s.beam([(a + b) / 2, (low + high) / 2, 0], [length / 2 + 0.004, 0.038, 0.033], rope,
        zTurn(Math.atan2(high - low, b - a)));
    };
    // Every section terminates at the same height, independent of pose.
    line(-0.75, 0, y, y - sag);
    line(0, 0.75, y - sag, y);
    for (const d of [-0.05, 0, 0.05]) {
      const offset = d + y - sag;
      round(s, 0, offset, 0, [[r, -0.026, timber], [r + 0.022, -0.014, rope],
        [r + 0.022, 0.012, rope], [r, 0.026, cut]], 8);
    }
  }
  for (const x of [-0.51, 0.51]) s.beam([x, 0.566, 0], [0.031, 0.493, 0.034], timber);
}

function mistBank(s, pose, round) {
  const shade = rgb(0xabc6d6), body = rgb(0xdeeaf0), white = rgb(0xfffdfa);
  function puff(x, z, y, r, h) {
    round(s, x, y, z, [[0, -h, shade], [0.73 * r, -h * 0.78, shade], [r, -h * 0.11, body],
      [0.92 * r, h * 0.41, body], [0.59 * r, h * 0.84, white], [0, h, white]], 9);
  }
  puff(0, 0, 0.443, 1.112, 0.363);
  for (let j = 0; j < 7; j++) {
    const a = j * 2 * Math.PI / 7 + pose * 1.7;
    const h = 0.283 + (j * 3 + pose) % 5 * 0.051;
    puff(Math.cos(a) * 0.941, Math.sin(a) * 0.867, h + 0.097, h + 0.115, h);
  }
  puff(0.261 * Math.cos(pose), 0.243 * Math.sin(pose), 0.689, 0.712, 0.512);
}

function ropeSpan(s, pose, round) {
  const line = d => 1.28 + 0.022 * Math.max(0, d) ** 2;
  const high = line(Math.abs(pose)), low = line(Math.abs(pose) - 1);
  const start = pose < 0 ? high : low, end = pose > 0 ? high : low;
  const height = (start + end) / 2;
  s.beam([0, -0.076, 0], [0.25, 0.089, 0.75], timber);
  s.beam([0, 0.497, 0], [0.067, 0.524, 0.063], cut);
  for (const y of [0.413, 0.93]) s.beam([0, y, 0], [0.042, 0.044, 0.75], rope);
  for (const y of [0.069, 0.899, 1.006]) s.beam([0, y, 0], [0.083, 0.033, 0.079], dark);
  round(s, 0, 0.995, 0, [[0.113, 0, ice], [0.086, 0.079, snow], [0, 0.099, snow]], 7);
  cable(s, start, -0.75, end, 0.75, 0.052, rope);
  s.beam([0, (height + 1) / 2, 0], [0.023, (height - 1) / 2, 0.022], brass);
  s.beam([0, height, 0], [0.071, 0.083, 0.064], metal);
}

function snowTrestle(s, pose, round) {
  const half = 3.96, approach = -Math.sign(pose);
  for (const x of [-half, half]) {
    round(s, x, 0, 0, [[0.297, 0, dark], [0.26, 0.42, timber], [0.222, 4.89, cut],
      [0.264, 5.02, dark], [0.278, 5.098, snow], [0, 5.21, snow]], 9);
    for (const y of [0.34, 0.46, 3.81, 3.93, 4.636, 4.73, 4.82])
      round(s, x, y, 0, [[0.231, 0, dark], [0.295, 0.017, rope], [0.293, 0.071, cut], [0.212, 0.09, dark]], 10);
    cable(s, 4.36, 0, 3.48, approach * 2.25, 0.052, rope, x);
    for (const y of [0.413, 0.93]) cable(s, y, 0, y, approach * 2.25, 0.043, rope, x);
    cable(s, 3.72, 0, 0.154, -approach * 1.675, 0.136, timber, x);
    s.beam([x, 0.107, -approach * 1.675], [0.249, 0.107, 0.265], dark);
  }
  s.beam([0, 4.564, 0], [half + 0.372, 0.185, 0.158], timber);
  s.beam([0, 4.817, 0], [half + 0.415, 0.091, 0.192], snow);
  for (const side of [-1, 1]) {
    s.beam([side * (half - 0.535), 3.99, 0], [0.103, 0.698, 0.098], timber, zTurn(side * 0.857));
    for (let j = 0; j < 6; j++) {
      const x = side * (1.79 + j * 0.31);
      round(s, x, 4.77, 0.179, [[0, -0.24 - (j * 5 % 7) * 0.082, ice], [0.059, 0, snow], [0, 0, snow]], 5);
    }
  }
}

function counter(s, vertical = false) {
  const angle = new THREE.Matrix4().makeRotationY(vertical ? Math.PI / 2 : 0);
  const beam = (x, y, z, a, b, c, color) =>
    s.beam(vertical ? [z, y, -x] : [x, y, z], [a, b, c], color, angle);
  beam(0, 0.533, 0, 0.75, 0.449, 0.493, dark);
  for (const x of [-0.657, 0.657]) for (const z of [-0.484, 0.484])
    beam(x, 0.48, z, 0.078, 0.48, 0.076, timber);
  for (const y of [0.147, 0.854]) beam(0, y, 0, 0.75, 0.037, 0.517, cut);
  for (let i = -2; i <= 2; i++) beam(0, 0.987, i * 0.24, 0.75, 0.054, 0.119, timber);
}

function sofa(s, pose) {
  const linen = rgb(0xe4dfd5), edge = rgb(0xa7a39e);
  s.beam([0, 0.223, 0], [0.737, 0.153, 0.741], edge);
  s.beam([0, 0.443, 0], [0.723, 0.141, 0.721], linen);
  for (const x of [-0.621, 0.621]) for (const z of [-0.61, 0.61])
    s.beam([x, 0.069, z], [0.074, 0.069, 0.076], dark);
  if (pose < 80) s.beam([0, 0.728, -0.599], [0.742, 0.425, 0.141], linen);
  if (pose === 98) s.beam([0, 0.612, 0.606], [0.737, 0.276, 0.142], linen);
  else if (pose !== 77) {
    const side = (pose & 7) === 4 ? -1 : 1;
    s.beam([side * 0.608, 0.713, 0], [0.144, 0.423, 0.742], linen);
    if (pose >= 100) s.beam([0, 0.549, 0.607], [0.697, 0.216, 0.114], edge);
    if (pose < 80 || pose >= 100)
      s.beam([side * 0.302, 0.797, -0.142], [0.114, 0.264, 0.236], blue, zTurn(-side * 0.463));
  }
}

function cushion(s, pose) {
  const shade = rgb(pose === 22 ? 0xf4efe9 : pose === 15 ? 0x65acdf : 0x234c89);
  const corners = [[-0.414, 0.104, -0.414], [-0.366, 0.093, 0], [-0.414, 0.104, 0.414],
    [0, 0.093, 0.366], [0.414, 0.104, 0.414], [0.366, 0.093, 0], [0.414, 0.104, -0.414], [0, 0.093, -0.366]];
  for (const sign of [-1, 1]) {
    if (sign < 0) corners.reverse();
    for (let j = 0; j < corners.length; j++)
      s.tri([0, 0.119 + sign * 0.118, 0], corners[j], corners[(j + 1) % corners.length], shade);
  }
}

function wingRelief(s, pose, round) {
  round(s, 0, 0.084, 0.124, [[0, 0, stone], [0.269, 0.021, stone], [0.106, 0.641, blade],
    [0.173, 0.84, stone], [0.081, 0.909, blade], [0.126, 1.035, stone], [0, 1.186, blade]], 10);
  for (const side of [-1, 1]) {
    for (let j = 0; j < 5; j++) s.beam([side * (0.186 + 0.074 * j), 0.594 + 0.047 * j, 0.064],
      [0.049, 0.51 - j * 0.033, 0.044], j % 2 ? stone : blade, zTurn(-side * 0.4));
    s.beam([side * 0.13, 0.853, 0.26], [0.033, 0.182, 0.043], blade, zTurn(side * 0.64));
  }
}

function chocolate(s) {
  s.beam([0, 0.121, 0], [0.48, 0.121, 0.474], rgb(0x572b1e));
  s.beam([0, 0.266, 0], [0.401, 0.053, 0.399], rgb(0x803f2a));
}

function writingSet(s, pose, round, desk = false) {
  if (desk) counter(s);
  const y = desk ? 1.04 : 0;
  const paper = rgb(0xeddec3);
  s.beam([-0.146, y + 0.017, 0.041], [0.303, 0.014, 0.367], paper);
  for (let i = 0; i < 6; i++) s.beam([-0.146, y + 0.034, -0.197 + i * 0.08],
    [i === 5 ? 0.102 : 0.226, 0.003, 0.009], dark);
  round(s, 0.349, y, -0.177, [[0.103, 0, black], [0.117, 0.12, rgb(0x592759)],
    [0.072, 0.174, metal], [0.071, 0.207, brass], [0, 0.207, black]], 9);
  s.beam([0.438, y + 0.379, -0.177], [0.014, 0.214, 0.013], cut, zTurn(-0.431));
  s.beam([0.501, y + 0.509, -0.177], [0.043, 0.136, 0.017], paper, zTurn(-0.431));
}

function rockLedge(s, pose, round) {
  for (const [z, r, h] of [[-0.818, 0.651, 1.835], [0.127, 0.743, 1.207], [1.021, 0.463, 0.733]])
    round(s, 0, 0, z, [[0, 0, black], [r, 0, black], [r, 0.423 * h, rgb(0x494456)],
      [0.756 * r, 0.903 * h, rgb(0x655f72)], [0, h, rgb(0x746e82)]], 7);
}

function holdMast(s, pose, round) {
  // Four planked feet span the drum. Narrow the rear step between
  // the two aisles and leave the walking strip in front uncovered.
  for (const side of [-1, 1]) {
    s.beam([side * 1.943, 0.231, 1.49], [0.223, 0.231, 2.174], dark);
    s.beam([side * 0.973, 0.25, -2.02], [0.178, 0.25, 1.72], dark);
    for (let i = 0; i < 8; i++) s.beam([side * (0.181 + i * 0.359), 0.5, 1.49],
      [0.175, 0.12, 2.17], i % 2 ? timber : cut);
    for (const z of [0.3, 2.68]) {
      s.beam([1.07 * side, 1.21, z], [0.159, 1.012, 0.129], dark, zTurn(side * 0.721));
      s.beam([1.71 * side, 0.695, z], [0.27, 0.084, 0.215], metal);
    }
    for (const z of [-0.64, 3.62]) s.beam([side * 1.43, 0.292, z], [1.43, 0.292, 0.078], dark);
  }
  for (let i = -2; i <= 2; i++)
    s.beam([i * 0.55, 0.435, -2.2], [0.268, 0.138, 1.541], i % 2 ? cut : timber);
  round(s, 0, 0.61, 1.49, [[0.99, 0, dark], [0.99, 0.25, metal], [0.805, 0.38, dark],
    [0.745, 1.51, timber], [0.809, 1.55, metal], [0.809, 1.713, metal], [0.728, 1.78, dark],
    [0.594, 8.28, timber], [0.628, 8.32, metal], [0.628, 8.54, metal], [0, 8.54, cut]], 16);
  for (let i = 0; i < 5; i++) round(s, 0, 3.04 + i * 0.092, 1.49,
    [[0.69, 0, dark], [0.763, 0.032, rope], [0.75, 0.079, cut], [0.69, 0.097, dark]], 14);
}

function pierPost(s, lane, round) {
  const z = lane * 0.693;
  round(s, 0, -0.61, z, [[0, 0, dark], [0.151, 0, dark], [0.165, 1.554, timber],
    [0.178, 1.611, dark], [0.123, 1.635, cut], [0, 1.64, timber]], 10);
  for (const y of [0.18, 0.765]) {
    s.beam([0.377, y, z], [0.38, 0.058, 0.058], timber);
    round(s, 0, y - 0.07, z, [[0.156, 0, dark], [0.19, 0.03, rope], [0.19, 0.11, cut], [0.156, 0.15, rope]], 10);
  }
}

function deckCrate(s, bottles = false) {
  for (let j = 0; j < 4; j++) s.beam([0, 0.137 + j * 0.269, 0], [0.576, 0.131, 0.576], j % 2 ? timber : dark);
  for (const sign of [-1, 1]) {
    for (const x of [-0.532, 0.532]) s.beam([x, 0.554, 0.526 * sign], [0.085, 0.554, 0.087], cut);
    for (const y of [0.075, 1.045]) s.beam([0, y, sign * 0.57], [0.601, 0.067, 0.052], cut);
    s.beam([0, 0.54, sign * 0.587], [0.583, 0.072, 0.036], timber, zTurn(sign * 0.764));
  }
  if (!bottles) for (let j = 0; j < 6; j++)
    s.beam([0.19 * j - 0.475, 1.097, 0], [0.093, 0.032, 0.556], j % 2 ? cut : timber);
}

function bottleBox(s, pose, round) {
  deckCrate(s, true);
  for (const x of [-0.282, 0, 0.282]) round(s, x, 1.075, x / 2,
    [[0.128, 0, black], [0.127, 0.308, rgb(0x385339)], [0.06, 0.415, dark],
      [0.058, 0.592, metal], [0, 0.598, cut]], 8);
}

function rumCask(s, pose, round) {
  round(s, 0, 0, 0, [[0, 0, dark], [0.416, 0, timber], [0.469, 0.13, metal], [0.483, 0.19, metal],
    [0.541, 0.551, cut], [0.473, 0.94, timber], [0.473, 1.031, metal], [0.421, 1.15, dark],
    [0.376, 1.168, cut], [0, 1.168, timber]], 12);
}

function cinderCone(s, pose, round) {
  const ember = rgb(0xbb3219), lava = rgb(0xffac24);
  round(s, 0, 0, 0, [[0, 0, black], [1.29, 0, metal], [0.97, 0.381, stone], [0.651, 0.857, metal],
    [0.473, 1.398, black], [0.442, 1.447, ember], [0.348, 1.425, lava], [0.29, 1.277, ember],
    [0, 1.28, lava]], 13);
  for (let i = 0; i < 5; i++) {
    const a = 1.216 * i;
    const p = (r, h, d) => [r * Math.cos(a + d), h, r * Math.sin(a + d)];
    const v = p(0.51, 1.342, 0.07), w = p(0.679, 0.846, -0.014);
    s.tri(p(0.462, 1.435, -0.11), v, w, ember);
    s.tri(v, p(0.669, 0.849, 0.055), w, lava);
    s.tri(w, p(0.669, 0.849, 0.055), p(1.05, 0.334, 0.19), ember);
  }
}

const cream = rgb(0xffefcf), wafer = rgb(0xd59b50);
const sweets = [0x95bd22, 0xe1b016, 0xd44b19, 0xbf1175, 0x069abc, 0x5925b3].map(rgb);
function softServe(s, pose, round) {
  // The taper carries a rising, continuous ridge of piped cream.
  round(s, 0, 0, 0, [[0, 0, wafer], [0.609, 0, wafer], [0.646, 0.207, cream],
    [0.377, 1.033, cream], [0, 1.83, cream]], 16);
  for (let i = 0; i <= 48; i++) {
    const t = i / 48, a = 6.9 * Math.PI * t, r = 0.47 * (1 - t), w = 0.227 - 0.122 * t;
    round(s, r * Math.cos(a), 0.213 + t * 1.6, r * Math.sin(a),
      [[0, -w, wafer], [w, -w * 0.351, cream], [w, w * 0.373, cream], [0, w, snow]], 7);
  }
}

function macaron(s, pose, round) {
  const shell = rgb([0xe45e65, 0x9fd672, 0xf0ac62, 0x906c42][pose - 11]);
  const edge = shell.clone().multiplyScalar(0.65);
  round(s, 0, 0, 0, [[0, 0, edge], [0.424, 0, edge], [0.615, 0.129, shell],
    [0.638, 0.251, shell], [0.529, 0.258, edge], [0.547, 0.361, cream],
    [0.633, 0.386, edge], [0.604, 0.506, shell], [0.476, 0.643, shell], [0, 0.719, shell]], 18);
}

function ribbonCasket(s, pose) {
  for (const [y, h, color] of [[0.074, 0.074, dark], [0.384, 0.245, brass], [0.683, 0.066, cut]]) {
    s.beam([0, y, 0.13], [0.446, h, 1.17], color);
    s.beam([0, y, -0.758], [0.482, h, 0.606], color);
    for (const d of [-1, 1]) s.beam([d * 0.474, y, -0.442], [0.109, h, 0.678], color,
      new THREE.Matrix4().makeRotationY(-d * 0.177));
  }
  s.beam([0, 0.762, -0.032], [0.093, 0.021, 1.334], blade);
  s.beam([0, 0.764, -0.602], [0.612, 0.024, 0.109], blade);
  for (const d of [-1, 1]) s.beam([0.603 * d, 0.427, -0.602], [0.018, 0.36, 0.11], blade);
  if (pose === 49) s.beam([0, 0.838, -0.611], [0.172, 0.062, 0.187], sweets[3]);
}

function gingerbread(s, pose, round) {
  const n = pose < 195 ? 1 : pose === 195 ? 3 : 2;
  const scale = n === 1 ? 1 : n === 2 ? 0.77 : 0.59;
  for (let i = 0; i < n; i++) {
    const body = [wafer, rgb(0xc84f88), rgb(0x974fb9)][pose === 196 ? i : (pose - 192) % 3];
    const x = (i - (n - 1) / 2) * 0.684 * scale;
    const part = (dx, y, z, w, h, d, a = 0, c = body) =>
      s.beam([x + dx * scale, y * scale, z * scale], [w * scale, h * scale, d * scale], c, zTurn(a));
    part(0, 0.619, 0, 0.191, 0.292, 0.102);
    round(s, x, 1.077 * scale, 0, [[0, -0.104], [0.256, -0.104], [0.287, 0.065],
      [0.246, 0.104], [0, 0.104]].map(([r, h]) => [r * scale, h * scale, body]), 12, face);
    for (const d of [-1, 1]) {
      part(d * 0.154, 0.238, 0, 0.107, 0.212, 0.099, d * 0.335);
      part(d * 0.284, 0.677, 0, 0.102, 0.184, 0.098, d * 0.959);
      part(d * 0.082, 1.106, 0, 0.029, 0.035, 0.112, 0, dark);
      part(0, 0.621 + d * 0.077, 0, 0.033, 0.033, 0.109, 0, cream);
      part(d * 0.054, 0.989, 0, 0.062, 0.016, 0.109, d * 0.37, cream);
    }
  }
}

function fruitPop(s, pose, round) {
  const color = sweets[pose - 208];
  round(s, 0, 0, 0, [[0, 0, cut], [0.069, 0, cut], [0.069, 0.899, rope], [0, 0.899, rope]], 8);
  round(s, 0, 0.658, 0, [[0, 0, color], [0.318, 0.091, color], [0.446, 0.324, color],
    [0.45, 1.336, color], [0.35, 1.583, color], [0.192, 1.713, color], [0, 1.735, color]], 14);
  for (const d of [-1, 1]) s.beam([-0.18, 1.746, d * 0.409], [0.025, 0.213, 0.017], cream);
}

function jellyBean(s, pose, round) {
  const color = [sweets[0], sweets[1], rgb(0xbe1941), sweets[3], sweets[4], stone][pose - 224];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    round(s, t * 0.632 - 0.316, 0.279 + 0.421 * t * t, 0, [[0, -0.279, color],
      [0.193, -0.198, color], [0.279, 0, color], [0.192, 0.197, color], [0, 0.279, color]], 10);
  }
}

export const fieldModels = { cinderCone, softServe, macaron, ribbonCasket, gingerbread, fruitPop, jellyBean,
  balconyRail, pondRail, ropeSpan, snowTrestle, mistBank, tetherRail, tetherPost: tetherRail,
  fallenMasonry: s => masonry(s, true), brokenBlocks: s => masonry(s, false),
  looseBlocks(s) {
    for (let i = -4; i <= 4; i++) {
      const angle = Math.cos(i * 5);
      s.beam([i * 0.286, 0.067, -0.27 + angle * 0.19], [0.141, 0.087, 0.163],
        rgb(i % 2 ? 0x6c8c8c : 0x4d6365), new THREE.Matrix4().makeRotationY(angle));
    }
  },
  ridgeTent, snowHoist, spire, twinLantern, villageClock, lostKnife, fallenTrunk,
  boardPost, boardCrest, frostVine, holdMast, pierPost, tideIdol, shutter, stakeGate, blueRail, rockLedge,
  writingDesk: (s, pose, round) => writingSet(s, pose, round, true),
  writingSet: (s, pose, round) => writingSet(s, pose, round),
  counterEnd: s => counter(s, true), counterBay: s => counter(s),
  sofaLeft: sofa, sofaRight: sofa, sofaBay: sofa, sofaCorner: sofa, sofaEnd: sofa, cushion, wingRelief, chocolate,
  stakeReturn: (s, pose, round) => {
    for (const z of [-0.558, -0.186, 0.186, 0.558])
      round(s, 0, 0, z, [[0, 0, dark], [0.184, 0, dark], [0.184, 2.136, timber],
        [0.168, 2.215, cut], [0, 2.542, cut]], 9);
    for (const y of [0.407, 1.863]) s.beam([0, y, 0], [0.21, 0.081, 0.75], dark);
    if (pose === 165 || pose === 141) {
      const side = pose === 165 ? -1 : 1;
      for (const x of [0.342, 0.608]) round(s, side * x, 0, 0,
        [[0, 0, dark], [0.158, 0, dark], [0.161, 2.132, timber], [0, 2.51, cut]], 9);
      for (const y of [0.407, 1.863]) s.beam([side * 0.377, y, 0], [0.373, 0.083, 0.217], dark);
    }
  },
  brokenTrunk: (s, pose, round) => cutStump(s, pose, round, 1.644),
  cutStump: (s, pose, round) => cutStump(s, pose, round), deckCrate: s => deckCrate(s), bottleBox, rumCask };
