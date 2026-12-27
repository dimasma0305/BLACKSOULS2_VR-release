import * as THREE from 'three';
import { DUG } from './land.js';
import { FX } from './worldfx.js';
import { directChips } from './indirect-chips.js';

export const visualPools=new Set();
const clip=new THREE.Matrix4();
const reset=new Uint32Array([12,0,0,0]);

// Compaction and geometry share the main command encoder and depth attachment.
class IndirectLayer {
  constructor(device,direct) {
    this.direct=direct;
    this.device=device;
    this.sampler=device.createSampler({minFilter:'linear',magFilter:'linear',addressModeU:'repeat',addressModeV:'repeat'});
    this.lake=device.createBuffer({size:128*128*16,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
    this.format=direct.format;
    this.ready=this.prepare();
  }
  async prepare() {
    const d=this.device;
    let error;
    d.pushErrorScope('validation');
    try {
      const module=d.createShaderModule({code:directChips});
      const [compute,draw]=await Promise.all([
        d.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'cull'}}),
        d.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vertex'},
          fragment:{module,entryPoint:'fragment',targets:[{format:this.format}]},
          multisample:{count:this.direct.count},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'}})
      ]);
      this.compute=compute; this.draw=draw;
    } finally {
      error=await d.popErrorScope();
    }
    if (error) throw error;
  }
  surfaces(p) {
    const t=DUG.dugMap.value, d=this.device;
    if (t!==this.source) {
      this.ground?.destroy(); this.source=t; this.version=-1;
      this.ground=d.createTexture({size:[t.image.width,t.image.height],format:'rgba16float',
        usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST});
    }
    if (t.version!==this.version) {
      d.queue.writeTexture({texture:this.ground},t.image.data,{bytesPerRow:t.image.width*8},[t.image.width,t.image.height]);
      this.version=t.version;
    }
    const water=p.lakeGrid.value;
    if (p.hasLake.value && (this.water!==water || this.wVersion!==water.version)) {
      d.queue.writeBuffer(this.lake,0,water.image.data);
      this.water=water; this.wVersion=water.version;
    }
  }
  create(p) {
    const d=this.device, u=GPUBufferUsage;
    const storage=(size,flags=0)=>d.createBuffer({size,usage:u.STORAGE|flags});
    const uniforms=d.createBuffer({size:160,usage:u.UNIFORM|u.COPY_DST});
    const src=storage(p.capacity*80,u.COPY_DST), list=storage(p.capacity*48), args=storage(16,u.INDIRECT|u.COPY_DST);
    const group=d.createBindGroup({layout:this.draw.getBindGroupLayout(0),
      entries:[{binding:0,resource:{buffer:uniforms}},{binding:7,resource:{buffer:list}}]});
    return {stage:this,group,src,list,args,uniforms,params:new Float32Array(40),data:new Float32Array(p.capacity*20),
      draws:0,dispose(){for(const b of [uniforms,src,list,args]) b.destroy();}};
  }
  upload(p,camera,scene) {
    if (p.indirect?.stage!==this) { p.indirect?.dispose(); p.indirect=this.create(p); }
    const b=p.indirect, d=this.device;
    if (b.ground!==this.ground) {
      b.ground=this.ground;
      b.compute=d.createBindGroup({layout:this.compute.getBindGroupLayout(0),entries:[
        ...[b.uniforms,b.src,b.list,b.args].map((buffer,binding)=>({binding,resource:{buffer}})),
        {binding:4,resource:this.ground.createView()},{binding:5,resource:this.sampler},{binding:6,resource:{buffer:this.lake}}]});
    }
    const a=b.params,n=p.geometry.instanceCount;
    clip.toArray(a);
    a[16]=p.clock.value; a[17]=n; a[18]=DUG.dugOn.value; a[19]=p.hasLake.value;
    DUG.dugGrid.value.toArray(a,20); DUG.dugView.value.toArray(a,24);
    p.lakeAt.value.toArray(a,28);
    a[30]=1+Math.max(camera.projectionMatrix.elements[0],camera.projectionMatrix.elements[5]);
    a[32]=scene.fog?.near??1e6; a[33]=scene.fog?.far??2e6;
    scene.fog?.color.toArray(a,36);
    d.queue.writeBuffer(b.uniforms,0,a);
    d.queue.writeBuffer(b.args,0,reset);
    if (p.version!==b.version) {
      const {launch,flight,shape,surface,pigment}=p.geometry.attributes;
      for (let i=0;i<n;i++) {
        const j=i*20;
        for (let k=0;k<4;k++) {
          b.data[j+k]=launch.array[i*4+k]; b.data[j+4+k]=flight.array[i*4+k];
          b.data[j+8+k]=shape.array[i*4+k]; b.data[j+12+k]=surface.array[i*4+k];
        }
        for(let k=0;k<3;k++) b.data[j+16+k]=pigment.array[i*3+k];
      }
      d.queue.writeBuffer(b.src,0,b.data,0,n*20);
      b.version=p.version;
    }
  }
  encode(encoder,pools,camera,scene) {
    this.surfaces(pools[0]);
    camera.updateWorldMatrix(true,false);
    clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    const c=encoder.beginComputePass();
    c.setPipeline(this.compute);
    for(const p of pools) {
      this.upload(p,camera,scene);
      c.setBindGroup(0,p.indirect.compute);
      c.dispatchWorkgroups(Math.ceil(p.geometry.instanceCount/64));
    }
    c.end();
  }
  drawPools(r,pools) {
    r.setPipeline(this.draw);
    for (const p of pools) {
      r.setBindGroup(0,p.indirect.group);
      r.drawIndirect(p.indirect.args,0);
      p.indirect.draws++;
    }
  }
}

export async function directLayer(device,format,count) {
  const layer=new IndirectLayer(device,{format,count});
  await layer.ready;
  return layer;
}

export function activePools(scene,camera) {
  if(FX.bsRing.value.w || !camera.isPerspectiveCamera || !visualPools.size) return [];
  let total=0;
  const pools=[];
  for (const p of visualPools) {
    if (!p.mesh.visible || !p.geometry.instanceCount || !camera.layers.test(p.mesh.layers)) continue;
    let parent=p.mesh.parent;
    while (parent && parent!==scene && parent.visible) parent=parent.parent;
    if (parent!==scene) continue;
    total+=p.geometry.instanceCount; pools.push(p);
  }
  return total>=2048?pools:[];
}
