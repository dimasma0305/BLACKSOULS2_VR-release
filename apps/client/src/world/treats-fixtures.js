// These pictures belong to the masonry they decorate. Keep the
// player's painted signs, portraits and ornaments between the new trim.
export function treatsFixture(sheet, k) {
  if (sheet === '食肉園 (7)') {
    if ([182, 183, 190, 191].includes(k)) return 'treats window';
    if (k === 30 || k === 38) return 'treats stripe';
    if (k === 46 || k === 53) return 'treats lantern';
    if (k === 205) return 'treats sweet';
  }
  if (sheet === '食肉園 (5)') {
    if (k === 49 || k === 50 || k === 58) return 'treats heart';
    if ([62, 63, 70, 71, 81, 82, 83, 84, 168, 171, 180].includes(k)) return 'treats kitchen';
    if ([116, 245, 253].includes(k)) return 'treats sweet';
  }
  if (sheet === '病棟') {
    if (k === 145 || k === 73) return 'treats chart';
    if ([5, 130, 134, 138, 139, 141, 142].includes(k)) return 'treats lamp';
  }
  if (sheet === '古い羊の店') {
    if ([0, 1, 2, 8, 9, 10].includes(k)) return 'treats hearth';
    if ([32, 33, 40, 41, 48, 56].includes(k)) return 'treats portrait';
    if (k === 42 || k === 43) return 'treats wreath';
    if (k >= 28 && k <= 31 || k >= 37 && k <= 39 || k >= 44 && k <= 47 || k === 72)
      return 'treats garland';
  }
  return null;
}

export function fitTreats(kind, k, color, original, bar, loop) {
  const iron = color(68, 65, 68), gold = color(218, 149, 61), red = color(156, 42, 33);
  const pine = color(51, 88, 44), oak = color(116, 62, 36), white = color(212, 213, 214);
  if (kind === 'treats window' || kind === 'treats wreath') {
    const wreath = kind === 'treats wreath';
    original([0.048, 0.056, 0.048]);
    loop(wreath ? pine : iron, 0.5, 0.487, 0.414, 0.418, 0.056, 0.093, 20, wreath ? red : gold);
    if (!wreath) {
      bar(iron, 0.083, 0.487, 0.917, 0.487, 0.037, 0, 0.094);
      bar(iron, 0.5, 0.071, 0.5, 0.903, 0.037, 0, 0.089);
    }
  } else if (kind === 'treats garland' || kind === 'treats heart') {
    original([0.046, 0.079, 0.108, 0.077, 0.036]);
    if (kind === 'treats heart') {
      for (const x of [0.319, 0.681])
        bar(red, x + (x - 0.5) * 0.946, 0.459, 0.5, 0.893, 0.046, 0, 0.141);
    } else {
      const ribbon = k < 32 ? pine : red;
      for (let i = 1; i < 4; i++) bar(i % 2 ? gold : ribbon, i / 4, 0.42, i / 4, 0.527, 0.039, 0.018, 0.13);
    }
  } else if (kind === 'treats hearth') {
    const x = k % 8 === 2 ? 0.31 : 0.69;
    original([0.109, 0.093, 0.121, 0.095]);
    if (k % 8 !== 1) bar(oak, x, k < 8 ? 0.391 : 0, x, 1, 0.077, 0, 0.158);
    const y = k < 8 ? 0.391 : 0.934;
    bar(k < 8 ? gold : iron, 0, y, 1, y, 0.061, 0, 0.196);
  } else if (kind === 'treats lamp' || kind === 'treats lantern' || kind === 'treats stripe') {
    const stove = kind === 'treats lantern', stripe = kind === 'treats stripe';
    const body = stove ? iron : stripe ? gold : white;
    original([0.058, 0.113, 0.136, 0.107, 0.058]);
    if (stripe || stove || k === 130 || k === 134)
      bar(body, 0.5, 0, 0.5, 1, 0.038, 0, 0.113);
    if (k !== 130 && k !== 134) {
      const y = stove ? 0.789 : 0.616;
      bar(body, 0.191, y, 0.809, y, 0.044, 0, 0.164);
      if (stove) loop(gold, 0.5, 0.421, 0.199, 0.243, 0.038, 0.149);
    }
  } else if (kind === 'treats chart' || kind === 'treats portrait') {
    const clinic = kind === 'treats chart';
    original([0.053, 0.07, 0.051]);
    const frame = clinic ? iron : oak;
    for (const x of [0.081, 0.919]) bar(frame, x, 0, x, 1, 0.04, 0, 0.104);
    const y = k === 32 || k === 33 || k === 48 ? 0.103 : 0.902;
    bar(clinic ? red : gold, 0.047, y, 0.953, y, 0.029, 0, 0.117);
  } else {
    const kitchen = kind === 'treats kitchen';
    original([0.051, 0.108, 0.118, 0.094]);
    bar(kitchen ? red : oak, 0, 0.911, 1, 0.911, 0.06, 0, 0.193);
    for (const x of [0.143, 0.857]) bar(gold, x, 0.768, x, 0.933, 0.032, 0, 0.132);
  }
}
