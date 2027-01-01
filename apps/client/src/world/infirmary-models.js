import * as THREE from 'three';

const [ebony, walnut, oak, brass, iron, steel, pewter, black, page, stain, leather, wine, slate, jade, amber] =
  [0x291b19, 0x563631, 0x87583c, 0xc79453, 0x413d40, 0x747476, 0xaaa7a2, 0x1f1b1c, 0xe4d4af,
    0x73171d, 0x402227, 0x952634, 0x536379, 0x71bf9c, 0xec8b32].map(c => new THREE.Color(c));
const sides = [-1, 1];
const forward = new THREE.Matrix4().makeRotationX(Math.PI / 2);
const lean = a => new THREE.Matrix4().makeRotationZ(a);

function restraintSeat(s, round, pose, wide, deep) {
  const x = Math.min(0.94, wide - 0.13), z = Math.min(0.85, deep - 0.14);
  const ornate = pose >= 192;
  for (const d of sides) {
    for (const e of sides) {
      const h = e < 0 ? 1.94 : 0.87;
      s.beam([d * x, h / 2, e * z], [0.075, h / 2, 0.074], ebony);
      s.beam([d * x, 0.09, e * z], [0.094, 0.066, 0.09], iron);
    }
    s.beam([d * x, 0.88, 0], [0.104, 0.061, z + 0.12], walnut);
    if (ornate) for (const e of sides) {
      s.beam([d * x, 0.903, e * z * 0.62], [0.115, 0.069, 0.061], iron);
      s.beam([d * x, 0.985, e * z * 0.62], [0.031, 0.018, 0.031], brass);
    }
  }
  s.beam([0, 0.535, 0], [x, 0.085, z + 0.075], walnut);
  for (let i = -3; i <= 3; i++) {
    const a = 2 * x * i / 7, h = 2.13 - 0.022 * i * i;
    s.beam([a, (h + 0.6) / 2, -z], [x / 7 - 0.009, (h - 0.6) / 2, 0.065], i % 2 ? walnut : leather);
    s.beam([a, h - 0.034, -z], [x / 7, 0.034, 0.079], oak);
    if (pose === 195 && i % 3) {
      const length = 0.09 + 0.04 * (i + 3);
      s.beam([a, 1.57 - length, 0.068 - z], [0.053, length, 0.005], stain);
    }
  }
  for (const y of [0.72, 1.17, 1.82]) {
    s.beam([0, y, 0.091 - z], [x, 0.052, 0.018], ornate ? iron : ebony);
    if (ornate) for (let i = -2; i <= 2; i++)
      s.beam([0.41 * i * x, y, 0.123 - z], [0.028, 0.026, 0.018], brass);
  }
  if (pose === 177) {
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2), v = new THREE.Vector3();
    for (const a of [s.pos, s.nor]) for (let i = 0; i < a.length; i += 3) v.fromArray(a, i).applyMatrix4(turn).toArray(a, i);
  }
}

function velvetSeat(s, round, pose, wide, deep) {
  const z = Math.min(0.77, deep - 0.14), cloth = pose === 178 ? wine : slate;
  for (const d of sides) {
    for (const e of sides)
      round(s, d * 0.84, 0, e * z, [[0.07, 0, ebony], [0.11, 0.14, oak], [0.079, 0.24, ebony]], 8);
    s.beam([d * 0.91, 0.62, 0], [0.153, 0.33, z], walnut);
    round(s, d * 0.91, 0.96, 0, [[0, -z, walnut], [0.16, -z, cloth], [0.16, z, cloth],
      [0.128, z + 0.045, walnut], [0, z + 0.045, walnut]], 10, forward);
  }
  s.beam([0, 0.29, 0], [1, 0.089, z + 0.068], ebony);
  s.beam([0, 0.49, 0], [0.81, 0.13, z + 0.082], cloth);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.29, back = 0.014 * i * i - z, h = 1.82 - 0.017 * i * i;
    s.beam([x, 0.5 * h + 0.21, back], [0.147, 0.5 * h - 0.21, 0.105], walnut);
    s.beam([x, 0.5 * h + 0.26, back + 0.113], [0.142, 0.5 * h - 0.34, 0.09], cloth);
    for (const y of [1, 1.39]) s.beam([x, y + (i % 2 ? 0.09 : 0), back + 0.204], [0.021, 0.022, 0.014], brass);
  }
}

