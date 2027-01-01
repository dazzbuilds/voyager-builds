import type { Animal } from './animal'
import { turnTo } from './body'
import type { Living } from './mind'
import { NUMBERS as Q } from './numbers'
/* M1. The great roar, GUESS: nobody knows whether he had such a voice. It tells everybody where he is and spoils the hunt, so he needs a reason: somebody comes close to what he has caught, or stands beside him when he wakes.
   Once in a walk at most, in many never. The movement and its clock are Astra's (out/astra/dino/free/voice). */
/** begins it if there is still one left, somebody to threaten and breath for it */
export function threat(m: Living, a: Animal, who: string, why: string) { if (m.roared || a.roaring > 0 || !a.body.can('roar') || a.needs.breath < .5 || a.v > .5) return false; m.roared = true; a.roaring = Q.roarFor.v; a.roarAt = who; a.roarWhy = why; m.tell('roars', a, who); return true }
/** while it lasts nothing else counts */
export function roaring(m: Living, a: Animal, dt: number) { if (a.roaring <= 0) return false; const was = a.roaring, b = a.known.get(a.roarAt), ask = a.ask; a.roaring -= dt; a.goal = null; ask.speed = 0; ask.do = 'roar'; ask.tense = 1; ask.eyes = 1; ask.stir = ''; if (b) { m.gaze(a, b.x, b.z, 1.6); ask.heading = turnTo(b.x - a.x, b.z - a.z) } a.why = a.roarWhy
  if (was > Q.roarFor.v - Q.roarOpen.v && a.roaring <= Q.roarFor.v - Q.roarOpen.v) m.sound(a.x, a.z, Q.roarReach.v, a.id, 'trex'); if (a.roaring <= 0) { ask.do = 'stand'; if (b) a.peace.set(a.roarAt, Math.hypot(b.x - a.x, b.z - a.z)) } return true }
/** the low far call with shut mouth, a habit of the early morning: only while he stands on his round and nobody is near enough to be hunted. Everybody in reach lifts the head */
export function farCall(m: Living, a: Animal, dt: number) { const ask = a.ask; if (a.callAt < 0) a.callAt = m.time - Math.log(1 - a.rnd()) * Q.callEvery.v
  if (a.calling <= 0) { if (m.time < a.callAt || a.act.name !== 'round' || a.act.stage < 20 || a.v > .05 || !a.body.can('call')) return false; a.callAt = m.time - Math.log(1 - a.rnd()) * Q.callEvery.v; a.calling = Q.callFor.v; m.tell('calls', a); m.sound(a.x, a.z, Q.callReach.v, a.id, 'trex') }
  a.calling -= dt; a.goal = null; ask.speed = 0; ask.heading = null; ask.do = a.calling > 0 ? 'call' : 'stand'; a.why = 'Calls low, with shut mouth: here I am.'; return true }
