import { pumpkinSheet, shellSheet } from './gourd.js';

export function gourdFixture(sheet, k) {
  if (sheet === shellSheet) {
    if (k === 4) return 'gourd shell';
    if ([38, 39, 44, 45, 54, 55, 62, 63].includes(k)) return 'gourd reef';
  } else if (sheet === pumpkinSheet) {
    if (k === 1 || k === 4 || k === 9 || k === 12) return 'gourd curtain';
    if ([19, 20, 21, 27, 28, 29].includes(k)) return 'gourd doorway';
    if ([128, 129, 136, 137].includes(k)) return 'gourd notice board';
    if ([134, 135, 142, 143].includes(k)) return 'gourd utensil';
    if (k >= 116 && k <= 127) return 'gourd ivy';
    if ([85, 86, 87, 108, 110, 156].includes(k)) return 'gourd hanger';
  }
  return null;
}

// Keep the painted symbols and hardware from the installed room. The
// projected trim is divided where the host wall can be cut or restored.
export function fitGourd(kind, k, color, original, bar, loop) {
  const oak = color(109, 56, 22), honey = color(187, 116, 43), brass = color(214, 155, 60);
  const green = color(49, 86, 27), leaf = color(91, 127, 44);
  if (kind === 'gourd doorway') {
    // Both frames behind a scripted door must retain their original
    // backing, and the posts end at the edge of this opening.
    const top = k < 27;
    original([0.015, 0.042, 0.015]);
    for (const d of [-1, 1]) {
      const x = 0.5 + 0.454 * d;
      bar(oak, x, top ? 0.516 : 0, x, 1, 0.043, 0, 0.114);
    }
    if (top) {
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 10, b = (i + 1) * Math.PI / 10;
        bar(i % 2 ? honey : oak, 0.5 + 0.454 * Math.cos(a), 0.525 - 0.419 * Math.sin(a),
          0.5 + 0.454 * Math.cos(b), 0.525 - 0.419 * Math.sin(b), 0.042, 0, 0.116);
      }
    } else loop(brass, 0.734, 0.47, 0.044, 0.059, 0.016, 0.11, 8);
  } else if (kind === 'gourd notice board') {
    const top = k < 136, first = k % 2 === 0;
    original([0.073, 0.083, 0.073]);
    const x = first ? 0.103 : 0.897, y = top ? 0.379 : 0.769;
    bar(oak, x, top ? y : 0, x, top ? 1 : y, 0.044, 0, 0.094);
    bar(honey, first ? x : 0, y, first ? 1 : x, y, 0.043, 0, 0.111);
    bar(leaf, x, y - 0.147, x + (first ? 0.155 : -0.155), y + 0.076, 0.031, 0.052, 0.157, 0.079);
  } else if (kind === 'gourd curtain') {
    const top = k < 8;
    original([0.022, 0.077, 0.024, 0.076, 0.022]);
    if (top) bar(honey, 0.101, 0.549, 0.899, 0.549, 0.038, 0, 0.099);
    for (const x of [0.18, 0.82]) bar(green, x, top ? 0.599 : 0, x, top ? 1 : 0.664, 0.042, 0, 0.091);
  } else if (kind === 'gourd ivy') {
    const horizontal = k >= 120 && k <= 123;
    original([0.045, 0.078, 0.041, 0.036]);
    if (horizontal) bar(green, 0, 0.31, 1, 0.31, 0.032, 0, 0.092);
    else bar(green, 0.482, 0.153, 0.523, 0.877, 0.029, 0, 0.092);
    for (const d of [-1, 1]) {
      const x = 0.5 + d * 0.089, y = horizontal ? 0.333 : 0.507 + d * 0.111;
      bar(leaf, x, y, x + d * 0.185, y + 0.132, 0.062, 0.038, 0.123, 0.002);
    }
  } else if (kind === 'gourd shell' || kind === 'gourd reef') {
    const rim = kind === 'gourd shell' ? color(133, 172, 84) :
      k < 40 ? color(85, 160, 132) : color(103, 137, 181);
    original([0.046, 0.127, 0.087, 0.052]);
    if (kind === 'gourd shell') {
      for (let i = -2; i <= 2; i++)
        bar(rim, 0.488, 0.729, 0.53 + i * 0.109, 0.329 + 0.035 * i * i, 0.012, 0.07, 0.152, 0.029);
    } else {
      const y = k === 54 || k === 55 ? 0.352 : 0.784;
      bar(rim, 0.051, y, 0.949, y, 0.047, 0, 0.166);
      bar(rim, 0.282, y, 0.401, y - 0.199, 0.034, 0.047, 0.144, 0.013);
    }
  } else {
    const tool = kind === 'gourd utensil';
    original([0.022, 0.094, 0.034]);
    if (tool && k >= 142) bar(oak, 0.501, 0, 0.501, 0.386, 0.026, 0, 0.132);
    else {
      bar(oak, 0.5, 0.138, 0.5, 0.225, 0.032, 0, 0.13);
      loop(brass, 0.5, 0.25, 0.064, 0.073, 0.018, 0.139, 8);
    }
  }
}
