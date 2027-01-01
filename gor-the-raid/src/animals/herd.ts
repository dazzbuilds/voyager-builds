/* Who stands where. Places from the film and from docs/WALK.md (station 6, "Where the herds pass"): metres, x and z of the walk; turn 0 looks along -z, positive to the left.
   A herd of grown and young animals together: KNOWN for Edmontosaurus from bone beds of many ages. That they walk in file on a trail: GUESS, as large plant eaters do today. */
import { Animal } from './animal'
import { SITE, station, towards, way, type Scene, type XZ } from '../core/site'
export interface Member { id: string; /** the act counts the distance from here to the visitor, not from the animal */ cue?: [number, number]; /** name of the body in scripts/animals, edmonto if missing */ animal?: string; kind: 'adult' | 'young'; play: string; at?: [number, number, number]; /** metres behind the first on the trail */ behind?: number; tint: [number, number, number]; size?: number; /** which one of its kind, 0 the first: colour, size and dried mud from SKINS in skin.ts (Thescelosaurus has three) */ skin?: number; mud?: number; damp?: number; seed: number; /** where in its loop it starts, 0..1: no two of a herd step alike */ phase?: number; shapes?: number[]; /** goes through several movements by itself, see Act */ act?: 'bank' | 'browse' | 'tyrant' | 'stays'; /** its body is loaded with the group, but it comes later (flight.ts) */ later?: boolean; /** its bones are worked out from wishes (live.ts), not taken from clips */ live?: boolean }
/** animals of one place: loaded and alive while the visitor is nearer than `reach` metres to `at`, nearest place first. `waits`: stands in the wood on the trail until somebody is so near to `at` */
export interface Group { /** once the visitor was near and is this far off, the group goes for good */ until?: number; name: string; at: [number, number]; reach: number; waits?: number; /** drawn by lot with the others of this name, one per walk */ lot?: string; /** only on these walks, see scene() in core/site.ts */ walks?: Scene[]; /** more movement files, by animal: they are read together with its body */ clips?: Record<string, string>; members: Member[] }
/* tint times the middle of the baked skin = how much light a DRY skin gives back, all together: GREY .11, BROWN .11, DARK .09, PALE (young) .12, Triceratops .125 .12 .125, Tyrannosaurus as baked .12. Dry elephant about .15 to .25, wet or muddy .08 to .12 (RELATIVE, coordinator, from memory); the colour of these animals is unknown (GUESS). Wet skin comes out at half by itself. True colours first: what is too bright then is a matter of the exposure */
export const GREY: [number, number, number] = [0.84, 0.91, 1.02], BROWN: [number, number, number] = [0.98, 1.00, 1.06], DARK: [number, number, number] = [0.77, 0.81, 0.89], PALE: [number, number, number] = [1.38, 1.51, 1.73], PLAIN: [number, number, number] = [0.90, 0.89, 0.95], BARE: [number, number, number] = [1.15, 1.15, 1.15], OCHRE: [number, number, number] = [1.52, 1.52, 1.62], ASH: [number, number, number] = [1.42, 1.53, 1.82], CALF: [number, number, number] = [1.24, 1.38, 1.60]
/* Who appears where: docs/fauna/WHO.md, table 3. River sand held most hadrosaurs, flood plain mud most Triceratops (KNOWN); numbers, places and actions GUESS. Places of the bar from the film (out/layout.json) */
/* Places on the way and of single animals come from the land itself (core/site.ts, data/world/site.json), so they move with the next land. Only the bar is fixed: it belongs to the film. */
const deg = 180 / Math.PI, spot = (id: string) => SITE.places[id], herds = station('herds pass'), light = station('in the light'), giant = station('giant')
/** place and turn of a single animal: `aside` degrees to the right of looking at the visitor in the middle of the stretch from which it is seen */
const single = (id: string, aside: number): [number, number, number] => { const p = spot(id), at = p?.at ?? [0, 0], from = way(p?.seen ? (p.seen[0] + p.seen[1]) / 2 : p?.metre ?? 0); return [at[0], at[1], (p?.turn ?? towards(from, at) - aside / deg) * deg] }
const seen = (id: string, k = .5): XZ => { const p = spot(id); return way(p?.seen ? p.seen[0] + (p.seen[1] - p.seen[0]) * k : p?.metre ?? 0) }
const cast = (id: string, kind: 'adult' | 'young', play: string, tint: [number, number, number], seed: number, shapes?: number[]): Member => { const c = SITE.chase!.cast[id]; return { id, kind, play, at: [c.at[0], c.at[1], c.turn * deg], tint, seed, size: kind === 'young' ? c.size / .462 : c.size, mud: .8, damp: .4, shapes } }
export const GROUPS: Group[] = [
  { name: 'bar', at: [0, -42], reach: 112, members: [                                  // stations 1 and 15: 6 to 8 Edmontosaurus, 2 to 3 Triceratops
    { id: 'edmonto5', kind: 'adult', play: 'drink', at: [18.83, -33.03, 165], tint: DARK, seed: .21, size: .95, mud: 1, damp: .5, shapes: [1, 0] },
    { id: 'edmonto6', kind: 'adult', play: 'alert', at: [-14.42, -45.45, -46], tint: BROWN, seed: .71, size: .98, mud: .9, damp: .35, shapes: [0, 1] },
    { id: 'edmonto7', kind: 'young', play: 'young_stand', at: [-10.13, -37.83, -99.65], tint: PALE, seed: .44, mud: .6, damp: .4 },
    { id: 'edmonto8', kind: 'adult', play: 'stand', at: [-29.08, -53.81, -85.1], tint: GREY, seed: .93, mud: .9, damp: .5 },
    { id: 'edmonto9', kind: 'adult', play: 'drink', at: [9.4, -32.9, 196], tint: BROWN, seed: .37, size: .93, mud: 1, damp: .45, shapes: [.4, .3] },
    { id: 'edmonto10', kind: 'adult', play: 'feed', at: [10.6, -58.7, 8], tint: GREY, seed: .62, size: 1.02, mud: .8, damp: .3 },
    { id: 'edmonto11', kind: 'adult', play: 'stand', at: [-7, -59, -80], tint: DARK, seed: .08, size: .94, mud: .9, damp: .4, shapes: [.7, 0] },
    { id: 'trike1', animal: 'trike', kind: 'adult', play: 'walk', act: 'bank', at: [-1.82, -39.31, 152], tint: OCHRE, seed: .17, size: 1.09, mud: 1, damp: .5 }      /* comes to the water, waits, drinks, exactly where Astra's film has it (out/astra/dino/README.md) */,
    { id: 'trike2', animal: 'trike', kind: 'adult', play: 'stand', at: [4.6, -45.6, 62], tint: ASH, seed: .53, mud: .9, damp: .4 },
    { id: 'trike3', animal: 'trike', kind: 'young', play: 'young_stand', at: [3.2, -50.6, 75], tint: CALF, seed: .78, mud: .8, damp: .4 }] },
  { name: 'road', at: herds?.at ?? [0, 0], reach: 95, waits: 26, members: [                       // station 6: only Edmontosaurus, in file, past the visitor at 5 to 8 m
    { id: 'edmonto1', kind: 'adult', play: 'walk2', behind: 0, phase: 0, tint: GREY, seed: .13, mud: .85, damp: .5 },
    { id: 'edmonto2', kind: 'adult', play: 'walk', behind: 13.5, phase: .155, tint: BROWN, seed: .57, size: .94, mud: 1, damp: .35, shapes: [0, 1] },
    { id: 'edmonto3', kind: 'young', play: 'young_walk', behind: 21, phase: .43, tint: PALE, seed: .31, mud: .7, damp: .4 },
    { id: 'edmonto4', kind: 'adult', play: 'walk2', behind: 29, phase: .59, tint: DARK, seed: .83, size: .97, mud: .9, damp: .6, shapes: [1, 0] }] },
  // grown Triceratops, each by itself: one at its food beside the herd's trail, one between the lake and the river (animal_places.json of B8: trike_single_1 and _2)
  { name: 'wood', at: seen('trike_single_1', 0), reach: 48, members: [{ id: 'trike4', animal: 'trike', kind: 'adult', play: 'browse_reach', act: 'browse', at: single('trike_single_1', 43), tint: ASH, seed: .12, size: 1.01, mud: .9, damp: .5 }] },
  // the one between lake and river stands where the flight runs over: only on walks without the chase (animal_places.json: not_with)
  { name: 'pond', walks: ['calm', 'guest'], at: seen('trike_single_2', 0), reach: 48, members: [{ id: 'trike5', animal: 'trike', kind: 'adult', play: 'browse_reach', act: 'browse', at: single('trike_single_2', -60), tint: OCHRE, seed: .66, size: 1.03, mud: 1, damp: .5 }] },
  // the hunter strolls along the west shore of the lake, 60 to 38 m away, seen from metre 177 to 193, and goes into the wood (Lake in flight.ts moves it; way: site.json, ways.lake)
  ...(SITE.ways.lake ? [{ name: 'hunter', walks: ['story', 'calm', 'guest'] as Scene[], at: light?.at ?? [0, 0] as XZ, reach: 50, members: [{ id: 'trex1', animal: 'trex', kind: 'adult' as const, play: 'still', at: [...SITE.ways.lake[0], towards(SITE.ways.lake[0], SITE.ways.lake[1]) * deg] as [number, number, number], tint: PLAIN, seed: .4, mud: .8, damp: .4 }] }] : []),
  // the chase (flight.ts), on a first visit and on its own walks: three at the edge of the gap beside the fallen giant; the hunter comes when it begins
  ...(SITE.chase ? [{ name: 'flight', walks: ['story', 'chase'] as Scene[], at: way(SITE.chase.metre), reach: 64, clips: { edmonto: 'scene/gap', trex: 'scene/rush' }, members: [
    cast('gap_sentry', 'adult', 'stand', DARK, .27, [.6, 0]), cast('gap_near', 'young', 'young_stand', PALE, .52, undefined), cast('gap_lead', 'adult', 'feed', BROWN, .74, [0, .7]), { id: 'rush1', animal: 'trex', kind: 'adult' as const, play: 'still', at: [0, 0, 0] as [number, number, number], tint: PLAIN, seed: .4, mud: .8, damp: .4, later: true }] }] : []),
  // the rare guest on later walks (`walks`), 14 to 20 m away where on a first visit the herd stands: the undergrowth is trampled there, so it is really seen (scripts/next/guest_place.py). ?scene=guest shows it; ?guest=pachy the other one
  { name: 'ankylo', lot: 'guest', walks: ['guest'], at: spot('guest')?.at ?? [0, 0], reach: 62, members: [{ id: 'ankylo1', animal: 'ankylo', kind: 'adult', play: 'feed', act: 'stays', at: single('guest', 0), tint: BARE, seed: .4, mud: .7, damp: .3 }] },
  { name: 'pachy', lot: 'guest', walks: ['guest'], at: spot('guest')?.at ?? [0, 0], reach: 62, members: [{ id: 'pachy1', animal: 'pachy', kind: 'adult', play: 'feed', at: single('guest', 0), tint: BARE, seed: .4, mud: .5, damp: .3 }] }]
