// Rapier: the still village as one triangle collider, a fixed 1/60 step, and `alpha` for those who draw in between.
import RAPIER from '@dimforge/rapier3d-compat'

export default async function physics(ctx) {
  await RAPIER.init(); const R = RAPIER, world = new R.World({ x: 0, y: -9.81, z: 0 }), H = 1 / 60; world.timestep = H
  const c = ctx.village?.collide
  if (c) world.createCollider(R.ColliderDesc.trimesh(new Float32Array(c.positions), new Uint32Array(c.indices), R.TriMeshFlags.FIX_INTERNAL_EDGES))
  else { // stand-in: flat square at y 3, the fountain as a drum
    world.createCollider(R.ColliderDesc.cuboid(70, .5, 70).setTranslation(0, 2.5, 0)); world.createCollider(R.ColliderDesc.cylinder(.4, 1.5).setTranslation(ctx.F.x, 3.1, ctx.F.z)) }
  world.step()
  const fixed = R.QueryFilterFlags.ONLY_FIXED, r = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), balls = new Map(), ONE = { x: 0, y: 0, z: 0, w: 1 }
  let acc = 0
  const STILL = 0x00010001   // her capsule is in group 2, so that rays and the camera pass through her
  const api = { R, world, H, alpha: 0, before: new Set(),   // before: (h) => {} runs ahead of every fixed step
    step(dt) { acc = Math.min(acc + dt, H * 6); while (acc >= H - 1e-9) { for (const f of api.before) f(H); world.step(); acc -= H } api.alpha = Math.max(0, acc / H) },
    // still things only; dir must be a unit vector
    ray(from, dir, max = 100) { r.origin = from; r.dir = dir; const h = world.castRayAndGetNormal(r, max, true, fixed, STILL); if (!h) return null; const t = h.timeOfImpact; return { dist: t, point: { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }, normal: h.normal } },
    ground(x, z, from = 60) { const h = api.ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }, from + 30); return h ? h.point.y : null },
    // how far a ball of this radius gets from `a` along unit `dir` before it touches something still
    sweep(a, dir, max, radius) { let s = balls.get(radius); if (!s) balls.set(radius, s = new R.Ball(radius)); const h = world.castShape(a, ONE, dir, s, 0, max, false, fixed, STILL); return h ? h.time_of_impact ?? h.timeOfImpact : max } }
  return api
}
