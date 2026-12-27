// A sky drawn, not a picture: the light grading up from the horizon, drifting clouds lit from the sun's side, the sun or
// moon itself, stars and far hills (skylook.js has the colours). Stands in where a map outdoors has no sky picture of its
// own (sky.js). An ordinary material with its colour worked out in the shader, so the map's tone and a stage set still
// treat it as they do every other sky.
import * as THREE from 'three';
import { worldFx } from './worldfx.js';
import { sunDirection } from './skylook.js';

const R = 200;
const N = 128;
// soft noise that meets itself at its edges: two unlike layers (red, green)
let noise = null;
export function noiseTexture() {
  if (noise) return noise;
  let seed = 20261;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const data = new Uint8Array(N * N * 4);
  for (const ch of [0, 1]) {
    const sum = new Float32Array(N * N);
    let amp = 0.5;
    for (const cells of [8, 16, 32, 64]) {
      const g = Float32Array.from({ length: cells * cells }, rand), at = (x, y) => g[(y % cells) * cells + x % cells];
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const gx = x * cells / N, gy = y * cells / N, x0 = gx | 0, y0 = gy | 0;
        const fx = gx - x0, fy = gy - y0, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
        const a = at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx, b = at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx;
        sum[y * N + x] += amp * (a * (1 - sy) + b * sy);
      }
      amp /= 2;
    }
    // (spread over the whole range: otherwise it is all middling grey, and no cloud stands out)
    let low = Infinity, high = -Infinity;
    for (const v of sum) { low = Math.min(low, v); high = Math.max(high, v); }
    for (let i = 0; i < sum.length; i++) data[i * 4 + ch] = Math.round(255 * (sum[i] - low) / (high - low));
  }
  for (let i = 0; i < N * N; i++) { data[i * 4 + 2] = data[i * 4]; data[i * 4 + 3] = 255; }
  noise = new THREE.DataTexture(data, N, N);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter; noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true; noise.needsUpdate = true;
  return noise;
}

