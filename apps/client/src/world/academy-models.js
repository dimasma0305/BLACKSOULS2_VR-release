import * as THREE from 'three';

const [brick, burnt, rose, ash, stone, plaster, bone, steel, iron, copper, brass, glass, shadow, blue,
  pale, pitch, slate, felt, charcoal, oak, honey, walnut, pages, gold, wine, sage, green, purple, denim] = [
  0x81534b, 0x69413a, 0xa16d5c, 0x69605e, 0x9d9086, 0xc1b3a6, 0xe9c998, 0x666563,
  0x322e2b, 0x766055, 0xbc8b53, 0x849cba, 0x526884, 0x587da2, 0xacbfd1, 0x2b2426,
  0x554845, 0x776461, 0x383335, 0x815025, 0xb58047, 0x432515, 0xe9d393, 0xd8b04d, 0x8d3132,
  0x778536, 0x2e6736, 0x793478, 0x414f96,
].map(c => new THREE.Color(c));
const tau = 2 * Math.PI;
const signs = [-1, 1];
const yaw = a => new THREE.Matrix4().makeRotationY(a);

function beam(s, a, b, r, paint) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const len = v.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  s.beam(a.map((v, i) => (v + b[i]) / 2), [r, len / 2, r], paint, new THREE.Matrix4().makeRotationFromQuaternion(q));
}

function dome(s, round) {
  round(s, 0, 0, 0, [[0, 0, burnt], [5.813, 0, ash], [5.813, 0.181, stone], [5.715, 0.28, burnt],
    [5.715, 3.951, brick], [5.863, 4.038, stone], [5.883, 4.231, plaster], [5.663, 4.31, iron],
    [0, 4.31, iron]], 32);
  for (let i = 0; i < 14; i++) {
    const y = 0.226 + i * 0.268, a = (i % 2) * tau / 64;
    const rim = i === 6 || i === 13;
    const r = rim ? 5.83 : 5.738;
    round(s, 0, y, 0, [[5.67, 0, burnt], [r, 0.022, rim ? stone : burnt],
      [r, 0.086, rim ? plaster : rose], [5.664, 0.096, brick]], 32);
    if (!rim) for (let j = 0; j < 32; j++) {
      const b = a + j * tau / 32;
      s.beam([Math.sin(b) * 5.705, y + 0.173, Math.cos(b) * 5.705],
        [0.021, 0.123, 0.027], burnt, yaw(b));
    }
  }
  // Ribs follow exactly the same elliptical profile as the glazing.
  const rows = [];
  for (let i = 0; i <= 8; i++) {
    const t = tau * i / 32;
    rows.push([i === 8 ? 0 : 5.665 * Math.cos(t), 4.281 + Math.sin(t) * 5.24,
      i < 3 ? pale : i < 5 ? glass : shadow]);
  }
  round(s, 0, 0, 0, rows, 32);
  for (let i = 0; i < 16; i++) {
    const a = i * tau / 16;
    const point = ([r, y]) => [Math.sin(a) * r, y, Math.cos(a) * r];
    for (let j = 1; j < rows.length; j++)
      beam(s, point(rows[j - 1]), point(rows[j]), i % 4 ? 0.039 : 0.059, copper);
  }
  for (const j of [2, 4, 6]) {
    const [r, y] = rows[j];
    round(s, 0, y, 0, [[r - 0.084, -0.069, iron], [r + 0.061, -0.021, copper],
      [r + 0.061, 0.042, stone], [r - 0.078, 0.101, copper]], 32);
  }
  round(s, 0, 9.46, 0, [[0, 0, iron], [0.401, 0, copper], [0.393, 0.14, brass], [0.114, 0.24, iron],
    [0.094, 0.613, brass], [0, 0.86, copper]], 12);
}

