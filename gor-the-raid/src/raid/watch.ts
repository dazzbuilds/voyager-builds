import type * as THREE from 'three'
import type { Ctx } from '../core/types'
import type { Fighter } from '../fight'
/* Raiders who do not know that he is there. Each has a small eye over his head: it opens with what he sees and hears. Half open he turns round to look; open, he cries out and all near him come. */
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export interface Watcher { f: Fighter; k: number; turn: number; does: string; pace: number; turned: number }
export class Watch {
  readonly list: Watcher[] = []; /** somebody has cried out */ loud = false; /** killed without a sound */ quiet = 0
  constructor(readonly ctx: Ctx, readonly me: { crouch: number }, readonly on: { huh(f: Fighter): void; cry(f: Fighter): void }) {}
  add(f: Fighter | null, does: string, pace = 1) { if (!f) return; f.calm(); f.man.hold = 'none'; this.list.push({ f, k: 0, turn: f.orc.turn, does, pace, turned: 0 }); f.man.act(does, 999, undefined, pace) }
  end() { this.list.length = 0; this.loud = false; this.quiet = 0 }
  get left() { return this.list.filter(w => w.f.alive).length }
  /** what the overlay shows */ eyes(): { at: THREE.Vector3; k: number }[] { return this.list.filter(w => w.f.alive && w.f.state === 'calm').map(w => ({ at: w.f.orc.bone('Head').at, k: w.k })) }
  update(dt: number) {
    if (!this.list.length || dt <= 0) return; const v = this.ctx.visitor, P = v.position, low = this.me.crouch > .5
    for (const w of this.list) { const f = w.f; if (!f.alive || f.state !== 'calm') continue; const dx = P.x - f.x, dz = P.z - f.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(-dx, -dz) - f.orc.turn)); let up = 0
      const far = low ? 8 : 15, wide = 1.05; if (d < far && off < wide) up += (low ? .9 : 2.2) * (1 - d / far) + .15            // sees him
      const steps = Math.max(0, v.speed - (low ? 1.9 : 1.1)), ear = steps * 3.1; if (d < ear) up += 1.5 * (1 - d / ear) + .1          // hears him in the snow
      for (const o of this.list) if (!o.f.alive && o !== w) { const ex = o.f.x - f.x, ez = o.f.z - f.z, e = Math.hypot(ex, ez); if (e < 9 && Math.abs(wrap(Math.atan2(-ex, -ez) - f.orc.turn)) < .8) up += .55 }          // a dead man in front of him
      w.k = cl(w.k + (up > 0 ? up : -.16) * dt); if (this.loud) w.k = 1
      if (w.k > .5 && !w.turned) { w.turned = 4; f.man.end(); f.man.stop(Math.atan2(-dx, -dz)); this.on.huh(f) } else if (w.turned > 0 && (w.turned -= w.k > .45 ? 0 : dt) <= 0) { w.turned = 0; f.man.stop(w.turn); f.man.act(w.does, 999, undefined, w.pace) }
      if (w.k >= 1) { const first = !this.loud; this.loud = true; if (first) this.on.cry(f); f.man.end(); f.rouse() } } }
}
