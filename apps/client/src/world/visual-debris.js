import { bounce } from './bounce-light.js';
import * as THREE from 'three';
import { WAVES } from './waves.js';
import { DUG, DUG_PARS } from './land.js';
import { G } from '../core/globals.js';
import { chipOf, LIMITS } from '../game/destruction-library.js';
import { visualPools } from './indirect.js';
import { worldFx } from './worldfx.js';

// Non-interactive chips: upload launch conditions once. WebGL evaluates
// flight, the first impact, tumble and settling from a reversible clock.
// The CPU never reads poses back or allocates a physics body for these.
const motion = `
  float age = clockDebris - launch.w;
  float t = max(age, 0.0);
  // Reject dead slots and discarded futures before terrain and lake fetches.
  if (age < 0.0 || age >= surface.w || shape.x <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float g = max(0.1, shape.w);
  float vy = flight.y;
  float land = (vy + sqrt(max(0.0, vy * vy + 2.0 * g * (launch.y - flight.w)))) / g;
  // Intersect a predicted landing with the current terrain texture. The
  // render clock can run backwards. No chip position is read back to JS.
  vec2 landing = launch.xz + flight.xz * land;
  if (dugOn > 0) {
    vec4 bed = dugThere(landing);
    if (abs(bed.g - surface.x) < 0.15 && abs(bed.r) > 0.001) {
      float dy = launch.y - min(launch.y, bed.g + bed.r + shape.x * 0.22);
      land = (vy + sqrt(max(0.0, vy * vy + 2.0 * g * dy))) / g;
    }
  }
  // The live lake supplies displacement and ice on the same reversible
  // clock as the floor. Fine, distant wood floats and grit sinks.
  float wet = 0.0;
  if (hasLake > 0) {
    vec2 cell = landing / ${WAVES.cell} - lakeAt;
    if (all(greaterThanEqual(cell, vec2(0.0))) && all(lessThanEqual(cell, vec2(${WAVES.n - 1}.0)))) {
      vec4 water = texelFetch(lakeGrid, ivec2(cell + 0.5), 0);
      if (water.y > 0.02) {
        float dy = max(0.0, launch.y - water.x);
        land = (vy + sqrt(max(0.0, vy * vy + 2.0 * g * dy))) / g;
        wet = water.w > 0.12 ? 0.0 : 1.0;
      }
    }
  }
  float air = min(t, land);
  float afterHit = max(0.0, t - land);
  float bounce = max(0.0, (g * land - vy) * surface.y);
  float lift = max(0.0, afterHit * (bounce - 0.5 * g * afterHit));
  float slide = min(afterHit, 0.55);
  vec3 p = launch.xyz + flight.xyz * air;
  p.y += lift * (1.0 - wet) - 0.5 * g * air * air;
  p.y -= wet * afterHit * (abs(shape.y - 2.2) < 0.01 ? 0.0 : 1.75);
  p.xz += flight.xz * slide * (0.46 - 0.4 * slide) * (1.7 - surface.z);
  // Reject a whole chip before tumble. The bound includes the off-axis
  // projection used by each eye. World debris is drawn at unit scale.
  vec4 centre = projectionMatrix * (modelViewMatrix * vec4(p, 1.0));
  float radius = shape.x * max(shape.y, 1.0 / shape.y);
  vec2 pad = radius * (vec2(1.0) + abs(projectionMatrix[0].xy) +
      abs(projectionMatrix[1].xy) + abs(projectionMatrix[2].xy));
  if (any(greaterThan(abs(centre.xy), vec2(centre.w) + pad))) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float angle = shape.z * (air + slide * 0.4);
  float cs = cos(angle), sn = sin(angle);
  float size = shape.x * clamp((surface.w - t) * max(1.6, 3.0 / surface.w), 0.0, 1.0) * step(0.0, age);
  vec3 chip = position * vec3(shape.y, 1.0 / shape.y, 0.73) * size;
  chip.xz = mat2(cs, sn, -sn, cs) * chip.xz;
  chip.yz = mat2(cs, sn, -sn, cs) * chip.yz;
  vec3 transformed = p + chip;
  vColor.rgb *= mix(texture2D(bounceMap, p.xz / bounceExtent).rgb, vec3(1.0), smoothstep(0.0, 3.0, p.y - surface.x));
`;

