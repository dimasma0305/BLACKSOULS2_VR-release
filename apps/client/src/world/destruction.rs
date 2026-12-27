//! Build with bench/build-destruction.py. The JS owner validates capacities,
//! lends a scratch region for one synchronous call and copies out retained data.
//! No allocator, shared stack or imported runtime.
#![no_std]
use core::arch::wasm32::*;
use core::slice::{from_raw_parts as read, from_raw_parts_mut as write};
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! {
    unreachable()
}

// Dispatch independent work to the shortest eligible queue. A pending
// timed-out request retains its input lease until the worker acknowledges it.
#[no_mangle]
pub extern "C" fn route(primary: u32, secondary: u32, available: u32) -> u32 {
    if available != 0 && secondary < primary && secondary < 32 {
        2
    } else if primary < 32 {
        1
    } else {
        0
    }
}
#[no_mangle]
pub extern "C" fn wait_frame(done: bool, frame: u32, budget: u32, now: f64, until: f64) -> bool {
    !done && frame < budget && now < until
}
// bit 0 = radial, bit 1 = cosmetic paint. Preserve a partially consumed head.
#[no_mangle]
pub unsafe extern "C" fn insert(p: *const u8, count: usize, shock: bool) -> usize {
    let jobs = read(p, count);
    let mut end = count;
    if end > 0 && jobs[end - 1] & 2 != 0 {
        end -= 1;
    }
    if shock {
        while end > 1 && jobs[end - 1] & 1 != 0 {
            end -= 1;
        }
    }
    end
}

// Five input tables, followed by private scratch. Buckets preserve FIFO
// ordering, including a free upward step discovered after a lateral visit.
#[no_mangle]
pub unsafe extern "C" fn collapse(
    p: *mut i32,
    n: usize,
    h: usize,
    clean: bool,
    crush: f64,
) -> usize {
    // links[6*n], reach[n], layer[n], live[n], capacity[h], mass[n] (double)
    let links = read(p, 6 * n);
    let reach = read(p.add(6 * n), n);
    let layer = read(p.add(7 * n), n);
    let live = read(p.add(8 * n), n);
    let cap = read(p.add(9 * n), h);
    let mass = p.add((9 * n + h + 1) & !1) as *mut f64;
    let weight = read(mass, n);
    let loads = write(mass.add(n), h);
    let scratch = mass.add(n + h) as *mut i32;
    let count = write(scratch, h);
    let far = write(scratch.add(h), n);
    let mut a = write(scratch.add(h + n), 2 * n);
    let mut b = write(scratch.add(h + 3 * n), 2 * n);
    let result = write(scratch.add(h + 5 * n), n);
    count.fill(0);
    loads.fill(0.);
    let mut len = 0;
    for i in 0..n {
        let k = layer[i] as usize;
        if live[i] == 0 {
            far[i] = -1;
            continue;
        }
        count[k] += 1;
        loads[k] += weight[i];
        if k == 0 {
            a[len] = i as i32;
            len += 1;
            far[i] = 0;
        } else {
            far[i] = i32::MAX;
        }
    }
    let mut distance = 0;
    while len > 0 {
        let (mut head, mut next) = (0, 0);
        while head < len {
            let i = a[head] as usize;
            head += 1;
            if far[i] != distance {
                continue;
            }
            for side in 0..6 {
                let j = links[i * 6 + side] as usize;
                let cost = distance + (side != 0) as i32;
                if j >= n || far[j] <= cost || reach[j] < cost {
                    continue;
                }
                far[j] = cost;
                if side == 0 {
                    a[len] = j as i32;
                    len += 1;
                } else {
                    b[next] = j as i32;
                    next += 1;
                }
            }
        }
        core::mem::swap(&mut a, &mut b);
        len = next;
        distance += 1;
    }
    let mut weak = h as i32;
    if !clean {
        let mut load: f64 = 0.;
        for k in (0..h).rev() {
            let stress = ((load / (cap[k].max(1) as f64) - 3.).max(0.) * 0.01).min(0.08);
            if (count[k] as f64) < cap[k] as f64 * (crush + stress) {
                weak = k as i32;
            }
            load += loads[k];
        }
    }
    let mut used = 0;
    for i in 0..n {
        if far[i] >= 0 && (far[i] == i32::MAX || layer[i] > weak) {
            result[used] = i as i32;
            used += 1;
        }
    }
    used
}

