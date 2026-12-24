// What a blow leaves behind it (after the look of Elden Ring's blows):
//  - the blade's afterimage: while it cuts, a band stays where the blade has just been - in the weapon's own colours
//    along its length - and fades out. (PC) through a cut, or a thrust's way out: not while the blade is drawn back
//    before it nor while it comes to rest after it (deskswing.js cutting). (VR) while the weapon is swung fast enough
//    for its blow to count (combat/attacks.js: the very speed and arc that let it hit);
//  - sparks where a blade swung so meets a wall or the ground.
// The band is kept in the player's own space - (VR) the rig, (PC) the camera: where the weapon is held - so only the
// arm's own motion draws it: walking, turning or looking about with the weapon leaves none.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { T } from '../world/mapmesh.js';

const fxk = () => THREE.MathUtils.clamp(G.settings.fxBrightness ?? 0.5, 0.1, 1);
const rnd = (a, b) => a + Math.random() * (b - a);

// ---- the afterimage
export const TRAIL_LIFE = 0.2;         // s it takes to fade out
const TRAIL_OPACITY = 0.6;             // at its newest, at the tip
const TRAIL_BASE = 0.35;               // of that at the blade's foot (it moves the least)
const TRAIL_FADE = 1.6;                // how it fades with age: (1 - age) to this power
const TRAIL_SUB = 4;                   // sections drawn between two frames' blades (a curve through them)
const TRAIL_MAX = 48;                  // frames kept
const PROFILE = 16;                    // colours kept along the weapon's length
const PALE = [0.82, 0.84, 0.88];       // (a weapon with no colours of its own to read)

// ---- the sparks
const SPARK_MAX = 96;
const SPARK_GAP = 0.12;                // s before the same blade strikes sparks anew
const STRIKE_AGAIN = 0.2;              // s the cutting must have been over for a blade still in the wall to strike anew with the next cut
const SCRAPE_STEP = 0.3;               // m a blade dragged on along the wall goes between two sprays
const SPARK_STREAK = 0.035;            // s of its flight a spark is drawn long
const SPARK_GRAVITY = 6, SPARK_DRAG = 2.2;
const PC_REACH = 0.3;                  // m: (PC) the blade as long as its blow reaches (the hand ~0.6 m before the eyes, the blow weapon + 0.9)
const BODY_DROP = 0.25;                // m under the eyes: the body's end of the line the blade is felt along (firstIn)
// the sound of a blade against a wall or the ground: a tick at every spray of sparks - as it strikes, and each time it
// throws more dragged on - so a blade scraped along a wall rattles (after Elden Ring's). The RTP's Hammer (a hammer on
// iron: a low knock), only its first TICK s - the player's choice among nine of the game's sounds tried so in the game
// (2026-11-30; the others: 剣打ち合い (5), 刀２, Sword2, Sword3, Key, Switch1, 骨, 指パッチン). Menu 전투·화면 설정 → 벽
// 타격 소리: on or off; 벽 타격 음량: how loud, of the volume given here
// (volume: 75 as it was first tried - a little too loud: "팅팅소리 살짝만 줄이자", 2026-12-02 - so a fifth less, about 2 dB)
export const WALL_SOUND = { name: 'Hammer', volume: 60, pitch: 110 };
export const WALL_VOLUMES = [0.2, 0.4, 0.6, 0.8, 1];
const TICK = 0.14;                     // s of the sound heard at each spray (fading over its last 0.08 s - audio.js)
// (settings.wallSound 0: off - any other number, one of the candidates' while they could be chosen, is on)
export const wallSound = () => (G.settings.wallSound === 0 ? null : WALL_SOUND);
// one spray's tick (at: where it struck - not given: no place, the menu's sample), a little higher or lower each time
export function wallTick(at = null) {
  const se = wallSound();
  if (se) G.audio?.playSe({ ...se, volume: se.volume * (G.settings.wallVolume ?? 0.4), pitch: se.pitch * rnd(0.93, 1.07), len: TICK }, at);
}
// (the menu) what a blade dragged along a wall sounds like as the choices stand: four sprays, one after another
export function wallSample() { for (let i = 0; i < 4; i++) setTimeout(() => wallTick(), i * 50); }
// in the hand that holds the weapon (VR): a knock as the blade strikes, a light tick each time it throws sparks dragged on
const STRIKE_BUZZ = [0.6, 45], SCRAPE_BUZZ = [0.2, 20];

