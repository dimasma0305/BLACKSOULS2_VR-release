// Walls that give way (setting: breakWalls): enough strong blows, spells or explosions on one spot
// break a hole through the wall there, and one can walk, see and shoot through it. Only where the far side is a place one
// could walk to anyway at that moment (world/tunnels.js planBreach): a shortcut, never a way past the story. Cracks show on
// a wall that will give; out of any other only pieces are blown (world/bites.js). Whole again when the area is left; nothing of it is saved.
// The same blows on the ground blow craters in it (world/craters.js), to walk down into and out of again: never under a
// thing, an event, water, stairs or by a wall or a drop, so nothing is ever cut off by one.
// Not in co-op (the others would still have the wall), and not on maps that go round.
import * as THREE from 'three';
import { G, magicOn } from '../core/globals.js';
import { TS } from '../world/tiles.js';
import { worldFx } from '../world/worldfx.js';
import { clearEdgeCache } from '../world/collision.js';
import { Debris, blocksOf, T, PX } from '../world/debris.js';
import { isVisible, isWater } from '../world/tiles.js';
import { PIT, cellOf, craterGeometry, dig, dip, planCrater, setCraters } from '../world/craters.js';
import { bite, biteGeometry, planBite, setBites } from '../world/bites.js';
import { DIRS, HOLE, planBreach, canWalk, setHoles, tunnelGeometry, wallToughness } from '../world/tunnels.js';

const AGAIN = 0.3, FEWEST = 2;                        // s between two blows that count; the least power a wall feels
const cellKey = (x, y) => `${x},${y}`;

let cracks = null;
function crackTexture() {
  if (cracks) return cracks;
  const n = 128, cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  let seed = 11;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  g.lineCap = 'round';
  const run = (x, y, a, w, k) => {
    for (let i = 0; i < k; i++) {
      const nx = x + Math.cos(a) * 7, ny = y + Math.sin(a) * 7;
      g.lineWidth = w; g.strokeStyle = 'rgba(8,6,6,0.92)';
      g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
      x = nx; y = ny; a += (rand() - 0.5) * 1.1; w *= 0.84;
      if (rand() < 0.3 && k > 3) run(x, y, a + (rand() < 0.5 ? 0.9 : -0.9), w * 0.8, k - i - 2);
    }
  };
  for (let i = 0; i < 9; i++) run(n / 2, n / 2, i * 0.7 + rand() * 0.4, 5, 9);
  // (none in the middle: the hollow is there)
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(n / 2, n / 2, n * 0.24, 0, 6.2832); g.fill();
  cracks = new THREE.CanvasTexture(cv);
  return cracks;
}

export class Breach {
  constructor(combat, { debris = parent => new Debris(parent), palette = null } = {}) {
    this.combat = combat; this.makeDebris = debris; this.palette = palette || ((x, y) => this.colours(x, y));
    this.worn = new Map(); this.holes = []; this.cells = new Map(); this.time = 0; this.debris = null; this.group = null;
    this.craters = []; this.earth = null; this.dugAt = -9; this.tones = new Map(); this.bites = []; this.bowls = new Map(); this.faces = new Map();
  }
  get on() { return magicOn('breakWalls') && !G.coop?.active && !!G.map?.grid && !G.terrain?.set && !G.map.loopX && !G.map.loopY; }

  // ---- what the rest of the game asks (gamemap.js, collision.js, main.js) ----------------------------------
  cell(x, y) { return this.cells.get(cellKey(x, y)) || null; }
  // from one cell to the next: true along a hole, false through its side, null where no hole has a say
  edge(x, y, x2, y2) {
    if (!this.cells.size) return null;
    const a = this.cell(x, y), b = this.cell(x2, y2);
    if (!a && !b) return null;
    const h = a || b, on = ([cx, cy]) => h.way.some(c => c[0] === cx && c[1] === cy);
    return (!a || !b || a === b) && on([x, y]) && on([x2, y2]);
  }
  floorAt(fx, fy) {
    const h = this.cells.size ? this.cell(Math.round(fx), Math.round(fy)) : null;
    if (!h) {
      if (!this.craters.length) return null;
      const v = dip(this.craters, (fx + 0.5) * T, (fy + 0.5) * T);
      return v ? this.ground(fx, fy) + v : null;
    }
    const [x0, z0, x1, z1] = h.line, k = ((fx + 0.5) * T - x0) * (x1 - x0) + ((fy + 0.5) * T - z0) * (z1 - z0);
    return h.floor + (h.end - h.floor) * Math.min(1, Math.max(0, k / ((x1 - x0) ** 2 + (z1 - z0) ** 2)));
  }

