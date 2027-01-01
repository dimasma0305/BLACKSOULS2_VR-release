import * as THREE from 'three';
import { sculpt } from './winter-models.js';

const c = n => new THREE.Color(n);
const oak = c(0x845027), walnut = c(0x462918), honey = c(0xce924b), gold = c(0xe9bf65);
const cream = c(0xffefd9), steel = c(0x88939d), silver = c(0xcbd1d6), slate = c(0x52505c);
const wine = c(0x790f2a), red = c(0xd33846), rose = c(0xd487a9), green = c(0x37662c), lime = c(0x8aab39);
const blue = c(0x487eaf), glass = c(0xb3dae0), ink = c(0x342736);
const turn = a => new THREE.Matrix4().makeRotationY(a);
const sides = [-1, 1];

// Small goods drawn on an existing counter start at its top. In the
// storeroom each free-standing display and its stool break as one.
function display(s, pose) {
  if (pose < 256) return 0;
  s.beam([0, 0.56, 0], [0.64, 0.06, 0.61], oak);
  s.beam([0, 0.48, 0], [0.58, 0.035, 0.55], honey);
  for (const a of sides) for (const b of sides)
    s.beam([a * 0.473, 0.24, b * 0.442], [0.069, 0.24, 0.069], walnut);
  return 0.62;
}

function plate(s, round, y) {
  round(s, 0, y, 0, [[0, 0, silver], [0.32, 0, steel], [0.52, 0.086, cream], [0.524, 0.11, gold],
    [0.49, 0.117, cream], [0.375, 0.051, silver], [0, 0.051, cream]], 16);
}

function supperPlate(s, round, pose) {
  const k = pose & 255, y = display(s, pose);
  const { oval } = sculpt(s, round);
  plate(s, round, y);
  if (k >= 51) {
    for (let i = 1; i <= (k === 51 ? 3 : 1); i++) plate(s, round, y + 0.052 * i);
  } else if (k === 39) {
    oval(0.045, y + 0.144, 0, 0.321, 0.103, 0.145, steel, silver);
    s.beam([-0.28, y + 0.14, 0], [0.091, 0.037, 0.113], slate, turn(0.77));
    oval(0.24, y + 0.228, 0.061, 0.028, 0.014, 0.026, ink, ink);
  } else {
    const meal = [lime, oak, honey, green, gold, red, honey, steel][k % 8];
    oval(0, y + 0.123, 0, 0.36, 0.088, 0.33, meal, oak);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, r = Math.sqrt(i) * 0.113;
      oval(r * Math.sin(a), y + 0.213 - r * 0.17, r * Math.cos(a), 0.081, 0.057, 0.065,
        [green, red, meal, gold][(i + k) % 4], meal);
    }
  }
}

function berryCake(s, round, pose) {
  const y = display(s, pose);
  plate(s, round, y);
  round(s, 0, y, 0, [[0.394, 0.05, honey], [0.404, 0.18, cream], [0.412, 0.23, red],
    [0.41, 0.34, cream], [0.422, 0.39, rose], [0.38, 0.423, cream], [0, 0.423, cream]], 16);
  for (let i = 0; i < 8; i++) round(s, Math.sin(i * Math.PI / 4) * 0.29, y + 0.421,
    Math.cos(i * Math.PI / 4) * 0.29, [[0.061, 0, wine], [0.078, 0.062, red], [0, 0.16, red]], 7);
}

