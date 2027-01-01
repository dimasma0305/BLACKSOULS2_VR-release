import * as THREE from 'three';

const paint = n => new THREE.Color(n);
const black = paint(0x19191f), iron = paint(0x34323c), steel = paint(0x66616b), silver = paint(0xaaa6a1);
const brass = paint(0xab792c), gilt = paint(0xe8c364), gold = paint(0x76501a);
const glass = paint(0x374f66), glint = paint(0x7c9cb1), timber = paint(0x885533), pine = paint(0xc69763);
const turn = angle => new THREE.Matrix4().makeRotationZ(angle);
const along = turn(-Math.PI / 2), across = new THREE.Matrix4().makeRotationX(Math.PI / 2);

function wheels(s, round, xs, r, trim) {
  for (const x of xs) {
    round(s, x, r, 0, [[0.104, -1.04, steel], [0.104, 1.04, steel]], 8, across);
    for (const sign of [-1, 1]) {
      const rows = [[0, -0.1, black], [r, -0.1, steel], [r, 0.054, steel], [r * 0.86, 0.081, iron],
        [r * 0.84, -0.05, black], [r * 0.25, -0.05, iron], [r * 0.23, 0.119, trim], [0, 0.119, trim]];
      if (sign < 0) for (const row of rows.reverse()) row[1] *= -1;
      round(s, x, r, 1.04 * sign, rows, 16, across);
      for (let i = 0; i < 5; i++) s.beam([x, r, 1.048 * sign],
        [r * 0.89, 0.032, 0.028], steel, turn(Math.PI * i / 5));
    }
  }
}

function underframe(s, x, width, y) {
  s.beam([x, y - 0.116, 0], [width, 0.116, 1.2], iron);
  for (const sign of [-1, 1]) s.beam([x, y - 0.08, sign * 1.2], [width, 0.052, 0.047], brass);
}

function railCoach(s, round, pose) {
  const ornate = pose === 128, open = pose === 344;
  const side = ornate ? gold : black, band = ornate ? gilt : brass, roof = ornate ? brass : iron;
  const x = open ? 0.75 : 0, w = open ? 5.19 : 5.94;
  wheels(s, round, [-3.85, -2.68, 2.68, 3.85], 0.548, band);
  underframe(s, x, w, 1.08);
  s.beam([x, 2.158, 0], [w, 1.078, 1.154], side);
  for (const sign of [-1, 1]) {
    const edge = sign * 1.158;
    for (const y of [1.28, 1.95, 3.04]) s.beam([x, y, edge], [w, 0.041, 0.042], band);
    for (let j = 0; j < 6; j++) {
      const u = (j - 2.5) * 1.43;
      s.beam([u, 2.52, edge], [0.656, 0.5, 0.06], ornate ? brass : iron);
      s.beam([u, 2.52, sign * 1.218], [0.59, 0.439, 0.023], glass);
      s.beam([u - 0.2, 2.52, sign * 1.247], [0.038, 0.4, 0.008], glint, turn(-0.62));
      if (ornate) {
        s.beam([u, 1.6, edge], [0.57, 0.238, 0.055], brass);
        s.beam([u, 1.6, sign * 1.225], [0.147, 0.147, 0.028], gilt, turn(Math.PI / 4));
      }
    }
    for (const end of open ? [1] : [-1, 1]) {
      const u = end * 5.17;
      s.beam([u, 2.046, edge], [0.628, 0.968, 0.066], band);
      s.beam([u, 2.046, sign * 1.232], [0.573, 0.927, 0.018], black);
      s.beam([u + 0.466, 2.02, sign * 1.27], [0.036, 0.125, 0.037], gilt);
      s.beam([u, 0.82, sign * 1.27], [0.612, 0.065, 0.14], steel);
    }
  }
  // The station variant keeps the first lane beneath the canopy open.
  s.beam([0, 3.253, 0], [5.983, 0.131, 1.387], band);
  for (let i = -3; i <= 3; i++) s.beam([0, 3.648 - 0.038 * i * i, i * 0.386],
    [5.945, 0.207, 0.228], roof, new THREE.Matrix4().makeRotationX(0.18 * i));
  for (let i = -2; i <= 2; i++) s.beam([i * 2.06, 3.891, 0], [0.451, 0.085, 0.307], side);
}

