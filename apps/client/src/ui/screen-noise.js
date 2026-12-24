// The original's screen noise - the film noise its scripts lay over the screen and the short flash of 'brain noise' -
// ported from upstream's atmosphere.js. Fog, mist and weather are this project's own (environment-effects.js,
// weather.js, world/atmosphere.js): only the noise lives here.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { loadImage } from '../data/assets.js';

const SCREEN_W = 640, SCREEN_H = 480;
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

export class ScreenNoise {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.frames = 0;
    this.remote = null;                  // (a co-op guest on a map another runs: whether that one's film noise is on)
    // the flash of noise: the picture drawn once more into a sheet of its own and laid back bent (render / renderBent)
    this.bent = { on: false, broken: false, targets: new Map(), scene: null, cam: null, uniforms: null, lastUse: 0, count: 0, stills: 0 };
    this.holdId = 0;                     // (which flash a kept picture is of)
    // the film noise (Spriteset_Noise): the grain, four scratches, a speck
    this.noise = { ready: false, asked: false, shift: 0, blink: true, grain: null, marks: null,
      lines: [50, 350, 400, 500].map(x => ({ x, y: 0, op: 255, vx: pick(LINE_VX), os: pick(LINE_OS) })),
      dot: { x: 0, y: 0, zx: 1, zy: 1, angle: 0, op: 0 } };
    this.brain = 0; this.brainMesh = null; this.brainAsked = false; this.muted = [];
  }
  noiseOn() { return this.remote ?? !!G.state?.system?.filmNoise; }
  // the original scripts' calls (rubyexpr.js, through ScreenFx.effectHook)
  hook(name) {
    const sys = G.state?.system;
    if (name === 'start_noise' || name === 'end_noise') { if (sys) sys.filmNoise = name === 'start_noise'; }
    else if (name === 'brain_noise_start') this.startBrainNoise();
  }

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
    try { this.makeBent(); G.three?.renderer?.compile?.(this.bent.scene, this.bent.cam); } catch (e) { console.warn('[noise] bent picture shader', e); }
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
    if (this.noiseOn() && this.frames % 3 === 0) this.tickNoise();       // Spriteset_Noise#update
  }

  // ---- every frame ----
  frame(dt, active) {
    if (this.brain > 0 && !active) { this.brain = 0; this.endBrainNoise(); }      // (the game left meanwhile)
    this.time += dt;
    const s = G.settings;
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
      catch (e) { b.broken = true; console.warn('[noise] the still picture could not be drawn - left out from now on', e); }
    }
    renderer.render(scene, camera);
    if (!b.on || b.broken) return;
    try { this.renderBent(renderer, scene, camera); }
    catch (e) { b.broken = true; console.warn('[noise] the bent picture could not be drawn - left out from now on', e); }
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
}
