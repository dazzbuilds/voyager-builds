import * as THREE from 'three'
import type { Ctx } from '../core/types'
import * as shadow from '../shadow/glsl'
/* Where the sun really reaches: the finished shadow map is asked once on the card (one point per candidate), so swarms and webs stand in true light on any land. */
export async function sunAtPoints(ctx: Ctx, pts: Float32Array): Promise<Float32Array> {
  const n = pts.length / 3, W = 128, H = Math.max(1, Math.ceil(n / W)), d = new Float32Array(W * H * 4); for (let i = 0; i < n; i++) d.set([pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], 1], i * 4)
  const tex = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); tex.needsUpdate = true
  const draw = ctx.frame.full('small', `${shadow.GLSL}\nuniform highp sampler2D uAsk; void main(){ vec3 p = texelFetch(uAsk, ivec2(gl_FragCoord.xy), 0).xyz; o = vec4(sunThin(p)); }`, { uAsk: { value: tex } })
  const target = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }), was = ctx.renderer.getRenderTarget(), out = new Uint8Array(W * H * 4)
  draw(target); ctx.renderer.setRenderTarget(was); await ctx.renderer.readRenderTargetPixelsAsync(target, 0, 0, W, H, out); target.dispose(); tex.dispose()
  return Float32Array.from({ length: n }, (_, i) => out[i * 4] / 255)
}
/* What was asked once and for all (known.ts, made by scripts/small/known.mjs): every answer fetched back from the card holds the whole page up for 20 to 40 ms, however long one waits for it (N1, 25 Dec; read_ways.mjs), so while walking nothing is asked. `stamp` belongs to one land, one planting and one sun; on another the places are asked for as before */
export interface Known { stamp: number; /** by stretch of the way: x, y, z, r, h, n, metre */ midges: Record<number, number[][]>; /** by stretch: x, y, z, metre */ perches: Record<number, number[][]> }
export function stamp(w: Ctx['world']) { const P = w.places; let h = P.n; const add = (v: number) => { h = (Math.imul(h, 31) + Math.round(v * 100)) | 0 }; add(w.sun.x * 100); add(w.sun.z * 100); for (let i = 0; i < P.n; i++) { add(P.x[i]); add(P.z[i]); add(P.y[i]); add(P.size[i]); add(P.kind[i]) } return h >>> 0 }
/** the visitor's path as metres */
export function path(w: Ctx['world']) {
  const L = w.walk, at: number[] = [0]; for (let i = 1; i < L.length; i++) at.push(at[i - 1] + Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z))
  const length = at[at.length - 1], X = Float64Array.from(L, p => p.x), Z = Float64Array.from(L, p => p.z)      // asked for thousands of points at once: plain numbers (.28 s became a few ms, N1)
  return { length, /** point and direction at metre s */ point(s: number) { let k = 1; while (k < L.length - 1 && at[k] < s) k++; const f = Math.max(0, Math.min(1, (s - at[k - 1]) / Math.max(1e-3, at[k] - at[k - 1]))), a = L[k - 1], b = L[k], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1; return { x: a.x + dx * f, z: a.z + dz * f, dx: dx / l, dz: dz / l } },
    /** metre of the path nearest to a place, and how far off */ near(x: number, z: number) { let m = 0, d = 1e18; for (let i = 0; i < X.length; i++) { const a = X[i] - x, b = Z[i] - z, e = a * a + b * b; if (e < d) { d = e; m = i } } return { metre: at[m], off: Math.sqrt(d) } } }
}
export interface Swarm { x: number; y: number; z: number; /** metres */ r: number; h: number; n: number; metre: number; sector: number }
const SECTOR = 12, heights = [.8, 1.3, 1.8, 2.4]
/** Midge columns over water, wet path and pond edge where the low sun reaches. The sun is asked only of the near shadow map (the map of the whole forest does not know the shade well enough),
    so each stretch of the way gets its swarms when it first comes near, well before one can see them. */
