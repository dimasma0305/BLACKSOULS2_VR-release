// How the ten powers look (combat/power-magic.js says what they do): made of the same pieces as the rest of the cheat book, which
// cheat-view.js hands over (kit). Shaders and plain shapes; no pictures but the weapons' own and the bodies of those that fell.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { glowing, shell, span, stone, wave } from './great-view.js';
import { clamp01 } from './great-forms.js';
import { FACING, PLAIN, paint } from './spell-paint.js';
import { smooth } from './cheat-forms.js';

const OUT = new THREE.Vector3(0, 0, 1);
const C = hex => new THREE.Color(hex), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), one = new THREE.Vector3(), AHEAD = new THREE.Vector3(0, 0, -1), Z = new THREE.Vector3(0, 0, 1);
const set = (m, k, v) => { m.material.uniforms[k].value = v; };
const merged = parts => { const g = mergeGeometries(parts.map(p => { const q = p.index ? p.toNonIndexed() : p; q.deleteAttribute('uv'); return q; })); g.computeVertexNormals(); return g; };

// a ball that swallows what light there is: dark at heart, burning at the edge, arcs running over it
const orb = (v, a, b, dark = 0) => {
  const g = new THREE.Group();
  const ball = v.mesh(v.globe, paint(`varying vec3 on; varying float rim; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position * (1.0 + 0.05 * (vn(position * 3.0 + t * 2.0) - 0.5)), 1.0); rim = 1.0 - abs(dot(normalize(normalMatrix * position), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
    `varying vec3 on; varying float rim; void main() { float n = fbm(on * 3.2 + vec3(t * 0.7, -t * 1.3, t * 0.4)), arc = smoothstep(0.05, 0.0, abs(fbm(on * 4.4 + vec3(-t * 1.1, t * 0.6, 3.0)) - 0.5)), e = pow(rim, 1.6);
      vec3 c = mix(mix(ca * 0.7 + cb * 0.25, ca * 0.06, dark), mix(ca, cb, 0.35 + 0.65 * n), clamp(e * 1.15 + arc * 0.75, 0.0, 1.0)); c = mix(c, vec3(1.0), pow(rim, 5.0) * 0.75 + (1.0 - dark) * smoothstep(0.45, 0.0, rim) * 0.7);
      float v = (0.75 + 0.8 * e + arc * 0.7) * mix(1.0, light, 0.6) * open, k = 0.97 * open; OUT; }`, { ca: a, cb: b, dark }), 887);
  const halo = v.mesh(v.square, paint(FACING, `varying vec2 at; void main() { float r = length(at) * 3.0, a = atan(at.y, at.x), n = fbm(vec3(cos(a) * 3.0, sin(a) * 3.0, r * 1.6 - t * 2.4)), f = exp(-max(0.0, r - 0.95) * 2.1); float v = (f * (0.35 + 0.9 * n) + 0.8 * exp(-pow((r - 1.05) * 9.0, 2.0))) * smoothstep(3.0, 1.7, r) * light * open, k = v * 0.4; vec3 c = mix(ca, cb, clamp(f * n * 1.4, 0.0, 1.0)); OUT; }`, { ca: a, cb: b }), 886);
  halo.scale.setScalar(3); g.add(halo, ball); g.ball = ball; g.halo = halo;
  return g;
};
// one of those that fell, or oneself: black, its edge alight, smoke coming off it (skin: its picture, for its outline)
const NOTHING = new THREE.DataTexture(new Uint8Array([40, 40, 40, 255]), 1, 1); NOTHING.needsUpdate = true;
const shade = (a, b, map) => {
  const m = paint(`varying vec3 on; varying vec2 at2; varying float edge, away; void main() { on = position; at2 = uv; vec3 p = position; float lag = smoothstep(0.55, 0.0, position.y) * 0.1; p.xz += lag * vec2(sin(t * 3.0 + position.y * 9.0 + seed), cos(t * 2.6 + position.y * 7.0 + seed)); vec4 mv = modelViewMatrix * vec4(p, 1.0); edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
    `uniform sampler2D skin; varying vec3 on; varying vec2 at2; varying float edge, away; void main() { float solid = texture2D(skin, at2).a, clear = smoothstep(1.0, 3.4, away); if (solid < 0.25 || clear < 0.01) discard;
      vec3 px = texture2D(skin, at2).rgb; float n = fbm(on * vec3(4.0, 3.0, 4.0) + vec3(seed, -t * 1.1, 0.0)), come = rise * 1.25 - on.y / tall; if (come < 0.18 * n) discard;
      float lum = max(dot(px, vec3(0.3, 0.6, 0.1)), 0.7 * px.r), fray = smoothstep(0.24, 0.0, come - 0.1 * n) * step(rise, 0.995) , eyes = smoothstep(0.62, 0.9, lum) * step(tall * 0.72, on.y);
      vec3 c = vec3(0.012, 0.007, 0.024) + ca * (0.015 + 0.75 * lum * lum) + ca * pow(edge, 4.0) * (0.35 + 0.8 * n) + cb * fray * 1.4 + cb * eyes * 0.7 + vec3(0.9, 0.8, 1.0) * hurt * 0.6; float k = clear * open * (0.93 - 0.35 * smoothstep(0.35, 0.75, n) * smoothstep(tall * 0.3, 0.0, on.y)), v = k; OUT; }`, { ca: a, cb: b, rise: 1, tall: 1.8, hurt: 0, seed: Math.random() * 9 }, { depthWrite: true });
  m.uniforms.skin = { value: map || NOTHING }; m.side = THREE.DoubleSide;
  return m;
};
// a knight with a sword before it, for want of anyone that fell
const knight = v => v.shape('knight', () => {
  const at = (g, x, y, z) => g.translate(x, y, z), g = mergeGeometries([
    at(new THREE.CapsuleGeometry(0.2, 0.42, 4, 10), 0, 1.12, 0), at(new THREE.SphereGeometry(0.135, 12, 10), 0, 1.62, 0.02), at(new THREE.ConeGeometry(0.15, 0.2, 10), 0, 1.78, 0),
    at(new THREE.SphereGeometry(0.13, 10, 8), -0.27, 1.36, 0), at(new THREE.SphereGeometry(0.13, 10, 8), 0.27, 1.36, 0), at(new THREE.CapsuleGeometry(0.065, 0.5, 3, 8), -0.31, 1.06, 0.06), at(new THREE.CapsuleGeometry(0.065, 0.5, 3, 8), 0.31, 1.06, 0.06),
    at(new THREE.CylinderGeometry(0.085, 0.065, 0.8, 8), -0.12, 0.42, 0), at(new THREE.CylinderGeometry(0.085, 0.065, 0.8, 8), 0.12, 0.42, 0), at(new THREE.CylinderGeometry(0.16, 0.44, 1.2, 14, 3, true), 0, 0.8, -0.07),
    at(new THREE.BoxGeometry(0.055, 1.1, 0.02), 0.33, 1.05, 0.34), at(new THREE.BoxGeometry(0.24, 0.045, 0.05), 0.33, 0.62, 0.34)].map(p => p.toNonIndexed()));
  return g;
});
const knife = v => v.shape('knife', () => merged([new THREE.ConeGeometry(0.045, 0.24, 4).rotateX(-Math.PI / 2).translate(0, 0, -0.16), new THREE.CylinderGeometry(0.012, 0.012, 0.13, 6).rotateX(Math.PI / 2).translate(0, 0, 0.02), new THREE.TorusGeometry(0.024, 0.007, 5, 14).translate(0, 0, 0.105)]));
const steel = (a, b) => paint('varying vec3 on; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); edge = abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }', 'varying vec3 on; varying float edge; void main() { float run = fbm(vec3(on.xy * 22.0, on.z * 16.0 + t * 6.0)); vec3 c = mix(vec3(0.05, 0.055, 0.07), vec3(0.6, 0.63, 0.7), pow(edge, 2.0)) + mix(ca, cb, run) * smoothstep(0.55, 0.8, run) * 0.9; float v = open, k = open; OUT; }', { ca: a, cb: b }, { depthWrite: true });

// kit: { circle, sun, streak, flock, jag, crackle, gust, lance } of cheat-view.js
export const powerLooks = ({ circle, streak, flock, jag, crackle, gust, lance }) => ({
  // blue in one hand (s.from), red in the other (s.to), and what they make (s.x.. s.r) once joined (s.join: 0-1)
  merge(v, s) {
    const g = new THREE.Group(), blue = orb(v, C(0x1450ff), C(0xa8e0ff)), red = orb(v, C(0xff1c28), C(0xffc0a0)), all = orb(v, s.ca, s.cb, 1), pull = v.motes('hole', { count: 90, size: 0.035, reach: 1.7, rate: 1.4, stretch: 0.05, a: C(0x2a6cff), b: C(0xd0f0ff) }), push = v.motes('blast', { count: 70, size: 0.03, reach: 1.1, high: 0.5, rate: 1.7, stretch: 0.05, a: C(0xffb090), b: C(0xff2030) });
    const arcs = [0, 1, 2, 3, 4, 5].map(i => jag(v, i % 2 ? s.cb : s.ca, 888)), rings = [0, 1].map(i => circle(v, s.ca, s.cb, { arms: 5 + i, seed: 30 + i, runes: 30, spin: i ? -1.4 : 1.1 })), wake = v.motes('trail', { count: 120, size: 0.1, reach: 3.2, rate: 1.5, stretch: 0.04, a: s.cb, b: s.ca });
    g.add(wake, blue, red, all, pull, push, ...arcs, ...rings);
    g.step = (dt, o) => {
      const flies = !!o.v, k = span(o, 0.12, 0.25), hands = flies ? 0 : k, R = Math.max(0.001, o.r); v.tick(g, o.t, k);
      for (const [m, at] of [[blue, o.from], [red, o.to]]) { m.visible = hands > 0; m.position.copy(at).sub(g.position); m.scale.setScalar(Math.max(0.001, (0.05 + 0.12 * smooth(o.go * 1.2)) * (1 - 0.25 * o.join))); }
      pull.visible = push.visible = hands > 0; pull.position.copy(blue.position); push.position.copy(red.position); pull.scale.setScalar(0.35 + 0.55 * o.go); push.scale.setScalar(0.3 + 0.4 * o.go);
      const born = flies ? 1 : smooth((o.join - 0.45) / 0.55); all.visible = born > 0; all.scale.setScalar(Math.max(0.001, R * (flies ? 1 : born)) * (o.done ? Math.max(0.001, 1 - (o.t - (o.end3 ?? o.t)) * 5) : 1));
      rings.forEach((m, i) => { m.visible = flies && !o.done; if (flies) m.quaternion.setFromUnitVectors(Z, v1.copy(o.v).normalize()); m.scale.setScalar(R * (1.55 + 0.4 * i)); set(m, 'open', 0.8 * k); });
      wake.visible = flies && !o.done; if (flies) { wake.material.uniforms.back.value.copy(o.v).normalize().negate(); wake.scale.setScalar(R * 1.5); }
      arcs.forEach((m, i) => { const a = i * 1.047 + Math.floor(o.t * 13) * 0.8, b = a + 1.4, r = flies ? R * 1.02 : 0; m.visible = !o.done && (flies || o.go > 0.35 || o.join > 0);
        if (flies) { m.position.set(Math.cos(a) * r, Math.sin(a * 1.7) * r * 0.7, Math.sin(a) * r); v1.set(Math.cos(b) * r, Math.sin(b * 1.3) * r * 0.8, Math.sin(b) * r).multiplyScalar(1.35); m.material.uniforms.to.value.copy(v1).sub(m.position); } else { m.position.copy(i % 2 ? red.position : blue.position); m.material.uniforms.to.value.copy(i % 2 ? blue.position : red.position).sub(m.position); }
        set(m, 'wide', flies ? 0.05 * R : 0.02); set(m, 'wild', flies ? 0.25 * R : 0.1 + 0.05 * i); crackle(m, o.t, i, k * (flies ? 1 : 0.4 + 0.6 * o.go)); });
    };
    return g;
  },
  // weapons in the air (s.kit: their shapes, s.list: [{ k, p, way, t, roll, v, stuck }]), each out of a ring of gold
  armory(v, s) {
    const g = new THREE.Group(), MOST = 48, gates = flock(v, MOST, 0, s.ca, s.cb), darts = flock(v, MOST, 1, s.ca, s.cb), kinds = new Map();
    const kind = k => {
      if (kinds.has(k.key)) return kinds.get(k.key);
      const m = new THREE.InstancedMesh(k.geo || lance(v), k.geo ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.45, emissive: 0xffa028, emissiveIntensity: 0.07 }) : new THREE.MeshStandardMaterial({ color: 0xffd070, emissive: 0xff9820, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.6 }), MOST);
      m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.lies = !k.geo; g.add(m); kinds.set(k.key, m); return m;
    };
    for (const k of s.kit) kind(k);
    g.add(gates, darts);
    g.step = (dt, o) => {
      v.tick(g, o.t, 1); let n = 0, f = 0; for (const m of kinds.values()) m.count = 0;
      for (const q of o.list) {
        const m = kind(q.k), i = m.count++, come = smooth(q.t / 0.24), left = q.stuck ? smooth((o.stay - (q.t - q.stuck)) / 0.6) : 1, size = 1.15 / Math.max(0.55, q.k.long) * Math.min(1.25, 0.7 + q.k.long * 0.4);
        q1.setFromUnitVectors(m.lies ? v2.set(0, 1, 0) : AHEAD, v1.copy(q.way).normalize()); q1.multiply(q2.setFromAxisAngle(m.lies ? v2.set(0, 1, 0) : Z, q.roll));
        // (it comes out of the ring point first)
        v2.copy(q.p).sub(g.position).addScaledVector(v1, q.v ? 0 : (come - 1) * 0.6); m.setMatrixAt(i, m4.compose(v2, q1, one.setScalar(Math.max(0.001, size * (0.35 + 0.65 * come) * left))));
        if (!q.v || q.t - q.shot < 0.25) { const p = q.v ? 1 - (q.t - q.shot) / 0.25 : come; gates.put(n++, (q.gate ||= q.p.clone()).x - g.position.x, q.gate.y - g.position.y, q.gate.z - g.position.z, 0.44 * p, 0, 0, 0, 0.3); } else if (!q.stuck) darts.put(f++, v2.x, v2.y, v2.z, 0.05, q.v.x * 0.03, q.v.y * 0.03, q.v.z * 0.03, 0.4);
      }
      for (const m of kinds.values()) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
      gates.done(n); darts.done(f);
    };
    return g;
  },
  // drawn down to nothing but sparks, a line of light, and then stillness (s.go; s.from, s.to; s.dash: 0-1)
  iai(v, s) {
    const g = new THREE.Group(), bolts = [0, 1, 2, 3, 4, 5, 6].map(() => jag(v, s.ca)), lines = [0, 1, 2].map(() => streak(v, s.ca, s.cb, 890)), ring = wave(v, s, 2.6), up = v.motes('rise', { count: 60, size: 0.03, reach: 1.4, high: 1.8, rate: 0.9, stretch: 0.05, a: s.ca, b: s.cb });
    g.add(ring, up, ...lines, ...bolts);
    g.step = (dt, o) => {
      const k = span(o, 0.1, 0.4), gone = !!o.from, since = gone ? o.t - o.let : 0; v.tick(g, o.t, k); up.visible = !gone; set(up, 'open', o.go); set(ring, 'go', gone ? clamp01(since / 0.4) : 0.3 + 0.15 * Math.sin(o.t * 20)); set(ring, 'open', k * (gone ? 1 : 0.4 * o.go));
      bolts.forEach((m, i) => { const a = i * 0.9 + Math.floor(o.t * 14) * 1.3, r = 0.7 + 1.3 * o.go, along = gone ? i / bolts.length : 0; m.visible = gone ? since < 0.6 : o.go > 0.05;
        if (gone) m.position.copy(o.from).lerp(o.to, along).sub(g.position).add(v1.set(0, -0.9, 0)); else m.position.set(Math.cos(a) * 0.35, 0.1, Math.sin(a) * 0.35);
        m.material.uniforms.to.value.set(Math.cos(a) * r, 0.15 + (gone ? 0.9 : 0.6 * o.go), Math.sin(a) * r); set(m, 'wide', 0.05); set(m, 'wild', 0.35); crackle(m, o.t, i, k * (gone ? clamp01(1 - since / 0.6) : o.go)); });
      lines.forEach((m, i) => { m.visible = gone && since < 0.75; if (!gone) return; const u = m.material.uniforms; u.from.value.copy(o.from).sub(g.position); u.to.value.copy(o.to).sub(g.position); u.bend.value.set(0, (i - 1) * 0.12, 0); u.from.value.y += (i - 1) * 0.35; u.to.value.y += (i - 1) * 0.35; u.wide.value = i === 1 ? 0.3 : 0.1; u.go.value = clamp01(since / 0.11); u.gone.value = clamp01((since - 0.2 - 0.05 * i) / 0.5); });
    };
    return g;
  },
  // a hold from afar on something s.r m large at the place, and the threads of it from the hand (s.from)
  grasp(v, s) {
    const g = new THREE.Group(), skin = shell(v, s.ca, s.cb), rock = v.mesh(stone(v), new THREE.MeshStandardMaterial({ color: 0x6a625a, roughness: 0.95, emissive: s.ca, emissiveIntensity: 0.08 }), 0), about = v.motes('hole', { count: 100, size: 0.05, reach: 1.9, rate: 0.9, stretch: 0.05, a: s.ca, b: s.cb }), rings = [0, 1].map(i => circle(v, s.ca, s.cb, { arms: 6 + 2 * i, seed: 40 + i, runes: 26, spin: i ? -0.9 : 0.7 })), threads = [0, 1, 2].map(() => streak(v, s.ca, s.cb, 889));
    g.add(skin, rock, about, ...rings, ...threads);
    g.step = (dt, o) => {
      const k = span(o, 0.2, 0.25) * (0.3 + 0.7 * o.go); v.tick(g, o.t, k); skin.scale.setScalar(o.r * 1.25 * (1 + 0.03 * Math.sin(o.t * 13))); about.scale.setScalar(o.r); set(skin, 'open', k * 0.7);
      rock.visible = !!o.own && !!o.hold; rock.scale.setScalar(o.r * 0.95); rock.rotation.set(o.t * 0.5, o.t * 0.7, 0);
      rings.forEach((m, i) => { m.scale.setScalar(o.r * (1.5 + 0.25 * i)); m.rotation.set(i ? 1.25 : 1.75, o.t * (i ? -0.6 : 0.8), 0); set(m, 'open', k * 0.75); });
      threads.forEach((m, i) => { const u = m.material.uniforms; m.visible = !o.thrown; u.from.value.copy(o.from).sub(g.position); u.to.value.set(0, 0, 0); u.bend.value.set(Math.sin(o.t * 3 + i * 2.1) * 0.35, 0.15 + 0.3 * Math.cos(o.t * 2.3 + i * 2.1), Math.cos(o.t * 2.7 + i) * 0.35); u.wide.value = 0.02; u.open.value = k * 0.5; });
    };
    return g;
  },
  // shadows out of the ground (s.list: [{ worldPos(), geo, map, h, t, dir, swing, hurtT, life }])
  army(v, s) {
    const g = new THREE.Group(), here = new THREE.Vector3(), list = s.list.map(q => {
      const body = new THREE.Group(), pool = v.mesh(v.square, paint(PLAIN, 'varying vec2 at; void main() { float r = length(at), n = fbm(vec3(at * 3.0, t * 0.5)), k = smoothstep(1.0, 0.35, r + 0.35 * n) * open * 0.92, v = k; vec3 c = vec3(0.006, 0.003, 0.012) + ca * smoothstep(0.18, 0.0, abs(r + 0.3 * n - 0.72)) * 0.8 * light; OUT; }', { ca: s.ca }), 879), smoke = v.motes('rise', { count: 26, size: 0.1, reach: 0.4, high: 1.5, rate: 0.5, stretch: 0.03, a: s.ca, b: C(0x140822) });
      pool.rotation.x = -Math.PI / 2; const o = new THREE.Group(); o.add(pool, body, smoke); o.body = body; o.pool = pool; o.smoke = smoke; g.add(o); return o;
    }), ring = wave(v, s, 9);
    g.add(ring);
    g.step = (dt, o) => {
      const k = span(o, 0.05, 0.6); g.visible = !o.hushed; if (!g.visible) return; v.tick(g, o.t, k); ring.visible = o.t < 1.4; set(ring, 'go', clamp01(o.t / 1.2));
      list.forEach((m, i) => {
        const q = o.list[i]; if (!q) { m.visible = false; return; }
        // (its own outline comes when its picture has been read)
        if (!m.skin || m.geo !== q.geo) { if (m.skin) m.body.remove(m.skin); m.geo = q.geo; m.skin = v.mesh(q.geo || knight(v), shade(s.ca, s.cb, q.geo && q.map), 882); set(m.skin, 'tall', q.geo ? q.h : 1.9); for (const [n, x] of Object.entries({ t: o.t, open: k })) set(m.skin, n, x); m.body.add(m.skin); m.pool.size = Math.max(1, (q.r || 0.35) / 0.4); }
        q.worldPos?.(here); m.position.copy(here).sub(g.position); m.position.y += 0.03; const up = smooth(q.t / 1.1), dead = q.life > 0 ? 1 : Math.max(0, 1 - q.hurtT / 0.7);
        m.visible = dead > 0; const lunge = Math.sin(clamp01(q.swing / 0.34) * 3.1416), walk = Math.sin(o.t * 7 + (q.bob || 0));
        m.rotation.y = q.dir || 0; m.body.position.set(0, (up - 1) * 0.35 + 0.035 * walk, lunge * 0.55); m.body.rotation.set(lunge * 0.4, 0, 0.03 * walk);
        set(m.skin, 'rise', up * dead); set(m.skin, 'hurt', Math.exp(-q.hurtT * 9)); m.pool.scale.setScalar((m.pool.size || 1) * (0.35 + 0.6 * (1.4 - 0.4 * up))); set(m.pool, 'open', k * dead); set(m.smoke, 'open', k * dead * 0.8);
      });
    };
    return g;
  },
  // a fist drawn back, and what goes before it (s.go; s.let: when it was struck; s.way, s.len, s.power)
  blow(v, s) {
    const g = new THREE.Group(), drawn = v.motes('hole', { count: 120, size: 0.05, reach: 2.6, rate: 1.2, stretch: 0.06, a: s.ca, b: s.cb }), glow = glowing(v, s.ca, s.cb, 1), cone = new THREE.Group(), rings = [0, 1, 2, 3, 4].map(() => gust(v, C(0x9a9080), C(0xffffff)));
    const rays = v.mesh(v.pipe, paint(`varying vec2 at; varying float away; void main() { float h = position.y, r = 0.02 + 0.98 * h; vec4 mv = modelViewMatrix * vec4(position.x * r, h, position.z * r, 1.0); at = vec2(atan(position.z, position.x), h); away = length(mv.xyz); gl_Position = projectionMatrix * mv; }`,
      `varying vec2 at; varying float away; void main() { float n = fbm(vec3(cos(at.x) * 7.0, sin(at.x) * 7.0, at.y * 1.2 - t * 3.0)), line = pow(vn(vec3(cos(at.x) * 26.0, sin(at.x) * 26.0, at.y * 0.8 - t * 5.0)), 3.0), front = smoothstep(go, go - 0.18, at.y) * smoothstep(gone - 0.25, gone + 0.1, at.y); float v = (0.22 * n + 1.1 * line) * front * open * light * smoothstep(0.6, 3.0, away), k = v * 0.5; vec3 c = mix(ca, cb, line); OUT; }`, { ca: s.ca, cb: s.cb, go: 0, gone: 0 }), 888, THREE.DoubleSide);
    cone.add(rays, ...rings); g.add(drawn, glow, cone);
    g.step = (dt, o) => {
      const hit = o.let !== undefined, a = hit ? o.t - o.let : 0; v.tick(g, o.t, span(o, 0.1, 0.3)); drawn.visible = !hit; set(drawn, 'open', o.go); drawn.scale.setScalar(0.6 + 0.6 * o.go); glow.scale.setScalar(hit ? 0.5 + 9 * clamp01(a / 0.2) : 0.15 + 0.5 * o.go); set(glow, 'open', hit ? clamp01(1 - a / 0.3) : 0.6 * o.go);
      cone.visible = hit; if (!hit) return;
      const go = clamp01(a * o.c.speed / o.len), wide = o.len * 0.26; cone.quaternion.setFromUnitVectors(v2.set(0, 1, 0), v1.copy(o.way).normalize());
      rays.scale.set(wide, o.len, wide); set(rays, 'go', go); set(rays, 'gone', clamp01((a - 0.25) / 1.3) * 1.2);
      rings.forEach((m, i) => { const q = clamp01(a * 1.5 - i * 0.13), e = Math.min(go, 1 - (1 - q) ** 2.4); m.visible = q > 0 && q < 1; m.position.y = o.len * e * (0.95 - 0.1 * i); const r = 0.5 + wide * e; m.scale.set(r, 1.2 + 2.4 * e, r); set(m, 'open', (1 - q) ** 1.2 * 0.9); });
    };
    return g;
  },
  // ripples in the air where a thing hangs (s.list: places), and a thin bound about oneself (s.beat: s since the last)
  limit(v, s) {
    const g = new THREE.Group(), skins = [0, 1, 2].map(() => v.mesh(v.globe, paint(`varying vec3 on; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); edge = 1.0 - clamp(-normalize(mv.xyz).z, 0.0, 1.0); gl_Position = projectionMatrix * mv; }`,
      `varying vec3 on; varying float edge; void main() { float g1 = smoothstep(0.035, 0.0, abs(fract(on.y * 7.0 + 0.04 * sin(atan(on.z, on.x) * 5.0 + t)) - 0.5)), g2 = smoothstep(0.03, 0.0, abs(fract(atan(on.z, on.x) * 3.8197) - 0.5)), n = fbm(on * 3.0 + vec3(0.0, t * 0.25, 0.0)), side = smoothstep(0.03, 0.34, edge); float v = ((g1 + g2) * (0.03 + 0.22 * side) * smoothstep(0.35, 0.65, n) + side * 0.035 + hit * (g1 + g2 + 0.12) * 0.35) * open * light, k = v * 0.4; vec3 c = mix(ca, cb, n); OUT; }`, { ca: s.ca, cb: s.cb, hit: 0 }), 885, THREE.DoubleSide));
    const spots = flock(v, 48, 0, s.ca, s.cb), low = wave(v, s, 1.6); low.position.y = -1.3; g.add(...skins, spots, low);
    g.step = (dt, o) => {
      const k = span(o, 0.15, 0.3), hit = Math.exp(-o.beat * 3); v.tick(g, o.t, k); let n = 0;
      skins.forEach((m, i) => { m.scale.setScalar((1.2 + 0.85 * i + 0.05 * Math.sin(o.t * 2 + i)) * (0.75 + 0.25 * k)); set(m, 'hit', hit * (1 - 0.3 * i)); set(m, 'open', k * (1 - 0.28 * i)); });
      for (const p of o.list) if (n < 47) { const w = fractOf(o.t * 1.3 + n * 0.31); spots.put(n++, p.x - g.position.x, p.y - g.position.y, p.z - g.position.z, 0.12 + 0.5 * w, 0, 0, 0, 0.5); }
      spots.done(n); set(low, 'go', 0.35 + 0.2 * Math.sin(o.t * 2));
    };
    return g;
  },
  // (a mark seen from afar: a dark coin with a bright rim and a bolt on it, so that it can be told from grass and from sky alike)
  // a knife on its way or where it stuck, its mark about it (s.way, s.set) - or oneself come to it (s.jump)
  kunai(v, s) {
    const g = new THREE.Group(), blade = v.mesh(knife(v), steel(s.ca, s.cb), 884), sign = circle(v, s.ca, s.cb, { arms: 3, seed: 50, runes: 16, spin: 1.2 }), beam = glowing(v, s.ca, s.cb, 0.5), bolts = [0, 1, 2, 3, 4, 5, 6, 7].map(() => jag(v, s.ca)), ring = wave(v, s, 3.4), tail = streak(v, s.ca, s.cb, 889), far = circle(v, s.ca, s.cb, { arms: 3, seed: 50, runes: 16, spin: 0.8, order: 892 }), pin = v.mesh(v.square, paint(FACING, `varying vec2 at;
      float seg(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, w = b - a; return length(q - w * clamp(dot(q, w) / dot(w, w), 0.0, 1.0)); }
      void main() { float r = length(at); if (r > 1.0) discard; float d = min(seg(at, vec2(0.16, 0.56), vec2(-0.2, 0.02)), min(seg(at, vec2(-0.2, 0.02), vec2(0.2, 0.0)), seg(at, vec2(0.2, 0.0), vec2(-0.16, -0.56))));
        float v = smoothstep(0.13, 0.07, d) + smoothstep(0.08, 0.03, abs(r - 0.8)) + 0.35 * open * smoothstep(1.0, 0.7, r), k = clamp(max(v, 0.62 * smoothstep(0.88, 0.82, r)), 0.0, 1.0) * light; vec3 c = mix(ca, cb, 0.35 + 0.65 * open); v *= light; OUT; }`, { ca: s.ca, cb: s.cb }), 893); ring.position.y = 0.06;
    // (the sign seen from afar and through walls, for as long as the spell is in the hand)
    far.material.depthTest = pin.material.depthTest = false; g.add(blade, sign, beam, ring, tail, pin, far, ...bolts);
    g.step = (dt, o) => {
      const k = span(o, 0.05, 0.3); v.tick(g, o.t, k); blade.visible = !o.jump; blade.quaternion.setFromUnitVectors(AHEAD, v1.copy(o.way).normalize()); if (!o.set) blade.rotateZ(o.t * 26); blade.scale.setScalar(1.25);
      sign.visible = beam.visible = !!o.set && !o.jump; sign.scale.setScalar(0.34 + 0.05 * Math.sin(o.t * 4)); sign.quaternion.copy(blade.quaternion); beam.scale.setScalar(0.35 + 0.12 * Math.sin(o.t * 5));
      tail.visible = !!o.v && !o.set; if (o.v) { const u = tail.material.uniforms; u.from.value.copy(o.v).multiplyScalar(-Math.min(0.09, o.t)); u.to.value.set(0, 0, 0); u.wide.value = 0.06; }
      ring.visible = !!o.jump; set(ring, 'go', clamp01(o.t / 0.4));
      far.visible = pin.visible = !!o.shown && !o.jump || o.t <= 0.1; if (far.visible) { const big = Math.max(0.35, (o.off || 0) * 0.05) * (o.aimed ? 1.6 + 0.15 * Math.sin(o.t * 9) : 1); pin.scale.setScalar(big * 0.55); set(pin, 'open', o.aimed ? 1 : 0); far.quaternion.setFromUnitVectors(OUT, v1.copy(o.look || OUT).normalize()); far.scale.setScalar(big); set(far, 'open', k); }
      bolts.forEach((m, i) => { m.visible = !!o.jump || !!o.set && i < 2; const a = i * 0.785 + Math.floor(o.t * 15) * 0.6, r = o.jump ? 1.1 + 1.7 * clamp01(o.t * 5) : 0.35; m.position.set(0, o.jump ? 0.1 : 0, 0); m.material.uniforms.to.value.set(Math.cos(a) * r, o.jump ? 0.3 + 0.8 * Math.abs(Math.sin(i * 2.3)) : Math.sin(a * 2) * 0.25, Math.sin(a) * r); set(m, 'wide', o.jump ? 0.07 : 0.02); set(m, 'wild', o.jump ? 0.4 : 0.12); crackle(m, o.t, i, k * (o.jump ? 1 : 0.6)); });
    };
    return g;
  },
  // hands out of the dark that close on one, and a clock run backwards when they have to (s.go: 0-1, s.back)
  oath(v, s) {
    const g = new THREE.Group(), dial = circle(v, s.ca, s.cb, { flat: true, arms: 12, seed: 60, runes: 60, spin: s.back ? -5 : -0.6 }), small = circle(v, s.ca, s.cb, { arms: 4, seed: 61, runes: 12, spin: s.back ? -9 : 1.4 }), arms = Array.from({ length: 14 }, (_, i) => {
      const m = v.mesh(v.pipe, paint(`varying vec3 on; varying float edge; void main() { float h = position.y, a = atan(position.z, position.x), palm = smoothstep(0.78, 0.9, h), r = (0.05 - 0.028 * h) * (1.0 + palm * 1.1) * (1.0 - smoothstep(0.9, 1.0, h) * (0.35 + 0.65 * smoothstep(-0.4, 0.5, cos(a * 5.0)))); float up = min(h, go), bend = up * up; vec3 p = vec3(cos(a) * r - bend * 0.75, up * (1.1 + 0.5 * fract(seed)), sin(a) * r + 0.1 * sin(up * 7.0 + t * 2.4 + seed)); on = vec3(cos(a), h, sin(a)); vec4 mv = modelViewMatrix * vec4(p, 1.0); edge = abs(dot(normalize(normalMatrix * vec3(cos(a), 0.0, sin(a))), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }`,
        'varying vec3 on; varying float edge; void main() { float n = fbm(on * 4.0 + vec3(0.0, -t, 0.0)); vec3 c = vec3(0.006, 0.002, 0.012) + ca * pow(1.0 - edge, 2.5) * (0.15 + 0.7 * n); float k = open * 0.95 * smoothstep(0.0, 0.12, on.y) * smoothstep(0.2, 0.42, n + 0.25 * on.y), v = k; OUT; }', { ca: s.ca, cb: s.cb, go: 0, seed: i * 1.7 }), 884, THREE.DoubleSide);
      const a = i / 14 * 6.283 + 0.2, r = 1.75 + 0.9 * (i % 3) / 2; m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); m.rotation.y = -a; g.add(m); return m; }), motes = v.motes(s.back ? 'hole' : 'rise', { count: 110, size: 0.05, reach: 2.4, high: 2.6, rate: 0.8, stretch: 0.04, a: s.ca, b: s.cb });
    for (const m of [dial, small]) { m.rotation.x = -Math.PI / 2; g.add(m); } dial.position.y = 0.08; small.position.y = 1.3; g.add(motes); motes.position.y = s.back ? 1.2 : 0;
    g.step = (dt, o) => {
      const k = span(o, 0.15, 0.45), up = o.back ? 1 - smooth(o.t / 1.3) : smooth(o.t / 0.9); v.tick(g, o.t, k); dial.scale.setScalar(2.6); small.scale.setScalar(0.9 + 0.6 * (o.back ? o.t : 0)); small.visible = !!o.back;
      arms.forEach((m, i) => set(m, 'go', clamp01(up * 1.35 - 0.04 * (i % 4))));
    };
    return g;
  },
  // the air broken like a mirror (at first and at the end), and oneself where one is not (s.eye; s.list: [{ worldPos(), t, broke }])
  mirage(v, s) {
    const g = new THREE.Group(), glass = v.mesh(v.globe, paint(`varying vec3 on; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); edge = 1.0 - clamp(-normalize(mv.xyz).z, 0.0, 1.0); gl_Position = projectionMatrix * mv; }`,
      `varying vec3 on; varying float edge; void main() { vec3 p = on * 3.4, best = vec3(0.0); float d1 = 9.0, d2 = 9.0; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 i = floor(p) + vec3(float(x), float(y), float(z)), q = i + vec3(h31(i), h31(i + 7.1), h31(i + 13.7)) - p; float d = dot(q, q); if (d < d1) { d2 = d1; d1 = d; best = i; } else if (d < d2) d2 = d; }
        float line = smoothstep(0.1, 0.0, sqrt(d2) - sqrt(d1)), h = h31(best + 3.0), off = step(h, broke), v = (line * 0.75 + 0.1 + 0.32 * h * h) * (1.0 - off) * open * light, k = v * 0.45; vec3 c = mix(ca, cb, h) + 0.3 * line; if (v < 0.004) discard; OUT; }`, { ca: s.ca, cb: s.cb, broke: 0 }), 891, THREE.DoubleSide);
    const self = v.mesh(knight(v), paint('varying vec3 on; varying float edge; void main() { on = position; vec4 mv = modelViewMatrix * vec4(position + normal * apart * (0.2 + vn(position * 6.0)), 1.0); edge = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(mv.xyz))); gl_Position = projectionMatrix * mv; }',
      'varying vec3 on; varying float edge; void main() { float n = fbm(on * 5.0 + vec3(0.0, t * 0.6, 0.0)), glint = smoothstep(0.03, 0.0, abs(fract(on.y * 1.2 - t * 0.45) - 0.5)); float v = (0.13 + pow(edge, 1.8) * (0.6 + 0.6 * n) + glint * 0.5) * open * light, k = 0.35 * open; vec3 c = mix(ca, cb, n) + glint * 0.3; OUT; }', { ca: s.ca, cb: s.cb, apart: 0 }), 885), ring = wave(v, s, 12), dust = v.motes('fall', { count: 80, size: 0.035, reach: 9, high: 4.5, rate: 0.18, stretch: 0.02, a: s.ca, b: s.cb });
    g.add(ring, glass, self, dust);
    g.step = (dt, o) => {
      const k = span(o, 0.05, 0.5), over = clamp01((o.life - o.t) / 0.5), near = o.t < 0.9 ? smooth(o.t / 0.85) : over < 1 ? 1 - over * 0.8 : 1; v.tick(g, o.t, k);
      glass.position.set(o.eye.x - o.x, o.eye.y - o.y, o.eye.z - o.z); glass.scale.setScalar(2.2 + 2 * near); set(glass, 'broke', near); set(glass, 'open', 1); glass.visible = near < 1; ring.visible = o.t < 1; set(ring, 'go', clamp01(o.t / 0.9));
      const q = o.list[0]; self.visible = !!q; if (!q) return;
      q.worldPos?.(v1); self.position.copy(v1).sub(g.position); const away = q.broke ? clamp01((q.t - q.broke) / 0.6) : 0; set(self, 'apart', away * 1.6); set(self, 'open', k * clamp01(q.t / 0.4) * (1 - away)); self.rotation.y = Math.atan2(o.eye.x - v1.x, o.eye.z - v1.z) + Math.PI;
    };
    return g;
  },
});
const fractOf = x => x - Math.floor(x);
