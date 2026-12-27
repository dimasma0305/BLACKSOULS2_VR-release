import { lakesOf, surfaceOf, balanceLakes } from './lake-volume.js';
import { connected } from './basin.js';
// Lakes, rivers and seas with the richer scenery on (scenery.js): where the original lays its water tiles there is a bed of earth
// that slopes down from the shore, and clear water over it - shallow it shows the ground, deep it takes the colour the tile is
// drawn in, and it mirrors what stands round it. Looks only: where one can walk is as before, and the original's own water tiles
// are only put out of sight (hidePart) and come back with dispose().
import * as THREE from 'three';
import { TS, isA1, isWater, isWaterfall, isVisible } from './tiles.js';
import { hidePart, showPart } from './breakables.js';
import { RICH, RELIEF } from './surface.js';
import { FINE, PIT, dip, landOf, spanOf } from './craters.js';
import { aside } from './borders.js';
import { worldFx } from './worldfx.js';
import { pixelTexture } from '../data/assets.js';
import { WAVES, Waves, bedDepth, visibleDepth, sunken } from './waves.js';

const T = 1.5;                                        // metres a tile (mapmesh.js)
export const WATER = {
  parts: 4,                                           // squares a tile near a shore, each way
  sunk: 0.09,                                         // m its surface lies under the ground it is set in
  bank: 2.6, wade: 0.3, step: 0.5,                    // m: how far out the bank goes down, how deep water one walks in is, the highest shore that slopes
  mirror: { scale: 0.5, far: 60, every: 2, seldom: 5, busy: 15 },          // the picture of what it mirrors: its size, how near the water must be, every how many frames; ... and when one takes longer than `busy` ms
};
const sight = new THREE.Frustum(), whole = new THREE.Matrix4(), seen = new THREE.Matrix4(), tile = new THREE.Sphere(), spot = new THREE.Vector3();
const clip = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function wavy(x, z) {
  const x0 = Math.floor(x), z0 = Math.floor(z), fx = smooth(0, 1, x - x0), fz = smooth(0, 1, z - z0);
  const a = hash(x0, z0) * (1 - fx) + hash(x0 + 1, z0) * fx, b = hash(x0, z0 + 1) * (1 - fx) + hash(x0 + 1, z0 + 1) * fx;
  return a * (1 - fz) + b * fz;
}
// how far the ground goes down, d metres out from the shore
export const slopeDown = d => 0.2 * Math.min(d, WATER.bank) + 0.85 * smooth(0.3, WATER.bank, d);
export const DEEP = slopeDown(WATER.bank);

// the water of a map as cells. at(x, y): { level (m), wade, tone } of a water cell, else null; shore(x, y): { y (m), tone } of
// ground beside it that may slope into it, else null. Out: where the bed is at any spot (m), and what it is coloured
export function lakeBed({ at, shore }) {
  const reach = Math.ceil(WATER.bank / T);
  const off = (x, z, cx, cy) => Math.hypot(Math.max(cx * T - x, 0, x - (cx + 1) * T), Math.max(cy * T - z, 0, z - (cy + 1) * T));
  return (x, z, level) => {
    let near = Infinity, wade = Infinity, sum = 0, high = 0;
    const tone = [0, 0, 0], c0 = Math.floor((x - 1e-4) / T) - reach, c1 = Math.floor((x + 1e-4) / T) + reach, r0 = Math.floor((z - 1e-4) / T) - reach, r1 = Math.floor((z + 1e-4) / T) + reach;
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      const d = off(x, z, cx, cy);
      if (d > WATER.bank) continue;
      const w = at(cx, cy);
      if (w) { if (w.wade && Math.abs(w.level - level) < 0.01) wade = Math.min(wade, d); continue; }
      const s = shore(cx, cy);
      if (!s || Math.abs(s.y - level - WATER.sunk) > WATER.step) continue;
      const k = (1 - d / WATER.bank) ** 2 / (d * d + 0.02);
      near = Math.min(near, d); sum += k; high += s.y * k;
      for (let i = 0; i < 3; i++) tone[i] += s.tone[i] * k;
    }
    const rough = (wavy(x * 0.9, z * 0.9) * 0.65 + wavy(x * 2.3 + 9, z * 2.3) * 0.35 - 0.5) * 1.1, out = d => Math.max(0, d + rough * Math.min(1, d / 0.7) * Math.max(0, 1 - d / WATER.bank));
    const top = level + WATER.sunk;
    let y = top - DEEP;
    if (near < Infinity) y = top + (sum ? high / sum - top : 0) * (1 - smooth(0, 0.8, near)) - slopeDown(out(near));
    if (wade < Infinity) y = Math.max(y, top - WATER.wade - slopeDown(out(wade)));
    return { y, near, tone: sum ? tone.map(v => v / sum) : null };
  };
}