const _m = new THREE.Matrix4(), _rel = new THREE.Matrix4(), _v = new THREE.Vector3(), _c = new THREE.Color();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3();
const _b2 = new THREE.Vector3(), _t2 = new THREE.Vector3(), _n = new THREE.Vector3(), _head = new THREE.Vector3();
const _side = new THREE.Vector3(), _tail = new THREE.Vector3(), _q = new THREE.Vector3();
const _s = new THREE.Vector3(), _g = new THREE.Vector3(), _s2 = new THREE.Vector3();

// the line of a weapon its afterimage is drawn from (a, b: in the weapon's own space, its foot to its tip) and its
// colours along that line, read from its model as it is drawn: a blade's from just above the hand to its point; one
// worn on the fist (claws, knuckle dusters), across its longest side
function bladeLook(weapon) {
  weapon.updateWorldMatrix(true, true);
  _m.copy(weapon.matrixWorld).invert();
  const pts = [], box = new THREE.Box3();
  weapon.traverse(o => {
    const pos = o.isMesh && o !== weapon.userData.laser ? o.geometry?.attributes?.position : null;
    if (!pos) return;
    _rel.multiplyMatrices(_m, o.matrixWorld);
    const col = o.geometry.attributes.color, step = Math.max(1, Math.floor(pos.count / 6000));
    for (let i = 0; i < pos.count; i += step) {
      _v.fromBufferAttribute(pos, i).applyMatrix4(_rel);
      if (col) _c.fromBufferAttribute(col, i); else if (o.material?.color) _c.copy(o.material.color); else _c.setRGB(...PALE);
      pts.push(_v.x, _v.y, _v.z, _c.r, _c.g, _c.b);
      box.expandByPoint(_v);
    }
  });
  if (!pts.length) return null;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  if (weapon.userData.fist) {
    const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
    const ax = size.x >= size.y && size.x >= size.z ? 'x' : size.y >= size.z ? 'y' : 'z';
    a.copy(mid); b.copy(mid);
    a[ax] = box.min[ax]; b[ax] = box.max[ax];
  } else {
    // (the model may be drawn smaller than the weapon is long - PC: combat/gear.js wrapDesktop - its foot as far up it)
    const len = weapon.userData.length || 1, tip = Math.min(box.min.z, -0.05);
    a.set(0, 0, -0.12 * THREE.MathUtils.clamp(-tip / len, 0.3, 1));
    b.set(0, 0, tip);
  }
  const dir = b.clone().sub(a), l2 = dir.lengthSq() || 1;
  const sum = new Float32Array(PROFILE * 4);
  for (let i = 0; i < pts.length; i += 6) {
    const s = (_v.set(pts[i], pts[i + 1], pts[i + 2]).sub(a)).dot(dir) / l2;
    if (s < 0 || s > 1) continue;
    const k = Math.min(PROFILE - 1, Math.floor(s * PROFILE)) * 4;
    sum[k] += pts[i + 3]; sum[k + 1] += pts[i + 4]; sum[k + 2] += pts[i + 5]; sum[k + 3]++;
  }
  // (a stretch of it with nothing drawn: the colours next to it)
  const colours = new Uint8Array(PROFILE * 4);
  for (let k = 0; k < PROFILE; k++) {
    let j = -1;
    for (let d = 0; d < PROFILE && j < 0; d++) {
      if (k - d >= 0 && sum[(k - d) * 4 + 3] > 0) j = k - d;
      else if (k + d < PROFILE && sum[(k + d) * 4 + 3] > 0) j = k + d;
    }
    if (j < 0) _c.setRGB(...PALE); else _c.setRGB(sum[j * 4] / sum[j * 4 + 3], sum[j * 4 + 1] / sum[j * 4 + 3], sum[j * 4 + 2] / sum[j * 4 + 3]);
    _c.convertLinearToSRGB();
    colours[k * 4] = Math.round(THREE.MathUtils.clamp(_c.r, 0, 1) * 255);
    colours[k * 4 + 1] = Math.round(THREE.MathUtils.clamp(_c.g, 0, 1) * 255);
    colours[k * 4 + 2] = Math.round(THREE.MathUtils.clamp(_c.b, 0, 1) * 255);
    colours[k * 4 + 3] = 255;
  }
  return { a, b, colours };
}

