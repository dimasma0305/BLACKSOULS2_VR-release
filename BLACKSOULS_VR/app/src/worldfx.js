// What the original lays over its map - a fog picture (a drifting mist, shade, ripples of light) and the drifting mist
// of リッチフォグ - worked into how the world itself is drawn (atmosphere.js sets it up): each
// thing of the world takes it by where it stands, instead of a sheet held before the eyes.
// Only what the original draws under those sheets takes part (worldFx: the map, the people and monsters standing in it,
// the sky): the hands, the windows, the marks on the floor, the pictures and the effects stay as they are.
// three.js draws every built-in material's distance fog through four pieces of shader text (ShaderChunk.fog_*); the
// extra lines ride in those, behind a define only the materials named here carry.
import * as THREE from 'three';

const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
blank.needsUpdate = true;

// shared by every material that takes part (the same objects: set once a frame, read by all)
export const FX = {
  // the map's fog picture, lying over the world. x: 0 none, 1 shown; y: how it is laid on (0 over, 1 added, 2 taken away -
  // RGSS blend types); z: its opacity (0..1)
  bsFog: { value: new THREE.Vector4(0, 0, 0, 0) },
  // xy where the picture has drifted to, zw 1 / its size (m)
  bsFogUv: { value: new THREE.Vector4(0, 0, 1, 1) },
  // (the screen's tone is laid over the view after this, the original's under it: what is added or taken away is made
  // as much stronger as the tone will weaken it)
  bsFogK: { value: new THREE.Vector3(1, 1, 1) },
  bsFogMap: { value: blank },
  // the drifting mist: its colour, w: 0 off / 1 on
  bsVeil: { value: new THREE.Vector4(1, 1, 1, 0) },
  // its three sheets: xy where each has drifted to, z its opacity (0..1)
  bsVeilUv: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },
  // xy: 1 / the sheets' size (m); z: 1 / the distance (m) from which the mist is as thick as it gets
  bsVeilScale: { value: new THREE.Vector3(1, 1, 0.25) },
  bsVeilMap: { value: blank },
};
export const BLANK_TEXTURE = blank;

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
	uniform vec4 bsFog;
	uniform vec4 bsFogUv;
	uniform vec3 bsFogK;
	uniform sampler2D bsFogMap;
	uniform vec4 bsVeil;
	uniform vec4 bsVeilUv[ 3 ];
	uniform vec3 bsVeilScale;
	uniform sampler2D bsVeilMap;
#endif
`;
C.fog_fragment += `
#ifdef BS_WORLD_FX
	vec3 bsAt = cameraPosition + vBsView * mat3( viewMatrix );
	// (seen from above the pictures lie on the floor; up a wall they lean, as light falling aslant would)
	vec2 bsFloor = bsAt.xz + bsAt.y * 0.4;
	if ( bsFog.x > 0.5 ) {
		vec4 bsT = texture2D( bsFogMap, bsFloor * bsFogUv.zw + bsFogUv.xy );
		float bsA = bsT.a * bsFog.z;
		if ( bsFog.y < 0.5 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, bsT.rgb, bsA );
		else if ( bsFog.y < 1.5 ) gl_FragColor.rgb = min( gl_FragColor.rgb + bsT.rgb * bsA * bsFogK, 1.0 );
		else gl_FragColor.rgb = max( gl_FragColor.rgb - bsT.rgb * bsA * bsFogK, 0.0 );
	}
	if ( bsVeil.w > 0.0 ) {
		float bsKeep = 1.0;
		for ( int i = 0; i < 3; i ++ ) bsKeep *= 1.0 - texture2D( bsVeilMap, bsFloor * bsVeilScale.xy + bsVeilUv[ i ].xy ).a * bsVeilUv[ i ].z;
		gl_FragColor.rgb = mix( gl_FragColor.rgb, bsVeil.rgb, ( 1.0 - bsKeep ) * bsVeil.w * min( 1.0, length( vBsView ) * bsVeilScale.z ) );
	}
#endif
`;

// this material is of the world the original draws under its fog sheets (its own changes to the shader, if it makes any,
// stay: set them before this)
const TAKES = Symbol('worldFx');
export function worldFx(mat) {
  if (!mat || mat[TAKES]) return mat;
  mat[TAKES] = true;
  const has = k => Object.prototype.hasOwnProperty.call(mat, k);
  const own = has('onBeforeCompile') ? mat.onBeforeCompile : null;
  const key = has('customProgramCacheKey') ? String(mat.customProgramCacheKey()) : own ? own.toString() : '';
  mat.defines = { ...(mat.defines || {}), BS_WORLD_FX: '' };
  mat.onBeforeCompile = (shader, renderer) => {
    own?.(shader, renderer);
    Object.assign(shader.uniforms, FX);
  };
  mat.customProgramCacheKey = () => 'worldfx|' + key;
  mat.needsUpdate = true;
  return mat;
}