const PARS = `
uniform float rich, richTime, richOpen;
uniform vec3 richSunAt, richSun, richSky, richLow;
uniform sampler2D richNoise;
// water that is moved just now (waves.js): its surface, depth, foam and ice at each node, the first node, whether there is any
uniform highp sampler2D live;
uniform vec2 liveAt;
uniform int liveOn;
bool moved(vec2 p, out vec4 w) {
  w = vec4(0.0);
  if (liveOn < 1) return false;
  vec2 g = p / ${WAVES.cell} - liveAt;
  if (any(lessThan(g, vec2(0.0))) || any(greaterThan(g, vec2(${WAVES.n - 1}.0)))) return false;
  w = texelFetch(live, ivec2(g + 0.5), 0);
  return true;
}
`;
const BED_VERT = ['attribute float level;\nvarying float vUnder;', 'vUnder = level - position.y;'];
// (its colour is the drawing of the ground it goes down from, pixel by pixel; under the water that is lost in silt)
const BED = `
if (vUnder > 300.0) discard;
vec3 bedAt = cameraPosition + vBsView * mat3(viewMatrix);
{
  vec3 drawn = diffuseColor.rgb, silt = vColor;
  // (grass ends at the edge of the bank, in bare earth)
  float green = smoothstep(1.0, 1.25, drawn.g / max(drawn.r, 0.01));
  float grain = texture2D(richNoise, bedAt.xz * 0.9).r * 0.6 + texture2D(richNoise, bedAt.zx * 2.7).g * 0.4;
  silt *= 0.74 + 0.52 * grain;
  // (pebbles; wet and dark where the water has just been)
  float pebble = smoothstep(0.66, 0.74, texture2D(richNoise, bedAt.xz * 1.7 + 0.37).g);
  silt = mix(silt, vec3(dot(silt, vec3(0.333))) * 1.5, pebble * 0.45);
  diffuseColor.rgb = mix(drawn, silt, smoothstep(mix(0.05, -0.1, green), mix(0.5, 0.0, green), vUnder + (grain - 0.5) * mix(0.5, 0.12, green)));
  float reach = vUnder + (texture2D(richNoise, bedAt.xz * 0.23).g - 0.5) * 0.06;
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.60, 0.57, 0.55), smoothstep(-0.06, 0.0, reach));
}
`;
// light in moving lines, where the water over it is not deep
const CAUSTIC = `
vec4 over; float soaked = moved(bedAt.xz, over) ? (over.y > 0.03 ? over.x - bedAt.y : -1.0) : vUnder;
if (soaked > 0.0) {
  vec2 p = bedAt.xz * 0.34;
  float a = texture2D(richNoise, p + vec2(richTime * 0.021, richTime * 0.013)).r, b = texture2D(richNoise, p * 1.27 - vec2(richTime * 0.017, -richTime * 0.02)).g;
  float net = pow(1.0 - min(1.0, abs(a - b) * 5.5), 4.0);
  totalEmissiveRadiance += diffuseColor.rgb * richSun * net * 0.55 * richOpen * smoothstep(0.0, 0.12, soaked) * exp(-soaked * 1.3);
}
`;
const TOP_VERT = ['attribute float bed;\nvarying float vDeep;', 'vDeep = position.y - bed;'];
// (its nodes stand where the water is just now)
const LIVE_VERT = [`uniform highp sampler2D live;\nuniform vec2 liveAt;\nuniform float stand;\nvarying float vDeep, vHigh, vFoam, vIce;\nvarying vec2 vLean;`, `
{
  ivec2 o = ivec2(position.xz + 0.5);
  vec4 w = texelFetch(live, o, 0), a = texelFetch(live, max(o - ivec2(1, 0), ivec2(0)), 0), b = texelFetch(live, min(o + ivec2(1, 0), ivec2(${WAVES.n - 1})), 0),
    c = texelFetch(live, max(o - ivec2(0, 1), ivec2(0)), 0), d = texelFetch(live, min(o + ivec2(0, 1), ivec2(${WAVES.n - 1})), 0);
  transformed = vec3((position.x + liveAt.x) * ${WAVES.cell}, w.x, (position.z + liveAt.y) * ${WAVES.cell});
  vDeep = w.y; vFoam = w.z; vIce = w.w; vHigh = w.x - stand;
  vLean = clamp(vec2(a.x - b.x, c.x - d.x) / ${(WAVES.cell * 2).toFixed(3)}, -1.6, 1.6);
}`];
export const RINGS = 14;
const TOP_PARS = `${PARS}
// rings going out from what fell in: x, z, when, how hard
uniform vec4 ring[${RINGS}];
uniform int ringCount;
varying float vDeep;
uniform float murk;
#ifdef LIVE
varying float vHigh, vFoam, vIce;
varying vec2 vLean;
#endif
uniform sampler2D mirror;
uniform mat4 mirrorFrom;
uniform float mirrorOn, mirrorAt;
float swell(vec2 p) {
  return texture2D(richNoise, p * 0.055 + vec2(richTime * 0.007, richTime * 0.004)).r * 1.5
    + texture2D(richNoise, p.yx * 0.16 - vec2(richTime * 0.012, richTime * 0.018)).g * 0.62
    + texture2D(richNoise, p * 0.47 + vec2(-richTime * 0.031, richTime * 0.024)).r * 0.2;
}
`;
const TOP = `
{
  vec3 at = cameraPosition + vBsView * mat3(viewMatrix), eye = cameraPosition - at;
  #ifdef LIVE
  if (vDeep < 0.012) discard;
  #else
  vec4 there;
  if (vDeep < 0.012 || moved(at.xz, there)) discard;
  #endif
  float away = length(eye); eye /= away;
  // (far off its small waves are too fine to see one by one, and would only glitter)
  float calm = 1.0 / (1.0 + away * 0.045), e = 0.07 + away * 0.006, deep = max(0.0, vDeep);
  float h = swell(at.xz), hx = swell(at.xz + vec2(e, 0.0)), hz = swell(at.xz + vec2(0.0, e));
  vec3 n = normalize(vec3(vec2(h - hx, h - hz) / e * 0.13 * calm * (0.35 + 0.65 * smoothstep(0.0, 0.5, deep)), 1.0).xzy);
  float broken = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    if (i >= ringCount) break;
    float t = richTime - ring[i].z;
    if (t < 0.0 || t > 5.0 || ring[i].w == 0.0) continue;
    vec2 from = at.xz - ring[i].xy; float d = length(from), front = d - t * 1.5;
    if (front > 0.6) continue;
    float high = ring[i].w * exp(-t * 0.9) * exp(-front * front * (front > 0.0 ? 9.0 : 1.4)) / (0.7 + d * 0.5) * smoothstep(0.0, 0.12, deep);
    n.xz += from / max(d, 0.02) * sin(front * 17.0) * high * 0.6;
    broken += high * smoothstep(0.55, 1.0, cos(front * 17.0)) * exp(-t * 1.6);
  }
  #ifdef LIVE
  n = vec3(n.xz / max(n.y, 0.2) * (1.0 - 0.8 * vIce) + vLean, 1.0).xzy;
  #endif
  n = normalize(n);
  float facing = max(dot(n, eye), 0.0), fresnel = 0.02 + 0.98 * pow(1.0 - facing, 5.0);
  fresnel *= mix(1.0, 0.72, smoothstep(10.0, 60.0, away));
  vec3 back = reflect(-eye, n); back.y = abs(back.y);
  vec3 seen = mix(richLow, richSky, pow(clamp(back.y, 0.0, 1.0), 0.55));
  #ifdef LIVE
  // (what stands up is no mirror)
  float flatly = (1.0 - smoothstep(0.03, 0.5, abs(at.y - mirrorAt))) * (1.0 - smoothstep(0.1, 0.7, length(vLean)));
  #else
  float flatly = step(abs(at.y - mirrorAt), 0.06);
  #endif
  if (mirrorOn > 0.5 && flatly > 0.0) {
    vec4 q = mirrorFrom * vec4(at, 1.0);
    vec2 uv = q.xy / q.w + n.xz * vec2(0.55, 0.9) * min(1.0, 3.0 / away + 0.12);
    // (small waves draw what is mirrored out up and down)
    float smear = 0.012 + 0.02 * min(1.0, 6.0 / away);
    vec3 m = vec3(0.0);
    for (int i = -2; i <= 2; i++) m += texture2D(mirror, clamp(uv + vec2(float(i) * n.x * 0.05, float(i) * 0.5 * smear), 0.002, 0.998)).rgb * (i == 0 ? 0.28 : abs(float(i)) < 1.5 ? 0.22 : 0.14);
    seen = mix(seen, mix(m / 12.92, pow((m + 0.055) / 1.055, vec3(2.4)), step(0.04045, m)), flatly);
  }
  seen = mix(outgoingLight, seen, 0.12 + 0.88 * richOpen);
  // (light is lost on the way down and back)
  float dim = 1.0 - exp(-deep * murk * (0.75 + 0.55 / max(0.25, facing)));
  // foam where it runs up the shore
  float lap = 0.5 + 0.5 * sin(richTime * 0.9 + texture2D(richNoise, at.xz * 0.05).r * 14.0), line = deep - 0.035 - 0.035 * lap;
  float froth = texture2D(richNoise, at.xz * 0.8 + vec2(richTime * 0.02, 0.0)).g * 0.6 + texture2D(richNoise, at.zx * 2.1 - richTime * 0.03).r * 0.4;
  float foam = (1.0 - smoothstep(0.0, 0.05, abs(line))) * smoothstep(0.42, 0.72, froth) * 0.55 * (murk > 2.0 ? 0.4 : 1.0);
  foam = clamp(foam + min(broken, 0.32) * smoothstep(0.45, 0.8, froth), 0.0, 1.0);
  float edge = smoothstep(0.0, 0.035, deep);
  #ifdef LIVE
  // white water: in flecks and threads where there is little of it, then a sheet
  float fleck = texture2D(richNoise, at.xz * 0.42 + n.xz * 0.2 - richTime * 0.02).r * 0.5 + texture2D(richNoise, at.zx * 1.35 + richTime * 0.03).g * 0.35 + texture2D(richNoise, at.xz * 3.7).r * 0.15;
  float white = vFoam * (0.35 + 0.65 * smoothstep(0.03, 0.3, deep)) + 0.55 * smoothstep(0.1, 0.4, vFoam) * smoothstep(0.02, 0.06, deep) * (1.0 - smoothstep(0.1, 0.34, deep));
  foam = clamp(max(foam, smoothstep(0.8 - 0.5 * white, 1.02 - 0.42 * white, fleck) * min(1.0, white * 1.4)), 0.0, 0.94) * (1.0 - vIce);
  #endif
  vec3 body = outgoingLight * (1.02 + 0.2 * h), lit = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.02));
  vec3 glint = richSun * pow(max(dot(reflect(-eye, n), richSunAt), 0.0), 220.0) * 2.2 * richOpen;
  float through = (1.0 - dim) * (1.0 - fresnel) * (1.0 - foam), alpha = 1.0 - through;
  vec3 all = (body * dim * (1.0 - fresnel) + seen * fresnel) * (1.0 - foam) + min(lit, vec3(1.0)) * 0.86 * foam;
  #ifdef LIVE
  {
    float sunny = 0.62 + 0.38 * dot(n, normalize(richSunAt)) / max(0.3, richSunAt.y);
    // (light comes through what stands thin against it)
    vec3 clear = body * 1.35 + vec3(0.015, 0.05, 0.05) * richOpen;
    body = mix(body, clear, smoothstep(0.1, 1.4, vHigh));
    all = (body * dim * (1.0 - fresnel) * mix(1.0, sunny, 0.8) + seen * fresnel) * (1.0 - foam) + min(lit, vec3(1.0)) * vec3(0.84, 0.89, 0.91) * (0.66 + 0.5 * fleck) * foam * mix(1.0, sunny, 0.8);
    // frozen as it stood: white within, clear at its edges, with cracks
    float vein = abs(texture2D(richNoise, at.xz * 0.31).r - texture2D(richNoise, at.zx * 0.27 + 0.4).g), crack = 1.0 - smoothstep(0.0, 0.022, vein), cloud = texture2D(richNoise, at.xz * 0.7).g;
    vec3 ice = min(lit, vec3(1.0)) * mix(vec3(0.40, 0.62, 0.72), vec3(0.80, 0.91, 0.96), clamp(cloud * 0.9 + crack * 0.6, 0.0, 1.0)) * mix(1.0, sunny, 0.8) + seen * fresnel * 0.6;
    float cold = smoothstep(0.05, 0.35, vIce);
    all = mix(all, ice, cold * 0.93); alpha = mix(alpha, 1.0, cold * 0.93);
  }
  #endif
  outgoingLight = all / max(alpha, 0.004) + glint / max(alpha, 0.2);
  diffuseColor.a = alpha * edge;
}
`;
const uniformsOf = ['rich', 'richTime', 'richOpen', 'richSunAt', 'richSun', 'richSky', 'richLow', 'richNoise'];
function dressed(mat, { vert, pars, cuts, extra = {}, key }) {
  mat.onBeforeCompile = shader => {
    for (const n of uniformsOf) shader.uniforms[n] = RICH[n];
    Object.assign(shader.uniforms, extra);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${vert[0]}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert[1]}`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${pars}`);
    for (const [where, text] of cuts) shader.fragmentShader = shader.fragmentShader.replace(where, text);
  };
  mat.customProgramCacheKey = () => key;
  return worldFx(mat, 'map');
}

// what a water tile is coloured: null where it is no water to look into - a black drop, lava
export function toneOf(px) {
  if (!px) return null;
  let r = 0, g = 0, b = 0, a = 0;
  for (let i = 0; i < px.length; i += 4) { const k = px[i + 3] / 255; r += px[i] * k; g += px[i + 1] * k; b += px[i + 2] * k; a += k; }
  if (a < px.length / 4 * 0.9) return null;
  r /= a; g /= a; b /= a;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  return lum < 13 || (r > 1.6 * Math.max(b, 1) && r > g * 1.35 && lum > 62) ? null : [r, g, b];
}

// the banks' drawings in one sheet: each cell's is that of the ground nearest each pixel of it, the line between two uneven
function bankSheet(banks) {
  const pad = 2, S = TS + pad * 2, cols = Math.max(1, Math.ceil(Math.sqrt(banks.length))), rows = Math.ceil(banks.length / cols), canvas = document.createElement('canvas');
  canvas.width = cols * S; canvas.height = rows * S;
  const g = canvas.getContext('2d'), im = g.createImageData(S, S);
  banks.forEach((b, n) => {
    im.data.fill(255);
    if (b) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const x = i - pad, y = j - pad, [ax, ay] = b.near.length > 1 ? aside(b.x * TS + x + 0.5, b.y * TS + y + 0.5) : [0, 0];
      let best = Infinity, px = null;
      for (const [sx, sy, p] of b.near) { const d = Math.hypot(Math.max(sx - x - ax, 0, x + ax - sx - TS), Math.max(sy - y - ay, 0, y + ay - sy - TS)); if (d < best) { best = d; px = p; } }
      const q = ((y + TS) % TS * TS + (x + TS) % TS) * 4, o = (j * S + i) * 4;
      if (px[q + 3] > 100) { im.data[o] = px[q]; im.data[o + 1] = px[q + 1]; im.data[o + 2] = px[q + 2]; }
    }
    g.putImageData(im, n % cols * S, Math.floor(n / cols) * S);
  });
  return { canvas, uv: (n, u, v) => [(n % cols * S + pad + u * TS) / canvas.width, 1 - (Math.floor(n / cols) * S + pad + v * TS) / canvas.height] };
}

export const floodBasin = (water, land, banks) => connected(water, land, banks, WATER.sunk);

// Share vertices within each pool tile. Sample at the same resolution as
// the ground, including narrow cuts between two coarse blast craters.
function poolDetail(land, { x, y, floor, n, level }) {
  const grid = land.tile(x, y).h;
  if (!grid || floor + grid[FINE * FINE / 2 + FINE / 2] >= level - 3) return n;
  for (let i = 0; i < grid.length; i++) if (floor + grid[i] >= level - 0.1) return n;
  return Math.max(land.h((x+1)*FINE,y*FINE), land.h(x*FINE,(y+1)*FINE),
    land.h((x+1)*FINE,(y+1)*FINE)) + floor < level - 0.1 ? 1 : n;
}

