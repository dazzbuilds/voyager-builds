import type { Land, XZ } from './land'
import { NUMBERS as Q } from './numbers'
import { SQUARE } from './timber'
/* M1. Finding a way through trunks and water (A*, squares of one metre). One search at a time, cut into slices, so that no picture waits for it. */
export interface Asked { /** who asks: a new question of the same animal takes the place of its old one */ who: string; from: XZ; to: XZ; wide: number; hip: number; /** height of the back */ tall: number; /** steps over lying wood up to this height, squarely; 1e9 = it does not count */ over?: number; /** one metre up costs as much as so many metres on the level */ climb: number; /** room it likes, so that chest and tail can swing round, metres to each side */ likes: number; /** it stands so narrow that it cannot turn round: the way has to begin before its nose and may come round where there is room */ face?: { x: number; z: number; fx: number; fz: number; long: number }; /** neighbours that stand near the beginning of the way: x, z, radius. One goes round them if there is room */ crowd: number[]; /** extra metres a square costs, e.g. because it can be seen from the prey */ extra?: (k: number) => number; /** soft ground: what a metre costs more here */ bog?: (k: number) => number; done: (way: XZ[] | null) => void }
export class Paths {
  private queue: Asked[] = []; private now: Asked | null = null; private cost: Float32Array; private came: Int32Array; private mark: Uint32Array; private shut: Uint32Array; private run = 0; private asked: Uint32Array; private extra: Float32Array; private dear = 0
  private heap: number[] = []; private key: number[] = []; private goal = 0; private best = 0; private bestAt = 1e9; private seen = 0; nodes = 0
  constructor(private land: Land) { const n = land.nx * land.nz; this.cost = new Float32Array(n); this.came = new Int32Array(n); this.mark = new Uint32Array(n); this.shut = new Uint32Array(n); this.asked = new Uint32Array(n); this.extra = new Float32Array(n) }
  get waiting() { return this.queue.length + (this.now ? 1 : 0) }
  ask(a: Asked) { this.drop(a.who); this.queue.push(a) }
  /** the answer is not needed any more */
  drop(who: string) { this.queue = this.queue.filter(q => q.who !== who); if (this.now?.who === who) this.now = null }
  /** at most so many squares now */
  work(most: number) { while (most > 0) { if (!this.now) { const a = this.queue.shift(); if (!a) return; this.begin(a); if (!this.now) continue } most -= Math.max(1, this.go(most) + this.dear * 6) } }
  private begin(a: Asked) { const s = this.near(a.from, a), g = this.near(a.to, a); if (s < 0 || g < 0) { a.done(null); return } this.now = a; this.run++; this.goal = g; this.heap.length = this.key.length = 0; this.cost[s] = 0; this.came[s] = -1; this.mark[s] = this.run; this.best = s; this.bestAt = 1e9; this.seen = 0; this.push(s, this.far(s)) }
  /** nearest square where the body fits, within 4 m */
  private near(p: XZ, a: Asked) { const L = this.land; let best = -1, d = 1e9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const k = L.cell(p[0] + i, p[1] + j); if (k < 0 || !L.fits(k, a.wide, a.hip, a.tall, a.over)) continue; const q = i * i + j * j; if (q < d) { d = q; best = k } } return best }
  private far(k: number) { const nx = this.land.nx, dx = Math.abs(k % nx - this.goal % nx), dz = Math.abs(Math.floor(k / nx) - Math.floor(this.goal / nx)); return Math.max(dx, dz) + .414 * Math.min(dx, dz) }
  private go(most: number) { const L = this.land, a = this.now!, nx = L.nx, n = nx * L.nz; let used = 0; this.dear = 0
    while (used + this.dear * 6 < most) { const k = this.pop(); if (k < 0) { this.end(this.bestAt < 8 ? this.best : -1); return used + 1 } if (this.shut[k] === this.run) continue; this.shut[k] = this.run; used++; this.nodes++
      const f = this.far(k); if (f < this.bestAt) { this.bestAt = f; this.best = k } if (k === this.goal) { this.end(k); return used } if (++this.seen > 16000) { this.end(this.bestAt < 25 ? this.best : -1); return used }
      const i = k % nx; for (let q = 0; q < 8; q++) { const di = q < 3 ? -1 : q > 4 ? 1 : 0, dj = q === 0 || q === 3 || q === 5 ? -1 : q === 2 || q === 4 || q === 7 ? 1 : 0, m = k + di + dj * nx; if (m < 0 || m >= n || i + di < 0 || i + di >= nx || this.shut[m] === this.run || !L.fits(m, a.wide, a.hip, a.tall, a.over)) continue
        const log = a.over && a.over < 1e9 && L.wood ? L.lies[m] ? m : L.lies[k] ? k : -1 : -1; if (log >= 0 && Math.abs(L.along[0][log] * di + L.along[1][log] * dj) > SQUARE * (di && dj ? 1.414 : 1)) continue
        if (a.face) { const F = a.face, dx = L.x0 + (m % nx) + .5 - F.x, dz = L.z0 + Math.floor(m / nx) + .5 - F.z, D = Math.hypot(dx, dz); if (D > .8 && D < F.long && dx * F.fx + dz * F.fz < D * .35) continue }
        // room to both sides, dry and level ground is easier
        const tight = Math.max(0, a.likes - L.room[m]), was = this.came[k], b = was < 0 ? 0 : Math.abs(di - (k % nx - was % nx)) + Math.abs(dj - (Math.floor(k / nx) - Math.floor(was / nx))) /* a long body bends badly between trunks */, c = this.cost[k] + (log >= 0 ? Q.overLog.v : 0) + b * b * Math.min(1.5, tight) * .5 + (di && dj ? 1.414 : 1) * (a.wide > .5 && L.trod[m] ? Q.trod.v : 1) * (1 + tight * 1.6 + L.depth[m] * 1.6 + Math.max(0, L.steep[m] - .25) * 5 + (a.bog ? a.bog(m) : 0) + (i < 7 || i > nx - 8 || k < 7 * nx || k > n - 7 * nx ? 5 : 0)) + a.climb * Math.max(0, L.soft[m] - L.soft[k]) + (a.crowd.length ? this.beside(m, a.crowd) : 0) + (a.extra ? this.more(m, a.extra) : 0)
        if (this.mark[m] !== this.run || c < this.cost[m]) { this.mark[m] = this.run; this.cost[m] = c; this.came[m] = k; this.push(m, c + 1.25 * this.far(m)) } } }
    return used }
  private beside(k: number, c: number[]) { const x = this.land.x0 + (k % this.land.nx) + .5, z = this.land.z0 + Math.floor(k / this.land.nx) + .5; for (let i = 0; i < c.length; i += 3) { const dx = x - c[i], dz = z - c[i + 1]; if (dx * dx + dz * dz < c[i + 2] * c[i + 2]) return Q.roundBody.v } return 0 }
  /** what the asker adds is worked out once for every 3 x 3 squares: looking through leaves is dear */
  private more(k: number, f: (k: number) => number) { const nx = this.land.nx, q = Math.min(Math.floor(k / nx / 3) * 3 + 1, this.land.nz - 1) * nx + Math.min(Math.floor((k % nx) / 3) * 3 + 1, nx - 1); if (this.asked[q] !== this.run) { this.asked[q] = this.run; this.extra[q] = f(q); this.dear++ } return this.extra[q] }
  private end(k: number) { const a = this.now!; this.now = null; if (k < 0) { a.done(null); return } const way: XZ[] = []; for (let q = k; q >= 0; q = this.came[q]) way.push(this.land.at(q)); a.done(way.reverse()) }
  private push(k: number, v: number) { const { heap: h, key: y } = this; let i = h.length; h.push(k); y.push(v); while (i) { const p = (i - 1) >> 1; if (y[p] <= v) break; h[i] = h[p]; y[i] = y[p]; i = p } h[i] = k; y[i] = v }
  private pop() { const { heap: h, key: y } = this; if (!h.length) return -1; const top = h[0], k = h.pop()!, v = y.pop()!, n = h.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && y[c + 1] < y[c]) c++; if (y[c] >= v) break; h[i] = h[c]; y[i] = y[c]; i = c } h[i] = k; y[i] = v } return top }
}
