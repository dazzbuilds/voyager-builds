import type { Mixer } from '../sound/mixer'
import { WINTER } from '../winter/land'
/* The visitor's breath: one at a time, in and out in turn. Running it is locked to the steps (one breath to two or three), standing it has its own beat.
   Real recordings (walk-team/G-breath, copied to public/breath by scripts/person_build.sh): me_<in|out>_<calm|run|spent>_<1..6>.wav, me_knock_1..3, me_catch_1..3.
   While a file is missing the mixer's noise stands in. Levels are GUESS: calm hardly heard, spent clearly over the steps. */
type Kind = 'calm' | 'run' | 'spent'
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x
export function createBreath(mixer: () => Mixer | null) {
  if (WINTER) mixer = () => null // the orc breathes, in osound/: no human recording or noise (the head still moves)
  const files = new Map<string, AudioBuffer | null>(), last: Record<string, number> = {}
  let ac: BaseAudioContext | null = null
  async function load(c: BaseAudioContext) {
    ac = c
    const names = [...['in', 'out'].flatMap(d => ['calm', 'run', 'spent'].flatMap(k => [1, 2, 3, 4, 5, 6].map(i => `me_${d}_${k}_${i}`))), ...['knock', 'catch'].flatMap(k => [1, 2, 3].map(i => `me_${k}_${i}`))]
    // what is there (the build writes the list), so that nothing missing is asked for
    const there: string[] = await fetch('breath/files.json').then(r => r.json()).catch(() => [])
    for (const n of names) if (there.includes(n + '.wav')) try { files.set(n, await c.decodeAudioData(await (await fetch(`breath/${n}.wav`)).arrayBuffer())) } catch { /* noise stands in */ }
  }
  /** a file of this group, never the same twice in a row */
  function pick(group: string, of: number): AudioBuffer | null {
    let i = 1 + Math.floor(Math.random() * of); if (i === last[group]) i = 1 + (i % of); last[group] = i
    return files.get(`${group}_${i}`) ?? null
  }
  let t = 0, busy = 0, into = true, steps = 0, spent = 0, hold = 0, catchIn = -1, hush: (() => void) | null = null, env = 0, envTo = 0, envRate = 6, noise = 0
  const out = { /** 0..1 how loud it is for the animals */ noise: 0, /** -1..1, the picture rides on it */ lift: 0, /** 0..1 through one breath, in until .4 */ phase: 0, spoken: [] as string[] }
  let inFor = .4, outFor = .55, at = 0, len = 1
  function say(kind: Kind, dir: 'in' | 'out', hard: number, most: number) {
    const m = mixer(); if (m && m.ac !== ac) void load(m.ac)
    const buf = pick(`me_${dir}_${kind}`, 6), db = kind === 'calm' ? -6 : kind === 'run' ? -5 + 4 * hard : -3 + 2 * hard /* the files carry their own steps: -31, -23, -20 LUFS */
    let dur = dir === 'in' ? inFor : outFor
    if (buf && m) { const rate = cl(buf.duration / Math.max(.2, most), 1, 1.35); dur = buf.duration / rate; hush = m.voice(buf, Math.pow(10, db / 20), rate) }
    else if (m && kind !== 'calm') m.breath(dir === 'in', hard)
    busy = t + dur; at = t; len = dur; envTo = dir === 'in' ? 1 : -1; envRate = 3 / Math.max(.2, dur)
    out.spoken.push(`${+t.toFixed(2)} ${dir} ${kind}`); if (out.spoken.length > 200) out.spoken.shift()
  }
  function one(group: 'knock' | 'catch') {
    const m = mixer(), buf = pick(`me_${group}`, 3); if (t < busy) hush?.(); hush = null; if (buf && m) hush = m.voice(buf, group === 'knock' ? 1 : .8, 1); else m?.breath(group === 'catch', 1)
    busy = t + (buf?.duration ?? .5); at = t; len = busy - t; envTo = group === 'catch' ? 1 : -1; envRate = 9; into = false
    out.spoken.push(`${+t.toFixed(2)} ${group}`); noise = 1
  }
  return {
    ...out, out,
    /** he hits the ground: the knock, half a second of nothing, then he catches air */
    fall() { one('knock'); catchIn = busy - t + .5; hold = t + catchIn + .6 },
    /** noticed, a roar close by, pain */
    catch_() { if (t < hold) return; if (t < busy) catchIn = busy - t; else one('catch'); hold = t + .7 + Math.max(0, busy - t) },
    step(air: number, running: boolean) {
      if (!running) return; steps++
      const per = air > .55 ? 3 : 2, hard = cl(1 - air), kind: Kind = spent > .6 ? 'spent' : 'run'
      if (t < busy || t < hold) return
      const beat = .33
      if (into) { if (steps % per === 0) { say(kind, 'in', hard, beat * .95); into = false } }
      else { say(kind, 'out', hard, beat * (per === 3 ? 1.9 : .98)); into = true }
    },
    update(dt: number, air: number, tired: boolean, speed: number) {
      t += dt; noise *= Math.exp(-dt * 1.5)
      // spent: stays until the breath is back, and calms over about 40 s
      spent = tired || air < .22 ? 1 : Math.max(0, spent - dt / 40 * (speed > 2.8 ? 0 : 1))
      if (catchIn >= 0 && (catchIn -= dt) < 0) one('catch')
      const running = speed > 2.8, hard = Math.max(cl(1 - air), spent)
      if (!running && t >= hold && t >= busy) {
        const kind: Kind = spent > .25 ? 'spent' : air < .65 ? 'run' : 'calm', gap = kind === 'calm' ? 1.6 : kind === 'run' ? .3 : .08 + .5 * (1 - spent)
        if (t >= busy + (into ? gap : 0)) { inFor = kind === 'calm' ? 1.3 : .42 + .2 * (1 - spent); outFor = inFor * 1.3; say(kind, into ? 'in' : 'out', hard, into ? inFor : outFor); into = !into }
      }
      env += ((t < busy ? envTo : 0) - env) * (1 - Math.exp(-dt * envRate))
      const level = spent > .25 ? spent : cl((.65 - air) / .65) * .6
      out.lift = env * (.15 + .85 * level); out.noise = Math.max(noise * .6, spent * .42, level * .2)
      const k = cl((t - at) / len); out.phase = envTo > 0 ? .4 * k : .4 + .6 * k
    },
  }
}
