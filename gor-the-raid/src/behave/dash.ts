import type { TrunkHit } from './api'
import type { Animal, Land, Mind } from './mind'
import { KINDS } from './table'
import { meet, type Falls } from './trunks'
import { lines, posts, type Line, type Post } from './lines'
import CM from './stems.json'
import { clamp, SWATH, Way } from './ways'
/* W11. Station 12: the dash. Two animals run along the swath of the plan, the hunted one 3 m to the left of the hunter's line and about 20 m ahead. T = 0: the hip of the Tyrannosaurus crosses the visitor's way (metre 226).
   Why two: the 13 broken young trunks of the plan lie on BOTH sides of the middle line, up to 2.8 m out. One body 1.8 m wide on one line cannot have touched them all; two can (lines.ts). */
/** a young trunk in the way of the two: place, thickness in cm, what becomes of it, height of the break, its number in world.places (-1 none) */
export interface Stem { x: number; z: number; cm: number; how: Falls; at: number; place: number }
/** what the shapes P_deadwood_thin_1..6 of the plan show (scripts/world/lowplants.py, docs/research/deadwood_moss.md 3) */
const SHOWS: [Falls, number][] = [['snap', .5], ['snap', .9], ['snap', 1.4], ['snap', 2.2], ['tip', 0], ['bend', 0]]
export const LINE = new Way(SWATH), CROSS = 37
/** metres to the right of the middle line at s metres of the swath, found by lines.ts in the wood that is really planted */
export let HUNTER: Line = () => 1.2, HUNTED: Line = () => -1.9
/** starts: metres on the swath. The hunter bursts out of the bushes 9 m behind the tail of the other */ export const FROM = { hunter: -15, hunted: 5 }, REACT = .7, END = 109, /** here the hunter gives up, about 90 m from its start and out of sight: lions and leopards rush less than 100 m. How the hunt ends nobody sees */ REST = 76, STEP = 1 / 30
export interface Run { /** seconds after its own start of the scene, place, speed, one row per 1/30 s */ s: Float32Array; v: Float32Array; hits: { tree: number; t: number; v: number }[] }
/** who touches which trunk: the first one that comes by. -1 nobody */
export interface Share { by: ('hunted' | 'hunter' | null)[]; s: number[]; off: number[] }
/** who touches which trunk, and the two lines */
function share(land?: Land): Share { const S: number[] = [], O: number[] = [], P: Post[] = []; for (const { x, z, cm } of STEMS) { const [s, off] = LINE.near(x, z); S.push(s); O.push(off); P.push({ s, off, r: cm / 200 }) } if (!land) return { by: [], s: S, off: O }
  const l = lines(P, posts(land, LINE, FROM.hunter, END, (x, z) => STEMS.some(q => Math.hypot(q.x - x, q.z - z) < .4)), { hunter: KINDS.trex.wide.v, hunted: KINDS.edmonto.wide.v }, FROM, END); HUNTER = l.hunter; HUNTED = l.hunted; return { by: l.by, s: S, off: O } }
function run(who: 'hunter' | 'hunted', wait: number, w: Share): Run { const k = KINDS[who === 'hunter' ? 'trex' : 'edmonto'], S: number[] = [], V: number[] = [], hits: Run['hits'] = [], left = w.by.map((b, i) => b === who ? i : -1).filter(i => i >= 0).sort((a, b) => w.s[a] - w.s[b]); let s = FROM[who], v = 0, t = 0; while (s < END && t < 60) { S.push(s); V.push(v); t += STEP; if (t > wait) v = who === 'hunter' && s > REST ? Math.max(1.3, v - 1.2 * STEP) : Math.min(k.run.v, v + k.push * STEP); s += v * STEP; while (left.length && s + k.front > w.s[left[0]]) { const i = left.shift()!, h = meet(STEMS[i].cm, k.kg.v, v); hits.push({ tree: i, t, v }); v *= 1 - h.slower } } return { s: Float32Array.from(S), v: Float32Array.from(V), hits } }
export let STEMS: Stem[] = [], WHO = share(), RUNS = { hunter: run('hunter', 0, WHO), hunted: run('hunted', REACT, WHO) }, /** seconds before the crossing at which the hunter starts */ START = 0
/** reads the broken young trunks out of the packed plan and works out who breaks which one and when. Whatever B8 plants, the scene follows. Call before anything changes the kinds (before.ts) */
export function stems(w: Land & { places: { n: number; kinds: string[]; kind: ArrayLike<number>; x: ArrayLike<number>; z: ArrayLike<number> } }) { const P = w.places;
  if (!STEMS.length) for (let i = 0; i < P.n; i++) { const m = /deadwood_thin_(\d)/.exec(P.kinds[P.kind[i]]); if (!m) continue; const x = P.x[i], z = P.z[i]; const cm = (CM as number[][]).find(q => Math.hypot(q[0] - x, q[1] - z) < .3)?.[2] ?? 12; const [how, at] = SHOWS[+m[1] - 1] ?? SHOWS[0]; STEMS.push({ x, z, cm, how, at, place: i }) }
  WHO = share(w); RUNS = { hunter: run('hunter', 0, WHO), hunted: run('hunted', REACT, WHO) }; START = -RUNS.hunter.s.findIndex(s => s >= CROSS) * STEP; return STEMS }
