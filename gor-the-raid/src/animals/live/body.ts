import type { World } from '../../core/types'
import { writeSkin, channels } from './field/field.mjs'
import { Runner } from './contact/quarters.mjs'
import type { Bond } from './bond'
import { Horns } from './contact/horns.mjs'
import { Grazer } from './grazer'
import { Charge } from './charge/charge.mjs'
import { Shy, SHY } from './shy'
import type { Guided } from '../../living/timber'
import SUE from './sue.json'
import { pace, swing, QUICK, ROUND } from '../../living/pursue'
import ED from './field/ed.json'
import TRIKE from './contact/horns.json'
/* A body without clips. Astra's solver (hunter.mjs, sue.json, field/*.mjs, field/ed.json are his files as delivered, out/astra/dino/free: never change them here) gets a wish and answers with bones, shapes and footfalls. This file is the ground under it and the clock around it; no three, no page, so the minds can also run it without pictures.
   Another kind: one more line in LIVE. */
export interface Wish { /** m/s */ speed: number; /** where it wants to go, radians in the world, 0 = towards -z, positive to the left */ heading: number; /** what the nose does, in every gait: 'ground' (Edmontosaurus: feeds), 'air' or 'none' */ interest?: string; /** where it looks, radians in the world; missing = ahead */ bearing?: number
  /** Tyrannosaurus: walk, creep, rush, inspect, and at speed 0 on level ground drink, rest, rise, call */ action?: string; /** 0..1 how hard it pulls when it is held */ tense?: number; /** 0 shut .. 1 open, only while it lies */ eyes?: number; /** drink: a point on the water's surface; rub: x, foot, z and radius of the trunk. They stay the same as long as it lasts */ water?: number[]; trunk?: number[]; /** small life of a sleeper: 'still' the breath stops, one eye opens; 'lift' the head comes up; 'sigh' it sinks again */ stir?: string
  /** Astra's contact/ROOM.md: with 'back' one to three steps backwards; the side on which somebody stands close */ steps?: number; noRoom?: string; /** how uneasy, 0..1, and where it believes the cause: seen in eyes, breath and stance before anything else (contact/notice.mjs) */ unease?: number; place?: number[]; /** 'roar': whom it threatens */ look?: number[] }
export interface Sample { /** rest -> world, 12 numbers a bone, Astra's axes, with its size */ bones: Float32Array; shape: number[]; /** on the ground (feet HL HR, then hands FL FR); flat = the whole sole */ down: boolean[]; flat: boolean[]; x: number; z: number; turn: number; speed: number; time: number; /** the step it is in, or what it does while it stands */ kind: string; low: number; high: number; /** degrees between the jaws */ gape: number; /** 0..1 out of breath, lies, drinks; seconds of a call */ work: number; sit: number; sip: number; call: number; /** see State */ steps?: boolean }
export interface Footfall { time: number; foot: string; kind: string; at: [number, number, number]; /** metres its own print is deep */ depth: number; /** m/s in that moment, where he tells it */ speed?: number }
/** news of the great roar, in the world */ export interface RoarNews { state: string; at: number[]; dir: number[]; gape: number; /** a short call of the charge */ name?: string; length?: number }
export interface Solver { advance(seconds: number, wish: Wish): Sample; sample(): Sample; drain(): Footfall[]; drainRoar?(): RoarNews[]
  /** lives on like advance(), but nobody looks at it. Missing = advance() itself */ go?(seconds: number, wish: Wish): void; /** Astra's own animals inside, from outside to inside: each works out a whole skeleton at the end of his advance(). Missing = this one itself. Whoever puts another of his layers round an animal (timber) names it here */ layers?: { sample(...more: unknown[]): unknown }[]; /** the few numbers that cost nothing, the same as in sample(). Missing = the Tyrannosaurus */ state?(s: State): void; /** ?timber: lifts the feet over lying wood (living/timber.ts), laid round Astra's animal by caught.ts; who has a go() of his own asks it there */ guide?: Guided | null }
