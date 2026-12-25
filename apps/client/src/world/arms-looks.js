// How the skills that are no magic look (great-forms.js has their numbers, combat/great-spells.js says when): a slash, a
// flurry of them, a cleaver's blow that splits the ground, claws, jaws that snap shut, a charge, a bash, gunfire, something
// thrown that shatters. Steel and air, dust and sparks: pale, quick, in the skill's own colour at the edge. Shaders on a few
// plain shapes, as great-view.js has them (v: its GreatView, s: what is under way).
import * as THREE from 'three';
import { LAND, clamp01, strikes, strokesOf } from './great-forms.js';
import { facing, stroke } from './art-view.js';
import { FACING, PLAIN, paint } from './spell-paint.js';

const UP = new THREE.Vector3(0, 1, 0), WHITE = new THREE.Color(0xffffff), DUST = new THREE.Color(0x8c7a64), SMOKE = new THREE.Color(0x9a9690), SPARK = new THREE.Color(0xffc070), STEEL = new THREE.Color(0xb8cce0);
const out3 = k => 1 - (1 - k) ** 3;
const pale = c => c.clone().lerp(WHITE, 0.55);

// the way a blade went through the air: a bow from one end (0) to the other (1), sharp at both. A hard white edge outside, the
// skill's colour behind it, then air torn into streaks that hang a moment and break up. go 0-1: how far the blade is; open: how
// much is left of it; wide: how broad the bow is
const ARC = 'varying vec2 at; void main() { float u = position.x + 0.5, a = (u - 0.5) * 2.7, thick = wide * pow(max(0.0, sin(u * 3.14159)), 0.7), r = 1.0 - (0.5 - position.y) * thick; at = vec2(u, position.y + 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(sin(a) * r, cos(a) * r - 0.62, 0.0, 1.0); }';
const arc = (v, s, wide = 0.42) => v.mesh(v.shape('bow', () => new THREE.PlaneGeometry(1, 1, 48, 6)), paint(ARC, `varying vec2 at; void main() {
    float head = go * 1.05, behind = head - at.x, on = smoothstep(0.0, 0.012, behind), streak = fbm(vec3(at.x * 3.0 + seed, at.y * 15.0, seed)), gone = 1.0 - open;
    float left = smoothstep(gone * 1.5 - 0.35, gone * 1.5, streak * 0.75 + 0.35 * at.y + 0.12), late = mix(0.55, 1.0, exp(-behind * 1.6));
    float edge = smoothstep(0.70, 0.86, at.y) * smoothstep(1.0, 0.985, at.y), body = smoothstep(0.0, 0.7, at.y) * (0.5 + 0.8 * streak), tip = smoothstep(0.07, 0.0, behind) * smoothstep(0.0, 0.25, at.y) * step(go, 0.999);
    float k = clamp(edge + body * 0.8 + tip, 0.0, 1.0) * on * left * late, v = k * (0.75 + 0.75 * edge + 0.8 * tip) * light; vec3 c = mix(ca * (0.55 + 0.6 * streak), vec3(1.0), clamp(edge * 0.95 + tip + 0.25 * streak * at.y, 0.0, 1.0)); OUT; }`,
  { go: 0, wide, seed: s.seed * 3.1, ca: s.ca.clone().lerp(WHITE, 0.12) }), 886, THREE.DoubleSide);
