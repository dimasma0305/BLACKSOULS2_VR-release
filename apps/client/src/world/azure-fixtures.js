export function azureFixture(k) {
  if ([1, 2, 4, 5, 9, 10, 12, 13].includes(k)) return 'blue casement';
  if ([53, 54, 55, 61, 62, 70, 71].includes(k)) return 'crockery shelf';
  if (k >= 176 && k <= 179) return 'pan rack';
  return null;
}

// Retain the installed painting between the frame, ledge and iron rims.
// Every fitting ends within its own wall course and shares that wall's cut.
export function fitAzure(kind, k, color, original, bar, loop) {
  const timber = color(117, 85, 54), trim = color(207, 166, 98);
  if (kind === 'blue casement') {
    const head = k < 8, y = head ? 0.089 : 0.906;
    const blue = color(60, 82, 133), edge = color(142, 178, 205);
    original([0.024, 0.036, 0.024]);
    for (const x of [0.096, 0.904]) bar(blue, x, head ? y : 0, x, head ? 1 : y, 0.047, 0, 0.1);
    bar(blue, 0.041, y, 0.959, y, 0.045, 0, head ? 0.12 : 0.172);
    bar(edge, 0.5, head ? y : 0, 0.5, head ? 1 : y, 0.016, 0.032, 0.069);
  } else if (kind === 'crockery shelf') {
    original([0.068, 0.09, 0.068]);
    bar(timber, 0, 0.898, 1, 0.898, 0.055, 0, 0.218);
    bar(trim, 0, 0.871, 1, 0.871, 0.011, 0.212, 0.228);
    for (const x of [0.13, 0.87]) bar(timber, x, 0.77, x, 0.995, 0.034, 0.061, 0.151);
  } else {
    const iron = color(55, 59, 70), copper = color(169, 103, 63);
    original([0.039, 0.083, 0.039]);
    bar(iron, 0, 0.114, 1, 0.114, 0.03, 0, 0.13);
    for (const x of [0.246, 0.754]) {
      bar(copper, x, 0.107, x, 0.44, 0.022, 0.084, 0.152);
      loop(k & 1 ? copper : iron, x, 0.617, 0.21, 0.222, 0.042, 0.116);
    }
  }
}