function cellarService(s, round, k) {
  const vial = k >= 101, beer = k >= 16 && k <= 23, bottle = k >= 25 || k === 8 || k === 9 || k === 16 || k === 17;
  const count = vial ? k - 100 : k >= 25 ? (k - 24) % 4 : k % 2 ? 2 : 1;
  for (let j = 0; j < count; j++) {
    const x = (j - (count - 1) / 2) * 0.327, z = j % 2 * 0.13;
    const body = vial ? blue : beer || k >= 29 ? oak : wine;
    if (bottle) {
      const h = vial ? 0.61 : 1;
      round(s, x, 0, z, [[0, 0, ink], [0.122, 0, ink], [0.125, 0.129 * h, body],
        [0.128, 0.14 * h, cream], [0.128, 0.26 * h, cream], [0.125, 0.263 * h, body],
        [0.121, 0.33 * h, body], [0.049, 0.407 * h, body], [0.049, 0.53 * h, body],
        [0.061, 0.535 * h, gold], [0.061, 0.58 * h, honey], [0, 0.58 * h, oak]], 10);
    } else if (beer) {
      round(s, x, 0, z, [[0, 0, oak], [0.13, 0, oak], [0.141, 0.264, honey],
        [0.143, 0.312, cream], [0, 0.321, cream]], 10);
      for (const y of [0.079, 0.231]) s.beam([x, y, z + 0.164], [0.031, 0.024, 0.065], silver);
      s.beam([x, 0.15, z + 0.212], [0.031, 0.09, 0.022], silver);
    } else round(s, x, 0, z, [[0.116, 0, silver], [0.116, 0.024, glass], [0.025, 0.045, glass],
      [0.024, 0.188, glass], [0.125, 0.253, glass], [0.133, 0.388, silver],
      [0.116, 0.386, cream], [0.108, 0.339, glass], [0, 0.339, wine]], 10);
  }
}

function teaPot(s, round) {
  const { oval, limb } = sculpt(s, round);
  oval(0, 0.19, 0, 0.24, 0.19, 0.218, cream, silver);
  limb([0.17, 0.157, 0], [0.388, 0.343, 0], 0.08, 0.042, cream, silver);
  for (const sign of sides) limb([-0.17, 0.206 + sign * 0.11, 0], [-0.34, 0.206, 0], 0.033, 0.035, cream, silver);
  round(s, 0, 0.328, 0, [[0.196, 0, gold], [0.155, 0.058, cream], [0.04, 0.079, cream],
    [0.046, 0.118, gold], [0, 0.126, gold]]);
  round(s, -0.291, 0, 0.368, [[0.084, 0, silver], [0.126, 0.158, cream], [0.119, 0.161, gold],
    [0.108, 0.128, silver], [0, 0.128, oak]]);
}

function produceBasket(s, round, k) {
  round(s, 0, 0, 0, [[0, 0, walnut], [0.381, 0, oak], [0.492, 0.381, honey],
    [0.521, 0.398, walnut], [0.521, 0.465, honey], [0.432, 0.466, honey], [0, 0.28, oak]]);
  for (let j = 0; j < 12; j++) {
    const a = j * Math.PI / 6;
    s.beam([Math.sin(a) * 0.392, 0.196, Math.cos(a) * 0.392], [0.023, 0.2, 0.028], honey,
      turn(a).multiply(new THREE.Matrix4().makeRotationX(0.27)));
  }
  if (k === 104) return;
  const { oval } = sculpt(s, round);
  for (let i = 0; i < 8; i++) oval(0.295 * Math.sin(i * 2.4), i === 7 ? 0.546 : 0.431,
    0.295 * Math.cos(i * 2.4), 0.134, 0.127, 0.136, k === 105 ? cream : k === 106 ? red : honey,
    k === 106 ? wine : oak);
}

function shopSupplies(s, round, k) {
  if (k === 82 || k === 83) {
    for (let i = 0; i < 3; i++) {
      const x = i === 2 ? 0 : (i ? 0.131 : -0.131), y = i === 2 ? 0.339 : 0.127;
      round(s, x, y, 0, [[0, -0.36, oak], [0.126, -0.36, cream], [0.126, -0.052, cream],
        [0.13, -0.051, wine], [0.13, 0.051, wine], [0.126, 0.052, honey],
        [0.126, 0.35, cream], [0.069, 0.351, honey], [0, 0.35, walnut]], 9, new THREE.Matrix4().makeRotationX(Math.PI / 2));
    }
  } else if (k === 86) {
    const { oval } = sculpt(s, round);
    for (let j = 0; j < 6; j++) oval(0.27 * Math.sin(j), 0.195, 0.204 * Math.cos(j), 0.203, 0.195, 0.183, lime, green);
  } else {
    s.beam([0, 0.042, 0], [0.49, 0.042, 0.34], walnut);
    for (const side of sides) {
      s.beam([side * 0.46, 0.175, 0], [0.03, 0.17, 0.34], oak);
      s.beam([0, 0.175, side * 0.31], [0.437, 0.17, 0.03], honey);
    }
    if (k !== 95) for (let j = -1; j <= 1; j++)
      s.beam([j * 0.267, 0.243, 0], [0.128, 0.167, 0.228], k === 93 ? [rose, cream, blue][j + 1] : gold, turn(0.12 * j));
  }
}

