import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Waves } from '../src/world/waves.js';
import { prepareSurfaceCPU, waveStep, playSurface } from '../src/world/surface-cpu.js';

test('WASM and JS agree through pressure, a dry bank, walls, frost, crack and a moving lake grid', async () => {
  const bytes = readFileSync(new URL('../src/world/surface.wasm', import.meta.url));
  assert.equal(await prepareSurfaceCPU(bytes), true);
  const a = new Waves(), b = new Waves();
  a.useWasm = false;
  const probe = (x,z) => x>8 && x<10 ? null : { bed: Math.sin(x/3)*0.5+z/4-2,level:z>12?null:0 };
  for (const w of [a,b]) {
    w.begin(0,0,probe);
    w.press({x:2,z:5,r:4,head:12,swirl:9,eat:0.1});
  }
  for(let i=0;i<105;i++) {
    for (const w of [a,b]) {
      if(i===8) w.freeze(0,1,3);
      if(i===20) w.crack(0,1,2);
      if(i===30) w.begin(14,2,probe);
      if(i===32) w.press({x:10,z:0,head:-18,r:2,half:6,way:1});
      if(i===40) w.struck=-45;
      w.update(1/60);
    }
    for (const name of ['h','qx','qz','ice','foam','data']) {
      const index=b[name].findIndex((v,k)=>v!==a[name][k]);
      assert.equal(index,-1,`step ${i} ${name}[${index}] JS ${a[name][index]} wasm ${b[name][index]}`);
    }
  }
  assert.notEqual(waveStep(b,1/60,0,0), null);
  assert.equal(waveStep(b,1/90,0,0), null);
});

test('sparse SIMD rows retain all four wet edges, dry walls and old ice during forward and reverse play',async()=>{
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('../src/world/surface.wasm', import.meta.url))));
  const a=new Waves(), b=new Waves();
  a.useWasm=false;
  for(const w of [a,b]) {
    w.begin(0,0,()=>({bed:-0.10017911}));
    w.block[190]=1;
    w.ice[512]=.8;
    for(const i of [0,127,128*127,128*128-1,128*40+32,128*70+87]) {
      w.h[i]=2;
      w.qx[i]=w.qz[i]=-5;
      if(i>128) { w.qx[i-1]=5; w.qz[i-128]=5; }
    }
  }
  const keys=['h','qx','qz','foam','ice'];
  const start=Object.fromEntries(keys.map(k=>[k,a[k].slice()]));
  for(let i=0;i<8;i++) {
    a.update(1/60);
    b.update(1/60);
    for(const key of [...keys,'data']) assert.deepEqual(a[key],b[key],key);
  }
  const f=.3721;
  assert.ok(playSurface(b,start,a,f,keys));
  for(const k of keys) for(let i=0;i<a.h.length;i++) a[k][i]=start[k][i]+(a[k][i]-start[k][i])*f;
  a.paint();
  for(const key of [...keys,'data']) assert.deepEqual(a[key],b[key],key);
});
