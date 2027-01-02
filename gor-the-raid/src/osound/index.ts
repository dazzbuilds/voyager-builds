import * as THREE from 'three'
import type { CreateSystem, EventMap, When } from '../core/types'
import { lean } from '../core/late'
import { WINTER, LAKE } from '../winter/land'
import { air } from '../sound/mixer'
import { endOf } from '../sound/limit'
import { SETTINGS, onSettings } from '../core/settings'
import type { SoundApi } from '../sound/api'
import type { FireApi } from '../fire'
import type { WalkApi } from '../walk/api'
import type { VisitorStep } from '../walk/api'
/* The ear of the winter game: the orcs' voices, effects and music of public/data/osound, heard from where they are, and the beds, steps and breath the ear does by itself.
   It uses the AudioContext of sound/ (there after the first touch) and its end limiter; the mute button of sound/ counts here too. Without the context or a file everything stays silent, lines still take their time.
   Levels below are GUESS (set by numbers, nobody has listened yet). */
declare module '../core/types' { interface EventMap {
  /** the line being spoken was broken off and no more are waiting: the subtitle goes */ lineend: null
  /** an orc begins a spoken line */ line: { name: string; who: string; text: string; seconds: number }
  /** the foot of an orc (not the player) */ orcstep: { x: number; y: number; z: number; speed: number; ice: boolean; weight: number }
} }
type At = THREE.Vector3 | (() => THREE.Vector3)
export interface EarApi {
  /** one-shot. name without its number takes one of name_1..n, never the same twice in a row. at = world point (moving: function); missing = in the head / at the ear */
  play(name: string, o?: { at?: At; gain?: number /* dB, 0 = natural */; rate?: number; delay?: number /* s */; far?: number /* metres of full loudness, default 2 */ }): void
  /** a spoken line; seconds it lasts (also when the sound is off). Emits 'line' when it begins. Lines never overlap: a new one waits, unless now = true, which cuts the running one off */
  say(name: string, at?: At, now?: boolean): number
  /** the line being spoken ends, the waiting ones are forgotten and the subtitle goes (a part changes) */ endLines(): void
  /** a loop with a level 0..1 (glides .6 s; 0 = off) */ loop(name: string, level: number, at?: At): void
  /** cross-fades in `fade` seconds to this piece or to silence (null). once = plays to its end and stops */ music(name: string | null, fade?: number, gain?: number, once?: boolean): void
  /** 0..1 everything else steps back; glides */ hush(k: number, seconds?: number): void
  readonly speaking: boolean
  /** set by others: blizzard 0..1, the camp is there 0..1, the player's fear 0..1 */ storm: number; camp: number; fear: number
  /** for scripts/ear_test.mjs */ readonly test: { ac: BaseAudioContext | null; out: AudioNode | null; /** the music by itself */ tune: AudioNode | null; files: Record<string, Entry>; load(name: string): Promise<boolean>; loops(): Record<string, number>; /** how loud each loop is just now, dBFS */ loud(): Record<string, number>; music: string | null; played: Record<string, number>; /** the ear's own beds on or off */ beds: boolean; /** every one-shot and line stops */ silence(): void; /** a stand-in for a file that is not there yet */ put(name: string, e: Entry, b: AudioBuffer): void }
}
interface Entry { dur: number; loop: boolean; kind: 'voice' | 'fx' | 'music'; who: string; text: string }
/** dB added to the file, by the start of its name; the first that fits. One-shots come peaking at -3 dBFS, voices at about -18 LUFS, music at -20 */
const MIX: [RegExp, number][] = [
  [/^v_d_/, 3], [/^ember_call/, -8], [/^ice_sing/, -5], [/^deep_call/, -1], [/^spirit_howl/, -2], [/^spirit_breath/, -4], [/^rune_wake/, -3], [/^still_in/, -4], [/^still_out/, -5], [/^axe_back/, -5],
  [/^leaves_skip/, -16],
  [/^grass_push/, -12],
  [/^grass_cut/, -9],
  [/^wind_gust/, -9], [/^volley_/, -1], [/^storm_/, 0], [/^skull_crack/, -1],
  [/^s_burst/, 0],
  [/^t_grunt/, -3],
  [/^w_growl/, -7],
  [/^w_snarl/, -4],
  [/^s_hiss/, -5],
  [/^s_hurt/, -2],
  [/^s_roar/, 0],
  [/^s_snap/, 0],
  [/^t_hurt/, -3],
  [/^t_roar/, 0],
  [/^t_slam/, 0],
  [/^t_step/, -1],
  [/^w_bite/, -2],
  [/^w_howl/, -4],
  [/^w_leap/, -3],
  [/^w_yelp/, -5],
  [/^s_die/, 0],
  [/^t_die/, -1],
  [/^w_die/, -5],
  [/^axe_swing_heavy/, -9],
  [/^axe_swing_light/, -12],
  [/^crash_palisade/, 0],
  [/^rex_roarclose/, 0],
  [/^rex_stepclose/, 0],
  [/^sting_danger/, -5],
  [/^blade_clash/, -4],
  [/^g_effortbig/, -4],
  [/^punch_armor/, -3],
  [/^punch_flesh/, -2],
  [/^arrow_pass/, -7],
  [/^bone_crack/, -1],
  [/^enemy_horn/, -4],
  [/^fist_swing/, -15],
  [/^snow_crust/, -7],
  [/^snow_throw/, -7],
  [/^sting_kill/, -4],
  [/^wood_break/, -4],
  [/^axe_armor/, -2],
  [/^axe_flesh/, 0],
  [/^fall_snow/, -3],
  [/^fall_wood/, -3],
  [/^snow_roof/, -6],
  [/^snow_wade/, -6],
  [/^spear_hit/, -3],
  [/^axe_pull/, -7],
  [/^axe_snow/, -4],
  [/^axe_wood/, -3],
  [/^e_warcry/, -4],
  [/^f_attack/, -6],
  [/^f_warcry/, -4],
  [/^g_effort/, -7],
  [/^headbutt/, -2],
  [/^rex_jaws/, -2],
  [/^war_horn/, -2],
  [/^axe_ice/, -4],
  [/^e_hurt/, -6],
  [/^e_yell/, -5],
  [/^f_hurt/, -6],
  [/^g_pain/, -4],
  [/^g_roar/, -1],
  [/^e_die/, -5],
  [/^parry/, -3],
  [/^kick/, -2],
  [/^v_/, 2], [/^g_eat/, -10], [/^g_breath_spent/, -15], [/^g_/, -6], [/^o_grunt/, -6], [/^o_/, -2], [/^step_orc/, -3], [/^step_ice/, -6], [/^step_/, -10], [/^cloth/, -16], [/^wolfwind/, -16], [/^water_/, -4], [/^ice_ping/, -6], [/^ice_(crack|break)/, -2], [/^(horn|beast|body_fall)/, -2], [/^rex_(roar|step)/, 0], [/^rex_growl/, -4],
  [/^(anvil|gate)/, -6], [/^(chop|spear)/, -8], [/^meat/, -12], [/^war_drums/, -12], [/^m_/, 0]]
