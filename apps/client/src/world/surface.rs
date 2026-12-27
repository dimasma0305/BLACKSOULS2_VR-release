// Compile with the command in docs/developer-notes.md. Fixed-size scratch for
// one synchronous fallback step. Keep the arithmetic order of Waves.go.
const N: usize = 128;
const S: usize = N * N;
const DT: f64 = 1. / 60.;
const M: f64 = DT / 0.375;
type Field = [f32; S];
static mut GRID: [Field; 13] = [[0.; S]; 13];

#[no_mangle]
pub extern "C" fn base() -> *mut f32 {
    std::ptr::addr_of_mut!(GRID).cast()
}

#[inline(always)]
fn flux(
    i: usize,
    p: usize,
    inner: bool,
    old: &Field,
    bed: &Field,
    h: &Field,
    rest: &Field,
    head: &Field,
    ice: &Field,
    calm: &Field,
    block: &Field,
) -> f32 {
    if block[p] != 0. || ice[p] as f64 > 0.12 || (h[i] <= 0. && h[p] <= 0.) {
        return 0.;
    }
    let y = bed[i] as f64 + h[i] as f64;
    let z = bed[p] as f64 + h[p] as f64;
    let deep = (y.max(z) - bed[i].max(bed[p]) as f64).min(4.);
    if deep <= 0.002 {
        return 0.;
    }
    let mut v =
        old[i] as f64 - (9.8 * DT / 0.375) * deep * (z + head[p] as f64 - y - head[i] as f64);
    if inner {
        v += 0.07
            * (old[i - 1] as f64 + old[i + 1] as f64 + old[i - N] as f64 + old[i + N] as f64
                - 4. * old[i] as f64);
    }
    let (drag, k) = if rest[i] <= 0. && rest[p] <= 0. {
        (0.7, 0.05)
    } else {
        (0.12, 0.012)
    };
    v /= 1. + DT * (drag + k * v.abs() / (deep * deep) + calm[i] as f64);
    let limit = 13. * deep;
    v.max(-limit).min(limit) as f32
}

// Horizontal extents of nonempty water, including tiny films. A row
// has two empty sentinels above and below the grid for neighbour reads.
fn wet_rows(h: &Field) -> [(usize, usize); N + 2] {
    use std::arch::wasm32::*;
    let mut rows = [(N, 0); N + 2];
    for (j, row) in h.chunks_exact(N).enumerate() {
        let wet = |k| unsafe {
            let v = v128_load(row.as_ptr().add(k).cast());
            v128_any_true(f32x4_gt(v, f32x4_splat(0.)))
        };
        let mut start = 0;
        while start < N && !wet(start) {
            start += 4;
        }
        if start == N {
            continue;
        }
        let mut end = N;
        while end > start + 4 && !wet(end - 4) {
            end -= 4;
        }
        rows[j + 1] = (start, end);
    }
    rows
}

