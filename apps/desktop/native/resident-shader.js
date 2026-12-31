// Simulation output stays on the device. The four vec4 state columns match
// world/rubble-shader.js; the other three columns are constant or resampled.
export const residentShader = (heads, cell) => /* wgsl */ `
struct Piece {
  p: vec4f, v: vec4f, q: vec4f, w: vec4f,
  shape: vec4f, ground: vec4f, water: vec4f,
}
struct Result { p: vec4f, v: vec4f, q: vec4f, w: vec4f }
struct Instance { p: vec4f, q: vec4f }
@group(0) @binding(0) var<storage,read_write> chips: array<Piece>;
@group(0) @binding(1) var<storage,read_write> grid: array<atomic<i32>>;
@group(0) @binding(2) var<storage,read> result: array<Result>;
@group(0) @binding(3) var<storage,read> height: array<f32>;
@group(0) @binding(4) var<storage,read_write> drawArgs: array<atomic<u32>>;
@group(0) @binding(5) var<storage,read_write> visible: array<Instance>;
@group(0) @binding(6) var<uniform> camera: vec4f;
@group(0) @binding(7) var<storage,read_write> floorMesh: array<f32>;

fn at(point: vec2f) -> f32 {
  let uv = clamp(point / 0.1875, vec2f(0), vec2f(479.9999,447.9999));
  let ij = vec2u(uv);
  let i = ij.x + ij.y * 481u;
  let k = fract(uv);
  return mix(mix(height[i], height[i+1u], k.x), mix(height[i+481u],height[i+482u],k.x), k.y);
}
@compute @workgroup_size(64)
fn deform(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x * 12u;
  if (i >= arrayLength(&floorMesh)) {return;}
  let xz = vec2f(floorMesh[i],floorMesh[i+2u]);
  let h = at(xz);
  let dx = vec2f(0.5,0);
  floorMesh[i+1u] = h;
  floorMesh[i+3u] = at(xz-dx) - at(xz+dx);
  floorMesh[i+5u] = at(xz-dx.yx) - at(xz+dx.yx);
  if (h < -0.1) {
    floorMesh[i+6u] = 0.16;
    floorMesh[i+7u] = 0.081;
    floorMesh[i+8u] = 0.043;
  }
}
@compute @workgroup_size(64)
fn clearGrid(@builtin(global_invocation_id) id: vec3u) {
  if (id.x < ${heads}u) { atomicStore(&grid[id.x], -1); }
  if (id.x == 0u) {
    atomicStore(&drawArgs[0],36u);
    atomicStore(&drawArgs[1],0u);
    atomicStore(&drawArgs[2],0u);
    atomicStore(&drawArgs[3],0u);
  }
}
@compute @workgroup_size(64)
fn bin(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&chips)) {return;}
  let p = chips[i].p.xyz;
  chips[i].ground.x = at(p.xz);
  let c = vec3u(vec3i(floor(p / ${cell}))) * vec3u(73856093u,19349663u,83492791u);
  let bucket = (c.x ^ c.y ^ c.z) % ${heads}u;
  atomicStore(&grid[${heads}u + i],atomicExchange(&grid[bucket], i32(i)));
}
@compute @workgroup_size(64)
fn publish(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&chips)) {return;}
  let state = result[i];
  let p = state.p.xyz;
  let s = chips[i].p.w;
  chips[i].p = vec4f(p,s);
  chips[i].v = vec4f(state.v.xyz,0);
  chips[i].q = state.q;
  chips[i].w = state.w;
  let dir = normalize(vec3f(45,3,24)-camera.xyz);
  let right = normalize(cross(dir,vec3f(0,1,0)));
  let d = p-camera.xyz;
  let z = dot(dir,d);
  if (z < 0.2-s || z > 200.2+s || abs(dot(d,right)) > z*camera.w/1.82 + 2.0*s ||
      abs(dot(d,cross(right,dir))) > z/1.82 + 2.0*s) {return;}
  let slot = atomicAdd(&drawArgs[1],1u);
  visible[slot] = Instance(vec4f(p,s),state.q);
}
`;

export const fragments = /* wgsl */ `
struct Instance { p: vec4f, q: vec4f }
struct Vertex { @builtin(position) clip: vec4f, @location(0) rgb: vec3f }
@group(0) @binding(0) var<storage,read> instances: array<Instance>;
@group(0) @binding(1) var<uniform> eye: vec4f;
fn rotate(q: vec4f,p: vec3f) -> vec3f {return p+2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);}
@vertex fn vertex(@builtin(vertex_index) v:u32, @builtin(instance_index) i:u32) -> Vertex {
  let b = instances[i];
  let k = array<u32,6>(0,1,2,2,1,3)[v%6u];
  let uv = vec2f(f32(k&1u),f32(k>>1u))*2.-1.;
  let face = v / 6u;
  let side = select(-1.,1.,face%2u == 0u);
  var local = vec3f(uv,side);
  var n = vec3f(0,0,side);
  if (face < 2u) {local = local.zxy; n = n.zxy;}
  else if (face < 4u) {local = local.yzx; n = n.yzx;}
  let p = b.p.xyz + rotate(b.q, local*b.p.w);
  let forward = normalize(vec3f(45,3,24)-eye.xyz);
  let right = normalize(cross(forward,vec3f(0,1,0)));
  let d = p-eye.xyz;
  let z = dot(d,forward);
  let sun = max(dot(rotate(b.q,n),normalize(vec3f(-0.5,0.7,0.3))),0.);
  let color = select(vec3f(0.59,0.47,0.35),vec3f(0.58,0.56,0.52),b.p.w>0.16);
  return Vertex(vec4f(dot(d,right)*1.82/eye.w,dot(d,cross(right,forward))*1.82,z*1.001-0.2,z),
                color*(0.5+0.62*sun));
}
@fragment fn fragment(v: Vertex) -> @location(0) vec4f {return vec4f(v.rgb,1.0);}
`;
