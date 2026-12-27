import { physicsPage, sweptPatches, destructionStats } from './destruction-cpu.js';
import { Vector3 } from 'three';
import { Solids as Local, physicsReady } from './rigid-world.js';
import { STRIDE } from './rigid-step.js';
import { POND, WEIGHT } from './medium.js';
import { G } from '../core/globals.js';
export { hullOf, loadPhysics, physicsReady } from './rigid-world.js';

// One authoritative stepping world. No message handler ever mutates the
// visible scene. Consume completed replies only at a forward physics tick.
export class Solids extends Local {
  constructor(options) {
    if (options.threaded && typeof Worker !== 'undefined') return new WorkerSolids(options);
    super(options);
  }
}

export class WorkerSolids extends Local {
  get remote() { return true; }
  constructor(options) {
    super(options);
    this.walkerArgs=[null];
    this.serial=0;
    this.commands=[];
    this.thread=null;
    this.start();
  }
  warm() { if (!this.thread) this.start(); }
  start() {
    try {
      const worker=new Worker(new URL('./rigid-worker.js',import.meta.url),{type:'module'});
      const t=this.thread={worker,stats:{sent:0,completed:0,late:0},started:performance.now()};
      worker.onerror=worker.onmessageerror=()=>{ t.failed=true; };
      worker.onmessage=({data})=>{
        if (data.ready) t.ready=true;
        else if (data.error) { t.failed=true; console.warn('Rapier worker',data.error); }
        else {
          if (data.shared) data.state=t.page.state;
          t.reply=data;
        }
      };
    } catch { this.thread={failed:true}; }
  }
  // A scratch collider answers synchronous convex-volume queries for Cleave.
  // The scratch world owns no moving bodies and is never stepped.
  bulk(hull) {
    if (!this.world) this.begin();
    return super.bulk(hull);
  }
  add(o,shapes,how={}) {
    if (!physicsReady() || !shapes.length) return null;
    if (!this.thread) this.start();
    const b={id:++this.serial,o,shapes,how,rest:how.rest||'rest',reach:how.reach??1,
      slick:!!how.slick,hit:0,spot:new Vector3(),p:o.p.clone(),v:o.v.clone(),w:o.w.clone()};
    this.all.add(b); this.of.set(b.id,b);
    this.commands.push(['add',b.id,shapes,how]);
    return b;
  }
  branch() {
    this.left=0;
    this.commands.push(['branch']);
    for (const b of this.all) { b.hit=0; b.rewound=true; }
  }
  remove(b) {
    if (!this.all.delete(b)) return;
    this.of.delete(b.id); this.commands.push(['remove',b.id]);
  }
  smooth(b) { if (b) b.slick=true; }
  rough(b) { if (b) b.slick=false; }
  spot(b,out=new Vector3()) { return out.copy(b.spot); }
  stand(name,shapes) {
    if (shapes.length) this.walls.set(name,shapes); else this.walls.delete(name);
    this.commands.push(['stand',name,shapes]);
  }
  installPatch(p) {
    // A later dig may recycle the sampling buffer before we post.
    this.commands.push(['patch',p.k,{...p,h:p.hi-p.lo<0.01?null:p.h.slice()}]);
    return [];
  }
  lift(k,p) { this.commands.push(['lift',k]); super.lift(k,p); }
  wake(x,z,r) { this.commands.push(['wake',x,z,r]); }
  walk(at,r,high) { this.walkerArgs=[at,r,high]; }
  receive({state,count,cost}) {
    this.cost=cost;
    for (let n=0;n<count;n++) {
      const i=n*STRIDE,b=this.of.get(state[i]);
      // Dropped and rewound bodies cannot be moved by a future reply.
      if (!b || b.rewound) continue;
      const o=b.o;
      if (state[i+16]<0) {
        this.remove(b);
        if (o.half) {
          o.body=this.add(o,[{box:o.half.map(x=>x*.93)}],b.how);
        } else b.lost=true;
        continue;
      }
      // Add the unsent displacement and impulse from other gameplay since
      // dispatch. A new kick wakes even a body the worker just put to sleep.
      const changed=o[b.rest]!==b.restSent || !o.p.equals(b.p) || !o.v.equals(b.v) || !o.w.equals(b.w);
      o.p.sub(b.p).add(b.p.fromArray(state,i+1)); o.q.fromArray(state,i+4);
      o.v.sub(b.v).add(b.v.fromArray(state,i+8)); o.w.sub(b.w).add(b.w.fromArray(state,i+11));
      o[b.rest]=!changed && !!state[i+14];
      b.hit=state[i+15]; b.lost=!!state[i+16]; b.spot.fromArray(state,i+17);
    }
  }
  update(dt) {
    const t=this.thread;
    if (!t) return;
    for (const b of this.all) b.hit=0;
    if (t.failed || ((!t.ready || t.waiting && !t.reply) && performance.now()-t.started>3000)) {
      this.local();
      return this.update(dt);
    }
    if (t.reply) {
      this.receive(t.reply); t.state=t.reply.state; t.reply=null;
      t.waiting=false; t.stats.completed++;
    }
    this.left=Math.min(.15,this.left+Math.min(.05,dt));
    if (!t.ready || t.waiting) { t.stats.late++; return; }
    const count=this.all.size;
    if (!count && !this.commands.length) return;
    const step=Math.min(.05,this.left);
    this.time+=step;
    this.beginSweep();
    const need=count*STRIDE;
    if (count>=16 && (!t.page || t.page.capacity<count)) t.page=physicsPage(count,STRIDE);
    const page=t.page?.capacity>=count ? t.page : null;
    const a=page?.shared ? page.state : t.state?.length>=need && t.state.buffer instanceof ArrayBuffer ? t.state : new Float64Array(Math.max(128*STRIDE,need*2));
    let i=0;
    for (const b of this.all) {
      const o=b.o;
      a[i]=b.id;
      b.p.copy(o.p).toArray(a,i+1); o.q.toArray(a,i+4);
      b.v.copy(o.v).toArray(a,i+8); b.w.copy(o.w).toArray(a,i+11);
      b.restSent=!!o[b.rest]; a[i+14]=+b.restSent; a[i+15]=+!!b.rewound;
      a[i+16]=POND.at?.(o.p.x,o.p.z)?.level ?? -Infinity; a[i+17]=+b.slick;
      b.rewound=false;
      b.p1=b.p;
      if (page) page.radii[i/STRIDE]=b.reach; else this.feel(b);
      i+=STRIDE;
    }
    if (page) {
      if (!page.shared) page.state.set(a.subarray(0,need));
      if (!sweptPatches(this,page,count,1/60,6)) for (const b of this.all) this.feel(b);
      if (page.shared) destructionStats.sharedPhysics++;
    }
    this.sweeping=false;
    t.started=performance.now();
    try {
      const shared=!!page?.shared;
      const state=shared && page.registered ? null : a;
      t.worker.postMessage({commands:this.commands,state,shared,count,dt:step,walker:this.walkerArgs,
        gravity:WEIGHT.k,busy:!!G.combat?.destruction?.busy},shared?[]:[a.buffer]);
      if (shared) page.registered=true;
      this.commands=[]; this.left-=step; t.waiting=true; t.stats.sent++;
    } catch { t.failed=true; }
  }
  local() {
    // Recreate from displayed poses and current wall definitions on failure.
    const bodies=[...this.all], walls=this.walls, walker=this.walkerArgs;
    this.walls=new Map();
    this.clear();
    Object.setPrototypeOf(this,Local.prototype);
    this.begin();
    for (const [name,shapes] of walls) this.stand(name,shapes);
    for (const b of bodies) {
      const fresh=this.add(b.o,b.shapes,{...b.how,slick:b.slick});
      if (!fresh) continue;
      b.o.body=fresh;
      fresh.rewound=true;
    }
    this.walk(...walker);
  }
  clear() {
    this.thread?.worker?.terminate();
    this.thread=null; this.commands=[]; this.walkerArgs=[null];
    this.time=0; this.cost=0;
    super.clear();
  }
}
