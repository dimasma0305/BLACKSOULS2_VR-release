export function frostlineFixture(sheet, k) {
  if (sheet === 'ウィンターベル (11)' && (k === 24 || k === 25)) return 'frostline icicles';
  if (sheet === '雪国 (3)' && (k === 112 || k === 113)) return 'frostline sign';
  if (sheet !== '雪国 (2)') return null;
  if ([173, 181, 182, 190].includes(k)) return 'frostline door';
  if ([196, 203, 204, 206].includes(k)) return 'frostline window';
  if ([214, 215, 222, 223].includes(k)) return 'frostline garland';
  if (k === 187 || k === 188) return 'frostline wreath';
  if (k >= 228 && k <= 231 || k >= 236 && k <= 239 ||
      k >= 244 && k <= 247 || k >= 252 && k <= 254) return 'frostline icing';
  return null;
}

export function fitFrostline(kind, k, color, original, bar, loop) {
  const snow = color(224, 234, 248), frost = color(156, 204, 242);
  const timber = color(88, 46, 24), metal = color(77, 66, 64), gold = color(204, 151, 59);
  const pine = color(40, 83, 48), berry = color(167, 35, 56);
  if (kind === 'frostline icicles') {
    original([0.037, 0.071, 0.031]);
    bar(frost, 0, 0.058, 1, 0.058, 0.049, 0, 0.081);
    for (let i = 0; i < 5; i++) {
      const x = 0.117 + 0.194 * i;
      const end = 0.324 + (i * 7 + k) % 5 * 0.115;
      bar(frost, x, 0.086, x, end - 0.098, 0.042, 0.003, 0.089);
      bar(snow, x, end - 0.126, x, end, 0.02, 0.007, 0.072);
    }
  } else if (kind === 'frostline sign') {
    original([0.062, 0.081, 0.062]);
    bar(snow, 0, 0.095, 1, 0.095, 0.07, 0, 0.154);
    bar(timber, 0, 0.945, 1, 0.945, 0.048, 0, 0.138);
    const x = k === 112 ? 0.03 : 0.97;
    bar(metal, x, 0.114, x, 0.911, 0.027, 0.006, 0.118);
  } else if (kind === 'frostline door' || kind === 'frostline window') {
    const window = kind === 'frostline window';
    const upper = k === 173 || k === 182, lower = k === 181 || k === 190;
    const left = window ? 0.166 : 0.09;
    original([0.054, 0.084, 0.054]);
    for (const x of [left, 1 - left])
      bar(timber, x, lower ? 0 : window ? 0.391 : 0.491, x, upper ? 1 : 0.941, 0.033, 0, 0.122);
    if (!lower) for (const d of [-1, 1])
      bar(timber, 0.5 + d * (0.5 - left), window ? 0.395 : 0.492, 0.5, window ? 0.151 : 0.182, 0.036, 0, 0.134);
    if (!upper) bar(snow, left - 0.063, 0.924, 1.063 - left, 0.924, 0.05, 0, 0.171);
    if (lower) loop(gold, 0.708, 0.371, 0.045, 0.052, 0.018, 0.132, 8);
  } else if (kind === 'frostline wreath') {
    original([0.054, 0.092, 0.054]);
    loop(pine, 0.508, 0.52, 0.29, 0.286, 0.067, 0.14, 12);
    bar(berry, 0.415, 0.266, 0.58, 0.266, 0.074, 0.094, 0.19);
  } else if (kind === 'frostline garland') {
    original([0.079, 0.087, 0.124, 0.087, 0.079]);
    for (const d of [-1, 1]) {
      const x = 0.5 + d * 0.474;
      bar(k >= 222 ? frost : pine, x, 0.29, 0.5, 0.526, 0.046, 0.015, 0.128);
      bar(berry, 0.5 + d * 0.185, 0.449, 0.5 + d * 0.185, 0.529, 0.039, 0.078, 0.16);
    }
  } else if (kind === 'frostline icing') {
    original([0.081, 0.104, 0.078, 0.116, 0.089]);
    if (k < 244) {
      const x = 0.274 + (k % 3) * 0.228;
      bar(snow, 0, 0.086, 1, 0.086, 0.076, 0.002, 0.156);
      loop([berry, gold, pine][k % 3], x, 0.423, 0.117, 0.113, 0.062, 0.152, 9);
    } else {
      bar(snow, 0.091, 0.251, 0.408, 0.412, 0.041, 0.012, 0.144);
      bar(snow, 0.408, 0.412, 0.847, 0.326, 0.044, 0.012, 0.15);
    }
  }
}