function entrance(s, round, k, wide) {
  const closed = k === 193;
  const w = wide - 0.109, shoulder = closed ? 5.318 : 3.978, thick = closed ? 1.121 : 0.873;
  const radius = w - thick / 2;
  for (const sign of signs) {
    const x = sign * radius;
    s.beam([x, shoulder / 2, 0], [0.486 * thick, shoulder / 2, 0.493], burnt);
    for (let j = 0; j < 12; j++) {
      const h = shoulder / 12;
      s.beam([x, (j + 0.5) * h, 0], [0.5 * thick, h / 2 - 0.017, 0.532], j % 3 ? brick : rose);
    }
    for (const side of signs) {
      s.beam([x + side * thick * 0.427, shoulder / 2, 0], [0.074, shoulder / 2, 0.565], stone);
      s.beam([x, shoulder / 2 + side * (shoulder / 2 - 0.203), 0], [thick * 0.571, 0.203, 0.611], stone);
    }
  }
  const n = closed ? 19 : 15;
  for (let i = 0; i < n; i++) {
    const t = Math.PI * ((i + 0.5) / n - 0.5);
    const trim = i === Math.floor(n / 2) || closed && i % 4 === 2;
    s.beam([radius * Math.sin(t), shoulder + radius * Math.cos(t), 0],
      [w * Math.tan(Math.PI / (2 * n)), thick / 2, trim ? 0.68 : 0.593],
      trim ? plaster : closed ? i % 2 ? brick : rose : stone, new THREE.Matrix4().makeRotationZ(-t));
  }
  if (!closed) return;
  const gap = w - thick;
  for (const y of [0.16, 2.17, 4.762, 5.34]) s.beam([0, y, 0], [gap, 0.099, 0.142], iron);
  for (let i = -10; i <= 10; i++) {
    const x = i * gap / 10.5;
    s.beam([x, 2.686, 0], [i % 5 ? 0.051 : 0.081, 2.649, 0.053], iron);
    if (i % 2 === 0)
      beam(s, [0, 5.31, 0], [x, 5.31 + Math.sqrt(gap * gap - x * x), 0], 0.057, iron);
  }
  for (const a of signs) {
    const pt = i => {
      const t = i * tau / 11, r = 1.113 - i * 0.066;
      return [a * (1.818 + Math.cos(t) * r), 6.51 + Math.sin(t) * r, 0.139];
    };
    for (let i = 0; i < 14; i++) beam(s, pt(i), pt(i + 1), 0.069, iron);
    beam(s, [a * 3.952, 4.698, 0.073], [a * 3.949, 5.381, 0.073], 0.089, copper);
  }
  s.beam([0, 7.042, 0], [0.654, 0.651, 0.231], iron, new THREE.Matrix4().makeRotationZ(Math.PI / 4));
  s.beam([0, 7.05, 0.249], [0.388, 0.388, 0.051], brass, new THREE.Matrix4().makeRotationZ(Math.PI / 4));
}

function crown(s, round, k, wide) {
  const cap = k === 3;
  s.beam([0, 0.118, 0], [wide, 0.118, 0.697], ash);
  s.beam([0, 0.291, 0], [wide, 0.067, 0.729], plaster);
  if (cap) {
    for (const d of signs) s.beam([d * 1.063, 0.772, 0], [0.362, 0.478, 0.621], stone);
    s.beam([0, 0.917, 0], [0.744, 0.563, 0.672], plaster);
    return;
  }
  s.beam([0, 0.799, 0], [0.75, 0.048, 0.056], steel);
  for (let i = -1; i <= 1; i++)
    round(s, i * 0.5, 0.311, 0, [[0.048, 0, iron], [0.042, 0.811, steel],
      [0.117, 0.844, iron], [0, 1.109, steel]], 6);
}

function tower(s, round, k, wide, deep) {
  const full = k === 131, shoulder = full ? 8.981 : 7.194;
  const w = wide - 0.021, d = deep - 0.063;
  s.beam([0, shoulder / 2, 0], [w, shoulder / 2, d], brick);
  for (const side of signs) {
    for (let j = 0; j < 3; j++) {
      const height = shoulder / 3;
      const y = height * j;
      s.beam([0, y + 0.159, side * d], [wide, 0.159, 0.059], stone);
      s.beam([0, y + 0.337, side * d], [wide, 0.034, 0.11], plaster);
      for (let r = 1; r < 8; r++)
        s.beam([0, y + 0.319 + r * (height - 0.313) / 8, side * d], [w, 0.019, 0.029], rose);
      if (full) {
        s.beam([0, y + height * 0.54, side * d], [0.718, height * 0.381, 0.116], ash);
        s.beam([0, y + height * 0.534, side * (d + 0.064)], [0.617, height * 0.329, 0.065], stone);
      }
    }
    if (full) for (const x of [-3.501, -1.099, 1.099, 3.501])
      s.beam([x, shoulder / 2, side * d], [0.162, shoulder / 2, 0.154], plaster);
    for (const y of [0.229, shoulder - 0.116])
      s.beam([w * side, y, 0], [0.052, 0.115, d], stone);
  }
  s.beam([0, shoulder - 0.148, 0], [wide, 0.152, d + 0.12], plaster);
  const n = full ? 5 : 1;
  for (let i = 0; i < n; i++) {
    const h = full ? 1.749 - 0.108 * Math.abs(2 - i) : 1.486;
    s.beam([(i * 2 + 1 - n) * 0.75, shoulder + h / 2, 0], [0.741, h / 2, d - 0.051], stone);
    s.beam([(i * 2 + 1 - n) * 0.75, shoulder + h - 0.057, 0], [0.746, 0.057, d - 0.027], plaster);
  }
}