// a ring of air and dust running out over the floor
const ring = (v, size, a, b) => v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 5.0, t * 1.5)), front = go * 0.95, band = smoothstep(0.22, 0.0, abs(r - front)) * (0.35 + 0.9 * n), v = band * (1.0 - go) * open * smoothstep(1.0, 0.85, r), k = v * 0.75; vec3 c = mix(ca, cb, n); v *= 0.8; OUT; }`,
  { go: 0, ca: a, cb: b }), size);
// puffs rolling out and up, thinning
const puffs = (v, tint, n, order = 882) => {
  const g = new THREE.Group(), list = Array.from({ length: n }, (_, i) => {
    const m = v.mesh(v.square, paint(FACING, `varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 1.9 + seed, t * 0.5 + seed)), body = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.9), k = body * open * 0.5; vec3 c = mix(ca * 0.55, ca * 1.15, n + 0.25 * at.y); float v = k; OUT; }`, { ca: tint, seed: i * 7.7 }), order);
    m.userData = { a: i * 2.39996, r: 0.4 + 0.6 * ((i * 0.618) % 1), up: 0.3 + 0.7 * ((i * 0.381) % 1) };
    g.add(m); return m;
  });
  g.blow = (k, reach, size, high = 1) => list.forEach(m => { const { a, r, up } = m.userData, e = out3(k); m.position.set(Math.cos(a) * reach * r * e, 0.12 + up * high * e, Math.sin(a) * reach * r * e); m.scale.setScalar(size * (0.35 + 0.9 * e)); m.material.uniforms.open.value = clamp01(k * 9) * (1 - k) ** 1.3; });
  return g;
};
// a star of light where something hard met something hard
const flash = (v, a, points = 6) => v.mesh(v.square, paint(FACING, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x) + seed, ray = pow(abs(cos(a * arms * 0.5)), 26.0) * smoothstep(1.0, 0.05, r), v = (ray * 0.9 + 1.6 * pow(max(0.0, 1.0 - r * 1.7), 2.0)) * open * light * 1.3, k = v * 0.5; vec3 c = mix(ca, vec3(1.0), smoothstep(0.7, 0.0, r)); OUT; }`,
  { arms: points, seed: Math.random() * 6, ca: a }), 889);
const tickOne = (o, go, open = 1) => { o.material.uniforms.go.value = go; o.material.uniforms.open.value = open; o.visible = go > 0 && open > 0.01; };

// one blade's way, and what flies off it
const blow = (v, s, { roll, size, wide, at = [0, 0, 0], lean = -0.42 }) => {
  const g = new THREE.Group(), bow = arc(v, s, wide);
  bow.rotation.set(lean, 0, roll); bow.position.set(...at); bow.scale.setScalar(size); g.add(bow);
  g.go = (t, quick, stay = 0.4) => { const k = clamp01(t / quick); tickOne(bow, t < 0 ? 0 : k, t < 0 ? 0 : clamp01(1 - (t - quick) / stay)); bow.scale.setScalar(size * (0.9 + 0.12 * out3(k) + 0.06 * clamp01((t - quick) / stay))); };
  return g;
};

