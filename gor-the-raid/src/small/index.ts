import type { CreateSystem } from '../core/types'
import { crawl } from './crawl'
import { midges, MOST } from './midges'
import { midgeSites, stamp, sunAtPoints } from './sites'
import { KNOWN } from './known'
import { odonata } from './odonata'
import { web } from './web'
import { surfaces } from './surf'
/* Owner W14: insects and spiders. Facts, labels and sources: docs/facts_insects.md.
   midges.ts columns of midges in the sun. crawl.ts flies, ants, beetle, spider. odonata.ts damselflies and dragonfly. web.ts orb webs with dew. sites.ts where the sun reaches (asked once from the shadow map). surf.ts real points of the drawn plants. */
export const create: CreateSystem = ctx => {
  let frame = 0, hush = 0, quiet = 0, dash = 0, keep = 1, gnats: ReturnType<typeof midges> | null = null, bugs: ReturnType<typeof crawl> | null = null, flyers: ReturnType<typeof odonata> | null = null, webs: ReturnType<typeof web> | null = null, sites: ReturnType<typeof midgeSites> | null = null
  ctx.events.on('roar' as any, () => { hush = 1 }); ctx.events.on('silence', e => { quiet = e.amount }); ctx.events.on('dash', e => { dash = e.state === 'over' ? 0 : e.state === 'after' ? .7 : 1 })
  const start = async () => { const S = await surfaces(ctx), known = ctx.query.get('small') !== 'ask' && KNOWN.stamp === stamp(ctx.world) ? KNOWN : null; if (!known) console.info('small: the places are asked for on the way (known.ts belongs to another land: scripts/small/known.mjs)'); sites = midgeSites(ctx, MOST, S.hidden, known); gnats = midges(ctx, sites.list); bugs = crawl(ctx, S); flyers = odonata(ctx, S, known); const b = bugs; webs = web(ctx, S, (at, fwd, up) => b.still(at, fwd, up, 3)) }

  const api = { /** tests: what is where and in how much sun */ async state() { const list = sites?.list.filter(Boolean) ?? [], eye = ctx.shared.uEye.value, pts = list.flatMap(s => [s!.x, s!.y, s!.z, s!.x, s!.y + .25, s!.z, s!.x, s!.y - .25, s!.z]); const sun = list.length ? await sunAtPoints(ctx, Float32Array.from(pts)) : []
      return { hush: +hush.toFixed(2), keep, speed: +ctx.visitor.speed.toFixed(2), midges: list.map((s, i) => `${i}:${Math.hypot(s!.x - eye.x, s!.z - eye.z).toFixed(1)}m sun ${((sun[i * 3] + sun[i * 3 + 1] + sun[i * 3 + 2]) / 3).toFixed(2)}`).join(', '), flyers: flyers?.flies.map(f => `${f.kind}${f.state} ${Math.hypot(f.at.x - eye.x, f.at.z - eye.z).toFixed(1)}`).join(', '), perches: flyers?.perch.length, web: webs && { ...webs.why, all: webs.C0.length, left: webs.C0.filter(c => !c.used).length }, flies: bugs?.spots.map(s => `${s.kind}:${s.bugs.filter(b => !b.hidden).length}@${Math.hypot(s.x - eye.x, s.z - eye.z).toFixed(0)}`).join(' '), webs: webs?.made } },
    get sites() { return sites?.list.filter(Boolean) ?? [] }, /** for scripts/small/known.mjs */ known() { const c = (v: number) => +v.toFixed(4); return { stamp: stamp(ctx.world), midges: Object.fromEntries([...sites?.found ?? []].map(([k, l]) => [k, l.map(s => [s.x, s.y, s.z, s.r, s.h, s.n, s.metre].map(c))])), perches: Object.fromEntries([...flyers?.found ?? []].map(([k, l]) => [k, l.map(p => p.map(c))])) } }, get bugs() { return bugs }, get flyers() { return flyers }, get webs() { return webs }, get look() { return gnats!.look }, ready: false as boolean }; (window as any).small = api
  // tests wait for the pictures: the places are asked from the card, so two pictures are drawn first
  return {
    api,
    update(dt, time) { if (++frame === 3) void start().then(() => { api.ready = true }).catch(e => console.error('small life', e))
      // insects fall silent and stay away when the hunter comes (GUESS), and come back slowly
      const want = Math.max(quiet, dash); hush += (want - hush) * Math.min(1, dt * (want > hush ? .7 : .12))
      sites?.update(); gnats?.update(dt, time, hush, keep); bugs?.update(dt, time, hush, keep); flyers?.update(dt, time, hush, keep); webs?.update() },
    quality(q) { keep = q.effects > 1 && q.level === 'high' ? 1 : q.level === 'middle' ? .65 : .4 },
  }
}