function dressForm(s, round, k) {
  const cloth = ({ 156: rose, 158: red, 159: cream, 160: steel, 166: honey })[k];
  const trim = k === 159 ? silver : k === 160 ? slate : k === 166 ? walnut : wine;
  round(s, 0, 0, 0, [[0.365, 0, walnut], [0.35, 0.076, oak], [0.059, 0.123, honey],
    [0.051, 1.064, oak], [0.119, 1.107, honey], [0, 1.16, walnut]]);
  if (k === 156) {
    s.lathe([[0.467, 0.85, trim], [0.469, 0.917, cloth], [0.277, 0.96, cloth],
      [0.273, 1.062, trim], [0.24, 1.21, cloth], [0, 1.267, cloth]]);
    return;
  }
  const gown = k === 158 || k === 159;
  s.lathe([[0.489, gown ? 0.18 : 0.629, trim], [0.506, gown ? 0.27 : 0.717, cloth],
    [0.252, 1.028, cloth], [0.26, 1.041, trim], [0.26, 1.135, gold], [0.244, 1.14, cloth],
    [0.32, 1.398, cloth], [0.299, 1.534, cloth], [0.161, 1.581, trim], [0.14, 1.71, oak], [0, 1.763, honey]],
  { sides: 20, lobes: a => 1 + 0.071 * Math.sin(10 * a) });
  const { limb } = sculpt(s, round);
  for (const side of sides) {
    limb([side * 0.251, 1.432, 0], [side * 0.48, 0.966, 0.077], 0.164, 0.103, cloth, trim);
    limb([side * 0.186, 1.576, 0.177], [0, 1.32, 0.322], 0.056, 0.023, gold, trim);
  }
}

function parlorTree(s, round, k) {
  const leaf = k === 170 ? honey : k === 200 ? green : lime;
  s.lathe([[0.26, 0, walnut], [0.352, 0.391, oak], [0.381, 0.394, honey],
    [0.38, 0.499, oak], [0.338, 0.504, honey], [0, 0.438, walnut]]);
  const { limb, oval } = sculpt(s, round);
  limb([0, 0.41, 0], [0, 1.587, 0], 0.062, 0.026, oak, walnut);
  for (let i = 0; i < 10; i++) {
    const a = 2.4 * i, y = 0.52 + 0.112 * i, r = 0.444 - 0.018 * i;
    const x = Math.sin(a) * r, z = Math.cos(a) * r;
    limb([0, y, 0], [x, y + 0.24, z], 0.055, 0.113, leaf, green, 5);
    oval(x, y + 0.242, z, 0.169, 0.12, 0.154, i % 3 ? leaf : green, green);
  }
}

function votiveStatue(s, round) {
  s.beam([0, 0.096, 0], [0.526, 0.096, 0.465], slate);
  s.beam([0, 0.222, 0], [0.471, 0.038, 0.43], silver);
  s.lathe([[0.433, 0.255, slate], [0.438, 0.34, silver], [0.281, 1.25, steel],
    [0.37, 1.73, silver], [0.365, 1.94, steel], [0.232, 2.216, silver], [0, 2.463, cream]],
  { sides: 24, lobes: a => 1 + 0.1 * Math.cos(12 * a) });
  const { oval, limb } = sculpt(s, round);
  oval(0, 1.991, 0.209, 0.228, 0.273, 0.156, slate, ink);
  oval(0, 1.995, 0.285, 0.147, 0.208, 0.113, silver, steel);
  for (const side of sides) {
    limb([side * 0.26, 1.681, 0], [side * 0.384, 1.202, 0.177], 0.145, 0.156, steel, slate);
    limb([side * 0.384, 1.202, 0.177], [side * 0.037, 1.453, 0.402], 0.165, 0.067, silver, steel);
  }
}

