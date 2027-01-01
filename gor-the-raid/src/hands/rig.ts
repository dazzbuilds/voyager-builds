import type { HandPose } from './astra/hands/hands.mjs'
/* H1. From Astra's joints (25 per hand, elbow, shoulder) to the 24 matrices the card needs: 20 bones of the fingers, the wrist's end of the fore arm (20), its middle (23) and its elbow end (21), the upper arm (22). Numbers only, no three.js: scripts/hands/rig_test.mjs checks it against the shape of the approved stills.
   The left hand is worked out as a right one in a mirrored world and mirrored back at the end. */
export const JOINTS = [[1, 2, 3, 4], [6, 7, 8, 9], [11, 12, 13, 14], [16, 17, 18, 19], [21, 22, 23, 24]], BONES = 24, PADS = 14
/** joint where each of the 20 finger bones begins */ const START = [1, 2, 3, 3, 5, 6, 7, 8, 10, 11, 12, 13, 15, 16, 17, 18, 20, 21, 22, 23]
type V = number[]; type M3 = number[]      // rows one after the other
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a: V, b: V) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V, b: V) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: V) => { const l = Math.hypot(a[0], a[1], a[2]) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l] }
const mul = (a: M3, b: M3): M3 => { const o = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o }, on = (m: M3, v: V) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], turned = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]], columns = (x: V, y: V, z: V): M3 => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x, ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export interface RigFile { bind: { points: number[][]; axes: number[][] }; builds: Record<string, { length: number; width: number }>; sleeve: { upper: number[]; lo: number; up: number }; wide: number; give: Record<string, number[][][]> }
/** points of the finger pads of one hand: place in the hand's own frame, bones, weights */
/** turns that take hold of a trunk (grip.ts) */ export interface Turns { take: number[][]; fan: number[]; op: number; roll: number }
export interface Pads { p: Float32Array; b: Uint8Array; w: Float32Array }
export class Rig {
  /** 3 rows of 4 numbers for each of the 24 bones of the left (0) and the right hand (1) */ m = [new Float32Array(BONES * 12), new Float32Array(BONES * 12)]
  /** per joint (5 fingers x 3): how much the skin swells there, metres; how far folds that open and folds that shut are to be seen */ bend = [new Float32Array(45), new Float32Array(45)]
  /** the joints after laying the fingers down, in the world */ points: V[][] = [[], []]
  /** extra turn of each finger at its first joint, radians, so that its pad lies on the ground */ lay = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]
  readonly kb: number; readonly kl: number; private pre: M3[] = []; private preC: V[] = []; private arm: M3; private keep: V[] = [[0, 0, 1], [0, 0, 1]]; /** how far the fore arm is turned in itself, radians: 0 palm down, about 1.5 thumb up */ twist = [0, 0]; private down = [0, 0]; /** 0 free .. 1 holds bark or a branch: there Astra's fingers lie exactly */ private hold = [0, 0]
  constructor(private f: RigFile, private pads: Pads[], build: { length: number; width: number }) {
    const { points: P, axes: A } = f.bind, l = f.builds.long, kl = this.kl = build.length / l.length, kb = this.kb = build.width / l.width, a0 = A[0], C0 = columns(a0.slice(0, 3), a0.slice(6, 9).map(x => -x), a0.slice(3, 6)), s = [kb, kb, kl], scaled = (m: M3, q: V): M3 => m.map((x, i) => x * q[i / 3 | 0])
    for (const j of START) { const r = A[j]; this.pre.push(scaled(mul(r, C0), s)); this.preC.push(on(r, sub(P[0], P[j])).map((x, i) => x * s[i])) }
    this.arm = scaled(mul(a0, C0), [kb, kb, 1]);
  }
  private put(side: number, b: number, m: M3, c: V) { const o = this.m[side], i = b * 12, x = side ? 1 : -1; o[i] = x * m[0]; o[i + 1] = x * m[1]; o[i + 2] = x * m[2]; o[i + 3] = x * c[0]; o[i + 4] = m[3]; o[i + 5] = m[4]; o[i + 6] = m[5]; o[i + 7] = c[1]; o[i + 8] = m[6]; o[i + 9] = m[7]; o[i + 10] = m[8]; o[i + 11] = c[2] }
  /** one point of a pad in the world */
  private pad(side: number, i: number): V { const { p, b, w } = this.pads[side], m = this.m[side], o = [0, 0, 0]; for (let k = 0; k < 4; k++) { const q = w[i * 4 + k]; if (!q) continue; const r = b[i * 4 + k] * 12; for (let a = 0; a < 3; a++) o[a] += q * (m[r + a * 4] * p[i * 3] + m[r + a * 4 + 1] * p[i * 3 + 1] + m[r + a * 4 + 2] * p[i * 3 + 2] + m[r + a * 4 + 3]) } return o }
  /** h = Astra's hand; ground = height of the visible floor; dt 0 = at once */
  solve(h: HandPose, dt: number, ground: (x: number, z: number) => number) {
    const side = h.side > 0 ? 1 : 0, flat = h.kind === 'sand' || h.kind === 'root', now = dt <= 0; this.down[side] = now ? +flat : this.down[side] + (+flat - this.down[side]) * (1 - Math.exp(-dt / .09))
    { const c = h.held && !flat || h.brush ? 1 : 0; this.hold[side] = now ? c : this.hold[side] + (c - this.hold[side]) * (1 - Math.exp(-dt / .12)) }
    const lay = this.lay[side], times = now ? 7 : 1; if (now) lay.fill(0)
    for (let n = 0; n <= times; n++) { this.pose(h, side); if (n === times) break
      if (!flat) { for (let k = 0; k < 5; k++) lay[k] *= now ? 0 : Math.exp(-dt / .12); continue }
      // on the ground: every finger turns at its first joint until its pad lies 3 mm deep
      for (let k = 0; k < 5; k++) { let low = 9, x = 0, y = 0, z = 0; for (let i = 0; i < PADS; i++) { const p = this.pad(side, k * PADS + i); low = Math.min(low, p[1] - ground(p[0], p[2])); x += p[0]; y += p[1]; z += p[2] } const j = this.points[side][JOINTS[k][0]], arm = Math.max(.03, Math.hypot(x / PADS - j[0], y / PADS - j[1], z / PADS - j[2])); lay[k] = clamp(lay[k] + clamp((low + .003) / arm, -.2, .2) * (now ? 1 : 1 - Math.exp(-dt / .05)), -.42, .42) } }
  }
  /** the hinge of a joint as it stands now, in the world, and the line round which the thumb falls towards the palm's side. Turning by q moves a point by -hinge x arm */
  hinge(side: number, j: number): V { const a = this.A[side][j]; return side ? a.slice(0, 3) : [a[0], -a[1], -a[2]] }
  fall(side: number): V { const a = this.fallen[side]; return side ? a.map(x => -x) : [-a[0], a[1], a[2]] }
  private A: M3[][] = [[], []]; private fallen: V[] = [[1, 0, 0], [1, 0, 0]]
  /** a hand that holds: no laying down, no loose curls, but the turns of grip.ts */
  shape(h: HandPose, side: number, turns: Turns, firm: boolean) { const was = this.hold[side], d = this.down[side]; this.down[side] = 0; if (firm) this.hold[side] = 1; this.turns[side] = turns; this.lay[side].fill(0); this.pose(h, side); this.turns[side] = null; this.down[side] = d; if (!firm) this.hold[side] = was }
  private turns: (Turns | null)[] = [null, null]
  private pose(h: HandPose, side: number) {
    const x = side ? 1 : -1, mir = (v: V) => [x * v[0], v[1], v[2]], P = h.points.map(mir), A = h.axes.map(a => [a[0], x * a[1], x * a[2], x * a[3], a[4], a[5], x * a[6], a[7], a[8]]), d = this.down[side], free = this.f.give.free[side], ground = this.f.give.ground[side]
    // small turns that a living hand has: arched on the ground, uneven when it hangs (the same as in the stills)
    const G = this.turns[side], about = (k: number, i: number, X: V, q: number) => { const c = JOINTS[k], s = -Math.sin(q), e = 1 - Math.cos(q), o = P[c[i]], turn = (v: V) => { const u = cross(X, v), w = cross(X, u); return [v[0] + s * u[0] + e * w[0], v[1] + s * u[1] + e * w[1], v[2] + s * u[2] + e * w[2]] }; for (let m = i; m < 4; m++) { const j = c[m], v = turn(sub(P[j], o)); P[j] = [v[0] + o[0], v[1] + o[1], v[2] + o[2]]; const b = A[j]; A[j] = [...turn(b.slice(0, 3)), ...turn(b.slice(3, 6)), ...turn(b.slice(6, 9))] } }
    if (G) { const n = A[0].slice(3, 6); for (let k = 0; k < 5; k++) about(k, 0, n, k ? G.fan[k] : -G.fan[0]); /* thumb: down towards the bark, then its pad turned to it */ const t = unit(sub(P[2], P[1])), X = unit(cross(n, t)); this.fallen[side] = X; about(0, 0, X, -G.op); about(0, 0, unit(sub(P[2], P[1])), G.roll) }
    for (let k = 0; k < 5; k++) for (let i = 0; i < 3; i++) { const q = (G ? G.take[k][i] : 0) + (1 - d) * (1 - this.hold[side]) * free[k][i] + d * ground[k][i] + (i ? 0 : this.lay[side][k]); if (!q) continue; const c = JOINTS[k], a = A[c[i]], X = a.slice(0, 3), s = -Math.sin(q), e = 1 - Math.cos(q), o = P[c[i]], turn = (v: V) => { const u = cross(X, v), w = cross(X, u); return [v[0] + s * u[0] + e * w[0], v[1] + s * u[1] + e * w[1], v[2] + s * u[2] + e * w[2]] }
      for (let m = i; m < 4; m++) { const j = c[m], v = turn(sub(P[j], o)); P[j] = [v[0] + o[0], v[1] + o[1], v[2] + o[2]]; const b = A[j]; A[j] = [...turn(b.slice(0, 3)), ...turn(b.slice(3, 6)), ...turn(b.slice(6, 9))] } }
    this.points[side] = P.map(mir); this.A[side] = A
    for (let b = 0; b < 20; b++) { const j = START[b], r = turned(A[j]), c = on(r, this.preC[b]); this.put(side, b, mul(r, this.pre[b]), [c[0] + P[j][0], c[1] + P[j][1], c[2] + P[j][2]]) }
    // fore arm: the hand's frame, turned the shortest way until it points from the elbow to the wrist
    const el = mir(h.elbow), sh = mir(h.shoulder), y = unit(sub(P[0], el)), r1 = turned(A[0]), hf = [-A[0][6], -A[0][7], -A[0][8]], v = cross(hf, y), k = 1 / (1 + dot(hf, y)), K = [0, -v[2], v[1], v[2], 0, -v[0], -v[1], v[0], 0], KK = mul(K, K), T = K.map((q, i) => (i % 4 ? 0 : 1) + q + KK[i] * k); const wristEnd = mul(mul(T, r1), this.arm); this.put(side, 20, wristEnd, P[0])
    // The fore arm turns along its length: at the wrist it goes with the hand, at the elbow with the upper arm (+z there = the crook). With a straight arm the elbow has no plane: then the last one is kept
    { const { lo, up } = this.f.sleeve, w = this.kb, u = unit(sub(sh, el)), kl = Math.hypot(...sub(P[0], el)) / lo, k2 = Math.hypot(...sub(sh, el)) / up; let z = u.map((q, i) => q - dot(u, y) * y[i]); const l = Math.hypot(...z), last = this.keep[side], t = ss(.05, .16, l), o = sub(last, y.map(q => q * dot(last, y))); z = unit(z.map((q, i) => q / (l || 1) * t + o[i] * (1 - t))); this.keep[side] = z
      const X = cross(y, z), hz = unit([wristEnd[2], wristEnd[5], wristEnd[8]]), twist = Math.atan2(dot(hz, X), dot(hz, z)), most = 2.0, end = Math.abs(twist) > most ? twist - Math.sign(twist) * most : 0; this.twist[side] = twist
      const roll = (q: number): M3 => { const c = Math.cos(q), s = Math.sin(q), Z = z.map((v, i) => v * c + X[i] * s); return columns(cross(y, Z), y, Z) }, by = (m: M3, a: number, b: number, c: number): M3 => m.map((q, i) => q * [a, b, c][i % 3])
      this.put(side, 23, by(roll(end + (twist - end) * .5), w, kl, w), P[0]); this.put(side, 21, by(roll(end), w, kl, w), P[0]); const yu = u.map(q => -q), Xe = cross(y, roll(end).filter((_, i) => i % 3 === 2)), zu = unit(cross(Xe, yu)); this.put(side, 22, by(columns(unit(cross(yu, zu)), yu, zu), w, k2, w), el.map((q, i) => q + yu[i] * lo * k2)) }
    const o = this.bend[side]; for (let f = 0; f < 5; f++) { const c = JOINTS[f], q = [P[f ? 5 * f : 0], ...c.map(j => P[j])], s = [0, 1, 2, 3].map(i => unit(sub(q[i + 1], q[i]))); for (let i = 0; i < 3; i++) { const b = Math.acos(clamp(dot(s[i], s[i + 1]), -1, 1)), g = b * 180 / Math.PI, at = (f * 3 + i) * 3; o[at] = (1 / Math.cos(Math.min(b, 1.9) / 2) - 1) * .0095 * this.kb; o[at + 1] = .40 + .60 * (1 - ss(6, 55, g)); o[at + 2] = .25 + .75 * ss(8, 60, g) } }
  }
}
