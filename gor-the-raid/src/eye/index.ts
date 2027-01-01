import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import type { FinishApi } from '../finish'
import { WAKE } from '../begin/place'
/* E-eye. The eye that sits in the head (docs/EYE.md). The only border to whoever moves the head (walk/ now, Astra's body later):
     IN   camera.position + camera.quaternion = the head as it is, with every shake; camera.userData.aim = [pitch, yaw] = where the person means to look (mouse, a look back), without shake.
          Without aim the eye only holds against the head's moving from place to place, not against its turning.
     OUT  camera.rotation = view direction; the uniforms uEy* (blur, pupil, lids, pulse). Position is never changed.
   It runs after whoever moves the head and before finish/ (the trembling of the ground under the hunter stays felt).
   ?eye=0..1 (1); the system's wish for less motion halves it. At 0 nothing is touched.
   A sprint is NOT calmed away (user, 26 Dec: "the camera shaking like in a real run"): from a jog to full speed more of the head's shake is let through (?shake=, .32 at 4.3 m/s; more when afraid,
   out of breath or stumbling; a hard landing or a fall passes whole), and each footfall is felt: down in 40 ms, gone 120 ms later, a little roll to the standing leg. Every shake has a cause (a 'step', a bump,
   the head's own movement; the hunter's steps are finish/'s), no noise. The jolt belongs to the picture: if a body mover brings its own landing jolt, ?jolt=0 turns this one off.
   The mouse is never delayed or pulled: the view turns with aim in the same picture. The "jumps" of the eye move only the point that is sharp and held still, never the view. */
