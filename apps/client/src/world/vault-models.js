import * as THREE from 'three';
import { memorialModels } from './memorial-models.js';

const rgb = c => new THREE.Color(c);
const brass = rgb(0xb38844), gold = rgb(0xe4c37a), dark = rgb(0x382621), wood = rgb(0x935533);
const slate = rgb(0x49464b), stone = rgb(0x888085), marble = rgb(0xbbb4a7), iron = rgb(0x37343a);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

function coffin(s, round, pose) {
  const start = s.pos.length;
  const wine = rgb(0x712634), rose = rgb(0xa44139);
  const edge = [[-0.36, -1.32], [-0.62, -0.76], [-0.39, 1.32], [0.39, 1.32], [0.62, -0.76], [0.36, -1.32]];
  const rings = [[0, 0.92, slate], [0.12, 1, stone], [0.16, 1, dark], [0.18, 0.89, wine],
    [0.52, 0.97, wine], [0.56, 0.97, brass], [0.59, 0.97, dark], [0.63, 1, rose], [0.7, 1, wine], [0.81, 0.83, rose]];
  let prev;
  for (const [h, scale, color] of rings) {
    const next = edge.map(([x, z]) => [x * scale, h, z * scale]);
    for (let i = 0; i < edge.length; i++) {
      const j = (i + 1) % edge.length;
      if (prev) {
        s.tri(prev[i], next[j], next[i], color);
        s.tri(prev[i], prev[j], next[j], color);
      } else s.tri([0, 0, 0], next[j], next[i], slate);
      if (h === 0.81) s.tri([0, h, 0], next[i], next[j], wine);
    }
    prev = next;
  }
  s.beam([0, 0.832, -0.24], [0.05, 0.023, 0.68], gold);
  s.beam([0, 0.833, -0.52], [0.286, 0.024, 0.05], gold);
  for (const d of [-1, 1]) for (const z of [-0.53, 0.59]) {
    const x = (0.58 - (z + 0.76) * 0.106) * d;
    s.beam([x, 0.39, z], [0.071, 0.061, 0.179], brass, turn(-0.11 * d));
  }
  const rotation = turn(({ 78: -Math.PI / 2, 87: Math.PI, 102: Math.PI / 2 })[pose] || 0);
  const p = new THREE.Vector3();
  for (let i = start; i < s.pos.length; i += 3)
    for (const list of [s.pos, s.nor]) p.fromArray(list, i).applyMatrix4(rotation).toArray(list, i);
}

function arch(s, round) {
  for (const x of [-1.5, 1.5]) {
    s.beam([x, 0.12, 0], [0.56, 0.12, 0.56], dark);
    round(s, x, 0, 0, [[0.54, 0.24, brass], [0.53, 0.37, gold], [0.36, 0.52, brass],
      [0.34, 2.08, brass], [0.48, 2.16, gold], [0.49, 2.28, brass]], 12);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      s.beam([x + Math.sin(a) * 0.34, 1.3, Math.cos(a) * 0.34], [0.034, 0.78, 0.028], gold, turn(a));
    }
    s.beam([x, 2.35, 0], [0.57, 0.1, 0.51], brass);
  }
  for (let i = -6; i <= 6; i++) {
    const a = i * Math.PI / 13;
    s.beam([1.53 * Math.sin(a), 2.44 + 1.53 * Math.cos(a), 0],
      [0.224, i ? 0.33 : 0.42, i ? 0.38 : 0.47], i % 2 ? brass : gold, tilt(-a));
  }
}

function pillar(s, round, pose) {
  const broken = pose === 99 || pose === 102;
  const h = broken ? 1.09 : 2.95;
  const tint = pose === 102 ? rgb(0xa48b67) : stone;
  s.beam([0, 0.1, 0], [0.571, 0.1, 0.571], slate);
  round(s, 0, 0, 0, [[0.56, 0.2, tint], [0.51, 0.33, marble], [0.417, 0.4, tint],
    [0.398, h - 0.27, tint], [0.503, h - 0.2, marble], [0.53, h - 0.08, slate], [0, h - 0.08, slate]], 10);
  if (!broken) s.beam([0, h - 0.056, 0], [0.566, 0.056, 0.566], stone);
  else for (let i = -1; i <= 1; i++) s.beam([i * 0.21, 0.94, 0], [0.12, 0.094, 0.287], stone, tilt(i * 0.45));
}