export function midgeSites(ctx: Ctx, most: number, hidden: (p: THREE.Vector3, eye: THREE.Vector3) => Promise<number>, known?: Known | null) {
  const w = ctx.world, P = path(w), list: (Swarm | null)[] = Array.from({ length: most }, () => null), done = new Set<number>(), middle = new THREE.Vector3; let busy = false
  // where the hunter strolls no column stands: he is what one looks at there
  let hunter: number[][] = []; if (ctx.load.has('world/site.json')) void ctx.load.json<any>('world/site.json', 'later').then(s => { const t = s.places?.trex_calm; hunter = [...(s.ways?.lake ?? []), ...[t?.from, t?.to].filter(Boolean)] })
  async function fill(sector: number) {
    const C: { x: number; z: number; base: number; metre: number; off: number; water: number; wet: number }[] = []
    for (let s = sector * SECTOR; s < Math.min(P.length, (sector + 1) * SECTOR); s += 1.6) { const p = P.point(s); for (const o of [-11, -9, -7.5, -6.5, -4.5, -3, -1.8, -.8, 0, .8, 1.8, 3, 4.5, 6.5, 7.5, 9, 11]) { const x = p.x - p.dz * o, z = p.z + p.dx * o, pool = w.water(x, z)
      let water = pool !== null ? 1 : 0; if (!water) for (const [a, b] of [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]]) if (w.water(x + a, z + b) !== null) { water = .8; break }
      C.push({ x, z, base: pool ?? w.height(x, z), metre: s, off: Math.abs(o), water, wet: w.ground(x, z).wet }) } }
    if (!C.length) return
    // and what lies 3.5 m behind it for somebody 3 m before it: a swarm shows with shade behind it and the sun beyond
    const flat = Math.hypot(w.sun.x, w.sun.z) || 1, ray = C.map(c => { const e = P.point(c.metre - 3), x = c.x - e.x, z = c.z - e.z, l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l, toSun: Math.max(0, (x * w.sun.x + z * w.sun.z) / l / flat) } })
    const pts = new Float32Array(C.length * 15); C.forEach((c, i) => { heights.forEach((h, k) => pts.set([c.x, c.base + h, c.z], (i * 4 + k) * 3)); const x = c.x + ray[i].x * 3.5, z = c.z + ray[i].z * 3.5; pts.set([x, w.height(x, z) + .7, z], (C.length * 4 + i) * 3) })
    const sun = await sunAtPoints(ctx, pts), wetness = C.reduce((a, c) => a + c.water, 0) / C.length
    // sun on the column, shade behind it (seen towards the sun), 1.5 to 4.5 m from the way; rather not over open water, where specks read as dust
    const score = C.map((c, i) => { let s = 0; for (let k = 0; k < 4; k++) s += sun[i * 4 + k]; const lit = s / 4; const lake = wetness > .25; if (lit < .3 || c.off < (lake ? 6 : 1.5) || c.off > (lake ? 11.5 : 4.6) || (lake && c.water === 0) || hunter.some(p => Math.hypot(p[0] - c.x, p[1] - c.z) < 9)) return 0
      const behind = sun[C.length * 4 + i], x = c.x + ray[i].x * 3.5, z = c.z + ray[i].z * 3.5, closed = 1 - w.ground(x, z).sky, over = w.water(x, z) !== null
      return lit * (.25 + (1 - behind)) * (.4 + closed) * (lake ? (1.25 - w.ground(c.x + ray[i].x * 18, c.z + ray[i].z * 18).sky) * (.05 + ray[i].toSun * ray[i].toSun) : (over ? .3 : 1) * (.25 + ray[i].toSun) * (c.water > .9 ? .6 : 1)) * (.85 + .3 * ((i * .618) % 1)) })
    const order = [...C.keys()].filter(i => score[i] > 0).sort((a, b) => score[b] - score[a]), got: Swarm[] = [], want = 1
    for (const i of order) { if (got.length >= want) break; const c = C[i]; if ([...got, ...list].some(g => g && Math.hypot(g.x - c.x, g.z - c.z) < 7)) continue
      const k = ((sector + got.length) * .618 + .27) % 1
      // a column that somebody 3 m before it can see
      const e = P.point(c.metre - 3), eye = new THREE.Vector3(e.x, w.height(e.x, e.z) + 1.6, e.z)
      if (await hidden(new THREE.Vector3(c.x, c.base + 1.3, c.z), eye) + await hidden(new THREE.Vector3(c.x, c.base + 1.8, c.z), eye) > 4) continue
      got.push({ x: c.x, z: c.z, y: c.base + 1.75, r: .18 + .12 * k, h: .5 + .5 * k, n: Math.round(200 + 100 * (((sector * 3 + got.length) * .754 + .1) % 1)), metre: c.metre, sector }) }
    found.set(sector, got); got.forEach(put)
  }
  const found = new Map<number, Swarm[]>()
  function put(g: Swarm) { let at = list.indexOf(null); if (at < 0) { let far = -1; list.forEach((o, i) => { const d = Math.hypot(o!.x - ctx.visitor.position.x, o!.z - ctx.visitor.position.z); if (d > far) { far = d; at = i } }); done.delete(list[at]!.sector) } list[at] = g }
  return { list, found, /** call once per picture */ update() {
    if (busy) return
    ctx.camera.getWorldDirection(middle); middle.y = 0; middle.normalize().multiplyScalar(17).add(ctx.camera.position)
    for (let k = 0; k * SECTOR < P.length; k++) { if (done.has(k)) continue; let inside = true
      for (const f of [0, .5, 1]) { const p = P.point((k + f) * SECTOR); if (Math.max(Math.abs(p.x - middle.x), Math.abs(p.z - middle.z)) > 19) inside = false }
      if (!inside) continue
      done.add(k); if (known) { for (const [x, y, z, r, h, n, metre] of known.midges[k] ?? []) put({ x, y, z, r, h, n, metre, sector: k }); return }
      busy = true; void fill(k).catch(e => console.error('midge places', e)).finally(() => { busy = false }); return } } }
}
