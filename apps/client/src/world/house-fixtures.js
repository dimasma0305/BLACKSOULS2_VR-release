// These profiles stay in their supporting wall's damage range.
export function houseFixture(k) {
  if ([17, 18, 19, 25, 26, 27].includes(k)) return 'draped sash';
  if ([20, 28, 36, 44].includes(k)) return 'arched inset';
  if (k >= 52 && k <= 55 || k >= 60 && k <= 63 || k === 68 || k === 76) return 'wine cabinet';
  if (k >= 69 && k <= 71 || k >= 77 && k <= 79) return 'library shelves';
  if (k >= 117 && k <= 119 || k >= 125 && k <= 127) return 'organ pipes';
  if (k === 124) return 'flask ledge';
  if (k >= 131 && k <= 133 || k >= 139 && k <= 141) return 'hearth surround';
  if (k === 134 || k === 142) return 'hanging pennant';
  if (k === 161 || k === 169) return 'gilt oval';
  if (k === 163) return 'pinned paper';
  if (k >= 172 && k <= 175) return 'small painting';
  if (k === 177) return 'blade rack';
  if (k >= 196 && k <= 198) return 'pillar casing';
  if (k === 223) return 'split wood';
  if (k >= 228 && k <= 231 || k >= 236 && k <= 239) return 'chipped plaster';
  if (k === 242 || k === 250) return 'grain sacks';
  if (k === 243 || k === 251) return 'crate end';
  return null;
}

