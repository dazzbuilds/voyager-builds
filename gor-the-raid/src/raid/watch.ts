import type * as THREE from 'three'
import type { Ctx } from '../core/types'
import type { Fighter } from '../fight'
import type { XZ } from '../orcs/mind'
import { HARD } from '../walk/hard'
/* Raiders who do not know that he is there. Each has a small eye over his head: it opens with what he sees and hears. Half open he turns round, and if it does not let go of him he walks over to look; open, he cries out and all near him come.
   No two pass their time alike: one stands at his work, one walks a round, one stops every few seconds and looks behind him. What they do can be learned by watching them for a while, and it gives the one who waits his moment.
   Loud is loud: whoever is struck and lives cries out, and a blow, breaking wood or a fall in the snow is heard. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), to = (f: { x: number; z: number }, x: number, z: number) => Math.atan2(f.x - x, f.z - z)
/** how he passes his time */ export interface Habit { /** a round: he goes from place to place and does his thing at each for so many seconds */ round?: XZ[]; rest?: number; /** he looks behind him every so many seconds, for so long */ turns?: number; stays?: number; /** looks into a fire: in the dark beyond it he sees only so far (share of the others) */ dazzled?: number }
type Mood = 'own' | 'starts' | 'goes' | 'looks' | 'back'
export interface Watcher { f: Fighter; k: number; turn: number; does: string; pace: number; habit: Habit; home: XZ; mood: Mood; /** seconds in it */ t: number; /** what made him look up */ spot: XZ; i: number; wait: number; away: boolean; /** seconds since he was struck */ struck: number; /** what he does when he has turned back, and in how many seconds */ then: (() => void) | null; after: number }
export class Watch {
  readonly list: Watcher[] = []; /** somebody has cried out */ loud = false; /** killed without a sound */ quiet = 0
  constructor(readonly ctx: Ctx, readonly me: { crouch: number }, readonly on: { huh(f: Fighter): void; cry(f: Fighter): void }) {
    ctx.events.on('blow', e => { if (!this.list.length) return; const own = this.list.find(w => w.f === e.to); /* one clean stroke from behind is nearly nothing; everything else rings through the yard */ const soft = own && e.end === 'kill' && own.struck === 0; this.noise(e.at.x, e.at.z, soft ? 4.5 : 13, soft ? .34 : 1.25, own) })
    ctx.events.on('axe', e => { const v = ctx.visitor.position; if (e.does === 'stuck' && e.in !== 'flesh') this.noise(v.x, v.z, 5, .2) }) }
  add(f: Fighter | null, does: string, pace = 1, habit: Habit = {}) { if (!f) return; f.calm(); f.man.hold = 'none'; f.man.stroll = .92; const w: Watcher = { f, k: 0, turn: f.orc.turn, does, pace, habit, home: [f.x, f.z], mood: 'own', t: 0, spot: [0, 0], i: 0, wait: habit.turns ? habit.turns * .55 : habit.rest ?? 0, away: false, struck: 0, then: null, after: 0 }; this.list.push(w); f.man.act(does, 999, undefined, pace); return w }
  end() { for (const w of this.list) w.f.man.stroll = 1.25; this.list.length = 0; this.loud = false; this.quiet = 0 }
  get left() { return this.list.filter(w => w.f.alive).length }
  /** what the overlay shows */ eyes(): { at: THREE.Vector3; k: number }[] { return this.list.filter(w => w.f.alive && w.f.state === 'calm').map(w => ({ at: w.f.orc.bone('Head').at, k: w.k })) }
  /** something is to be heard there: r = how far, k = how much it wakes those who stand right beside it */
  noise(x: number, z: number, r: number, k: number, not?: Watcher) { for (const w of this.list) { if (w === not || !w.f.alive || w.f.state !== 'calm') continue; const d = Math.hypot(w.f.x - x, w.f.z - z); if (d < r) { w.k = cl(w.k + k * (1 - .75 * d / r)); w.spot = [x, z]; if (w.k > .3 && w.mood === 'own') this.starts(w, x, z) } } }
  /** he cannot see that place now: somebody may begin to stand there */ hidden(x: number, z: number) { const v = this.ctx.visitor, P = v.position, d = Math.hypot(x - P.x, z - P.z); return d > 5 && (Math.abs(wrap(Math.atan2(P.x - x, P.z - z) - v.turn)) > 1.05 || !!HARD.map?.between(P.x, P.z, x, z)) }
  /** something stands between the two. To one who crouches, whatever comes up to the hip is enough, if he is close behind it: a well, a barrel, a stack of wood */
  private covered(f: Fighter, x: number, z: number, low: boolean) { const H = HARD.map; if (H?.between(f.x, f.z, x, z)) return true; if (!low) return false; const d = Math.hypot(f.x - x, f.z - z), ux = (f.x - x) / (d || 1), uz = (f.z - z) / (d || 1), far = Math.min(1.9, d - .6)
    for (let s = .2; s < far; s += .08) if (H?.inside(x + ux * s, z + uz * s) && H.at(x + ux * s, z + uz * s, 0) < .035) return true
    let behind = false; f.man.solids(x + ux, z + uz, 1.6, (sx, sz, r) => { const ex = sx - x, ez = sz - z, along = ex * ux + ez * uz; if (along > .1 && along < far + r && Math.abs(ex * uz - ez * ux) < r * .8) behind = true }); return behind }
  private cry(w: Watcher) { const first = !this.loud; this.loud = true; for (const o of this.list) o.k = 1; if (first) this.on.cry(w.f) }
  private starts(w: Watcher, x: number, z: number) { w.mood = 'starts'; w.t = 0; w.spot = [x, z]; w.away = false; w.f.man.end(); w.f.man.idle = 'idle_stand'; w.f.man.stop(to(w.f, x, z)); this.on.huh(w.f) }
  /** as far as the way there is free */ private reach(f: Fighter, x: number, z: number, short: number): XZ { const H = HARD.map, d = Math.hypot(x - f.x, z - f.z), far = Math.min(5.5, d - short), ux = (x - f.x) / (d || 1), uz = (z - f.z) / (d || 1); let g = 0; for (let s = .25; s <= far; s += .25) { const px = f.x + ux * s, pz = f.z + uz * s; if (H?.inside(px, pz) && Math.min(H.at(px, pz, 0), H.at(px, pz, 1)) < .34) break; g = s } return [f.x + ux * g, f.z + uz * g] }
  /** his own time */
  private own(w: Watcher, dt: number) { const f = w.f, h = w.habit, m = f.man; if (h.round) { if (m.walking) return; if ((w.wait -= dt) > 0) { if (!m.working) m.act(w.does, 999, undefined, w.pace); return } const r = h.round; w.i = (w.i + 1) % r.length; const g = r[w.i], n = r[(w.i + 1) % r.length]; w.wait = h.rest ?? 3; m.end(); m.go([g], { near: .4, turn: Math.atan2(g[0] - n[0], g[1] - n[1]) + (w.i % 2 ? .5 : -.5) }) }
    else if (h.turns) { if ((w.wait -= dt) > 0) return; w.away = !w.away; w.wait = w.away ? h.stays ?? 2.2 : h.turns; m.end(); m.idle = w.away ? 'idle_look' : 'idle_stand'; m.stop(w.turn + (w.away ? Math.PI * .92 : 0)); if (!w.away) { w.then = () => { if (w.mood === 'own' && !w.away) m.act(w.does, 999, undefined, w.pace) }; w.after = 1.1 } } }
  update(dt: number) {
    if (!this.list.length || dt <= 0) return; const v = this.ctx.visitor, P = v.position, low = this.me.crouch > .5, H = HARD.map
    for (const w of this.list) { const f = w.f, m = f.man; if (!f.alive) continue
      if (f.state !== 'calm') { /* in a fist, or an axe in him: if he still has a throat he uses it */ if (f.state !== 'held' && f.state !== 'tossed' && f.state !== 'knee' && (w.struck += dt) > .25) this.cry(w); continue }
      w.struck = 0; const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(-dx, -dz) - f.orc.turn)); let up = 0
      const far = (low ? 7.5 : 15) * (d > 3 ? w.habit.dazzled ?? 1 : 1), wide = 1.05; if (d < far && off < wide && !this.covered(f, P.x, P.z, low)) up += (low ? .9 : 2.2) * (1 - d / far) + .15            // sees him, if nothing stands between
      const steps = Math.max(0, v.speed - (low ? 1.9 : 1.1)), ear = steps * 3.1; if (d < ear) up += 1.5 * (1 - d / ear) + .1          // hears him in the snow
      if (up > 0) w.spot = [P.x, P.z]
      for (const o of this.list) if (!o.f.alive) { const ex = o.f.x - f.x, ez = o.f.z - f.z, e = Math.hypot(ex, ez); if (e < 7 * (w.habit.dazzled ?? 1) && Math.abs(wrap(Math.atan2(-ex, -ez) - f.orc.turn)) < .7 && !H?.between(f.x, f.z, o.f.x, o.f.z)) { /* somebody lies there. He does not cry at once: he goes to see */ if (e < 1.9) up += 2.5; else { if (w.k < .62) up += .5; w.spot = [o.f.x, o.f.z] } } }
      w.k = cl(w.k + (up > 0 ? up : w.mood === 'own' || w.mood === 'back' ? -.16 : -.09) * dt); if (this.loud) w.k = 1; w.t += dt; if (w.after > 0 && (w.after -= dt) <= 0) w.then?.()
      if (w.mood === 'own') { if (w.k > .5) this.starts(w, w.spot[0], w.spot[1]); else this.own(w, dt) }
      else if (w.mood === 'back') { if (w.k > .6) this.starts(w, w.spot[0], w.spot[1]); else if (!m.walking) { w.mood = 'own'; w.wait = w.habit.turns ?? w.habit.rest ?? 0; if (!w.habit.round) m.act(w.does, 999, undefined, w.pace) } }
      else if (w.mood === 'starts') { m.face(to(f, w.spot[0], w.spot[1])); if (w.t > 1.3) { if (w.k > .42) { w.mood = 'goes'; w.t = 0; m.end(); m.go([this.reach(f, w.spot[0], w.spot[1], 1.3)], { near: .4, turn: to(f, w.spot[0], w.spot[1]) }) } else this.goBack(w) } }
      else if (w.mood === 'goes') { if (!m.walking || w.t > 7) { w.mood = 'looks'; w.t = 0; m.stop(to(f, w.spot[0], w.spot[1])); m.idle = 'idle_look' } }
      else if (w.t > 2.6) this.goBack(w)
      if (w.k >= 1) { this.cry(w); m.end(); m.idle = 'idle_stand'; f.rouse() } } }
  private goBack(w: Watcher) { const m = w.f.man, g = w.habit.round ? w.habit.round[w.i] : w.home; w.mood = 'back'; w.t = 0; w.k = Math.min(w.k, .35); m.idle = 'idle_stand'; m.end(); m.go([g], { near: .3, turn: w.turn }) }
}
