import * as THREE from 'three'
import type { LandData } from '../core/world'
import { FORT, fromWard } from './land'
/* The baked light of the summer forest, opened for winter. Every tree still stands where it stood when the grid was counted, but most crowns are bare: a part of the sky that the leaves held back comes through, more under broad-leaved trees than under conifers.
   Round the fort the trees are felled: there it is the light of the open land. "Open" = mean of the highest layer of the grid. How much comes through a bare crown: GUESS (measured winter forests let 40 to 70 % of the sky through). */
const CONIFER = /taxodium|scalecypress|glyptostrobus|elatides|metasequoia/, S = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
export function winterLight(D: Uint16Array[], cells: number[], at: number[], size: number[], w: Pick<LandData, 'places'>): { open: number[]; mean: number } {
  const [nx, ny, nz] = cells, back = THREE.DataUtils.fromHalfFloat, half = THREE.DataUtils.toHalfFloat, P = w.places, bare = new Float32Array(nx * nz), full = new Float32Array(nx * nz), R = 3
  const leafy = P.kinds.map(k => /_(tree|thin)_/.test(k) ? CONIFER.test(k) ? 1 : 2 : 0)
  for (let i = 0; i < P.n; i++) { const l = leafy[P.kind[i]]; if (!l) continue; const a = Math.floor((P.x[i] - at[0]) / size[0] * nx), b = Math.floor((P.z[i] - at[2]) / size[2] * nz); for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) { const u = a + r, v = b + q; if (u < 0 || v < 0 || u >= nx || v >= nz) continue; const g = Math.max(0, 1 - Math.hypot(r, q) / (R + 1)); (l === 1 ? full : bare)[u + v * nx] += g } }
  const open = D.map(d => { const o = [0, 0, 0, 0]; for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) for (let c = 0; c < 4; c++) o[c] += back(d[(x + (ny - 1) * nx + z * nx * ny) * 4 + c]) / (nx * nz); return o }); let sum = 0
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { const X = at[0] + (x + .5) / nx * size[0], Z = at[2] + (z + .5) / nz * size[2], c = x + z * nx, share = bare[c] / (bare[c] + full[c] + .3), k = Math.max(.07 + .27 * share, .94 * S(FORT.felled + 5, FORT.r - 1, Math.hypot(X - FORT.x, Z - FORT.z)), .94 * S(9, 0, fromWard(X, Z))); sum += k
    for (let y = 0; y < ny; y++) { const i = (x + y * nx + z * nx * ny) * 4; D.forEach((d, q) => { for (let e = 0; e < 4; e++) d[i + e] = half(back(d[i + e]) * (1 - k) + open[q][e] * k) }) } }
  return { open: open.map(o => +o[0].toFixed(3)), mean: sum / (nx * nz) }
}
