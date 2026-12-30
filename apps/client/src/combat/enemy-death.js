import * as THREE from 'three';
import { skinMesh, swell } from '../world/solidify.js';
import { G } from '../core/globals.js';
import { VisualDebris } from '../world/visual-debris.js';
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
      } else if (vMapUv.x < -1.5) {
        // Torn sides inherit the alpha mask, while solid Cleave caps use -1.
        vec4 skin = texture2D(map, vec2(-2.0 - vMapUv.x, vMapUv.y));
        diffuseColor.a *= skin.a;
        diffuseColor.rgb *= 0.66 + 1.4 * skin.r;
      }
    `);
  };
  mat.customProgramCacheKey = () => 'enemy-fragment';
  return worldFx(mat, 'map');
}

const LIMIT = 192;
const shades = [0x8a0713, 0xd21721, 0xa80917, 0xe72732].map(c => new THREE.Color(c));
const stains = shades.map(c => c.clone().multiplyScalar(0.38));

// A rounded leading edge and a tapered tail. Bake the wet highlight into
// the two rings so droplets need no light pass, textures or transparency.
function dropGeometry() {
  const positions = [0, -1.1, 0, 0, 0.9, 0], colors = [0.28, 0.22, 0.24, 0.68, 0.5, 0.53], indices = [];
  for (let i = 0; i < 8; i++) {
    const x = Math.cos(i * Math.PI / 4), z = Math.sin(i * Math.PI / 4);
    positions.push(x * 0.53, -0.35, z * 0.53, x, 0.33, z);
    const k = 0.76 + 0.27 * z - 0.15 * x;
    colors.push(0.53 * k, 0.4 * k, 0.46 * k);
    if (i === 3) colors.push(1.5, 6, 4);
    else colors.push(k, k, k);
    const a = 2 + i * 2, b = 2 + ((i + 1) % 8) * 2;
    indices.push(0, a, b, a, a + 1, b, b, a + 1, b + 1, 1, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex(indices);
  return g;
}

// One draw call across all hits and kills. Recycle the oldest slot at capacity.
// A private sequence keeps variation independent of the combat and loot rolls.
export class BloodSpray {
  constructor(root) {
    const mat = worldFx(new THREE.MeshBasicMaterial({ toneMapped: false, vertexColors: true }), 'map');
    this.mesh = new THREE.InstancedMesh(dropGeometry(), mat, LIMIT);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, shades[0]);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.drops = [];
    this.free = [];
    this.next = 0;
    this.seed = 1743;
    this.trails = new Map();
    this.at = new THREE.Vector3();
    root.add(this.mesh);
  }

  random() {
    this.seed = (Math.imul(1664525, this.seed) + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  hit(e, fraction, from, cuts) {
    const strength = Math.sqrt(Math.min(1, fraction));
    const base = e.worldPos(new THREE.Vector3()).add(e.mesh.position);
    base.y += e.hover || 0;
    const height = e.h * e.mesh.scale.y;
    const y = !cuts?.length && Number.isFinite(from?.y)
      ? THREE.MathUtils.clamp(from.y - base.y, height * 0.2, height * 0.83) : height * 0.52;
    const center = new THREE.Vector3(0, y, 0.035).applyQuaternion(e.mesh.quaternion).add(base);
    this.emit(center, height, cuts, 3 + Math.round(17 * strength), e.mesh.quaternion, from, strength, e);
    if (fraction >= 0.12) {
      if (this.trails.size === 8 && !this.trails.has(e)) this.trails.delete(this.trails.keys().next().value);
      this.trails.set(e, { last: base, left: 0.75 + strength, wait: 0.12 });
    }
  }

  burst(body, height, cuts, from) {
    const center = new THREE.Vector3(0, height * 0.52, 0).applyQuaternion(body.quaternion).add(body.position);
    this.emit(center, height, cuts, cuts?.length ? 32 : 24, body.quaternion, from);
  }

  trail(dt) {
    for (const [e, t] of this.trails) {
      if ((t.left -= dt) <= 0 || !e.alive || e.hidden || e.offStage || !e.mesh?.material?.visible) {
        this.trails.delete(e);
        continue;
      }
      if ((t.wait -= dt) > 0) continue;
      t.wait = 0.16;
      const p = e.worldPos(this.at).add(e.mesh.position);
      if ((p.x - t.last.x) ** 2 + (p.z - t.last.z) ** 2 < 0.09) continue;
      t.last.copy(p);
      const h = e.h * e.mesh.scale.y;
      p.y += (e.hover || 0) + 0.35 * h;
      this.emit(p, h, null, 1, e.mesh.quaternion, null, 0.35);
    }
  }

  emit(center, height, cuts, count, rotation, from, hitStrength = null, enemy = null) {
    const hit = hitStrength !== null, strength = hitStrength ?? 1;
    const scale = THREE.MathUtils.clamp(Math.sqrt(height / 1.8), 0.75, 1.4);
    const size = scale * (hit ? 0.6 + 0.4 * strength : 1);
    const front = new THREE.Vector3(0, 0, 1).applyQuaternion(rotation);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(rotation);
    const lateral = from ? (center.x - from.x) * right.x + (center.z - from.z) * right.z : 0;
    const sign = Math.abs(lateral) > 0.08 ? Math.sign(lateral) : this.random() > 0.5 ? 1 : -1;
    const jet = right.multiplyScalar(sign);
    jet.y += 0.3 + 0.55 * this.random();
    jet.normalize();
    const planes = cuts?.length && cuts.map(cut => {
      const n = new THREE.Vector3(...cut.n).normalize();
      const d = new THREE.Vector3(cut.x, cut.y, cut.z).sub(center).dot(n);
      const origin = Math.abs(d) < height * 0.45 ? center.clone().addScaledVector(n, d) : center;
      const tangent = cut.u ? new THREE.Vector3(...cut.u) : new THREE.Vector3().crossVectors(n, front);
      return { n, origin, tangent: tangent.normalize() };
    });
    // Keep the wound, trails and heavy drops on the contact path.
    const floor = count >= 10 && G.combat?.destruction?.busy && this.mesh.parent
      ? G.floorAt?.(center.x / 1.5 - 0.5, center.z / 1.5 - 0.5) : undefined;
    for (let i = 0; i < count; i++) {
      const plane = planes && planes[i % planes.length];
      if (Number.isFinite(floor) && i % 3 === 2) {
        const v = (plane ? plane.tangent : jet).clone().multiplyScalar((2.2 + (i % 5) * 0.6) * scale * (hit ? 0.5 + strength : 1));
        v.y += 0.16 * (i % 7);
        (this.mist ||= new VisualDebris(this.mesh.parent, 96)).add(plane ? plane.origin : center, v,
          size * 0.025, shades[i % shades.length], 4, 'spray', floor, 12);
        continue;
      }
      const index = this.drops.length < LIMIT ? this.drops.length : this.next;
      if (this.drops.length === LIMIT) this.next = (this.next + 1) % LIMIT;
      const d = this.drops[index] ??= this.free.pop() || { p: new THREE.Vector3(), v: new THREE.Vector3() };
      const { p, v } = d;
      // A few heavy beads follow a short arc. Finer spray carries farther,
      // mostly along the slash, with a smaller fan on the opposite side.
      const bead = i % 3 === 0, spread = this.random(), speed = (bead ? 0.9 : 1.9) + 2.25 * spread;
      v.copy(plane ? plane.tangent : jet).multiplyScalar(i % 4 === 2 ? -0.68 : 1);
      v.x += (this.random() - 0.5) * 1.25;
      v.y += (this.random() - 0.45) * 1.8;
      v.z += (this.random() - 0.5) * 1.25;
      if (plane) v.addScaledVector(plane.n, -0.83 * v.dot(plane.n));
      v.multiplyScalar(speed * scale * (hit ? 0.42 + 0.48 * strength : 1));
      if (hit) v.addScaledVector(front, 0.12 + this.random() * 0.62 - v.dot(front));
      p.copy(plane ? plane.origin : center).addScaledVector(v, 0.018);
      d.r = size * (bead ? 0.03 + this.random() * 0.013 : 0.011 + this.random() * 0.013);
      d.shade = (i + 1) % shades.length;
      d.left = hit ? 0.77 + strength * 0.6 + this.random() * 0.28 : 2.2 + this.random() * 0.78;
      d.landed = false;
      d.drag = bead ? 0.45 : 1.1;
      d.probe = 0;
      d.wall = 0;
      d.wound = null;
      if (count === 1) v.multiplyScalar(0.09);
      if (enemy && plane && i === 0) {
        // Reserve one bead for a short slash on the moving drawing.
        const inverse = rotation.clone().invert();
        const offset = plane.origin.clone().sub(center).applyQuaternion(inverse);
        offset.z = 0.045;
        offset.y += height * 0.52;
        const tangent = plane.tangent.clone().applyQuaternion(inverse);
        tangent.z = 0;
        if (!tangent.lengthSq()) tangent.x = 1;
        d.wound = { enemy, offset, tangent: tangent.normalize() };
        d.r *= 0.5;
        v.copy(tangent).applyQuaternion(rotation).multiplyScalar(7);
      }
      this.writeDrop(d, index);
    }
    this.mesh.count = this.drops.length;
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt, floor, wall) {
    if (dt <= 0) return;
    this.mist?.advance(dt);
    this.trail(dt);
    if (!this.drops.length) return;
    let keep = 0, dirty = false;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i], { p, v } = d;
      d.left -= dt;
      const e = d.wound?.enemy;
      if (d.landed && (d.probe -= dt) <= 0) {
        if (d.wall) {
          d.probe = 0.2;
          if (wall && wall(d.wx, d.wz, p.y) <= p.y) d.left = 0;
        } else {
          // Settled drops skip most buffer writes. Recheck their support
          // before that fast path so a crater cannot leave a floating pool.
          d.probe = 0.12;
          const y = floor(p.x, p.z);
          if (!Number.isFinite(y) || Math.abs(p.y - y - 0.006) > 0.025) d.left = 0;
        }
      }
      if (d.left <= 0 || e && (!e.alive || e.hidden || e.offStage || !e.mesh?.material?.visible)) {
        d.wound = null; this.free.push(d); continue;
      }
      if (e) {
        p.copy(d.wound.offset).applyQuaternion(e.mesh.quaternion).add(e.worldPos(this.at)).add(e.mesh.position);
        p.y += e.hover || 0;
        v.copy(d.wound.tangent).applyQuaternion(e.mesh.quaternion).multiplyScalar(7);
      } else if (d.landed) {
        d.groundTime += dt;
        if (i === keep && d.groundTime > 0.14 + dt && d.left >= 0.4) { keep++; continue; }
      } else {
        const drag = Math.max(0, 1 - d.drag * dt);
        v.multiplyScalar(drag);
        v.y -= 9.81 * dt;
        const x = p.x, z = p.z;
        p.addScaledVector(v, dt);
        const crossX = Math.floor(x / 1.5) !== Math.floor(p.x / 1.5);
        if (wall && (crossX || Math.floor(z / 1.5) !== Math.floor(p.z / 1.5)) && wall(p.x, p.z, p.y) > p.y) {
          d.wall = crossX ? 1 : 2; d.wx = p.x; d.wz = p.z;
          if (crossX) p.x = Math.round(p.x / 1.5) * 1.5 - Math.sign(v.x) * 0.007;
          else p.z = Math.round(p.z / 1.5) * 1.5 - Math.sign(v.z) * 0.007;
          d.landed = true; d.groundTime = 0; d.spread = 0.6;
          v.set(0, 0, 0); d.probe = 0.2;
        }
        // Sample on descent, then less often while well above the surface.
        // Probe every frame close to contact, including after a large time step.
        d.probe -= dt;
        if (v.y < 0 && d.probe <= 0) {
          const y = floor(p.x, p.z);
          d.probe = Math.min(0.09, (p.y - y - 0.07) / (2 - v.y));
          if (p.y <= y) {
            // Stop on first contact. Stretch the stain downrange on shallow impacts.
            const speed = Math.sqrt(v.x * v.x + v.z * v.z);
            d.spread = Math.min(2, speed / Math.max(1, -v.y));
            d.landed = true; d.groundTime = 0;
            p.y = y + 0.006;
            d.probe = 0.04 + (i % 9) * 0.01;
            v.y = 0;
            // Only test a small neighborhood in the packed draw buffer.
            for (let j = keep - 1; j >= Math.max(0, keep - 8); j--) {
              const near = this.drops[j];
              if (!near.landed || near.wall || near.p.distanceToSquared(p) > 0.0064) continue;
              near.r = Math.min(0.085, Math.hypot(near.r, d.r));
              near.left = Math.max(near.left, d.left);
              this.writeDrop(near, j);
              d.left = 0;
              break;
            }
            if (!d.left) { this.free.push(d); dirty = true; continue; }
          }
        }
      }
      this.drops[keep] = d;
      this.writeDrop(d, keep++);
      dirty = true;
    }
    this.mesh.count = this.drops.length = keep;
    if (keep < LIMIT) this.next = 0;
    if (dirty) this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
  }

  // Local Y follows velocity. The other two axes span the drop's width
  // and depth. Writing the basis directly avoids an Object3D per update.
  writeDrop(d, index) {
    const { p, v, landed } = d, a = this.mesh.instanceMatrix.array, k = index * 16;
    const flat = Math.sqrt(v.x * v.x + v.z * v.z);
    const speed = Math.sqrt(flat * flat + v.y * v.y);
    const x = flat ? -v.z / flat : 1, z = flat ? v.x / flat : 0;
    const along = speed ? flat / speed : 1, slope = speed ? v.y / speed : 0;
    const r = d.r * Math.min(1, d.left * 2.5);
    const width = landed ? r * (1.1 + 1.25 * Math.min(1, d.groundTime * 8)) : r;
    const length = landed ? width * (1.07 + d.spread) : r * (1.12 + Math.min(4, speed * 0.88));
    const depth = landed ? r * 0.14 : r;
    a[k] = x * width; a[k + 1] = 0; a[k + 2] = z * width;
    a[k + 4] = z * along * length; a[k + 5] = slope * length; a[k + 6] = -x * along * length;
    a[k + 8] = -z * slope * depth; a[k + 9] = along * depth; a[k + 10] = x * slope * depth;
    if (d.wall) {
      // Rotate the flattened stain onto the struck tile face.
      a[k] = d.wall === 1 ? 0 : width; a[k + 2] = d.wall === 1 ? width : 0;
      a[k + 4] = a[k + 6] = a[k + 9] = 0; a[k + 5] = length;
      a[k + 8] = d.wall === 1 ? -depth : 0; a[k + 10] = d.wall === 1 ? 0 : depth;
    }
    a[k + 12] = p.x; a[k + 13] = p.y; a[k + 14] = p.z;
    this.mesh.setColorAt(index, (landed ? stains : shades)[d.shade]);
  }

  clear() {
    this.mist?.clear();
    this.trails.clear();
    for (const drop of this.drops) { drop.wound = null; this.free.push(drop); }
    this.drops.length = this.mesh.count = this.next = 0;
  }
  dispose() {
    this.mist?.dispose();
    this.mesh.removeFromParent();
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
