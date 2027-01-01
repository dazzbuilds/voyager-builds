import type { Ctx } from '../core/types'
import type { Body } from './shapes'
/* The visitor as a body: two legs that walk, trunk, head, one hand that comes forward where leaves are. Feet come from walk/ (api.feet) when it has them; otherwise they are worked out from the 'step' events. */
export const PARTS = ['shin.L', 'thigh.L', 'foot.L', 'shin.R', 'thigh.R', 'foot.R', 'trunk', 'head', 'arm'], SOFT = ['arm']
interface F { x: number; y: number; z: number; turn: number; /** where it lifted off */ ox: number; oz: number; lift: number }
export function createVisitorBody(ctx: Ctx, body: Body) {
  const v = ctx.visitor, W = ctx.world, f: F[] = [0, 1].map(() => ({ x: 0, y: 0, z: 0, turn: 0, ox: 0, oz: 0, lift: 0 })); let stand = 0, way = 0, hand = 0, begun = false, walk: any = null; void ctx.ready('walk').then(s => { walk = s?.api })
  const under = (i: number) => { const s = i ? 1 : -1; return [v.position.x + Math.cos(v.turn) * .1 * s, v.position.z - Math.sin(v.turn) * .1 * s] }
  ctx.events.on('step', e => { if (e.who !== 'visitor') return; const s = (e.position.x - v.position.x) * Math.cos(v.turn) - (e.position.z - v.position.z) * Math.sin(v.turn) > 0 ? 1 : 0; f[s].x = e.position.x; f[s].z = e.position.z; f[s].turn = e.turn; f[s].lift = 0; stand = s; const o = f[1 - s]; o.ox = o.x; o.oz = o.z; way = 0 })
  return { /** 0..1: how many leaves are in front; the hand comes up */ leaves: 0, update(dt: number) {
    const p = v.position, c = Math.cos(v.turn), n = Math.sin(v.turn), fx = -n, fz = -c; way += v.speed * dt
    const real = walk?.feet as { x: number; y: number; z: number; turn: number }[] | undefined
    if (real?.length === 2) real.forEach((q, i) => { f[i].x = q.x; f[i].y = q.y; f[i].z = q.z; f[i].turn = q.turn }); else {
      if (!begun || Math.hypot(f[0].x - p.x, f[0].z - p.z) > 1.4 || Math.hypot(f[1].x - p.x, f[1].z - p.z) > 1.4) { begun = true; for (let i = 0; i < 2; i++) { const [x, z] = under(i); f[i].x = f[i].ox = x; f[i].z = f[i].oz = z; f[i].turn = v.turn } }
      const s = f[1 - stand], t = Math.min(1, way / .72), [ux, uz] = under(1 - stand), k = v.speed > .1 ? t * t * (3 - 2 * t) : Math.min(1, dt * 4), ahead = v.speed > .1 ? .36 : 0
      if (v.speed > .1) { s.x = s.ox + (ux + fx * ahead - s.ox) * k; s.z = s.oz + (uz + fz * ahead - s.oz) * k; s.lift = .11 * Math.sin(Math.PI * t) } else { s.x += (ux - s.x) * k; s.z += (uz - s.z) * k; s.lift *= 1 - k }
      s.turn = v.turn; for (const q of f) q.y = W.height(q.x, q.z) + q.lift }
    const hip = p.y + .93; for (let i = 0; i < 2; i++) { const q = f[i], o = i * 3, s = i ? 1 : -1, hx = p.x + c * .1 * s, hz = p.z - n * .1 * s, ax = q.x, ay = q.y + .10, az = q.z, bend = .06 + .5 * Math.max(0, q.y - W.height(q.x, q.z)), kx = (hx + ax) / 2 + fx * bend, kz = (hz + az) / 2 + fz * bend, ky = (hip + ay) / 2 + .02, tx = -Math.sin(q.turn), tz = -Math.cos(q.turn)
      body.set(o, ax, ay, az, kx, ky, kz, .062); body.set(o + 1, kx, ky, kz, hx, hip, hz, .085); body.set(o + 2, q.x - tx * .07, q.y + .045, q.z - tz * .07, q.x + tx * .15, q.y + .04, q.z + tz * .15, .045) }
    body.set(6, p.x, hip + .08, p.z, p.x, p.y + 1.32, p.z, .19); body.set(7, p.x, p.y + v.eye - .06, p.z, p.x + fx * .1, p.y + v.eye, p.z + fz * .1, .17)
    hand += (Math.min(1, this.leaves) - hand) * Math.min(1, dt * 4); const sx = p.x + c * .2, sz = p.z - n * .2, reach = .12 + .38 * hand; body.set(8, sx + fx * .1, p.y + 1.12 + .1 * hand, sz + fz * .1, sx + fx * reach - c * .10 * hand, p.y + 1.0 + .34 * hand, sz + fz * reach + n * .10 * hand, .05); body.box() } }
}
