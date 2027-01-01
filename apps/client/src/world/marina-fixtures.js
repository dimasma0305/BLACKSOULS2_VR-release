export function marinaFixture(sheet, k) {
  if (sheet === '地中海Tile_D') {
    if ([5, 6, 13, 14, 110, 111, 118, 119].includes(k)) return 'marina planter';
    if ([21, 27, 50, 60].includes(k)) return 'marina return';
  } else if (sheet === '天界 (2)') {
    if ([24, 25, 26, 32, 33, 34, 40, 41, 42].includes(k)) return 'marina gilt';
    if ([36, 44, 52].includes(k)) return 'marina shrine';
    if ([120, 88, 104, 105, 112, 113].includes(k)) return 'marina niche';
    if ([106, 107, 114, 115, 142, 143, 149, 150, 151, 157, 158, 159,
      165, 173, 181, 189, 197, 205].includes(k)) return 'marina lancet';
  } else if (sheet === 'Dungeon_C') {
    if ([56, 57, 58, 64, 72].includes(k)) return 'marina arcade';
    if (k === 16 || k === 40 || k === 44) return 'marina foot';
    if ([161, 162, 169, 170].includes(k)) return 'marina blue velvet';
    if (k === 227 || k === 235) return 'marina mirror';
    if (k === 240 || k === 248) return 'marina bench';
  }
  return null;
}

export function fitMarina(kind, k, color, original, bar, loop) {
  const marble = color(202, 201, 176), white = color(227, 231, 229), gold = color(162, 124, 57);
  const iron = color(48, 50, 48), stone = k === 44 ? color(78, 136, 128) : color(131, 133, 142);
  const sill = (tone, y, size = 0.052) => bar(tone, 0, y, 1, y, size, 0, 0.134);
  original([0.048, 0.065, 0.048]);
  if (kind === 'marina planter') {
    if (k < 13) {
      for (const x of [0.15, 0.85]) bar(iron, x, 1, 0.5, 0.013, 0.023, 0, 0.131);
    } else if (k < 100) {
      bar(iron, 0.21, 0.831, 0.79, 0.831, 0.059, 0, 0.19);
      bar(gold, 0.292, 0.926, 0.708, 0.926, 0.036, 0, 0.162);
    } else if (k < 118) {
      bar(iron, 0.158, 0.599, 1, 0.83, 0.033, 0, 0.129);
    } else {
      bar(iron, 0.19, 0.278, 1, 0.278, 0.043, 0, 0.132);
      bar(iron, 0.19, 0.707, 1, 0.707, 0.038, 0, 0.158);
    }
  } else if (kind === 'marina return') {
    const ascending = k < 40, left = ascending ? 0.974 : 0.5;
    bar(white, 0, left, 1, left + (ascending ? -0.5 : 0.5), 0.041, 0, 0.116);
  } else if (kind === 'marina gilt') {
    const x = k % 8 === 2 ? 0.939 : 0.061;
    if (k % 8 !== 1) bar(marble, x, 0, x, 1, 0.055, 0, 0.093);
    if (k <= 26 || k >= 40) sill(marble, k <= 26 ? 0.05 : 0.95);
    loop(gold, 0.5, 0.511, 0.213, 0.369, 0.017, 0.081, 4);
  } else if (kind === 'marina shrine' || kind === 'marina niche') {
    sill(marble, 0.923, 0.071);
    if (k === 120 || k === 88 || k === 52) loop(gold, 0.514, 0.45, 0.16, 0.183, 0.02, 0.113, 10);
    else for (const x of [0.062, 0.938]) bar(marble, x, 0, x, 0.909, 0.057, 0, 0.115);
  } else if (kind === 'marina lancet') {
    const crest = [106, 107, 142, 143, 165, 189].includes(k);
    const x = [106, 114, 142, 150, 158, 165, 173, 181].includes(k) ? 0.15 : 0.85;
    bar(marble, x, crest ? 0.938 : 0, x, 1, 0.049, 0, 0.13);
    if (crest) {
      const dir = x < 0.5 ? 1 : -1;
      bar(marble, x, 0.94, x + dir * 0.183, 0.52, 0.051, 0, 0.136);
      bar(marble, x + dir * 0.183, 0.52, dir === 1 ? 1 : 0, 0.139, 0.051, 0, 0.136);
    } else if ([114, 115, 157, 158, 159, 181, 205].includes(k)) sill(marble, 0.944);
  } else if (kind === 'marina arcade' || kind === 'marina foot') {
    const cap = k >= 56 && k <= 58;
    if (cap) sill(stone, 0.153, 0.089);
    if (k !== 57) for (const x of [0.363, 0.637])
      bar(stone, x, cap ? 0.24 : 0, x, 1, 0.039, 0, 0.155);
    if (k === 72 || k < 56) bar(stone, 0.18, 0.889, 0.82, 0.889, 0.094, 0, 0.183);
  } else if (kind === 'marina mirror') {
    for (const x of [0.112, 0.888]) bar(gold, x, 0, x, 1, 0.035, 0, 0.105);
    if (k === 235) sill(gold, 0.503, 0.036);
  } else if (kind === 'marina bench') {
    for (const x of [0.083, 0.917]) bar(color(107, 74, 43), x, 0, x, 1, 0.074, 0, 0.141);
  } else if (kind === 'marina blue velvet') {
    for (const x of [0.152, 0.848]) bar(color(68, 92, 165), x, 0, x, 1, 0.053, 0, 0.127);
    if (k <= 162) sill(gold, 0.104, 0.022);
  }
}
