import { wardSheet } from './ward.js';
import { lodgingSheets } from './lodging.js';

export function lodgingFixture(sheet, k) {
  if (sheet === wardSheet) {
    if (k === 19) return 'lodging clock';
    if (k === 146 || k === 147 || k === 155) return 'lodging washroom';
    if (k === 68 || k === 76 || k === 84 || k === 127) return 'lodging medicine';
    if (k === 223 || k === 231) return 'lodging menu';
    if (k === 123) return 'lodging pipe';
  } else if (sheet === lodgingSheets[0]) {
    if (k >= 130 && k <= 159 && k !== 136 && k !== 137) return 'lodging window';
    if (k >= 162 && k <= 164 || k >= 170 && k <= 172 || k === 167 || k === 175) return 'lodging lancet';
    if (k >= 192 && k <= 195) return 'lodging cupboard';
    if (k >= 197 && k <= 199 || k >= 205 && k <= 207 || k === 213 || k === 214)
      return 'lodging picture';
  }
  return null;
}

// Window caps and adjacent frames meet exactly at a wall seam. Keep
// each frame in its own damage range and retain the installed painting.
export function fitLodging(kind, k, color, original, bar, loop) {
  const oak = color(97, 54, 31), bronze = color(185, 139, 77), iron = color(67, 66, 73);
  const porcelain = color(187, 185, 178), ash = color(133, 125, 112);
  if (kind === 'lodging window') {
    const top = k < 136 || k >= 144 && k < 152, curtain = k === 144 || k === 145 || k === 148 || k === 149 ||
      k === 152 || k === 153 || k === 156 || k === 157;
    const x = k % 2 ? 0.475 : 0.525, y = top ? curtain ? 0.331 : 0.525 : 0.442;
    const side = k % 2 ? 0 : 1;
    original(curtain ? [0.076, 0.04, 0.08, 0.04, 0.076] : [0.021, 0.035, 0.021]);
    if (!curtain) bar(oak, x, y, x, top ? 1 : 0, 0.033, 0, 0.096);
    if (!curtain || top) bar(curtain ? iron : oak, x, y, side, y, 0.032, 0, top ? 0.104 : 0.146);
    if (curtain) bar(bronze, x, top ? 0.35 : 0.286, x, top ? 0.434 : 0.36, 0.034, 0.021, 0.12);
  } else if (kind === 'lodging lancet') {
    const top = k < 170, stained = k === 167 || k === 175;
    const y = top ? stained ? 0.435 : 0.518 : 0.433;
    original([0.023, 0.054, 0.023]);
    for (const s of [-1, 1]) {
      const x = 0.5 + s * (stained ? 0.338 : 0.226);
      bar(oak, x, top ? 1 : 0, x, y, 0.022, 0, 0.085);
      bar(stained ? bronze : oak, x, y, 0.5, top && stained ? 0.078 : y, 0.022, 0, 0.103);
    }
  } else if (kind === 'lodging picture') {
    const upper = k === 205, lower = k === 213;
    const inset = [197, 199, 206].includes(k) ? 0.026 : 0.142;
    original([0.056, 0.061, 0.056]);
    for (const x of [inset, 1 - inset]) bar(oak, x, lower ? 0 : 0.254, x, upper ? 1 : lower ? 0.45 : 0.975,
      0.019, 0, 0.083);
    if (!lower) bar(bronze, inset, 0.257, 1 - inset, 0.257, 0.013, 0.045, 0.099);
    if (!upper) bar(oak, inset, lower ? 0.449 : 0.973, 1 - inset, lower ? 0.449 : 0.973, 0.024, 0, 0.111);
  } else if (kind === 'lodging cupboard' || kind === 'lodging medicine' || kind === 'lodging menu') {
    original([0.094, 0.112, 0.094]);
    const trim = kind === 'lodging medicine' ? ash : oak;
    const y = k === 127 ? 0.28 : k === 223 ? 0.516 : k === 231 ? 0.722 : k === 193 || k === 195 ? 0.717 : 0.904;
    bar(trim, 0, y, 1, y, 0.039, 0, 0.153);
    for (const x of [0.044, 0.956]) bar(trim, x, k === 223 ? 1 : 0, x, y, 0.029, 0, 0.124);
    if (kind === 'lodging cupboard')
      for (const x of [0.183, 0.817]) bar(oak, x, y, x, y + 0.084, 0.026, 0, 0.113);
  } else if (kind === 'lodging clock') {
    original([0.053, 0.081, 0.053]);
    loop(iron, 0.548, 0.546, 0.315, 0.339, 0.032, 0.097, 16);
    bar(iron, 0.548, 0.546, 0.548, 0.36, 0.014, 0.063, 0.099);
    bar(iron, 0.548, 0.546, 0.68, 0.583, 0.013, 0.063, 0.099);
  } else if (kind === 'lodging washroom') {
    original([0.021, 0.105, 0.105, 0.021]);
    const y = k === 155 ? 0.75 : 0.824;
    bar(ash, 0.269, y, 0.73, y, 0.084, 0, 0.151);
    bar(porcelain, 0.184, y - 0.114, 0.816, y - 0.114, 0.064, 0, 0.204);
  } else if (kind === 'lodging pipe') {
    original([0.024, 0.079, 0.024]);
    bar(iron, 0.5, 0, 0.5, 1, 0.073, 0, 0.132);
    bar(ash, 0.5, 0.21, 0.5, 0.292, 0.089, 0.027, 0.16);
  }
}
