// The sandbox's buildings of loose stones (world/stones.js has the rules): drawn, and joined to the game's blows, shots,
// magic, fire and walking. Only there while the sandbox is (game/sandbox.js); breach.js and great-spells.js pass on what
// strikes, collision.js, gamemap.js and main.js ask what stands.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { clearEdgeCache } from '../world/collision.js';
import { Debris, T } from '../world/debris.js';
import { STONE, PER, Stones, BUILDINGS, burnsUp } from '../world/stones.js';

const MAX = 14000, RUBBLE = 1600;                      // stones there can be; pieces lying about
const BURN = 9, BURN_STEP = 0.35;                     // s a tile of wood burns; how often a piece of it gives
const tones = [[0x8d8b86, 0x9d9a93, 0x7c7b79, 0xa6a196], [0x8a5f38, 0x7a5230, 0x96693f, 0x6d4828], [0x8f3f30, 0xa04a38, 0x7d3428, 0x96503f],
  [0xe6e0d2, 0xd9d2c2, 0xf0ebe0, 0xcfc7b6], [0x34313a, 0x2a2830, 0x403c47, 0x24222a]]
  .map(set => set.map(c => new THREE.Color(c)));
const tone = new THREE.Color();
// (each its own shade, a course a little apart from the next, the foot darker: masonry, not a chessboard)
function toneOf(s) {
  const n = Math.imul(s.i * 73856093 ^ s.j * 19349663 ^ s.k * 83492791, 0x9e3779b1) >>> 0, set = tones[s.mat];
  return tone.copy(set[n & 3]).lerp(set[0], 0.55).multiplyScalar(0.93 + ((n >>> 8) & 255) / 255 * 0.13 + (s.k & 1 ? 0.02 : 0) - (s.k < 2 ? 0.08 - 0.04 * s.k : 0));
}

// one face of a stone: worn edges, a grain; the colour is each stone's own
let face = null;
function faceTexture() {
  if (face) return face;
  const n = 32, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  let seed = 7;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const rim = Math.min(x, y, n - 1 - x, n - 1 - y), v = Math.round((rim < 1 ? 168 : rim < 2 ? 206 : 224) + rand() * 32 - (rand() < 0.05 ? 40 : 0));
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1);
  }
  face = new THREE.CanvasTexture(cv);
  face.colorSpace = THREE.SRGBColorSpace; face.magFilter = THREE.NearestFilter;
  return face;
}

class StonesView {
  constructor(parent) {
    this.geometry = new THREE.BoxGeometry(STONE, STONE, STONE);
    this.material = new THREE.MeshLambertMaterial({ map: faceTexture() });
    this.mesh = new THREE.InstancedMesh(this.geometry, this.material, MAX);
    this.mesh.name = 'stoneworks'; this.mesh.count = 0; this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.setColorAt(0, tones[0][0]);
    parent.add(this.mesh);
  }
  show(field) {
    const m = new THREE.Matrix4();
    let n = 0;
    for (const s of field.all.values()) {
      if (s.gone !== null || n >= MAX || field.hidden(s)) continue;
      m.setPosition((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE);
      this.mesh.setMatrixAt(n, m); this.mesh.setColorAt(n, toneOf(s)); n++;
    }
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.dispose(); this.geometry.dispose(); this.material.dispose(); }
}

export class StoneWorks {
  constructor(combat, { view = p => new StonesView(p), debris = p => new Debris(p, RUBBLE), random = Math.random } = {}) {
    this.combat = combat; this.field = new Stones(); this.random = random;
    this.view = view(combat.root); this.debris = debris(combat.root);
    this.shown = -1; this.burning = new Map(); this.burnAt = 0; this.heard = -9;
  }
  get time() { return this.field.time; }
  // ---- what the rest of the game asks (tiles; heights in tiles, as G.solidTopAt) ---------------------------
  shut(x, y) { return this.field.shut(x, y); }
  has(x, y) { return this.field.has(x, y); }
  topAt(x, y) { return this.field.top(x, y) / T; }
  stops(p) { return !!this.field.at(p.x, p.y, p.z); }

