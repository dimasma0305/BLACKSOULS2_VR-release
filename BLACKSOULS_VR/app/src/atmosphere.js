// The original's screen effects that lie over the map, as its own scripts make them:
//  - the map's fog picture (BMSP マップフォグ: a line in the map's note - scriptdata.js mapFogOf): a picture of
//    Graphics/Parallaxes laid over the whole screen. A mist, shade or ripples of light lie over the world's floor at the
//    original's size and drift at its speeds. A picture that is rings round its middle (the 'darkness' of most maps: black
//    in the middle, lighter toward the edges, taken away from the view) only shades the rim of the original's screen - the
//    whole screen stays in plain sight: it is of the screen, not of the world, and is NOT shown (see loadFog)
//  - the drifting mist (リッチフォグ: rich_fog_start / rich_fog_stop): three sheets of Graphics/System/RichFog fading in and
//    out in turn and drifting - a thin white haze (about a fifth at its thickest, as the original's) over what stands
//    further than arm's length, its patches lying over the world
//    (both through the world's own shaders - worldfx.js)
//  - the weather (Game_Screen's: the map's note through RGSS3_自動天候 - scriptdata.js mapWeather - and the event command):
//    rain, storm and snow falling round the viewer in the world, as many as the weather is strong
//  - the film noise (スクリーンノイズ: start_noise / end_noise) and the flash of noise (思考ノイズ: brain_noise_start): the
//    original's sprites laid on the view as on its 640 x 480 screen - they are of the screen, not of the world. The flash
//    holds the game still for its 15 frames (main.js) and bends the whole picture in waves in the last 5 (renderBent)
// Each can be turned off (settings 맵 안개 / 날씨 / 화면 노이즈).
import * as THREE from 'three';
import { G } from './globals.js';
import { loadImage } from './assets.js';
import { T } from './mapgen/common.js';
import { mapWeather, mapFogOf } from './scriptdata.js';
import { FX, BLANK_TEXTURE } from './worldfx.js';

const PX = T / 32;                       // m in the world to a pixel of the original's screen (a tile is 32 of them)
const SCREEN_W = 640, SCREEN_H = 480;

// ---- the weather ----------------------------------------------------------------------------------------------
// how each falls (m/s; the original's drift is to the screen's left - west), a flake's size (m: its bitmap at the size a
// pixel of the screen looks, some metres off) and whether it is a streak along its fall or a flake facing the viewer
const WEATHER = {
  rain: { vel: [-1.5, -9, 0], size: [0.007, 0.2], streak: 1, sway: 0, opacity: 0.7 },
  storm: { vel: [-6, -12, 0], size: [0.014, 0.3], streak: 1, sway: 0, opacity: 0.7 },
  snow: { vel: [-0.4, -1.2, 0], size: [0.026, 0.026], streak: 0, sway: 0.25, opacity: 0.8 },
};
const TYPES = ['none', 'rain', 'storm', 'snow'];
const PER_POWER = 300, MAX_POWER = 9;    // flakes in the box round the viewer for each point of the weather's strength
const BOX = [24, 14, 24];                // m: the box round the viewer the weather falls in

const WEATHER_VERT = `
attribute vec4 seed;
uniform vec3 uCenter;
uniform vec3 uBox;
uniform vec3 uShift;
uniform vec3 uAlong;
uniform vec2 uSize;
uniform float uSway;
uniform float uStreak;
uniform float uTime;
varying vec2 vUv;
varying float vFade;
void main() {
	// its own place in the box, carried by its fall and brought back in at the other side: the box goes with the viewer,
	// the flakes stay where they are in the world
	vec3 p = seed.xyz * uBox + uShift;
	p.xz += uSway * vec2( sin( uTime * ( 0.7 + seed.w ) + seed.w * 40.0 ), cos( uTime * ( 0.5 + seed.w * 0.7 ) + seed.w * 23.0 ) );
	vec3 local = mod( p - uCenter, uBox ) - 0.5 * uBox;
	vec3 world = uCenter + local;
	vec3 e = abs( local ) / ( 0.5 * uBox );
	float d = distance( world, cameraPosition );
	// (thinning out toward the box's sides, and none in the eye itself)
	vFade = ( 1.0 - smoothstep( 0.75, 1.0, max( e.x, e.z ) ) ) * smoothstep( 0.2, 0.5, d );
	vec3 side;
	vec3 up;
	if ( uStreak > 0.5 ) {
		up = - uAlong;
		side = normalize( cross( up, cameraPosition - world ) );
	} else {
		side = vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] );
		up = vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] );
	}
	world += side * position.x * uSize.x + up * position.y * uSize.y;
	vUv = uv;
	gl_Position = projectionMatrix * viewMatrix * vec4( world, 1.0 );
}`;
const WEATHER_FRAG = `
uniform sampler2D map;
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
varying float vFade;
void main() {
	vec4 t = texture2D( map, vUv );
	float a = t.a * uOpacity * vFade;
	if ( a < 0.004 ) discard;
	gl_FragColor = vec4( uColor * t.rgb, a );
}`;

