// The painted finish operates on the character's own diffuse light. World tone,
// fog, opacity, status colours, hit flashes and stage clipping stay in the existing pass.
// All brush coordinates are local to the body, shared between both headset eyes.
const brush = `
varying vec3 paintPoint;
float paintHash(vec3 p) {
  p = fract(p * vec3(.1031, .11369, .13787));
  p += dot(p, p.yxz + 19.19);
  return fract((p.x + p.y) * p.z);
}
float paintWash(vec3 p) {
  vec3 u = fract(p), a = floor(p);
  u = u*u*(3.-2.*u);
  vec3 x=vec3(1,0,0), y=x.zxy, z=x.yzx;
  return mix(mix(mix(paintHash(a),paintHash(a+x),u.x),mix(paintHash(a+y),paintHash(a+y+x),u.x),u.y),
    mix(mix(paintHash(a+z),paintHash(a+z+x),u.x),mix(paintHash(a+y+z),paintHash(a+y+z+x),u.x),u.y),u.z);
}
`;

const finish = `
  vec3 paper = paintPoint;
  float edge = abs(dot(normal, normalize(vViewPosition)));
  float sizeOnScreen = max(length(dFdx(paper)), length(dFdy(paper)));
  float fine = 1. - smoothstep(.008, .046, sizeOnScreen);
  float wash = paintWash(paper*5.1)*.66 + paintWash(paper*17.)*.34;
  float fleck = paintHash(floor(paper*94.))-.5;
  float tooth = smoothstep(.65, .97, paintWash(paper*vec3(63.,2.,46.)+paper.y*21.));
  float hatch = smoothstep(.7,1.,sin(dot(paper, vec3(129., 103., 70.))+wash*13.));
  float weather = (wash-.5)*.49 + fine*(fleck*.18 - tooth*.32 - hatch*.085);
  float contour = mix(.43, 1., smoothstep(.04, .48, edge));
  vec3 light = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;
  #ifdef BS_PAINT_PLATE
    // Highlights on the raised edges of the iron helm and gauntlets.
    float ridge = pow(max(dot(normal,normalize(vec3(-.37,.68,.65))),0.), 13.);
    light += light * (ridge*1.34 + pow(1.-edge, 3.)*.6);
  #endif
  #ifdef BS_PAINT_BATTLER
    weather *= .54;
    contour = mix(1., contour, .59);
  #endif
  outgoingLight = light * (contour*(1.+weather)) + totalEmissiveRadiance;
`;

// Set the finish before worldFx() chains its own compile hook. Materials are
// per character, never the shared sheet texture or the geometry cache.
export function paintedArt(mat, enabled, geometry = null, battler = false) {
  if (!enabled || !mat.map) return mat;
  const coat = !!geometry?.attributes?.coat;
  const plate = !!geometry?.userData?.plate;
  const carved = !!geometry?.userData?.carved;
  mat.defines = { ...mat.defines, BS_PAINTED: '' };
  if (battler) mat.defines.BS_PAINT_BATTLER = '';
  if (plate) mat.defines.BS_PAINT_PLATE = '';
  mat.customProgramCacheKey = () => `painted/${+coat}/${+plate}/${+battler}/${+carved}`;
  mat.onBeforeCompile = (shader) => {
    const vary = (carved ? 'varying float brushSide;\n' : '') + (coat ? 'varying vec4 backPaint;\n' : '');
    shader.vertexShader =
      'varying vec3 paintPoint;\n' +
      vary +
      (coat ? 'attribute vec4 coat;\n' : '') +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\npaintPoint = position * 2.6;\n' +
          (coat ? 'backPaint = coat;' : '') +
          (carved ? 'brushSide = normal.z;' : ''),
      );
    shader.fragmentShader =
      brush + vary + shader.fragmentShader.replace('#include <opaque_fragment>', finish + '\n#include <opaque_fragment>');
    if (battler && carved) {
      // Tighten the sampled ink line at close range. Blend back to the
      // original mip footprint in the distance and on oblique surfaces.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec2 resolution = vec2(textureSize(map,0));
        vec2 coord = vMapUv*resolution-.5;
        vec2 footprint = fwidth(coord);
        float magnified = 1.-smoothstep(.38,1.,max(footprint.x,footprint.y));
        vec2 ink = fract(coord);
        vec2 uvInk = vMapUv + (smoothstep(.10,.90,ink)-ink)*magnified/resolution;
        vec4 inkSample = textureGrad(map,uvInk,dFdx(vMapUv),dFdy(vMapUv));
        // On the reverse use a broad wash of the local pigment. Preserve
        // the original alpha so cutouts and gaps between limbs stay open.
        ${
          coat
            ? `
        if (backPaint.a >= 0.) {
          // A solid part keeps a painted edge where the projection ends.
          float solid = smoothstep(.74,1.,backPaint.a);
          float projection = smoothstep(.04,.57,brushSide)*smoothstep(.19,.72,inkSample.a);
          inkSample.rgb = mix(backPaint.rgb, inkSample.rgb, projection);
          inkSample.a = max(inkSample.a,solid);
        } else if (backPaint.a > -.9) {
          vec4 wash = textureLod(map,vMapUv,3.);
          inkSample.rgb = mix(inkSample.rgb, wash.rgb/max(wash.a,.38),.76)*.62;
        }

        `
            : `
        if (brushSide < .0) {
          vec4 wash = textureLod(map, vMapUv, 4.);
          vec3 base = wash.rgb / max(.45, wash.a);
          inkSample.rgb = mix(inkSample.rgb, base * .58, smoothstep(0., .31, -brushSide));
        }
        `
        }
        // Bring out the original linework against its local color.
        if (magnified > 0. && brushSide > 0.) {
          vec4 local = textureLod(map,vMapUv,1.5);
          vec3 detail = inkSample.rgb - local.rgb;
          inkSample.rgb = clamp(inkSample.rgb + .38 * magnified * local.a * detail, inkSample.rgb*.64, inkSample.rgb*1.26);
        }
        diffuseColor *= inkSample;
      `,
      );
    }
    if (coat && !carved) {
      // The battler painting covers the front. Side and back plates carry
      // a separate pigment, including where the source pixel is transparent.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec4 paintSample = texture2D(map, vMapUv);
        diffuseColor.rgb *= mix(backPaint.rgb, paintSample.rgb, backPaint.a * smoothstep(.12, .78, paintSample.a));
      `,
      );
    }
  };
  return mat;
}
