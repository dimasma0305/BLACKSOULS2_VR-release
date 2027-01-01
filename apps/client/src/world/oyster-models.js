import { Color, Matrix4 } from 'three';

const shale = new Color(0x56575d), stone = new Color(0x8b8d93), marble = new Color(0xc5c4bc);
const iron = new Color(0x323c48), silver = new Color(0x9eafb9), gilt = new Color(0xdba345);
const cream = new Color(0xffedda), sea = new Color(0x4a8cae);
const turn = a => new Matrix4().makeRotationZ(a);

function bead(s, round, x, y, z, r, h, tint, sides = 9) {
  const shine = tint.clone().lerp(cream, 0.24);
  round(s, x, y, z, [[0, 0, tint], [r * 0.76, h * 0.13, tint], [r, h * 0.51, tint],
    [r * 0.72, h * 0.88, shine], [0, h, shine]], sides);
}

// In the flooded hall the lower statue is still complete. The lone
// top on the map boundary uses the same carving on a low stone base.
function carving(s, round, pose, bust) {
  const d = pose % 2 ? -1 : 1, carved = pose < 100 ? stone : marble;
  const shoulder = bust ? 0.712 : 1.968;
  round(s, 0, 0, 0, [[0, 0, shale], [bust ? 0.4 : 0.65, 0, stone],
    [bust ? 0.4 : 0.65, 0.114, marble], [0.342, 0.186, shale],
    [0.265, 0.278, stone], [0, 0.28, carved]], 12);
  if (!bust) {
    round(s, 0, 0.16, 0, [[0, 0, shale], [0.44, 0, stone], [0.51, 0.113, carved],
      [0.35, 0.36, stone], [0.228, 0.785, carved], [0.294, 1.137, marble], [0, 1.271, stone]], 9);
    for (let i = 0; i < 7; i++) {
      const a = 2 * Math.PI * i / 7;
      const rotation = new Matrix4().makeRotationY(a).multiply(new Matrix4().makeRotationX(-0.254));
      s.beam([0.345 * Math.sin(a), 0.7, 0.345 * Math.cos(a)], [0.058, 0.427, 0.042], carved, rotation);
    }
  }
  round(s, 0, shoulder - 0.557, 0, [[0, 0, stone], [0.224, 0, stone], [0.162, 0.249, carved],
    [0.275, 0.462, marble], [0.092, 0.558, stone], [0.115, 0.685, carved], [0, 0.693, stone]], 9);
  bead(s, round, 0, shoulder + 0.027, 0, 0.185, 0.424, carved);
  for (let i = -1; i <= 1; i++)
    s.beam([0.078 * i, shoulder + 0.468, -0.039], [0.029, i ? 0.113 : 0.154, 0.046], marble, turn(-i * 0.29));
  for (const side of [-1, 1]) {
    s.beam([side * 0.317, shoulder - 0.228, 0], [0.064, 0.201, 0.081], carved, turn(side * 0.63));
    s.beam([side * 0.069, shoulder + 0.248, 0.158], [0.028, 0.015, 0.02], shale);
    if (bust) continue;
    s.beam([side * 0.469, shoulder - 0.208, 0.038], [0.069, 0.179, 0.064], marble, turn(-side * 0.53));
  }
  if (!bust) {
    s.beam([d * 0.553, 1.42, 0.068], [0.038, 0.749, 0.036], stone);
    s.beam([d * 0.553, 2.136, 0.067], [0.114, 0.035, 0.061], carved);
    const gem = pose < 100 ? stone : pose < 110 ? sea : new Color(0x82858d);
    round(s, d * 0.553, 2.163, 0.067, [[0, 0, stone], [0.079, 0, gem],
      [0.123, 0.146, gem], [0, 0.33, marble]], 6);
  }
}

function oysterStatue(s, round, pose) { carving(s, round, pose, false); }
function oysterBust(s, round, pose) { carving(s, round, pose, true); }

function oysterCrystal(s, round, pose) {
  const tint = new Color(pose === 177 ? 0xc94b67 : pose === 179 ? 0x65a650 : 0x459ed2);
  const edge = tint.clone().lerp(cream, 0.44);
  round(s, 0, 0, 0, [[0, 0, shale], [0.416, 0, iron], [0.398, 0.112, silver],
    [0.214, 0.18, iron], [0.116, 0.354, silver], [0.095, 0.841, iron], [0.221, 0.974, silver],
    [0.324, 1.13, iron], [0.32, 1.17, silver], [0, 1.17, iron]], 10);
  round(s, 0, 1.13, 0, [[0, 0, iron], [0.165, 0, tint], [0.277, 0.269, tint],
    [0.19, 0.487, edge], [0, 0.73, edge]], 7);
  for (const d of [-1, 1])
    s.beam([d * 0.286, 1.281, 0], [0.031, 0.193, 0.054], silver, turn(d * 0.039));
}