const PARS = `
uniform vec3 lsZenith, lsHorizon, lsSun, lsSunAt, lsCloud, lsShade, lsRidge;
uniform vec4 lsSplit;    // clouds driven apart along a way (x, z), w: how wide
uniform vec4 lsAmount;   // cover, stars, glow, how high the hills rise
uniform float lsTime, lsNight;
uniform sampler2D lsNoise;
varying vec3 vLsDir;
float lsFbm(vec2 p) {
  return texture2D(lsNoise, p).r * 0.62 + texture2D(lsNoise, p * 2.7 + vec2(0.31, 0.17)).g * 0.27 + texture2D(lsNoise, p * 7.1 + vec2(0.7, 0.4)).r * 0.11;
}
float lsHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float lsHill(float a, float seed, float rough) {
  float round = 6.2831853;
  vec2 c = vec2(cos(a), sin(a));                      // (on a circle through the noise: it meets itself behind)
  return texture2D(lsNoise, c * 0.19 + seed).r * 0.75 + texture2D(lsNoise, c * rough + seed * 1.7).g * 0.25;
}
vec3 livingSky(vec3 d) {
  float up = max(d.y, 0.0);
  float toSun = max(dot(d, lsSunAt), 0.0);
  vec3 c = mix(lsHorizon, lsZenith, pow(smoothstep(0.0, 0.85, up), 0.55));
  c += lsSun * (pow(toSun, 6.0) * 0.12 + pow(toSun, 40.0) * 0.2 + pow(toSun, 420.0) * 0.55) * mix(1.0, 0.45, lsNight);      // (the light round it)
  if (lsAmount.y > 0.0 && d.y > 0.0) {
    vec3 cell = d * 95.0, id = floor(cell);
    float h = lsHash(id), far = length(fract(cell) - 0.5);
    float twinkle = 0.75 + 0.25 * sin(lsTime * (1.0 + 3.0 * h) + h * 90.0);
    c += vec3(0.85, 0.9, 1.0) * step(0.965, h) * smoothstep(0.42, 0.0, far) * twinkle * lsAmount.y * smoothstep(0.02, 0.3, up);
  }
  if (lsAmount.z > 0.0) {                              // (a band of far light across the night)
    float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.45, -0.74))) * 3.2, 2.0));
    float veil = lsFbm(d.xz * 0.55 + d.y * 0.4);
    c += (vec3(0.34, 0.2, 0.62) * veil + vec3(0.1, 0.3, 0.45) * lsFbm(d.zx * 0.8)) * band * veil * lsAmount.z * 0.55 * smoothstep(-0.02, 0.25, d.y);
  }
  float disc = mix(0.9993, 0.9989, lsNight);
  c = mix(c, mix(lsSun * 1.35, lsSun * (0.82 + 0.3 * lsFbm(d.xy * 9.0)), lsNight), smoothstep(disc - 0.0004, disc + 0.0001, dot(d, lsSunAt)));
  if (d.y > 0.012) {
    vec2 p = d.xz / (d.y + 0.16) * 0.085 + vec2(lsTime * 0.0011, lsTime * 0.00045);
    float n = lsFbm(p), edge = 0.76 - 0.5 * max(lsAmount.x, 0.95 * lsSplit.w);      // (what is driven apart piles up at the sides)
    float body = smoothstep(edge, edge + 0.24, n), torn = 0.0;
    if (lsSplit.w > 0.001) {
      vec2 q = d.xz / (d.y + 0.16);
      float on = dot(q, lsSplit.xz), off = abs(q.x * lsSplit.z - q.y * lsSplit.x) + (n - 0.5) * 0.35, wide = lsSplit.w * (0.55 + 0.16 * max(on, 0.0)) * smoothstep(-0.9, 0.5, on);
      body *= smoothstep(wide * 0.75, wide * 1.15 + 0.03, off);
      torn = exp(-abs(off - wide * 1.05) * 9.0) * lsSplit.w * body;
    }
    float under = lsFbm(p + lsSunAt.xz * 0.02) - n;    // (thicker toward the sun: this side lies in its shade)
    vec3 cloud = mix(lsCloud, lsShade, clamp(0.1 + under * 4.0 + body * 0.42, 0.0, 1.0));
    cloud += (lsSun * 0.5 + 0.12) * torn;
    cloud += lsSun * pow(toSun, 10.0) * (1.0 - body) * 0.45;
    c = mix(c, mix(lsHorizon, cloud, smoothstep(0.0, 0.3, up)), body * smoothstep(0.012, 0.16, d.y) * 0.94);
  }
  if (lsAmount.w > 0.0) {                              // hills far off, the farther the paler
    float a = atan(d.z, d.x);
    for (int i = 0; i < 3; i++) {
      float k = float(i), top = (0.15 - 0.045 * k) * lsAmount.w * lsHill(a, 0.13 + 0.29 * k, 0.55 + 0.5 * k) - 0.012 * k;
      vec3 hill = mix(lsRidge, lsHorizon, 0.72 - 0.24 * k);
      c = mix(c, mix(hill, lsHorizon, 0.55 * smoothstep(top, 0.0, d.y)), smoothstep(top + 0.0022, top - 0.0022, d.y));
    }
  }
  return mix(c, lsHorizon, smoothstep(0.0, -0.05, d.y));
}
`;

const linear = hex => new THREE.Color(hex);

export function makeLivingSky(look) {
  const at = sunDirection(look);
  const uniforms = {
    lsZenith: { value: linear(look.zenith) }, lsHorizon: { value: linear(look.horizon) }, lsSun: { value: linear(look.sun) },
    lsSunAt: { value: new THREE.Vector3(at.x, at.y, at.z) }, lsCloud: { value: linear(look.cloud) }, lsShade: { value: linear(look.shade) },
    lsRidge: { value: linear(look.ridge) }, lsAmount: { value: new THREE.Vector4(look.cover, look.stars, look.glow, look.tall) },
    lsTime: { value: 0 }, lsNight: { value: look.night ? 1 : 0 }, lsNoise: { value: noiseTexture() },
    lsSplit: { value: new THREE.Vector4(1, 0, 0, 0) },
  };
  const mat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false });
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLsDir;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLsDir = position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = livingSky(normalize(vLsDir));');
  };
  mat.customProgramCacheKey = () => 'living-sky';
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 48, 32), worldFx(mat));
  mesh.name = 'living-sky';
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return { mesh, uniforms, horizon: linear(look.horizon) };
}
