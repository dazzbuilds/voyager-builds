// Sounds made with Voyager (Eleven Sound Effects v3), cut and evened out by tools/snd.py. In slow motion they get deeper.
import { later } from './steps.js'
const BIRDS = ['owl', 'penguin', 'goose', 'jay', 'crow', 'cockatoo'], VOICE = ['grumble', 'whee', 'oof'], NAMES = [...BIRDS.flatMap(b => VOICE.map(v => `${b}_${v}`)), 'stretch', 'snap', 'wind', 'flap', 'crack', 'wood', 'glass', 'bottle', 'straw', 'stone', 'bell', 'meadow', 'roll', 'honk', 'scream', 'peaks', 'slide', 'steps', 'snow', 'sea', 'splash', 'twigs', 'knock', 'creak', 'flume', 'cheer', 'drop']
import LEN from './covelen.js'
const AWAY = ['crack', 'wood', 'glass', 'bottle', 'straw', 'stone', 'meadow', 'roll', 'honk', 'scream', 'peaks', 'slide', 'snow', 'flume', 'cheer', ...['owl', 'penguin', 'goose', 'jay', 'crow', 'cockatoo'].map(b => b + '_oof')]          // not heard in the first minute
const raw = Object.fromEntries(NAMES.map(n => [n, later(AWAY.includes(n) ? 7 : 2.2, () => fetch(`s/${n}.ogg`).then(r => r.ok && /ogg|audio/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : null).catch(() => null))])), buf = {}, now = {}, last = {}, loops = {}; export const heard = {}
let A, out, slow = 1, bed = 'peaks'; const R = Math.random
// how loud each one is, and how much its pitch may wander
const MIX = { grumble: [.42, .06], whee: [.40, .05], oof: [.62, .08], stretch: [.34, .04], snap: [.85, .05], wind: [.40, .08], flap: [.6, .06], crack: [.62, .18], wood: [.55, .28], glass: [.50, .14], bottle: [.45, .16], straw: [.42, .15], stone: [.60, .15], bell: [.50, 0], honk: [.85, .04], scream: [.70, .04], steps: [.3, .15], snow: [.55, .15], splash: [.7, .1], twigs: [.7, .16], knock: [.9, .04], creak: [.7, 0], cheer: [.6, .03], drop: [.7, .08] }
const loop = (n, v) => { if (!A || !buf[n]) return; let l = loops[n]; if (!l) { if (v <= 0) return; const s = A.createBufferSource(), g = A.createGain(); s.buffer = buf[n]; s.loop = true; g.gain.value = 0; s.connect(g).connect(out); s.start(); l = loops[n] = { s, g }; heard[n] = 1 } l.g.gain.setTargetAtTime(v, A.currentTime, n === 'roll' || n === 'slide' ? .09 : .8); return l }
export function wake() { if (A) { if (A.state === 'suspended') A.resume(); return }
  A = new AudioContext(); const c = A.createDynamicsCompressor(); c.threshold.value = -12; c.ratio.value = 5; c.attack.value = .002; c.release.value = .16; out = A.createGain(); out.gain.value = .9; out.connect(c).connect(A.destination)
  for (const n of NAMES) raw[n].then(b => b && A.decodeAudioData(b)).then(b => { if (!b) return; buf[n] = b; if (n === bed) loop(n, .16) }).catch(() => {}) }
export const ambience = n => { if (n === bed) return; loop(bed, 0); bed = n; loop(n, .16) }
export const tempo = k => { slow = k }
// a rolling boulder: louder and higher the faster it turns
export const roll = v => { const l = loop('roll', v > .03 ? .55 * Math.min(1, v * 1.4) : 0); if (l) l.s.playbackRate.setTargetAtTime((.7 + .5 * v) * (slow < 1 ? .55 + .45 * slow : 1), A.currentTime, .1) }
export const glide = v => { const l = loop('slide', v > .02 ? .5 * Math.min(1, v) : 0); if (l) l.s.playbackRate.setTargetAtTime(.75 + .5 * v, A.currentTime, .1) }
export const stop = n => { const p = now[n]; if (!p || !A) return; p.g.gain.cancelScheduledValues(A.currentTime); p.g.gain.setTargetAtTime(0, A.currentTime, .018); now[n] = null }
// x: which bird speaks, or which bell rings
export const play = (n, v = 1, x = 0) => { if (!A) return; const voice = VOICE.includes(n), b = buf[voice ? `${x}_${n}` : n], t = A.currentTime, id = voice ? n + x : n; if (!b || !(v >= .03) || t - (last[id] ?? -1) < (voice ? .2 : n === 'bell' ? .3 : .032)) return; last[id] = t
  const [loud, wander] = MIX[n], s = A.createBufferSource(), g = A.createGain(), p = A.createStereoPanner(); s.buffer = b; s.playbackRate.value = (1 + (R() * 2 - 1) * wander) * (n === 'bell' ? [1, 1.189, .841][x] : 1) * (slow < 1 ? voice ? .80 + .2 * slow : .52 + .48 * slow : 1); p.pan.value = voice || n === 'snap' || n === 'stretch' ? 0 : (R() - .5) * .5
  g.gain.value = loud * Math.min(1.3, v); s.connect(g).connect(p).connect(out); s.start(); now[n] = { g }; heard[n] = (heard[n] || 0) + 1 }