#[no_mangle]
pub extern "C" fn step(back: f64, late: f64, keep: f64) -> f64 {
    // JS copies in and out between calls. No imports, reentrancy or threads.
    let [bed, h, old_x, old_z, rest, foam, ice, calm, block, head, x, z, give] =
        unsafe { &mut *std::ptr::addr_of_mut!(GRID) };
    // A wet neighbour can pull on a dry donor from any side. Clear stale
    // velocities elsewhere, since the scratch also holds terrain and replay.
    let rows = wet_rows(h);
    x.fill(0.);
    z.fill(0.);
    give.fill(1.);
    for row in 0..N {
        let (lo, hi) = rows[row + 1];
        let first = lo.saturating_sub(1).min(rows[row].0).min(rows[row + 2].0);
        let last = (hi + 1).min(N).max(rows[row].1).max(rows[row + 2].1);
        for i in row * N + first..row * N + last {
            let inner = i % N != 0 && i % N != N - 1 && i >= N && i < S - N;
            let open = block[i] == 0. && ice[i] as f64 <= 0.12;
            x[i] = if open && i % N != N - 1 {
                flux(i, i + 1, inner, old_x, bed, h, rest, head, ice, calm, block)
            } else {
                0.
            };
            z[i] = if open && i < S - N {
                flux(i, i + N, inner, old_z, bed, h, rest, head, ice, calm, block)
            } else {
                0.
            };
            let out = x[i].max(0.) as f64
                + z[i].max(0.) as f64
                + if i % N > 0 {
                    (-x[i - 1]).max(0.) as f64
                } else {
                    0.
                }
                + if i >= N {
                    (-z[i - N]).max(0.) as f64
                } else {
                    0.
                };
            give[i] = if out * M > h[i] as f64 {
                (h[i] as f64 / (out * M)) as f32
            } else {
                1.
            };
        }
    }
    // SIMD applies the four independent donor limits in each vector.
    // The final row is scalar so the forward neighbour always exists.
    use std::arch::wasm32::*;
    unsafe {
        let zero = f32x4_splat(0.);
        for i in (0..S - N).step_by(4) {
            let g = give.as_ptr().add(i);
            let here = v128_load(g.cast());
            for (flow, delta) in [(x.as_mut_ptr().add(i), 1), (z.as_mut_ptr().add(i), N)] {
                let v = v128_load(flow.cast());
                let next = v128_load(g.add(delta).cast());
                let donor = v128_bitselect(next, here, f32x4_lt(v, zero));
                v128_store(flow.cast(), f32x4_mul(v, donor));
            }
        }
    }
    for i in S - N..S {
        if x[i] != 0. {
            x[i] *= give[if x[i] > 0. { i } else { i + 1 }];
        }
    }
    let mut off = 0.0f64;
    for i in 0..S {
        if block[i] != 0. {
            continue;
        }
        let a = if i % N == 0 { 0. } else { x[i - 1] as f64 };
        let b = if i < N { 0. } else { z[i - N] as f64 };
        let mut v = h[i] as f64 + M * (a - x[i] as f64 + b - z[i] as f64);
        let r = rest[i] as f64;
        if r > 0. {
            if i % N == 0 || i % N == N - 1 || i < N || i >= S - N {
                v = r;
            } else if ice[i] as f64 <= 0.12 {
                v += (r - v) * (DT * (back + late + calm[i] as f64)).min(1.);
            }
        } else if v > 0. {
            v -= DT * (0.045 + v * 0.45 + late * 0.2);
        }
        h[i] = v.max(0.) as f32;
        if ice[i] > 0. {
            ice[i] = (ice[i] as f64 - DT / 14.).max(0.) as f32;
        }
        off = off.max(if r > 0. {
            (h[i] as f64 - r).abs()
        } else if h[i] as f64 > 0.012 {
            1.
        } else {
            0.
        });
    }
    // Reuse give after the donor-limiting pass.
    give.fill(0.);
    for j in 1..N - 1 {
        for k in 1..N - 1 {
            let i = j * N + k;
            if (h[i] as f64) < 0.012 {
                continue;
            }
            let d = (h[i] as f64).max(0.08);
            let u = (x[i] as f64 + x[i - 1] as f64) / 2. / d;
            let w = (z[i] as f64 + z[i - N] as f64) / 2. / d;
            let speed = (u * u + w * w).sqrt();
            let mut v = foam[i] as f64;
            if speed >= 0.02 {
                let a = (k as f64 - u * DT / 0.375).max(0.).min(N as f64 - 1.001);
                let b = (j as f64 - w * DT / 0.375).max(0.).min(N as f64 - 1.001);
                let f = a - a.floor();
                let g = b - b.floor();
                let c = b as usize * N + a as usize;
                v = (foam[c] as f64 * (1. - f) + foam[c + 1] as f64 * f) * (1. - g)
                    + (foam[c + N] as f64 * (1. - f) + foam[c + N + 1] as f64 * f) * g;
            }
            let diff = |d: usize| {
                if h[i + d] as f64 > 0.02 && h[i - d] as f64 > 0.02 {
                    (bed[i + d] as f64 + h[i + d] as f64 - bed[i - d] as f64 - h[i - d] as f64)
                        .abs()
                } else {
                    0.
                }
            };
            let slope = diff(1).max(diff(N)) / 0.75;
            let churn = ((speed - 1.9).max(0.) * 0.36).min(1.2)
                + ((slope - 0.5).max(0.) * 2.6).min(3.) * (speed * 0.5).min(1.);
            give[i] = (v * keep + DT * (1. - v / 0.8).max(0.) * churn).min(1.3) as f32;
        }
    }
    off
}

