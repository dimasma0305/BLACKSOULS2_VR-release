import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { readFileSync } from 'node:fs';
import { DisplayBudget, overlayStart, scaleEligible } from '../src/core/display-budget.js';
import { compiler, lower } from '../src/core/gpu-compiler.js';
import { materialSource } from '../src/core/gpu-material.js';
import { Resources } from '../src/core/gpu-resources.js';
import { launchRanges } from '../src/world/indirect.js';
import { bakeBounce, bounce, clearBounce } from '../src/world/bounce-light.js';
import { StonesView } from '../src/combat/stoneworks.js';
import { Stones } from '../src/world/stones.js';
import { hidePart, showPart } from '../src/world/breakables.js';
import { readTree, plant } from '../src/world/trees.js';

test('slow CPU frames alone keep native resolution, sustained queue pressure scales with hysteresis', () => {
  assert.equal(scaleEligible(1264,761),false);
  assert.equal(scaleEligible(1920,1080),true);
  const q = new DisplayBudget();
  const samples = (n, frame, lag) => { for (let i=0; i<n; i++) q.feedback(frame,lag); };
  samples(20,50,3);
  samples(2,25,25);
  assert.equal(q.scale,1);
  samples(1,500,500);
  samples(2,25,25);
  assert.equal(q.scale,1);
  samples(1,25,25);
  assert.equal(q.scale,0.875);
  samples(10,30,17);
  assert.equal(q.scale,0.75);
  samples(5,10,5);
  assert.equal(q.scale,0.75);
  samples(7,10,5);
  assert.equal(q.scale,1);
});

test('preserve HUD resolution without sorting it through transparent geometry', () => {
  const hud={m:{depthTest:false,depthWrite:false},o:{renderOrder:900}}, glass={m:{depthTest:true}};
  assert.equal(overlayStart([glass,hud,hud]),1);
  assert.equal(overlayStart([hud,glass]),0);
  assert.equal(overlayStart([glass]),1);
});

test('distant tree group uses two triangles per tree, with stable cut and rewind indices', async t => {
  const px = new Uint8Array(32*64*4);
  for(let y=0;y<64;y++) for(let x=0;x<32;x++) {
    if (Math.abs(x-16)<3 || (x-16)**2+(y-19)**2<15**2) px.set([64,120,41,255],(y*32+x)*4);
  }
  const look=readTree({px,w:32,h:64},Array(64).fill(16),true,1.5/32);
  const grove=plant([1,4,8].map(x=>({x,y:0,z:3,id:1,look})));
  t.after(()=>grove.dispose());
  const lod=grove.group.children[0], far=lod.levels[2].object;
  assert.equal(far.geometry.index.count,18);
  assert.ok(far.material.map.generateMipmaps);
  assert.ok(far.material.map.image.data.some(Boolean));
  const camera=new T.PerspectiveCamera();
  grove.group.updateMatrixWorld();
  for (const [z,level] of [[3,0],[43,1],[130,2]]) {
    camera.position.z=z;
    camera.updateMatrixWorld();
    lod.update(camera);
    assert.equal(lod.getCurrentLevel(),level);
  }
  const original=far.geometry.index.array.slice(), tree=grove.at.get('4,3');
  tree.parts.forEach(p=>hidePart(p));
  assert.equal(new Set(far.geometry.index.array.slice(6,12)).size,1);
  assert.deepEqual(far.geometry.index.array.slice(12),original.slice(12));
  tree.parts.forEach(p=>showPart(p));
  assert.deepEqual(far.geometry.index.array,original);
  const compile=await compiler(readFileSync(new URL('../src/core/shaders.wasm',import.meta.url)));
  const p=lower(materialSource(far,far.material,{},false),compile);
  assert.match(p.vs,/@vertex/);
});

test('terrain tint probes respect missing pixels and release the previous map', t=>{
  t.after(clearBounce);
  bakeBounce({w:8,h:4},x=>x<4?[0,255,0,255]:null);
  assert.deepEqual([...bounce.map.value.image.data],[226,255,226,255,255,255,255,255]);
  assert.deepEqual(bounce.extent.value.toArray(),[12,6]);
  clearBounce();
  assert.deepEqual([...bounce.map.value.image.data],[255,255,255,255]);
});

test('chip uploads cover skipped frames, wrapping and an arbitrary rewind branch',()=>{
  const pool={version:105,next:7,generation:1}, old={generation:1,version:100};
  assert.deepEqual(launchRanges(pool,old,32),[[2,7]]);
  pool.next=1;
  assert.deepEqual(launchRanges(pool,old,32),[[28,32],[0,1]]);
  pool.next=0;
  assert.deepEqual(launchRanges(pool,old,32),[[27,32]]);
  pool.generation++;
  assert.deepEqual(launchRanges(pool,old,32),[[0,32]]);
});

test('restoring a pristine wall reuses its exact geometry only with intact neighbours', t=>{
  const field=new Stones(), view=new StonesView(new T.Group());
  t.after(()=>view.dispose());
  field.build('tower',1,1);
  view.show(field);
  const [q,saved]=[...view.originals].find(([q,item])=>item.deps.some(s=>!field.chunks.get(q).includes(s)));
  const adjacent=saved.deps.find(s=>!field.chunks.get(q).includes(s));
  adjacent.gone=1;
  field.stale.add(q);
  view.show(field);
  assert.notEqual(view.parts.get(q).geometry,saved.geometry);
  adjacent.gone=null;
  field.stale.add(q);
  view.show(field);
  assert.equal(view.parts.get(q).geometry,saved.geometry);
  const s=field.chunks.get(q)[0];
  s.hurt=true;
  field.stale.add(q);
  view.show(field);
  assert.notEqual(view.parts.get(q).geometry,saved.geometry);
});

test('a skipped displacement version forces a full texture refresh', t=>{
  const previous=globalThis.GPUTextureUsage;
  if (!previous) {
    globalThis.GPUTextureUsage={TEXTURE_BINDING:1,COPY_DST:2};
    t.after(()=>{delete globalThis.GPUTextureUsage;});
  }
  const writes=[];
  const r=new Resources({features:new Set(),queue:{writeTexture:(...a)=>writes.push(a)},
    createSampler:()=>({}),createTexture:({size,format})=>({format,width:size[0],height:size[1],createView:()=>({})})});
  const tex=new T.DataTexture(new Uint16Array(32*32*4),32,32,T.RGBAFormat,T.HalfFloatType);
  const set=()=>{tex.needsUpdate=true;tex.userData.dirtyRect={version:tex.version,x:8,y:16,width:8,height:8};};
  set(); r.image(tex); set(); r.image(tex); set(); set(); r.image(tex);
  assert.deepEqual(writes.map(a=>a[3]),[[32,32,1],[8,8],[32,32,1]]);
  assert.equal(writes[1][2].offset,8*(16*32+8));
});
