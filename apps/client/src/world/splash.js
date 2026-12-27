// Water thrown up by what falls or bursts in it: a crown, a thin torn wall of water going up and out all round, a jet that
// shoots up from the middle as the hole closes again, and drops that fall back. All of it flies as thrown things do; the rings
// that go out over the surface are water.js's. Only a picture.
import * as THREE from 'three';
import { smooth } from './normals.js';
import { worldFx } from './worldfx.js';

export const SPLASH = { round: 64, rows: 9, crowns: 7, drops: 900, pull: 9.8, long: 1.5 };
const TAU = Math.PI * 2, dice = n => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

export const waterSkin = () => worldFx(new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, specular: 0xdfeef5, shininess: 70, emissive: 0x0d161a }), 'map');
export const dropSkin = () => worldFx(new THREE.MeshPhongMaterial({ color: 0xc4dbe4, transparent: true, opacity: 0.82, depthWrite: false, specular: 0xffffff, shininess: 90, emissive: 0x1a262b }), 'map');

// Each ring shares its angles. Keep the last jet vertex at 2π, while
// the torn crown wraps exactly to zero as it did before.
const angles = Array.from({length:SPLASH.round+1},(_,k)=>{
  const a = k / SPLASH.round * TAU;
  return {a,x:Math.cos(a),z:Math.sin(a)};
});
const profiles = new WeakMap();
function fingers(g, seed) {
  let f = profiles.get(g);
  if (f && f.seed === seed) return f;
  if (!f) {
    const column = () => new Float64Array(SPLASH.round);
    f = {spur:column(),slow:column(),tear:column()};
    profiles.set(g,f);
  }
  f.seed = seed;
  for (let k=0;k<SPLASH.round;k++) {
    f.spur[k] = 0.65*dice((k>>2)+seed*31) + 0.35*dice(k+seed*17);
    f.slow[k] = 0.5 + 0.5*Math.sin(angles[k].a*3+seed*5);
    f.tear[k] = 0.3 + 0.7*dice(k*7+seed)**0.7;
  }
  return f;
}

