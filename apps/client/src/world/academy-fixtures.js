export function academyFixture(sheet, k) {
  if (sheet === 'ラドウィッジ下層' && [131, 132, 139, 140].includes(k)) return 'academy sign';
  if (sheet === 'オックス・ウォード (3)' && k >= 88 && k <= 124 && k % 8 <= 4)
    return k >= 112 ? 'academy lintel' : 'academy brickwork';
  return null;
}

// The stone courses and tavern signs stay part of the wall's own quads.
// The hardware projects forward without painting over the sign itself.
export function fitAcademy(kind, k, color, original, bar, loop) {
  const iron = color(46, 45, 43), trim = color(161, 145, 134), edge = color(119, 106, 98);
  if (kind === 'academy sign') {
    const top = k < 139;
    const x = k % 8 === 3 ? 0.868 : 0.132;
    original([0.046, 0.079, 0.051, 0.066, 0.064]);
    if (top) {
      bar(iron, 0, 0.068, 1, 0.068, 0.033, 0.042, 0.169);
      bar(iron, x, 0.071, x, 0.419, 0.027, 0.045, 0.155);
      loop(iron, x, 0.443, 0.063, 0.085, 0.016, 0.139, 8);
    } else {
      bar(iron, x, 0, x, 0.411, 0.027, 0.042, 0.145);
      bar(trim, 0.141, 0.884, 0.851, 0.884, 0.043, 0.042, 0.091);
    }
    return;
  }
  const side = k % 8;
  original([0.044, 0.077, 0.044]);
  if (side === 0 || side === 4) {
    const x = side === 0 ? 0.111 : 0.889;
    bar(edge, x, 0, x, 1, 0.109, 0, 0.172);
    bar(trim, x, 0, x, 1, 0.066, 0.131, 0.207);
  }
  if (kind === 'academy lintel') {
    const y = k < 120 ? 0.886 : 0.099;
    bar(edge, 0, y, 1, y, 0.089, 0, 0.179);
    bar(trim, 0, y, 1, y, 0.049, 0.144, 0.223);
  } else if (side === 1 || side === 3) {
    const x = side === 1 ? 0.884 : 0.116;
    bar(trim, x, 0, x, 1, 0.055, 0, 0.129);
  } else if (side === 2) bar(edge, 0, 0.88, 1, 0.88, 0.038, 0, 0.113);
}
