import type { Mixer } from '../sound/mixer'
import { WINTER } from '../winter/land'
/* K-hook. Bare feet (walk-team/G-steps) instead of the boots, loaded beside the bundles into the same mixer. public/steps/steps.json: gain of each, set so that walking is as loud as the old steps and running 5 dB louder.
   Odd numbers are the left foot, even the right; never the same twice in a row. Until they are there the old ones sound. */
let asked: Mixer | null = null; const gain: Record<string, number> = {}, last = new Map<string, string>()
export function loadSteps(mx: Mixer) {
  if (WINTER || asked === mx) return; asked = mx /* the orc has his own steps in snow and on ice; nobody wrote down where the recordings in steps/ come from, so the finished game does not carry them */
  void fetch('steps/steps.json').then(r => r.json()).then(async (G: Record<string, number>) => { for (const name of Object.keys(G)) { const buf = await mx.ac.decodeAudioData(await (await fetch(`steps/${name}.ogg`)).arrayBuffer()); gain[name] = G[name]; mx.sounds.set(name, { name, buf, on: .005, hit: .005, info: { k: name, g: G[name], hit: .005, on: .005 } }) } }).catch(e => console.warn('bare steps', e))
}
/** the file for this foot; null: not there (yet) */
export function bare(ground: string, running: boolean, side: number): string | null {
  const kind = `me_${ground}_${running ? 'run' : 'walk'}`, mine = (side < 0 ? [1, 3, 5] : [2, 4]).map(n => `${kind}_${n}`).filter(n => n in gain && n !== last.get(kind)); if (!mine.length) return null
  const n = mine[Math.floor(Math.random() * mine.length)]; last.set(kind, n); return n
}
