import * as THREE from 'three';

const [iron, silver, soot, granite, shale, stone, moss, jade, glaze, dark, leaf, fern, straw, copper,
  oak, wood, grain, flame, amber] = [0x514d49, 0x97a3a4, 0x20201e, 0x7b7873, 0x454543, 0xadada5, 0x486443,
  0x669185, 0x92c2ad, 0x253822, 0x739045, 0x4c6f2d, 0xc1ae5d, 0x86532b, 0x51351f, 0x916542, 0xd59e65,
  0xffe598, 0xd4842f].map(c => new THREE.Color(c));
const side = [-1, 1];
const tau = 2 * Math.PI;
const yaw = a => new THREE.Matrix4().makeRotationY(a);
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

function sprout(s, y, k) {
  for (let i = 0; i < 8; i++) {
    const a = tau * i / 8, r = 0.173;
    const r1 = yaw(a).multiply(new THREE.Matrix4().makeRotationX(0.637));
    s.beam([r * Math.sin(a), y + 0.196, r * Math.cos(a)], [0.073, 0.29, 0.027],
      k === 9 && i % 2 ? straw : i % 3 ? leaf : fern, r1);
    for (let j = 0; j < 3; j++) {
      const d = 0.16 + 0.075 * j;
      s.beam([d * Math.sin(a), y + 0.155 + 0.109 * j, d * Math.cos(a)],
        [0.137 - 0.021 * j, 0.041, 0.066], i % 2 ? fern : leaf, r1);
    }
  }
  s.beam([0, y + 0.243, 0], [0.068, 0.221, 0.053], k === 9 ? straw : leaf);
}

function rubble(s, round, k) {
  const loose = k === 25, h = k === 17 ? 0.83 : k === 155 ? 0.544 : k === 9 ? 0.382 : 0.107;
  const c = k === 9 ? dark : k === 155 ? moss : granite;
  for (let i = 0; i < 7; i++) {
    const a = tau * i / 6, d = i ? 0.453 : 0, w = i ? 0.211 : 0.367;
    const rise = i ? h * (0.54 + 0.21 * Math.sin(i * 2.1)) : h;
    round(s, Math.sin(a) * d, 0, Math.cos(a) * d,
      [[0, 0, shale], [w * 0.78, 0, shale], [w, rise * 0.41, c],
        [w * (loose ? 0.78 : 0.465), rise * 0.952, c], [0, rise, loose ? stone : c]], 5 + i % 3);
  }
  if (k === 155 || k === 9) sprout(s, h - 0.024, k);
}

function split(s, round, k, wide, deep) {
  // Each bank of the fissure tapers away at a slightly different angle.
  const h = k === 144 ? 0.491 : 1.332;
  const count = deep > 1 ? 5 : 3, d = (deep - 0.078) / count;
  for (let i = 0; i < count; i++) {
    const z = (i * 2 + 1 - count) * d, bend = Math.sin(i * 1.69) * 0.078;
    for (const a of side) {
      const high = i === 1 && a === 1 ? h : h * (0.779 + 0.14 * Math.cos(i + a));
      const w = 0.299 - bend * a / 2;
      s.beam([a * 0.338 + bend / 2, high * 0.41, z], [w, high * 0.41, d], shale);
      s.beam([a * 0.338 + bend / 2, high * 0.84, z], [w * 0.973, high * 0.16, d * 0.978], granite);
    }
  }
}

function pillar(s, round, k) {
  const c = k === 103 ? granite : jade;
  s.beam([0, 0.071, 0], [0.591, 0.071, 0.591], k === 103 ? shale : moss);
  if (k === 83) {
    s.beam([0, 0.181, 0], [0.511, 0.058, 0.511], glaze);
    round(s, 0, 0, 0, [[0.41, 0.227, jade], [0.359, 0.247, glaze], [0, 0.247, jade]]);
    return;
  }
  const shoulder = k === 101 ? 1.099 : 0.401;
  round(s, 0, 0, 0, [[0.553, 0.139, c], [0.561, 0.245, k === 101 ? glaze : stone],
    [0.418, 0.314, c], [0.412, shoulder, c], [0, shoulder, c]], 10);
  for (let i = 0; i < 5; i++) {
    const a = tau * i / 5, h = (k === 101 ? 0.299 : 0.216) * (0.729 + 0.271 * Math.cos(a));
    s.beam([0.222 * Math.sin(a), shoulder + h / 2, 0.222 * Math.cos(a)], [0.127, h / 2, 0.138], c, yaw(a));
  }
}