// Row-ordered spatial query, two stones per vector. A candidate within
// rounding error of the ragged boundary goes back through Math.hypot.
#[no_mangle]
pub unsafe extern "C" fn blast(p: *const f64, n: usize, x: f64, y: f64, z: f64, r: f64) -> usize {
    let stride = (n + 1) & !1;
    let result = write(p.add(4 * stride) as *mut i32, n);
    let mut len = 0;
    let square = |a| f64x2_mul(a, a);
    for i in (0..n).step_by(2) {
        let col = |k: usize| v128_load(p.add(k * stride + i) as *const v128);
        let dx = f64x2_sub(col(0), f64x2_splat(x));
        let dy = f64x2_sub(col(1), f64x2_splat(y));
        let dz = f64x2_sub(col(2), f64x2_splat(z));
        let d = f64x2_add(f64x2_add(square(dx), square(dy)), square(dz));
        let limit = square(f64x2_mul(col(3), f64x2_splat(r)));
        let delta = f64x2_sub(d, limit);
        let border = u64x2_mask(f64x2_le(
            f64x2_abs(delta),
            f64x2_mul(f64x2_splat(1e-12), limit),
        ));
        let inside = u64x2_mask(f64x2_le(d, limit));
        for k in 0..2 {
            if i + k >= n {
                break;
            }
            if border & (1 << k) != 0 {
                result[len] = !((i + k) as i32);
                len += 1;
            } else if inside & (1 << k) != 0 {
                result[len] = (i + k) as i32;
                len += 1;
            }
        }
    }
    len
}
#[inline(always)]
fn u64x2_mask(v: v128) -> u8 {
    i64x2_bitmask(v)
}

// Open addressing on the same packed stone keys as the authored network.
// keys[n], holds[n], links[6*n], hash slots[power of two].
#[no_mangle]
pub unsafe extern "C" fn support(p: *mut i32, n: usize, size: usize) {
    let keys = read(p, n);
    let links = write(p.add(2 * n), n * 6);
    let hash = write(p.add(8 * n), size);
    hash.fill(-1);
    let mask = size - 1;
    let slot = |k: i32| {
        let x = (k as u32).wrapping_mul(2654435761);
        ((x ^ (x >> 16)) as usize) & mask
    };
    for i in 0..n {
        let mut j = slot(keys[i]);
        while hash[j] >= 0 && keys[hash[j] as usize] != keys[i] {
            j = (j + 1) & mask;
        }
        hash[j] = i as i32;
    }
    for i in 0..n {
        for (side, d) in [262144, 1, -1, 512, -512, -262144].iter().enumerate() {
            let k = keys[i].wrapping_add(*d);
            let mut j = slot(k);
            while hash[j] >= 0 && keys[hash[j] as usize] != k {
                j = (j + 1) & mask;
            }
            links[i * 6 + side] = hash[j];
        }
    }
}

