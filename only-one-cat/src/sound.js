// All sound. There is only one cat, heard twice: small beside you, huge from the sky (the g_ files, made by tools/sound.py).
// Usable before the first click: one-shots are dropped, loop and music levels are remembered and applied by start().
const BASE = (import.meta.env?.BASE_URL ?? '/') + 's/', PAD = .15            // PAD: wrapped margin of the loop files
const MIX = { cat: .8, giant: 1, pad: .35, slam: 1.15, step: .5, voice: .7, world: .7, break: .8, amb: .42, ui: .5, music: .38 }
const ALIAS = { meow_short: 'meow', meow_asking: 'ask', trill: 'chirp', step: 'walk', lapping: 'lap', breath: 'g_breath', wind: 'cicada', ball: 'roll', paw_slam: 'slam', swipe_paw: 'swipe' }
const FIRST = ['cat', 'steps', 'sea', 'world', 'music']

export default function sound(ctx) {
  const Base = globalThis.BaseAudioContext
  let ac = Base && ctx instanceof Base ? ctx : ctx?.audio ?? null, man = null, loading = null, master, bed, sfx, muted = false, voices = 0
  const buf = {}, loops = new Map(), last = {}, ear = { x: 0, y: 5, z: 11 }
  let tune = null, want = { which: null, volume: 1 }

  function graph() {
    master = ac.createGain(); master.gain.value = muted ? 0 : 1
    const comp = ac.createDynamicsCompressor(), clip = ac.createWaveShaper(), out = ac.createGain()
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = .004; comp.release.value = .3
    const curve = new Float32Array(2049)   // straight up to 0.7, then rounds off under 0.93: a slam is loud, never a crackle
    for (let i = 0; i < 2049; i++) { const x = i / 1024 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < .7 ? a : .7 + .23 * Math.tanh((a - .7) / .23)) }
    clip.curve = curve; out.gain.value = .85
    bed = ac.createGain(); sfx = ac.createGain()
    bed.connect(master); sfx.connect(master); master.connect(comp).connect(out).connect(clip).connect(ac.destination)
  }

  async function load() {
    try { man = await (await fetch(BASE + 'files.json')).json() } catch { loading = null; return }
    for (const group of FIRST) {
      const todo = Object.keys(man).filter(n => man[n].group === group)
      await Promise.all(Array.from({ length: 6 }, async () => {
        for (let n; (n = todo.shift());) {
          try { buf[n] = await ac.decodeAudioData(await (await fetch(BASE + n + '.mp3')).arrayBuffer()) } catch { continue }   // a missing file stays silent
          if (loops.has(n)) apply(n)
          if (n === 'music_' + want.which) playTune()
        }
      }))
    }
  }

  function resolve(name, giant) {
    if (!man) return null
    name = ALIAS[name] ?? name
    for (const n of giant && !name.startsWith('g_') ? ['g_' + name, name] : [name, 'g_' + name]) {
      if (man[n]) return n
      const all = Object.keys(man).filter(k => k.startsWith(n + '_') && /^\d+$/.test(k.slice(n.length + 1)))
      if (all.length) { let k; do k = all[Math.random() * all.length | 0]; while (all.length > 1 && k === last[n]); return last[n] = k }
    }
    return null
  }

  function panner(at, big, near = 3) {   // near: metres at which it is still full
    const p = ac.createPanner()
    p.panningModel = big ? 'equalpower' : 'HRTF'; p.distanceModel = 'inverse'
    p.refDistance = big ? 55 : near; p.rolloffFactor = big ? .45 : .8
    place(p, at)
    return p
  }
  function place(p, at) { if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z } else p.setPosition(at.x, at.y, at.z) }

  function play(name, { at, volume = 1, rate = 1, giant = false, delay = 0 } = {}) {
    try {
      if (!ac || !master || !(volume > 0)) return
      let n = resolve(name, giant)
      if (!n || !buf[n] || voices > 48) return
      const big = giant || n.startsWith('g_'), fake = giant && !n.startsWith('g_'), kind = man[n].kind, t = ac.currentTime + delay
      if (t - (last['t' + n] ?? -1) < .03) return
      last['t' + n] = t
      const src = ac.createBufferSource(), g = ac.createGain(), spread = kind === 'ui' ? 0 : big ? .03 : .06
      src.buffer = buf[n]; src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * spread) * (fake ? .35 : 1)
      g.gain.value = volume * (MIX[kind] ?? .7)
      let node = src.connect(g)
      if (fake) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; node = node.connect(f) }   // no giant file: slow it down here
      if (at) node = node.connect(panner(at, big, { amb: 20, world: 8, break: 8, slam: 8 }[kind]))
      node.connect(sfx)
      voices++; src.onended = () => { voices--; node.disconnect() }
      src.start(t)
      if (kind === 'slam' && !n.startsWith('g_pad')) duck(.5 * Math.min(1, volume), .9, delay)
    } catch (e) { console.warn('sound', name, e) }
  }

  // small one at once, the giant one when its sound has crossed the sea
  function pair(name, atSmall, atBig, volume = 1) {
    const d = atBig ? Math.hypot(atBig.x - ear.x, atBig.y - ear.y, atBig.z - ear.z) / 340 : 0
    play(name, { at: atSmall, volume })
    play(name, { at: atBig, volume, giant: true, delay: d })
    return d
  }

  function source(n, out, offset) {
    const src = ac.createBufferSource()
    src.buffer = buf[n]; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + man[n].len
    src.connect(out); src.start(0, PAD + offset * man[n].len)
    return src
  }

  function apply(n) {
    const l = loops.get(n)
    if (!ac || !master || !buf[n]) return
    const t = ac.currentTime, big = n.startsWith('g_') || n === 'rumble'
    if (!l.src) {
      if (!(l.volume > 0)) return
      l.gain = ac.createGain(); l.gain.gain.value = 0
      l.pan = l.at ? panner(l.at, big) : null
      if (l.pan) l.gain.connect(l.pan).connect(sfx)
      else l.gain.connect(man[n].kind === 'amb' ? bed : sfx)
      l.src = source(n, l.gain, Math.random())
    }
    if (l.pan && l.at) place(l.pan, l.at)
    l.gain.gain.setTargetAtTime(l.volume * (MIX[man[n].kind] ?? .7), t, .07)
    if (l.volume > 0) { if (l.stopping) { l.src.stop(1e9); l.stopping = false } }
    else if (!l.stopping) { l.stopping = true; l.src.stop(t + .6); l.src.onended = () => { if (l.volume > 0) { l.src = null; l.stopping = false; apply(n) } else { l.gain.disconnect(); l.src = null; l.stopping = false } } }
  }

  // may be called every frame: nothing is rebuilt while the level and place stay the same
  function loop(name, volume, { at, giant = false } = {}) {
    try {
      let n = ALIAS[name] ?? name
      if (giant && !n.startsWith('g_')) n = 'g_' + n
      const l = loops.get(n) ?? loops.set(n, { volume: 0 }).get(n)
      const moved = at && (!l.at || l.at.x !== at.x || l.at.y !== at.y || l.at.z !== at.z)
      if (Math.abs(l.volume - volume) < .005 && !moved && (l.src || !volume)) return
      l.volume = volume
      if (at) l.at = { x: at.x, y: at.y, z: at.z }
      if (man) apply(n)
    } catch (e) { console.warn('sound', name, e) }
  }

  function playTune() {
    try {
      if (!ac || !master) return
      const { which, volume } = want, n = which && 'music_' + which, t = ac.currentTime, to = volume * MIX.music
      if (tune && tune.n === n) { ramp(tune.gain.gain, to, t, 1.5); return }
      if (n && !buf[n]) return                       // keeps the old tune until the new one is there
      if (tune) { ramp(tune.gain.gain, 0, t, 1.5); tune.src.stop(t + 1.6); tune = null }
      if (!n) return
      const gain = ac.createGain(); gain.gain.value = 0; gain.connect(bed)
      tune = { n, gain, src: source(n, gain, 0) }
      ramp(gain.gain, to, t, 1.5)
    } catch (e) { console.warn('sound music', e) }
  }
  function ramp(p, to, t, s) { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.linearRampToValueAtTime(to, t + s) }
  function music(which, volume = 1) {
    if (which === want.which && volume === want.volume) return
    want = { which: volume > 0 ? which : null, volume }
    playTune()
  }

  let duckEnd = 0, duckTo = 1
  // amount 0..1 is how much music and ambience give way
  function duck(amount, seconds = 1, delay = 0) {
    if (!ac || !bed) return
    const t = ac.currentTime + delay, to = 1 - Math.min(1, Math.max(0, amount))
    duckTo = t < duckEnd ? Math.min(duckTo, to) : to; duckEnd = Math.max(duckEnd, t + seconds)
    bed.gain.cancelScheduledValues(t); bed.gain.setTargetAtTime(duckTo, t, .05); bed.gain.setTargetAtTime(1, duckEnd, .35)
  }

  function listener(p, f) {
    ear.x = p.x; ear.y = p.y; ear.z = p.z
    const l = ac?.listener
    if (!l) return
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z
      if (f) { l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0 }
    } else { l.setPosition(p.x, p.y, p.z); if (f) l.setOrientation(f.x, f.y, f.z, 0, 1, 0) }
  }

  function mute(m) { muted = !!m; if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ac.currentTime, .03) }

  const offline = () => globalThis.OfflineAudioContext && ac instanceof globalThis.OfflineAudioContext
  function wake() { if (ac && !offline()) (document.hidden ? ac.suspend() : ac.resume())?.catch(() => {}) }

  // call from a click; the promise resolves when every file is in
  function start() {
    try {
      if (!ac) { const A = globalThis.AudioContext || globalThis.webkitAudioContext; if (!A) return Promise.resolve(); ac = new A() }
      if (!master) { graph(); globalThis.document?.addEventListener('visibilitychange', wake) }
      wake()
      return loading ??= load()
    } catch (e) { console.warn('sound', e); return Promise.resolve() }
  }

  return { start, audioIn: a => { ac = a }, play, pair, loop, music, duck, listener, mute, get audio() { return ac }, get files() { return man } }
}
