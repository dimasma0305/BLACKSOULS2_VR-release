import { WaterHistory } from '../src/world/water-history.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Water } from '../src/world/water.js';
import { WAVES, Waves } from '../src/world/waves.js';
import { Land, rememberLand, idOf } from '../src/world/land.js';
import { surfaceOf, waterline } from '../src/world/lake-volume.js';

const close=(actual,expected,tol=.0001)=>assert.ok(Math.abs(actual-expected)<tol,actual+' != '+expected);
const level=-.09;
function pond(t,sea=false) {
  const saved=Object.getOwnPropertyDescriptor(globalThis,'document');
  Object.defineProperty(globalThis,'document',{configurable:true,value:{createElement:()=>({
    getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})
  })}});
  t.after(()=>{if(saved) Object.defineProperty(globalThis,'document',saved);else delete globalThis.document;});
  const pixels=new Uint8Array([60,100,140,255]),waters=[];
  for(const start of [0,13]) for(let y=2;y<6;y++) for(let x=start;x<start+4;x++) {
    waters.push({x,y,y0:level,pixels,parts:[]});
  }
  const lake=new Water({waters,isSolid:()=>false,isPit:()=>false,floorAt:()=>0},
    {w:18,h:10},{pixels:()=>null,beyond:x=>sea&&x<0?'water':null});
  lake.waves.useGPU=false;
  return lake;
}
function dig(lake,end=10,depth=3) {
  const tiles=new Map();
  for(let j=2;j<6;j++) for(let i=4;i<end;i++) {
    tiles.set(idOf(i,j),{cx:i,cy:j,h:new Float32Array(64).fill(-depth),floor:0,n:4});
  }
  // The east edge is stored in the first column of the next bed tile.
  if(end===13) for(let j=2;j<6;j++) {
    const h=new Float32Array(64);
    for(let y=0;y<8;y++) h[y*8]=-depth;
    tiles.set(idOf(end,j),{cx:end,cy:j,h,floor:0,n:4,shore:true});
  }
  const list=[{x:12,z:6,shore:true,r:10}];
  rememberLand(list,new Land(tiles));
  lake.dig(list);
}
function volume(lake) {
  let total=0;
  for(let i=0;i<lake.w*4;i++) for(let j=0;j<lake.h*4;j++) {
    const w=lake.still((i+.5)*.375,(j+.5)*.375);
    if(w) total+=Math.max(w.level-w.y,0)*.375**2;
  }
  return total;
}

test('lowering the surface exposes high banks rather than counting negative depths',()=>{
  close(waterline(0,1,[-3,-.5,-.1,0,1]),-2);
  close(waterline(0,4,[-3,-2,-1,0,1]),-2/3);
});

test('a small lake shares one volume with a giant crater across repeated edits and rewind',t=>{
  const w=pond(t), before=volume(w), first=w.cells[0],other=w.cells.at(-1);
  dig(w);
  const low=surfaceOf(first);
  assert.ok(low<level-1 && w.open.length>0);
  close(surfaceOf(other),level);
  close(first.level,level);
  close(volume(w),before);
  close(w.still(9.75,5.25).level,low);
  close(first.top.mesh.geometry.attributes.position.getY(first.first),low);
  close(w.pools[0].geometry.attributes.position.getY(0),low);
  assert.equal(w.at(1.5,4.5),null,'dry former bed has no buoyancy');
  assert.equal(w.still(-1,6),null,'an off-map sample cannot alias another row');
  dig(w);
  close(surfaceOf(first),low);
  close(volume(w),before);
  dig(w,12,5);
  assert.ok(surfaceOf(first)<low);
  close(volume(w),before);
  w.dig([]);
  w.flow(WAVES.step);
  close(surfaceOf(first),level);
  close(first.top.mesh.geometry.attributes.position.getY(first.first),level);
  close(volume(w),before);
  assert.equal(w.open.length,0);
});