export const at = (r: Run, t: number): [number, number] => { const q = clamp((t - START) / STEP, 0, r.s.length - 1.001), i = Math.floor(q), f = q - i; return [r.s[i] + (r.s[i + 1] - r.s[i]) * f, r.v[i] + (r.v[i + 1] - r.v[i]) * f] }
const place = (a: Animal, r: Run, t: number, off: (s: number) => number, dt: number) => { const [s, v] = at(r, t), [x, z] = LINE.at(s, off(s)), [ax, az] = LINE.at(s + .6, off(s + .6)), was = a.turn; a.x = x; a.z = z; a.v = v; a.s = s; a.turn = Math.atan2(-(ax - x), -(az - z)); a.turning = dt ? (a.turn - was) / dt : 0; a.clip = v < .3 ? a.kind === 'trex' ? 'stand' : 'alert' : a.kind === 'trex' ? 'dash' : 'run' }
/** metre of the visitor's way at which he shall be when it crosses: 20 m from the line, both animals stand free between the four dark conifers */
export const SEAT = 206
export class Dash {
  state: 'off' | 'wait' | 'hush' | 'run' | 'after' | 'over' = 'wait'; T = -99; calm = false; hunter: Animal | null = null; hunted: Animal | null = null; private done = new Set<number>(); private stood = 0; private last = 0
  onTrunk: (h: TrunkHit) => void = () => {}; onState: () => void = () => {}
  constructor(private mind: Mind, private land: Land) {}
  /** metre = where the visitor is on his way, ahead = m/s along it */
  step(dt: number, metre: number, ahead: number) { if (this.calm || this.state === 'over' || this.state === 'off') return
    if (this.state === 'wait') { if (metre > 180 && metre < 214) this.go('hush') ; return }
    if (this.state === 'hush') { this.stood = Math.abs(ahead) < .2 ? this.stood + dt : 0; if (metre < 170 || metre > 222) { this.go('wait'); return }
      // it begins so that at his present speed the visitor reaches SEAT when the hunter crosses; or when he has been standing near it for a while
      if ((ahead > .2 && metre - ahead * START >= SEAT && metre < 213) || (metre > 194 && metre < 213 && this.stood > 5)) this.start(); return }
    this.T += dt; const M = this.mind, H = this.hunter!, P = this.hunted!; place(H, RUNS.hunter, this.T, HUNTER, dt); place(P, RUNS.hunted, this.T, HUNTED, dt)
    for (const [r, a] of [[RUNS.hunted, P], [RUNS.hunter, H]] as const) for (const h of r.hits) if (!this.done.has(h.tree) && this.T - START >= h.t) { this.done.add(h.tree); const { x, z, cm, how, at: high, place: tree } = STEMS[h.tree], m = meet(cm, a.kg, h.v); this.onTrunk({ ...m, how, at: high, to: how === 'bend' ? 62 : 82, x, z, cm, place: tree, by: a.id, speed: h.v, kg: a.kg, dx: -Math.sin(a.turn), dz: -Math.cos(a.turn), nr: this.done.size - 1 }); M.sound(x, z, clamp(cm / 18, .3, 1)) }
    if (this.state === 'run' && at(RUNS.hunter, this.T)[0] > REST) this.go('after'); for (const [a, r] of [[H, RUNS.hunter], [P, RUNS.hunted]] as const) if (!a.gone && at(r, this.T)[0] > END - 1) a.gone = true      // 75 m away behind the wood: nobody sees the end of the hunt
    if (this.T > 200) { M.remove(H.id); M.remove(P.id); this.go('over') } }
  start() { if (this.state === 'run' || this.state === 'after') return; const M = this.mind; this.T = START; this.done.clear(); this.hunter = M.add({ id: 'trex1', kind: 'trex', task: 'rest', seed: .4 }); this.hunted = M.add({ id: 'edmonto_hunted', kind: 'edmonto', task: 'eat', seed: .6 }); this.hunter.scripted = this.hunted.scripted = true; place(this.hunter, RUNS.hunter, START, HUNTER, 0); place(this.hunted, RUNS.hunted, START, HUNTED, 0); M.sound(this.hunter.x, this.hunter.z, .6); this.go('run') }
  private go(s: Dash['state']) { this.state = s; this.onState() }
}
/** the small ones that live around station 12. They are there from the beginning and run by themselves when it comes: nobody tells them the second */
export const NEIGHBOURS: Parameters<Mind['add']>[0][] = [
  { id: 'thescelo1', kind: 'thescelo', x: -58.5, z: 36.3, turn: 2.2, task: 'eat', hide: [-70, 54], seed: .22 }, { id: 'thescelo2', kind: 'thescelo', x: -55.2, z: 41.5, turn: 1.1, task: 'eat', hide: [-63.5, 60], seed: .71, size: .85 },
  { id: 'mammal1', kind: 'mammal', x: -62.6, z: 40, turn: 0, task: 'eat', hide: [-63.6, 45.8], seed: .4 }, { id: 'mammal2', kind: 'mammal', x: -65.5, z: 38.2, turn: 0, task: 'eat', hide: [-69.5, 43.5], seed: .9 }, { id: 'lizard1', kind: 'lizard', x: -70.5, z: 37.6, turn: 0, task: 'rest', hide: [-68.4, 39.7], seed: .5 },
  ...([[-52, 30, 9, -78, 62], [-53, 31, 8, -80, 58], [-66, 27, 11, -88, 58], [-74, 41, 7, -70, 74], [-49, 38, 9, -58, 78]] as const).map(([x, z, up, hx, hz], i) => ({ id: 'bird' + (i + 1), kind: 'bird' as const, x, z, turn: i, task: 'perch' as const, hide: [hx, hz] as [number, number], seed: (i * .37 + .1) % 1, up }))]
