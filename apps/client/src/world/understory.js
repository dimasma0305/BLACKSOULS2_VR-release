// Double-sided plants in metres. Shade pairs store value and pigment
// (stem, instance colour, pollen or seed head). All parts bend together.
export function wildPlant(kind) {
  const pos = [], shade = [], idx = [];
  const point = (x, y, z, light, pigment) => {
    shade.push(light, pigment);
    return pos.push(x, y, z) / 3 - 1;
  };
  const stem = height => {
    for (const [x, z] of [[0.005, 0], [0, 0.005]]) {
      const n = point(x, 0, z, 0.55, 0);
      point(-x, 0, -z, 0.55, 0);
      point(-x, height, -z, 1.5, 0);
      point(x, height, z, 1.5, 0);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
  };
  // Folded leaf or cupped petal with a raised midrib.
  const leaf = (a, base, length, width, arch, rise, pigment) => {
    const x = Math.cos(a), z = Math.sin(a);
    const n = point(0, base, 0, 0.43, pigment);
    for (const side of [-1, 0, 1]) {
      point(x * length * 0.57 - z * width * side, base + arch + (side ? 0 : width * 0.48),
        z * length * 0.57 + x * width * side, side ? 0.85 : 1.23, pigment);
    }
    point(x * length, base + rise, z * length, 1.3, pigment);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3, n + 1, n + 4, n + 2, n + 2, n + 4, n + 3);
  };
  if (kind === 'frond') {
    // A seaweed blade forks repeatedly along its length. Turn successive
    // pairs so the plant still has a silhouette when seen from the side.
    for (let i = 0; i < 3; i++) {
      const angle = i * 1.86;
      leaf(angle, 0, 0.117, 0.031, 0.166, 0.33, 1);
      for (let j = 0; j < 2; j++) {
        const base = 0.09 + j * 0.084, a = angle + (j ? 0.84 : -0.84);
        const n = pos.length;
        leaf(a, base, 0.102, 0.024, 0.066, 0.123, 1);
        for (let p = n; p < pos.length; p += 3) {
          pos[p] += Math.cos(angle) * base * 0.37;
          pos[p + 2] += Math.sin(angle) * base * 0.37;
        }
      }
    }
  } else if (kind === 'rush') {
    stem(0.32);
    for (let i = 0; i < 4; i++) leaf(i * 2.4, 0, 0.085 + 0.024 * i, 0.016, 0.16, 0.27 - 0.044 * i, 1);
    for (let i = 0; i <= 5; i++) {
      const a = 2 * Math.PI * i / 5, x = 0.018 * Math.cos(a), z = 0.018 * Math.sin(a);
      const n = point(x, 0.249, z, 0.68, 3);
      point(x, 0.312, z, 1.34, 3);
      if (i) idx.push(n - 2, n - 1, n, n - 1, n + 1, n);
    }
  } else if (kind === 'rosette') {
    for (let i = 0; i < 9; i++) {
      leaf(i * 2.4, 0, 0.225 - i * 0.016, 0.054 - i * 0.003, 0.11 + i * 0.009, 0.053 + i * 0.032, 1);
    }
  } else {
    stem(0.284);
    for (let i = 0; i < 3; i++) leaf(i * 2.4, 0.045 + 0.062 * i, 0.106 - i * 0.018, 0.024, 0.045, 0.072, 0);
    const petals = kind === 'poppy' ? 5 : 8;
    for (let i = 0; i < petals; i++) {
      leaf(2 * Math.PI * i / petals, 0.273, 0.074, petals === 5 ? 0.036 : 0.02, 0.019, petals === 5 ? 0.044 : 0.014, 1);
    }
    const n = point(0, 0.306, 0, 1, 2);
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * i / 3;
      point(0.021 * Math.cos(a), 0.282, 0.021 * Math.sin(a), 0.64, 2);
      if (i) idx.push(n, n + i, n + i + 1);
    }
  }
  return { pos, shade, idx };
}
