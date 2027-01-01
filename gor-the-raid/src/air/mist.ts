import * as THREE from 'three'
import type { World } from '../core/types'
import type { LightApi } from '../light'
/* Owner W7. Where the morning mist lies, how it is torn, and how bright it is around it. All made once at the start. */
export interface Mist { /** R = light lost per metre, G = height of the ground or water below, B = height at which the layer over a lake has thinned to a seventh (0 = open billows), one point per 2 m */ texture: THREE.DataTexture; at: THREE.Vector4; low: number; /** tileable: R wide billows, G fine veils */ noise: THREE.DataTexture; /** light from all sides, one point per 4 x 3 x 4 m */ light: { texture: THREE.Data3DTexture; at: THREE.Vector3; size: THREE.Vector3 }; /** how far wide and fine mist have drifted (m) */ go: THREE.Vector4 }
const field = (n: number) => new Float32Array(n)
/** sum of random waves on a grid that repeats: value noise, several sizes */
function noise(): THREE.DataTexture {
  const n = 256, D = new Uint8Array(n * n * 4); let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  const layer = (c: number) => { const g = field(c * c).map(r), o = field(n * n), f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * c, v = y / n * c, i = u | 0, j = v | 0, a = f(u - i), b = f(v - j), p = (I: number, J: number) => g[(I % c) + (J % c) * c]; o[x + y * n] = (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b } return o }
  const sum = (from: number, k: number) => { const o = field(n * n); let w = 1, W = 0; for (let i = 0, c = from; i < k; i++, c *= 2, w *= .55) { const l = layer(c); W += w; for (let q = 0; q < o.length; q++) o[q] += l[q] * w } const z = Float32Array.from(o).sort(), a = z[Math.floor(z.length * .01)], b = z[Math.floor(z.length * .99)]; return o.map(v => Math.max(0, Math.min(1, (v - a) / (b - a)))) }
  const wide = sum(4, 4), fine = sum(6, 5), bend = sum(5, 3), at = (a: Float32Array, x: number, y: number) => a[((x % n + n) % n) + ((y % n + n) % n) * n]
  // fine veils are drawn out: looked up at a place pushed aside by a second noise
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = x + y * n, q = at(fine, Math.round(x + 34 * (bend[i] - .5)), Math.round(y + 34 * (at(bend, x + 90, y + 40) - .5))); D.set([wide[i] * 255, q * 255, 0, 255], i * 4) }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
/** a thin layer over a lake as the land's file gives it (land.json lowMist): box, height of the water, height of its top, light lost per metre */
export interface Layer { x: number[]; z: number[]; level: number; top: number; density: number }
export function mistMap(w: World, light: LightApi | undefined, lake?: Layer): Mist {
  const C = 2, nx = Math.ceil(w.width / C), nz = Math.ceil(w.depth / C), N = nx * nz, h = field(N), wet = field(N); let low = 1e9
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const x = w.x0 + (i + .5) * C, z = w.z0 + (k + .5) * C, a = w.water(x, z), g = w.height(x, z); h[i + k * nx] = a ?? g; wet[i + k * nx] = a === null ? 0 : 1; low = Math.min(low, a ?? g) }
  const blur = (a: Float32Array, r: number) => { let s = a; for (let q = 0; q < 2; q++) for (const [d, n, m] of [[1, nx, nz], [nx, nz, nx]] as const) { const o = field(N), e = d === 1 ? nx : 1; for (let b = 0; b < m; b++) { let v = 0; const at = (i: number) => s[Math.max(0, Math.min(n - 1, i)) * d + b * e]; for (let i = -r; i <= r; i++) v += at(i); for (let i = 0; i < n; i++) { o[i * d + b * e] = v / (2 * r + 1); v += at(i + r + 1) - at(i - r) } } s = o } return s }
  const around = blur(h, 9), level = blur(h, 1), near = blur(wet, 3), shore = blur(wet, 5), D = new Uint16Array(N * 4), hf = THREE.DataUtils.toHalfFloat
  // where the sky is hidden the sun comes later and the mist stands a little higher: brightness from all sides 1 m above, against the open places of the map (9th tenth)
  const lit = field(N), c3 = new THREE.Vector3; if (light && lake) for (let i = 0; i < N; i++) { light.at(w.x0 + (i % nx + .5) * C, level[i] + 1, w.z0 + (Math.floor(i / nx) + .5) * C, c3); lit[i] = c3.y } const open = lit.slice().sort()[Math.floor(N * .9)]
  for (let i = 0; i < N; i++) { const hollow = Math.max(0, Math.min(1, (around[i] - h[i] - .1) / 1.1)); let d = (lake ? .005 : .0125) * Math.min(1, near[i] * 1.25) + .005 * hollow, y = level[i], thick = 0
    // the lake's own layer: over its water and some 10 m into the wood round it, thinner there. It lies on the water level, so it ends by itself where the ground rises
    if (lake) { const x = w.x0 + (i % nx + .5) * C, z = w.z0 + (Math.floor(i / nx) + .5) * C, side = Math.min(x - lake.x[0], lake.x[1] - x, z - lake.z[0], lake.z[1] - z) / 8, on = Math.min(1, shore[i] * 1.5), k = Math.max(0, Math.min(1, side)) * on * Math.max(0, Math.min(1, (lake.top - level[i]) / (lake.top - lake.level))); if (k > .02) { d += (lake.density - d) * k; y += (lake.level - y) * k; thick = (lake.top - lake.level) * (.45 + .55 * on) * (1 + (open > 0 ? .35 * Math.max(0, 1 - lit[i] / open) : 0)) } }
    D[i * 4] = hf(d); D[i * 4 + 1] = hf(y); D[i * 4 + 2] = hf(thick); D[i * 4 + 3] = 15360 }
  const t = new THREE.DataTexture(D as any, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true
  // light from all sides, for mist and haze
  const lx = Math.ceil(w.width / 4), ly = 12, lz = Math.ceil(w.depth / 4), L = new Uint16Array(lx * ly * lz * 4), v = new THREE.Vector3(.1, .13, .1), base = low - .5; let o = 0; for (let k = 0; k < lz; k++) for (let j = 0; j < ly; j++) for (let i = 0; i < lx; i++) { light?.at(w.x0 + (i + .5) * 4, base + (j + .5) * 3, w.z0 + (k + .5) * 4, v); L[o++] = hf(v.x); L[o++] = hf(v.y); L[o++] = hf(v.z); L[o++] = 15360 }
  const l3 = new THREE.Data3DTexture(L as any, lx, ly, lz); l3.type = THREE.HalfFloatType; l3.format = THREE.RGBAFormat; l3.minFilter = l3.magFilter = THREE.LinearFilter; l3.needsUpdate = true
  return { texture: t, at: new THREE.Vector4(w.x0, w.z0, nx * C, nz * C), low, noise: noise(), light: { texture: l3, at: new THREE.Vector3(w.x0, base, w.z0), size: new THREE.Vector3(lx * 4, ly * 3, lz * 4) }, go: new THREE.Vector4 }
}
