import { cues } from '../touch/cues'
import * as THREE from 'three'
import type { Bin, Ctx, Solid } from '../core/types'
import { along, SITE, station, way, type XZ } from '../core/site'
import type { WalkApi } from '../walk/api'
import { Animal } from './animal'
import type { Clip, Rig } from './rig'
import type { RoarState } from '../touch/roar'
/* N1 (joins). Astra's two scenes on this land: three Edmontosaurus run away (out/astra/dino/gap), the Tyrannosaurus rushes after them (out/astra/dino/rush). Only on a walk drawn as 'chase' (core/site.ts, ?scene=chase), once.
   On a first visit the same animal strolls along the lake before (Lake, below).
   Places from data/world/site.json (chase.json of B8). Nothing in Astra's movement is changed; what is added here: the common clock, the running on until nobody sees them, and what the hunter does after it has given up.
   At the end the one roar of the walk (wish of the user, docs/ROAR.md; GUESS): he gives up, curves round to the visitor's side, stands there and pants, notices who is there, roars, loses interest and walks off. Nobody there who looks: no roar.
   GUESS (all of it is behaviour): the alarm, the order, the distance. The hunter does not get them: most hunts of large hunters today fail. */
/** seconds the hunter's clock runs behind: it starts when the last of the three is off. So its hips stay at least 14 m behind those of the young one: some 7 m of air between snout and tail (measured in the browser: 17.7 m with 9 s) */
const LATE = 8, AHEAD = () => (SITE.chase!.roar?.back ?? 0) / 6.6      /* s earlier: with the roar his line begins some metres further back, and he comes past at the same moment */
/** the hunter begins 4 m further back than in the film: so it stays behind the young one */
const BACK = 4
/** the line of the hunter, whichever way it lies on this land: where its clip begins and which way it runs */
export function line(back = BACK + (SITE.chase!.roar?.back ?? 0)): { at: XZ; go: XZ } { const q = SITE.chase!.cast.rush, go: XZ = [-Math.sin(q.turn), -Math.cos(q.turn)]; return { at: [q.at[0] - go[0] * back, q.at[1] - go[1] * back], go } }
/** nobody walks into the way of a running Tyrannosaurus: while it comes, the visitor's steps towards its line get shorter over SLOW metres and end CLEAR metres before it. No wall and no push: he can turn, go back or along at any time. GUESS: how a frightened person hesitates */
const CLEAR = 6.5, SLOW = 5
/** metres beside the line and metres along it from the beginning */
function beside(x: number, z: number) { const { at, go } = line(), a = x - at[0], b = z - at[1]; return { off: Math.abs(a * go[1] - b * go[0]), on: a * go[0] + b * go[1] } }
/** the last whole strides of each track, first and last picture: their poses differ by at most .015 of a quaternion, so they can go round. turn: free line between the trunks behind the gap, radians */
const ON: Record<string, { a: number; b: number; turn: number; name?: string }> = { /** its walk at the lake, 1.23 m/s; worst bone .019 */ opening: { a: 321, b: 394, turn: 0, name: 'stroll' }, gap_sentry: { a: 456, b: 519, turn: -.28 }, gap_near: { a: 445, b: 513, turn: -.07 }, gap_lead: { a: 441, b: 462, turn: .17 } }
/** picture of `watch` (136 of them, 24 a second) where he begins to stand: 3.4 s later its round is through, and there the roar joins */ const WAIT = 54
/** radians between the open mouth and the visitor at the roar: 25 degrees */ const BESIDE = .38
export const HUNTER = 'rush1', HERD = ['gap_sentry', 'gap_near', 'gap_lead']
/** Astra's cues of the roar (out/astra/dino/roar/roar_cues.json `events`, packed into scene/roar.json by scripts/next/data.sh): state, picture from 1, degrees between the jaws */
let CALL: { state: RoarState; frame: number; gape: number }[] = []
/** adds the clips of another file of the same animal */
export function more(rig: Rig, b: Bin, shapes?: Rig['shapes']) {
  if (b.json.cues) CALL = b.json.cues
  if (JSON.stringify(b.json.bones) !== JSON.stringify(rig.bones)) throw Error('flight: other bones'); rig.add(b)
  if (shapes && rig.shapes) for (const n of shapes.names) if (!rig.shapes.names.includes(n)) { rig.shapes.names.push(n); for (const rows of Object.values(rig.shapes.clips)) for (const r of rows) r.push(0) }      // the roar brings the deep throat
  if (shapes && rig.shapes) for (const [n, rows] of Object.entries(shapes.clips)) { const to = rig.shapes.names.map(q => shapes.names.indexOf(q)); rig.shapes.clips[n] = rows.map(r => to.map(i => i < 0 ? 0 : r[i])) }      // the upper lip follows the jaw by itself (animal.ts)
  loops(rig)
}
/** makes movements that go round out of the last whole strides of those that are played once */
export function loops(rig: Rig) {
  for (const [n, { a, b: e, name = n + '_on' }] of Object.entries(ON)) { const c = rig.clips.get(n); if (!c || rig.clips.has(name)) continue; const w = rig.n * 4, m = c.moving.length * 4, k = (e - a) / c.fps; let l = 0; for (let i = a; i < e; i++) l += Math.hypot(c.root[i * 4 + 4] - c.root[i * 4], c.root[i * 4 + 6] - c.root[i * 4 + 2]); rig.clips.set(name, { ...c, name, kind: 'cycle', n: e - a, speed: l / k, q: c.q.subarray(a * w, e * w), slip: c.slip.subarray(a * m, e * m), root: c.root.subarray(a * 4, e * 4), feet: c.feet.subarray(a, e), level: c.level.subarray(a * 4, e * 4) } as Clip) }
}
type XZ3 = [number, number, number]
export class Flight {
  state: 'wait' | 'hush' | 'run' | 'after' | 'over' = 'wait'; T = 0; private stood = 0; private pace = 0; private last = NaN; private walk: WalkApi | null = null; private gone = new Set<string>(); private rest = 0; /** seconds the hunter has been out of sight after it has passed (N1) */ private out = 0; private beat = 0; private quiet = 0; private see = new THREE.Vector3; private cue = 0; private voice: { at: XZ3; dir: XZ3 } = { at: [0, 0, 0], dir: [0, 0, -1] }; /** the visitor stands where he would turn to or walk off: he runs straight on as before */ private tight = false
  constructor(private ctx: Ctx, private o: { get(id: string): Animal | undefined; hunter(at: [number, number, number]): Animal | null; remove(id: string): void; /** body and movement of the hunter are there */ ready(): boolean; /** the same animal is nowhere else, and it has had the time to come here */ free(): boolean }) {
    void ctx.ready('walk').then(s => { const w = this.walk = (s?.api as WalkApi) ?? null; w?.hold?.({ metre: SITE.chase!.metre, most: SITE.chase!.roar ? 68 : 52, look: () => this.point(), until: () => this.calm() }) })
    void ctx.ready('walk').then(s => (s?.api as WalkApi | undefined)?.animals?.(() => this.bar()))
    void ctx.ready('touch').then(async s => { const fell = (s?.api as any)?.fell; if (!fell) return; const P = ctx.world.places; for (const t of SITE.chase!.stands) { let best = -1, d = .6; for (let i = 0; i < P.n; i++) { const e = Math.hypot(P.x[i] - t.at[0], P.z[i] - t.at[1]); if (e < d && /_(thin|young|tree)_/.test(P.kinds[P.kind[i]])) { d = e; best = i } } if (best < 0) { console.warn('flight: no young tree at', t.at); continue } const L = line(), k = beside(t.at[0], t.at[1]).on; await fell.prepare({ place: best, push: L.go, line: [L.at[0] + L.go[0] * k, L.at[1] + L.go[1] * k], weak: t.how === 'snaps' ? .9 : .4, weakness: .6, how: t.how === 'snaps' ? 'snap' : 'tip' }) }
      await cues(ctx, fell, line(BACK).at) })
  }
  get started() { return this.state !== 'wait' && this.state !== 'hush' }
  /** what a person would look at now: the leading animal while all is quiet; when they run the nearest of the three; and from the first crack in the wood on the hunter (its clip: first trunk after 9.83 s) */
  point(): [number, number, number] { const h = this.o.get(HUNTER), T = this.T, v = this.ctx.visitor.position; if (h && this.started && T > LATE + .9 + 9.6) { const q = this.state === 'after' && h.clip.name !== 'stroll' ? Math.min(1, this.rest / 1.5) * 1.6 : 0; return [h.x - Math.sin(h.turn) * q, 2.2 + .07 * q, h.z - Math.cos(h.turn) * q] }      // when he stands: between chest and head
    let x = 0, z = 0, n = 0
    for (const id of HERD) { const a = this.o.get(id); if (!a) continue; const d = Math.hypot(a.x - v.x, a.z - v.z), w = this.started && T > 9 ? 1 / d ** 3 : id === 'gap_lead' ? 1 : .04; x += a.x * w; z += a.z * w; n += w } return n ? [x / n, 1.6, z / n] : [SITE.chase!.shift[0], 1.5, SITE.chase!.shift[1]] }
  /** how much of a body of 12 m that stands at the beginning of the line is hidden from the visitor by the land and by trunks alone, 0..1; shrubs and leaves hide still more */
  private hidden({ at, go } = line(), U = [-5, -3, -1, 1, 3, 5], up = [1, 2.1, 3.1]): number { const w = this.ctx.world, v = this.ctx.visitor.position, ey = w.height(v.x, v.z) + 1.62; let n = 0, all = 0
    for (const u of U) for (const h of up) { const x = at[0] + go[0] * u, z = at[1] + go[1] * u, y = w.height(x, z) + h, d = Math.hypot(x - v.x, z - v.z); all++
      for (let s = 1.5; s < d - 3; s += 1) { const k = s / d, a = v.x + (x - v.x) * k, b = v.z + (z - v.z) * k, c = ey + (y - ey) * k, g = w.height(a, b); if (g > c || w.solid(a, b, .55).some(o => o[3] > c - g && Math.abs((o[0] - v.x) * (z - v.z) - (o[1] - v.z) * (x - v.x)) / d < o[2])) { n++; break } } } return n / all }
  /** The hunter does not appear when the scene begins: it has been standing there in the wood since the visitor came near, and it is put there while nobody can see the place */
  private lurk() { if (this.o.get(HUNTER) || !this.o.ready() || !this.o.free()) return; const { at: [x, z] } = line(); if (this.view(x, z) && this.ctx.visitor.position.distanceTo(this.see.set(x, this.ctx.visitor.position.y, z)) < 55 && this.hidden() < .75) return; this.o.hunter([x, z, SITE.chase!.cast.rush.turn * 180 / Math.PI]) }
  /** the way of the hunter as a thing to stay away from: next to the visitor, until it has passed him */
  private bar(): Solid[] { if (!this.started || !SITE.chase) return []; const v = this.ctx.visitor.position, me = beside(v.x, v.z), H = this.o.get(HUNTER)
    // and nobody walks right up to him when he has stopped: 10 m, as at the lake
    if (H && (this.state === 'after' || beside(H.x, H.z).on > me.on + 9)) { /* he stands towards the visitor: 10 m from a point between hips and head, so the mouth stays more than 6 m away */ const c = this.state === 'after' && !this.tight && H.clip.name !== 'stroll' ? 2.2 : 0, x = H.x - Math.sin(H.turn) * c, z = H.z - Math.cos(H.turn) * c, off = Math.hypot(v.x - x, v.z - z), q = Math.max(0, Math.min(1, (off - 10) / SLOW)); return q >= 1 ? [] : [[x, z, Math.max(.1, off - 1.2 - 1.6 * q * (2 - q)), 4]] }
    if (this.state !== 'run' || me.on < -4) return []; const q = Math.max(0, Math.min(1, (me.off - CLEAR) / SLOW)); if (q >= 1) return []
    // walk/gait.ts takes speed away when less than 1.6 m of room are left beyond 1.2 m: the size of the circle is chosen so that the room is always the wanted share of that
    const { at, go } = line(); return [[at[0] + go[0] * me.on, at[1] + go[1] * me.on, Math.max(.1, me.off - 1.2 - 1.6 * q * (2 - q)), 4]] }
  /** when the guide walks on: the hunter has gone out of sight, or it has turned to go and has walked some metres. Nobody walks towards a Tyrannosaurus that stands there and looks about */
  private calm(): boolean { const H = this.o.get(HUNTER); return this.state === 'over' || this.out > 3 || this.started && this.T > LATE + (SITE.chase!.roar ? 56 : 40) || this.state === 'after' && (!H || H.clip.name === 'roar' && H.f > 440 || (H.clip.name === 'stroll' ? H.along > 4 : !SITE.chase!.leave && this.rest > 3)) }
  private go(s: Flight['state']) { this.state = s; this.ctx.events.emit('dash', { state: s as 'hush', time: this.T }) }
  private hush(q: number) { if (Math.abs(q - this.quiet) > .02) { this.quiet = q; this.ctx.events.emit('silence', { amount: q }) } }
  /** can the visitor see this place in his picture (without the trees in between)? */
  private view(x: number, z: number) { const c = this.ctx.camera; this.see.set(x, this.ctx.world.height(x, z) + 2, z).project(c); return this.see.z < 1 && Math.abs(this.see.x) < 1.25 && Math.abs(this.see.y) < 1.6 }
  update(dt: number) { if (dt <= 0 || this.state === 'over' || !this.walk) return; const C = SITE.chase!, v = this.ctx.visitor.position, m = this.walk.metre(), herd = HERD.map(id => this.o.get(id)), aside = Math.hypot(v.x - way(m)[0], v.z - way(m)[1]); if (this.last === this.last && Math.abs(m - this.last) < 3) this.pace += ((m - this.last) / dt - this.pace) * Math.min(1, dt * 1.5); this.last = m; this.stood = Math.abs(this.pace) < .15 ? this.stood + dt : 0
    const { at: [hx, hz] } = line(), off = beside(v.x, v.z).off
    if (this.state === 'wait') { if (m > C.metre - 26 && m < C.metre + 14 && herd.every(Boolean)) { this.T = -1; this.go('hush') } return }
    if (this.state === 'hush') { this.hush(Math.min(.8, this.quiet + dt * .12)); if (m < C.metre - 34 || m > C.metre + 25) { this.hush(0); this.state = 'wait'; if (!this.view(hx, hz)) this.o.remove(HUNTER); return } this.beat += dt; if (this.beat > .3) { this.beat = 0; this.lurk() }
      // on the guided walk the guide stops first, looks at the three for two seconds, then it begins. Who walks alone: 8 m before the best place, earlier for a faster visitor; or when he stands and looks at the three. Never without the hunter in its place (lurk), never while he stands near its line
      const d = C.metre - m, comes = this.walk.guided ? Math.abs(d) < 1.5 && this.stood > 2 : this.pace > .2 ? d < Math.max(8, Math.min(16, this.pace * 9)) && d > -7 : this.pace < -.2 ? d > -13 && d < 4 : (this.stood > 9 && d < 14 && d > -11); if (comes && this.o.get(HUNTER) && herd.every(Boolean) && aside < 11 && off > CLEAR) this.begin(); return }
    this.T += dt; const T = this.T, H = this.o.get(HUNTER); if (this.state === 'run') this.hush(Math.min(.95, this.quiet + dt * .3))
    for (const [i, id] of HERD.entries()) { const a = herd[i]; if (!a) continue; const on = ON[id]; if (a.clip.name === id && a.f >= on.b) { const own = C.cast[id]?.on, L: number[] = own ? own.flat() : []; let x = a.x, z = a.z; if (!own) for (let s = 0; s <= 40; s += 2) { L.push(x, z); const k = a.turn + on.turn * Math.min(1, (s + 1) / 8); x -= Math.sin(k) * 2; z -= Math.cos(k) * 2 } a.play(id + '_on', 0, a.f - on.b); a.go(Float32Array.from(L)); a.onEnd = () => this.gone.add(id) }
      if (a.clip.name === id + '_on' && (a.far > 64 || a.far > 45 && !this.view(a.x, a.z))) this.gone.add(id) }
    for (const id of this.gone) this.o.remove(id); this.gone.clear()
    if (H) H.gape = this.mouth(H)
    if (H?.clip.name === 'rush' && H.f > 300) this.out = H.far > 30 || !this.view(H.x, H.z) ? this.out + dt : 0
    // the hunter waits for its own clock, rushes, gives up and stands, looks about and gets its breath until nobody is there any more (behind it a thick trunk bars the straight way)
    if (H) { const late = LATE - AHEAD(), R = C.roar && CALL.length && H.rig.clips.has('roar') ? C.roar : null; if (H.clip.name === 'still' && T >= late && T < late + 5) { if (T > late + .9) { H.play('rush', .6, 0); if (R) H.bends = R.rush } } else if (H.clip.name === 'rush' && !H.over) { if (R && H.f < R.rush[0][0]) { this.tight = R.leave.some((p, i) => i < 8 && Math.hypot(v.x - p[0], v.z - p[1]) < (i ? 7.5 : 10.5)); H.bends = this.tight ? null : R.rush } } else if (H.clip.name === 'rush') { H.play('watch', 1.4, R ? WAIT : -1); this.rest = 0; this.go('after') } else if (this.state === 'after') { this.rest += dt; const off = C.leave; if (R && !this.tight) this.call(H, R); else if (off && H.clip.name !== 'stroll' && this.rest > 6) { H.play('stroll', 1.8); H.go(Float32Array.from(off.flat())) } else if (!off) { if (H.clip.name === 'watch' && H.laps > 1) H.play('still', 1.6); else if (H.clip.name === 'still' && H.laps > 5) H.play('watch', 1.6) } if (H.far > 48 && !this.view(H.x, H.z)) this.o.remove(HUNTER) } }
    if (this.state === 'after') { this.hush(Math.max(0, this.quiet - dt / 90)); if (this.quiet <= .02 && !this.o.get(HUNTER)) { this.hush(0); this.go('over') } } }
  /** does the visitor see his head: within 30 m, in the picture, not behind a trunk */
  private meets(H: Animal): boolean { const s = -Math.sin(H.turn), c = -Math.cos(H.turn); this.see.set(H.x + s * 4.4, H.y + 2.9, H.z + c * 4.4).project(this.ctx.camera); return H.far < 30 && this.see.z < 1 && Math.abs(this.see.x) < .85 && Math.abs(this.see.y) < .9 && this.hidden({ at: [H.x, H.z], go: [s, c] }, [3.6, 4.4, 5.2], [2.6, 3.2]) < .5 }
  /** he pants until the round of `watch` is through. If somebody is there who looks, he notices him and roars: the movement, its times and the mouth are Astra's; added is only that he turns his head up to 30 degrees further or less far, to where the visitor really stands. Otherwise he gets his breath for some seconds more and walks off */
  private call(H: Animal, R: NonNullable<NonNullable<typeof SITE.chase>['roar']>) { const v = this.ctx.visitor.position, up = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }, off = Float32Array.from(R.leave.flat())
    if (H.clip.name === 'watch') { if (H.laps > 0 && this.meets(H)) { H.play('roar', H.f < 1 ? 0 : .65, 0); H.bends = R.after; H.voice = this.voice; this.cue = 0 } else if (this.rest > 10) { H.play('stroll', 1.8); H.go(off) } return }
    if (H.clip.name !== 'roar') return; const m = this.voice.at, turn = (x: number, z: number) => { const a = Math.atan2(-(v.x - x), -(v.z - z)) - H.turn; return a - Math.PI * 2 * Math.round(a / (Math.PI * 2)) }, a = turn(H.x, H.z), b = turn(m[0], m[2]), only = (x: number) => Math.max(-.52, Math.min(.52, x)), f = H.f
    // twice the file looks 43 degrees to the right, at whoever is there: then the eyes rest on the visitor. At the roar itself (5 degrees to the right) the mouth points BESIDE degrees past him: he is meant, and the open jaw is still seen from the side
    const eyes = up(54, 80, f) * (1 - up(118, 150, f)) + up(196, 226, f) * (1 - up(240, 290, f)), roar = up(118, 150, f) * (1 - up(196, 226, f)); H.look = f < 292 ? [v.x, 0, v.z] : null; H.aim = a - eyes * only(b + .75) - roar * only(b + BESIDE + .09)
    for (; this.cue < CALL.length && CALL[this.cue].frame - 1 <= H.f; this.cue++) this.ctx.events.emit('roar', { state: CALL[this.cue].state, at: this.voice.at, dir: this.voice.dir, gape: CALL[this.cue].gape })
    if (H.over) { H.bends = null; H.look = null; H.aim = 0; H.play('stroll', 0, 0); H.go(off, along(off, [H.x, H.z])) } }
  /** degrees: shut while it creeps up and starts; open when it gains on the young one (pictures 200 to 300 of the rush); then it pants, 21 times a minute at first (Astra's breathing), slower with every minute. GUESS, all of it: birds and crocodiles pant with an open bill or mouth when they are hot (KNOWN), how a Tyrannosaurus held its jaws while running nobody knows */
  private mouth(H: Animal) { const up = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k) }; if (H.clip.name === 'rush') return 17 * up(185, 225, H.f) * (1 - .45 * up(300, 345, H.f)) + 1.5 * Math.sin(H.f / 24 * 2.2); if (this.state !== 'after' || H.clip.name === 'roar') return 0; const tired = Math.exp(-this.rest / 70); return ((4 + 6 * tired) + 3 * tired * Math.sin(this.rest * 6.283 * (.2 + .15 * tired))) * (SITE.chase!.roar && H.clip.name === 'watch' ? 1 - up(112, 130, H.f) : 1) }
  private begin() { this.T = 0; for (const id of HERD) { const a = this.o.get(id)!; a.look = null; a.play(id, .9, 0) } this.go('run') }
}
/* The hunter at the lake, the calm first meeting (site.json, ways.lake: he stands at its first point and walks along it afterwards). He stands at the north-west corner of the water, 26 m ahead of the station "in the light", 7 degrees beside the direction of the way, so an upright phone has him in the picture too, and looks out over the lake. When the visitor has had him in the picture for SEEN seconds, or comes nearer than SHY metres, or after PATIENCE seconds, he sets off along the shore, turns away and goes into the wood in the west. That he does not mind people is a GUESS: nobody ever hunted him.
   Event `trex1`: there = he stands there and the visitor comes near (once, about 40 m off) · seen = first time in the picture · walk = sets off · gone */
