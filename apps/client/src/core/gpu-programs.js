import { streamOffset } from './gpu-visibility.js';
import * as T from 'three';
import { lower } from './gpu-compiler.js';
import { materialSource } from './gpu-material.js';

const dimensions={sampler2D:'2d',sampler3D:'3d',sampler2DArray:'2d-array'};
function blend(m) {
  if(m.blending===T.NoBlending || (!m.transparent && m.blending===T.NormalBlending)) return;
  const srcFactor=m.premultipliedAlpha||m.blendSrc===T.OneFactor?'one':'src-alpha';
  const dstFactor=m.blending===T.AdditiveBlending||m.blendDst===T.OneFactor?'one':'one-minus-src-alpha';
  return {color:{srcFactor,dstFactor},alpha:{srcFactor:'one',dstFactor}};
}
// Generic WebGL attribute value on cut geometry (e.g. tree sway).
const zero=new T.Float32BufferAttribute([0,0,0,1],4);
const attribute=(o,name)=>name==='im0'?o.instanceMatrix:name==='instanceColor'?o.instanceColor:o.geometry.attributes[name];

export function inputs(o,attrs) {
  const names=[], buffers=[];
  for(const [shaderLocation,{name,width}] of attrs.entries()) {
    const col=/^im[123]$/.test(name);
    if(!col) {
      const a=attribute(o,name);
      names.push(name);
      buffers.push({arrayStride:a?4*a.itemSize:0,stepMode:a?.isInstancedBufferAttribute||o.isPoints?'instance':'vertex',attributes:[]});
    }
    buffers.at(-1).attributes.push({shaderLocation,offset:col?16*Number(name[2]):0,format:width===1?'float32':'float32x'+width});
  }
  return {names,buffers};
}

