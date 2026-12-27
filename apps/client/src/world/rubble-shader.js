// One invocation per piece. Read last frame's neighbours, write only our own
// state. The hash table is also used on the CPU for kicks and support checks.
export const rubbleShader = (heads, cell, small) => /* wgsl */ `
struct Piece {
  p: vec4f, // xyz, size
  v: vec4f, // velocity, resting
  q: vec4f,
  w: vec4f, // spin, time supported
  shape: vec4f, // half extents, lean
  ground: vec4f, // surface height, hit wall, elapsed, gravity
  water: vec4f, // current, buoyancy, age
}
struct Result {
  p: vec4f, // xyz, resting
  v: vec4f, // velocity, index to wake + 1
  q: vec4f,
  w: vec4f,
}
@group(0) @binding(0) var<storage, read> src: array<Piece>;
@group(0) @binding(1) var<storage, read> grid: array<i32>;
@group(0) @binding(2) var<storage, read_write> dst: array<Result>;

fn rotate(q: vec4f, p: vec3f) -> vec3f {
  return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p);
}
fn spin(q: vec4f, axis: vec3f, angle: f32) -> vec4f {
  let t = angle * 0.5;
  let r = axis * sin(t);
  return normalize(vec4f(q.xyz * cos(t) + q.w * r + cross(r, q.xyz), q.w * cos(t) - dot(q.xyz, r)));
}
fn radius(q: vec4f, h: vec3f, n: vec3f) -> f32 {
  let local = rotate(vec4f(-q.xyz, q.w), n) / h;
  return inverseSqrt(max(dot(local, local), 0.00001));
}
fn hash(c: vec3i) -> u32 {
  let u = vec3u(c) * vec3u(73856093u, 19349663u, 83492791u);
  return (u.x ^ u.y ^ u.z) % ${heads}u;
}

@compute @workgroup_size(64)
fn step(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  if (i >= arrayLength(&src)) { return; }
  let b = src[i];
  if (b.v.w != 0.0 || b.p.w == 0.0) { return; }
  let dt = b.ground.z;
  var v = b.v.xyz - vec3f(0, b.ground.w * dt, 0);
  var p = b.p.xyz;
  var w = b.w.xyz;
  var q = b.q;
  let h = b.shape.xyz;
  if (b.water.z != 0.0) {
    let drag = 1.0 - 3.2 * dt;
    v = v * drag + vec3f(0, b.ground.w * b.water.z * dt, 0);
    w *= drag;
    let flow = (b.water.xy - v.xz) * select(1.6, 3.0, b.water.z > 1.0) * dt;
    if (any(b.water.xy != vec2f(0))) { v += vec3f(flow.x, 0, flow.y); }
  }
  if (b.ground.y > 0.0) {
    v *= vec3f(-0.28, 1, -0.28);
    p.y += v.y * dt;
  } else { p += v * dt; }
  let speed = length(w);
  if (speed > 0.0001) { q = spin(q, w / speed, speed * dt); }
  let vertical = vec3f(0, 1, 0);
  let axes = abs(rotate(vec4f(-q.xyz, q.w), vertical));
  let under = dot(axes, h);
  let floorY = b.ground.x + under * 0.94;
  var held = p.y <= floorY;
  if (held) {
    p.y = floorY;
    if (v.y < 0.0) {
      let hard = v.y < -1.2;
      let grip = floor(b.shape.w) * 0.01;
      let slide = 1.0 - select(min(0.12, grip * 0.24), grip, hard);
      v *= vec3f(slide, select(0., -fract(abs(b.ground.y)), hard), slide);
      if (hard) { w += 3.0 * vec3f(v.z, 0, -v.x); }
    }
  }
  var wake = 0.0;
  if (abs(b.ground.y) < 1.0 && b.p.w >= ${small}) {
    let cell = vec3i(floor(p / ${cell}));
    // Bound the cost of many shards spawning inside a single block.
    var checks = 0;
    for (var k = 0; k < 27 && checks < 96; k++) {
      let at = cell + vec3i(k % 3, (k / 3) % 3, k / 9) - vec3i(1);
      var j = grid[hash(at)];
      while (j >= 0 && checks < 96) {
        let index = u32(j);
        j = grid[${heads}u + index];
        checks++;
        if (index == i) { continue; }
        let other = src[index];
        let d = p - other.p.xyz;
        let d2 = dot(d, d);
        let limit = b.p.w + other.p.w;
        if (d2 > limit * limit || d2 < 0.0000001) { continue; }
        let dist = sqrt(d2);
        let n = d / dist;
        let depth = radius(q, h, n) + radius(other.q, other.shape.xyz, n) - dist;
        if (depth <= 0.0) { continue; }
        let asleep = other.v.w > 0.0;
        p += vec3f(n.x, max(n.y, 0.0), n.z) * depth * select(0.45, 0.8, asleep);
        let into = dot(v - other.v.xyz, n);
        if (into < 0.0) {
          let ratio = b.p.w / other.p.w;
          let share = 1.0 / (1.0 + ratio * ratio * ratio);
          if (asleep && into < -2.4 && share < 0.8) { wake = f32(index + 1u); }
          v -= n * into * select(1.0, 1.2, into < -1.5) * select(share, 1.0, asleep);
          v *= vec3f(0.93, 1, 0.93);
        }
        held = held || n.y > 0.35;
      }
    }
  }
  var low = max(0.0, b.w.w - dt);
  var rest = false;
  if (held) {
    low = b.w.w + dt;
    let fast = length(v.xz);
    if (fast > 0.7) {
      let k = min(1.0, 9.0 * dt);
      w = mix(w, vec3f(v.z / max(0.06, under), w.y * 0.5, -v.x / max(0.06, under)), k);
    } else {
      w *= max(0.0, 1.0 - 12.0 * dt);
      let short = min(h.x, min(h.y, h.z)) * 1.5;
      let best = select(vec3f(-1), axes, h <= vec3f(short));
      let axis = select(select(vec3f(0,0,1), vertical, best.y >= best.z), vec3f(1,0,0), best.x >= max(best.y, best.z));
      let up = rotate(q, axis);
      let off = acos(min(1.0, abs(up.y)));
      let lean = fract(b.shape.w);
      if (off > lean + 0.01) {
        let turn = normalize(cross(select(up, -up, up.y < 0.0), vertical));
        q = spin(q, turn, min(off - lean, 9.0 * dt));
      }
      rest = low > 0.12 && abs(v.y) < 1.0 && fast < 0.3 && (off <= lean + 0.02 || low > 1.5);
    }
    rest = rest || low > 4.0 || (b.water.w > 7.0 && fast < 1.5) || (b.water.z != 0.0 && b.water.w > 9.0);
  }
  dst[i] = Result(vec4f(p, select(0.0, 1.0, rest)), vec4f(select(v, vec3f(0), rest), wake), q, vec4f(w, low));
}`;