function wardTable(s, round, pose, wide, deep) {
  const r = Math.min(deep + 0.07, 1.54);
  round(s, 0, 0, 0, [[r * 0.47, 0, ebony], [r * 0.47, 0.076, walnut], [0.16, 0.19, oak],
    [0.11, 0.34, walnut], [0.18, 0.46, walnut], [0.14, 0.62, oak], [r * 0.55, 0.74, ebony],
    [r, 0.79, walnut], [r, 0.85, oak], [r - 0.043, 0.89, oak], [0, 0.89, oak]], 20);
}

function wardCabinet(s, round, pose, wide, deep) {
  const x = wide - 0.042, z = Math.min(deep - 0.08, 0.83);
  const open = pose !== 51 && pose !== 66;
  s.beam([0, 1.09, -z + 0.04], [x, 1.03, 0.04], black);
  for (const d of sides) {
    s.beam([d * (x - 0.05), 1.09, 0], [0.05, 1.045, z], iron);
    s.beam([0, 1.09 + d * 1.025, 0], [x + 0.02, 0.065, z + 0.024], steel);
  }
  if (!open) {
    for (const d of sides) {
      s.beam([d * (x / 2 - 0.041), 1.09, z - 0.043], [x / 2 - 0.054, 0.96, 0.044], steel);
      s.beam([d * 0.082, 1.05, z + 0.029], [0.018, 0.123, 0.032], pewter);
      for (let i = 0; i < 3; i++) s.beam([d * x / 2, 1.7 + i * 0.063, z], [0.14, 0.014, 0.01], iron);
    }
    return;
  }
  for (let i = 0; i < 4; i++) {
    const y = 0.13 + i * 0.485;
    if (i) s.beam([0, y - 0.032, 0], [x - 0.088, 0.032, z], steel);
    if ((i + pose) % 3 === 0) continue;
    const a = (i % 2 ? -1 : 1) * x * 0.42;
    round(s, a, y, 0.08, [[0.086, 0, iron], [0.086, 0.2, jade], [0.048, 0.24, jade], [0.048, 0.3, brass], [0, 0.3, brass]], 8);
    for (let j = 0; j <= i; j++) s.beam([-a, y + 0.028 + j * 0.056, 0.1], [0.18, 0.028, 0.19], j % 2 ? page : leather);
  }
}

function steelBench(s, round, pose) {
  const k = pose % 8;
  s.beam([0, 0.825, 0], [0.75, 0.075, 0.688], steel);
  for (const d of sides) {
    for (const e of sides) {
      s.beam([d * 0.6, 0.38, e * 0.535], [0.052, 0.38, 0.055], iron);
      s.beam([d * 0.6, 0.045, e * 0.535], [0.075, 0.045, 0.076], steel);
    }
    s.beam([0, 0.916, 0.66 * d], [0.75, 0.024, 0.029], pewter);
    s.beam([d * 0.6, 0.24, 0], [0.037, 0.04, 0.524], steel);
  }
  if (k < 2) for (let i = -3; i <= 3; i++) s.beam([0.102 * i, 0.902, 0], [0.031, 0.003, 0.27], iron);
  if (k > 1) for (let i = 0; i < 8; i++)
    s.beam([0.43 * Math.sin(i * 7 + pose), 0.902, 0.35 * Math.cos(i * 5)], [0.085 + 0.013 * i, 0.003, 0.034 + 0.012 * i], stain);
}

