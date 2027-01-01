import type { Footfall, Sample, Solver, State, Terrain, Wish } from './body'
import { Leisure } from './leisure/leisure.mjs'
import type { Guided } from '../../living/timber'
import TOUCH from './leisure/touch.json'
/* The herd animals' body: Astra's walker (Field or Horns) inside his Leisure (drink, rub, shake, stretch), answering in the one form all live bodies have.
   k: our Triceratops is .95 of his (6,002 kg by its skin). The whole solver then lives in a world of its own that is 1 / k as large, so none of his numbers change. */
const GESTURES = new Set(['drink', 'rub', 'shake', 'stretch'])
type At = { x: number; z: number; turn: number; phase?: number }
/** seconds between two blinks and how long the lid is down: GUESS, as his other bodies do it */ const BLINK = [5.3, .17]
export class Grazer implements Solver {
  readonly body: any; private play: Leisure; private seed: number; /** lifts its feet over lying wood while nothing of the four goes on */ guide: Guided | null = null
  constructor(make: (ground: Terrain, at: At) => unknown, ground: Terrain, at: At, readonly k = 1) { this.seed = at.phase ?? 0; this.body = make(k === 1 ? ground : (x, z) => { const g = ground(x * k, z * k); return { height: g.height / k, mud: g.mud } }, { ...at, x: at.x / k, z: at.z / k }); this.play = new Leisure(this.body, TOUCH) }
  advance(seconds: number, w: Wish) { const f = this.go(seconds, w); return f ? this.form(f) : this.sample() }
  get layers() { return [this.play as unknown as { sample(): unknown }, this.body] }
  go(seconds: number, w: Wish) { const k = this.k, by = (p?: number[]) => p?.map(v => v / k), v = k === 1 ? w : { ...w, speed: w.speed / k, water: by(w.water), trunk: by(w.trunk), place: by(w.place), look: by(w.look) }
    /* nothing of the four wanted or still going on: the walker alone, else every pose would be worked out twice */ return this.play.mode || GESTURES.has(w.action!) ? this.play.advance(seconds, v) : this.guide ? this.guide.go(seconds, { bearing: v.heading, ...v } as never) : this.body.advance(seconds, { bearing: v.heading, ...v }) }
  state(s: State) { const b = this.body, m = b.size, k = this.k, p = this.play as unknown as { mode: string | null; u: number }, u = Math.max(0, Math.min(1, p.u)); s.x = b.p[0] * m * k; s.z = -b.p[1] * m * k; s.turn = b.h; s.speed = (b.speed ?? b.v) * m * k; s.time = b.time; s.steps = !!b.step; s.sit = 0; s.sip = p.mode === 'drink' ? u * u * (3 - 2 * u) : 0 }
  sample() { return this.form(this.guide?.active && !this.play.mode ? this.guide.sample() : this.play.sample()) }
  /** its steps; with two bodies on one clock they come from the walker itself */
  drain(): Footfall[] { const k = this.k, a = [...this.play.drain(), ...this.body.drain()].filter(e => e.foot); if (k !== 1) for (const e of a) e.at = e.at.map((v: number) => v * k); return a }
  /** the walker's step it is in, for a mind that looks ahead: in metres of the world */
  ahead() { const s = this.body.step, m = (this.body.size as number) * this.k; return s ? { x: s.to[0] * m, z: -s.to[1] * m, turn: s.h + (s.delta ?? s.ang), v: s.end * m, sec: (s.ticks - s.k) / 120 } : undefined }
  private form(f: any): Sample { const k = this.k, sip = f.kind === 'drink' ? f.level : f.sip ?? 0; if (f.shape && k === 1) return sip === f.sip ? f : { ...f, sip }
    if (k !== 1) for (let i = 0; i < f.bones.length; i++) f.bones[i] *= k
    const t = f.time + this.seed, n = Math.floor(t / BLINK[0]), r = Math.abs(Math.sin(n * 127.1 + this.seed) * 43758.5) % 1, u = (t - n * BLINK[0] - r * (BLINK[0] - 1)) / BLINK[1], blink = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0
    return { ...f, sip, x: f.x * k, z: f.z * k, speed: f.speed * k, shape: f.shape ?? [0, 0, blink, blink, 0, 0], low: f.low ?? (f.kind === 'eat' ? 1 : 0), high: f.high ?? 0, gape: f.gape ?? 0, work: f.work ?? 0, sit: f.sit ?? 0, call: f.call ?? 0 } }
}
