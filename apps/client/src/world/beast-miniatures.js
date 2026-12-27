// Small map designs use the same palette bake as the knight. Keep facial
// markings and ornaments on physical surfaces even in the rear view.
import { pigments } from './sculpt-cards.js';
export function beast(root, card, tools) {
  const [kind, colors, extra] = card.split(' ');
  const [base, low, trim, eye] = [...colors].map((c) => pigments[c]);
  const { oval, curl, loft, group, hoop, stud, band, surface } = tools;
  const { sin, cos, PI, abs } = Math,
    both = [-1, 1];
  const { K: ink, w: ivory, W: white, r: claret, G: gold } = pigments;
  const tone = (c, n) =>
    '#' +
    c
      .slice(1)
      .match(/../g)
      .map((t) =>
        Math.min(255, Math.round(parseInt(t, 16) * n))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const shade = tone(base, 0.59),
    lit = tone(base, 1.19);
  let p = root;
  const ball = (c, x, y, z, w, h = w, d = w, r = null) => oval(p, c, x, y, z, w, h, d, r, 18);
  const dot = (c, x, y, z, r) => stud(p, x, y, z, c, r);
  const stroke = (c, pts, width) => curl(p, c, pts, width, Math.max(18, pts.length * 6));
  const palm = (c, x, y, z, w) => {
    ball(c, x, y, z, w, w * 0.98, w * 0.74);
    for (let i = -1; i < 2; i++)
      stroke(
        c,
        [
          [x + w * i * 0.47, y, z],
          [x + w * i * 0.63, y - w, z + w * 0.53],
          [x + w * i * 0.74, y - w * 1.75, z + w * 0.96],
        ],
        [w * 0.34, w * 0.28, 0.003],
      );
  };
  const gaze = (x, y, z, r, c = eye) => {
    for (const s of both) {
      ball(ink, x * s, y, z, r * 1.21, r * 1.28, r * 0.69);
      ball(c, x * s, y - 0.09 * r, z + 0.36 * r, r, r * 1.1, r * 0.57);
      dot(white, x * s - r * 0.29, y + r * 0.32, z + 0.84 * r, r * 0.22);
    }
  };
  const horn = (x, y, z, c = trim) => {
    for (const s of both)
      stroke(
        c,
        [
          [x * s, y, z],
          [(x + 0.39) * s, y + 0.39, z - 0.08],
          [(x + 0.54) * s, y + 0.79, z - 0.24],
          [(x + 0.503) * s, y + 1.02, z - 0.36],
        ],
        [0.204, 0.169, 0.096, 0.004],
      );
  };
  const ribs = (c, y, r, n, dy) => {
    for (let i = 0; i < n; i++) {
      const b = r * (1 - 0.046 * i);
      hoop(p, c, 0, y + dy * i, 0, b, b * 0.893, 0.043);
    }
  };
  function feather(s, x, y, z, c, scale = 1) {
    const wing = group(p, [s * x, y, z], [0.14, 0.1 * s, s * 0.162]);
    wing.scale.set(scale * s, scale, scale);
    for (let j = 0; j < 8; j++) {
      const yy = 0.91 - 0.184 * j;
      curl(
        wing,
        j % 2 ? tone(c, 0.76) : c,
        [
          [0, 0, 0],
          [0.68, yy * 0.47, -0.28],
          [1.371 - 0.082 * j, yy - 0.14, -0.45],
          [2.061 - 0.129 * j, yy, -0.56],
        ],
        [0.12, 0.205, 0.153, 0.008],
        22,
      );
    }
    curl(
      wing,
      c,
      [
        [0, 0, 0],
        [0.646, 0.663, -0.185],
        [1.196, 0.851, -0.35],
        [1.756, 0.977, -0.466],
      ],
      [0.175, 0.297, 0.154, 0.019],
      26,
    );
    for (let i = 0; i < 5; i++)
      oval(wing, tone(c, 1.18), 0.31 + i * 0.194, 0.18 + i * 0.113, -i * 0.073, 0.172, 0.115, 0.125, [0, 0, 0.16]);
  }
  function sail(s, x, y, z, c) {
    const w = group(p, [s * x, y, z], [0, s * 0.21, 0]);
    w.scale.x = s;
    const end = (u, v) => [
      u * 2.09,
      0.72 * sin(PI * u) + 0.23 + v * (-1.151 + 0.25 * abs(cos(u * PI * 4))) - 0.19 * u,
      -0.167 * sin(PI * u) - u * 0.365 + 0.135 * v,
    ];
    surface(w, c, 32, 10, end, false, true).userData.both = true;
    for (let j = 0; j <= 4; j++) {
      const q = j / 4;
      curl(
        w,
        shade,
        [[0.031, 0, 0.051], [0.36 + q * 0.72, 0.541, 0.04], [0.9 * q + 0.924, 0.52 - 0.051 * j, -0.129], end(q, 1)],
        [0.102, 0.092, 0.057, 0.007],
        27,
      );
    }
    curl(
      w,
      low,
      Array.from({ length: 18 }, (_, i) => end(i / 17, 0)),
      0.059,
      32,
    );
  }
  function limbs(y, c) {
    for (const s of both) {
      stroke(
        c,
        [
          [s * 0.28, y, 0],
          [s * 0.49, y - 0.48, -0.08],
          [s * 0.47, y - 0.849, 0.103],
          [s * 0.383, y - 1.248, 0.139],
        ],
        [0.297, 0.273, 0.146, 0.195],
      );
      ball(low, s * 0.417, y - 1.25, 0.334, 0.249, 0.168, 0.401);
      for (let i = -1; i <= 1; i++) dot(trim, s * 0.412 + i * 0.128, y - 1.29, 0.655, 0.084);
    }
  }
  function tentacles(y, r, c) {
    for (let i = 0; i < 10; i++) {
      const a = i * 0.6283,
        x = sin(a),
        z = cos(a),
        h = y + 0.214 * cos(a * 3);
      stroke(
        i % 2 ? c : tone(c, 0.83),
        [
          [0.53 * x, y + 0.23, 0.53 * z],
          [0.91 * x, h - 0.28, 0.91 * z],
          [r * x, h - 0.85, r * z],
          [1.23 * r * x, h - 0.57, 1.23 * r * z],
          [1.29 * r * sin(a + 0.147), h - 0.132, 1.26 * r * z],
        ],
        [0.342, 0.305, 0.175, 0.112, 0.002],
      );
      for (let k = 1; k <= 3; k++) dot(trim, x * (0.76 + 0.221 * k), h - 0.299 - 0.216 * k, z * (0.76 + 0.221 * k), 0.139 - k * 0.013);
    }
  }
  switch (kind) {
    case 'eyeball':
    case 'iris':
    case 'eye': {
      ball(kind === 'eye' ? ink : base, 0, 1.61, 0, 1.371, 1.284, 1.196);
      const iris = kind === 'eye' ? trim : low;
      ball(ivory, 0, 1.55, 0.714, 1.291, 0.701, 0.611);
      ball(iris, 0, 1.56, 1.199, 0.603, 0.621, 0.223);
      for (let j = 0; j < 19; j++) {
        const a = (2 * PI * j) / 19;
        stroke(
          j % 2 ? tone(iris, 0.63) : tone(iris, 1.27),
          [
            [0.209 * sin(a), 1.56 + 0.209 * cos(a), 1.404],
            [0.397 * sin(a), 1.56 + 0.397 * cos(a), 1.369],
            [0.54 * sin(a), 1.56 + 0.54 * cos(a), 1.296],
          ],
          [0.004, 0.034, 0.004],
        );
      }
      ball(ink, 0, 1.553, 1.398, 0.243, 0.418, 0.109);
      dot(white, -0.178, 1.827, 1.466, 0.116);
      for (const s of both) {
        stroke(
          low,
          [
            [-1.286, 1.547, 0.817],
            [-0.81, 1.56 + 0.562 * s, 1.079],
            [0, 1.56 + 0.681 * s, 1.243],
            [0.809, 1.56 + 0.52 * s, 1.061],
            [1.32, 1.546, 0.8],
          ],
          [0.103, 0.127, 0.097, 0.129, 0.074],
        );
        if (kind === 'eye') {
          stroke(
            ink,
            [
              [0, 1.818, 0],
              [s * 0.832, 2.306, 0],
              [s * 2.223, 2.728, -0.084],
            ],
            [0.586, 0.479, 0.002],
          );
          stroke(
            ink,
            [
              [s * 0.553, 0.873, 0],
              [s * 0.886, 0.302, 0.117],
              [s * 1.401, -0.39, 0.027],
              [s * 1.048, -1.096, -0.247],
            ],
            [0.184, 0.137, 0.08, 0.006],
          );
        } else
          for (let k = 0; k < 4; k++)
            stroke(
              claret,
              [
                [s * 1.322, 1.49 + k * 0.081, 0.376],
                [s * 1.072, 1.357 + 0.22 * k, 0.796],
                [s * 0.833, 1.478 + 0.1 * k, 1.093],
              ],
              [0.008, 0.021, 0.002],
            );
      }
      if (kind === 'eye')
        stroke(
          ink,
          [
            [0, 2.186, 0],
            [0.05, 3.253, 0],
            [0.384, 4.761, -0.401],
          ],
          [1.109, 0.431, 0.001],
        );
      break;
    }
    case 'squid':
    case 'float':
    case 'gorgon':
    case 'jelly':
    case 'stump': {
      const medusa = kind === 'gorgon',
        cap = kind === 'float';
      if (kind !== 'jelly') tentacles(1.017, 1.548, medusa ? low : base);
      loft(
        p,
        base,
        [
          [0.466, 0.113, 0.164],
          [0.756, 1.28, 1.176],
          [1.311, 1.269, 1.15],
          [1.981, cap ? 1.96 : 1.227, 1.382],
          [2.61, 1.121, 1.066],
          [3.073, 0.461, 0.523],
          [3.152, 0.012, 0.01],
        ],
        0.041,
        9,
      );
      if (kind === 'jelly') {
        ball(lit, -0.627, 2.456, 0.87, 0.254, 0.149, 0.088);
        dot(white, -0.931, 2.233, 0.818, 0.078);
        break;
      }
      hoop(p, trim, 0, 1.838, 0, cap ? 1.77 : 1.293, 1.296, 0.12);
      for (let j = 0; j < 12; j++) {
        let a = (PI * j) / 6;
        ball(j % 2 ? low : lit, 1.118 * sin(a), 2.301, 1.167 * cos(a), 0.186, 0.326, 0.184);
        if (medusa || kind === 'stump')
          stroke(
            base,
            [
              [sin(a), 2.32, cos(a)],
              [1.465 * sin(a), 2.66, 1.466 * cos(a)],
              [2.142 * sin(a), 2.245, 2.142 * cos(a)],
              [2.072 * sin(a + 0.18), 1.91, 2.072 * cos(a + 0.18)],
            ],
            [0.19, 0.285, 0.246, 0.037],
          );
      }
      gaze(0.473, 1.461, 1.161, 0.177);
      if (!cap) {
        ball(shade, 0, 0.907, 1.073, 0.636, 0.275, 0.22);
        for (let i = -2; i <= 2; i++)
          stroke(
            ivory,
            [
              [i * 0.181, 1.022, 1.275],
              [i * 0.175, 0.746 + 0.022 * i * i, 1.359],
            ],
            [0.092, 0.003],
          );
      }
      break;
    }
    case 'naga':
    case 'hydra':
    case 'snake':
    case 'eel': {
      const lady = kind === 'naga';
      const pts = Array.from({ length: 21 }, (_, j) => {
        const t = j / 20,
          a = t * PI * 3.37;
        return [sin(a) * (1 - t * 0.73), 0.167 + 0.957 * t, cos(a) * (1 - 0.55 * t)];
      });
      stroke(
        base,
        pts,
        pts.map((_, i) => 0.064 + i * 0.019),
      );
      stroke(
        base,
        [
          [0, 1.137, 0],
          [-0.18, 1.647, -0.19],
          [0.077, 2.183, 0.022],
          [0, 2.696, 0],
        ],
        [0.605, 0.69, 0.556, 0.614],
      );
      for (let i = 0; i < 6; i++) ball(i % 2 ? trim : tone(trim, 0.84), 0, 0.543 + i * 0.257, 0.543, 0.608, 0.221, 0.306);
      if (lady) {
        ball(low, 0, 2.745, 0, 1.055, 1.031, 0.972);
        ball(base, 0, 3.128, -0.386, 1.201, 1.251, 1.036);
        for (let j = -6; j <= 6; j++) {
          const a = 0.37 * j;
          stroke(
            j % 2 ? base : shade,
            [
              [0, 4.197, -0.16],
              [0.901 * sin(a), 3.787, 0.831 * cos(a)],
              [1.217 * sin(a), 3.053, 1.037 * cos(a)],
              [1.177 * sin(a), 2.885 - 1.358 * (1 - cos(a)), 1.088 * cos(a)],
            ],
            [0.164, 0.262, 0.261, 0.006],
          );
        }
        for (const s of both) {
          stroke(
            low,
            [
              [0.487 * s, 2.064, 0.164],
              [0.836 * s, 1.753, 0.321],
              [0.876 * s, 1.35, 0.598],
            ],
            [0.213, 0.175, 0.131],
          );
          palm(low, 0.876 * s, 1.337, 0.618, 0.15);
          ball(gold, 1.03 * s, 2.585, 0.416, 0.147, 0.259, 0.129);
        }
        gaze(0.407, 2.713, 0.912, 0.151);
        stroke(
          trim,
          [
            [-0.654, 1.898, 0.304],
            [0, 1.72, 0.834],
            [0.654, 1.898, 0.304],
          ],
          0.064,
        );
        dot(gold, 0, 1.712, 0.874, 0.128);
      } else {
        const n = kind === 'hydra' ? 1 : 0;
        for (let j = -n; j <= n; j++) {
          const x = j * 1.241,
            y = 3.59 - abs(j) * 0.653;
          stroke(
            base,
            [
              [0, 2.206, -0.337],
              [x * 0.61, 2.958, -0.27],
              [x, y, 0.04],
            ],
            [0.441, 0.392, 0.389],
          );
          ball(base, x, y, 0.249, 0.624, 0.452, 0.768);
          ball(shade, x, y - 0.198, 0.527, 0.518, 0.247, 0.579);
          for (const s of both) {
            dot(eye, x + s * 0.34, y + 0.134, 0.789, 0.117);
            stroke(
              ivory,
              [
                [x + s * 0.252, y - 0.141, 0.933],
                [x + s * 0.193, y - 0.519, 1.09],
              ],
              [0.079, 0.005],
            );
          }
        }
        if (kind === 'hydra')
          stroke(
            base,
            [
              [0, 3.67, 0],
              [0.755, 4.469, -0.13],
              [-0.839, 4.812, -0.36],
              [0.212, 5.407, -0.429],
            ],
            [0.4, 0.363, 0.249, 0.004],
          );
      }
      break;
    }
    case 'harpy':
    case 'fiend':
    case 'falcon':
    case 'raptor':
    case 'raven':
    case 'flamingo':
    case 'bat':
    case 'flock':
    case 'fly':
    case 'moth': {
      const humanoid = kind === 'harpy' || kind === 'fiend',
        bird = ['falcon', 'raptor', 'raven', 'flamingo'].includes(kind),
        small = kind === 'bat' || kind === 'flock';
      function winged() {
        ball(base, 0, 1.578, 0, 0.637, 0.952, 0.622);
        if (humanoid || bird) limbs(1.338, low);
        if (humanoid) {
          for (const s of both) {
            stroke(
              kind === 'harpy' ? low : base,
              [
                [s * 0.482, 2.261, 0],
                [s * 0.928, 1.863, 0.063],
                [s * 1.123, 1.192, 0.439],
              ],
              [0.297, 0.215, 0.157],
            );
            palm(trim, 1.113 * s, 1.206, 0.443, 0.201);
          }
          ribs(trim, 1.362, 0.661, 3, 0.102);
          dot(gold, 0, 1.37, 0.653, 0.142);
        }
        for (const s of both) {
          if (kind === 'moth' || kind === 'fly') {
            for (let i = 0; i < 2; i++) {
              ball(i ? low : base, s * (1.176 - i * 0.144), 2.169 - i * 1.017, -0.106, 0.781, 1.243 - i * 0.524, 0.156, [
                0,
                0,
                s * (i ? 0.951 : -0.839),
              ]);
              dot(trim, s * 1.421, 2.516 - 1.617 * i, 0.011, i ? 0.176 : 0.262);
            }
            stroke(
              ink,
              [
                [s * 0.178, 2.73, 0],
                [s * 0.417, 3.267, 0],
                [s * 0.861, 3.583, 0],
              ],
              [0.071, 0.046, 0.031],
            );
            dot(eye, s * 0.861, 3.583, 0, 0.119);
          } else if (kind === 'fiend' || small) sail(s, 0.426, 2.123, 0, base);
          else feather(s, 0.397, 1.98, -0.035, trim, kind === 'harpy' ? 1.32 : 1);
        }
        if (kind === 'flamingo') {
          stroke(
            base,
            [
              [0, 1.89, 0],
              [-0.793, 2.751, 0.027],
              [-0.354, 4.084, 0],
            ],
            [0.231, 0.177, 0.224],
          );
          ball(base, -0.354, 4.141, 0, 0.372);
          dot(eye, -0.412, 4.24, 0.288, 0.088);
          stroke(
            ink,
            [
              [-0.6, 4.221, 0],
              [-1.003, 4.138, 0],
              [-1.18, 3.88, 0.064],
            ],
            [0.2, 0.111, 0.017],
          );
          return;
        }
        ball(kind === 'harpy' ? low : base, 0, 2.517, 0.126, 0.755, 0.681, 0.722);
        if (kind === 'fiend' || small) horn(0.41, 2.821, -0.017);
        if (kind === 'harpy') {
          ball(ivory, 0, 2.89, -0.278, 0.801, 0.713, 0.779);
          for (let i = -4; i <= 4; i++)
            stroke(
              ivory,
              [
                [0, 3.49, 0],
                [i * 0.14, 3.162, 0.534],
                [i * 0.19, 2.78 - 0.04 * i * i, 0.791 - 0.025 * i * i],
              ],
              [0.131, 0.192, 0.006],
            );
        }
        gaze(0.323, 2.547, 0.743, kind === 'fly' ? 0.286 : 0.116);
        if (bird)
          stroke(
            low,
            [
              [0, 2.426, 0.641],
              [0, 2.392, 0.985],
              [0, 2.119, 1.267],
            ],
            [0.271, 0.222, 0.009],
          );
      }
      if (kind === 'flock') {
        for (const [x, y, z] of [
          [0, 0, 0],
          [-2.85, 2.1, -0.57],
          [2.85, 2.1, -0.57],
          [0, 4.1, -1.02],
        ]) {
          p = group(root, [x, y, z]);
          winged();
        }
      } else winged();
      break;
    }
    case 'shark':
    case 'minnow':
    case 'puffer':
    case 'darter':
    case 'whale': {
      const fat = kind === 'puffer',
        huge = kind === 'whale';
      ball(base, 0, 1.646, 0, 1.041, fat ? 1.087 : 1.356, 1.046);
      ball(low, 0, 1.47, 0.491, 0.894, 0.937, 0.737);
      for (const s of both) {
        stroke(
          base,
          [
            [s * 0.623, 1.55, 0],
            [s * 1.206, 1.439, -0.194],
            [s * 1.62, 1.273, -0.567],
          ],
          [0.242, 0.226, 0.009],
        );
        for (let j = 0; j < 3; j++)
          stroke(
            shade,
            [
              [s * 0.797, 1.941, 0.757 - j * 0.195],
              [s * 0.927, 1.733, 0.684 - j * 0.196],
              [s * 0.938, 1.543, 0.616 - j * 0.193],
            ],
            [0.006, 0.053, 0.005],
          );
      }
      stroke(
        base,
        [
          [0, 2.333, -0.196],
          [0, 3.03, -0.327],
          [0.121, 3.897, -0.853],
        ],
        [0.46, 0.271, 0.016],
      );
      gaze(0.574, 1.44, 1.02, 0.141);
      ball(ink, 0, 0.992, 0.889, 0.519, 0.157, 0.188);
      if (!fat)
        for (let i = -2; i <= 2; i++)
          stroke(
            ivory,
            [
              [i * 0.175, 1.103, 1.05],
              [i * 0.162, 0.899 + abs(i) * 0.037, 1.09],
            ],
            [0.084, 0.004],
          );
      if (huge) ribs(trim, 1.884, 1.016, 3, 0.173);
      break;
    }
    case 'spider':
    case 'beetle':
    case 'grub':
    case 'lurker':
    case 'rat': {
      const n = kind === 'grub' ? 7 : kind === 'rat' ? 2 : kind === 'beetle' ? 3 : 4;
      ball(base, 0, 1.816, -0.185, 1.01, 1.168, 1.069);
      if (kind === 'grub')
        for (let j = 0; j < 7; j++) {
          ball(j % 2 ? base : low, 0, 1.57 - j * 0.612, 0, 0.783, 0.545, 0.798);
          hoop(p, trim, 0, 1.716 - j * 0.612, 0, 0.752, 0.735, 0.058);
        }
      for (const s of both) {
        if (kind === 'rat') ball(low, s * 0.681, 1.605, 0.856, 0.421, 0.437, 0.179);
        else ball(shade, s * 0.378, 1.923, 0.424, 0.524, 1.062, 0.578);
        for (let i = 0; i < n; i++) {
          const y = kind === 'grub' ? 1.68 - 0.641 * i : 2.197 - 0.387 * i;
          const z = 0.784 - i * 0.469;
          stroke(
            low,
            [
              [s * 0.427, y, 0],
              [s * 1.305, y + 0.223, z * 0.741],
              [s * 1.624, y - 0.046, z],
              [s * 1.814, y - 0.972, z + 0.317],
            ],
            [0.121, 0.137, 0.096, 0.006],
          );
          dot(trim, s * 1.33, y + 0.211, z * 0.746, 0.12);
        }
      }
      ball(low, 0, 1.026, 0.889, 0.732, 0.584, 0.721);
      gaze(0.287, 1.151, 1.541, 0.154);
      if (kind === 'rat') {
        dot(ink, 0, 0.941, 1.637, 0.119);
        stroke(
          low,
          [
            [0, 2.147, -0.785],
            [1.689, 2.02, -1.249],
            [1.642, 2.641, -0.783],
            [1.302, 2.49, -0.567],
          ],
          [0.112, 0.092, 0.074, 0.004],
        );
      } else
        for (const s of both)
          stroke(
            trim,
            [
              [s * 0.441, 0.802, 1.267],
              [s * 0.544, 0.466, 1.574],
              [s * 0.164, 0.236, 1.836],
            ],
            [0.198, 0.149, 0.003],
          );
      break;
    }
    case 'cap':
    case 'fungus': {
      loft(
        p,
        low,
        [
          [0, 0.03, 0.03],
          [0.117, 0.74, 0.68],
          [0.482, 0.777, 0.684],
          [1.43, 0.483, 0.469],
          [1.798, 0.627, 0.613],
          [1.94, 0.107, 0.098],
        ],
        0.061,
        9,
      );
      ball(trim, 0, 1.874, 0, 1.353, 0.147, 1.29);
      for (let i = 0; i < 22; i++) {
        const a = (2 * PI * i) / 22;
        stroke(
          ivory,
          [
            [0.472 * sin(a), 1.627, 0.472 * cos(a)],
            [1.012 * sin(a), 1.756, 1.012 * cos(a)],
            [1.463 * sin(a), 1.963, 1.463 * cos(a)],
          ],
          [0.013, 0.056, 0.007],
        );
      }
      loft(
        p,
        base,
        [
          [1.846, 0.017, 0.013],
          [1.863, 1.372, 1.29],
          [2.007, 1.56, 1.51],
          [2.469, 1.247, 1.223],
          [2.796, 0.728, 0.724],
          [2.954, 0.018, 0.018],
        ],
        0.014,
        10,
      );
      for (let i = 0; i < 9; i++) {
        const a = (2 * PI * i) / 9;
        ball(eye, 1.341 * sin(a), 2.221, 1.31 * cos(a), 0.247, 0.214, 0.123, [-0.41, a, 0]);
      }
      if (kind === 'fungus') {
        gaze(0.223, 1.537, 0.527, 0.109);
        limbs(0.675, trim);
        ball(trim, 1.003, 1.063, 0.195, 0.498, 0.237, 0.187);
        stroke(
          gold,
          [
            [-0.55, 0.447, 0],
            [-1.041, 0.646, 0],
            [-1.152, 1.725, 0.031],
          ],
          [0.182, 0.118, 0.056],
        );
      }
      break;
    }
    case 'card':
    case 'mimic': {
      limbs(1.444, low);
      for (const s of both)
        stroke(
          low,
          [
            [s * 0.746, 2.247, 0.022],
            [s * 1.363, 1.837, 0.1],
            [s * 1.26, 0.922, 0.224],
          ],
          [0.184, 0.138, 0.159],
        );
      const box = (c, y, d) =>
        loft(
          p,
          c,
          [
            [y - 0.78, 0.03, 0.02],
            [y - 0.759, 1.233, d],
            [y + 0.759, 1.233, d],
            [y + 0.78, 0.03, 0.02],
          ],
          -0.19,
          4,
          28,
        );
      if (kind === 'card') {
        box(base, 2.073, 0.29);
        for (const s of both) for (let i = -1; i <= 1; i++) dot(low, s * 0.401, 2.044 + 0.407 * i, 0.304, 0.108);
        if (extra === 'spear')
          stroke(
            trim,
            [
              [-1.307, 0.123, 0.187],
              [-1.307, 3.329, 0.187],
              [-1.307, 3.929, 0.187],
            ],
            [0.066, 0.102, 0.002],
          );
      } else {
        box(low, 2.24, 0.91);
        for (let i = 0; i < 3; i++) hoop(p, trim, 0, 1.653 + i * 0.493, 0, 1.157, 1.063, 0.077);
        ball(ink, 0, 2.224, 0.828, 0.94, 0.292, 0.2);
        for (let j = -4; j <= 4; j++)
          for (const s of both)
            stroke(
              ivory,
              [
                [0.181 * j, 2.235 + s * 0.215, 0.934],
                [0.168 * j, 2.251 + s * 0.013, 1.027],
              ],
              [0.087, 0.006],
            );
      }
      break;
    }
    case 'dumpling':
      ball(base, 0, 1.32, 0, 1.37, 1.24, 1.203);
      for (let i = 0; i < 19; i++) {
        const a = i * 2.405,
          b = (i - 9) * 0.094,
          c = cos(b);
        ball(i % 2 ? lit : low, 1.09 * sin(a) * c, 1.32 + sin(b), 1.047 * cos(a) * c, 0.373, 0.337, 0.398);
      }
      for (const s of both)
        stroke(
          low,
          [
            [s * 0.445, 0.677, 0.013],
            [s * 0.568, 0.328, 0.123],
            [s * 0.497, -0.353, 0.183],
          ],
          [0.118, 0.066, 0.024],
        );
      break;
    case 'tree':
    case 'mound': {
      loft(
        p,
        low,
        [
          [0, 0.842, 0.781],
          [0.879, 0.516, 0.49],
          [2.078, 0.381, 0.359],
          [2.764, 0.661, 0.605],
        ],
        0.161,
        8,
      );
      for (let i = 0; i < 11; i++) {
        const a = (i * PI * 2) / 11;
        stroke(
          low,
          [
            [0.283 * sin(a), 1.759, 0.283 * cos(a)],
            [0.503 * sin(a), 0.543, 0.503 * cos(a)],
            [1.399 * sin(a), 0.114, 1.399 * cos(a)],
          ],
          [0.191, 0.223, 0.007],
        );
        ball(i % 2 ? lit : base, 1.213 * sin(a), 2.498 + 0.318 * sin(3 * a), 1.213 * cos(a), 0.718, 0.598, 0.686);
      }
      ball(base, 0, 2.936, 0, 1.32, 1.086, 1.16);
      gaze(0.21, 1.672, 0.39, 0.119);
      break;
    }
    case 'tether':
    case 'shroud':
    case 'ghost':
    case 'reaper':
    case 'idol':
    case 'coffin':
    case 'wraith':
    case 'keeper': {
      loft(
        p,
        base,
        [
          [0, 0.1, 0.06],
          [0.193, 1.368, 0.971],
          [1.087, 0.713, 0.618],
          [2.045, 0.832, 0.699],
          [2.45, 0.296, 0.381],
        ],
        0.076,
        13,
      );
      ball(low, 0, 2.687, 0, 1.043, 1.182, 0.942);
      ball(kind === 'shroud' ? ink : base, 0, 2.542, 0.537, 0.835, 0.868, 0.65);
      if (kind === 'shroud') {
        dot(trim, 0, 2.56, 1.17, 0.401);
        dot(eye, 0, 2.56, 1.479, 0.229);
        dot(ink, 0, 2.56, 1.66, 0.139);
      } else gaze(0.375, 2.617, 1.118, 0.144);
      ribs(trim, 1.242, 0.795, 3, 0.177);
      for (const s of both) {
        stroke(
          low,
          [
            [s * 0.518, 2.161, 0],
            [s * 1.029, 1.74, 0.07],
            [s * 1.158, 1.133, 0.381],
          ],
          [0.365, 0.329, 0.28],
        );
        palm(trim, s * 1.148, 1.102, 0.397, 0.219);
        if (kind === 'keeper') ball(eye, s * 1.154, 0.412, 0.418, 0.301, 0.413, 0.305);
      }
      if (kind === 'coffin' || kind === 'reaper') horn(0.542, 3.086, -0.196);
      if (kind === 'tether')
        stroke(
          ink,
          [
            [0, 3.181, 0],
            [0, 5.552, 0],
          ],
          0.067,
        );
      break;
    }
    default:
      throw Error('Unrecognized miniature ' + kind);
  }
  // Distinctive anatomy beyond the primary masses.
  if (kind === 'mimic') {
    for (const s of both) {
      palm(low, s * 1.26, 0.932, 0.227, 0.218);
      for (let i = 0; i < 3; i++) dot(gold, s * 0.964, 1.677 + 0.443 * i, 0.629, 0.065);
      stroke(
        gold,
        [
          [s * 1.09, 1.49, 0.498],
          [s * 0.982, 2.107, 0.622],
          [s * 1.035, 2.994, 0.545],
        ],
        0.073,
      );
    }
    ball(gold, 0, 2.843, 0.882, 0.245, 0.213, 0.084);
    dot(ink, 0, 2.838, 0.955, 0.092);
    for (let j = -1; j <= 1; j++)
      stroke(
        tone(base, 0.52),
        [
          [-0.939, 2.71 + j * 0.071, 0.694],
          [0, 2.719 + j * 0.073, 0.823],
          [0.999, 2.706 + j * 0.073, 0.691],
        ],
        0.018,
      );
  }
  if (['fiend', 'raptor', 'harpy', 'falcon', 'raven'].includes(kind)) {
    const c = kind === 'harpy' ? gold : trim;
    for (const s of both) {
      stroke(
        shade,
        [
          [0.07 * s, 2.724, 0.81],
          [s * 0.346, 2.773, 0.769],
          [s * 0.633, 2.83, 0.449],
        ],
        [0.026, 0.085, 0.004],
      );
      for (let i = 0; i < 3; i++) {
        const x = 0.166 * i + 0.088;
        stroke(
          c,
          [
            [s * x, 2.052, 0.534],
            [s * (x + 0.104), 1.856, 0.579],
            [s * (x + 0.13), 1.712 - 0.167 * (2 - i), 0.608],
          ],
          [0.036, 0.109, 0.002],
        );
        stroke(
          low,
          [
            [s * 0.39, 0.24, 0.515],
            [s * (0.21 + 0.203 * i), 0.14, 0.742],
            [s * (0.16 + 0.237 * i), 0.024, 0.896],
          ],
          [0.097, 0.073, 0.004],
        );
      }
      if (kind === 'harpy') {
        stroke(
          base,
          [
            [s * 0.727, 2.799, 0.268],
            [s * 0.773, 2.374, 0.421],
            [s * 0.721, 1.862, 0.533],
          ],
          [0.119, 0.148, 0.009],
        );
        hoop(p, trim, s * 1.041, 1.412, 0.326, 0.216, 0.205, 0.071, [1.4, 0, 0.003]);
      } else if (kind === 'fiend') {
        ball(low, s * 0.686, 2.135, 0, 0.342, 0.296, 0.356);
        for (let j = 0; j < 3; j++)
          stroke(
            trim,
            [
              [s * (0.531 + j * 0.159), 2.183, 0.001],
              [s * (0.542 + j * 0.233), 2.453, 0.085],
              [s * (0.601 + j * 0.277), 2.659 - 0.056 * j, 0.22],
            ],
            [0.117, 0.103, 0.006],
          );
        stroke(
          ivory,
          [
            [s * 0.184, 2.325, 0.796],
            [s * 0.216, 2.147, 0.85],
          ],
          [0.047, 0.003],
        );
      }
    }
    stroke(
      shade,
      [
        [-0.219, 2.303, 0.792],
        [0, 2.266, 0.811],
        [0.219, 2.3, 0.792],
      ],
      0.021,
    );
    if (kind === 'harpy' || kind === 'fiend') {
      for (let i = 0; i < 3; i++) hoop(p, i === 0 ? gold : trim, 0, 1.239 + i * 0.079, 0, 0.612, 0.636, 0.043);
      for (let j = -4; j <= 4; j++)
        stroke(
          trim,
          [
            [0.137 * j, 1.282, 0.557 - 0.018 * j * j],
            [0.172 * j, 1.043, 0.587 - 0.017 * j * j],
            [0.197 * j, 0.725 + 0.013 * j * j, 0.471 - 0.014 * j * j],
          ],
          [0.095, 0.114, 0.006],
        );
    }
  }
  if (kind === 'reaper' || kind === 'idol' || kind === 'coffin' || kind === 'wraith' || kind === 'keeper') {
    const c = kind === 'reaper' ? ivory : trim;
    for (const s of both) {
      for (let j = 1; j <= 4; j++) {
        stroke(
          c,
          [
            [s * 0.11, 2.036 - j * 0.174, 0.645],
            [s * 0.563, 2.128 - j * 0.177, 0.54],
            [s * 0.706, 2.165 - j * 0.163, 0.187],
          ],
          [0.04, 0.054, 0.019],
        );
        stroke(
          c,
          [
            [s * 0.073, 2.423, 0.968],
            [s * (0.18 * j), 2.836, 1.221 - 0.031 * j * j],
            [s * (0.16 * j), 3.698 - 0.056 * j * j, 0.4],
          ],
          [0.011, 0.056, 0.004],
        );
        stroke(
          tone(base, 1.15),
          [
            [s * 0.104 * j, 1.265, 0.555],
            [s * 0.164 * j, 0.686, 0.668 - 0.015 * j * j],
            [s * 0.27 * j, 0.194, 1.02 - 0.021 * j * j],
          ],
          [0.011, 0.066, 0.019],
        );
      }
      ball(shade, s * 0.879, 2.051, 0, 0.393, 0.441, 0.477);
      hoop(p, c, s * 0.886, 1.966, 0, 0.427, 0.472, 0.053);
      stroke(
        c,
        [
          [s * 0.033, 1.057, 0.739],
          [s * 0.656, 1.427, 0.512],
          [s * 0.971, 1.659, 0.02],
        ],
        [0.054, 0.086, 0.018],
      );
    }
    if (kind === 'coffin') {
      for (let j = 0; j < 15; j++) {
        const a = (j * PI * 2) / 15;
        stroke(
          gold,
          [
            [0.904 * sin(a), 2.66 + cos(a), 0.098],
            [1.478 * sin(a), 2.66 + 1.47 * cos(a), 0],
          ],
          [0.164, 0.005],
        );
      }
      ball(claret, 0, 0.68, 0.886, 0.659, 0.51, 0.159);
      for (let j = -2; j <= 2; j++)
        stroke(
          gold,
          [
            [j * 0.156, 0.235, 0.977],
            [j * 0.211, 0.659, 1.06],
            [j * 0.107, 1.142, 0.889],
          ],
          [0.09, 0.038, 0.016],
        );
    }
    if (kind === 'reaper') {
      for (const s of both) {
        ball(ink, s * 0.331, 2.621, 1.109, 0.265, 0.277, 0.101);
        dot(claret, s * 0.335, 2.593, 1.195, 0.074);
      }
      for (let j = -3; j <= 3; j++) ball(ivory, j * 0.103, 2.017, 0.921, 0.051, 0.149, 0.183);
    }
  }
  if (kind === 'spider' || kind === 'lurker' || kind === 'beetle') {
    for (const s of both) {
      for (let j = 0; j < 5; j++) {
        const y = 1.485 + j * 0.231;
        stroke(
          lit,
          [
            [s * 0.044, y - 0.047, 0.985],
            [s * 0.43, y + 0.128, 0.977],
            [s * 0.829, y + 0.074, 0.694],
          ],
          [0.02, 0.042, 0.007],
        );
      }
      for (let i = 0; i < 3; i++) dot(eye, s * (0.129 + 0.127 * i), 1.44 - 0.049 * i, 1.457 - 0.037 * i, 0.055);
      ball(trim, s * 0.766, 1.48, 0.492, 0.229, 0.176, 0.199);
    }
  }
  if (['naga', 'gorgon', 'squid', 'float', 'hydra'].includes(kind)) {
    if (kind === 'naga') {
      stroke(
        claret,
        [
          [-0.118, 2.476, 0.948],
          [0, 2.431, 0.969],
          [0.112, 2.484, 0.948],
        ],
        0.018,
      );
      for (const s of both) {
        for (let i = 0; i < 4; i++) {
          stroke(
            i % 2 ? lit : base,
            [
              [s * 0.705, 3.748, 0.271],
              [s * (0.972 + i * 0.041), 3.023, 0.175 + i * 0.132],
              [s * (1.116 + i * 0.011), 2.164, 0.261 + i * 0.084],
              [s * 0.969, 1.426 + i * 0.097, 0.42],
            ],
            [0.126, 0.193, 0.114, 0.002],
          );
          dot(gold, s * 1.024, 2.266 - 0.137 * i, 0.425, 0.062);
        }
        stroke(
          shade,
          [
            [s * 0.099, 2.837, 0.931],
            [s * 0.406, 2.913, 0.924],
            [s * 0.621, 2.964, 0.746],
          ],
          [0.007, 0.042, 0.006],
        );
        hoop(p, gold, s * 0.881, 1.537, 0.481, 0.189, 0.189, 0.044, [1.349, 0, 0]);
        for (let j = 0; j < 5; j++) {
          const y = 0.683 + j * 0.177;
          stroke(
            gold,
            [
              [0, y, 0.868],
              [s * 0.32, y + 0.104, 0.801],
              [s * 0.52, y + 0.11, 0.681],
            ],
            [0.032, 0.029, 0.004],
          );
        }
      }
      // Follow the taper of the tail with a continuous raised ridge.
      const seam = Array.from({ length: 24 }, (_, j) => {
        const t = j / 23,
          a = t * PI * 3.37;
        return [sin(a) * (1 - t * 0.73), 0.216 + 1.266 * t, cos(a) * (1 - 0.55 * t)];
      });
      stroke(
        lit,
        seam,
        seam.map((_, i) => 0.011 + 0.0018 * i),
      );
      for (const s of both)
        stroke(
          gold,
          [
            [s * 1.03, 2.585, 0.416],
            [s * 1.024, 2.212, 0.423],
            [s * 1.024, 1.852, 0.425],
          ],
          0.021,
        );
    } else if (kind === 'squid' || kind === 'float' || kind === 'gorgon') {
      for (const s of both) {
        for (let j = 0; j < 4; j++) {
          const a = 0.364 * j + 0.199;
          stroke(
            lit,
            [
              [s * 0.11, 3.086, 0],
              [s * 0.991 * sin(a), 2.861, 0.971 * cos(a)],
              [s * 1.344 * sin(a), 1.974, 1.343 * cos(a)],
            ],
            [0.023, 0.103, 0.009],
          );
        }
        stroke(
          low,
          [
            [s * 0.116, 1.597, 1.208],
            [s * 0.418, 1.676, 1.21],
            [s * 0.969, 1.727, 0.811],
          ],
          [0.041, 0.122, 0.026],
        );
      }
      dot(trim, 0, 2.001, 1.414, 0.169);
      dot(eye, 0, 1.998, 1.505, 0.107);
    } else {
      for (let s = -1; s <= 1; s++)
        for (const i of both) {
          const y = 3.59 - abs(s) * 0.653;
          stroke(
            low,
            [
              [s * 1.241 + i * 0.247, y + 0.287, 0.62],
              [s * 1.241 + i * 0.521, y + 0.352, 0.044],
              [s * 1.241 + i * 0.629, y + 0.465, -0.441],
            ],
            [0.104, 0.128, 0.003],
          );
          dot(ink, s * 1.241 + i * 0.33, y + 0.13, 0.88, 0.06);
        }
    }
  }
}