test('connecting and separating equal-height lakes combines each supply only once',t=>{
  const w=pond(t), before=volume(w);
  dig(w,13);
  assert.ok(surfaceOf(w.cells[0])<level-.5);
  close(surfaceOf(w.cells[0]),surfaceOf(w.cells.at(-1)));
  close(volume(w),before);
  dig(w,8);
  close(surfaceOf(w.cells.at(-1)),level);
  close(volume(w),before);
});

test('only an actual connection to the off-map sea supplies unlimited water',t=>{
  const w=pond(t,true),before=volume(w);
  assert.equal(w.lakes[0].open,true);
  assert.equal(w.lakes[1].open,false);
  dig(w);
  close(surfaceOf(w.cells[0]),level);
  assert.ok(volume(w)>before);
});

test('a direct bed strike lowers the water and restores it on repair without a land crater',t=>{
  const w=pond(t), before=volume(w);
  w.strike(3,6,2,{depth:3,born:1});
  w.flow(.05);
  assert.ok(surfaceOf(w.cells[0])<level-.05);
  close(volume(w),before);
  w.mend(-Infinity);
  close(surfaceOf(w.cells[0]),level);
  close(volume(w),before);
});

test('a live patch debits exposed columns and keeps a cut without creating a second supply',()=>{
  const w=new Waves({n:32}); w.conserve=true;
  w.begin(0,0,()=>({bed:-1,level:0}));
  w.h[16*32+8]=0;
  w.h[16*32+20]=2;
  const pit=x=>x>=0?{bed:-5,level:-3,flood:true}:{bed:-1,level:-3};
  for(let i=0;i<3;i++) {
    w.read(pit);
    close(w.h[16*32+8],0);
    assert.ok(w.much<=32*16*2*w.cell**2+.001);
  }
  w.press({x:1,z:0,r:2,head:18,for:.2});
  for(let i=0;i<120;i++) {
    w.update(WAVES.step);
    assert.ok(w.much<=32*16*2*w.cell**2+.001);
  }
});

test('wave grid samples match lake and flooded beds across a strike and rewind',t=>{
  const w=pond(t);
  const verify=()=>{
    const probe=w.probe();
    let samples=0;
    for(let i=0;i<w.w*4;i++) for(let j=0;j<w.h*4;j++) {
      const x=i*.375,z=j*.375,base=w.still(x,z);
      if(!base) continue;
      const got=probe(x,z);
      close(got.bed,base.y,1e-7);
      close(got.level,base.level,1e-7);
      samples++;
    }
    return samples;
  };
  const start=verify();
  dig(w);
  w.strike(3,6,2,{depth:3,born:1});
  assert.ok(verify()>start);
  w.mend(-Infinity);
  w.dig([]);
  assert.equal(verify(),start);
});

test('fast grid reads agree with arbitrary probes across banks, seams, connected pools and recentering',t=>{
  const water=pond(t,true);
  const a=new Waves(),b=new Waves();
  a.conserve=b.conserve=true;
  function verify(x,z) {
    const p=water.probe(), ref=water.probe();
    assert.ok(p.grid);
    if(!a.begin(x,z,p)) a.read(p);
    if(!b.begin(x,z,(x,z)=>ref(x,z))) b.read((x,z)=>ref(x,z));
    for(const k of ['bed','block','rest','h','qx','qz','foam','ice']) assert.deepEqual(a[k],b[k],k);
  }
  verify(0,0);
  dig(water,13);
  verify(17,5);
  water.strike(3,6,3,{depth:3,born:1});
  verify(17,5);
  water.strike(6,6,3,{depth:5,born:2,shallows:true});
  verify(4,4);
  water.mend(2);
  verify(4,4);
  water.strike(3,7,2,{depth:1,born:2});
  verify(4,4);
  water.dig([]);
  water.mend(-Infinity);
  verify(90,5);
});

