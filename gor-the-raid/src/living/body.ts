import { pace, swing, QUICK, ROUND } from './pursue'
import type { Kind } from '../behave/table'
import { Field, type Action, type FieldWish as Wish } from './astra'
import SUE from '../animals/live/sue.json'
import ED from '../animals/live/field/ed.json'
import { Horns } from './astra'
import TRIKE from '../animals/live/contact/horns.json'
import type { Land, XZ } from './land'
import { Guided } from './timber'
import type { Wood } from './wood'
import { half, shape } from './shape'
/* M1. The border between mind and body. The mind only WISHES (Ask); the body does what its weight and its movements allow and says where it really is (Body).
   `Paper` is the body without a picture: the same limits, no feet. W10's bodies take its place one kind after the other; the mind does not notice the difference. */
export type Gesture = 'stand' | 'look' | 'smell air' | 'smell ground' | 'eat' | 'drink' | 'lie' | 'alert' | 'face' | 'threaten' | 'creep' | 'walk' | 'back' | 'hurry' | 'rush' | 'pant' | 'call' | 'roar' | 'rub' | 'shake' | 'stretch' | 'nuzzle' | 'swim' | 'float' | 'fish' | 'bite' | 'struggle' | 'press flat' | 'brood' | 'bask' | 'fly' | 'dive' | 'perch' | 'sing' | 'dead' | 'peer'
/** what the mind wants from its body now. It may change with every thought, 8 times a second; the body follows as fast as its feet allow.
    speed, heading, interest and bearing are the wish of Astra's live body (astra/hunter.mjs). `do` names what that body cannot do yet (list in out/living/README.md) and what the picture should show */
export interface Ask {
  /** m/s */ speed: number; /** with `back`: one to three steps backwards, once for each new wish */ steps?: number; /** the side on which a neighbour stands close: back, neck and tail bend away from it. While it is given the body turns no further than .1 radians */ noRoom?: 'left' | 'right'
  /** radians, 0 = towards -z, positive to the left; null = as it stands */ heading: number | null
  do: Gesture; /** point it looks at, world metres; null = ahead */ look: [number, number, number] | null
  /** 0 calm .. 1 for its life: how hard it may push, brake and turn */ haste: number; /** 0..1 tension of neck and tail, quicker breath */ tense: number
  /** after somebody: a heavy hunter runs arcs and does not stop to turn (pursue.ts) */ pursue?: boolean
  /** 0 calm .. 1 flees, growing before anything else is to be seen, and where it believes the cause */ unease?: number; place?: [number, number, number]
  /** in the water: metres below the surface it wants to go */ depth?: number
  /** what it touches: a trunk (axis on the ground and radius), the water before its bill, its mother */ site?: { trunk?: [number, number, number, number]; water?: [number, number, number]; mother?: string }
  /** with `peer`: the gap into the hollow under the roots (Astra's hollow/README.md) */ opening?: { at: [number, number, number]; normal: [number, number, number]; width: number; height: number }
  /** 0 closed .. 1 open */ eyes: number; /** small life of a resting body: 'sigh' one long breath, 'head' turned for some seconds, 'tail' its tip, 'still' the breath stops short, 'lift' head up while lying */ stir: '' | 'sigh' | 'head' | 'tail' | 'still' | 'lift' }
/** the next footfall if it wants this: seconds, speed at its end, turn. The mind walks ahead in its head with these */
export interface Stride { sec: number; end: number; delta: number }
/** where it will be when the step it has begun is finished: only from there on a new wish counts */
export interface Ahead { x: number; z: number; turn: number; v: number; sec: number }
export interface Body {
  x: number; z: number; turn: number; /** real speed */ v: number; /** radians a second to the left */ turning: number; /** bend of the tail against the body, radians */ tail: number; up: number
  /** what it is really doing now */ doing: Gesture; /** seconds until it can follow a new wish (lying down, getting up, end of a call) */ busy: number
  pair?: Me['pair']; /** over lying wood (timber.ts): 'over' while it steps over a log; '' = the ordinary walk */ wood?: string; ahead(): Ahead; stride(v: number, error: number, speed: number, rush: boolean): Stride
  /** can it show this? The mind does not want what its body cannot do */ can(g: Gesture): boolean
  move(dt: number, ask: Ask, land: Land): void; /** puts it somewhere, unseen */ place(x: number, z: number, turn: number): void
  /** dragged by a grip: only the stand-ins without pictures; real bodies are moved by Astra's Quarters */ drag(x: number, z: number, turn: number): void
  /** a light push by a heavier body; feet that stand on the ground do not give way */ nudge(dx: number, dz: number): void; /** not faster than this: somebody is in front */ slow(v: number): void }