function guardian(s, round, pose) {
  const wing = pose === 186, idol = pose === 188, c = wing ? marble : idol ? brass : slate;
  const trim = wing ? stone : idol ? gold : stone;
  s.beam([0, 0.11, 0], [0.58, 0.11, 0.536], slate);
  round(s, 0, 0, 0, [[0.55, 0.22, trim], [0.42, 0.32, c], [0.381, 0.52, c], [0.45, 0.59, trim],
    [0.28, 1.21, c], [0.366, 1.72, c], [0.139, 1.9, trim], [0.226, 2, c], [0.24, 2.275, c],
    [0.161, 2.393, trim], [0, 2.412, trim]], 10);
  for (const d of [-1, 1]) {
    s.beam([0.082 * d, 2.14, 0.215], [0.043, 0.024, 0.023], dark, tilt(d * 0.25));
    s.beam([0.18 * d, 1.53, 0.312], [0.084, 0.26, 0.078], trim, tilt(-d * 0.81));
    if (idol) s.beam([0.25 * d, 2.097, 0], [0.081, 0.3, 0.25], gold, tilt(d * 0.145));
    else for (let j = 0; j < 4; j++)
      s.beam([d * (0.33 + j * 0.091), 1.718 + 0.089 * j, -0.23 - j * 0.048],
        [0.067, 0.562, 0.083], j % 2 ? c : trim, tilt(-d * 0.244));
  }
  if (idol) round(s, 0, 2.36, 0, [[0.32, 0, brass], [0.3, 0.18, gold], [0, 0.269, gold]], 8);
}

const pigments = [0xa57534, 0xacb1b4, 0x73301e, 0x64a7d8, 0x608942, 0x85acfa, 0xe3662c, 0xa95fcd];
function ore(s, round, pose, style) {
  const tiny = style === 'oreScatter', tall = pose >= 64, c = rgb(pigments[pose % 8]);
  let seed = pose + 17;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const tones = [c.clone().multiplyScalar(0.5), c, c.clone().lerp(marble, 0.22)];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = Math.sqrt(i / 7);
    const x = r * 0.47 * Math.cos(a), z = r * 0.47 * Math.sin(a);
    const h = (tiny ? 0.207 : tall ? 2.244 : 1.049) * (1 - r * 0.57), size = tiny ? 0.136 : 0.322;
    if (!tiny && (pose === 61 || pose === 63))
      round(s, x, 0, z, [[size * 0.7, 0, tones[0]], [size * 0.63, h * 0.7, c], [0, h, tones[2]]], 5, tilt(-x * 0.45));
    else s.rock([x, h * 0.42, z], [size, h * 0.61, size], random, tones, 8, tiny ? 1 : tall ? 3 : 2);
  }
}

function broken(s, round, pose, style) {
  const crate = style === 'splitCrate', pot = style === 'splitPot';
  const mid = pot ? rgb(0xa27c57) : wood;
  if (crate) {
    s.beam([0, 0.07, 0], [0.57, 0.07, 0.57], dark);
    for (const d of [-1, 1]) for (let j = -2; j <= 2; j++) {
      const h = 0.213 + 0.099 * Math.abs(j + d * 0.45);
      s.beam([0.2 * j, h, d * 0.536], [0.096, h, 0.048], wood);
      s.beam([d * 0.536, h, 0.2 * j], [0.048, h, 0.096], wood);
    }
    s.beam([0, 0.428, 0], [0.096, 0.045, 0.76], wood, turn(0.77));
    return;
  }
  round(s, 0, 0, 0, [[0, 0, dark], [0.39, 0, mid], [0.51, 0.3, mid], [0.52, 0.464, mid],
    [0.425, 0.465, dark], [0.406, 0.173, dark], [0, 0.15, dark]], 12);
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6, h = 0.066 + 0.067 * (j * 7 % 5);
    s.beam([0.459 * Math.sin(a), 0.428 + h / 2, 0.459 * Math.cos(a)], [0.119, h / 2 + 0.038, 0.048], mid, turn(a));
  }
  if (!pot) round(s, 0, 0, 0, [[0.53, 0.323, iron], [0.532, 0.409, slate], [0.494, 0.421, iron]], 12);
}

