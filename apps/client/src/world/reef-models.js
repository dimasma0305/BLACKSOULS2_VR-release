import * as THREE from 'three';

// The pose is the first frame of a complete drawing, including the
// upper row. Use it to preserve colour variants in the model cache.
const rgb = hex => new THREE.Color(hex);
const rock = rgb(0x746d59), shale = rgb(0x565248), moss = rgb(0x536f36);
const cream = rgb(0xf6dcb3), ivory = rgb(0xf3ede3);
const tones = [0xe95570, 0xeb934e, 0x538cda, 0xb357c6, 0xbfc5b6];
const twist = a => new THREE.Matrix4().makeRotationZ(a);

function mound(s, round, x, y, z, r, h, color) {
  round(s, x, y, z, [[0, 0, shale], [r * 0.86, 0, shale], [r, h * 0.48, color],
    [r * 0.72, h * 0.88, color], [0, h, color.clone().multiplyScalar(1.24)]], 8);
}

// Each branch starts on the parent stem. Changing the fan's height
// leaves the base and all the fork junctions in the same contact plane.
function fan(s, round, x, y, z, h, w, tint) {
  const bright = tint.clone().lerp(cream, 0.35);
  function limb(a, b, c, d, r, color) {
    const length = Math.hypot((a - c) * w, (b - d) * h);
    const turn = twist(Math.atan2((a - c) * w, (d - b) * h));
    round(s, x + a * w, y + b * h, z, [[0, 0, tint], [r, 0, tint],
      [r * 0.67, length * 0.93, color], [0, length, color]], 5, turn);
  }
  const radius = w * 0.13;
  limb(0, 0, 0, 1, radius * 1.55, bright);
  for (const side of [-1, 1]) for (let j = 0; j < 3; j++) {
    const b = 0.09 + 0.225 * j + 0.045 * side, a = side * (0.63 - 0.109 * j);
    limb(0, b, a, b + 0.23, radius, tint);
    limb(a, b + 0.20, a * 1.35, b + 0.32, radius * 0.72, bright);
    limb(a * 0.67, b + 0.154, a * 0.72, b + 0.33, radius * 0.62, bright);
  }
}

function coralSprig(s, pose, round) {
  mound(s, round, 0, 0, 0, 0.34, 0.17, shale);
  fan(s, round, 0, 0.081, 0, 1.07, 0.675, rgb(tones[pose - 18]));
}

function coralFan(s, pose, round) {
  const tint = rgb(tones[({ 74: 1, 88: 1, 90: 2, 159: 1 })[pose] || 0]);
  mound(s, round, 0, 0, 0, 0.43, 0.25, rock);
  fan(s, round, 0, 0.119, -0.086, 2.24, 0.68, tint);
  for (const side of [-1, 1]) {
    const at = new THREE.Vector3(side * 0.125, 0.134, 0.072);
    const start = s.pos.length;
    fan(s, round, 0, 0, 0, 1.31 + side * 0.21, 0.48, tint);
    const rotate = new THREE.Matrix4().makeRotationY(side * 1.13);
    const v = new THREE.Vector3();
    for (let i = start; i < s.pos.length; i += 3) {
      v.fromArray(s.pos, i).applyMatrix4(rotate).add(at).toArray(s.pos, i);
      v.fromArray(s.nor, i).applyMatrix4(rotate).toArray(s.nor, i);
    }
  }
}

function coralHead(s, pose, round) {
  const color = rgb([0xe974a4, 0xe77069, 0xdfae50, 0x51be94, 0x6886d6][pose - 26]);
  mound(s, round, 0, 0, 0, 0.56, 0.71, color);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    mound(s, round, 0.37 * Math.cos(a), 0.04, 0.37 * Math.sin(a), 0.31, 0.44 + 0.18 * (i % 2), color);
  }
  mound(s, round, -0.08, 0.46, 0, 0.37, 0.53, color);
}

function plateCoral(s, pose, round) {
  const color = rgb(({ 34: 0xe66268, 36: 0xd99354, 38: 0x58c0aa, 44: 0x5092d8, 46: 0xbc67c2 })[pose]);
  const lip = color.clone().lerp(cream, 0.4);
  for (let j = 0; j < 2; j++) for (let i = -1; i <= 1; i++) {
    const r = 0.44 - 0.041 * j, y = j * 0.264;
    round(s, i * (0.872 - 0.14 * j), y, j ? -0.148 : 0.142,
      [[0, 0, shale], [0.24, 0, color], [r, 0.27, color], [r, 0.337, lip],
        [r * 0.71, 0.344, lip], [0.19, 0.247, color], [0, 0.224, color]], 9);
  }
}

