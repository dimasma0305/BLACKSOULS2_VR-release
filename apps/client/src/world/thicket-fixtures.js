export function thicketFixture(sheet, k) {
  return sheet === '雪国 (10)' && (k === 242 || k === 245) ? 'thicket window' : null;
}

export function fitThicket(kind, k, color, original, bar) {
  const lintel = color(117, 112, 127), oak = color(72, 46, 38);
  original([0.024, 0.047, 0.024]);
  for (const sign of [-1, 1]) {
    const x = 0.5 + 0.31 * sign;
    bar(lintel, x, 0.86, x, 0.27, 0.052, 0, 0.087);
    bar(lintel, x, 0.27, 0.5 + sign * 0.18, 0.086, 0.061, 0, 0.087);
    bar(lintel, 0.5 + sign * 0.18, 0.086, 0.5, 0.058, 0.061, 0, 0.087);
  }
  if (k === 245) {
    bar(oak, 0.5, 0.09, 0.5, 0.86, 0.03, 0.021, 0.093);
    bar(oak, 0.21, 0.47, 0.79, 0.47, 0.032, 0.021, 0.093);
  }
  bar(lintel, 0.116, 0.89, 0.884, 0.89, 0.065, 0, 0.167);
}
