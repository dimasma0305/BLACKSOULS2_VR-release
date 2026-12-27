// Local units, Y up and Z toward the viewer. The same pieces also run in the
// figure worker. Only the final indexed arrays go to the rendering thread.
import { beast } from './beast-miniatures.js';
import { pigments } from './sculpt-cards.js';
export function miniature(p, card, tools) {
  if (card.startsWith('!')) return beast(p, card.slice(1), tools);
  const { group, oval, loft, band, hoop, curl, stud, surface } = tools;
  const { PI, sin, cos, abs, max } = Math,
    pair = [-1, 1];
  const [head, cut, tones, ...details] = card.split(' '),
    has = (k) => details.includes(k);
  // Skull width and length, brow inclination, and shoulder span.
  const [width, length, brow, stance] = [...(details.at(-2)?.match(/^[0-9]{4}$/)?.[0] ?? '5555')].map((n) => Number(n) - 5);
  const stitch = details.at(-1);
  const [hair, cloth, trim, iris] = [...tones].map((x) => pigments[x]);
  const { k: dark, K: black, w: bone, x: skin, G: gold, r: red, s: silver, b: umber } = pigments;
  const shade = (c, s) =>
    '#' +
    c
      .slice(1)
      .match(/../g)
      .map((k) =>
        Math.min(255, Math.round(parseInt(k, 16) * s))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('');
  const hem = shade(cloth, 0.57),
    light = shade(hair, 1.113),
    shadow = shade(hair, 0.6);
  const round = cut === 'round',
    plate = cut === 'plate' || cut === 'heavy',
    mail = cut === 'mail',
    dress = ['dress', 'robe', 'puff', 'cloak', 'cape'].includes(cut);
  const heavy = cut === 'heavy',
    animal = [
      'wolf',
      'dog',
      'deer',
      'goat',
      'mouse',
      'sheep',
      'cat',
      'rabbit',
      'frog',
      'bear',
      'pig',
      'owl',
      'goose',
      'snow',
    ].includes(head);
  if (head === 'twins' || head === 'escort') {
    for (const s of pair) {
      const taller = head === 'escort' && s === 1;
      const child = group(p, [s * (taller ? 1.02 : 1.14), 0, 0], [0, -s * 0.09, s * 0.035]);
      child.scale.setScalar(head === 'twins' ? 0.92 : taller ? 1.13 : 0.76);
      miniature(
        child,
        taller
          ? 'hollow cloak kbgR pin 6765 pilgrim'
          : head === 'twins'
            ? s < 0
              ? 'tails tunic yggb blind 5752 bow'
              : 'tails tunic yggr 5742 bow'
            : 'long dress ywwk bow 5654 lace',
        tools,
      );
    }
    return;
  }
  const strap = (p, c, x, y, z, r) => {
    oval(p, shade(c, 0.55), x, y, z, r * 1.27, r * 1.41, 0.079);
    oval(p, c, x, y, z + 0.05, r, r * 1.15, 0.08);
    stud(p, x - r * 0.22, y + r * 0.34, z + 0.121, bone, r * 0.19);
  };
  const loop = (p, c, x, y, z, w, h, r) => hoop(p, c, x, y, z, w, h, r, [0, 0, 0]);
  const plume = (p, c, s, x, y, z, d) =>
    curl(
      p,
      c,
      [
        [s * x, y, z],
        [s * (x + 0.15), y + 0.43, z - 0.2],
        [s * (x + 0.27), y + 0.64, z - 0.62],
        [s * (x + 0.14), y + 0.5, z - d],
      ],
      [0.06, 0.157, 0.137, 0.004],
    );
  function ears(h, style) {
    for (const s of pair) {
      if (style === 'horns') {
        const pts = [
          [s * 0.766, 0.41, -0.2],
          [s * 1.15, 0.63, -0.116],
          [s * 1.329, 1.041, -0.144],
          [s * 1.28, 1.35, -0.093],
        ];
        curl(h, trim, pts, [0.266, 0.18, 0.089, 0.003], 19);
        curl(
          h,
          shade(trim, 0.72),
          [
            [s * 0.91, 0.352, -0.136],
            [s * 0.974, 0.547, 0.089],
            [s * 0.866, 0.736, -0.097],
          ],
          [0.03, 0.055, 0.02],
        );
      } else if (style === 'antlers') {
        curl(
          h,
          trim,
          [
            [s * 0.62, 0.58, -0.06],
            [s * 0.99, 1.01, -0.24],
            [s * 1.37, 1.17, -0.39],
            [s * 1.55, 1.59, -0.36],
          ],
          [0.13, 0.098, 0.079, 0.001],
        );
        curl(
          h,
          trim,
          [
            [s * 0.99, 0.998, -0.24],
            [s * 0.92, 1.37, -0.22],
            [s * 0.96, 1.67, -0.132],
          ],
          [0.08, 0.055, 0.002],
        );
      } else if (['bear', 'mouse', 'pig', 'sheep', 'monkey'].includes(style)) {
        oval(h, shadow, s * 0.833, 0.674, 0, 0.402, 0.375, 0.211);
        oval(h, hair, s * 0.833, 0.691, 0.037, 0.365, 0.36, 0.194);
        oval(h, style === 'pig' ? pigments.p : trim, s * 0.858, 0.702, 0.155, 0.24, 0.237, 0.106);
      } else if (style === 'rabbit') {
        oval(h, hair, s * 0.641, 1.15, -0.01, 0.32, 0.807, 0.226, [0.064, 0, -s * 0.459]);
        oval(h, pigments.p, s * 0.656, 1.228, 0.166, 0.15, 0.61, 0.067, [0.064, 0, -s * 0.459]);
      } else if (has('floppy')) {
        oval(h, shadow, s * 1.018, -0.185, 0.006, 0.271, 0.778, 0.324, [0, 0.16, s * 0.214]);
      } else {
        const g = group(h, [s * 0.86, 0.418, 0], [0.064, 0, -s * 0.32]);
        loft(g, hair, [
          [-0.3, 0.4, 0.373],
          [0.177, 0.376, 0.28],
          [0.55, 0.26, 0.2],
          [0.982, 0.004, 0.009],
        ]);
        curl(
          g,
          trim,
          [
            [0, 0.018, 0.284],
            [0, 0.286, 0.246],
            [0, 0.742, 0.118],
          ],
          [0.102, 0.135, 0.002],
        );
      }
    }
  }
  // Small feet, a high waist and shoulder plates keep the sheet proportions.
  const spread = (heavy ? 1.22 : round ? 0.924 : 1) * (1 + stance * 0.026);
  for (const s of pair) {
    if (head !== 'puff' && head !== 'snow') {
      oval(p, hem, s * 0.409, 0.49, 0.054, 0.319, 0.46, 0.372);
      oval(p, dark, s * 0.438, 0.142, 0.127, 0.358, 0.15, 0.463);
      oval(p, plate ? trim : animal ? hair : shade(cloth, 0.84), s * 0.438, 0.233, 0.229, 0.344, 0.223, 0.438, [0, s * 0.083, 0]);
      if (!animal) hoop(p, trim, s * 0.412, 0.427, 0.049, 0.318, 0.37, 0.039);
      if (plate || mail) {
        oval(p, hem, s * 0.424, 0.496, 0.251, 0.263, 0.325, 0.205);
        oval(p, trim, s * 0.424, 0.474, 0.297, 0.236, 0.274, 0.21);
        stud(p, s * 0.424, 0.471, 0.497, hem, 0.056);
      }
    }
    if (has('wings'))
      for (let j = 0; j < 4; j++)
        curl(
          p,
          j % 2 ? shade(trim, 0.7) : trim,
          [
            [s * 0.451, 1.455, -0.426],
            [s * 1.131, 1.865 - 0.184 * j, -0.737],
            [s * (1.864 - 0.121 * j), 2.398 - 0.443 * j, -0.9],
          ],
          [0.129, 0.218, 0.007],
        );
  }
  if (head === 'puff') {
    oval(p, hair, 0, 1.04, 0, 1.267 + 0.027 * width, 1.061 + 0.022 * length, 1.206, null, 28);
    for (let i = -5; i <= 5; i++) {
      let x = 0.161 * i;
      curl(
        p,
        i % 2 ? light : hair,
        [
          [x * 0.45, 1.86, 0.16],
          [x * 0.898, 1.952 - 0.18 * x * x, 0.563],
          [x, 1.677 - 0.185 * x * x, 0.949 - 0.28 * x * x],
        ],
        [0.07, 0.158, 0.005],
      );
    }
    for (const s of pair) {
      curl(
        p,
        cloth,
        [
          [0.776 * s, 1.526, 0],
          [1.304 * s, 1.841, -0.05],
          [1.524 * s, 2.443, -0.195],
        ],
        [0.26, 0.139, 0.008],
      );
      curl(
        p,
        trim,
        [
          [1.085 * s, 1.628, 0.112],
          [1.047 * s, 1.981, 0.092],
          [0.892 * s, 2.14, 0.014],
        ],
        [0.123, 0.079, 0.002],
      );
      oval(p, iris, s * 0.286, 1.033, 1.169, 0.057, 0.069, 0.034);
      curl(
        p,
        shadow,
        [
          [0, 0.854, 1.18],
          [s * 0.061, 0.822, 1.191],
          [s * 0.139, 0.861, 1.181],
        ],
        0.023,
      );
    }
    return;
  }
  if (!dress || plate) oval(p, cloth, 0, 1.074, 0, 0.854 * spread, 0.812, 0.638);
  if (dress || cut === 'coat') {
    const r = cut === 'cloak' ? 1.391 : cut === 'puff' ? 1.158 : dress ? 1.063 : 0.821;
    loft(
      p,
      cloth,
      [
        [0.228, 0.01, 0.01],
        [0.281, r * 0.94, 0.745],
        [0.499, r, 0.862],
        [0.923, r * 0.845, 0.663],
        [1.31, 0.706, 0.588],
        [1.794, 0.841, 0.669],
        [1.96, 0.229, 0.16],
      ],
      0.048,
      11,
    );
    const edge = Array.from({ length: 37 }, (_, i) => {
      const a = (PI * i) / 18,
        b = 1 + 0.05 * cos(11 * a + 0.24);
      return [r * b * 1.009 * sin(a), 0.395 + 0.012 * cos(a * 7), 0.86 * b * cos(a)];
    });
    curl(p, trim, edge, 0.048, 154);
    if (has('apron')) {
      loft(
        p,
        trim,
        [
          [0.424, 0.479, 0.036, 0, 0.859],
          [0.538, 0.609, 0.119, 0, 0.789],
          [0.923, 0.45, 0.145, 0, 0.641],
          [1.164, 0.311, 0.084, 0, 0.667],
        ],
        0.042,
        7,
      );
      strap(p, cloth, 0, 1.093, 0.776, 0.106);
    }
    if (has('ruffles') || cut === 'puff')
      for (let j = -5; j <= 5; j++)
        oval(p, trim, r * 0.936 * sin(0.264 * j), 0.383, 0.803 * cos(0.264 * j), 0.201, 0.155, 0.14, null, 9);
  }
  if (!round) {
    band(p, hem, 1.063, 0.896 * spread, 0.716, 0.182);
    hoop(p, trim, 0, 1.087, 0, 0.896 * spread, 0.717, 0.038);
    if (!has('apron')) strap(p, has('redbelt') ? red : trim, 0, 1.061, 0.693, 0.109);
    if (plate || mail) {
      for (let i = 0; i < 3; i++) {
        band(p, i === 2 ? cloth : shade(cloth, 0.86), 1.239 + 0.141 * i, (0.857 + 0.026 * i) * spread, 0.668 + i * 0.035, 0.153);
        hoop(p, i === 0 ? hem : trim, 0, 1.18 + 0.141 * i, 0, (0.856 + i * 0.026) * spread, 0.68 + i * 0.035, 0.031);
      }
      for (const s of pair) oval(p, trim, s * 0.484, 0.759, 0.435, 0.383, 0.278, 0.236, [0, s * 0.324, s * 0.181]);
    }
    for (const s of pair) {
      const arm = group(p, [s * 0.944 * spread, 1.297, 0.018], [-0.324 - 0.032 * stance, 0, -s * 0.119]);
      for (let i = 0; i < 2; i++) hoop(arm, i ? hem : trim, 0, -0.208 + 0.095 * i, 0, 0.319, 0.334, 0.027);
      oval(arm, cloth, 0, 0, 0, 0.323, 0.518, 0.35);
      if (plate || mail || has('pauldrons')) {
        const amp = heavy ? 1.32 : 1;
        oval(arm, plate ? cloth : trim, 0, 0.321, 0, 0.456 * amp, 0.402 * amp, 0.473);
        hoop(arm, hem, 0, 0.217, 0, 0.465 * amp, 0.467, 0.052);
        for (let n = -1; n <= 1; n++) stud(arm, n * 0.167, 0.31, 0.452 - 0.041 * abs(n), trim, 0.041);
      }
      hoop(arm, trim, 0, -0.253, 0, 0.32, 0.329, 0.058);
      const mitt = plate || mail || has('gauntlets') ? shade(trim, 0.84) : has('cuffs') ? trim : skin;
      oval(arm, mitt, 0, -0.456, 0.072, 0.277, 0.286, 0.29);
      oval(arm, mitt, -s * 0.191, -0.413, 0.23, 0.128, 0.163, 0.132);
      if (!animal)
        for (let j of [-1, 0, 1]) {
          const x = j * 0.105;
          curl(
            arm,
            shade(mitt, 0.49),
            [
              [x, -0.376, 0.329],
              [x, -0.472, 0.363 - 0.018 * abs(j)],
              [x, -0.612, 0.314],
            ],
            [0.004, 0.014, 0.002],
          );
          if (plate) stud(arm, x, -0.461, 0.379, trim, 0.046);
        }
      if (plate) for (let j = -1; j <= 1; j++) oval(arm, cloth, 0.122 * j, -0.475, 0.305, 0.086, 0.146, 0.072, null, 8);
    }
  } else if (!['goose', 'deer', 'pig', 'dog', 'cat', 'mushroom', 'snow', 'rabbit', 'wolf', 'owl', 'goat', 'sheep'].includes(head)) {
    for (const s of pair) oval(p, cloth, s * 0.843, 1.008, 0, 0.274, 0.477, 0.297, [0, 0, s * 0.276]);
  }
  if (has('scarf') || has('collar') || cut === 'cape' || cut === 'cloak' || has('mantle')) {
    hoop(p, hem, 0, 1.65, 0, 1, 0.746, 0.263, [1.633, 0, 0.092]);
    hoop(p, has('scarf') ? trim : cloth, 0, 1.772, 0, 1.038, 0.789, 0.184, [1.588, 0, -0.108]);
  }
  if (!['lion', 'filigree', 'pilgrim', 'mantle'].includes(stitch) && (has('ruby') || has('pin') || has('jewel') || has('bell')))
    strap(p, has('ruby') ? red : has('bell') ? gold : iris, 0, 1.534, 0.864, 0.155);
  if (has('cape') || has('mantle') || cut === 'cape') tools.cloak(p, hem, trim, 1.948, 0.24, 1.12);
  if (has('sword')) {
    const sword = group(p, [1.172, 0.974, 0.61], [0.04, 0, -0.18]);
    curl(
      sword,
      umber,
      [
        [0, -0.45, 0],
        [0, 0.55, 0],
      ],
      0.085,
    );
    curl(
      sword,
      gold,
      [
        [-0.36, 0.342, 0],
        [0, 0.415, 0],
        [0.36, 0.342, 0],
      ],
      0.07,
    );
    loft(
      sword,
      silver,
      [
        [0.425, 0.085, 0.041],
        [0.61, 0.148, 0.05],
        [2.131, 0.094, 0.037],
        [2.487, 0.001, 0.001],
      ],
      0.14,
      4,
      8,
    );
  }
  if (has('ribs'))
    for (let n = 0; n < 3; n++)
      curl(
        p,
        bone,
        [
          [-0.522, 1.514 - n * 0.19, 0.592],
          [0, 1.408 - n * 0.19, 0.719],
          [0.522, 1.514 - n * 0.19, 0.592],
        ],
        0.057,
      );
  if (has('gift') || has('drum')) {
    oval(p, trim, 0, 1.064, 0.93, 0.526, 0.354, 0.352);
    hoop(p, gold, 0, 1.316, 0.93, 0.51, 0.334, 0.039);
  }
  if (has('lamp')) {
    oval(p, gold, 1.35, 1.057, 0.592, 0.247, 0.355, 0.247);
    loop(p, trim, 1.35, 1.309, 0.592, 0.211, 0.345, 0.055);
  }
  if (has('spikes'))
    for (let j = -3; j <= 3; j++) {
      const a = j * 0.438;
      curl(
        p,
        trim,
        [
          [0.78 * sin(a), 1.47, 0.58 * cos(a)],
          [1.12 * sin(a), 1.24, 0.86 * cos(a)],
        ],
        [0.12, 0.003],
      );
    }
  // Sculpt the layers between the belt and chin separately, so the trim
  // holds its shape around the shoulders as the character turns.
  function tailoring() {
    const raised = shade(trim, 1.19),
      lining = shade(trim, 0.6);
    const arc = (y, z, rise, x, color, r) => {
      const line = Array.from({ length: 19 }, (_, j) => {
        const a = x * (j / 9 - 1);
        return [spread * 0.951 * sin(a), y + rise * (1 - cos(a)), z * cos(a)];
      });
      curl(p, color, line, r, 35);
    };
    if (round && stitch !== 'court' && stitch !== 'bow') return;
    if (!round) {
      for (const s of pair) {
        const leg = group(p, [s * 0.435, 0.215, 0.23], [0, s * 0.084, 0]);
        hoop(leg, hem, 0, -0.076, 0.011, 0.345, 0.44, 0.023);
        if (plate || mail) {
          for (let i = 0; i < 2; i++) {
            hoop(p, i ? hem : raised, s * 0.483, 0.68 + i * 0.072, 0.436, 0.368, 0.237, 0.022, [1.61, 0.04, s * 0.18]);
          }
        }
      }
    }
    switch (stitch) {
      case 'order':
      case 'lion':
      case 'night':
      case 'relic':
      case 'filigree': {
        const metal = stitch === 'filigree' ? gold : stitch === 'relic' ? bone : trim;
        const z = has('collar') || has('mantle') || has('scarf') ? 1.013 : 0.762;
        for (const s of pair) {
          curl(
            p,
            metal,
            [
              [0, 1.26, z],
              [s * 0.256, 1.438, z * 0.976],
              [s * 0.621, 1.582, z * 0.746],
              [s * 0.744, 1.55, z * 0.56],
            ],
            [0.036, 0.057, 0.044, 0.017],
          );
          for (let i = 0; i < 3; i++) {
            const x = 0.12 + i * 0.122;
            if (stitch === 'lion' || stitch === 'filigree') {
              curl(
                p,
                metal,
                [
                  [s * x, 1.31 + i * 0.064, z],
                  [s * (x + 0.185), 1.311 + i * 0.047, z * 0.96],
                  [s * (x + 0.361), 1.426 + i * 0.063, z * 0.74],
                ],
                [0.017, 0.044, 0.005],
              );
            } else if (stitch === 'night') {
              curl(
                p,
                metal,
                [
                  [s * x, 1.46, z * 0.93],
                  [s * (x + 0.13), 1.5, z * 0.84],
                  [s * (x + 0.241), 1.618, z * 0.81],
                ],
                [0.065, 0.079, 0.005],
              );
            } else stud(p, s * (0.41 + i * 0.149), 1.37 + i * 0.079, z * (0.89 - i * 0.112), metal, 0.039);
          }
        }
        if (stitch === 'order' || stitch === 'relic') {
          curl(
            p,
            metal,
            [
              [0, 1.165, z + 0.027],
              [0, 1.463, z + 0.047],
              [0, 1.67, z - 0.006],
            ],
            0.052,
          );
          curl(
            p,
            metal,
            [
              [-0.16, 1.47, z + 0.021],
              [0, 1.47, z + 0.062],
              [0.16, 1.47, z + 0.021],
            ],
            0.046,
          );
        } else strap(p, stitch === 'lion' ? red : iris, 0, 1.428, z, 0.123);
        break;
      }
      case 'pilgrim':
      case 'mantle':
      case 'thorns': {
        for (let j = 0; j < 3; j++)
          arc(1.364 + j * 0.112, 0.812 + j * 0.05, 0.34 - j * 0.071, 1.694, j === 0 ? hem : shade(cloth, 0.75 + 0.16 * j), 0.118);
        arc(1.299, 0.887, 0.359, 1.688, trim, 0.021);
        if (stitch === 'thorns') {
          for (const s of pair)
            for (let j = 0; j < 3; j++)
              curl(
                p,
                trim,
                [
                  [s * 0.758, 1.512, 0.468],
                  [s * 1.12, 1.66, 0.373 - j * 0.23],
                  [s * (1.376 + 0.12 * j), 1.95 + 0.184 * j, 0.415 - j * 0.23],
                ],
                [0.141, 0.112, 0.004],
              );
        } else strap(p, stitch === 'pilgrim' ? gold : trim, 0, 1.41, 0.939, 0.115);
        break;
      }
      case 'scallops':
      case 'court':
      case 'lace':
      case 'veil':
      case 'leaves':
      case 'bow': {
        const c = stitch === 'court' ? gold : stitch === 'veil' ? bone : trim;
        arc(1.388, 0.661, 0.46, 1.27, c, 0.058);
        for (let j = -4; j <= 4; j++) {
          let a = 0.233 * j;
          const x = 0.912 * sin(a),
            y = 1.366 + 0.445 * (1 - cos(a)),
            z = 0.661 * cos(a);
          if (stitch === 'leaves')
            curl(
              p,
              shade(cloth, 1.21),
              [
                [x, y, z],
                [x * 1.07, y - 0.169, z + 0.054],
                [x * 1.09, y - 0.296, z + 0.03],
              ],
              [0.025, 0.113, 0.004],
            );
          else if (stitch === 'lace' || stitch === 'scallops') loop(p, c, x, y - 0.066, z, 0.094, 0.111, 0.025);
          else stud(p, x, y, z + 0.039, stitch === 'court' ? bone : c, 0.071);
        }
        if (stitch === 'bow' || stitch === 'lace' || stitch === 'court') {
          for (const s of pair) {
            oval(p, c, s * 0.153, 1.34, 0.715, 0.185, 0.118, 0.086, [0, 0, s * 0.36]);
            curl(
              p,
              c,
              [
                [0, 1.321, 0.72],
                [s * 0.161, 1.145, 0.739],
                [s * 0.198, 1.04, 0.755],
              ],
              [0.037, 0.055, 0.014],
            );
          }
          strap(p, stitch === 'court' ? red : cloth, 0, 1.353, 0.775, 0.073);
        }
        if (stitch === 'veil') tools.cloak(p, shade(bone, 0.85), c, 1.887, 0.183, 1.021);
        break;
      }
      case 'tailor':
      case 'harness':
        for (const s of pair) {
          curl(
            p,
            trim,
            [
              [s * 0.554, 1.84, 0.496],
              [s * 0.51, 1.537, 0.567],
              [s * 0.239, 1.284, 0.679],
              [s * 0.026, 1.11, 0.713],
            ],
            [0.026, 0.088, 0.066, 0.015],
          );
          for (let j = 0; j < 2; j++) stud(p, s * 0.152, 1.304 + j * 0.182, 0.693, raised, 0.052);
        }
        if (stitch === 'harness') {
          curl(
            p,
            lining,
            [
              [-0.84, 1.716, 0.403],
              [-0.375, 1.406, 0.739],
              [0.361, 1.009, 0.719],
              [0.787, 0.883, 0.463],
            ],
            0.096,
          );
          strap(p, trim, -0.19, 1.287, 0.814, 0.092);
        }
        break;
    }
  }
  tailoring();
  if (head === 'headless') {
    hoop(p, trim, 0, 1.777, 0, 0.546, 0.438, 0.146);
    oval(p, black, 0, 1.768, 0, 0.556, 0.127, 0.459);
    return;
  }
  let h = group(p, [0, 2.723 + length * 0.022, 0], [0.045 + 0.019 * brow, 0, 0]);
  const skullScale = [1 + width * 0.028, 1 + length * 0.032, 1 + width * 0.014];
  h.scale.set(...skullScale);
  const faceColor = has('ghost')
    ? pigments.W
    : head === 'masked'
      ? shadow
      : animal || head === 'pumpkin' || head === 'cyclops' || head === 'wrap'
        ? hair
        : head === 'skull' || head === 'mask' || head === 'clown' || head === 'beak'
          ? bone
          : head === 'shade'
            ? black
            : skin;
  const face = (col) =>
    loft(
      h,
      col,
      [
        [-0.974, 0.081, 0.107, 0, 0.12],
        [-0.863, 0.66, 0.642, 0, 0.098],
        [-0.555, 1.022, 0.932, 0, 0.018],
        [-0.067, 1.137, 1.037],
        [0.512, 1.041, 0.927],
        [0.918, 0.694, 0.566],
        [1.097, 0.01, 0.01],
      ],
      0,
      8,
      24,
    );
  const visor = ['helm', 'pointed', 'cross', 'visor'].includes(head);
  if (head === 'hollow' || has('hood')) {
    const pt = (t, u, off = 0) => {
      let a = t * 2 * PI,
        b = cos(a),
        q = sin(a),
        r = (0.003 + 1.286 * sin(u * 2.29)) * (1 - 0.101 * b + 0.029 * cos(7 * a)) + off;
      const cover = head === 'hollow' ? 1 : 1.207;
      return [
        r * q * cover,
        cover * (0.995 * r * b + 0.069 * sin(3 * a) - 0.251 * u * u + 0.167 * max(b, 0) ** 7 * u ** 3),
        cover * (0.029 * cos(6 * a) - 1.304 * cos(2.495 * u) - 0.173 * u * q * q),
      ];
    };
    surface(h, head === 'hollow' ? hair : cloth, 32, 16, pt, true, true).userData.both = true;
    for (const [u, m, r] of [
      [1, hem, 0.083],
      [0.964, trim, 0.029],
    ])
      curl(
        h,
        m,
        Array.from({ length: 37 }, (_, i) => pt(i / 36, u, 0.005)),
        r,
        65,
      );
    if (head === 'hollow') {
      oval(h, black, 0, -0.155, 0.338, 1.046, 1.024, 0.564);
      if (has('ears') || has('horns')) ears(h, has('horns') ? 'horns' : 'cat');
      return;
    }
    h.scale.multiplyScalar(0.967);
    if (has('ears')) {
      for (const s of pair)
        loft(group(h, [s * 0.911, 0.688, 0], [0, 0, -s * 0.36]), cloth, [
          [-0.26, 0.412, 0.39],
          [0.396, 0.296, 0.287],
          [0.885, 0.012, 0.023],
        ]);
    }
    h = group(h, [0, -0.13, 0]);
    h.scale.setScalar(0.875);
  }
  if (visor) {
    face(hair);
    const slit = (u, v, o = 0) => {
      let a = (u - 0.5) * 2.41;
      return [(1.161 + o) * sin(a), -0.694 + v * 1.213 + 0.258 * sin(a) ** 2, (1.117 + o) * cos(a) + 0.123 * (1 - abs(sin(a)))];
    };
    surface(h, head === 'cross' ? shade(hair, 0.827) : head === 'visor' ? dark : hair, 22, 6, slit, false);
    for (const v of [0, 1])
      curl(
        h,
        trim,
        Array.from({ length: 25 }, (_, i) => slit(i / 24, v, 0.028)),
        0.065,
        30,
      );
    surface(h, black, 24, 4, (u, v) => slit(0.09 + 0.82 * u, 0.376 + 0.251 * v + 0.23 * abs(u - 0.5), 0.042), false);
    if (head === 'cross' || head === 'pointed') surface(h, black, 8, 9, (u, v) => slit(0.5 + (u - 0.5) * 0.123, v, 0.052), false);
    if (head === 'cross' || head === 'pointed')
      for (const s of pair) {
        for (const t of [0.122, 0.93]) for (const j of [0.152, 0.254, 0.36]) stud(h, ...slit(0.5 + s * j, t, 0.028), hem, 0.039);
        curl(h, trim, [slit(0.5 + s * 0.078, 0.039, 0.032), slit(0.5 + s * 0.078, 0.36, 0.032)], 0.027);
      }
    if (head === 'visor') oval(h, pigments.A, 0, -0.272, 1.223, 0.645, 0.184, 0.085);
    if (head === 'helm')
      for (const s of pair)
        for (let i = 0; i < 3; i++)
          curl(h, black, [slit(0.5 + s * (i + 1) * 0.07, 0.038, 0.051), slit(0.5 + s * (i + 1) * 0.07, 0.347, 0.051)], 0.042);
    if (has('ridge') || has('fin'))
      curl(
        h,
        trim,
        [
          [0, 0.538, 1.209],
          [0, 0.994, 0.716],
          [0, 1.146, -0.038],
          [0, 0.851, -0.771],
        ],
        [0.124, 0.195, 0.147, 0.033],
      );
    if (head === 'pointed')
      loft(
        h,
        hair,
        [
          [0.546, 0.998, 0.884],
          [0.946, 0.812, 0.73],
          [1.529, 0.044, 0.043],
        ],
        0.025,
        6,
      );
    if (has('band')) strap(h, pigments.l, 0, 0.441, 1.154, 0.324);
    for (const s of pair) {
      oval(h, hem, s * 1.068, 0.048, 0.004, 0.277, 0.514, 0.466);
      oval(h, trim, s * 1.185, 0.048, 0.004, 0.193, 0.422, 0.355);
    }
    if (has('horns')) ears(h, 'horns');

    const rim = shade(trim, 1.18);
    for (const s of pair) {
      // Rolled edges, sprung cheek hinges, overlapping plates at the nape.
      for (let j = 0; j < 3; j++) stud(h, s * 1.354, 0.257 - 0.19 * j, 0.107, hem, 0.062);
      loop(h, hem, s * 1.056, 0.265, 0.404, 0.141, 0.137, 0.039);
      stud(h, s * 1.059, 0.271, 0.414, trim, 0.093);
      for (const a of [0.41, 0.797]) {
        const points = Array.from({ length: 13 }, (_, j) => {
          const t = 0.49 + j * 0.159;
          return [s * a * 1.07 * cos(t), 1.115 * sin(t), 1.063 * cos(t) * Math.sqrt(1 - a * a)];
        });
        curl(h, rim, points, 0.032, 24);
      }
      for (const v of [0, 1]) {
        const path = Array.from({ length: 14 }, (_, j) => {
          const u = 0.5 + s * (0.068 + 0.027 * j);
          return slit(u, 0.357 + 0.298 * v + 0.23 * abs((u - 0.5) / 0.82), 0.059);
        });
        curl(h, v ? hem : rim, path, 0.023, 21);
      }
    }
    for (let j = 0; j < 3; j++) {
      curl(
        h,
        j === 0 ? hem : trim,
        Array.from({ length: 21 }, (_, i) => {
          const a = (i - 10) * 0.125;
          return [1.068 * sin(a), -0.354 - j * 0.148 + 0.127 * cos(a), -(1.025 - 0.051 * j) * cos(a)];
        }),
        0.046,
        36,
      );
    }
    if (head === 'helm') {
      for (const s of pair) {
        curl(
          h,
          trim,
          [
            [s * 0.032, 0.538, 1.182],
            [s * 0.114, 0.087, 1.274],
            [s * 0.135, -0.24, 1.237],
            [s * 0.053, -0.638, 1.273],
          ],
          [0.043, 0.085, 0.05, 0.023],
        );
        stud(h, s * 0.573, -0.563, 1.06, hem, 0.043);
      }
    }
  } else if (head === 'mushroom') {
    oval(h, hair, 0, 0.137, 0, 1.563, 0.93, 1.425);
    oval(h, trim, 0, -0.316, 0, 1.372, 0.187, 1.324);
    for (let i = 0; i < 8; i++) oval(h, iris, 1.231 * sin(i * 0.785), 0.718, 1.103 * cos(i * 0.785), 0.219, 0.135, 0.192);
  } else {
    face(faceColor);
    const skull = ['skull', 'mask', 'masked', 'beak', 'clown'].includes(head);
    if (has('cranium'))
      for (const s of pair) {
        curl(
          h,
          shadow,
          [
            [0.22 * s, 0.89, 0.552],
            [0.031 * s, 0.614, 0.831],
            [0.274 * s, 0.482, 0.916],
            [0.14 * s, 0.251, 0.991],
          ],
          [0.004, 0.034, 0.019, 0.004],
        );
      }
    if (head === 'masked')
      for (const s of pair)
        curl(
          h,
          gold,
          [
            [s * 0.995, 0.256, 0.565],
            [s * 0.64, 0.033, 0.881],
            [s * 0.249, -0.123, 1.021],
            [0, -0.587, 0.946],
          ],
          [0.014, 0.052, 0.042, 0.005],
        );
    for (const s of head === 'cyclops' ? [0] : pair) {
      const x = 0.472 * s;
      if (has('blind') || (head === 'shade' && !has('redEyes'))) continue;
      if (skull) oval(h, shadow, x, -0.151, 0.953, 0.31, 0.264, 0.14, [0, s * 0.373, s * 0.265]);
      oval(h, skull ? black : dark, x, -0.148, s === 0 ? 1.011 : 0.937, skull ? 0.267 : 0.146, skull ? 0.211 : 0.189, 0.088, [
        0,
        s * 0.356,
        s * 0.223,
      ]);
      if (!skull || head === 'clown')
        oval(h, has('hetero') && s === 1 ? pigments.A : iris, x, -0.166, s === 0 ? 1.072 : 0.999, 0.097, 0.146, 0.037, [
          0,
          s * 0.326,
          0,
        ]);
      if (!animal && !skull && head !== 'shade' && s) {
        const browInk = shadow;
        curl(
          h,
          browInk,
          [
            [s * 0.316, 0.131, 0.984],
            [s * 0.47, 0.205, 0.941],
            [s * 0.679, 0.183, 0.813],
          ],
          [0.009, 0.032, 0.004],
        );
        curl(
          h,
          shade(skin, 0.739),
          [
            [x - 0.119 * s, -0.294, 0.937],
            [x, -0.339, 0.917],
            [x + s * 0.116, -0.285, 0.876],
          ],
          [0.004, 0.019, 0.003],
        );
        oval(h, black, x, -0.14, 1.026, 0.048, 0.093, 0.024, [0, s * 0.281, 0], 10);
        stud(h, x + s * 0.022, -0.218, 1.032, shade(iris, 1.63), 0.021);

        curl(
          h,
          dark,
          [
            [x - s * 0.13, -0.071, 1.003],
            [x, -0.001, 0.995],
            [x + s * 0.188, 0.024, 0.89],
          ],
          [0.002, 0.036, 0.009],
        );
      }
      if (!skull && head !== 'shade') stud(h, x - 0.032, -0.099, s === 0 ? 1.109 : 1.032, bone, 0.036);
    }
    if (skull) {
      if (head === 'beak')
        curl(
          h,
          trim,
          [
            [0, 0.06, 0.928],
            [0, -0.31, 1.121],
            [0, -0.939, 1.287],
          ],
          [0.228, 0.223, 0.014],
        );
      else if (head === 'clown') oval(h, red, 0, -0.327, 1.081, 0.191, 0.166, 0.19);
      else oval(h, black, 0, -0.364, 0.99, 0.089, 0.104, 0.036);
      if (head === 'skull' || head === 'clown')
        for (let i = -2; i <= 2; i++) oval(h, bone, i * 0.13, -0.714, 0.821, 0.062, 0.143, 0.109);
      if (has('ruby')) strap(h, red, 0, 0.438, 0.976, 0.144);
    } else if (animal) {
      if (['pig', 'wolf', 'bear', 'dog', 'sheep', 'goat', 'deer', 'mouse'].includes(head)) {
        oval(h, head === 'pig' ? pigments.p : shade(hair, 1.27), 0, -0.444, 0.93, 0.53, 0.335, 0.376);
        if (head === 'pig') for (const s of pair) oval(h, shadow, s * 0.151, -0.442, 1.281, 0.066, 0.109, 0.042);
        else oval(h, black, 0, -0.366, 1.279, 0.17, 0.119, 0.081);
      } else if (['goose', 'owl', 'snow'].includes(head))
        oval(h, head === 'snow' ? dark : pigments.o, 0, -0.414, 1.042, 0.262, 0.128, 0.245);
      else
        curl(
          h,
          shadow,
          [
            [-0.213, -0.446, 0.94],
            [0, -0.511, 0.932],
            [0.213, -0.446, 0.94],
          ],
          0.022,
        );
      if (!['goose', 'frog', 'snow', 'owl'].includes(head)) ears(h, head);
      if (has('stripes') || has('patches') || has('spots') || has('marks') || has('scar'))
        for (let i = -1; i <= 1; i++)
          curl(
            h,
            trim,
            [
              [i * 0.28, 0.712, 0.644],
              [i * 0.306, 0.395, 0.911],
              [i * 0.322, 0.133, 1.003],
            ],
            [0.047, 0.128, 0.004],
          );
    } else if (head !== 'shade')
      curl(
        h,
        head === 'pumpkin' ? black : umber,
        [
          [-0.139, -0.534, 0.928],
          [0, -0.562, 0.936],
          [0.139, -0.534, 0.928],
        ],
        0.017,
      );

    if (['fringe', 'wave', 'bob', 'beard', 'tails', 'long', 'flare', 'curls', 'sweep', 'mask', 'shaved'].includes(head)) {
      const length = head === 'long' ? 1.62 : head === 'bob' ? 0.941 : head === 'shaved' ? 0.17 : 0.714;
      // Skull cap swept down the nape. Individual locks break up the hairline.
      surface(
        h,
        hair,
        32,
        13,
        (u, v) => {
          const a = u * 2 * PI,
            c = cos(a),
            t = 0.008 + v * (1.411 + 1.34 * (1 - c) * 0.5);
          const radius = 1.226 * sin(t) * (1 + 0.036 * cos(10 * a + t));
          return [radius * sin(a), 1.188 * cos(t) - length * v ** 4 * (1 - c) * 0.338, radius * c - 0.055];
        },
        true,
        true,
      ).userData.both = true;
      const fall = head === 'mask' ? 0.41 : has('blind') ? -0.356 : head === 'sweep' || head === 'fringe' ? -0.054 : 0.094;
      const count = head === 'shaved' ? 2 : head === 'flare' ? 7 : 9;
      for (let i = 0; i < count; i++) {
        let a = ((i - (count - 1) * 0.5) * 2) / (count - 1),
          q = abs(a),
          t = head === 'sweep' ? 0.395 : head === 'wave' ? -0.233 : 0;
        const pts = [
          [a * 0.314 + t, 1.075, 0.145],
          [a * 0.854 + t * 0.42, 0.832, 0.659 - q * 0.209],
          [a * 1.042, 0.434, 1.052 - q * q * 0.478],
          [a * 1.069 - t * 0.545, fall - 0.43 * q ** 5 + 0.077 * sin(i * 4.41), 1.117 - q * q * 0.51],
        ];
        if (head === 'flare') pts[3] = [a * 1.33, 1.606 - 0.491 * q, 0.673];
        if (head === 'shaved') pts[3] = [a, 0, 0.53];
        curl(h, i % 3 === 2 ? light : i % 3 ? hair : shade(hair, 0.855), pts, [0.109, 0.291, 0.207, 0.007], 17);
        if (i % 2)
          curl(
            h,
            light,
            pts.map(([x, y, z], j) => [x, y + 0.019, z + [0.026, 0.209, 0.15, 0.001][j]]),
            [0.001, 0.033, 0.016, 0.001],
            16,
          );
      }
      for (const s of pair) {
        if (head !== 'shaved')
          curl(
            h,
            hair,
            [
              [s * 0.752, 0.764, 0.374],
              [s * 1.052, 0.124, 0.392],
              [s * 1.046, -length * 0.71, 0.389],
              [s * 0.871, -length - 0.157, 0.535],
            ],
            [0.12, 0.262, 0.19, 0.008],
          );
        if (head === 'tails' || head === 'curls' || head === 'long')
          for (let i = 0; i < 3; i++) {
            const x = 1.01 + 0.15 * i,
              z = -0.45 + i * 0.196;
            curl(
              h,
              i === 1 ? shadow : hair,
              [
                [s * 0.817, 0.392, -0.435],
                [s * x, 0.211, z],
                [s * (x + 0.053), -0.515, z],
                [s * (x - 0.064), -1.171, z + 0.226],
                [s * (x + 0.062), -1.842 + i * 0.131, z + 0.421],
              ],
              [0.14, 0.319, 0.271, 0.194, 0.012],
              24,
            );
          }
        if (head === 'curls') for (let i = 0; i < 5; i++) oval(h, hair, s * 1.246, 0.255 - 0.32 * i, 0.014, 0.332, 0.311, 0.427);
      }
    }
    if (has('ears') && !has('hood')) ears(h, 'cat');
    if (has('horns') || has('antlers')) ears(h, has('antlers') ? 'antlers' : 'horns');
    if (has('blind') && !['fringe'].includes(head)) oval(h, hair, 0, 0.064, 0.953, 0.809, 0.361, 0.184);
    if (head === 'beard' || has('beard'))
      for (let j = -3; j <= 3; j++) {
        const x = j * 0.194;
        curl(
          h,
          head === 'beard' ? hair : trim,
          [
            [x, -0.337, 0.841],
            [x, -0.719, 1.038],
            [x * 0.647, -1.36 + 0.142 * abs(j), 0.967],
          ],
          [0.113, 0.199, 0.021],
        );
      }
    if (head === 'wrap')
      for (let i = 0; i < 4; i++)
        hoop(h, trim, 0, 0.081 + i * 0.233, 0, 1.076 - 0.048 * i, 0.974 - 0.051 * i, 0.154, [1.51, 0, (i % 2 ? 1 : -1) * 0.196]);
    if (has('mane'))
      for (let i = 0; i < 13; i++) {
        const a = (PI * 2 * i) / 13;
        curl(
          h,
          cloth,
          [
            [0.8 * sin(a), 0.782 * cos(a), 0],
            [1.175 * sin(a), 1.064 * cos(a), 0.023],
            [1.62 * sin(a + 0.158), 1.435 * cos(a + 0.158), 0],
          ],
          [0.187, 0.361, 0.008],
        );
      }
  }
  if (animal) {
    for (const s of pair) {
      if (stitch === 'fangs' || stitch === 'tuft') {
        const fur = shade(hair, 1.135);
        for (let i = 0; i < 5; i++) {
          const v = 0.084 - i * 0.115;
          curl(
            h,
            i % 2 ? fur : hair,
            [
              [s * 0.763, v, 0.507],
              [s * 0.987, v - 0.116, 0.399],
              [s * (1.246 - i * 0.042), v - 0.242, 0.381],
            ],
            [0.09, 0.163, 0.006],
          );
        }
        for (let j = 0; j < 3; j++)
          oval(p, shade(hair, 0.86), s * 0.432 + j * 0.135 - 0.14, 0.216, 0.621, 0.079, 0.106, 0.086, null, 9);
        if (['cat', 'dog', 'wolf', 'rabbit', 'mouse'].includes(head)) {
          for (let i = 0; i < 3; i++) {
            const y = -0.415 - i * 0.069;
            curl(
              h,
              shadow,
              [
                [s * 0.369, y, 1.01],
                [s * 0.814, y + 0.04, 0.874],
                [s * 1.29, y + 0.108 - i * 0.094, 0.697],
              ],
              [0.021, 0.014, 0.002],
            );
          }
        }
        if (stitch === 'fangs')
          curl(
            h,
            bone,
            [
              [s * 0.267, -0.556, 1.113],
              [s * 0.284, -0.691, 1.124],
              [s * 0.24, -0.86, 1.188],
            ],
            [0.072, 0.061, 0.003],
          );
      }
    }
    if (head === 'pig')
      curl(
        p,
        hair,
        [
          [0, 0.736, -0.45],
          [0.125, 1.021, -0.846],
          [0.423, 0.857, -0.796],
          [0.155, 0.721, -0.825],
          [0.143, 0.906, -0.858],
        ],
        [0.105, 0.094, 0.077, 0.05, 0.013],
        26,
      );
    else if (head === 'cat' || head === 'wolf' || head === 'dog')
      curl(
        p,
        hair,
        [
          [0, 0.593, -0.411],
          [0.79, 0.721, -0.776],
          [1.021, 1.227, -0.714],
          [0.797, 1.547, -0.676],
        ],
        [0.13, 0.246, 0.174, 0.017],
        24,
      );
  }
  if (has('veil')) oval(h, trim, 0, -0.251, -0.721, 1.182, 1.421, 0.63);
  if (
    has('wrap') ||
    has('band') ||
    has('santa') ||
    has('cap') ||
    has('bonnet') ||
    has('chef') ||
    has('brim') ||
    has('kettle') ||
    has('helm') ||
    has('witch') ||
    has('top')
  ) {
    const c = has('santa') ? red : has('bonnet') || has('chef') ? bone : has('helm') || has('kettle') ? silver : cloth;
    const brim = has('witch') || has('brim') || has('top') ? 1.594 : has('kettle') ? 1.381 : 1.142;
    oval(h, c, 0, 0.646, 0, brim, 0.148, brim * 0.98);
    if (has('top') || has('chef')) {
      band(h, c, 1.202, 0.89, 0.897, 1.144);
      oval(h, c, 0, 1.77, 0, 0.926, 0.136, 0.926);
    } else if (has('witch') || has('santa'))
      curl(
        h,
        c,
        [
          [0, 0.684, 0],
          [0, 1.088, 0],
          [0.24, 1.694, -0.018],
          [0.956, 1.479, -0.053],
        ],
        [1.016, 0.726, 0.326, 0.019],
      );
    else if (!has('band')) oval(h, c, 0, 0.842, -0.02, 1.108, 0.637, 1.112);
    hoop(h, has('santa') ? bone : trim, 0, 0.76, 0, 1.098, 1.097, 0.079);
    if (has('bonnet') || has('chef'))
      for (let i = 0; i < 12; i++)
        oval(h, c, 1.051 * sin((i * PI) / 6), 0.894, 1.061 * cos((i * PI) / 6), 0.269, 0.269, 0.251, null, 9);
    if (has('santa')) oval(h, bone, 0.949, 1.429, 0, 0.232, 0.227, 0.225);
  }
  if (has('crown')) {
    band(h, gold, 1.142, 0.72, 0.712, 0.255);
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * PI) / 7;
      curl(
        h,
        gold,
        [
          [0.671 * sin(a), 1.08, 0.671 * cos(a)],
          [0.711 * sin(a), 1.323, 0.711 * cos(a)],
          [0.877 * sin(a), 1.651, 0.877 * cos(a)],
        ],
        [0.179, 0.129, 0.015],
      );
    }
    strap(h, red, 0, 1.239, 0.734, 0.123);
  }
  if (has('roses') || has('bows') || has('bow') || has('ribbon') || has('ribbons') || has('bells')) {
    for (const s of has('bows') || has('ribbons') || has('bells') ? pair : [-1]) {
      const x = s * 0.895;
      for (const t of pair) oval(h, has('roses') ? red : trim, x + t * 0.191, 0.721, 0.684, 0.243, 0.22, 0.13, [0, 0, -t * 0.378]);
      stud(h, x, 0.726, 0.799, has('bells') ? gold : cloth, 0.149);
    }
  }
  if (has('sprout')) for (const s of pair) oval(h, trim, s * 0.28, 1.422, 0, 0.16, 0.449, 0.188, [0, 0, -s * 0.743]);
  if (has('plume')) plume(h, trim, -1, 0.411, 1.047, 0.026, 1.56);
  if (has('high')) hoop(h, hair, 0, -0.869, 0, 0.927, 0.868, 0.195);

  if (has('scales') || has('laces') || has('lace') || has('lapels'))
    for (let j = 0; j < 4; j++)
      curl(
        p,
        trim,
        [
          [-0.37, 1.403 - j * 0.201, 0.649],
          [0, 1.22 - j * 0.201, 0.794],
          [0.37, 1.403 - j * 0.201, 0.649],
        ],
        0.038,
      );
  if (has('grin') || head === 'grin')
    curl(
      h,
      black,
      [
        [-0.591, -0.239, 0.908],
        [0, -0.643, 0.926],
        [0.591, -0.239, 0.908],
      ],
      [0.01, 0.068, 0.01],
    );
  if (head === 'pumpkin')
    curl(
      h,
      pigments.e,
      [
        [0, 0.859, 0],
        [0, 1.18, -0.081],
        [0.187, 1.331, -0.201],
      ],
      [0.212, 0.106, 0.151],
    );
}
