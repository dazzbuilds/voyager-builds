import { bake } from './bake'
import { limbs as numberLimbs } from '../plants/limbs'
import { cutArrays, slats } from './cut'
/* T-fell: everything of a breaking tree that is only arithmetic (one young tree: 15 to 50 ms), beside the page, so that no picture waits for it. */
const plants = new Map<string, any>(), numbered = new Set<string>()
const number = (id: string, v: any) => { if (!numbered.has(id + v.name)) { numbered.add(id + v.name); numberLimbs(v) } }
function tree({ id, name, mine, o, low, br, halves, own }: any) {
  const p = plants.get(id), v = p.variants.find((q: any) => q.name === name), twigCap = o.twigCap; number(id, v)
  let t = bake(p, v, mine, twigCap)
  if (o.line && !br) { const q = t.ring(1.9) ?? t.ring(1.6), L = q ? Math.hypot(q.x, q.z) : 0, ux = o.line[0] - mine[0], uz = o.line[1] - mine[2], D = Math.hypot(ux, uz); if (q && L > .12 && D > .05) { mine[4] = Math.atan2(ux, uz) - Math.atan2(q.x, q.z) + Math.acos(Math.min(1, D / L)); t = bake(p, v, mine, twigCap) } }
  for (let n = 0; o.cm && n < 3; n++) { const l = [.9, 1.1, 1.35, 1.6, 1.9].map(y => t.ring(y)?.r ?? NaN).filter(r => r === r).sort((a, b) => a - b), f = l.length ? o.cm / (200 * l[l.length >> 1]) : 1; if (Math.abs(f - 1) < .04) break; mine[3] = Math.min(1.35, Math.max(.6, mine[3] * f)); t = bake(p, v, mine, twigCap) }
  const size = mine[3]; let shift: number[] | null = null; if (own) { const q = t.ring(1.9) ?? t.ring(1.5); if (q) { const w = t.world(q.x, 1.9, q.z), l = Math.min(1, .55 / (Math.hypot(w[0], w[2]) || 1)); shift = [w[0] * l, w[2] * l] } }
  const mm = t.unit, ring = (y: number) => { for (const e of [0, .06, -.06, .15, -.15, .3]) { const q = t.ring(y + e); if (q) return { cx: q.x, cz: q.z, r: q.r } } return { cx: 0, cz: 0, r: .06 } }
  const hb = halves ? br.z * size : o.weak ?? .9, at = ring(hb), foot = ring(1.35), thick = (() => { const l = [.9, 1.1, 1.35, 1.6, 1.9].map(y => t.ring(y)?.r ?? NaN).filter(r => r === r).sort((a, b) => a - b); return l.length ? l[l.length >> 1] : foot.r })() /* a branch at breast height must not count as trunk */, l = Math.hypot(...o.push as [number, number]), dx = o.push[0] / l, dz = o.push[1] / l, c = Math.cos(mine[4]), s = Math.sin(mine[4]), dir: [number, number] = [dx * c - dz * s, dx * s + dz * c], H = v.height * size / Math.abs(mine[11] || 1)
  // the trunk is not straight: how far its middle lies beside the straight line at every point of the chain (same heights as in timber.ts)
  const n0 = Math.max(3, Math.round(hb / .35)), hs = [-.4]; for (let i = 0; i <= n0; i++) hs.push(hb * i / n0); for (let i = 0; i <= 11; i++) hs.push(hb + (H - hb) * Math.pow(i / 11, 1.12)); const q0 = Math.hypot(mine[5], 1, mine[6]), ax = [mine[5] / q0, 1 / q0, mine[6] / q0], mids = new Float64Array(hs.length * 3); { let last = [0, 0, 0]; for (let i = 1; i < hs.length; i++) { const q = hs[i] < H * .8 ? t.ring(hs[i]) : null; if (q) { const w = t.world(q.x, hs[i], q.z); last = w.map((u, c) => u - ax[c] * hs[i]) } mids.set(last, i * 3) } }
  const feet = new Map(t.nr.map((n, i) => [n, t.limbs[i].h])), parts: any[] = []
  for (let q = 0; q < t.stages.length; q++) for (const [c2, kind] of (['solid', 'cut'] as const).entries()) { const g = t.stages[q][kind]; if (g) parts.push({ q, c2, when: halves ? 'whole' : undefined, unit: mm, g: cutArrays(g, mm, hb, at, dir, !!halves || o.how !== 'snap', feet) }) }
  // the finished halves with their true torn ends take over in the moment of the crack; the top's limbs are the whole tree's limbs
  if (halves) halves.forEach((hn: string, side: number) => { const h = p.variants.find((x: any) => x.name === hn); number(id, h); const b = bake(p, h, mine, twigCap), map = new Uint8Array(32); if (side) b.limbs.forEach((l, i) => { let best = -1, d = .3; t.limbs.forEach((w, j) => { const e = Math.hypot(w.at[0] - l.at[0], w.at[1] - l.at[1], w.at[2] - l.at[2]); if (e < d) { d = e; best = j } }); if (best >= 0) map[b.nr[i]] = t.nr[best] }); b.stages.forEach((st, q) => (['solid', 'cut'] as const).forEach((kind, c2) => { const g = st[kind]; if (!g) return; for (let i = 3; i < g.n * 4; i += 4) g.p[i] = (g.p[i] & 3) + 16 * map[g.p[i] >> 4]; parts.push({ q, c2, when: 'broken', unit: b.unit, g: cutArrays(g, b.unit, hb, at, dir, true, feet, side + 1) }) })) })
  const torn = o.how === 'snap' && !halves ? slats(hb, at.r, dir, at.cx, at.cz) : null
  return { mine, shift, unit: mm, limbs: t.limbs, nr: t.nr, hb, at, thick, foot, dir, H, mids, parts, torn }
}
const post = (self as any).postMessage.bind(self)
self.onmessage = (e: MessageEvent) => { const m = e.data; if (m.type === 'plant') { plants.set(m.id, m.plant); return }
  try { const out = tree(m), buffers = new Set<ArrayBuffer>(); for (const p of out.parts) for (const a of [p.g.pos, p.g.nor, p.g.uv, p.g.ext, p.g.idx]) buffers.add(a.buffer); if (out.torn) for (const a of Object.values(out.torn)) buffers.add((a as Float32Array).buffer as ArrayBuffer); post({ nr: m.nr, out }, [...buffers]) } catch (err) { post({ nr: m.nr, error: String((err as Error)?.stack ?? err) }) } }