function tool(s, round, pose, style) {
  if (style === 'hempCoil') {
    for (let i = 0; i < 3; i++) {
      const y = i * 0.089;
      round(s, 0, y, 0, [[0.353, 0, wood], [0.478, 0, brass], [0.501, 0.065, brass],
        [0.451, 0.105, brass], [0.359, 0.1, wood], [0.353, 0, wood]], 13);
    }
  } else if (style === 'looseBoards') {
    for (let i = -1; i <= 1; i++) s.beam([0, 0.126 + i * 0.083, 0.14 * i], [0.6, 0.042, 0.161], wood, turn(i * 0.29));
  } else {
    const angle = turn(-0.68);
    s.beam([0.06, 0.093, 0.049], [0.69, 0.07, 0.07], wood, angle);
    if (style === 'minePick') {
      for (const d of [-1, 1]) s.beam([-0.318 - d * 0.164, 0.135, -0.257 + d * 0.204],
        [0.089, 0.101, 0.298], slate, turn(-0.68 - d * 0.25));
    } else {
      s.beam([-0.374, 0.067, -0.304], [0.245, 0.044, 0.208], slate, angle);
      s.beam([0.573, 0.127, 0.465], [0.051, 0.052, 0.166], dark, angle);
    }
  }
}

function ossuary(s, round, pose) {
  const stained = pose >= 24 && pose !== 30 && pose !== 31;
  const bone = stained ? rgb(0xaa7566) : rgb(0xdacbb3), shadow = stained ? rgb(0x652a2a) : rgb(0x796352);
  const start = s.pos.length;
  round(s, 0, 0, 0, [[0.682, 0, dark], [0.518, 0.346, shadow], [0.246, 0.54, dark], [0, 0.55, dark]], 9);
  for (const d of [-1, 1]) {
    const x = d * 0.182, y = d > 0 ? 0.42 : 0.184, z = d * 0.359;
    round(s, x, y, z, [[0.114, 0, shadow], [0.14, 0.102, bone], [0.232, 0.22, bone],
      [0.211, 0.36, bone], [0.121, 0.44, bone], [0, 0.463, bone]], 8);
    for (const sign of [-1, 1])
      s.beam([x + sign * 0.093, y + 0.232, z + d * 0.194], [0.058, 0.063, 0.022], dark, turn(d * sign * 0.4));
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, r = Math.sqrt((i + 1) / 9), h = 0.09 + 0.71 * (1 - r);
    const rot = turn(a + 0.3).multiply(tilt(0.29 * (i % 3 - 1)));
    const x = 0.58 * r * Math.sin(a), z = 0.58 * r * Math.cos(a);
    s.beam([x, h, z], [0.324, 0.048, 0.048], i % 3 ? bone : shadow, rot);
    for (const d of [-1, 1]) {
      const p = new THREE.Vector3(d * 0.3, 0, 0).applyMatrix4(rot);
      s.beam([x + p.x, h + p.y, z + p.z], [0.046, 0.081, 0.067], bone, rot);
    }
  }
  const rotation = turn((pose % 4) * Math.PI / 2), p = new THREE.Vector3();
  for (let i = start; i < s.pos.length; i += 3)
    for (const list of [s.pos, s.nor]) p.fromArray(list, i).applyMatrix4(rotation).toArray(list, i);
}

export const vaultModels = {
  inlaidColumn(s) {
    s.beam([0, 0.031, 0], [0.501, 0.031, 1.376], dark);
    for (const d of [-1, 1]) {
      s.beam([0, 0.071, d * 1.21], [0.48, 0.021, 0.113], brass);
      s.beam([d * 0.314, 0.066, 0], [0.045, 0.014, 1.038], brass);
    }
    s.beam([0, 0.067, 0], [0.164, 0.018, 0.164], gold, turn(Math.PI / 4));
  },
  ossuary,
  cryptCoffin: coffin, vaultArch: arch, vaultPillar: pillar, cryptGuardian: guardian,
  cryptBones: memorialModels.skullHeap, oreScatter: ore, oreVein: ore, splitCrate: broken,
  splitPot: broken, splitCask: broken, mineSpade: tool, minePick: tool, hempCoil: tool, looseBoards: tool,
};
