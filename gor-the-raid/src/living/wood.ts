import type { World } from '../core/types'
/* M1. Lying wood in its true height, for feet that are lifted over it (Astra's Timber, animals/live/contact/timber.mjs) and for minds that go round what is too high. In land.bin every lying trunk is a row of circles 24 cm high; N1's touch/shapes.ts lying() knows the real ones.
   B8's leaning and crossed limbs are not in lying(): they stand in land.bin piece by piece, their low stretches are joined here. */
export interface Log { ax: number; ay: number; az: number; bx: number; by: number; bz: number; r: number }
/** two metres of a log: how high its upper side is over the ground here, and which way it lies */
export interface Piece { ax: number; az: number; bx: number; bz: number; r: number; top: number; ux: number; uz: number }
interface Shapes { lying(x: number, z: number, reach: number, low?: number): Log[] }
const SQ = 8, /** lower or thinner wood no foot minds: it is trodden down (GUESS) */ LOW = .18, THIN = .06, /** under wood that hangs higher they walk through */ HANGS = 3
export class Wood {
  logs: Log[] = []; pieces: Piece[] = []; private a = new Map<number, Log[]>(); private b = new Map<number, Piece[]>()
  constructor(public world: World, S: Shapes) { const W = world; for (const o of S.lying(W.x0 + W.width / 2, W.z0 + W.depth / 2, 1e4, LOW)) this.add(o); this.limbs()
    for (const o of this.logs) this.put(this.a, o, o); for (const p of this.pieces) this.put(this.b, p, p) }
  private key(x: number, z: number) { return Math.floor((x + 500) / SQ) * 1000 + Math.floor((z + 500) / SQ) }
  private put<T>(m: Map<number, T[]>, o: { ax: number; az: number; bx: number; bz: number }, v: T) { const n = Math.ceil(Math.hypot(o.bx - o.ax, o.bz - o.az) / 2) || 1, seen = new Set<number>(); for (let i = 0; i <= n; i++) seen.add(this.key(o.ax + (o.bx - o.ax) * i / n, o.az + (o.bz - o.az) * i / n)); for (const k of seen) { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]) } }
  /** only the stretch that hangs low enough to be in anybody's way */
  private add(o: Log) { const l = Math.hypot(o.bx - o.ax, o.bz - o.az), n = Math.ceil(l / 2) || 1; if (o.r < THIN || l < .5) return; const at = (u: number) => [o.ax + (o.bx - o.ax) * u, o.ay + (o.by - o.ay) * u, o.az + (o.bz - o.az) * u], over = (u: number) => { const p = at(u); return p[1] - this.world.height(p[0], p[2]) }; let from = -1, to = -1; for (let i = 0; i <= n * 4; i++) if (over(i / n / 4) - o.r < HANGS) { if (from < 0) from = i / n / 4; to = i / n / 4 } if (to <= from) return
    const a = at(from), b = at(to); this.logs.push({ ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2], r: o.r }); const m = Math.ceil((to - from) * l / 2) || 1
    for (let i = 0; i < m; i++) { const u = from + (to - from) * i / m, v = from + (to - from) * (i + 1) / m, p = at(u), q = at(v), top = Math.max(over(u), over((u + v) / 2), over(v)) + o.r; if (top >= LOW) this.pieces.push({ ax: p[0], az: p[2], bx: q[0], bz: q[2], r: o.r, top, ux: (o.bx - o.ax) / l, uz: (o.bz - o.az) / l }) } }
  /** B8's limbs: circles one after the other, each with the height of its top */
  private limbs() { const W = this.world; let run: number[][] = []; const end = () => { if (run.length > 1) { const a = run[0], b = run[run.length - 1]; this.add({ ax: a[0], ay: a[1], az: a[2], bx: b[0], by: b[1], bz: b[2], r: Math.max(...run.map(p => p[3])) }) } run = [] }
    for (const [x, z, r, h] of W.solid(W.x0 + W.width / 2, W.z0 + W.depth / 2, 1e4)) { if (h < .05 || h > 1.3 || r > .4 || Math.abs(h - 2 * r) < .02) { end(); continue } const p = [x, W.height(x, z) + h - r, z, r], q = run[run.length - 1], s = run[0]; if (q && (Math.hypot(q[0] - x, q[2] - z) > .7 || Math.abs(q[3] - r) > .1 || run.length > 1 && Math.abs((q[0] - s[0]) * (z - s[2]) - (q[2] - s[2]) * (x - s[0])) / Math.max(.1, Math.hypot(q[0] - s[0], q[2] - s[2])) > .3)) end(); run.push(p) } end() }
  private around<T extends { ax: number; az: number; bx: number; bz: number; r: number }>(m: Map<number, T[]>, x: number, z: number, r: number, out: T[]) { out.length = 0; const n = Math.ceil((r + 1) / SQ); for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) for (const o of m.get(this.key(x + i * SQ, z + j * SQ)) ?? []) if (gap(o, x, z) < r && !out.includes(o)) out.push(o); return out }
  near(x: number, z: number, r: number, out: Log[] = []) { return this.around(this.a, x, z, r, out) }
  low(x: number, z: number, r: number, out: Piece[] = []) { return this.around(this.b, x, z, r, out) }
  /** height of its upper side over the ground, at the point nearest to this place */
  top(o: Log, x: number, z: number) { const u = share(o, x, z), X = o.ax + (o.bx - o.ax) * u, Z = o.az + (o.bz - o.az) * u; return o.ay + (o.by - o.ay) * u + o.r - this.world.height(X, Z) } }
type Flat = { ax: number; az: number; bx: number; bz: number; r: number }
export const share = (o: Flat, x: number, z: number) => { const dx = o.bx - o.ax, dz = o.bz - o.az; return Math.max(0, Math.min(1, ((x - o.ax) * dx + (z - o.az) * dz) / Math.max(1e-6, dx * dx + dz * dz))) }
/** metres from a place to the side of a log, seen from above */
export function gap(o: Flat, x: number, z: number) { const u = share(o, x, z); return Math.hypot(x - o.ax - (o.bx - o.ax) * u, z - o.az - (o.bz - o.az) * u) - o.r }
