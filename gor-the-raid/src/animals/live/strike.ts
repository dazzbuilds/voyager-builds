/* The catch: the Tyrannosaurus's jaws open wide and come down at the visitor's head from where he stands. The pose of this moment is bent: the trunk dips about the hips, then the neck reaches and the jaw drops
   (Astra's own reach(), contact/pair.mjs). Feet and legs stay as they were. GUESS, like every bite. No page, no three. */
// @ts-ignore Astra's files, unchanged
import { reach } from './contact/pair.mjs'
// @ts-ignore
import { adjust, pivot, rot, point, read, chain } from './contact/space.mjs'
import SUE from './sue.json'
/** seconds until the jaws are at the head (the page is black .12 s later) */ export const STRIKE = 1.25
/** W-film: so long he stands over the visitor first, the mouth opening wide, before the jaws come down (all in .55 s before: nobody saw it) */ const OVER = .75
const N = (SUE as unknown as { names: string[]; joint: Record<string, number[]> }).names, LEG = /^(pelvis|femur|tibia|mt|foot|toe)/, UPPER = N.map((n, i) => LEG.test(n) ? -1 : i).filter(i => i >= 0)
const SKULL = N.map((n, i) => /^(n\d|head|jaw|eye)/.test(n) ? i : -1).filter(i => i >= 0), HEAD = N.indexOf("head"), HIP = (SUE as unknown as { joint: Record<string, number[]> }).joint.pelvis
const ease = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
/** bones = rest -> world in Astra's axes [x, -z, y]; turn = his heading; to = where the front of the upper jaw goes, the page's axes; t = seconds since the catch.
    Returns bent copies and the point the person looks at: inside the front of the gape near the upper tooth row (page axes) */
export function strike(bones: Float32Array, shape: number[], turn: number, to: number[], t: number, v = 2) {
  /* W-film: reach() has two answers for some places (nose up, nose down) and jumped between them from picture to picture. Stay with the one that was shown: try the aim a little shorter or longer, take the nearest */
  if (t < was.t || was.t < 0) was = { t: -1, n: null }
  let best = bend1(bones, shape, turn, to, t, 0, v), far = was.n ? off(best.n, was.n) : 0
  for (const d of [-.03, .03, -.07, .07, -.12, -.2, -.3]) { if (far < .1) break; const c = bend1(bones, shape, turn, to, t, d, v), f = off(c.n, was.n!); if (f < far) { best = c; far = f } }
  was = { t, n: best.n }
  // W-film: from the pose he ran in to the bite in .3 s (the mouth fell shut and the head jumped at the first picture)
  const k = ease((t + 1 / 60) / .3); if (k < 1) { const m = best.bones, sh = best.shape; for (let i = 0; i < m.length; i += 12) { for (let j = 0; j < 12; j++) m[i + j] = (bones[i + j] + (j === 3 ? best.go[0] : j === 7 ? best.go[1] : 0)) * (1 - k) + m[i + j] * k
      // three right angles again: rows of the turn, one after the other
      let l = Math.hypot(m[i], m[i + 1], m[i + 2]) || 1; const L = Math.hypot(bones[i], bones[i + 1], bones[i + 2]) || 1; for (let j = 0; j < 3; j++) m[i + j] /= l
      const d = m[i] * m[i + 4] + m[i + 1] * m[i + 5] + m[i + 2] * m[i + 6]; for (let j = 0; j < 3; j++) m[i + 4 + j] -= d * m[i + j]; l = Math.hypot(m[i + 4], m[i + 5], m[i + 6]) || 1; for (let j = 0; j < 3; j++) m[i + 4 + j] /= l
      m[i + 8] = m[i + 1] * m[i + 6] - m[i + 2] * m[i + 5]; m[i + 9] = m[i + 2] * m[i + 4] - m[i] * m[i + 6]; m[i + 10] = m[i] * m[i + 5] - m[i + 1] * m[i + 4]; for (const j of [0, 1, 2, 4, 5, 6, 8, 9, 10]) m[i + j] *= L }
    for (let i = 0; i < sh.length; i++) sh[i] = shape[i] * (1 - k) + sh[i] * k }
  return best }