function railEngine(s, round) {
  wheels(s, round, [-4.9, -3.84], 0.48, brass);
  wheels(s, round, [-2.37, -0.72, 0.93, 2.58, 4.23], 0.781, brass);
  underframe(s, 0, 5.926, 1.56);
  s.beam([-4.37, 0.95, 0], [1.11, 0.4, 0.89], iron);
  for (const sign of [-1, 1]) {
    s.beam([0.93, 0.62, sign * 1.226], [3.434, 0.062, 0.038], silver);
    for (let i = -2; i <= 2; i++) s.beam([0.93 + i * 1.65, 0.62, sign * 1.286], [0.089, 0.093, 0.035], brass);
  }
  round(s, 0, 2.426, 0, [[0, -5.85, steel], [0.63, -5.85, iron], [0.78, -5.728, black],
    [0.915, -5.39, iron], [0.915, 2.55, black], [0, 2.55, iron]], 18, along);
  for (const x of [-5.33, -4.01, -1.69, 0.61, 2.08])
    round(s, x, 2.426, 0, [[0.915, -0.068, brass], [0.949, -0.046, brass], [0.949, 0.046, brass], [0.915, 0.068, gold]], 18, along);
  round(s, -4.78, 3.153, 0, [[0.446, 0, black], [0.325, 0.327, iron], [0.463, 1.271, black],
    [0.56, 1.315, brass], [0.56, 1.484, iron], [0.404, 1.498, steel], [0.38, 1.183, black], [0, 1.182, black]], 14);
  for (const x of [-3.26, -1.08, 1.35]) round(s, x, 3.147, 0,
    [[0.413, 0, black], [0.371, 0.51, iron], [0.271, 0.64, steel], [0, 0.667, iron]], 10);
  s.beam([4.208, 2.857, 0], [1.612, 1.307, 1.14], black);
  s.beam([4.046, 4.212, 0], [1.913, 0.149, 1.348], iron);
  for (const sign of [-1, 1]) {
    s.beam([3.39, 3.22, sign * 1.15], [0.588, 0.558, 0.039], brass);
    s.beam([3.39, 3.22, sign * 1.2], [0.521, 0.492, 0.017], glass);
    s.beam([4.99, 2.663, sign * 1.15], [0.701, 1.06, 0.042], iron);
    s.beam([4.99, 2.663, sign * 1.2], [0.624, 0.986, 0.026], black);
    for (const x of [1.78, 2.38]) s.beam([x, 2.514, sign * 0.964], [0.06, 0.953, 0.058], brass);
    s.beam([-1.2, 2.18, sign * 0.974], [3.375, 0.042, 0.047], brass);
  }
}

function railCab(s, round) {
  wheels(s, round, [-1.26, 0, 1.26], 0.58, brass);
  underframe(s, 0, 2.19, 1.15);
  round(s, 0, 2.01, 0, [[0, -2.12, steel], [0.77, -2.12, steel],
    [0.91, -1.81, black], [0.91, 2.16, black], [0, 2.16, iron]], 16, along);
  round(s, -0.99, 2.77, 0, [[0.4, 0, iron], [0.33, 0.75, black],
    [0.376, 0.83, brass], [0.37, 0.93, steel], [0, 0.93, iron]], 12);
}

function freight(s, round, pose, wide) {
  const coal = pose === 36, w = wide - 0.12;
  wheels(s, round, [-w + 0.72, -w + 1.79, w - 1.79, w - 0.72], 0.51, brass);
  underframe(s, 0, w, 1);
  s.beam([0, 1.725, 0], [w - 0.08, 0.73, 1.182], coal ? iron : steel);
  for (const sign of [-1, 1]) {
    for (const y of [1.04, 2.42]) s.beam([0, y, sign * 1.194], [w, 0.063, 0.062], black);
    for (let i = -3; i <= 3; i++) s.beam([i * (w - 0.1) / 3, 1.735, sign * 1.197],
      [0.063, 0.671, 0.049], iron);
  }
  if (coal) {
    for (let j = -2; j <= 2; j++) for (let i = -5; i <= 5; i++)
      s.beam([i * 0.477, 2.45 + 0.055 * Math.sin(i + j), j * 0.413],
        [0.258, 0.204, 0.213], i % 2 ? black : iron, turn(0.25 * (i - j)));
  } else {
    for (let i = -4; i <= 4; i++)
      s.beam([0, 2.928 - 0.026 * i * i, i * 0.272], [w, 0.154, 0.182], steel, new THREE.Matrix4().makeRotationX(i * 0.18));
  }
}

