// Things that break (setting: breakables): the map's free-standing things - crates, barrels, pots, chairs, tables, statues
// and trees (world/breakables.js has the rules, world/debris.js the pieces) - take the player's blows and shots, magic and
// explosions of either side, and fire on the ground beside them. A tall one goes over whole, away from the blow, and lies
// there (world/felling.js); a tree that has caught fire burns on by itself and drops fire where it comes down.
// A broken thing opens nothing: its cell stays as the original has it, a stump on it where nobody could walk. What stops
// up a way does not break, nor anything an event stands on or is drawn with - what the story uses is never touched. All of
// it is whole again when the area is left; nothing is saved. Shots go on through as they did past these things before.
// Not in co-op: the others would still see them standing.
import * as THREE from 'three';
import { G, magicOn } from '../core/globals.js';
import { TS } from '../world/tiles.js';
import { hidePart, showPart, materialOf, toughness, plugsWay } from '../world/breakables.js';
import { Debris, blocksOf, stumpPixels, T, PX } from '../world/debris.js';
import { coarse, lean } from '../world/felling.js';
import { groundElement } from './ground-magic.js';
import { voxelGeometryOf } from './weapons.js';
import { paintedBody } from '../entities/solid-bodies.js';

const AGAIN = 0.35;                                   // s: one swing passing through counts once
const BURN_THROUGH = 1.6, BURN_STEP = 0.2;            // s beside a fire until wood gives way; how often looked at
const NEAR = 3;                                       // tiles looked round a blow
const BLOCKS = 48, CHIPS = 4;
const BURN_TALL = 5, MAX_ALIGHT = 10, MAX_PASS = 3;    // s a tree burns; how many at once; from tree to tree so many times
const MAX_LOGS = 14, THICK = 5;                       // felled things lying about; how thick (coarse pixels)

export class Breakables {
  constructor(combat, { debris = parent => new Debris(parent), pixels = null } = {}) {
    this.combat = combat; this.makeDebris = debris; this.pixels = pixels || (prop => this.draw(prop));
    this.mesh = null; this.byCell = new Map(); this.state = new Map(); this.looks = new Map();
    this.debris = null; this.time = 0; this.burnAt = 0; this.logs = []; this.fireId = 0; this.fires = [];
  }
  get on() { return magicOn('breakables') && !G.coop?.active && !!G.map?.grid && !G.terrain?.set; }
  key(prop) { return `${prop.kind}:${prop.feet[0][0]},${prop.feet[0][1]}`; }
  copies(seat) {
    const out = [];
    for (const c of G.view?.loop?.copies || []) c.obj.traverse(o => { if (o.isInstancedMesh && o.userData.seats === seat.userData.seats) out.push(o); });
    return out;
  }
  // the map's things: again whenever its 3D view is built again, what was broken broken still
  sync() {
    const mesh = G.view?.mesh || null;
    if (mesh === this.mesh) return;
    this.mesh = mesh; this.byCell.clear(); this.looks.clear();
    const old = this.state;
    this.state = new Map();
    for (const prop of mesh?.props || []) {
      for (const [x, y] of prop.feet) this.byCell.set(`${x},${y}`, prop);
      const st = old.get(this.key(prop));
      if (!st) continue;
      st.prop = prop; this.state.set(this.key(prop), st); old.delete(this.key(prop));
      if (st.broken) this.hide(prop);
    }
    for (const st of old.values()) this.drop(st);
  }
  // what is left of it gone
  drop(st) {
    if (st.stump) this.debris?.removeStump(st.stump);
    if (st.log) { this.debris?.removeStump(st.log.mesh); this.logs = this.logs.filter(l => l !== st.log); }
    st.stump = st.log = null;
  }
  hide(prop) { for (const p of prop.parts) hidePart(p, seat => this.copies(seat)); }
  // what broke since a moment (`time` then) stands again (the sandbox made whole)
  restore(since) {
    for (const [k, st] of this.state) {
      if (st.at < since && !(st.brokeAt >= since)) continue;
      if (st.broken) for (const p of st.prop.parts) showPart(p, seat => this.copies(seat));
      this.drop(st);
      this.state.delete(k);
    }
  }
  // those broken round a place whole again
  regrow(x, z, r) {
    for (const [k, st] of this.state) {
      const c = this.cylinders(st.prop, x / T - 0.5, z / T - 0.5)[0];
      if (!c || Math.hypot(c.x - x, c.z - z) > r) continue;
      if (st.broken) for (const p of st.prop.parts) showPart(p, seat => this.copies(seat));
      this.drop(st);
      this.state.delete(k);
    }
  }
  // all of it whole again (another area, or the setting turned off)
  clear() {
    for (const st of this.state.values()) if (st.broken && this.mesh === G.view?.mesh) for (const p of st.prop.parts) showPart(p, seat => this.copies(seat));
    this.state.clear(); this.logs = []; this.fires = []; this.byCell.clear(); this.looks.clear(); this.mesh = null;
    this.debris?.dispose(); this.debris = null;
  }

