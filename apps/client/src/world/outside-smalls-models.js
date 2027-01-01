import * as THREE from 'three';

const [straw, gold, chaff, cord, shale, stone, rim, moss, green, grey, marble, frost, hollow] = [
  0xb88035, 0xdfb759, 0xf1d97f, 0x735028, 0x3e3e43, 0x65656b, 0x96939a,
  0x576141, 0x86904f, 0x787783, 0xaaaaae, 0xe1ecf6, 0x21212b,
].map(c => new THREE.Color(c));

function strut(s, a, b, r, tone) {
  const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), half = axis.length() / 2;
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  s.beam(a.map((n, i) => (n + b[i]) / 2), [r, half, r], tone, new THREE.Matrix4().makeRotationFromQuaternion(turn));
}

function harvestStack(s, round, pose, wide) {
  const h = pose === 123 ? 1.08 : wide < 1 ? 1.32 : 1.76, start = s.pos.length;
  // The stacked layers tuck under two tight bands. Give the exposed
  // stalks different lengths and keep the cut side inside its cell.
  round(s, 0, 0, 0, [[0, 0, cord], [0.636, 0, straw], [0.612, 0.278, gold], [0.546, 0.374, cord],
    [0.562, 0.422, cord], [0.638, 0.445, straw], [0.544, 0.641, gold], [0.486, 0.674, cord],
    [0.481, 0.718, cord], [0.538, 0.742, gold], [0.213, 0.935, gold], [0, 1, chaff]]
    .map(([r, y, c]) => [r, y * h, c]), 18);
  for (let i = 0; i < 36; i++) {
    const a = i * Math.PI / 18, v = (i * 7 % 11) * 0.008;
    const at = (r, y) => [r * Math.cos(a), h * y, r * Math.sin(a)];
    strut(s, at(0.642 + v / 2, 0.031 + v), at(0.55, 0.364), 0.024, i % 3 ? gold : straw);
    strut(s, at(0.634 + v / 2, 0.445), at(0.495, 0.656), 0.026, i % 2 ? straw : chaff);
    strut(s, at(0.532 + v, 0.736), at(0.083, 0.963 - v), 0.025, i % 3 ? chaff : gold);
  }
  if (pose === 123) round(s, 0, 0, 0, [[0.609, 0.716, marble], [0.6, 0.825, frost],
    [0.28, 1.036, frost], [0, 1.08, frost]], 14);
  const stretch = wide / 0.75, n = new THREE.Vector3();
  for (let i = start; i < s.pos.length; i += 3) {
    s.pos[i] *= stretch;
    n.fromArray(s.nor, i);
    n.x /= stretch;
    n.normalize().toArray(s.nor, i);
  }
}

function mossStump(s, round) {
  s.beam([0, 0.104, 0], [0.59, 0.104, 0.59], moss);
  s.beam([0, 0.239, 0], [0.512, 0.079, 0.512], green);
  s.beam([0, 0.491, 0], [0.38, 0.238, 0.38], stone);
  // The four corner flutes broke at different heights.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const top = 0.856 + 0.116 * x + 0.079 * z;
    s.beam([x * 0.356, (top + 0.286) / 2, z * 0.356], [0.084, (top - 0.286) / 2, 0.084], moss);
    round(s, x * 0.356, top, z * 0.356, [[0.111, -0.038, moss], [0.088, 0.036, green], [0, 0.049, green]], 7);
  }
  s.beam([0, 0.739, 0], [0.375, 0.126, 0.358], moss, new THREE.Matrix4().makeRotationZ(0.214));
  for (let i = 0; i < 5; i++) {
    const h = 0.035 * (i % 3 + 1);
    s.beam([-0.23 + 0.116 * i, 0.686 - h, 0.382], [0.051, h + 0.079, 0.026], green);
  }
}

