// The woman in the red dress: walks on Rapier, blends the clips by her real speed, and uses her arms, knees and neck on top.
import * as THREE from 'three'
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), UP = V(0, 1, 0)
const clamp = THREE.MathUtils.clamp, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
const ease = (v, to, rate, dt) => v + (to - v) * (1 - Math.exp(-rate * dt)), toward = (v, to, d) => v + clamp(to - v, -d, d)
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
const DOWN = { x: 0, y: -1, z: 0 }, WALK = 1.7, RUN = 5.6, RAD = .24, HALF = 1.65 / 2 - RAD, GAP = .012

export default async function hero(ctx) {
  const gltf = await ctx.load('m/hero.glb'), model = gltf.scene, meta = gltf.scene.userData.clips, group = new THREE.Group(); group.add(model)
  const bone = {}; model.traverse(o => { if (o.isMesh) { o.frustumCulled = false; const g = o.geometry; g.computeBoundingBox(); const lo = g.boundingBox.min.y, hi = g.boundingBox.max.y - lo
    // seen from below she is as big as a hill: under the dress there is a lining, nothing else
    ctx.dress(o.material, { key: 'hero', extra: s => { s.uniforms.uHem = { value: new THREE.Vector2(lo + hi * .418, lo + hi * .57) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position.xy;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRest; uniform vec2 uHem;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 c = diffuseColor.rgb; float y = vRest.y, grey = step(c.r, c.b * 1.45); if (y > uHem.x && y < uHem.y) { if (c.g > c.r * .16) diffuseColor.rgb = vec3(.40, .010, .018); } else if (y > uHem.x - (abs(vRest.x) < .03 ? .075 : .035) && y < uHem.y) { if (grey > .5) diffuseColor.rgb = vec3(.40, .010, .018); } else if (y > -.80 && y < uHem.x) { if (grey > .5 || (c.r < .17 && y > -.62)) diffuseColor.rgb = vec3(.47, .27, .19); } }') } }) } if (o.name && !o.isMesh) bone[o.name] = o })
  ctx.add(group, 'move')
  const mixer = new THREE.AnimationMixer(model), act = {}
  for (const c of gltf.animations) { const a = mixer.clipAction(c); a.play(); a.paused = true; a.weight = 0; act[c.name] = a }
  const bones = Object.values(bone).filter(b => b.isBone), saved = bones.map(b => b.quaternion.clone()), hips0 = bone.Hips.position.clone()

  // --- body in the physics world
  const px = ctx.px, R = px.R, col = px.world.createCollider(R.ColliderDesc.capsule(HALF, RAD).setCollisionGroups(0x0002ffff)), cc = px.world.createCharacterController(GAP)
  cc.enableAutostep(.32, .12, false); cc.enableSnapToGround(.3); cc.setMaxSlopeClimbAngle(50 * Math.PI / 180); cc.setMinSlopeSlideAngle(50 * Math.PI / 180); cc.setSlideEnabled(true)
  const cur = V(ctx.F.x, 3, ctx.F.z - 2.6), prev = cur.clone(), safe = cur.clone(), v = V(0, 0, 0), push = V(0, 0, 0)
  let yaw = 0, yawPrev = 0, grounded = true, airT = 0, jumping = false, jumpWanted = 0, stepUp = 0
  const centre = p => ({ x: p.x, y: p.y + HALF + RAD + GAP, z: p.z })
  col.setTranslation(centre(cur))

  const events = {}, emit = (n, a) => events[n]?.forEach(f => f(a))
  const S = { pos: cur.clone(), vel: V(0, 0, 0), group, bones: bone, state: 'idle', get yaw() { return yaw }, set yaw(a) { yaw = yawPrev = a }, get grounded() { return grounded },
    go: null,   // scripted walking instead of the player: { x, z, run } in world axes
    busy: false, on(n, f) { (events[n] ||= new Set()).add(f) } }

  // what she is busy with
  let one = null                       // a one-off clip: { name, t, from, to, rate, move, then, done }
  let held = null, holdW = 0, reachJob = null, petOn = false, petGet = null, petW = 0, cowerTo = 0, cower = 0, look = null, lookW = 0, lookWant = 0, pickJob = null

  // ground all round her, not the lip of the quay: a place worth coming back to
  const firm = () => [[.6, 0], [-.6, 0], [0, .6], [0, -.6]].every(([x, z]) => px.ray({ x: cur.x + x, y: cur.y + .4, z: cur.z + z }, DOWN, .9))
  function fixed(h) {
    prev.copy(cur); yawPrev = yaw
    const I = ctx.input, cy = ctx.camera?.yaw ?? 0; let wx = 0, wz = 0, run = false
    const locked = (one && !one.move) || reachJob || pickJob
    if (S.go) { wx = S.go.x; wz = S.go.z; run = !!S.go.run } else if (I && !ctx.camera?.inShot) { const fx = Math.sin(cy), fz = Math.cos(cy); wx = fx * I.move.y - fz * I.move.x; wz = fz * I.move.y + fx * I.move.x; run = I.run }
    let m = Math.min(1, Math.hypot(wx, wz)); if (locked) m = 0
    const top = (run ? RUN : WALK) * (petW > .3 && m < .1 ? 0 : 1) * (held ? (run ? .82 : .92) : 1) * (1 - .12 * cower), n = Math.hypot(wx, wz) || 1, tx = wx / n * m * top, tz = wz / n * m * top
    // quick but with weight
    const rate = (Math.hypot(tx, tz) > Math.hypot(v.x, v.z) ? 12 : 15) * (grounded ? 1 : .3), dx = tx - v.x, dz = tz - v.z, dl = Math.hypot(dx, dz), k = dl > rate * h ? rate * h / dl : 1
    if (grounded || m > .05) { v.x += dx * k; v.z += dz * k }
    if (m > .05) { const want = Math.atan2(wx, wz), d = turn(yaw, want); yaw += clamp(d * (1 - Math.exp(-12 * h)), -11 * h, 11 * h) }
    if (jumpWanted > 0) { jumpWanted -= h; if (airT < .12 && !locked && !jumping) { v.y = Math.sqrt(2 * 9.81 * .9); jumping = true; grounded = false; airT = .2; jumpWanted = 0; cc.disableSnapToGround(); emit('jump', cur) } }
    v.y = Math.max(-18, v.y - 9.81 * h)
    col.setTranslation(centre(cur))
    cc.computeColliderMovement(col, { x: (v.x + push.x) * h, y: v.y * h, z: (v.z + push.z) * h }, R.QueryFilterFlags.ONLY_FIXED, 0x00010001)
    const mv = cc.computedMovement(), was = grounded; grounded = cc.computedGrounded() && v.y <= 0
    cur.x += mv.x; cur.y += mv.y; cur.z += mv.z
    // Rapier's own autostep gives up at a slow walk, where a tick is 3 cm: lift her onto the lip ourselves
    const mt = Math.hypot(tx, tz)
    if (was && !jumping && mt > .3 && (mv.x * tx + mv.z * tz) / mt < mt * h * .6) {
      const ux = tx / mt, uz = tz / mt, ax = cur.x + ux * (RAD + .06), az = cur.z + uz * (RAD + .06), hit = px.ray({ x: ax, y: cur.y + .6, z: az }, DOWN, .6)
      const up = hit ? hit.point.y - cur.y : 0
      if (up > .03 && up < .43 && hit.normal.y > .6 && !px.ray({ x: ax, y: hit.point.y + .1, z: az }, UP, 1.55)) { cur.y += up + .015; cur.x += ux * .07; cur.z += uz * .07; stepUp += up; grounded = true; v.x = tx; v.z = tz }
    }
    // what the walls took is gone from the speed too
    const got = Math.hypot(mv.x / h - push.x, mv.z / h - push.z), had = Math.hypot(v.x, v.z); if (had > .1 && got < had * .6 && mv.y <= .001) { v.x *= ease(1, got / had, 20, h); v.z *= ease(1, got / had, 20, h) }
    if (grounded) { if (!was && airT > .2) emit('land', cur); if (was && Math.abs(mv.y) > .06) stepUp += mv.y; airT = 0; jumping = false; v.y = -.6; cc.enableSnapToGround(.3); if (cur.y > .9 && firm()) safe.copy(cur) }
    else { airT += h; if (mv.y > -1e-4 && v.y < -1 && airT > .3) v.y = -1; if (v.y > 0 && mv.y < v.y * h * .3) v.y = 0 }
    push.multiplyScalar(Math.exp(-3.2 * h))
    // nobody climbs into the little world: the fountain is a wall as high as she can jump
    const ox = cur.x - ctx.F.x, oz = cur.z - ctx.F.z, or = Math.hypot(ox, oz), keep = 1.5 + RAD
    if (or < keep && cur.y < ctx.F.y + 1.6) { const k = keep / (or || 1); cur.x = ctx.F.x + ox * k; cur.z = ctx.F.z + (or ? oz * k : -keep) }
    if (cur.y < -.7) { emit('splash', cur.clone()); cur.copy(safe); prev.copy(safe); v.set(0, 0, 0); push.set(0, 0, 0); stepUp = 0; ctx.camera?.snap?.() }   // into the sea: back where she last stood, before the camera sees under it
    col.setTranslation(centre(cur))
  }
  px.before.add(fixed)

  // --- pose helpers
  const a = V(), b = V(), c = V(), d = V(), e = V(), u = V(), w = V(), q1 = Q(), q2 = Q(), q3 = Q()
  const wp = (o, out) => out.setFromMatrixPosition(o.matrixWorld)
  function spin(o, q) { o.parent.getWorldQuaternion(q2); o.quaternion.premultiply(q3.copy(q2).invert().multiply(q).multiply(q2)); o.updateMatrixWorld(true) }   // turn a bone by a world rotation
  const bend = (o, axis, ang) => ang && spin(o, q1.setFromAxisAngle(axis, ang))
  // two-bone reach: root -> mid -> end goes to target, the joint bulges towards pole
  const l0 = Q(), l1 = Q()
  function ik(root, mid, end, target, pole, weight) {
    if (weight < .002) return
    l0.copy(root.quaternion); l1.copy(mid.quaternion)
    const A = wp(root, a), B = wp(mid, b), C = wp(end, c), ab = A.distanceTo(B), bc = B.distanceTo(C)
    u.copy(target).sub(A); const dist = clamp(u.length(), Math.abs(ab - bc) + .01, (ab + bc) * .999); u.normalize()
    w.copy(pole).addScaledVector(u, -pole.dot(u)).normalize()
    const cos = clamp((ab * ab + dist * dist - bc * bc) / (2 * ab * dist), -1, 1)
    e.copy(A).addScaledVector(u, ab * cos).addScaledVector(w, ab * Math.sqrt(1 - cos * cos))
    spin(root, Q().setFromUnitVectors(d.copy(B).sub(A).normalize(), e.clone().sub(A).normalize()))
    const B2 = wp(mid, b), C2 = wp(end, c), goal = V().copy(A).addScaledVector(u, dist)
    spin(mid, Q().setFromUnitVectors(C2.sub(B2).normalize(), goal.sub(B2).normalize()))
    if (weight < .999) { root.quaternion.slerpQuaternions(l0, root.quaternion.clone(), weight); mid.quaternion.slerpQuaternions(l1, mid.quaternion.clone(), weight); root.updateMatrixWorld(true) }
  }
  const fwd = V(), left = V(), P = {}   // her own directions
  const local = (out, x, y, z) => out.copy(group.position).addScaledVector(left, x).addScaledVector(fwd, z).setY(group.position.y + y)
  const arm = (s, target, weight, pole) => ik(bone[s + 'Arm'], bone[s + 'ForeArm'], bone[s + 'Hand'], target, pole || V().copy(left).multiplyScalar(s === 'Left' ? .7 : -.7).addScaledVector(UP, -1).addScaledVector(fwd, -.35), weight)
  S.hand = out => { const h = wp(bone.RightHand, out), f = wp(bone.RightForeArm, w); return out.addScaledVector(f.sub(h).normalize(), -.075) }

  // bend the back until the shoulder is within arm's length of the thing
  function need(target, max) { let got = 0; const sh = bone.RightArm; for (let i = 0; i < 9 && got < max; i++) { if (wp(sh, a).distanceTo(target) < .5) break; const s = .1; bend(bone.Spine02, left, s * .65); bend(bone.Spine01, left, s * .35); got += s } bend(bone.Spine02, left, -got * .65); bend(bone.Spine01, left, -got * .35); return got }

  // --- actions
  const play = (name, o = {}) => { if (['idle', 'walk', 'run', 'jump'].includes(name)) return { done: true }; one = { name, t: 0, w: 0, dur: meta[name].dur, rate: 1, move: false, fadeIn: .15, fadeOut: .3, ...o, job: { done: false } }; return one.job }
  S.play = play
  S.cheer = () => play('cheer', { move: false, fadeIn: .2 })
  S.throwIt = () => play('throw', { rate: 1.5 })
  S.knock = (dir, strength = 1) => { for (const j of [reachJob?.job, pickJob?.job]) if (j) j.cancelled = true; reachJob = pickJob = null; petOn = false; S.hold(null); const l = Math.hypot(dir.x, dir.z) || 1, nx = dir.x / l, nz = dir.z / l
    yaw = yawPrev = Math.atan2(-nx, -nz); v.set(0, 0, 0); push.set(nx, 0, nz).multiplyScalar(2.2 + 3.2 * strength); if (strength > .45) { v.y = .7 * strength; jumping = true; cc.disableSnapToGround() }
    emit('knock', cur); return play('knock', { rate: 1.05, fadeIn: .12, fadeOut: .01, then: () => play('standup', { rate: .95, t: 0, w: 1, fadeIn: .55, under: 'knock', fadeOut: .3 }) }) }
  S.pick = target => { const job = { done: false, reached: false }; pickJob = { t: 0, job, target: target.clone?.() || V(target.x, target.y, target.z) }; return job }
  S.hold = (obj, o = {}) => { if (!obj) { held = null; return } if (!obj.parent) ctx.add(obj, 'move'); const box = new THREE.Box3().setFromObject(obj), s = box.getSize(V(0, 0, 0))
    held = { obj, two: !!o.two, offset: o.offset || V(0, 0, 0), half: o.width ? o.width / 2 : clamp(Math.max(s.x, s.z) * .5, .07, .26) } }
  S.reach = ({ target, both = false, time = 1.3 }) => { const job = { done: false, reached: false }; reachJob = { target: target.clone(), both, time, t: 0, job }; return job }
  S.pet = (getTarget, on = true) => { petOn = on; if (getTarget) petGet = getTarget }
  S.cower = k => cowerTo = clamp(k, 0, 1)
  S.lookAt = (p, weight = 1) => { if (p) look = p; lookWant = p ? weight : 0 }
  S.teleport = (p, ang = yaw) => { cur.set(p.x, p.y, p.z); prev.copy(cur); safe.copy(cur); v.set(0, 0, 0); push.set(0, 0, 0); yaw = yawPrev = ang; stepUp = 0; airT = 0; grounded = true; one = reachJob = pickJob = null; col.setTranslation(centre(cur)); S.pos.copy(cur); group.position.copy(cur); group.rotation.y = ang; group.updateMatrixWorld(true); ctx.camera?.snap?.() }

  if (ctx.input) ctx.input.on('jump', () => { if (!ctx.camera?.inShot && !S.go) jumpWanted = .12 })
  S.jump = () => jumpWanted = .12

  // --- every picture
  let t = 0, phase = 0, spd = 0, moveW = 0, runW = 0, airW = 0, dip = 0, dipV = 0, lean = 0, leanSide = 0, spine = 0, drop = 0, petBend = 0, lastYaw = 0, lastSpd = 0, headY = 0, headP = 0
  const feet = [{ s: 'Left', d: 0 }, { s: 'Right', d: 0 }], tgt = V(0, 0, 0), stroke = V(0, 0, 0), mid = V(0, 0, 0)
  S.on('land', () => dipV -= 1.4)

  S.step = dt => {
    if (dt <= 0) return
    t += dt; const al = px.alpha
    stepUp *= Math.exp(-dt * 14)
    group.position.lerpVectors(prev, cur, al); group.position.y -= stepUp; const gy = yawPrev + turn(yawPrev, yaw) * al; group.rotation.y = gy
    S.pos.copy(group.position); S.vel.set(v.x + push.x, v.y, v.z + push.z)
    fwd.set(Math.sin(gy), 0, Math.cos(gy)); left.set(fwd.z, 0, -fwd.x)
    const real = Math.hypot(v.x, v.z); spd = ease(spd, one && !one.move ? 0 : real, 14, dt)

    // ---- weights of the clips
    for (const k in act) act[k].weight = 0
    moveW = ss(.08, .9, spd); runW = ss(1.9, 3.9, spd); airW = toward(airW, !grounded && airT > .12 ? 1 : 0, dt * (grounded ? 9 : 6))
    const stride = THREE.MathUtils.lerp(meta.walk.speed * meta.walk.dur * (.62 + .38 * ss(.2, 1.5, spd)), meta.run.speed * meta.run.dur, runW), was = phase
    if (spd > .08) phase = (phase + spd * dt / stride) % 1; else phase = 0
    if (grounded && moveW > .5 && Math.floor(was * 2) !== Math.floor(phase * 2)) emit('step', { pos: group.position, speed: spd, foot: phase < .5 ? 'left' : 'right' })
    let oneW = 0
    if (one) { one.t += dt * one.rate; const len = one.dur
      oneW = Math.min(1, one.fadeIn ? one.t / (one.fadeIn * one.rate) : 1); const out = one.then ? 1 : ss(0, one.fadeOut * one.rate, len - one.t); oneW = ss(0, 1, oneW) * out
      if (one.move && real > .3) oneW = 0
      const x = act[one.name]; x.weight = oneW; x.time = Math.min(len - 1e-3, one.t)
      if (one.under) { const y = act[one.under]; y.weight = 1 - oneW; y.time = meta[one.under].dur - 1e-3; oneW = 1 }
      if (one.t >= len) { one.job.done = true; const n = one.then; one = null; n?.() } }
    let rest = 1 - oneW
    act.jump.weight = rest * airW; act.jump.time = clamp(.26 - v.y * .05, .06, meta.jump.dur - .02); rest *= 1 - airW
    const loop = (n, at) => act[n].time = ((at % 1) + 1) % 1 * meta[n].dur
    loop('walk', phase + meta.walk.phase); loop('run', phase + meta.run.phase)
    act.walk.weight = rest * moveW * (1 - runW); act.run.weight = rest * moveW * runW; act.idle.weight = rest * (1 - moveW); act.idle.time = (t * .9) % meta.idle.dur
    if (pickJob) { const p = pickJob; p.t += dt * 1.25; const k = ss(0, .25, p.t) * ss(0, .35, meta.pick.dur - p.t); for (const n in act) act[n].weight *= 1 - k; act.pick.weight = k; act.pick.time = Math.min(meta.pick.dur - 1e-3, p.t) }
    for (let i = 0; i < bones.length; i++) bones[i].quaternion.copy(saved[i]); bone.Hips.position.copy(hips0)
    mixer.update(0)
    for (let i = 0; i < bones.length; i++) saved[i].copy(bones[i].quaternion); hips0.copy(bone.Hips.position)
    group.updateMatrixWorld(true)

    // ---- what she does on top
    cower = ease(cower, cowerTo, 7, dt); const calm = !one && !pickJob
    const still = 1 - ss(.15, .6, real)
    // pet: who, how low
    petW = toward(petW, petOn && calm && !reachJob && still > .5 ? 1 : 0, dt * 2.2); const pw = ss(0, 1, petW)
    let wantDrop = .27 * cower, kneel = 0, wantSpine = .28 * cower
    if (petW > 0 && petGet) { const g = petGet(); tgt.copy(g); const th = tgt.y - group.position.y; const low = 1 - ss(.55, 1.15, th); kneel = pw * (1 - ss(.45, .85, th))
      wantDrop += pw * low * clamp(.80 - th * .6, 0, .52)
      if (petOn && still > .5) { const d2 = turn(yaw, Math.atan2(tgt.x - cur.x, tgt.z - cur.z)); yaw += clamp(d2, -5 * dt, 5 * dt) } }
    let rk = 0
    if (reachJob) { const r = reachJob; r.t += dt / r.time; rk = ss(0, .42, r.t) * (1 - ss(.68, 1, r.t)); if (r.t >= .5 && !r.job.reached) { r.job.reached = true; emit('reached', r.target) }
      const d2 = turn(yaw, Math.atan2(r.target.x - cur.x, r.target.z - cur.z)); yaw += clamp(d2, -8 * dt, 8 * dt)
      wantDrop += rk * clamp((1.0 - (r.target.y - group.position.y)) * .55, .04, .45); if (r.t >= 1) { r.job.done = true; reachJob = null } }
    // lean into the run and the turns
    const dyaw = turn(lastYaw, gy) / dt; lastYaw = gy; const acc = (real - lastSpd) / dt; lastSpd = real
    lean = ease(lean, grounded ? clamp(acc * .012, -.1, .13) + .05 * runW * moveW : 0, 6, dt); leanSide = ease(leanSide, clamp(-dyaw * real * .006, -.16, .16), 6, dt)
    dipV += (-dip * 130 - dipV * 17) * dt; dip += dipV * dt
    drop = ease(drop, wantDrop, 9, dt)

    // feet find the steps under them
    let low = 0
    for (const f of feet) { wp(bone[f.s + 'Foot'], a); let d2 = 0
      if (grounded && !one && moveW < .9) { const h = px.ray({ x: a.x, y: group.position.y + .5, z: a.z }, { x: 0, y: -1, z: 0 }, 1.1); if (h) { d2 = h.point.y - group.position.y; if (Math.abs(d2) > .34) d2 = 0 } }
      f.d = ease(f.d, d2, 14, dt); low = Math.min(low, f.d) }
    const lying = one && (one.name === 'standup' || one.name === 'knock' && one.t > .9)
    const down = drop - low * (1 - moveW * .5) - dip, needFeet = lying || down > .004 || kneel > .01 || feet.some(f => Math.abs(f.d) > .008)
    if (needFeet) {
      const want = feet.map(f => { const p = V(0, 0, 0); wp(bone[f.s + 'Foot'], p); p.y += f.d; if (lying) p.y = Math.max(p.y, group.position.y + .08); bone[f.s + 'Foot'].getWorldQuaternion(f.q ||= Q()); return p })
      // hips down and a little back; kneeling puts the right knee on the ground behind
      bone.Hips.parent.worldToLocal(a.copy(wp(bone.Hips, b)).addScaledVector(UP, -down).addScaledVector(fwd, -.3 * Math.max(0, drop) * (1 - kneel * .6) + .2 * rk)); bone.Hips.position.copy(a); bone.Hips.updateMatrixWorld(true)
      if (kneel > 0) { local(a, -.11, .14, -.42); want[1].lerp(a, kneel); local(a, .12, .09 + feet[0].d, .17); want[0].lerp(a, kneel * .8) }
      feet.forEach((f, i) => { const pole = V(0, 0, 0).copy(fwd).addScaledVector(left, i ? -.08 : .08); if (i && kneel > 0) pole.addScaledVector(UP, -1.6 * kneel); ik(bone[f.s + 'UpLeg'], bone[f.s + 'Leg'], bone[f.s + 'Foot'], want[i], pole, 1)
        const ft = bone[f.s + 'Foot']; ft.parent.getWorldQuaternion(q2); ft.quaternion.copy(q2.invert().multiply(f.q)); ft.updateMatrixWorld(true); if (i && kneel > 0) bend(ft, left, kneel * .9) })
    }
    // back
    if (reachJob) { local(mid, 0, 0, 0); const n = need(reachJob.target, 1.2); wantSpine += n * rk }
    if (petW > 0) { petBend = ease(petBend, need(tgt, .85), 6, dt); wantSpine += petBend * pw }
    spine = ease(spine, wantSpine, 10, dt)
    bend(bone.Spine02, left, spine * .65 + lean); bend(bone.Spine01, left, spine * .35); if (leanSide) bend(bone.Spine02, fwd, leanSide)

    // ---- arms
    holdW = toward(holdW, held && !one ? 1 : 0, dt * 4)
    if (holdW > 0 && held) {
      const bob = Math.sin(phase * Math.PI * 4) * .012 * moveW, two = held.two
      local(mid, two ? 0 : -.19, 1.05 + bob - drop * .8, two ? .36 : .3).addScaledVector(fwd, spine * .2)
      if (rk > 0) mid.lerp(reachJob.target, rk)
      held.obj.position.copy(mid).addScaledVector(left, held.offset.x).addScaledVector(fwd, held.offset.z); held.obj.position.y += held.offset.y; held.obj.rotation.set(0, gy, 0); held.obj.updateMatrixWorld(true)
      const hw = ss(0, 1, holdW)
      a.copy(mid).addScaledVector(left, two ? -held.half - .012 : -.02).addScaledVector(fwd, -.08); a.y -= .035; arm('Right', stroke.copy(a), hw)
      if (two) { a.copy(mid).addScaledVector(left, held.half + .012).addScaledVector(fwd, -.08); a.y -= .035; arm('Left', stroke.copy(a), hw) }
      // stretched out, the thing stays in her hands rather than where they were meant to get to
      if (rk > 0) { S.hand(a); if (two) a.lerp(wp(bone.LeftHand, b), .5); else a.y += .04; a.addScaledVector(fwd, .05); held.obj.position.lerp(a.add(held.offset), ss(0, .35, rk)); held.obj.updateMatrixWorld(true) }
    }
    if (rk > 0 && !(held && holdW > .5)) { arm('Right', stroke.copy(reachJob.target).addScaledVector(left, reachJob.both ? -.12 : 0), rk); if (reachJob.both) arm('Left', stroke.copy(reachJob.target).addScaledVector(left, .12), rk) }
    else if (rk > 0 && !held.two && reachJob.both) arm('Left', stroke.copy(reachJob.target).addScaledVector(left, .12), rk)
    if (pickJob) { const p = pickJob, k = ss(.45, .95, p.t) * (1 - ss(1.05, 1.6, p.t)); arm('Right', p.target, k)
      if (p.t >= .97 && !p.job.reached) { p.job.reached = true; emit('reached', p.target) } if (p.t >= meta.pick.dur) { p.job.done = true; pickJob = null } }
    if (petW > 0) { // slow strokes: down the back, lifted on the way home
      const s = (t * .72) % 1, along = s < .68 ? ss(0, 1, s / .68) : 1 - ss(0, 1, (s - .68) / .32), lift = s < .68 ? 0 : Math.sin((s - .68) / .32 * Math.PI) * .07
      stroke.copy(tgt).addScaledVector(fwd, .09 - along * .18); stroke.y += .035 + lift
      arm('Right', stroke, pw)
      if (kneel > .2) { wp(bone.LeftLeg, a); a.y += .09; arm('Left', stroke.copy(a), pw * kneel) } }
    if (cower > .01 && holdW < .5) { wp(bone.Head, a); a.addScaledVector(UP, .2).addScaledVector(fwd, .13).addScaledVector(left, -.02)
      arm('Left', stroke.copy(a), ss(0, 1, cower), V(0, 0, 0).copy(left).addScaledVector(fwd, .5).addScaledVector(UP, .1)) }

    // ---- head and neck
    let goal = null, weight = 0
    if (cower > .05) { goal = local(mid, 0, 4, 1.6); weight = cower } else if (reachJob) { goal = reachJob.target; weight = 1 } else if (pickJob) { goal = pickJob.target; weight = .7 } else if (petW > .05) { goal = tgt; weight = pw } else if (look) { goal = look; weight = lookWant }
    lookW = ease(lookW, calm || cower > .05 ? weight : 0, 4, dt); let ty = 0, tp = 0
    if (goal) { wp(bone.Head, a); b.copy(goal).sub(a); const x = b.dot(left), z = b.dot(fwd); ty = Math.atan2(x, z); const behind = ss(1.9, 2.8, Math.abs(ty)); ty = clamp(ty, -1.2, 1.2) * (1 - behind); tp = clamp(Math.atan2(b.y, Math.hypot(x, z)), -.75, .8) * (1 - behind) }
    headY = ease(headY, ty, 6, dt); headP = ease(headP, tp, 6, dt)
    if (lookW > .01) for (const [o, s] of [[bone.neck, .42], [bone.Head, .58]]) { bend(o, UP, headY * s * lookW); const side = V(0, 0, 0).copy(left).applyAxisAngle(UP, headY * s * lookW); bend(o, side, -headP * s * lookW) }

    S.busy = !!(one || reachJob || pickJob)
    S.state = one ? one.name : pickJob ? 'pick' : reachJob ? 'reach' : petW > .5 ? 'pet' : !grounded && airT > .12 ? 'air' : spd > 2.6 ? 'run' : spd > .25 ? 'walk' : 'idle'
  }
  S.teleport(cur, 0); S.step(1 / 60)
  return S
}
