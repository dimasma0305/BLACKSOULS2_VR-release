import * as THREE from 'three';

const rgb = n => new THREE.Color(n);
const [basalt, shale, jade, moss, sandstone, gold, shadow] = [
  0x1d3334, 0x465c50, 0x3c604e, 0x6f8268, 0xb8b589, 0xcdb675, 0x14242e,
].map(rgb);
const roll = a => new THREE.Matrix4().makeRotationZ(a);

// Rotate a tapered section between its actual ends. The narrower twigs
// start on the parent branches, even when the sprig leans towards us.
function spine(s, round, a, b, r, color, bright) {
  const axis = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), h = axis.length();
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  round(s, ...a, [[0, 0, color], [r, 0, color], [r * 0.67, h * 0.79, color],
    [r * 0.55, h * 0.94, bright], [0, h, bright]], 5, new THREE.Matrix4().makeRotationFromQuaternion(turn));
}

function seaCoral(s, round, pose, wide, deep) {
  const k = pose & 15, cool = pose >= 16;
  const [purple, blue, rose, amber, algae, lime] = (cool ?
    [0x654b7e, 0x368589, 0xbb6178, 0xc18153, 0x347257, 0x8baf68] :
    [0x8c5692, 0x52b6c3, 0xe36174, 0xea9750, 0x399554, 0xbac852]).map(rgb);
  const head = (x, y, z, r, h, c) => round(s, x, y, z, [[0, 0, basalt], [0.78 * r, 0, shale],
    [r, 0.44 * h, c], [r * 0.69, 0.88 * h, c], [0, h, c.clone().multiplyScalar(1.27)]], 8);
  const tube = (x, y, z, r, h, c) => {
    const lip = c.clone().lerp(sandstone, 0.57);
    round(s, x, y, z, [[0, 0, basalt], [r * 0.79, 0, c], [r * 0.96, h * 0.46, c],
      [r * 0.74, h * 0.82, c], [r, h * 0.93, lip], [r, h, lip], [r * 0.6, h, c],
      [r * 0.56, h * 0.85, shadow], [0, h * 0.78, shadow]], 8);
  };
  const sprig = (x, y, z, h, w, c, angle) => {
    const tip = c.clone().lerp(sandstone, 0.32);
    const pt = (u, v, t) => [x + w * (u * Math.cos(angle) - t * Math.sin(angle)),
      y + h * v, z + w * (u * Math.sin(angle) + t * Math.cos(angle))];
    const r = Math.min(w * 0.14, h * 0.087);
    spine(s, round, pt(0, 0, 0), pt(0, 0.52, 0.06), r * 1.41, c, c);
    spine(s, round, pt(0, 0.47, 0.06), pt(0.19, 1, -0.08), r, c, tip);
    for (const side of [-1, 1]) {
      const d = side === 1 ? 0.08 : 0;
      const branch = pt(0.58 * side, 0.51 + d, -0.13 * side);
      spine(s, round, pt(0, 0.17 + d, 0), branch, r, c, c);
      spine(s, round, branch, pt(0.94 * side, 0.76 + d, -0.29 * side), r * 0.68, c, tip);
      spine(s, round, branch, pt(0.49 * side, 0.86 + d, 0.21), r * 0.73, c, tip);
      spine(s, round, pt(0.04, 0.59, 0.03), pt(0.16 * side, 0.805, 0.52 * side), r * 0.69, c, tip);
    }
  };
  const bloom = (x, y, z, r, h, c) => {
    head(x, y, z, r * 0.68, h * 0.58, c);
    for (let j = 0; j < 7; j++) {
      const a = 2 * Math.PI * j / 7;
      spine(s, round, [x, y + h * 0.24, z], [x + r * Math.sin(a), y + h * (0.84 - 0.071 * (j%3)), z + r * Math.cos(a)],
        r * 0.185, c, c.clone().lerp(lime, 0.46));
    }
    tube(x, y + h * 0.43, z, r * 0.27, h * 0.57, c);
  };
  const garden = deep > 1;
  if (wide > 1) {
    for (const side of [-1, 1]) head(side * 0.609, 0, 0, 0.706, 0.462, shale);
    if (garden) for (const side of [-1, 1]) head(0, 0, side * 0.636, 0.726, 0.556, moss);
  } else head(0, 0, 0, 0.48, 0.302, shale);
  if (k === 0 || k === 8) {
    const scale = k === 8 ? 0.65 : 1;
    head(0, 0.08, 0, 0.574, 1.24 * scale, purple);
    for (let i = 0; i < 5; i++) {
      const a = i * 2 * Math.PI / 5;
      tube(0.395 * Math.cos(a), 0.32 * scale, 0.395 * Math.sin(a), 0.206, scale * (0.68 + 0.21 * (i%3)), purple);
    }
    tube(0, 0.96 * scale, 0, 0.245, 0.84 * scale, rose);
  } else if (k === 1 || k === 10) {
    const c = k === 1 ? blue : lime;
    bloom(0, 0.18, 0, 0.607, k === 1 ? 0.89 : 0.76, c);
  } else if (k === 2) {
    for (const side of [-1, 1]) tube(-0.77 + side * 0.226, 0.232, 0.032, 0.216, side < 0 ? 0.875 : 1.108, lime);
    bloom(0.087, 0.12, 0, 0.478, 1.122, rose);
    bloom(0.966, 0.169, -0.06, 0.451, 0.72, blue);
  } else if (k === 9) {
    tube(0, 0.22, -0.062, 0.25, 1, algae);
    for (const side of [-1, 1]) tube(0.34 * side, 0.147, 0.133, 0.234, side < 0 ? 0.574 : 0.731, lime);
  } else if (k === 11) {
    sprig(0, 0.128, 0, 1.332, 0.644, rose, 0.11);
    sprig(-0.117, 0.169, -0.014, 0.814, 0.54, rose, 1.65);
  } else {
    const fan = k === 4, low = !garden && !fan;
    const c = fan ? algae : amber, d = garden ? 0.646 : 0.12;
    const h = low ? 1.14 : fan ? 1.89 : 2.02;
    head(0, 0, 0, 0.631, 0.578, jade);
    for (let j = -1; j <= 1; j++) {
      const x = j * 0.82, y = 0.144 + (j === 0 ? 0.23 : 0);
      sprig(x, y, j ? -0.102 : 0, h - y - (j ? 0.24 : 0), j ? 0.5 : 0.597, j === 1 ? purple : c, j * 0.486);
    }
    for (const side of [-1, 1]) {
      bloom(0, 0.091, d * side, 0.53, low ? 0.579 : 0.89, fan ? rose : algae);
      if (garden) sprig(side * 0.68, 0.114, d * side, 1.186, 0.63, fan ? lime : rose, 1.27);
    }
  }
}

