import type { Ctx } from '../core/types'
/* STAND-IN for M1's mind of the crocodile (src/living/croc.ts). It only looks at distances: sun, water when somebody comes, out again when it has been quiet. All numbers GUESS (12 m: coordinator).
   Same form as M1's `living.think('croc1')`: asked 8 times a second, gets where the body is, answers in the words of Astra's Lake (lake/lake.mjs). */
export interface Me { x: number; z: number; turn: number; speed: number }
export interface Wish { action: 'bask' | 'notice' | 'walk' | 'enter' | 'leave' | 'flee' | 'swim' | 'float' | 'dive' | 'hunt'; speed?: number; heading?: number; depth?: number; look?: number[] }
export type Mind = (me: Me) => Wish
export interface Haul { /** where it lies in the sun; none = stays in the water */ dry?: [number, number]; turn: number; /** round wood on the way to the water */ way?: [number, number][]; /** deep water it goes to */ out: [number, number]; /** open water where it drifts to and fro */ drift?: [number, number][] }
/** Measured 24 Dec on NEXT's land of 21:36: about 650 bank places and directions, each seen from the path every three metres with and without him, points of the picture that change. Flat, no wood in the way, sun.
   (10.5, 89) the walk sees him from metre 117 at 17 m; at metre 123 he is 11.5 m away. Other good ones, always 16 to 23 m away, metre 195 to 216, but in shade and mist: (-58.5, 65, 4.32) and (-57, 64.5, 3.98) */
export const HOMES: Record<string, Haul> = { /** round the end of a small log, then between two others, 6 m from the turtles' log */ croc1: { dry: [10.5, 89], turn: 2.7, way: [[8, 90.7], [4.8, 91.1]], out: [-1.5, 93.2] }, /** beside the sunken log, 11 m from metre 163 */ croc2: { turn: -1.8, out: [-11.27, 70.46], /** 1 to 1.3 m deep, between the three logs and east of them, across the view from metre 150 to 170 */ drift: [[-7.2, 71.6], [-3.6, 72.6], [-5.6, 75.2], [-7.8, 72.4], [-11.27, 70.46]] } }
export function standIn(ctx: Ctx, home: Haul): Mind {
  let state: 'bask' | 'enter' | 'flee' | 'dive' | 'float' | 'leave' | 'drift' = home.dry ? 'bask' : 'float', since = 0, quiet = 0, watched = 0, heavy = 0, leg = 0, X = home.out[0], Z = home.out[1]; let at = 0; const v = ctx.visitor, way = home.way ?? [], go = (s: typeof state) => { state = s; since = 0; quiet = 0; at = s === 'leave' ? way.length - 1 : 0 }
  ctx.events.on('step', e => { if (e.who !== 'visitor' && e.weight > 300 && Math.hypot(e.position.x - X, e.position.z - Z) < (state === 'bask' ? 24 : 9)) heavy = 6 })
  return me => { const dt = 1 / 8, d = Math.hypot(v.position.x - me.x, v.position.z - me.z), to = (p: [number, number]) => ({ heading: Math.atan2(me.x - p[0], me.z - p[1]), left: Math.hypot(me.x - p[0], me.z - p[1]) }), rash = d < 6.5 || d < 17 && v.noise > .75; X = me.x; Z = me.z; since += dt; heavy = Math.max(0, heavy - dt)
    const near = d < 11.5 || heavy > 0; watched = v.speed > .3 && d < 21 ? 5 : Math.max(0, watched - dt)
    switch (state) {
      case 'bask': if (rash) go('flee'); else if (near) go('enter'); else return watched > 0 ? { action: 'notice', look: [v.position.x, v.position.y + v.eye, v.position.z] } : { action: 'bask' }
      case 'enter': case 'flee': { if (rash && state === 'enter') state = 'flee'; let q = to(way[at] ?? home.out); if (way[at] && q.left < .5) q = to(way[++at] ?? home.out); const fast = state === 'flee'; if (!way[at] && q.left < 1 || since > 60) go(fast ? 'dive' : 'float'); return fast ? { action: 'flee', heading: q.heading, depth: .4 } : { action: 'enter', heading: q.heading, speed: ctx.world.water(me.x, me.z) !== null ? .5 : .42 } }
      case 'dive': if (since > 14 && d > 7 && heavy <= 0) go('float'); return { action: 'dive' }
      case 'float': if (d < 5.5 || d < 13 && v.noise > .75 || !home.dry && heavy > 0) go('dive'); quiet = d > 14 && heavy <= 0 ? quiet + dt : 0; if (quiet > 75 && home.dry) go('leave')
        // living crocodiles do not wait for a walker who comes along the bank: they glide away slowly, stop, look, glide on, head and back plates out (RELATIVE, from memory; metres and seconds GUESS). With nobody near a change of place now and then
        if (state === 'float' && home.drift && since > (d < 17 ? 4 + leg % 3 * 2.5 : 48)) go('drift'); return { action: 'float' }
      case 'drift': { const p = home.drift![leg % home.drift!.length], q = to(p); if (d < 5.5 || heavy > 0) go('dive'); else if (q.left < .6 || since > 25) { leg++; go('float') } return { action: 'swim', heading: q.heading, speed: .42 } }
      case 'leave': { let q = to(way[at] ?? home.dry!); if (way[at] && q.left < .5) q = to(way[--at] ?? home.dry!); const deep = (ctx.world.water(me.x, me.z) ?? -9) - ctx.world.height(me.x, me.z) > .3; if (near) go('float'); else if (!way[at] && q.left < .35 || since > 120) go('bask'); return { action: deep ? 'swim' : 'leave', heading: q.heading, speed: deep ? .5 : .28 } } } }
}
