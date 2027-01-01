// Only single volumes pinned to the side of a wall reach this path.
// A stack that lands on the floor is claimed by folioPieces first.
export function folioFixture(k) {
  if (k === 10 || k === 16) return 'bound volume';
  if ([72, 80, 90, 91, 100, 108].includes(k)) return 'pinned parchment';
}

export function fitFolio(kind, k, color, original, bar) {
  const binding = color(100, 44, 58), brass = color(199, 151, 69), oak = color(101, 64, 39);
  if (kind === 'bound volume') {
    original([0.129, 0.15, 0.129]);
    bar(oak, 0.021, 0.893, 0.979, 0.893, 0.046, 0, 0.215);
    for (const x of [0.158, 0.842]) bar(binding, x, 0.97, x, 0.931, 0.032, 0, 0.185, 0.05);
    return;
  }
  original([0.029, 0.058, 0.029]);
  if (k === 90 || k === 91) {
    const x = k === 90 ? 0.089 : 0.911;
    bar(oak, x, 0.12, x, 0.9, 0.033, 0, 0.089);
    return;
  }
  if (k === 100 || k === 108) {
    const y = k === 100 ? 0.137 : 0.864;
    bar(brass, 0.053, y, 0.947, y, 0.035, 0, 0.103);
  } else {
    for (const x of [0.262, 0.693]) bar(brass, x, 0.23, x, 0.26, 0.019, 0, 0.083);
  }
}