// Greedy broad phase for the moving pile. Visit swept patches in the
// same order as Solids.feel, including the direct-mapped hash collisions.
#[no_mangle]
pub unsafe extern "C" fn sweep(
    p: *mut f64,
    n: usize,
    fast: f64,
    width: f64,
    max: usize,
    scratch: *mut f64,
) -> i32 {
    let rows = read(p, n * 20);
    let radii = read(scratch, n);
    let hash = write(scratch.add(n), 1024);
    hash.fill(f64::NAN);
    let pairs = write(scratch.add(n + 1024) as *mut i32, max * 2);
    let mut count = 0;
    for i in 0..n {
        let a = rows.as_ptr().add(i * 20);
        let pos = f64x2(*a.add(1), *a.add(3));
        let end = f64x2_add(
            pos,
            f64x2_mul(f64x2(*a.add(8), *a.add(10)), f64x2_splat(fast)),
        );
        let r = f64x2_splat(radii[i] + 0.3);
        let cell = |v| f64x2_floor(f64x2_div(v, f64x2_splat(width)));
        let lo = cell(f64x2_sub(f64x2_min(pos, end), r));
        let hi = cell(f64x2_add(f64x2_max(pos, end), r));
        let (left, top) = (f64x2_extract_lane::<0>(lo), f64x2_extract_lane::<1>(lo));
        let (right, bottom) = (f64x2_extract_lane::<0>(hi), f64x2_extract_lane::<1>(hi));
        if !(left >= -32767. && top >= -32767. && right <= 32767. && bottom <= 32767.) {
            return -1;
        }
        for x in left as i32..=right as i32 {
            for z in top as i32..=bottom as i32 {
                let k = x * 65536 + z;
                let slot = ((k ^ (k >> 11)) & 1023) as usize;
                if hash[slot] == k as f64 {
                    continue;
                }
                if count >= max {
                    return -1;
                }
                hash[slot] = k as f64;
                pairs[count * 2] = x;
                pairs[count * 2 + 1] = z;
                count += 1;
            }
        }
    }
    count as i32
}

// Clip a batch of polygons against one blade plane. Positive tokens
// reference unmodified points, negative tokens reference intersections.
// The JS side reuses the same seam point for the cap and the cut edge.
#[no_mangle]
pub unsafe extern "C" fn cut(p: *mut f64, n: usize, faces: usize, x: f64, y: f64, z: f64, d: f64) {
    let points = read(p, n * 3);
    let cross = write(p.add(n * 3), n * 3);
    let meta = p.add(n * 6) as *mut i32;
    let ends = read(meta, faces);
    let sizes = write(meta.add(faces), faces);
    let tokens = write(meta.add(2 * faces), 2 * n);
    let dist = |i: usize| points[i * 3] * x + points[i * 3 + 1] * y + points[i * 3 + 2] * z - d;
    let (mut start, mut used) = (0, 0);
    for f in 0..faces {
        let end = ends[f] as usize;
        let mut a = if end > start { dist(start) } else { 0. };
        for i in start..end {
            let j = if i + 1 == end { start } else { i + 1 };
            let b = dist(j);
            if a <= 0. {
                tokens[used] = i as i32;
                used += 1;
            }
            if (a <= 0.) != (b <= 0.) {
                let k = a / (a - b);
                let v = v128_load(points.as_ptr().add(i * 3).cast());
                let w = v128_load(points.as_ptr().add(j * 3).cast());
                v128_store(
                    cross.as_mut_ptr().add(i * 3).cast(),
                    f64x2_add(v, f64x2_mul(f64x2_sub(w, v), f64x2_splat(k))),
                );
                cross[i * 3 + 2] = points[i * 3 + 2] + (points[j * 3 + 2] - points[i * 3 + 2]) * k;
                tokens[used] = !(i as i32);
                used += 1;
            }
            a = b;
        }
        sizes[f] = used as i32;
        start = end;
    }
}

