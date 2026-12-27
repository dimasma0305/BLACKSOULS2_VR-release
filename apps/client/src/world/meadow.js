// Grass that stands: tufts of blades and a few flowers where the map's ground is drawn green, each in the colour of the very
// pixel it grows from, so paths, edges and the seasons stay as the original drew them. They sway, bend away from whoever
// walks through and from a spell going off, and lie burnt or frosted where magic marked the ground (combat/ground-magic.js).
// Drawing only. Kept in patches that are left out when far, and part of the map's group: a looping map's copies have it too.
import * as THREE from 'three';
import { DUG, DUG_PARS } from './land.js';
import { MARKS, MOST as MOST_MARKS } from './scars.js';
import { worldFx } from './worldfx.js';
import { TS, isVisible } from './tiles.js';

const T = 1.5;                                        // metres a tile (mapmesh.js)

export const MEADOW = { perTile: 32, patch: 8, far: 27, maxTufts: 120000, thin: 0.55, flowers: 0.03, pushers: 6 };
const FLOWERS = [0xf4f1e4, 0xf2d35c, 0xe58aa6, 0x9fb2f0, 0xd8584e];

// a steady number 0-1 for a place: the same grass each time a map is entered
export function dice(x, y, k) {
  let n = Math.imul(x + 101, 374761393) ^ Math.imul(y + 57, 668265263) ^ Math.imul(k + 11, 0x27d4eb2d);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  n = Math.imul(n ^ (n >>> 15), 0x5bd1e995);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
// how lush the grass is at a place (0-1): thick, tall drifts and thin, short stretches between them
export function lush(x, y) {
  const at = (i, j) => dice(i, j, 77), s = 3.4, gx = x / s, gy = y / s, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const ease = t => t * t * (3 - 2 * t), fx = ease(gx - x0), fy = ease(gy - y0);
  return (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) + (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
}
// is a pixel of the ground grass: green over red and blue, not too dark or grey (tagged: the original says it is grass -
// dry and dark grass counts there, bare earth still not)
export function grassPixel(r, g, b, tagged = false) {
  if (g < 26) return false;
  return tagged ? g >= r * 0.96 && g > b * 1.06 : g > r * 1.1 && g > b * 1.12;
}

// the tufts of a map: [{ x, y, h, r, g, b, tall, turn, flower }] (x, y in tiles from the map's corner, h in tiles)
// pixels(x, y): the ground's drawing there (RGBA, TS x TS) or null; open(x, y): grass may stand there
export function sow({ w, h, pixels, open, tagged = () => false, floorAt, perTile = MEADOW.perTile, max = MEADOW.maxTufts, flowers = MEADOW.flowers }) {
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!open(x, y)) continue;
    const px = pixels(x, y);
    if (!px) continue;
    const tag = tagged(x, y);
    for (let k = 0; k < perTile; k++) {
      const u = dice(x, y, k * 4), v = dice(x, y, k * 4 + 1), i = ((v * TS | 0) * TS + (u * TS | 0)) * 4;
      if (px[i + 3] < 200 || !grassPixel(px[i], px[i + 1], px[i + 2], tag)) continue;
      const s = dice(x, y, k * 4 + 2), thick = lush(x + u, y + v);
      if (k > perTile * (0.35 + 0.75 * thick)) continue;
      out.push({ x: x + u, y: y + v, h: floorAt(x + u - 0.5, y + v - 0.5), r: px[i], g: px[i + 1], b: px[i + 2],
        tall: 0.55 + 0.45 * s + 0.65 * thick, turn: dice(x, y, k * 4 + 3) * Math.PI * 2, flower: s < flowers ? FLOWERS[Math.floor(s / flowers * FLOWERS.length)] : 0 });
    }
  }
  // (a huge field: thinned evenly, never cut off)
  if (out.length <= max) return out;
  const step = out.length / max;
  return Array.from({ length: max }, (_, i) => out[Math.floor(i * step)]);
}