function railCoupling(s) {
  s.beam([0, 0.438, 0], [0.5, 0.438, 0.49], black);
  for (let i = -3; i <= 3; i++) {
    const d = i % 2 ? 0.88 : 0.79;
    s.beam([i * 0.212, 1.882, 0], [0.106, 1.183, d], i % 2 ? iron : black);
  }
  for (const sign of [-1, 1]) for (const y of [0.96, 2.73])
    s.beam([0, y, sign * 0.89], [0.75, 0.042, 0.036], steel);
}

function railBooth(s) {
  s.beam([0, 0.943, 0], [1.307, 0.943, 0.59], timber);
  for (const sign of [-1, 1]) {
    s.beam([0, 1.197, 0.611 * sign], [1.121, 0.466, 0.03], glass);

    for (const x of [-0.92, -0.46, 0, 0.46, 0.92]) s.beam([x, 1.197, sign * 0.641], [0.026, 0.47, 0.023], pine);
    s.beam([0, 0.68, 0.65 * sign], [1.39, 0.054, 0.1], brass);
    s.beam([0, 2.01, 0.345 * sign], [1.431, 0.074, 0.384], paint(0x933527),
      new THREE.Matrix4().makeRotationX(sign * 0.345));
  }
}

function railBag(s) {
  s.beam([0, 0.213, 0], [0.461, 0.213, 0.197], timber);
  for (const x of [-0.25, 0.25]) s.beam([x, 0.212, 0], [0.034, 0.211, 0.21], brass);
  s.beam([0, 0.475, 0], [0.164, 0.052, 0.062], iron);
}

function railStop(s) {
  for (let n = -5; n <= 5; n++) s.beam([0, 0.085, n * 0.4], [0.53, 0.085, 0.196], n % 2 ? timber : pine);
  for (const x of [-0.58, 0.58]) s.beam([x, 0.156, 0], [0.059, 0.156, 2.15], iron);
}

function railCrate(s) {
  s.beam([0, 0.55, 0], [0.55, 0.55, 0.55], timber);
  for (const sign of [-1, 1]) {
    for (const x of [-0.52, 0.52]) {
      s.beam([x, 0.56, sign * 0.52], [0.06, 0.56, 0.06], pine);
      s.beam([0, x + 0.56, sign * 0.532], [0.47, 0.047, 0.048], pine);
      s.beam([sign * 0.532, x + 0.56, 0], [0.048, 0.047, 0.47], pine);
    }
    s.beam([0, 0.56, sign * 0.563], [0.632, 0.057, 0.023], pine, turn(Math.PI / 4));
    s.beam([sign * 0.563, 0.56, 0], [0.023, 0.057, 0.632], pine, new THREE.Matrix4().makeRotationX(Math.PI / 4));
  }
  for (let j = -2; j <= 2; j++) s.beam([j * 0.216, 1.108, 0], [0.103, 0.012, 0.54], timber);
}

function railPost(s, round) {
  round(s, 0, 0, 0, [[0.29, 0, iron], [0.29, 0.16, iron], [0.18, 0.2, steel],
    [0.125, 0.31, black], [0.125, 1.09, iron], [0.203, 1.13, brass], [0.21, 1.21, brass],
    [0.154, 1.31, iron], [0, 1.35, steel]], 10);
}

function railSign(s) {
  s.beam([0, 0.895, 0], [0.088, 0.895, 0.094], timber);
  s.beam([0, 1.47, 0], [0.659, 0.35, 0.113], pine);
  s.beam([0, 1.47, 0], [0.61, 0.298, 0.121], iron);
  for (const x of [-0.47, 0.47]) s.beam([x, 1.47, 0], [0.039, 0.045, 0.145], brass);
}

function railPlate(s, round) {
  s.beam([0, 0.227, 0], [0.596, 0.226, 0.048], steel);
  round(s, 0, 0.227, 0.054, [[0, -0.67, gold], [0.11, -0.67, brass],
    [0.108, 0.67, brass], [0, 0.67, gold]], 8, along);
  for (const x of [-0.49, 0.49]) s.beam([x, 0.227, 0.052], [0.056, 0.164, 0.141], gold);
}

export const railwayModels = {
  railEngine, railCoach, railCab, railFreight: freight, railHopper: freight,
  railCoupling, railBooth, railBag, railPlate, railStop, railCrate, railPost, railSign,
};
