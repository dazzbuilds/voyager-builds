import type { Animal } from './animal'
import { wrap } from './body'
import type { Living } from './mind'
import { prowl, rear } from './steer'
/* L-rex. Fault A of J-wild: he stood four seconds at 7 m and did nothing, because the one turn he wished for was shut by trunks.
   Living large predators hold still before the rush for .3 to 1 s only (RELATIVE; the coordinator's figure, not looked up again here). Anything longer near prey is turned into movement.
   Standing is judged by where he IS (8 cm or 7 degrees since he last moved), not by what the body says of its speed: in the page a shut-in body reports a turn that it never makes. */
const NEAR = 17, STILL = .5, CARRIED = .9
export function restless(m: Living, a: Animal) { const b = a.known.get('visitor'), G = m.guest, act = a.act.name, d = Math.hypot(G.x - a.x, G.z - a.z)
  const on = !!b && !m.den && !m.caught && a.needs.hunger > .5 && d < NEAR && act !== 'eat' && act !== 'rest' && act !== 'roar' && a.ask.do !== 'roar' && a.ask.do !== 'call' && a.ask.do !== 'lie' && m.time >= a.crouch && a.backing <= 0
  const R = a.ref
  if (!on || Math.hypot(a.x - R.x, a.z - R.z) > .08 || Math.abs(wrap(a.turn - R.turn)) > .12) { R.x = a.x; R.z = a.z; R.turn = a.turn; R.t = m.time }
  if (!on) { a.prowl = null; return }
  const still = m.time - R.t, ask = a.ask
  /* his wish this step, before anything here: a free course or a turn */ const wished = ask.speed > .1 || ask.heading !== null && Math.abs(wrap(ask.heading - a.turn)) > .1
  if (a.prowl && (m.time >= a.prowl.until || act === 'rush' && ask.speed > 1 && still < CARRIED)) a.prowl = null
  // a chosen move that the feet do not carry out is given up for the other side
  if (a.prowl && still > 1.3 && m.time > a.prowl.until - .8) { a.prowl = null; a.circle *= -1 }
  if (!a.prowl) { if (still < (wished ? CARRIED : STILL)) return
    a.prowl = prowl(m, a, b!.x, b!.z)
    // wedged: he steps back out of it, as the others do (steer.ts rear: only as far as the tail has room)
    if (!a.prowl) { const n = a.body.can('back') ? Math.min(3, Math.floor(rear(m, a, 1.2 * a.size) / (.36 * a.size) + .05)) : 0; if (n) { ask.do = 'back'; ask.steps = n; ask.speed = 0; ask.heading = a.turn; a.backing = n * 1.23 * Math.sqrt(a.size) + .4; m.gaze(a, b!.x, b!.z); return } } }
  const P = a.prowl; m.gaze(a, b!.x, b!.z); ask.tense = 1
  if (P) { a.goal = null; ask.do = P.what === 'walk' ? 'walk' : 'creep'; ask.speed = P.v; ask.heading = P.h
    if (typeof a.why === 'string' || a.why) a.why = `Hungry and near you: does not stand, works its way round, ${Math.max(1, Math.round(d))} m.` }
  /* shut in or only turning on the spot beside you: the neck and the jaws go on */ if ((!P || P.what === 'turn' || still > 1) && d < 8) ask.do = m.time % 1.7 < .7 ? 'bite' : 'alert'
}
