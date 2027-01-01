import type { Loader } from '../core/types'
import { limiter, endOf } from './limit'
/* Owner W13. The mixer: bundles of sound files, voices with place and distance, loops, echo of the wood, limiter. It knows nothing about the forest.
   Works on any BaseAudioContext, so that the same code is measured offline (src/sound/check.mjs). */
export const db = (d: number) => 10 ** (d / 20)
/** the one gain of docs/SOUND.md 11 (the films use +14 to +18 dB), and the most voices at once */
export const MASTER = 16, MOST = 24
/** low-pass by distance, from chase/layers.json */
const AIR: [number, number][] = [[3, 14000], [5, 9000], [15, 5000], [25, 2800], [45, 1600], [70, 900], [200, 700]]
export const air = (d: number) => { if (d <= AIR[0][0]) return AIR[0][1]; for (let i = 1; i < AIR.length; i++) if (d <= AIR[i][0]) { const [a, f] = AIR[i - 1], [b, g] = AIR[i]; return f * (g / f) ** ((d - a) / (b - a)) } return AIR[AIR.length - 1][1] }
export interface Info { k: string; /** dB at 10 m, before MASTER */ g: number; hit: number; on: number | null; loop?: [number, number] }
export interface Sound { info: Info; name: string; buf: AudioBuffer; /** second in the decoded buffer of the first audible sample and of the blow */ on: number; hit: number }
export interface Play {
  /** dB added to the file's own gain */ db?: number; /** instead of the file's own gain */ g?: number
  /** metres from the ear; without it the sound is at the ear and keeps its level */ d?: number; /** -1 left .. 1 right */ pan?: number; /** behind the head: duller */ behind?: number
  /** which second of the file lands on the event */ anchor?: 'on' | 'hit' | 'start'; /** seconds after now */ wait?: number
  /** dry only */ dry?: boolean; /** lower pass than distance alone */ lp?: number; rate?: number
  bus?: 'world' | 'own' | 'her' | 'roar'; who?: string; feet?: boolean
}
export interface Voice { src: AudioBufferSourceNode; gain: GainNode; level: number; end: number; name: string; who: string; loop: boolean }
export interface Entry { t: number; contact: number; name: string; kind: string; who: string; db: number; pan: number; d: number; dur: number; rate: number }
export interface Loop { name: string; voice: Voice | null; pan: StereoPannerNode | null; low: BiquadFilterNode | null; level: number; quiet: number }
export interface Mixer {
  ac: BaseAudioContext; sounds: Map<string, Sound>; bytes: number; voices: Voice[]; log: Entry[] | null; dropped: number; most: number
  /** settled when the limiter stands */ whole: Promise<void>
  /** fetch and decode one bundle; asked twice it waits for the first */ bundle(name: string): Promise<void>; ready(name: string): boolean
  play(name: string, o?: Play): Voice | null
  /** one of name_1, name_2 .. never the same twice in a row */ one(kind: string, o?: Play): Voice | null
  /** a bed: db = level at the output before MASTER (null = silent) */ loop(name: string, db: number | null, pan?: number, lp?: number, /** how fast it changes, seconds */ tau?: number): void
  /** how much the wood holds its breath, and the short fall when somebody notices you */ duck(dbDown: number, hold: number, back: number): void
  /** a recording of the visitor's own voice or breath */ voice(buf: AudioBuffer, gain: number, rate: number): () => void
  /** caught (J-wild): everything falls away, and comes back */ away(on: boolean, sec: number, wait?: number): void; /** the visitor's own breath, 0..1 how hard: made of noise, no recording of a person exists (GUESS) */ breath(into: boolean, hard: number): void
  /** dull ears: all but the roar quieter and without highs, then slowly back */ deaf(dbDown: number, hz: number, wait: number, hold: number, back: number): void
  /** names that are never played (winter: the summer's small life) */ skip: RegExp | null
  /** dB more or less for a name (winter: the tyrant has other steps, the herd stands back) */ less: ((name: string) => number) | null
  /** 0..1 everything steps back (cut scene, underwater, shock), in so many seconds */ under(k: number, seconds?: number): void
  mute(on: boolean): void; fadeIn(sec: number): void; stop(v: Voice, fade?: number): void
}
/** bare (W10, films): nothing is held down or cut, the levels are put in order afterwards from the untouched recording (floating point) */
export function createMixer(ac: BaseAudioContext, load: Loader, bare = false): Mixer {
  const master = ac.createGain(), muter = ac.createGain(), limit = ac.createWaveShaper(), trim = ac.createGain()
  // limit.ts holds the level; this curve behind it only catches what a browser without worklets lets through
  { const n = 4097, c = new Float32Array(n), a = .78, top = .82; for (let i = 0; i < n; i++) { const u = (i / (n - 1) * 2 - 1) * 2, m = Math.abs(u); c[i] = Math.sign(u) * (m <= a ? m : a + (top - a) * Math.tanh((m - a) / (top - a))) } limit.curve = c }
  trim.gain.value = db(MASTER);      // the curve reads -2 .. 2, hence the half before it
  const low = ac.createBiquadFilter(); low.type = 'highpass'; low.frequency.value = 28
  const half = ac.createGain(); half.gain.value = .5; const back = ac.createGain(); half.connect(limit).connect(back).connect(muter).connect(master).connect(bare ? ac.destination : endOf(ac)); // the ears: everything but the roar goes through here, so that they can be dull for a moment after it
  const dull = ac.createBiquadFilter(); dull.type = 'lowpass'; dull.frequency.value = 15000; dull.Q.value = .5; const ears = ac.createGain(); trim.connect(low).connect(dull).connect(ears); const whole = bare ? Promise.resolve(void ears.connect(muter)) : limiter(ac, ears, half)
  // the roar has its own way, past the limiter (nothing pumps): a fixed soft ceiling shapes its tops, then the safety curve behind sees the sum
  const roar = ac.createGain(), shape = ac.createWaveShaper(), quarter = ac.createGain(); { const n = 4097, c = new Float32Array(n), a = .45, top = .80; for (let i = 0; i < n; i++) { const u = (i / (n - 1) * 2 - 1) * 4, m = Math.abs(u); c[i] = Math.sign(u) * (m <= a ? m : a + (top - a) * Math.tanh((m - a) / (top - a))) } shape.curve = c }
  roar.gain.value = db(MASTER); quarter.gain.value = .25; roar.connect(quarter).connect(shape).connect(bare ? muter : half)
  const world = ac.createGain(), own = ac.createGain(), her = ac.createGain(), echo = ac.createConvolver(), send = ac.createGain(); world.connect(trim); own.connect(trim); her.connect(trim); echo.normalize = true; send.connect(echo).connect(world)
  const sounds = new Map<string, Sound>(), asked = new Map<string, Promise<void>>(), done = new Set<string>(), last = new Map<string, number>(), loops = new Map<string, Loop>()
  let ext = typeof Audio !== 'undefined' && new Audio().canPlayType('audio/ogg; codecs="opus"') === 'probably' ? 'ogg' : 'm4a', rnd = 4711
  const random = () => (rnd = rnd * 16807 % 2147483647) / 2147483647
  const decode = (b: ArrayBuffer) => new Promise<AudioBuffer>((ok, no) => { const p = ac.decodeAudioData(b, ok, no); p?.catch(() => {}) })
  const first = (b: AudioBuffer) => { const c = b.getChannelData(0); let top = 0; for (let i = 0; i < c.length; i++) top = Math.max(top, Math.abs(c[i])); for (let i = 0; i < c.length; i++) if (Math.abs(c[i]) > .1 * top) return i / b.sampleRate; return 0 }
  async function read(name: string) {
    let bin = await load.bin(`sound/${name}_${ext}`, 'soon'); const files = bin.json.files as Record<string, Info>, names = Object.keys(files); mx.bytes += names.reduce((s, n) => s + bin.part<Uint8Array>(n).byteLength, 0)
    for (let i = 0; i < names.length; i++) {
      const n = names[i], info = files[n]; if (sounds.has(n)) continue; let buf: AudioBuffer
      try { buf = await decode(bin.part<Uint8Array>(n).slice().buffer as ArrayBuffer) } catch (e) { if (ext === 'm4a') { console.warn('sound', n, e); continue } ext = 'm4a'; bin = await load.bin(`sound/${name}_m4a`, 'soon'); i--; continue }
      // how much later than in the source the first audible sample comes: codec delay, the same for the blow
      const at = info.on === null ? 0 : first(buf), shift = info.on === null ? 0 : Math.max(-.06, Math.min(.06, at - info.on))
      sounds.set(n, { info, name: n, buf, on: at, hit: info.hit + shift })
      if (n === 'wood_echo_ir') echo.buffer = buf
      if (i % 6 === 5) await new Promise(r => setTimeout(r, 0))           // small portions: a picture may be drawn in between
    }
    done.add(name)
  }
  const stop = (v: Voice, fade = .03) => { const t = ac.currentTime; v.gain.gain.cancelScheduledValues(t); v.gain.gain.setTargetAtTime(0, t, fade / 3); try { v.src.stop(t + fade * 2) } catch { /* ended */ } v.end = Math.min(v.end, t + fade * 2); const i = mx.voices.indexOf(v); if (i >= 0) mx.voices.splice(i, 1) }
  /** room for a voice of this loudness? The quietest goes, or the new one is not played */
  const room = (level: number) => { const t = ac.currentTime; for (let i = mx.voices.length - 1; i >= 0; i--) if (mx.voices[i].end <= t) mx.voices.splice(i, 1); if (mx.voices.length < MOST) return true
    let q: Voice | null = null; for (const v of mx.voices) if (!v.loop && (!q || v.level < q.level)) q = v; if (!q || q.level >= level) { mx.dropped++; return false } mx.dropped++; stop(q); return true }
  function play(name: string, o: Play = {}): Voice | null {
    const s = sounds.get(name); if (!s || mx.skip?.test(name)) return null; const d = o.d, far = d === undefined ? 0 : -20 * Math.log10(Math.max(d, 3) / 10) - (o.feet && d > 28 ? .5 * (d - 28) : 0), level = (o.g ?? s.info.g) + (o.db ?? 0) + far + (mx.less?.(name) ?? 0), now = ac.currentTime
    if (level + MASTER < -66) return null; if (!room(level)) return null
    const rate = o.rate ?? 1, anchor = o.anchor === 'hit' ? s.hit : o.anchor === 'start' ? 0 : s.on, delay = (d ?? 0) / 343, contact = now + (o.wait ?? 0)
    // the anchor of the file falls on contact + time of flight; what lies before the anchor is played only if it still fits
    let at = contact + delay - anchor / rate, off = 0; if (at < now) { off = (now - at) * rate; at = now }
    if (off >= s.buf.duration - .02) return null
    const src = ac.createBufferSource(), g = ac.createGain(), dur = (s.buf.duration - off) / rate; src.buffer = s.buf; src.playbackRate.value = rate
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(db(level), at + .003); g.gain.setValueAtTime(db(level), at + Math.max(.004, dur - .008)); g.gain.linearRampToValueAtTime(0, at + Math.max(.005, dur))
    let tail: AudioNode = src; const f = Math.min(o.lp ?? 15000, d === undefined ? 15000 : air(d) * (1 - .35 * (o.behind ?? 0)))
    if (f < 12000) { const l = ac.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = f; l.Q.value = .4; tail.connect(l); tail = l }
    tail.connect(g); let out: AudioNode = g
    if (o.pan) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, o.pan)); g.connect(p); out = p }
    out.connect(o.bus === 'own' ? own : o.bus === 'her' ? her : o.bus === 'roar' ? roar : world)
    if (!o.dry && d !== undefined && echo.buffer) { const w = ac.createGain(); w.gain.value = .10 + .32 * Math.min(1, d / 60); out.connect(w).connect(send) }
    src.start(at, off); src.stop(at + dur + .01)
    const v: Voice = { src, gain: g, level, end: at + dur, name, who: o.who ?? '', loop: false }; mx.voices.push(v); src.onended = () => { src.disconnect(); g.disconnect(); out.disconnect(); const i = mx.voices.indexOf(v); if (i >= 0) mx.voices.splice(i, 1) }
    mx.most = Math.max(mx.most, mx.voices.length); mx.log?.push({ t: at - off / rate + anchor / rate, contact, name, kind: s.info.k, who: o.who ?? '', db: level, pan: o.pan ?? 0, d: d ?? 0, dur, rate })
    return v
  }
  function loop(name: string, level: number | null, pan = 0, lp = 15000, tau = 1.1) {
    let L = loops.get(name); if (!L) loops.set(name, L = { name, voice: null, pan: null, low: null, level: -99, quiet: 0 }); const s = sounds.get(name); if (!s || !s.info.loop) return; const t = ac.currentTime, on = level !== null && level + MASTER > -62 && !mx.skip?.test(name)
    if (L.voice && L.voice.end <= t) L.voice = null
    if (!L.voice) { if (!on || !room(level)) return; const src = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(), l = ac.createBiquadFilter(); src.buffer = s.buf; src.loop = true; src.loopStart = s.info.loop[0]; src.loopEnd = s.info.loop[1]; l.type = 'lowpass'; l.frequency.value = lp; l.Q.value = .4; p.pan.value = pan; g.gain.value = 0
      src.connect(l).connect(g).connect(p).connect(world); src.start(t, s.info.loop[0] + random() * (s.info.loop[1] - s.info.loop[0])); const v: Voice = { src, gain: g, level, end: 1e9, name, who: '', loop: true }; L.voice = v; L.pan = p; L.low = l; L.level = -99; L.quiet = 0; mx.voices.push(v); mx.most = Math.max(mx.most, mx.voices.length); src.onended = () => { src.disconnect(); l.disconnect(); g.disconnect(); p.disconnect() } }
    const v = L.voice; v.level = on ? level : -99
    if (Math.abs(v.level - L.level) > .4) { L.level = v.level; v.gain.gain.setTargetAtTime(on ? db(level) : 0, t, tau) }
    L.pan!.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), t, .25); L.low!.frequency.setTargetAtTime(lp, t, .5)
    if (on) L.quiet = 0; else if (!L.quiet) L.quiet = t; else if (t - L.quiet > 4) { stop(v, .1); L.voice = null }
  }
  const mx: Mixer = { whole, ac, sounds, bytes: 0, voices: [], log: null, dropped: 0, most: 0, play, loop, stop, skip: null, less: null,
    under(k, seconds = 1) { const t = ac.currentTime, g = back.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1 - .8 * Math.max(0, Math.min(1, k)), t + Math.max(.02, seconds)) },
    one(kind, o) { let n = 0; while (sounds.has(`${kind}_${n + 1}`)) n++; if (!n) return null; let k = Math.floor(random() * n); if (n > 1 && k === last.get(kind)) k = (k + 1) % n; last.set(kind, k); return play(`${kind}_${k + 1}`, o) },
    bundle(name) { let p = asked.get(name); if (!p) asked.set(name, p = read(name).catch(e => { console.warn('sound bundle', name, e); asked.delete(name) })); return p }, ready: n => done.has(n),
    duck(down, hold, back) { const t = ac.currentTime, g = world.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(db(-down), t + .14); g.setValueAtTime(db(-down), t + .14 + hold); g.linearRampToValueAtTime(1, t + .14 + hold + back) },
    deaf(down, hz, wait, hold, back) { const t = ac.currentTime + wait, g = ears.gain, f = dull.frequency; g.setValueAtTime(1, t); g.linearRampToValueAtTime(db(-down), t + .12); g.setValueAtTime(db(-down), t + .12 + hold); g.linearRampToValueAtTime(1, t + .12 + hold + back)
      f.setValueAtTime(15000, t); f.exponentialRampToValueAtTime(hz, t + .12); f.setValueAtTime(hz, t + .12 + hold); f.exponentialRampToValueAtTime(15000, t + .12 + hold + back) },
    away(on, sec, wait = 0) { const t = ac.currentTime, g = master.gain; g.cancelScheduledValues(t); g.setValueAtTime(on ? g.value : 0, t); if (wait) g.setValueAtTime(on ? g.value : 0, t + wait); g.linearRampToValueAtTime(on ? 0 : 1, t + wait + sec) },
    voice(buf, gain, rate) { const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; src.playbackRate.value = rate; g.gain.value = gain; src.connect(g).connect(own); src.onended = () => { src.disconnect(); g.disconnect() }; src.start(); return () => src.stop() },
    breath(into, hard) { const n = Math.ceil(ac.sampleRate * (into ? .42 : .55)), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) { const u = i / n; d[i] = (random() * 2 - 1) * Math.sin(Math.PI * Math.min(1, u * (into ? 1 : 1.3))) ** 2 * (u < .77 || into ? 1 : 0) }
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); src.buffer = buf; f.type = 'bandpass'; f.frequency.value = into ? 1500 : 850; f.Q.value = .8; g.gain.value = .02 + .16 * Math.max(0, hard) ** 2; src.connect(f).connect(g).connect(own); src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect() }; src.start() },
    mute(on) { muter.gain.setTargetAtTime(on ? 0 : 1, ac.currentTime, .05) },
    fadeIn(sec) { const t = ac.currentTime; master.gain.setValueAtTime(0, t); master.gain.linearRampToValueAtTime(1, t + sec) } }
  return mx
}