// Large synchronous crater only. No yields while this scratch is borrowed.
// Two sweeps have a dependency on the previous cell in each row.
const AREA: usize = 416 * 416;
static mut TERRAIN: [f32; AREA] = [0.; AREA];
#[no_mangle]
pub extern "C" fn terrain() -> *mut f32 {
    std::ptr::addr_of_mut!(TERRAIN).cast()
}

#[inline(always)]
fn raise(h: &mut [f32], i: usize, left: usize, up: usize, s: f64, q: f64) {
    let mut v = h[i] as f64;
    let a = h[left] as f64 - s;
    let b = h[up] as f64 - s;
    let c = h[up - 1] as f64 - q;
    let d = h[up + 1] as f64 - q;
    if v < a {
        v = a;
    }
    if v < b {
        v = b;
    }
    if v < c {
        v = c;
    }
    if v < d {
        v = d;
    }
    h[i] = v as f32;
}

#[no_mangle]
pub extern "C" fn limit(w: usize, d: usize, s: f64) {
    if w < 3 || d < 2 || w > AREA / d {
        return;
    }
    let h = unsafe { &mut *std::ptr::addr_of_mut!(TERRAIN) };
    let q = s * 1.4142;
    for row in 1..d {
        for x in 1..w - 1 {
            let i = row * w + x;
            raise(h, i, i - 1, i - w, s, q);
        }
    }
    for row in (0..d - 1).rev() {
        for x in (1..w - 1).rev() {
            let i = row * w + x;
            raise(h, i, i + 1, i + w, s, q);
        }
    }
}

// Borrow idle wave scratch for one synchronous preview. The first 11
// fields hold packed tiles, the last two hold samples and tile flags.
// No scratch view is retained by a history entry.
#[no_mangle]
pub extern "C" fn preview(cols: usize, rows: usize, bed: f64, slope: f64) -> bool {
    if cols == 0 || rows == 0 || cols > 52 || rows > 52 {
        return false;
    }
    let w = cols * 8;
    let n = cols * 2 + 1;
    let fields = unsafe { &mut *std::ptr::addr_of_mut!(GRID) };
    let (packed, rest) = fields.split_at_mut(11);
    let packed = packed.as_flattened_mut();
    let down = &rest[0];
    let flags = &rest[1];
    {
        let h = unsafe { &mut *std::ptr::addr_of_mut!(TERRAIN) };
        for (id, &flag) in flags[..cols * rows].iter().enumerate() {
            let (x, y) = (id % cols, id / cols);
            let start = (y * w + x) * 8;
            let k = (y * n + x) * 2;
            for j in 0..8 {
                let out = &mut h[start + j * w..][..8];
                let prev = &packed[id * 64 + j * 8..][..8];
                if flag == 0. {
                    out.copy_from_slice(prev);
                    continue;
                }
                let f = (j & 3) as f64 / 4.;
                let mix = |i: usize| down[i] as f64 * (1. - f) + down[i + n] as f64 * f;
                let a = k + (j >> 2) * n;
                let mut left = mix(a);
                for i in 0..2 {
                    let right = mix(a + i + 1);
                    for p in 0..4 {
                        let v = left + (right - left) * (p as f64 / 4.);
                        let had = prev[i * 4 + p] as f64;
                        out[i * 4 + p] = if v == 0. {
                            had
                        } else if v < 0. {
                            had + v * (1. + had.min(0.) / bed).max(0.)
                        } else if had >= 0. {
                            had.max(v)
                        } else {
                            had + v * (1. + had * 3.).max(0.)
                        } as f32;
                    }
                    left = right;
                }
            }
        }
    }
    limit(w, rows * 8, slope);
    let h = unsafe { &*std::ptr::addr_of!(TERRAIN) };
    let mut dest = 0;
    for (id, &flag) in flags[..cols * rows].iter().enumerate() {
        if flag == 0. {
            continue;
        }
        let start = ((id / cols) * w + id % cols) * 8;
        for j in 0..8 {
            packed[dest..dest + 8].copy_from_slice(&h[start + j * w..][..8]);
            dest += 8;
        }
    }
    true
}

