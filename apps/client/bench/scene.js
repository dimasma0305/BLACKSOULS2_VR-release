import * as T from 'three';
import { openGPU } from '../src/core/gpu-renderer.js';
import { G } from '../src/core/globals.js';
import { DestructionStats, blastRadii, footprint } from '../src/game/destruction-library.js';
import { VisualDebris } from '../src/world/visual-debris.js';
import { Debris } from '../src/world/debris.js';
import { RewindMotion } from '../src/world/rewind-motion.js';
import { WaterHistory } from '../src/world/water-history.js';
import { Waves, WAVES } from '../src/world/waves.js';
import { prepareWaves } from '../src/world/wave-gpu.js';
import { loadRubbleGPU } from '../src/world/rubble-gpu.js';
import { Solids, loadPhysics } from '../src/world/physics.js';
import { FLAT, showLand } from '../src/world/land.js';
import { planCrater } from '../src/world/craters.js';
import { sandboxField } from '../src/world/sandbox-map.js';
import { StoneWorks } from '../src/combat/stoneworks.js';
import { Slab } from '../src/world/slabs.js';

const frame = () => new Promise(requestAnimationFrame);
const now = () => performance.now();
const round = n => +n.toFixed(3);
const dt = 1/60, env = { floor: () => 0, great:true, shock:true, beside:() => null };
function summary(a) {
  a.sort((a,b) => a-b);
  return [a.reduce((s,v) => s+v, 0), a[a.length >> 1], a[Math.ceil(0.95*a.length)-1], a[Math.ceil(0.99*a.length)-1], a.at(-1)].map(round);
}

export async function run() {
  const gl=()=>new T.WebGLRenderer({antialias:true});
  const renderer=new URLSearchParams(location.search).get('renderer')==='webgpu'?await openGPU(gl)||gl():gl();
  renderer.setSize(960,540);
  document.body.append(renderer.domElement);
  renderer.debug.onShaderError = (gl,program,v,f) => { throw new Error(gl.getShaderInfoLog(v)+gl.getShaderInfoLog(f)); };
  if (!await loadPhysics()) throw new Error('Missing Rapier');
  const gpu = await loadRubbleGPU();
  await prepareWaves(WAVES);
  const ready = performance.now();
  await fetch('/ready');
  const pixels=gpu && await checkLayer(renderer);
  const rows = [];
  for (let i=0; i<=4; i++) {
    document.querySelector('p').textContent = i ? 'Destruction and rewind '+i+' / 4' : 'Warming up';
    const row = await trial(renderer, gpu);
    if (i) rows.push(row);
  }
  if(renderer.errors?.length) throw new Error(renderer.errors.join());
  return { backend:renderer.isWebGPURenderer?"webgpu":"webgl", ready, gpu, pixels, isolated:crossOriginIsolated, size:[960,540], userAgent:navigator.userAgent, rows };
}

