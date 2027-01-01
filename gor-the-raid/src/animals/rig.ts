import type { Bin } from '../core/types'
/* Bones and movement of one species. Files: public/data/motion/<animal>.bin/.json, format in scripts/animals/README.md. All of it in the axes of the walk (y up, the animal looks along -z) and in the size of the grown animal.
   Every bone keeps the axes of the whole animal in the resting body, so a turn round x nods, round y looks left and right, round z tilts, for every bone alike. */
export interface Clip { name: string; kind: 'cycle' | 'loop' | 'once'; n: number; fps: number; metres: number; body: string; size: number; next: string[]; moving: number[]; q: Int16Array; slip: Float32Array; root: Float32Array; feet: Uint8Array; level: Float32Array; speed: number }
export interface Legs { /** thigh, shin, foot, .. */ bones: number[]; foot: number; name: string; length: number; side: number; front: boolean }
export class Rig {
  bones: string[]; parent: number[]; J: Float32Array; clips = new Map<string, Clip>(); n: number
  /** strength of shapes of the skin over time, from motion/<animal>_shapes.json: clips[name][picture][channel]; `x.L`, `x.R` = one side only (Astra's tables; feathers of Anzu later the same way) */ shapes: { names: string[]; fps: number; clips: Record<string, number[][]> } | null = null
  constructor(b: Bin) { const j = b.json; this.bones = j.bones; this.parent = j.parent; this.n = j.bones.length; this.J = new Float32Array(j.joint.flat()); this.add(b) }
  /** the movements of a file; more files of the same bones may follow */ add(b: Bin) {
    for (const c of b.json.clips) this.clips.set(c.name, { ...c, n: c.pictures, speed: c.metres / c.seconds, q: b.part(c.name + '.q'), slip: b.part(c.name + '.slip'), root: b.part(c.name + '.root'), feet: b.part(c.name + '.feet'), level: b.part(c.name + '.level') }) }
  at(name: string) { return this.bones.indexOf(name) }
}
/** One moment of a movement: turn (4), shift (3) and swelling (1) of every bone against its parent */
export class Pose {
  v: Float32Array; level = new Float32Array(4); down = 0
  constructor(public rig: Rig) { this.v = new Float32Array(rig.n * 8) }
  /** f may lie between two pictures; w < 1 mixes into what is there */
  take(c: Clip, f: number, w = 1) {
    const n = this.rig.n, N = c.n, i = Math.min(N - 1, Math.max(0, Math.floor(f))), k = i + 1 < N ? i + 1 : c.kind === 'once' ? i : 0, t = f - i, a = i * n * 4, b = k * n * 4, q = c.q, v = this.v, m = c.moving.length
    for (let j = 0; j < n; j++) { const p = a + j * 4, r = b + j * 4, o = j * 8; let s = q[p] * q[r] + q[p + 1] * q[r + 1] + q[p + 2] * q[r + 2] + q[p + 3] * q[r + 3] < 0 ? -t : t; const u = 1 - t; let x = q[p] * u + q[r] * s, y = q[p + 1] * u + q[r + 1] * s, z = q[p + 2] * u + q[r + 2] * s, h = q[p + 3] * u + q[r + 3] * s
      let l = 1 / Math.hypot(x, y, z, h); if (w < 1) { l *= x * v[o] + y * v[o + 1] + z * v[o + 2] + h * v[o + 3] < 0 ? -w : w; x = x * l + v[o] * (1 - w); y = y * l + v[o + 1] * (1 - w); z = z * l + v[o + 2] * (1 - w); h = h * l + v[o + 3] * (1 - w); l = 1 / Math.hypot(x, y, z, h) }
      v[o] = x * l; v[o + 1] = y * l; v[o + 2] = z * l; v[o + 3] = h * l; if (w >= 1) { v[o + 4] = v[o + 5] = v[o + 6] = 0; v[o + 7] = 1 } else { v[o + 4] *= 1 - w; v[o + 5] *= 1 - w; v[o + 6] *= 1 - w; v[o + 7] = 1 + (v[o + 7] - 1) * (1 - w) } }
    for (let j = 0; j < m; j++) { const o = c.moving[j] * 8, p = (i * m + j) * 4, r = (k * m + j) * 4, s = c.slip; for (let e = 0; e < 3; e++) v[o + 4 + e] += (s[p + e] * (1 - t) + s[r + e] * t) * w; v[o + 7] += (s[p + 3] * (1 - t) + s[r + 3] * t - 1) * w }
    for (let e = 0; e < 4; e++) { const l = c.level[i * 4 + e] * (1 - t) + c.level[k * 4 + e] * t; this.level[e] = w >= 1 ? l : this.level[e] * (1 - w) + l * w } if (w > .5) this.down = c.feet[i]
  }
  /** turns a bone a little more: nod (x), look aside (y), tilt (z), in radians */
  add(j: number, x: number, y: number, z: number) { if (j < 0) return; const v = this.v, o = j * 8, h = .5, X = x * h, Y = y * h, Z = z * h, a = v[o], b = v[o + 1], c = v[o + 2], d = v[o + 3]; let p = d * X + Y * c - Z * b + a, q = d * Y + Z * a - X * c + b, r = d * Z + X * b - Y * a + c, s = d - X * a - Y * b - Z * c; const l = 1 / Math.hypot(p, q, r, s); v[o] = p * l; v[o + 1] = q * l; v[o + 2] = r * l; v[o + 3] = s * l }
  swell(j: number, s: number) { if (j >= 0) this.v[j * 8 + 7] *= s }
}
/** matrices as 12 numbers, row by row */
export type M = Float32Array
/** a = b x c */
export const mul = (a: M, ao: number, b: M, bo: number, c: M, co: number) => { for (let r = 0; r < 3; r++) { const x = b[bo + r * 4], y = b[bo + r * 4 + 1], z = b[bo + r * 4 + 2], w = b[bo + r * 4 + 3]; a[ao + r * 4] = x * c[co] + y * c[co + 4] + z * c[co + 8]; a[ao + r * 4 + 1] = x * c[co + 1] + y * c[co + 5] + z * c[co + 9]; a[ao + r * 4 + 2] = x * c[co + 2] + y * c[co + 6] + z * c[co + 10]; a[ao + r * 4 + 3] = x * c[co + 3] + y * c[co + 7] + z * c[co + 11] + w } }
const X = new Float32Array(12)
/** resting body -> body in this pose, for every bone (L: 12 numbers a bone) */
export function solve(rig: Rig, p: Pose, L: M) {
  const v = p.v, J = rig.J; for (let j = 0; j < rig.n; j++) { const o = j * 8, x = v[o], y = v[o + 1], z = v[o + 2], w = v[o + 3], s = v[o + 7], a = J[j * 3], b = J[j * 3 + 1], c = J[j * 3 + 2]
    X[0] = s * (1 - 2 * (y * y + z * z)); X[1] = s * 2 * (x * y - z * w); X[2] = s * 2 * (x * z + y * w); X[4] = s * 2 * (x * y + z * w); X[5] = s * (1 - 2 * (x * x + z * z)); X[6] = s * 2 * (y * z - x * w); X[8] = s * 2 * (x * z - y * w); X[9] = s * 2 * (y * z + x * w); X[10] = s * (1 - 2 * (x * x + y * y))
    X[3] = v[o + 4] + a - X[0] * a - X[1] * b - X[2] * c; X[7] = v[o + 5] + b - X[4] * a - X[5] * b - X[6] * c; X[11] = v[o + 6] + c - X[8] * a - X[9] * b - X[10] * c
    const q = rig.parent[j]; if (q < 0) L.set(X, j * 12); else mul(L, j * 12, L, q * 12, X, 0) }
}
/** where a joint is in this pose */
export const joint = (rig: Rig, L: M, j: number, o: number[]) => { const J = rig.J, a = J[j * 3], b = J[j * 3 + 1], c = J[j * 3 + 2], k = j * 12; o[0] = L[k] * a + L[k + 1] * b + L[k + 2] * c + L[k + 3]; o[1] = L[k + 4] * a + L[k + 5] * b + L[k + 6] * c + L[k + 7]; o[2] = L[k + 8] * a + L[k + 9] * b + L[k + 10] * c + L[k + 11]; return o }
const Q = new Float32Array(12), K0 = [0, 0, 0], K1 = [0, 0, 0], K2 = [0, 0, 0], A1 = [0, 0, 0], F = [0, 0, 0]
/** turns bone j by the shortest way from direction a to b, its point `from` goes to `to` */
function swing(L: M, j: number, a: number[], b: number[], from: number[], to: number[]) {
  const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]), ax = a[0] / la, ay = a[1] / la, az = a[2] / la, bx = b[0] / lb, by = b[1] / lb, bz = b[2] / lb, x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, c = ax * bx + ay * by + az * bz, k = 1 / (1 + c)
  Q[0] = c + x * x * k; Q[1] = x * y * k - z; Q[2] = x * z * k + y; Q[4] = x * y * k + z; Q[5] = c + y * y * k; Q[6] = y * z * k - x; Q[8] = x * z * k - y; Q[9] = y * z * k + x; Q[10] = c + z * z * k; about(L, j, from, to) }
