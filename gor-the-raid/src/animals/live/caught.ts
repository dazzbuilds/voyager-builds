import type { LivingApi } from '../../living/api'
import type { Gesture } from '../../living/body'
import type { World } from '../../core/types'
import { lieDown } from './bed'
import { holds, water } from './site'
import { Bond } from './bond'
import type { Mover, Wish } from './body'
/* The minds of M1 and the bodies of Astra: who thinks for whom, and who holds whom. No three, no page. */
/** what the bodies can show, the minds want nothing else. Not in it: the low call of the hunter with shut mouth (Astra's `call` opens the jaw to 38 degrees and there is no sound of it) */ const ALL: Gesture[] = ['stand', 'walk', 'hurry', 'look', 'alert', 'face', 'smell air', 'smell ground', 'eat', 'pant', 'drink', 'lie', 'back']
export const CAN = (kind: string): Gesture[] => [...ALL, ...(kind === 'thescelo' ? [] : kind === 'trex' ? ['creep', 'rush', 'bite', 'roar'] : ['rub', 'shake', 'stretch', ...(kind.startsWith('trike') ? ['threaten'] : [])]) as Gesture[]]
/** metres from hip to hip: from here on hunter and prey live on one clock. The teeth open at 6.35 m */ const NEAR = 12
export class Bodies {
  private all = new Map<string, { kind: string; mover: Mover }>(); /** every grip of this morning, the last one last */ grips: { hunter: string; prey: string; bond: Bond }[] = []
  private fresh: string[] = []
  constructor(private minds: LivingApi, private world: World, /** where one may come from; the eye on that side opens first */ private from?: { x: number; z: number }) {}
  add(id: string, kind: string, mover: Mover) { const ask = this.minds.think(id, CAN(kind)), order = this.minds.get(id); this.all.set(id, { kind, mover }); this.fresh.push(id); let spot: number[] | null | undefined; mover.think = s => { const S = mover.solver; S.guide ??= this.minds.over(id, mover.body, (S as { k?: number }).k); const w = ask({ x: s.x, z: s.z, turn: s.turn, speed: s.speed, next: mover.ahead(), wood: S.guide?.mode, pair: mover.bond && !mover.bond.apart ? mover.bond.state : undefined }); const v: Wish = order ? { ...w, tense: order.tense } : w; if (kind === 'trex' || kind === 'thescelo' || v.action !== 'drink') spot = undefined; else { /* it turned or shifted its feet before the first sip: another point */ if (spot && s.sip < .01 && !holds(mover, kind, spot)) spot = undefined; if (spot ??= (s.speed < .02 ? water(this.world, mover, kind) : undefined)) v.water = spot } return v } }
  /** once a picture, before the bodies move */
  update() { /* who lies down in the first second of its life here lay there before */ this.fresh = this.fresh.filter(id => this.all.get(id)!.mover.now.time < 1); for (const id of [...this.fresh]) if (this.minds.get(id)?.do === 'lie') { const m = this.all.get(id)!.mover, b = lieDown(this.world, m.now.x, m.now.z, m.now.turn); const o = this.from; m.start(m.ground, { ...b, phase: 3, side: o && (o.x - b.x) * Math.cos(b.turn) - (o.z - b.z) * Math.sin(b.turn) < 0 ? -1 : 1 }); m.asleep(); this.fresh.splice(this.fresh.indexOf(id), 1) }
    for (const [id, { kind, mover: a }] of this.all) { if (kind !== 'trex' || a.bond) continue
    const back = this.grips.find(g => g.hunter === id && g.bond.apart); if (back && a.wish.action === 'eat' && Math.hypot(back.bond.prey.now.x - a.now.x, back.bond.prey.now.z - a.now.z) < 7.2) { back.bond.again(); continue }
    const h = this.minds.hunt(id), p = h && this.all.get(h.prey); if (!h || !p || p.kind !== 'edmonto' || p.mover.bond || p.mover.still || Math.hypot(p.mover.now.x - a.now.x, p.mover.now.z - a.now.z) > NEAR) continue
    this.grips.push({ hunter: id, prey: h.prey, bond: new Bond(a, p.mover, h.side, (q, side) => this.minds.room(q.x, q.z, q.turn, side, [id, h.prey]), h.strength) }) } }
}
