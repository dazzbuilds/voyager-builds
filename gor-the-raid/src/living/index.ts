import { lot } from './lot'
import type { CreateSystem } from '../core/types'
import { roof, WAKE } from '../begin/place'
import { way } from '../core/site'
import type { LivingApi, Order, Wish } from './api'
import type { Animal } from './animal'
import { INSTEAD, type Gesture, type Me } from './body'
import { clamp } from './body'
import { holds } from './grip'
import { Land } from './land'
import { Living } from './mind'
import { morning } from './morning'
import { FALLS } from './numbers'
import { because, why } from './why'
import { chargeYou, hud } from './wild'
import { Wood } from './wood'
import { Guided } from './timber'
/* Owner M1. ?living  the minds are awake; ?morning=<0..1> this morning again. Draws nothing: bodies are W10's, L3's, L4's, L5's. */
export const create: CreateSystem = async ctx => {
  const Q = ctx.query; if (!Q.has('living')) return; const begins = ctx.world.height(WAKE.x, WAKE.z) < WAKE.floor + .4 /* E1's hollow is dug here */, land = new Land(ctx.world, begins), seed = Q.has('morning') ? Number(Q.get('morning')) : Math.random(), fixed = begins ? await lot(land) : null, begin = (n: number) => new Living(land, morning(land, n, begins ? fixed?.begin ?? [WAKE.x, WAKE.z] : way(0), fixed?.land, { dead: Q.has('dead') }), 80), hands = new Map<string, { can?: Gesture[]; ask: (me: Me) => Wish }>(), V = ctx.visitor, g = { x: V.position.x, z: V.position.z, vx: 0, vz: 0, noise: 0, up: 0, tall: 1.75 }, abilities = new Map<string, Gesture[]>()
  const show = (a: Animal): Gesture => { const c = abilities.get(a.id); if (!c || c.includes(a.ask.do)) return a.ask.do; return INSTEAD[a.ask.do].find(q => c.includes(q)) ?? 'stand' }
  let m = begin(seed), now = seed; const orders = m.all.map(a => ({ id: a.id, kind: a.kind, size: a.size }) as Order), fill = () => { m.all.forEach((a, i) => { const o = orders[i], k = land.cell(a.x, a.z); o.x = a.x; o.z = a.z; o.y = (k < 0 ? 0 : a.body.up ? land.high[k] : ctx.world.height(a.x, a.z)) + a.body.up; o.turn = a.turn; o.speed = a.v; o.turning = a.body.turning; o.do = a.ask.do; o.show = show(a); o.look = a.ask.look; o.haste = a.ask.haste; o.tense = a.ask.tense; o.eyes = a.ask.eyes; o.stir = a.ask.stir; o.step = a.step; o.hidden = a.out || a.hidden; o.dead = a.dead }) }; fill()
  let wood: Wood | null = null; /* lying wood counts in its true height, the feet are lifted over it (timber.ts), who gets nowhere goes back instead of climbing through; ?timber=off: as before */ if (Q.get('timber') !== 'off') void ctx.ready('touch').then(s => { const S = (s?.api as { shapes: ConstructorParameters<typeof Wood>[1] } | undefined)?.shapes; if (!S) return; m.timber(wood = new Wood(ctx.world, S)); m.climb = false; m.back = true })
  let kept = false; try { kept = m.roared = sessionStorage.getItem('dino.roared') === '1' } catch {} /* one great roar in a walk, also after a reload */
  const speak = () => { m.onNews = n => ctx.events.emit('life', { what: n.what, who: n.who, kind: m.get(n.who)!.kind, x: n.x, z: n.z, note: n.note }) }; speak()
  /** another first second in the same land. Same id = same body: whoever draws it sets it to its new place. */ const again = (n = Math.random()) => { const old = new Map(orders.map(o => [o.id, o])), roared = m.roared; now = n; m = begin(n); m.roared = roared; speak(); if (wood) { m.timber(wood); m.climb = false; m.back = true }
    const list = m.all.map(a => Object.assign(old.get(a.id)?.kind === a.kind ? old.get(a.id)! : {} as Order, { id: a.id, kind: a.kind, size: a.size })), gone = orders.filter(o => !list.includes(o)), came = list.filter(o => !orders.includes(o)); orders.splice(0, orders.length, ...list)
    for (const [id, h] of hands) if (m.get(id) && !gone.some(o => o.id === id)) h.ask = m.hand(id, h.can); else hands.delete(id); g.x = V.position.x; g.z = V.position.z; g.vx = g.vz = 0; fill(); for (const o of gone) o.hidden = true; ctx.events.emit('again', { seed: n, came: came.map(o => o.id), gone: gone.map(o => o.id) }); return { came, gone } }
  const api: LivingApi = { orders, over: (id, body, k = 1) => { const a = m.get(id); return wood && a && a.over < 1e9 ? new Guided(body as never, wood, k) : null }, get: id => orders.find(o => o.id === id), think: (id, can) => { const h = { can, ask: m.hand(id, can) }; let last: Wish | null = null; hands.set(id, h); return me => hands.get(id) === h ? (last = h.ask(me)) : { ...last!, action: 'look', speed: 0 } as Wish }, can: (id, list) => { abilities.set(id, list) }, why: id => { const a = m.get(id); return a ? why(a) : '' }, because: id => { const a = m.get(id); return a ? because(m, a) : null }, hunt: id => { const a = m.get(id), g = a?.grip; return a && g && a.act.name === 'rush' && a.act.who && FALLS.includes(m.get(a.act.who)?.kind as never) /* nobody is bound to him who cannot fall */ ? { prey: a.act.who, side: g.side < 0 ? -1 : 1, strength: g.strength } : null }, room: (x, z, turn, side, but, left = 1) => holds(land, m.large.filter(q => !but.includes(q.id) && !q.out && !q.dead), x, z, turn, side, 1, left), get wind() { return m.air }, get seed() { return now }, get caught() { return m.caught }, again, hud: () => hud(m), noise: (x, z, reach, who) => m.sound(x, z, reach, who, 'visitor') }
  ;/* T-burst, test handle only: the proof films set where a morning begins */ (globalThis as { burstTest?: unknown }).burstTest = () => ({ m, chargeYou })
  return { api, update(dt) { if (dt <= 0) return; dt = Math.min(dt, .1); const { x, z } = V.position, far = Math.hypot(x - g.x, z - g.z) > 3; g.vx = far ? 0 : (x - g.x) / dt; g.vz = far ? 0 : (z - g.z) / dt; g.x = x; g.z = z; g.noise = V.noise; (g as { hurt?: number }).hurt = (V as { hurt?: number }).hurt ?? 0; g.tall = clamp(V.eye + .13, .3, 1.8) /* E2's body lies, crawls, stands */; g.up = Math.max(0, V.position.y - Math.max(ctx.world.height(x, z), begins ? roof(x, z) - (V.position.y < roof(x, z) - .8 ? 9 : 0) : -99)); m.nodes = Math.min(240, Math.ceil(dt * 4800)) /* squares for ways, the same number a second at any speed of the picture */; m.step(dt, g); if (m.roared && !kept) { kept = true; try { sessionStorage.setItem('dino.roared', '1') } catch {} } fill() } }
}
