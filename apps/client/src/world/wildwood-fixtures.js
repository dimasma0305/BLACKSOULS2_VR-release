import { wildwoodSheets } from './wildwood.js';

const [, winter, harvest, house] = wildwoodSheets;
export function wildwoodFixture(sheet, k) {
  if (sheet === winter && (k === 2 || k === 3)) return 'wildwood web';
  if (sheet === harvest && (k === 48 || k === 56)) return 'wildwood garland';
  if (sheet === house && k === 39) return 'wildwood lamp';
  return null;
}

export function fitWildwood(kind, k, color, original, bar, loop) {
  const stem = color(88, 57, 27), bronze = color(170, 141, 66);
  if (kind === 'wildwood web') {
    const silk = color(176, 174, 162);
    original([0.018, 0.033, 0.052, 0.033, 0.018]);
    for (const r of [0.119, 0.28]) loop(silk, 0.5, 0.5, r, r, 0.008, 0.066, 7);
    for (let j = 0; j < 7; j++) {
      const a = j * 2 * Math.PI / 7;
      bar(silk, 0.5, 0.5, 0.5 + 0.45 * Math.sin(a), 0.5 + 0.45 * Math.cos(a), 0.007, 0.041, 0.063);
    }
  } else if (kind === 'wildwood garland') {
    original([0.054, 0.077, 0.049]);
    const top = k === 48;
    bar(stem, 0.469, top ? 0.186 : 0, 0.452, top ? 1 : 0.822, 0.021, 0, 0.107);
    for (const d of [-1, 1]) {
      const c = color(130, 61, 25), y = d === 1 ? 0.486 : 0.33;
      bar(stem, 0.46, y, 0.46 + d * 0.234, y + 0.092, 0.019, 0.043, 0.119);
      bar(c, 0.46 + d * 0.234, y + 0.086, 0.46 + d * 0.207, y + 0.281, 0.052, 0.013, 0.143);
    }
  } else if (kind === 'wildwood lamp') {
    const iron = color(51, 51, 63), glass = color(255, 222, 83);
    original([0.032, 0.063, 0.063, 0.032]);
    bar(iron, 0.15, 0.21, 0.617, 0.379, 0.031, 0, 0.161);
    bar(iron, 0.618, 0.365, 0.618, 0.516, 0.031, 0.071, 0.159);
    bar(glass, 0.619, 0.484, 0.619, 0.783, 0.139, 0.034, 0.168);
    loop(bronze, 0.62, 0.633, 0.177, 0.19, 0.028, 0.182, 8);
  }
}
