import { Vector3, Quaternion } from 'three';
import { Solids } from './rigid-world.js';
import { WEIGHT } from './medium.js';
import { G } from '../core/globals.js';

// Same buffer travels both ways. Input = id, pose, velocities, rest,
// branch, water level. Output replaces the last fields with hit and contact.
export const STRIDE = 20;

export class RigidStep {
  constructor() {
    this.solver = new Solids({ floorAt: () => 0 });
    // The owning map supplies the swept patches before each batch.
    this.solver.feel = () => {};
    this.bodies = new Map();
    this.tiles = new Map();
  }
  advance({ commands, state, count, dt, gravity, busy, walker }) {
    const s = this.solver;
    WEIGHT.k = gravity;
    G.combat = { destruction:{busy} };
    for (const [op,key,arg,how] of commands) {
      if (op === 'branch') { s.round=null; s.left=0; }
      if (op === 'stand') s.stand(key,arg);
      if (op === 'add') this.bodies.set(key,{ shapes:arg,how });
      if (op === 'remove') {
        const b = this.bodies.get(key);
        if (b?.body) s.remove(b);
        this.bodies.delete(key);
      }
      if (op === 'patch' || op === 'lift') {
        for (const c of this.tiles.get(key) || []) s.world.removeCollider(c,false);
        this.tiles.delete(key);
        if (arg) this.tiles.set(key,s.installPatch(arg));
      }
      if (op === 'wake') s.wake(key,arg,how);
    }
    s.walk(...walker);
    for (let n=0; n<count; n++) {
      const i=n*STRIDE, id=state[i];
      let b=this.bodies.get(id);
      if (!b) continue;
      const o=b.o || {p:new Vector3(),q:new Quaternion(),v:new Vector3(),w:new Vector3()};
      o.p.fromArray(state,i+1); o.q.fromArray(state,i+4);
      o.v.fromArray(state,i+8); o.w.fromArray(state,i+11);
      if (!b.body) {
        b=s.add(o,b.shapes,b.how);
        this.bodies.set(id,b);
        if (!b) continue;
      }
      o[b.rest]=!!state[i+14]; b.rewound=!!state[i+15]; b.waterLevel=state[i+16];
      if (state[i+17]) s.smooth(b); else s.rough(b);
    }
    s.update(dt);
    for (let n=0; n<count; n++) {
      const i=n*STRIDE, b=this.bodies.get(state[i]);
      if (!b) { state[i+16]=-1; continue; }
      const {o}=b;
      o.p.toArray(state,i+1); o.q.toArray(state,i+4);
      o.v.toArray(state,i+8); o.w.toArray(state,i+11);
      state[i+14]=+o[b.rest]; state[i+15]=b.hit; state[i+16]=+!!b.lost;
      if (b.hit>=2.5 && b.rest==='asleep') s.spot(b).toArray(state,i+17);
    }
    return {state,count,cost:s.cost};
  }
}