function ore(s, round) {
  for (let i = 0; i < 9; i++) {
    const a = tau * i / 8, r = i ? 0.423 : 0, h = i ? 0.744 + 0.224 * Math.sin(2.11 * i) : 1.32;
    round(s, Math.sin(a) * r, 0, Math.cos(a) * r, [[0, 0, soot], [0.219, 0, shale],
      [0.281, h * 0.353, iron], [0.191, h * 0.778, i % 2 ? granite : silver],
      [0.09, h * 0.964, iron], [0, h, silver]], 6);
  }
}

function timber(s, round, k) {
  if (k === 107) {
    round(s, 0, 0.254, 0, [[0, -0.692, grain], [0.211, -0.692, grain], [0.254, -0.69, oak],
      [0.254, 0.677, wood], [0.213, 0.689, grain], [0, 0.689, grain]], 12, tilt(-Math.PI / 2));
    s.beam([-0.179, 0.273, 0.229], [0.101, 0.089, 0.143], oak, yaw(0.461));
    return;
  }
  for (const a of side) {
    s.beam([a * 0.49, 0.282, 0], [0.084, 0.282, 0.269], oak);
    s.beam([a * 0.49, 0.062, 0], [0.102, 0.062, 0.358], wood);
    s.beam([0, 0.603, a * 0.167], [0.705, 0.064, 0.159], k === 110 ? grain : wood);
  }
  s.beam([0, 0.281, 0], [0.608, 0.049, 0.061], wood);
}

function frame(s) {
  for (const a of side) {
    s.beam([a * 1.042, 1.191, 0], [0.184, 1.191, 0.173], wood);
    s.beam([a * 1.042, 0.197, 0], [0.226, 0.197, 0.202], oak);
    s.beam([a * 0.799, 2.001, 0], [0.094, 0.548, 0.114], oak, tilt(a * 0.721));
    s.beam([a * 1.042, 2.163, 0], [0.207, 0.083, 0.193], iron);
  }
  s.beam([0, 2.413, 0], [1.39, 0.2, 0.196], wood);
  s.beam([0, 2.416, 0.192], [1.291, 0.029, 0.025], grain);
}

function splinters(s, round, k) {
  const flip = k === 126 ? 1 : -1;
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    s.beam([flip * Math.sin(a) * 0.354, 0.026 + (i % 2) * 0.05, Math.cos(a) * 0.328],
      [0.249 - i * 0.018, 0.026, 0.045], i % 3 ? wood : grain, yaw(flip * a));
  }
}

function lamp(s, round) {
  round(s, 0, 0, 0, [[0, 0, soot], [0.371, 0, iron], [0.369, 0.071, copper],
    [0.255, 0.146, iron], [0.242, 0.197, amber], [0.164, 0.252, flame], [0, 0.323, flame]], 10);
  for (const a of side) s.beam([a * 0.153, 0.203, 0], [0.022, 0.059, 0.239], iron);
}

function plaque(s) {
  s.beam([0, 0.044, 0], [0.598, 0.044, 0.407], shale);
  s.beam([0, 0.096, 0], [0.545, 0.022, 0.358], stone);
  for (let i = 0; i < 4; i++)
    s.beam([0, 0.12, (i - 1.5) * 0.127], [0.334 - i % 2 * 0.087, 0.005, 0.019], shale);
}

export const cavernsModels = {
  cavernsVine: rubble, cavernsStone: rubble, cavernsSplit: split, cavernsPillar: pillar, cavernsIron: ore,
  cavernsLog: timber, cavernsBench: timber, cavernsFrame: frame, cavernsSplinters: splinters,
  cavernsLamp: lamp, cavernsPlaque: plaque,
};
