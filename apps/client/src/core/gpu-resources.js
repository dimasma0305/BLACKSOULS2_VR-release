import * as T from 'three';

const address=x=>x===T.RepeatWrapping?'repeat':x===T.MirroredRepeatWrapping?'mirror-repeat':'clamp-to-edge';
const filter=x=>[T.NearestFilter,T.NearestMipmapNearestFilter,T.NearestMipmapLinearFilter].includes(x)?'nearest':'linear';

// Geometry can share attributes (especially instanced geometry). Releasing a
// shared buffer invalidates its cache entry. Other owners re-upload on use.
export class Resources {
  constructor(device) {
    this.d=device;
    this.buffers=new WeakMap();
    this.images=new WeakMap();
    this.tracked=new WeakSet();
    this.samplers=new Map();
    this.blank=new Map();
    this.mipPipelines=new Map();
  }
  track(owner) {
    if(this.tracked.has(owner)) return;
    this.tracked.add(owner);
    owner.addEventListener('dispose',()=>{
      for(const attr of [owner.index,...Object.values(owner.attributes||{}),owner.instanceMatrix,owner.instanceColor]) {
        const item=this.buffers.get(attr);
        if(item) {item.buffer.destroy(); this.buffers.delete(attr);}
      }
    });
  }
  buffer(a,index=false) {
    const version=a.data?.version??a.version;
    let b=this.buffers.get(a);
    if(b?.version===version) return b;
    let data=a.array;
    if(index && data instanceof Uint8Array) data=new Uint16Array(data);
    if(!index && (a.isInterleavedBufferAttribute || !(data instanceof Float32Array))) {
      data=new Float32Array(a.count*a.itemSize);
      for(let i=0;i<a.count;i++) for(let j=0;j<a.itemSize;j++) data[i*a.itemSize+j]=a.getComponent(i,j);
    }
    const length=Math.ceil(data.byteLength/4)*4;
    if(!b || length>b.buffer.size) {
      b?.buffer.destroy();
      const u=GPUBufferUsage;
      b={buffer:this.d.createBuffer({size:Math.max(4,length),usage:u.COPY_DST|(index?u.INDEX:u.VERTEX)}),
        type:data instanceof Uint32Array?'uint32':'uint16'};
      this.buffers.set(a,b);
    }
    if(data.byteLength!==length) {
      const padded=new Uint8Array(length);
      padded.set(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
      data=padded;
    }
    if(b.version!==undefined && a.updateRanges?.length && data===a.array && data.BYTES_PER_ELEMENT===4) {
      for(const {start,count} of a.updateRanges) if(count>0) this.d.queue.writeBuffer(b.buffer,start*4,data,start,count);
    } else if(length) this.d.queue.writeBuffer(b.buffer,0,data);
    b.version=version;
    a.clearUpdateRanges?.();
    a.onUploadCallback?.();
    return b;
  }
  sampler(t) {
    const key=[t.wrapS,t.wrapT,t.wrapR,t.minFilter,t.magFilter].join();
    if(!this.samplers.has(key)) this.samplers.set(key,this.d.createSampler({
      addressModeU:address(t.wrapS),addressModeV:address(t.wrapT),addressModeW:address(t.wrapR),
      minFilter:filter(t.minFilter),magFilter:filter(t.magFilter),
      mipmapFilter:t.minFilter===T.NearestMipmapNearestFilter?'nearest':'linear'}));
    return this.samplers.get(key);
  }
  // Generate the pyramid on upload, including sRGB decoding/encoding.
  mipmaps(texture,format) {
    const d=this.d;
    if(!this.mipPipelines.has(format)) {
      const module=d.createShaderModule({code:`
        @group(0) @binding(0) var img:texture_2d<f32>;
        @group(0) @binding(1) var sm:sampler;
        struct V { @builtin(position) p:vec4f, @location(0) uv:vec2f }
        @vertex fn vs(@builtin(vertex_index) i:u32)->V {
          let t=vec2f(f32(i&1u),f32(i>>1u))*2.;
          return V(vec4f(t*vec2f(2,-2)+vec2f(-1,1),0,1),t);
        }
        @fragment fn fs(v:V)->@location(0) vec4f {return textureSample(img,sm,v.uv);}
      `});
      this.mipPipelines.set(format,d.createRenderPipeline({layout:'auto',vertex:{module,entryPoint:'vs'},
        fragment:{module,entryPoint:'fs',targets:[{format}]}}));
    }
    const pipeline=this.mipPipelines.get(format), encoder=d.createCommandEncoder();
    for(let layer=0;layer<texture.depthOrArrayLayers;layer++) {
      const view=i=>texture.createView({dimension:'2d',baseArrayLayer:layer,arrayLayerCount:1,baseMipLevel:i,mipLevelCount:1});
      let last=view(0);
      for(let i=1;i<texture.mipLevelCount;i++) {
        const next=view(i);
        const pass=encoder.beginRenderPass({colorAttachments:[{view:next,loadOp:'clear',storeOp:'store'}]});
        pass.setPipeline(pipeline);
        pass.setBindGroup(0,d.createBindGroup({layout:pipeline.getBindGroupLayout(0),
          entries:[{binding:0,resource:last},{binding:1,resource:this.sampler({})}]}));
        pass.draw(3); pass.end(); last=next;
      }
    }
    d.queue.submit([encoder.finish()]);
  }
  image(t,dimension='2d') {
    if(t?.isVideoTexture) t.update();
    let entry=this.images.get(t);
    if(entry && (entry.target || entry.version===t.version)) return entry;
    const img=t?.image, w=img?.videoWidth??img?.width,h=img?.videoHeight??img?.height;
    if(!w || !h || t.isRenderTargetTexture) {
      if(!this.blank.has(dimension)) {
        const px=new Uint8Array(4);
        const tex=dimension==='3d'?new T.Data3DTexture(px,1,1,1):
          dimension==='2d-array'?new T.DataArrayTexture(px,1,1,1):new T.DataTexture(px,1,1);
        this.blank.set(dimension,tex);
      }
      return this.image(this.blank.get(dimension),dimension);
    }
    const d=this.d, size=[w,h,img.depth||1], u=GPUTextureUsage;
    let data=img.data;
    if(data instanceof Float32Array && !d.features.has('float32-filterable')) data=Uint16Array.from(data,T.DataUtils.toHalfFloat);
    const channel=t.format===T.RedFormat?'r':t.format===T.RGFormat?'rg':'rgba';
    const format=channel+(data instanceof Float32Array?'32float':data instanceof Uint16Array?'16float':
      t.colorSpace===T.SRGBColorSpace && channel==='rgba'?'8unorm-srgb':'8unorm');
    const levels=t.generateMipmaps && dimension!=='3d'?1+Math.floor(Math.log2(Math.max(w,h))):1;
    if(!entry || entry.texture.width!==w || entry.texture.height!==h || entry.texture.format!==format) {
      if(!entry) t.addEventListener('dispose',()=>{
        this.images.get(t)?.texture.destroy();
        this.images.delete(t);
      });
      entry?.texture.destroy();
      const texture=d.createTexture({size,format,mipLevelCount:levels,dimension:dimension==='3d'?'3d':'2d',
        usage:u.TEXTURE_BINDING|u.COPY_DST|((!data||levels>1)?u.RENDER_ATTACHMENT:0)});
      entry={texture,view:texture.createView({dimension}),sampler:this.sampler(t)};
      this.images.set(t,entry);
    }
    const dst={texture:entry.texture};
    const rect=t.userData?.dirtyRect;
    // A mirror or an offscreen map can miss an edit. Only a consecutive
    // version may reuse the unchanged part of the terrain texture.
    if(rect && entry.version+1===t.version && rect.version===t.version && data instanceof Uint16Array &&
      format==='rgba16float' && rect.width*rect.height<w*h*0.8) {
      const {x,y,width,height}=rect;
      d.queue.writeTexture({...dst,origin:[x,y]},data,{offset:(y*w+x)*8,bytesPerRow:w*8},[width,height]);
    } else if(data) d.queue.writeTexture(dst,data,{bytesPerRow:data.byteLength/(h*size[2]),rowsPerImage:h},size);
    else d.queue.copyExternalImageToTexture({source:img,flipY:t.flipY},{...dst,premultipliedAlpha:t.premultiplyAlpha},[w,h]);
    if(levels>1) this.mipmaps(entry.texture,format);
    entry.version=t.version;
    return entry;
  }
  target(t,w,h,format,count) {
    const old=this.images.get(t);
    if(old?.target && old.texture.width===w && old.texture.height===h) return old;
    if(old?.target) old.destroy();
    else t.addEventListener('dispose',()=>{this.images.get(t)?.destroy(); this.images.delete(t);});
    const create=(format,usage)=>this.d.createTexture({size:[w,h],format,sampleCount:count,usage:GPUTextureUsage.RENDER_ATTACHMENT|usage});
    const texture=create(format,count===1?GPUTextureUsage.TEXTURE_BINDING:0),depth=create('depth24plus',count===4?GPUTextureUsage.TEXTURE_BINDING:0);
    const entry={target:true,texture,view:texture.createView(),depth:depth.createView(),sampler:this.sampler(t),
      destroy(){texture.destroy(); depth.destroy();}};
    this.images.set(t,entry);
    return entry;
  }
}