function about(L: M, j: number, from: number[], to: number[]) { for (let r = 0; r < 3; r++) Q[r * 4 + 3] = to[r] - Q[r * 4] * from[0] - Q[r * 4 + 1] * from[1] - Q[r * 4 + 2] * from[2]; X.set(L.subarray(j * 12, j * 12 + 12)); mul(L, j * 12, Q, 0, X, 0) }
/** Sets a foot down somewhere else: the foot goes to `to` (place of its joint) and turns by yaw, nod and tilt; the bones above it bend by themselves (thigh and shin; the bones between shin and foot keep their direction). Gives back how much the leg is too short. */
export function step(rig: Rig, L: M, bones: number[], foot: number, to: number[], yaw: number, nod: number, tilt: number, give = 0) {
  // a shoulder blade hangs in muscles, not in a joint: where the arm is too short it follows by up to `give` metres, the hand stays where it stands
  if (give) { joint(rig, L, bones[0], K0); joint(rig, L, bones[1], K1); joint(rig, L, bones[2], K2); joint(rig, L, foot, F); const t = [0, 1, 2].map(i => K2[i] + to[i] - F[i] - K0[i]), D = Math.hypot(t[0], t[1], t[2]), far = D - (Math.hypot(K1[0] - K0[0], K1[1] - K0[1], K1[2] - K0[2]) + Math.hypot(K2[0] - K1[0], K2[1] - K1[1], K2[2] - K1[2])) * .995; if (far > 0) { const m = Math.min(far, give) / D; for (const b of bones) for (let i = 0; i < 3; i++) L[b * 12 + i * 4 + 3] += t[i] * m } }
  const [h, k, a] = bones, at = bones.indexOf(foot); joint(rig, L, h, K0); joint(rig, L, k, K1); joint(rig, L, a, K2); joint(rig, L, foot, F); const d = [to[0] - F[0], to[1] - F[1], to[2] - F[2]]; for (let i = 0; i < 3; i++) A1[i] = K2[i] + d[i]
  const u = [K1[0] - K0[0], K1[1] - K0[1], K1[2] - K0[2]], w = [K2[0] - K1[0], K2[1] - K1[1], K2[2] - K1[2]], la = Math.hypot(u[0], u[1], u[2]), lb = Math.hypot(w[0], w[1], w[2]), t = [A1[0] - K0[0], A1[1] - K0[1], A1[2] - K0[2]]; let D = Math.hypot(t[0], t[1], t[2]); const most = (la + lb) * .997, short = Math.max(0, D - most); if (short) { const s = most / D; for (let i = 0; i < 3; i++) { t[i] *= s; const e = K0[i] + t[i]; d[i] += e - A1[i]; A1[i] = e } D = most }
  for (let i = 0; i < 3; i++) t[i] /= D; const c = Math.min(1, Math.max(-1, (la * la + D * D - lb * lb) / (2 * la * D))), s = Math.sqrt(1 - c * c), e = u[0] * t[0] + u[1] * t[1] + u[2] * t[2], p = [u[0] - e * t[0], u[1] - e * t[1], u[2] - e * t[2]], l = Math.hypot(p[0], p[1], p[2]) || 1, U = [0, 0, 0], V = [0, 0, 0], K = [0, 0, 0]
  for (let i = 0; i < 3; i++) { U[i] = la * (c * t[i] + s * p[i] / l); K[i] = K0[i] + U[i]; V[i] = A1[i] - K[i] } swing(L, h, u, U, K0, K0); swing(L, k, w, V, K1, K)
  for (let i = 2; i < bones.length; i++) { const b = bones[i]; if (i < at) { for (let r = 0; r < 3; r++) L[b * 12 + r * 4 + 3] += d[r] } else { const cy = Math.cos(yaw), sy = Math.sin(yaw); Q[0] = cy; Q[1] = 0; Q[2] = sy; Q[4] = 0; Q[5] = 1; Q[6] = 0; Q[8] = -sy; Q[9] = 0; Q[10] = cy
    const g = [F[0] + d[0], F[1] + d[1], F[2] + d[2]]; about(L, b, F, g); if (nod || tilt) { Q[0] = 1; Q[1] = -tilt; Q[2] = 0; Q[4] = tilt; Q[5] = 1; Q[6] = -nod; Q[8] = 0; Q[9] = nod; Q[10] = 1; about(L, b, g, g) } } }
  return short }
