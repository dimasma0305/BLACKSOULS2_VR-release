use rapier3d::parry::utils::Array2;
use rapier3d::prelude::*;
use rayon::prelude::*;
use std::{cell::RefCell, slice, sync::OnceLock};

// The Bun host lends non-overlapping typed arrays for one synchronous call.
// Rayon joins all workers before the arrays can be reused by the JS thread.
fn jobs() -> &'static rayon::ThreadPool {
    static POOL: OnceLock<rayon::ThreadPool> = OnceLock::new();
    POOL.get_or_init(|| {
        rayon::ThreadPoolBuilder::new()
            .num_threads(
                std::thread::available_parallelism()
                    .map_or(1, |n| n.get().saturating_sub(1).clamp(1, 6)),
            )
            .build()
            .expect("worker pool")
    })
}

#[no_mangle]
pub extern "C" fn workers() -> u32 {
    jobs().current_num_threads() as u32
}

/// # Safety
/// The palette contains width * height RGB triples, one per sandbox tile.
/// Each tile emits 9 squares of 6 vertices with 12 floats apiece.
#[no_mangle]
pub unsafe extern "C" fn terrain_base(
    width: u32,
    height: u32,
    palette: *const [f32; 3],
    out: *mut [f32; 12],
) -> bool {
    if palette.is_null() || out.is_null() || width != 60 || height != 56 {
        return false;
    }
    let cells = (width * height) as usize;
    let colors = slice::from_raw_parts(palette, cells);
    let vertices = slice::from_raw_parts_mut(out, cells * 54);
    jobs().install(|| {
        vertices
            .par_chunks_mut(width as usize * 18)
            .enumerate()
            .for_each(|(z, row)| {
                for (x, quad) in row.chunks_exact_mut(6).enumerate() {
                    let [r, g, b] = colors[(z / 3) * width as usize + x / 3];
                    for (v, (dx, dz)) in
                        quad.iter_mut()
                            .zip([(0, 0), (0, 1), (1, 0), (1, 0), (0, 1), (1, 1)])
                    {
                        *v = [
                            (x + dx) as f32 * 0.5,
                            0.,
                            (z + dz) as f32 * 0.5,
                            0.,
                            1.,
                            0.,
                            r,
                            g,
                            b,
                            0.,
                            0.,
                            -1.,
                        ];
                    }
                }
            })
    });
    true
}

/// # Safety
/// xyzr is a single four-double sphere. Stones is n [i,j,k,material,floor]
/// records and mask has n bytes. Keep the support solve in Stones.take so
/// destruction, splits and rewind keep using the same graph.
#[no_mangle]
pub unsafe extern "C" fn blast_mask(
    n: u32,
    stones: *const [f64; 5],
    xyzr: *const [f64; 4],
    mask: *mut u8,
) -> bool {
    if n == 0 || n > 4_000_000 || stones.is_null() || xyzr.is_null() || mask.is_null() {
        return false;
    }
    let input = slice::from_raw_parts(stones, n as usize);
    let output = slice::from_raw_parts_mut(mask, n as usize);
    let [x, y, z, r] = *xyzr;
    jobs().install(|| {
        output
            .par_iter_mut()
            .zip(input)
            .with_min_len(512)
            .for_each(|(flag, s)| {
                let [i, j, k, mat, base] = *s;
                let soft = [1., 1.3, 1.25, 0.95, 0.95]
                    .get(mat as usize)
                    .copied()
                    .unwrap_or(1.);
                let reach = r * soft * (0.82 + 0.3 * (((i * 7. + j * 13. + k * 5.) % 10.) / 10.));
                let dx = (i + 0.5) * 0.5 - x;
                let dy = base + (k + 0.5) * 0.5 - y;
                let dz = (j + 0.5) * 0.5 - z;
                *flag = u8::from(dx * dx + dy * dy + dz * dz <= reach * reach);
            })
    });
    true
}