/** what minds, clock and sound ask of a body all the time */
export interface State { x: number; z: number; turn: number; speed: number; time: number; sit: number; sip: number; /** the ribs of a lying hunter */ air?: number; /** it is in the middle of a step, also when it only turns on the spot */ steps?: boolean }
/** ?bodies=all: the old way, a skeleton whenever the body moves on (live_all.ts) */ export const WAY = { all: /[?&]bodies=all/.test((globalThis as { location?: Location }).location?.search ?? '') }
export const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
/** the animal of this moment. Place, turn and speed lie ready; whoever asks for bones, shapes or feet has them worked out then, and only once */
class Later implements Sample, State { x = 0; z = 0; turn = 0; speed = 0; time = 0; sit = 0; sip = 0; air?: number = undefined; steps = false; /** how many skeletons, for tests */ static solves = 0
  private f: Sample | null = null; private at = NaN; /** true: his sample() answers with this one, not with a skeleton */ held = true; private inner: { time: number; beat?: number }
  constructor(private s: Solver) { const L = s.layers ?? [s]; this.inner = L[L.length - 1] as unknown as { time: number }; for (const b of L) { const real = b.sample; b.sample = (...more: unknown[]) => this.held && !more.length ? this : real.apply(b, more) } this.mark() }
  mark() { if (this.s.state) this.s.state(this); else { const b = this.s as any, k = b.size as number; this.x = b.p[0] * k; this.z = -b.p[1] * k; this.turn = b.h; this.speed = b.speed * k; this.time = b.time; this.steps = !!b.step; this.sit = smooth(b.sit); this.sip = smooth(b.sip) * (1 - b.notice.lift); this.air = this.sit ? b.notice.air(b.air) : undefined } }
  private get full() { const b = this.inner, at = b.time + 1e6 * (b.beat ?? 0); if (this.f && at === this.at) return this.f; this.at = at; Later.solves++; const was = this.held; this.held = false; try { return this.f = !this.s.go && this.s.guide?.active ? this.s.guide.sample() as Sample : this.s.sample() } finally { this.held = was } }
  get bones() { return this.full.bones } get shape() { return this.full.shape } get down() { return this.full.down } get flat() { return this.full.flat } get kind() { return this.full.kind } get low() { return this.full.low } get high() { return this.full.high } get gape() { return this.full.gape } get work() { return this.full.work } get call() { return this.full.call } }
export const solves = () => Later.solves
export type Terrain = (x: number, z: number) => { height: number; mud: number }
export interface Art { make(ground: Terrain, at: { x: number; z: number; turn: number; phase?: number; side?: 1 | -1; /** of this one animal, 1 = as its skin; only Thescelosaurus listens */ size?: number }): Solver; write(s: Sample, inverse: ArrayLike<number>, image: Float32Array, offset?: number): void; /** the skin that fits these bones has these shapes, in the order of `shape`; '' = not on this skin */ channels: string[]; bones: string[]; /** in the order of `down` */ feet: string[]; size: number; /** the solver's print at mud 1, metres, and its law: depth = most * mud ^ power */ most: number; power: number }
const art = (bind: { names: string[] }, more: object, size: number, feet: string[], skin: string[]): Art => ({ make: (g, at) => new Runner(bind, g, { ...at, ...more }) as Solver, write: writeSkin, channels: skin, bones: bind.names, feet, size, most: .154 * size, power: 1.6 }), FOUR = ['HL', 'HR', 'FL', 'FR']
/** the herd: `size` as the skin has it, k = size over his own */
const herd = (bind: { names: string[] }, young: boolean, size: number, Walker: new (bind: any, g: Terrain, at: any) => unknown, k = 1): Art => ({ ...art(bind, {}, size, Walker === Horns ? ['HL', 'FL', 'HR', 'FR'] : FOUR, []), make: (g, at) => new Grazer((g, at) => new Walker(bind, g, { ...at, young }), g, at, k), ...Walker === Horns && { most: .076 * size, power: 1 } })
export const LIVE: Record<string, Art> = { trex_adult: { ...art(SUE, {}, 1, ['HL', 'HR'], channels), make: (g, at) => new Pursuer(SUE, g, at) as unknown as Solver }, edmonto_adult: herd(ED, false, 1, Runner), edmonto_young: herd(ED, true, .462, Runner), trike_adult: herd(TRIKE, false, .95, Horns, .95), trike_young: herd(TRIKE, true, .6, Horns),
  thescelo_adult: { ...art(SHY, {}, 1, ['HL', 'HR'], SHY.channels), make: (g, at) => new Shy(g, at), most: .012, power: 1 } }
