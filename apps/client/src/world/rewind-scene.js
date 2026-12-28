// The held Time spell only owns motion. Combat, map events and rewards
// remain authoritative. Never retain a defeated enemy or a discarded log.
import { G } from '../core/globals.js';
import { fieldBodies } from '../combat/field-enemies.js';
import { WaterHistory } from './water-history.js';

const LOG = ['x', 'y', 'z', 'a', 'w', 'fall', 'cut'];
const FOE = ['fx', 'fy', 'lift'];
const SHOT = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'speed', 'life', 'flight'];
const LIMIT = 128;

function eachFoe(combat, visit) {
  const eligible = e => e?.alive && !e.hidden && !e.offStage && !e.swept &&
    !e.puppet && !e.boss && !e.stationary && !combat.great?.heavy?.(e);
  for (const e of combat.enemies || []) if (eligible(e)) visit(e);
  for (const s of combat.symbols?.values() || []) for (const e of fieldBodies(s)) if (!e.battle && eligible(e)) visit(e);
}

export class RewindScene {
  time = 0;
  tracks = new WeakMap();
  water = new WaterHistory();
  shots = new WeakMap();

  launch(p) {
    if (p.owner === 'peer' || p.ghost) return;
    this.shots.set(p, { born: this.time });
    this.saveShot(p);
  }
  saveShot(p) {
    const shot = this.shots.get(p);
    if (!shot || p.life <= 0) return;
    const { position, quaternion } = p.mesh;
    shot.x = position.x; shot.y = position.y; shot.z = position.z;
    shot.vx = p.vel.x; shot.vy = p.vel.y; shot.vz = p.vel.z;
    shot.life = p.life; shot.speed = p.speed;
    shot.flight = p.landAt ? p.landAt - G.time : 0;
    const row = this.save(shot, SHOT);
    (row.rotation ||= quaternion.clone()).copy(quaternion);
    row.committed = p.committed;
  }
  playShots(combat, at) {
    const shots = combat.projectiles;
    for (let i = (shots?.length || 0) - 1; i >= 0; i--) {
      const p = shots[i], shot = this.shots.get(p);
      if (!shot || p.life <= 0) continue;
      if (at < shot.born) {
        // No landing, missed-shot, damage, item or explosion callbacks.
        shots.splice(i, 1);
        combat.disposeProjectile(p);
        continue;
      }
      this.pose(shot, SHOT, at, p);
      p.mesh.position.set(shot.x, shot.y, shot.z);
      p.vel.set(shot.vx, shot.vy, shot.vz);
      p.life = shot.life; p.speed = shot.speed;
      if (p.landAt) p.landAt = G.time + shot.flight;
    }
    for (const mark of combat.areaMarks || []) if (this.shots.has(mark.p)) mark.until = G.time + mark.p.life;
  }

  save(o, keys) {
    let rows = this.tracks.get(o);
    if (!rows) this.tracks.set(o, rows = []);
    // A partial rewind followed by a new cast branches at this pose.
    while (rows.length && rows.at(-1).time > this.time) rows.pop();
    const row = rows.at(-1)?.time === this.time ? rows.at(-1) :
      (rows.length === LIMIT ? rows.shift() : {});
    row.time = this.time;
    row.down = o.down;
    row.battle = o.battle;
    for (const k of keys) row[k] = o[k] ?? 0;
    if (rows.at(-1) !== row) rows.push(row);
    return row;
  }
  capture(combat, force) {
    eachFoe(combat, e => this.save(e, FOE));
    for (const log of combat.breakables?.logs || []) this.save(log, LOG);
    for (const p of combat.projectiles || []) this.saveShot(p);
    this.water.capture(G.scenery?.water, this.time, force);
  }

  pose(o, keys, at, projectile = null) {
    const rows = this.tracks.get(o);
    if (!rows?.length) return false;
    // Playback only moves backwards. Retain one later sample to interpolate.
    while (rows.length > 2 && rows.at(-2).time > at) rows.pop();
    const b = rows.at(-1), a = rows.at(-2) || b;
    if (b.battle !== o.battle) return false;
    const f = b === a || a.battle !== b.battle ? 1 : Math.max(0, Math.min(1, (at - a.time) / (b.time - a.time)));
    for (const k of keys) {
      let end = b[k];
      if (k === 'fx' && G.map?.loopX) end = G.map.nearX(end, a[k]);
      if (k === 'fy' && G.map?.loopY) end = G.map.nearY(end, a[k]);
      o[k] = a[k] + (end - a[k]) * f;
    }
    if (projectile) {
      projectile.mesh.quaternion.copy(a.rotation).slerp(b.rotation, f);
      projectile.committed = (f < 1 ? a : b).committed;
    }
    if (keys === LOG) o.down = f < 1 ? a.down : b.down;
    return true;
  }
  play(combat, back) {
    const at = this.time - back;
    eachFoe(combat, e => {
      if (!this.pose(e, FOE, at)) return;
      if (e.knock) e.knock.x = e.knock.y = 0;
      e.lastFx = e.lastFy = undefined;
      if (!e.battle) combat.fieldStep?.(e);
    });
    this.playShots(combat, at);
    const props = combat.breakables;
    for (const log of props?.logs || []) if (this.pose(log, LOG, at)) props.pose(log);
    this.water.play(G.scenery?.water, at, back);
    G.scenery?.spray?.rewind?.(back);
  }
  resume(back) {
    this.time = Math.max(0, this.time - back);
    this.water.resume(G.scenery?.water, this.time);
    G.scenery?.spray?.resume?.();
  }
}