/** the trail of the herds (data/world/site.json, way 'road'), x and z of the walk in turn; they come out of the wood in the south-east, use the visitor's way for a few metres and go down to the bar */
export const TRAIL = new Float32Array((SITE.ways.road ?? [[0, 0], [0, -1]]).flat())

/* When something disturbs the herd on the road (a visitor who walks about, orders of src/behave): first the leader stops and raises the head, the mother 14 pictures later, the young one 7 pictures after her, as Astra's film has it (out/astra/dino/README.md); the last one 1.7 s after the leader. They watch, and go on one after the other. The order of alarm is a GUESS */
const CHAIN: [string, string, number, number][] = [['edmonto1', 'lead', 0, 0], ['edmonto2', 'family', 14 / 24, 1.1], ['edmonto3', 'young', 21 / 24, 1.5], ['edmonto4', 'family', 1.7, 2.6]]
export class Alarm {
  /** calm = walking, watch = standing and looking */ state: 'calm' | 'watch' = 'calm'; private t = 0; private quiet = 0; private todo: { a: Animal; clip: string; fade: number; at: number; until: number }[] = []
  constructor(private get: (id: string) => Animal | undefined) {}
  update(dt: number, alarmed: boolean, look: [number, number, number] | null) {
    this.t += dt; this.quiet = alarmed ? 0 : this.quiet + dt; const herd = CHAIN.map(c => [this.get(c[0]), c] as const)
    if (this.state === 'calm' && alarmed && herd[0][0]?.clip.kind === 'cycle') { this.state = 'watch'; this.t = 0; this.todo = herd.filter(([a]) => a && a.clip.kind === 'cycle').map(([a, c]) => ({ a: a!, clip: c[1] + '_notice', fade: .42, at: c[2], until: c[2] + (c[2] ? .35 : .9) })) }
    if (this.state === 'watch' && this.t > 12 && this.quiet > 5 && !this.todo.length) { this.state = 'calm'; this.t = 0; this.todo = herd.filter(([a]) => a?.way && a.clip.kind !== 'cycle').map(([a, c]) => ({ a: a!, clip: a!.home, fade: 1.1, at: c[3], until: c[3] })) }
    // a movement begins when the same feet are on the ground in both, or at the latest at `until`
    this.todo = this.todo.filter(q => { if (this.t < q.at) return true; const to = q.a.rig.clips.get(q.clip); if (!to) return false; const now = q.a.pose.down; if (to.kind === 'cycle') { q.a.play(q.clip, q.fade, Animal.meets(to, now, ((q.a.seed * 7.13) % 1) * to.n)); q.a.look = null; return false } if (to.feet[0] !== now && this.t < q.until) return true; q.a.play(q.clip, q.fade, 0); q.a.look = look; return false })
  }
}

