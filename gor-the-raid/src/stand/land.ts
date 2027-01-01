import * as THREE from 'three'
import { rng, TREES, BUSHES, HERBS } from './grow.js'
import type { LandData } from '../core/world'
/* STAND-IN land, 240 x 240 m with one pond beside the path. Goes away as soon as data/world/land.bin exists. */
const HALF = 120, STEP = .5, LEVEL = -.35, POND = [10.5, -30, 9, 13]
export const pathX = (z: number) => 5 * Math.sin(z * .06) + 2.2 * Math.sin(z * .13 + 1)
const rough = (x: number, z: number) => .55 * Math.sin(x * .045 + 1.3 * Math.sin(z * .021)) + .35 * Math.sin(z * .07 + x * .018) + .09 * Math.sin(x * .37 + 2 * Math.sin(z * .31)) + .06 * Math.sin(z * .53 + x * .22)
const pond = (x: number, z: number) => Math.max(0, 1 - Math.hypot((x - POND[0]) / POND[2], (z - POND[1]) / POND[3]) - .12 * Math.sin(Math.atan2(z - POND[1], x - POND[0]) * 5))
const high = (x: number, z: number) => { const p = pond(x, z), e = Math.min(1, p * 4), base = rough(x, z), near = 1 - Math.min(1, Math.hypot((x - POND[0]) / 24, (z - POND[1]) / 26)); return (base * (1 - near) + near * -.1) * (1 - e) + e * (LEVEL - .15 - p * 1.1) }
/** keeps the view from the bank onto the water free */ const seen = (x: number, z: number) => { const a = x + .8, b = z + 24, t = (a * 11 + b * -8) / 13.6; return t > -1.2 && t < 9 && Math.abs(a * -8 - b * 11) / 13.6 < 1.3 + .25 * Math.max(0, t) }
export function standLand(): LandData {
  const n = 2 * HALF / STEP + 1, height = new Float32Array(n * n), pool = new Float32Array(n * n), g = 241, ground = new Uint8Array(g * g * 8), r = rng(4)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i * STEP - HALF, z = j * STEP - HALF; height[i + j * n] = high(x, z); pool[i + j * n] = pond(x, z) > -.02 && Math.hypot((x - POND[0]) / POND[2], (z - POND[1]) / POND[3]) < 1.35 ? LEVEL : -99 }
  for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) { const x = i - HALF, z = j - HALF, on = Math.max(0, 1 - Math.abs(x - pathX(z)) / 1.6), p = Math.min(1, pond(x, z) * 6), k = (i + j * g) * 8, m = .5 + .5 * Math.sin(x * .31 + 2 * Math.sin(z * .23)); ground.set([.2 * (1 - on), 0, .9 * (1 - on) * (1 - p), p, .5 * m * (1 - on), on, Math.max(on * .7, p, .25 + .2 * m), p > 0 ? .8 : .15].map(v => v * 255), k) } void r
  // plants: jittered grid with clumps, free of path and pond. Names as in PLANT_FORMAT.md
  const rows: number[][] = [], kinds: string[] = []; const plant = (half: number, perM2: number, list: { H: number }[], name: string, seed: number, gap: number) => { const q = rng(seed), c = 1 / Math.sqrt(perM2), k0 = kinds.length; list.forEach((_, i) => kinds.push(`P_stand${i}_${name}_1`))
    for (let x = -half; x < half; x += c) for (let z = -half; z < half; z += c) { const X = x + q() * c, Z = z + q() * c, a = q(), b = q(), d = q(), e = q(), f = q(), m = .5 + .5 * Math.sin(X * .19 + 2 * Math.sin(Z * .13)) * Math.sin(Z * .23 + 1.7 * Math.sin(X * .11)); if (Math.abs(X - pathX(Z)) < gap + b * .8 || e > .25 + 1.1 * m || high(X, Z) < LEVEL + .06 && Math.hypot(X - POND[0], Z - POND[1]) < 18 || seen(X, Z)) continue; rows.push([X, high(X, Z) - .06, Z, b * 6.283, .75 + .5 * a, k0 + Math.floor(d * list.length), f]) } }
  plant(HALF - 1, .0675, TREES, 'tree', 3, 1.7); plant(110, .4, BUSHES, 'shrub', 5, 1); plant(110, 1.6, HERBS, 'herb', 9, .5)
  const col = (k: number) => Float32Array.from(rows, v => v[k]), zero = new Float32Array(rows.length)
  return { stand: true, sun: new THREE.Vector3(.55, .62, -.56).normalize(), x0: -HALF, z0: -HALF, step: STEP, nx: n, nz: n, height, pool, groundStep: 1, gnx: g, gnz: g, ground, places: { n: rows.length, x: col(0), y: col(1), z: col(2), turn: col(3), size: col(4), kind: Uint16Array.from(rows, v => v[5]), seed: col(6), leanX: zero, leanZ: zero, kinds },
    solids: rows.filter(v => kinds[v[5]].includes('tree')).map(v => [v[0], v[2], TREES[v[5]].R * v[4] * 1.1, 15]), walk: Array.from({ length: 91 }, (_, i) => { const z = 90 - i * 2; return new THREE.Vector3(pathX(z), high(pathX(z), z), z) }) }
}