// one tuft: seven bent blades (attribute color: how light, and in w whether it takes the tuft's colour or a stalk's green)
function tuftShape() {
  const pos = [], shade = [], idx = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, r = 0.03 + 0.09 * ((i * 5) % 7) / 7, tall = 0.27 * (0.7 + 0.3 * ((i * 3) % 4) / 3), lean = 0.07 + 0.02 * (i % 3), w = 0.015;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a), dz = Math.sin(a), n = pos.length / 3;
    pos.push(cx - dz * w, 0, cz + dx * w, cx + dz * w, 0, cz - dx * w,
      cx + dx * lean * 0.35 - dz * w * 0.8, tall * 0.6, cz + dz * lean * 0.35 + dx * w * 0.8, cx + dx * lean * 0.35 + dz * w * 0.8, tall * 0.6, cz + dz * lean * 0.35 - dx * w * 0.8,
      cx + dx * lean, tall, cz + dz * lean);
    shade.push(0.42, 1, 0.42, 1, 0.85, 1, 0.85, 1, 1.35, 1);
    idx.push(n, n + 1, n + 2, n + 1, n + 3, n + 2, n + 2, n + 3, n + 4);
  }
  return { pos, shade, idx };
}
// one flower: a stalk and five petals round its top
function flowerShape() {
  const pos = [-0.006, 0, 0, 0.006, 0, 0, 0, 0.27, 0], shade = [0.7, 0, 0.7, 0, 1, 0], idx = [0, 1, 2];
  for (let i = 0; i < 5; i++) {
    const n = pos.length / 3, a = i * Math.PI * 2 / 5, b = a + 0.5, c = a - 0.5;
    pos.push(0, 0.262, 0, Math.cos(b) * 0.034, 0.285, Math.sin(b) * 0.034, Math.cos(a) * 0.055, 0.28, Math.sin(a) * 0.055, Math.cos(c) * 0.034, 0.285, Math.sin(c) * 0.034);
    shade.push(0.75, 1, 1, 1, 1.1, 1, 1, 1);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  return { pos, shade, idx };
}

export const meadowView = {
  meadowTime: { value: 0 },
  meadowEye: { value: new THREE.Vector3() },
  meadowFar: { value: MEADOW.far },
  // what bends it: xyz, and how far it reaches (m)
  meadowPush: { value: Array.from({ length: MEADOW.pushers }, () => new THREE.Vector4(0, -1e4, 0, 0)) },
};
function meadowMaterial(field, size) {
  const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  const own = { meadowField: { value: field }, meadowSize: { value: size } };
  mat.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, meadowView, own, DUG, MARKS);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 shade;
      attribute vec4 tuft;
      attribute vec4 look;
      attribute float rank;
      uniform float meadowTime, meadowFar;
      uniform vec3 meadowEye;
      uniform vec4 meadowPush[${MEADOW.pushers}];
      uniform sampler2D meadowField;
      uniform vec2 meadowSize;
      varying vec3 vMeadow;
      uniform vec4 scarMark[${MOST_MARKS}];
      uniform vec3 scarLine[${MOST_MARKS}];
      uniform int scarCount;${DUG_PARS}`)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
      .replace('#include <begin_vertex>', `
      vec3 base = tuft.xyz;
      vec3 stands = (modelMatrix * vec4(base, 1.0)).xyz;
      vec4 mark = texture2D(meadowField, base.xz / meadowSize);
      float burnt = step(0.2, mark.r) * step(mark.r, 0.6), frost = step(0.6, mark.r);
      float tall = look.w * (1.0 - smoothstep(0.7, 1.0, distance(stands.xz, meadowEye.xz) / (meadowFar * (1.0 - ${MEADOW.thin.toFixed(2)} * rank)))) * (1.0 - 0.78 * burnt);
      // (none where the ground was dug - land.js)
      if (dugOn > 0) { vec4 dug = dugThere(stands.xz); if (abs(stands.y - dug.g) < 0.14) { base.y += dug.r; tall *= 1.0 - smoothstep(0.15, 0.85, dug.b); } }
      // Skip all wind, scar and pusher work on excavated or faded tufts.
      if (tall <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      for (int i = 0; i < ${MOST_MARKS}; i++) if (i < scarCount && abs(stands.y - scarMark[i].y) < 0.14) {
        // (a cut: the blades fall along it)
        if (scarLine[i].z > 0.5) { vec2 off = stands.xz - scarMark[i].xz; float along = (off.x * scarLine[i].x + off.y * scarLine[i].y) / scarMark[i].w, side = -off.x * scarLine[i].y + off.y * scarLine[i].x - 0.10 * scarMark[i].w * along * along, wide = (0.09 + 0.13 * scarLine[i].z) * sqrt(max(0.0, 1.0 - along * along)) + 0.001; tall *= abs(along) < 1.0 ? smoothstep(wide * 0.75, wide * 1.15, abs(side)) : 1.0; }
        else tall *= smoothstep(0.82, 1.18, distance(stands.xz, scarMark[i].xz) / scarMark[i].w + 0.16 * sin(stands.x * 9.0 + stands.z * 13.0));
      }
      float ca = cos(tuft.w), sa = sin(tuft.w);
      vec3 transformed = vec3(position.x * ca - position.z * sa, position.y, position.x * sa + position.z * ca) * vec3(step(0.001, tall), tall, 1.0);
      float bend = position.y * position.y * 11.0 * tall;
      float gust = 0.6 + 0.4 * sin(meadowTime * 0.35 + stands.x * 0.05 + stands.z * 0.03);
      vec2 lean = vec2(sin(meadowTime * 1.7 + stands.x * 0.55 + stands.z * 0.35), cos(meadowTime * 1.3 + stands.z * 0.6)) * vec2(0.09, 0.05) * gust * (1.0 - frost);
      for (int i = 0; i < ${MEADOW.pushers}; i++) {
        vec3 away = stands - meadowPush[i].xyz;
        float reach = meadowPush[i].w, d = length(away.xz);
        if (reach <= 0.0 || abs(away.y) > 1.2 + reach) continue;
        lean += away.xz / max(d, 0.05) * 0.34 * (1.0 - smoothstep(reach * 0.25, reach, d));
      }
      transformed.xz += lean * bend;
      transformed.y -= dot(lean, lean) * bend * 0.9;
      transformed += base;
      vMeadow = mix(vec3(0.03, 0.09, 0.02), look.rgb, shade.y) * shade.x;
      vMeadow = mix(vMeadow, vec3(0.018, 0.013, 0.011), burnt * 0.9);
      vMeadow = mix(vMeadow, vec3(0.62, 0.78, 0.92), frost * 0.7);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vMeadow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vMeadow;')
      // (lit as the ground is, whichever side of a blade is seen)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
  };
  mat.customProgramCacheKey = () => 'meadow';
  return worldFx(mat, 'map');
}

