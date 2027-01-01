export function sweetFixture(sheet, k) {
  if (sheet !== '食肉園 (8)') return null;
  if (k === 7 || k === 15) return 'sweet frame';
  if (k === 25 || k === 33) return 'sweet cupboard';
  if (k === 111 || k === 119 || k === 127 || k === 135) return 'sweet mirror';
  if (k === 117) return 'sweet light';
  if (k === 209 || k === 217) return 'sweet pane';
  if (k >= 192 && k <= 207) return k % 8 < 3 ? 'sweet shop sign' : 'sweet ornament';
  return null;
}

// Stacked crossbars are drawn on the roof, behind two courses of
// undecorated wall. Mount both openings on the nearest exposed face.
export function sweetMounts(grid, occupied, hidden, mounts) {
  const sheet = '食肉園 (8)', slot = grid.tileset.tileset_names.indexOf(sheet, 5);
  if (slot < 5) return;
  const id = (slot - 5) * 256 + 209;
  for (let y = 0; y + 5 < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (grid.tile(x, y, 2) !== id) continue;
    const key = j => x + (y + j) * grid.w;
    if (![0, 1, 2, 3].every(j => grid.tile(x, y + j, 2) === id + (j % 2) * 8 &&
        !occupied.has(key(j)) && !hidden.has(key(j)))) continue;
    let b = 3;
    while (b < 6 && y + b + 1 < grid.h && !grid.anyPassable(x, y + b + 1) &&
      !grid.tile(x, y + b + 1, 2) && grid.tile(x, y + b + 1, 0)) b++;
    if (y + b + 1 >= grid.h || !grid.anyPassable(x, y + b + 1) || mounts.has(key(b))) continue;
    for (let j = 0; j < 4; j++) hidden.add(key(j));
    mounts.set(key(b), { sheet, tiles: [id, id + 8, id, id + 8] });
  }
}

export function fitSweet(kind, k, color, original, bar, loop) {
  const rim = color(227, 168, 127), cream = color(248, 227, 207), cocoa = color(88, 42, 26);
  original([0.018, 0.049, 0.018]);
  if (kind === 'sweet frame' || kind === 'sweet mirror' && k === 111) {
    for (const u of [0.114, 0.886]) {
      bar(cream, u, 0.107, u, 0.893, 0.036, 0, 0.089);
      bar(rim, 0.105, u, 0.895, u, 0.033, 0, 0.093);
    }
  } else if (kind === 'sweet mirror') {
    if (k === 119) {
      loop(cream, 0.502, 0.573, 0.397, 0.244, 0.052, 0.098);
      bar(cream, 0.162, 0.698, 0.838, 0.698, 0.078, 0, 0.159);
    } else {
      const bottom = k === 135;
      for (const x of [0.079, 0.921])
        bar(rim, x, bottom ? 0 : 1, x, bottom ? 0.65 : 0.49, 0.034, 0, 0.087);
    }
  } else if (kind === 'sweet cupboard') {
    if (k === 25) {
      bar(cream, 0.038, 0.9, 0.962, 0.9, 0.068, 0, 0.187);
      for (const u of [0.28, 0.51, 0.713]) bar(rim, u, 0.53, u, 0.829, 0.047, 0, 0.152);
    } else {
      for (const u of [0.159, 0.84]) bar(cream, u, 0, u, 0.904, 0.043, 0, 0.103);
      for (const v of [0.18, 0.4, 0.62]) bar(rim, 0.396, v, 0.604, v, 0.037, 0, 0.14);
    }
  } else if (kind === 'sweet pane') {
    const top = k === 209;
    bar(cocoa, 0.493, top ? 0.702 : 0, 0.493, top ? 1 : 0.44, 0.032, 0, 0.101);
    bar(rim, 0.211, top ? 0.73 : 0.433, 0.789, top ? 0.73 : 0.433, 0.034, 0, 0.078);
  } else if (kind === 'sweet light') {
    for (const x of [0.206, 0.5, 0.794]) bar(rim, x, 0.278, 0.5, 0.795, 0.044, 0, 0.112);
  } else if (kind === 'sweet ornament' && (k % 8 === 3 || k % 8 === 4)) {
    loop(rim, 0.5, 0.5, 0.433, 0.433, 0.035, 0.091);
  } else {
    for (const y of [0.119, 0.873]) bar(cocoa, 0.004, y, 0.996, y, 0.05, 0, 0.089);
  }
}
