// The depth attachment already includes alpha cutouts and terrain edits.
// Reduce ALL four samples. A single clear sample must keep the tile open.
// 8x8 lanes each cover 4x4 pixels, emitting both levels without a second pass.
const layout = /* wgsl */ `
struct Pyramid { size:vec2u, pitch:u32, coarse:u32, z:array<f32> }
`;
export const reduceDepth = layout + /* wgsl */ `
@group(0) @binding(0) var surface:texture_depth_multisampled_2d;
@group(0) @binding(1) var<storage,read_write> outZ:Pyramid;
var<workgroup> block:array<f32,64>;
@compute @workgroup_size(8,8)
fn reduce(@builtin(global_invocation_id) tile:vec3u, @builtin(local_invocation_index) lane:u32) {
  var z=0.;
  let base=tile.xy*4u;
  for(var y=0u;y<4u;y++){
    for(var x=0u;x<4u;x++){
      let p=base+vec2u(x,y);
      if(any(p>=outZ.size)){z=1.;break;}
      z=max(z,max(max(textureLoad(surface,p,0),textureLoad(surface,p,1)),
                  max(textureLoad(surface,p,2),textureLoad(surface,p,3))));
    }
    if(z>=1.){break;}
  }
  outZ.z[tile.y*outZ.pitch+tile.x]=z;
  block[lane]=z;
  workgroupBarrier();
  if(lane<8u){
    var row=0.;
    for(var i=0u;i<8u;i++){row=max(row,block[lane+i*8u]);}
    block[lane]=row;
  }
  workgroupBarrier();
  if(lane==0u){
    var far=0.;
    for(var i=0u;i<8u;i++){far=max(far,block[i]);}
    outZ.z[outZ.coarse+(tile.y/8u)*(outZ.pitch/8u)+tile.x/8u]=far;
  }
}`;

// Test the entire projected rectangle. Large, near-plane and ambiguous
// bounds fail open. The depth bias also covers float rounding at far range.
export const occlusion = layout + /* wgsl */ `
@group(0) @binding(8) var<storage,read> screenZ:Pyramid;
fn hidden(c:vec4f, reach:vec4f, depthSpan:f32)->bool {
  let nearW=c.w-reach.w;
  if(nearW<=0.001 || screenZ.pitch==0u){return false;}
  let front=1.-0.5*(c.w-c.z+depthSpan)/nearW-0.00002;
  if(front<=0.){return false;}
  let a=c.xy*vec2f(1.,-1.);
  let lo=a-reach.xy;
  let hi=a+reach.xy;
  let farW=c.w+reach.w;
  let extent=vec2f(screenZ.size)*0.5;
  let low=vec2u(max(vec2f(0.),(1.+min(lo/nearW,lo/farW))*extent-1.));
  let high=vec2u(min(vec2f(screenZ.size-1u),(1.+max(hi/nearW,hi/farW))*extent+1.));
  let big=any(high>low+12u);
  let step=select(4u,32u,big);
  let start=low/step;
  let end=high/step;
  if(any(end>start+5u) || any(start>end)){return false;}
  let pitch=select(screenZ.pitch,screenZ.pitch/8u,big);
  let offset=select(0u,screenZ.coarse,big);
  for(var y=start.y;y<=end.y;y++){
    for(var x=start.x;x<=end.x;x++){
      if(screenZ.z[offset+y*pitch+x]>=front){return false;}
    }
  }
  return true;
}`;

// One dispatch covers indexed and ordinary draws. Each visible instance
// reserves one slot for all of its attributes so colors follow the matrix.
export const compact = occlusion + /* wgsl */ `
struct Job { clip:mat4x4f, center:vec4f, halfSize:vec4f, info:vec4u }
struct Draw { vertices:u32, instances:atomic<u32>, first:u32, base:u32, offset:u32 }
@group(0) @binding(0) var<storage,read> jobs:array<Job>;
@group(0) @binding(1) var<storage,read> ids:array<u32>;
@group(0) @binding(2) var<storage,read> src:array<f32>;
@group(0) @binding(3) var<storage,read_write> dst:array<f32>;
@group(0) @binding(4) var<storage,read_write> args:array<Draw>;
struct Field { grid:vec4f, extent:vec4f, eye:vec4f, grass:vec4f }
@group(0) @binding(5) var<uniform> field:Field;
@group(0) @binding(6) var bed:texture_2d<f32>;
@group(0) @binding(7) var smoothBed:sampler;
fn vector(i:u32)->vec4f{return vec4f(src[i],src[i+1],src[i+2],src[i+3]);}
fn copyRow(a:u32,b:u32,n:u32){
  for(var k=0u;k<n;k++){dst[b+k]=src[a+k];}
}
@compute @workgroup_size(64)
fn compact(@builtin(global_invocation_id) id:vec3u) {
  let j=ids[id.x];
  if(j==0xffffffffu){return;}
  let job=jobs[j];
  let i=id.x-job.info.x;
  let n=job.info.y;
  let base=job.info.z;
  let stride=job.info.w;
  var m=job.clip;
  var pos=job.center.xyz;
  if(stride==9u){
    pos+=vector(base+3u*i).xyz;
  } else if(stride==10u){
    let tuft=vector(base+4u*i);
    let stands=tuft.xyz+pos;
    let rank=src[base+8u*n+i];
    let far=field.grass.x*(1.-rank*field.grass.y);
    if(distance(stands.xz,field.eye.xz)>far+0.01 || src[base+4u*(n+i)+3u]<=0.){return;}
    pos=tuft.xyz;
    if(field.eye.w>0. && all(abs(stands.xz-field.extent.xy)<=field.extent.zw)){
      let soil=textureSampleLevel(bed,smoothBed,(stands.xz*field.grid.z+0.5)/field.grid.xy,0.);
      if(abs(stands.y-soil.y)<0.14){
        if(soil.z>0.86){return;}
        pos.y+=soil.x;
      }
    }
  } else if(stride>=16u){
    let a=base+i*16u;
    let model=mat4x4f(vector(a),vector(a+4),vector(a+8),vector(a+12));
    if(all(model[0].xyz==vec3f(0.)) && all(model[1].xyz==vec3f(0.)) && all(model[2].xyz==vec3f(0.))){return;}
    m=m*model;
  }
  let c=m*vec4f(pos,1.);
  let x=m[0]*job.halfSize.x;
  let y=m[1]*job.halfSize.y;
  let z=m[2]*job.halfSize.z;
  let r=abs(x)+abs(y)+abs(z)+0.0001;
  if(any(abs(c.xyz)>vec3f(c.w+r.w)+r.xyz)){return;}
  if(hidden(c,r,abs(x.w-x.z)+abs(y.w-y.z)+abs(z.w-z.z))){return;}
  let slot=atomicAdd(&args[j].instances,1u);
  if(stride==9u){
    for(var t=0u;t<3u;t++){
      let a=base+t*n*3u;
      copyRow(a+3u*i,a+3u*slot,3u);
    }
  } else if(stride==10u){
    copyRow(base+4u*i,base+4u*slot,4u);
    copyRow(base+4u*(n+i),base+4u*(n+slot),4u);
    dst[base+8u*n+slot]=src[base+8u*n+i];
  } else if(stride>=16u){
    copyRow(base+16u*i,base+16u*slot,16u);
    if(stride==19u){
      let a=base+16u*n;
      copyRow(a+3u*i,a+3u*slot,3u);
    }
  }
}`;