// Accumulate each triangle in original index order. Round after every
// addition just as the display's float32 attribute does.
#[no_mangle]
pub unsafe extern "C" fn normals(
    p: *mut f32,
    vertices: usize,
    count: usize,
    indexed: bool,
) -> bool {
    let pos = read(p, vertices * 3);
    let normal = write(p.add(vertices * 3), vertices * 3);
    let index = read(p.add(vertices * 6) as *const u32, count);
    normal.fill(0.);
    let coord = |i: usize| if indexed { index[i] as usize } else { i };
    let xy = |i| f64x2(pos[i] as f64, pos[i + 1] as f64);
    for k in 0..count / 3 {
        let (a, b, c) = (coord(k * 3) * 3, coord(k * 3 + 1) * 3, coord(k * 3 + 2) * 3);
        if a >= pos.len() || b >= pos.len() || c >= pos.len() {
            return false;
        }
        let u = f64x2_sub(xy(c), xy(b));
        let v = f64x2_sub(xy(a), xy(b));
        let uz = pos[c + 2] as f64 - pos[b + 2] as f64;
        let vz = pos[a + 2] as f64 - pos[b + 2] as f64;
        let q = f64x2_sub(f64x2_mul(u, f64x2_splat(vz)), f64x2_mul(v, f64x2_splat(uz)));
        let x = f64x2_extract_lane::<1>(q);
        let y = -f64x2_extract_lane::<0>(q);
        let z = f64x2_extract_lane::<0>(u) * f64x2_extract_lane::<1>(v)
            - f64x2_extract_lane::<1>(u) * f64x2_extract_lane::<0>(v);
        for i in [a, b, c] {
            normal[i] = (normal[i] as f64 + x) as f32;
            normal[i + 1] = (normal[i + 1] as f64 + y) as f32;
            normal[i + 2] = (normal[i + 2] as f64 + z) as f32;
        }
    }
    for i in (0..vertices * 3).step_by(3) {
        let x = normal[i] as f64;
        let y = normal[i + 1] as f64;
        let z = normal[i + 2] as f64;
        let len = f64x2_sqrt(f64x2_splat(x * x + y * y + z * z));
        let l = f64x2_extract_lane::<0>(len);
        if l > 0. {
            normal[i] = (x / l) as f32;
            normal[i + 1] = (y / l) as f32;
            normal[i + 2] = (z / l) as f32;
        }
    }
    true
}

// Track pages have their own memory. Each track has 128 poses, retaining
// float32 for bodies and packing only normalized chip rotations into i16.
#[no_mangle]
pub unsafe extern "C" fn save(
    p: *mut f32,
    chip: bool,
    t: f64,
    x: f64,
    y: f64,
    z: f64,
    a: f64,
    b: f64,
    c: f64,
    d: f64,
    vx: f64,
    vy: f64,
    vz: f64,
    wx: f64,
    wy: f64,
    wz: f64,
    age: f64,
    rest: bool,
) {
    let put = |i, one: f64, two: f64| {
        let pair = f32x4_demote_f64x2_zero(f64x2(one, two));
        core::ptr::write_unaligned(p.add(i) as *mut u64, u64x2_extract_lane::<0>(pair));
    };
    put(0, t, x);
    put(2, y, z);
    if chip {
        let pack = |one, two| {
            let scaled = f64x2_mul(f64x2(one, two), f64x2_splat(32767.));
            let lower = f64x2_floor(scaled);
            let up = f64x2_ge(f64x2_sub(scaled, lower), f64x2_splat(0.5));
            i32x4_trunc_sat_f64x2_zero(f64x2_add(lower, v128_and(up, f64x2_splat(1.))))
        };
        let values = i32x4_shuffle::<0, 1, 4, 5>(pack(a, b), pack(c, d));
        v128_store64_lane::<0>(i16x8_narrow_i32x4(values, values), p.add(4).cast());
    } else {
        put(4, a, b);
        put(6, c, d);
    }
    let v = if chip { 6 } else { 8 };
    put(v, vx, vy);
    put(v + 2, vz, wx);
    put(v + 4, wy, wz);
    put(v + 6, age, rest as u8 as f64);
}

