import { occlusion } from '../core/visibility-shader.js';
// Render tiny, non-interactive fragments. Only visible chips allocate an
// instance in the indirect draw. No counters or poses come back to JS.
export const directChips = occlusion + /* wgsl */ `
struct View {
  clip:mat4x4f,
  eye:vec4f, // clock, count, dug enabled, lake enabled
  grid:vec4f,
  extent:vec4f,
  lake:vec4f,
  haze:vec4f, mist:vec4f, tone:vec4f,
}
struct Launch { start:vec4f, flight:vec4f, shape:vec4f, surface:vec4f, pigment:vec4f }
struct Chip { centre:vec4f, spin:vec4f, color:vec4f }
struct Args { vertices:u32, instances:atomic<u32>, first:u32, base:u32 }
@group(0) @binding(0) var<uniform> view:View;
@group(0) @binding(1) var<storage,read> inputs:array<Launch>;
@group(0) @binding(2) var<storage,read_write> visible:array<Chip>;
@group(0) @binding(3) var<storage,read_write> args:Args;
@group(0) @binding(4) var ground:texture_2d<f32>;
@group(0) @binding(5) var repeatLinear:sampler;
@group(0) @binding(9) var bounceMap:texture_2d<f32>;
@group(0) @binding(10) var bounceSampler:sampler;
@group(0) @binding(6) var<storage,read> lake:array<vec4f>;

@compute @workgroup_size(64)
fn cull(@builtin(global_invocation_id) id:vec3u) {
  if (id.x>=u32(view.eye.y)) { return; }
  let a=inputs[id.x];
  let age=view.eye.x-a.start.w;
  let shape=a.shape;
  let life=a.surface.w;
  if (age<0.0 || age>=life || shape.x<=0.0) { return; }
  let g=max(0.1,shape.w);
  let v=a.flight.xyz;
  var land=(v.y+sqrt(max(0.0,v.y*v.y+2.0*g*(a.start.y-a.flight.w))))/g;
  let landing=a.start.xz+v.xz*land;
  if (view.eye.z>0.0 && all(abs(landing-view.extent.xy)<=view.extent.zw)) {
    let bed=textureSampleLevel(ground,repeatLinear,(landing*view.grid.z+0.5)/view.grid.xy,0.0);
    if (abs(bed.y-a.surface.x)<0.15 && abs(bed.x)>0.001) {
      let dy=max(0.0,a.start.y-(bed.y+bed.x+shape.x*0.22));
      land=(v.y+sqrt(v.y*v.y+2.0*g*dy))/g;
    }
  }
  var wet=false;
  let cell=landing/0.375-view.lake.xy;
  if (view.eye.w>0.0 && all(cell>=vec2f(0)) && all(cell<vec2f(127))) {
    let sample=lake[u32(cell.x)+128u*u32(cell.y)];
    if (sample.y>0.02) {
      land=(v.y+sqrt(v.y*v.y+2.0*g*max(0.0,a.start.y-sample.x)))/g;
      wet=sample.w<=0.12;
    }
  }
  let air=min(age,land);
  let after=max(0.0,age-land);
  let bounce=max(0.0,(g*land-v.y)*a.surface.y);
  let lift=max(0.0,after*(bounce-0.5*g*after));
  let slide=min(after,0.55);
  var p=a.start.xyz+v*air;
  p.y+=select(lift,select(-1.75*after,0.0,abs(shape.y-2.2)<0.01),wet)-0.5*g*air*air;
  let dx=v.xz*slide*(0.46-0.4*slide)*(1.7-a.surface.z);
  p.x+=dx.x; p.z+=dx.y;
  let clip=view.clip*vec4f(p,1);
  let size=shape.x*clamp((life-age)*max(1.6,3.0/life),0.0,1.0);
  let pad=size*max(shape.y,1.0/shape.y)*view.lake.z;
  if (any(abs(clip.xyz)>vec3f(clip.w+pad))) { return; }
  let span=length(vec3f(view.clip[0].w-view.clip[0].z,view.clip[1].w-view.clip[1].z,view.clip[2].w-view.clip[2].z));
  if(hidden(clip,vec4f(pad),span*pad)){return;}
  let turn=shape.z*(air+slide*0.4);
  let slot=atomicAdd(&args.instances,1u);
  let tint=textureSampleLevel(bounceMap,bounceSampler,p.xz/view.haze.zw,0.).rgb;
  let light=mix(tint,vec3f(1.),smoothstep(0.,3.,p.y-a.surface.x));
  visible[slot]=Chip(vec4f(p,size),vec4f(cos(turn),sin(turn),shape.y,0),vec4f(a.pigment.rgb*light,1.));
}

@group(0) @binding(7) var<storage,read> stream:array<Chip>;
struct Vertex {
  @builtin(position) pos:vec4f,
  @location(0) tint:vec3f,
}
const points=array<vec3f,4>(vec3f(-.57,-.27,-.44),vec3f(.61,-.25,-.3),vec3f(.03,-.36,.56),vec3f(-.12,.6,.17));
const order=array<u32,12>(0,1,2,0,3,1,1,3,2,2,3,0);
const tones=array<f32,4>(.48,1.13,.83,.69);
@vertex fn vertex(@builtin(vertex_index) i:u32,@builtin(instance_index) j:u32) -> Vertex {
  let a=stream[j];
  let c=a.spin.x;
  let s=a.spin.y;
  let local=points[order[i]]*vec3f(a.spin.z,1.0/a.spin.z,0.73)*a.centre.w;
  let u=vec2f(c*local.x-s*local.z,s*local.x+c*local.z);
  let p=a.centre.xyz+vec3f(u.x,c*local.y-s*u.y,s*local.y+c*u.y);
  var clip=view.clip*vec4f(p,1);
  clip.z=(clip.z+clip.w)*0.5;
  return Vertex(clip,tones[i/3u]*a.color.xyz);
}

@fragment fn fragment(in:Vertex) -> @location(0) vec4f {
  let fog=smoothstep(view.haze.x,view.haze.y,1./in.pos.w);
  let rgb=mix(max(in.tint,vec3f(0)),view.mist.xyz,fog);
  let displayed=select(12.92*rgb,1.055*pow(rgb,vec3f(1./2.4))-.055,rgb>vec3f(.0031308));
  // Match WorldTone after fog and display conversion, including Time.
  let gray=dot(displayed,vec3f(.299,.587,.114));
  return vec4f(clamp(mix(displayed,vec3f(gray),view.tone.w)+view.tone.xyz,vec3f(0),vec3f(1)),1.);
}`;
