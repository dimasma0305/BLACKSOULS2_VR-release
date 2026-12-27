// Node 24. Pass the saved pre-change src directory for direct comparison.
// This verifies identical outputs before recording CPU times. No GPU or rAF.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

globalThis.document={createElement:()=>({
  getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}})
})};
async function fixture(root) {
  const get = file => import(new URL('world/' + file + '.js', root));
  const { Water } = await get('water');
  const { prepareSurfaceCPU } = await get('surface-cpu');
  assert.ok(await prepareSurfaceCPU(readFileSync(new URL('world/surface.wasm',root))));
  const { Stones } = await get('stones');
  const { Slab, Slabs } = await get('slabs');
  const { Solids, loadPhysics } = await get('physics');
  assert.ok(await loadPhysics());
  const { RigidStep } = await get('rigid-step');
  const waters=[], pixels=new Uint8Array([60,100,140,255]);
  for (let y=12;y<28;y++) for (let x=9;x<31;x++) {
    waters.push({x,y,y0:-.09,pixels,parts:[]});
  }
  return verify=>{
    const ms={}, state=[];
    function time(name,run) {
      const t=performance.now();
      run();
      ms[name]=(ms[name]||0)+performance.now()-t;
    }
    const lake = new Water({waters,isSolid:()=>false,isPit:()=>false,floorAt:()=>0},
      {w:48,h:48},{pixels:()=>null});
    lake.waves.useGPU=false;
    const record=()=>{
      if(!verify) return;
      const g=lake.hole?.geometry,w=lake.waves;
      state.push([lake.lakes[0].surface, lake.hollow.size, g?.index.array,
        g && Object.values(g.attributes).map(a=>a.array.slice()),
        ...['bed','h','rest','qx','qz','ice','data','block'].map(k=>w[k].slice())]);
    };
    for(let i=0;i<3;i++) {
      time('strike',()=>lake.strike(26+i*4,30,16,{born:i+1,depth:4,kind:'fire'}));
      time('bed',()=>lake.flow(0));
      time('waves',()=>{for(let t=0;t<10;t++) lake.flow(1/60);});
      record();
    }
    for(let at=3;at>=1;at--) {
      time('repair',()=>lake.mend(at,null,0,true));
      lake.flow(0);
      record();
    }
    const field=new Stones();
    for(let i=0;i<3;i++) field.build('tower',2+i*30,2);
    const count=field.standing();
    for(let i=0;i<3;i++) {
      field.time=i+1;
      field.blast({x:6+i*45,z:6,y:1},9);
    }
    for(let i=3;i>=1;i--) {
      time('masonry',()=>field.restore(i));
      if(verify) state.push([...field.all.values()].map(s=>[s.gone,s.hurt]));
    }
    assert.equal(field.standing(),count);
    // Include structured cloning in the dispatch and time the worker independently.
    globalThis.Worker=class {
      postMessage(data,transfer) {this.msg=structuredClone(data,{transfer});}
      terminate() {}
    };
    const solver=new Solids({threaded:true,floorAt:()=>0}), worker=solver.thread.worker;
    worker.onmessage({data:{ready:true}});
    const step=new RigidStep(), slabs=new Slabs({solids:solver});
    for(let i=0;i<64;i++) {
      const slab=new Slab(Array.from({length:4},(_,j)=>({i:i*5+j,j:0,k:0,floor:3,mat:0})));
      slab.colliders=Array.from({length:4},(_,j)=>({at:[j*.5-.75,0,0],box:[.25,.25,.25]}));
      slabs.join(slab);
    }
    time('prepare',()=>{slabs.ready();solver.update(1/60);});
    let reply;
    time('worker',()=>{reply=step.advance(worker.msg);});
    assert.equal(reply.count,64);
    if(verify) state.push(reply.state,Array.from(step.bodies.values(),b=>[b.bulk,b.mass,b.list.length]));
    step.solver.clear();
    solver.clear();
    return {ms,state};
  };
}

const after=await fixture(new URL('../src/',import.meta.url));
const before=await fixture(pathToFileURL(resolve(process.argv[2])+'/'));
const results={before:[],after:[]};
for(let i=-3;i<11;i++) {
  const order=i%2?{before,after}:{after,before};
  const samples={};
  for(const [name,run] of Object.entries(order)) {
    const {ms,state}=run(i===-3);
    if(i>=0) results[name].push(ms);
    samples[name]=state;
  }
  if(i===-3) {
    for(const [i,state] of samples.before.entries()) assert.deepEqual(samples.after[i],state,'snapshot '+i);
    console.log('Matched',samples.before.length,'snapshots');
  }
}
for(const [name,rows] of Object.entries(results)) {
  console.log(name,'median CPU ms',Object.fromEntries(Object.keys(rows[0]).map(k=>
    [k,+rows.map(r=>r[k]).sort((a,b)=>a-b)[5].toFixed(3)])));
}