export class VisualDebris {
  // Compile with the live vertex layout without registering a drawing pool.
  static sample(root) {
    const pool = new VisualDebris(root, 1);
    visualPools.delete(pool);
    return pool.mesh;
  }
  constructor(root, capacity = LIMITS.graphics) {
    this.capacity = capacity;
    this.clock = { value: 0 };
    this.lakeGrid = { value: null }; this.lakeAt = { value: new THREE.Vector2() }; this.hasLake = { value: 0 };
    this.time = this.next = this.last = 0;
    const geometry = this.geometry = new THREE.InstancedBufferGeometry();
    // Asymmetric four-faced chips, tinted per face.
    const points = [[-0.57,-0.27,-0.44],[0.61,-0.25,-0.3],[0.03,-0.36,0.56],[-0.12,0.6,0.17]];
    const faces = [0,1,2,0,3,1,1,3,2,2,3,0];
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap(i => points[i]), 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute([0.48, 1.13, 0.83, 0.69].flatMap(k => Array(9).fill(k)), 3));
    geometry.instanceCount = 0;
    for (const [name, n] of [['launch', 4], ['flight', 4], ['shape', 4], ['pigment', 3], ['surface', 4]]) {
      const attr = new THREE.InstancedBufferAttribute(new Float32Array(capacity * n), n);
      geometry.setAttribute(name, attr.setUsage(THREE.DynamicDrawUsage));
    }
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.FrontSide });
    mat.onBeforeCompile = shader => {
      shader.uniforms.clockDebris = this.clock;
      Object.assign(shader.uniforms, DUG, { bounceMap: bounce.map, bounceExtent: bounce.extent, lakeGrid: this.lakeGrid, lakeAt: this.lakeAt, hasLake: this.hasLake });
      shader.vertexShader = DUG_PARS + 'uniform sampler2D bounceMap; uniform vec2 bounceExtent; uniform sampler2D lakeGrid; uniform int hasLake; uniform vec2 lakeAt; attribute vec4 surface; uniform float clockDebris; attribute vec4 launch, flight, shape; attribute vec3 pigment;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', motion)
          .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb *= pigment;');
    };
    mat.customProgramCacheKey = () => 'ballistic-chips';
    this.mesh = new THREE.Mesh(geometry, worldFx(mat, 'map'));
    this.mesh.frustumCulled = false;
    this.attributes = ['launch','flight','shape','pigment','surface'].map(k => geometry.attributes[k]);
    for (const attr of this.attributes) attr.onUpload(() => attr.clearUpdateRanges());
    this.mesh.visible = false;
    root.add(this.mesh);
    this.version=0; this.generation=0;
    visualPools.add(this);
  }
  add(at, v, size, color, spin, kind, floor, gravity) {
    this.branch(); this.version++;
    const g = this.geometry, a = g.attributes, i = this.next;
    this.next = (i + 1) % this.capacity;
    // Keep writes since the last actual draw. A hidden mesh can skip
    // several frames, and wrapping the ring can touch both ends.
    if (!this.dirty || i === 0) {
      this.dirty = true;
      for (const attr of this.attributes) {
        if (attr.updateRanges.length >= 2) {
          attr.clearUpdateRanges(); attr.addUpdateRange(0,attr.array.length);
        } else attr.addUpdateRange(i*attr.itemSize, 0);
        attr.needsUpdate = true;
      }
    }
    for (const attr of this.attributes) {
      const range = attr.updateRanges.at(-1);
      if (range) range.count = Math.max(range.count, (i+1)*attr.itemSize - range.start);
      else attr.needsUpdate = true;
    }
    a.launch.setXYZW(i, at.x, at.y, at.z, this.time);
    a.flight.setXYZW(i, v.x, v.y, v.z, Math.min(at.y, floor + size * 0.22));
    const chip = chipOf(kind), base = G.view?.mesh?.floorAt?.(at.x / 1.5 - 0.5, at.z / 1.5 - 0.5);
    a.surface.setXYZW(i, Number.isFinite(base) ? base * 1.5 : floor, chip.bounce, chip.grip, chip.life || 4);
    a.shape.setXYZW(i, size, chip.shape, spin * (i % 2 ? -1 : 1), gravity);
    a.pigment.setXYZ(i, color.r, color.g, color.b);
    g.instanceCount = Math.max(g.instanceCount, i + 1);
    this.last = this.time;
    this.earliest = Math.min(this.earliest ?? Infinity, a.launch.getW(i));
    this.mesh.visible = true;
  }
  seek(back) {
    this.water();
    this.clock.value = this.time - Math.max(0, back);
    this.mesh.visible = this.clock.value >= (this.earliest ?? 0) && this.clock.value < this.last + 4 && this.geometry.instanceCount > 0;
  }
  branch() {
    if (this.clock.value < this.time) {
      // Branch once on release. Do not resurrect discarded future launches.
      const { launch, shape } = this.geometry.attributes;
      this.time = this.clock.value = Math.max(0, this.clock.value);
      for (let i = 0; i < this.geometry.instanceCount; i++) if (launch.getW(i) >= this.time) shape.setX(i, 0);
      shape.clearUpdateRanges(); shape.addUpdateRange(0, shape.array.length);
      shape.needsUpdate = true;
      this.version++; this.generation++;
      this.last = Math.min(this.time, this.last);
    }
  }
  water() {
    const u = G.scenery?.water?.uniforms;
    this.hasLake.value = u?.liveOn?.value || 0;
    this.lakeGrid.value = u?.live?.value || null;
    if (this.hasLake.value) this.lakeAt.value.copy(u.liveAt.value);
  }
  advance(dt) {
    this.water();
    if (!(dt > 0)) return;
    this.branch();
    this.dirty = false;
    this.time += dt;
    this.clock.value = this.time;
    this.mesh.visible = this.geometry.instanceCount > 0 && this.time < this.last + 4;
  }
  clear() {
    this.generation++; this.version++;
    this.earliest = Infinity;
    this.next = this.geometry.instanceCount = 0;
    this.mesh.visible = false;
    this.clock.value = this.time;
    this.dirty = false;
  }
  dispose() { visualPools.delete(this); this.indirect?.dispose(); this.mesh.removeFromParent(); this.geometry.dispose(); this.mesh.material.dispose(); }
}
