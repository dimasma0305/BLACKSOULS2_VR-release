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
