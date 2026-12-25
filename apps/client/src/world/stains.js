// What magic leaves on what stands: soot and embers on a wall that fire washed over, frost on one that froze, branching burns
// under lightning, wet stone, bleached stone, black veins, slime. The ground has scars of its own (scars.js); these lie on the
// map's walls (surface.js), the sandbox's buildings (masonry.js) and trees (trees.js), by where a point is in the world.
// Looks only: a few numbers for the shaders, nothing drawn and nothing broken here.
import * as THREE from 'three';
import { boltOf } from './bolt-marks.js';

export const MOST_STAINS = 12;
const FADE = 1.2;                                      // s the oldest takes to go when there are too many
// n: its number in the shader; wide: how far it reaches, of the blow; lasts: s till it has melted or dried (0: it stays);
// up, down: how much further it reaches above and below than to the sides
export const STAIN_KINDS = {
  fire: { n: 1, wide: 1.5, lasts: 0, up: 1.7, down: 0.9 }, ice: { n: 2, wide: 1.6, lasts: 48, up: 1.6, down: 1.1 }, thunder: { n: 3, wide: 1.9, lasts: 0, up: 1.2, down: 1.3 },
  water: { n: 4, wide: 1.5, lasts: 60, up: 0.8, down: 1.9 }, dark: { n: 5, wide: 1.5, lasts: 0, up: 1.1, down: 1.1 }, holy: { n: 6, wide: 1.4, lasts: 0, up: 1.2, down: 1 },
  poison: { n: 7, wide: 1.4, lasts: 0, up: 0.8, down: 1.8 }, earth: { n: 8, wide: 1.4, lasts: 0, up: 0.8, down: 1.2 },
};
const GRAIN = 32;
// chance values at the corners of a lattice, blended by the graphics chip itself
function noiseBlock() {
  const data = new Uint8Array(GRAIN ** 3); let s = 20261225;
  for (let i = 0; i < data.length; i++) { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; data[i] = (s ^ s >>> 13) >>> 16 & 255; }
  const t = new THREE.Data3DTexture(data, GRAIN, GRAIN, GRAIN);
  t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}
export const STAINS = {
  stainNoise: { value: noiseBlock() },
  stainCount: { value: 0 },
  stainAt: { value: Array.from({ length: MOST_STAINS }, () => new THREE.Vector4()) },       // its middle, how far it reaches
  stainHow: { value: Array.from({ length: MOST_STAINS }, () => new THREE.Vector4()) },      // kind, age, seed, how much of it is left
  stainBolt: { value: null },                                                               // the drawing of lightning's branches (bolt-marks.js)
};

// one more: over an old one of its kind it is that one again, fresh and a little wider
export function stain(list, { x, y, z, r, kind, born, seed = Math.random() * 50 }) {
  const K = STAIN_KINDS[kind];
  if (!K || !(r > 0)) return list;
  const wide = Math.min(5, r * K.wide), same = list.find(s => s.kind === kind && s.ends === undefined && Math.hypot(s.x - x, s.y - y, s.z - z) < Math.max(s.r, wide) * 0.45);
  if (same) return list.map(s => (s === same ? { ...s, r: Math.min(5, Math.max(wide, s.r * 1.03)), born } : s));
  const next = [...list, { x, y, z, r: wide, kind, born, seed }];
  // (the oldest makes room: it fades, and only one too many goes at once)
  let over = next.filter(s => s.ends === undefined).length - (MOST_STAINS - 2);
  const kept = next.map(s => (over > 0 && s.ends === undefined ? (over--, { ...s, ends: born + FADE }) : s));
  return kept.slice(-MOST_STAINS);
}
export function left(s, time) {
  const { lasts } = STAIN_KINDS[s.kind], old = time - s.born;
  return Math.max(0, Math.min(1, lasts ? (lasts - old) / (lasts * 0.45) : 1, s.ends === undefined ? 1 : (s.ends - time) / FADE));
}
// for this frame: those that are gone are out of the list given back
export function setStains(list, time) {
  const now = list.filter(s => left(s, time) > 0);
  STAINS.stainCount.value = now.length;
  if (!STAINS.stainBolt.value && typeof document !== 'undefined' && now.some(s => s.kind === 'thunder')) STAINS.stainBolt.value = boltOf(1).map;
  now.forEach((s, i) => { STAINS.stainAt.value[i].set(s.x, s.y, s.z, s.r); STAINS.stainHow.value[i].set(STAIN_KINDS[s.kind].n, time - s.born, s.seed, left(s, time)); });
  return now;
}

