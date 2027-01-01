import { Quarters, type HoldState, type Runner } from './contact/quarters.mjs'
import MARKS from './contact/quarters.json'
import { BEAT, type Mover, type Sample, type Wish } from './body'
/* Hunter and prey on one clock while he has it by the thigh (Astra's Quarters, contact/quarters.mjs, unchanged). Nobody decides here: the minds wish, his teeth reach or miss, the ground has room or not, its strength lasts or not.
     new Bond(hunter.mover, prey.mover, side, room, strength)     when he rushes at it and is still 12 m off; from then on both movers ask the bond
   It lets go by itself when both are apart again. After a fall the prey stays as it lies for the rest of the morning; he can come back to it. */
export interface Place { x: number; z: number; turn: number }
/** what the solver keeps about load, for the moment both go their own ways again */ const LOADS = ['load', 'resist', 'sweep', 'heave', 'sitBack', 'purchase', 'buckle'] as const
export class Bond {
  readonly grip: Quarters; /** he has left his catch: each for himself */ apart = false; news: { state: HoldState; reason?: string }[] = []; private t = 0; private clock = new Map<Mover, number>(); private left = [0, 0]; private seen = [NaN, 0, 0]; private free = true
  constructor(readonly hunter: Mover, readonly prey: Mover, /** he is on its right +1, left -1 */ readonly side: 1 | -1, room: (p: Place, side: number) => boolean, strength: number) { hunter.settle(); prey.settle(); hunter.bound(); prey.bound()
    // asked 120 times a second, but the answer only changes with the step it is in
    const next = () => { const p = prey.ahead() ?? prey.now, s = this.seen; if (Math.abs(p.x - s[0]) > .05 || Math.abs(p.z - s[1]) > .05 || Math.abs(p.turn - s[2]) > .02 || Number.isNaN(s[0])) { this.seen = [p.x, p.z, p.turn]; this.free = room(p, side) } return this.free }
    this.grip = new Quarters(hunter.body as unknown as Runner, prey.body as unknown as Runner, MARKS, { side: side > 0 ? 'right' : 'left', stamina: strength, room: next }); hunter.bond = prey.bond = this }
  get state() { return this.grip.state }
  /** it lies there */ get fallen() { return /beside|take|pull|pause/.test(this.grip.state) }
  /** either of the two asks to live on by dt; whoever comes second finds it done */
  step(m: Mover, dt: number) { const c = (this.clock.get(m) ?? 0) + dt; this.clock.set(m, c); let t = c - this.t; if (t <= 1e-9) return true; this.t = c; const two = [this.hunter, this.prey]
    while (t > 1e-9) { two.forEach((o, i) => { if (this.left[i] <= 1e-9) { if (o.think) o.wish = o.think(o.now); this.left[i] = BEAT } }); const d = Math.min(t, ...this.left), f = this.grip.advance(d, this.fallen ? this.meal(this.hunter.wish) : this.hunter.wish, this.prey.wish); this.hunter.now = f.hunter as Sample; this.prey.now = f.prey as Sample; this.left[0] -= d; this.left[1] -= d; t -= d }
    this.news.push(...this.grip.drain()); this.ends(); return true }
  /** he wants to eat: first the short way to the place where the teeth go in, slowly, then the pull (Astra: approach, then eat when planted) */
  private meal(w: Wish): Wish { if (w.action !== 'eat') return w; const g = this.grip as unknown as { at: number[] }, h = this.hunter.now, x = g.at[0] - h.x, z = -g.at[1] - h.z, d = Math.hypot(x, z), to = Math.atan2(-x, -z), off = Math.atan2(Math.sin(to - h.turn), Math.cos(to - h.turn)); return d > 5.15 || Math.abs(off) > .24 ? { ...w, action: 'walk', interest: 'none', speed: Math.min(.54, Math.max(0, (d - 4.72) * .56)), heading: to, bearing: to } : { ...w, speed: 0, heading: h.turn, bearing: to, interest: 'none' } }
  private ends() { const g = this.grip as unknown as { aim: number }, h = this.hunter, p = this.prey, d = Math.hypot(h.now.x - p.now.x, h.now.z - p.now.z); if (g.aim > 1e-3) return
    if (this.fallen) { if (h.wish.action !== 'eat' && d > 7.5 && this.state === 'beside') { p.still = true; this.apart = true; this.clock.clear(); this.t = 0; h.bond = null } return }
    if (this.state !== 'open' && this.state !== 'clear' || h.wish.action === 'bite' || h.wish.action === 'rush' && d < 18) return
    const S = [h.body, p.body] as unknown as Record<typeof LOADS[number], number>[]; if (S.some(s => LOADS.some(k => Math.abs(s[k] ?? 0) > .01))) return; for (const s of S) for (const k of LOADS) if (k in s) s[k] = 0; h.bond = p.bond = null }
  /** he comes back to what he caught */
  again() { if (!this.apart) return; this.apart = false; this.hunter.settle(); this.hunter.bound(); this.hunter.bond = this; this.left = [0, 0] }
}