// a point on the curve through p1 and p2 (p0 before them, p3 after), u of the way from p1 to p2
function curve(p0, p1, p2, p3, u, out) {
  const u2 = u * u, u3 = u2 * u;
  const w0 = -0.5 * u3 + u2 - 0.5 * u, w1 = 1.5 * u3 - 2.5 * u2 + 1, w2 = -1.5 * u3 + 2 * u2 + 0.5 * u, w3 = 0.5 * u3 - 0.5 * u2;
  return out.set(p0.x * w0 + p1.x * w1 + p2.x * w2 + p3.x * w3, p0.y * w0 + p1.y * w1 + p2.y * w2 + p3.y * w3, p0.z * w0 + p1.z * w1 + p2.z * w2 + p3.z * w3);
}

// the band: every frame the blade's line is noted (in the space it is kept in), and whether the blade was cutting
// then; it is drawn between the lines of frames that followed each other cutting, the fainter the older
export class BladeTrail {
  constructor() {
    this.samples = [];                 // oldest first: { a, b (the blade's foot and tip then), at (s), on }
    this.space = null;
    this.look = null;
    this.sections = 0;                 // (how many are drawn now - tests)
    const n = TRAIL_MAX * (TRAIL_SUB + 1) * 2;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array((n / 2 - 1) * 6), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setDrawRange(0, 0);
    this.map = new THREE.DataTexture(new Uint8Array(PROFILE * 4).fill(255), PROFILE, 1, THREE.RGBAFormat);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.magFilter = this.map.minFilter = THREE.LinearFilter;
    this.map.needsUpdate = true;
    // (lit as the weapon's own model is - weapons.js buildIconModel: the band is what was seen of the weapon a moment
    // ago, in the light it stood in - a torch's warm light, a dark map's little)
    this.mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.map, vertexColors: true, transparent: true, depthWrite: false,
      side: THREE.DoubleSide, roughness: 0.55, metalness: 0.25 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1397;
    this.mesh.visible = false;
    this.mesh.name = 'blade-trail';
  }
  // another weapon, or the same one held in another space: nothing of the old band stays
  setWeapon(weapon, space) {
    this.clear();
    this.space = space;
    if (this.mesh.parent !== space) space.add(this.mesh);
    this.look = bladeLook(weapon);
    if (this.look) { this.map.image.data.set(this.look.colours); this.map.needsUpdate = true; }
  }
  clear() {
    this.samples.length = 0;
    this.sections = 0;
    this.mesh.visible = false;
    this.mesh.geometry.setDrawRange(0, 0);
  }
  // this frame's blade (weapon: its matrixWorld up to date). on: it is cutting; since: (when it has just begun to)
  // the time from which the frames before this one were of the same swing - else only the one before is
  note(weapon, now, on, since = null) {
    if (!this.look || !this.space) return;
    const S = this.samples, last = S[S.length - 1];
    if (on && last && !last.on) {
      if (since == null) last.on = true;
      else for (let i = S.length - 1; i >= 0 && !S[i].on && S[i].at >= since; i--) S[i].on = true;
    }
    if (S.length >= TRAIL_MAX) S.shift();
    const a = this.space.worldToLocal(_a.copy(this.look.a).applyMatrix4(weapon.matrixWorld)).clone();
    const b = this.space.worldToLocal(_b.copy(this.look.b).applyMatrix4(weapon.matrixWorld)).clone();
    S.push({ a, b, at: now, on });
  }
  draw(now) {
    const S = this.samples;
    // (what has faded out goes - one such frame stays at the end of a band still showing: it fades to nothing there)
    while (S.length > 1 && now - S[1].at >= TRAIL_LIFE) S.shift();
    if (S.length && now - S[S.length - 1].at >= TRAIL_LIFE) S.length = 0;
    const geo = this.mesh.geometry, pos = geo.attributes.position.array, col = geo.attributes.color.array, uv = geo.attributes.uv.array, idx = geo.index.array;
    const nrm = geo.attributes.normal.array;
    let n = 0, q = 0;
    const section = (a, b, at) => {
      const f = TRAIL_OPACITY * Math.pow(THREE.MathUtils.clamp(1 - (now - at) / TRAIL_LIFE, 0, 1), TRAIL_FADE);
      pos.set([a.x, a.y, a.z, b.x, b.y, b.z], n * 6);
      col.set([1, 1, 1, f * TRAIL_BASE, 1, 1, 1, f], n * 8);
      uv.set([0, 0.5, 1, 0.5], n * 4);
      n++;
    };
    for (let i0 = 0; i0 < S.length; i0++) {
      if (!S[i0].on) continue;
      let i1 = i0;
      while (i1 + 1 < S.length && S[i1 + 1].on) i1++;
      if (i1 > i0) {
        const first = n;
        for (let i = i0; i < i1; i++) {
          const p0 = S[Math.max(i - 1, i0)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(i + 2, i1)];
          for (let k = 0; k < TRAIL_SUB; k++) {
            const u = k / TRAIL_SUB;
            section(curve(p0.a, p1.a, p2.a, p3.a, u, _a), curve(p0.b, p1.b, p2.b, p3.b, u, _b), p1.at + (p2.at - p1.at) * u);
          }
        }
        section(S[i1].a, S[i1].b, S[i1].at);
        for (let s = first; s < n - 1; s++) { const v = s * 2; idx.set([v, v + 1, v + 3, v, v + 3, v + 2], q); q += 6; }
        // (the band's face at each section: across the blade and the way it went - the light falls on it as on the blade's flat)
        for (let s = first; s < n; s++) {
          const s0 = Math.max(s - 1, first) * 6, s1 = Math.min(s + 1, n - 1) * 6, o = s * 6;
          _d.set(pos[o + 3] - pos[o], pos[o + 4] - pos[o + 1], pos[o + 5] - pos[o + 2]);
          _q.set(pos[s1] + pos[s1 + 3] - pos[s0] - pos[s0 + 3], pos[s1 + 1] + pos[s1 + 4] - pos[s0 + 1] - pos[s0 + 4], pos[s1 + 2] + pos[s1 + 5] - pos[s0 + 2] - pos[s0 + 5]);
          _n.crossVectors(_d, _q);
          if (_n.lengthSq() < 1e-12) _n.set(0, 0, 1); else _n.normalize();
          nrm.set([_n.x, _n.y, _n.z, _n.x, _n.y, _n.z], o);
        }
      }
      i0 = i1;
    }
    this.sections = n;
    this.mesh.visible = q > 0;
    geo.setDrawRange(0, q);
    if (!q) return;
    geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = geo.attributes.uv.needsUpdate = geo.attributes.normal.needsUpdate = geo.index.needsUpdate = true;
  }
}

