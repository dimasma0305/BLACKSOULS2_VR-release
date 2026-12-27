// Sample queue completion without making a frame wait on the device. Both
// a slow frame and persistent queue pressure are required to reduce detail.
// At smaller sizes the fixed cost of sharpening and depth transfer can
// outweigh the saved pixel work. Keep those views at native resolution.
export const scaleEligible = (w,h) => w >= 960 && h >= 600 && w*h >= 1500000;
export class DisplayBudget {
  level = 0;
  slow = 0;
  fast = 0;
  frame = 0;
  get scale() { return [1, 0.875, 0.75][this.level]; }
  feedback(interval, lag) {
    if (interval > 120 || lag > 120) { this.fast = this.slow = 0; return; }
    this.slow = interval > 18 && lag > 12 ? this.slow + 1 : 0;
    this.fast = lag < 8 || interval < 15 ? this.fast + 1 : 0;
    if (this.slow >= 3 || this.fast >= 6) {
      this.level = Math.max(0, Math.min(2, this.level + (this.slow ? 1 : -1)));
      this.slow = this.fast = 0;
    }
  }
  sample(queue) {
    const now = performance.now();
    const interval = now - (this.last ?? now);
    this.last = now;
    // Follow up a slow sample sooner during a burst. Still require three
    // independent queue measurements and keep the slower recovery cadence.
    const period = this.slow && this.level < 2 ? 2 : 6;
    if (++this.frame % period || this.pending) return;
    if (!this.level && interval < 17) { this.slow = 0; return; }
    this.pending = true;
    queue.onSubmittedWorkDone().then(() => {
      this.pending = false;
      this.feedback(interval, performance.now() - now);
    }, () => { this.pending = false; });
  }
}

// Combat glows can follow a HUD layer. Draw that whole suffix in order
// using the transferred depth, including its depth-tested world effects.
export function overlayStart(list) {
  for (let i = 0; i < list.length; i++) {
    if (!list[i].m.depthTest && list[i].o.renderOrder >= 900) return i;
  }
  return list.length;
}

const code = /* wgsl */ `
@group(0) @binding(0) var img:texture_2d<f32>;
@group(0) @binding(1) var sm:sampler;
struct V { @builtin(position) p:vec4f, @location(0) uv:vec2f }
@vertex fn vs(@builtin(vertex_index) i:u32)->V {
  let t=vec2f(f32(i&1u),f32(i>>1u))*2.;
  return V(vec4f(t*vec2f(2,-2)+vec2f(-1,1),0,1),t);
}
@group(0) @binding(2) var z:texture_depth_multisampled_2d;
struct Pixel { @location(0) color:vec4f, @builtin(frag_depth) depth:f32 }
@fragment fn fs(v:V)->Pixel {
  let d=0.65/vec2f(textureDimensions(img));
  let x=vec2f(d.x,0.);
  let y=vec2f(0.,d.y);
  let c=textureSample(img,sm,v.uv).rgb;
  let a=textureSample(img,sm,v.uv-x).rgb;
  let b=textureSample(img,sm,v.uv+x).rgb;
  let u=textureSample(img,sm,v.uv-y).rgb;
  let l=textureSample(img,sm,v.uv+y).rgb;
  let lo=min(c,min(min(a,b),min(u,l)));
  let hi=max(c,max(max(a,b),max(u,l)));
  let at=min(vec2u(v.uv*vec2f(textureDimensions(z))),textureDimensions(z)-1u);
  let nearest=min(min(textureLoad(z,at,0),textureLoad(z,at,1)),min(textureLoad(z,at,2),textureLoad(z,at,3)));
  return Pixel(vec4f(clamp(c+0.12*(4.*c-a-b-u-l),lo,hi),1.),nearest);
}`;

// Resolve the world once, sharpen it into the full-size MSAA attachment,
// then let the normal HUD shaders draw at display resolution.
export class WorldScale {
  static async open(d,format,count) {
    const module=d.createShaderModule({code});
    const pipeline=await d.createRenderPipelineAsync({layout:'auto',vertex:{module,entryPoint:'vs'},
      fragment:{module,entryPoint:'fs',targets:[{format}]},multisample:{count},
      depthStencil:{format:'depth24plus',depthCompare:'always',depthWriteEnabled:true}});
    const stage=new WorldScale();
    Object.assign(stage,{d,format,pipeline,sampler:d.createSampler({minFilter:'linear',magFilter:'linear'})});
    return stage;
  }
  resolve(w,h,depth) {
    if(this.texture?.width!==w || this.texture?.height!==h || this.depth!==depth) {
      this.depth=depth;
      this.texture?.destroy();
      this.texture=this.d.createTexture({size:[w,h],format:this.format,
        usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
      this.view=this.texture.createView();
      this.group=this.d.createBindGroup({layout:this.pipeline.getBindGroupLayout(0),
        entries:[{binding:0,resource:this.view},{binding:1,resource:this.sampler},{binding:2,resource:depth}]});
    }
    return this.view;
  }
  draw(pass) {
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0,this.group);
    pass.draw(3);
  }
}
