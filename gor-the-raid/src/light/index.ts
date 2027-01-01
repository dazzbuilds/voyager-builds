import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import { TREES, BUSHES, HERBS } from '../stand/grow.js'
import { guess, type Grid } from './guess'
import { undergrowth } from './under'
import { withPocket } from '../begin/data'
import { WINTER, summer } from '../winter/land'
import { winterLight } from '../winter/light'
/* Owner W5. Reads the baked light grid (data/light, made by scripts/light on the rented machine). If it is missing or belongs to another land, a small ray count in the browser takes its place (0.2 s). */
export interface LightApi { /** light from all sides at a place, linear, as around() without a direction */ at(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3; baked: boolean }
/** low plants until the packed ones tell it themselves: height m, half width m, m2 of leaf (GUESS from docs/forest/plants.json) */
const LOW: Record<string, [number, number, number]> = { nettle: [.9, .25, .45], ginger: [1, .4, .8], sarcandra: [.7, .35, .7], fernbig: [.85, .6, 1.6], fernsmall: [.35, .3, .4], pachysandra: [.25, .2, .3], ranunculus: [.3, .2, .15], gunnera: [.3, .2, .3], sedge: [.5, .25, .3], poppy: [.45, .2, .15], equisetum: [.6, .25, .2], palm: [1.9, 1.2, 4], nilssonia: [1, .7, 1.6], treefern: [2.6, 1.6, 6], barwillow: [2, .9, 4], ashlike: [2, .9, 4], rose: [1.3, .7, 2.6] }
export const create: CreateSystem = async ctx => {
  const w = ctx.world, S = ctx.shared, hf = THREE.DataUtils.toHalfFloat, back = THREE.DataUtils.fromHalfFloat
  S.uLine.value = ctx.query.has('line') ? 1 : 0; S.uClay.value = ctx.query.has('clay') ? +(ctx.query.get('clay') || 1) : 0; if (w.stand) { ctx.sun.set(-.48088, .28405, .82950).normalize(); S.uSun.value.copy(ctx.sun) }       // the real morning sun of the land (scripts/world/walk.py), also over the made-up test land
  let D: Uint16Array[], cells: number[], at: number[], size: number[], baked = false
  const b = ctx.load.has('light.bin') && !ctx.query.has('guess') ? await ctx.load.bin('light', 'first') : null, j = b?.json
  // the grid belongs to one planting. A nearly equal one (3 % more or fewer plants, mean place within 4 m) is still far better than the rough count: use it and say so
  const mean = (a: Float32Array) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / Math.max(1, a.length) }, cold = WINTER && summer.n > 0, planted = cold ? summer.n : w.places.n, off = b && j.sign ? Math.hypot(j.sign[0] - (cold ? summer.x : mean(w.places.x)), j.sign[1] - (cold ? summer.z : mean(w.places.z))) : 0, fits = b && j.stand === w.stand && Math.abs(j.things - planted) <= planted * .03 && off < 4
  if (fits && (j.things !== planted || off > .02)) console.info(`light: grid counted for a slightly older planting (${j.things} plants, now ${planted}). New one: scripts/light/go.sh real`)
  if (b && fits) { D = ['g0', 'g1', 'g2'].map(n => b.part<Uint16Array>(n)); if (cold) { D = D.map(d => d.slice()); const r = winterLight(D, j.cells, j.at, j.size, w); console.info('light: opened for winter', JSON.stringify(r)) } ({ cells, at, size } = j); baked = true; if (j.sun) { ctx.sun.set(j.sun[0], j.sun[1], j.sun[2]).normalize(); S.uSun.value.copy(ctx.sun) } if (j.sunColor) S.uSunColor.value.set(...(j.sunColor as [number, number, number])) }
  else { if (b) console.info('light: the baked grid belongs to another planting, counting a rough one. New one: scripts/light/go.sh real'); const G: Grid = guess(w, ctx.sun, k => { if (!/_tree_|_thin_/.test(k)) return null; const n = /stand(\d)/.exec(k), t = n && TREES[+n[1] % TREES.length] as any; return t ? { h: t.H, from: t.from, r: t.W * .8 } : /_thin_/.test(k) ? { h: 11, from: 4, r: 2 } : { h: 24, from: 8, r: 4.5 } }); D = G.g.map(a => Uint16Array.from(a, hf)); ({ cells, at, size } = G) }
  { const n = D[0].length, all = new Uint16Array(n * 3); D.forEach((d, c) => all.set(d, c * n)); const [more, nx, ny] = await withPocket(all, cells, at, size) /* E1: the light of the hollow beside it */; const t = new THREE.Data3DTexture(more as any, nx, ny, cells[2] * 3); t.type = THREE.HalfFloatType; t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; S.uGrid.value = t; S.uGridSize.value.set(size[0] * nx / cells[0], size[1] * ny / cells[1], size[2]) } S.uGridAt.value.set(...(at as [number, number, number]))
  // leaf area in m2, height and half width of everything lower than a tree
  const low = undergrowth(w, k => { const n = /stand(\d)/.exec(k), b = n && (/_shrub_/.test(k) ? BUSHES : /_herb_/.test(k) ? HERBS : [])[+n[1]] as any; if (b) return { h: b.H * .85, r: b.W * .8, area: b.limbs * b.subs * b.lets * b.twigs * b.leaves * b.leaf * b.leaf * b.wide * .6 }; if (n || /_tree_|_thin_|_log_|_raft_|_vine_|moss|fungi/.test(k)) return null; const q = LOW[k.split('_')[1]]; if (q) return { h: q[0], r: q[1], area: q[2] }; return /_shrub_|_young_/.test(k) ? { h: 1.7, r: .8, area: 3.2 } : { h: .4, r: .3, area: .25 } }); S.uUnder.value = low.texture; S.uUnderAt.value.copy(low.at)
  const f = (v: number, a: number, s: number, n: number) => Math.max(0, Math.min(n - 1, Math.floor((v - a) / s * n)))
  const api: LightApi = { baked, at(x, y, z, o) { const k = (f(x, at[0], size[0], cells[0]) + f(y, at[1], size[1], cells[1]) * cells[0] + f(z, at[2], size[2], cells[2]) * cells[0] * cells[1]) * 4; return o.set(back(D[0][k]), back(D[1][k]), back(D[2][k])) } }
  return { api }
}
