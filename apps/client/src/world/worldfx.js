// A stage set laid over the map (stageset.js) spreads from a point in a circle: inside it the set is drawn, outside it the
// map. Each side's materials carry a few lines that give up the pixels on the other side, by where they stand in the world.
// (The map's fog picture, its drifting mist and the screen's tone are not here: environment-effects.js and world-tone.js.)
// three.js draws every built-in material's distance fog through four pieces of shader text (ShaderChunk.fog_*); the extra
// lines ride in those, behind a define only the materials named here carry.
import * as THREE from 'three';

// shared by every material that takes part (the same objects: set once a frame, read by all)
export const FX = {
  // a stage set spreading over the map in a circle (theater.js - 그랑・기뇰's acts): xy the circle's middle on the floor
  // (world x, z), z its radius (m); w 0: no set - 1: the set inside the circle, the map outside - -1: the other way
  // round (the map coming back from the middle). Of the two sides (worldSide) each is drawn only where it is
  bsRing: { value: new THREE.Vector4(0, 0, 0, 0) },
  // the set is cut off where the map it lies over ends (world x0, z0, x1, z1)
  bsRingBox: { value: new THREE.Vector4(-1e9, -1e9, 1e9, 1e9) },
};

const C = THREE.ShaderChunk;
C.fog_pars_vertex += `
#ifdef BS_WORLD_FX
	varying vec3 vBsView;
#endif
`;
C.fog_vertex += `
#ifdef BS_WORLD_FX
	vBsView = mvPosition.xyz;
#endif
`;
C.fog_pars_fragment += `
#ifdef BS_WORLD_FX
	varying vec3 vBsView;
	uniform vec4 bsRing;
	uniform vec4 bsRingBox;
#endif
`;
// (last of all: no picture is read after the pixel is given up)
C.fog_fragment += `
#if defined( BS_WORLD_FX ) && ( defined( BS_SIDE_MAP ) || defined( BS_SIDE_SET ) )
	{
		vec3 bsAt = cameraPosition + vBsView * mat3( viewMatrix );
		// (how far past the circle's edge on the side that is not this one's: above 0 - not drawn)
		float bsOut = ( distance( bsAt.xz, bsRing.xy ) - bsRing.z ) * bsRing.w;
		#ifdef BS_SIDE_SET
		float bsCut = max( bsOut, max( max( bsRingBox.x - bsAt.x, bsAt.x - bsRingBox.z ), max( bsRingBox.y - bsAt.z, bsAt.z - bsRingBox.w ) ) );
		#else
		float bsCut = - bsOut * abs( bsRing.w ) - ( 1.0 - abs( bsRing.w ) );
		#endif
		if ( bsCut > 0.0 ) discard;
	}
#endif
`;

// this material is of the world a stage set can lie over (its own changes to the shader, if it makes any,
// stay: set them before this)
// side 'map': it is of the map itself (its ground and walls, the events standing on it) - where a stage set spreads over
// the map (bsRing) it is drawn only on the map's side of the circle; what moves over either (monsters, companions, the
// sky) has no side and is drawn wherever it is
const TAKES = Symbol('worldFx'), SIDE = Symbol('worldSide');
const SIDES = { map: 'BS_SIDE_MAP', set: 'BS_SIDE_SET' };
export function worldFx(mat, side = null) {
  if (!mat || mat[TAKES]) return mat;
  mat[TAKES] = true;
  const has = k => Object.prototype.hasOwnProperty.call(mat, k);
  const own = has('onBeforeCompile') ? mat.onBeforeCompile : null;
  const key = has('customProgramCacheKey') ? String(mat.customProgramCacheKey()) : own ? own.toString() : '';
  mat.defines = { ...(mat.defines || {}), BS_WORLD_FX: '' };
  if (SIDES[side]) { mat.defines[SIDES[side]] = ''; mat[SIDE] = side; }
  mat.onBeforeCompile = (shader, renderer) => {
    own?.(shader, renderer);
    Object.assign(shader.uniforms, FX);
  };
  mat.customProgramCacheKey = () => `worldfx|${mat[SIDE] || ''}|${key}`;
  mat.needsUpdate = true;
  return mat;
}
// everything under an object that is of the map: of that side from now on (a map built to be a stage set: 'set')
export function worldSide(root, side) {
  const seen = new Set();
  root.traverse(o => {
    for (const mat of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
      if (seen.has(mat) || !mat[TAKES] || !mat[SIDE] || mat[SIDE] === side) continue;
      seen.add(mat);
      delete mat.defines[SIDES[mat[SIDE]]];
      mat.defines[SIDES[side]] = '';
      mat[SIDE] = side;
      mat.needsUpdate = true;
    }
  });
}
