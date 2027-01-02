// The leap of the cat from the rim into the village and back, laid out after two real films: a cat leaving a window sill and a leap in slow motion
// (Wikimedia Commons, "Sammy springt" and "Katzensprung in Zeitlupe"). What they show: the head hangs over the edge for a good second; the cat sinks onto its hind legs;
// the whole body stretches; the head stays still on the landing place while the trunk tips under it; fore paws land one after the other, hind paws come down right behind them with a round back; tail straight up.
import * as THREE from 'three'
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x) }
// smooth curve through [time, value] pairs
const curve = K => t => { const n = K.length; if (t <= K[0][0]) return K[0][1]; if (t >= K[n - 1][0]) return K[n - 1][1]; let i = 0; while (t > K[i + 1][0]) i++; const [t0, a] = K[i], [t1, b] = K[i + 1], h = t1 - t0, u = (t - t0) / h, sl = (b - a) / h, L = i ? (a - K[i - 1][1]) / (t0 - K[i - 1][0]) : 0, R = i + 2 < n ? (K[i + 2][1] - b) / (K[i + 2][0] - t1) : 0, tan = (p, q) => p * q <= 0 ? 0 : 2 * p * q / (p + q), m0 = i ? tan(L, sl) : 0, m1 = i + 2 < n ? tan(sl, R) : 0, u2 = u * u, u3 = u2 * u
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * b + (u3 - u2) * h * m1 }