function wardStove(s, round, pose) {
  for (const d of sides) for (const e of sides) s.beam([d * 0.48, 0.11, e * 0.39], [0.075, 0.11, 0.092], iron);
  s.beam([0, 0.62, 0], [0.58, 0.46, 0.49], steel);
  s.beam([0, 1.08, 0], [0.62, 0.05, 0.53], iron);
  round(s, 0, 1.13, -0.24, [[0.18, 0, iron], [0.14, 0.06, steel], [0.14, 0.26, iron], [0, 0.26, black]]);
  s.beam([0, 0.57, 0.51], [0.4, 0.302, 0.038], iron);
  s.beam([0, 0.55, 0.56], [0.32, 0.22, 0.016], pose % 2 ? amber : black);
  if (pose < 138) for (let i = -2; i <= 2; i++) s.beam([0.114 * i, 0.55, 0.58], [0.022, 0.23, 0.027], steel);
}

function wardClock(s, round, pose) {
  s.beam([0, 1.09, -0.04], [0.445, 1.09, 0.27], ebony);
  s.beam([0, 1.8, 0], [0.53, 0.46, 0.325], walnut);
  for (const d of sides) {
    s.beam([d * 0.35, 0.76, 0.257], [0.041, 0.61, 0.061], oak);
    s.beam([0, 1.16 + d * 1.09, 0], [0.575, 0.07, 0.37], walnut);
  }
  s.beam([0, 0.95, 0.26], [0.016, 0.435, 0.018], brass);
  round(s, 0, 0.49, 0.27, [[0.16, 0, brass], [0.16, 0.043, brass], [0, 0.065, brass]], 12, forward);
  round(s, 0, 1.79, 0.32, [[0.412, 0, brass], [0.38, 0.059, brass], [0.35, 0.066, page], [0, 0.066, page]], 20, forward);
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    s.beam([0.302 * Math.sin(a), 1.79 + 0.302 * Math.cos(a), 0.39], [0.012, 0.038, 0.008], ebony, lean(-a));
  }
  s.beam([0, 1.91, 0.398], [0.013, 0.15, 0.011], black);
  s.beam([-0.084, 1.837, 0.411], [0.018, 0.112, 0.011], iron, lean(1.06));
}

function wardLamp(s, round) {
  round(s, 0, 0, 0, [[0.21, 0, iron], [0.19, 0.064, brass], [0.034, 0.09, iron], [0.034, 0.43, brass],
    [0.31, 0.43, brass], [0.31, 0.476, page], [0.155, 0.748, page], [0.155, 0.77, brass], [0, 0.77, brass]]);
}

function instrumentPan(s, round) {
  round(s, 0, 0, 0, [[0.29, 0, iron], [0.413, 0.14, steel], [0.402, 0.19, pewter],
    [0.38, 0.19, pewter], [0.31, 0.061, steel], [0, 0.061, stain]]);
}

function specimenTank(s, round) {
  round(s, 0, 0, 0, [[0.55, 0, iron], [0.55, 0.21, steel], [0.443, 0.32, iron],
    [0.405, 0.34, jade], [0.405, 1.78, jade], [0.475, 1.8, iron], [0.52, 1.99, steel],
    [0.49, 2.04, pewter], [0, 2.04, iron]]);
  for (const d of sides) s.beam([0.417 * d, 1.06, 0], [0.023, 0.745, 0.042], brass);
}

function wardStool(s, round, pose) {
  for (const d of sides) for (const e of sides)
    s.beam([0.251 * d, 0.21, 0.227 * e], [0.045, 0.21, 0.041], ebony);
  s.beam([0, 0.42, 0], [0.332, 0.038, 0.314], walnut);
  s.beam([0, 0.486, 0], [0.314, 0.034, 0.296], pose === 104 ? oak : slate);
}