function coralGarden(s, pose, round) {
  mound(s, round, 0, 0, -0.104, 0.63, 1.64, rock);
  for (const side of [-1, 1]) {
    mound(s, round, side * 0.68, 0, -0.147, 0.555, 1.04, rock);
    const tint = rgb(pose === 52 ? side < 0 ? 0xf4ba49 : 0xe96b7e : side < 0 ? 0xb261d6 : 0x69be45);
    fan(s, round, side * 0.784, 0.45, 0.21, 1.217, 0.565, tint);
  }
  plateCoral(s, pose === 52 ? 36 : 44, round);
}

function reefRock(s, pose, round) {
  mound(s, round, 0, 0, 0, 0.584, 1.83, rock);
  mound(s, round, 0.23, 0, 0.184, 0.39, 0.9, shale);
  mound(s, round, -0.229, 0, 0.201, 0.37, 0.52, pose === 25 ? moss : rock);
}

function reefSteps(s, pose, round) {
  const green = [42, 66].includes(pose), n = pose < 50 ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const inset = i * 0.113;
    s.beam([inset, i * 0.36 + 0.18, -i * 0.119], [1.31 - i * 0.18, 0.18, 0.685 - i * 0.119], shale);
    s.beam([inset, i * 0.36 + 0.306, -i * 0.119], [1.37 - i * 0.18, 0.055, 0.724 - i * 0.119], rock);
    if (green) for (const side of [-1, 1])
      mound(s, round, inset + side * 0.674, i * 0.36 + 0.336, 0.54 - i * 0.238, 0.145, 0.074, moss);
  }
}

function reefPile(s, pose, round) {
  const side = pose === 84 ? -1 : 1;
  for (let j = -1; j <= 1; j++) mound(s, round, j * 0.836, 0, 0.08, 0.575, 0.904 + 0.141 * side * j, rock);
  mound(s, round, side * 0.415, 0.657, -0.038, 0.664, 1.079, rock);
}

function reefTuft(s, pose, round) {
  mound(s, round, 0, 0, 0, 0.48, 0.53, pose === 68 ? shale : rock);
  for (let i = 0; i < 7; i++) {
    const turn = new THREE.Matrix4().makeRotationY(i * 0.898).multiply(twist(-0.467));
    round(s, 0.32 * Math.cos(i * 0.898), 0.146, -0.32 * Math.sin(i * 0.898),
      [[0, 0, moss], [0.122, 0.26, moss], [0, 0.58, rgb(0x64a750)]], 5, turn);
  }
}

function conch(s, pose, round) {
  const color = rgb([0xe5a34a, 0xde6057, 0x59aecc, 0x8fb746, 0xbb73c2][pose - 6]);
  const rot = new THREE.Matrix4().makeRotationX(0.333).multiply(twist(-1.35));
  round(s, 0, 0.38, 0, [[0, -0.631, cream], [0.135, -0.425, color], [0.116, -0.4, cream],
    [0.23, -0.259, color], [0.21, -0.214, cream], [0.416, 0.044, color], [0.39, 0.366, color],
    [0.437, 0.45, cream], [0.363, 0.461, cream], [0, 0.173, rock]], 10, rot);
}

function nautilus(s, pose, round) {
  const color = rgb(pose === 114 ? 0xb17d4c : 0x5badae);
  const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  round(s, 0, 0.395, 0, [[0, -0.267, cream], [0.395, -0.137, color], [0.415, 0, color],
    [0.371, 0.169, color], [0, 0.28, cream]], 14, face);
  for (let i = 0; i < 23; i++) {
    const angle = i * 0.39, r = 0.046 + i * 0.014;
    s.beam([r * Math.cos(angle), 0.395 + r * Math.sin(angle), 0.28 - r * 0.26],
      [0.018, 0.21 * r, 0.021], cream, twist(angle));
  }
}

function driftBottle(s, pose, round) {
  const glass = rgb(0x738b99);
  round(s, 0, 0.207, 0, [[0, -0.34, glass], [0.21, -0.34, glass], [0.21, 0.149, glass],
    [0.101, 0.249, ivory], [0.11, 0.358, glass], [0.083, 0.358, rock], [0.082, 0.436, rock],
    [0, 0.436, rock]], 10, twist(Math.PI / 2));
}

const bilge = rgb(0x181718), timber = rgb(0x674831), seaOak = rgb(0x473125), verdigris = rgb(0x456260);

