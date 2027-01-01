import type { Live } from '../animals/live'
import { Quarters } from '../animals/live/contact/quarters.mjs'
import MARKS from '../animals/live/contact/quarters.json'
/* An Edmontosaurus falls: Astra's fall out of the catch (contact/quarters.mjs, collapse), without a hunter who pulls. Legs fold, hip comes down on one side, neck and tail follow, 2.1 seconds; then it lies, breathes a few times and is still */
interface Sample { bones: Float32Array | number[]; shape: number[]; x: number; z: number; turn: number }
export class Fall {
  age = 0; done = false; private q: { age: number; side: number; prey: unknown; rim: unknown; hunter: { braced: boolean }; rest: Sample | null; roll: number; enter(s: string): void }; private from: Sample
  /** side +1: down on its left */ constructor(private a: Live, side: 1 | -1) { const M = a.mover; M.bound(); const now = (M.body as unknown as { sample(): Sample }).sample(); this.from = { ...now, bones: Array.from(now.bones), shape: now.shape.slice() }; this.q = Object.assign(Object.create(Quarters.prototype), { age: 0, side, prey: M.body, rim: { ...(side > 0 ? MARKS.right : MARKS.left), sole: MARKS.sole }, hunter: { braced: true }, rest: null, roll: 0, enter() { } }) }
  update(dt: number) { this.age += dt; const t = Math.min(this.age, 2.1); if (this.done) return; this.q.age = t; const p = { ...this.from, bones: Float64Array.from(this.from.bones) as unknown as number[], shape: this.from.shape.slice() }; (this.q as unknown as { collapse(p: Sample): void }).collapse(p)
    // eyes close late, the mouth opens a little
    p.shape[2] = Math.min(1, Math.max(0, (this.age - 2.6) / 1.6)) * .8; this.a.pose_(p.bones, p.shape, p.x, p.z, p.turn); if (this.age > 5) { this.done = true; this.a.mover.still = true } }
}