  // ---- what it is ---------------------------------------------------------------------------------
  draw(prop) {
    const w = prop.cols.length * TS, h = Math.max(...prop.cols.map(c => c.length)) * TS;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    prop.cols.forEach((col, c) => col.forEach((t, r) => { if (t) this.mesh.drawer.draw(ctx, t, c * TS, h - (r + 1) * TS); }));
    return { px: ctx.getImageData(0, 0, w, h).data, w, h };
  }
  look(prop) {
    let l = this.looks.get(prop);
    if (l) return l;
    const { px, w, h } = this.pixels(prop);
    let top = 0;
    const row = y => { for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 100) return true; return false; };
    while (top < h && !row(top)) top++;
    const { material, drawn } = materialOf(px);
    l = { px, w, h, material, drawn, high: prop.kind === 'low' ? prop.h * T : Math.max(0.3, (h - top) * PX) };
    this.looks.set(prop, l);
    return l;
  }
  // where it stands, near (fx, fy) on a map that goes round: one upright cylinder a foot cell
  cylinders(prop, fx, fy) {
    const l = this.look(prop), y = prop.base * T;
    return prop.feet.map(([x, z]) => ({ x: (G.map.nearX(x, fx) + 0.5) * T, z: (G.map.nearY(z, fy) + 0.5) * T, r: 0.46 * T, y: y - 0.1, h: l.high + 0.1 }));
  }
  walkable(x, y) {
    const m = G.map;
    if (!m.validW(x, y)) return false;
    const wx = m.wrapX(x), wy = m.wrapY(y);
    return m.grid.anyPassable(wx, wy) && !m.blockedCells?.has(wx + wy * m.grid.w);
  }
  // standing where one can walk anyway (some chairs)
  open(prop) { return prop.feet.every(([x, y]) => this.walkable(x, y)); }
  // may it break now: nothing of the story's on it, no way stopped up by it
  allowed(prop) {
    if (!this.look(prop).drawn) return false;
    const own = new Set(prop.cells.map(c => c.join()));
    for (const ev of G.map.eventList || []) {
      if (own.has(`${ev.x},${ev.y}`) || own.has(`${ev.event?.x},${ev.event?.y}`)) return false;
    }
    return this.open(prop) || !plugsWay(prop.feet, (x, y) => this.walkable(x, y));
  }
  // the whole things within n tiles of (fx, fy)
  near(fx, fy, n = NEAR) {
    this.sync();
    const out = new Set(), x0 = Math.round(fx), y0 = Math.round(fy);
    for (let y = y0 - n; y <= y0 + n; y++) for (let x = x0 - n; x <= x0 + n; x++) {
      const prop = this.byCell.get(`${G.map.wrapX(x)},${G.map.wrapY(y)}`);
      if (prop && !this.state.get(this.key(prop))?.broken) out.add(prop);
    }
    return out;
  }
  // a wall between two places (m)
  walled(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dz) / (0.25 * T));
    for (let i = 1; i < n; i++) {
      const x = a.x + dx * i / n, z = a.z + dz * i / n, y = a.y + (b.y - a.y) * i / n;
      if (this.wallAt(x, z) > y + 0.02) return true;
    }
    return false;
  }
  wallAt(x, z) { return (G.solidTopAt?.(Math.round(x / T - 0.5), Math.round(z / T - 0.5)) ?? -Infinity) * T; }
  floorAt(x, z) { return G.floorAt(x / T - 0.5, z / T - 0.5); }

  // ---- what strikes it ----------------------------------------------------------------------------
  // a swing of the player's: hitTest(cylinder), as for the map's people (combat.js swingAtNpcs)
  swing(hitTest, power = 1) {
    if (!this.on) return;
    const head = G.player.headWorld(new THREE.Vector3()), fx = head.x / T - 0.5, fy = head.z / T - 0.5;
    for (const prop of this.near(fx, fy)) {
      const c = this.cylinders(prop, fx, fy).find(hitTest);
      if (!c) continue;
      const mid = new THREE.Vector3(c.x, c.y + Math.min(c.h * 0.6, 1.2), c.z);
      if (this.walled(head, mid)) continue;
      if (this.strike(prop, power, head)) G.input.haptic?.('right', 0.6, 60);
    }
  }
  // a shot in flight: whatever it passes through, once each
  shot(p) {
    if (!this.on || p.ghost || !['player', 'enemy', 'mirror'].includes(p.owner)) return;
    const at = p.mesh.position, fx = at.x / T - 0.5, fy = at.z / T - 0.5;
    for (const prop of this.near(fx, fy, 1)) {
      if (p.brokeThrough?.has(prop)) continue;
      if (!this.cylinders(prop, fx, fy).some(c => Math.hypot(at.x - c.x, at.z - c.z) < c.r && at.y > c.y && at.y < c.y + c.h)) continue;
      (p.brokeThrough ||= new Set()).add(prop);
      if (this.magic(prop, p)) continue;
      this.strike(prop, p.usable || p.skill ? 2 : 1, at.clone().addScaledVector(p.vel || new THREE.Vector3(), -0.1));
    }
  }
  // fire sets what burns alight and leaves it standing till it has burnt through; cold and water put it out
  magic(prop, p) {
    const el = this.combat.groundMagic?.on && groundElement(p.usable || p.skill);
    if (!el) return false;
    const st = this.state.get(this.key(prop));
    if (el !== 'fire') { if (st?.alight && el !== 'thunder') { st.alight = null; st.heat = 0; } return false; }
    return !!prop.tall && this.kindle(prop, { user: p.owner === 'enemy' ? p.enemy?.b : G.state?.party?.leader(), e: p.owner === 'enemy' ? p.enemy : null, obj: p.usable || p.skill });
  }
  // source: whose fire it is (ground-magic.js)
  kindle(prop, source) {
    const k = this.key(prop), pass = source?.pass || 0;
    let st = this.state.get(k);
    if (st?.broken || st?.alight || pass > MAX_PASS || !['wood', 'plant'].includes(this.look(prop).material) || !this.allowed(prop)) return false;
    let n = 0;
    for (const o of this.state.values()) if (o.alight) n++;
    if (n >= MAX_ALIGHT) return false;
    if (!st) this.state.set(k, st = { prop, wear: 0, at: -99, heat: 0 });
    const at = this.middle(prop);
    Object.assign(st, { alight: source || {}, fire: { id: ++this.fireId, x: at.x, y: at.y, z: at.z, high: this.look(prop).high, wide: prop.w * T * 0.5, t: 0, life: BURN_TALL } });
    G.audio?.playSe(G.seAt('Fire1', 70, 90), this.middle(prop));
    return true;
  }
  middle(prop, fx = G.map.playerChar?.fx ?? prop.x, fy = G.map.playerChar?.fy ?? prop.y) {
    const c = this.cylinders(prop, fx, fy);
    return new THREE.Vector3(c.reduce((s, o) => s + o.x, 0) / c.length, prop.base * T, c.reduce((s, o) => s + o.z, 0) / c.length);
  }
  // a shot that is there at once (the shield gun's): along its line
  ray(from, end, power = 2) {
    if (!this.on) return;
    const n = Math.max(1, Math.ceil(from.distanceTo(end) / 0.3)), at = new THREE.Vector3(), done = new Set();
    for (let i = 0; i <= n; i++) {
      at.lerpVectors(from, end, i / n);
      const fx = at.x / T - 0.5, fy = at.z / T - 0.5;
      for (const prop of this.near(fx, fy, 1)) {
        if (done.has(prop) || !this.cylinders(prop, fx, fy).some(c => Math.hypot(at.x - c.x, at.z - c.z) < c.r && at.y > c.y && at.y < c.y + c.h)) continue;
        done.add(prop); this.strike(prop, power, from);
      }
    }
  }
  // magic or an explosion over a spot of the floor, r metres round it
  blast(at, r, power = 3) {
    if (!this.on || !(r > 0)) return;
    if (power >= 2) this.crush(at, r);
    const fx = at.x / T - 0.5, fy = at.z / T - 0.5, y = this.floorAt(at.x, at.z) + 1;
    for (const prop of this.near(fx, fy, Math.min(8, Math.ceil(r / T) + 1))) {
      const c = this.cylinders(prop, fx, fy).find(o => Math.hypot(at.x - o.x, at.z - o.z) < r + o.r * 0.5);
      if (c && !this.walled({ x: at.x, y, z: at.z }, { x: c.x, y: c.y + 0.6, z: c.z })) this.strike(prop, power, new THREE.Vector3(at.x, y, at.z));
    }
  }
  strike(prop, power, from) {
    const k = this.key(prop), l = this.look(prop);
    let st = this.state.get(k);
    if (st?.broken || st && this.time - st.at < AGAIN) return false;
    if (!this.allowed(prop)) return false;
    if (!st) this.state.set(k, st = { prop, wear: 0, at: 0, heat: 0 });
    st.at = this.time; st.wear += power;
    const mid = this.middle(prop, from.x / T - 0.5, from.z / T - 0.5);
    if (st.wear < toughness(l.material, prop.cols.length * Math.max(...prop.cols.map(o => o.length)), prop.tall)) {
      this.pieces(prop, mid, from, CHIPS, 0.6);
      this.sound(l.material, mid, false);
    } else this.smash(st, mid, from, !!st.alight);
    return true;
  }

  // ---- it breaks ----------------------------------------------------------------------------------
  smash(st, mid, from, burnt = false) {
    const { prop } = st, l = this.look(prop), source = st.alight;
    st.alight = null;
    st.broken = true; st.burnt = burnt; st.brokeAt = this.time;
    this.hide(prop);
    if (prop.tall && l.material !== 'other') this.fell(st, mid, from, burnt, source);
    this.pieces(prop, mid, from, st.log ? 14 : BLOCKS, burnt ? 0.45 : 1, burnt);
    if (!this.open(prop)) st.stump = this.stump(prop, mid, burnt);        // (where one could walk before, nothing stands in the way)
    this.sound(l.material, mid, true);
    this.combat.spawnGlow?.(mid.clone().setY(mid.y + 0.4), { color: burnt ? 0x302824 : 0xa89c88, size: 0.8 * Math.max(1, prop.w), life: 0.5, grow: 2, normal: true, grav: 0, opacity: 0.4 });
  }
  // it goes over, away from the blow: its own drawing, thick, turned as it was seen
  fell(st, mid, from, burnt, source) {
    const { prop } = st, l = this.look(prop), { px, w, h } = coarse(l.px, l.w, l.h);
    if (burnt) for (let i = 0; i < px.length; i += 4) { px[i] *= 0.3; px[i + 1] *= 0.26; px[i + 2] *= 0.25; }
    const full = G.settings.solidArt !== false, g = full ? paintedBody({ px, w, h }, 24) : voxelGeometryOf(px, w, h, THICK);
    if (!g) return;
    if (!full) g.translate(0, h / 2, 0);
    g.scale(PX * 2, PX * 2, PX * 2);
    const way = new THREE.Vector3(mid.x - from.x, 0, mid.z - from.z);
    if (way.lengthSq() < 1e-3) { const a = Math.random() * 6.283; way.set(Math.cos(a), 0, Math.sin(a)); }
    way.normalize();
    const eye = prop.turns ? G.player.headWorld(new THREE.Vector3()) : null, face = eye ? Math.atan2(eye.x - mid.x, eye.z - mid.z) : 0;
    const mesh = this.pieceView.addStump(g, mid);
    mesh.name = 'log'; mesh.castShadow = true;
    st.log = { st, mesh, x: mid.x, y: mid.y, z: mid.z, dx: way.x, dz: way.z, long: l.high, thick: THICK * PX, a: 0.02, w: burnt ? 0.1 : 0.45, down: false, at: this.time, burnt, source, l,
      turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), face), axis: new THREE.Vector3(way.z, 0, -way.x) };
    this.logs.push(st.log);
    this.pose(st.log);
    if (this.logs.length > MAX_LOGS) this.crumble(this.logs[0]);
  }
  pose(log) {
    log.mesh.quaternion.setFromAxisAngle(log.axis, log.a).multiply(log.turn);
    // (flat, it lies on its side, not half in the ground)
    log.mesh.position.set(log.x, log.y + log.thick * 0.5 * Math.sin(log.a), log.z);
  }
  // a point of it, s m from its foot
  along(log, s) { return new THREE.Vector3(log.x + log.dx * Math.sin(log.a) * s, log.y + Math.cos(log.a) * s, log.z + log.dz * Math.sin(log.a) * s); }
  // down: leaves and splinters off it, dust, and what stands where it comes down has a blow of it
  landed(log) {
    const { l, st } = log, crown = this.along(log, log.long * 0.7), wide = Math.max(0.6, st.prop.w * T * 0.45);
    this.scatter(log, log.burnt ? 24 : 34, 1);
    for (let i = 1; i <= 4; i++) {
      const p = this.along(log, log.long * i / 4);
      this.combat.spawnGlow?.(p.clone().setY(p.y + 0.2), { color: 0x9a8f7c, size: wide, life: 0.9, grow: 2.2, normal: true, grav: -0.3, opacity: 0.32, vel: new THREE.Vector3((Math.random() - 0.5) * 2, 0.5, (Math.random() - 0.5) * 2) });
    }
    G.scenery?.gust(crown, 3.5);
    this.sound(l.material, crown, true);
    G.audio?.playSe(G.seAt('Earth3', 70, 85), crown);
    const head = G.player.headWorld(new THREE.Vector3());
    if (Math.hypot(head.x - crown.x, head.z - crown.z) < 7) G.screen?.hitShake?.(new THREE.Vector3(head.x - crown.x, 0, head.z - crown.z), 0.45, 0.3);
    this.blast({ x: crown.x, y: crown.y, z: crown.z }, wide, 1);
    if (log.source && this.combat.groundMagic?.on) {
      const pass = (log.source.pass || 0) + 1;
      for (const s of [0.35, 0.8]) { const p = this.along(log, log.long * s); this.combat.groundMagic.strike(log.source.obj, p, 0.8, { ...log.source, pass }); }
    }
    // (stone does not lie there whole)
    if (l.material === 'stone') this.crumble(log);
  }
  // pieces of its drawing thrown off where it is now
  scatter(log, most, force) {
    const { l } = log, blocks = blocksOf(l.px, l.w, l.h, 4), v = new THREE.Vector3(), c = new THREE.Color(), dark = log.burnt ? 0.3 : 1, side = new THREE.Vector3(1, 0, 0).applyQuaternion(log.turn);
    for (let i = 0; i < Math.min(most, blocks.length); i++) {
      const b = blocks[Math.floor(Math.random() * blocks.length)], p = this.along(log, (l.h - b.v) * PX).addScaledVector(side, (b.u - l.w / 2) * PX);
      p.y += 0.15 + 0.2 * Math.random();
      v.set((Math.random() - 0.5) * 4 * force, (1 + 2.4 * Math.random()) * force, (Math.random() - 0.5) * 4 * force);
      this.pieceView.throwBlock(p, v, 4 * PX * (0.5 + 0.6 * Math.random()), c.setRGB(b.r / 255 * dark, b.g / 255 * dark, b.b / 255 * dark, THREE.SRGBColorSpace));
    }
  }
  // it falls to pieces
  crumble(log) {
    if (log.gone) return;
    log.gone = true;
    this.scatter(log, 60, 0.9);
    this.debris?.removeStump(log.mesh);
    log.st.log = null;
    this.logs = this.logs.filter(l => l !== log);
  }
  crush(at, r) {
    for (const log of [...this.logs]) {
      if (this.time - log.at < 0.8) continue;
      const near = [0.15, 0.5, 0.85].some(k => { const p = this.along(log, log.long * k); return Math.hypot(p.x - at.x, p.z - at.z) < r + 0.5; });
      if (near) this.crumble(log);
    }
  }
  get pieceView() { return this.debris ||= this.makeDebris(this.combat.root); }
  pieces(prop, mid, from, most, force, burnt = false) {
    const l = this.look(prop), low = prop.kind === 'low', n = l.drawn > 2500 ? 5 : l.drawn > 700 ? 4 : 3;
    let blocks = blocksOf(l.px, l.w, l.h, n);
    for (let i = blocks.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [blocks[i], blocks[j]] = [blocks[j], blocks[i]]; }
    blocks = blocks.slice(0, most);
    const away = new THREE.Vector3(mid.x - from.x, 0, mid.z - from.z);
    if (away.lengthSq() < 1e-4) away.set(0, 0, 1);
    away.normalize();
    // (one that turns to the viewer is broken as it is seen; the others face south)
    const eye = prop.turns ? G.player.headWorld(new THREE.Vector3()) : null;
    const side = eye ? new THREE.Vector3(mid.z - eye.z, 0, eye.x - mid.x).normalize().negate() : new THREE.Vector3(1, 0, 0);
    const at = new THREE.Vector3(), vel = new THREE.Vector3(), color = new THREE.Color(), dark = burnt ? 0.3 : 1;
    for (const b of blocks) {
      const u = (b.u - l.w / 2) * PX;
      if (low) at.set(mid.x + u, mid.y + l.high, mid.z + (b.v - l.h / 2) * PX);
      else at.copy(mid).addScaledVector(side, u).add(vel.set((Math.random() - 0.5) * 0.4, (l.h - b.v) * PX, (Math.random() - 0.5) * 0.4));
      const push = (0.6 + 1.8 * Math.random()) * force;
      vel.copy(away).multiplyScalar(push).add(new THREE.Vector3((Math.random() - 0.5) * 2.2 * force, (1 + 2.4 * Math.random()) * force, (Math.random() - 0.5) * 2.2 * force));
      color.setRGB(b.r / 255 * dark, b.g / 255 * dark, b.b / 255 * dark, THREE.SRGBColorSpace);
      this.pieceView.throwBlock(at, vel, n * PX * (0.6 + 0.4 * Math.random()), color);
    }
  }
  stump(prop, mid, burnt) {
    const l = this.look(prop), low = prop.kind === 'low', seed = prop.feet[0][0] * 7 + prop.feet[0][1];
    const px = stumpPixels(l.px, l.w, l.h, { lying: low, seed, dark: burnt });
    const g = voxelGeometryOf(px, l.w, l.h, low ? 2 : 10);
    if (!g) return null;
    if (low) g.rotateX(-Math.PI / 2).translate(0, 1.2, 0).scale(1, 1, prop.d * TS / l.h);
    else g.translate(0, l.h / 2, 0);
    g.scale(PX, PX, PX);
    return this.pieceView.addStump(g, mid);
  }
  sound(material, at, broken) {
    const se = broken ? { wood: ['Crash', 75, 95], stone: ['Earth3', 70, 120], plant: ['Crash', 55, 125], other: ['Break', 75, 100] }[material]
      : { wood: ['Knock', 70, 90], stone: ['Hammer', 55, 120], plant: ['Knock', 50, 120], other: ['Knock', 60, 130] }[material];
    G.audio?.playSe(G.seAt(...se), at);
  }

  // fire on the ground (ground-magic.js) beside what burns
  burn() {
    const field = this.combat.groundMagic?.field;
    this.flames(field);
    if (!field?.fires()) { for (const st of this.state.values()) st.heat = 0; return; }
    const heated = new Set();
    for (const c of field.cells.values()) if (c.kind === 'fire') {
      for (const [dx, dy] of [[0, 0], [0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const prop = this.byCell.get(`${G.map.wrapX(c.x + dx)},${G.map.wrapY(c.y + dy)}`);
        if (prop?.tall && !heated.has(prop) && Math.abs(prop.base - (c.h ?? prop.base)) <= 0.6 && this.kindle(prop, c.source)) heated.add(prop);
        if (!prop || prop.tall || heated.has(prop) || Math.abs(prop.base - (c.h ?? prop.base)) > 0.6 || !['wood', 'plant'].includes(this.look(prop).material)) continue;
        heated.add(prop);
        const k = this.key(prop);
        let st = this.state.get(k);
        if (st?.broken || !this.allowed(prop)) continue;
        if (!st) this.state.set(k, st = { prop, wear: 0, at: -99, heat: 0 });
        st.heat += BURN_STEP;
        if (st.heat < BURN_THROUGH) continue;
        const mid = this.middle(prop);
        this.smash(st, mid, mid.clone(), true);
      }
    }
    for (const st of this.state.values()) if (!heated.has(st.prop)) st.heat = 0;
  }
  // the trees that have caught: flames up them, till they give way
  flames(field) {
    this.fires = [...this.state.values()].filter(st => st.alight).map(st => st.fire);
    for (const st of [...this.state.values()]) {
      if (!st.alight) continue;
      const { prop } = st, mid = this.middle(prop), l = this.look(prop);
      if (!field || prop.feet.some(([x, y]) => ['ice', 'wet'].includes(field.kindAt?.(x, y))) || field.env?.raining?.() && st.fire.t > 1.5) { st.alight = null; continue; }
      st.fire.t += BURN_STEP;
      const up = Math.min(1, st.fire.t / 1.6), n = 2;
      for (let i = 0; i < n; i++) {
        const y = l.high * (0.12 + 0.85 * up * Math.random()), off = prop.w * T * 0.36 * (y > l.high * 0.4 ? 1 : 0.35);
        this.combat.spawnGlow?.(new THREE.Vector3(mid.x + (Math.random() - 0.5) * 2 * off, mid.y + y, mid.z + (Math.random() - 0.5) * 0.7),
          { color: [0xff7a1c, 0xffa83a, 0xff5210][i % 3], size: 0.75 + 0.7 * Math.random(), life: 0.55, grow: 0.5, grav: -2.4, vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, 1.5, 0) });
      }
      if (Math.random() < 0.5) this.combat.spawnGlow?.(new THREE.Vector3(mid.x, mid.y + l.high, mid.z), { color: 0x2c2622, size: 1.3, life: 1.6, grow: 2, normal: true, grav: -1.2, opacity: 0.4, vel: new THREE.Vector3((Math.random() - 0.5) * 0.8, 1.2, 0) });
      if (st.fire.t < BURN_TALL) continue;
      const a = Math.random() * 6.283;
      this.smash(st, mid, new THREE.Vector3(mid.x + Math.cos(a), mid.y, mid.z + Math.sin(a)), true);
    }
  }
  update(dt, paused) {
    if (!this.on) { if (this.state.size || this.debris) { if (G.terrain?.set && magicOn('breakables')) { if (this.debris) this.debris.root.visible = false; } else this.clear(); } return; }
    this.sync();
    if (this.debris) this.debris.root.visible = true;
    if (paused) return;
    this.time += dt;
    if ((this.burnAt += dt) >= BURN_STEP) { this.burnAt = 0; this.burn(); }
    for (const log of [...this.logs]) {
      if (log.down) continue;
      const rest = lean(log, dt, (x, z) => Math.max(this.floorAt(x, z), this.wallAt(x, z)));
      this.pose(log);
      if (rest) this.landed(log);
    }
    if (!this.debris) return;
    this.debris.update(Math.min(dt, 0.05), (x, z) => this.floorAt(x, z), (x, z) => this.wallAt(x, z));
    if (G.map.loopX || G.map.loopY) for (const st of this.state.values()) if (st.stump) {
      st.stump.position.x = (G.map.nearX(st.prop.x, G.map.playerChar.fx) + 0.5) * T;
      st.stump.position.z = (G.map.nearY(st.prop.y, G.map.playerChar.fy) + 0.5) * T;
    }
  }
}