export class Programs {
  constructor(renderer,compile) {
    this.renderer=renderer;
    this.compile=compile;
    this.d=renderer.device;
    this.cache=new WeakMap();
    this.shapes=new WeakMap();
    this.layoutsByShape=new Map();
    this.stages=new Map();
    this.modules=new Map();
    this.layouts=new Map();
    this.pipelines=new Map();
    this.pending=new Set();
    this.vertexBuffers=[];
    this.records=this.d.createBindGroupLayout({entries:[{binding:0,visibility:3,
      buffer:{type:'read-only-storage',hasDynamicOffset:true}}]});
  }
  module(code) {
    if(!this.modules.has(code)) this.modules.set(code,{module:this.d.createShaderModule({code}),id:this.modules.size});
    return this.modules.get(code);
  }
  layout(types) {
    const key=types.join();
    if(!this.layouts.has(key)) {
      const entries=types.flatMap((viewDimension,i)=>[
        {binding:2*i,visibility:3,texture:{viewDimension}},{binding:2*i+1,visibility:3,sampler:{}}]);
      const textures=this.d.createBindGroupLayout({entries});
      const layout=this.d.createPipelineLayout({bindGroupLayouts:[this.records,textures]});
      this.layouts.set(key,{textures,layout});
    }
    return this.layouts.get(key);
  }
  get(o,m,format,count,shade,depth) {
    let versions=this.cache.get(m);
    if(!versions || versions.version!==m.version) {
      versions=new Map(); versions.version=m.version; this.cache.set(m,versions);
    }
    const g=o.geometry, a=g.attributes;
    const flipped=o.matrixWorld.determinant()<0;
    let shape=this.shapes.get(g);
    if(!shape) {
      // Intern vertex layouts once. Avoid string construction and hashing
      // for every chunk in each main, reflection and shadow pass.
      const signature=Object.keys(a).map(k=>k+':'+a[k].itemSize+(a[k].isInstancedBufferAttribute?'i':'')).join();
      shape=this.layoutsByShape.get(signature);
      if(!shape) this.layoutsByShape.set(signature,shape=this.layoutsByShape.size+1);
      this.shapes.set(g,shape);
    }
    // Avoid rebuilding a long string key for every fragment of a house.
    const mask=+shade | +depth<<1 | +flipped<<2 | !!o.isInstancedMesh<<3 | !!o.instanceColor<<4 |
      !!o.isSprite<<5 | !!o.isPoints<<6 | !!o.isLine<<7 | !!m.map<<8 | !!m.alphaMap<<9 | m.side<<10 |
      +m.transparent<<12 | +m.depthTest<<13 | +m.depthWrite<<14 | +o.isLineSegments<<15 | (count===4?65536:0);
    const prepass=depth===2;
    let variants=versions.get(format);
    if(!variants) versions.set(format,variants=new Map());
    // Bits 0..16 are the material/geometry mask, 17 and 18 distinguish
    // early depth and alpha clipping. Keep shape arithmetic above 32 bits.
    const key=shape*524288+mask+(prepass?131072:0)+(m.alphaTest>0?262144:0);
    const cached=variants.get(key);
    if(cached) return cached;
    // Only the closed, opaque masonry material has no vertex deformation,
    // texture cutouts or stage masks. Use the same position calculation.
    const source=depth && m.userData.solidMasonry ? {
      uniforms:{},vertex:'uniform mat4 modelViewMatrix,projectionMatrix; attribute vec3 position; void main(){vec4 mvPosition=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mvPosition;}',
      fragment:'void main(){gl_FragColor=vec4(1.);}',
    } : materialSource(o,m,this.renderer,shade);
    source.depth=depth;
    // Many cut fragments create fresh Three materials with identical code.
    // Cache the lowered stage, keeping live uniform references per material.
    const code=+depth+source.vertex+'|'+source.fragment;
    if(!this.stages.has(code)) this.stages.set(code,lower(source,this.compile));
    const stage=this.stages.get(code);
    if(stage.size>65536) throw new Error('Draw record too large');
    const vs=this.module(stage.vs),fs=this.module(stage.fs);
    const types=stage.textures.map(([,type])=>dimensions[type]);
    const {textures,layout}=this.layout(types);
    const {names,buffers}=inputs(o,stage.attrs);
    const topology=o.isLineSegments?'line-list':o.isLine?'line-strip':'triangle-list';
    const primitive={topology,frontFace:flipped?'cw':'ccw',
      cullMode:m.side===T.DoubleSide||o.isLine||o.isPoints?'none':(m.side===T.BackSide)!==(!!depth && !prepass)?'front':'back'};
    if(topology==='line-strip' && g.index) primitive.stripIndexFormat=g.index.array instanceof Uint32Array?'uint32':'uint16';
    const target={format,blend:depth?undefined:blend(m),writeMask:prepass?0:m.colorWrite||depth?15:0};
    const depthStencil={format:'depth24plus',depthWriteEnabled:depth||m.depthWrite,
      depthCompare:depth||m.depthTest?'less-equal':'always',
      depthBias:m.polygonOffset?Math.round(m.polygonOffsetUnits):0,depthBiasSlopeScale:m.polygonOffset?m.polygonOffsetFactor:0};
    const multisample={count,alphaToCoverageEnabled:count>1&&m.alphaToCoverage};
    const id=JSON.stringify([vs.id,fs.id,buffers,primitive,target,depthStencil,multisample]);
    if(!this.pipelines.has(id)) {
      const item={};
      this.pipelines.set(id,item);
      const task=this.d.createRenderPipelineAsync({label:m.type+' '+m.customProgramCacheKey().slice(0,64),layout,
        vertex:{module:vs.module,entryPoint:'main',buffers},fragment:{module:fs.module,entryPoint:'main',targets:[target]},
        primitive,depthStencil,multisample}).then(p=>{item.pipeline=p;})
        .catch(e=>this.renderer.fail(e)).finally(()=>this.pending.delete(task));
      this.pending.add(task);
    }
    const program={...stage,names,types,layout:textures,uniforms:source.uniforms,item:this.pipelines.get(id),bound:[]};
    // Only transforms and sprite geometry vary between objects wearing
    // one material in a pass. Copy the rest from its first packed record.
    program.fields=stage.fields.map(f=>({...f,uniform:source.uniforms[f.name]}));
    program.perDraw=program.fields.filter(f=>['modelMatrix','modelViewMatrix','normalMatrix','spriteInfo'].includes(f.name));
    variants.set(key,program);
    return program;
  }
  bind(pass,program,o,values,job) {
    const resources=this.renderer.resources;
    // Adjacent draws often share a mesh. Bind each slot only when its
    // buffer changes. Compacted streams carry their own byte offsets.
    const buffers=this.vertexBuffers;
    if(this.pass!==pass) {
      this.pass=pass;
      buffers.length=0;
      this.index=null;
    }
    for(let i=0;i<program.names.length;i++) {
      const off=job && streamOffset(job,program.names[i]);
      if(off!==undefined){
        buffers[i]=null;
        pass.setVertexBuffer(i,this.renderer.visibility.buffers[3],off);
        continue;
      }
      const a=attribute(o,program.names[i])||zero;
      const buffer=resources.buffer(a).buffer;
      if(buffers[i]!==buffer) pass.setVertexBuffer(i,buffers[i]=buffer);
    }
    if(program.passId!==this.renderer.passId) {
      this.bindTextures(program,values);
      program.passId=this.renderer.passId;
    }
    if(program.group!==this.renderer.lastTextures) {
      pass.setBindGroup(1,program.group);
      this.renderer.lastTextures=program.group;
    }
  }
  bindTextures(program,values) {
    const resources=this.renderer.resources;
    let dirty=!program.group;
    for(let i=0;i<program.textures.length;i++) {
      const name=program.textures[i][0];
      const entry=resources.image(program.uniforms[name]?.value??values[name],program.types[i]);
      if(entry!==program.bound[i]) {dirty=true; program.bound[i]=entry;}
    }
    if(dirty) program.group=this.d.createBindGroup({layout:program.layout,entries:program.bound.flatMap((entry,i)=>[
      {binding:2*i,resource:entry.view},{binding:2*i+1,resource:entry.sampler}])});
  }
}

// std430 packs vec3 followed by a scalar, but matrix columns stride four words.
export function writeFields(floats,ints,base,program,values) {
  const repeat=program.recordPass===values.passId && values.passId!==undefined;
  if(repeat) floats.copyWithin(base,program.record,program.record+program.size/4);
  else {program.record=base; program.recordPass=values.passId;}
  for(const f of repeat?program.perDraw:program.fields) {
    const v=f.uniform?.value??values[f.name];
    const at=base+f.offset;
    if(v==null) {floats.fill(0,at,at+f.n*f.stride);continue;}
    if(f.type==='int'||f.type==='bool') {ints[at]=+v;continue;}
    if(!f.array && f.size===1) {floats[at]=v;continue;}
    if(f.array && typeof v[0]==='number' && f.size===f.stride) {floats.set(v,at);continue;}
    for(let j=0;j<f.n;j++) {
      const p=at+j*f.stride, x=f.array?v[j]:v;
      if(x?.isMatrix3) {
        for(let k=0;k<9;k++) floats[p+k+Math.floor(k/3)]=x.elements[k];
      } else if(x?.toArray) x.toArray(floats,p);
      else if(f.size===1) floats[p]=x||0;
      else if(f.array) for(let k=0;k<f.size;k++) floats[p+k]=v[j*f.size+k]||0;
      else floats.set(x,p);
    }
  }
}
