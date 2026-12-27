// Predict one unforced shallow-water step. Flow on each edge is computed
// once, then limited by the amount the *donor* can supply. Separate passes
// keep neighbouring invocations from reading partially updated cells.
export const waveShader = w => /* wgsl */ `
const N = ${w.n}u;
const S = N*N;
const DT = ${w.step};
const M = DT / ${w.cell};
@group(0) @binding(0) var<storage,read> grid: array<f32>;
@group(0) @binding(1) var<storage,read_write> flux: array<vec2f>;
@group(0) @binding(2) var<storage,read_write> give: array<f32>;
@group(0) @binding(3) var<storage,read_write> state: array<vec4f>;
@group(0) @binding(4) var<storage,read_write> result: array<vec4f>;

fn border(i:u32) -> bool {
  return i%N == 0u || i%N == N-1u || i<N || i >= S-N;
}
fn closed(i:u32) -> bool { return grid[8u*S+i] > 0.0 || grid[6u*S+i] > 0.12; }
fn flow(i:u32, d:u32, offset:u32) -> f32 {
  let j = i+d;
  if (closed(i) || closed(j)) { return 0.; }
  let h = grid[S+i]; let h2 = grid[S+j];
  if (h <= 0. && h2 <= 0.) { return 0.; }
  let y = grid[i]+h; let z = grid[j]+h2;
  let deep = min(4.,max(y,z)-max(grid[i],grid[j]));
  if (deep <= 0.002) { return 0.; }
  let k = offset+i;
  var v = grid[k] - 9.8*M*deep*(z-y);
  // Jacobi viscosity uses a snapshot of all four adjacent edges.
  if (!border(i)) { v += 0.07*(grid[k-1u]+grid[k+1u]+grid[k-N]+grid[k+N]-4.*grid[k]); }
  let land = grid[4u*S+i]<=0. && grid[4u*S+j]<=0.;
  v /= 1.+DT*(select(0.12,0.7,land)+select(0.012,0.05,land)*abs(v)/(deep*deep)+grid[7u*S+i]);
  let speed = deep*${w.fast}.0;
  return clamp(v,-speed,speed);
}
@compute @workgroup_size(64)
fn edges(@builtin(global_invocation_id) id:vec3u) {
  let i = id.x;
  var q = vec2f(0.);
  if (i%N < N-1u) { q.x = flow(i,1u,2u*S); }
  if (i < S-N) { q.y = flow(i,N,3u*S); }
  flux[i]=q;
}
@compute @workgroup_size(64)
fn limitFlow(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  var total=max(0.,flux[i].x)+max(0.,flux[i].y);
  if (i%N!=0u) { total+=max(0.,-flux[i-1u].x); }
  if (i>=N) { total+=max(0.,-flux[i-N].y); }
  give[i]=min(1.,grid[i+S]/max(0.00000001,total*M));
}
fn limited(i:u32) -> vec2f {
  let q=flux[i];
  return q*vec2f(give[select(i,i+1u,q.x<0.)],give[select(i,i+N,q.y<0.)]);
}
@compute @workgroup_size(64)
fn integrate(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x; let q=limited(i);
  var v=grid[i+S]-M*(q.x+q.y);
  if (i%N!=0u) { v+=M*limited(i-1u).x; }
  if (i>=N) { v+=M*limited(i-N).y; }
  let rest=grid[4u*S+i]; let back=grid[9u*S]; let late=grid[9u*S+1u];
  if (grid[8u*S+i]>0.) { v=0.; }
  else if (rest>0. && border(i)) { v=rest; }
  else if (rest>0.) {
    if (!closed(i)) { v+=(rest-v)*min(1.,DT*(back+late+grid[7u*S+i])); }
  } else if (v>0.) { v-=DT*(${w.soak}+v*0.45+late*0.2); }
  state[i]=vec4f(max(0.,v),q,0.);
}
fn slope(i:u32,d:u32) -> f32 {
  let a=state[i+d].x; let b=state[i-d].x;
  return select(0.,abs(grid[i+d]+a-grid[i-d]-b),min(a,b)>0.02);
}
@compute @workgroup_size(64)
fn bubbles(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x; let v=state[i];
  if (border(i) || v.x < ${w.film}) { result[i]=v; return; }
  let velocity=(v.yz+vec2f(state[i-1u].y,state[i-N].z))/(2.*max(0.08,v.x));
  let speed=length(velocity);
  let pos=clamp(vec2f(f32(i%N),f32(i/N))-velocity*M,vec2f(0.),vec2f(f32(N)-1.001));
  let f=fract(pos); let j=u32(pos.x)+u32(pos.y)*N+5u*S;
  let adv=mix(mix(grid[j],grid[j+1u],f.x),mix(grid[j+N],grid[j+N+1u],f.x),f.y);
  let foam=select(adv,grid[5u*S+i],speed<0.02);
  let steep=max(slope(i,1u),slope(i,N))/(2.*${w.cell});
  let source=clamp((speed-1.9)*0.36,0.,1.2)+clamp((steep-0.5)*2.6,0.,3.)*min(1.,speed*0.5);
  result[i]=vec4f(v.xyz,min(1.3,foam*exp(-0.8*DT)+DT*max(0.,1.-foam/0.8)*source));
}
`;
