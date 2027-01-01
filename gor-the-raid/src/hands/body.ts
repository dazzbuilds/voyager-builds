import type { Ctx } from '../core/types'
import type { HandPose } from './astra/hands/hands.mjs'
import type { Turns } from './rig'
import type { WalkApi } from '../walk/api'
/* K-hook. The arms of somebody who runs or simply stands, where Astra's hands have nothing to do (no trunk, no wipe, no creeping).
   Running: each arm comes forward with the OPPOSITE foot, measured from where the two feet really are. Standing or walking: they hang at the sides.
   All places against the shoulder are GUESS; forward they are a little higher than a runner holds them, so that they enter the picture's lower corners. */
type V = number[]
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, add = (a: V, b: V, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V) => add(a, b, -1), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l] }, cross = (a: V, b: V) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mix = (a: V, b: V, t: number) => a.map((x, i) => x + (b[i] - x) * t)
const OPEN = [[0, 0, 0], [.15, .2, .1], [.2, .25, .15], [.25, .3, .2], [.25, .3, .2]], FIST = [[.1, .25, .35], [.7, .95, .6], [.85, 1.1, .7], [.95, 1.1, .7], [.95, 1.05, .65]]
/** a frame: along the fingers, the back of the hand, the third */
const frame = (f: V, n: V) => { const a = unit(f), b = unit(add(n, a, -dot(n, a))); return [a, b, cross(a, b)] }
export function createBodyArms(ctx: Ctx, flat: HandPose[]) {
  let walk: (WalkApi & { hips?: number }) | undefined; void ctx.ready('walk').then(s => { walk = s?.api as typeof walk })
  // each template: points and axes about the wrist in its own frame
  const forms = flat.map(h => { const side = h.side > 0 ? 1 : -1, P = h.points as V[], o = P[0], f = unit(sub(P[11], o)), t = sub(P[1], o), F = frame(f, cross(f, t).map(x => x * side)), local = (v: V) => F.map(e => dot(v, e)); return { pts: P.map(p => local(sub(p, o))), axes: (h.axes as V[]).map(a => [...local(a.slice(0, 3)), ...local(a.slice(3, 6)), ...local(a.slice(6, 9))]) } })
  let w = 0, run = 0, speed = 0, last: V | null = null, head = 0; const swing = [0, 0], out: (HandPose | null)[] = [null, null], turns: Turns[] = [0, 1].map(() => ({ take: OPEN.map(r => r.slice()), fan: [0, 0, 0, 0, 0], op: 0, roll: 0 }))
  return {
    /** 0 = Astra's arms, 1 = these */ get weight() { return w }, get run() { return run }, turns,
    /** once a picture. free = nothing else wants the hands */
    update(dt: number, free: boolean) {
      if (!walk || dt <= 0) return; const v = ctx.visitor, p = [v.position.x, v.position.y, v.position.z], moved = last ? Math.hypot(p[0] - last[0], p[2] - last[2]) : 0, vx = last && moved < .6 ? (p[0] - last[0]) / dt : 0, vz = last && moved < .6 ? (p[2] - last[2]) / dt : 0; last = p
      w = cl(w + (free && v.eye > 1.4 ? dt / .3 : -dt / .2)); speed += (Math.hypot(vx, vz) - speed) * (1 - Math.exp(-dt * 9)); run += (cl((speed - .9) / 1.1) * cl(walk.run * 1.4) - run) * (1 - Math.exp(-dt * 5))
      const hips = walk.hips ?? v.turn, way = speed > 1.5 ? Math.atan2(-vx, -vz) : hips; head += Math.atan2(Math.sin(way - head), Math.cos(way - head)) * (1 - Math.exp(-dt * 12))
      const fx = -Math.sin(head), fz = -Math.cos(head), F = walk.feet, ahead = F.map(f => (f.x - p[0]) * fx + (f.z - p[2]) * fz)
      for (const s of [0, 1]) swing[s] += (cl((ahead[1 - s] - ahead[s]) / 1.0, -1, 1) - swing[s]) * (1 - Math.exp(-dt * 22))
    },
    /** the pose of this arm, between Astra's and ours */
    pose(h: HandPose): HandPose {
      if (w <= 0) return h; const s = h.side > 0 ? 1 : 0, side = s ? 1 : -1, v = ctx.visitor, fx = -Math.sin(head), fz = -Math.cos(head), rx = -fz, rz = fx, at = (r: number, u: number, f: number) => [rx * r * side + fx * f, u, rz * r * side + fz * f]
      const sh = add([v.position.x, ctx.camera.position.y, v.position.z], at(.205, -.25, -.03)), a = swing[s], t = a * .5 + .5, e = t * t * (3 - 2 * t)
      // where the wrist is, against the shoulder: hanging, or in the swing of a run
      const hang = at(.06, -.585, .05), back = at(.09, -.34, .06), front = at(.06, .12, .43), W = add(sh, mix(hang, mix(back, front, e), run))
      // two bones: the elbow points back and out
      const L1 = .331, L2 = .285; let d = sub(W, sh), l = Math.hypot(...d); const u = unit(d); l = cl(l, .12, L1 + L2 - .004); const wr = add(sh, u, l), c = cl((L1 * L1 + l * l - L2 * L2) / (2 * L1 * l), -1, 1), pole = mix(at(.25, -.1, -1), at(.55, -.6, -.55), run), q = unit(add(pole, u, -dot(pole, u))), el = add(add(sh, u, L1 * c), q, L1 * Math.sqrt(1 - c * c))
      const form = forms[s], G = frame(sub(wr, el), at(1, .15, .1)), world = (p: V) => [0, 1, 2].map(i => G[0][i] * p[0] + G[1][i] * p[1] + G[2][i] * p[2])
      const points = form.pts.map(p => add(wr, world(p))), axes = form.axes.map(x => [...world(x.slice(0, 3)), ...world(x.slice(3, 6)), ...world(x.slice(6, 9))])
      for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) turns[s].take[k][i] = OPEN[k][i] + (FIST[k][i] - OPEN[k][i]) * run
      const k = w * w * (3 - 2 * w), P = k >= 1 ? points : points.map((p, i) => mix(h.points[i] as V, p, k)), A = k >= 1 ? axes : axes.map((x, i) => mix(h.axes[i] as V, x, k))
      return out[s] = { ...h, points: P, axes: A, wrist: P[0], elbow: mix(h.elbow as V, el, k), shoulder: mix(h.shoulder as V, sh, k), load: h.load * (1 - k), held: false, brush: false, kind: 'air' } as unknown as HandPose
    },
  }
}
