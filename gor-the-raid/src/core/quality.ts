import { SETTINGS } from './settings'
import type { Ctx, Quality } from './types'
type Set = Omit<Quality, 'step'>
const high: Set = { level: 'high', lines: 1080, msaa: 4, detail: 1, depth: true, nearShadow: true, mirror: true, animals: 6, effects: 2 }, middle: Set = { ...high, level: 'middle', msaa: 2, detail: .7 }, low: Set = { ...middle, level: 'low', lines: 720, msaa: 0, detail: .4, depth: false, nearShadow: false, mirror: false, animals: 3, effects: 0 }
/** From best to cheapest. The walk goes down one step when it is too slow and up again when it runs well. */
export const STEPS: Set[] = [high, { ...high, mirror: false }, middle, { ...middle, mirror: false }, { ...middle, mirror: false, lines: 900, effects: 1 }, low, { ...low, lines: 540 }]
export const START = { high: 0, middle: 2, low: 5 }
export function apply(ctx: Ctx, step: number) { Object.assign(ctx.quality, STEPS[Math.max(0, Math.min(STEPS.length - 1, step))], { step: Math.max(0, Math.min(STEPS.length - 1, step)) }); ctx.events.emit('quality', ctx.quality) }
/** the middle picture time (s) at which each step is given up for the next one. The picture is what this game is about: it stays at 900 lines and more as long as the card gives a playable number of pictures; the two blurred steps are only for cards that cannot */ const SLOW = [.0235, .0235, .0245, .0255, .0315, .037]
/** call once per picture with the real time since the last one (s). A picture that hangs by itself, or while programs are being built, says nothing about the card (1 Jan: one hiccup at the start left the player with 540 lines for the whole game) */
export function pace(ctx: Ctx) { const last: number[] = []; let bad = 0, rough = 0, good = 0, wait = 15, idle = 6, since = 99, programs = -1, hung = false; return (dt: number) => { if (document.hidden || dt > .5 || SETTINGS.picture !== 'auto') { last.length = 0; return } if ((idle -= dt) > 0) return
  const n = ctx.renderer.info.programs?.length ?? 0; if (n !== programs) { programs = n; last.length = 0; return } const first = dt > .07 && !hung; hung = dt > .07; if (first) return
  last.push(dt); if (last.length < 45) return; last.sort((a, b) => a - b); const m = last[22], late = last[34], s = ctx.quality.step; last.length = 0; since += m * 45
  bad = m > SLOW[s] ? bad + (m > SLOW[s] * 1.6 ? 3 : 1) : 0; /* uneven pictures tire the eye: worth some detail, never the sharpness */ rough = s < 4 && late > .0325 ? rough + 1 : Math.max(0, rough - 1); good = m < .0185 && late < .0215 ? good + m * 45 : 0
  if ((bad >= 3 || rough > 4) && s < STEPS.length - 1) { apply(ctx, s + 1); /* a change costs some seconds of uneven pictures: what did not last is not tried again soon */ if (since < 90) wait = Math.min(300, wait * 2.5); idle = 3; bad = rough = good = 0 } else if (good > (s > 4 ? 6 : wait) && s > 0) { apply(ctx, s - 1); since = 0; idle = 3; bad = rough = good = 0 } } }
