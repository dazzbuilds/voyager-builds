import type * as THREE from 'three'
import type { Ctx } from '../core/types'
/* How strongly and when a blow far away reaches the visitor: through the ground and through the air. Nothing is drawn here; sound/ (W13), water/ (rings in puddles) and walk/ (W12) listen to `tremor`.
   Ground: speed of the ground = 92 (sqrt(W) / d)^1.7 mm/s, W = energy in tonne-metres, d in m: upper line of Mayne's collection for falling weights (dynamic compaction, 1984; from memory, RELATIVE). A person standing feels it from about .3 mm/s.
   It runs along the surface at about 120 m/s in soft wet silt (GUESS, 100 to 200 published), so it comes AFTER the sound: 348 m/s at 28 degrees. */
const GROUND = 120, AIR = 348
/** mm/s at d metres from a blow of E joule */ export const shaking = (E: number, d: number) => 92 * Math.pow(Math.sqrt(E / 9810) / Math.max(1.5, d), 1.7)
export function createTremor(ctx: Ctx) {
  const queue: { t: number; mm_s: number; energy: number; what: string; position: THREE.Vector3; who: string }[] = [], far = (p: THREE.Vector3) => Math.hypot(p.x - ctx.visitor.position.x, p.z - ctx.visitor.position.z), add = (what: string, who: string, position: THREE.Vector3, energy: number) => { const d = far(position), mm_s = shaking(energy, d); if (mm_s > .03) queue.push({ t: ctx.time + d / GROUND, mm_s, energy, what, who, position }) }
  ctx.events.on('timber', e => { if (e.kind === 'thud') add('trunk', 'tree ' + e.place, e.position, e.energy) })
  // a step: the weight comes down with the speed of the body going up and down, about .35 m/s walking, .8 running (from the way of the hip, RELATIVE): half the mass on this foot
  ctx.events.on('step', e => { if (e.who !== 'visitor' && e.weight > 400) add('step', e.who, e.position, .25 * e.weight * ((e as any).run ? .8 : .45) ** 2) })
  return { update() { for (let i = queue.length - 1; i >= 0; i--) if (queue[i].t <= ctx.time) { const { t: _, ...e } = queue[i]; queue.splice(i, 1); ctx.events.emit('tremor', e) } } }
}
/** seconds until the sound of something at this distance arrives */ export const later = (d: number) => d / AIR
