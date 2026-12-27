import * as T from 'three';
import { compiler } from './gpu-compiler.js';
import { Programs, writeFields } from './gpu-programs.js';
import { Resources } from './gpu-resources.js';
import { activePools, directLayer } from '../world/indirect.js';
import { loadRubbleGPU } from '../world/rubble-gpu.js';

const AA=4;
const compare=(a,b)=>a.order-b.order||a.o.renderOrder-b.o.renderOrder||a.batch-b.batch||a.z-b.z||a.o.id-b.o.id;

function lighting(lights,v) {
  v.ambient.set(0); v.skyLight.set(0); v.groundLight.set(0); v.sunColor.set(0);
  v.lampColor.set(0,0,0,0);
  v.spotCount=0;
  let sun;
  for(const l of lights) {
    const c=l.color, power=l.intensity;
    if(l.isAmbientLight) v.ambient.copy(c).multiplyScalar(power);
    if(l.isHemisphereLight) {
      v.skyLight.copy(c).multiplyScalar(power);
      v.groundLight.copy(l.groundColor).multiplyScalar(power);
    }
    if(l.isDirectionalLight) {
      sun=l;
      v.sunColor.copy(c).multiplyScalar(power);
      v.sunDir.setFromMatrixPosition(l.matrixWorld).sub(v.tmp.setFromMatrixPosition(l.target.matrixWorld)).normalize();
    }
    if(l.isSpotLight && power>0 && v.spotCount<2) {
      const i=v.spotCount++, p=v.tmp.setFromMatrixPosition(l.matrixWorld);
      v.spotFrom[i].set(p.x,p.y,p.z,l.distance||1e6);
      v.spotColor[i].set(c.r*power,c.g*power,c.b*power,l.decay);
      p.sub(v.spotTarget.setFromMatrixPosition(l.target.matrixWorld)).normalize();
      v.spotDir[i].set(p.x,p.y,p.z,Math.cos(l.angle));
      v.spotInner.setComponent(i,Math.cos(l.angle*(1-l.penumbra)));
    }
    if(l.isPointLight) {
      const p=v.tmp.setFromMatrixPosition(l.matrixWorld);
      v.lamp.set(p.x,p.y,p.z,l.distance||1e6);
      v.lampColor.set(c.r*power,c.g*power,c.b*power,l.decay);
    }
  }
  return sun;
}

export async function openGPU(fallback) {
  let device;
  try {
    const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
    if(!adapter || adapter.info?.isFallbackAdapter) return;
    const format=navigator.gpu.getPreferredCanvasFormat();
    const compile=await compiler();
    device=await adapter.requestDevice({requiredFeatures:adapter.features.has('float32-filterable')?['float32-filterable']:[],
      requiredLimits:{maxVertexBuffers:adapter.limits.maxVertexBuffers,maxInterStageShaderVariables:adapter.limits.maxInterStageShaderVariables}});
    const r=new GameRenderer(device,format,compile,fallback);
    r.chips=await directLayer(device,format,AA).catch(e=>{console.warn('Direct chips unavailable',e);});
    void loadRubbleGPU(device);
    return r;
  } catch(e) {
    device?.destroy();
    console.warn('WebGPU unavailable',e);
  }
}

