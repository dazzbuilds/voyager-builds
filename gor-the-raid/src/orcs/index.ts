import * as THREE from 'three'
import type { CreateSystem, Pass } from '../core/types'
import { WINTER } from '../winter/land'
import { Card } from '../animals/pics'
import { kind, Orc, type Kind } from './body'
import { breath } from './breath'
import { Man, type Others, type XZ } from './mind'
import type { PropsApi } from '../props'
import type { MarksApi } from '../marks'
import type { FortApi } from '../fort'
import type { SnowApi } from '../snow'
/* The people of the fort. api.list: the orcs; api.kinds: bodies that exist */
export interface OrcsApi { men: Man[]; /** somebody with a name who can walk and work */ man(kind: string, name: string, at: XZ, turn: number, o?: { spear?: boolean; size?: number; tint?: [number, number, number, number]; /** ash skin, pale hair, clay paint (0..1) */ kin?: [number, number, number]; idle?: string }): Man; breath: { puff(p: THREE.Vector3, d: THREE.Vector3, force: number): void }; list: Orc[]; kinds: Record<string, Kind>; add(kind: string, x: number, z: number, turn: number, clip?: string): Orc }
export const create: CreateSystem = async ctx => {
  if (!WINTER) return
  const names = ['fang', 'skull', 'maul', ...(ctx.query.get('story') === 'day' ? [] : ['raider_a', 'raider_b', 'warlord', 'huntress', 'smith', 'troll', 'warg'])].filter(n => ctx.load.has(`orcs/${n}/body.glb`)); if (!names.length) return
  const card = new Card(ctx.renderer), kinds: Record<string, Kind> = {}; await Promise.all(names.map(async n => { kinds[n] = await kind(ctx, card, n) }))
  const list: Orc[] = [], ball = new THREE.Sphere(new THREE.Vector3, 1.5)
  const api = { list, kinds, add(k: string, x: number, z: number, turn: number, clip?: string) { const o = new Orc(ctx, kinds[k], clip); o.put(x, z, turn); list.push(o); return o } } as unknown as OrcsApi
  const air = breath(ctx), men: Man[] = [], all: Others = { list: men }; let props: PropsApi | undefined
  Object.assign(api, { men, breath: air, man(k: string, name: string, at: XZ, turn: number, o: any = {}) { const b = new Orc(ctx, kinds[k] ?? kinds[names[0]], o.idle ?? 'idle_stand'); b.size = o.size ?? 1; if (o.tint) b.tint.value.set(...o.tint as [number, number, number, number]); if (o.kin) b.kin.value.set(...o.kin as [number, number, number], 0); list.push(b); const q = new Man(ctx, b, name, all); if (o.idle) q.idle = o.idle; q.put(at[0], at[1], turn); if (o.spear) void ctx.ready('props').then(s => { props = s?.api as PropsApi; if (props) q.spear = props.make('spear') }); return q } })
  void ctx.ready('marks').then(s => { const m = s?.api as MarksApi | undefined; if (m) all.puff = m.puff; void ctx.ready('ground').then(g => { const p = (g?.api as { print?: Others['print'] } | undefined)?.print; all.print = (x, z, t, l, d, k, side) => { if (d < .04) m?.mark('boot', x, z, t, l, .8); else p?.(x, z, t, l, d, k, side) } }) }); void ctx.ready('snow').then(s => { all.snow = s?.api as SnowApi }); void ctx.ready('fort').then(s => { all.fort = s?.api as FortApi })
  return { api,
    update(dt) { for (const m of men) if (!m.orc.off) m.update(dt); for (const o of list) if (!o.off && !men.some(m => m.orc === o)) o.update(dt); air.update(dt, list.filter(o => !o.off)) },
    prepare(p: Pass) { for (const o of list) { if (o.off) { o.show(2, false); continue } const big = Math.max(1, o.kind.thick); ball.center.copy(o.at); ball.center.y += big; ball.radius = 1.6 * big; const d = p.eye.distanceTo(ball.center) / ctx.quality.detail / big; o.show(d < 9 ? p.kind === 'main' ? 0 : 1 : d < 30 ? 1 : 2, d < 260 && p.frustum.intersectsSphere(ball)) } } }
}