  // ---- building -------------------------------------------------------------------------------------------
  build(kind, x, y) {
    if (this.field.all.size > MAX * 0.8) return false;
    const [w, h] = BUILDINGS[kind].size;
    if (!this.field.build(kind, x, y, G.floorAt(x + (w - 1) / 2, y + (h - 1) / 2))) return false;
    this.changed();
    return true;
  }
  // whether a building could stand here now: open level ground, nothing and nobody on it
  fits(kind, x, y) {
    const [w, h] = BUILDINGS[kind].size, m = G.map, base = G.floorAt(x, y), pc = m.playerChar;
    const near = (b, r) => b.fx > x - r && b.fx < x + w - 1 + r && b.fy > y - r && b.fy < y + h - 1 + r;
    if (near(pc, 1.1) || (this.combat.enemies || []).some(e => e.alive && near(e, 0.9))) return false;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const cx = x + i, cy = y + j;
      if (!m.validW(cx, cy) || !m.grid.anyPassable(cx, cy) || this.has(cx, cy) || G.breach?.cell(cx, cy) || G.solidTopAt(cx, cy) > -Infinity || Math.abs(G.floorAt(cx, cy) - base) > 0.05) return false;
    }
    return true;
  }
  changed() { clearEdgeCache(); if (G.scenery) G.scenery.shaded = null; }