class GameRenderer {
  constructor(device,format,compile,fallback) {
    this.device=device; this.format=format; this.fallback=fallback;
    this.adapter=device.adapterInfo?.description||device.adapterInfo?.architecture;
    this.domElement=document.createElement('canvas');
    this.context=this.domElement.getContext('webgpu');
    this.context.configure({device,format,alphaMode:'opaque'});
    this.isWebGPURenderer=true;
    this.xr=Object.assign(new T.EventDispatcher(),{isPresenting:false,getSession:()=>null,
      setReferenceSpaceType(){},getController:()=>new T.Group(),getControllerGrip:()=>new T.Group()});
    this.info={render:{frame:0,calls:0,indirect:0}};
    this.debug={};
    this.outputColorSpace=T.SRGBColorSpace;
    this.capabilities={maxVertexTextures:16};
    this.shadowMap={enabled:false,autoUpdate:true,needsUpdate:true};
    this.autoClear=true;
    this.ratio=1;
    this.errors=[];
    this.resources=new Resources(device);
    this.programs=new Programs(this,compile);
    this.screen=new T.Texture();
    this.shadow=new T.Texture();
    this.shadow.magFilter=this.shadow.minFilter=T.NearestFilter;
    this.frustum=new T.Frustum();
    this.clip=new T.Matrix4();
    this.target=null;
    this.values={ambient:new T.Color(),skyLight:new T.Color(),groundLight:new T.Color(),sunColor:new T.Color(),
      sunDir:new T.Vector3(),tmp:new T.Vector3(),lamp:new T.Vector4(),lampColor:new T.Vector4(),
      spotFrom:[new T.Vector4(),new T.Vector4()],spotColor:[new T.Vector4(),new T.Vector4()],
      spotDir:[new T.Vector4(),new T.Vector4()],spotTarget:new T.Vector3(),spotInner:new T.Vector2(),
      cameraPosition:new T.Vector3(),outputSize:new T.Vector2(),fogColor:new T.Color(),emissive:new T.Color(),
      spriteInfo:new T.Vector4(),shadowInfo:new T.Vector4(),shadeTex:this.shadow};
    this.identity=new T.Matrix3();
    this.dynamic=new Uint32Array(1);
    this.passId=0;
    this.list=[];
    this.allocate(4194304);
    device.addEventListener('uncapturederror',e=>this.fail(e.error));
    device.lost.then(e=>{if(!this.gl) this.fail(e.message||'Device lost');});
  }
  allocate(size) {
    this.data=new Float32Array(size/4);
    this.ints=new Int32Array(this.data.buffer);
    this.storage?.destroy();
    this.storage=this.device.createBuffer({size:size+65536,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
    this.group=this.device.createBindGroup({layout:this.programs.records,entries:[{binding:0,resource:{buffer:this.storage,size:65536}}]});
  }
  fail(e) {
    if(this.errors.length<8) {
      this.errors.push(String(e?.message||e).slice(0,600));
      console.warn('WebGPU renderer',e);
    }
  }
  // Preserve pointer lock, listeners, scene state and the in-memory game
  // if the device is lost or a driver rejects a material.
  recover() {
    const gl=this.gl=this.fallback();
    gl.setPixelRatio(this.ratio);
    gl.setSize(this.w,this.h);
    Object.assign(gl.shadowMap,this.shadowMap,{needsUpdate:true});
    Object.assign(gl.domElement.style,{position:'absolute',inset:0,pointerEvents:'none'});
    this.domElement.before(gl.domElement);
    this.domElement.style.opacity=0;
    this.context.unconfigure();
    this.device.destroy();
    this.isWebGPURenderer=false;
  }
  setPixelRatio(n) {this.ratio=n; this.gl?.setPixelRatio(n);}
  setSize(w,h) {
    this.w=w; this.h=h;
    const c=this.domElement;
    c.width=Math.max(1,Math.floor(w*this.ratio)); c.height=Math.max(1,Math.floor(h*this.ratio));
    c.style.width=w+'px'; c.style.height=h+'px';
    this.gl?.setSize(w,h);
  }
  getDrawingBufferSize(out) {return out.set(this.domElement.width,this.domElement.height);}
  setRenderTarget(t) {this.target=t;}
  getRenderTarget() {return this.target;}
  setAnimationLoop(fn) {
    cancelAnimationFrame(this.next);
    const tick=t=>{this.next=requestAnimationFrame(tick);fn(t);};
    if(fn) this.next=requestAnimationFrame(tick);
  }
  get idle() {return !this.programs.pending.size;}
  ahead(samples) {this.compile(samples);}
  look() {}
  compile(scene) {
    if(this.gl || this.errors.length) return;
    scene.traverse(o=>{
      if(!o.geometry||!o.material) return;
      for(const m of Array.isArray(o.material)?o.material:[o.material]) {
        try {this.programs.get(o,m,this.format,AA,!!o.receiveShadow,false);}
        catch { /* Some pre-warm samples omit per-instance attributes. Retry at draw. */ }
      }
    });
  }
  async compileAsync(scene) {this.compile(scene);await Promise.all(this.programs.pending);}
  render(scene,camera) {
    if(!this.gl && !this.errors.length) {
      try {this.frame(scene,camera);return;} catch(e) {this.fail(e);}
    }
    if(!this.gl) this.recover();
    this.gl.autoClear=this.autoClear;
    this.gl.setRenderTarget(this.target);
    if(this.shadowMap.needsUpdate) this.gl.shadowMap.needsUpdate=true;
    this.gl.render(scene,camera);
    this.shadowMap.needsUpdate=false;
  }
  frame(scene,camera) {
    if(scene.matrixWorldAutoUpdate!==false) scene.updateMatrixWorld();
    if(!camera.parent) camera.updateMatrixWorld();
    const lights=[];
    scene.traverseVisible(o=>{
      if(o.isLOD && o.autoUpdate) o.update(camera);
      if(o.isLight && o.layers.test(camera.layers)) lights.push(o);
    });
    const v=this.values;
    const sun=lighting(lights,v);
    const sm=this.shadowMap;
    this.hasShadow=!!(sm.enabled && sun?.castShadow);
    if(this.hasShadow) {
      const s=sun.shadow;
      if(sm.needsUpdate || sm.autoUpdate || !this.resources.images.has(this.shadow)) {
        s.updateMatrices(sun);
        this.pass(scene,s.camera,this.shadow,s.mapSize.x,s.mapSize.y,true);
        sm.needsUpdate=!this.idle;
      }
      v.lightFrom=s.matrix;
      v.shadowInfo.set(s.bias,s.normalBias,1/s.mapSize.x,s.intensity);
    }
    const t=this.target;
    this.pass(scene,camera,t?.texture||this.screen,t?.width||this.domElement.width,t?.height||this.domElement.height,false);
    this.info.render.frame++;
  }
  pass(scene,camera,texture,w,h,depth) {
    const main=texture===this.screen;
    const count=main?AA:1, format=depth?'rgba16float':main?this.format:'rgba8unorm';
    const target=this.resources.target(texture,w,h,format,count);
    const v=this.values;
    v.viewMatrix=camera.matrixWorldInverse; v.projectionMatrix=camera.projectionMatrix;
    v.cameraPosition.setFromMatrixPosition(camera.matrixWorld);
    v.outputSize.set(w,h);
    v.fogNear=scene.fog?.near??1e6; v.fogFar=scene.fog?.far??2e6;
    if(scene.fog) v.fogColor.copy(scene.fog.color).convertLinearToSRGB();
    this.clip.multiplyMatrices(v.projectionMatrix,v.viewMatrix);
    this.frustum.setFromProjectionMatrix(this.clip);
    const pools=main && this.chips && !this.disableIndirect?activePools(scene,camera):[];
    const opaque=[], transparent=[], frustum=this.frustum;
    let used=0;
    const visit=(o,order)=>{
      if(!o.visible) return;
      if(o.layers.test(camera.layers)) {
        if(o.isGroup) order=o.renderOrder;
        if(o.material && o.geometry && (!depth||o.castShadow) && !pools.some(p=>p.mesh===o) &&
          (!o.frustumCulled || (o.isSprite?frustum.intersectsSprite(o):frustum.intersectsObject(o)))) {
          const add=(m,group)=>{
            if(!m?.visible) return;
            const z=v.tmp.setFromMatrixPosition(o.matrixWorld).applyMatrix4(this.clip).z;
            const entry=this.list[used]||={};
            used++;
            entry.o=o; entry.m=depth&&o.customDepthMaterial||m; entry.group=group; entry.order=order;
            entry.batch=m.transparent?0:m.id; entry.z=m.transparent?-z:z;
            (m.transparent?transparent:opaque).push(entry);
          };
          if(Array.isArray(o.material)) {
            for(const group of o.geometry.groups) add(o.material[group.materialIndex],group);
          } else add(o.material,null);
        }
      }
      for(const child of o.children) visit(child,order);
    };
    visit(scene,0);
    opaque.sort(compare); transparent.sort(compare);
    const clear=depth||this.autoClear;
    const bg=scene.background?.isColor?scene.background.clone().convertLinearToSRGB():new T.Color(0);
    const color={view:target.view,clearValue:depth?[1,1,1,1]:[bg.r,bg.g,bg.b,1],loadOp:clear?'clear':'load',storeOp:'store'};
    if(main) color.resolveTarget=this.context.getCurrentTexture().createView();
    const encoder=this.device.createCommandEncoder();
    if(pools.length) this.chips.encode(encoder,pools,camera,scene);
    const pass=encoder.beginRenderPass({colorAttachments:[color],depthStencilAttachment:{view:target.depth,
      depthLoadOp:clear?'clear':'load',depthClearValue:1,depthStoreOp:'store'}});
    v.passId=++this.passId;
    this.lastTextures=null;
    this.offset=0;
    this.info.render.calls=0;
    this.pipeline=null;
    const draw=item=>{
      this.draw(item,pass,scene,camera,format,count,depth);
      item.o=item.m=item.group=null;
    };
    for(const item of opaque) draw(item);
    if(pools.length) {
      this.chips.drawPools(pass,pools);
      this.info.render.indirect+=pools.length;
      this.pipeline=null;
      this.lastTextures=null;
    }
    for(const item of transparent) draw(item);
    pass.end();
    if(this.offset>this.data.byteLength) {
      this.allocate(this.offset*2);
      return this.pass(scene,camera,texture,w,h,depth);
    }
    if(this.offset) this.device.queue.writeBuffer(this.storage,0,this.data,0,this.offset/4);
    this.device.queue.submit([encoder.finish()]);
  }
  draw({o,m,group},pass,scene,camera,format,count,depth) {
    const g=o.geometry, range=g.drawRange;
    const first=Math.max(range.start,group?.start||0);
    const n=Math.min(g.index?.count??g.attributes.position?.count??0,range.start+range.count,
      group?group.start+group.count:Infinity)-first;
    if(n<=0) return;
    if(!depth) o.onBeforeRender(this,scene,camera,g,m,group);
    const instances=o.isInstancedMesh?o.count:g.isInstancedBufferGeometry?g.instanceCount:1;
    const shade=!depth && this.hasShadow && !!o.receiveShadow;
    let p;
    try {p=this.programs.get(o,m,format,count,shade,depth);}
    catch(e) {
      const error=[o.name,m.type,m.customProgramCacheKey().slice(0,50),e.message].join(' ');
      if(!this.errors.includes(error.slice(0,600))) this.fail(error);
      return;
    }
    if(instances>0 && p.item.pipeline) {
      const offset=this.offset;
      this.offset+=p.size;
      if(this.offset<=this.data.byteLength) {
        if(this.pipeline!==p.item.pipeline) pass.setPipeline(this.pipeline=p.item.pipeline);
        const v=this.values;
        v.modelMatrix=o.matrixWorld;
        v.modelViewMatrix=o.modelViewMatrix.multiplyMatrices(v.viewMatrix,v.modelMatrix);
        v.normalMatrix=o.normalMatrix.getNormalMatrix(v.modelViewMatrix);
        if(p.recordPass!==this.passId) {
          v.diffuse=m.color; v.opacity=m.opacity; v.alphaTest=m.alphaTest;
          v.specular=m.specular; v.shininess=m.shininess;
          v.roughness=m.roughness; v.metalness=m.metalness;
          if(m.emissive) v.emissive.copy(m.emissive).multiplyScalar(m.emissiveIntensity);
          else v.emissive.set(0);
          v.map=m.map; v.alphaMap=m.alphaMap;
          const tex=m.map||m.alphaMap;
          if(tex?.matrixAutoUpdate) tex.updateMatrix();
          v.mapTransform=tex?.matrix||this.identity;
        }
        if(o.isSprite) v.spriteInfo.set(o.center.x,o.center.y,Math.cos(m.rotation),Math.sin(m.rotation));
        if(o.isPoints) v.spriteInfo.set(m.size*this.ratio,m.sizeAttenuation?v.outputSize.y*.5:0,0,0);
        writeFields(this.data,this.ints,offset/4,p,v);
        this.resources.track(g);
        if(o.isInstancedMesh) this.resources.track(o);
        this.programs.bind(pass,p,o,v);
        this.dynamic[0]=offset;
        pass.setBindGroup(0,this.group,this.dynamic,0,1);
        if(o.isPoints) pass.draw(6,n,0,first);
        else if(g.index) {
          const index=this.resources.buffer(g.index,true);
          pass.setIndexBuffer(index.buffer,index.type);
          pass.drawIndexed(n,instances,first);
        } else pass.draw(n,instances,first);
        this.info.render.calls++;
      }
    }
    if(!depth) o.onAfterRender(this,scene,camera,g,m,group);
  }
}