// the flakes' pictures, as Spriteset_Weather draws its bitmaps (white, 192 / 96 of 255 opaque): the rain's line, the
// storm's line with its two soft sides, the snow's 6 x 6 flake
function weatherTextures() {
  const make = (w, h, draw, filter) => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    draw((x, y, ww, hh, a) => { ctx.fillStyle = `rgba(255,255,255,${a / 255})`; ctx.fillRect(x, y, ww, hh); });
    const t = new THREE.CanvasTexture(c);
    t.magFilter = filter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false;
    return t;
  };
  return {
    rain: make(1, 4, f => f(0, 0, 1, 4, 192), THREE.LinearFilter),
    storm: make(3, 4, f => { f(0, 0, 1, 4, 96); f(1, 0, 1, 4, 192); f(2, 0, 1, 4, 96); }, THREE.LinearFilter),
    // (ctx.fillRect lays one over the other: the flake's inner part cleared first, so each pixel is 192 or 96 as the bitmap's)
    snow: make(6, 6, f => { f(0, 1, 6, 4, 96); f(1, 0, 4, 1, 96); f(1, 5, 4, 1, 96); }, THREE.NearestFilter),
  };
}
function snowCore(tex) {
  const ctx = tex.image.getContext('2d');
  for (const [x, y, w, h] of [[1, 2, 4, 2], [2, 1, 2, 4]]) { ctx.clearRect(x, y, w, h); ctx.fillStyle = 'rgba(255,255,255,0.753)'; ctx.fillRect(x, y, w, h); }
  tex.needsUpdate = true;
}