function courtGargoyle(s, round) {
  s.beam([0, 0.141, 0], [0.59, 0.141, 0.59], shale);
  s.beam([0, 0.319, 0], [0.649, 0.071, 0.648], rim);
  round(s, 0, 0.36, -0.056, [[0.283, 0, shale], [0.361, 0.305, stone], [0.266, 0.581, shale],
    [0.394, 0.97, stone], [0.183, 1.158, rim]], 9);
  round(s, 0, 1.391, 0.206, [[0.122, 0, shale], [0.314, 0.19, stone], [0.333, 0.379, rim],
    [0.207, 0.519, stone], [0, 0.552, stone]], 9);
  s.beam([0, 1.568, 0.5], [0.218, 0.115, 0.15], stone);
  s.beam([0, 1.522, 0.652], [0.179, 0.025, 0.012], hollow);
  for (const d of [-1, 1]) {
    const x = d * 0.324;
    round(s, x, 0.386, -0.108, [[0.183, 0, shale], [0.218, 0.406, stone], [0.105, 0.586, rim], [0, 0.61, stone]], 7);
    strut(s, [x, 1.309, 0.041], [x, 0.466, 0.406], 0.095, stone);
    for (let j = -1; j <= 1; j++) s.beam([x + j * 0.081, 0.438, 0.519], [0.038, 0.054, 0.123], rim);
    strut(s, [d * 0.063, 1.71, 0.506], [d * 0.241, 1.794, 0.47], 0.05, shale);
    round(s, d * 0.253, 1.789, 0.181, [[0.093, 0, stone], [0.077, 0.191, shale], [0, 0.41, rim]], 6);
    // Scalloped wing webs follow swept, raised ribs on both faces.
    const root = [d * 0.202, 1.121, -0.17], tip = [d * 0.552, 2.336, -0.512];
    strut(s, root, tip, 0.051, rim);
    let prev = root;
    for (let j = 0; j < 5; j++) {
      const v = [d * (0.403 + j * 0.065), 0.932 + j * 0.162 + j % 2 * 0.137, -0.39];
      s.tri(prev, v, tip, stone);
      s.tri(v, prev, tip, shale);
      if (!(j % 2)) strut(s, v, tip, 0.031, rim);
      prev = v;
    }
  }
}

function poolSentinel(s, round) {
  // Match the hood and clasped hands of the land statue. A stepped
  // plinth meets the water and carries its own ledge of snow.
  for (const [y, radius, tone] of [[0.093, 0.662, grey], [0.271, 0.57, marble], [0.439, 0.617, grey]])
    s.beam([0, y, 0], [radius, 0.093, radius], tone);
  s.beam([0, 0.54, 0], [0.63, 0.041, 0.63], frost);
  round(s, 0, 0, 0, [[0.493, 0.562, grey], [0.511, 0.713, marble], [0.31, 1.402, grey],
    [0.451, 1.888, marble], [0.39, 2.05, frost], [0.309, 2.153, grey]], 10);
  round(s, 0, 0, 0.036, [[0.289, 2.024, grey], [0.342, 2.44, marble], [0.344, 2.493, frost],
    [0.216, 2.708, frost], [0, 2.84, frost]], 11);
  round(s, 0, 0, 0.334, [[0.085, 2.092, grey], [0.189, 2.202, hollow],
    [0.166, 2.349, hollow], [0, 2.51, grey]], 9);
  for (const d of [-1, 1]) {
    strut(s, [d * 0.279, 2.014, 0.288], [d * 0.087, 2.473, 0.34], 0.068, marble);
    const elbow = [d * 0.296, 1.523, 0.33];
    strut(s, [d * 0.31, 1.954, 0.049], elbow, 0.142, grey);
    strut(s, elbow, [d * 0.061, 1.766, 0.506], 0.098, marble);
    strut(s, [d * 0.27, 1.41, 0.16], [d * 0.361, 0.614, 0.277], 0.072, marble);
  }
}

export const outsideSmallModels = { harvestStack, mossStump, courtGargoyle, poolSentinel };
