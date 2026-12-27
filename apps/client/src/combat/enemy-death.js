import * as THREE from 'three';
import { skinMesh, swell } from '../world/solidify.js';
import { worldFx } from '../world/worldfx.js';

// Build once per cached battler texture, while its pixels are already available.
// Keep the same outline and UVs on the first frame of a kill. Only fragments
// ever reach the renderer. A coarse grid keeps repeated plane cuts affordable.
export function deathShape(px, w, h) {
  const p = { px, w, h }, cell = Math.ceil(Math.max(w, h) / 32);
  const depth = swell(p, { cells: 48, round: 1.1, most: 0.34 });
  const skin = depth && skinMesh(p, depth, cell, cell);
  if (!skin) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(skin.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(skin.normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(skin.uv.map((v, i) => i % 2 ? 1 - v / h : v / w), 2));
  g.setIndex(skin.index);
  return g.scale(1 / w, 1 / h, 1 / w);
}

// Negative U marks the interior. Even a hollow silhouette can have transparent
// pixels right in the middle of its texture, which would erase the cut faces.
export const woundUV = [-1, 0];
export function fragmentMaterial(texture) {
  const map = texture.clone();
  map.needsUpdate = true;
  const mat = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.25 });
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      if (vMapUv.x >= 0.0) {
        #include <map_fragment>
      }
    `);
  };
  mat.customProgramCacheKey = () => 'enemy-fragment';
  return worldFx(mat, 'map');
}

const LIMIT = 192;
const up = new THREE.Vector3(0, 1, 0);
const shades = [0x720917, 0xb0081b, 0x8c0612, 0xe32231].map(c => new THREE.Color(c));

// One draw call across all kills. No rigid bodies, hit tests or saved decals.
export class BloodSpray {
  constructor(root) {
    const mat = worldFx(new THREE.MeshBasicMaterial({ toneMapped: false }), 'map');
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), mat, LIMIT);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.drops = [];
    this.pose = new THREE.Object3D();
    this.direction = new THREE.Vector3();
    this.phase = 0;
    root.add(this.mesh);
  }

  burst(body, height, cuts) {
    const center = new THREE.Vector3(0, height * 0.52, 0).applyQuaternion(body.quaternion).add(body.position);
    const planes = cuts?.map(cut => {
      const n = new THREE.Vector3(...cut.n).normalize();
      const d = new THREE.Vector3(cut.x, cut.y, cut.z).sub(center).dot(n);
      return { n, origin: Math.abs(d) < height * 0.45 ? center.clone().addScaledVector(n, d) : center };
    });
    const scale = THREE.MathUtils.clamp(Math.sqrt(height / 1.8), 0.75, 1.4);
    const count = planes ? 32 : 24;
    this.phase += 1.61;
    this.drops.splice(0, Math.max(0, this.drops.length + count - LIMIT));
    for (let i = 0; i < count; i++) {
      const { n, origin } = planes ? planes[i % planes.length] : { origin: center };
      const a = i * 2.4 + this.phase, speed = 0.8 + (i * 17 % 23) * 0.16;
      const v = new THREE.Vector3(Math.cos(a) * speed, (i * 7 % 13) * 0.39 - 1, Math.sin(a) * speed);
      if (n) v.addScaledVector(n, -(0.6 + 0.35 * Math.sin(a * 3)) * v.dot(n));
      v.y += 0.65;
      v.multiplyScalar(scale);
      this.drops.push({ p: origin.clone().addScaledVector(v, 0.045), v, r: scale * (0.009 + (i * 3 % 7) ** 2 * 0.0008),
        color: shades[i % shades.length], left: 2.2 + (i % 7) * 0.13, landed: false });
    }
    this.draw();
  }

  update(dt, floor) {
    if (!this.drops.length || dt <= 0) return;
    let keep = 0;
    for (const d of this.drops) {
      d.left -= dt;
      if (d.left <= 0) continue;
      this.drops[keep++] = d;
      if (d.landed) continue;
      d.v.y -= 11 * dt;
      d.p.addScaledVector(d.v, dt);
      if (d.v.y >= 0) continue;
      const y = floor(d.p.x, d.p.z);
      if (d.p.y <= y) { d.p.y = y + 0.009; d.landed = true; }
    }
    this.drops.length = keep;
    this.draw();
  }

  draw() {
    const { mesh, pose } = this;
    mesh.count = this.drops.length;
    for (let i = 0; i < mesh.count; i++) {
      const d = this.drops[i], r = d.r * Math.min(1, d.left * 2);
      pose.position.copy(d.p);
      if (d.landed) {
        pose.rotation.set(0, Math.atan2(d.v.x, d.v.z), 0);
        pose.scale.set(r * 1.55, r * 0.22, r * 2.4);
      } else {
        pose.quaternion.setFromUnitVectors(up, this.direction.copy(d.v).normalize());
        pose.scale.set(r, r * (1.4 + Math.min(3.6, d.v.length() * 0.74)), r);
      }
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, d.color);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  clear() { this.drops.length = this.mesh.count = 0; }
  dispose() {
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