/** he stands across the trail 24 m ahead of metre STOP: here the guide waits, further on one would be too near */ const SEEN = 4, SHY = 15, PATIENCE = 90, STOP = 179
declare module '../core/types' { interface EventMap { trex1: { state: 'there' | 'seen' | 'walk' | 'gone' } } }
export class Lake {
  /** wait = stands at the water */ state: 'wait' | 'walk' | 'gone' = 'wait'; /** seconds since nobody can see it any more */ since = 0; private walk: WalkApi | null = null; private L = Float32Array.from(SITE.ways.lake!.flat()); private see = new THREE.Vector3; private hidden = 0; private air: { mist: number } | null = null; private mist = 1; private open = 0; private told = ''; private seen = 0; private there = 0; private turn = 0; private eyes = 0
  constructor(private ctx: Ctx, private o: { get(id: string): Animal | undefined; remove(id: string): void }) { const s = station('in the light'); void ctx.ready('air').then(q => { this.air = (q?.api as { mist: number }) ?? null }); void ctx.ready('walk').then(q => { const w = this.walk = (q?.api as WalkApi) ?? null; w?.animals?.(() => this.bar()); if (s) w?.hold?.({ metre: STOP, most: 45, look: () => { const a = this.o.get('trex1'); return a ? [a.x, 2.2, a.z] : [s.look[0], 1.5, s.look[1]] }, until: () => this.state === 'gone' || !this.o.get('trex1') || this.state === 'walk' && this.o.get('trex1')!.along > 27 }) }) }
  private tell(state: 'there' | 'seen' | 'walk' | 'gone') { if (this.told.includes(state)) return; this.told += state; this.ctx.events.emit('trex1', { state }) }
  private view(x: number, z: number, k = 1.2) { this.see.set(x, this.ctx.world.height(x, z) + 2, z).project(this.ctx.camera); return this.see.z < 1 && Math.abs(this.see.x) < k && Math.abs(this.see.y) < k + .3 }
  /** nobody walks right up to him: from 17 m on the steps get shorter, at 12 m he stands. No wall and no push, see Flight.bar */
  private bar(): Solid[] { const a = this.state === 'gone' ? undefined : this.o.get('trex1'); if (!a) return []; const v = this.ctx.visitor.position, off = Math.hypot(v.x - a.x, v.z - a.z), q = Math.max(0, Math.min(1, (off - 12) / SLOW)); return q >= 1 ? [] : [[a.x, a.z, Math.max(.1, off - 1.2 - 1.6 * q * (2 - q)), 4]] }
  /** a breath of air: for some seconds the low mist over the lake thins out and the hunter is seen from head to foot. 0..1 */
  private breath(k: number) { if (!this.air || this.ctx.query.has('nogap')) return; if (this.open <= 0) this.mist = this.air.mist; if (k > 0 || this.open > 0) this.air.mist = this.mist * (1 - .85 * k); this.open = k }
  private leave() { this.breath(0); this.o.remove('trex1'); this.state = 'gone'; this.since = 0; this.tell('gone') }
  /** what he looks at, one after the other: the far shore, the middle of the lake, the water before him, the left shore */
  private gaze(a: Animal, dt: number) { const W = this.ctx.world, l = SITE.lake; if (!l) return; if ((this.eyes -= dt) < 0) { this.eyes = 6 + 7 * Math.abs(Math.sin(++this.turn * 12.9898)); const s = Math.sin(a.turn), c = Math.cos(a.turn), q = this.turn % 4, p: XZ = q === 0 ? [a.x - s * 11 - c * 5, a.z - c * 11 + s * 5] : q === 1 ? l.middle : q === 2 ? [l.x[0] + (l.x[1] - l.x[0]) * .15, l.z[1]] : [l.x[0] + (l.x[1] - l.x[0]) * .55, l.z[0] + (l.z[1] - l.z[0]) * .35]; a.look = [p[0], q === 0 ? l.level : Math.max(W.height(p[0], p[1]), l.level) + 2, p[1]] } }
  update(dt: number) { if (dt <= 0 || !this.walk) return; if (this.state === 'gone') { this.since += dt; return } const a = this.o.get('trex1'), m = this.walk.metre(), v = this.ctx.visitor.position, w = way(m), S = STOP, up = (q: number) => { const c = Math.max(0, Math.min(1, q)); return c * c * (3 - 2 * c) }
    if (this.state === 'wait') { if (!a) { if (m > S + 20) this.leave(); return } this.gaze(a, dt); const off = Math.hypot(v.x - a.x, v.z - a.z), on = m > S - 14 && m < S + 40 && Math.hypot(v.x - w[0], v.z - w[1]) < 14; this.breath(on ? Math.min(1, this.open + dt / 4) : Math.max(0, this.open - dt / 4)); if (!on) return
      this.tell('there'); if (this.view(a.x, a.z, .9)) { this.tell('seen'); if (m > S - 5) this.seen += dt } if (m > S - 5) this.there += dt
      if (this.seen > SEEN || this.there > PATIENCE || off < SHY) { this.state = 'walk'; a.look = null; a.play('opening', .8, 130); this.tell('walk') } return }
    // picture 252 of the opening is one stride before the walk that goes round (321 to 394): from there on he can follow his line
    if (!a) return this.leave(); if (a.clip.name === 'opening' && a.f >= 252) { a.play('stroll', .35, a.f - 252); a.go(this.L, along(this.L, [a.x, a.z])) }
    if (a.clip.name === 'stroll' && a.along > 53) a.play('still', 1.4)      // only somebody who follows him sees this
    this.breath(a.clip.name === 'stroll' ? up((48 - a.along) / 8) : this.open); this.hidden = this.view(a.x, a.z) ? 0 : this.hidden + dt; if ((a.along > 44 || m > 205 /* a runner is here while he still walks at the lake: he must be gone before the chase can begin */) && this.hidden > 2 || a.far > 80 || a.clip.name === 'still' && a.far > 55) this.leave() }
}