// Playback owns the same scratch as a forward step. No terrain or water
// pointers survive a call. Match JS f64 interpolation and f32 storage.
#[no_mangle]
pub extern "C" fn playback(f: f64) {
    let grid = unsafe { &mut *std::ptr::addr_of_mut!(GRID) };
    let image = unsafe { &mut *std::ptr::addr_of_mut!(TERRAIN) };
    if f > 0. {
        use std::arch::wasm32::*;
        let (a, b) = grid.split_at_mut(5);
        for k in 0..5 {
            for i in (0..S).step_by(4) {
                let mix = |j| {
                    let from = f64x2(a[k][j] as f64, a[k][j + 1] as f64);
                    let to = f64x2(b[k][j] as f64, b[k][j + 1] as f64);
                    f32x4_demote_f64x2_zero(f64x2_add(
                        from,
                        f64x2_mul(f64x2_sub(to, from), f64x2_splat(f)),
                    ))
                };
                let v = i32x4_shuffle::<0, 1, 4, 5>(mix(i), mix(i + 2));
                unsafe {
                    v128_store(a[k].as_mut_ptr().add(i).cast(), v);
                }
            }
        }
    }
    let h = &grid[0];
    let bed = &grid[10];
    let block = &grid[11];
    let rows = wet_rows(h);
    for j in 0..N {
        let lo = rows[j]
            .0
            .min(rows[j + 1].0)
            .min(rows[j + 2].0)
            .saturating_sub(1);
        let hi = rows[j].1.max(rows[j + 1].1).max(rows[j + 2].1) + 1;
        for i in j * N..(j + 1) * N {
            let k = i * 4;
            if h[i] as f64 > 0.012 && block[i] == 0. {
                image[k] = bed[i] + h[i];
                image[k + 1] = h[i];
            } else if i % N < lo || i % N >= hi {
                image[k] = if block[i] != 0. {
                    0.
                } else {
                    (bed[i] as f64 - 0.02) as f32
                };
                image[k + 1] = -1.;
            } else {
                let mut y = 0.;
                let mut count = 0;
                let x = i % N;
                for r in (i / N).saturating_sub(1)..=(i / N + 1).min(N - 1) {
                    for c in x.saturating_sub(1)..=(x + 1).min(N - 1) {
                        let j = r * N + c;
                        if h[j] as f64 > 0.012 && block[j] == 0. {
                            y += bed[j] as f64 + h[j] as f64;
                            count += 1;
                        }
                    }
                }
                let level = if count > 0 {
                    y / count as f64
                } else {
                    f64::INFINITY
                };
                if block[i] != 0. {
                    image[k] = if count > 0 { level as f32 } else { 0. };
                    image[k + 1] = if count > 0 { 0.3 } else { -1. };
                } else {
                    image[k] = level.min(bed[i] as f64 - 0.02) as f32;
                    image[k + 1] = if count > 0 { image[k] - bed[i] } else { -1. };
                }
            }
            image[k + 2] = grid[3][i];
            image[k + 3] = grid[4][i];
        }
    }
}