/** what to show if a movement is missing: first one the body has. A mind never waits for a movement that does not exist */
export const INSTEAD: Record<Gesture, Gesture[]> = { stand: [], look: ['alert', 'stand'], 'smell air': ['look', 'alert', 'stand'], 'smell ground': ['eat', 'drink', 'stand'], eat: ['smell ground', 'stand'], drink: ['eat', 'stand'], lie: ['stand'], alert: ['look', 'stand'], face: ['alert', 'stand'], threaten: ['face', 'alert', 'stand'], creep: ['walk'], walk: [], back: ['stand'], hurry: ['walk'], rush: ['hurry', 'walk'], pant: ['alert', 'stand'], call: ['alert', 'stand'], roar: ['call', 'alert', 'stand'], rub: ['stand'], shake: ['stand'], stretch: ['stand'], nuzzle: ['smell ground', 'stand'], swim: ['walk'], float: ['bask', 'stand'], fish: ['float', 'stand'], bite: ['eat', 'stand'], struggle: ['alert', 'stand'], 'press flat': ['brood', 'stand'], brood: ['lie', 'stand'], bask: ['lie', 'stand'], fly: ['walk'], dive: ['walk'], perch: ['stand'], sing: ['perch', 'stand'], dead: ['lie', 'stand'], peer: ['look', 'alert', 'stand'] }
export const turnTo = (dx: number, dz: number) => Math.atan2(-dx, -dz), wrap = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2)), clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x
export class Paper implements Body {
  /** metres it was pushed off trunks: 0 when the mind steers well */ pushed = 0; v = 0; turning = 0; tail = 0; up = 0; doing: Gesture = 'stand'; busy = 0; private low = 0
  constructor(public kind: string, public k: Kind, public size: number, public x: number, public z: number, public turn: number, private run: number) {}
  private most(v: number, haste: number) { return this.heavy ? Math.min(.35 + .35 * haste, this.k.side / Math.max(.3, v)) : Math.min(5, this.k.side / Math.max(.3, v)) }
  ahead() { return { x: this.x, z: this.z, turn: this.turn, v: this.v, sec: 0 } }
  stride(v: number, error: number, speed: number, rush: boolean) { const sec = rush ? .25 : .45, T = this.most(v, rush ? 1 : 0) * sec * .9; return { sec, end: v + clamp(speed - v, -this.k.push * sec, this.k.push * (rush ? 1 : .45) * sec), delta: clamp(error, -T, T) } }
  get heavy() { return this.k.kg.v * this.size ** 3 > 3000 } get shape() { return shape(this.kind) } get front() { return this.shape.front * this.size } get back() { return this.shape.back * this.size }
  can() { return true } drag(x: number, z: number, turn: number) { this.x = x; this.z = z; this.turn = turn } place(x: number, z: number, turn: number) { this.x = x; this.z = z; this.turn = turn; this.v = 0 } nudge(dx: number, dz: number) { this.x += dx; this.z += dz } slow(v: number) { this.v = Math.min(this.v, v) }
  /** lying down takes 5 s, getting up 7 s for a large body (GUESS) */
  move(dt: number, ask: Ask, land: Land) { const k = this.k
    if (this.busy > 0) { this.busy -= dt; this.v = Math.max(0, this.v - 2 * dt); this.turning = 0; return }
    const down = ask.do === 'lie' || ask.do === 'dead'; if (down !== !!this.low && this.k.kg.v > 100) { this.low = down ? 1 : 0; this.busy = this.heavy ? down ? 5 : 7 - 3 * ask.haste : 2; this.doing = down ? 'lie' : 'stand'; return }
    this.doing = ask.do; const want = Math.min(ask.speed, this.run * this.size ** .3), push = k.push * (.45 + .55 * ask.haste), brake = k.push * (1 + .8 * ask.haste); this.v += clamp(want - this.v, -brake * dt, push * dt)
    // how tight it turns: on the spot slowly, at speed only as hard as the feet can hold sideways
    const most = this.most(this.v, ask.haste), r = ask.heading === null ? 0 : clamp(wrap(ask.heading - this.turn) * 2.5, -most, most)
    this.turning += clamp(r - this.turning, -2.5 * dt * (this.heavy ? 1 : 6), 2.5 * dt * (this.heavy ? 1 : 6)); this.turn = wrap(this.turn + this.turning * dt); this.x -= Math.sin(this.turn) * this.v * dt; this.z -= Math.cos(this.turn) * this.v * dt
    this.tail += (clamp(-this.turning * 1.1, -.6, .6) - this.tail) * Math.min(1, dt * (.5 + this.v * .5))
    if ((Math.abs(this.v) > .03 || Math.abs(this.turning) > .02) && k.kg.v > 20) this.slide(land) }
  /** chest, belly and the thick part of the tail never pass through wood; neck and tail bend round it */
  private slide(land: Land) { const fx = -Math.sin(this.turn), fz = -Math.cos(this.turn), over = this.k.hip.v * this.size * .25; for (const s of land.solid(this.x, this.z, 1.2 * this.size + this.front, over)) { const t = clamp((s[0] - this.x) * fx + (s[1] - this.z) * fz, -this.back, this.front), w = half(this.shape.line, t / this.size) * this.size, dx = this.x + fx * t - s[0], dz = this.z + fz * t - s[1], d = Math.hypot(dx, dz), q = w + s[2] + .03 - d; if (q > 0 && d > .001) { this.x += dx / d * q; this.z += dz / d * q; this.pushed += q; this.v *= Math.max(.2, 1 - q * 1.5) } } } }