test('rewinding a lake preserves the sampled patch and coalesces bed changes before drawing',t=>{
  const water=pond(t), history=new WaterHistory();
  const hit=(x,born)=>water.strike(x,6,2,{depth:2,born});
  hit(3,1);
  water.flow(0);
  history.capture(water,1,false);
  const original=water.hole.geometry.attributes.position.array.slice();
  const first=water.depthHistory[0].memo;
  hit(4,2);
  water.flow(0);
  history.capture(water,2,true);
  history.play(water,1,1);
  const depth=water.waves.h.slice();
  water.mend(2,null,0,true);
  assert.equal(water.depthHistory[0].memo,first);
  assert.ok(water.scooped);
  water.flow(0);
  assert.deepEqual(water.hole.geometry.attributes.position.array,original);
  dig(water);
  assert.deepEqual(water.waves.h,depth);
  history.resume(water,1);
  assert.equal(water.playingHistory,false);
  assert.equal(water.scooped,false);
  assert.equal(water.grown,null);
  hit(2,2);
  const fresh=pond(t);
  fresh.strike(3,6,2,{depth:2,born:1});
  fresh.strike(2,6,2,{depth:2,born:2});
  for(let i=0;i<16;i++) for(let j=8;j<24;j++) close(water.memo(i,j),fresh.memo(i,j),1e-9);
  water.mend(-Infinity);
  assert.equal(water.depthHistory.length,0);
});

test('packed bed depths match full strike replay at nodes and volume centres through branching',t=>{
  const lake=pond(t);
  assert.ok(lake.depthSlots);
  const verify=()=>{
    for(let i=0;i<16;i++) for(let j=8;j<24;j++) for(const f of [0,.5]) {
      const x=(i+f)*.375, z=(j+f)*.375;
      assert.equal(lake.memo(i+f,j+f),lake.deeper(x,z));
    }
  };
  for(let i=1;i<=4;i++) {
    lake.strike(2+i*.35,6,2,{depth:1.3,born:i,shallows:i===2});
    verify();
  }
  lake.mend(3); verify();
  lake.strike(3,7,4,{depth:2,born:3,half:1,way:.7});
  verify();
  lake.mend(0,{x:3,z:7},.3);
  verify();
  lake.mend(-Infinity);
  assert.equal(lake.depthHistory.length,0);
});

test('a dry preview above a flooded tile samples the committed floor until the bank commits',t=>{
  const water=pond(t);
  dig(water,10,4);
  const tiles=new Map();
  for(const p of water.flooded.values()) tiles.set(idOf(p.x,p.y),{cx:p.x,cy:p.y,floor:0,n:4,h:new Float32Array(64).fill(2)});
  water.bankLand=new Land(tiles);
  const probe=water.probe();
  assert.ok(water.flooded.size);
  for(const p of water.flooded.values()) for(let j=0;j<4;j++) for(let i=0;i<4;i++) {
    const x=p.x*4+i,z=p.y*4+j;
    assert.equal(probe.grid(x,z)?.bed,probe(x*.375,z*.375)?.bed);
  }
});

test('lake geometry refills equal-sized buffers and releases a cut without retaining future colours',t=>{
  const water=pond(t);
  const cut=(born,depth)=>{
    water.strike(3,6,4,{depth,born});
    water.flow(0);
  };
  cut(1,2);
  const g=water.hole.geometry;
  const snapshot=()=>Object.values(water.hole.geometry.attributes).map(a=>a.array.slice());
  const pristine=snapshot(),version=g.attributes.position.version;
  g.computeBoundingSphere();
  cut(2,4);
  assert.equal(water.hole.geometry,g);
  assert.ok(g.attributes.position.version>version);
  assert.equal(g.boundingSphere,null);
  assert.notDeepEqual(snapshot(),pristine);
  water.mend(2);
  assert.deepEqual(snapshot(),pristine);
  cut(2,1);
  const fresh=pond(t);
  for(const [born,depth] of [[1,2],[2,1]]) fresh.strike(3,6,4,{depth,born});
  fresh.flow(0);
  assert.deepEqual(snapshot(),Object.values(fresh.hole.geometry.attributes).map(a=>a.array));
  let disposed=false;
  water.hole.geometry.addEventListener('dispose',()=>{disposed=true;});
  water.mend(-Infinity);
  assert.ok(disposed);
  assert.equal(water.hole,null);
});
