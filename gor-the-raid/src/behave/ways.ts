import { SITE } from '../core/site'
/* W11. A way over the land: points x, z, x, z .. ; s = metres from its start, side = metres to the RIGHT of it. Directions as everywhere: turn 0 looks along -z, positive to the left. */
export const wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x
export const turnOf = (dx: number, dz: number) => Math.atan2(-dx, -dz)
export class Way {
  readonly long: number; private l: Float32Array; private x: Float32Array; private z: Float32Array; private n: number
  /** the corners are rounded: Catmull-Rom, one point every `step` metres */
  constructor(points: ArrayLike<number>, step = .5) {
    const m = points.length / 2, X: number[] = [], Z: number[] = [], P = (i: number, k: number) => points[clamp(i, 0, m - 1) * 2 + k]
    for (let i = 0; i + 1 < m; i++) { const d = Math.hypot(P(i + 1, 0) - P(i, 0), P(i + 1, 1) - P(i, 1)), q = Math.max(1, Math.round(d / step)); for (let j = 0; j < q; j++) { const t = j / q, f = (k: number) => { const a = P(i - 1, k), b = P(i, k), c = P(i + 1, k), e = P(i + 2, k); return b + .5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - e + t * (3 * (b - c) + e - a))) }; X.push(f(0)); Z.push(f(1)) } }
    X.push(P(m - 1, 0)); Z.push(P(m - 1, 1)); this.x = Float32Array.from(X); this.z = Float32Array.from(Z); this.n = X.length; this.l = new Float32Array(this.n); for (let i = 1; i < this.n; i++) this.l[i] = this.l[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]); this.long = this.l[this.n - 1] }
  /** place and direction s metres from the start, `side` metres to the right. Goes straight on before the start and after the end */
  at(s: number, side = 0): [number, number, number] { const l = this.l; let a = 0, b = this.n - 1; if (s <= 0) b = 1; else if (s >= this.long) a = this.n - 2; else while (b - a > 1) { const c = (a + b) >> 1; if (l[c] <= s) a = c; else b = c }
    // the direction is taken over 1 m, so that it does not jump from piece to piece
    const f = (s - l[a]) / (l[a + 1] - l[a]), e = Math.max(0, a - 1), g = Math.min(this.n - 1, a + 2), dx = this.x[g] - this.x[e], dz = this.z[g] - this.z[e], d = Math.hypot(dx, dz) || 1; return [this.x[a] + (this.x[a + 1] - this.x[a]) * f - dz / d * side, this.z[a] + (this.z[a + 1] - this.z[a]) * f + dx / d * side, turnOf(dx, dz)] }
  /** nearest place on the way: [s, metres to the right] */
  near(x: number, z: number, from = -1, reach = 1e9): [number, number] { let best = 1e9, k = 0; for (let i = 0; i < this.n; i++) { if (from >= 0 && Math.abs(this.l[i] - from) > reach) continue; const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < best) { best = d; k = i } } const [px, pz, t] = this.at(this.l[k]); return [this.l[k], (x - px) * Math.cos(t) - (z - pz) * Math.sin(t)] }
}
/** a curve through [s, value] pairs, soft between them */
export const curve = (p: [number, number][]) => (s: number) => { if (s <= p[0][0]) return p[0][1]; for (let i = 1; i < p.length; i++) if (s <= p[i][0]) { const t = (s - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t * t * (3 - 2 * t) } return p[p.length - 1][1] }
/** the road of the herds ('herd trail' of the land) and the line of the hunter ('swath'), x and z of the walk: from data/world/site.json (core/site.ts) */
export const ROAD = (SITE.ways.road ?? [[0, 0], [0, -1]]).flat()
export const SWATH = (SITE.ways.swath ?? [[0, 0], [0, -1]]).flat()
