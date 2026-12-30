import { DUG } from '../world/land.js';
import { MEADOW, meadowView } from '../world/meadow.js';
import * as T from 'three';
import { compact, reduceDepth } from './visibility-shader.js';

const scratch=new T.Matrix4(), eye=new T.Vector3();
const WORDS=28, PAD=0xffffffff;
const up=n=>2**Math.ceil(Math.log2(Math.max(64,n)));
const countOf=g=>g.index?.count??g.attributes.position.count;

// Only known, opaque streams with conservative bounds. Never reorder
// transparency, level overlays, custom draw ranges, or effect passes.
export function candidate({o,m,group},camera) {
  if(!o.isMesh || m.transparent || !m.depthTest || !m.depthWrite || m.polygonOffset ||
      !m.colorWrite || group || o.renderOrder || o.geometry.drawRange.start ||
      o.geometry.drawRange.count!==Infinity) return -1;
  const g=o.geometry;
  if(g.isInstancedBufferGeometry) {
    if(!g.instanceCount) return -1;
    if(g.attributes.patchTile) return 9;
    if(g.attributes.tuft && g.attributes.rank) return 10;
    return -1;
  }
  if(o.isInstancedMesh) {
    if(!o.count || !(o.name==='debris'||o.name==='tree'||o.name==='furniture')) return -1;
    if(o.name==='debris' && o.count<32) return -1;
    return o.instanceColor?19:16;
  }
  if(!o.userData.occlusion || !g.boundingSphere || countOf(g)<192) return -1;
  // Near structures provide current depth for more distant structures.
  const r=g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis();
  const dist=eye.copy(g.boundingSphere.center).applyMatrix4(o.matrixWorld).distanceTo(camera);
  return dist>r+9?0:-1;
}

// Combine matching terrain plots into a single indirect draw. The CPU
// meshes stay independent so rewinding still swaps only changed plots.
export function planVisibility(opaque,camera,chips=false) {
  const jobs=[], solid=[], trees=new Map(), plots=new Map();
  let total=0, floats=0, vertices=0, rigid=0;
  for(const item of opaque) {
    const stride=candidate(item,camera);
    if(stride<0){solid.push(item);continue;}
    const {o,m}=item, g=o.geometry;
    const n=g.isInstancedBufferGeometry?g.instanceCount:stride?o.count:1;
    const ground=stride===9||stride===10;
    total+=n; floats+=(ground?9:stride)*n; vertices+=countOf(g)*n;
    if(!stride) rigid+=countOf(g);
    const job={item,stride,n};
    if(ground) {
      // A separate stream per flower, grass and terrain shape. Loop copies
      // never join a batch using another world transform.
      const key=m.id+':'+countOf(g), other=plots.get(key);
      if(other && other.item.o.matrixWorld.equals(o.matrixWorld)) {
        other.parts.push(g); other.n+=n; continue;
      }
      job.parts=[g]; plots.set(key,job);
    } else if(o.name==='tree') {
      const other=trees.get(g);
      if(other && other.item.m===m && other.stride===stride &&
        other.item.o.receiveShadow===o.receiveShadow && translations(other.item.o,o)) {
        other.trees.push(o); other.n+=n; continue;
      }
      job.trees=[o]; trees.set(g,job);
    }
    jobs.push(job);
  }
  // Avoid an MSAA store and depth reduction for a handful of small meshes.
  if(!jobs.length || (!chips && vertices<1200000 && total<20000 && rigid<180000)) return;
  if(total>64*65535 || floats>16777216 || jobs.length>262144) return;
  return {solid,jobs,total,floats,vertices};
}

function translations(a,b) {
  const x=a.matrixWorld.elements, y=b.matrixWorld.elements;
  for(let i=0;i<12;i++) if(x[i]!==+(i%5===0) || x[i]!==y[i]) return false;
  return true;
}

