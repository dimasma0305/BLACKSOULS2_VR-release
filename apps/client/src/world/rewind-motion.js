// Live fragments only. A track never owns its object, so disposal, transfers
// and the debris pool replacing an old chip also release its history.
import { Quaternion } from 'three';

import { LIMITS } from '../game/destruction-library.js';
const LIMIT = 128, turn = new Quaternion();
function rotation(q, packed, i) {
  const p = i*2;
  return q.set(packed[p], packed[p+1], packed[p+2], packed[p+3]).normalize();
}

const mix = (a,i,j,f) => a[i]+(a[j]-a[i])*f;
class Track {
  constructor(born, chip) {
    this.born = born;
    // Keep every translation, velocity and cuttable slab pose at float32
    // precision. Only the normalized orientation of chips uses signed 16-bit.
    this.stride = chip ? 14 : 16;
    this.data = new Float32Array(8 * this.stride);
    if (chip) this.packed = new Int16Array(this.data.buffer);
    this.head = 0;
    this.count = 0;
    this.rest = false;
  }
  save(o, time, chip, force) {
    const STRIDE = this.stride;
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
    if (this.count && !force && time - a[this.head] < 1 / (chip && o.simple ? LIMITS.chipsHz : LIMITS.historyHz) && rest === this.rest) return;
    this.rest = rest;
    if (this.count && time > a[this.head] + 0.0001) {
      if (this.count * STRIDE === a.length && this.count < LIMIT) {
        this.data = new Float32Array(a.length * 2);
        this.data.set(a); a = this.data;
        if (chip) this.packed = new Int16Array(a.buffer);
      }
      this.head = (this.head + STRIDE) % a.length;
      this.count = Math.min(LIMIT, this.count + 1);
    } else if (!this.count) this.count = 1;
    const i = this.head, p = chip ? o : o.p;
    a[i] = time; a[i + 1] = p.x; a[i + 2] = p.y; a[i + 3] = p.z;
    const v = i + STRIDE - 8;
    if (chip) {
      const p = (i+4)*2, q = o.q, r = this.packed;
      r[p] = Math.round(q.x*32767); r[p+1] = Math.round(q.y*32767);
      r[p+2] = Math.round(q.z*32767); r[p+3] = Math.round(q.w*32767);
      a[v] = o.vx; a[v+1] = o.vy; a[v+2] = o.vz;
    } else { o.q.toArray(a, i+4); o.v.toArray(a, v); }
    o.w.toArray(a, v+3); a[v+6] = o.age ?? o.t ?? 0; a[v+7] = +rest;
  }
  play(o, time, chip) {
    const a = this.data, STRIDE = this.stride;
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
    const v = STRIDE - 8;
    if (chip) rotation(o.q,this.packed,i+4).slerp(rotation(turn,this.packed,j+4),f);
    else o.q.fromArray(a, i + 4).slerp(turn.fromArray(a, j + 4), f);
    o.w.set(mix(a,i+v+3,j+v+3,f), mix(a,i+v+4,j+v+4,f), mix(a,i+v+5,j+v+5,f)); if (o.off) o.t = mix(a,i+v+6,j+v+6,f); else o.age = mix(a,i+v+6,j+v+6,f);
    const rest = !!a[(f === 1 ? j : i) + STRIDE - 1];
    if (chip) {
      o.x = mix(a,i+1,j+1,f); o.y = mix(a,i+2,j+2,f); o.z = mix(a,i+3,j+3,f);
      o.vx = mix(a,i+v,j+v,f); o.vy = mix(a,i+v+1,j+v+1,f); o.vz = mix(a,i+v+2,j+v+2,f); o.rest = rest;
    } else {
      o.p.set(mix(a,i+1,j+1,f), mix(a,i+2,j+2,f), mix(a,i+3,j+3,f)); o.v.set(mix(a,i+8,j+8,f), mix(a,i+9,j+9,f), mix(a,i+10,j+10,f));
      if (o.home) o.asleep = rest; else o.rest = rest;
      if (o.body) o.body.rewound = true;
    }
    return true;
  }
}

export class RewindMotion {
  tracks = new WeakMap();
  capture(owner, force = false, first = 0, stride = 1) {
    if (!owner) return;
    const time = owner.time;
    if (!first || force) {
      for (const o of owner.slabs?.all || owner.chunks?.all || []) this.record(o, time, false, force);
      for (const o of owner.adrift || []) this.record(o, time, false, force);
    }
    const blocks = owner.debris?.blocks;
    if (!blocks?.length) return;
    if (force || blocks.length < 256) {
      if (first && !force) return;
      first = 0; stride = 1;
    }
    for (let i = first; i < blocks.length; i += stride) {
      const o = blocks[i];
      if (o.size) this.record(o, time, true, force);
    }
  }
  record(o, time, chip, force) {
    let track = this.tracks.get(o);
    if (!track) {
      track = new Track(o.releasedAt ?? time - (o.age || 0), chip);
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
    debris?.visual?.seek(owner.time - time);
    if (!debris?.blocks?.length) return;
    if (debris.playHistory) {
      debris.playHistory(this.tracks,time);
      return;
    }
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