// ---- sparks: short bright streaks thrown off the wall, falling and fading; drawn as thin strips turned to the eyes
export class WallSparks {
  constructor(root, glowTexture) {
    this.root = root;
    this.glowTexture = glowTexture;
    this.parts = [];
    this.mesh = null;
  }
  make() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARK_MAX * 12), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARK_MAX * 12), 3).setUsage(THREE.DynamicDrawUsage));
    const uv = new Float32Array(SPARK_MAX * 8), idx = new Uint16Array(SPARK_MAX * 6);
    for (let i = 0; i < SPARK_MAX; i++) {
      uv.set([0, 0, 1, 0, 1, 1, 0, 1], i * 8);
      idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.glowTexture(), vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1400;
    this.mesh.name = 'wall-sparks';
    this.root.add(this.mesh);
  }
  // n sparks from `at`, off the surface (normal: out of it), carried a little the way the blade went (along, m/s)
  burst(at, normal, along, n) {
    for (let i = 0; i < n && this.parts.length < SPARK_MAX; i++) {
      const dir = new THREE.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(0.8).addScaledVector(normal, rnd(0.5, 1.1));
      const d = dir.dot(normal);
      if (d < 0.08) dir.addScaledVector(normal, 0.08 - d);        // (none into the wall)
      const vel = dir.normalize().multiplyScalar(rnd(1.2, 4.6)).addScaledVector(along, rnd(0.1, 0.4));
      this.parts.push({ pos: at.clone(), vel, age: 0, life: rnd(0.16, 0.42), w: rnd(0.005, 0.011) });
    }
  }
  clear() { this.parts.length = 0; this.mesh?.geometry.setDrawRange(0, 0); if (this.mesh) this.mesh.visible = false; }
  update(dt, head) {
    const P = this.parts;
    if (!P.length) { if (this.mesh?.visible) this.mesh.visible = false; return; }
    if (!this.mesh) this.make();
    if (this.mesh.parent !== this.root) this.root.add(this.mesh);
    const pos = this.mesh.geometry.attributes.position.array, col = this.mesh.geometry.attributes.color.array, k = Math.min(1, fxk() * 1.6);
    const drag = Math.exp(-SPARK_DRAG * dt);
    let n = 0;
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i];
      p.age += dt;
      if (p.age >= p.life) { P.splice(i, 1); continue; }
      p.vel.multiplyScalar(drag); p.vel.y -= SPARK_GRAVITY * dt;
      p.pos.addScaledVector(p.vel, dt);
      // a strip from where it is back along its flight, as wide as it is, its flat to the eyes
      const speed = p.vel.length() || 1e-3;
      _tail.copy(p.pos).addScaledVector(p.vel, -Math.max(SPARK_STREAK, 0.02 / speed));
      _side.crossVectors(p.vel, _q.copy(head).sub(p.pos));
      if (_side.lengthSq() < 1e-10) _side.set(0, 1, 0);
      _side.setLength(p.w * 0.5);
      const o = n * 12;
      pos[o] = _tail.x - _side.x; pos[o + 1] = _tail.y - _side.y; pos[o + 2] = _tail.z - _side.z;
      pos[o + 3] = _tail.x + _side.x; pos[o + 4] = _tail.y + _side.y; pos[o + 5] = _tail.z + _side.z;
      pos[o + 6] = p.pos.x + _side.x; pos[o + 7] = p.pos.y + _side.y; pos[o + 8] = p.pos.z + _side.z;
      pos[o + 9] = p.pos.x - _side.x; pos[o + 10] = p.pos.y - _side.y; pos[o + 11] = p.pos.z - _side.z;
      // white-hot, then orange, then out
      const u = p.age / p.life, f = k * (1 - u * u) * 2.2;
      const r = f, g = f * (0.86 - 0.5 * u), b = f * (0.55 - 0.5 * u);
      for (let v = 0; v < 4; v++) { col[o + v * 3] = r; col[o + v * 3 + 1] = g; col[o + v * 3 + 2] = Math.max(0, b); }
      n++;
    }
    this.mesh.visible = n > 0;
    this.mesh.geometry.setDrawRange(0, n * 6);
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true;
  }
}

