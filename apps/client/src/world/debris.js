// What a broken thing leaves (breakables.js): small blocks in the colours of its own drawing that fly, bounce and come to
// rest on the floor, and the stump that stays where it stood. The blocks are one instanced draw; no lights, no shadows,
// nothing that stops anyone.
import * as THREE from 'three';
import { TS } from './tiles.js';

export const T = 1.5;                                 // metres a tile (mapmesh.js)
export const MAX_BLOCKS = 1200;
// (how heavy loose pieces are: the sandbox can make them light - game/sandbox.js)
export const WEIGHT = { k: 1 };
const GRAVITY = 14, BOUNCE = 0.32, REST = 0.35;
const up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), size3 = new THREE.Vector3(), axis = new THREE.Vector3();

export class Debris {
  constructor(parent, max = MAX_BLOCKS) {
    this.max = max; this.blocks = []; this.next = 0; this.dirty = false;
    this.geometry = new THREE.BoxGeometry(1, 1, 1);
    this.material = new THREE.MeshLambertMaterial();
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, max);
    this.mesh.name = 'debris'; this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.stumps = new THREE.Group();
    this.stumpMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.root = new THREE.Group(); this.root.name = 'breakables';
    this.root.add(this.mesh, this.stumps);
    parent.add(this.root);
  }
  // (over the most there can be: the oldest blocks go first)
  throwBlock(at, vel, size, color, spin = 6) {
    const i = this.next; this.next = (i + 1) % this.max;
    this.blocks[i] = { x: at.x, y: at.y, z: at.z, vx: vel.x, vy: vel.y, vz: vel.z, size, a: Math.random() * 6.28, spin: (Math.random() - 0.5) * 2 * spin,
      tilt: new THREE.Vector3(Math.random() - 0.5, 0.4, Math.random() - 0.5).normalize(), rest: false };
    this.mesh.count = Math.max(this.mesh.count, i + 1);
    this.mesh.setColorAt(i, color); this.mesh.instanceColor.needsUpdate = true;
    this.dirty = true;
  }
  // floorAt(x, z): the floor there in metres; wallAt(x, z): the top of a wall there, or -Infinity
  update(dt, floorAt, wallAt) {
    let moved = this.dirty;
    this.dirty = false;
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      if (b.rest && b.set) continue;
      if (!b.rest && dt > 0) {
        b.vy -= GRAVITY * WEIGHT.k * dt;
        const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt;
        if (wallAt(nx, nz) > b.y + 0.05) { b.vx *= -BOUNCE; b.vz *= -BOUNCE; } else { b.x = nx; b.z = nz; }
        const was = b.y;
        b.y += b.vy * dt; b.a += b.spin * dt;
        const top = wallAt(b.x, b.z);                // (a table's top, a low wall's: it comes to rest on that)
        const floor = Math.max(floorAt(b.x, b.z), top <= was + 0.05 ? top : -Infinity) + b.size / 2;
        if (b.y <= floor) {
          b.y = floor;
          if (Math.abs(b.vy) < 1.1) { b.rest = true; b.set = false; b.tilt.copy(up); }
          else { b.vy = -b.vy * BOUNCE; b.vx *= REST; b.vz *= REST; b.spin *= 0.5; }
        }
      }
      q.setFromAxisAngle(axis.copy(b.tilt), b.a);
      m4.compose(s3.set(b.x, b.y, b.z), q, size3.setScalar(b.size));
      this.mesh.setMatrixAt(i, m4);
      b.set = b.rest; moved = true;
    }
    if (moved) this.mesh.instanceMatrix.needsUpdate = true;
  }
  // the floor under a place changed: what lay there falls again
  wake(x, z, r) { for (const b of this.blocks) if (b.rest && Math.hypot(b.x - x, b.z - z) < r) { b.rest = b.set = false; b.vx = b.vz = b.vy = 0; } }
  // drawn toward a place: force m/s2 at its middle, none `reach` m off. swirl: also round it, up: also lifted; what comes
  // within `eat` m is gone. Returns how many
  pull(at, reach, force, dt, { eat = 0, swirl = 0, up: rise = 0 } = {}) {
    let gone = 0;
    for (const b of this.blocks) {
      if (!b.size) continue;
      const dx = at.x - b.x, dy = at.y - b.y, dz = at.z - b.z, d = Math.hypot(dx, dy, dz);
      if (d >= reach) continue;
      if (d < eat) { b.size = 0; b.rest = true; b.set = false; gone++; continue; }
      const k = 1 - d / reach;
      if (b.rest) {
        if (Math.max(force * (dy > 0 ? dy / d : 0), rise) * k < GRAVITY * 0.5) continue;      // (too far to be stirred)
        b.rest = b.set = false; b.vx = b.vy = b.vz = 0; b.spin = 6; b.tilt.set(0.6, 0.5, -0.6).normalize();
      }
      const n = d || 1, a = force * k * dt / n, w = swirl * k * dt / n;
      b.vx += dx * a - dz * w * 2; b.vz += dz * a + dx * w * 2; b.vy += dy * a + rise * k * dt;
    }
    return gone;
  }
  get moving() { return this.blocks.some(b => !b.rest); }
  addStump(geometry, at) {
    const mesh = new THREE.Mesh(geometry, this.stumpMaterial);
    mesh.position.copy(at);
    this.stumps.add(mesh);
    return mesh;
  }
  removeStump(mesh) { this.stumps.remove(mesh); mesh.geometry.dispose(); }
  dispose() {
    this.root.parent?.remove(this.root);
    for (const s of [...this.stumps.children]) this.removeStump(s);
    this.mesh.dispose(); this.geometry.dispose(); this.material.dispose(); this.stumpMaterial.dispose();
    this.blocks = [];
  }
}

// a thing's drawing cut into blocks n pixels wide: [{ u, v, r, g, b }], u and v its middle in pixels (v from the top)
export function blocksOf(px, w, h, n) {
  const out = [];
  for (let y = 0; y < h; y += n) for (let x = 0; x < w; x += n) {
    let r = 0, g = 0, b = 0, c = 0;
    for (let j = y; j < Math.min(h, y + n); j++) for (let i = x; i < Math.min(w, x + n); i++) {
      const k = (j * w + i) * 4;
      if (px[k + 3] > 100) { r += px[k]; g += px[k + 1]; b += px[k + 2]; c++; }
    }
    if (c * 2 >= n * n) out.push({ u: x + n / 2, v: y + n / 2, r: r / c, g: g / c, b: b / c });
  }
  return out;
}

const rand = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
// the pixels that stay standing of an upright drawing: its lowest rows, torn along the top; of one lying (a tabletop): its
// drawing with holes in it. dark: charred. A new array
export function stumpPixels(px, w, h, { lying = false, seed = 0, dark = false } = {}) {
  const out = Uint8ClampedArray.from(px);
  let bottom = h;
  const row = y => { for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 100) return true; return false; };
  while (bottom > 0 && !row(bottom - 1)) bottom--;
  let top = 0;
  while (top < bottom && !row(top)) top++;
  const left = Math.max(2, Math.min(5, (bottom - top) * 0.1)), torn = Math.max(2, Math.min(7, (bottom - top) * 0.14));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = (y * w + x) * 4;
    const gone = lying ? rand((x >> 2) + seed, (y >> 2) + seed * 3) < 0.4 : y < bottom - left - Math.floor(rand((x >> 1) + seed, 7) * torn);
    if (gone) out[k + 3] = 0;
    else if (dark) { out[k] *= 0.28; out[k + 1] *= 0.25; out[k + 2] *= 0.25; }
  }
  return out;
}
export const PX = T / TS;                             // metres a pixel