export function fitHouse(kind, k, color, original, bar, loop) {
  const gold = color(180, 126, 55), wood = color(92, 54, 34), iron = color(48, 40, 40);
  const posts = (mat, u, start, end, radius, z) => {
    for (const x of [u, 1 - u]) bar(mat, x, start, x, end, radius, 0, z);
  };
  if (kind === 'draped sash') {
    const drawn = k === 18 || k === 26;
    original(drawn ? [0.018, 0.126, 0.04, 0.106, 0.05, 0.134, 0.018] :
      [0.021, 0.132, 0.061, 0.016, 0.016, 0.061, 0.132, 0.021]);
    bar(wood, 0, 0.067, 1, 0.067, 0.035, 0, 0.151);
    posts(k < 24 ? color(124, 36, 49) : color(58, 72, 115), 0.09, 0.094, 0.937, 0.059, 0.137);
    if (!drawn) for (const u of [0.09, 0.91]) bar(gold, u - 0.073, 0.569, u + 0.073, 0.569, 0.028, 0.104, 0.165);
  } else if (kind === 'arched inset' || kind === 'gilt oval') {
    const oval = kind === 'gilt oval', head = k === 20 || k === 36 || k === 161;
    const frame = oval ? gold : k < 32 ? color(74, 98, 102) : iron;
    const r = oval ? 0.41 : 0.354, rise = oval ? head ? 0.742 : 0.391 : 0.373;
    const h = oval ? head ? 0.836 : 0.076 : 0.48;
    original([0.023, 0.055, 0.023]);
    posts(frame, 0.5 - r, head ? h : 0, head ? 1 : h, 0.039, 0.096);
    if (head || oval) for (let j = 0; j < 10; j++) {
      const a = Math.PI * j / 10, b = Math.PI * (j + 1) / 10;
      const y = v => h + (head ? -rise : rise) * Math.sin(v);
      bar(frame, 0.5 + r * Math.cos(a), y(a), 0.5 + r * Math.cos(b), y(b), 0.039, 0, 0.096);
    } else bar(frame, 0.055, 0.45, 0.945, 0.45, 0.039, 0, 0.151);
  } else if (kind === 'organ pipes') {
    const head = k < 120, h = head ? 0.63 : 0.54;
    original([0.082, 0.089, 0.089, 0.082]);
    for (let j = 0; j < 5; j++) {
      const u = (j + 0.5) / 5;
      bar(head ? gold : color(128, 104, 83), u, 0, u, h, 0.057, 0, 0.142);
      bar(color(202, 177, 119), u - 0.022, 0, u - 0.022, h, 0.009, 0.131, 0.151);
    }
    bar(wood, 0, head ? 0.693 : 0.91, 1, head ? 0.693 : 0.91, 0.058, 0, 0.225);
    if (!head) bar(gold, 0, 0.822, 1, 0.822, 0.016, 0, 0.231);
  } else if (kind === 'hearth surround') {
    const stone = k % 8 === 4 ? color(108, 83, 60) : color(77, 74, 76);
    original([0.044, 0.109, 0.146, 0.124, 0.045]);
    if (k < 139) {
      bar(stone, 0.5, 0.131, 0.5, 0.903, 0.131, 0, 0.11, 0.242);
      bar(iron, 0, 0.935, 1, 0.935, 0.061, 0, 0.243);
    } else {
      posts(stone, 0.074, 0, 1, 0.068, 0.208);
      bar(stone, 0, 0.923, 1, 0.923, 0.071, 0, 0.267);
    }
  } else if (kind === 'hanging pennant') {
    original([0.03, 0.091, 0.064, 0.079, 0.03]);
    if (k === 134) bar(gold, 0, 0.065, 1, 0.065, 0.036, 0, 0.122);
    posts(gold, 0.107, 0, k === 134 ? 1 : 0.672, 0.016, 0.072);
  } else if (kind === 'small painting' || kind === 'pinned paper') {
    original([0.012, 0.031, 0.012]);
    if (k === 163) {
      for (const u of [0.283, 0.737]) loop(iron, u, 0.21, 0.033, 0.033, 0.024, 0.053, 6);
    } else {
      const [left, top, base] = k === 175 ? [0.208, 0.202, 0.831] :
        k === 172 ? [0.053, 0.236, 0.937] : [0.114, 0.135, 0.921];
      posts(wood, left, top, base, 0.039, 0.071);
      for (const v of [top, base]) bar(gold, left - 0.039, v, 1.039 - left, v, 0.036, 0, 0.082);
    }
  } else if (kind === 'blade rack' || kind === 'flask ledge') {
    original([0.016, 0.092, 0.11, 0.092, 0.016]);
    if (k === 177) {
      for (const v of [0.361, 0.779]) {
        bar(color(142, 145, 151), 0.11, v, 0.719, v, 0.016, 0.079, 0.129);
        bar(gold, 0.712, v - 0.141, 0.712, v + 0.141, 0.028, 0, 0.153);
      }
    } else {
      bar(wood, 0, 0.823, 1, 0.823, 0.055, 0, 0.19);
      for (const u of [0.225, 0.505, 0.811]) bar(color(52, 49, 96), u, 0.399, u, 0.769, 0.049, 0, 0.141, 0.11);
    }
  } else if (kind === 'pillar casing') {
    original([0.016, 0.123, 0.164, 0.123, 0.016]);
    bar(k === 198 ? color(136, 105, 73) : color(99, 100, 98), 0, 0.91, 1, 0.91, 0.069, 0, 0.183);
  } else if (kind === 'split wood') {
    original([0.011, 0.082, 0.151, 0.072, 0.011]);
    bar(wood, 0.254, 0.18, 0.871, 0.825, 0.061, 0, 0.098);
    bar(gold, 0.328, 0.724, 0.788, 0.08, 0.044, 0, 0.129);
  } else if (kind === 'chipped plaster') {
    // Preserve the dark crack, raise just the broken edge.
    original([0.009, 0.027, 0.011, 0.022, 0.009]);
    const left = k % 8 === 4, u = left ? 0.41 : 0.219;
    bar(iron, u, 0.1, u + 0.109, 0.457, 0.016, 0, 0.043, 0.041);
    bar(iron, u + 0.109, 0.457, u - 0.091, 0.86, 0.036, 0, 0.038, 0.008);
  } else if (kind === 'grain sacks') {
    original([0.013, 0.114, 0.171, 0.114, 0.013]);
    bar(color(173, 132, 81), 0.18, 0.569, 0.84, 0.611, 0.028, 0.081, 0.146);
  } else if (kind === 'crate end') {
    original([0.057, 0.063, 0.057]);
    posts(wood, 0.05, 0, 1, 0.049, 0.141);
    bar(wood, 0.091, 0.904, 0.916, 0.102, 0.043, 0, 0.13);
  }
}