/* What one animal does by itself for minutes, put together from Astra's pieces (out/astra/dino/README.md, "Game handoff"); how long each takes is drawn from its own number, so no two are alike.
   bank: comes, waits at the edge, drinks, lifts the head and swallows, stands, drinks again. browse: feeds; when somebody walks about within 60 m it stops chewing, turns the head and watches until it has been quiet for a while */
export class Act {
  private wait = 0; private rounds = 0; private n = 0; private calm = 9; private up = false
  constructor(private a: Animal, private what: 'bank' | 'browse' | 'tyrant' | 'stays') { if (what === 'browse') { a.aim = .74; this.wait = this.lot(18, 40) } else this.wait = this.lot(2, 7) }
  private lot(lo: number, hi: number) { const r = Math.sin((this.a.seed * 91.7 + ++this.n) * 78.233) * 43758.5453; return lo + (hi - lo) * (r - Math.floor(r)) }
  /** onLeft: the visitor stands on its left side */ update(dt: number, alarmed: boolean, far = 0, onLeft = false) {
    const a = this.a, now = a.clip.name, go = (n: string, fade = .6) => { a.play(n, fade) }; this.wait -= dt; this.calm = alarmed ? 0 : this.calm + dt
    if (this.what === 'tyrant') {      // one uncut piece of 30 s; before and after it stands. The holds are short and would show as loops, so it mostly rests at the last picture and only breathes, blinks and moves a little
      if (now === 'still') { if (far < 9) go('opening') } else if (now === 'opening') { if (a.over) { if (!this.up) { this.up = true; this.wait = this.lot(5, 12) } else if (this.wait < 0) { this.up = false; go('watch') } } } else if (a.laps > 0) { this.wait = this.lot(9, 20); this.up = true; a.play('opening', .8, 9999) }
    } else if (this.what === 'stays') {      // Ankylosaurus: feeds for minutes; once somebody comes near on its left, then it looks up, stands wider, brings the club round, and eats on (a reconstruction, GUESS). Never twice
      if (now === 'warn') { if (a.over) a.play('feed', .12, 0) } else if (!this.up && onLeft && far < 17.5) { this.up = true; a.play('warn', .85, 0) }
    } else if (this.what === 'bank') {
      if (now === 'walk') { if (a.laps > 0 && a.f >= 75) go('bank_arrive', .5) } else if (now === 'bank_arrive') { if (a.over) { go('bank_wait'); this.wait = this.lot(2, 7) } } else if (now === 'bank_wait') { if (this.wait < 0 && this.calm > 3) go('bank_drink') }
      else if (now === 'bank_lower') { if (a.over) { go('bank_sip'); this.rounds = Math.floor(this.lot(1, 4.99)) } } else if (now === 'bank_sip') { if (a.laps >= this.rounds || a.laps > 0 && alarmed) go('bank_lift') }
      else if (a.over) { if (!this.up) { this.up = true; this.wait = this.lot(4, 18) } else if (this.wait < 0 && this.calm > 3) { this.up = false; go('bank_lower', 1) } }
    } else if (now === 'browse_reach' || now === 'resume_browse') { if (a.over) { go('browse'); this.wait = this.lot(8, 30) } } else if (now === 'browse') { if (alarmed) go('notice_visitor') } else if (now === 'notice_visitor') { if (a.over) go('watch_visitor') } else if (now === 'watch_visitor' && a.laps > 1 && this.calm > this.lot(3, 9)) go('resume_browse')
  }
}