function oysterPillar(s, round, pose) {
  const square = pose === 53, tint = pose === 57 ? new Color(0x7e9060) : stone;
  const h = pose === 57 ? 0.49 : 1.93;
  round(s, 0, 0, 0, [[0, 0, shale], [0.656, 0, shale], [0.656, 0.139, tint],
    [0.523, 0.198, marble], [0.536, 0.26, stone], [0.477, 0.322, tint], [0, 0.324, tint]], square ? 4 : 12);
  // Stagger the broken edge but keep the fracture surface closed.
  const start = s.pos.length;
  round(s, 0, 0, 0, [[0, 0.223, stone], [0.468, 0.223, tint], [0.423, h - 0.047, stone],
    [0.395, h, marble], [0, h - 0.067, tint]], square ? 4 : 11);
  for (let i = start; i < s.pos.length; i += 3) {
    const r = Math.hypot(s.pos[i], s.pos[i + 2]);
    if (r < 0.3 || s.pos[i + 1] < h - 0.06) continue;
    const a = Math.atan2(s.pos[i], s.pos[i + 2]);
    s.pos[i + 1] -= (pose === 57 ? 0.062 : 0.251) * (1 - Math.cos(a * 3));
  }
}

function oysterConch(s, round, pose) {
  const shell = new Color(pose === 136 ? 0xb86452 : 0x4a9fb2);
  const lip = shell.clone().lerp(cream, 0.51);
  round(s, 0, 0, 0, [[0, 0, shale], [0.425, 0, stone], [0.409, 0.09, marble],
    [0.218, 0.21, shell], [0.284, 1.142, shell], [0, 1.222, lip]], 10);
  for (let j = 0; j < 10; j++) {
    const a = 2.23 * j, r = 0.135 + j * 0.016;
    bead(s, round, r * 0.53 * Math.sin(a), 0.131 + j * 0.112, r * 0.53 * Math.cos(a), r + 0.066, 0.32, j % 2 ? lip : shell);
  }
  round(s, 0, 1.312, 0, [[0, 0, cream], [0.22, 0, lip], [0.452, 0.292, lip],
    [0.401, 0.333, cream], [0.118, 0.184, shell], [0, 0.173, shell]], 11);
  bead(s, round, 0, 1.447, 0, 0.295, 0.623, new Color(pose === 136 ? 0xf5ae5a : 0x86def0));
}

// Open, already looted chests. Only the original map events can grant items.
function oysterCase(s, round, pose) {
  const box = (...args) => s.beam(...args);
  box([0, 0.066, 0], [0.634, 0.066, 0.419], iron);
  for (const d of [-1, 1]) {
    box([0, 0.222, d * 0.37], [0.631, 0.179, 0.05], stone);
    box([0, 0.386, d * 0.37], [0.637, 0.043, 0.066], silver);
    box([d * 0.591, 0.223, 0], [0.049, 0.183, 0.318], silver);
    for (const x of [-0.456, 0.456]) box([x, 0.222, d * 0.43], [0.037, 0.199, 0.027], iron);
  }
  box([0, 0.619, -0.384], [0.629, 0.237, 0.051], silver);
  box([0, 0.612, -0.331], [0.556, 0.168, 0.025], iron);
  box([0, 0.343, 0.445], [0.094, 0.078, 0.038], gilt);
  if (pose !== 133) for (let j = -2; j <= 2; j++) {
    const tint = pose === 134 && j % 2 ? sea : gilt;
    bead(s, round, j * 0.187, 0.116, 0.043, 0.142, 0.342 + 0.05 * Math.cos(j * 3), tint, 6);
  }
}

function oysterPearl(s, round, pose) {
  const tint = pose === 164 ? cream : sea;
  round(s, 0, 0, 0, [[0, 0, shale], [0.398, 0, stone], [0.42, 0.116, marble],
    [0.317, 0.177, tint], [0, 0.143, shale]], 10);
  bead(s, round, 0, 0.125, 0, 0.245, 0.477, tint);
}

function oysterBoard(s) {
  const rotation = new Matrix4().makeRotationY(-0.556);
  s.beam([0, 0.049, 0], [0.661, 0.049, 0.192], new Color(0x9c643c), rotation);
  s.beam([0, 0.095, 0], [0.647, 0.01, 0.023], new Color(0xe0b56e), rotation);
}

function oysterChain(s, round) {
  for (let j = 0; j < 10; j++) {
    const a = 2 * Math.PI * j / 10;
    bead(s, round, 0.317 * Math.sin(a), 0, 0.236 * Math.cos(a), 0.101, 0.111, gilt, 6);
  }
  bead(s, round, 0, 0.026, 0.312, 0.141, 0.159, sea, 8);
}

export const oysterModels = { oysterConch, oysterBoard, oysterChain, oysterCase, oysterPearl, oysterStatue,
  oysterBust, oysterCrystal, oysterPillar };