const reachOf = Object.values(STAIN_KINDS).map(k => `if (n == ${k.n}) return vec2(${(1 / k.up).toFixed(3)}, ${(1 / k.down).toFixed(3)});`).join(' ');
const NOISE = `
uniform int stainCount;
uniform vec4 stainAt[${MOST_STAINS}], stainHow[${MOST_STAINS}];
uniform lowp sampler3D stainNoise;
// (read, not reckoned: with eight sums for each the shader took a second or more to make)
float stainN(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return textureLod(stainNoise, (i + f + 0.5) / ${GRAIN}.0, 0.0).r; }
vec2 stainWay(int n) { ${reachOf} return vec2(1.0); }
// how far out in one a point is: 0 its middle, 1 its rim
float stainFar(int i, vec3 p) { vec3 d = p - stainAt[i].xyz; vec2 w = stainWay(int(stainHow[i].x + 0.5)); d.y *= d.y > 0.0 ? w.x : w.y; return length(d) / stainAt[i].w; }
`;
// for a surface: stained(at, colour, glow)
export const STAIN_PARS = `${NOISE}
uniform sampler2D stainBolt;
// thin ridges of three sizes, each turned against the others: no grain of the lattice is left to see
const mat3 stainTurn = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
float stainRidge(vec3 p) {
  float sum = 0.0, much = 0.5;
  for (int o = 0; o < 3; o++) { float v = 1.0 - abs(stainN(p) * 2.0 - 1.0); sum += much * v * v; much *= 0.55; p = stainTurn * p * 2.07 + 5.3; }
  return sum;
}
void stained(vec3 at, inout vec3 col, inout vec3 glow) {
  vec3 side = abs(cross(dFdx(at), dFdy(at)));
  for (int i = 0; i < ${MOST_STAINS}; i++) {
    if (i >= stainCount) break;
    float far = stainFar(i, at);
    if (far > 1.0) continue;
    int kind = int(stainHow[i].x + 0.5);
    float age = stainHow[i].y, seed = stainHow[i].z, much = stainHow[i].w;
    float big = stainN(at * 1.9 + seed), mid = stainN(stainTurn * at * 5.3 - seed), n = big * 0.55 + mid * 0.45;
    float k = (1.0 - smoothstep(0.35, 1.0, far + (n - 0.5) * 0.75)) * (1.0 - smoothstep(0.86, 1.0, far)) * much;
    if (k < 0.012) continue;
    // (the drawing beneath still shows through)
    float fine = stainN(stainTurn * stainTurn * at * 17.0 + seed), own = 0.55 + 1.5 * min(0.45, dot(col, vec3(0.3, 0.6, 0.1)));
    if (kind == 1) {
      // soot, licked upward; what glows goes out from the rim in
      col = mix(col, vec3(0.016, 0.013, 0.012) + col * 0.10, k * (0.72 + 0.28 * fine));
      float ember = pow(stainRidge(at * 3.4 + seed), 5.0) * 2.6 * smoothstep(0.35, 0.65, mid) * (1.0 - smoothstep(0.1, 0.75, far));
      glow += vec3(1.0, 0.24, 0.03) * ember * k * (2.6 * exp(-age / 5.0) + 0.25 * exp(-age / 26.0));
    } else if (kind == 2) {
      // rime: feathers of it, thick at the heart
      float feather = stainRidge(at * 4.6 + seed) * 1.25, grown = smoothstep(0.0, 0.25, age * 1.6 - far * 0.6);
      float ice = clamp(k * (0.45 + 0.75 * smoothstep(0.45, 0.95, feather) + 0.25 * fine), 0.0, 0.94) * grown;
      col = mix(col, mix(vec3(0.40, 0.62, 0.78), vec3(0.88, 0.95, 1.0), smoothstep(0.35, 0.9, feather * 0.7 + fine * 0.3)) * own, ice);
    } else if (kind == 3) {
      // burns that branch, and a flash along them
      vec3 d = at - stainAt[i].xyz; vec2 q = side.x > side.z ? vec2(d.z, d.y) : vec2(d.x, d.y);
      if (side.y > max(side.x, side.z)) q = d.xz;
      q = mat2(cos(seed), sin(seed), -sin(seed), cos(seed)) * q / stainAt[i].w * 0.62;
      vec4 b = textureLod(stainBolt, q + 0.5, 0.5);
      float line = smoothstep(0.32, 0.7, b.r) * (1.0 - smoothstep(0.75, 1.0, far)) * much, core = max(1.0 - smoothstep(0.02, 0.25, far + (n - 0.5) * 0.4), b.g * 0.5 * (0.6 + 0.7 * n) * (1.0 - far));
      col = mix(col, vec3(0.014, 0.012, 0.013), clamp(max(line * 0.92, core * 0.85 * much) + k * 0.22, 0.0, 0.95));
      glow += (vec3(0.62, 0.78, 1.0) * 5.0 * exp(-age / 0.12) + vec3(1.0, 0.34, 0.08) * 1.1 * exp(-age / 0.55)) * line;
    } else if (kind == 4) {
      float run = stainN(vec3(at.x * 7.0, at.y * 0.8, at.z * 7.0) + seed);
      col *= 1.0 - 0.52 * clamp(k * (0.75 + 0.6 * run), 0.0, 1.0);
    } else if (kind == 5) {
      float vein = pow(stainRidge(at * 1.9 + vec3(big, mid, big) * 0.5 + seed), 6.0) * 5.0 * smoothstep(0.3, 0.6, mid);
      col = mix(col, vec3(0.022, 0.012, 0.032) + col * 0.08, k * 0.9);
      glow += vec3(0.42, 0.10, 0.85) * vein * k * (0.8 * exp(-age / 5.0) + 0.06) * (0.6 + 0.4 * sin(age * 2.6 + big * 12.0));
    } else if (kind == 6) {
      col = mix(col, vec3(0.90, 0.85, 0.72) * (0.8 + 0.25 * fine) * own, k * 0.5);
      glow += vec3(1.0, 0.76, 0.36) * k * 0.7 * exp(-age / 1.2);
    } else if (kind == 7) {
      float run = stainN(vec3(at.x * 9.0, at.y * 1.1, at.z * 9.0) + seed), slime = clamp(k * (0.45 + 0.9 * smoothstep(0.35, 0.7, run)), 0.0, 0.9);
      col = mix(col, mix(vec3(0.05, 0.07, 0.014), vec3(0.17, 0.22, 0.045), fine), slime);
      glow += vec3(0.20, 0.50, 0.04) * slime * smoothstep(0.6, 0.8, run) * 0.3 * exp(-age / 9.0);
    } else {
      col = mix(col, vec3(0.20, 0.14, 0.085) * (0.7 + 0.6 * fine), k * 0.7 * smoothstep(0.25, 0.6, mid));
    }
  }
}
`;
// on the map's own surfaces: walls only, the ground has its scars
export const STAIN_CUT = `
vec3 stainGlow = vec3(0.0);
#ifdef BS_WORLD_FX
if (stainCount > 0 && abs((normalize(vNormal) * mat3(viewMatrix)).y) < 0.8) stained(cameraPosition + vBsView * mat3(viewMatrix), diffuseColor.rgb, stainGlow);
#endif
`;
export const STAIN_GLOW = 'totalEmissiveRadiance += stainGlow;';

