import * as THREE from 'three';

const [oak, bark, beam, iron, trim, ochre, clay] =
  [0x734621, 0x452615, 0x9e6931, 0x46403d, 0x999081, 0x934e23, 0x733716].map(n => new THREE.Color(n));
const spin = angle => new THREE.Matrix4().makeRotationZ(angle);
const tilt = angle => new THREE.Matrix4().makeRotationX(angle);

function gate(s, wide, arch = false) {
  for (const side of [-1, 1]) {
    const z = 1.215 * side;
    for (const end of [-1, 1]) {
      const x = (wide - 0.1275) * end;
      s.beam([x, 1.239, z], [0.089, 1.239, 0.102], bark);
      s.beam([x, 0.108, z], [0.132, 0.108, 0.139], trim);
      for (const h of [0.257, 2.06, 2.39]) s.beam([x, h, z], [0.102, 0.045, 0.122], iron);
      s.beam([x - end * 0.229, 2.266, z], [0.365, 0.066, 0.078], oak, spin(-end * 0.79));
    }
    s.beam([0, 2.51, z], [wide, 0.127, 0.117], beam);
    if (arch) for (let j = 0; j < 11; j++) {
      const a = (j + 0.5) * Math.PI / 11;
      s.beam([1.28 * Math.cos(a), 1.906 + 0.709 * Math.sin(a), z],
        [0.128, 0.19, 0.149], j === 5 ? trim : oak, spin(a));
    }
    for (let j = 0; j < 6; j++) {
      const b = j * 0.252 + 0.12;
      s.beam([0, 3.58 - 0.55 * b, side * b], [wide, 0.096, 0.177], j % 2 ? clay : ochre, tilt(side * 0.416));
    }
    s.beam([0, 2.665, 1.411 * side], [wide, 0.107, 0.085], bark);
    const x = side * (wide - 0.105);
    s.beam([x, 2.606, 0], [0.098, 0.09, 1.52], oak);
    for (const d of [-1, 1]) s.beam([x, 2.982, 0.718 * d], [0.081, 0.079, 0.84], beam, tilt(0.49 * d));
  }
  s.beam([0, 3.63, 0], [wide, 0.091, 0.132], beam);
}

function districtBrace(s) {
  for (const side of [-1, 1]) {
    const z = side * 1.339;
    s.beam([0, 1.024, z], [0.607, 1.024, 0.066], bark);
    for (const x of [-0.575, 0.575]) {
      const h = 1.195 - x * 0.212;
      s.beam([x, h, z], [0.092, h, 0.129], beam);
      s.beam([x, 0.114, z], [0.109, 0.061, 0.139], iron);
    }
    s.beam([0, 1.077, z + side * 0.085], [1.034, 0.062, 0.057], oak, spin(-1.024));
    for (let j = 0; j < 9; j++) s.beam([side * 0.577, 0.116 + j * 0.226, 0], [0.07, 0.111, 1.344], j % 3 ? oak : bark);
  }
  for (let j = 0; j < 5; j++) {
    const x = (j - 2) * 0.29;
    s.beam([x, 2.463 - x * 0.435, 0], [0.178, 0.092, 1.49], j % 2 ? ochre : clay, spin(-0.32));
  }
}

export const districtModels = { districtGate: (s, wide) => gate(s, wide, true), districtEaves: gate, districtBrace };
