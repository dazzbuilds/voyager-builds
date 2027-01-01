import * as THREE from 'three'
import type { World } from '../core/types'
/* Owner W5. Shade among shrubs and herbs. The light grid is far too coarse for it (metres), but the dark floor under the leaves is what makes a forest deep. A picture with one point per metre: R = how much light is lost per metre of depth, G = height of the leaf top above sea level. Used in lit(). */
export function undergrowth(w: World, size: (kind: string) => { h: number; r: number; area: number } | null) {
  const nx = Math.ceil(w.width), nz = Math.ceil(w.depth), N = nx * nz, area = new Float32Array(N), top = new Float32Array(N), p = w.places, of = p.kinds.map(size)
  for (let i = 0; i < p.n; i++) { const k = of[p.kind[i]]; if (!k) continue; const s = p.size[i], r = Math.max(.5, k.r * s), a = k.area * s * s, x = p.x[i] - w.x0, z = p.z[i] - w.z0, i0 = Math.max(0, Math.floor(x - r)), i1 = Math.min(nx - 1, Math.floor(x + r)), j0 = Math.max(0, Math.floor(z - r)), j1 = Math.min(nz - 1, Math.floor(z + r)), box = 4 * r * r
    for (let u = i0; u <= i1; u++) for (let v = j0; v <= j1; v++) { const o = (Math.min(x + r, u + 1) - Math.max(x - r, u)) * (Math.min(z + r, v + 1) - Math.max(z - r, v)) / box * a; area[u + v * nx] += o; top[u + v * nx] += o * (k.h * s) } }
  const D = new Uint16Array(N * 2), hf = THREE.DataUtils.toHalfFloat; for (let v = 0; v < nz; v++) for (let u = 0; u < nx; u++) { const i = u + v * nx, h = area[i] > .01 ? Math.max(.25, top[i] / area[i]) : .3; D[i * 2] = hf(Math.min(2.4, .5 * area[i] / h)); D[i * 2 + 1] = hf(w.height(w.x0 + u + .5, w.z0 + v + .5) + h) }
  const t = new THREE.DataTexture(D as any, nx, nz, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return { texture: t, at: new THREE.Vector4(w.x0, w.z0, nx, nz) }
}
