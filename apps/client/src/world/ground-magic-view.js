// How the ground's fire, ice, water and scorch marks look (ground-magic.js keeps them). One instanced draw per kind,
// made with generated textures and shapes only: no game artwork, no lights, nothing that casts or blocks.
import * as THREE from 'three';
import { billboardUniforms, T } from './mapmesh.js';

const MAX = { scorch: 400, wet: 160, ice: 160, charge: 60, flame: 460, shard: 480 };
const FLAMES = 4, SHARDS = 3;
const hash = (x, y, n) => { const v = Math.sin(x * 127.1 + y * 311.7 + n * 74.7) * 43758.5453; return v - Math.floor(v); };

// a round patch with a ragged, soft edge (alpha), and veins of light in it (red)
function patchTexture(size = 48) {              // (the pixels of the original's tiles: 32 to a cell, a patch being 1.5 cells)
  const data = new Uint8Array(size * size * 4);
  const noise = (x, y, f) => {
    const gx = x * f, gy = y * f, ix = Math.floor(gx), iy = Math.floor(gy), u = gx - ix, v = gy - iy;
    const s = t => t * t * (3 - 2 * t), a = s(u), b = s(v);
    return (hash(ix, iy, f) * (1 - a) + hash(ix + 1, iy, f) * a) * (1 - b) + (hash(ix, iy + 1, f) * (1 - a) + hash(ix + 1, iy + 1, f) * a) * b;
  };
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = (i + 0.5) / size, y = (j + 0.5) / size, r = Math.hypot(x - 0.5, y - 0.5) * 2;
    const n = noise(x, y, 5) * 0.6 + noise(x, y, 11) * 0.4;
    const edge = THREE.MathUtils.clamp((1 - r + (n - 0.5) * 0.45) / 0.35, 0, 1);
    const vein = Math.pow(1 - Math.min(1, Math.abs(noise(x, y, 7) - 0.5) * 9), 2);
    const k = (j * size + i) * 4;
    data[k] = Math.round(vein * 255); data[k + 1] = Math.round(n * 255); data[k + 2] = 0; data[k + 3] = Math.round(edge * 255);
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

const uniformsOf = extra => ({ ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), time: { value: 0 }, bright: { value: 1 }, ...extra });
const PARS = 'attribute float fade; attribute float seed; varying float vFade; varying float vSeed; varying vec2 vUv; uniform float time;\n#include <fog_pars_vertex>';

