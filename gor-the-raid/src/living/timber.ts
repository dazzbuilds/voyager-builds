import { Timber } from '../animals/live/contact/timber.mjs'
import type { FieldWish as Wish } from './astra'
import { gap, share, type Log, type Wood } from './wood'
/* M1. Astra's walk over lying wood round one body (contact/timber.mjs, his original). His guide lifts the feet; WHERE to go stays with the mind, which knows neighbours, standing trunks and the room for chest and tail.
   Here: which logs are near, when he is asked at all, and two things of the feet he leaves open: beside a log that is too high the foot comes down on the side where it stood, and a runner's foot comes down beside a log, not in it.
   For the page (animals/live/caught.ts, body.ts, grazer.ts): `g = minds.over(id, body, k)`. g.go(dt, wish) in place of body.advance(), without a skeleton; g.sample() gives the skeleton with the lifted feet while g.active, only when somebody asks. A body that lives in a world of its own (Triceratops .95) gives its size as `k`. */
interface Foot { p: number[]; held?: boolean; raise?: number }
type Ground = (x: number, z: number) => { height: number }
interface Walker { size: number; /** as given to it: `terrain` in metres, `ground` in its own size */ terrain?: Ground; ground?: Ground; sample(): unknown; advance(dt: number, w: Wish): unknown; plan(...w: unknown[]): void; speed?: number; v?: number; p: number[]; h: number; aimAt?: unknown; step: { wood?: boolean; i?: number; foot?: number; landing: Foot; arms?: { a: Foot; goal: Foot; stay: boolean }[] } | null; feet: Foot[] }
/** while nobody wants a picture */ const LIGHT = { bones: new Float32Array(12 * 64), flat: [false, false, false, false], down: [false, false, false, false] }
/** metres over the ground each of them still steps over (Astra, GUESS) */ export const OVER = { trex: .76, edmonto: .46, trike: .29, edmonto_young: .213, trike_young: .174 } as Record<string, number>
/** half the width of the way kept free of wood that is too high, times its size; how square to a log it has to go to step over it (cosine) */ export const SIDE = .87, SQUARE = .5
/** his calves' size against the grown ones */ export const YOUNG: Record<string, number> = { edmonto_young: .462, trike_young: .6 }
/** m/s: faster than this it runs, no foot is lifted */ const RUNS = 1.9, /** metres a foot is set down away from its place at most */ ASIDE = .75
class Feet extends Timber { runs = false; /** too high to step over: he does not see them, else he stops and waits where the mind already knows its way past */ high: Timber['logs'] = []
  /** his plan() may set a wait of 1.1 s before stepping over; read in his code, not tried: only his old way without a mind counts it down */ plan(w: object, choice?: [string, number]) { this.pause = 0; if (choice) this.mode = choice[0]; super.plan(w, choice) }
  transfer(old: Foot, goal: Foot, dir: number[], hand = false): Foot { goal.raise = 0; /* he reads it from here, also when the foot stays where it is */ const all = this.logs, low: typeof all = [], high = this.high.slice(); for (const o of all) (!this.runs && this.top(o, goal.p) <= this.limit ? low : high).push(o); if (high.length && !this.beside(old, goal, hand, high)) return { ...old, raise: 0 }; if (this.runs) return goal; this.logs = low; try { return super.transfer(old, goal, dir, hand) } finally { this.logs = all } }
  private beside(old: Foot, goal: Foot, hand: boolean, high: Timber['logs']) { const [x, y] = goal.p, a = old.p, g = goal.p, at = [0, 0, 0]; for (const o of high) { let meets = o.gap(g) < .1; for (let j = 1; j < 10 && !meets && !this.runs; j++) { at[0] = a[0] + (g[0] - a[0]) * j / 10; at[1] = a[1] + (g[1] - a[1]) * j / 10; meets = o.gap(at) < .03 } if (!meets) continue
      const n = o.nearest(g), nx = -o.axis[1], ny = o.axis[0], f = this.runs ? g : a, side = (f[0] - n[0]) * nx + (f[1] - n[1]) * ny > 0 ? 1 : -1, by = side * (o.r + (hand ? .2 : .26)) - ((g[0] - n[0]) * nx + (g[1] - n[1]) * ny); g[0] += nx * by; g[1] += ny * by }
    if (Math.hypot(g[0] - x, g[1] - y) <= ASIDE) return true; g[0] = x; g[1] = y; return false } }