function pack(job,data,start) {
  const {item:{o},parts,n,stride}=job;
  if(stride===9 || stride===10) {
    for(const name of stride===9?patchNames:grassNames) {
      for(const g of parts) {
        const a=g.attributes[name].array;
        const size=g.instanceCount*g.attributes[name].itemSize;
        data.set(size===a.length?a:a.subarray(0,size),start); start+=size;
      }
    }
  } else if(job.trees) {
    const origin=o.matrixWorld.elements;
    let color=start+n*16;
    for(const tree of job.trees) {
      const at=tree.matrixWorld.elements;
      data.set(tree.instanceMatrix.array.subarray(0,tree.count*16),start);
      if(tree.instanceColor) {
        data.set(tree.instanceColor.array.subarray(0,tree.count*3),color);
        color+=tree.count*3;
      }
      for(let k=0;k<tree.count;k++,start+=16) {
        for(let i=12;i<15;i++) data[start+i]+=at[i]-origin[i];
      }
    }
  } else if(stride) {
    data.set(o.instanceMatrix.array.subarray(0,n*16),start);
    if(o.instanceColor) data.set(o.instanceColor.array.subarray(0,n*3),start+n*16);
  }
}

// Put slow-changing terrain and meadow streams first in the shared
// buffer. Their world matrices, depth test and compaction still run every
// frame. Only skip the upload for the unchanged prefix of the same arena.
const patchNames=['patchTile','color','soil'], grassNames=['tuft','look','rank'];
function groundStreams(jobs,cpu) {
  const saved=cpu.groundStreams ||= [];
  let next=0, start=0, clean=0;
  for(const job of jobs) {
    if(!job.parts) continue;
    job.base=start;
    const names=job.stride===9?patchNames:grassNames;
    let same=clean===start;
    const signature=saved[next] ||= [];
    let i=0;
    for(const g of job.parts) {
      if(signature[i]!==g.instanceCount) same=false;
      signature[i++]=g.instanceCount;
      for(const key of names) {
        const attr=g.attributes[key];
        if(signature[i]!==attr || signature[i+1]!==attr.version) same=false;
        signature[i++]=attr; signature[i++]=attr.version;
      }
    }
    if(signature.length!==i) { same=false; signature.length=i; }
    next++;
    if(!same) pack(job,cpu.src,start);
    start+=job.n*9;
    if(same) clean=start;
  }
  saved.length=next;
  cpu.clean=clean;
  return start;
}

export function packVisibility(plan,clip,cpu) {
  const {params,info,ids,src,args}=cpu;
  let dynamic=groundStreams(plan.jobs,cpu),slot=0;
  for(const [j,job] of plan.jobs.entries()) {
    const {item:{o},stride,n}=job, g=o.geometry, k=j*WORDS;
    scratch.multiplyMatrices(clip,o.matrixWorld).toArray(params,k);
    if(stride===9) {
      // All impact vertices move vertically in the live height texture.
      const t=g.attributes.position.array.at(-3);
      params.set([t/2,-8.5,t/2,0,t/2,11.5,t/2,0],k+16);
    } else if(stride===10) {
      // Tufts share shape, but each has an independent position and rank.
      const at=o.matrixWorld.elements;
      const lean=0.11+0.34*meadowView.meadowPush.value.filter(p=>p.w>0).length;
      const bend=g.userData?.meadowBend??1.5, height=g.userData?.meadowHeight??0.55;
      const width=0.25+bend*lean;
      params.set([at[12],at[13],at[14],0,width,height+bend*lean*lean,width,0],k+16);
    } else {
      if(!g.boundingSphere) g.computeBoundingSphere();
      const sphere=g.boundingSphere;
      sphere.center.toArray(params,k+16);
      params.fill(sphere.radius+(o.name==='tree'?1:0),k+20,k+23);
    }
    job.offset=j*20;
    if(!job.parts) {
      job.base=dynamic;
      pack(job,src,dynamic);
      dynamic+=n*stride;
    }
    const base=job.base;
    info.set([slot,n,base,stride],k+24);
    ids.fill(j,slot,slot+n);
    args.set([countOf(g),0,0,0,0],j*5);
    slot+=n;
  }
  ids.fill(PAD,slot,Math.ceil(slot/64)*64);
}

export function streamOffset({base,n,stride},name) {
  if(stride===9) {
    if(name==='patchTile') return base*4;
    if(name==='color') return (base+n*3)*4;
    if(name==='soil') return (base+n*6)*4;
  } else if(stride===10) {
    if(name==='tuft') return base*4;
    if(name==='look') return (base+n*4)*4;
    if(name==='rank') return (base+n*8)*4;
  } else if(stride) {
    if(name==='im0') return base*4;
    if(name==='instanceColor') return (base+n*16)*4;
  }
}

