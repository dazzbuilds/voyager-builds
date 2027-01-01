import type { CreateSystem } from '../core/types'
import type { TouchApi } from '../touch/api'
import type { WaterApi } from '../water'
import type { SoundApi } from '../sound/api'
import type { WalkApi } from '../walk/api'
import { endOf } from '../sound/limit'
/* K-hook. The ground answers the weight of the hunter: every real step of his (event 'step': place, load, run) reaches the visitor by distance.
   Arrives: through the ground at 120 m/s (as touch/tremor.ts, GUESS for wet silt), through the air at 348 m/s.
   HOW STRONG is a GUESS and larger than nature: the formula of touch/tremor.ts says a walking 8 t foot is felt by a person only within a few metres. Here: the picture trembles .7 degrees at 6 m, .15 at 30 m (the user's wish), from 48 m on. */
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const create: CreateSystem = ctx => {
  let touch: TouchApi | undefined, water: WaterApi | undefined, sound: SoundApi | undefined, walk: WalkApi | undefined
  void ctx.ready('touch').then(s => { touch = s?.api as TouchApi }); void ctx.ready('water').then(s => { water = s?.api as WaterApi }); void ctx.ready('sound').then(s => { sound = s?.api as SoundApi }); void ctx.ready('walk').then(s => { walk = s?.api as WalkApi })
  const W = ctx.world, c = ctx.camera, v = ctx.visitor, queue: { t: number; a: number; side: number }[] = [], waves: { t: number; a: number; side: number }[] = [], shaking: { t: number; a: number; at: number[][] }[] = [], log: number[][] = []; (window as any).hookSteps = log
  let noise: AudioBuffer | null = null
  /** a low blow: a falling tone under a short rumble; through the air duller and later */
  const thud = (a: number, d: number) => { const ac = sound?.mixer?.ac as AudioContext | undefined; if (!ac || !(ac instanceof AudioContext) || sound?.muted) return
    if (!noise) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const q = noise.getChannelData(0); let y = 0; for (let i = 0; i < q.length; i++) { y += (Math.random() * 2 - 1 - y) * .03; q[i] = y * 4 } }
    const one = (wait: number, level: number, f0: number, f1: number, low: number, long: number) => { const t = ac.currentTime + wait, g = ac.createGain(); g.connect(endOf(ac)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .012); g.gain.exponentialRampToValueAtTime(.001, t + long)
      const o = ac.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + long * .7); o.connect(g); o.start(t); o.stop(t + long)
      const n = ac.createBufferSource(), l = ac.createBiquadFilter(); n.buffer = noise; l.type = 'lowpass'; l.frequency.value = low; n.connect(l).connect(g); n.start(t, Math.random() * .4); n.stop(t + long); o.onended = () => g.disconnect() }
    const level = cl(.55 * Math.pow(6 / d, .7), 0, .6) * cl(a * 8); one(d / 120, level, 62, 30, 140, .45); one(d / 348, level * .45, 95, 48, 320, .3) }
  /** points of open water near the visitor, more of them where he looks */
  const pools = () => { const out: number[][] = [], fx = -Math.sin(v.turn), fz = -Math.cos(v.turn); for (let i = 0; i < 90 && out.length < 9; i++) { const r = 1 + Math.random() * 9, q = v.turn + (Math.random() - .5) * 2.4, x = v.position.x + fx * 1.5 - Math.sin(q) * r + fz * 0, z = v.position.z + fz * 1.5 - Math.cos(q) * r, l = W.water(x, z); if (l !== null && l - W.height(x, z) > .006) out.push([x, z]) } return out }
  const arrive = (a: number) => {
    const p = v.position, k = cl(a / .5, .1, 1.3), x = p.x - Math.sin(v.turn) * 2.5, z = p.z - Math.cos(v.turn) * 2.5
    for (const [px, pz] of pools()) water?.splash(px, pz, Math.min(.14, .03 + .14 * k))
    // loose leaves of the bushes near him shake
    const at: number[][] = []; W.near(x, z, 4.5, i => { const n = W.places.kinds[W.places.kind[i]]; if (at.length < 14 && /_shrub_|_young_|_herb_|_clump_|fern|cycad|palm|_thin_|_vine_/.test(n)) at.push([W.places.x[i], W.places.y[i] + (/_thin_|_young_/.test(n) ? 1.1 : .45) * W.places.size[i], W.places.z[i]]) }); shaking.push({ t: 0, a: k, at })
    // drops let go of what hangs over him
    const n = Math.round(22 * k); for (let i = 0; i < n; i++) { const q = v.turn + (Math.random() - .5) * 2, r = .7 + Math.random() * 4; touch?.drip(p.x - Math.sin(q) * r, p.y + 1.9 + Math.random() * 1.6, p.z - Math.cos(q) * r, 2.5 + Math.random() * 2) } }
  ctx.events.on('step', e => { if (!/trex/.test(e.who) || e.weight < 400) return; const d = Math.hypot(e.position.x - v.position.x, e.position.z - v.position.z); if (d > 48) return
    const push = (e as { push?: number }).push ?? 1, a = cl(.7 * Math.pow(6 / Math.max(d, 4), .957) * cl(Math.sqrt(e.weight / 6000), .7, 1.2) * Math.sqrt(push), 0, .8) * (1 - cl((d - 42) / 6)); if (a < .02) return
    queue.push({ t: d / 120, a, side: (e as { side?: number }).side ?? 1 }); thud(a, Math.max(d, 4)); log.push([+ctx.time.toFixed(2), +d.toFixed(1), +a.toFixed(3), Math.round(e.weight)]) })
  return { update(dt) {
    if (dt <= 0) return
    for (let i = queue.length - 1; i >= 0; i--) { const q = queue[i]; if ((q.t -= dt) > 0) continue; queue.splice(i, 1); waves.push({ t: 0, a: q.a, side: q.side }); arrive(q.a) }
    for (let i = shaking.length - 1; i >= 0; i--) { const s = shaking[i]; const before = Math.floor(s.t * 14); s.t += dt; if (s.t > .5) { shaking.splice(i, 1); continue } const n = Math.floor(s.t * 14); if (n !== before) { const way = n & 1 ? -1 : 1, V = (.35 + .9 * s.a) * (1 - s.t * 1.7); for (const [x, y, z] of s.at) touch?.push(x, y, z, .35, way * V, -way * V * .6) } }
    const S = walk?.settings.sway ?? 1; let nod = 0, roll = 0; for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt; if (w.t > .55) { waves.splice(i, 1); continue } const k = w.a * Math.exp(-7.5 * w.t) * (1 - Math.exp(-80 * w.t)) * 1.25; nod += k * Math.sin(62 * w.t); roll += k * .5 * w.side * Math.sin(47 * w.t) }
    if (nod || roll) { c.rotation.x += nod * .01745 * S / c.zoom; c.rotation.z += roll * .01745 * S / c.zoom; c.position.y += nod * .012 * S } } }
}
