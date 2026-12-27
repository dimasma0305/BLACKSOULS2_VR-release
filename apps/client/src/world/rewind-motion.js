import { historyPage, kernel, destructionStats } from './destruction-cpu.js';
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
  constructor(born, chip, page, slot) {
    this.born = born;
    // Keep every translation, velocity and cuttable slab pose at float32
    // precision. Only the normalized orientation of chips uses signed 16-bit.
    this.stride = chip ? 14 : 16;
    this.page = page;
    this.data = page ? new Float32Array(page.buffer,page.ptr+128+slot*page.size,LIMIT*this.stride) :
      new Float32Array(8 * this.stride);
    if (chip) this.packed = new Int16Array(this.data.buffer,this.data.byteOffset,this.data.length*2);
    this.head = 0;
    this.count = 0;
    this.rest = false;
    this.fixedPose = -1;
  }
  save(o, time, chip, force) {
    const STRIDE = this.stride;
    const rest = !!(o.rest || o.asleep);
    if (this.played) {
      // The last upper sample belonged to the discarded future. Branch from
      // the actual pose at release, without replaying that later sample.
      this.played = false; this.fixedPose = -1;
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
    if (this.page) {
      const q=o.q, w=o.w, v=o.v;
      this.page.api.save(a.byteOffset+4*i,chip,time,p.x,p.y,p.z,q.x,q.y,q.z,q.w,
        chip?o.vx:v.x,chip?o.vy:v.y,chip?o.vz:v.z,w.x,w.y,w.z,o.age??o.t??0,rest);
      destructionStats.saved++;
      return;
    }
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
    // The birth test remains in the owning pool. A single clamped chip
    // cannot enter another interpolation interval until a new capture.
    if (chip && this.count===1 && this.fixedPose===this.head) return false;
    this.played = true;
    // Time only moves backwards during a hold. Discard future samples as we pass them.
    let i,j,f;
    const pose=this.page?.result;
    if (pose) {
      const cursor=this.page.api.sample(a.byteOffset,STRIDE,this.head,this.count,time,this.page.ptr);
      this.count=cursor>>>12;
      j=this.head=cursor&4095;
      i=pose[12]; f=pose[0];
      destructionStats.played++;
    } else {
      while (this.count > 1) {
        const prev = (this.head + a.length - STRIDE) % a.length;
        if (a[prev] < time) break;
        this.head = prev; this.count--;
      }
      j=this.head;
      i=this.count>1 ? (j+a.length-STRIDE)%a.length : j;
      f=i===j || time>=a[j] ? 1 : Math.max(0,(time-a[i])/(a[j]-a[i]));
    }
    if (chip) {
      // An old chip can spend many frames clamped to the earliest
      // retained pose. Interpolated poses always need to be written.
      if (f === 1 && this.fixedPose === j) return false;
      this.fixedPose = f === 1 ? j : -1;
    }
    const v = STRIDE - 8;
    if (chip && f === 1) rotation(o.q,this.packed,j+4);
    else if (chip && f === 0) rotation(o.q,this.packed,i+4);
    else if (chip) rotation(o.q,this.packed,i+4).slerp(rotation(turn,this.packed,j+4),f);
    else o.q.fromArray(a, i + 4).slerp(turn.fromArray(a, j + 4), f);
    if (pose) o.w.set(pose[7],pose[8],pose[9]);
    else o.w.set(mix(a,i+v+3,j+v+3,f),mix(a,i+v+4,j+v+4,f),mix(a,i+v+5,j+v+5,f));
    const age=pose?pose[10]:mix(a,i+v+6,j+v+6,f);
    if (o.off) o.t=age; else o.age=age;
    const rest=pose ? !!pose[11] : !!a[(f===1?j:i)+STRIDE-1];
    const x=pose?pose[1]:mix(a,i+1,j+1,f), y=pose?pose[2]:mix(a,i+2,j+2,f), z=pose?pose[3]:mix(a,i+3,j+3,f);
    const vx=pose?pose[4]:mix(a,i+v,j+v,f), vy=pose?pose[5]:mix(a,i+v+1,j+v+1,f), vz=pose?pose[6]:mix(a,i+v+2,j+v+2,f);
    if (chip) {
      o.x=x; o.y=y; o.z=z;
      o.vx=vx; o.vy=vy; o.vz=vz; o.rest=rest;
    } else {
      o.p.set(x,y,z); o.v.set(vx,vy,vz);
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
    if (force && owner.debris.playback) owner.debris.playback = null;
    if (force || blocks.length < 256) {
      if (first && !force) return;
      first = 0; stride = 1;
    }
    for (let i = first; i < blocks.length; i += stride) {
      const o = blocks[i];
      if (o.size) this.record(o, time, true, force, blocks, i);
    }
  }
  record(o, time, chip, force, pool, index) {
    let track = this.tracks.get(o);
    if (!track) {
      let page,slot;
      if (kernel && chip && pool) {
        const pages=this.pools ||= new WeakMap();
        let bank=pages.get(pool);
        if (!bank) pages.set(pool,bank=[]);
        page=bank[index>>6] ??= historyPage(true);
        slot=index&63;
      } else if (kernel && !chip) {
        // Body lifetimes are independent. A fresh page never aliases an
        // older slab still reachable through the rewind history.
        if (!this.bodyPage || this.next===64) {this.bodyPage=historyPage(false);this.next=0;}
        page=this.bodyPage; slot=this.next++;
      }
      track = new Track(o.releasedAt ?? time - (o.age || 0),chip,page,slot);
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
