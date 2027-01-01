import { bare as bareStep, loadSteps } from '../hook/steps'
import * as THREE from 'three'
import type { CreateSystem, EventMap } from '../core/types'
import type { AnimalsApi } from '../animals/api'
import type { Animal } from '../animals/animal'
import type { BehaveApi, TrunkHit } from '../behave/api'
import type { VisitorStep } from '../walk/api'
import '../touch/api'
import { gust } from '../touch/wind'
import { createMixer, air, type Mixer, type Play, type Voice } from './mixer'
import { nearest, waters, type Water } from './places'
import { WINTER, LAKE } from '../winter/land'
import type { SoundApi } from './api'
/* Owner W13. What is heard where and when. The files and their gains: scripts/sound/web_pack.py, docs/SOUND.md 10 to 13 (one loudness scale).
   Begins with the first touch. ?sound=off none at all. */
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, CONIFER = /elatides|glyptostrobus|metasequoia|redwood|sequoi|araucaria|conifer|cunningham/i, TREE = /_tree_|_thin_/
/** dB over the scale of SOUND.md, so that the roar stands about 6 dB over the loudest moment of the chase (set by measurement) */
const ROAR_DB = 6, FROGS = 4, BUGS = 3
/* Winter (the orcs' game): no insects, frogs, toads, crocodile, far calls, nest, leaves or dripping water; river, conifer wind (low), the animals and the hunter and breaking wood stay. The visitor's feet and breath are osound/'s */
const less = (n: string) => /trex/.test(n) ? -15 : /^step_(run|walk|felt)/.test(n) ? -6 : 0
const ASLEEP = /^(crickets|midges|drip_loop|drop|toad|firebellied|croc|far_call|anzu|wind_leaves|brush_leaves|shower_after)/
interface Runner { last: number; until: number; next: number; x: number; y: number; z: number }
interface Beast { air: number; sinks: boolean; breath: number; chew: number; drink: number; clip: string; until: number; along: number; rest: number; steps: number }
export const create: CreateSystem = async ctx => {
  const Q = ctx.query, ROAR = `roar${/^[123]$/.test(Q.get('roar') ?? '') ? Q.get('roar') : '3'}`; if (Q.get('sound') === 'off' || typeof AudioContext === 'undefined') return
  // places come from the walk's own data, so that a new land moves them. STAND-IN for the nest until it says where it is: station 0 is "behind the nest", 3 m from its middle towards what one looks at
  const stations = ctx.load.has('world/land.bin') ? await ctx.load.json<{ stations?: { name: string; at: [number, number]; look: [number, number] }[] }>('world/land.json', 'first').then(j => j.stations ?? []).catch(() => []) : [], start = stations.find(s => /nest/i.test(s.name)), big = stations.find(s => /very big/i.test(s.name))
  const NEST = { x: 0, z: 0, up: 1.3 }; if (start) { const dx = start.look[0] - start.at[0], dz = start.look[1] - start.at[1], l = Math.hypot(dx, dz) || 1; NEST.x = start.at[0] + 3 * dx / l; NEST.z = start.at[1] + 3 * dz / l }
  const light = stations.find(s => /in the light/i.test(s.name)), chaseAt = big ? new THREE.Vector3(big.at[0], ctx.world.height(...big.at), big.at[1]) : null
  const w = ctx.world, E = ctx.events, stats = { n: 0, ms: 0, worst: 0, events: 0, eventMs: 0 }
  let mx: Mixer | null = null, live: AudioContext | null = null, muted = false, on = false
  const ext = new Audio().canPlayType('audio/ogg; codecs="opus"') === 'probably' ? 'ogg' : 'm4a'
  if (ctx.load.has(`sound/first_${ext}.bin`)) void ctx.load.bin(`sound/first_${ext}`, 'soon').catch(() => {})      // on its way before the first touch
  // ---- the ear
  const look = new THREE.Vector3; let fx = 0, fz = -1, t = 0, since = 0
  const ear = () => { ctx.camera.getWorldDirection(look); const l = Math.hypot(look.x, look.z); if (l > .05) { fx = look.x / l; fz = look.z / l } }
  /** distance, left-right and how far behind, of a place */
  const at = (x: number, y: number, z: number) => { const e = ctx.camera.position, dx = x - e.x, dz = z - e.z, h = Math.hypot(dx, dz) || 1e-3, near = cl(h / 1.5); return { d: Math.hypot(dx, y - e.y, dz), pan: .85 * near * (dx * -fz + dz * fx) / h, behind: near * Math.max(0, -(dx * fx + dz * fz) / h) } }
  const from = (x: number, y: number, z: number, kind: string, o: Play = {}) => mx!.one(kind, { ...at(x, y, z), ...o })
  const file = (x: number, y: number, z: number, name: string, o: Play = {}) => mx!.play(name, { ...at(x, y, z), ...o })
  // ---- the wood holding its breath
  let asked = 0, mind = 0, hunt = 0, toadsUntil = 0; const quiet = () => Math.max(asked, mind, hunt)
  // ---- others
  let animals: AnimalsApi | null = null, behave: BehaveApi | null = null
  void ctx.ready('animals').then(s => { animals = (s?.api as AnimalsApi) ?? null }); void ctx.ready('behave').then(s => { behave = (s?.api as BehaveApi) ?? null }); 
  const beasts = new Map<string, Beast>(), beast = (id: string) => { let b = beasts.get(id); if (!b) beasts.set(id, b = { air: 0, sinks: false, breath: t + 2 + Math.random() * 10, chew: t + Math.random() * 3, drink: t + 3 + Math.random() * 8, clip: '', until: 0, along: 0, rest: 0, steps: 0 }); return b }
  const species = (id: string, kind = '') => /trex/.test(kind + id) ? 'trex' : /trike/.test(kind + id) ? 'trike' : /edmonto/.test(kind + id) ? 'edmonto' : ''
  /** where the mouth is: the jaw joint of the body, down at the food or the water while it takes it */
  const mouth = (a: Animal): [number, number, number] => { const i = a.rig.at('jaw') >= 0 ? a.rig.at('jaw') : a.rig.at('head'), J = a.rig.J, S = a.size, c = Math.cos(a.turn), s = Math.sin(a.turn), X = i < 0 ? 0 : J[i * 3] * S, Y = i < 0 ? 2 : J[i * 3 + 1] * S, Z = i < 0 ? -3 : J[i * 3 + 2] * S, n = a.clip?.name ?? ''; return [a.x + c * X + s * Z, a.y + (/drink|sip/.test(n) ? .15 : /feed/.test(n) ? .7 : Y), a.z - s * X + c * Z] }
  /** one voice per animal at a time, so none is ever doubled */
  const voice = (a: Animal, kind: string, o: Play = {}) => { const b = beast(a.id), now = mx!.ac.currentTime + (o.wait ?? 0); if (b.until > now) return null; const [x, y, z] = mouth(a), v = from(x, y, z, kind, { who: a.id, anchor: 'start', ...o }); if (v) b.until = v.end + .3; return v }
  // ---- falling wood
  const falls: { x: number; z: number; t: number; place: number; later: Voice[] }[] = []
  const fallAt = (x: number, z: number, place: number) => { for (let i = falls.length - 1; i >= 0; i--) if (t - falls[i].t > 30) falls.splice(i, 1); return falls.find(f => (place >= 0 && f.place === place) || Math.hypot(f.x - x, f.z - z) < 1.2) }
  const size = (strength: number) => strength > .7 ? '16cm' : strength > .4 ? '13cm' : '10cm'
  function trunk(h: TrunkHit) {
    void mx!.bundle('chase'); const y = w.height(h.x, h.z), cm = h.cm >= 15 ? '16cm' : h.cm >= 11.5 ? '13cm' : '10cm', f = { x: h.x, z: h.z, t, place: h.place, later: [] as Voice[] }; falls.push(f)
    const keep = (v: Voice | null) => { if (v) f.later.push(v) }
    from(h.x, y + Math.max(.4, h.at), h.z, `wood_bend_${cm}`, { anchor: 'start' }); from(h.x, y + 3, h.z, 'brush_leaves', { db: -6 })
    if (h.how !== 'bend') { keep(from(h.x, y + Math.max(.4, h.at), h.z, `wood_${h.how === 'tip' ? 'tip' : 'snap'}_${cm}`, { anchor: 'hit', wait: .26 })); keep(from(h.x, y + 3, h.z, 'wood_rush', { anchor: 'start', wait: .4 })); keep(from(h.x, y + .2, h.z, `wood_thud_${cm}`, { anchor: 'hit', wait: 2.3 })) }
    from(h.x, y + 3, h.z, 'shower_after', { anchor: 'start', wait: 1.1 })
  }
  function timber(e: EventMap['timber']) {
    void mx!.bundle('chase'); const p = e.position, cm = size(e.strength); let f = fallAt(p.x, p.z, e.place)
    if (e.kind === 'crack') { if (f) for (const v of f.later) mx!.stop(v, .02); else { f = { x: p.x, z: p.z, t, place: e.place, later: [] }; falls.push(f) } f.later = []; f.t = t
      from(p.x, p.y, p.z, `wood_snap_${cm}`, { anchor: 'hit', db: e.cm >= 8 ? 5 : 0 }); const r = from(p.x, p.y + 3, p.z, 'wood_rush', { anchor: 'start', wait: .25 }); if (r) f.later.push(r) }
    else if (e.kind === 'tear') from(p.x, p.y, p.z, `wood_tip_${cm}`, { anchor: 'start', db: -4 })
    else if (e.kind === 'thud') { from(p.x, p.y, p.z, `wood_thud_${cm}`, { anchor: 'hit' }); from(p.x, p.y + 1, p.z, 'shower_after', { anchor: 'start', wait: .35 }); from(p.x, p.y, p.z, 'mud_clods', { anchor: 'start', wait: .1, db: -6 }) }
    else from(p.x, p.y, p.z, 'brush_leaves', { db: -4 })
  }
  // ---- the visitor's own feet
  let feet = -9, fx0 = 0, fz0 = 0
  function ownStep(e: VisitorStep) {
    // winter: osound/ has the feet in snow and on ice (the old ones only while its files are not there); the open river still splashes
    if (WINTER && !(e.inWater || e.depth > .015) && ctx.load.has('osound/step_snow_1.ogg')) return
    const g = e.inWater || e.depth > .015 ? 'water' : e.ground === 'wood' ? 'wood' : e.ground === 'sand' ? 'sand' : e.ground === 'mud' || e.ground === 'swamp' ? 'mud' : e.ground === 'path' && e.wet > .45 ? 'mud' : 'litter'
    feet = t; fx0 = e.position.x; fz0 = e.position.z
    /* K-hook: the bare-foot steps (walk-team/G-steps), the user's choice of 26 Dec, 4 dB under the level of the old ones; the old ones only until they are there */
    loadSteps(mx!)
    const o: Play = { d: undefined, pan: .12 * (e.side || 1), db: cl(((e.force ?? .5) - .5) * 5, -3, 2.5) - (e.foot === 'crawl' ? 8 : 0) + 6 /* 26 Dec: they were silent until now; heard under the breath */, bus: 'own', who: 'visitor', rate: .95 + Math.random() * .1 }
    const name = bareStep(g, ctx.visitor.speed >= 2.6, e.side || 1); /* R-run cure: a file is played by its name; one() looks for name_1 and found nothing, so the bare steps were silent */ if (name) mx!.play(name, o); else mx!.one(`me_${g}`, o)
  }
  // ---- feet of animals
  function beastStep(e: EventMap['step']) {
    const x = e.position.x, z = e.position.z, y = e.position.y, a = animals?.get(e.who), sp = species(e.who, a?.kind), young = /young/.test((a?.kind ?? '') + e.who), b = beast(e.who)
    const F = e as EventMap['step'] & { run?: boolean; push?: number }, running = F.run ?? /run|dash|jog/.test(a?.clip?.name ?? ''), where = at(x, y, z); if (where.d > 90) return
    const G = w.ground(x, z), ground = G.mud * G.wet > .3 || G.swamp > .4 ? 'mud' : G.sand > .5 ? 'sand' : 'litter', hand = /hand/i.test(e.foot)
    const o: Play = { ...where, feet: true, who: e.who, anchor: 'on', /* K-hook: the hunter's step arrives with the speed of sound */ wait: sp === 'trex' ? where.d / 348 : 0 }, soft = ground === 'sand' ? -2 : ground === 'litter' ? -1 : 0
    /** against the usual load on one foot of this kind */
    const heavy = (usual: number) => cl(10 * Math.log10(Math.max(1, e.weight) / usual), -9, 4)
    if (e.inWater && !(WINTER && x > LAKE.x0 && x < LAKE.x1 && z > LAKE.z0)) mx!.one('splash_run', { ...o, db: (running ? 0 : -9) + heavy(2500) })
    if (!sp) { mx!.one('step_run_small_litter', { ...o, db: heavy(12) }); return }
    if (running) { void mx!.bundle('chase')
      if (sp === 'trex') { mx!.one(`step_run_trex_${ground}`, { ...o, db: cl(10 * Math.log10(F.push ?? 1), 0, 2) }); const r = runners.get(e.who); if (!r || r.until) runners.set(e.who, { last: t, until: 0, next: 0, x, y, z }); else { r.last = t; r.x = x; r.y = y; r.z = z } } else if (young) mx!.one('step_run_young', o); else if (sp === 'edmonto' && /run|dash/.test(a?.clip?.name ?? 'run')) mx!.one(`step_run_edmonto_${ground}`, o); else mx!.one('step_run_edmonto_slow', o)
      if (ground === 'mud' && where.d < 25) mx!.one('mud_clods', { ...where, anchor: 'start', wait: 1, who: e.who })
      if (++b.steps % 2 === 0 && a && !runners.get(e.who)?.until && !young && sp !== 'trike') voice(a, `breath_run_${sp}`) }
    else {
      const kind = sp === 'trex' ? 'step_walk_trex' : sp === 'trike' ? 'step_walk_trike' : hand ? 'step_walk_edmonto_hand' : 'step_walk_edmonto'
      mx!.one(kind, { ...o, db: (e.who === 'trex1' && stride ? (stride = 0, 3) : 0) + soft + (young ? -7 : heavy(sp === 'trex' ? 8000 : hand ? 450 : sp === 'trike' ? 2500 : 2600)), rate: young ? 1.3 : .96 + Math.random() * .08 })
      if (!young && !hand && where.d < 15) mx!.one('step_felt', { ...o, db: -1.2 * Math.max(0, where.d - 5), dry: true }) }
  }
  /** a running foot comes up out of wet ground */
  function lift(e: { who: string; position: THREE.Vector3; run?: boolean; weight: number }) {
    if (!e.run || e.weight < 1500) return; const p = e.position, G = w.ground(p.x, p.z); if (G.mud * G.wet < .2 && G.swamp < .3) return
    const s = at(p.x, p.y, p.z); if (s.d < 45) from(p.x, p.y, p.z, 'suck', { anchor: 'start', who: e.who, rate: .92 + Math.random() * .16 }) }
  // ---- the nest
  let noticed = false, her = 0, nestNext = 3, breathNext = 6, warned = -20, eggs = 22, born = 0
  const nest = () => { const v = ctx.visitor.position; return Math.hypot(v.x - NEST.x, v.z - NEST.z) }
  // L1, 24 Dec: she lives now (event 'nest': what she begins, where her head is). Her sounds come from what she does; the distances below stay only for the page with her old clip
  const mum = { live: false, what: '', x: NEST.x, y: 0, z: NEST.z, again: 0 }
  const anzu = (name: string, o: Play = {}) => { const now = mx!.ac.currentTime + (o.wait ?? 0); if (her > now) return; const v = from(mum.x, mum.live ? mum.y : w.height(NEST.x, NEST.z) + NEST.up, mum.z, name, { bus: 'her', who: 'anzu', anchor: 'start', ...o }); if (v) her = v.end + .2 }
  function does(e: { what: string; before: string; at: { x: number; y: number; z: number } }) { mum.live = true; mum.what = e.what; mum.x = e.at.x; mum.y = e.at.y; mum.z = e.at.z; if (!on || nest() > 40) return; mum.again = t + 5 + Math.random() * 4
    if (e.what === 'tend') { if (nest() < 14) { anzu('anzu_eggs_turn'); anzu('anzu_eggs_touch', { wait: 2.3 }); anzu('anzu_murmur', { wait: 3.2 }) } }
    else if (e.what === 'flat') { her = 0; anzu('anzu_breath') } else if (e.what === 'rise') { her = 0; anzu('anzu_feathers_shake') } else if (e.what === 'threaten') { her = 0; anzu('anzu_hiss') } else if (e.what === 'rush') { her = 0; anzu('anzu_feathers_shake') } else if (e.what === 'settle') { anzu('anzu_feathers_settle'); anzu('anzu_nest_litter', { wait: 1.4 }) } }
  function notice() { if (noticed || !on || WINTER) return; noticed = true; mx!.duck(14, .55, 2.6); anzu('anzu_hum', { wait: .75 }); breathNext = t + 5 }
  // ---- the meeting at the lake (W10's event 'trex1': there, seen, walk, gone). He stands ahead and looks over the water: nothing has to turn a head. 'there': frogs and insects near him fall silent; a slow deep breath and water
  // dripping from his mouth, from where he is. 'walk': one heavy step. The frogs come back about 20 s after 'gone'. No voice, no music. GUESS in all of it: the silence, how loud breath and drops carry 26 m
  let shy = -1e9, shyX = 0, shyZ = 0, meeting = false, sighs = 0, sighAt = 0, stride = 0, todo: { at: number; f: () => void }[] = []
  const soon = (sec: number, f: () => void) => todo.push({ at: t + sec, f })
  const hunter = () => { const a = animals?.get('trex1'); return a ? { a, x: a.x, z: a.z } : { a: null, x: light?.look[0] ?? shyX, z: light?.look[1] ?? shyZ } }
  function sigh() {
    ear(); const h = hunter(), p: [number, number, number] = h.a ? mouth(h.a) : [h.x, w.height(h.x, h.z) + 2.8, h.z]
    from(...p, 'trex_breath', { anchor: 'start', who: 'trex1', rate: .84, db: 22 })
    for (let i = 0; i < 16; i++) from(p[0] + (Math.random() - .5) * .5, w.height(h.x, h.z) + .2, p[2] + (Math.random() - .5) * .5, 'drop', { wait: 1.6 + i * .17 + Math.random() * .12, g: -1 - i * .35, anchor: 'on', rate: .65 + Math.random() * .45, who: 'trex1' })
  }
  function meet(state: 'there' | 'seen' | 'walk' | 'gone') {
    if (!mx) return; const h = hunter(); since = .1
    if (state === 'there') { if (meeting) return; meeting = true; shyX = h.x; shyZ = h.z; shy = t + 150; sighs = 2; sighAt = t + 3; void mx.bundle('animals') }
    else if (state === 'walk') { sighs = 0; stride = t + 2.2 }
    else if (state === 'gone') { meeting = false; sighs = 0; stride = 0; if (t < shy) shy = t + 20 }
  }
  function meeting_() {
    if (sighs && t >= sighAt && mx!.ready('animals')) { sighs--; sighAt = t + 7.5; sigh() }
    // one heavy step: his own first footfall if it comes, else one from where he stands
    if (stride && t >= stride) { stride = 0; ear(); const h = hunter(); from(h.x, w.height(h.x, h.z) + .2, h.z, 'step_walk_trex', { anchor: 'on', who: 'trex1', db: 2 }) }
  }
  // ---- shorebirds (L5's 'flush' {position, to}) and turtles (L4's 'splash' with who 'turtle'). All that is heard of them is a GUESS
  let birds = false, froze = false
  void ctx.ready('birds').then(s => { birds = !!s })
  /** a sudden whirr of five pairs of wings and four thin alarm calls that go with the flock out over the lake and fade. For effect: its level does not fall with the way (only its side follows the flock) */
  function flush(a: THREE.Vector3, b: THREE.Vector3) {
    mx!.duck(14, 2.4, 2)                    // the lake stays still for it
    const go = (sec: number, name: string, level: number) => soon(sec, () => { ear(); const u = sec / 2.6, s = at(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, a.z + (b.z - a.z) * u); mx!.play(name, { pan: cl(s.pan + .45 - .95 * u, -.9, .9), db: level - 5 - 6 * Math.min(1.5, u), bus: 'own', anchor: 'start', who: 'shorebird', rate: .96 + Math.random() * .08 }) })
    for (let i = 0; i < 5; i++) go(i * .055 + Math.random() * .03, `whirr_${i + 1}`, -2 - i * .7)
    ;[.12, .55, 1.15, 2.0].forEach((sec, i) => go(sec, `shore_call_${1 + (i * 2) % 5}`, -2 - i))
  }
  /** the freeze before they go: one second of nothing. L5 sends 'stiffen' the moment they stand stock still, wherever that is (N1 for W13, 24 Dec) */
  function freeze() { froze = true; mx?.duck(60, 1.2, .5) }
  function turtle(e: { position: THREE.Vector3; who?: string; kg?: number }) {
    if (e.who !== 'turtle') return; const p = e.position, kg = e.kg ?? 4, o: Play = { anchor: 'start', who: 'turtle', rate: (4 / kg) ** .18 * (.95 + Math.random() * .1), db: 7 * Math.log10(kg / 4) - 8 }
    from(p.x, p.y, p.z, 'turtle_scrape', o); from(p.x, p.y, p.z, 'turtle_plop', { ...o, wait: .3 + Math.random() * .08 })
  }
  // ---- the one roar of the walk (docs/ROAR.md, W10's event 'roar'): the wood goes silent, breath in, scream and body from the mouth, low rest, breath out; the far bank answers; then the ears are dull. GUESS in all of it
  let hushAt = 1e9, backAt = -1e9, scream: Voice | null = null, roared = -1e9
  /** birds, frogs and insects are away: from the roar's 'notice' until 25 s after its breath out */ const gone = () => t >= hushAt && t < backAt
  function roarIs(e: EventMap['roar']) { if (e.run) return /* the calls of his charge: rage/ */
    void mx!.bundle(ROAR); const [x, y, z] = e.at, ex = ctx.camera.position, dx = ex.x - x, dy = ex.y - y, dz = ex.z - z
    const facing = (e.dir[0] * dx + e.dir[1] * dy + e.dir[2] * dz) / ((Math.hypot(dx, dy, dz) || 1) * (Math.hypot(...e.dir) || 1)), off = -2.5 * (1 - facing)      // loudest where the mouth points
    const say = (name: string, o: Play = {}) => file(x, y, z, name, { bus: 'roar', anchor: 'start', dry: true, who: 'rush1', ...o })
    if (e.state === 'notice') { hushAt = t; backAt = t + 45; since = .1; runners.clear(); if (animals) for (const a of animals.list) if (species(a.id, a.kind) === 'trex') { const b = beast(a.id); b.breath = t + 25; b.until = mx!.ac.currentTime + 14 } }
    else if (e.state === 'in') { if (!gone()) { hushAt = t; backAt = t + 40 } say('roar_breath_in', { db: off }) }
    else if (e.state === 'open') { if (t - roared < 20) return; roared = t; scream = mx!.sounds.has('rage_roar') ? say('rage_roar', { db: off / 2 + ROAR_DB + 3 }) /* the user's own choice, 26 Dec: high at first, then deep */ : say('roar_scream', { db: off + ROAR_DB }); if (!mx!.sounds.has('rage_roar')) say('roar_body', { db: off / 2 + ROAR_DB })
      // the far bank, a moment later: from the river
      const r = bodies?.[0]; let pan = 0; if (r) { const [, X, Z] = nearest(r, ex.x, ex.z); pan = at(X, ex.y, Z).pan }
      mx!.play('roar_echo', { bus: 'roar', anchor: 'start', wait: .61, pan, db: ROAR_DB - 4, who: 'echo', dry: true }) }
    else if (e.state === 'peak') mx!.deaf(7, 1100, 1.0, 1.2, 2.6)
    else if (e.state === 'close') { if (scream && scream.end > mx!.ac.currentTime + .1) mx!.stop(scream, .5) }
    else { say('roar_breath_out', { db: off }); backAt = t + 25 }
  }
  // ---- running feet: heavy steps, the mud letting go, and the panting when it is over
  const runners = new Map<string, Runner>()
  function pant() {
    for (const [who, r] of runners) {
      if (t - r.last < 1 || t > r.until && r.until) { if (r.until && t > r.until) runners.delete(who); continue }
      if (!r.until) { r.until = t + 9; r.next = t }
      if (t < r.next) continue; const a = animals?.get(who), u = 1 - (r.until - t) / 9, [x, y, z] = a ? mouth(a) : [r.x, r.y + 2.6, r.z]
      const b = beast(who); b.breath = r.until + 6; r.next = t + 1.35 + 1.1 * u; ear(); const v = from(x, y, z, 'breath_run_trex', { who, anchor: 'start', db: 8 - 5 * u }); if (v) b.until = v.end }
  }
  // ---- water, wind, insects
  /** metre of the way next to a place */
  const metre = (x: number, z: number) => { const P = w.walk; let l = 0, best = 1e9, at_ = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], dx = P[i].x - a.x, dz = P[i].z - a.z, n = Math.hypot(dx, dz) || 1e-6, k = cl(((x - a.x) * dx + (z - a.z) * dz) / n / n), d = Math.hypot(x - a.x - dx * k, z - a.z - dz * k); if (d < best) { best = d; at_ = l + k * n } l += n } return at_ }
  let bodies: Water[] | null = null, conifers = 0, open = .5, wet = .5, toadSpots: { x: number; z: number; next: number; every: number; k: number }[] = [], croc = 35, bird = 210, slow = 0
  const P = w.places
  function beds() {
    const M = mx!, v = ctx.visitor.position, x = v.x, z = v.z, q = quiet(), wind = Math.min(WINTER ? .38 : 9, gust(x, z, ctx.time, 12) * (ctx.shared.uWind.value as number)) // (the blizzard has its own sound: osound)
    if (!M.ready('bed')) return
    if (!bodies) { bodies = waters(w); let k = 0; for (const p of bodies.slice(1)) { if (p.area < 150 || p.area > 20000) continue; for (let i = 0; i < 4 && toadSpots.length < 6; i++) { const j = 2 * Math.floor(((k++ * .381966) % 1) * p.shore.length / 2); toadSpots.push({ x: p.shore[j], z: p.shore[j + 1], next: 2 + Math.random() * 6, every: 2.2 + Math.random() * 3, k: 1 + (k % 5) }) } } }
    if ((slow -= .1) <= 0) { slow = .6; let trees = 0, cone = 0, sky = 0, damp = 0; w.near(x, z, 16, i => { const n = P.kinds[P.kind[i]]; if (TREE.test(n) && Math.hypot(P.x[i] - x, P.z[i] - z) < 16) { trees++; if (CONIFER.test(n)) cone++ } }); for (let i = 0; i < 9; i++) { const G = w.ground(x + (i % 3 - 1) * 5, z + (((i / 3) | 0) - 1) * 5); sky += G.sky / 9; damp += Math.max(G.swamp, G.wet) / 9 } conifers = trees ? cone / trees : 0; open = sky; wet = damp }
    // round the lake (metres 125 to 200) the still misty morning: wind and water nearly absent, so that the frogs are what one hears, and their silence is felt
    const m = metre(x, z), still_ = cl((m - 113) / 12) * cl((212 - m) / 12), calm = -16 * still_
    const loop = (name: string, level: number | null, pan = 0, lp = 15000, tau?: number) => M.loop(name, level === null ? null : level + (/wind_|lapping|stream|water_edge/.test(name) ? calm : /drip/.test(name) ? calm * .6 : /firebellied/.test(name) ? FROGS * still_ : /crickets|midges/.test(name) ? BUGS * still_ : 0), pan, lp, tau), g = (name: string) => M.sounds.get(name)?.info.g ?? -60, amp = (a: number) => 20 * Math.log10(Math.max(1e-3, a))
    // water: each from its own direction, quieter and duller with the way to it
    const river = bodies[0]; let pond: [number, number, number] | null = null, pd = 1e9
    for (const p of bodies.slice(1)) { if (p.area < 60) continue; const n = nearest(p, x, z); if (n[0] < pd) { pd = n[0]; pond = n } }
    if (river) { const [d, X, Z] = nearest(river, x, z), s = at(X, v.y, Z), pan = s.pan * cl(d / 6)
      loop('lapping_loop', d < 70 ? g('lapping_loop') - 17 * Math.log10(Math.max(d, 6) / 6) : null, pan, air(d * .6))
      loop('stream_far_loop', g('stream_far_loop') + 2 - 9 * Math.log10(Math.max(d, 25) / 25) - (d < 12 ? 6 : 0), pan * .7, air(d * .4)) }
    if (pond) { const s = at(pond[1], v.y, pond[2]); loop('water_edge_loop', pd < 30 ? g('water_edge_loop') - 2 - 20 * Math.log10(Math.max(pd, 4) / 4) : null, s.pan * cl(pd / 4), air(pd)); loop('firebellied_loop', pd < 55 && q < .3 && t > toadsUntil && t >= shy && !gone() ? g('firebellied_loop') - 16 * Math.log10(Math.max(pd, 7) / 7) : null, s.pan, air(pd * .7), gone() ? .12 : t < shy ? .3 : undefined) }
    else { loop('water_edge_loop', null); loop('firebellied_loop', null) }
    // the same gusts that move the leaves
    const canopy = 1 - open, leaves = .25 + 1.5 * wind
    loop('wind_leaves_loop', wind > .22 ? g('wind_leaves_loop') + amp(leaves * (.45 + .75 * canopy)) * 1.2 + amp(cl((wind - .22) / .25)) : null)
    loop('wind_leaves_calm_loop', g('wind_leaves_calm_loop') + amp(.6 + .6 * canopy) + 2 * wind)
    loop('wind_conifers_loop', conifers > .06 || open > .75 ? g('wind_conifers_loop') + amp(cl(conifers * 2.2 + (open - .6), .1, 1.2) * (.3 + 1.3 * wind)) - (WINTER ? 8 : 0) : null)
    // small things, by habitat and light; still when the wood holds its breath
    const still = -45 * cl((q - .35) / .35) - (t < shy ? 24 : 0) - (gone() ? 90 : 0), quick = gone() ? .12 : t < shy ? .3 : undefined
    loop('crickets_far_loop', g('crickets_far_loop') - 3 + amp(cl(open * 1.3, .15, 1)) + still, 0, 15000, quick)
    loop('midges_loop', wet > .25 && open < .85 ? g('midges_loop') + amp(cl((wet - .25) * 2) * cl(1.2 - open)) + still : null, 0, 15000, quick)
    loop('drip_loop', wet > .2 && canopy > .25 ? g('drip_loop') + amp(cl(canopy * 1.4) * cl(wet * 1.6)) - 11 * q : null)
    // single voices of the place
    for (const s of toadSpots) if ((s.next -= .1) < 0) { s.next = s.every * (.8 + .5 * Math.random()); const d = Math.hypot(s.x - x, s.z - z); if (d < 45 && t > toadsUntil && t >= shy && !gone() && t >= backAt + 8 * cl(1 - d / 40) && q < .3 + .1 * d / 10) file(s.x, w.height(s.x, s.z), s.z, `toad_real_${s.k}`, { anchor: 'start' }) }
    if (river && !gone() && ((croc -= .1) < 0 || (bird -= .1) < 0)) { const [d, X, Z] = nearest(river, x, z), away = Math.hypot(X - x, Z - z) || 1, far = Math.max(95, d + 60), FX = x + (X - x) / away * far, FZ = z + (Z - z) / away * far
      // STAND-IN: no crocodile and no bird on the far bank yet. Once, three bellows over the mist (SOUND.md 6, moment 8)
      if (croc < 0) { croc = 1e9; if (q < .2) for (let i = 0; i < 3; i++) file(FX, 1, FZ, `croc_bellow_${i + 1}`, { wait: i * 4.4, anchor: 'start', who: 'croc' }) }
      if (bird < 0) { bird = 240 + Math.random() * 200; if (q < .2) from(FX, 2, FZ, 'far_call', { anchor: 'start' }) } }
  }
  function lives() {
    const M = mx!, q = quiet()
    pant()
    meeting_()
    // the nest
    const n = nest(), now = t - born
    if (!mum.live && !noticed && now > 4.1 && n < 6.5) notice()      // STAND-IN until her motion sends 'notice': the film's still moment comes 4.1 s in
    if (n < 30 && t > nestNext) { nestNext = t + 7 + Math.random() * 12; if (n < 12 && !/rush|return|threaten|rise/.test(mum.what)) anzu(Math.random() < .5 ? 'anzu_feathers_settle' : 'anzu_nest_litter') }
    if (noticed && n < 6 && t > breathNext) { breathNext = t + 6 + Math.random() * 6; anzu('anzu_breath') }
    if (!mum.live && noticed && n < 6 && (eggs -= .1) < 0) { eggs = 70; anzu('anzu_eggs_turn'); anzu('anzu_eggs_touch', { wait: 2.3 }); anzu('anzu_murmur', { wait: 3.2 }) }
    if (mum.live && mum.what === 'threaten' && t > mum.again) { mum.again = t + 5 + Math.random() * 5; if (Math.random() < .5) anzu('anzu_hiss'); else { anzu('anzu_clap'); anzu('anzu_clap', { wait: .5 }) } }
    if (!mum.live && n < 3 && t - warned > 7) { warned = t; her = 0; if (n < 1.3) anzu('anzu_hiss'); else if (n < 1.9) { anzu('anzu_clap'); anzu('anzu_clap', { wait: .5 }) } else anzu('anzu_hum') }
    if (!animals?.list.length) return
    if (M.ready('animals')) for (const a of animals.list) {
      const b = beast(a.id), sp = species(a.id, a.kind), clip = a.clip?.name ?? '', moved = a.along - b.along; b.along = a.along
      const d = Math.hypot(a.x - ctx.visitor.position.x, a.z - ctx.visitor.position.z); if (!sp || d > 70) { b.clip = clip; continue }
      const young = /young/.test(a.kind)
      if (clip !== b.clip && b.clip) {
        if (/notice/.test(clip) && (/lead|passerby|visitor/.test(clip) || sp === 'trike')) voice(a, sp === 'trike' ? 'trike_snort' : 'edmonto_snort')
        else if (clip === 'watch_visitor') voice(a, 'trike_grumble', { wait: .8 })
        else if (clip === 'bank_lift') { const [x, y, z] = mouth(a); for (let i = 0; i < 5; i++) from(x, y + .2, z, 'drop', { wait: .4 + i * .28 + Math.random() * .2, db: 6, anchor: 'on' }) } }
      b.clip = clip
      // the herd on the road sets out: one calls, two answer (beasts/layers.json)
      if (moved > .01) { if (b.rest > 3 && sp === 'edmonto' && a.id === 'edmonto1') { let i = 0; for (const o of animals.list) if (species(o.id, o.kind) === 'edmonto' && o.way && i < 3) { voice(o, /young/.test(o.kind) ? 'edmonto_call_young' : 'edmonto_call', { wait: i ? .8 * i + Math.random() * .6 : 0 }); i++ } } b.rest = 0 } else b.rest += .1
      /* W10: a lying hunter is heard as his ribs move (Astra's sleeper, `air`): each time they sink; nothing while he holds his breath and listens, long and deeper when he sighs. The dead do not breathe */ const M = (a as { mover?: { still: boolean; now: { air?: number; sit: number }; wish: { stir?: string } } }).mover, air = M?.now.air; if (M?.still || clip === 'dead') b.breath = t + 5; else if (air !== undefined && M!.now.sit > .6) { b.breath = t + 5; const sinks = air < b.air - 1e-3; if (sinks && !b.sinks && b.air > .55 && d < 24) voice(a, 'trex_breath', M!.wish.stir === 'sigh' ? { rate: .84, db: 5 } : { rate: .92, db: -3 }); b.sinks = sinks; b.air = air }
      if (t > b.breath) { b.breath = t + (sp === 'trex' ? 13 + Math.random() * 5 : 12 + Math.random() * 6); if (d < (sp === 'trex' ? 20 : 10) && !young) voice(a, `${sp}_breath`, /* close by one is to hear them breathe (main, for film C); how loud it was nobody knows (GUESS) */ { db: sp === 'trex' && d < 15 || sp === 'trike' && d < 5 ? 12 : 0 }) }
      if (/feed|browse/.test(clip) && sp === 'edmonto' || /^browse/.test(clip)) { if (t > b.chew && d < 14) { b.chew = t + 3.4 + Math.random() * 2.5; voice(a, 'edmonto_chew', sp === 'trike' ? { rate: .85 } : {}) } }
      if (/drink|sip/.test(clip) && t > b.drink && d < 45 && q < .6) { b.drink = t + 9 + Math.random() * 9; voice(a, 'drink') }
    }
    // a running body tears through the leaves
    let level: number | null = null, pan = 0
    for (const o of behave?.orders ?? []) if (o.speed > 3 && !o.hidden && species(o.id, o.kind)) { const s = at(o.x, o.y + 2, o.z), l = (M.sounds.get('body_rush_loop')?.info.g ?? -60) + 40 * Math.log10(Math.min(1, o.speed / 7)) - 20 * Math.log10(Math.max(3, s.d) / 10); if (level === null || l > level) { level = l; pan = s.pan } }
    M.loop('body_rush_loop', level, pan)
  }
  // ---- what happens
  const hear = <K extends keyof EventMap>(name: K, f: (e: EventMap[K]) => void) => E.on(name, e => { if (!on || !mx) return; const a = performance.now(); ear(); f(e); stats.events++; stats.eventMs += performance.now() - a })
  hear('step', e => e.who === 'visitor' ? ownStep(e as VisitorStep) : beastStep(e))
  const brushed = new Map<string, number>()
  hear('brush', e => { if (t - (brushed.get(e.who) ?? -9) < (e.who === 'visitor' ? .4 : .6) || e.strength < .12) return; brushed.set(e.who, t); const p = e.position
    if (e.who === 'visitor') from(p.x, p.y, p.z, 'brush_leaves', { d: undefined, g: -31 + 11 * e.strength, bus: 'own', who: 'visitor' })
    else from(p.x, p.y, p.z, 'brush_leaves', { db: 20 * Math.log10(Math.max(.15, e.strength)), who: e.who, anchor: 'on' })
    if (e.wet > .5 && e.strength > .45) from(p.x, p.y, p.z, 'shower_after', { wait: .5, db: -10, anchor: 'start' }) })
  let broke = -9
  hear('break', e => { const p = e.position
    if (e.strength < .25 && t - feet < .1 && Math.hypot(p.x - fx0, p.z - fz0) < .8) { mx!.one('twig', { d: undefined, db: cl(10 * Math.log10(e.strength / .15), -4, 2), pan: (Math.random() - .5) * .3, wait: .02 + Math.random() * .03, bus: 'own', who: 'visitor' }); return }
    if ((e as { litter?: boolean }).litter && e.strength >= .25) { if (at(p.x, p.y, p.z).d < 35) from(p.x, p.y, p.z, 'twig', { g: -12 + 6 * e.strength, rate: .6 + .2 * Math.random(), anchor: 'on' }); return } /* a heavy foot on litter is not a trunk that breaks (W10) */
    if (e.strength < .25) { if (at(p.x, p.y, p.z).d < 25) from(p.x, p.y, p.z, 'twig', { g: -12, anchor: 'on' }); return }
    if (fallAt(p.x, p.z, -1) || t - broke < .12) return; broke = t; void mx!.bundle('chase'); from(p.x, p.y, p.z, `wood_snap_${size(e.strength)}`, { anchor: 'hit', db: -4 }) })
  let drops = 0
  hear('drop', e => { if (drops < 1) return; const p = e.position, s = at(p.x, p.y, p.z); if (s.d > 6) return; drops--; from(p.x, p.y, p.z, 'drop', { d: undefined, pan: s.pan, db: cl(10 * Math.log10(e.mm / 4), -6, 4) - 20 * Math.log10(Math.max(1.5, s.d) / 1.5) + (e.on === 'water' ? 3 : e.on === 'body' ? -3 : 0), anchor: 'on', rate: .8 + Math.random() * .5 }) })
  hear('trunk', trunk); hear('timber', timber)
  // events that are not yet in core/types: W10's lift and 'there', L5's 'flush'
  const later = hear as unknown as (name: string, f: (e: any) => void) => void
  later('nest', does); later('lift', lift); later('roar', roarIs); later('trex1', e => meet(e.state)); later('stiffen', freeze); later('flush', e => { froze = true; flush(e.position, e.to ?? e.position) }); later('splash', turtle)
  hear('alarm', e => { const a = animals?.get(e.who); if (a && e.level >= 3 && species(a.id, a.kind) === 'edmonto') voice(a, 'snort_edmonto') })
  hear('call', e => { const a = animals?.get(e.who); if (a) voice(a, e.sound) })
  E.on('silence', e => { mind = e.amount })
  E.on('dash', e => { hunt = e.state === 'over' ? 0 : .95; if (e.state === 'after') { toadsUntil = t + 150; hunt = .7 } if (mx && e.state !== 'over') void mx.bundle('chase') })
  E.on('notice', e => { if (/anzu/.test(e.who) && e.state !== 'calm') notice() })
  // ---- start
  async function begin(ac: BaseAudioContext) {
    const m = createMixer(ac, ctx.load); mx = m; if (WINTER) { m.skip = ASLEEP; m.less = less } loadSteps(m); m.mute(muted); await Promise.all([m.bundle('first'), m.whole]); on = true; born = t; ear(); m.fadeIn(2)
    const rest = m.bundle('bed').then(() => m.bundle('animals')); return rest
  }
  let button: HTMLButtonElement | null = null
  const sign = () => { if (button) button.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z"/>${muted ? '<path d="M16 9.5l5 5M21 9.5l-5 5"/>' : '<path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>'}</svg>`; button?.setAttribute('aria-label', muted ? 'Sound on' : 'Sound off') }
  const mute = (v: boolean) => { muted = v; mx?.mute(v); sign() }
  const show = () => { if (button || Q.has('manual')) return; button = document.createElement('button'); button.style.cssText = 'position:fixed;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));width:40px;height:40px;display:grid;place-items:center;background:#0004;border:0;border-radius:50%;opacity:.6;pointer-events:auto;cursor:pointer;padding:0'; for (const n of ['pointerdown', 'pointerup', 'touchstart']) button.addEventListener(n, e => e.stopPropagation()); button.onclick = () => { mute(!muted); button!.blur() }; sign(); ctx.hud.append(button) }
  const wake = () => { if (Q.has('manual') && !Q.has('offline') /* films: sound rendered in step with the pictures */) return
    if (!live) { try { (navigator as any).audioSession && ((navigator as any).audioSession.type = 'playback'); try { live = new AudioContext({ sampleRate: 32000, latencyHint: 'interactive' }) } catch { live = new AudioContext() } } catch (e) { console.warn('no sound', e); return }
      live.onstatechange = () => { if (live!.state !== 'running' && !document.hidden) listen() }; void live.resume(); show(); void begin(live) }
    else if (live.state !== 'running' && !document.hidden) void live.resume() }
  const listen = () => { for (const n of ['pointerup', 'touchend', 'keydown']) addEventListener(n, wake, true) }
  const away = () => { if (!live) return; if (document.hidden) void live.suspend(); else void live.resume() }
  const key = (e: KeyboardEvent) => { if (e.code === 'KeyM' && !e.repeat && live) mute(!muted) }
  listen(); document.addEventListener('visibilitychange', away); addEventListener('keydown', key)
  // J-wild: caught (sound falls away, comes back as the eyes open) and the visitor's hard breath
  ctx.events.on('life', e => { if (e.what === 'caught') mx?.away(true, e.kind === 'trex' ? .1 : .45, e.kind === 'trex' ? 1.18 : 0) }); ctx.events.on('again', () => { setTimeout(() => mx?.away(false, 3.5), 900) })
  void ctx.ready('walk').then(s => { const w = s?.api as { on?(k: 'breath', f: (e: { in: boolean; effort: number }) => void): void } | undefined; w?.on?.('breath', e => { if (on && !WINTER && e.effort > .55 && !(w as { ownBreath?: boolean }).ownBreath /* person/breath.ts breathes for him */) mx?.breath(e.in, (e.effort - .45) / .55) }) })
  const api: SoundApi = { hush(v) { asked = cl(v) }, get quiet() { return quiet() }, mute, birds() { birds = true }, get muted() { return muted }, get running() { return on }, get mixer() { return mx }, stats,
    async attach(ac, keep, bare) { const m = createMixer(ac, ctx.load, bare); mx = m; if (WINTER) { m.skip = ASLEEP; m.less = less } if (keep) m.log = []; await Promise.all([m.whole, ...['first', 'bed', 'animals', 'chase', ROAR].map(n => m.bundle(n))]); on = true; born = t; ear(); m.fadeIn(2); return m } }
  return { api,
    update(dt) {
      t += dt; drops = Math.min(3, drops + dt * 5); if (!on || !mx) return; if (todo.length) { const due = todo.filter(q => q.at <= t); if (due.length) { todo = todo.filter(q => q.at > t); for (const q of due) q.f() } } since += dt; if (since < .1) return; since = 0
      const a = performance.now(); ear(); if (animals?.list.length && !mx.ready('animals')) void mx.bundle('animals'); if ((chaseAt && ctx.visitor.position.distanceTo(chaseAt) < 60) || behave?.dash.state === 'hush') { void mx.bundle('chase'); void mx.bundle(ROAR) } beds(); lives()
      const ms = performance.now() - a; stats.n++; stats.ms += ms; stats.worst = Math.max(stats.worst, ms) },
    dispose() { for (const n of ['pointerup', 'touchend', 'keydown']) removeEventListener(n, wake, true); document.removeEventListener('visibilitychange', away); removeEventListener('keydown', key); button?.remove(); void live?.close() } }
}