// Work in the plane of the mast. The ends of a broken yard can lean
// without leaving detached rigging hovering above it.
function spar(s, x, y, X, Y, z, radius, tint) {
  s.beam([(x + X) / 2, (y + Y) / 2, z], [radius, Math.hypot(X - x, Y - y) / 2, radius],
    tint, twist(Math.atan2(x - X, Y - y)));
}

function lostMast(s, pose, round) {
  mound(s, round, 0, 0, 0, 0.67, 0.44, shale);
  spar(s, 0, 0.11, -0.86, 7.35, 0, 0.218, seaOak);
  spar(s, 0.095, 0.11, -0.765, 7.35, 0.208, 0.042, moss);
  for (const [cx, h, r] of [[-0.41, 3.51, 1.71], [-0.695, 5.99, 1.28]]) {
    const y = u => h + 0.253 * u;
    spar(s, cx - r, y(-r), cx + r, y(r), 0.24, 0.114, timber);
    for (let j = -1; j <= 1; j++)
      spar(s, cx + j * 0.082 - 0.04, h - 0.2, cx + j * 0.082 + 0.04, h + 0.2, 0.348, 0.038, moss);
    for (let i = 0; i < 13; i++) {
      if (i === 4 || i === 9 || i === 6) continue;
      const u = r * (i - 6) / 6.6, length = (h > 5 ? 1.38 : 2.17) * (0.52 + 0.46 * Math.cos(2.27 * i + h));
      const x = cx + u, end = y(u) - length;
      spar(s, x, y(u), x + 0.053, end, 0.21, 0.055, i % 3 ? moss : verdigris);
      if (length > 0.56) spar(s, x + 0.053, end + 0.04, x - 0.07, end - 0.26, 0.21, 0.033, shale);
    }
  }
}

function driftLogs(s, pose, round) {
  for (let j = 0; j < 3; j++) {
    const y = j < 2 ? 0.282 : 0.698, z = j < 2 ? -0.3 + j * 0.6 : 0;
    round(s, 0, y, z, [[0, -1.37, rock], [0.242, -1.37, timber], [0.282, -1.25, seaOak],
      [0.255, 0.46, j === 2 ? moss : timber], [0.198, 1.34, seaOak], [0, 1.34, rock]], 8, twist(1.571));
    spar(s, -0.28, y + 0.05, 0.26, y + 0.48, z, 0.086, moss);
  }
}

function driftRoots(s, pose, round) {
  const d = pose === 120 || pose === 116 ? -1 : 1;
  mound(s, round, -0.87 * d, 0, 0, 0.45, 0.471, timber);
  spar(s, -1.3 * d, 0.178, 1.38 * d, 0.227, 0, 0.15, seaOak);
  const h = pose >= 120 ? 0.81 : 1.72;
  for (let j = 0; j < 3; j++) {
    const x = d * (0.74 * j - 0.81);
    spar(s, x, 0.224, x + d * (0.12 + j * 0.224), h * (1 - 0.23 * j), 0, 0.094, timber);
  }
}

function reefPot(s, pose, round) {
  const broken = pose % 2, glaze = rgb(pose < 8 ? 0x779181 : pose < 130 ? 0x277591 : 0x9e502c);
  const highlight = glaze.clone().lerp(cream, 0.38);
  const rows = [[0, 0, shale], [0.362, 0, glaze], [0.536, 0.31, glaze], [0.548, 0.485, glaze]];
  if (!broken) rows.push([0.31, 0.688, glaze], [0.267, 0.81, glaze], [0.324, 0.843, highlight],
    [0.324, 0.894, glaze], [0.228, 0.89, highlight], [0.218, 0.751, bilge]);
  else rows.push([0.466, 0.483, highlight]);
  const start = s.pos.length;
  round(s, 0, 0, 0, [...rows, [0.35, 0.295, bilge], [0, 0.102, bilge]], 12);
  if (broken) for (let j = start; j < s.pos.length; j += 3) {
    if (s.pos[j + 1] > 0.46) s.pos[j + 1] += 0.129 * Math.cos(5 * Math.atan2(s.pos[j], s.pos[j + 2]));
  }
  for (const d of [-1, 1]) {
    spar(s, d * 0.34, 0.318, d * 0.626, 0.421, 0, 0.052, glaze);
    spar(s, d * 0.623, 0.404, d * 0.57, 0.602, 0, 0.05, highlight);
    if (!broken) spar(s, d * 0.57, 0.602, d * 0.32, 0.64, 0, 0.05, glaze);
  }
}