// Size the buffers once per water material. Keep the comparisons at full
// precision so a shoreline exactly on a grid sample keeps the same triangles.
function poolTile(b, land, { x, y, floor, level, source }, n) {
  const start = b.used, step = FINE / n, grid = land.tile(x,y).h;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const height = i < n && j < n && grid ? grid[j * step * FINE + i * step] :
      land.h(x * FINE + i * step, y * FINE + j * step);
    const bed = floor + height, k = b.used++, p = k * 3;
    b.pos[p] = (x + i/n) * T; b.pos[p+1] = level; b.pos[p+2] = (y + j/n) * T;
    b.nor[p+1] = 1;
    b.col[p] = source.tone[0]; b.col[p+1] = source.tone[1]; b.col[p+2] = source.tone[2];
    b.lvl[k] = bed;
    b.wet[k] = +(bed <= level + 0.02);
    if (i && j) {
      const a = start + (j - 1) * (n + 1) + i - 1, c = a + n + 1;
      if (b.wet[a] || b.wet[a+1] || b.wet[c] || b.wet[k]) {
        const f = b.count;
        b.idx[f] = a; b.idx[f+1] = c; b.idx[f+2] = a+1;
        b.idx[f+3] = a+1; b.idx[f+4] = c; b.idx[f+5] = c+1;
        b.count += 6;
      }
    }
  }
}