function seaTemple(s, round, pose, wide, deep) {
  const carving = pose - 1, niche = carving & 3;
  const rear = deep - 0.057, side = wide - 0.766;
  for (const sign of [-1, 1]) {
    const x = sign * side;
    s.beam([x, 1.558, 0], [0.573, 1.448, rear - 0.168], jade);
    s.beam([x, 0.213, 0], [0.72, 0.213, rear], moss);
    s.beam([x, 0.498, 0], [0.635, 0.08, rear - 0.072], sandstone);
    s.beam([x, 2.798, 0], [0.69, 0.137, rear - 0.028], moss);
    s.beam([x, 2.954, 0], [0.723, 0.065, rear], sandstone);
    for (const dir of [-1, 1]) for (const y of [1.09, 2.118]) {
      const trim = carving & 8 && sign === -1 && y > 2 ? shale : moss;
      s.beam([x, y, dir * (rear - 0.164)], [0.386, 0.386, 0.062], trim, roll(Math.PI / 4));
      s.beam([x, y, dir * (rear - 0.088)], [0.268, 0.268, 0.034], jade, roll(Math.PI / 4));
      s.beam([x, y, dir * (rear - 0.062)], [0.114, 0.114, 0.054], gold, roll(Math.PI / 4));
    }
    s.beam([x - sign * 0.646, 2.548, 0], [0.093, 0.572, rear - 0.184], moss, roll(sign * 0.597));
  }
  // Four setbacks give the roof a stepped silhouette on every side.
  s.beam([0, 3.222, 0], [3.71, 0.246, rear], jade);
  for (let j = 0; j < 4; j++) {
    const x = carving & 4 ? -0.104 * j : 0, y = 3.462 + j * 0.5;
    const width = 3.732 - j * 0.673, z = deep * (0.986 - j * 0.156);
    s.beam([x, y + 0.064, 0], [width, 0.068, z], j === 3 ? sandstone : moss);
    s.beam([x, y + 0.303, 0], [width - 0.147, 0.195, z - 0.084], jade);
  }
  // The broken flagstone lies only on the closed western threshold.
  if (carving & 16) {
    s.beam([-1.496, 0.216, deep - 0.796], [0.656, 0.216, 0.651], shale);
    s.beam([-1.44, 0.573, deep - 0.704], [0.52, 0.131, 0.593], moss, roll(-0.146));
  }
  if (niche === 0) {
    for (const sign of [-1, 1]) {
      const x = sign * 1.56;
      s.beam([x, 1.356, -0.764], [0.58, 1.356, 0.617], basalt);
      for (const y of [0.162, 1.37, 2.518]) s.beam([x, y, -0.76], [0.662, 0.132, 0.665], shale);
    }
  } else if (niche === 1) {
    // Only the deep collapsed version blocks the centre of the apron.
    // The shallow frieze hugs the wall, behind all three walking lanes.
    const z = deep > 1 ? -0.761 : -0.672, d = deep > 1 ? 0.521 : 0.07;
    for (let j = -3; j <= 3; j++) {
      const h = 0.194 + 0.052 * (3 - Math.abs(j));
      s.beam([j * 0.602, h, z], [0.372, h, d], basalt);
      s.beam([j * 0.546, h * 2 + 0.093, z], [0.339, 0.118, d * 0.91], jade, roll(j * 0.19));
    }
    s.beam([0, 1.067, z], [0.551, 0.14, d * 0.945], shale, roll(0.132));
  } else {
    const blue = rgb(0x1769ac), shine = rgb(0x8de1eb);
    // Pin the crystal to the lintel. Its point sits behind the walking
    // line, clear of the actor using the original pickup event.
    round(s, 0, 1.074, -0.459, [[0, 0, shine], [0.228, 0.44, blue], [0.267, 1.28, shine],
      [0.202, 1.692, blue], [0.164, 1.958, blue], [0, 1.958, shale]], 6);
    s.beam([0, 2.919, -0.432], [0.521, 0.132, 0.296], basalt);
  }
}

export const seaTempleModels = { seaTemple, seaCoral };