// One grow-only scratch arena per renderer. The queue orders all uploads
// before the draw that consumes them. No frame history or GPU readback.
export class Visibility {
  constructor(device,reduce,cull,resources) {
    this.d=device; this.reduce=reduce; this.cull=cull; this.resources=resources;
    this.field=new Float32Array(16);
    this.uniform=device.createBuffer({size:64,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  }
  static async open(d,resources) {
    d.pushErrorScope('validation');
    let pipelines,error;
    try {
      pipelines=await Promise.all([reduceDepth,compact].map(code=>d.createComputePipelineAsync({
        layout:'auto',compute:{module:d.createShaderModule({code})}})));
    } finally {error=await d.popErrorScope();}
    if(error) throw error;
    return new Visibility(d,...pipelines,resources);
  }
  storage(size,usage=0) {
    return this.d.createBuffer({size,usage:GPUBufferUsage.STORAGE|usage});
  }
  group(p,resources) {
    return this.d.createBindGroup({layout:p.getBindGroupLayout(0),
      entries:resources.map(([binding,resource])=>({binding,resource}))});
  }
  prepare(plan,depth,w,h) {
    const u=GPUBufferUsage;
    if(this.depth!==depth) {
      this.depth=depth;
      this.x=Math.ceil(w/32); this.y=Math.ceil(h/32);
      const cells=this.x*this.y;
      this.z?.destroy();
      this.z=this.storage(16+cells*65*4,u.COPY_DST);
      this.d.queue.writeBuffer(this.z,0,new Uint32Array([w,h,this.x*8,cells*64]));
      this.first=this.group(this.reduce,[[0,depth],[1,{buffer:this.z}]]);
      this.second=null;
    }
    const n=plan.jobs.length;
    if(!this.cpu || n>this.jobs || plan.total>this.total || plan.floats>this.floats) {
      this.jobs=up(Math.max(n,this.jobs||0));
      this.total=up(Math.max(plan.total,this.total||0));
      this.floats=up(Math.max(plan.floats,this.floats||0));
      const params=new Float32Array(this.jobs*WORDS);
      this.cpu={params,info:new Uint32Array(params.buffer),src:new Float32Array(this.floats),
        ids:new Uint32Array(this.total),args:new Uint32Array(this.jobs*5)};
      for(const b of this.buffers||[]) b.destroy();
      this.buffers=[this.storage(params.byteLength,u.COPY_DST),this.storage(this.total*4,u.COPY_DST),
        this.storage(this.floats*4,u.COPY_DST),this.storage(this.floats*4,u.VERTEX),
        this.storage(this.jobs*20,u.COPY_DST|u.INDIRECT)];
      this.second=null;
    }
    const ground=this.resources.image(DUG.dugMap.value);
    if(ground!==this.ground) {this.ground=ground;this.second=null;}
    this.second ||= this.group(this.cull,[...this.buffers.map((buffer,i)=>[i,{buffer}]),
      [5,{buffer:this.uniform}],[6,ground.view],[7,ground.sampler],[8,{buffer:this.z}]]);
    DUG.dugGrid.value.toArray(this.field);
    DUG.dugView.value.toArray(this.field,4);
    meadowView.meadowEye.value.toArray(this.field,8);
    this.field[11]=DUG.dugOn.value;
    this.field[12]=meadowView.meadowFar.value;
    this.field[13]=MEADOW.thin;
    this.d.queue.writeBuffer(this.uniform,0,this.field);
  }
  encode(encoder,plan,clip,depth,w,h) {
    this.prepare(plan,depth,w,h);
    packVisibility(plan,clip,this.cpu);
    const {params,ids,src,args}=this.cpu;
    const [records,indices,data,,draws]=this.buffers;
    const q=this.d.queue, n=plan.jobs.length;
    q.writeBuffer(records,0,params,0,n*WORDS);
    q.writeBuffer(indices,0,ids,0,Math.ceil(plan.total/64)*64);
    const clean=this.cpu.clean;
    if(plan.floats>clean) q.writeBuffer(data,clean*4,src,clean,plan.floats-clean);
    q.writeBuffer(draws,0,args,0,n*5);
    const pass=encoder.beginComputePass();
    pass.setPipeline(this.reduce); pass.setBindGroup(0,this.first);
    pass.dispatchWorkgroups(this.x,this.y);
    pass.setPipeline(this.cull); pass.setBindGroup(0,this.second);
    pass.dispatchWorkgroups(Math.ceil(plan.total/64));
    pass.end();
  }
}