export class Guided {
  private guide: Feet; private bank = 0; private logs: Log[] = []; private on = false; private far: number; private slow: number; private floor: Ground; /** '' = the ordinary walk, 'over' = over a log */ mode = ''; /** for counting */ lifts = 0; overs = 0
  constructor(private b: Walker, private wood: Wood, private k = 1) { const z = b.size, own = b.ground!; this.floor = b.terrain ?? ((x, y) => ({ height: own.call(b, x / z, y / z).height * z })); const g = this.guide = new Feet(b, this.floor); this.far = (g.horns ? 3.25 : g.ed ? 4 : 3.6) * z; this.slow = (g.horns ? .36 : g.ed ? .63 : .87) * Math.sqrt(z); const plan = b.plan; b.plan = (...w) => { plan.apply(b, w); if (this.on) this.runner() } }
  /** a running step the body has just planned: its foot comes down beside the wood */
  private runner() { const b = this.b, s = b.step, g = this.guide; if (!s || s.wood || !s.landing || !this.logs.length) return; g.go(0, {}, this.logs); g.high = []; g.runs = true; const d = [0, 1, 0], i = s.i ?? s.foot!; s.landing = g.transfer(b.feet[i], s.landing, d); for (const q of s.arms ?? []) if (!q.stay && !q.goal.held) q.goal = g.transfer(q.a, q.goal, d, true); g.runs = false }
  private get v() { return (this.b.speed ?? this.b.v ?? 0) * this.b.size }
  /** the logs round it, in the metres of its own world */
  private near() { const b = this.b, k = this.k, z = b.size, x = b.p[0] * z, y = -b.p[1] * z; this.wood.near(x * k, y * k, (this.far + 1.5) * k, this.logs); if (k !== 1) this.logs = this.logs.map(o => ({ ax: o.ax / k, ay: o.ay / k, az: o.az / k, bx: o.bx / k, by: o.by / k, bz: o.bz / k, r: o.r / k })) }
  /** it comes to a log and has to be slower when it is there */
  private soon(w: Wish) { if (w.speed <= this.slow || w.action !== 'walk' && w.action !== 'creep') return false; const b = this.b, z = b.size, x = b.p[0] * z, y = -b.p[1] * z, dx = -Math.sin(w.heading), dz = -Math.cos(w.heading); return this.logs.some(o => { for (let t = 0; t <= this.far + 1.5; t += .3) if (gap(o, x + dx * t, y + dz * t) < SIDE * z) return this.top(o, x + dx * t, y + dz * t) <= this.guide.limit * z; return false }) }
  private top(o: Log, x: number, z: number) { const u = share(o, x, z), X = o.ax + (o.bx - o.ax) * u, Z = o.az + (o.bz - o.az) * u; return o.ay + (o.by - o.ay) * u + o.r - this.floor(X, Z).height }
  /** is it in a step over wood? */ get active() { return !!this.b.step?.wood || this.guide.call > 0 }
  /** the skeleton of this moment */
  sample() { return this.plain(() => this.active ? this.guide.sample() : this.b.sample(), null) }
  /** Astra's own sample(), whatever somebody has laid over it; or none at all */
  private plain<T>(f: () => T, other: (() => unknown) | null): T { const b = this.b, own = Object.getOwnPropertyDescriptor(b, 'sample'); if (other) b.sample = other; else delete (b as { sample?: unknown }).sample; try { return f() } finally { if (own) Object.defineProperty(b, 'sample', own); else delete (b as { sample?: unknown }).sample } }
  advance(dt: number, w: Wish) { this.go(dt, w); return this.sample() }
  go(dt: number, w: Wish) { this.on = true; /* somebody who asks later has laid his own answer over sample(): that one stays */ if (Object.hasOwn(this.b, 'sample')) this.run(dt, w); else this.plain(() => this.run(dt, w), () => LIGHT); this.on = false }
  private run(dt: number, w: Wish) { const b = this.b, g = this.guide; this.bank += dt; const n = Math.floor(this.bank * 120 + 1e-6); this.bank -= n / 120; if (!n) return; this.near(); const s = b.step
    /* not in a rush or a roar */ const runs = this.v > RUNS || w.speed > RUNS || w.action === 'rush' || w.action === 'bite' || w.action === 'roar' || !!b.aimAt
    if (!s?.wood && (runs || !this.logs.length)) { this.mode = ''; b.advance(n / 120, w); return }
    const x = b.p[0] * b.size, y = -b.p[1] * b.size, top = g.limit * b.size; g.go(0, {}, this.logs.filter(o => this.top(o, x, y) > top)); g.high = g.logs; g.go(n / 120, this.soon(w) ? { ...w, speed: this.slow } : w, this.logs.filter(o => this.top(o, x, y) <= top)); this.mode = g.mode === 'walk' ? '' : g.mode; for (const e of g.drain()) if (e.mode === 'over') this.overs++; else if (e.mode === 'lift') this.lifts++ } }