// an empty crown: rings of points from the water (row 0) to its torn top, then the same for the jet
export function crownGeometry() {
  const { round, rows } = SPLASH, n = (round + 1) * rows * 2, idx = [], g = new THREE.BufferGeometry();
  for (let half = 0; half < 2; half++) for (let r = 0; r < rows - 1; r++) for (let k = 0; k < round; k++) {
    const a = half * (round + 1) * rows + r * (round + 1) + k, b = a + round + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  return g;
}
// how it stands t seconds after the blow. power 0-1.5 (a stone - a meteor), wide: m from the middle to where it breaks out
export function shapeCrown(g, t, power, wide, seed = 1) {
  const { round, rows, pull } = SPLASH, p = g.attributes.position, c = g.attributes.color, up = 1.6 + 3.4 * power, emit = 0.1 + 0.1 * power;
  const f = fingers(g,seed), thin = Math.max(0,1-t/(0.42+0.3*power));
  let high = 0;
  for (let r=0;r<rows;r++) {
    const s = r/(rows-1), age = Math.max(0,t-(1-s)*emit), foam = 0.35+0.65*s;
    const drift = wide*0.35*(1-s)*Math.min(1,t*4);
    for (let k=0;k<=round;k++) {
      const col=k%round, i=r*(round+1)+k, a=angles[col], spur=f.spur[col];
      const v = up*(0.5+0.24*f.slow[col]+0.62*spur*spur*s);
      const out = wide+(0.7+1.1*power)*(0.75+0.4*spur)*age+drift;
      const y = Math.max(-0.05,v*age-pull*age*age/2)*(0.25+0.75*s);
      p.setXYZ(i,a.x*out,y,a.z*out);
      high = Math.max(high,y);
      const torn = Math.max(0,1-Math.max(0,s-0.2)*(0.25+2.6*(1-spur)))*f.tear[col]*(r===rows-1?0:1);
      c.setXYZW(i,0.42+0.42*foam,0.55+0.37*foam,0.60+0.36*foam,Math.min(0.8,0.95*thin*torn*Math.min(1,y*14+0.25)));
    }
  }
  const jet = Math.max(0,t-(0.16+0.12*power)), base = (round+1)*rows, w = power>0.3?1:0;
  const offset=(dice(seed)-0.5)*0.3;
  for (let r=0;r<rows;r++) {
    const s=r/(rows-1), age=Math.max(0,jet-(1-s)*0.12);
    const y=Math.max(-0.05,(2.4+3.3*power)*age-pull*age*age/2)*(0.2+0.8*s)*w;
    const thick=wide*(0.42*(1-s)**1.6+0.07+0.05*Math.sin(s*11+seed))*Math.min(1,jet*8);
    const alpha=y>0?0.6*Math.max(0,1-jet/(0.7+0.35*power))*(s>0.99?0:1):0;
    high=Math.max(high,y);
    for (let k=0;k<=round;k++) {
      const i=base+r*(round+1)+k;
      p.setXYZ(i,angles[k].x*thick+offset*s*y,y,angles[k].z*thick);
      c.setXYZW(i,0.72,0.84,0.89,alpha);
    }
  }
  p.needsUpdate = c.needsUpdate = true;
  smooth(g);
  return high;
}

export class Splashes {
  constructor() {
    this.group = new THREE.Group(); this.group.name = 'splashes';
    this.skin = waterSkin(); this.crowns = []; this.live = [];
    this.drops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), dropSkin(), SPLASH.drops);
    this.drops.count = 0; this.drops.frustumCulled = false; this.drops.renderOrder = 5;
    this.group.add(this.drops);
    this.seed = 1;
    this.time = 0; this.launches = [];
  }
  // something struck the water at (x, level, z) (m)
  add(x, z, level, power, wide) {
    this.seed = (this.seed + 1) % 997;
    if (power > 0.16) {
      let c = this.crowns.find(o => !o.mesh.visible);
      if (!c && this.crowns.length < SPLASH.crowns) {
        c = { mesh: new THREE.Mesh(crownGeometry(), this.skin) };
        c.mesh.frustumCulled = false; c.mesh.renderOrder = 4;
        this.crowns.push(c); this.group.add(c.mesh);
      }
      c ||= this.crowns.reduce((a, b) => a.t > b.t ? a : b);                 // (all in use: the oldest)
      Object.assign(c, { t: 0, born: this.time, power, wide, seed: this.seed }); c.mesh.position.set(x, level, z); c.mesh.visible = true;
      shapeCrown(c.mesh.geometry, 0, power, wide, c.seed);
    }
    const n = Math.round(4 + 80 * Math.min(5, power));
    for (let i = 0; i < n && this.live.length < SPLASH.drops; i++) {
      const a = Math.random() * TAU, up = (1.6 + 3.4 * power) * (0.55 + 0.75 * Math.random()), out = (0.35 + 1.5 * Math.random()) * (0.5 + power * 0.9);
      const d = { born: this.time, x0: x + Math.cos(a) * wide, z0: z + Math.sin(a) * wide, vx: Math.cos(a) * out, up, vz: Math.sin(a) * out, r: (0.006 + 0.016 * Math.random() ** 3) * (0.8 + 0.5 * Math.min(1.7, power)), level };
      this.live.push(d); this.launches.push(d);
    }
    if (this.launches.length > 2 * SPLASH.drops) this.launches.splice(0, this.launches.length - 2 * SPLASH.drops);
  }
  rewind(back) {
    this.stop ??= this.time;
    this.time = this.stop - back;
    this.live = this.launches.length ? this.launches : [];
    this.update(0);
  }
  resume() {
    if (this.stop == null) return;
    this.stop = null;
    this.launches = this.launches.filter(d => d.born <= this.time);
    for (const c of this.crowns) if (c.born > this.time) c.born = -Infinity;
  }
  update(dt) {
    this.time += dt;
    for (const c of this.crowns) if (c.mesh.visible || this.stop != null) {
      c.t = this.time - c.born;
      c.mesh.visible = c.t >= 0;
      if (!c.mesh.visible) continue;
      if (c.t > Math.max(SPLASH.long, 0.6 + 0.75 * c.power)) c.mesh.visible = false; else shapeCrown(c.mesh.geometry, c.t, c.power, c.wide, c.seed);
    }
    if (!this.live.length && !this.drops.count) return;
    // Evaluate the same ballistic arc in either direction. The launch
    // record survives the drop landing, without per-frame snapshots.
    this.live = this.live.filter(d => {
      const t = this.time - d.born;
      if (t < 0) return false;
      d.vy = d.up - SPLASH.pull * t;
      d.x = d.x0 + d.vx * t; d.z = d.z0 + d.vz * t;
      d.y = d.level + 0.02 + (d.up - 0.5 * SPLASH.pull * t) * t;
      return d.y > d.level;
    });
    if (this.live.length > SPLASH.drops) this.live.length = SPLASH.drops;
    // (each as long as it is fast, along its way)
    this.live.forEach((d, i) => {
      WAY.set(d.vx, d.vy, d.vz); const fast = WAY.length() || 1;
      Q.setFromUnitVectors(UP, WAY.divideScalar(fast));
      this.drops.setMatrixAt(i, M.compose(AT.set(d.x, d.y, d.z), Q, SIZE.set(d.r, d.r * (1 + Math.min(2.5, fast * 0.4)), d.r)));
    });
    this.drops.count = this.live.length; this.drops.instanceMatrix.needsUpdate = true;
  }
  dispose() {
    this.group.removeFromParent(); this.skin.dispose(); this.drops.geometry.dispose(); this.drops.material.dispose(); this.drops.dispose();
    for (const c of this.crowns) c.mesh.geometry.dispose();
    this.crowns = []; this.live = []; this.launches = [];
  }
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), WAY = new THREE.Vector3(), AT = new THREE.Vector3(), SIZE = new THREE.Vector3();
