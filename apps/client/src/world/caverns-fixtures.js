export function cavernsFixture(sheet, k) {
  if (sheet !== 'Dungeon_B') return null;
  if (k === 16 || k === 24) return 'caverns outcrop';
  if (k === 144 || k === 159) return 'caverns fissure';
  if (k === 146) return 'caverns script';
  return null;
}

export function fitCaverns(kind, k, color, original, bar, loop) {
  const iron = color(55, 54, 52), dark = color(31, 28, 26);
  if (kind === 'caverns script') {
    // Keep the inscription legible and all fasteners on the same course.
    original([0.069, 0.077, 0.069]);
    for (const x of [0.124, 0.876]) {
      bar(iron, x, 0.182, x, 0.818, 0.019, 0, 0.103);
      for (const y of [0.207, 0.793]) loop(iron, x, y, 0.036, 0.036, 0.014, 0.107, 6);
    }
    for (const y of [0.161, 0.839]) bar(iron, 0.107, y, 0.893, y, 0.017, 0, 0.103);
  } else if (kind === 'caverns fissure') {
    original([0.027, 0.033, 0.018, 0.036]);
    const wide = k === 159, r = wide ? 0.033 : 0.014;
    const joints = wide ? [[0.452, 0.035], [0.561, 0.254], [0.422, 0.531], [0.563, 0.716], [0.393, 0.975]]
      : [[0.159, 0.15], [0.43, 0.39], [0.387, 0.478], [0.684, 0.641], [0.754, 0.926]];
    for (let i = 1; i < joints.length; i++)
      bar(dark, ...joints[i - 1], ...joints[i], r, 0.012, 0.052, i === 4 ? 0.002 : r);
    bar(dark, ...joints[2], 0.163, 0.568, r, 0.013, 0.056, 0.003);
    bar(dark, ...joints[1], 0.637, 0.161, r, 0.014, 0.053, 0.003);
  } else {
    original([0.084, 0.139, 0.073, 0.092]);
    const soil = k === 24;
    for (let i = 0; i < 6; i++) {
      const x = 0.149 + i * 0.135, y = 0.813 - 0.065 * Math.sin(i * 1.761);
      bar(soil ? color(107, 79, 51) : iron, x, 0.959, x + 0.041, y, 0.093, 0, 0.163 + i % 2 * 0.049, 0.047);
    }
  }
}
