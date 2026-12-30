import * as THREE from 'three';

// Half dimensions in metres. The bow points along +X. Tile drawings supply
// their own footprint. Event boats retain their original boarding square.
export function boatLook(style, broken) {
  const [wide, deep] = style === 'sail' ? [2.82, 0.98] : style === 'dinghy' ? [1.85, 0.84] : [1.44, 0.69];
  return { model: 'cargo', style: broken ? 'keel' : style, wide, deep,
    dark: [64, 38, 25], mid: style === 'dinghy' ? [102, 70, 43] : [151, 99, 54], light: [208, 163, 95] };
}

function rig(s, length, deck, wood, trim) {
  const mast = -0.17 * length, top = deck + 4.42;
  const cloth = new THREE.Color(0xead7af), rope = new THREE.Color(0x654b37);
  s.beam([mast, top / 2, 0], [0.067, top / 2, 0.067], wood);
  s.beam([mast, top, 0], [0.091, 0.076, 0.091], trim);
  for (const side of [-1, 1]) {
    const dx = side * length * (side > 0 ? 1.09 : 0.74), rise = top - deck - 0.28;
    s.beam([mast + dx / 2, deck + rise / 2 + 0.08, 0], [Math.hypot(dx, rise) / 2, 0.014, 0.014],
      rope, new THREE.Matrix4().makeRotationZ(Math.atan(-rise / dx)));
    s.beam([mast + dx * 0.44, deck + 0.39, 0.069], [Math.abs(dx) * 0.46, 0.03, 0.032],
      wood, new THREE.Matrix4().makeRotationZ(Math.atan(0.15 / dx)));
    // Curved canvas panels share their edges, with a single point at the head.
    const point = (u, v) => [mast + (0.11 * side + (dx * 0.83 - 0.11 * side) * u) * (1 - v) + 0.08 * side,
      deck + 0.41 + 0.15 * u * (1 - v) + v * (rise - 0.45),
      (0.08 + 0.45 * Math.sin(u * Math.PI)) * (1 - v) * (1 + 0.5 * v)];
    const uv = s.uv.length;
    for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) {
      const u = i / 7, v = j / 5, a = (i + 1) / 7, b = (j + 1) / 5;
      const tone = cloth.clone().multiplyScalar(!i || i === 6 || !j ? 0.75 : 1 - (i % 2) * 0.06);
      s.tri(point(u, v), point(a, v), point(u, b), tone);
      if (j < 4) s.tri(point(a, v), point(a, b), point(u, b), tone);
    }
    for (let i = uv; i < s.uv.length; i++) s.uv[i] *= 0.09;
  }
}