function bookcase(s, round, k, wide, deep) {
  const side = k === 38 || k === 39;
  const back = k === 6 || k === 7 || k === 23;
  const w = side ? deep : wide, first = s.pos.length;
  const wood = k % 16 === 0 ? honey : oak;
  s.beam([0, 1.464, -0.471], [w, 1.454, 0.074], walnut);
  for (const a of signs) {
    s.beam([a * (w - 0.065), 1.49, 0], [0.064, 1.465, 0.492], wood);
    s.beam([0, 1.5 + a * 1.421, 0], [w, 0.079, 0.554], wood);
    s.beam([0, 1.5 + a * 1.378, 0.551], [w, 0.024, 0.034], honey);
  }
  const count = Math.round(w / 0.093);
  for (let row = 0; row < 4; row++) {
    const y = 0.161 + row * 0.664;
    s.beam([0, y - 0.045, 0], [w - 0.056, 0.045, 0.503], oak);
    const width = (w - 0.149) / count;
    for (let i = 0; i < count; i++) {
      const x = (i * 2 + 1 - count) * width;
      const h = 0.426 + Math.sin(i * 22.18 + row * 17 + k) * 0.078;
      const c = [wine, sage, green, purple, denim, honey][(Math.floor(i / 3) + row + k) % 6];
      s.beam([x, y + h / 2, 0.124], [width * 0.954, h / 2, 0.309], c);
      s.beam([x, y + h * 0.763, 0.439], [width * 0.758, 0.023, 0.008], i % 2 ? pages : gold);
    }
  }
  if (side || back) {
    const v = new THREE.Vector3(), rot = yaw(back ? Math.PI : k === 38 ? -Math.PI / 2 : Math.PI / 2);
    for (const a of [s.pos, s.nor]) for (let i = first; i < a.length; i += 3)
      v.fromArray(a, i).applyMatrix4(rot).toArray(a, i);
  }
}

function gable(s, round, k, wide, deep) {
  const house = k === 85 || k === 37;
  const high = house ? 6.96 : 3.46, eave = house ? 3.101 : 1.459;
  const w = wide - 0.117, d = deep - 0.129;
  const ridge = high - 0.169, rise = ridge - eave;
  s.beam([0, eave * 0.5, 0], [w - 0.116, eave * 0.5, d], bone);
  s.beam([0, 0.193, 0], [w - 0.032, 0.193, d + 0.052], charcoal);
  const n = house ? 32 : 20;
  for (let i = 0; i < n; i++) {
    const h = rise / n;
    s.beam([0, eave + (i + 0.5) * h, 0], [w * (1 - (i + 0.4) / n), h / 2, d], bone);
  }
  for (const a of signs) {
    s.beam([a * (w - 0.18), eave / 2, 0], [0.144, eave / 2, d + 0.041], slate);
    const pitchAngle = -a * Math.atan2(rise, w);
    const rot = new THREE.Matrix4().makeRotationZ(pitchAngle);
    s.beam([a * w * 0.5, eave + rise * 0.5, 0], [Math.hypot(w, rise) / 2, 0.091, deep - 0.074], pitch, rot);
    for (let i = 0; i < 9; i++) {
      const t = (i + 0.542) / 9;
      s.beam([a * w * t, ridge - rise * t + 0.092, 0],
        [Math.hypot(w, rise) / 17.9, 0.048, deep - 0.033], i % 2 ? charcoal : slate, rot);
    }
    for (const end of signs) {
      s.beam([a * w * 0.5, eave + rise * 0.5, end * d], [Math.hypot(w, rise) / 2, 0.123, 0.107], charcoal, rot);
      s.beam([a * w * 0.5, eave + rise * 0.5 - 0.102, end * d], [Math.hypot(w, rise) / 2 - 0.133, 0.044, 0.119], felt, rot);
    }
  }
  s.beam([0, high - 0.111, 0], [0.136, 0.111, deep], slate);
  const lamp = k === 121 || k === 124;
  for (const a of signs) {
    if (house) {
      s.beam([0, 2.682, a * d], [w - 0.122, 0.11, 0.081], charcoal);
      s.beam([0, 2.326, a * d], [1.393, 0.719, 0.102], slate);
      s.beam([0, 2.334, a * (d + 0.066)], [1.051, 0.588, 0.048], k === 85 ? gold : blue);
      for (let i = -3; i <= 3; i++) s.beam([i * 0.359, 2.338, a * (d + 0.112)], [0.041, 0.614, 0.028], pitch);
      s.beam([0, 2.338, a * (d + 0.113)], [1.113, 0.042, 0.031], pitch);
    } else {
      const axis = new THREE.Matrix4().makeRotationX(a * Math.PI / 2);
      round(s, 0, 1.612, a * d, [[0.507, -0.032, pitch], [0.508, 0.108, slate],
        [0.426, 0.122, pitch], [0.414, 0.081, lamp ? gold : blue], [0, 0.081, lamp ? gold : blue]], 14, axis);
      s.beam([0, 1.612, a * (d + 0.092)], [0.042, 0.477, 0.035], charcoal);
      s.beam([0, 1.612, a * (d + 0.092)], [0.477, 0.042, 0.035], charcoal);
    }
  }
}

export const academyModels = {
  academyDome: dome, academyGate: entrance, academyArch: entrance, academySpike: crown, academyCap: crown,
  academyTower: tower, academyColumn: tower, academyCase: bookcase, academyGable: gable,
};
