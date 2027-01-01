import type { World } from '../core/types'
/* Owner W13. Where the water lies, read from the land itself: each body of water with the points of its shore, so that it is heard from its own direction. */
export interface Water { /** square metres */ area: number; /** x, z of the shore points */ shore: Float32Array; x: number; z: number }
const Q = 2.5
export function waters(w: World): Water[] {
  const nx = Math.floor(w.width / Q), nz = Math.floor(w.depth / Q), wet = new Uint8Array(nx * nz), seen = new Uint8Array(nx * nz), out: Water[] = []
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (w.water(w.x0 + (i + .5) * Q, w.z0 + (j + .5) * Q) !== null) wet[i + j * nx] = 1
  for (let k0 = 0; k0 < wet.length; k0++) if (wet[k0] && !seen[k0]) {
    const todo = [k0], shore: number[] = []; seen[k0] = 1; let n = 0, sx = 0, sz = 0
    while (todo.length) { const k = todo.pop()!, i = k % nx, j = (k - i) / nx, x = w.x0 + (i + .5) * Q, z = w.z0 + (j + .5) * Q; n++; sx += x; sz += z; let edge = false
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const I = i + a, J = j + b; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const K = I + J * nx; if (!wet[K]) edge = true; else if (!seen[K]) { seen[K] = 1; todo.push(K) } }
      if (edge) shore.push(x, z) }
    if (n * Q * Q >= 12 && shore.length) out.push({ area: n * Q * Q, shore: Float32Array.from(shore), x: sx / n, z: sz / n })
  }
  return out.sort((a, b) => b.area - a.area)
}
/** nearest point of the shore: [metres, x, z] */
export function nearest(q: Water, x: number, z: number): [number, number, number] { let best = 1e18, k = 0; const s = q.shore; for (let i = 0; i < s.length; i += 2) { const d = (s[i] - x) ** 2 + (s[i + 1] - z) ** 2; if (d < best) { best = d; k = i } } return [Math.sqrt(best), s[k], s[k + 1]] }