async function trial(renderer, gpu) {
  let seed = 42, land = FLAT;
  const rand = () => ((seed = (Math.imul(1664525, seed)+1013904223)>>>0)/4294967296);
  const camera = new T.PerspectiveCamera(65,16/9,0.1,180);
  camera.position.set(45,11,44);
  camera.lookAt(45,1,18);
  const scene = new T.Scene(), stats = new DestructionStats();
  const works = new StoneWorks({ root:scene }), {view,field} = works;
  for (const { kind,x,y } of sandboxField().works) {
    field.build(kind,x,y);
    field.prepareSupport(view.jobs);
  }
  view.show(field);
  const detached=[];
  scene.add(new T.AmbientLight(0xffffff,2));
  G.combat = { destruction:stats };
  stats.begin(camera.position);
  G.breach = { chaos:{ on:true } };
  const radii = blastRadii(34,footprint(2,{level:99,atk:999999,mat:999999}));
  const floorAt = (x,z) => land.at(x,z);
  G.floorAt = (i,j) => floorAt((i+.5)*1.5,(j+.5)*1.5);
  const debris = new Debris(scene), pieces = [], solids = new Solids({floorAt, threaded:true});
  const blocks = new T.InstancedMesh(new T.BoxGeometry(.4,.4,.4),new T.MeshNormalMaterial(),192);
  blocks.frustumCulled = false;
  scene.add(blocks);
  const owner = {time:0,debris,chunks:{all:pieces}}, history = new RewindMotion(), wet = new WaterHistory();
  const waves = new Waves(), probe = (x,z) => ({bed:floorAt(x,z)-1,level:0});
  waves.begin(45,18,probe);
  waves.useGPU = gpu;
  const texture = new T.DataTexture(waves.data,128,128,T.RGBAFormat,T.FloatType);
  const water = { waves, liveOwn:{stand:{value:0},murk:{value:0}}, liveMat:{color:new T.Color()}, shown(){},
    uniforms:{richTime:{value:0},liveOn:{value:1},liveAt:{value:new T.Vector2(waves.x0,waves.z0)},live:{value:texture}} };
  G.scenery = {water};
  const matrix = new T.Matrix4(), one = new T.Vector3(1,1,1), color = new T.Color(0xbb9955);
  const times = {frame:[],work:[],impact:[],collapse:[],simulation:[],water:[],rewind:[],render:[]};
  const terrain = [];
  showLand(FLAT);
  renderer.render(scene,camera);
  await frame();
  const quiet=[];
  let last=await frame();
  for(let j=0;j<60;j++) {
    camera.position.x=45+Math.sin(j*Math.PI/30);
    renderer.render(scene,camera);
    const stamp=await frame();
    quiet.push(stamp-last);
    last=stamp;
  }
  let readyFrame=null;
  for (let i=0;i<180;i++) {
    const start = now();
    if (i < 120) {
      owner.time += dt;
      if (i === 4 || i === 12 || i === 20) {
        const x = 45+(i-4)*.75;
        const crater = planCrater(x,18,radii.core,env);
        land = land.impact(crater);
        showLand(land,{w:80,h:80,x:45,z:18});
        solids.dig(x,18,40);
        terrain.push(now()-start);
        waves.read(probe,{x,z:18,r:40});
        waves.press({x,z:18,r:8,head:2});
        for (let k=0;k<1600;k++) {
          const a=rand()*2*Math.PI, r=rand()*42;
          const p = new T.Vector3(x+r*Math.cos(a),2+rand()*5,18+r*Math.sin(a));
          const v = new T.Vector3(rand()*6-3,rand()*6,rand()*6-3);
          debris.throwBlock(p,v,k%16===0?.28:.08,color);
        }
        times.impact.push(now()-start);
      }
      if (i===6) {
        field.time=1;
        const {loose}=field.sever([0,1,0,7.21],(x,y,z)=>Math.hypot(x-45,z-18)<7,true);
        if (!loose.length) throw new Error('Missing collapse');
        for(const set of loose) {
          const slab=new Slab(set.stones);
          detached.push(slab);
          view.slab(slab,field);
        }
        for (let j=0;j<192;j++) {
          const o={p:new T.Vector3(41+j%16*.55,2+j%7*.45,15+Math.floor(j/16)*.55),v:new T.Vector3(),w:new T.Vector3(0,1,0),q:new T.Quaternion()};
          o.body=solids.add(o,[{box:[.2,.2,.2]}]);
          pieces.push(o);
        }
        times.collapse.push(now()-start);
      }
      if (i===40) waves.freeze(45,18,3);
      if (i===52) waves.crack(45,18,3);
      view.go(start);
      if(field.stale.size) view.show(field);
      if (i>=6 && readyFrame===null && !field.stale.size && detached.every(s=>s.mesh)) readyFrame=i;
      const t=now();
      waves.update(dt);
      water.uniforms.richTime.value+=dt;
      wet.capture(water,owner.time,i===119);
      times.water.push(now()-t);
      const p=now();
      solids.update(dt);
      debris.update(dt,floorAt,()=>-Infinity);
      history.capture(owner,i===119,i===119?0:i%4,4);
      times.simulation.push(now()-p);
    } else {
      const back=(i-119)*dt;
      history.play(owner,owner.time-back);
      wet.play(water,owner.time-back,back);
      times.rewind.push(now()-start);
    }
    texture.needsUpdate=true;
    blocks.count=pieces.length;
    for(let k=0;k<pieces.length;k++) blocks.setMatrixAt(k,matrix.compose(pieces[k].p,pieces[k].q,one));
    blocks.instanceMatrix.needsUpdate=true;
    const r=now();
    renderer.render(scene,camera);
    times.render.push(now()-r);
    times.work.push(now()-start);
    const stamp=await frame();
    times.frame.push(stamp-last);
    last=stamp;
  }
  const check = [field.standing(),pieces.length,land.tiles.size,round(land.at(45,18)),stats.visual,stats.full,stats.simple,round(waves.h[8256]),waves.gpu?.hits||0];
  if(check[0]!==5278||check[1]!==192||!(check[3]<-1)||!Number.isFinite(check[7])||stats.full+stats.simple+stats.visual!==4800)
    throw new Error('Fixture mismatch '+check);
  const missed=times.frame.filter(ms=>ms>16.8).length;
  waves.gpu?.dispose();
  texture.dispose();
  const rapier=solids.thread?.stats, indirect=debris.visual?.indirect?.draws;
  solids.clear();
  debris.dispose();
  blocks.dispose();
  if(readyFrame===null) throw new Error('Slab never finished');
  const worker=[view.jobs.completed,view.jobs.missed];
  works.dispose();
  for(const m of [blocks]) { m.geometry.dispose(); m.material.dispose(); }
  return {check,missed,readyFrame,worker,rapier,indirect,quiet:summary(quiet),terrain:terrain.map(round),...Object.fromEntries(Object.entries(times).map(([k,v])=>[k,summary(v)]))};
}

// Outside the timed region. A solid red chip must cover the background,
// disappear behind a nearer wall, then disappear when the clock branches.
async function checkLayer(renderer) {
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(60,960/540,.1,100);
  const pool=new VisualDebris(scene), red=new T.Color(1,0,0);
  for (let i=0;i<2048;i++) pool.add(new T.Vector3(0,0,-3),new T.Vector3(),1,red,0,'rock',-2,14);
  const wall=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({color:0x00ff00}));
  wall.position.z=-1;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const pixel=async()=>{
    renderer.render(scene,camera);
    if(renderer.programs) await Promise.all(renderer.programs.pending);
    renderer.render(scene,camera);
    ctx.drawImage(renderer.domElement,480,270,1,1,0,0,1,1);
    return [...ctx.getImageData(0,0,1,1).data];
  };
  const chip=await pixel();
  scene.add(wall);
  const occluded=await pixel();
  scene.remove(wall);
  pool.advance(1);
  pool.seek(1);
  pool.branch();
  const gone=await pixel(), draws=pool.indirect?.draws;
  pool.dispose(); wall.geometry.dispose(); wall.material.dispose();
  if (!chip[0] || chip[1] || !occluded[1] || occluded[0] || gone[0])
    throw new Error('Debris visibility failed '+JSON.stringify({chip,occluded,gone,draws}));
  return {chip,occluded,gone,draws};
}
