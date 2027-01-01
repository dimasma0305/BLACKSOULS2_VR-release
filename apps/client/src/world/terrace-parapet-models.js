import * as THREE from 'three';

const [footing, wall, ivory, shade, glaze, cobalt] = [
  0xabb8bc, 0xdde6e5, 0xf5faf8, 0xb6cbce, 0x7dc0d1, 0x46849a,
].map(c => new THREE.Color(c));

// Each cut has closed end faces even while the next section is missing.
// Carry the coping around the turn without a second rail across the stairs.
function terraceParapet(s, round, pose, wide, deep) {
  const west = Math.floor(pose / 100000) / 1000, east = (pose % 100000) / 1000;
  const ring = (l, r, d) => {
    // Keep the back flush with the stair edge, including the deep face
    // where the next tread is several metres above the front landing.
    const z = deep - 0.21 + d, back = -deep - Math.min(0, d);
    return [[-wide, l, z], [wide, r, z], [wide, r, back], [-wide, l, back]];
  };
  const face = (a, b, c, d, shade) => {
    s.tri(a, b, c, shade);
    s.tri(a, c, d, shade);
  };
  let lower = ring(0, 0, 0.061);
  face(lower[3], lower[2], lower[1], lower[0], footing);
  function layer(upper, color) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(lower[i], lower[j], upper[j], upper[i], color);
    }
    lower = upper;
  }
  layer(ring(0.083, 0.083, 0.061), footing);
  layer(ring(0.128, 0.128, 0), shade);
  for (let h = 1.12; h < Math.min(east, west) - 0.56; h += 1.12) {
    layer(ring(h, h, 0), wall);
    layer(ring(h + 0.022, h + 0.022, -0.012), shade);
    layer(ring(h + 0.042, h + 0.042, 0), ivory);
  }
  const rim = (drop, width, color) => layer(ring(west - drop, east - drop, width), color);
  rim(0.291, 0, wall);
  rim(0.26, 0.036, cobalt);
  rim(0.197, 0.036, glaze);
  rim(0.18, 0.064, shade);
  rim(0.121, 0.064, wall);
  rim(0.063, 0.042, ivory);
  rim(0.019, -0.017, ivory);
  rim(0, -0.094, ivory);
  face(...lower, ivory);
}

export const terraceModels = { terraceParapet };
