// Live fragments only. A track never owns its object, so disposal, transfers
// and the debris pool replacing an old chip also release its history.
import { Quaternion } from 'three';

const HZ = 16, LIMIT = 128, STRIDE = 16, turn = new Quaternion();

class Track {
  constructor(born) {
    this.born = born;
    this.data = new Float32Array(8 * STRIDE);
    this.head = 0;
    this.count = 0;
    this.rest = false;
  }
  save(o, time, chip, force) {
    const rest = !!(o.rest || o.asleep);
    if (this.played) {
      // The last upper sample belonged to the discarded future. Branch from
      // the actual pose at release, without replaying that later sample.
      this.played = false;
      this.count--; this.rest = false;
      if (this.count) this.head = (this.head + this.data.length - STRIDE) % this.data.length;
    }
    if (this.count && this.rest && rest) return;
    let a = this.data;
    if (this.count && !force && time - a[this.head] < 1 / HZ && rest === this.rest) return;
    this.rest = rest;
    if (this.count && time > a[this.head] + 0.0001) {
      if (this.count * STRIDE === a.length && this.count < LIMIT) {
        this.data = new Float32Array(a.length * 2);
        this.data.set(a); a = this.data;
      }
      this.head = (this.head + STRIDE) % a.length;
      this.count = Math.min(LIMIT, this.count + 1);
    } else if (!this.count) this.count = 1;
    const i = this.head, p = chip ? o : o.p;
    a[i] = time; a[i + 1] = p.x; a[i + 2] = p.y; a[i + 3] = p.z;
    o.q.toArray(a, i + 4);
    if (chip) { a[i + 8] = o.vx; a[i + 9] = o.vy; a[i + 10] = o.vz; }
    else o.v.toArray(a, i + 8);
    o.w.toArray(a, i + 11); a[i + 14] = o.age ?? o.t ?? 0; a[i + 15] = +rest;
  }
  play(o, time, chip) {
    const a = this.data;
    if (this.rest && time >= a[this.head]) return false;
    this.played = true;
    // Time only moves backwards during a hold. Discard future samples as we pass them.
    while (this.count > 1) {
      const prev = (this.head + a.length - STRIDE) % a.length;
      if (a[prev] < time) break;
      this.head = prev; this.count--;
    }
    const j = this.head, i = this.count > 1 ? (j + a.length - STRIDE) % a.length : j;
    const f = i === j || time >= a[j] ? 1 : Math.max(0, (time - a[i]) / (a[j] - a[i]));
    const mix = k => a[i + k] + (a[j + k] - a[i + k]) * f;
    o.q.fromArray(a, i + 4).slerp(turn.fromArray(a, j + 4), f);
    o.w.set(mix(11), mix(12), mix(13)); if (o.off) o.t = mix(14); else o.age = mix(14);
    const rest = !!a[(f === 1 ? j : i) + 15];
    if (chip) {
      o.x = mix(1); o.y = mix(2); o.z = mix(3);
      o.vx = mix(8); o.vy = mix(9); o.vz = mix(10); o.rest = rest;
    } else {
      o.p.set(mix(1), mix(2), mix(3)); o.v.set(mix(8), mix(9), mix(10));
      if (o.home) o.asleep = rest; else o.rest = rest;
      if (o.body) o.body.rewound = true;
    }
    return true;
  }
}

export class RewindMotion {
  tracks = new WeakMap();
  capture(owner, force = false) {
    if (!owner) return;
    const time = owner.time;
    for (const o of owner.slabs?.all || owner.chunks?.all || []) this.record(o, time, false, force);
    for (const o of owner.adrift || []) this.record(o, time, false, force);
    for (const o of owner.debris?.blocks || []) if (o.size) this.record(o, time, true, force);
  }
  record(o, time, chip, force) {
    let track = this.tracks.get(o);
    if (!track) {
      track = new Track(o.releasedAt ?? time - (o.age || 0));
      this.tracks.set(o, track);
    }
    track.save(o, time, chip, force);
  }
  play(owner, time) {
    if (!owner) return;
    const { slabs, chunks, debris } = owner, pieces = slabs?.all || chunks?.all;
    for (let i = (pieces?.length || 0) - 1; i >= 0; i--) {
      const o = pieces[i], track = this.tracks.get(o);
      if (!track) continue;
      if (time <= track.born) {
        if (slabs) slabs.drop(o); else chunks.remove(o);
        continue;
      }
      if (!track.play(o, time, false)) continue;
      if (slabs && o.mesh) owner.view.place(o);
    }
    for (const o of owner.adrift || []) {
      const track = this.tracks.get(o);
      if (!track) continue;
      if (time <= track.born) owner.sink(o);
      else { track.play(o, time, false); owner.placeAirborne(o); }
    }
    if (!debris?.blocks?.length) return;
    for (const o of debris.blocks) {
      if (!o.size) continue;
      const track = this.tracks.get(o);
      if (!track) continue;
      if (time <= track.born) { o.size = 0; o.rest = true; }
      else if (!track.play(o, time, true)) continue;
      debris.repose(o);
    }
    debris.update(0);
  }
}