  // ---- the ground ------------------------------------------------------------------------------------------
  // (as the map has it, m)
  ground(fx, fy) { return G.view.mesh.floorAt(fx, fy) * T; }
  groundEnv() {
    const m = G.map, mesh = G.view.mesh, g = m.grid, kept = new Set();
    for (const e of G.view?.analysis?.exits || []) kept.add(cellKey(e.x, e.y));
    const fights = new Set((this.combat.enemies || []).map(e => e.ev).filter(Boolean));
    for (const ev of m.eventList || []) if (!ev.erased && ev.page && !fights.has(ev)) kept.add(cellKey(ev.x, ev.y));
    const fine = new Map();
    const beside = (x, y, floor) => {
      if (!m.validW(x, y) || mesh.isSolid(x, y)) return 'none';
      if (mesh.isPit(x, y) || mesh.isSlope?.(x, y) || isWater(g.tile(x, y, 0)) || !isVisible(g.tile(x, y, 0)) || this.cell(x, y)) return null;
      return Math.abs(this.ground(x, y) - floor) > 0.3 ? 'none' : 'keep';
    };
    const cell = (x, y) => m.validW(x, y) && !this.cell(x, y) && !G.sandbox?.works?.has(x, y) && !kept.has(cellKey(x, y)) && m.grid.anyPassable(x, y) && !mesh.isSolid(x, y) && !mesh.isPit(x, y) &&
      !mesh.isSlope?.(x, y) && !mesh.isStackCell(x, y) && !isWater(g.tile(x, y, 0)) && isVisible(g.tile(x, y, 0));
    return { beside, floor: (x, z) => {
      const cx = cellOf(x), cy = cellOf(z), k = cellKey(cx, cy);
      if (!fine.has(k)) fine.set(k, cell(cx, cy));
      return fine.get(k) ? this.ground(x / T - 0.5, z / T - 0.5) : null;
    } };
  }
  // chain: one of a row, dug at once with the rest
  crater(at, r, chain = false) {
    if (!this.on || !G.view?.mesh || !chain && this.time - this.dugAt < 0.12) return false;
    const env = this.groundEnv(), plan = planCrater(at.x, at.z, r, env);
    if (!plan) return false;
    this.dugAt = this.time;
    this.craters = dig(this.craters, plan, env);
    this.layEarth();
    const spot = new THREE.Vector3(at.x, plan.floor + 0.2, at.z), cell = [cellOf(at.x), cellOf(at.z)];
    this.debris ||= this.makeDebris(this.combat.root);
    this.debris.wake?.(at.x, at.z, plan.r * PIT.rim + 1);
    this.combat.breakables?.debris?.wake(at.x, at.z, plan.r * PIT.rim + 1);
    const colours = [this.tone(at.x, at.z), [84, 62, 44], [60, 45, 33]], v = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < 16 + 26 * plan.r; i++) {
      const a = Math.random() * 6.283, d = Math.random() * plan.r * 0.8, k = colours[i % 3], out = 1 + 2.6 * Math.random();
      p.set(at.x + Math.cos(a) * d, spot.y + Math.random() * 0.3, at.z + Math.sin(a) * d);
      v.set(Math.cos(a) * out, 2.2 + 3.4 * Math.random(), Math.sin(a) * out);
      this.debris.throwBlock(p, v, PX * (1 + 3 * Math.random()), c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace));
    }
    for (let i = 0; i < 5; i++) this.combat.spawnGlow?.(spot, { color: 0x8a7760, size: plan.r, life: 0.9, grow: 2, normal: true, grav: -0.4, opacity: 0.35, vel: new THREE.Vector3((Math.random() - 0.5) * 2.5, 0.6 + Math.random(), (Math.random() - 0.5) * 2.5) });
    G.scenery?.gust(spot, plan.r * 2.5);
    this.sound(spot, 'Earth3', 60 + 8 * plan.r);
    return cell;
  }
  layEarth() {
    setCraters(this.craters);
    const g = craterGeometry(this.craters, (x, z) => this.tone(x, z));
    if (this.earth) { this.earth.geometry.dispose(); this.earth.geometry = g; return; }
    this.earth = new THREE.Mesh(g, worldFx(new THREE.MeshLambertMaterial({ vertexColors: true }), 'map'));
    this.earth.name = 'craters'; this.earth.receiveShadow = true;
    this.root.add(this.earth);
  }
  // the ground's own colour at a spot (its tile's middling one)
  tone(x, z) {
    const cx = cellOf(x), cy = cellOf(z), k = cellKey(cx, cy);
    let t = this.tones.get(k);
    if (!t) {
      const all = G.map.validW(cx, cy) ? this.palette(cx, cy) : [[96, 80, 60]];
      t = [0, 1, 2].map(i => all.reduce((n, c) => n + c[i], 0) / all.length);
      this.tones.set(k, t);
    }
    return t;
  }

  // ---- blows on it ---------------------------------------------------------------------------------------
  env() {
    const m = G.map, mesh = G.view?.mesh, g = m.grid, exits = new Set((G.view?.analysis?.exits || []).map(e => cellKey(e.x, e.y)));
    // (a monster on the way can be run past; a boss there is a way shut)
    const fights = new Set((this.combat.enemies || []).filter(e => !e.boss).map(e => e.ev).filter(Boolean)), stop = new Set(exits), stands = new Set();
    for (const ev of m.eventList || []) {
      if (ev.erased || !ev.page) continue;
      stands.add(cellKey(ev.x, ev.y));
      // (what stops one, or starts something as one steps on it: the walk round must not need to pass it)
      const scene = [1, 2].includes(ev.trigger) && (ev.list || []).some(c => c.code !== 0);
      if (!fights.has(ev) && (scene || ev.priorityType === 1 && !ev.through)) stop.add(cellKey(ev.x, ev.y));
    }
    const wall = (x, y) => m.validW(x, y) && !this.cell(x, y) && mesh.isSolid(x, y) && !mesh.isStackCell(x, y) && !mesh.isPit(x, y) &&
      mesh.solidHeight(x, y) >= 0.9 && !(mesh.lyingCells || []).includes(x + y * g.w);
    return {
      wall, open: (x, y) => m.validW(x, y) && m.walkable(x, y) && !mesh.isSolid(x, y) && !mesh.isPit(x, y),
      busy: (x, y) => exits.has(cellKey(x, y)) || stands.has(cellKey(x, y)),
      level: (x, y) => G.floorAt(x, y) / T,
      joined: (a, b) => canWalk(a, b, (x, y, d) => {
        const nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        return !stop.has(cellKey(nx, ny)) && m.playerEdgePassable(x, y, d) ? [nx, ny] : null;
      }),
    };
  }
  // the wall face a point lies on or just behind: { near, d, cell } - dir: the way the blow went (x, z)
  faceAt(at, dir, reach = 0.9) {
    const l = Math.hypot(dir.x, dir.z);
    if (l < 1e-4 || dir.y < 0 && -dir.y > l * 1.5) return null;
    const ux = dir.x / l, uz = dir.z / l;
    let last = null;
    for (let s = -1.1; s <= reach; s += 0.08) {
      const x = Math.round((at.x + ux * s) / T - 0.5), y = Math.round((at.z + uz * s) / T - 0.5);
      if (last && x === last[0] && y === last[1]) continue;
      if (last && this.solid(x, y) && !this.solid(...last)) {
        const dx = x - last[0], dy = y - last[1];
        if (Math.abs(dx) + Math.abs(dy) !== 1) return null;                 // (the very corner)
        if (at.y > (G.solidTopAt(x, y)) * T + 0.1) return null;             // (over it)
        return { near: last, cell: [x, y], d: dx > 0 ? 6 : dx < 0 ? 4 : dy > 0 ? 2 : 8 };
      }
      last = [x, y];
    }
    return null;
  }
  solid(x, y) { return (G.solidTopAt?.(x, y) ?? -Infinity) > -Infinity; }
  hit(at, dir, power, reach) {
    if (power >= FEWEST && G.sandbox?.works?.hit(at, dir, power, reach)) return true;       // (the sandbox's buildings - stoneworks.js)
    if (!this.on || power < FEWEST || !G.view?.mesh) return false;
    const f = this.faceAt(at, dir, reach);
    if (f) return this.wear(f, at, power);
    // (none before it: into the ground, if that is where it went)
    if (!(dir.y < 0) || !G.floorAt || at.y - G.floorAt(at.x / T - 0.5, at.z / T - 0.5) > 0.3) return false;
    return !!this.crater(at, 0.3 + 0.22 * power);
  }
  // a charged blow on the screen's view: at the wall before one, or, looking down, into the ground there
  swing(head, look, reach) {
    if (G.sandbox?.works?.hit(head, look, 2, reach)) return true;
    if (!this.on) return false;
    if (look.y > -0.6) return this.hit(new THREE.Vector3(head.x, head.y - 0.4, head.z), { x: look.x, y: 0, z: look.z }, 2, reach);
    const down = (head.y - G.floorAt(head.x / T - 0.5, head.z / T - 0.5)) / -look.y;
    return !!this.crater(head.clone().addScaledVector(look, down), 0.75);
  }
  // an explosion or spell at a spot: the nearest wall on each side within its reach
  blast(at, r, power = 3) {
    if (r > 0) G.sandbox?.works?.blast(at, r, power);
    if (!this.on || !(r > 0)) return;
    const y = Math.max(at.y ?? 0, G.floorAt(at.x / T - 0.5, at.z / T - 0.5) + 0.8);
    for (const [dx, dy] of Object.values(DIRS)) this.hit(new THREE.Vector3(at.x, y, at.z), { x: dx, z: dy }, power, Math.min(r, 3 * T));
    if ((at.y ?? 0) < y + 0.6) this.crater(at, 0.35 + r * 0.22 * power);
  }
  wear({ near, cell, d }, at, power) {
    const k = `${cellKey(...cell)}:${d}`;
    let w = this.worn.get(k);
    if (w && this.time - w.at < AGAIN) return false;
    const plan = planBreach(near, d, this.env());
    if (!w) this.worn.set(k, w = { near, cell, d, wear: 0, at: 0, since: this.time });
    w.at = this.time;
    const [dx, dy] = DIRS[d], face = new THREE.Vector3((near[0] + 0.5 + dx * 0.5) * T, 0, (near[1] + 0.5 + dy * 0.5) * T);
    face.y = G.floorAt(...near) + 1.25;
    // (where it was struck, a piece goes out of it)
    const spot = new THREE.Vector3(dx ? face.x : at.x, Math.max(at.y ?? face.y, face.y - 0.8), dy ? face.z : at.z);
    this.faceColours(cell, spot, [dx, dy]);
    const hollow = plan.why === 'busy' ? null : this.bite(near, cell, d, spot, 0.24 + 0.13 * power);
    this.chips(cell, hollow ? new THREE.Vector3(hollow.x, hollow.y, hollow.z) : face, [-dx, -dy], hollow ? 10 + 8 * power : 5, hollow ? 0.5 + 0.1 * power : 0.5);
    this.sound(face, plan.cells ? 'Earth3' : 'Hammer', plan.cells ? 60 : 45);
    if (!plan.cells || this.holes.length >= HOLE.max) { w.why = plan.why || 'full'; return false; }
    w.wear += power;
    if (w.wear < wallToughness(plan.cells.length)) { this.crack(w, hollow || face, [dx, dy], hollow ? hollow.r * 4 : 0.6 + 1.5 * w.wear / wallToughness(plan.cells.length)); return true; }
    this.open(near, d, plan, face, w);
    return true;
  }

  // ---- it breaks -----------------------------------------------------------------------------------------
  get root() { return this.group ||= this.makeRoot(); }
  makeRoot() { const g = new THREE.Group(); g.name = 'breaches'; this.combat.root.add(g); return g; }
  // the stretch of even wall a cell's face is in: { x, z: its middle, nx, nz: the way it looks, lo, hi: along it, floor, top }
  stretch(near, cell, d) {
    const [dx, dy] = DIRS[d], sx = Math.abs(dy), sy = Math.abs(dx), top = G.solidTopAt(...cell), floor = G.floorAt(...near);
    const even = k => {
      const c = [cell[0] + sx * k, cell[1] + sy * k], n = [near[0] + sx * k, near[1] + sy * k];
      return this.solid(...c) && !this.solid(...n) && !this.cell(...c) && !this.cell(...n) && Math.abs(G.solidTopAt(...c) - top) < 0.3 && Math.abs(G.floorAt(...n) - floor) < 0.3;
    };
    let a = 0, b = 0;
    while (a > -2 && even(a - 1)) a--;
    while (b < 2 && even(b + 1)) b++;
    // (along it as planBite measures: side * (nz, -nx))
    const nx = -dx, nz = -dy, s = nz * sx - nx * sy, ends = [s * (a - 0.5) * T, s * (b + 0.5) * T];
    return { x: (cell[0] + 0.5 - dx * 0.5) * T, z: (cell[1] + 0.5 - dy * 0.5) * T, nx, nz, lo: Math.min(...ends), hi: Math.max(...ends), floor, top: top * T };
  }
  bite(near, cell, d, at, r) {
    const face = this.stretch(near, cell, d), plan = planBite(at, r, face);
    if (!plan) return null;
    const was = this.bites;
    this.bites = bite(was, plan, face);
    const made = this.bites.find(b => !was.includes(b)) || this.bites.find(b => Math.hypot(b.x - plan.x, b.y - plan.y, b.z - plan.z) < b.r * 0.9 + 0.1);
    if (made) { made.cell = cell; made.since ??= this.time; }
    this.layBites();
    return made || null;
  }
  // the bowls of those there are, and no others
  layBites() {
    setBites(this.bites);
    for (const [b, mesh] of this.bowls) if (!this.bites.includes(b)) { mesh.removeFromParent(); mesh.geometry.dispose(); this.bowls.delete(b); }
    for (const b of this.bites) if (!this.bowls.has(b)) {
      const mesh = new THREE.Mesh(biteGeometry(b, this.palette(...b.cell)), this.stone ||= worldFx(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'map'));
      mesh.name = 'bite'; mesh.receiveShadow = true;
      this.root.add(mesh); this.bowls.set(b, mesh);
    }
  }
  heal(whole) { const left = this.bites.filter(b => !whole(b)); if (left.length < this.bites.length) { this.bites = left; this.layBites(); } }
  crack(w, face, [dx, dy], size) {
    if (!w.mark) {
      w.mark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: crackTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      w.mark.rotation.y = Math.atan2(-dx, -dy);
      this.root.add(w.mark);
    }
    w.mark.position.set(face.x - dx * 0.02, face.y, face.z - dy * 0.02);
    w.mark.scale.setScalar(size);
  }
  open(near, d, plan, face, w) {
    const [dx, dy] = DIRS[d], n = plan.cells.length, sx = face.x, sz = face.z;
    const tall = Math.min(...plan.cells.map(c => G.solidTopAt(...c) * T)), floor = G.floorAt(...near), open = tall - floor < HOLE.high + 0.35;
    const hole = { since: this.time, near, far: plan.far, cells: plan.cells, way: [near, ...plan.cells, plan.far], line: [sx, sz, sx + dx * n * T, sz + dy * n * T],
      floor, end: G.floorAt(...plan.far), high: open ? tall - floor : HOLE.high, open, seed: 1 + (near[0] * 31 + near[1] * 17 + d) % 97 };
    const colours = this.palette(...plan.cells[0]);
    hole.mesh = new THREE.Mesh(tunnelGeometry(hole, colours), worldFx(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'map'));
    hole.mesh.name = 'breach'; hole.mesh.receiveShadow = true;
    this.root.add(hole.mesh);
    this.holes.push(hole);
    this.heal(b => { const l = hole.line, k = Math.min(1, Math.max(0, ((b.x - l[0]) * dx + (b.z - l[1]) * dy) / (n * T))); return Math.hypot(b.x - l[0] - dx * n * T * k, b.z - l[1] - dy * n * T * k) < b.r + HOLE.half; });
    for (const c of plan.cells) this.cells.set(cellKey(...c), hole);
    this.changed();
    this.unmark(w); this.worn.delete(`${cellKey(...w.cell)}:${d}`);
    this.chips(plan.cells[0], face, [-dx, -dy], 70, 1); this.chips(plan.cells[0], new THREE.Vector3(hole.line[2], face.y, hole.line[3]), [dx, dy], 40, 1);
    for (const [x, z] of [[hole.line[0], hole.line[1]], [hole.line[2], hole.line[3]]]) for (let i = 0; i < 4; i++) {
      this.combat.spawnGlow?.(new THREE.Vector3(x, floor + 0.4 + 0.5 * i, z), { color: 0x9a8f80, size: 1.2, life: 0.9, grow: 2.4, normal: true, grav: -0.3, opacity: 0.4, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.3, (Math.random() - 0.5) * 1.5) });
    }
    G.scenery?.gust(face, 5);
    this.sound(face, 'Earth9', 85); this.sound(face, 'Crash', 80);
    G.input?.haptic?.('right', 1, 260);
  }
  changed() { setHoles(this.holes); clearEdgeCache(); }
  sound(at, name, volume) { G.audio?.playSe(G.seAt(name, volume, 90 + Math.random() * 20), at); }
  // the wall's own colours where it was struck, off the picture on that face
  faceColours(cell, at, [dx, dy]) {
    const k = cellKey(...cell);
    if (this.faces.has(k)) return;
    this.faces.set(k, null);
    const ray = new THREE.Raycaster(new THREE.Vector3(at.x - dx * 0.4, at.y, at.z - dy * 0.4), new THREE.Vector3(dx, 0, dy), 0, 0.8), walls = [];
    G.view.mesh.group?.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !o.material?.userData?.billboard && !o.material?.userData?.picture && o.material?.map?.image?.getContext) walls.push(o); });
    const hit = ray.intersectObjects(walls, false).find(h => h.uv && Math.abs(h.face.normal.y) < 0.5);
    if (!hit) return;
    const img = hit.object.material.map.image, n = 24, cv = document.createElement('canvas');
    cv.width = cv.height = n;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, Math.round((((hit.uv.x % 1) + 1) % 1) * img.width) - n / 2, Math.round((1 - hit.uv.y) * img.height) - n / 2, n, n, 0, 0, n, n);
    const out = blocksOf(ctx.getImageData(0, 0, n, n).data, n, n, 4).map(b => [b.r, b.g, b.b]).filter(c => c[0] + c[1] + c[2] > 60);
    if (out.length > 3) this.faces.set(k, out);
  }
  colours(x, y) {
    const face = this.faces.get(cellKey(x, y));
    if (face) return face;
    const cv = document.createElement('canvas');
    cv.width = cv.height = TS;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    for (const z of [0, 1]) G.view.mesh.drawer.draw(ctx, G.map.grid.tile(x, y, z), 0, 0);
    const out = blocksOf(ctx.getImageData(0, 0, TS, TS).data, TS, TS, 4).map(b => [b.r, b.g, b.b]).filter(c => c[0] + c[1] + c[2] > 60);
    return out.length ? out : [[112, 104, 96], [88, 82, 78]];
  }
  chips(cell, at, [ox, oz], count, force) {
    this.debris ||= this.makeDebris(this.combat.root);
    const colours = this.palette(...cell), p = new THREE.Vector3(), v = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const side = (Math.random() - 0.5) * 1.3 * force, k = colours[Math.floor(Math.random() * colours.length)];
      p.set(at.x + ox * 0.12 + oz * side, at.y + (Math.random() - 0.5) * 2 * force, at.z + oz * 0.12 + ox * side);
      v.set(ox * (1 + 3 * Math.random()) * force + (Math.random() - 0.5) * 2, 1 + 3 * Math.random() * force, oz * (1 + 3 * Math.random()) * force + (Math.random() - 0.5) * 2);
      this.debris.throwBlock(p, v, PX * (1.2 + 3.6 * Math.random() * (0.4 + 0.6 * force)), c.setRGB(k[0] / 255, k[1] / 255, k[2] / 255, THREE.SRGBColorSpace));
    }
  }
  unmark(w) { if (w.mark) { w.mark.removeFromParent(); w.mark.geometry.dispose(); w.mark.material.dispose(); w.mark = null; } }
  // where one stands inside a hole now is wall again next time (a save, the setting turned off): the floor before it
  outside(x, y) { return this.cell(x, y)?.near || [x, y]; }
  // as it was a moment ago (`time` then, and the craters there were): the sandbox made whole. A hole with
  // anyone still in it stays
  undo(since, craters) {
    for (const [k, w] of this.worn) if (w.since >= since) { this.unmark(w); this.worn.delete(k); }
    const bodies = [G.map.playerChar, ...(this.combat.enemies || []).filter(e => e.alive)];
    const shut = this.holes.filter(h => h.since >= since && !bodies.some(b => this.cell(Math.round(b.fx), Math.round(b.fy)) === h));
    if (shut.length) {
      for (const h of shut) { h.mesh.removeFromParent(); h.mesh.geometry.dispose(); h.mesh.material.dispose(); for (const c of h.cells) this.cells.delete(cellKey(...c)); }
      this.holes = this.holes.filter(h => !shut.includes(h));
      this.changed();
    }
    this.heal(b => b.since >= since);
    if (this.craters === craters) return;
    this.craters = craters;
    if (craters.length) this.layEarth();
    else { setCraters([]); if (this.earth) { this.earth.removeFromParent(); this.earth.geometry.dispose(); this.earth.material.dispose(); this.earth = null; } }
  }
  // the craters and hollows round a place filled in (a healing light - great-spells.js)
  fill(x, z, r) {
    this.heal(b => Math.hypot(b.x - x, b.z - z) <= r);
    const left = this.craters.filter(c => Math.hypot(c.x - x, c.z - z) > r);
    if (left.length < this.craters.length) this.undo(Infinity, left);
  }
  clear({ step = false } = {}) {
    if (step && this.holes.length) {
      const pc = G.map?.playerChar, h = pc && this.cell(Math.round(pc.fx), Math.round(pc.fy));
      if (h) { pc.moveto(...h.near); G.player?.teleportTo?.(...h.near, pc.direction); }
    }
    for (const w of this.worn.values()) this.unmark(w);
    this.heal(() => true); this.stone?.dispose(); this.stone = null;
    for (const h of this.holes) { h.mesh.removeFromParent(); h.mesh.geometry.dispose(); h.mesh.material.dispose(); }
    const had = this.holes.length;
    if (this.craters.length) { this.craters = []; setCraters([]); }
    if (this.earth) { this.earth.removeFromParent(); this.earth.geometry.dispose(); this.earth.material.dispose(); this.earth = null; }
    this.tones.clear(); this.faces.clear();
    this.worn.clear(); this.holes = []; this.cells.clear();
    if (had) this.changed();
    this.group?.removeFromParent(); this.group = null;
    this.debris?.dispose(); this.debris = null;
  }
  update(dt, paused) {
    if (!this.on) { if ((this.holes.length || this.craters.length || this.worn.size || this.bites.length || this.debris) && !G.terrain?.set) this.clear({ step: true }); return; }
    if (paused) return;
    this.time += dt;
    this.debris?.update(Math.min(dt, 0.05), (x, z) => G.floorAt(x / T - 0.5, z / T - 0.5), (x, z) => (G.solidTopAt(Math.round(x / T - 0.5), Math.round(z / T - 0.5))) * T);
  }
}