function rockingHorse(s) {
  for (const d of sides) {
    s.beam([0, 0.048, d * 0.189], [0.33, 0.048, 0.042], walnut);
    for (const e of sides) {
      s.beam([e * 0.454, 0.092, d * 0.189], [0.154, 0.043, 0.042], walnut, lean(e * 0.278));
      s.beam([0.253 * e, 0.246, 0.166 * d], [0.049, 0.183, 0.061], oak, lean(e * 0.21));
    }
  }
  s.beam([0, 0.465, 0], [0.38, 0.126, 0.208], walnut);
  s.beam([0, 0.573, 0], [0.19, 0.041, 0.218], leather);
  s.beam([-0.318, 0.636, 0], [0.096, 0.178, 0.096], oak, lean(0.28));
  s.beam([-0.458, 0.749, 0], [0.164, 0.079, 0.099], walnut, lean(0.32));
  for (const d of sides) s.beam([-0.412, 0.781, d * 0.101], [0.021, 0.021, 0.016], brass);
}

function wardVial(s, round, pose) {
  for (const x of pose === 214 ? [-0.155, 0.155] : [0]) {
    const h = pose === 214 ? 0.42 : pose === 213 ? 0.36 : 0.32;
    round(s, x, 0, x / 2, [[0.088, 0, iron], [0.104, 0.033, stain], [0.104, h * 0.57, stain],
      [0.09, h * 0.68, pewter], [0.048, h * 0.75, pewter], [0.048, h, walnut], [0, h, walnut]], 9);
  }
}

function brokenCup(s, round, pose) {
  for (let i = 0; i < 5; i++)
    s.beam([0.21 * Math.cos(i * 4), 0.031, 0.227 * Math.sin(i * 4)], [0.082, 0.03, 0.051], pewter, lean(i * 0.041));
  if (pose === 210) round(s, 0, 0, 0, [[0.088, 0, iron], [0.132, 0.183, pewter], [0.113, 0.183, page], [0, 0.03, steel]], 8);
}

function organHeap(s, round, pose) {
  for (let i = 0; i < 5; i++) {
    const t = pose + i * 2.51, r = 0.178 + 0.033 * (i % 3);
    round(s, 0.251 * Math.cos(t), 0, 0.194 * Math.sin(t), [[r * 0.6, 0, leather],
      [r, 0.13, stain], [r * 0.75, 0.2 + i * 0.04, i % 2 ? wine : leather], [0, 0.23 + i * 0.05, stain]], 7);
  }
}

function floorSpikes(s, round) {
  for (const d of sides) s.beam([0, 0.022, 0.391 * d], [0.74, 0.022, 0.063], iron);
  for (let i = -3; i <= 3; i++) {
    s.beam([0.213 * i, 0.059, 0], [0.028, 0.022, 0.72], steel);
    for (const d of sides)
      round(s, 0.213 * i, 0.078, 0.391 * d, [[0.048, 0, iron], [0, 0.082, pewter]], 5);
  }
}

function ring(s, x, z, r, y, color) {
  for (let i = 0; i < 8; i++) {
    const t = i * Math.PI / 4;
    s.beam([x + r * Math.sin(t), y, z + r * Math.cos(t)], [r * 0.43, 0.015, 0.015], color, new THREE.Matrix4().makeRotationY(t));
  }
}

function looseChain(s) {
  for (let i = -3; i <= 3; i++) ring(s, i * 0.144, Math.sin(i) * 0.14, 0.109, i % 2 ? 0.045 : 0.015, i % 2 ? steel : iron);
}

function shears(s, round) {
  for (const d of sides) {
    ring(s, d * 0.152, 0.339, 0.116, 0.017, brass);
    s.beam([-d * 0.041, d > 0 ? 0.047 : 0.018, -0.09], [0.04, 0.014, 0.379], steel, new THREE.Matrix4().makeRotationY(0.43 * d));
  }
  round(s, 0, 0.058, 0, [[0.048, 0, brass], [0.048, 0.022, brass], [0, 0.022, brass]], 8);
}

export const infirmaryModels = {
  wardStool, rockingHorse, wardVial, brokenCup, organHeap, floorSpikes, looseChain, shears,
  restraintSeat, velvetSeat, wardTable, wardCabinet, steelBench, wardStove, wardClock, wardLamp, instrumentPan, specimenTank,
};
