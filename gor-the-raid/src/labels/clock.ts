/* Owner W15. How fast time goes while somebody reads, and that picture and sound are together again afterwards.
   1 normal, about an eighth while a page is open (sound 10 dB softer), 0 in the chase and the roar: the whole scene waits, and the sound with it.
   Picture and sound have two different clocks (ctx.time and the sound card's). They cannot stop and start at the same moment: the sound first has to fade so that it does not click, and the browser needs some time for suspend() and resume().
   So nothing is counted here, it is measured: `base` is sound minus picture just before the stop. Afterwards the sound stays silent until the picture has caught up with it, and the last hundredths are made up by the picture, at most 12 % faster for a moment, or slower. */
export interface Sound { ac: AudioContext; duck(down: number, hold: number, back: number): void }
export interface Clock { /** once per picture. goal: 1, less, or 0 = stand */ tick(dt: number, goal: number): void; /** still something to do, although nothing is open any more */ readonly busy: boolean; /** the sound is still to be heard or fading */ readonly sounds: boolean }
const FADE = .15 /* mixer.ts duck() needs .14 s */, MOST = 3000
export function createClock(frame: { pace: number }, time: () => number, sound: () => Sound | null | undefined): Clock {
  let level = 0 /* 0 normal, 1 softer, 2 silent */, pace = 1, base = NaN, down = 0, silent = false, rising = false, ran = false, froze = 0, since = 0, off = 0, late = .04 /* s that the sound needs to start again, learned */, mine: Sound | null = null
  // sound/index.ts starts a stopped sound again at every key and click: as long as the scene stands it is stopped again at once
  const guard = () => { if (silent && mine?.ac.state === 'running') void mine.ac.suspend() }
  const softly = (m: Sound) => m.duck(level === 1 ? 10 : 0, level === 1 ? 3600 : 0, .3), free = () => { base = NaN; rising = false }
  return { get busy() { return level !== 0 || base === base || pace !== 1 }, get sounds() { return !!mine && !silent && mine.ac.state === 'running' },
    tick(dt, goal) {
      const m = sound() ?? null, d = goal - pace, t = performance.now(); let more = 0; pace = Math.abs(d) < .01 || goal === 0 && pace < .02 ? goal : pace + d * (1 - Math.exp(-dt * 14))
      if (m && m !== mine) { mine?.ac.removeEventListener('statechange', guard); (mine = m).ac.addEventListener('statechange', guard) }
      if (m) { const want = goal === 0 ? 2 : goal < 1 ? 1 : 0
        if (want !== level) { level = want; since = t; if (want < 2) { if (base !== base || rising) softly(m) } else { if (base !== base) base = m.ac.currentTime - time(); rising = false; if (!silent) { m.duck(60, 3600, .3); down = m.ac.currentTime } } }
        if (base === base) { const ahead = m.ac.currentTime - time() - base
          if (rising) { // it was asked to go on: does it run yet, and how far is it off?
            if (!ran && m.ac.currentTime > froze) { ran = true; off = ahead; late = Math.max(0, Math.min(.25, late * .5 + .5 * ((t - since) / 1000 - (m.ac.currentTime - froze)))); since = t }
            if (ran) { off += (ahead - off) * (1 - Math.exp(-dt * 18)); if (level || Math.abs(off) < .008 && Math.abs(ahead) < .02 && t - since > 150) free(); else if (pace === 1) more = Math.min(.12, off * 8) }
            // the sound card is slow, or E came again and again: the picture waits for it
            more = Math.max(-.7 * pace, Math.min(more, ahead < -.03 ? (ahead + .03) * 10 : 1)); if (t - since > MOST) free() }
          else { if (!silent && (m.ac.state !== 'running' || m.ac.currentTime - down >= FADE)) { if (level === 2 || ahead > late) { silent = true; guard() } }
            // the picture is as far as the sound: it may be heard again (after MOST in any case, never lost)
            if (level < 2 && (silent || m.ac.currentTime - down >= FADE) && (ahead <= late * pace || t - since > MOST)) { silent = false; rising = true; ran = false; froze = m.ac.currentTime; since = t; softly(m); void m.ac.resume() } } } }
      frame.pace = base === base ? pace + more : pace } }
}