// c: cat; A, B: where the body stands before and after (x, z); g0, g1: ground under it; w0, w1: the four paws before and after (world); stand: a posture to start from
export default function leap({ A, B, g0, g1, w0, w1, stand, peer = .95, air = .46 }) {
  const D = Math.hypot(B.x - A.x, B.z - A.z), yaw = Math.atan2(B.x - A.x, B.z - A.z), sy = Math.sin(yaw), cy = Math.cos(yaw)
  const tS = peer * .60, tD = peer, tP = peer + .17, tF = tP + air, tH = tF + .15, tA = tH + .10, tE = tH + .52, T = { tP, tF, tH, tE, yaw }
  const hop = clamp(.10 + D * .16, .14, .26) + Math.max(0, g1 - g0) * .6
  const K = {
    y: curve([[0, .244], [tS, .226], [tD, .158], [tP, .262], [tP + air * .28, .262 + hop * .78], [tP + air * .55, .262 + hop], [tF, .335], [tH, .222], [tA, .186], [tE, .240]]),
    z: curve([[0, -.153], [tS, -.128], [tD, -.176], [tP, -.105], [tP + air * .5, -.150], [tF, -.160], [tH, -.120], [tE, -.150]]),
    pitch: curve([[0, 0], [tS, -.16], [tD, .06], [tP, .24], [tP + air * .35, .06], [tP + air * .7, -.36], [tF, -.62], [tH, -.20], [tA, -.06], [tE, 0]]),
    b0: curve([[0, 0], [tS, -.06], [tD, -.14], [tP, .06], [tP + air * .5, -.05], [tF, -.02], [tH, -.20], [tA, -.18], [tE, 0]]),
    b1: curve([[0, 0], [tS, -.08], [tD, -.06], [tP, .10], [tP + air * .5, -.08], [tF, .02], [tH, -.16], [tA, -.12], [tE, 0]]),
    b2: curve([[0, 0], [tS, -.10], [tD, .10], [tP, .10], [tP + air * .5, -.04], [tF, .14], [tH, .10], [tE, 0]]),
    neck: curve([[0, -.05], [tS, -.62], [tD, -.40], [tP, -.16], [tP + air * .5, .02], [tF, .34], [tH, .22], [tA, .05], [tE, -.05]]),
    tail: curve([[0, -.55], [tS, -.35], [tD, -.50], [tP, .30], [tP + air * .5, 1.02], [tF, 1.30], [tH, 1.25], [tE, .55]]),
    curl: curve([[0, .8], [tD, .6], [tP + air * .5, .35], [tH, -.4], [tE, .2]]),
    s: curve([[0, 0], [tD, 0], [tP, .11], [tF, .93], [tH, .99], [tE, 1]]) }
  const pose = { ...stand, hips: { ...stand.hips }, neck: { ...stand.neck }, head: { ...stand.head }, tail: { ...stand.tail }, ears: { L: { ...stand.ears.L }, R: { ...stand.ears.R } }, feet: {} }; for (const n in stand.feet) pose.feet[n] = { ...stand.feet[n], p: stand.feet[n].p.clone() }
  const lag = { FL: 0, FR: .045, HL: .03, HR: 0 }, out = { t: 0, done: false, T, pos: V(), g: g0, yaw, pose, feet: { FL: V(), FR: V(), HL: V(), HR: V() }, air: {}, event: null }
  const body = (x, y, z, o = V()) => o.set(out.pos.x + x * cy + z * sy, out.g + y, out.pos.z - x * sy + z * cy), a = V(), b = V()
  out.step = dt => { const t0 = out.t, t = out.t += dt; const s = K.s(t); out.pos.set(lerp(A.x, B.x, s), 0, lerp(A.z, B.z, s)); out.g = lerp(g0, g1, sm(tP, tF, t)); const h = pose.hips, p = h.pitch = K.pitch(t); h.y = K.y(t); h.z = K.z(t); pose.back = [K.b0(t), K.b1(t), K.b2(t)]; pose.neck.pitch = K.neck(t); pose.tail.pitch = K.tail(t); pose.tail.curl = K.curl(t); pose.tail.world = 0; pose.tail.side = .15; pose.tail.floor = t > tP && t < tH ? -1 : .014 - 0
    const ch = p + K.b0(t) * .6 + K.b1(t) * .4, shY = h.y - .05 + Math.sin(ch) * .325, shZ = h.z + Math.cos(ch) * .325
    for (const n in w0) { const fore = n[0] === 'F', o = n[1] === 'L' ? 1 : -1, up = fore ? tP - .15 + lag[n] * .5 : tP + lag[n] * .4, dn = (fore ? tF : tH) + lag[n], f = pose.feet[n]; let ang
      if (t <= up) { out.feet[n].copy(w0[n]); out.air[n] = false; const e = fore ? 0 : sm(tD, tP, t); ang = fore ? .5 + .35 * sm(0, tS, t) : lerp(lerp(.62, 1.02, sm(tS, tD, t)), .10, e) }
      else if (t >= dn) { out.feet[n].copy(w1[n]); if (out.air[n]) { out.air[n] = false; out.event = { n, p: w1[n], fore } } ang = fore ? lerp(.15, .62, sm(dn, dn + .16, t)) : lerp(1.05, .62, sm(tA, tE, t)) }
      else { out.air[n] = true; const u = (t - up) / (dn - up)
        if (fore) { body(o * .036, shY - .118, shZ + .045, a); body(o * .034, shY - .165, shZ + .115, b); a.lerp(b, sm(.34, .72, u)); ang = lerp(lerp(.8, 1.35, sm(0, .25, u)), .12, sm(.35, .75, u)) }
        else { const cp = Math.cos(p), sp = Math.sin(p); body(o * .040, h.y - .03 - .135 * cp - .185 * sp * 1, h.z - .185 * cp + .135 * sp, a); body(o * .046, h.y - .168, h.z + .075, b); a.lerp(b, sm(.50, .88, u)); ang = lerp(lerp(.10, .75, sm(0, .3, u)), 1.05, sm(.55, .95, u)) }
        out.feet[n].copy(w0[n]).lerp(a, sm(0, .34, u)); const e = sm(.72, 1, u); out.feet[n].lerp(w1[n], e); if (e > 0) out.feet[n].y = Math.max(out.feet[n].y, w1[n].y) }
      f.a = ang; f.out = fore ? .12 : lerp(.12, .32, sm(tH, tA, t) * (1 - sm(tA, tE, t))) }
    if (t0 < tP && t >= tP) out.event = { off: 1 }; if (t >= tE) out.done = true; return out }
  return out }