/** Astra's feet without the picture: the same steps, no bones */
class Steps extends Field { sample() { return null as never }
  /** who stands, lies or drinks and wants nothing else needs no clock of 120 ticks */
  advance(dt: number, w: Wish) { if (w.action !== 'back' && !this.room.remaining && !this.room.side && !w.noRoom && !this.step && !this.speed && !this.vocal && w.speed < .06) { const on = w.action === 'rest' ? this.sit === 1 : w.action === 'drink' ? this.sip === 1 : w.action !== 'call' && !this.sit && !this.sip && Math.abs(wrap(w.heading - this.h)) < .05; if (on) { this.intent = w; this.plan(); if (!this.step) { this.time += dt; return null as never } } } return super.advance(dt, w) } }
const ease = (u: number, a: number, b: number) => { const t = clamp((u - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** Triceratops, plan() in astra/contact/horns.mjs: four slow feet, never faster than 1.18 m/s, no flight */
function heavySteps(size: number, v: number, error: number, speed: number): Stride { v /= size; const e = Math.abs(error), r = Math.sqrt(size), want = e > .76 ? 0 : Math.min(speed / size, 1.18 / r) * (1 - .72 * ease(e, .08, .68)); let end = clamp(want, v - .44, v + .31); if (end < .04) end = 0; const most = .091 - .052 * ease(Math.max(end, v), .1, .71); return { sec: Math.min(.64 * r, .354 / Math.max(.01, v, end)), end: end * size, delta: clamp(error, -most, most) } }
class HeavySteps extends Horns { sample() { return null } advance(dt: number, w: Wish) { if (w.action !== 'back' && !this.room.remaining && !this.room.side && !w.noRoom && !this.step && !this.v && w.speed < .04 && Math.abs(wrap((w.bearing !== undefined && (w.action === 'face' || w.action === 'threaten') ? w.bearing : w.heading) - this.h)) < .036) { this.time += dt; return null } return super.advance(dt, w) } }
/** the same arithmetic as plan() in astra/field/field.mjs (24 Dec): change it there, change it here. In the size of the grown animal */
function stride(ed: boolean, size: number, v: number, error: number, speed: number, rush: boolean): Stride { v /= size; const e = Math.abs(error), target = ed ? Math.min(speed / size, 4.85 / Math.sqrt(size)) : Math.min(speed, rush ? 7.15 : 1.84), want = e > (ed ? 1.45 : 1.1) ? 0 : target * (1 - (ed ? .42 : .52) * ease(e, .25, 1.1)); if (!v && want < .06 && e < .055) return { sec: .5, end: 0, delta: 0 }
  const quick = ed || rush || v > 1.84, push = ed ? 1.58 / size : 1.58, r = Math.sqrt(size), time = (end: number) => { const m = (end + v) / 2; return !m ? (ed ? .9 : 1.13) * r : ed ? Math.min(1.02 * r, (1.03 + .81 * ease(m * r, .7, 3.6)) / m) : quick ? Math.min(1.18, (1.66 + .41 * ease(m, 1.8, 4.8)) / m) : clamp(1.76 / Math.max(.8, v, end), 1, 1.65) }
  let end = clamp(want, v - (quick ? 1.45 : 1.02), v + (quick ? 1.34 : .88)); for (let i = 0; i < 5; i++) { const sec = time(end); end = clamp(end, v - 1.24 * push * sec, v + push * sec) } if (end < .06) end = 0; const sec = time(end), m = (end + v) / 2, most = Math.min(ed ? .34 : .25, (ed ? 3.5 : .92) * sec / Math.max(.1, m * size)); return { sec, end: end * size, delta: clamp(error, -most, most) } }
export const hasFeet = (kind: string) => ['trex', 'edmonto', 'edmonto_young', 'trike', 'trike_young'].includes(kind)
/** Triceratops, Tyrannosaurus and Edmontosaurus on Astra's live bodies. Nothing pushes them aside: only the mind keeps them off trunks */
export class Feet implements Body { turning = 0; tail = 0; up = 0; busy = 0; doing: Gesture = 'stand'; x: number; z: number; turn: number; v = 0; feet: Field | HeavySteps; private ground: (x: number, z: number) => { height: number; mud: number }; 
  constructor(land: Land, private kind: string, x: number, z: number, turn: number, private seed: number) { this.ground = (X, Z) => ({ height: land.world.height(X, Z), mud: land.world.ground(X, Z).mud }); this.x = x; this.z = z; this.turn = turn; this.feet = this.stand() }
  private get size() { return this.feet.size }
  /** with lying wood: grown ones lift their feet over it (Astra's Timber) */ private lying: Wood | null = null; guide: Guided | null = null; get wood() { return this.guide?.mode ?? '' } over(w: Wood | null) { this.lying = w; this.guide = w ? new Guided(this.feet as never, w) : null }
  ahead() { const f = this.feet, s = f.step; return s ? { x: s.to[0] * f.size, z: -s.to[1] * f.size, turn: wrap(s.h + (s.ang ?? s.delta ?? 0)), v: s.end * f.size, sec: (s.ticks - s.k) / 120 } : { x: this.x, z: this.z, turn: this.turn, v: this.v, sec: 0 } }
  stride(v: number, error: number, speed: number, rush: boolean) { return this.kind.startsWith('trike') ? heavySteps(this.size, v, error, speed) : stride(this.kind !== 'trex', this.size, v, error, speed, rush) }
  private stand() { if (this.kind.startsWith('trike')) return new HeavySteps(TRIKE, this.ground, { x: this.x, z: this.z, turn: this.turn, young: this.kind === 'trike_young', phase: this.seed * 9 }); return new Steps(this.kind === 'trex' ? SUE : ED, this.ground, { x: this.x, z: this.z, turn: this.turn, young: this.kind === 'edmonto_young', phase: this.seed * 9 }) }
  can() { return true } nudge() {} slow() {} drag(x: number, z: number, turn: number) { const f = this.feet; f.step = null; f.p = [x / f.size, -z / f.size, f.p[2]]; f.h = turn; this.x = x; this.z = z; this.turn = wrap(turn) }
  place(x: number, z: number, turn: number) { this.x = x; this.z = z; this.turn = turn; this.v = 0; this.feet = this.stand(); this.over(this.lying) }
  move(dt: number, ask: Ask, _: Land) { const f = this.feet, h = this.turn, w = wish(this, ask); if (w.action === 'bite') w.action = 'rush' /* as Quarters does */; this.doing = ask.do; if (this.guide) this.guide.go(dt, w); else f.advance(dt, w); f.drain(); this.x = f.p[0] * f.size; this.z = -f.p[1] * f.size; this.turn = wrap(f.h); this.v = ('speed' in f ? f.speed : f.v) * f.size; this.busy = 'sit' in f && (f.sit > .001 || f.vocal > 0 || f.sip > .15) ? 1 : 0; this.turning = wrap(this.turn - h) / dt; this.tail += (clamp(-this.turning * 1.6, -.5, .5) - this.tail) * Math.min(1, dt * .8) } }
/** what a live body says each time it asks for a wish. next = where its present step ends (solver.step of Astra: to, h + delta, end, ticks - k): with it the mind misses trunks exactly */
export interface Me { x: number; z: number; /** radians, 0 = towards -z, positive to the left */ turn: number; /** m/s, real */ speed: number; next?: Ahead; /** over lying wood: Guided.mode (timber.ts) */ wood?: string; /** hunter and prey bound together by Astra's Quarters: its state. While it is given, the body decides about hold and slip, not the mind */ pair?: 'open' | 'close' | 'hold' | 'slip' | 'clear' | 'yield' | 'fall' | 'beside' | 'take' | 'pull' | 'pause' }
/** the body lives outside (W10's live body): it says where it is, the mind only wishes */
export class Outside implements Body { x: number; z: number; turn: number; v: number; turning = 0; tail = 0; up = 0; busy = 0; doing: Gesture = 'stand'; private last: Ask | null = null
  private next: Ahead | null = null; pair?: Me['pair']; wood = ''
  constructor(private was: Feet | Paper, private list?: Gesture[], private kind = '') { this.x = was.x; this.z = was.z; this.turn = was.turn; this.v = was.v }
  /** if the body does not say where its step ends: half a step on as it goes now */
  ahead() { if (this.next) return this.next; const sec = .5, t = this.turn + this.turning * sec / 2; return { x: this.x - Math.sin(t) * this.v * sec, z: this.z - Math.cos(t) * this.v * sec, turn: wrap(this.turn + this.turning * sec), v: this.v, sec } }
  stride(v: number, error: number, speed: number, rush: boolean) { const q = this.was.stride(v, error, speed, rush); if (!rush || !this.last?.pursue || this.kind !== 'trex') return q
    const e = Math.abs(error), want = pace(speed, v > 1.8 ? Math.min(e, ROUND) : e), end = Math.max(0, Math.min(Math.max(want, v - 1.45), v + 1.34)), sec = end + v > 0 ? q.sec : QUICK.sec, lim = end + v > 0 ? swing((v + end) / 2, sec) : QUICK.turn; return { sec, end, delta: clamp(error, -lim, lim) } }
  can(g: Gesture) { return this.list ? this.list.includes(g) : g !== 'back' && g !== 'roar' && g !== 'peer' } drag() {} place() {} nudge() {} slow() {} move(_: number, ask: Ask) { this.last = ask; this.doing = ask.do }
  /** asked 8 times a second */ think(me: Me, dt = 1 / 8) { this.next = me.next ?? null; this.pair = me.pair; this.wood = me.wood ?? ''; this.turning = wrap(me.turn - this.turn) / dt; this.x = me.x; this.z = me.z; this.turn = wrap(me.turn); this.v = me.speed; return this.last ? this.kind === 'croc' ? lake(this, this.last) as unknown as Wish : wish(this, this.last) : { speed: 0, heading: me.turn, action: 'walk' as const, interest: 'none' as const } } }
/** the mind's wish in the words of Astra's live bodies */
const ACTION: Partial<Record<Gesture, Action>> = { creep: 'creep', rush: 'rush', bite: 'bite', drink: 'drink', lie: 'rest', call: 'call', look: 'inspect', eat: 'eat', face: 'face', threaten: 'threaten', roar: 'roar', back: 'back', rub: 'rub', shake: 'shake', stretch: 'stretch', nuzzle: 'nuzzle', peer: 'inspect' }
/** the crocodile speaks the words of Astra's Lake (lake/README.md) */ const LAKE: Partial<Record<Gesture, string>> = { bask: 'bask', lie: 'bask', alert: 'notice', rush: 'flee', swim: 'swim', float: 'float', fish: 'hunt', walk: 'walk' }
export const lake = (b: { turn: number }, ask: Ask) => ({ action: LAKE[ask.do] ?? 'bask', speed: ask.speed, heading: ask.heading ?? b.turn, depth: ask.depth ?? 0, ...(ask.look ? { look: ask.look } : {}) })
export function wish(b: { x: number; z: number; turn: number }, ask: Ask): Wish { const heading = ask.heading ?? b.turn; return { speed: ask.speed, heading, ...(ask.pursue && (ask.do === 'rush' || ask.do === 'bite') ? { pursue: true } : {}), word: ask.do, action: ask.do === 'look' && ask.speed > 0 ? 'walk' : ACTION[ask.do] ?? 'walk', ...(ask.do === 'roar' && ask.look ? { look: ask.look } : {}), ...(ask.do === 'back' ? { steps: ask.steps ?? 1 } : {}), ...(ask.noRoom ? { noRoom: ask.noRoom } : {}), ...(ask.unease ? { unease: ask.unease, place: ask.place } : {}), ...(ask.do === 'peer' ? { place: ask.place, opening: ask.opening } : {}), ...(ask.site?.trunk ? { trunk: ask.site.trunk } : {}), ...(ask.site?.water ? { water: ask.site.water } : {}), interest: ask.do === 'smell ground' || ask.do === 'eat' ? 'ground' : ask.do === 'smell air' || ask.do === 'lie' && (ask.stir === 'sigh' || ask.stir === 'lift') ? 'air' : 'none', eyes: ask.eyes, stir: ask.stir, bearing: ask.do === 'face' || ask.do === 'threaten' ? heading : ask.look ? turnTo(ask.look[0] - b.x, ask.look[2] - b.z) : heading } }
export const point = (b: Body, along: number): XZ => [b.x - Math.sin(b.turn) * along, b.z - Math.cos(b.turn) * along]