  // ---- blows ----------------------------------------------------------------------------------------------
  // a heavy blow or a shot that ended at a place, going dir: into the first stone there
  hit(at, dir, power = 2, reach = 0.9) {
    const s = this.field.along(at, dir, reach, 0.5);
    return !!s && this.strike(s, 0.2 + 0.2 * power, dir);
  }
  // an explosion or spell at a place, r metres wide
  blast(at, r, power = 3) {
    const y = Math.max(at.y ?? 0, G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 0.6);
    return this.strike({ x: at.x, y, z: at.z }, Math.min(r * 0.8, 0.4 + 0.42 * power), null);
  }
  strike(at, r, dir) {
    const res = this.field.blast(at, r);
    if (!res.out.length) return false;
    this.scatter(res, at, dir);
    return true;
  }
  // the great cut (big spells): what is over it slides off to the low side
  slice(near, height, at, slide) {
    const res = this.field.slice(near, height);
    if (!res.out.length && !res.fell.length) return 0;
    this.scatter(res, at, null, slide);
    return res.out.length + res.fell.length;
  }
  // whole again round a place: nobody is walled in by it
  regrow(x, z, r) { if (this.field.regrow(x, z, r)) this.unwall(); }
  scatter({ out, fell }, at, dir = null, slide = null) {
    const p = new THREE.Vector3(), v = new THREE.Vector3(), R = () => this.random() - 0.5;
    const l = dir ? Math.hypot(dir.x, dir.z) || 1 : 1;
    out.forEach((s, n) => {
      p.set((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE);
      const dx = p.x - at.x, dz = p.z - at.z, d = Math.hypot(dx, dz) || 1;
      // (struck, they mostly fly on with the blow; blown up, away from it on every side)
      const out3 = dir && this.random() < 0.6 ? [dir.x / l, dir.z / l] : [dx / d, dz / d], k = 2 + 3.5 * this.random();
      v.set(out3[0] * k + R(), 1.5 + 3.5 * this.random(), out3[1] * k + R());
      for (let i = 0; i < (n < 40 ? 2 : 1); i++) this.debris.throwBlock(p, v, STONE * (0.35 + 0.45 * this.random()), toneOf(s));
    });
    for (const s of fell) {
      p.set((s.i + 0.5) * STONE, s.floor + (s.k + 0.5) * STONE, (s.j + 0.5) * STONE);
      v.set(R() * 1.6, -0.5 * this.random(), R() * 1.6);
      if (slide) v.set(slide.x + R() * 0.8, slide.y + R() * 0.3, slide.z + R() * 0.8);
      this.debris.throwBlock(p, v, STONE * (0.6 + 0.35 * this.random()), toneOf(s), 3);
    }
    this.debris.wake?.(at.x, at.z, 3);
    const spot = new THREE.Vector3(at.x, at.y, at.z), big = out.length + fell.length;
    for (let i = 0; i < Math.min(7, 1 + big / 12); i++) {
      this.combat.spawnGlow?.(p.set(at.x + R() * 2, at.y + R(), at.z + R() * 2), { color: 0x9a9184, size: 0.8 + Math.min(1.2, big / 90), life: 1.1, grow: 2.2, normal: true, grav: -0.3, opacity: 0.35, vel: new THREE.Vector3(R() * 2, 0.5, R() * 2) });
    }
    if (this.field.time - this.heard > 0.12) {
      this.heard = this.field.time;
      G.audio?.playSe(G.seAt(fell.length > 60 ? 'Collapse1' : 'Earth3', Math.min(100, 55 + big / 3), fell.length > 60 ? 80 : 95), spot);
    }
    this.changed();
  }
  // since a moment (`time` then) nothing happened (the sandbox made whole). Nobody is walled in by it
  restore(since) {
    if (this.field.restore(since)) this.unwall();
  }
  unwall() {
    this.burning.clear();
    for (const b of [G.map.playerChar, ...(this.combat.enemies || []).filter(e => e.alive)]) {
      const x = Math.round(b.fx), y = Math.round(b.fy);
      if (this.shut(x, y)) this.field.clearCell(x, y);
    }
    this.changed();
  }

  // ---- fire on the ground beside wood catches it (ground-magic.js) ------------------------------------------
  burn() {
    const fire = this.combat.groundMagic?.field, woods = this.field.wooden(), lit = (x, y) => fire?.kindAt(x, y) === 'fire';
    for (const c of woods) {
      const k = `${c.x},${c.y}`, near = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      if (this.burning.has(k)) continue;
      if (near.some(([dx, dy]) => lit(c.x + dx, c.y + dy)) || this.random() < 0.05 && near.some(([dx, dy]) => this.burning.has(`${c.x + dx},${c.y + dy}`))) this.burning.set(k, { c, until: this.time + BURN });
    }
    for (const [k, b] of this.burning) {
      const left = b.c.stones.filter(s => s.gone === null && burnsUp(s));
      if (!left.length || this.time > b.until) { this.burning.delete(k); continue; }
      const s = left[Math.floor(this.random() * left.length)], at = { x: (s.i + 0.5) * STONE, y: s.floor + (s.k + 0.5) * STONE, z: (s.j + 0.5) * STONE };
      const flame = new THREE.Vector3(at.x, at.y + 0.3, at.z);
      this.combat.spawnGlow?.(flame, { color: 0xff8a30, size: 0.7, life: 0.8, grow: 1.4, grav: -0.8, vel: new THREE.Vector3(0, 1, 0) });
      this.combat.spawnGlow?.(flame, { color: 0x3a3532, size: 0.8, life: 1.6, grow: 2.4, normal: true, grav: -0.5, opacity: 0.4, vel: new THREE.Vector3(0, 1.4, 0) });
      const { fell } = this.field.take([s]);
      if (fell.length) this.scatter({ out: [], fell }, at); else this.changed();
    }
  }
  update(dt, paused) {
    if (!paused) {
      this.field.time += dt;
      this.debris.update(Math.min(dt, 0.05), (x, z) => G.floorAt(x / T - 0.5, z / T - 0.5), (x, z) => G.solidTopAt(Math.round(x / T - 0.5), Math.round(z / T - 0.5)) * T);
      if (this.time >= this.burnAt) { this.burnAt = this.time + BURN_STEP; this.burn(); }
    }
    if (this.shown !== this.field.revision) { this.shown = this.field.revision; this.view.show(this.field); }
  }
  dispose() { this.view.dispose(); this.debris.dispose(); this.burning.clear(); clearEdgeCache(); }
}
export { PER };
