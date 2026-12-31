// Only in the isolated benchmark view. Use the version shipped by the client.
import R from '@dimforge/rapier3d-compat';

export async function wasmHost() {
  await R.init();
  let world, bodies;
  return {
    workers: 0,
    draw(pass, args) { pass.drawIndirect(args, 0); },
    reset(h, initial) {
      world?.free();
      world = new R.World({ x: 0, y: -14, z: 0 });
      world.timestep = 1 / 60;
      world.createCollider(R.ColliderDesc.heightfield(32, 32, h, { x: 16, y: 1, z: 16 }),
        world.createRigidBody(R.RigidBodyDesc.fixed()));
      bodies = [];
      for (let i = 0; i < initial.length; i += 7) {
        const [x, y, z, r, vx, vy, vz] = initial.subarray(i, i + 7);
        const b = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x, y, z)
          .setLinvel(vx, vy, vz).setLinearDamping(0.02).setAngularDamping(0.25));
        world.createCollider(R.ColliderDesc.cuboid(r, r, r).setDensity(2.2).setFriction(0.6).setRestitution(0.08), b);
        bodies.push(b);
      }
    },
    tick(poses) {
      world.step();
      for (let i = 0; i < bodies.length; i++) {
        const p = bodies[i].translation(), q = bodies[i].rotation(), k = i * 8;
        poses[k] = p.x; poses[k+1] = p.y; poses[k+2] = p.z;
        poses[k+4] = q.x; poses[k+5] = q.y; poses[k+6] = q.z; poses[k+7] = q.w;
      }
    },
    dispose() { world?.free(); world = null; },
  };
}
