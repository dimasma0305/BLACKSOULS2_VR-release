// Sparks, embers, smoke and dust: hundreds in the air at once, and each used to be a sprite with a material of its own. Here
// all that share a picture are drawn at once, the furthest first, and look as the sprites did (combat.js spawnGlow).
import * as THREE from 'three';

const FIRST = 256;                                     // room for so many to begin with
// one of them, in the hands of whoever moves it: a sprite's own names, so that nobody need know the difference
class Glow {
  constructor(at, size, color, opacity, normal) {
    this.position = at.clone(); this.size = size; this.normal = normal; this.far = 0;
    this.scale = { setScalar: v => { this.size = v; } };
    this.material = { color: new THREE.Color(color), opacity, rotation: 0, dispose() {} };
  }
}
// a sprite's picture turned to the viewer, for each instance; what adds its light leaves what is behind it as it is
function material(map) {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 spot;\nattribute vec4 tint;\nattribute vec2 kind;\nvarying vec4 vTint;\nvarying float vOver;')
      .replace('#include <project_vertex>', `vTint = tint; vOver = kind.y;
      vec4 mvPosition = modelViewMatrix * vec4(spot.xyz, 1.0);
      mvPosition.xy += mat2(cos(kind.x), sin(kind.x), -sin(kind.x), cos(kind.x)) * position.xy * spot.w;
      gl_Position = projectionMatrix * mvPosition;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTint;\nvarying float vOver;')
      .replace('#include <color_fragment>', 'diffuseColor *= vTint;')
      .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor = vec4(gl_FragColor.rgb * gl_FragColor.a, gl_FragColor.a * vOver);');
  };
  m.customProgramCacheKey = () => 'glows';
  return m;
}
class Batch {
  constructor(parent, map) {
    this.list = []; this.parent = parent; this.material = material(map); this.room = 0; this.mesh = null;
    this.grow(FIRST);
  }
  grow(room) {
    const g = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
    for (const k of ['position', 'uv']) g.setAttribute(k, quad.attributes[k]);
    g.setIndex(quad.index); this.room = room;
    for (const [k, n] of [['spot', 4], ['tint', 4], ['kind', 2]]) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(room * n), n).setUsage(THREE.DynamicDrawUsage));
    if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; return; }
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.name = 'glows'; this.mesh.frustumCulled = false; this.mesh.renderOrder = 1400; this.mesh.visible = false; this.mesh.matrixAutoUpdate = false;
    this.parent.add(this.mesh);
  }
  // eye: where it is looked at from, m
  write(eye) {
    const { list, mesh } = this, n = list.length;
    mesh.visible = n > 0;
    if (!n) return;
    if (n > this.room) this.grow(Math.max(n, this.room * 2));
    for (const o of list) o.far = eye ? o.position.distanceToSquared(eye) : 0;
    list.sort((a, b) => b.far - a.far);
    const { spot, tint, kind } = mesh.geometry.attributes;
    list.forEach((o, i) => {
      const { position: p, material: m } = o;
      spot.setXYZW(i, p.x, p.y, p.z, o.size); tint.setXYZW(i, m.color.r, m.color.g, m.color.b, m.opacity); kind.setXY(i, m.rotation, o.normal ? 1 : 0);
    });
    for (const a of [spot, tint, kind]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    mesh.geometry.instanceCount = n;
  }
}
export class Glows {
  static sample(parent, map) { return new Batch(parent, map).mesh; }
  constructor(parent) { this.parent = parent; this.batches = new Map(); }
  add(map, at, { size, color, opacity = 1, normal = false }) {
    if (!this.batches.has(map)) this.batches.set(map, new Batch(this.parent, map));
    const o = new Glow(at, size, color, opacity, normal);
    o.batch = this.batches.get(map); o.batch.list.push(o);
    return o;
  }
  remove(o) { const l = o.batch?.list, i = l ? l.indexOf(o) : -1; if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } }
  clear() { for (const b of this.batches.values()) { b.list.length = 0; b.mesh.visible = false; } }
  write(eye) { for (const b of this.batches.values()) b.write(eye); }
}