// Return a new cursor, remaining count, and the two quaternion offsets.
// Keep quaternion slerp in the same engine as the other animated objects.
#[no_mangle]
pub unsafe extern "C" fn sample(
    p: *const f32,
    stride: usize,
    mut head: usize,
    mut count: usize,
    time: f64,
    out: *mut f64,
) -> usize {
    let data = read(p, stride * 128);
    let prev = |h: usize| {
        if h >= stride {
            h - stride
        } else {
            127 * stride
        }
    };
    while count > 1 && data[prev(head)] as f64 >= time {
        head = prev(head);
        count -= 1;
    }
    let j = head;
    let i = if count > 1 { prev(head) } else { head };
    let f = if i == j || time >= data[j] as f64 {
        1.
    } else {
        ((time - data[i] as f64) / (data[j] as f64 - data[i] as f64)).max(0.)
    };
    let lerp = |k: usize| {
        let from = f64x2(data[i + k] as f64, data[i + k + 1] as f64);
        let to = f64x2(data[j + k] as f64, data[j + k + 1] as f64);
        f64x2_add(from, f64x2_mul(f64x2_sub(to, from), f64x2_splat(f)))
    };
    v128_store(out.cast(), lerp(0));
    v128_store(out.add(2).cast(), lerp(2));
    *out = f;
    for k in (0..8).step_by(2) {
        v128_store(out.add(4 + k).cast(), lerp(stride - 8 + k));
    }
    *out.add(11) = data[if f == 1. {
        j + stride - 1
    } else {
        i + stride - 1
    }] as f64;
    *out.add(12) = i as f64;
    count * 4096 + head
}

// Uncut masonry. The caller supplies the authored corner lattice and
// material groups. Emit triangles in that exact order, skipping slivers.
// Each command = three point indices, texture axis/size, rgb and 3 tints.
#[no_mangle]
pub unsafe extern "C" fn triangles(
    p: *mut f64,
    len: usize,
    n: usize,
    x: f64,
    y: f64,
    z: f64,
) -> usize {
    let points = read(p, len);
    let rows = read(p.add(len), n * 11);
    let output = write(p.add(len + n * 11) as *mut f32, n * 33);
    let mut used = 0;
    for row in rows.chunks_exact(11) {
        let a = row[0] as usize;
        let b = row[1] as usize;
        let c = row[2] as usize;
        let (ux, uy, uz) = (
            points[b] - points[a],
            points[b + 1] - points[a + 1],
            points[b + 2] - points[a + 2],
        );
        let (vx, vy, vz) = (
            points[c] - points[a],
            points[c + 1] - points[a + 1],
            points[c + 2] - points[a + 2],
        );
        let (nx, ny, nz) = (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        let l = f64x2_extract_lane::<0>(f64x2_sqrt(f64x2_splat(nx * nx + ny * ny + nz * nz)));
        if l < 1e-5 {
            continue;
        }
        let normal = f64x2_div(f64x2(nx, ny), f64x2_splat(l));
        let axis = row[3] as usize;
        for k in 0..3 {
            let i = row[k] as usize;
            let relative = f64x2_sub(v128_load(points.as_ptr().add(i).cast()), f64x2(x, y));
            let tint = f64x2_mul(f64x2(row[5], row[6]), f64x2_splat(row[k + 8]));
            let uv = f64x2_div(
                f64x2(
                    points[i + if axis == 0 { 2 } else { 0 }],
                    points[i + if axis == 1 { 2 } else { 1 }],
                ),
                f64x2_splat(row[4]),
            );
            let base = output.as_mut_ptr();
            let pair = |v, offset: usize| {
                v128_store64_lane::<0>(f32x4_demote_f64x2_zero(v), base.add(offset).cast())
            };
            pair(relative, used * 3);
            output[used * 3 + 2] = (points[i + 2] - z) as f32;
            pair(normal, 9 * n + used * 3);
            output[9 * n + used * 3 + 2] = (nz / l) as f32;
            pair(tint, 18 * n + used * 3);
            output[18 * n + used * 3 + 2] = (row[7] * row[k + 8]) as f32;
            pair(uv, 27 * n + used * 2);
            used += 1;
        }
    }
    used
}