export function buildBoat(s, { style, wide, deep }, [dark, wood, trim]) {
  const vertical = style === 'skiff' || style === 'capsized', wreck = style.startsWith('wreck');
  const L = (vertical ? deep : wide) - 0.096, B = Math.min((vertical ? wide : deep) - 0.084, L * 0.54);
  const H = Math.min(0.89, 0.32 + B * 0.48), iron = new THREE.Color(0x423a32);
  const sideWood = wreck ? new THREE.Color(0x536037) : wood;
  const beam = (p, half, color, rot) => s.beam(p, half, color, rot);
  const breadth = u => B * (1 - (u < 0 ? 0.52 : 0.94) * u * u);
  const lift = u => 0.22 * H * u * u;
  for (let i = -5; i < 5; i++) {
    const a = i / 5, b = (i + 1) / 5, u = (a + b) / 2;
    const z = (breadth(a) + breadth(b)) / 2, y = lift(u);
    if (style === 'keel' && (i === -3 || i === 3)) continue;
    beam([L * u, y + 0.074, 0], [L / 10 - 0.003, 0.055, z * 0.75], i % 2 ? wood : dark);
    for (const side of [-1, 1]) {
      if (style === 'keel' && (i + side) % 3 === 0) continue;
      const rows = style === 'keel' ? 1 : wreck && (i + side) % 4 === 0 ? 2 : 4;
      for (let j = 0; j < rows; j++) {
        const r = [0.8, 0.9, 0.96, 1][j], dz = side * r * (breadth(b) - breadth(a));
        const turn = new THREE.Matrix4().makeRotationY(-Math.atan2(dz, L / 5));
        beam([L * u, y + H * [0.16, 0.46, 0.75, 0.95][j], side * z * r],
          [Math.hypot(L / 5, dz) / 2 + 0.016, H * (j === 3 ? 0.068 : 0.16), j === 3 ? 0.078 : 0.064],
          [dark, sideWood, wreck ? dark : wood.clone().multiplyScalar(0.76), wreck ? sideWood : trim][j], turn);
        if (j === 2 && !wreck) {
          beam([L * u, y + H * 0.635, side * z * r],
            [Math.hypot(L / 5, dz) / 2 + 0.014, 0.024, 0.075], dark, turn);
          if (i % 2) beam([L * u, y + H * 0.78, side * z * r], [0.027, 0.027, 0.077], iron, turn);
        }
      }
    }
  }
  if (style !== 'keel') {
    beam([-L, H * 0.72, 0], [0.058, H * 0.5, breadth(-1)], wood);
    beam([-L, H * 1.22, 0], [0.075, 0.038, breadth(-1) + 0.04], trim);
    beam([L - 0.06, H * 0.74, 0], [0.066, H * 0.59, 0.104], dark, new THREE.Matrix4().makeRotationZ(-0.18));
    for (const u of [-0.6, 0, 0.5]) {
      const z = breadth(u) * 0.94;
      beam([u * L, H * 0.76, 0], [0.143, 0.046, z], wreck ? sideWood : trim);
      for (const side of [-1, 1]) beam([u * L, H * 0.81, side * (z - 0.11)], [0.024, 0.01, 0.024], iron);
    }
    if (style === 'sail') {
      rig(s, L, H, wood, trim);
      // A small banded cask lashed aft.
      const start = s.pos.length;
      s.lathe([[0.29, 0.14, dark], [0.35, 0.54, wood], [0.31, 0.89, wood],
        [0.32, 0.9, iron], [0.32, 0.96, iron], [0.28, 1.06, trim], [0, 1.06, wood]], { sides: 12 });
      for (let i = start; i < s.pos.length; i += 3) s.pos[i] -= L * 0.78;
    }
  }
  if (style === 'coveredBoat') {
    const canvas = new THREE.Color(0xcab797);
    for (let i = -3; i <= 3; i++) {
      const a = i * 0.39, strap = Math.abs(i) === 2;
      const z = Math.sin(a) * B, y = H + Math.cos(a) * B * 0.72;
      beam([-0.17 * L, y, z], [L * 0.55, 0.05, B * 0.2], strap ? dark : canvas, new THREE.Matrix4().makeRotationX(a));
    }
  }
  if (style === 'capsized') {
    beam([0, 0, 0], [L, 0.068, 0.066], dark);
    let top = 0;
    for (let i = 1; i < s.pos.length; i += 3) top = Math.max(top, s.pos[i]);
    for (let i = 1; i < s.pos.length; i += 3) {
      s.pos[i] = top - s.pos[i]; s.pos[i + 1] *= -1;
      s.nor[i] *= -1; s.nor[i + 1] *= -1;
    }
  }
  const turn = vertical ? Math.PI / 2 : wreck ? (style === 'wreckLeft' ? -1 : 1) * 0.26 : 0;
  if (turn) for (const v of [s.pos, s.nor]) {
    const c = Math.cos(turn), d = Math.sin(turn);
    for (let i = 0; i < v.length; i += 3) [v[i], v[i + 2]] = [c * v[i] + d * v[i + 2], c * v[i + 2] - d * v[i]];
  }
  return 'wood';
}
