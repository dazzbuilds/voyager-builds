import * as THREE from 'three'
import type { Ctx } from '../core/types'
import type { FortApi } from '../fort'
import type { MarksApi } from '../marks'
import type { Prop } from '../props'
import { LAKE, WINTER } from '../winter/land'
/* Spears in the air, whoever threw them: they fall, turn into the wind of their flight, and stick: in the ice, in the snow, in a trunk, in an animal. Animals (src/hunt) register a target */
declare module '../core/types' { interface EventMap { /** a spear came to rest: 'ice', 'snow', 'wood' or what the target calls itself */ stuck: { in: string; at: THREE.Vector3; by: string; speed: number; prop: Prop }; thrown: { by: string; at: THREE.Vector3 } } }
/** from a to b: does it hit? */ export type Target = (a: THREE.Vector3, b: THREE.Vector3, prop: Prop, by: string) => { at: THREE.Vector3; name: string; hold(p: Prop, dir: THREE.Vector3): void } | null
interface Air { prop: Prop; v: THREE.Vector3; by: string; t: number; tip: THREE.Vector3; off: Target | null }
export const TIP = 1.42, G = 9.8
const V = () => new THREE.Vector3, a = V(), b = V(), d = V()
export class Flight {
  air: Air[] = []; /** spears that lie or stick somewhere and can be taken again */ rest: { prop: Prop; at: THREE.Vector3; by: string; ring: number; dir: THREE.Vector3; t: number }[] = []; targets: Target[] = []; fort?: FortApi; marks?: MarksApi
  constructor(private ctx: Ctx) { void ctx.ready('fort').then(s => { this.fort = s?.api as FortApi }); void ctx.ready('marks').then(s => { this.marks = s?.api as MarksApi }) }
  launch(prop: Prop, from: THREE.Vector3, v: THREE.Vector3, by: string, off: Target | null = null) { prop.at.copy(from); prop.aim(d.copy(v).normalize()); this.air.push({ prop, v: v.clone(), by, t: 0, tip: prop.point(0, 0, -TIP), off }); this.ctx.events.emit('thrown', { by, at: from.clone() }) }
  /** one falls out of where it stuck */ fall(prop: Prop, way: THREE.Vector3, off: Target) { this.air.push({ prop, v: way.clone().multiplyScalar(.9).add(d.set(0, -.8, 0)), by: 'fell', t: 0, tip: prop.point(0, 0, -TIP), off }) }
  /** speed and direction that bring a spear from `from` to `to` */ static solve(from: THREE.Vector3, to: THREE.Vector3, speed: number, out = V()) { const x = Math.hypot(to.x - from.x, to.z - from.z), y = to.y - from.y, s2 = speed * speed, q = s2 * s2 - G * (G * x * x + 2 * y * s2), an = q > 0 ? Math.atan2(s2 - Math.sqrt(q), G * x) : Math.PI / 4; return out.set((to.x - from.x) / (x || 1) * Math.cos(an), Math.sin(an), (to.z - from.z) / (x || 1) * Math.cos(an)).multiplyScalar(speed) }
  private wood(p: THREE.Vector3, q: THREE.Vector3) { const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, all = [...this.ctx.world.solid(mx, mz, 1.6), ...(this.fort?.solids() ?? []).filter(s => Math.hypot(s[0] - mx, s[1] - mz) < 2)]; for (const [x, z, r, h] of all) { if (h < .5) continue; const dx = q.x - p.x, dz = q.z - p.z, l = dx * dx + dz * dz || 1e-6, t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / l)); if (Math.hypot(p.x + dx * t - x, p.z + dz * t - z) < r && p.y + (q.y - p.y) * t < this.ctx.world.height(x, z) + h) return Math.max(0, t - Math.sqrt(Math.max(0, r * r)) / Math.sqrt(l) * .8) } return -1 }
  update(dt: number) { for (const r of this.rest) { r.t += dt; if (r.ring > 0) { r.ring = Math.max(0, r.ring - dt * 1.9); const w = Math.sin(r.t * 46) * .035 * r.ring * r.ring; d.copy(r.dir); d.x += w; d.y += w * .6; r.prop.aim(d.normalize()) } }
    for (let i = this.air.length - 1; i >= 0; i--) { const s = this.air[i]; s.t += dt; s.v.y -= G * dt; s.v.multiplyScalar(1 - .02 * dt); a.copy(s.tip); s.prop.at.addScaledVector(s.v, dt); s.prop.aim(d.copy(s.v).normalize()); s.prop.point(0, 0, -TIP, b)
      let end: string | null = null; for (const t of this.targets) { if (t === s.off) continue; const h = t(a, b, s.prop, s.by); if (h) { s.prop.at.add(d.copy(h.at).sub(b)); h.hold(s.prop, s.v.clone().normalize()); this.ctx.events.emit('stuck', { in: h.name, at: h.at, by: s.by, speed: s.v.length(), prop: s.prop }); end = h.name; break } }
      if (end) { this.air.splice(i, 1); continue }
      const w = this.wood(a, b), W = this.ctx.world, g = W.height(b.x, b.z), k = w >= 0 ? w : b.y < g ? Math.max(0, Math.min(1, (a.y - g) / (a.y - b.y || 1))) : -1
      if (k >= 0) { const hit = V().copy(a).lerp(b, k), dir = s.v.clone().normalize(), ice = WINTER && hit.x > LAKE.x0 && hit.x < LAKE.x1 && hit.z > LAKE.z0 && g < LAKE.ice + .16, name = w >= 0 ? 'wood' : ice ? 'ice' : 'snow', deep = name === 'snow' ? .28 : .09, flat = w < 0 && dir.y > -.17; if (flat) dir.setY(-.02).normalize()
        s.prop.at.copy(hit).addScaledVector(dir, deep - TIP); if (flat) s.prop.at.y = W.height(s.prop.at.x, s.prop.at.z) + .03; s.prop.aim(dir); this.rest.push({ prop: s.prop, at: hit, by: s.by, ring: flat ? 0 : 1, dir, t: 0 }); this.ctx.events.emit('stuck', { in: name, at: hit, by: s.by, speed: s.v.length(), prop: s.prop })
        if (this.marks) { d.set(-dir.x * 1.5, 1.6, -dir.z * 1.5); if (name === 'ice') { this.marks.fly('chip', hit, d, { n: 16, spread: 2.2 }); this.marks.fly('powder', hit, d, { n: 5, spread: .8 }) } else if (name === 'snow') this.marks.fly('powder', hit, d, { n: 10, spread: 1 }) }
        this.air.splice(i, 1) } else { s.tip.copy(b); if (s.t > 8) { this.air.splice(i, 1); s.prop.on = false } } } }
  /** nearest spear one can reach */ near(p: THREE.Vector3, r: number) { let best: (typeof this.rest)[0] | null = null, e = r; for (const q of this.rest) { const k = Math.hypot(q.at.x - p.x, q.at.z - p.z); if (k < e && Math.abs(q.at.y - p.y) < 2.4) { e = k; best = q } } return best }
  take(q: (typeof this.rest)[0]) { this.rest.splice(this.rest.indexOf(q), 1); q.prop.blood *= .7; return q.prop }
}
