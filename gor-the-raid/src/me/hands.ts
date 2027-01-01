import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { Card } from '../animals/pics'
import { kind, Orc, type Kind } from '../orcs/body'
/* The hands he sees all the time: a pack of their own (raid/hands) with five real fingers, fine pictures and fore arms, laid over the bones of his body. The body itself loses its arms below the elbow.
   Each hand goes from one pose to the next; no two fingers arrive at the same time. */
export type Grasp = 'relaxed' | 'fist' | 'grip' | 'claw' | 'open' | 'horn'
const A = new THREE.Quaternion, B = new THREE.Quaternion
export async function ownHands(ctx: Ctx): Promise<OwnHands | null> { if (!ctx.load.has('orcs/hands/body.glb') || ctx.query.get('own') === 'old') return null; return new OwnHands(ctx, await kind(ctx, new Card(ctx.renderer), 'hands')) }
export class OwnHands {
  readonly orc: Orc; private now: Float32Array; private side: number[]; private lag: number[]
  constructor(ctx: Ctx, readonly kind: Kind) {
    this.orc = new Orc(ctx, kind, Object.keys(kind.clips)[0], 'me'); this.orc.tint.value.multiplyScalar(1.45); /* against the low sun his hands were two black holes in the picture: the snow all round throws light up at them */ this.now = this.turns('relaxed').slice(); this.side = kind.bones.map(n => n.startsWith('Left') ? 0 : 1); const late: Record<string, number> = { Thumb: .85, Index: 1.15, Middle: 1.05, Ring: .95, Pinky: .88 }
    this.lag = kind.bones.map(n => { const m = /(Thumb|Index|Middle|Ring|Pinky)/.exec(n); return m ? late[m[1]] : 1 }) }
  private turns(g: Grasp): Float32Array { const c = this.kind.clips; return (c[g] ?? c.relaxed ?? c.rest ?? Object.values(c)[0]).rot }
  /** after the body has been set. how quickly = shares a second */
  follow(body: Orc, dt: number, left: Grasp, right: Grasp, quick = 16) { const to = [this.turns(left), this.turns(right)], N = this.now; for (let k = 0; k < this.side.length; k++) { const q = to[this.side[k]], e = dt > 0 ? 1 - Math.exp(-dt * quick * this.lag[k]) : 1; A.fromArray(N, k * 4).slerp(B.fromArray(q, k * 4), e).toArray(N, k * 4) } const o = this.orc; o.snow.value.copy(body.snow.value); o.fury.value.copy(body.fury.value); o.follow(body, N) }
  set shown(on: boolean) { for (const m of this.orc.meshes) m.visible = on && !/cast$|mirror$/.test(m.name) /* there the body has its own arms */ }
}