function pearlDish(s, pose, round) {
  round(s, 0, 0, 0, [[0, 0, rock], [0.37, 0, rock], [0.687, 0.256, verdigris], [0.622, 0.278, ivory],
    [0.49, 0.245, rgb(0x83badd)], [0.38, 0.214, rgb(0xbe97c4)], [0, 0.174, ivory]], 14);
  mound(s, round, 0.068, 0.181, 0, 0.21, 0.346, ivory);
}

function reefEdge(s, pose, round, wide) { ironBars(s, wide, 0.991); }
function reefBars(s, pose, round, wide) { ironBars(s, wide, 2.693); }

function ironBars(s, wide, top) {
  const count = Math.round(wide * 4);
  for (let j = 0; j < count; j++) {
    const x = -wide + 0.125 + j * 0.5;
    for (const a of [x, x + 0.25]) s.beam([a, top / 2 + 0.042, 0], [0.038, top / 2, 0.045], verdigris);
  }
  for (const y of [0.083, top]) {
    s.beam([0, y, 0], [wide - 0.001, 0.083, 0.106], verdigris);
    s.beam([0, y + 0.05, 0], [wide - 0.001, 0.022, 0.125], rock);
  }
}

function reefColumn(s, pose, round) {
  const aged = pose === 41 || pose === 44 || pose === 45;
  const tint = aged ? rgb(0x888e74) : rgb(0xa8a69e);
  const h = pose === 42 || pose === 45 ? 0.515 : 3.28;
  round(s, 0, 0, 0, [[0, 0, shale], [0.68, 0, rock], [0.68, 0.146, tint], [0.54, 0.245, shale],
    [0.477, h - 0.172, tint], [0.66, h - 0.112, rock], [0.66, h, tint], [0, h, aged ? moss : tint]],
  pose === 43 || pose === 44 || pose === 45 ? 4 : 12);
  if (h > 1) for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6;
    if (pose < 43) s.beam([0.48 * Math.cos(a), 1.618, 0.48 * Math.sin(a)], [0.049, 1.394, 0.049], tint);
    if (aged) mound(s, round, 0.46 * Math.sin(a), h - 0.053, 0.46 * Math.cos(a), 0.129, 0.151, moss);
  }
}

function reefPool(s, pose, round, wide, deep) {
  // The old map draws the opening in plan view. Keep it below knee
  // height, with a recessed dark centre and a rim inside its own tiles.
  const a = wide - 0.08, b = deep - 0.08, start = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, shale], [0.91, 0, shale], [1, 0.098, rock], [0.91, 0.32, shale],
    [0.78, 0.29, rock], [0.63, 0.045, bilge], [0, 0.031, rgb(0x09131c)]], 18);
  for (let j = start; j < s.pos.length; j += 3) {
    s.pos[j] *= a;
    s.pos[j + 2] *= b;
    const x = s.nor[j] / a, y = s.nor[j + 1], z = s.nor[j + 2] / b;
    const l = Math.hypot(x, y, z) || 1;
    s.nor[j] = x / l; s.nor[j + 1] = y / l; s.nor[j + 2] = z / l;
  }
  for (let j = 0; j < 14; j++) {
    const t = j * Math.PI / 7;
    mound(s, round, 0.885 * a * Math.cos(t), 0.125, 0.85 * b * Math.sin(t),
      0.149, 0.24 + 0.145 * Math.sin(11 * t), pose === 195 && j % 2 ? moss : shale);
  }
}

function reefHollow(s, pose, round) {
  // Repeatable inner courses join at the tile boundary. Each course
  // keeps its own destruction key, including on very long runs.
  s.beam([0, 0.039, 0], [0.75, 0.039, 0.75], rgb(0x141518));
  const sx = pose % 8 - 1, sz = Math.floor((pose - 216) / 8) - 1;
  for (const axis of [0, 1]) {
    const d = axis ? sz : sx;
    if (!d) continue;
    for (let i = -2; i <= 2; i++) {
      const c = i * 0.284, r = d * (0.498 + 0.044 * Math.cos(i * 2.17));
      mound(s, round, axis ? c : r, 0.036, axis ? r : c, 0.18, 0.322 + 0.126 * Math.sin(i * 5 + pose), shale);
    }
  }
}

export const reefModel = { lostMast, driftLogs, driftRoots, reefPot, pearlDish, reefBars, reefGate: reefBars, reefEdge,
  reefColumn, reefPlinth: reefColumn, reefPool, reefRift: reefPool, reefHollow,
  coralSprig, coralFan, coralHead, plateCoral, coralGarden, reefRock, reefSteps,
  reefPile, reefTuft, conch, nautilus, driftBottle };
