import { gardenSheet } from './silk.js';

export function phantomFixture(sheet, k) {
  if (sheet === gardenSheet) {
    if ([131, 139, 159, 155, 162, 163].includes(k)) return 'phantom ivy';
    if ([28, 29, 36, 37, 172, 179, 180, 195, 196].includes(k)) return 'phantom bloom';
    if ([173, 174, 175, 181, 182, 183, 189, 190, 191].includes(k)) return 'phantom turf';
  }
  if (sheet !== 'B_おばけ改変①') return null;
  if ([10, 11, 18, 19].includes(k)) return 'phantom notes';
  if ([6, 16, 24, 75, 76].includes(k)) return 'phantom ledge';
  if ([128, 129, 131].includes(k)) return 'phantom ivy';
  if ([110, 111, 118, 119].includes(k)) return 'phantom sconce';
  return null;
}

export function fitPhantom(kind, k, color, original, bar) {
  const oak = color(98, 57, 32), bronze = color(140, 91, 43), green = color(59, 91, 33);
  if (kind === 'phantom ivy') {
    original([0.041, 0.082, 0.039]);
    for (let j = 0; j < 5; j++) {
      const x = 0.45 + 0.19 * Math.sin(k + 3 * j);
      bar(green, x, 0.16 * j, x + 0.18, 0.16 * j + 0.214, 0.054, 0.024, 0.123, 0.009, true);
    }
  } else if (kind === 'phantom turf') {
    original([0.037, 0.102, 0.037]);
    bar(green, 0, 0.951, 1, 0.951, 0.049, 0, 0.146);
  } else if (kind === 'phantom notes') {
    original([0.033, 0.052, 0.033]);
    if (k < 18) bar(bronze, 0.46, 0.195, 0.513, 0.204, 0.038, 0.023, 0.094);
    else bar(oak, 0.486, 0, 0.486, 0.65, 0.023, 0, 0.031);
  } else if (kind === 'phantom sconce') {
    original([0.079, 0.161, 0.079]);
    const x = k % 2 ? 0.18 : 0.82;
    bar(bronze, x, k < 118 ? 0.42 : 0, x, k < 118 ? 1 : 0.258, 0.038, 0, 0.164);
  } else {
    original([0.069, 0.162, 0.077]);
    if (kind === 'phantom ledge' || k >= 180) bar(oak, 0, 0.951, 1, 0.951, 0.045, 0, 0.223);
    else {
      const x = k % 2 ? 0.15 : 0.85;
      bar(green, x, 1, x + (0.5 - x) * 0.32, 0.31, 0.037, 0, 0.101, 0.014, true);
    }
  }
}