function balcony(s, round, k) {
  const side = k >= 234, edge = k % 2 ? 0.585 : -0.585, wood = k <= 226;
  const beam = (d, h, w, r, mat) => s.beam(side ? [edge, h, d] : [d, h, 0.585],
    side ? [r, r, w] : [w, r, r], mat);
  beam(0, 0.086, 0.75, 0.086, wood ? walnut : slate);
  beam(0, 0.931, 0.75, 0.091, wood ? oak : honey);
  beam(0, 1.027, 0.75, 0.022, wood ? honey : gold);
  for (let i = -2; i <= 2; i++) {
    const d = i * 0.297;
    round(s, side ? edge : d, 0.159, side ? d : 0.585, [[0.094, 0, walnut], [0.089, 0.127, honey],
      [0.052, 0.238, oak], [0.057, 0.524, oak], [0.102, 0.595, wood ? honey : gold], [0.09, 0.689, oak]], 7);
  }
}

export const insideModels = {
  supperPlate, berryCake, teaPot, cellarService, produceBasket, shopSupplies, dressForm, parlorTree, votiveStatue,
  gallerySpindles: balcony, balconyReturn: balcony,
  galleryPillar(s) {
    s.lathe([[0.452, 0, walnut], [0.44, 0.206, oak], [0.34, 0.223, honey], [0.316, 0.373, gold],
      [0.236, 0.453, oak], [0.236, 2.61, honey], [0.312, 2.673, gold], [0.314, 2.81, oak],
      [0.465, 2.841, honey], [0.465, 3.03, walnut], [0, 3.03, oak]], { sides: 16, lobes: a => 1 + 0.07 * Math.cos(a * 8) });
  },
  readingStand(s) {
    s.beam([0, 0.079, 0], [0.466, 0.079, 0.41], walnut);
    s.beam([0, 0.61, 0], [0.314, 0.486, 0.272], oak);
    const rot = new THREE.Matrix4().makeRotationX(0.23);
    s.beam([0, 1.079, 0], [0.602, 0.079, 0.421], wine, rot);
    for (const side of sides) s.beam([side * 0.186, 1.21, 0], [0.181, 0.036, 0.292], cream, rot);
  },
  wrappedGift(s, round, k) {
    s.beam([0, 0.282, 0], [0.421, 0.282, 0.396], k === 118 ? cream : blue);
    s.beam([0, 0.56, 0], [0.454, 0.062, 0.423], k === 118 ? silver : glass);
    s.beam([0, 0.315, 0], [0.069, 0.315, 0.427], red);
    s.beam([0, 0.315, 0], [0.461, 0.315, 0.069], wine);
    for (const side of sides) sculpt(s, round).oval(side * 0.104, 0.69, 0, 0.135, 0.096, 0.115, red, wine);
  },
  coinPouch(s, round) {
    round(s, 0, 0, 0, [[0.112, 0, oak], [0.239, 0.159, honey], [0.194, 0.271, gold],
      [0.082, 0.36, honey], [0.09, 0.393, wine], [0.14, 0.458, honey], [0, 0.45, oak]]);
    for (const side of sides) round(s, side * 0.152, 0, 0.268, [[0.091, 0, honey], [0.091, 0.046, gold], [0, 0.046, gold]], 9);
  },
  boundVolume(s) {
    for (const h of [0.012, 0.124]) s.beam([0, h, 0], [0.288, 0.012, 0.352], wine);
    s.beam([0, 0.069, 0], [0.264, 0.045, 0.333], cream);
    s.beam([0, 0.137, 0], [0.14, 0.003, 0.057], gold);
  },
  cardPacks(s, round, pose) {
    const y = display(s, pose);
    for (const side of sides) {
      s.beam([side * 0.19, y + 0.075, 0], [0.146, 0.075, 0.234], red);
      s.beam([side * 0.19, y + 0.077, 0], [0.148, 0.031, 0.237], cream);
      s.beam([side * 0.19, y + 0.154, 0], [0.071, 0.005, 0.071], gold, turn(0.785));
    }
  },
};