let was: { t: number; n: number[] | null } = { t: -1, n: null }
const off = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
function bend1(bones: Float32Array, shape: number[], turn: number, to: number[], t: number, more: number, v: number) {
  const a = { bones: bones.slice(), shape: [...shape], turn, gape: 0, wide: 0 }, m = a.bones, goal = [to[0], -to[2], to[1]], w = Math.max(0, Math.min(1, .22 * ease(t / OVER) + .78 * ease((t - OVER) / (STRIKE - OVER)) + more))
  // W-film: his own speed carries the whole body on and dies away just in front of the head (it froze or ran through before); the snout never passes the goal
  const slid = [0, 0]; { const h0 = point(read(m, 0), HIP), t0 = point(read(m, HEAD), [0, 5.002, 3.19]), l = Math.hypot(goal[0] - h0[0], goal[1] - h0[1]) || 1, ux = (goal[0] - h0[0]) / l, uy = (goal[1] - h0[1]) / l, left = (goal[0] - t0[0]) * ux + (goal[1] - t0[1]) * uy - .15, go = left > .05 ? left * (1 - Math.exp(-t * Math.max(1, v) / left)) : left; for (let i = 0; i < m.length; i += 12) { m[i + 3] += ux * go; m[i + 7] += uy * go } slid[0] = ux * go; slid[1] = uy * go }
  // the trunk dips about the hips, as much as the head still has to come down (at most .3 radians)
  const hip = point(read(m, 0), HIP), tip = point(read(m, HEAD), [0, 5.002, 3.19]), ahead = Math.max(2, Math.hypot(tip[0] - hip[0], tip[1] - hip[1])), bend = Math.max(-.12, Math.min(.3, (tip[2] - goal[2]) / ahead * .65)) * w
  if (w > 0) { const [r] = chain([rot(0, turn), [0, 0, 0]], chain([rot(-bend), [0, 0, 0]], [rot(0, -turn), [0, 0, 0]])); adjust(m, UPPER, pivot(r, hip)) }
  let miss = reach(a, SUE, goal, w, 46 * ease(t / .42), 0) as number
  // what neck and trunk do not reach, the whole body lunges, at most 1.6 m (the feet slide with it: they are out of the picture by then)
  const end = point(read(m, HEAD), [0, 5.002, 3.19]), dx = goal[0] - end[0], dy = goal[1] - end[1], far = Math.hypot(dx, dy), k = far > .05 ? Math.min(1.6, far) / far * w : 0
  for (let i = 0; i < m.length; i += 12) { m[i + 3] += dx * k; m[i + 7] += dy * k }
  miss = Math.hypot(dx * (1 - k), dy * (1 - k), goal[2] - end[2])
  // W-film: he shows the open mouth, not the bridge of his nose: the head lifts to about 19 degrees above level (at 32 only the palate was seen) within .4 s, shared by the last neck joints (GUESS)
  { const up = Math.asin(Math.max(-1, Math.min(1, m[HEAD * 12 + 9]))), lift = Math.max(0, Math.min(.62, .33 - up)) * ease(t / .42) + .018 * Math.sin(41 * t) * ease(t / .4) /* the whole head trembles with the call */; for (const [i, part] of [[HEAD - 2, .25], [HEAD - 1, .3], [HEAD, .45]] as const) { const [r] = chain([rot(0, turn), [0, 0, 0]], chain([rot(lift * part), [0, 0, 0]], [rot(0, -turn), [0, 0, 0]])); adjust(m, SKULL.filter(j => j >= i), pivot(r, point(read(m, i), (SUE as unknown as { joint: Record<string, number[]> }).joint[N[i]]))) } }
  const p = point(read(m, HEAD), [0, 4.72, 3.17]), e = point(read(m, HEAD), [0, 4.72, 4.17]), n = [e[0] - p[0], e[1] - p[1], e[2] - p[2]] // which way the head is up
  return { bones: m, shape: a.shape, mouth: [p[0], p[2], -p[1]], miss, n, go: slid }
}