// is this point (world) in the ground or in a wall: under the floor there, or under the top of the block standing there
// (what the map is built of - main.js G.floorAt / G.solidTopAt; things standing on it as pictures are not walls)
export function inGround(p) {
  const m = G.map;
  if (!m?.grid || !G.solidTopAt || !G.view?.mesh) return false;
  const fx = p.x / T - 0.5, fy = p.z / T - 0.5, cx = Math.round(fx), cy = Math.round(fy);
  if (!m.validW(cx, cy)) return false;
  return p.y < Math.max(G.solidTopAt(cx, cy) * T, G.floorAt(fx, fy));
}
// where the line the blade is felt along - from the body (s) through the hand (g) out to the blade's tip (t) - is first
// in the ground or a wall, going out from the body: { out, in } - the last point of it still clear and the first one in
// - or { deep: true } with the body's end in already; null when it is clear. From the body, not from the blade's foot:
// a weapon dug into the wall, the hand in after it, still strikes sparks where it went in (from its foot on, such a
// blade was all inside and met nothing)
function firstIn(s, g, t) {
  if (inGround(s)) return { deep: true };
  for (const [a, b, N] of [[s, g, 6], [g, t, 12]]) {
    for (let i = 1; i <= N; i++) {
      if (!inGround(_q.lerpVectors(a, b, i / N))) continue;
      let lo = (i - 1) / N, hi = i / N;
      for (let k = 0; k < 6; k++) {
        const mid = (lo + hi) / 2;
        if (inGround(_q.lerpVectors(a, b, mid))) hi = mid; else lo = mid;
      }
      return { out: new THREE.Vector3().lerpVectors(a, b, lo), in: new THREE.Vector3().lerpVectors(a, b, hi) };
    }
  }
  return null;
}
// which way is out of the ground or wall at a point just inside it
function wayOut(hit, out) {
  out.set(0, 0, 0);
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]]) {
    if (!inGround(_q.set(hit.in.x + x * 0.08, hit.in.y + y * 0.08, hit.in.z + z * 0.08))) out.x += x, out.y += y, out.z += z;
  }
  if (out.lengthSq() < 0.01) out.copy(hit.out).sub(hit.in);
  if (out.lengthSq() < 1e-10) out.set(0, 1, 0);
  return out.normalize();
}