/// # Safety
/// Inputs have respectively 3, 3, 3, 2, 1 scalars per vertex. Output has 12.
#[no_mangle]
pub unsafe extern "C" fn mesh(
    n: u32,
    positions: *const [f32; 3],
    normals: *const [f32; 3],
    colors: *const [f32; 3],
    uv: *const [f32; 2],
    looks: *const u8,
    dst: *mut [f32; 12],
) -> bool {
    if n == 0
        || n > 4_000_000
        || positions.is_null()
        || normals.is_null()
        || colors.is_null()
        || uv.is_null()
        || looks.is_null()
        || dst.is_null()
    {
        return false;
    }
    let n = n as usize;
    let (pos, norm, tint, coords, layers, output) = (
        slice::from_raw_parts(positions, n),
        slice::from_raw_parts(normals, n),
        slice::from_raw_parts(colors, n),
        slice::from_raw_parts(uv, n),
        slice::from_raw_parts(looks, n),
        slice::from_raw_parts_mut(dst, n),
    );
    jobs().install(|| {
        output
            .par_iter_mut()
            .enumerate()
            .with_min_len(2048)
            .for_each(|(i, row)| {
                row[..3].copy_from_slice(&pos[i]);
                row[3..6].copy_from_slice(&norm[i]);
                row[6..9].copy_from_slice(&tint[i]);
                row[9..11].copy_from_slice(&coords[i]);
                row[11] = layers[i] as f32;
            })
    });
    true
}

// Bounded to the affected collision patch. Rapier uses column-major heights.
const SIDE: usize = 33;
const WIDTH: f32 = 16.0;
struct Scene {
    world: PhysicsWorld,
    handles: Vec<RigidBodyHandle>,
}
thread_local! { static SCENE: RefCell<Option<Scene>> = const { RefCell::new(None) }; }

/// # Safety
/// Heights has SIDE squared values and initial has n rows of [x,y,z,half,vx,vy,vz].
#[no_mangle]
pub unsafe extern "C" fn reset(n: u32, heights: *const f32, initial: *const [f32; 7]) -> bool {
    if n == 0 || n > 4096 || heights.is_null() || initial.is_null() {
        return false;
    }
    let mut world = PhysicsWorld::default();
    world.gravity = Vector::new(0., -14., 0.);
    world.integration_parameters.dt = 1.0 / 60.0;
    let h = Array2::new(
        SIDE,
        SIDE,
        slice::from_raw_parts(heights, SIDE * SIDE).to_vec(),
    );
    world.insert(
        RigidBodyBuilder::fixed(),
        ColliderBuilder::heightfield(h, Vector::new(WIDTH, 1., WIDTH)),
    );
    let mut handles = Vec::with_capacity(n as usize);
    for &[x, y, z, r, vx, vy, vz] in slice::from_raw_parts(initial, n as usize) {
        let (id, _) = world.insert(
            RigidBodyBuilder::dynamic()
                .translation(Vector::new(x, y, z))
                .linvel(Vector::new(vx, vy, vz))
                .linear_damping(0.02)
                .angular_damping(0.25),
            ColliderBuilder::cuboid(r, r, r)
                .density(2.2)
                .friction(0.6)
                .restitution(0.08),
        );
        handles.push(id);
    }
    SCENE.with(|cell| cell.replace(Some(Scene { world, handles })));
    true
}

/// # Safety
/// Output holds n rows of [x,y,z,half,qx,qy,qz,qw]. Radius is host-owned.
#[no_mangle]
pub unsafe extern "C" fn tick(n: u32, output: *mut [f32; 8]) -> bool {
    SCENE.with(|cell| {
        let mut state = cell.borrow_mut();
        let Some(scene) = state.as_mut() else {
            return false;
        };
        if n as usize != scene.handles.len() || output.is_null() {
            return false;
        }
        scene.world.step();
        let rows = slice::from_raw_parts_mut(output, n as usize);
        for (row, id) in rows.iter_mut().zip(&scene.handles) {
            let b = &scene.world.bodies[*id];
            row[..3].copy_from_slice(&b.translation().to_array());
            row[4..].copy_from_slice(&b.rotation().to_array());
        }
        true
    })
}

#[no_mangle]
pub extern "C" fn release_scene() {
    SCENE.with(|cell| cell.replace(None));
}
