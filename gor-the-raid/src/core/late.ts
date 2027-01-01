/* What comes after the first picture (ctx.lean: the game online). Whoever brings something late says so with add(); who needs it asks missing(). What nobody announced is there. */
import * as THREE from 'three'
import type { Ctx } from './types'
const open = new Map<string, Promise<unknown>>()
export const lean = (ctx: Ctx) => !!(ctx as unknown as { lean?: boolean }).lean, shown = (ctx: Ctx) => (ctx as unknown as { shown: Promise<void> }).shown
export const late = { add<T>(name: string, p: Promise<T>) { open.set(name, p); p.catch(e => console.error('late', name, e)).finally(() => open.delete(name)); return p }, /** when nothing announced is open any more */ async calm() { while (open.size) await Promise.allSettled(open.values()) }, missing: (names?: string[]) => names ? names.filter(n => open.has(n)) : [...open.keys()] }
/** stands in for a shape that comes later: nothing to see, but its programs can be built already */
export const stub = () => { const g = new THREE.BufferGeometry, z = (n: number) => new THREE.BufferAttribute(new Float32Array(3 * n), n); for (const [k, n] of [['position', 3], ['normal', 4], ['uv', 2], ['col', 4], ['ext', 4], ['piece', 3]] as [string, number][]) g.setAttribute(k, z(n)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); return g }
/** one thing per picture of the game, then the shadows of what never moves are drawn anew */
export const fill = async (ctx: Ctx, todo: (() => void)[]) => { for (const f of todo) { await new Promise(r => requestAnimationFrame(r)); f() } ((await ctx.ready('shadow'))?.api as { again?(): void } | undefined)?.again?.() }
/** the title picture stands still: a plant that comes while it is shown waits out of sight until the picture is black (free), else a whole wood jumps into view */
export const title = { on: false, more: [] as (() => void)[], free() { title.on = false; for (const f of title.more.splice(0)) f() } }
export { blob } from './blob'
