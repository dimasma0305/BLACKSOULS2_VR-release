export function coveFixture(k) {
  if (k === 4 || k === 12) return 'shield sconce';
  if (k === 7 || k === 15) return 'cave tooth';
  if (k === 23 || k === 31) return 'pearl outcrop';
  if (k === 88) return 'cove bottles';
  return null;
}

// Wall-mounted details stop at the edge of each damage course. The
// original sheet supplies their markings and the light behind the glass.
export function fitCove(kind, k, color, original, bar, loop) {
  const bronze = color(154, 110, 63), wood = color(86, 54, 38);
  if (kind === 'shield sconce') {
    const head = k === 4, y = head ? 0.858 : 0.082;
    original([0.015, 0.084, 0.015]);
    for (const side of [-1, 1])
      bar(wood, 0.5 + side * 0.16, head ? 0.618 : 0, 0.5 + side * 0.16, head ? 1 : 0.293, 0.032, 0.019, 0.101);
    if (head) loop(bronze, 0.5, y, 0.127, 0.127, 0.029, 0.148, 10, color(229, 180, 85));
    else bar(bronze, 0.299, y, 0.701, y, 0.047, 0, 0.184);
  } else if (kind === 'cove bottles') {
    original([0.031, 0.103, 0.072, 0.093, 0.031]);
    for (const x of [0.27, 0.493, 0.723]) {
      bar(color(42, 61, 52), x, 0.825, x, 0.498, 0.079, 0, 0.149, 0.067);
      bar(color(74, 94, 62), x, 0.509, x, 0.371, 0.051, 0.034, 0.126, 0.033);
      bar(bronze, x - 0.043, 0.376, x + 0.043, 0.376, 0.018, 0.027, 0.137);
    }
    bar(wood, 0.091, 0.914, 0.909, 0.914, 0.069, 0, 0.201);
  } else {
    const clear = kind === 'pearl outcrop', root = k === 7 || k === 31;
    const stone = clear ? color(158, 159, 191) : color(43, 38, 59);
    const face = clear ? color(210, 209, 231) : color(73, 65, 97);
    const start = clear ? 1 : 0, end = clear ? 0 : 1;
    original([0.014, 0.071, 0.014]);
    const point = root ? end : clear ? 0.159 : 0.791;
    bar(stone, 0.5, start, 0.5, point, root ? 0.292 : 0.153, 0, 0.158, root ? 0.153 : 0.014);
    bar(face, 0.5, start, 0.5, point, root ? 0.144 : 0.068, 0.119, 0.196, root ? 0.068 : 0.005);
    if (root) for (const x of [0.197, 0.803]) bar(face, x, start, x, clear ? 0.392 : 0.608, 0.096, 0, 0.11, 0.009);
  }
}