/** loops are set to this loudness (rms, dBFS) at level 1, whatever the file came with */
const LOOPS: [RegExp, number][] = [
  [/^ember_loop/, -32], [/^aurora_loop/, -33], [/^deep_loop/, -25], [/^still_loop/, -27], [/^troll_snore/, -23],
  [/^grass_wind_loop/, -30],
  [/^s_plough_loop/, -19],
  [/^s_scale_loop/, -28],
  [/^s_under_loop/, -26],
  [/^t_breath_loop/, -24],
  [/^wind_ride_loop/, -23],
  [/^crowd_fight/, -27],
  [/^fire_burn/, -22],
  [/^g_breath_rage/, -33],
  [/^g_breath_spent/, -28],
  [/^heartbeat_rage/, -29],
  [/^push_snow/, -25],
  [/^war_drums/, -24],
  [/^wind_calm/, -30], [/^wind_storm/, -27], [/^fire_big/, -22], [/^fire_small/, -27], [/^crowd_yard/, -30], [/^crowd_feast/, -30], [/^g_breath_cold/, -44], [/^g_breath_run/, -28], [/^g_breath_scared/, -30], [/^heartbeat/, -24], [/^sled/, -31], [/./, -24]]
const db = (d: number) => 10 ** (d / 20), cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, find = (t: [RegExp, number][], n: string) => t.find(q => q[0].test(n))?.[1] ?? 0
const inHouse = (p: { x: number; z: number }) => p.x > -28.55 && p.x < -19.45 && p.z > 21 && p.z < 26.6
const onIce = (x: number, y: number, z: number) => WINTER && x > LAKE.x0 && x < LAKE.x1 && z > LAKE.z0 && z < LAKE.z1 && Math.abs(y - LAKE.ice) < .12
const YARD = new THREE.Vector3(-24, 2.9, 36.5), HEARTH = new THREE.Vector3(-23.05, 2.8, 23.65), FORGE = new THREE.Vector3(-33.2, 3.2, 41.6), CROWD = new THREE.Vector3(-24, 3.8, 36)