/** R-rage: what the page tells his charge (Astra, charge/README.md) and what comes back. target = the visitor; contacts = the young trees he will run into; hits = those he has reached */
export const CHARGE = { target: null as number[] | null, fury: .8, contacts: [] as { id: string; point: number[]; height: number; thickness: number; eta: number }[], hits: [] as { id?: string; part: string; time: number; at: number[]; force: number }[], /** T-fell: a thick trunk takes speed for a moment: share of it, seconds left */ jolt: { k: 0, left: 0 } }
/** Astra's Tyrannosaurus, his files unchanged: while he is after somebody (wish.pursue) the step he plans is bent afterwards (living/pursue.ts) */
type Planner = { advance(seconds: number, wish: Wish): Sample; drainContacts(): typeof CHARGE.hits; p: number[]; plan(): void; update(): void; intent: { heading: number; speed: number; pursue?: boolean }; h: number; speed: number; bank: number; time: number; step: null | { h: number; delta: number; dist: number; end: number; to: number[]; from: number[]; dir: number; sec: number; ticks: number; k: number; ours?: boolean; sign: number; landing: { p: number[]; hit?: number; braced?: boolean } }; place(sign: number, p: number[], h: number, width: number, lead: number): { p: number[]; hit?: number } }
class Pursuer extends (Charge as unknown as new (bind: unknown, g: Terrain, at: unknown) => Planner) {
  // the mind rushes at the visitor = Astra's charge. One new wish object per wish of the mind (his layer counts the time to a contact from the moment it gets it)
  private src: Wish | null = null; private told: Wish | null = null; private chasing = false; private passed = 0; private clock = 0
  advance(seconds: number, w: Wish) {
    const J = CHARGE.jolt; if (J.left > 0) { J.left -= seconds; seconds *= 1 - J.k }
    const hunt = !!(w as Wish & { pursue?: boolean }).pursue, T = CHARGE.target; this.chasing = hunt; this.clock += seconds; let act: string | null = null
    if (hunt && T) { const dx = T[0] - this.p[0], dz = T[2] + this.p[1], d = Math.hypot(dx, dz), off = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - this.h), Math.cos(Math.atan2(-dx, -dz) - this.h))
      if (Math.abs(off) > 2 && d < 7 && d > 2.4 && this.speed > 3 && this.clock - this.passed > 4) this.passed = this.clock; act = this.clock - this.passed < 1.6 && this.passed ? 'miss' : 'charge' }
    if (!act) { this.src = null; return super.advance(seconds, w) }
    if (w !== this.src || this.told?.action !== act) { this.src = w; this.told = { ...w, action: act, target: T!, distance: Math.hypot(T![0] - this.p[0], T![2] + this.p[1]), fury: CHARGE.fury, contacts: CHARGE.contacts } as Wish }
    const s = super.advance(seconds, this.told!); for (const h of this.drainContacts()) CHARGE.hits.push(h); if (CHARGE.hits.length > 40) CHARGE.hits.splice(0, 20); return s }
  // a step begun before he set off is not waited for: turning on the spot while he crouched ends three times as fast, braking out of the stalk twice as fast
  update() { const s = this.step; super.update(); if (this.chasing && s && !s.end && !s.ours) for (let i = s.dist ? 1 : 0; i < 2 && this.step === s; i++) super.update() }
  plan() {
    const w = this.intent; if (!w.pursue && !this.chasing) return super.plan()
    const e = Math.atan2(Math.sin(w.heading - this.h), Math.cos(w.heading - this.h)), a = Math.abs(e), want = pace(w.speed, this.speed > 1.8 ? Math.min(a, ROUND) : a)
    // Astra stops him for more than 63 degrees: he is shown a small angle, and the step is turned afterwards
    this.intent = { ...w, speed: want, heading: this.h + Math.max(-.2, Math.min(.2, e)) }; super.plan(); this.intent = w
    const s = this.step; if (!s) return
    s.ours = true
    const spot = !s.dist, lim = spot ? (a > 1 ? QUICK.turn : .35) : swing(s.dist / s.sec, s.sec), delta = Math.max(-lim, Math.min(lim, e))
    if (spot && a > 1) { s.ticks = Math.round(QUICK.sec * 120); s.sec = s.ticks / 120 }
    // the first step out of standing: short, at the same push, so that he is under way at once
    else if (!spot && this.speed < .5 && s.end > this.speed) { s.ticks = Math.round(Math.min(s.sec, Math.max(.6, (s.end - this.speed) / 1.58)) * 120); s.sec = s.ticks / 120; s.dist = (this.speed + s.end) / 2 * s.sec }
    const old = s.h + s.delta, ox = s.landing.p[0] - s.to[0], oy = s.landing.p[1] - s.to[1], side = ox * Math.cos(old) + oy * Math.sin(old), lead = oy * Math.cos(old) - ox * Math.sin(old)
    s.delta = delta; s.dir = s.h + delta / 2; s.to = [s.from[0] - Math.sin(s.dir) * s.dist, s.from[1] + Math.cos(s.dir) * s.dist, s.from[2]]
    const landing = this.place(s.sign, s.to, s.h + delta, side * s.sign + (spot ? 0 : .06 * Math.abs(delta) / .62), lead); landing.hit = this.time + s.sec; s.landing = landing
  }
}
/** Height and mud of the real land as a foot finds them, before it sinks. `sink` = how deep the print gets here: tread() of touch/, the only law for prints. The solver's own law is turned round, so that its sole stands exactly on the bottom of that print; where the print is deeper than the solver goes (15 cm, calf 7) the rest comes as lower ground.
    The depth wanders over metres, so it is asked once every quarter metre and mixed in between */