// ---- the picture bent in waves (the flash of noise) ------------------------------------------------------------------
// The original shows its frozen screen as two sprites - the upper half and the lower - each drawn with RGSS's wave effect:
// "a sinusoidal function to draw the sprite with each line's horizontal position slightly different from the last" (the
// help). Brain_Noise#create_sprite: wave_amp 3 / 2 pixels of the 640 wide screen, wave_length 180 lines, wave_phase 0 / 90
// degrees gone on by the one update it gets (1000 / 180 degrees, as mkxp - the open re-implementation - advances it: the
// help does not say by how much), zoom_x 1.005 about the middle. The same here, line for line, on each eye's picture.
const BENT_VERT = `
void main() {
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;
const BENT_FRAG = `
uniform sampler2D tFrame;
uniform vec2 uSize;
uniform vec4 uViews[ 2 ];
uniform int uCount;
uniform float uBend;
uniform sampler2D dotsMap;
uniform vec2 uDotsSize;
uniform float uDots;
void main() {
	// (which eye's picture this point is of)
	vec4 v = uViews[ 0 ];
	vec2 q = gl_FragCoord.xy - v.xy;
	if ( uCount > 1 && ( q.x < 0.0 || q.y < 0.0 || q.x >= v.z || q.y >= v.w ) ) v = uViews[ 1 ];
	vec2 p = ( gl_FragCoord.xy - v.xy ) / v.zw;
	float row = ( 1.0 - p.y ) * 480.0;
	float up = step( row, 240.0 );
	float deg = mix( 95.5556 + ( row - 240.0 ) * 2.0, 5.5556 + row * 2.0, up );
	float px = uBend * mix( 2.0, 3.0, up ) * sin( radians( deg ) );
	// (where this point of the bent picture is in the straight one; uBend 0: the picture as it is)
	float sx = clamp( 0.5 + ( p.x - px / 640.0 - 0.5 ) / mix( 1.0, 1.005, uBend ), 0.0, 1.0 );
	vec4 c = texture2D( tFrame, ( v.xy + vec2( sx, p.y ) * v.zw ) / uSize );
	if ( uDots > 0.5 ) {
		// (the flash's dots: of the picture the original bends - over the kept picture, bent with it)
		vec4 d = texture2D( dotsMap, vec2( sx * 640.0, row ) / uDotsSize );
		c.rgb = mix( c.rgb, d.rgb, d.a );
	}
	gl_FragColor = c;
}`;
const _size = new THREE.Vector2();

// ---- the noise: pictures of the screen --------------------------------------------------------------------------------
// The film noise and the flash's dots are sprites laid on the original's screen itself, pixel for pixel. Here the whole view
// is that screen: a sheet over all of the picture (each eye's in a headset) on which a point's place is its place on the
// original's 640 x 480 screen - the same share of the view's width and of its height, so everything lies and is as large
// on the view as on the original's screen. (A view that is not 4 : 3 shows the pictures that much wider or narrower.)
const SCREEN_VERT = `
varying vec2 vUv;
void main() {
	vUv = position.xy * 0.5 + 0.5;
	gl_Position = vec4( position.xy, 0.0, 1.0 );
}`;
const SCREEN_PX = `vec2 px = vec2( vUv.x * ${SCREEN_W}.0, ( 1.0 - vUv.y ) * ${SCREEN_H}.0 );`;
// NoiseBase_Sprite: the grain's bitmap standing at x = -uShift, added to the screen (blend_type 1) - where the bitmap
// ends short of the screen's right edge there is none, as in the original (its width less 544, a narrower screen's)
const GRAIN_FRAG = `
uniform sampler2D map;
uniform vec2 uMapSize;
uniform float uShift;
uniform float uOpacity;
varying vec2 vUv;
void main() {
	${SCREEN_PX}
	vec2 at = vec2( px.x + uShift, px.y );
	if ( at.x >= uMapSize.x || at.y >= uMapSize.y ) discard;
	vec4 t = texture2D( map, at / uMapSize );
	gl_FragColor = vec4( t.rgb, t.a * uOpacity );
}`;
// NoiseLine_Sprite x 4 (a bitmap one pixel wide standing at x, its top uLines.y above the screen's) and NoiseDot_Sprite
// (its bitmap at x, y, zoomed and turned counterclockwise about its top left corner), each laid over the one before
const MARKS_FRAG = `
uniform sampler2D lineMap;
uniform float uLineH;
uniform vec3 uLines[ 4 ];
uniform sampler2D dotMap;
uniform vec2 uDotSize;
uniform vec4 uDot;
uniform vec2 uDotZoom;
varying vec2 vUv;
vec4 over( vec4 under, vec4 top ) {
	float a = top.a + under.a * ( 1.0 - top.a );
	return a > 0.0 ? vec4( ( top.rgb * top.a + under.rgb * under.a * ( 1.0 - top.a ) ) / a, a ) : vec4( 0.0 );
}
void main() {
	${SCREEN_PX}
	vec4 c = vec4( 0.0 );
	for ( int i = 0; i < 4; i ++ ) {
		float dx = px.x - uLines[ i ].x;
		if ( dx >= 0.0 && dx < 1.0 && uLines[ i ].z > 0.0 ) {
			vec4 t = texture2D( lineMap, vec2( 0.5, ( px.y + uLines[ i ].y ) / uLineH ) );
			c = over( c, vec4( t.rgb, t.a * uLines[ i ].z ) );
		}
	}
	if ( uDot.z > 0.0 ) {
		vec2 d = px - uDot.xy;
		float cs = cos( uDot.w ), sn = sin( uDot.w );
		vec2 q = vec2( d.x * cs - d.y * sn, d.x * sn + d.y * cs ) / uDotZoom;
		if ( q.x >= 0.0 && q.y >= 0.0 && q.x < uDotSize.x && q.y < uDotSize.y ) {
			vec4 t = texture2D( dotMap, q / uDotSize );
			c = over( c, vec4( t.rgb, t.a * uDot.z ) );
		}
	}
	if ( c.a <= 0.0 ) discard;
	gl_FragColor = c;
}`;
// Brain_Noise's @over_sprite: its bitmap at the screen's top left, over everything
const DOTS_FRAG = `
uniform sampler2D map;
uniform vec2 uMapSize;
varying vec2 vUv;
void main() {
	${SCREEN_PX}
	gl_FragColor = texture2D( map, px / uMapSize );
}`;
function screenSheet(uniforms, fragmentShader, order, blending = THREE.NormalBlending) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms, vertexShader: SCREEN_VERT, fragmentShader,
    transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, blending }));
  m.renderOrder = order;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}
// a picture of Graphics/System as a sprite draws it: its own pixels, its values as they are, its first row its top
async function systemTexture(name) {
  const img = await loadImage('Graphics/System', name).catch(() => null);
  if (!img) return null;
  const t = new THREE.Texture(img);
  t.flipY = false;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
const rand = n => Math.floor(Math.random() * n);
const pick = a => a[rand(a.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LINE_VX = [-2, -1, -1, 0, 1, 1, 2], LINE_OS = [-50, -20, -10, 0, 10, 20, 30, 50];
// the flash of noise (Brain_Noise#update): Graphics.transition first - 10 frames by default (the help), between two screens
// that are the same, so the game only stands still - then the bent picture with its dots for 5 frames more
const BRAIN_HOLD = 10, BRAIN_SHOW = 5;
const BRAIN_SE = { name: 'Paralyze2', volume: 100, pitch: 190 };

export class Atmosphere {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.time = 0;
    this.frames = 0;
    this.fx = FX;                        // (what the world's shaders read - worldfx.js)
    // the flash of noise: the picture drawn once more into a sheet of its own and laid back bent (render / renderBent)
    this.bent = { on: false, broken: false, targets: new Map(), scene: null, cam: null, uniforms: null, lastUse: 0, count: 0, stills: 0 };
    this.holdId = 0;                     // (which flash a kept picture is of)
    // Game_Screen's weather: its kind, how strong it is now, where that is going and in how many frames
    this.weather = { type: 'none', power: 0, target: 0, duration: 0 };
    this.remote = null;                  // (a co-op guest on a map another runs: that one's mist, noise and weather)
    // the map's fog picture
    this.fog = null; this.fogTex = null; this.fogKind = ''; this.fogSize = [1, 1]; this.fogEnd = [0, 0, 0, 0];
    this.fogToken = 0; this.fogFrames = 0;
    // the drifting mist's three sheets (Spriteset_Richfog): which is fading out, where each has drifted to, how opaque
    this.mist = { f: 0, x: [rand(SCREEN_W), rand(SCREEN_W), rand(SCREEN_W)], y: [rand(SCREEN_H), rand(SCREEN_H), rand(SCREEN_H)], op: [100, 50, 0], tex: null, asked: false, mean: 0.35 };
    // the film noise (Spriteset_Noise): the grain, four scratches, a speck
    this.noise = { ready: false, asked: false, shift: 0, blink: true, grain: null, marks: null,
      lines: [50, 350, 400, 500].map(x => ({ x, y: 0, op: 255, vx: pick(LINE_VX), os: pick(LINE_OS) })),
      dot: { x: 0, y: 0, zx: 1, zy: 1, angle: 0, op: 0 } };
    this.brain = 0; this.brainMesh = null; this.brainAsked = false; this.muted = [];
    this.makeWeather();
    this.bgSeen = null; this.bgBase = new THREE.Color();
  }

  // ---- what shows now ----
  system() { return G.state?.system || null; }
  mistOn() { return this.remote ? !!this.remote.fog : !!this.system()?.richFog; }
  noiseOn() { return this.remote ? !!this.remote.noise : !!this.system()?.filmNoise; }
  shownWeather() { return this.remote ? this.remote.weather : this.weather; }
  // (co-op: what the one running a map shows, for those on it - coop/host.js screenMsg, coop/pvp.js applyScreen)
  fxState() {
    const w = this.weather;
    return [this.system()?.richFog ? 1 : 0, this.system()?.filmNoise ? 1 : 0, Math.max(0, TYPES.indexOf(w.target > 0 ? w.type : 'none')), Math.round(w.target * 10) / 10];
  }
  setRemote(fx) {
    this.remote = Array.isArray(fx) ? { fog: !!fx[0], noise: !!fx[1], weather: { type: TYPES[fx[2]] || 'none', power: clamp(+fx[3] || 0, 0, MAX_POWER) } } : null;
  }

  // ---- the map ----
  // a map entered (not the same map built again): the weather its note asks for - unless this is the map the weather kept
  // with the game was last set on (a save loaded: as it was) - and its fog picture
  enterMap(map, mapId) {
    const sys = this.system(), note = map?.note || '';
    if (sys) {
      // (no script setting it by the map: the game's own weather goes on from map to map, as kept with the game)
      const kept = (sys.fxMap === mapId && sys.weather) || mapWeather(note) || sys.weather || { type: 'none', power: 0 };
      this.setWeather(kept.type, kept.power, 0);
      sys.fxMap = mapId;
      this.keepWeather();
    }
    this.setMapFog(mapFogOf(note));
    this.readyBrainNoise();              // (its picture ready before its first flash: that lasts 5 frames)
  }
  // Game_Screen#change_weather
  setWeather(type, power, duration) {
    const w = this.weather;
    type = TYPES.includes(String(type)) ? String(type) : 'none';
    duration = Math.max(0, Math.floor(+duration || 0));
    if (type !== 'none' || duration === 0) w.type = type;
    w.target = type === 'none' ? 0 : clamp(+power || 0, 0, MAX_POWER);
    w.duration = duration;
    if (duration === 0) w.power = w.target;
    this.keepWeather();
  }
  keepWeather() {
    const sys = this.system(), w = this.weather;
    if (sys) sys.weather = { type: w.target > 0 ? w.type : 'none', power: w.target };
  }
  // the scripts' own commands, from an event's script call (rubyexpr.js)
  hook(name) {
    const sys = this.system();
    if (name === 'rich_fog_start' || name === 'rich_fog_stop') { if (sys) sys.richFog = name === 'rich_fog_start'; }
    else if (name === 'start_noise' || name === 'end_noise') { if (sys) sys.filmNoise = name === 'start_noise'; }
    else if (name === 'brain_noise_start') this.startBrainNoise();
  }

  // ---- the map's fog picture ----
  setMapFog(fog) {
    const same = (a, b) => !!a === !!b && (!a || (a.file === b.file && a.xspd === b.xspd && a.yspd === b.yspd && a.alpha === b.alpha && a.blend === b.blend));
    if (same(fog, this.fog)) { this.fog = fog; return; }
    const sameFile = fog && this.fog && fog.file === this.fog.file && (this.fogTex || this.fogKind === 'vignette');
    this.fog = fog;
    this.fogFrames = 0;
    if (sameFile) return;
    const token = ++this.fogToken;
    this.dropFogTexture();
    this.fogKind = '';                   // ('' until its picture is read, then 'pattern' or 'vignette')
    if (fog) this.loadFog(fog, token).catch(e => console.warn('[atmosphere] fog picture', fog.file, e));
  }
  dropFogTexture() {
    if (this.fogTex) { if (FX.bsFogMap.value === this.fogTex) FX.bsFogMap.value = BLANK_TEXTURE; this.fogTex.dispose(); this.fogTex = null; }
  }
  async loadFog(fog, token) {
    const img = await loadImage('Graphics/Parallaxes', fog.file).catch(() => null);
    if (token !== this.fogToken || !img) return;
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (!w || !h) return;
    // what the picture is, from a small copy of it: rings round its middle, or not
    const aw = Math.min(160, w), ah = Math.max(1, Math.round(h * aw / w));
    const c = document.createElement('canvas');
    c.width = aw; c.height = ah;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, aw, ah);
    const d = ctx.getImageData(0, 0, aw, ah).data;
    const N = 64, sum = new Float64Array(N * 4), sq = new Float64Array(N), cnt = new Float64Array(N), all = [0, 0, 0, 0];
    const cx = (aw - 1) / 2, cy = (ah - 1) / 2, rMax = Math.hypot(cx, cy) || 1;
    for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
      const b = Math.min(N - 1, Math.floor(Math.hypot(x - cx, y - cy) / rMax * N)), i = (y * aw + x) * 4;
      const lum = (d[i] + d[i + 1] + d[i + 2]) / 3 * d[i + 3] / 255;
      for (let k = 0; k < 4; k++) { sum[b * 4 + k] += d[i + k]; all[k] += d[i + k]; }
      sq[b] += lum * lum; cnt[b]++;
    }
    let lo = 255, hi = 0, spread = 0, rings = 0;
    for (let b = 0; b < N; b++) {
      if (!cnt[b]) continue;
      const mean = (sum[b * 4] + sum[b * 4 + 1] + sum[b * 4 + 2]) / 3 / cnt[b] * (sum[b * 4 + 3] / cnt[b] / 255);
      lo = Math.min(lo, mean); hi = Math.max(hi, mean);
      spread += Math.sqrt(Math.max(0, sq[b] / cnt[b] - mean * mean)); rings++;
    }
    spread /= rings || 1;
    // (a picture the size of the screen whose every ring is of one value, and whose rings differ: 12 and 30 of 255)
    if (w >= 320 && h >= 240 && hi - lo > 30 && spread < 12) {
      // A picture dark or light round its middle shades the rim of the original's SCREEN and leaves its middle as it is:
      // all the screen shows stays in plain sight. It is of the screen, not of the world - nothing of it is laid on the
      // world. (2026-11-25 it was made distance from the viewer: what stood far off went black, a darkness the original
      // never shows - the user's own screenshot of 도서관의 꿈, map 101, shows the whole room. Taken out 2026-11-27.)
      this.fogKind = 'vignette';
      console.info(`[atmosphere] map fog ${fog.file}: a shade round the screen's rim - not shown`);
      return;
    }
    const tex = new THREE.Texture(img);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.flipY = false;                                           // (down the picture is south: +z)
    tex.needsUpdate = true;
    this.fogSize = [w * PX, h * PX];
    this.fogEnd = all.map(v => v / (aw * ah) / 255);
    this.fogTex = tex;
    this.fogKind = 'pattern';
    console.info(`[atmosphere] map fog ${fog.file}: over the world, opacity ${fog.alpha}, blend ${fog.blend}`);
  }

  // ---- the weather's flakes ----
  makeWeather() {
    const n = PER_POWER * MAX_POWER;
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    geo.instanceCount = 0;
    this.weatherTex = weatherTextures();
    snowCore(this.weatherTex.snow);
    this.weatherU = {
      map: { value: this.weatherTex.rain }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...BOX) },
      uShift: { value: new THREE.Vector3() }, uAlong: { value: new THREE.Vector3(0, -1, 0) }, uSize: { value: new THREE.Vector2(0.01, 0.2) },
      uSway: { value: 0 }, uStreak: { value: 1 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(1, 1, 1) }, uOpacity: { value: 0.7 },
    };
    // (after the screen's tone - 2990 / 2991 - and under the pictures - 2991.5: the original's weather is of its second
    // viewport, which the map's tone does not colour; walls and people in front of a flake still hide it)
    const mat = new THREE.ShaderMaterial({ uniforms: this.weatherU, vertexShader: WEATHER_VERT, fragmentShader: WEATHER_FRAG,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false });
    this.weatherMesh = new THREE.Mesh(geo, mat);
    this.weatherMesh.name = 'weather';
    this.weatherMesh.frustumCulled = false;
    this.weatherMesh.renderOrder = 2991.2;
    this.weatherMesh.visible = false;
    this.weatherShift = [0, 0, 0];
    this.scene.add(this.weatherMesh);
  }

  // ---- the noise: pictures of the screen ----
  // (the film noise's viewports stand at z 90 - 92: over the pictures and the flash, under the windows and the fade)
  async makeNoise() {
    const [base, line, dot] = await Promise.all([systemTexture('noise_base'), systemTexture('noise_line'), systemTexture('noise_dot')]);
    const n = this.noise;
    if (!base || !line || !dot) return;  // (a game without the script's pictures: no noise)
    n.grainU = { map: { value: base }, uMapSize: { value: new THREE.Vector2(base.image.width, base.image.height) }, uShift: { value: 0 }, uOpacity: { value: 1 } };
    n.grain = screenSheet(n.grainU, GRAIN_FRAG, 2993, THREE.AdditiveBlending);
    n.marksU = { lineMap: { value: line }, uLineH: { value: line.image.height }, uLines: { value: n.lines.map(() => new THREE.Vector3()) },
      dotMap: { value: dot }, uDotSize: { value: new THREE.Vector2(dot.image.width, dot.image.height) }, uDot: { value: new THREE.Vector4() }, uDotZoom: { value: new THREE.Vector2(1, 1) } };
    n.marks = screenSheet(n.marksU, MARKS_FRAG, 2993.1);
    this.scene.add(n.grain, n.marks);
    n.ready = true;
  }
  tickNoise() {
    const n = this.noise;
    n.shift = rand(156);                 // (the bitmap's width less 544, as the script has it: x = -rand(156))
    n.blink = !n.blink;
    for (const l of n.lines) {
      l.x = clamp(l.x + l.vx, 0, SCREEN_W);
      l.y = rand(120);
      l.op = clamp(l.op + l.os, 0, 255);
      if (!rand(6)) l.vx = pick(LINE_VX);
      if (!rand(6)) l.os = pick(LINE_OS);
    }
    const d = n.dot;
    if (!rand(50)) { d.zx = (rand(100) + 1) / 100; d.zy = (rand(100) + 1) / 100; d.angle = rand(360); d.x = rand(SCREEN_W); d.y = rand(SCREEN_H); d.op = 255; }
    else d.op = 0;
  }
  // the flash of noise (Brain_Noise#update): its sound, the music silent; the game stands still for 10 frames (the
  // original's Graphics.transition between two screens that are the same) and for 5 more, in which the picture of dots lies
  // over everything and the whole picture - the windows, what is held, the dots - is bent sideways in waves.
  // Nothing of the game goes on meanwhile (main.js: holding), and the picture itself stands still (render) - a headset's
  // too, unless the setting lets its view go on following the head.
  startBrainNoise() {
    G.audio?.playSe?.(BRAIN_SE);
    if (!this.brain) {
      const a = G.audio;
      this.muted = [];
      for (const l of [a?.bgm, a?.bgs]) if (l?.el && !l.el._ramp && l.el.volume > 0) { this.muted.push([l.el, l.el.volume]); l.el.volume = 0; }
    }
    this.brain = BRAIN_HOLD + BRAIN_SHOW;
    this.holdId++;
    this.readyBrainNoise();
  }
  // the game stands still (all of the flash) / the bent picture with its dots shows (its last frames)
  holding() { return this.brain > 0; }
  showing() { return this.brain > 0 && this.brain <= BRAIN_SHOW; }
  // (main.js, in place of a frame of the game while it stands still)
  tickHold() { if (this.brain > 0 && --this.brain === 0) this.endBrainNoise(); }
  readyBrainNoise() {
    if (this.brainAsked) return;
    this.brainAsked = true;
    // (and the bent picture's own shader made now: not in the middle of the first flash)
    try { this.makeBent(); G.three?.renderer?.compile?.(this.bent.scene, this.bent.cam); } catch (e) { console.warn('[atmosphere] bent picture shader', e); }
    systemTexture('BrainNoise').then(t => {
      if (!t) return;                    // (a game without the script's picture: its sound and its standing still only)
      this.brainMesh = screenSheet({ map: { value: t }, uMapSize: { value: new THREE.Vector2(t.image.width, t.image.height) } }, DOTS_FRAG, 3200);
      this.scene.add(this.brainMesh);
    }).catch(() => {});
  }
  endBrainNoise() {
    for (const [el, v] of this.muted) if (!el._ramp) el.volume = v;
    this.muted = [];
  }

  // ---- 60 Hz ----
  updateLogic() {
    this.frames++;
    const w = this.weather;
    if (w.duration > 0) {                // Game_Screen#update_weather
      const d = w.duration;
      w.power = (w.power * (d - 1) + w.target) / d;
      w.duration--;
      if (w.duration === 0 && w.target === 0) w.type = 'none';
    }
    this.fogFrames++;
    if (this.mistOn()) {                 // Spriteset_Richfog#update
      const m = this.mist;
      for (let i = 0; i < 3; i++) m.op[i] = clamp(m.op[i] + (i === m.f ? -2 : 1), 0, 255);
      if (m.op[m.f] === 0) { m.x[m.f] = rand(SCREEN_W); m.y[m.f] = rand(SCREEN_H); m.f = (m.f + 1) % 3; }
      if (this.frames % 5 === 0) for (let i = 0; i < 3; i++) { m.x[i]++; m.y[i]++; }
    }
    if (this.noiseOn() && this.frames % 3 === 0) this.tickNoise();       // Spriteset_Noise#update
  }

  // ---- every frame ----
  // active: in the game, a map shown
  frame(dt, active, head) {
    if (this.brain > 0 && !active) { this.brain = 0; this.endBrainNoise(); }      // (the game left meanwhile)
    if (this.holding()) dt = 0;          // (the flash of noise: nothing falls or drifts on while the game stands still)
    this.time += dt;
    const s = G.settings;
    // the map's fog picture
    const fog = active && s.fxFog !== false && this.fogTex ? this.fog : null;
    if (fog) {
      FX.bsFog.value.set(1, fog.blend, fog.alpha / 255, 0);
      FX.bsFogMap.value = this.fogTex;
      // (BMSP: the picture's origin goes on by speed / 20 pixels a frame)
      const w = this.fogSize[0] / PX, h = this.fogSize[1] / PX, wrap = v => v - Math.floor(v);
      FX.bsFogUv.value.set(wrap(fog.xspd * this.fogFrames / 20 / w), wrap(fog.yspd * this.fogFrames / 20 / h), 1 / this.fogSize[0], 1 / this.fogSize[1]);
      const t = G.screen?.tone || { r: 0, g: 0, b: 0 };
      const k = v => 1 / Math.max(0.25, 1 + Math.min(0, v) / 255);
      FX.bsFogK.value.set(k(t.r), k(t.g), k(t.b));
    } else FX.bsFog.value.x = 0;
    // the drifting mist
    const mist = active && s.fxFog !== false && this.mistOn();
    if (mist && !this.mist.asked) {
      this.mist.asked = true;
      loadImage('Graphics/System', 'RichFog').then(img => {
        const t = new THREE.Texture(img);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.flipY = false;
        t.needsUpdate = true;
        this.mist.tex = t;
        FX.bsVeilMap.value = t;
        FX.bsVeilScale.value.set(1 / (img.width * PX), 1 / (img.height * PX), 1 / 4);
        this.mist.w = img.width; this.mist.h = img.height;
      }).catch(() => {});
    }
    const m = this.mist;
    if (mist && m.tex) {
      FX.bsVeil.value.w = 1;
      for (let i = 0; i < 3; i++) FX.bsVeilUv.value[i].set((m.x[i] % m.w) / m.w, (m.y[i] % m.h) / m.h, m.op[i] / 255, 0);
    } else FX.bsVeil.value.w = 0;
    this.tintBackground(fog, mist && m.tex);
    // the weather
    const w = this.shownWeather(), kind = WEATHER[w.type];
    const falls = active && s.fxWeather !== false && kind && w.power > 0;
    this.weatherMesh.visible = !!falls;
    if (falls) {
      const u = this.weatherU;
      this.weatherMesh.geometry.instanceCount = Math.min(PER_POWER * MAX_POWER, Math.floor(w.power * PER_POWER));
      u.map.value = this.weatherTex[w.type];
      u.uSize.value.set(kind.size[0], kind.size[1]);
      u.uStreak.value = kind.streak; u.uSway.value = kind.sway; u.uOpacity.value = kind.opacity;
      u.uAlong.value.set(...kind.vel).normalize();
      // (Spriteset_Weather#dimness: its own viewport darker by 6 for each point of strength - the flakes with it)
      const dim = 1 - Math.floor(w.power * 6) / 255;
      u.uColor.value.setRGB(dim, dim, dim);
      for (let i = 0; i < 3; i++) this.weatherShift[i] = (this.weatherShift[i] + kind.vel[i] * dt) % BOX[i];
      u.uShift.value.set(...this.weatherShift);
      u.uTime.value = this.time % 3600;
      if (head) u.uCenter.value.copy(head); else this.camera.getWorldPosition(u.uCenter.value);
    }
    // the film noise
    const n = this.noise;
    const noise = active && s.fxNoise !== false && this.noiseOn();
    if (noise && !n.asked) { n.asked = true; this.makeNoise().catch(() => {}); }
    if (n.ready) {
      n.grain.visible = n.marks.visible = noise;
      n.grainU.uShift.value = n.shift;
      n.grainU.uOpacity.value = (n.blink ? 230 : 255) / 255;
      n.lines.forEach((l, i) => n.marksU.uLines.value[i].set(l.x, l.y, l.op / 255));
      const d = n.dot;
      n.marksU.uDot.value.set(d.x, d.y, d.op / 255, THREE.MathUtils.degToRad(d.angle));
      n.marksU.uDotZoom.value.set(d.zx, d.zy);
    }
    // (the flash's dots and the bent picture: its last frames; before them the game only stands still)
    const flash = active && s.fxNoise !== false && this.showing();
    if (this.brainMesh) this.brainMesh.visible = flash;
    this.bent.on = flash;
    // (the sheet the bent picture is drawn through is as large as the picture: let go of a while after the last flash)
    if (this.bent.targets.size && !flash && this.time - this.bent.lastUse > 20) { for (const t of this.bent.targets.values()) t.dispose(); this.bent.targets.clear(); }
  }
  // ---- the picture drawn ----
  // (main.js and the PC monitor's view draw through this) As ever - but for the flash of noise:
  //  - while the game stands still for it the picture stands still too, as the original's screen does: the first of those
  //    frames is kept (drawn once more into a sheet of its own) and laid back in place of a new drawing. In a headset the
  //    picture then does not follow the head for that quarter of a second - setting 순간 노이즈 때 화면 → 머리를 따라옴
  //    draws it anew every frame instead (the world standing still in it);
  //  - in its last frames the picture is bent sideways in waves, line by line (BENT_FRAG), with the dots over it: the
  //    windows and what is held with it, as all of the original's screen bends.
  // If any of it cannot be drawn, the picture is drawn as ever from then on.
  render(renderer, scene, camera) {
    const b = this.bent;
    if (!b.broken && this.holding() && G.settings.noiseView !== 'follow') {
      try { this.renderStill(renderer, scene, camera); return; }
      catch (e) { b.broken = true; console.warn('[atmosphere] the still picture could not be drawn - left out from now on', e); }
    }
    renderer.render(scene, camera);
    if (!b.on || b.broken) return;
    try { this.renderBent(renderer, scene, camera); }
    catch (e) { b.broken = true; console.warn('[atmosphere] the bent picture could not be drawn - left out from now on', e); }
  }
  // the sheet a kept picture is laid back through
  makeBent() {
    const b = this.bent;
    if (b.scene) return;
    b.uniforms = { tFrame: { value: null }, uSize: { value: new THREE.Vector2() }, uViews: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uCount: { value: 1 },
      uBend: { value: 0 }, dotsMap: { value: null }, uDotsSize: { value: new THREE.Vector2(1, 1) }, uDots: { value: 0 } };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: b.uniforms, vertexShader: BENT_VERT, fragmentShader: BENT_FRAG,
      depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    quad.frustumCulled = false;
    b.scene = new THREE.Scene();
    b.scene.add(quad);
    b.cam = new THREE.Camera();
  }
  // a renderer's own sheet, as large as its picture - the game's (the headset's or the page's) and the PC monitor's view of a
  // headset's play (spectator.js) each have theirs - and where that renderer's picture goes
  sheetOf(renderer) {
    const b = this.bent, target = renderer.getRenderTarget();
    const size = target ? _size.set(target.width, target.height) : renderer.getDrawingBufferSize(_size);
    const w = Math.floor(size.x), h = Math.floor(size.y);
    if (!(w > 0 && h > 0)) throw new Error('no picture to draw into');
    let sheet = b.targets.get(renderer);
    if (!sheet || sheet.width !== w || sheet.height !== h) {
      sheet?.dispose();
      // (drawn into as the screen itself is - the same shaders, their colours as they go to the screen: three.js does that
      // for a headset's sheet, and this one says it is one. No smoothing of edges: a quarter of a second)
      sheet = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      sheet.isXRRenderTarget = true;
      sheet.texture.colorSpace = THREE.SRGBColorSpace;
      sheet.texture.internalFormat = 'RGBA8';
      b.targets.set(renderer, sheet);
    }
    return { sheet, target, w, h };
  }
  // the scene drawn into a sheet (each eye's part of it, where the picture is a headset's)
  drawInto(renderer, scene, camera, sheet, target) {
    renderer.setRenderTarget(sheet);
    try { renderer.render(scene, camera); } finally { renderer.setRenderTarget(target); }
  }
  // a sheet laid over the whole picture: as it is, or bent in waves - with the flash's dots over it (dots) where they are
  // not in the picture kept
  layBack(renderer, sheet, w, h, bend, dots) {
    const b = this.bent, u = b.uniforms, xr = renderer.xr, eyes = xr.enabled && xr.isPresenting ? xr.getCamera().cameras : [];
    u.tFrame.value = sheet.texture;
    u.uSize.value.set(w, h);
    u.uCount.value = Math.min(2, eyes.length) || 1;
    if (eyes.length) eyes.slice(0, 2).forEach((c, i) => u.uViews.value[i].copy(c.viewport));
    else u.uViews.value[0].set(0, 0, w, h);
    u.uBend.value = bend ? 1 : 0;
    const du = dots && this.brainMesh ? this.brainMesh.material.uniforms : null;
    u.uDots.value = du ? 1 : 0;
    if (du) { u.dotsMap.value = du.map.value; u.uDotsSize.value.copy(du.uMapSize.value); }
    // (one sheet over the whole picture, both eyes at once - not drawn once for each eye's camera; laid over what is there)
    const wasXr = xr.enabled, wasClear = renderer.autoClear;
    xr.enabled = false; renderer.autoClear = false;
    try { renderer.render(b.scene, b.cam); } finally { xr.enabled = wasXr; renderer.autoClear = wasClear; }
    b.lastUse = this.time; b.count++;
  }
  // the game standing still for the flash: the first frame of it drawn as ever and kept; after it the kept picture laid back -
  // bent, and its dots over it, in the flash's last frames (the original takes its picture of the screen once, too)
  renderStill(renderer, scene, camera) {
    const b = this.bent;
    this.makeBent();
    const { sheet, target, w, h } = this.sheetOf(renderer);
    if (sheet.heldFor !== this.holdId) {
      const dots = this.brainMesh, shown = !!dots?.visible;
      if (dots) dots.visible = false;      // (laid on with the bending, not kept in the picture)
      try { renderer.render(scene, camera); this.drawInto(renderer, scene, camera, sheet, target); } finally { if (dots) dots.visible = shown; }
      sheet.heldFor = this.holdId;
      b.lastUse = this.time; b.stills++;
      return;
    }
    this.layBack(renderer, sheet, w, h, b.on, b.on);
  }
  // the bent picture of a game whose view goes on (the setting): drawn as ever first, so it is there whatever comes of the
  // rest; then once more into the sheet, and that laid back over it bent (its dots are in the picture: the scene's own)
  renderBent(renderer, scene, camera) {
    this.makeBent();
    const { sheet, target, w, h } = this.sheetOf(renderer);
    this.drawInto(renderer, scene, camera, sheet, target);
    this.layBack(renderer, sheet, w, h, true, false);
  }
  // where nothing is drawn (no sky picture: the sky's own colour behind everything) the fog picture and the mist lie
  // too, as far off as can be
  tintBackground(fog, mist) {
    const bg = this.scene.background;
    if (!bg?.isColor) return;
    if (bg !== this.bgSeen) { this.bgSeen = bg; this.bgBase.copy(bg); this.bgTinted = false; }
    if (!fog && !mist) { if (this.bgTinted) { bg.copy(this.bgBase); this.bgTinted = false; } return; }
    const c = this.bgBase.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    const rgb = [c.r, c.g, c.b];
    if (fog) {
      const e = this.fogEnd, a = e[3] * fog.alpha / 255, k = FX.bsFogK.value.toArray();
      for (let i = 0; i < 3; i++) {
        rgb[i] = fog.blend === 0 ? rgb[i] + (e[i] - rgb[i]) * a : fog.blend === 1 ? Math.min(1, rgb[i] + e[i] * a * k[i]) : Math.max(0, rgb[i] - e[i] * a * k[i]);
      }
    }
    if (mist) {
      let keep = 1;
      for (let i = 0; i < 3; i++) keep *= 1 - this.mist.mean * this.mist.op[i] / 255;
      for (let i = 0; i < 3; i++) rgb[i] += (1 - rgb[i]) * (1 - keep);
    }
    bg.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
    this.bgTinted = true;
  }
}
