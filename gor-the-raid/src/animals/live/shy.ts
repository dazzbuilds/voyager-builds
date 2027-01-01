import type { Footfall, Sample, Solver, State, Terrain, Wish } from './body'
import { smooth } from './body'
import { Neighbour, channels } from './neighbour/neighbour.mjs'
import BIND from './neighbour/bind.json'
/* Thescelosaurus: Astra's Neighbour (out/astra/dino/free/neighbour, never changed here) in the one form all live bodies have. bind.json = bones and joint_rest of parts/thescelo_move.json. */
export const SHY = { names: BIND.bones, channels: channels as string[] }
export class Shy implements Solver {
  readonly body: any
  constructor(ground: Terrain, at: { x: number; z: number; turn: number; phase?: number; size?: number }) { this.body = new Neighbour(BIND, ground, { x: at.x, z: at.z, turn: at.turn, phase: at.phase ?? 0, size: at.size ?? 1 }) }
  /** where the step it has begun ends: Mover.ahead() reads these, so M1's minds miss trunks */ get step() { return this.body.step } get size() { return this.body.size as number }
  /** M1's minds say "walk" for everything that has no word of its own: standing alert or smelling the air, and hurrying as well */
  private words(w: Wish): Wish { if (w.action !== 'walk') return w; if (w.speed > 1.5 * Math.sqrt(this.size)) return { ...w, action: 'flee' }; const off = w.heading - (this.body.h as number); return w.speed > .05 || Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > .06 ? w : { ...w, action: w.interest === 'air' ? 'sniff' : (w.tense ?? 0) > .2 ? 'listen' : 'stand' } }
  advance(seconds: number, w: Wish) { return this.form(this.body.advance(seconds, this.words(w))) }
  get layers() { return [this.body] } go(seconds: number, w: Wish) { this.body.advance(seconds, this.words(w)) }
  state(s: State) { const b = this.body, m = b.size; s.x = b.p[0] * m; s.z = -b.p[1] * m; s.turn = b.h; s.speed = b.v * m; s.time = b.time; s.steps = !!b.step; s.sit = smooth(b.sit); s.sip = (b.step?.kind ?? b.action) === 'drink' ? b.low * (1 - b.notice.lift) : 0 }
  sample() { return this.form(this.body.sample()) }
  /** Astra tells where the joint of the foot comes down. The print belongs under the middle of the sole: 69 mm ahead of it and 18 mm further out, measured on the skin (scripts/thescelo/sole.py) */
  drain(): Footfall[] { const f = this.body.drain() as Footfall[]; if (!f.length) return f; const m = this.body.sample().bones as Float32Array, k = this.body.size as number; return f.map(e => { const s = e.foot === 'HL' ? -1 : 1, b = BIND.bones.indexOf(s < 0 ? 'foot.L' : 'foot.R') * 12, l = Math.hypot(m[b + 1], m[b + 5]) || 1, fx = m[b + 1] / l, fz = -m[b + 5] / l /* his bones look along +y */, u = .069 * k, v = .018 * k * s; return { ...e, at: [e.at[0] + fx * u - fz * v, e.at[1], e.at[2] + fz * u + fx * v] as [number, number, number] } }) }
  private form(f: any): Sample { return { ...f, high: 0, work: f.effort, sip: f.kind === 'drink' ? f.low : 0, call: 0 } }
}