// a plain material of the map's that takes them on whichever way it looks (broken stone). Before worldFx
export function stainable(mat, name) {
  mat.onBeforeCompile = shader => {
    wears(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${STAIN_PARS}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 stainGlow = vec3(0.0);\nif (stainCount > 0) stained(cameraPosition + vBsView * mat3(viewMatrix), diffuseColor.rgb, stainGlow);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${STAIN_GLOW}`);
  };
  mat.customProgramCacheKey = () => `stained-${name}`;
  return mat;
}

// a tree is coloured leaf by leaf: cheap, and it never swims over them in the wind
export const STAIN_LEAF_PARS = `${NOISE}
varying vec4 vStain;
vec4 stainLeaf(vec3 at) {
  vec4 all = vec4(0.0);
  for (int i = 0; i < ${MOST_STAINS}; i++) {
    if (i >= stainCount) break;
    float far = stainFar(i, at);
    if (far > 1.0) continue;
    int kind = int(stainHow[i].x + 0.5);
    float k = (1.0 - smoothstep(0.45, 1.0, far + (stainN(at * 2.7 + stainHow[i].z) - 0.5) * 0.7)) * stainHow[i].w;
    vec4 c = kind == 1 ? vec4(0.020, 0.016, 0.014, 0.9) : kind == 2 ? vec4(0.74, 0.86, 0.95, 0.82) : kind == 3 ? vec4(0.03, 0.025, 0.03, 0.75) : kind == 4 ? vec4(0.03, 0.06, 0.05, 0.3)
      : kind == 5 ? vec4(0.035, 0.018, 0.045, 0.88) : kind == 6 ? vec4(0.88, 0.80, 0.55, 0.6) : kind == 7 ? vec4(0.13, 0.14, 0.03, 0.75) : vec4(0.20, 0.14, 0.09, 0.35);
    c.a *= k; all.rgb = mix(all.rgb, c.rgb, all.a > 0.0 ? c.a : 1.0); all.a = max(all.a, c.a);
  }
  return all;
}
`;
export function wears(shader) { Object.assign(shader.uniforms, STAINS); }
