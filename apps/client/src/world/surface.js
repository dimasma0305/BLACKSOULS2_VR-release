// The map's own surfaces seen in a real light, with the richer scenery on (scenery.js): the drawing's light and dark read as
// relief toward the sun, slow uneven patches over the ground so a tile no longer shows as a repeated square, and water that
// moves, mirrors the sky and glints. The original's drawings stay what is seen; this only shades them. Off (uniform rich 0)
// each surface is exactly as before.
import * as THREE from 'three';
import { noiseTexture } from './livingsky.js';
import { BREACH, BREACH_PARS, BREACH_CUT } from './tunnels.js';
import { DUG, DUG_CUT, DUG_PARS } from './land.js';
import { BITES, BITE_PARS, BITE_CUT } from './bites.js';
import { STAINS, STAIN_PARS, STAIN_CUT, STAIN_GLOW } from './stains.js';

export const RICH = {
  rich: { value: 0 },
  richTime: { value: 0 },
  richSunAt: { value: new THREE.Vector3(0.4, 0.75, 0.5) },
  richSun: { value: new THREE.Color(0xfff0cc) },
  richSky: { value: new THREE.Color(0x3b7cc6) },
  richLow: { value: new THREE.Color(0xcde2ee) },      // the sky low down
  richOpen: { value: 0 },            // 1: under the open sky (water shows it), 0 indoors
  get richNoise() { return this._noise ||= { value: noiseTexture() }; },
};
const names = ['rich', 'richTime', 'richSunAt', 'richSun', 'richSky', 'richOpen', 'richNoise'];

const PARS = `
uniform float rich, richTime, richOpen;
uniform vec3 richSunAt, richSun, richSky;
uniform sampler2D richNoise;
`;
// (vBsView: where it stands, seen from the eye - worldfx.js gives it to every material of the map)
export const RELIEF = `
vec3 richGlint = vec3(0.0);
#if defined( USE_MAP ) && defined( BS_WORLD_FX )
if (rich > 0.0) {
  vec3 richAt = cameraPosition + vBsView * mat3(viewMatrix);
  vec2 richStep = 1.0 / vec2(textureSize(map, 0));
  float richNear = 1.0 - smoothstep(0.35, 1.1, length(fwidth(vMapUv) / richStep));
  if (richNear > 0.0) {
    vec4 a = texture2D(map, vMapUv + vec2(richStep.x, 0.0)), b = texture2D(map, vMapUv - vec2(richStep.x, 0.0));
    vec4 c = texture2D(map, vMapUv + vec2(0.0, richStep.y)), d = texture2D(map, vMapUv - vec2(0.0, richStep.y));
    const vec3 L = vec3(0.299, 0.587, 0.114);
    float slope = (dot(b.rgb - a.rgb, L)) * min(a.a, b.a) + (dot(d.rgb - c.rgb, L)) * min(c.a, d.a);
    diffuseColor.rgb *= 1.0 + clamp(slope * 1.5, -0.24, 0.24) * richNear * rich;
  }
  float richPatch = texture2D(richNoise, richAt.xz * 0.021).r * 0.6 + texture2D(richNoise, richAt.zx * 0.083 + richAt.y * 0.05).g * 0.4;
  diffuseColor.rgb *= 1.0 + (richPatch - 0.5) * 0.42 * rich;
#ifdef RICH_WATER
  vec3 richUp = normalize(vNormal) * mat3(viewMatrix);
  // (water, not lava or a poison pool: told by its colour)
  float wet = smoothstep(0.6, 0.95, abs(richUp.y)) * smoothstep(1.0, 1.25, diffuseColor.b / max(diffuseColor.r, 0.004)) * rich;
  if (wet > 0.0) {
    vec2 w1 = richAt.xz * 0.11 + vec2(richTime * 0.013, richTime * 0.008), w2 = richAt.zx * 0.23 - vec2(richTime * 0.011, richTime * 0.017);
    float h0 = texture2D(richNoise, w1).r + texture2D(richNoise, w2).g;
    float hx = texture2D(richNoise, w1 + vec2(0.008, 0.0)).r + texture2D(richNoise, w2 + vec2(0.0, 0.008)).g;
    float hz = texture2D(richNoise, w1 + vec2(0.0, 0.008)).r + texture2D(richNoise, w2 + vec2(0.008, 0.0)).g;
    vec3 n = normalize(vec3((h0 - hx) * 2.6, 1.0, (h0 - hz) * 2.6)), eye = normalize(cameraPosition - richAt);
    float edge = pow(1.0 - max(dot(n, eye), 0.0), 3.0);
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.72 + 0.34 * h0), richSky, edge * 0.6 * richOpen * wet);
    richGlint = richSun * pow(max(dot(reflect(-eye, n), richSunAt), 0.0), 140.0) * 1.4 * richOpen * wet;
  }
#endif
}
#endif
`;

// (put on before worldFx: that one keeps what a material already does to its shader)
export function richSurface(mat, { water = false } = {}) {
  const has = k => Object.prototype.hasOwnProperty.call(mat, k);
  const own = has('onBeforeCompile') ? mat.onBeforeCompile : null, key = has('customProgramCacheKey') ? mat.customProgramCacheKey() : '';
  if (water) mat.defines = { ...(mat.defines || {}), RICH_WATER: '' };
  mat.onBeforeCompile = (shader, renderer) => {
    own?.(shader, renderer);
    for (const n of names) shader.uniforms[n] = RICH[n];
    Object.assign(shader.uniforms, BREACH, DUG, BITES, STAINS);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}${BREACH_PARS}${DUG_PARS}${BITE_PARS}${STAIN_PARS}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${BREACH_CUT}${DUG_CUT}${BITE_CUT}${RELIEF}${STAIN_CUT}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += richGlint;\n' + STAIN_GLOW);
  };
  mat.customProgramCacheKey = () => `rich|${key}`;
  return mat;
}