export function terrain(world: World, sink: (x: number, z: number) => number, a: Art): Terrain { const G = .25, seen = new Map<number, number>(), at = (i: number, j: number) => { const k = (i + 5000) * 10000 + j + 5000; let v = seen.get(k); if (v === undefined) { if (seen.size > 20000) seen.clear(); seen.set(k, v = sink(i * G, j * G)) } return v }
  return (x, z) => { const u = x / G, v = z / G, i = Math.floor(u), j = Math.floor(v), p = u - i, q = v - j, deep = (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q; return { height: world.height(x, z) - Math.max(0, deep - a.most), mud: Math.pow(Math.min(1, deep / a.most), 1 / a.power) } } }
/** wishes come 8 times a second */ export const BEAT = 1 / 8
/** The clock around one solver: hands over the wishes, and lets it show itself less often where nobody sees the difference */
export class Mover {
  solver: Solver; /** Astra's own animal: what two of them hold on to each other with */ get body() { return this.solver instanceof Grazer ? this.solver.body : this.solver } now: Sample; wish: Wish; /** asked for the next wish 8 times a second; null = somebody sets `wish` */ think: ((s: Sample) => Wish) | null = null; private left = 0; private owed = 0; private later: Later | null = null
  /** caught by the thigh, or the one who holds it: both live on one clock (bond.ts) */ bond: Bond | null = null; /** lies where it fell */ still = false
  constructor(public art: Art, public ground: Terrain, at: { x: number; z: number; turn: number; phase?: number; side?: 1 | -1 }) { this.solver = art.make(ground, at); this.wish = { speed: 0, heading: at.turn, interest: 'none', action: 'walk' }; this.now = this.begin() }
  private begin(): Sample { this.later = WAY.all ? null : new Later(this.solver); return this.later ?? this.solver.sample() }
  /** lives on; the skeleton waits until somebody looks at `now` */
  private go(t: number) { const L = this.later, g = this.solver.go ? null : this.solver.guide; if (!L) { this.now = g ? g.advance(t, this.wish as never) as Sample : this.solver.advance(t, this.wish); return } L.held = true; if (this.solver.go) this.solver.go(t, this.wish); else if (g) g.go(t, this.wish as never); else this.solver.advance(t, this.wish); L.mark(); this.now = L }
  /** the same animal begins at another place, or on other ground */ start(ground: Terrain, at: { x: number; z: number; turn: number; phase?: number; side?: 1 | -1 }) { this.ground = ground; this.solver = this.art.make(ground, at); this.now = this.begin(); this.owed = this.left = 0 }
  /** it lay there already when the morning began: 9 s nobody sees (Astra, sleeper/README.md) */ asleep() { const w = this.wish; this.wish = { speed: 0, heading: this.now.turn, action: 'rest', eyes: 0, stir: '' }; this.go(9); this.wish = w; this.solver.drain() }
  /** where the step it has begun ends, for a mind that looks out for trunks (M1, src/living/body.ts Me.next); null while it stands */
  ahead() { if (this.solver instanceof Grazer) return this.solver.ahead(); const f = this.solver as unknown as { step: { to: [number, number]; h: number; delta: number; end: number; ticks: number; k: number } | null; size: number }, s = f.step; return s ? { x: s.to[0] * f.size, z: -s.to[1] * f.size, turn: s.h + s.delta, v: s.end * f.size, sec: (s.ticks - s.k) / 120 } : undefined }
  /** the other of the two is asked by the bond too */ bound() { if (this.later) this.later.held = false }
  /** true if there is a new picture of it. every = seconds between two pictures */
  advance(dt: number, every = 0): boolean { if (this.bond && !this.bond.apart) { /* the teeth feel the bones 120 times a second */ if (this.later) this.later.held = false; return this.bond.step(this, dt) } if (this.still) return false; this.owed += dt; if (this.owed < every - 1e-6 || this.owed <= 0) return false; let t = this.owed; this.owed = 0
    if (this.think) for (; ;) { if (this.left <= 1e-9) { this.wish = this.think(this.now); this.left = BEAT } const d = Math.min(t, this.left); this.go(d); this.left -= d; t -= d; if (t <= 1e-9) return true }
    this.go(t); return true }
  /** lives what it still owes, so that two can go on together */ settle() { if (this.owed > 0) this.advance(0) }
}