// what lies on the floor: body is the pixel's colour and alpha, from the patch p
function floorMaterial(patch, body, additive = false) {
  return new THREE.ShaderMaterial({
    uniforms: uniformsOf({ patchMap: { value: patch } }), fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false,
    vertexShader: `${PARS}
      void main() {
        vUv = uv; vFade = fade; vSeed = seed;
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D patchMap; uniform float time; uniform float bright; varying float vFade; varying float vSeed; varying vec2 vUv;
      #include <fog_pars_fragment>
      void main() {
        vec4 p = texture2D(patchMap, vUv);
        ${body}
        if (gl_FragColor.a < 0.01) discard;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
function flameMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: uniformsOf({ uViewer: billboardUniforms.uViewer }), fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.NormalBlending, toneMapped: false,
    // (upright, turned to the viewer about its own foot)
    vertexShader: `${PARS} uniform vec3 uViewer;
      void main() {
        vUv = uv; vFade = fade; vSeed = seed;
        vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec2 to = uViewer.xz - foot.xz; to /= max(length(to), 0.001);
        float w = length(instanceMatrix[0].xyz), h = length(instanceMatrix[1].xyz) * (0.55 + 0.45 * fade);
        vec4 mvPosition = viewMatrix * vec4(foot.x + to.y * position.x * w, foot.y + position.y * h, foot.z - to.x * position.x * w, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float time; uniform float bright; varying float vFade; varying float vSeed; varying vec2 vUv;
      #include <fog_pars_fragment>
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
      void main() {
        // tongues of fire: the air tears them upward, thinner and faster the higher; each keeps its own time
        float y = vUv.y, t = time * (1.15 + 0.35 * fract(vSeed * 7.3)) + vSeed * 40.0;
        vec2 q = vec2((vUv.x - 0.5) * 2.0, y);
        float sway = (vn(vec2(vSeed * 13.0, y * 1.6 - t * 1.3)) - 0.5) * 1.1 * y + (vn(vec2(vSeed * 31.0, y * 4.5 - t * 2.6)) - 0.5) * 0.45 * y;
        float x = q.x + sway;
        float big = vn(vec2(x * 2.1 + vSeed * 9.0, y * 2.0 - t * 1.9)), mid = vn(vec2(x * 4.6 - vSeed * 5.0, y * 4.2 - t * 3.1)), fine = vn(vec2(x * 10.0, y * 8.5 - t * 4.6));
        float n = big * 0.5 + mid * 0.32 + fine * 0.18;
        // (wide and low at its foot, drawn to a point; torn off above)
        float wide = 0.62 * pow(max(0.0, 1.0 - y), 0.75) * smoothstep(-0.12, 0.2, y) + 0.05, body = 1.0 - abs(x) / wide;
        float heat = body * 0.62 + (n - 0.52) * (1.1 + 1.5 * y) - y * 0.32 + 0.22 - (1.0 - vFade) * 0.9;
        float a = smoothstep(0.0, 0.24, heat) * smoothstep(0.0, 0.05, y) * smoothstep(1.0, 0.86, y) * smoothstep(1.0, 0.8, abs(q.x));
        if (a < 0.015) discard;
        // (as glowing soot looks: deep red where it is thin and cools, orange, and nearly white where it is thick and low)
        float k = clamp(heat * 1.15 - y * 0.25, 0.0, 1.0);
        vec3 c = mix(vec3(0.55, 0.045, 0.004), vec3(1.0, 0.27, 0.022), smoothstep(0.02, 0.32, k));
        c = mix(c, vec3(1.0, 0.62, 0.14), smoothstep(0.26, 0.58, k)); c = mix(c, vec3(1.0, 0.82, 0.40), smoothstep(0.62, 1.0, k) * (1.0 - 0.6 * y));
        gl_FragColor = vec4(c * bright * (0.9 + 0.5 * k), a * (0.55 + 0.42 * smoothstep(0.0, 0.4, k)));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
function shardMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: uniformsOf({}), fog: true, transparent: true, depthWrite: true, toneMapped: false,
    vertexShader: `${PARS} varying float vLit; varying float vUp;
      void main() {
        vUv = uv; vFade = fade; vSeed = seed; vUp = position.y;
        vec3 n = normalize(mat3(instanceMatrix) * normal);
        vLit = 0.62 + 0.38 * dot(n, normalize(vec3(0.4, 0.8, 0.45)));
        vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position.x, position.y * fade, position.z, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float bright; varying float vFade; varying float vSeed; varying vec2 vUv; varying float vLit; varying float vUp;
      #include <fog_pars_fragment>
      void main() {
        gl_FragColor = vec4(mix(vec3(0.20, 0.42, 0.60), vec3(0.66, 0.86, 0.95), vUp) * vLit, 0.82 * min(1.0, vFade * 3.0));
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}

export class GroundMagicView {
  // floorAt(fx, fy): the floor's height (m) at a place in tiles, as G.floorAt
  constructor(parent) {
    this.root = new THREE.Group(); this.root.name = 'ground magic';
    parent.add(this.root);
    this.patch = patchTexture();
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const upright = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    const shard = new THREE.ConeGeometry(0.5, 1, 5, 1).translate(0, 0.5, 0).toNonIndexed();
    shard.computeVertexNormals();
    this.layers = {
      scorch: this.layer('scorch', flat, floorMaterial(this.patch, 'gl_FragColor = vec4(vec3(0.018, 0.014, 0.012) * (0.6 + p.g), p.a * (0.55 + 0.3 * p.g) * vFade);'), 1),
      wet: this.layer('wet', flat.clone(), floorMaterial(this.patch, `float s = pow(p.r, 2.0) * (0.35 + 0.25 * sin(time * 1.3 + vSeed * 20.0));
        gl_FragColor = vec4(mix(vec3(0.02, 0.05, 0.08), vec3(0.45, 0.6, 0.7), s), p.a * (0.42 + 0.3 * s) * vFade);`), 2),
      ice: this.layer('ice', flat.clone(), floorMaterial(this.patch, `gl_FragColor = vec4(mix(vec3(0.22, 0.44, 0.58), vec3(0.72, 0.88, 0.95), p.r * 0.8 + p.g * 0.2), p.a * (0.62 + 0.25 * p.r) * vFade);`), 2),
      charge: this.layer('charge', flat.clone(), floorMaterial(this.patch, `float f = step(0.35, fract(time * 13.0 + vSeed * 7.0));
        gl_FragColor = vec4(vec3(0.45, 0.65, 1.0) * bright * (0.25 + 1.6 * p.r * f), p.a * vFade);`, true), 3),
      shard: this.layer('shard', shard, shardMaterial(), 2),
      flame: this.layer('flame', upright, flameMaterial(), 5),
    };
    this.key = '';
  }
  layer(name, geometry, material, order) {
    const n = MAX[name];
    geometry.setAttribute('fade', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(n), 1));
    const mesh = new THREE.InstancedMesh(geometry, material, n);
    mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = order; mesh.name = name;
    this.root.add(mesh);
    return { mesh, max: n, cells: [] };
  }
  // place: a cell's own (x, y) -> where it is drawn, in tiles (the copy nearest the player on a looping map)
  update(field, { time, bright, place, placeKey = '', floorAt, charges = [], trees = [] }) {
    const L = this.layers, key = `${field.revision}|${placeKey}|${charges.map(c => c.id).join()}|${trees.map(t => t.id).join()}`;
    if (key !== this.key) {
      this.key = key;
      for (const l of Object.values(L)) l.cells.length = 0;
      for (const c of field.scorched.values()) this.lay(L.scorch, c, place, floorAt, 1.45, 0.012);
      for (const c of field.cells.values()) {
        // (the ground blackens as it burns)
        if (c.kind === 'fire' && !c.snow) this.lay(L.scorch, c, place, floorAt, 1.45, 0.012);
        if (c.kind === 'fire') this.scatter(L.flame, c, place, floorAt, FLAMES, (m, r, i) => m.scale(new THREE.Vector3(T * (0.6 + 0.34 * r), T * (0.5 + 0.55 * hash(c.x, c.y, i + 20)), 1)));
        else this.lay(L[c.kind], c, place, floorAt, c.kind === 'ice' ? 1.35 : 1.5, c.kind === 'ice' ? 0.024 : 0.018);
        if (c.kind === 'ice') this.scatter(L.shard, c, place, floorAt, SHARDS, (m, r) => m.multiply(new THREE.Matrix4().makeRotationY(r * 6)).multiply(new THREE.Matrix4().makeRotationX(0.35 * (r - 0.5))).scale(new THREE.Vector3(0.14 + 0.1 * r, 0.16 + 0.26 * r, 0.14 + 0.1 * r)));
      }
      for (const ch of charges) for (const c of ch.cells) this.lay(L.charge, c, place, floorAt, 1.4, 0.03, ch);
      for (const t of trees) this.climb(L.flame, t);
      for (const l of Object.values(L)) {
        l.mesh.count = l.cells.length; l.mesh.visible = l.cells.length > 0;
        l.mesh.instanceMatrix.needsUpdate = true; l.mesh.geometry.attributes.seed.needsUpdate = true;
      }
    }
    for (const l of Object.values(L)) {
      if (!l.mesh.visible) continue;
      const u = l.mesh.material.uniforms, fade = l.mesh.geometry.attributes.fade;
      u.time.value = time % 1000; u.bright.value = bright;
      l.cells.forEach((c, i) => { fade.array[i] = c.life && l === L.scorch ? Math.min(1, c.t / 1.5) : c.life ? Math.min(1, c.t / 0.25 + 0.05) * Math.min(1, Math.max(0, (c.life - c.t) / Math.min(1.2, c.life * 0.5))) : 1; });
      fade.needsUpdate = true;
    }
  }
  // flat on the floor, tilted with it (stairs, slopes)
  lay(l, c, place, floorAt, size, lift, timed = c) {
    if (l.cells.length >= l.max) return;
    const [x, y] = place(c.x, c.y), i = l.cells.push(timed) - 1, e = 0.45;
    const h = floorAt(x, y), slope = (a, b) => { const d = (a - b) / (2 * e); return Math.abs(d) < T * 1.3 ? d : 0; };
    const sx = slope(floorAt(x + e, y), floorAt(x - e, y)), sy = slope(floorAt(x, y + e), floorAt(x, y - e)), s = size;
    l.mesh.setMatrixAt(i, new THREE.Matrix4().set(T * s, 0, 0, (x + 0.5) * T, sx * s, 1, sy * s, h + lift, 0, 0, T * s, (y + 0.5) * T, 0, 0, 0, 1));
    l.mesh.geometry.attributes.seed.array[i] = hash(c.x, c.y, 1);
  }
  // up a burning tree: { id, x, y, z (its foot, m), high, wide, t, life }
  climb(l, t) {
    for (let k = 0; k < 14 && l.cells.length < l.max; k++) {
      const up = (k + 0.5) / 14, r = hash(t.id, k, 3), wide = t.wide * (up > 0.35 ? 1 : 0.4), s = (0.75 + 0.6 * r) * Math.min(1.3, 0.5 + t.wide * 0.3);
      const i = l.cells.push(t) - 1;
      l.mesh.setMatrixAt(i, new THREE.Matrix4().makeScale(s, s * 1.7, 1).setPosition(t.x + (hash(t.id, k, 5) - 0.5) * wide * 1.6, t.y + up * t.high * 0.82, t.z + (hash(t.id, k, 7) - 0.5) * wide * 0.8));
      l.mesh.geometry.attributes.seed.array[i] = hash(t.id, k, 9);
    }
  }
  scatter(l, c, place, floorAt, n, shape) {
    const [x, y] = place(c.x, c.y);
    for (let k = 0; k < n && l.cells.length < l.max; k++) {
      const r = hash(c.x, c.y, k + 2), dx = (hash(c.x, c.y, k + 7) - 0.5) * 0.75, dy = ((k + 0.5) / n - 0.5) * 0.8;
      const i = l.cells.push(c) - 1, m = new THREE.Matrix4().makeTranslation((x + 0.5 + dx) * T, floorAt(x + dx, y + dy), (y + 0.5 + dy) * T);
      shape(m, r, k);
      l.mesh.setMatrixAt(i, m);
      l.mesh.geometry.attributes.seed.array[i] = r;
    }
  }
  dispose() {
    for (const l of Object.values(this.layers)) { l.mesh.geometry.dispose(); l.mesh.material.dispose(); l.mesh.dispose(); }
    this.patch.dispose();
    this.root.removeFromParent();
  }
}