interface Place { x: number; y: number; z: number }
interface Shot { src: AudioBufferSourceNode; g: GainNode; low: BiquadFilterNode | null; pan: PannerNode | null; at?: At; base: number; far: number; end: number }
interface Loop { name: string; level: number; at?: At; lp: number; far: number; src: AudioBufferSourceNode | null; g: GainNode | null; low: BiquadFilterNode | null; pan: PannerNode | null; rms: number; set: number; quiet: number }
interface Line { name: string; at?: At; start: number; dur: number }
interface Music { name: string; src: AudioBufferSourceNode | null; g: GainNode | null; level: number; once: boolean; since: number }
/** the blows, cries and steps under the end limiter: measured at -11 LUFS in a fight it left the shouted lines no room */ const BASE = 10 ** (-3.5 / 20)
interface Graph { ac: BaseAudioContext; out: GainNode; world: GainNode; voice: GainNode; tune: GainNode; duck: GainNode; echo: GainNode; room: GainNode }

export const create: CreateSystem = async ctx => {
  const sound = (await ctx.ready('sound'))?.api as SoundApi | undefined
  const files: Record<string, Entry> = await ctx.load.json<Record<string, Entry>>('osound/index.json', 'soon').then(j => j ?? {}).catch(() => ({}))
  let fire: FireApi | undefined, walk: WalkApi | undefined; void ctx.ready('fire').then(s => { fire = s?.api as FireApi }); void ctx.ready('walk').then(s => { walk = s?.api as WalkApi })
  let G: Graph | null = null, t = 0, hushK = 0
  const told = new Set<string>(), miss = (n: string) => { if (!told.has(n)) { told.add(n); console.info('osound: no sound', n) } }
  // ---- files
  const bufs = new Map<string, AudioBuffer>(), asked = new Map<string, Promise<AudioBuffer | null>>(), rms = new Map<string, number>(), played: Record<string, number> = {}
  let ext = new Audio().canPlayType('audio/ogg; codecs="vorbis"') === 'probably' ? 'ogg' : 'm4a'
  function get(name: string, when: When = 'soon'): Promise<AudioBuffer | null> {
    if (!G) return Promise.resolve(null); let p = asked.get(name); if (p) { /* somebody waits for it now */ if (when === 'soon' && !bufs.has(name) && ctx.load.has(`osound/${name}.${ext}`)) void ctx.load.raw(`osound/${name}.${ext}`, when).catch(() => {}); return p } const ac = G.ac
    const read = async (e: string) => { const path = `osound/${name}.${e}`; if (!ctx.load.has(path)) throw new Error('not listed'); const raw = await ctx.load.raw(path, when); return await ac.decodeAudioData(raw.slice(0)) }
    asked.set(name, p = read(ext).catch(() => read(ext === 'ogg' ? 'm4a' : 'ogg')).then(b => { bufs.set(name, b); if (files[name]?.loop) { const d = b.getChannelData(0); let s = 0, n = 0; for (let i = 0; i < d.length; i += 7, n++) s += d[i] * d[i]; rms.set(name, 10 * Math.log10(s / Math.max(1, n) + 1e-9)) } return b }).catch(() => { miss(name); return null }))
    return p
  }
  const groups = new Map<string, string[]>(), last = new Map<string, string>()
  /** many files carry _loop in their name and are asked for without it (audit 5: all of these were silent) */
  const looped = (name: string) => !files[name] && files[name + '_loop'] ? name + '_loop' : name
  /** the file meant by a name: itself, or one of name_1..n, or name_loop */
  function pick(name: string): string | null {
    if (files[name]) return name; let g = groups.get(name); if (!g) { const re = new RegExp(`^${name}_\\d+$`); groups.set(name, g = Object.keys(files).filter(k => re.test(k))) }
    if (!g.length) { const l = looped(name); if (l !== name) return l; miss(name); return null }
    const not = last.get(name), c = g.length > 1 ? g.filter(k => k !== not) : g, n = c[Math.floor(Math.random() * c.length)]; last.set(name, n); return n
  }
  // ---- the graph
  function build(ac: BaseAudioContext): Graph {
    const node = (v = 1) => { const g = ac.createGain(); g.gain.value = v; return g }, out = node(sound?.muted ? 0 : 1), world = node((1 - .8 * hushK) * BASE), voice = node(1.25), tune = node(), duck = node(), echo = node(), room = node()
    out.connect(endOf(ac)); world.connect(out); voice.connect(out); tune.connect(duck).connect(out)
    // the slap off the far shore: two late, dull copies, -18 and -21 dB
    const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 1700; echo.connect(low)
    for (const [sec, level] of [[.23, -18], [.39, -21]]) { const d = ac.createDelay(1); d.delayTime.value = sec; low.connect(d).connect(node(db(level))).connect(world) }
    // the longhouse: short and dull, made of noise
    const n = Math.ceil(ac.sampleRate * .32), ir = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { y += .22 * (Math.random() * 2 - 1 - y); d[i] = y * Math.exp(-i / n * 6) * (i > ac.sampleRate * .006 ? 1 : 0) } }
    const conv = ac.createConvolver(); conv.buffer = ir; room.connect(conv).connect(node(.45)).connect(world)
    return { ac, out, world, voice, tune, duck, echo, room }
  }
  const where = (at: At) => typeof at === 'function' ? at() : at
  /** loudness and high end of a place, as the ear stands now; a wall of the longhouse between takes both */
  function hearing(p: Place, far: number) { const e = ctx.camera.position, d = Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z), wall = inHouse(p) !== inHouse(e); return { d, k: far / Math.max(far, d) * (wall ? .35 : 1), f: Math.min(air((d / Math.max(1, far)) * 2), wall ? 700 : 15000) } }
  const panner = (ac: BaseAudioContext, p: Place) => { const n = ac.createPanner(); n.panningModel = 'HRTF'; n.rolloffFactor = 0; put(n, p); return n }
  const put = (n: PannerNode, p: Place) => { if (n.positionX) { n.positionX.value = p.x; n.positionY.value = p.y; n.positionZ.value = p.z } else n.setPosition(p.x, p.y, p.z) }
  // ---- one-shots
  const shots: Shot[] = []
  function start(name: string, buf: AudioBuffer, o: { at?: At; gain?: number; rate?: number; delay?: number; far?: number; lp?: number; echo?: boolean }, bus: GainNode): Shot {
    const g_ = G!, ac = g_.ac, src = ac.createBufferSource(), g = ac.createGain(), far = o.far ?? 2, base = db(find(MIX, name) + (o.gain ?? 0)), when = ac.currentTime + Math.max(0, o.delay ?? 0), rate = o.rate ?? 1
    src.buffer = buf; src.playbackRate.value = rate; let low: BiquadFilterNode | null = null, pan: PannerNode | null = null, tail: AudioNode = src
    if (o.at || o.lp) { low = ac.createBiquadFilter(); low.type = 'lowpass'; low.Q.value = .4; low.frequency.value = o.lp ?? 15000; tail = tail.connect(low) }
    tail.connect(g); let k = 1, send: GainNode | null = null
    if (o.at) { const p = where(o.at), h = hearing(p, far); k = h.k; low!.frequency.value = Math.min(h.f, o.lp ?? 15000); pan = panner(ac, p); g.connect(pan).connect(bus)
      if (inHouse(p)) g.connect(send = g_.room); else if (o.echo !== false && h.d > 15 && !inHouse(ctx.camera.position)) g.connect(send = g_.echo) }
    else { g.connect(bus); if (inHouse(ctx.camera.position) && !name.startsWith('g_')) g.connect(send = g_.room) }
    g.gain.value = base * k
    const s: Shot = { src, g, low: o.lp ? null : low, pan, at: typeof o.at === 'function' ? o.at : undefined, base, far, end: when + buf.duration / rate }
    shots.push(s); played[name] = (played[name] ?? 0) + 1; src.onended = () => { src.disconnect(); low?.disconnect(); g.disconnect(); pan?.disconnect(); const i = shots.indexOf(s); if (i >= 0) shots.splice(i, 1) }
    src.start(when); return s
  }
  function shot(name: string, o: Parameters<typeof start>[2] = {}) {
    const n = pick(name); if (!n || !G || shots.length > 40) return; const b = bufs.get(n)
    if (b) { start(n, b, o, G.world); return }
    const at = G.ac.currentTime; void get(n).then(b => { if (b && G && G.ac.currentTime - at < .3) start(n, b, o, G.world) })
  }
  const cut = (s: Shot, sec = .08) => { if (!G) return; const now = G.ac.currentTime; s.g.gain.cancelScheduledValues(now); s.g.gain.setValueAtTime(s.g.gain.value, now); s.g.gain.linearRampToValueAtTime(0, now + sec); try { s.src.stop(now + sec) } catch { /* ended */ } s.at = undefined }
  // ---- lines
  const queue: Line[] = []; let line: { end: number; shot: Shot | null } | null = null
  const speaking = () => !!line && t < line.end
  function speak(l: Line) {
    const f = files[l.name], me = line = { end: t + l.dur, shot: null as Shot | null }
    ctx.events.emit('line', { name: l.name, who: f.who, text: f.text, seconds: l.dur })
    void get(l.name).then(b => { if (b && G && line === me && t - (me.end - l.dur) < .5) me.shot = start(l.name, b, { at: l.at, /* who is far away calls out */ far: l.at ? Math.max(6, hearing(where(l.at), 6).d * .6) : 6 }, G.voice) })
  }
  function say(name: string, at?: At, now?: boolean): number {
    const n = pick(name); if (!n) return 0; const dur = files[n].dur
    if (now) { if (line?.shot) cut(line.shot); line = null; let free = t + dur + .25; for (const q of queue) { q.start = free; free += q.dur + .25 } speak({ name: n, at, start: t, dur }); return dur }
    const before = queue[queue.length - 1], free = before ? before.start + before.dur + .25 : line ? line.end + .25 : t
    const l = { name: n, at, start: Math.max(t, free), dur }; if (l.start <= t) speak(l); else queue.push(l); return dur
  }
  function endLines() { queue.length = 0; if (line?.shot) cut(line.shot, .12); line = null; ctx.events.emit('lineend', null) }
  // ---- loops
  const loops = new Map<string, Loop>()
  function loopAs(key: string, name: string, level: number, at?: At, far = 2, lp = 15000) {
    let L = loops.get(key); if (!L) { if (level <= 0) return; name = looped(name); if (!files[name]) { miss(name); return } loops.set(key, L = { name, level: 0, at, lp, far, src: null, g: null, low: null, pan: null, rms: 0, set: -1, quiet: 0 }) }
    L.level = cl(level); L.at = at; L.lp = lp; L.far = far
  }
  function turn(key: string, L: Loop) {
    const g_ = G!, ac = g_.ac, now = ac.currentTime
    if (!L.src) {
      if (L.level <= 0) { loops.delete(key); return } const b = bufs.get(L.name); if (!b) { void get(L.name); return }
      const src = ac.createBufferSource(), g = ac.createGain(), low = ac.createBiquadFilter(); src.buffer = b; src.loop = true; low.type = 'lowpass'; low.Q.value = .4; low.frequency.value = L.lp; g.gain.value = 0; src.connect(low).connect(g)
      const pan = L.at ? panner(ac, where(L.at)) : null; if (pan) g.connect(pan).connect(g_.world); else g.connect(g_.world)
      src.start(now, Math.random() * b.duration); Object.assign(L, { src, g, low, pan, rms: rms.get(L.name) ?? -20, set: -1, quiet: 0 }); played[L.name] = (played[L.name] ?? 0) + 1
    }
    let v = L.level * db(cl(find(LOOPS, L.name) - L.rms, -30, 18)), f = L.lp
    if (L.at && L.pan) { const p = where(L.at), h = hearing(p, L.far); put(L.pan, p); v *= h.k; f = Math.min(f, h.f) }
    if (Math.abs(v - L.set) > L.set * .03 + 1e-4 || L.set < 0) { L.set = v; L.g!.gain.setTargetAtTime(v, now, .2) }
    L.low!.frequency.setTargetAtTime(f, now, .15)
    if (L.level > 0) L.quiet = 0; else if (!L.quiet) L.quiet = t; else if (t - L.quiet > 2) { L.src!.stop(); L.src!.disconnect(); L.g!.disconnect(); L.low!.disconnect(); L.pan?.disconnect(); loops.delete(key) }
  }
  // ---- music
  let tune: Music | null = null
  function fadeOut(m: Music, sec: number) { if (!G || !m.src) return; const now = G.ac.currentTime, g = m.g!.gain; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(0, now + sec); try { m.src.stop(now + sec + .05) } catch { /* ended */ } }
  function begin(m: Music, sec: number) {
    void get(m.name).then(b => {
      if (!b || !G || tune !== m || m.src) return; const late = t - m.since; if (m.once && late >= b.duration) { tune = null; return }
      const src = G.ac.createBufferSource(), g = G.ac.createGain(), now = G.ac.currentTime; src.buffer = b; src.loop = !m.once && !!files[m.name]?.loop
      g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(m.level, now + Math.max(.02, sec)); src.connect(g).connect(G.tune); m.src = src; m.g = g; played[m.name] = (played[m.name] ?? 0) + 1
      src.onended = () => { src.disconnect(); g.disconnect(); if (tune === m) tune = null; if (tune?.name !== m.name) { bufs.delete(m.name); asked.delete(m.name) } /* a decoded piece is large: not kept */ }
      src.start(now, m.once ? Math.max(0, late) : late % b.duration)
    })
  }
  function music(name: string | null, fade = 3, gain = 0, once = false) {
    if (name) name = looped(name)
    if (name && !files[name]) { miss(name); name = null }
    const level = name ? db(find(MIX, name) + gain) : 0
    if (tune && tune.name === name) { tune.level = level; tune.once = once; if (tune.g && G) { const g = tune.g.gain, now = G.ac.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime(level, now + Math.max(.02, fade)); tune.src!.loop = !once && !!files[name!].loop } return }
    /* the calm and the loud battle piece are one piece: they change on the beat */ const since = name?.startsWith('m_battle') && tune?.name.startsWith('m_battle') ? tune.since : t; if (tune) fadeOut(tune, fade); tune = name ? { name, src: null, g: null, level, once, since } : null
    if (tune) begin(tune, fade)
  }
  function hush(k: number, seconds = 1) {
    k = cl(k); if (k === hushK) return; hushK = k; sound?.mixer?.under(k, seconds)
    if (G) { const g = G.world.gain, now = G.ac.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.linearRampToValueAtTime((1 - .8 * k) * BASE, now + Math.max(.02, seconds)) }
  }
  /** the loudness set in the guide, on the one end of everything that sounds (the same ear as in sound/ and music/) */
  const loudness = (ac: BaseAudioContext) => { const g = (endOf(ac) as GainNode).gain; g.cancelScheduledValues(ac.currentTime); g.setTargetAtTime((SETTINGS.volume / 100) ** 2, ac.currentTime, .03) }
  onSettings((_, what) => { if (what === 'volume' && G) loudness(G.ac) })
  const api: EarApi = {
    play: (name, o) => shot(name, o), say, endLines, loop: (name, level, at) => loopAs(name, name, level, at), music, hush, get speaking() { return speaking() }, storm: 0, camp: 1, fear: 0,
    test: { get ac() { return G?.ac ?? null }, get out() { return G?.out ?? null }, get tune() { return G?.duck ?? null }, files, load: n => get(n).then(b => !!b), loops: () => Object.fromEntries([...loops].map(([k, L]) => [k, L.src ? +L.set.toFixed(3) : -1])), loud: () => Object.fromEntries([...loops].filter(([, L]) => L.set > 1e-3).map(([k, L]) => [k, Math.round(20 * Math.log10(L.set) + L.rms)])), get music() { return tune?.src ? tune.name : null }, played, beds: true, silence() { queue.length = 0; line = null; for (const s of shots.slice()) cut(s, .03) }, put(n, e, b) { files[n] = e; bufs.set(n, b); asked.set(n, Promise.resolve(b)); rms.set(n, -14); groups.clear() } },
  }
  // ---- what the ear does by itself
  let still = 0, run = 0, ping = 8, slow = 0, fire0: number[] | null = null
  const fires = (i: number) => { const s = fire?.strength; if (!s) return 1; fire0 ??= s.map(v => v || 1); return cl(s[i] / fire0[i]) }
  function beds(dt: number) {
    const v = ctx.visitor, p = v.position, indoor = inHouse(ctx.camera.position), speed = v.speed
    loopAs('wind_calm_loop', 'wind_calm_loop', indoor ? .1 : .5, undefined, 2, indoor ? 500 : 15000)
    loopAs('wind_storm_loop', 'wind_storm_loop', cl(api.storm) * (indoor ? .25 : 1) * (speaking() ? .6 : 1), undefined, 2, indoor ? 500 : 15000)
    loopAs('fire_yard', 'fire_big_loop', fires(0), YARD, 3); loopAs('fire_house', 'fire_small_loop', fires(1), HEARTH, 1.5); loopAs('fire_forge', 'fire_small_loop', .35 * fires(2), FORGE, 1.5)
    loopAs('crowd_yard_loop', 'crowd_yard_loop', .6 * cl(api.camp), CROWD, 9)
    // the visitor's own breath and heart
    still = speed < .2 ? still + dt : 0
    const spent = walk?.air === undefined ? 0 : cl((.65 - walk.air) / .45), want = Math.max(cl((speed - 2.4) / 2.2), spent); run += (want - run) * (1 - Math.exp(-dt / (want > run ? 2 : 4.5))); if (run < .03 && want === 0) run = 0
    const fear = cl(api.fear)
    loopAs('g_breath_cold', 'g_breath_cold', still > 4 && run < .15 ? 1 - fear : 0); loopAs('g_breath_run', 'g_breath_run', run); loopAs('g_breath_scared', 'g_breath_scared', fear * (1 - .5 * run)); loopAs('heartbeat_loop', 'heartbeat_loop', fear)
    // the ice sings now and then, far off
    if (onIce(p.x, p.y, p.z)) { if ((ping -= dt) < 0) { ping = 8 + 17 * Math.random(); const a = Math.random() * 2 * Math.PI, d = 40 + 80 * Math.random(); shot('ice_ping', { at: new THREE.Vector3(p.x + Math.cos(a) * d, LAKE.ice, p.z + Math.sin(a) * d), far: 30, rate: .92 + Math.random() * .16, echo: false }) } } else ping = Math.min(ping, 8)
  }
  function ownStep(e: VisitorStep) {
    if (e.inWater || e.depth > .015) return // the river: sound/ splashes
    const p = e.position, speed = ctx.visitor.speed, low = walk?.crouched || e.foot === 'crawl', gain = -4 + 7 * cl(speed / 4.5) + (low ? -8 : 0), rate = .94 + .1 * Math.random() + .02 * cl(speed - 2.5, 0, 2)
    if (inHouse(p) || e.ground === 'wood') shot('step_wood', { gain, rate })
    else if (onIce(p.x, p.y, p.z)) { shot('step_ice', { gain, rate }); shot('step_snow', { gain: gain - 10, rate }) }
    else shot('step_snow', { gain, rate })
    if (Math.random() < (speed > 2.8 ? .65 : .18)) shot('cloth', { gain: speed > 2.8 ? 4 : low ? -6 : 0, rate: .92 + .16 * Math.random(), delay: .05 })
  }
  function orcStep(e: EventMap['orcstep']) {
    const c = ctx.camera.position; if (Math.hypot(e.x - c.x, e.z - c.z) > 45) return
    const at = new THREE.Vector3(e.x, e.y + .1, e.z), gain = -5 + 6 * cl(e.speed / 4), rate = (.95 + .1 * Math.random()) * cl((110 / Math.max(40, e.weight)) ** .1, .92, 1.08)
    shot('step_orc', { at, far: 3, gain, rate: e.ice ? rate * .9 : rate, lp: e.ice ? Math.min(4200, hearing(at, 3).f) : undefined, echo: false })
    if (e.ice) shot('step_ice', { at, far: 3, gain, rate: .85, echo: false })
  }
  if (WINTER) { ctx.events.on('step', e => { if (e.who === 'visitor') ownStep(e as VisitorStep) }); ctx.events.on('orcstep', orcStep) }
  /** voices first, the pieces of music only when they are asked for */
  /** what the first minutes need comes first (the dream), then the voices, then the rest; from far away one after the other would take minutes, so six at a time */
  async function preload() { const DREAM = /^(v_d_|m_dream|spirit_|ember_|ice_|deep_|aurora|troll_snore|gate_open|rune_|war_horn|still_|step_|wind_|g_breath)/, rank = (n: string) => DREAM.test(n) ? 0 : files[n].kind === 'voice' ? 1 : 2, l = Object.keys(files).filter(n => files[n].kind !== 'music').sort((a, b) => rank(a) - rank(b)); await Promise.all(Array.from({ length: lean(ctx) ? 6 : 1 }, async () => { for (let n; n = l.shift();) { await get(n, rank(n) ? 'later' : 'next'); await new Promise(r => setTimeout(r, 0)) } })) }
  const fwd = new THREE.Vector3, up = new THREE.Vector3
  let muted = false, talked = false
  return { api,
    update(dt) {
      t += dt
      if (queue.length && t >= queue[0].start && !speaking()) speak(queue.shift()!)
      if (!G) { const ac = sound?.mixer?.ac; if (!ac) return; G = build(ac); loudness(ac); muted = !!sound!.muted; if (hushK) sound!.mixer!.under(hushK, .1); void preload(); if (tune) begin(tune, 1) }
      const g = G, ac = g.ac, now = ac.currentTime
      if (!!sound?.muted !== muted) { muted = !!sound?.muted; g.out.gain.setTargetAtTime(muted ? 0 : 1, now, .05) }
      // while somebody speaks the world steps back a little, as a film's mix does
      const talk = speaking(); if (talk !== talked) { talked = talk; if (!hushK) sound?.mixer?.under(talk ? .55 : 0, talk ? .18 : .9); if (!hushK) g.world.gain.setTargetAtTime(talk ? db(-9) * BASE : BASE, now, talk ? .07 : .35) }
      g.duck.gain.setTargetAtTime(speaking() ? db(-10) : db(-1.5), now, speaking() ? .08 : .35)
      // the ears are where the picture is taken from
      const c = ctx.camera, l = ac.listener, p = c.position; c.getWorldDirection(fwd); up.set(0, 1, 0).applyQuaternion(c.quaternion)
      if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z; l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z }
      else { l.setPosition(p.x, p.y, p.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z) }
      for (const s of shots) if (s.at && s.pan) { const q = where(s.at), h = hearing(q, s.far); put(s.pan, q); s.g.gain.setTargetAtTime(s.base * h.k, now, .05); s.low?.frequency.setTargetAtTime(h.f, now, .05) }
      if (WINTER && api.test.beds && (slow -= dt) <= 0) { beds(.1 - slow); slow = .1 }
      for (const [k, L] of loops) turn(k, L)
    } }
}