export class Water {
  // beyond(x, y): what lies past the map's edge there - { y, tone } ground, 'water', or null
  // ground(x, y): the whole drawing of what lies there (borders.js), or null
  constructor(mesh, grid, { pixels, ground = null, beyond = () => null, loops = false, renderer = null } = {}) {
    this.renderer = renderer; this.hidden = []; this.levels = []; this.frame = 0; this.group = null; this.sides = [];
    const { w, h } = grid, cells = new Map(), key = (x, y) => x + y * w, inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
    for (const c of mesh.waters || []) {
      const tone = toneOf(c.pixels);
      if (tone) cells.set(key(c.x, c.y), { ...c, level: c.wade ? c.y0 - WATER.sunk : c.y0, tone });
    }
    this.count = cells.size; this.byCell = cells; this.open = [];
    // Grid nodes and the volume solver's half-step centres are distinct.
    // Pack only authored water, never the whole map or its dry envelope.
    if (WATER.parts === 4 && cells.size <= 1024) {
      let slot = 0;
      for (const c of cells.values()) { c.depthSlot = slot; slot += 32; }
      this.depthSlots = slot;
    }
    if (!cells.size) return;
    const mean = px => { if (!px) return [104, 96, 78]; let s = [0, 0, 0], n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 100) { n++; for (let j = 0; j < 3; j++) s[j] += px[i + j]; } return n ? s.map(v => v / n) : [104, 96, 78]; };
    const shores = new Map(), rim = new Map();
    const at = (x, y) => {
      if (inside(x, y)) return cells.get(key(x, y)) || null;
      const k = `${x},${y}`;
      if (!rim.has(k)) { const c = beyond(x, y) === 'water' && cells.get(key(Math.min(w - 1, Math.max(0, x)), Math.min(h - 1, Math.max(0, y)))); rim.set(k, c || null); }
      return rim.get(k);
    };
    const shore = (x, y) => {
      if (!inside(x, y)) { const b = beyond(x, y); return b && b !== 'water' ? b : null; }
      const k = key(x, y);
      if (!shores.has(k)) shores.set(k, cells.has(k) || mesh.isSolid(x, y) || mesh.isPit(x, y) ? null : { y: mesh.floorAt(x, y) * T, tone: mean(pixels(x, y)), px: ground?.(x, y)?.px || pixels(x, y) });
      return shores.get(k);
    };
    const bed = lakeBed({ at, shore }), N = WATER.parts, seen = new Map();
    // (the same spot is the same height whichever cell asks, so that no crack shows between them)
    const spot = (gx, gz, level) => {
      const k = `${gx},${gz},${level.toFixed(2)}`;
      if (!seen.has(k)) seen.set(k, bed(gx * T / N, gz * T / N, level));
      return seen.get(k);
    };
    const bot = { pos: [], nor: [], col: [], lvl: [], uv: [], idx: [] }, tops = new Map(), c = new THREE.Color(), n = new THREE.Vector3();
    const srgb = t => { c.setRGB(t[0] / 255, t[1] / 255, t[2] / 255, THREE.SRGBColorSpace); return [c.r, c.g, c.b]; };
    const silt = (tone, near, under, water) => {
      // (the shore's own ground, then earth, then what is seen of the deep)
      const a = tone || [96, 86, 68], k = smooth(-0.02, 0.22, under), l = (a[0] + a[1] + a[2]) / 3, earth = [l * 0.35 + 78, l * 0.3 + 64, l * 0.2 + 46], d = smooth(0.4, 1.3, under) * 0.5;
      return srgb(a.map((v, i) => (v * (1 - k * 0.8) + earth[i] * k * 0.8) * (1 - d) + water[i] * 0.7 * d));
    };
    // (slot, u, v: where in the sheet of the banks' drawings; slot 0 is plain)
    const place = (b, p, normal, tone, level, at = null) => { b.pos.push(...p); b.nor.push(...normal); b.col.push(...tone); b.lvl.push(level); if (b.uv) b.uv.push(at || [0, 0.5, 0.5]); return b.pos.length / 3 - 1; };
    const banks = [null], bankOf = (x, y, level) => {
      const near = [];
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const s = !at(x + dx, y + dy) && shore(x + dx, y + dy); if (s?.px && Math.abs(s.y - level - WATER.sunk) <= WATER.step) near.push([dx * TS, dy * TS, s.px]); }
      return near.length ? banks.push({ x, y, near }) - 1 : 0;
    };
    this.spots = new Map(); this.plain = new Map(); this.parts = N; this.w = w; this.h = h;
    const same = (a, l) => a && Math.abs(a.level - l) < 0.01;
    for (const cell of cells.values()) {
      const { x, y, level, tone } = cell;
      if (!this.levels.some(l => Math.abs(l - level) < 0.01)) this.levels.push(level);
      const murky = tone[2] < Math.max(tone[0], tone[1]) * 1.02, kind = `${murky ? 'm' : 'c'}`;
      const top = tops.get(kind) || tops.set(kind, { pos: [], nor: [], col: [], lvl: [], idx: [], murky }).get(kind);
      const R = Math.ceil(WATER.bank / T);
      let plain = true;
      for (let dy = -R; dy <= R && plain; dy++) for (let dx = -R; dx <= R; dx++) { const o = at(x + dx, y + dy); if (!same(o, level) || o.wade) { plain = false; break; } }
      const k = plain ? 1 : N, step = N / k, body = srgb(tone);
      cell.top=top; cell.first=top.lvl.length;
      const ids = [], tid = [], slot = plain ? 0 : bankOf(x, y, level);
      if (plain) this.plain.set(key(x, y), bot.pos.length / 3); else this.spots.set(key(x, y), { level, wade: cell.wade, first: bot.pos.length / 3, y: [], near: [], tone: body, kind });
      for (let j = 0; j <= k; j++) for (let i = 0; i <= k; i++) {
        const gx = x * N + i * step, gz = y * N + j * step, X = gx * T / N, Z = gz * T / N;
        if (plain) { ids.push(place(bot, [X, level + WATER.sunk - DEEP, Z], [0, 1, 0], silt(null, 9, DEEP, tone), level)); tid.push(place(top, [X, level, Z], [0, 1, 0], body, level + WATER.sunk - DEEP)); continue; }
        const s = spot(gx, gz, level);
        n.set(spot(gx - 1, gz, level).y - spot(gx + 1, gz, level).y, 2 * T / N, spot(gx, gz - 1, level).y - spot(gx, gz + 1, level).y).normalize();
        const mine = this.spots.get(key(x, y)); mine.y.push(s.y); mine.near.push(s.near); if (s.tone && !(mine.off < s.near)) { mine.off = s.near; mine.ground = s.tone; }
        ids.push(place(bot, [X, s.y, Z], n.toArray(), silt(s.tone, s.near, level - s.y, tone), level, [slot, i / k, j / k]));
        mine.top ??= [top, top.pos.length / 3];
        tid.push(place(top, [X, level, Z], [0, 1, 0], body, s.y));
      }
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = j * (k + 1) + i, q = [a, a + k + 1, a + 1, a + 1, a + k + 1, a + k + 2]; bot.idx.push(...q.map(v => ids[v])); top.idx.push(...q.map(v => tid[v])); }
      // where a wall or a drop is beside it, the face going down
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const s = shore(x + dx, y + dy);
        if (same(at(x + dx, y + dy), level) || (s && Math.abs(s.y - level - WATER.sunk) <= WATER.step)) continue;
        const X0 = (x + (dx > 0 ? 1 : 0)) * T, Z0 = (y + (dy > 0 ? 1 : 0)) * T, X1 = dx ? X0 : X0 + T, Z1 = dy ? Z0 : Z0 + T;
        const dark = srgb(mean(inside(x + dx, y + dy) ? pixels(x + dx, y + dy) : null).map(v => v * 0.55 + 14)), q = [];
        for (const [X, Y, Z] of [[X0, level + 0.1, Z0], [X1, level + 0.1, Z1], [X0, level - DEEP - 0.3, Z0], [X1, level - DEEP - 0.3, Z1]]) q.push(place(bot, [X, Y, Z], [-dx, 0.4, -dy], dark, level + 9));
        bot.idx.push(q[0], q[2], q[1], q[1], q[2], q[3]);
      }
    }
    const built = (b, name) => {
      const g = new THREE.BufferGeometry();
      const attr = (a, n) => a instanceof Float32Array ? new THREE.BufferAttribute(a, n) : new THREE.Float32BufferAttribute(a, n);
      g.setAttribute('position', attr(b.pos, 3)); g.setAttribute('normal', attr(b.nor, 3));
      g.setAttribute('color', attr(b.col, 3)); g.setAttribute(name, attr(b.lvl, 1));
      g.setIndex(ArrayBuffer.isView(b.idx) ? new THREE.BufferAttribute(b.idx, 1) : b.idx);
      if (b.uv?.length) g.setAttribute('uv', attr(ArrayBuffer.isView(b.uv) ? b.uv : b.uv.flat(), 2));
      return g;
    };
    this.built = built;
    const sheet = bankSheet(banks);
    bot.uv = bot.uv.map(a => sheet.uv(...a)); this.blank = sheet.uv(0, 0.5, 0.5);
    this.uniforms = { richTime: { value: 0 }, mirror: { value: null }, mirrorFrom: { value: new THREE.Matrix4() }, mirrorOn: { value: 0 }, mirrorAt: { value: 0 }, ringCount: { value: 0 }, ring: { value: Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)) } };
    this.group = new THREE.Group(); this.group.name = 'water';
    // water that is moved (waves.js): one patch of nodes, drawn where its data says, and what is dug out of the bed
    this.waves = new Waves(); this.waves.useGPU = true; this.strikes = []; this.cellAt = at; this.shoreAt = shore; this.meshes = mesh; this.silt = silt; this.hollow = new Map(); this.sunk = new Map();
    const sheet2 = new THREE.DataTexture(this.waves.data, WAVES.n, WAVES.n, THREE.RGBAFormat, THREE.FloatType);
    this.uniforms.live = { value: sheet2 }; this.uniforms.liveAt = { value: new THREE.Vector2() }; this.uniforms.liveOn = { value: 0 };
    this.bedMat = dressed(new THREE.MeshLambertMaterial({ map: pixelTexture(sheet.canvas), vertexColors: true, side: THREE.DoubleSide }), { vert: BED_VERT, pars: `${PARS}varying float vUnder;`, extra: this.uniforms, key: 'lake-bed',
      cuts: [['#include <map_fragment>', `#include <map_fragment>\n${RELIEF}`], ['#include <color_fragment>', BED], ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${CAUSTIC}`]] });
    this.topMats = new Map([[false, this.surface(false)], [true, this.surface(true)]]);
    this.bedMesh = this.add(built(bot, 'level'), this.bedMat, false);
    for (const t of tops.values()) t.mesh = this.add(built(t, 'bed'), this.topMats.get(t.murky), true);
    this.tops = tops;
    this.addLive();
    this.lakes=lakesOf(this, DEEP-WATER.sunk, loops);
    this.waves.conserve=this.lakes.some(l=>!l.open);
    this.float(mesh, cells);
    // These interpolation weights depend only on the authored bank.
    // Prepare small shores while loading instead of on the first flood.
    if (this.depthSlots) for (const [id,bank] of this.spots) {
      const c = cells.get(id), weights = bank.columnWeights = new Float64Array(16);
      for (let j=0;j<4;j++) for (let i=0;i<4;i++) {
        weights[j*4+i] = this.lay((c.x+(i+.5)/4)*T,(c.y+(j+.5)/4)*T).k;
      }
    }
    if (cells.size) this.practise();
    for (const cell of cells.values()) for (const p of cell.parts) { hidePart(p); this.hidden.push(p); }
  }
  surface(murky) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true });
    return dressed(mat, { vert: TOP_VERT, pars: TOP_PARS, cuts: [['#include <opaque_fragment>', `${TOP}\n#include <opaque_fragment>`]], extra: { ...this.uniforms, murk: { value: murky ? 3.6 : 1.25 } }, key: 'lake-top' });
  }
  // (gone through once behind the loading screen, or the first blow of all would hold the picture up)
  practise() {
    if (Water.practised) return;
    Water.practised = true;
    const w = new Waves();
    w.begin(0, 0, (x, z) => (Math.hypot(x, z) < 12 ? { bed: -1.4 + 0.02 * x, level: 0 } : { bed: 0.1 }));
    w.press({ x: 0, z: 0, r: 5, head: 20, for: 0.2, swirl: 2 });
    for (let i = 0; i < 24; i++) w.update(WAVES.step * 1.01);
    w.freeze(0, 0, 4); w.update(WAVES.step * 1.01);
    // Warm the aligned shore reader on private arrays. A first strike
    // otherwise takes the generic dry path through JIT compilation too.
    const c = this.cells[0];
    if (!this.meshes.isSolid || !this.meshes.isPit || !this.meshes.floorAt) return;
    w.stop();
    w.begin((c.x+0.5)*T,(c.y+0.5)*T,this.probe());
  }
  addLive() {
    const n = WAVES.n, g = new THREE.BufferGeometry(), pos = new Float32Array(n * n * 3), nor = new Float32Array(n * n * 3), idx = new Uint16Array((n - 1) * (n - 1) * 6);
    for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k += 3) { pos[k] = i; pos[k + 2] = j; nor[k + 1] = 1; }
    for (let j = 0, k = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.set((i + j) % 2 ? [a, a + n, a + 1, a + 1, a + n, a + n + 1] : [a, a + n + 1, a + 1, a, a + n, a + n + 1], k); k += 6; }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    // (there from the start, though as good as nothing of it is drawn: its shader is made with the map's)
    g.setDrawRange(0, 3);
    const mat = new THREE.MeshLambertMaterial({ transparent: true });
    mat.defines = { LIVE: '' };
    this.liveOwn = { murk: { value: 1.25 }, stand: { value: 0 } };
    dressed(mat, { vert: LIVE_VERT, pars: TOP_PARS, cuts: [['#include <opaque_fragment>', `${TOP}\n#include <opaque_fragment>`]], extra: { ...this.uniforms, ...this.liveOwn }, key: 'lake-live' });
    this.liveMat = mat; this.liveMesh = this.add(g, mat, true); this.liveMesh.frustumCulled = false; this.liveMesh.name = 'waves';
  }
  add(geometry, material, top) {
    const m = new THREE.Mesh(geometry, material);
    m.receiveShadow = true;
    // (before all else one sees through: a glow or a spark over it is drawn on it, not under)
    if (top) m.renderOrder = -1;
    this.group.add(m);
    return m;
  }
  // ---- ground blown open beside it (craters.js, combat/breach.js) -------------------------------------------
  // the bank at a spot (m): { y, k, level } - k: how much of a dip shows there, none far out - or null where there is none
  hasBank(x, z) {
    if (!this.group) return false;
    const cx = Math.floor(x / T), cy = Math.floor(z / T);
    return cx >= 0 && cy >= 0 && cx < this.w && cy < this.h && this.spots.has(cx + cy * this.w);
  }
  lay(x, z) {
    if (!this.group) return null;
    const cx = Math.floor(x / T), cy = Math.floor(z / T), s = cx >= 0 && cy >= 0 && cx < this.w && cy < this.h && this.spots.get(cx + cy * this.w);
    if (!s) return null;
    // (as its triangles are laid)
    const N = this.parts, u = (x / T - cx) * N, v = (z / T - cy) * N, i = Math.min(N - 1, Math.floor(u)), j = Math.min(N - 1, Math.floor(v)), a = u - i, b = v - j, n = N + 1;
    const mix = l => { const p = l[j * n + i], q = l[j * n + i + 1], r = l[(j + 1) * n + i], t = l[(j + 1) * n + i + 1]; return a + b <= 1 ? p + (q - p) * a + (r - p) * b : t + (r - t) * (1 - a) + (q - t) * (1 - b); };
    const near = Math.min(9, mix(s.boundedNear ??= s.near.map(d => Math.min(d, 9))));
    return { y: mix(s.y), k: 1 - smooth(1.1, 2.4, near), near, level: s.level, wade: s.wade, ground: s.ground };
  }
  // the water at any spot: { level, y } - y: its bed - or null; a crater it ran into is water too
  at(x, z) {
    // Authored water always passes the shoreline test. In that case a
    // live wave already has the exact bed and we can skip bank interpolation.
    // Flooded craters must still pass lying() even inside the wave grid.
    let authored = false;
    if (this.group && this.byCell) {
      if (x < 0 || z < 0 || x >= this.w * T || z >= this.h * T) return null;
      const id = Math.floor(x / T) + Math.floor(z / T) * this.w;
      authored = this.byCell.has(id);
      if (!authored && !this.flooded?.has(id)) return null;
    }
    let o = authored ? null : this.lying(x, z);
    if (!authored && !o) return null;
    const w = this.waves.on && this.waves.at(x, z);
    if (w) {
      const level = Math.max(w.level, w.y);
      if (!(level > w.y + WAVES.film)) return null;
      if (!o) return w;
      o.level = level; o.y = w.y;
      o.vx = w.vx; o.vz = w.vz; o.ice = w.ice;
      return o;
    }
    o ||= this.lying(x, z);
    if (this.strikes.length) o.y -= this.deeper(x, z);
    return o.level > o.y + WAVES.film ? o : null;
  }
  // ... and where it is when nothing moves it
  still(x, z) {
    const o = this.lying(x, z);
    if (o && this.strikes.length) o.y -= this.deeper(x, z);
    return o;
  }
  lying(x, z) {
    if (!this.group) return null;
    if(x<0 || z<0 || x>=this.w*T || z>=this.h*T) return null;
    const c=this.byCell.get(Math.floor(x/T)+Math.floor(z/T)*this.w);
    const b = this.lay(x, z);
    if (b) {
      const drop = this.bankLand ? this.bankLand.at(x, z) : this.dug ? dip(this.craters, x, z) : 0;
      return { level: surfaceOf(c), y: b.y + drop * b.k };
    }
    if (c) return { level: surfaceOf(c), y: c.level + WATER.sunk - DEEP };
    const pool = this.flooded?.get(Math.floor(x / T) + Math.floor(z / T) * this.w);
    if (pool && x >= 0 && z >= 0 && x < this.w * T && z < this.h * T) {
      const y = pool.floor + (this.bankLand || landOf(this.craters)).at(x, z);
      if (y < pool.level) return { level: pool.level, y, pool: true, opened: pool.opened };
    }
    return null;
  }
  // rings from (x, z), force 0-1
  ripple(x, z, force = 0.5) {
    const u = this.uniforms;
    if (!u) return;
    const i = this.rung = ((this.rung ?? -1) + 1) % RINGS;
    if (this.waves.on && force > 0.2) this.waves.press({ x, z, r: 0.45 + 0.35 * force, head: 5 * force, for: 0.07 });
    u.ring.value[i].set(x, z, u.richTime.value, force); u.ringCount.value = Math.max(u.ringCount.value, i + 1);
  }
  // where reeds stand: [{ x, z, y }] in the shallows, in clumps. thick(x, z): 0-1
  reeds(thick, dice) {
    const out = [];
    for (const [id, s] of this.spots) for (let k = 0; k < 26; k++) {
      const cx = id % this.w, cy = (id / this.w) | 0, x = (cx + dice(cx, cy, k * 3 + 300)) * T, z = (cy + dice(cx, cy, k * 3 + 301)) * T, b = this.lay(x, z), under = b.level - b.y;
      if (b.near < 1.5 && under > -0.05 && under < 0.34 && thick(x, z) > 0.62 + 0.3 * dice(cx, cy, k * 3 + 302)) out.push({ x, z, y: b.y });
    }
    return out;
  }
  // Only the lake owns triangles on the wet side. A pending hit can
  // move these vertices without rebuilding pools or recording a strike.
  previewBanks(land, plans) {
    if (!this.group || !this.spots.size) return;
    const ids = new Set();
    for (const c of plans) if (c.shore) {
      const r = spanOf(c) * PIT.rim + T;
      const x1 = Math.min(this.w - 1, Math.floor((c.x + r) / T)), y1 = Math.min(this.h - 1, Math.floor((c.z + r) / T));
      for (let y = Math.max(0, Math.floor((c.z - r) / T)); y <= y1; y++) {
        for (let x = Math.max(0, Math.floor((c.x - r) / T)); x <= x1; x++) {
          const id = x + y * this.w;
          if (this.spots.has(id)) ids.add(id);
        }
      }
    }
    if (!ids.size && !this.pendingBanks) return;
    const touched = this.pendingBanks || new Set();
    for (const id of ids) touched.add(id);
    this.pendingBanks = ids.size ? ids : null;
    this.bankLand = ids.size ? land : null;
    this.moveBanks(land, touched);
  }
  moveBanks(land, ids) {
    const bed = this.bedMesh.geometry.attributes.position, changed = new Set(), n = this.parts + 1;
    for (const id of ids) {
      const s = this.spots.get(id), cx = id % this.w, cy = (id / this.w) | 0;
      const deep = s.top && this.tops.get(s.kind).mesh.geometry.attributes.bed, sunk = this.sunk.get(id);
      // Bank vertices line up exactly with every other terrain sample.
      // The original shore profile is immutable across hits and rewind.
      const weights = s.weights ||= s.near.map(d => 1 - smooth(1.1, 2.4, d));
      const step = FINE / this.parts;
      for (let q = 0; q < s.y.length; q++) {
        let h = s.y[q];
        if (weights[q]) {
          const i = q % n, j = Math.floor(q / n);
          const delta = land.h && Number.isInteger(step)
            ? land.h(cx * FINE + i * step, cy * FINE + j * step)
            : land.at((cx + i / this.parts) * T, (cy + j / this.parts) * T);
          h += delta * weights[q];
        }
        if (sunk) { sunk[q] = h; this.scooped = true; }
        else bed.setY(s.first + q, h);
        if (deep) deep.setX(s.top[1] + q, h);
      }
      if (deep) changed.add(deep);
    }
    if (ids.size) bed.needsUpdate = true;
    for (const a of changed) a.needsUpdate = true;
  }
  // The crater fills only once its edit commits.
  nearBank(id, list) {
    const cx = id % this.w, cy = Math.floor(id / this.w);
    return list.some(c => Math.hypot((cx + 0.5) * T - c.x, (cy + 0.5) * T - c.z) < spanOf(c) * PIT.rim + T);
  }
  basinPlan(craters) {
    if (!this.group || !this.spots.size || this.byCell.size > 12000) return null;
    const list = craters.filter(c => c.shore);
    if (!list.length) return null;
    const banks = [];
    for (const [id, s] of this.spots) if (!s.wade && this.nearBank(id, list)) banks.push([id, s.level]);
    return { banks, water: [...this.byCell.keys()], w: this.w, h: this.h, sunk: WATER.sunk };
  }
  dig(craters, edges = null) {
    if (!this.group || !this.spots.size) return;
    this.reflectedHead = null;
    const known = this.flooded, previous = this.craters || [];
    this.craters = craters;
    // Restrict live solver reads to the changed area on incremental hits.
    // A layout change or a newly connected basin needs the whole patch.
    if (craters.length > previous.length && (!previous.length || craters[previous.length - 1] === previous.at(-1))) {
      for (let i = previous.length; i < craters.length; i++) {
        const c = craters[i];
        this.grew({ x: c.x, z: c.z, r: spanOf(c) * PIT.rim + T });
      }
    } else this.grew();
    const list = craters.filter(c => c.shore), land = landOf(craters), ids = this.pendingBanks || new Set();
    this.bankLand = this.pendingBanks = null;
    if (!list.length && !this.dug && !ids.size) return;
    this.dug = list.length > 0;
    for (const [id, s] of this.spots) {
      const near = this.nearBank(id, list);
      if (near || s.dug) ids.add(id);
      s.dug = near;
    }
    this.moveBanks(land, ids);
    if (edges) {
      this.flooded = new Map();
      for (let i = 0; i < edges.length; i += 2) {
        const id = edges[i], source = this.spots.get(edges[i + 1]);
        const x = id % this.w, y = Math.floor(id / this.w), t = land.tile(x, y);
        this.flooded.set(id, { x, y, floor: t.floor, n: t.n, level: source.level, source });
      }
    } else this.flooded = floodBasin(this, land, ids);
    this.balance(land);
    this.drawPools(land);
    let fresh = false;
    for (const [id, tile] of this.flooded) {
      tile.opened = !known?.has(id);
      if (tile.opened) fresh = true;
    }
    if (fresh || known && known.size !== this.flooded.size) this.grew();
    // A connected pool reappearing in a recorded frame is not a new
    // impulse. Keep the historical grid and reread dirty beds at release.
    if (fresh && !this.playingHistory) {
      const hit = craters.at(-1);
      this.fresh = !hit.half && hit.r > PIT.most ? 'basin' : 'channel';
      this.stir(hit.x, hit.z);
    }
  }
  drawPools(land) {
    if (this.pools) { for (const m of this.pools) { m.removeFromParent(); m.geometry.dispose(); } this.pools = null; }
    const by = new Map();
    this.open = [];
    for (const tile of this.flooded.values()) {
      const kind = tile.source.kind;
      const b = by.get(kind) || by.set(kind, { vertices: 0, indices: 0, used: 0, count: 0 }).get(kind);
      const n = tile.detail = poolDetail(land, tile);
      b.vertices += (n + 1) ** 2;
      b.indices += n * n * 6;
    }
    for (const b of by.values()) {
      b.pos = new Float32Array(b.vertices * 3);
      b.nor = new Float32Array(b.vertices * 3);
      b.col = new Float32Array(b.vertices * 3);
      b.lvl = new Float32Array(b.vertices);
      b.wet = new Uint8Array(b.vertices);
      b.idx = b.vertices > 65535 ? new Uint32Array(b.indices) : new Uint16Array(b.indices);
    }
    for (const tile of this.flooded.values()) {
      const b = by.get(tile.source.kind), start = b.count;
      poolTile(b, land, tile, tile.detail);
      if (b.count > start) this.open.push(tile);
    }
    for (const [kind, b] of by) if (b.count) {
      b.idx = b.idx.subarray(0, b.count);
      const g = this.built(b, 'bed');
      (this.pools ||= []).push(this.add(g, this.topMats.get(this.tops.get(kind).murky), true));
    }
  }
  balance(land) {
    if(!this.lakes) return false;
    const changed=balanceLakes(this,land,DEEP-WATER.sunk);
    if(changed) {
      this.lowered=this.lakes.some(l=>l.surface<l.level-WAVES.film);
      this.grew();
      this.away=true;
      if(this.liveSource) this.liveOwn.stand.value=surfaceOf(this.liveSource);
    }
    // The top, bed shading, reflection and collision must agree even
    // outside the moving wave grid. Never move the actual lake floor.
    const dirty=new Set(), bottom=this.bedMesh.geometry.attributes;
    for(const c of this.cells) {
      const id=c.x+c.y*this.w, bank=this.spots.get(id), hole=this.hollow.has(id);
      const level=surfaceOf(c);
      if(!changed && !hole && !c.wasHole) continue;
      c.wasHole=hole;
      const {position,bed}=c.top.mesh.geometry.attributes;
      const n=bank?this.parts:1, first=bank?bank.first:this.plain.get(id);
      const original = this.sunk.get(id);
      for(let j=0,q=0;j<=n;j++) for(let i=0;i<=n;i++,q++) {
        position.setY(c.first+q,level);
        bottom.level.setX(first+q,level);
        const y=original?.[q]??bottom.position.getY(first+q);
        const cut=hole?this.memo((c.x+i/n)*this.parts,(c.y+j/n)*this.parts):0;
        bed.setX(c.first+q,y-cut);
      }
      dirty.add(c.top.mesh.geometry);
      for(const pad of c.pads||[]) {
        const a=pad.geometry.attributes.position;
        for(let i=0;i<4;i++) a.setY(pad.start+i,level+.012);
        dirty.add(pad.geometry);
      }
    }
    if(dirty.size) bottom.level.needsUpdate=true;
    for(const g of dirty) {
      g.attributes.position.needsUpdate=true;
      if(g.attributes.bed) g.attributes.bed.needsUpdate=true;
      g.boundingSphere=null;
    }
    return changed;
  }
  settleBed() {
    if(!this.lakes) return;
    const land=landOf(this.craters);
    if(this.balance(land) && this.flooded?.size) this.drawPools(land);
  }
  // ---- struck by magic ---------------------------------------------------------------------------------------
  // how much is dug out of its bed at a spot, m: nothing at the shore, whose own ground craters.js digs, nor under a bridge's foot
  deeper(x, z) {
    // off() is exactly zero on dry land and protected shallows. Avoid
    // replaying every lake strike for rubble over a flooded land crater.
    const cell = this.cellAt(Math.floor(x / T), Math.floor(z / T));
    if (!cell || (cell.wade && !this.shallows)) return 0;
    let y = 0;
    for (const c of this.strikes) if (Math.abs(x - c.x) < c.reach && Math.abs(z - c.z) < c.reach) { y = 1; break; }
    return y && (y = sunken(this.strikes, x, z)) ? y * this.off(x, z) : 0;
  }
  // Keep the banks pinned. Walkable shallows take a smaller cut so a crossing stays usable.
  off(x, z) {
    const cx = Math.floor(x / T), cy = Math.floor(z / T);
    // The authored shoreline is fixed. Store the relevant neighbours only,
    // but decide whether to pin a shallow crossing from the current history.
    const cache = this.bankEdges ||= new Map(), key = cx * 65536 + cy;
    let edges = cache.get(key);
    if (!edges) {
      edges = [];
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) {
        const cell = this.cellAt(i, j);
        if (!cell || cell.wade) edges.push({ x: i * T, z: j * T, wade: !!cell });
      }
      cache.set(key, edges);
    }
    if (!edges.length) return 1;
    let d = 9, shallow = 9;
    for (const edge of edges) {
      const dist = Math.hypot(Math.max(edge.x - x, 0, x - (edge.x + T)), Math.max(edge.z - z, 0, z - (edge.z + T)));
      if (edge.wade && this.shallows) shallow = Math.min(shallow, dist);
      else d = Math.min(d, dist);
    }
    return smooth(0, 1.3, d) * (0.1 + 0.9 * smooth(0, 1.3, shallow));
  }
  // what is there for the reckoning
  probe() {
    const m = this.meshes, floors = new Map(), land = this.craters?.length ? landOf(this.craters) : null, fresh = this.fresh;
    const under = (cx, cy) => {
      const k = (cx+4096)*16384 + cy;
      if (!floors.has(k)) {
        const inside = cx >= 0 && cy >= 0 && cx < this.w && cy < this.h, s = inside ? null : this.shoreAt(cx, cy);
        // (a wall's top may be flooded as little as gone through)
        floors.set(k, inside ? (m.isSolid(cx, cy) ? null : m.isSlope?.(cx, cy) ? 'slope' : m.isPit(cx, cy) ? null : m.floorAt(cx, cy) * T) : s ? s.y : null);
      }
      return floors.get(k);
    };
    // The wave grid and the original lake bed share exact sample points.
    // Use the strike memo from sink() only for those points. A rewind
    // rebuilds that memo, and off-grid seam probes still use interpolation.
    const n = this.parts, step = T / n, base = this.bankLand || (this.dug && land);
    const sample = (x, z) => {
      const i = x / step, j = z / step;
      if (!Number.isInteger(i) || !Number.isInteger(j) || n * 2 !== FINE) return this.still(x, z);
      if (i < 0 || j < 0 || i >= this.w * n || j >= this.h * n) return null;
      const key = Math.floor(i / n) + Math.floor(j / n) * this.w;
      const cell = this.byCell.get(key);
      if (!cell) {
        const pool = this.flooded?.get(key);
        if (!pool) return null;
        const y = pool.floor + (this.bankLand || landOf(this.craters)).h(i * 2, j * 2);
        return y < pool.level ? {y, level: pool.level, pool: true, opened: pool.opened} : null;
      }
      const bank = this.spots.get(key);
      let y = cell.level + WATER.sunk - DEEP;
      if (bank) {
        const q = (j % n) * (n + 1) + i % n;
        const weights = bank.weights ||= bank.near.map(d => 1 - smooth(1.1, 2.4, d));
        y = bank.y[q] + (base ? base.h(i * 2, j * 2) * weights[q] : 0);
      }
      if (this.strikes.length) y -= this.memo(i, j);
      return {y, level: surfaceOf(cell)};
    };
    const seam = (x, z) => {
      // Most nodes on a tile boundary are on dry land. Only interpolate
      // neighbouring water or connected pools, in the original probe order.
      const cx = Math.floor(x / T), cy = Math.floor(z / T);
      if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return null;
      const id = cx + cy * this.w;
      return this.byCell.has(id) || this.flooded?.has(id) ? this.still(x, z) : null;
    };
    const probe = (x, z) => {
      const o = sample(x, z) || (x % T === 0 || z % T === 0 ? seam(x - 1e-3, z) || seam(x, z - 1e-3) || seam(x - 1e-3, z - 1e-3) : null);
      if (o) {
        // A new narrow channel can fill over time. Recentring for it
        // must not drain an older pool that has just entered the grid.
        const dry = fresh === 'channel' && o.opened;
        return { bed: o.y, level: o.level, dry, flood: fresh === 'basin' || o.pool && !dry };
      }
      const cx = Math.floor(x / T), cy = Math.floor(z / T), y = under(cx, cy), c = this.cellAt(cx, cy);
      if (c) return { bed: c.level + WATER.sunk - DEEP, level: c.level };
      if (y === null) return null;
      return { bed: y === 'slope' ? m.floorAt(x / T - 0.5, z / T - 0.5) * T : y + (land ? land.at(x, z) : 0) };
    };
    // Waves.read visits four adjacent samples per map tile. Resolve the
    // tile once. Shore seams, slopes, outside cells and arbitrary probes
    // keep the precise interpolation above. The row reader consumes the
    // result immediately, so it can reuse a single output record.
    if (n === 4 && step === WAVES.cell && FINE === 8) {
      // A dry node on a seam can only borrow a surface from the three
      // neighbouring tiles. A dry point inside a flooded tile also has
      // to check that tile just across the node, in the same order.
      const neighbour = (id,x,z) => {
        if (this.byCell.has(id)) return this.still(x,z);
        const t = this.flooded?.get(id);
        if (!t) return null;
        const y = t.floor + (this.bankLand || land || landOf(this.craters)).at(x,z);
        return y < t.level ? {y,level:t.level,opened:t.opened,pool:true} : null;
      };
      let last = -1, cell, pool, bank, bottom, heights, dryHeights, edge;
      const out = {bed:0, level:null, dry:false, flood:false};
      const waterAt = id => this.byCell.has(id) || this.flooded?.has(id);
      probe.grid = (i,j) => {
        const cx = i >> 2, cy = j >> 2;
        if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return probe(i*step,j*step);
        const id = cx + cy*this.w;
        if (last !== id) {
          last = id;
          cell = this.byCell.get(id);
          bank = cell && this.spots.get(id);
          pool = !cell && this.flooded?.get(id);
          bottom = cell ? null : under(cx,cy);
          heights = (cell ? base : pool ? this.bankLand || land : land)?.tile?.(cx,cy)?.h;
          dryHeights = pool && this.bankLand ? land?.tile?.(cx,cy)?.h : heights;
          edge = !cell && ((cx && waterAt(id-1)) || (cy && waterAt(id-this.w)) || (cx && cy && waterAt(id-this.w-1)));
          if (bank) bank.weights ||= bank.near.map(d => 1 - smooth(1.1, 2.4, d));
        }
        const x = i & 3, z = j & 3;
        const drop = heights ? heights[z*16 + x*2] : 0;
        out.dry = false;
        out.flood = fresh === 'basin';
        if (cell) {
          const q = z*5+x;
          const y = bank ? bank.y[q]+drop*bank.weights[q] : cell.level+WATER.sunk-DEEP;
          out.bed = this.strikes.length ? y-this.memo(i,j) : y;
          out.level = surfaceOf(cell);
        } else if (pool && pool.floor+drop < pool.level) {
          out.bed = pool.floor+drop;
          out.level = pool.level;
          out.dry = fresh === 'channel' && pool.opened;
          out.flood = !out.dry;
        } else {
          if ((!x || !z) && (edge || pool)) {
            const u=i*step, v=j*step;
            const west=x?id:cx?id-1:-1, north=z?id:cy?id-this.w:-1;
            const o=(west>=0 && neighbour(west,u-1e-3,v)) ||
              (north>=0 && neighbour(north,u,v-1e-3)) ||
              (west>=0 && north>=0 && neighbour(z?west:west-this.w,u-1e-3,v-1e-3));
            if (o) {
              out.bed=o.y;
              out.level=o.level;
              out.dry=fresh==='channel' && o.opened;
              out.flood=fresh==='basin' || (o.pool && !out.dry);
              return out;
            }
          }
          if (bottom === 'slope') return probe(i*step,j*step);
          if (bottom === null) return null;
          out.bed = bottom + (dryHeights ? dryHeights[z*16 + x*2] : 0);
          out.level = null;
          out.flood = false;
        }
        return out;
      };
    }
    return probe;
  }
  // the bed is another than what was read: about there, or anywhere
  grew(box = null) {
    if (!box || this.grown === true || this.grown?.length >= 8) this.grown = true;
    else (this.grown ||= []).push(box);
  }
  reread(probe) { if (this.grown === true) this.waves.read(probe); else for (const b of this.grown || []) this.waves.read(probe, b); this.grown = null; }
  // the water about a place is reckoned from now on
  stir(x, z) {
    if (!this.group) return false;
    const w = this.waves, was = w.on, revision = w.revision;
    const probe = this.probe();
    if (!w.begin(x, z, probe)) this.reread(probe);
    this.grown = null; this.fresh = null;
    if (w.revision !== revision) w.paint();
    if (!was) { const c = this.cells.reduce((a, b) => (Math.hypot((b.x + 0.5) * T - x, (b.y + 0.5) * T - z) < Math.hypot((a.x + 0.5) * T - x, (a.y + 0.5) * T - z) ? b : a)); this.wear(c); }
    this.shown();
    return true;
  }
  wear(c) { this.liveSource=c; this.liveMat.color.setRGB(c.tone[0] / 255, c.tone[1] / 255, c.tone[2] / 255, THREE.SRGBColorSpace); this.liveOwn.murk.value = c.tone[2] < Math.max(c.tone[0], c.tone[1]) * 1.02 ? 3.6 : 1.25; this.liveOwn.stand.value = surfaceOf(c); }
  shown() {
    const u = this.uniforms, w = this.waves;
    u.liveOn.value = w.on ? 1 : 0; u.liveAt.value.set(w.x0, w.z0);
    if (w.on) u.live.value.needsUpdate = true;
    this.liveMesh.geometry.setDrawRange(0, w.on ? Infinity : 3);
  }
  // a blow into it: pressed away r m round, its bed dug `depth` m deep. kind: what magic it was; soft: only dug
  strike(x, z, r, { depth = 0, kind = null, born = 0, soft = false, way, half = 0, force = 1, shallows = false } = {}) {
    if (!this.group) return false;
    if (depth > 0.05) {
      const c = { x, z, r, depth, born, way, half, shallows, reach: r * 1.3 + half };
      if (shallows) this.shallows = true;
      // (so many that the first are long forgotten under the rest)
      if (this.strikes.length > 159) this.strikes.shift();
      this.strikes.push(c); this.sink(c); this.settleBed(); this.grew({ x, z, r: c.reach });
    }
    this.stir(x, z);
    const w = this.waves;
    // (one that is frozen bursts first)
    this.burst = kind === 'ice' ? 0 : w.crack(x, z, half ? Math.max(half, r) : r * 1.25);
    if (half) w.press({ x, z, r: r * 1.5, way, half, head: 14 * force, for: 0.42 });
    else if (!soft) {
      if (kind === 'ice') { w.press({ x, z, r: r * 0.8, head: Math.min(20, 6 + 2 * r) * force, for: 0.2 }); this.cold = [...(this.cold || []), { x, z, r: r * 1.9, left: 0.62 }]; } else w.press({ x, z, r: r * 0.9, head: Math.min(26, 6 + 2.3 * r) * force, for: 0.2, eat: kind === 'fire' ? 2.4 : 0 });
    } else { w.press({ x, z, r: r * 0.8, head: 5, for: 0.12 }); if (kind === 'ice') this.cold = [...(this.cold || []), { x, z, r: r * 1.6, left: 0.25 }]; }
    return true;
  }
  // drawn up into a hill r m round, `high` m if there is water enough; to be asked anew every frame
  lift(x, z, r, high, more = {}) { if (this.stir(x, z)) this.waves.press({ x, z, r, head: -high, for: 0.05, one: true, ...more }); }
  // a frame. Whether anything moves
  flow(dt) {
    if (this.uniforms && dt > 0) this.uniforms.richTime.value += dt;
    if (this.scooped) this.scoop();
    if (!this.waves?.on || !(dt > 0)) return false;
    // A later strike can deepen an already connected basin without
    // starting a new wave. Refresh its bed before the next simulation step.
    const dirty = !!this.grown;
    if (dirty) this.reread(this.probe());
    this.cold = (this.cold || []).filter(c => { if ((c.left -= dt) > 0) return true; this.waves.freeze(c.x, c.z, c.r); return false; });
    if (this.waves.update(Math.min(dt, 0.1)) || !this.waves.on) this.shown();
    else if (dirty) { this.waves.paint(); this.shown(); }
    return this.waves.on;
  }
  // the bed drawn as it is dug now, about a hole
  sink(c = null) {
    if (!this.strikes.length) {
      // On the last rewind crossing there is no remaining cut to sample.
      // Restore just the hidden cells, including banks that moved meanwhile.
      for (const id of this.sunk.keys()) this.bury(id, false);
      this.hollow.clear();
      if (this.depthHistory) this.depthHistory.length = 0;
      this.memo = () => 0;
      this.scooped = true;
      return;
    }
    const N = this.parts, cells = new Set();
    // Bound even an extreme strike by the actual lake. Iteration order is
    // left-to-right within a row on both paths, including after repair.
    for (const o of c ? [c] : [...this.strikes, ...(this.was || [])]) {
      const left = Math.max(0, Math.floor((o.x-o.reach)/T)), right = Math.min(this.w-1, Math.floor((o.x+o.reach)/T));
      const top = Math.max(0, Math.floor((o.z-o.reach)/T)), bottom = Math.min(this.h-1, Math.floor((o.z+o.reach)/T));
      const add = w => {
        if (w && (!w.wade || this.shallows || this.sunk.has(w.x + w.y*this.w))) cells.add(w);
      };
      if (this.cells && (right-left+1)*(bottom-top+1) > this.cells.length*2) {
        const sorted = this.bedOrder ||= this.cells.slice().sort((a,b) => a.y-b.y || a.x-b.x);
        for (const w of sorted) if (w.y>=top && w.y<=bottom && w.x>=left && w.x<=right) add(w);
      } else {
        for (let y=top; y<=bottom; y++) for (let x=left; x<=right; x++) add(this.byCell.get(x+y*this.w));
      }
    }
    // A rewind commonly returns to the exact preceding strike list. Heights
    // here are the strike contribution only, independent of land and waves.
    // Check the entire prefix, including the shallow crossing rule, so that
    // a local repair or a new branch cannot reuse a future excavation.
    const recent = this.depthHistory ||= [];
    const found = recent.findIndex(row => row.shallows === !!this.shallows &&
      row.list.length === this.strikes.length && row.list.every((hit, i) => hit === this.strikes[i]));
    const prev = recent[0], list = this.strikes.slice();
    const prefix = prev && prev.list.length + 1 === list.length &&
      prev.list.every((strike,i) => strike === list[i]) ? prev.raw : null;
    const row = found < 0 ? { list, shallows: !!this.shallows, memo: new Map() } : recent.splice(found, 1)[0];
    recent.unshift(row);
    if (recent.length > 3) recent.pop();
    const {memo} = row;
    if (this.depthSlots && !row.raw) {
      row.raw = new Float64Array(this.depthSlots).fill(-1);
      row.depth = new Float64Array(this.depthSlots).fill(-1);
    }
    const low = (gx, gz) => {
      if (row.raw && gx >= 0 && gz >= 0 && gx < this.w*N && gz < this.h*N) {
        const fx = gx - Math.floor(gx), fz = gz - Math.floor(gz);
        if (fx === fz && (fx === 0 || fx === 0.5)) {
          const cell = this.byCell.get((gx >> 2) + (gz >> 2)*this.w);
          if (!cell || (cell.wade && !row.shallows)) return 0;
          const index = cell.depthSlot + (gx & 3) + (gz & 3)*4 + fx*32;
          if (row.depth[index] >= 0) return row.depth[index];
          const x = gx*T/N, z = gz*T/N;
          const raw = prefix && prefix[index] >= 0
            ? bedDepth(list,x,z,list.length-1,prefix[index]) : bedDepth(list,x,z);
          row.raw[index] = raw;
          const depth = visibleDepth(raw);
          return row.depth[index] = depth ? depth * this.off(x,z) : 0;
        }
      }
      const k = gx*65536 + gz, known = memo.get(k);
      if (known !== undefined) return known;
      const depth = this.deeper(gx * T / N, gz * T / N);
      if (memo.size < 32768 - (this.depthSlots || 0)) memo.set(k, depth);
      return depth;
    };
    for (const w of cells) {
      const id = w.x + w.y * this.w; let any = false;
      for (let j = 0; j <= N && !any; j++) for (let i = 0; i <= N && !any; i++) any = low(w.x * N + i, w.y * N + j) > 0;
      if (any) this.hollow.set(id, w); else this.hollow.delete(id);
      this.bury(id, any);
    }
    this.memo = low; this.scooped = true;
  }
  // a cell's own piece of bed put out of sight, for one that is dug
  bury(id, gone) {
    const a = this.bedMesh.geometry.attributes.position, s = this.spots.get(id), f = s ? s.first : this.plain.get(id), n = s ? s.y.length : 4;
    if (f === undefined || this.sunk.has(id) === gone) return;
    if (gone) { const y = []; for (let i = 0; i < n; i++) { y.push(a.getY(f + i)); a.setY(f + i, y[i] - 500); } this.sunk.set(id, y); } else { this.sunk.get(id).forEach((y, i) => a.setY(f + i, y)); this.sunk.delete(id); }
    a.needsUpdate = true;
  }
  // (once a frame at most, however many blows there were)
  scoop() {
    this.scooped = false;
    if (!this.hollow.size) {
      this.hole?.geometry.dispose();
      this.hole?.removeFromParent(); this.hole = null; return;
    }
    const N = this.parts, vertices = this.hollow.size * (N + 1) ** 2;
    // Each square always has the same index order. Even when the set of
    // tiles changes, equal-sized edits can refill the existing GPU buffers.
    const geometry = this.hole?.geometry, a = geometry?.attributes;
    const reuse = a?.position.count === vertices;
    const b = reuse ? {pos:a.position.array, nor:a.normal.array, col:a.color.array,
      lvl:a.level.array, uv:a.uv.array, idx:geometry.index.array} :
      { pos: new Float32Array(3 * vertices), nor: new Float32Array(3 * vertices),
      col: new Float32Array(3 * vertices), lvl: new Float32Array(vertices), uv: new Float32Array(2 * vertices),
      idx: new (vertices > 65535 ? Uint32Array : Uint16Array)(this.hollow.size * N * N * 6) };
    // A bounded rectangle covers adjacent squares and the one-node normal
    // stencil. Disjoint or very large excavations keep the sparse path.
    let x0=Infinity, z0=Infinity, x1=-Infinity, z1=-Infinity;
    for (const w of this.hollow.values()) {
      x0=Math.min(x0,w.x*N-1); x1=Math.max(x1,(w.x+1)*N+1);
      z0=Math.min(z0,w.y*N-1); z1=Math.max(z1,(w.y+1)*N+1);
    }
    const width=x1-x0+1, area=width*(z1-z0+1);
    let heights;
    if (area<=65536 && area<=vertices*4) {
      if (!(this.holeScratch?.length>=area)) this.holeScratch=new Float64Array(area);
      heights=this.holeScratch;
      heights.fill(NaN,0,area);
    }
    const seen = heights ? null : new Map(), c = new THREE.Color(), as = this.bedMesh.geometry.attributes;
    // The pigment depends only on the exact cut and lattice point.
    // Never cache heights, normals, lake level or the original silt here.
    const row = this.depthSlots && this.depthHistory?.[0];
    const pigment = row && (row.pigment ||= new Float32Array(this.cells.length*(N+1)**2*3).fill(NaN));
    const mud = [92,78,58], clayTone = [128,92,60], rockTone = [92,88,84], eTone = [0,0,0];
    let count = 0, index = 0;
    // (a node is asked of a cell it belongs to, never of one beside it; where no water is, it is as high as who asks)
    const e = 1e-4, own = (gx, gz) => {
      for (let p = 0; p < 4; p++) {
        const a = -(p & 1), c = -(p >> 1);
        const w = this.byCell.get(Math.floor((gx + a) / N) + Math.floor((gz + c) / N) * this.w), x = gx * T / N, z = gz * T / N;
        if (w && (!w.wade || this.shallows) && gx + a >= 0 && gx + a < this.w * N) {
          if (!this.spots.has(w.x + w.y * this.w)) return w.level + WATER.sunk - DEEP;
          return this.lying(clip(x, w.x * T + e, (w.x + 1) * T - e), clip(z, w.y * T + e, (w.y + 1) * T - e)).y;
        }
      }
      return null;
    };
    const y = (gx, gz, fallback) => {
      if (heights) {
        const at=(gz-z0)*width+gx-x0;
        let h=heights[at];
        if (h!==h) {
          const base=own(gx,gz);
          heights[at]=h=base===null ? Infinity : base-this.memo(gx,gz);
        }
        return h===Infinity ? fallback : h;
      }
      const key = gx * 65536 + gz;
      let value = seen.get(key);
      if (value === undefined) {
        const base = own(gx, gz);
        value = base === null ? null : base - this.memo(gx, gz);
        seen.set(key, value);
      }
      return value ?? fallback;
    };
    const step = T / N;
    for (const w of this.hollow.values()) {
      const first = count, bank = this.spots.get(w.x + w.y * this.w), level = surfaceOf(w);
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++, count++) {
        const f = bank ? bank.first + j * (N + 1) + i : -1;
        const gx = w.x * N + i, gz = w.y * N + j, h = y(gx, gz, w.level);
        const dx = y(gx - 1, gz, h) - y(gx + 1, gz, h), dz = y(gx, gz - 1, h) - y(gx, gz + 1, h);
        const l = Math.hypot(dx, 2 * step, dz), d = this.memo(gx, gz);
        const at = count * 3;
        b.pos[at] = gx * step; b.pos[at+1] = h; b.pos[at+2] = gz * step;
        b.nor[at] = dx/l; b.nor[at+1] = 2*step/l; b.nor[at+2] = dz/l;
        b.lvl[count] = level;
        b.uv[count*2] = bank ? as.uv.getX(f) : this.blank[0];
        b.uv[count*2+1] = bank ? as.uv.getY(f) : this.blank[1];
        const paint = pigment && ((w.depthSlot/32)*(N+1)**2 + count-first)*3;
        if (pigment && d>=0.5 && !Number.isNaN(pigment[paint])) {
          b.col[at]=pigment[paint]; b.col[at+1]=pigment[paint+1]; b.col[at+2]=pigment[paint+2];
          continue;
        }
        const g = hash(gx * 0.7, gz * 0.7);
        const k = smooth(0, 0.5, d), band = 0.86 + 0.2 * Math.sin(d * 5 + g);
        const clay = smooth(0.6, 1.8, d + g * 0.5), rock = smooth(2.2, 3.6, d + g * 0.8);
        for (let q = 0; q < 3; q++) eTone[q] = ((mud[q]*(1-clay) + clayTone[q]*clay)*(1-rock) + rockTone[q]*rock)*band;
        c.setRGB(eTone[0]/255, eTone[1]/255, eTone[2]/255, THREE.SRGBColorSpace);
        // Fully exposed clay and rock have no remaining silt component.
        // Away from banks the original deep bed has a constant tint.
        if (k === 1) {
          b.col[at] = c.r; b.col[at+1] = c.g; b.col[at+2] = c.b;
          if (pigment) { pigment[paint]=c.r; pigment[paint+1]=c.g; pigment[paint+2]=c.b; }
        } else {
          const depth = w.level - h - d;
          const o = bank ? null : depth >= 1.3 ? (w.deepSilt ||= this.silt(null,9,1.3,w.tone)) : this.silt(null,9,depth,w.tone);
          b.col[at] = (bank ? as.color.getX(f) : o[0])*(1-k) + c.r*k;
          b.col[at+1] = (bank ? as.color.getY(f) : o[1])*(1-k) + c.g*k;
          b.col[at+2] = (bank ? as.color.getZ(f) : o[2])*(1-k) + c.b*k;
        }
      }
      if (reuse) continue;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = first + j * (N + 1) + i;
        b.idx[index++] = a; b.idx[index++] = a+N+1; b.idx[index++] = a+1;
        b.idx[index++] = a+1; b.idx[index++] = a+N+1; b.idx[index++] = a+N+2;
      }
    }
    if (reuse) {
      for (const attr of Object.values(a)) attr.needsUpdate=true;
      geometry.boundingSphere=geometry.boundingBox=null;
      return;
    }
    geometry?.dispose();
    const g = this.built(b, 'level');
    if (this.hole) this.hole.geometry = g; else { this.hole = this.add(g, this.bedMat, false); this.hole.name = 'lake-hole'; }
  }
  // holes younger than `since` are gone again; at: only those there, r m round
  mend(since, at = null, r = 0, playback = false) {
    if (!this.group || !this.strikes.length && !this.waves.on) return;
    const left = this.strikes.filter(c => (at ? Math.hypot(c.x - at.x, c.z - at.z) > r : c.born < since));
    if (left.length < this.strikes.length) {
      this.was = this.strikes;
      this.strikes = left;
      this.shallows = left.some(s => s.shallows);
      this.sink();
      this.was = null;
      this.settleBed();
      // flow(0) publishes the bed before rendering a held Time frame.
      // Merge bank edits and strike removal into one visible mesh.
      if (!playback || !this.playingHistory) this.scoop();
      this.grew();
    }
    // RewindScene supplies the full dynamic patch during playback.
    if (playback) return;
    if (!at && since === -Infinity) { this.waves.stop(); this.cold = []; } else if (this.waves.on) this.reread(this.probe());
    this.shown();
  }
  // the sea going on past the map's edge
  spread(x0, z0, x1, z1, level) {
    const near = this.near(level);
    if (!near) return false;
    const c = new THREE.Color().setRGB(near.tone[0] / 255, near.tone[1] / 255, near.tone[2] / 255, THREE.SRGBColorSpace), low = level + WATER.sunk - DEEP;
    const flat = (y, other, name, k) => this.built({ pos: [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].flatMap(([x, z]) => [x, y, z]), nor: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], col: Array(4).fill([c.r * k, c.g * k, c.b * k]).flat(), lvl: [other, other, other, other], uv: name === 'level' ? Array(4).fill([0.001, 0.999]) : null, idx: [0, 2, 1, 1, 2, 3] }, name);
    this.add(flat(low, level, 'level', 0.6), this.bedMat, false);
    this.add(flat(level, low, 'bed', 1), this.topMats.get(near.tone[2] < Math.max(near.tone[0], near.tone[1]) * 1.02), true);
    return true;
  }
  near(level) { return this.cells?.find(c => Math.abs(c.level - level) < 0.05) || null; }
  // what is drawn lying on the water - lily pads, reeds - floats on it
  float(mesh, cells) {
    this.cells = [...cells.values()]; this.pads = [];
    const by = new Map();
    for (const c of this.cells) for (const id of c.over || []) { if (!by.has(id)) by.set(id, []); by.get(id).push(c); }
    for (const [id, list] of by) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = TS;
      mesh.drawer.draw(cv.getContext('2d'), id, 0, 0);
      const tex = pixelTexture(cv), mat = worldFx(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5 }), 'map');
      const pos = [], uv = [], nor = [], idx = [];
      list.forEach((c, k) => {
        const y = c.level + 0.012;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { pos.push((c.x + i) * T, y, (c.y + j) * T); uv.push(i, 1 - j); nor.push(0, 1, 0); }
        idx.push(...[0, 2, 1, 1, 2, 3].map(v => v + k * 4));
      });
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
      this.add(g, mat, false);
      list.forEach((c,k)=>(c.pads ||= []).push({geometry:g,start:4*k}));
      this.pads.push(mat);
    }
  }
  // the world as the water mirrors it, drawn into a sheet of its own before the picture itself. Not in a headset (each eye would
  // need one): there the sky alone is mirrored
  reflect(scene, camera, head) {
    const u = this.uniforms, r = this.renderer, M = WATER.mirror;
    if (!u) return;
    if (!r || !scene || !camera || r.xr?.isPresenting || this.broken) { u.mirrorOn.value = 0; return; }
    // A held camera sees the same plane until the lake changes. Reuse its
    // matrix and visibility test too, including during reverse playback.
    const now = performance.now(), took = Math.min(200, now - (this.last || now));
    this.last = now; this.slow = (this.slow || 0) * 0.9 + took * 0.1;
    const busy = this.slow > M.busy || this.playingHistory;
    // Only hold a stable plane. A fresh drawdown sets away immediately.
    const hold = this.playingHistory ? 105 : busy ? 90 : 36;
    camera.updateWorldMatrix(true, false);
    whole.multiplyMatrices(camera.projectionMatrix, seen.copy(camera.matrixWorld).invert());
    if (!this.away && u.mirrorOn.value && this.reflectedView?.equals(whole) &&
        this.reflectedHead?.equals(head) && now - this.reflectedAt < hold) return;
    let best = null, near = M.far*M.far;
    const consider=c=>{
      const dx=(c.x+.5)*T-head.x, dz=(c.y+.5)*T-head.z;
      const d=dx*dx+dz*dz;
      if(d<near && head.y>surfaceOf(c)) { near=d; best=c; }
    };
    this.cells.forEach(consider);
    this.open.forEach(consider);
    if (!best) { u.mirrorOn.value = 0; return; }
    sight.setFromProjectionMatrix(whole);
    const visible=c=>sight.intersectsSphere(tile.set(spot.set((c.x+.5)*T,surfaceOf(c),(c.y+.5)*T),T));
    if (!this.cells.some(visible) && !this.open.some(visible)) { this.away = true; return; }
    // Reuse the planar reflection while looking at the same stretch of
    // water. Bound the age so moving actors still update in a fixed view.
    const stable = !this.away && u.mirrorOn.value && Math.abs(surfaceOf(best) - u.mirrorAt.value) < 0.01;
    if (stable && this.reflectedView?.equals(whole) && now - this.reflectedAt < hold) return;
    if (this.frame++ % (busy ? M.seldom : M.every) && stable && now - this.reflectedAt < 110) return;
    (this.reflectedView ||= new THREE.Matrix4()).copy(whole);
    (this.reflectedHead ||= new THREE.Vector3()).copy(head);
    this.reflectedAt = now;
    this.away = false;
    const size = r.getDrawingBufferSize(new THREE.Vector2()), w = Math.max(64, Math.floor(size.x * M.scale)), h = Math.max(64, Math.floor(size.y * M.scale));
    if (!this.sheet || this.sheet.width !== w || this.sheet.height !== h) {
      this.sheet?.dispose();
      // (drawn as the screen is, with the same shaders - screen-noise.js; its colours are read back as such in the shader)
      this.sheet = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      this.sheet.isXRRenderTarget = true; this.sheet.texture.colorSpace = THREE.SRGBColorSpace; this.sheet.texture.internalFormat = 'RGBA8';
      this.eye = new THREE.PerspectiveCamera(); this.eye.matrixAutoUpdate = false; this.eye.matrixWorldAutoUpdate = false;
    }
    const L = surfaceOf(best), eye = this.eye;
    // (mirrored in the plane y = L; turned the right way round again sideways, or every face would show its back)
    const flip = new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, 2 * L, 0, 0, 1, 0, 0, 0, 0, 1);
    eye.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1));
    eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
    eye.matrix.copy(eye.matrixWorld); eye.near = camera.near; eye.far = camera.far;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    // nothing under the water is mirrored: the near plane is laid along it (Lengyel)
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -L + 0.02).applyMatrix4(eye.matrixWorldInverse), clip = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const p = eye.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(clip.x) + p[8]) / p[0], (Math.sign(clip.y) + p[9]) / p[5], -1, (1 + p[10]) / p[14]);
    clip.multiplyScalar(2 / clip.dot(q));
    p[2] = clip.x; p[6] = clip.y; p[10] = clip.z + 1; p[14] = clip.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    u.mirrorFrom.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // (nor the player's own hands and windows, nor the water)
    let own = camera; while (own.parent && own.parent !== scene) own = own.parent;
    const hide = [own, this.group, ...scene.children.filter(o => ['motes', 'world-weather', 'exit-markers'].includes(o.name)), ...(this.slow > M.busy ? scene.children.find(o => o.name === 'combat')?.children.filter(o => o.name === 'chunks' || o.name === 'breakables') || [] : [])].filter(o => o.visible), auto = scene.matrixWorldAutoUpdate, target = r.getRenderTarget(), wasAuto = r.autoClear;
    for (const o of hide) o.visible = false;
    // (where all was a moment ago is near enough: the picture itself comes at once after)
    scene.matrixWorldAutoUpdate = false;
    try { r.autoClear = true; r.setRenderTarget(this.sheet); r.render(scene, eye); u.mirror.value = this.sheet.texture; u.mirrorAt.value = L; u.mirrorOn.value = 1; }
    catch (e) { this.broken = true; u.mirrorOn.value = 0; console.warn('[water] nothing mirrored from now on', e); }
    finally { r.setRenderTarget(target); r.autoClear = wasAuto; scene.matrixWorldAutoUpdate = auto; for (const o of hide) o.visible = true; }
  }
  dispose() {
    this.waves?.gpu?.dispose();
    for (const p of this.hidden) showPart(p);
    this.hidden = [];
    if (!this.group) return;
    this.group.removeFromParent();
    this.group.traverse(o => o.geometry?.dispose());
    this.uniforms.live.value.dispose();
    for (const m of [this.bedMat, ...this.topMats.values(), this.liveMat, ...this.pads]) { m.map?.dispose(); m.dispose(); }
    this.sheet?.dispose(); this.group = null; this.sheet = null; this.uniforms = null;
  }
}
// a cell of the map as water to look into: its own water tile and what is drawn over it, or null (mapmesh.js)
export function waterCell(t0, t1, decal) {
  if (!isWater(t0) || isWaterfall(t0) || isWaterfall(t1) || (isVisible(t1) && !isA1(t1))) return null;
  const own = isVisible(t1) && isWater(t1) ? t1 : t0;
  return { id: own, over: [own !== t1 && isVisible(t1) ? t1 : 0, decal].filter(Boolean) };
}