// how many of a patch's tufts, in their order, may be seen from d m
export const drawn = (count, d) => Math.max(0, Math.min(count, Math.ceil(count * (1 - d / MEADOW.far) / MEADOW.thin)));

export class Meadow {
  constructor(tufts, { w, h }) {
    this.w = w; this.h = h;
    this.count = tufts.length;
    this.group = new THREE.Group();
    this.group.name = 'meadow';
    this.marks = new Uint8Array(w * h * 4);
    this.field = new THREE.DataTexture(this.marks, w, h);
    this.field.needsUpdate = true;
    this.material = meadowMaterial(this.field, new THREE.Vector2(w * T, h * T));
    this.shapes = []; this.patches = [];
    const patches = new Map(), S = MEADOW.patch;
    for (const t of tufts) {
      const k = `${Math.floor(t.x / S)},${Math.floor(t.y / S)},${t.flower ? 1 : 0}`;
      (patches.get(k) || patches.set(k, []).get(k)).push(t);
    }
    const color = new THREE.Color();
    for (const [k, list] of patches) {
      // (in no order: the last of them are left out far off, see `rank`)
      for (const t of list) t.lot = dice(Math.round(t.x * 97), Math.round(t.y * 97), 5);
      list.sort((a, b) => a.lot - b.lot);
      const flower = k.endsWith(',1'), shape = flower ? flowerShape() : tuftShape();
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(shape.pos, 3));
      g.setAttribute('shade', new THREE.Float32BufferAttribute(shape.shade, 2));
      g.setIndex(shape.idx);
      const at = new Float32Array(list.length * 4), look = new Float32Array(list.length * 4), box = new THREE.Box3();
      list.forEach((t, i) => {
        at.set([t.x * T, t.h * T, t.y * T, t.turn], i * 4);
        if (t.flower) color.setHex(t.flower); else color.setRGB(t.r / 255, t.g / 255, t.b / 255, THREE.SRGBColorSpace);
        look.set([color.r, color.g, color.b, t.tall], i * 4);
        box.expandByPoint(new THREE.Vector3(t.x * T, t.h * T, t.y * T));
      });
      g.setAttribute('tuft', new THREE.InstancedBufferAttribute(at, 4));
      g.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4));
      g.setAttribute('rank', new THREE.InstancedBufferAttribute(Float32Array.from(list, (_, i) => i / list.length), 1));
      g.instanceCount = list.length;
      const mid = box.getCenter(new THREE.Vector3());
      g.boundingSphere = new THREE.Sphere(mid.clone(), box.getSize(new THREE.Vector3()).length() / 2 + 0.6);
      this.patches.push({ list, look: g.attributes.look, whole: look.slice(), singed: false, mid, r: g.boundingSphere.radius });
      const mesh = new THREE.Mesh(g, this.material);
      mesh.receiveShadow = true;
      // (a tuft is gone at `far` less its rank's share: those that cannot be seen from here are not drawn at all)
      const r = g.boundingSphere.radius;
      mesh.onBeforeRender = () => {
        const eye = meadowView.meadowEye.value, e = mesh.matrixWorld.elements, d = Math.hypot(mid.x + e[12] - eye.x, mid.z + e[14] - eye.z) - r;
        g.instanceCount = drawn(list.length, d);
      };
      mesh.onAfterRender = () => { g.instanceCount = list.length; };
      // (LOD: near, the patch; far, nothing. It is copied with the map and looks after itself)
      const lod = new THREE.LOD();
      lod.position.copy(mid); mesh.position.copy(mid).negate();
      lod.addLevel(mesh, 0);
      lod.addLevel(new THREE.Object3D(), MEADOW.far + S * T);
      this.group.add(lod);
      lod.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
      this.shapes.push(g);
    }
  }
  // where magic marked the ground: burnt (scorched, burning) and frosted cells
  mark(field) {
    this.marks.fill(0);
    const put = (x, y, v) => { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.marks[(y * this.w + x) * 4] = v; };
    for (const c of field?.scorched.values() || []) put(c.x, c.y, 100);
    for (const c of field?.cells.values() || []) if (c.kind === 'fire') put(c.x, c.y, 100); else if (c.kind === 'ice') put(c.x, c.y, 255);
    this.field.needsUpdate = true;
  }
  // the blades along what lightning burnt. burns: [{ x, z, r, at }] - m, at(x, z): how much there, 0-1
  singe(burns) {
    for (const p of this.patches) {
      const by = burns.filter(b => Math.hypot(b.x - p.mid.x, b.z - p.mid.z) < b.r + p.r);
      if (!by.length && !p.singed) continue;
      p.singed = by.length > 0; p.look.array.set(p.whole);
      p.list.forEach((t, i) => {
        let k = 0;
        for (const b of by) if (Math.hypot(t.x * T - b.x, t.y * T - b.z) < b.r) k = Math.max(k, b.at(t.x * T, t.y * T));
        if (k < 0.1) return;
        const a = p.look.array, o = i * 4, dark = Math.min(1, k * 2.2);
        a[o] += (0.022 - a[o]) * dark; a[o + 1] += (0.016 - a[o + 1]) * dark; a[o + 2] += (0.012 - a[o + 2]) * dark; a[o + 3] *= 1 - 0.85 * Math.min(1, k * 1.5);
      });
      p.look.needsUpdate = true;
    }
  }
  dispose() {
    this.group.removeFromParent();
    for (const g of this.shapes) g.dispose();
    this.material.dispose(); this.field.dispose();
    this.shapes = [];
  }
  static frame(time, eye, pushers) {
    meadowView.meadowTime.value = time;
    if (eye) meadowView.meadowEye.value.copy(eye);
    meadowView.meadowPush.value.forEach((v, i) => { const p = pushers[i]; if (p) v.set(p.x, p.y, p.z, p.r); else v.set(0, -1e4, 0, 0); });
  }
}

// the drawing of the ground at a cell (its two lower layers), kept by what lies there
// border: what of the ground beside it goes over a cell's own (borders.js)
export function groundPixels(grid, drawer, border = null, make = () => document.createElement('canvas')) {
  const c = make();
  c.width = c.height = TS;
  const ctx = c.getContext('2d', { willReadFrequently: true }), seen = new Map();
  return (x, y) => {
    // (anything drawn over the ground there - a bush, a rug - and it is not grass one sees)
    if (isVisible(grid.tile(x, y, 2)) && !(grid.flag(grid.tile(x, y, 2)) & 0x10)) return null;
    const a = grid.tile(x, y, 0), b = grid.tile(x, y, 1), edge = border?.of(x, y), k = edge ? `${a},${b}|${edge.key}` : a * 8192 + b;
    if (seen.has(k)) return seen.get(k);
    ctx.clearRect(0, 0, TS, TS);
    drawer.draw(ctx, a, 0, 0); drawer.draw(ctx, b, 0, 0);
    if (edge) ctx.drawImage(edge.canvas, 0, 0);
    let px = null;
    try { px = ctx.getImageData(0, 0, TS, TS).data; } catch { /* unreadable: no grass there */ }
    seen.set(k, px);
    return px;
  };
}