// the two together, for the player's own weapon (combat.js: slashing - is the blade cutting this frame; slashSince)
export class BladeFx {
  constructor(combat) {
    this.combat = combat;
    this.trail = new BladeTrail();
    this.sparks = new WallSparks(combat.root, () => combat.glowTexture());
    this.weapon = null;
    this.prev = null;                  // last frame's line in the world: { s, g, t } (the body's end, the hand, the tip)
    this.inside = false;               // it was in the ground or a wall then
    this.touching = false;             // it has struck there, and throws sparks on as it is dragged
    this.offFor = 0;                   // s since the blade last cut
    this.sparkAt = -99; this.lastAt = new THREE.Vector3();
    this.stats = { strikes: 0, scrapes: 0 };       // (tests)
  }
  // a map left: nothing of it stays in the air
  reset() {
    this.trail.clear(); this.sparks.clear();
    this.prev = null; this.inside = false; this.touching = false;
  }
  update(dt) {
    const c = this.combat, w = c.weapon, s = G.settings;
    const head = G.player.headWorld(_head);
    const space = G.vr ? G.player.rig : G.three?.camera;
    const drawn = !!w && w.visible && !!w.parent && !w.userData.unarmed && !!space;
    if (!drawn) {
      if (this.weapon) { this.weapon = null; this.trail.clear(); }
      this.prev = null; this.inside = false;
      this.sparks.update(dt, head);
      return;
    }
    w.updateWorldMatrix(true, false);
    if (w !== this.weapon || space !== this.trail.space) { this.weapon = w; this.trail.setWeapon(w, space); this.prev = null; this.inside = false; }
    const on = !!c.slashing;
    if (s.bladeTrail === false) this.trail.clear();
    else { this.trail.note(w, G.time, on, c.slashSince ?? null); this.trail.draw(G.time); }
    if (s.wallSparks === false) { this.prev = null; this.inside = false; }
    else this.strikeWalls(dt, on, head);
    this.sparks.update(dt, head);
  }
  // the blade against the ground and the walls: sparks where it first meets them while it cuts, and on along them
  // while it is dragged through (PC: the blade as long as its blow reaches - PC_REACH; it is drawn small before the eyes).
  // Felt along a line from the body (BODY_DROP under the eyes) through the hand to the blade's tip - firstIn
  strikeWalls(dt, on, head) {
    const c = this.combat;
    if (!c.weaponSegment(_b, _t)) { this.prev = null; this.inside = false; return; }
    if (!G.vr) _t.add(_d.copy(_t).sub(_b).setLength(PC_REACH));
    _g.setFromMatrixPosition(this.weapon.matrixWorld);
    _s.copy(head); _s.y -= BODY_DROP;
    const now = firstIn(_s, _g, _t), prev = this.prev;
    if (on) {
      this.offFor = 0;
      if (!this.touching) {
        // the strike: as the cutting blade comes to them (clear a frame ago: where it first met them on its way here)
        // - or as a cut begins with the blade in them already (dug in: where it goes in now)
        let hit = null;
        if (!this.inside && prev && prev.g.distanceTo(_g) < 1) {
          for (let j = 1; j < 5 && !hit; j++) hit = firstIn(_s2.lerpVectors(prev.s, _s, j / 5), _b2.lerpVectors(prev.g, _g, j / 5), _t2.lerpVectors(prev.t, _t, j / 5));
        }
        hit ||= now;
        if (hit?.out && G.time - this.sparkAt > SPARK_GAP) { this.strike(hit, prev, dt, true); this.touching = true; }
      } else if (now?.out && now.out.distanceTo(this.lastAt) > SCRAPE_STEP) this.strike(now, prev, dt, false);
    } else this.offFor += dt;
    // (it has struck until it comes clear of them, or the cutting has been over for STRIKE_AGAIN s: then it may strike anew)
    if (!now || this.offFor >= STRIKE_AGAIN) this.touching = false;
    this.inside = !!now;
    if (!this.prev) this.prev = { s: new THREE.Vector3(), g: new THREE.Vector3(), t: new THREE.Vector3() };
    this.prev.s.copy(_s); this.prev.g.copy(_g); this.prev.t.copy(_t);
  }
  // sparks at a place the blade met (first: as it struck - a flash and a spray; else a few more as it drags on)
  strike(hit, prev, dt, first) {
    const c = this.combat, n = wayOut(hit, _n);
    // (carried the way the blade's tip went, along the surface - no faster than a spark flies)
    const along = prev ? _d.copy(_t).sub(prev.t).divideScalar(Math.max(dt, 1e-3)) : _d.set(0, 0, 0);
    along.addScaledVector(n, -along.dot(n)).clampLength(0, 6);
    const at = hit.out.clone().addScaledVector(n, 0.02);
    this.sparks.burst(at, n, along, first ? 14 : 3);
    if (first) {
      c.spawnGlow(at, { color: 0xffc878, size: 0.2, life: 0.1, grow: 1.7 });
      c.spawnGlow(at.clone().addScaledVector(n, 0.03), { color: 0xff8a38, size: 0.75, life: 0.16, grow: 1.15, opacity: 0.45 });
      G.input.haptic('right', ...STRIKE_BUZZ);            // (a knock in the hand)
      this.stats.strikes++;
    } else {
      c.spawnGlow(at, { color: 0xffb060, size: 0.1, life: 0.07, grow: 1.5 });
      G.input.haptic('right', ...SCRAPE_BUZZ);
      this.stats.scrapes++;
    }
    wallTick(at);                      // (every spray is heard, from where it flew)
    this.sparkAt = G.time;
    this.lastAt.copy(hit.out);
  }
}