const DEG = Math.PI / 180, cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), ss = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t) }
/** what of the head's turning is left on the eye at a run: 5 to 10 % (docs/EYE.md) */ const REST = .07
export interface EyeApi { /** 0..1, how much of the eye */ k: number; /** the point looked at */ gaze: THREE.Vector3; blink(): void; /** for tests: the head as it came in, and the state */ state: { head: number[]; view: number[]; id: number; what: string; lid: number; danger: number } }
export const create: CreateSystem = ctx => {
  const c = ctx.camera, w = ctx.world, q = ctx.query, still = matchMedia('(prefers-reduced-motion: reduce)')
  let film: FinishApi | undefined, walk: { speed: number; run: number; air: number; settings: { sway: number }; bumped?: number; feet: { x: number; z: number }[] } | undefined, living: { orders?: { kind: string; hidden: boolean; x: number; z: number; do?: string }[] } | undefined
  void ctx.ready('finish').then(s => { film = s?.api as FinishApi }); void ctx.ready('walk').then(s => { walk = s?.api as typeof walk }); void ctx.ready('living').then(s => { living = s?.api as typeof living })
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const api: EyeApi = { k: cl(+(q.get('eye') ?? 1) || 0), gaze: new THREE.Vector3, blink: () => { if (lidT < 0) lidT = 0 }, state: { head: [0, 0, 0, 0, 0, 0], view: [0, 0, 0], id: 0, what: '', lid: 0, danger: 0 } }
  const FULL = cl(+(q.get('shake') ?? .32) || 0), JOLT = +(q.get('jolt') ?? 0) || 0 /* R-run: the body's own landing and footfall are the one source (?jolt=1 the eye's) */
  let jt = 9, jf = 0, side = 1, stumble = 0, hard = 0
  ctx.events.on('step', s => { if (s.who !== 'visitor' || s.inWater && (s as { foot?: string }).foot === 'swim') return; const t = s as { force?: number; side?: number; slip?: boolean }; jt = 0; jf = .5 + .6 * (t.force ?? .6); side = t.side ?? -side; if (t.slip) stumble = 1 })
  /** 0..1 over the time since the foot came down, s */ const jolt = (t: number) => t < .04 ? Math.sin(t / .04 * 1.5708) : t < .16 ? .5 + .5 * Math.cos(Math.PI * (t - .04) / .12) : 0
  const mean = new THREE.Vector3, vel = new THREE.Vector3, r = new THREE.Vector3, e = new THREE.Euler, dir = new THREE.Vector3, P = new THREE.Vector3, prev = new THREE.Matrix4, now = new THREE.Matrix4, at = new THREE.Vector2(.5, .5), was = new THREE.Vector3, aimWas = [0, 0]
  let thr = REST, inside = 0, daz = 9, fresh = true, since = 0, left = 0, far = 8, calm = 0, lidT = -1, shut = 0, nextBlink = 3, danger = 0, beat = 0, squint = 0, stood = 0, hunter: THREE.Vector3 | null = null
  ctx.events.on('brush', b => { if (b.who === 'visitor' && !(c.userData as { run?: boolean }).run /* in his run the body's twigs are the one source */ && b.strength > .45 && walk && walk.speed > 1 && rnd() < b.strength) api.blink() })
  /** how far one sees along a direction: ground, water, trunks and twigs */
  const see = (x: number, y: number, z: number, dx: number, dy: number, dz: number, most = 30) => { let t = most; for (let s = 1; s < most; s += .25 + s * .08) { const X = x + dx * s, Z = z + dz * s, l = w.water(X, Z); if (y + dy * s < Math.max(w.height(X, Z), l ?? -1e9)) { t = s; break } }
    const h = Math.hypot(dx, dz) || 1, half = Math.min(t, 14) / 2; for (const o of w.solid(x + dx * half, z + dz * half, half)) { const ex = o[0] - x, ez = o[1] - z, s = (ex * dx + ez * dz) / (h * h); if (s > .4 && s < t && Math.abs(ex * dz - ez * dx) / h < o[2] && y + dy * s < w.height(o[0], o[1]) + o[3]) t = s } return t }
  /** a new point to look at: an offset (radians) from where the person aims, never more than a few degrees */
  const choose = (ap: number, ay: number, speed: number) => {
    const H = c.position, ray = (p: number, y: number) => see(H.x, H.y, H.z, -Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)); let p = ap, y = ay, what = 'ahead', d = 0
    const off = (x: number, Y: number, z: number) => { const dx = x - H.x, dy = Y - H.y, dz = z - H.z; return { p: Math.atan2(dy, Math.hypot(dx, dz)), y: ay + turned(Math.atan2(-dx, -dz) - ay), d: Math.hypot(dx, dy, dz) } }
    const lot = rnd(), h = hunter ? off(hunter.x, hunter.y, hunter.z) : null
    if (h && h.d < 45 && Math.abs(h.y - ay) < 14 * DEG && Math.abs(h.p - ap) < 12 * DEG && lot < .85) { p = h.p + (rnd() - .5) * .02; y = h.y + (rnd() - .5) * .02; d = h.d; what = 'hunter' }
    else if (speed > 1.6 && lot < .5) { const n = (1.5 + 1.5 * rnd()) * 1.2, vx = -Math.sin(ay), vz = -Math.cos(ay), x = H.x + vx * n + vz * (rnd() - .5) * .5, z = H.z + vz * n - vx * (rnd() - .5) * .5, f = off(x, w.height(x, z), z); p = cl(f.p, ap - 8 * DEG, ap + 2 * DEG); y = cl(f.y, ay - 4 * DEG, ay + 4 * DEG); d = p === f.p ? f.d : 0; what = 'foothold' }
    else if (lot < .75) { let best = -1; for (const o of [-5, -2.5, 0, 2.5, 5]) { const Y = ay + (o + rnd() - .5) * DEG, D = ray(ap - 1 * DEG, Y) - Math.abs(o) * .2 + rnd(); if (D > best) { best = D; y = Y } } p = ap - 1 * DEG; what = 'gap' }
    else if (lot < .9) { let best = 9; for (const o of w.solid(H.x - Math.sin(ay) * 4, H.z - Math.cos(ay) * 4, 4)) { const f = off(o[0], Math.min(H.y - .2, w.height(o[0], o[1]) + o[3] * .8), o[1]); if (f.d < best && f.d > 1 && Math.abs(f.y - ay) < 6 * DEG && Math.abs(f.p - ap) < 7 * DEG) { best = f.d; p = f.p; y = f.y; what = 'twig' } } }
    else { p = ap + (rnd() - .5) * 4 * DEG; y = ay + (rnd() - .5) * 5 * DEG }
    d ||= ray(p, y); if (d < 2.5 && what !== 'hunter') d = 2.5; api.gaze.set(H.x - Math.sin(y) * Math.cos(p) * d, H.y + Math.sin(p) * d, H.z - Math.cos(y) * Math.cos(p) * d); api.state.what = what; api.state.id++ }
  const U = () => film?.uniforms as Record<string, THREE.IUniform> | undefined
  const off_ = () => { const u = U(); if (!u) return; u.uEyAt.value.set(.5, .5, 0, 0); u.uEyFlow.value.set(0, 0, 0, 1); u.uEyLid.value.set(0, 0, 0, 0); u.uEyRate.value.set(1, .4, 0); u.uEyDaz.value = 0; fresh = true }
  return { api,
    update(dt) {
      const k = api.k * (still.matches ? .5 : 1), u = U(); if (k <= 0) { off_(); return }
      e.setFromQuaternion(c.quaternion, 'YXZ'); const hp = e.x, hy = e.y, hr = e.z, aim = c.userData.aim as number[] | null | undefined, ap = aim ? aim[0] : hp, ay = aim ? aim[1] : hy, speed = Math.abs(walk?.speed ?? ctx.visitor.speed)
      api.state.head = [c.position.x, c.position.y, c.position.z, hp, hy, hr]
      // ---- the head's path without the shake of the steps (follows a steady way without lag); the rest is what the eye turns against
      if (fresh || dt <= 0 || c.position.distanceTo(mean) > 1.2) { mean.copy(c.position); vel.set(0, 0, 0); left = 0 } else { const a = 1 - Math.exp(-7 * dt), b = a * a / (2 - a); mean.addScaledVector(vel, dt); r.subVectors(c.position, mean); mean.addScaledVector(r, a); vel.addScaledVector(r, b / dt) }
      r.subVectors(c.position, mean); if (r.length() > .25) r.setLength(.25)
      // ---- the jumps of the eye and the rests between them
      const T = living?.orders?.find(o => o.kind === 'trex' && !o.hidden), near = T ? Math.hypot(T.x - c.position.x, T.z - c.position.z) : 99; hunter = T ? (hunter ?? new THREE.Vector3).set(T.x, w.height(T.x, T.z) + 2.8, T.z) : null
      const D = api.gaze, out = () => { dir.subVectors(D, c.position); const d = dir.length(); return d < 1.2 || Math.abs(turned(Math.atan2(-dir.x, -dir.z) - ay)) > 9 * DEG || Math.abs(Math.asin(dir.y / d) - ap) > 11 * DEG }
      left -= dt; since += dt; if (fresh || left <= 0 || since > .15 && out()) { since = 0; choose(ap, ay, speed); left = speed > 1.6 || danger > .5 ? .25 + .25 * rnd() : .45 + .8 * rnd() }
      const d = c.position.distanceTo(D); far += (cl(d, 2.5, 30) - far) * (1 - Math.exp(-18 * dt))
      // ---- view: the person's aim, the rest of the head's turning, and turned against the head's moving so that the gaze point stays where it was
      const sp = turned(hp - ap), sy = turned(hy - ay), right = r.x * Math.cos(ay) - r.z * Math.sin(ay), up = r.y, most = (x: number) => { const m = 7 * DEG; return m * Math.tanh(x / m) }
      const sway = walk?.settings.sway ?? 1, sprint = ss(2.4, 4.3, speed), tired = ss(.6, .2, walk?.air ?? 1); if ((walk?.bumped ?? 0) > 0) stumble = 1
      if ((c.userData as { landed?: boolean }).landed) { (c.userData as { landed?: boolean }).landed = false; hard = 1 }
      if (Math.abs(r.y) > .13 || Math.abs(sp) > 8 * DEG || Math.abs(hr) > 9 * DEG) hard = 1
      const through = cl(REST + (FULL - REST) * sprint + sway * sprint * (.1 * danger + .12 * tired) + .4 * stumble + hard), hold = 1 - (thr += (through - thr) * (dt > 0 ? 1 - Math.exp(-dt * 11) : 1)) /* never at once: the view would jump by all that was held back */; stumble *= Math.exp(-dt * 2.5); hard *= Math.exp(-dt * 4)
      // the footfall: only at a run, its size from the speed and the force of this very step
      jt += dt; const hit = jolt(jt) * jf * sway * JOLT * k * sprint * (FULL / .32) * (1 + .3 * danger + .25 * tired + .6 * stumble)
      const vp = hp - k * most(sp * hold + hold * up / far) - .8 * DEG * hit, vy = hy - k * most(sy * hold - hold * right / far), vr = hr * (1 - .5 * k * hold) - .65 * DEG * side * hit
      c.position.y -= .022 * hit; (api.state as { hit?: number }).hit = hit
      c.rotation.set(vp, vy, vr, 'YXZ'); c.updateMatrixWorld(); api.state.view = [vp, vy, vr]
      // ---- the gaze point on the picture, and how it moves there
      now.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const on = (m: THREE.Matrix4) => { P.copy(D).applyMatrix4(m); return [P.x * .5 + .5, P.y * .5 + .5] }, a = on(now); if (fresh) prev.copy(now); const b = on(prev); prev.copy(now)
      const F = ctx.frame, turn = Math.abs(turned(ay - aimWas[1])) + Math.abs(ap - aimWas[0]); aimWas[0] = ap; aimWas[1] = ay
      let fx = (a[0] - b[0]) * F.width, fy = (a[1] - b[1]) * F.height; const fl = Math.hypot(fx, fy); if (fl > 90 || turn > .5) { fx = fy = 0 }
      const hop = 1 - Math.exp(-70 * dt); at.x += (cl(a[0], .3, .7) - at.x) * hop; at.y += (cl(a[1], .25, .7) - at.y) * hop; if (fresh) at.set(a[0], a[1]); fresh = false
      // ---- danger: a little wider pupil, pulse, narrower attention
      const hunt = !!T && near < 30 && /rush|chase|hunt|charge|stalk/.test(T.do ?? ''); danger += ((hunt || (walk?.run ?? 0) > .5 && near < 40 ? 1 : 0) - danger) * (1 - Math.exp(-dt * (hunt ? 2 : .4))); beat += dt * (1.3 + 1.4 * danger)
      // ---- lids: blink (.14 s, shut for .1), narrowed against the sun
      nextBlink -= dt * (1 - .85 * danger); if (c.userData.steady) nextBlink = Math.max(nextBlink, .6); if (nextBlink <= 0) { api.blink(); nextBlink = 8 + 6 * rnd() } if ((walk?.bumped ?? 0) > 0 && !c.userData.steady && calm <= 0 && !(c.userData as { run?: boolean }).run) { api.blink(); calm = 1.2 } calm -= dt
      let lid = 0; if (lidT >= 0) { lidT += dt; lid = lidT < .045 ? ss(0, .045, lidT) : lidT < .06 ? 1 : 1 - ss(.06, .17, lidT); if (lidT >= .17) lidT = -1 }
      lid = Math.max(lid, (c.userData as { blink?: number }).blink ?? 0)
      // wholly shut for two pictures at most, whoever asked (the body's twig and the eye's own blink can fall together)
      if (lid > .9) { if (++shut > 2) lid = Math.max(0, .9 - .3 * (shut - 2)) } else if (lid < .15) shut = 0
      c.getWorldDirection(dir); const glare = ss(.86, .985, dir.dot(ctx.sun)) * (u ? cl(u.uSunAt.value.z) : 0); squint += (glare - squint) * (1 - Math.exp(-dt * 6))
      stood = speed < .15 && turn < .002 ? stood + dt : 0
      api.state.lid = lid; api.state.danger = danger
      if (!u) return
      const deg = 2 / c.projectionMatrix.elements[5] / DEG
      u.uEyAt.value.set(at.x, at.y, k, deg); u.uEyFlow.value.set(fx, fy, .15 + .1 * danger, F.width / F.height)
      u.uEyLid.value.set(lid * cl(k * 2), squint * k * .12 /* W-film: the lids came down as black corners on the finest pictures */, k * (.7 + .3 * danger) /* W-film: half as soft at the rim, the run became mush */ * (F.height / 1080) * (1 - ss(1.5, 4, stood)), k * danger * .018 * Math.pow(Math.max(0, Math.sin(6.2832 * beat)), 6))
      // pupil: narrows in under half a second, opens over seconds; fear opens it a little
      // out of the dark hollow into the morning: for a moment the light is too much, then the place can be read (docs/EYE.md: the pupil is slow; size GUESS)
      const den = Math.hypot(c.position.x - WAKE.x, c.position.z - WAKE.z); if (den < 2.9) inside += dt; else if (den > 3.05) { if (inside > .5 && den < 5) daz = 0; inside = 0 } daz += dt
      // about 1.5 stops too light for .3 s, back by 1.1 s. Below 0: seen from the dark inside, only what is bright (the opening) is too bright already
      const dim = 1 - ss(2.3, 2.9, den), bright = daz < 1.1 ? 1.5 * ss(0, .06, daz) * (1 - ss(.3, 1.1, daz)) : 0
      u.uEyDaz.value = k * (daz < 1.1 ? bright : -.9 * dim)
      u.uEyRate.value.set(1 + k * 1.2, .4 - k * .1, k * danger * .1)
    } }
}