// water running under you in the log flume
export const flow = v => loop('flume', v > .02 ? .5 * Math.min(1, v) : 0)
// a spoken line: returns how long it lasts. Fetched when first needed, or beforehand with ready(ids)
const said = {}, fetched = {}, take = id => said[id] ??= (fetched[id] ??= fetch(`s/say/${id}.ogg`).then(r => r.arrayBuffer())).then(b => A.decodeAudioData(b.slice(0)))
export const lines = ids => { for (const id of ids) later(/^o\d/.test(id) ? .5 : 6.5, () => fetched[id] ??= fetch(`s/say/${id}.ogg`).then(r => r.arrayBuffer())) }
let voice = null, tune = null
export const line = (id, v = 1, pan = 0) => { if (A) take(id).then(b => { hush(); const s = A.createBufferSource(), g = A.createGain(), p = A.createStereoPanner(); s.buffer = b; g.gain.value = 1.5 * v; p.pan.value = pan; s.connect(g).connect(p).connect(out); s.start(); voice = { s, g }; heard.line = (heard.line || 0) + 1; if (tune) { const n = A.currentTime; tune.g.gain.setTargetAtTime(tune.v * .45, n, .12); tune.g.gain.setTargetAtTime(tune.v, n + b.duration, .5) } }).catch(() => {}); return LEN[id] }
export const hush = () => { if (voice && A) { voice.g.gain.setTargetAtTime(0, A.currentTime, .03); voice = null } }
export const music = (n, v = .34) => { if (!A) return; if (tune) { tune.g.gain.setTargetAtTime(0, A.currentTime, .8); tune.s.stop(A.currentTime + 4); tune = null } if (n) fetch(`s/${n}.ogg`).then(r => r.arrayBuffer()).then(b => A.decodeAudioData(b)).then(b => { const s = A.createBufferSource(), g = A.createGain(); s.buffer = b; g.gain.value = v; s.connect(g).connect(out); s.start(); tune = { s, g, v }; heard.music = 1; s.onended = () => { if (tune?.s === s) tune = null } }).catch(() => {}) }
// a footfall, of the ground it lands on: four takes each, never the same twice running; `steps` stands in until the files are there
const GROUNDS = { sand: .42, wet: .45, earth: .4, wood: .42, rock: .38 }, takes = {}, was = {}
const fetchStep = id => fetch(`s/${id}.ogg`).then(r => r.ok && /ogg|audio/.test(r.headers.get('content-type') || '') ? r.arrayBuffer() : null).catch(() => null)
const rawSteps = Object.fromEntries(Object.keys(GROUNDS).flatMap(k => [1, 2, 3, 4].map(i => [`step_${k}_${i}`, later(2.3, () => fetchStep(`step_${k}_${i}`))])))
let decoding = false, stepped = 0
export const step = (kind, v = 1) => { if (!A || v < .05) return; if (!decoding) { decoding = true; for (const [id, r] of Object.entries(rawSteps)) r.then(b => b && A.decodeAudioData(b)).then(b => { if (b) takes[id] = b }).catch(() => {}) }
  if (A.currentTime - stepped < .03) return; stepped = A.currentTime
  if (kind === 'snow') return play('snow', v * .6); if (kind === 'water') { play('splash', v * .25); kind = 'wet' }
  const k = GROUNDS[kind] ? kind : 'sand', have = [1, 2, 3, 4].filter(i => takes[`step_${k}_${i}`] && i !== was[k]); if (!have.length) return play('steps', v * .7)
  const i = was[k] = have[R() * have.length | 0], s = A.createBufferSource(), g = A.createGain(), p = A.createStereoPanner(); s.buffer = takes[`step_${k}_${i}`]; s.playbackRate.value = (.92 + .16 * R()) * (slow < 1 ? .52 + .48 * slow : 1); g.gain.value = GROUNDS[k] * Math.min(1.3, v) * (.85 + .3 * R()); p.pan.value = (R() - .5) * .25; s.connect(g).connect(p).connect(out); s.start(); heard.step = (heard.step || 0) + 1 }
