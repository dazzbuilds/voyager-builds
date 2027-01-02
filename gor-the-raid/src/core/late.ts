/* What comes after the first picture (ctx.lean: the game online). Whoever brings something late says so with add(); who needs it asks missing(). What nobody announced is there. */
import * as THREE from 'three'
import type { Ctx } from './types'
const open = new Map<string, Promise<unknown>>()
export const lean = (ctx: Ctx) => !!(ctx as unknown as { lean?: boolean }).lean, shown = (ctx: Ctx) => (ctx as unknown as { shown: Promise<void> }).shown
export const late = { add<T>(name: string, p: Promise<T>) { open.set(name, p); p.catch(e => console.error('late', name, e)).finally(() => open.delete(name)); return p }, /** when nothing announced is open any more */ async calm() { while (open.size) await Promise.allSettled(open.values()) }, missing: (names?: string[]) => names ? names.filter(n => open.has(n)) : [...open.keys()] }
/** stands in for a shape that comes later: nothing to see, but its programs can be built already */
export const stub = () => { const g = new THREE.BufferGeometry, z = (n: number) => new THREE.BufferAttribute(new Float32Array(3 * n), n); for (const [k, n] of [['position', 3], ['normal', 4], ['uv', 2], ['col', 4], ['ext', 4], ['piece', 3]] as [string, number][]) g.setAttribute(k, z(n)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); return g }
/** Whoever plays must not feel what is loaded behind him: one piece of work per picture of the game. But whoever stands before the title or a black picture and WAITS wants only one thing: that it comes. Then everything goes as fast as the computer can, and behind black nothing is drawn (dark). 2 Jan: whoever chose the ride stood before black for two minutes, without any line in between */
export const rush = { on: false, dark: false, calls: [] as (() => void)[], /** resolves as soon as somebody waits */ asked: () => rush.on ? Promise.resolve() : new Promise<void>(r => { rush.calls.push(r) }),
  start(dark: boolean) { rush.on = true; rush.dark = dark; for (const f of rush.calls.splice(0)) f() }, stop() { rush.on = rush.dark = false } }
let slice = 0
/** the next piece of work may be done now */
export const turn = (): Promise<unknown> => !rush.on ? new Promise(r => requestAnimationFrame(r)) : performance.now() - slice < 20 ? Promise.resolve() : new Promise<void>(r => setTimeout(() => { slice = performance.now(); r() }))
/** one thing per picture of the game, then the shadows of what never moves are drawn anew */
export const fill = async (ctx: Ctx, todo: (() => void)[]) => { for (const f of todo) { await turn(); f() } ((await ctx.ready('shadow'))?.api as { again?(): void } | undefined)?.again?.() }
/** the title picture stands still: a plant that comes while it is shown waits out of sight until the picture is black (free), else a whole wood jumps into view */
export const title = { on: false, more: [] as (() => void)[], free() { title.on = false; for (const f of title.more.splice(0)) f() } }
export { blob } from './blob'
