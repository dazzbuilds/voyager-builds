// Third person over her right shoulder, looking past her at the horizon; keeps out of walls, leans over the fountain, and does scripted shots.
import * as THREE from 'three'
const D = Math.PI / 180, V = () => new THREE.Vector3(), ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const noise = (t, s) => Math.sin(t * 31.7 + s) * .5 + Math.sin(t * 57.3 + s * 2.1) * .3 + Math.sin(t * 97.9 + s * 3.7) * .2

export default function camera(ctx) {
  const cam = ctx.cam, F = ctx.F, pivot = V(), pos = V(), look = V(), tmp = V(), dir = V(), from = V(), at = V(), fpos = V(), flook = V(), q = new THREE.Quaternion(), UP = V().set(0, 1, 0)
  let t = 0, boom = 3.4, side = .55, fov = 58, lean = 0, first = true, amp = 0, ampT = 1, ampLeft = 0, punch = 0, punchT = 1, punchLeft = 0
  const nearZ = cam.near; let S = null, sk = 0   // scripted shot and how far it has taken over
  // hands off the mouse: turn along behind her, and look up when the giant face is in front
  let idle = 0; const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)); function auto(dt) { const h = ctx.hero; if (!h || idle < 1) return; const k = Math.min(1, (idle - 1) / 1.5); let want = -4 * D; const f = api.face; if (f) { const dx = f.x - h.pos.x, dz = f.z - h.pos.z, d = Math.hypot(dx, dz), front = (dx * Math.sin(api.yaw) + dz * Math.cos(api.yaw)) / (d || 1); if (front > .1) want = Math.min(9 * D, Math.max(-4 * D, (Math.atan2(f.y - h.pos.y - 1.4, d) - 24 * D) * Math.min(1, front * 1.6))) }
    api.pitch += (want - api.pitch) * Math.min(1, dt * 1.6 * k); const sp = Math.hypot(h.vel.x, h.vel.z), a = wrapA((h.yaw ?? 0) - api.yaw); if (sp > .8 && !f) api.yaw += Math.sin(a) * Math.min(1, sp / 4) * dt * .9 * k }
  const api = { face: null, hand: () => { idle = 0 }, yaw: 0, pitch: -4 * D, dist: 3.4, sense: .0024, step, get inShot() { return !!S && !S.leaving },
    shake(a, seconds = .5) { if (a >= amp * ampLeft / ampT) { amp = a; ampT = ampLeft = Math.max(.01, seconds) } },
    kick(deg, seconds = .35) { punch = deg; punchT = punchLeft = Math.max(.01, seconds) },
    // from / look: Vector3 or () => Vector3; follow: they are offsets from her feet
    // round: a point the camera circles on its way in and out, instead of flying straight through it
    shot({ from, look, fov = 50, time = 1.2, ease, follow = false, round = null }) { S = { from, look, fov, round, time: Math.max(1e-3, time), ease: ease || (k => ss(0, 1, k)), follow, fromP: cam.position.clone(), fromL: cam.getWorldDirection(V()).multiplyScalar(6).add(cam.position), fromF: cam.fov, k: 0, leaving: false } },
    // into the fountain without a cut: 50 times smaller, and out behind her again. The place X is the same spot in every world.
    // Half way the camera is moved to the next bigger world, where everything looks exactly the same.
    dive({ time = 6.5, over = V().set(0, 5.2, -3.1), done } = {}) { Z = { t: 0, time, over, done, A: cam.position.clone().sub(X), a: cam.getWorldDirection(V()), f: cam.fov }; S = null }, get diving() { return !!Z }, get lean() { return lean },
    end(time) { if (S && !S.leaving) { S.leaving = true; S.outT = Math.max(1e-3, time ?? S.time); S.k = 1 } } }
  const X = V().copy(F).multiplyScalar(ctx.N / (ctx.N - 1)); X.y = F.y * ctx.N / (ctx.N - 1); let Z = null
  const circle = (a, b, k, c) => { const ax = a.x - c.x, az = a.z - c.z, bx = b.x - c.x, bz = b.z - c.z, A = Math.atan2(ax, az), w = A + wrapA(Math.atan2(bx, bz) - A) * k, r = Math.hypot(ax, az) + (Math.hypot(bx, bz) - Math.hypot(ax, az)) * k; return a.set(c.x + Math.sin(w) * r, a.y + (b.y - a.y) * k, c.z + Math.cos(w) * r) }
  const get = v => typeof v === 'function' ? v() : v

  function step(dt) {
    t += dt; const h = ctx.hero, I = ctx.input
    if (I && !(S && !S.leaving)) { api.yaw -= I.look.x * api.sense; api.pitch = Math.min(60 * D, Math.max(-35 * D, api.pitch - I.look.y * api.sense)); idle = Math.abs(I.look.x) + Math.abs(I.look.y) > .5 ? 0 : idle + dt; auto(dt) }
    if (I) I.look.x = I.look.y = 0
    const speed = h ? Math.hypot(h.vel.x, h.vel.z) : 0, base = h ? h.pos : tmp.set(F.x, 3, F.z - 3)
    // lag: tight along the ground, softer in height so that steps do not jolt
    tmp.copy(base).y += 1.72; if (first) { pivot.copy(tmp) } else { const k = 1 - Math.exp(-dt * 16), ky = 1 - Math.exp(-dt * 8); pivot.x += (tmp.x - pivot.x) * k; pivot.z += (tmp.z - pivot.z) * k; pivot.y += (tmp.y - pivot.y) * ky }
    const y = api.yaw, p = api.pitch, f = dir.set(Math.sin(y), 0, Math.cos(y)), rx = -f.z, rz = f.x
    // looking up turns the head more than it sinks the camera
    const orbit = p < 0 ? p : p * .22, co = Math.cos(orbit), so = Math.sin(orbit)
    // shoulder first, then the boom behind it, both as a ball against the walls
    const back = V().set(-f.x * co, -so, -f.z * co), sideDir = V().set(rx, 0, rz)
    let sd = .55, len = 3.4 + .5 * ss(2, 5.6, speed)
    if (ctx.px) { sd = Math.max(0, ctx.px.sweep(pivot, sideDir, .55, .18)) }
    side = sd < side || first ? sd : side + (sd - side) * (1 - Math.exp(-dt * 4)); from.copy(pivot).addScaledVector(sideDir, side)
    let free = ctx.px ? Math.max(.35, ctx.px.sweep(from, back, len, .2)) : len
    // the giant's legs are not walls for the physics, but a leg must not stand between her and the camera: a round pillar per leg
    const legs = ctx.cat?.feet; if (legs) for (const n in legs) { const w = legs[n].w, cx = (w.x - F.x) * 50 - from.x, cz = (w.z - F.z) * 50 - from.z, cy = (w.y - F.y) * 50; if (cy > from.y + 2) continue; const R = 2.1, hl = Math.hypot(back.x, back.z) || 1, ux = back.x / hl, uz = back.z / hl, m = cx * ux + cz * uz, d2 = cx * cx + cz * cz - m * m; if (m <= 0 || d2 > R * R || cx * cx + cz * cz < R * R) continue; free = Math.min(free, Math.max(.9, (m - Math.sqrt(R * R - d2)) / hl - .25)) }
    boom = free < boom || first ? free : boom + (free - boom) * (1 - Math.exp(-dt * 2.6)); api.dist = boom
    pos.copy(from).addScaledVector(back, boom); pos.y += Math.max(0, 2 - boom) * .3   // squeezed against a wall: rise, so her hat does not fill the picture
    look.set(f.x * Math.cos(p), Math.sin(p), f.z * Math.cos(p)).add(pos)
    let wantFov = 58 + 8 * ss(2, 5.6, speed)
    // over the fountain: close and high enough that the little village fills the picture
    const near = h ? 1 - ss(3.4, 3.9, Math.hypot(base.x - F.x, base.z - F.z)) : 0
    const want = near * ss(-9 * D, -24 * D, p); lean += (want - lean) * (first ? 1 : 1 - Math.exp(-dt * 3.2))
    if (lean > .001) { const k = ss(0, 1, lean); fpos.set(F.x - f.x * .92, F.y + .86, F.z - f.z * .92); flook.set(F.x + f.x * .04, F.y + .02, F.z + f.z * .04)
      // swing up and over, not through her head
      pos.lerp(fpos, k); pos.y += Math.sin(Math.PI * k) * .45; look.sub(cam.position).normalize(); look.set(f.x * Math.cos(p), Math.sin(p), f.z * Math.cos(p)).multiplyScalar(2).add(pos).lerp(flook, k); wantFov += (52 - wantFov) * k }
    fov = first ? wantFov : fov + (wantFov - fov) * (1 - Math.exp(-dt * 4)); let fv = fov; first = false
    if (S) {
      S.k = Math.min(1, Math.max(0, S.k + (S.leaving ? -dt / S.outT : dt / S.time))); sk = S.ease(S.k)
      at.copy(get(S.from)); const sl = V().copy(get(S.look)); if (S.follow && h) { at.add(h.pos); sl.add(h.pos) }
      if (S.leaving) { look.sub(pos).multiplyScalar(6 / (look.length() || 1)).add(pos); if (S.round) circle(pos, at, sk, get(S.round)); else pos.lerp(at, sk); look.lerp(sl, sk); fv += (S.fov - fv) * sk; if (S.k <= 0) S = null }
      else { if (S.round) circle(pos.copy(S.fromP), at, sk, get(S.round)); else pos.copy(S.fromP).lerp(at, sk); look.copy(S.fromL).lerp(sl, sk); fv = S.fromF + (S.fov - S.fromF) * sk } }
    if (Z) { Z.t += dt; const u = Math.min(1, Z.t / Z.time), e = u * u * u * (u * (u * 6 - 15) + 10) * .55 + ss(0, 1, u) * .45, R = V().copy(Z.A).lerp(Z.over, ss(0, .34, e)), B = V().copy(pos).sub(X), b = V().copy(look).sub(pos).normalize(), wb = ss(.60, 1, e); R.lerp(B, wb); let s = Math.pow(ctx.N, -e); const d = V().copy(Z.a).lerp(V().copy(R).normalize().negate(), ss(0, .26, e)).lerp(b, ss(.72, 1, e)).normalize(); if (s < .1414) s *= ctx.N
      pos.copy(X).addScaledVector(R, s); look.copy(pos).addScaledVector(d, 5 * s); fv = Z.f + (fv - Z.f) * e; ctx.dive = { s, e }; ctx.G.uAir.value = 1 / s; cam.near = nearZ * Math.min(1, s); if (u >= 1) { const f = Z.done; Z = null; ctx.dive = null; ctx.G.uAir.value = 1; cam.near = nearZ; cam.updateProjectionMatrix(); f?.() } else cam.updateProjectionMatrix() }
    // shake and punch
    let roll = 0; const jolt = V()
    if (ampLeft > 0) { ampLeft -= dt; const a = amp * Math.max(0, ampLeft / ampT) ** 2; jolt.set(noise(t, 1), noise(t, 7), noise(t, 13)).multiplyScalar(a); roll = noise(t * .8, 19) * a * .12 }
    if (punchLeft > 0) { punchLeft -= dt; const u = 1 - Math.max(0, punchLeft / punchT); fv += punch * Math.sin(Math.PI * Math.min(1, Math.sqrt(u))) }
    cam.position.copy(pos).add(jolt); cam.up.copy(UP); cam.lookAt(look.add(jolt)); if (roll) cam.rotateZ(roll)
    if (Math.abs(cam.fov - fv) > 1e-3) { cam.fov = fv; cam.updateProjectionMatrix() }
  }
  api.snap = () => { first = true; lean = 0 }
  return api
}