// a blade's strokes, each where the skill has it, and what flies off where each passes
const strokes = (v, s, reach) => {
  const g = new THREE.Group(), body = new THREE.Group(), list = strokesOf(s.form, s, s.n || strikes(s.obj)).map(o => ({ o, m: stroke(v, s, o, reach * s.k) })), lit = flash(v, s.ca, 4), up = s.up ?? 1.1;
  const sparks = v.motes('blast', { count: 34 + 12 * list.length, size: 0.035, reach: 1.5 * s.k, high: 1.3, rate: 2.2, stretch: 0.05, once: 1, a: WHITE, b: s.ca }), from = list[0].o.wait;
  body.quaternion.copy(facing(s)); body.position.y = up - 0.15; for (const { m } of list) body.add(m);
  sparks.position.y = up - 0.5; lit.position.y = up; g.add(body, sparks, lit);
  g.step = (dt, o) => {
    v.tick(g, o.t, 1); sparks.visible = o.t > from; sparks.material.uniforms.t.value = Math.max(0, o.t - from - 0.05);
    let hit = 1; for (const w of list) { const t = o.t - w.o.wait; w.m.go(t); if (t > 0.05 && t < 0.2) hit = (t - 0.05) / 0.15; }
    lit.visible = hit < 1; lit.scale.setScalar(0.45 + 0.6 * hit); lit.material.uniforms.open.value = 0.8 * (1 - hit);
  };
  return g;
};
export const ARMS = {
  // a plain blow of the weapon where it met someone: a short bright cut, a prick, or the star of something blunt
  nick(v, s) {
    const g = new THREE.Group(), R = LAND.nick.reach * s.k, lit = flash(v, SPARK, s.blunt ? 9 : 5), bits = v.motes('blast', { count: 26, size: 0.03, reach: R * 1.1, high: 0.9, rate: 2.8, stretch: 0.06, once: 1, a: WHITE, b: SPARK }), side = s.turn || 1;
    g.add(lit, bits);
    const b = s.blunt || s.point ? null : blow(v, { ...s, ca: STEEL }, { roll: -0.6, size: R, wide: 0.34, lean: -0.3 });
    if (b) { const body = new THREE.Group(); body.quaternion.copy(facing(s)); body.scale.x = side; body.add(b); g.add(body); }
    g.step = (dt, o) => { const hit = clamp01(o.t / 0.15); v.tick(g, o.t, 1); b?.go(o.t, 0.08, 0.3); lit.visible = hit < 1; lit.scale.setScalar(R * (b ? 0.25 : 0.4) * (1 + hit)); lit.material.uniforms.open.value = 0.8 * (1 - hit); };
    return g;
  },
  // a stance broken: the air bursts like a pane of glass
  break(v, s) {
    const g = new THREE.Group(), R = LAND.break.reach * s.k, lit = flash(v, s.ca, 9), body = new THREE.Group(), dice = n => { const x = Math.sin(n * 91.7 + s.seed * 13) * 4375.5; return x - Math.floor(x); };
    const list = Array.from({ length: 30 }, (_, i) => {
      const m = v.mesh(v.shape('shard', () => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.4, 0, 0.55, -0.15, 0, -0.05, 0.6, 0], 3)); return b; }),
        paint(PLAIN, `varying vec2 at; void main() { float shine = smoothstep(0.12, 0.0, abs(at.x + at.y * 0.6 - 0.9 + 1.8 * go)), k = (0.42 + 0.5 * shine) * open, v = k * (0.8 + 1.1 * shine) * light; vec3 c = mix(ca, vec3(1.0), 0.25 + 0.7 * shine); OUT; }`, { go: 0, ca: s.ca }), 887, THREE.DoubleSide);
      const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 30);
      m.userData = { x: Math.cos(a) * r, y: Math.sin(a) * r, out: 0.35 + 0.9 * dice(i), fwd: 0.4 + 1.1 * dice(i + 40), w: 2.5 + 5 * dice(i + 80), t: a, size: 0.3 + 0.32 * dice(i + 120) }; body.add(m); return m;
    });
    body.quaternion.copy(facing(s)); g.add(lit, body);
    g.step = (dt, o) => {
      const k = o.t / o.life, e = out3(k), hit = clamp01(o.t / 0.2);
      v.tick(g, o.t, clamp01((1 - k) / 0.45));
      for (const m of list) { const u = m.userData; m.position.set(u.x * R * (0.55 + u.out * e), u.y * R * (0.55 + u.out * e) - 1.7 * o.t * o.t, -u.fwd * e); m.rotation.set(u.w * o.t, u.w * 0.7 * o.t, u.t); m.scale.setScalar(R * u.size); m.material.uniforms.go.value = (o.t * 2.2 + u.out) % 1; }
      lit.visible = hit < 1; lit.scale.setScalar(R * (0.5 + 0.6 * hit)); lit.material.uniforms.open.value = 1 - hit;
    };
    return g;
  },
  // one great stroke, or stroke after stroke, each its own way (great-forms.js strokesOf)
  slash: (v, s) => strokes(v, s, LAND.slash.reach),
  combo: (v, s) => strokes(v, s, LAND.combo.reach),
  // swung from high overhead: it comes down, and the ground gives
  cleave(v, s) {
    const g = new THREE.Group(), body = new THREE.Group(), R = LAND.cleave.reach * s.k, F = LAND.cleave.fall, list = strokesOf('cleave', s, s.n || 1), ways = list.map(o => ({ o, m: stroke(v, s, o, 1.3 * R, F, 0.5) })), first = list[0].wait;
    body.quaternion.copy(facing(s)); body.position.y = Math.max(1.25, s.up ?? 1.25); body.position.y -= 0.1; for (const w of ways) body.add(w.m);
    const split = v.floorMark(paint(PLAIN, `varying vec2 at; void main() { float along = at.y, side = abs(at.x + 0.16 * (fbm(vec3(along * 4.0, seed, 0.0)) - 0.5)), wide = 0.10 * (1.0 - abs(along)) + 0.004, gap = smoothstep(wide, wide * 0.4, side) * step(abs(along), go), hot = exp(-t * 5.0), v = gap * (0.2 + 1.8 * hot) * light + exp(-side * 13.0) * hot * 0.5 * step(abs(along), go), k = gap * 0.7 * open; v *= open; vec3 c = mix(ca, vec3(1.0, 0.95, 0.85), hot * gap); OUT; }`, { go: 0, seed: s.seed * 5, ca: s.ca }), R * 1.5);
    split.rotation.z = Math.atan2(-s.dx, -s.dz);
    const dust = puffs(v, DUST, 12), air = ring(v, R * 2.1, DUST, WHITE), chips = v.motes('blast', { count: 80, size: 0.06, reach: R * 1.6, high: 2.6, rate: 1.5, stretch: 0.03, once: 1, a: SPARK, b: DUST });
    g.add(body, split, dust, air, chips);
    g.step = (dt, o) => {
      const t = o.t - first, k = clamp01(t / (o.life - first)), late = t > 0;
      v.tick(g, Math.max(0, t), 1); for (const w of ways) w.m.go(o.t - w.o.wait + F);
      split.visible = dust.visible = chips.visible = late; tickOne(split, clamp01(t / 0.12), clamp01((o.life - o.t) / 0.5)); tickOne(air, late ? out3(k) : 0); if (late) dust.blow(k, R * 1.5, R * 0.8, 1.1);
    };
    return g;
  },
  // three nails at a time, raked across
  claw(v, s) {
    const g = new THREE.Group(), body = new THREE.Group(), rakes = [];
    for (const o of strokesOf('claw', s, s.n || 1)) for (let i = -1; i <= 1; i++) {
      const m = stroke(v, s, { ...o, k: o.k * (1 - 0.1 * Math.abs(i)) }, LAND.claw.reach * s.k, 0.12, 0.45);
      // (side by side: square to the way they go)
      m.position.set(-Math.sin(o.roll) * i * 0.44 * s.k * o.side, Math.cos(o.roll) * i * 0.44 * s.k, 0.1 * i); body.add(m); rakes.push([m, o.wait + (i + 1) * 0.018]);
    }
    body.quaternion.copy(facing(s)); body.position.y = s.up ?? 1.1; g.add(body);
    const bits = v.motes('blast', { count: 40, size: 0.04, reach: 1.3, high: 1, rate: 2, stretch: 0.05, once: 1, a: s.ca, b: WHITE }); bits.position.y = s.up ?? 1.1; g.add(bits);
    g.step = (dt, o) => { v.tick(g, o.t, 1); for (const [m, from] of rakes) m.go(o.t - from); };
    return g;
  },
  // two rows of teeth out of nothing, that snap shut
  bite(v, s) {
    const g = new THREE.Group(), body = new THREE.Group(), R = LAND.bite.reach * s.k, jaws = [1, -1].map(up => {
      const jaw = new THREE.Group();
      for (let i = 0; i < 9; i++) {
        const a = (i / 8 - 0.5) * 2.7, big = Math.abs(i - 4) === 2 ? 1.6 : 0.85 + 0.25 * (i % 2);
        const tooth = v.mesh(v.shape('tooth', () => new THREE.ConeGeometry(0.13, 0.55, 7, 5).translate(0, 0.275, 0)), paint('varying float h, rim; void main() { vec3 p = position; h = p.y / 0.55; p.z += 0.12 * h * h; vec4 mv = modelViewMatrix * vec4(p, 1.0); rim = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }',
          'varying float h, rim; void main() { float v = (0.35 + 0.75 * h + 0.9 * pow(rim, 2.0)) * open * light, k = (0.55 + 0.3 * h) * open; vec3 c = mix(ca, vec3(1.0, 0.97, 0.9), 0.35 + 0.55 * h); OUT; }', { ca: s.ca }), 886, THREE.DoubleSide);
        tooth.position.set(Math.sin(a) * 0.72, 0, Math.cos(a) * 0.55 - 0.3); tooth.rotation.set(0, a, 0); tooth.scale.set(big, big, big); if (up > 0) { tooth.scale.y *= -1; } jaw.add(tooth);
      }
      body.add(jaw); return jaw;
    });
    body.quaternion.copy(facing(s)); body.position.y = s.up ?? 1.1; body.scale.setScalar(R);
    const lit = flash(v, s.ca, 8), bits = v.motes('blast', { count: 44, size: 0.05, reach: 1.4, high: 1.2, rate: 1.9, stretch: 0.04, once: 1, a: s.ca, b: WHITE });
    lit.position.y = bits.position.y = s.up ?? 1.1; g.add(body, lit, bits);
    const every = LAND.bite.every, n = Math.min(4, (s.n || strikes(s.obj)));
    g.step = (dt, o) => {
      const i = Math.min(n - 1, Math.floor(o.t / every)), t = o.t - i * every, shut = clamp01(t / 0.13) ** 3, gone = i === n - 1 ? clamp01((o.life - o.t) / 0.25) : clamp01((every - t) / 0.06);
      v.tick(g, o.t, clamp01(t / 0.05) * gone); jaws[0].position.y = 0.95 - 0.68 * shut; jaws[1].position.y = -0.95 + 0.68 * shut; jaws[0].rotation.x = -0.55 * (1 - shut); jaws[1].rotation.x = 0.55 * (1 - shut);
      const hit = clamp01((t - 0.12) / 0.22); lit.visible = t > 0.12 && hit < 1; lit.scale.setScalar(0.5 + 0.8 * hit); lit.material.uniforms.open.value = 1 - hit; bits.visible = o.t > 0.12; bits.material.uniforms.t.value = Math.max(0, o.t - 0.12);
    };
    return g;
  },
  // the whole body thrown forward: air torn into streaks, a cone of it bursting where it strikes
  rush(v, s) {
    const g = new THREE.Group(), body = new THREE.Group(), R = LAND.rush.reach * s.k;
    const cone = v.mesh(v.pipe, paint('varying vec2 at; varying float rim; void main() { float h = position.y, a = atan(position.z, position.x), r = 0.12 + 0.95 * pow(1.0 - h, 0.65) * (0.35 + go); vec3 p = vec3(cos(a) * r, h, sin(a) * r); vec4 mv = modelViewMatrix * vec4(p, 1.0); at = vec2(a, h); rim = 1.0 - abs(dot(normalize(normalMatrix * vec3(cos(a), 0.6, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }',
      `varying vec2 at; varying float rim; void main() { float n = fbm(vec3(cos(at.x) * 6.0, sin(at.x) * 6.0, at.y * 1.6 + t * 9.0)), line = smoothstep(0.42, 0.75, n) * (0.25 + 0.75 * at.y), v = (line * 0.42 + pow(rim, 3.0) * 0.22 * at.y) * (1.0 - go) * open * light, k = v * 0.5; vec3 c = mix(ca, vec3(1.0), 0.6); OUT; }`, { go: 0, ca: pale(s.ca) }), 885, THREE.DoubleSide);
    cone.rotation.x = -Math.PI / 2; cone.scale.set(1.1, 2.4, 1.1); cone.position.z = 1.9; body.add(cone); body.quaternion.copy(facing(s)); body.position.y = s.up ?? 1;
    const disc = v.mesh(v.disc, paint(PLAIN, 'varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 4.0, t * 3.0)), v = smoothstep(0.25, 0.0, abs(r - 0.82 * go)) * (0.2 + n) * (1.0 - go) * open * light * 0.7, k = v * 0.6; vec3 c = mix(ca, vec3(1.0), 0.4); OUT; }', { go: 0, ca: pale(s.ca) }), 886, THREE.DoubleSide); disc.scale.setScalar(R * 0.75); body.add(disc);
    const dust = puffs(v, DUST, 14), air = ring(v, R, DUST, WHITE), lit = flash(v, s.ca, 7), chips = v.motes('blast', { count: 60, size: 0.05, reach: R * 0.8, high: 1.6, rate: 1.7, stretch: 0.05, once: 1, a: SPARK, b: DUST }); lit.position.y = s.up ?? 1;
    g.add(body, dust, air, lit, chips);
    g.step = (dt, o) => { const k = o.t / o.life, e = out3(k), hit = clamp01(o.t / 0.2); v.tick(g, o.t, 1); cone.material.uniforms.go.value = e; disc.material.uniforms.go.value = e; air.material.uniforms.go.value = e; dust.blow(k, R * 0.8, 1.1, 0.8); lit.visible = hit < 1; lit.scale.setScalar(0.4 + 0.7 * hit); lit.material.uniforms.open.value = 0.7 * (1 - hit); };
    return g;
  },
  // a blunt blow: the air cracks like glass round it
  bash(v, s) {
    const g = new THREE.Group(), body = new THREE.Group(), R = LAND.bash.reach * s.k;
    const crack = v.mesh(v.square, paint(PLAIN, `varying vec2 at; void main() { float r = length(at), a = atan(at.y, at.x), n = fbm(vec3(at * 3.0, seed)), i = floor((a + 3.14159 + 0.7 * n) * 1.75), near = abs(fract((a + 3.14159 + 0.7 * n) * 1.75) - 0.5) * r, ray = smoothstep(0.045, 0.0, near) * step(r, go * (0.55 + 0.45 * vn(vec3(i, seed, 1.0)))), web = smoothstep(0.03, 0.0, abs(r + 0.16 * (n - 0.5) - 0.3 * go)) + 0.7 * smoothstep(0.025, 0.0, abs(r + 0.2 * (n - 0.5) - 0.62 * go));
      float v = (ray * 0.9 + web * 0.8 + 0.5 * pow(max(0.0, 1.0 - r * 1.8), 2.0)) * open * light * smoothstep(1.0, 0.7, r), k = v * 0.5; vec3 c = mix(ca, vec3(1.0), 0.45 + 0.5 * ray); OUT; }`, { go: 0, seed: s.seed * 3, ca: pale(s.ca) }), 886, THREE.DoubleSide);
    crack.scale.setScalar(R); body.add(crack); body.quaternion.copy(facing(s)); body.position.y = s.up ?? 1.1;
    const lit = flash(v, s.ca, 9), chips = v.motes('blast', { count: 50, size: 0.05, reach: R, high: 1.2, rate: 2, stretch: 0.05, once: 1, a: SPARK, b: WHITE }), air = ring(v, R * 1.4, DUST, WHITE); lit.position.y = chips.position.y = s.up ?? 1.1;
    g.add(body, lit, chips, air);
    g.step = (dt, o) => { const k = o.t / o.life, hit = clamp01(o.t / 0.16); v.tick(g, o.t, 1); tickOne(crack, 0.25 + 0.75 * clamp01(o.t / 0.09), clamp01((o.life - o.t) / 0.4)); air.material.uniforms.go.value = out3(k); lit.visible = hit < 1; lit.scale.setScalar(0.6 + 1.2 * hit); lit.material.uniforms.open.value = 1 - hit; };
    return g;
  },
  // gunfire: the flash at the muzzle, the round's way, smoke rolling off, and what it knocks out where it strikes
  shot(v, s) {
    const g = new THREE.Group(), n = Math.min(6, (s.n || strikes(s.obj))), every = LAND.shot.every, hand = new THREE.Vector3(), end = new THREE.Vector3(), way = new THREE.Vector3(), muzzle = flash(v, SPARK, 5), glow = flash(v, SPARK, 7), smoke = puffs(v, SMOKE, 7), dust = puffs(v, DUST, 6);
    const line = v.mesh(v.pipe, paint('varying float h; void main() { h = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', 'varying float h; void main() { float run = smoothstep(go - 0.55, go, h) * step(h, go), v = run * open * light * 1.7, k = v * 0.35; vec3 c = mix(ca, vec3(1.0, 0.98, 0.9), run); OUT; }', { go: 0, ca: SPARK }), 887, THREE.DoubleSide);
    const chips = v.motes('blast', { count: 40, size: 0.035, reach: 0.9, high: 1.1, rate: 2.4, stretch: 0.06, once: 1, a: SPARK, b: DUST });
    g.add(line, muzzle, glow, smoke, dust, chips);
    g.step = (dt, o) => {
      const i = Math.min(n - 1, Math.floor(o.t / every)), t = o.t - i * every, k = clamp01(t / 0.11), up = o.up ?? 0.05;
      hand.copy(o.from || end.set(0, 1.2, 0)).sub(end.set(o.x, o.y, o.z)); end.set(0, up, 0); way.copy(end).sub(hand); const len = way.length() || 0.01;
      v.tick(g, o.t, 1); line.position.copy(hand); line.quaternion.setFromUnitVectors(UP, way.divideScalar(len)); line.scale.set(0.012, len, 0.012); tickOne(line, 0.15 + 1.4 * k, 1 - k);
      muzzle.position.copy(hand).addScaledVector(way, 0.25); muzzle.scale.setScalar(0.18 + 0.32 * k); muzzle.material.uniforms.open.value = 1 - k; muzzle.visible = k < 1;
      glow.position.copy(end); glow.scale.setScalar(0.3 + 0.7 * k); glow.material.uniforms.open.value = 1 - k; glow.visible = k < 1;
      smoke.position.copy(muzzle.position); smoke.blow(clamp01(o.t / o.life), 0.16, 0.15, 0.4); dust.position.copy(end); dust.blow(clamp01(o.t / o.life), 0.6, 0.5, 0.6); chips.position.copy(end); chips.material.uniforms.t.value = t;
    };
    return g;
  },
  // something thrown bursts: splinters, a splash of what was in it, a ring over the floor
  shatter(v, s) {
    const g = new THREE.Group(), R = LAND.shatter.reach * s.k, lit = flash(v, s.ca, 8), air = ring(v, R * 1.3, s.ca, s.cb), mist = puffs(v, s.ca.clone().lerp(WHITE, 0.35), 8), bits = v.motes('blast', { count: 70, size: 0.05, reach: R * 1.1, high: 1.8, rate: 1.5, stretch: 0.03, once: 1, a: s.cb, b: s.ca });
    lit.position.y = s.up ?? 0.3; g.add(lit, air, mist, bits);
    g.step = (dt, o) => { const k = o.t / o.life, hit = clamp01(o.t / 0.18); v.tick(g, o.t, 1); lit.visible = hit < 1; lit.scale.setScalar(0.4 + 0.9 * hit); lit.material.uniforms.open.value = 1 - hit; air.material.uniforms.go.value = out3(k); mist.blow(k, R * 0.7, R * 0.6, 0.7); };
    return g;
  },
};
