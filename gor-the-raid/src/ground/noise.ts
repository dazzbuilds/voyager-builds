import * as THREE from 'three'
/* One small tileable picture of soft noise for ground and water (owner W4/W8). r, g, b, a = four independent clouds with fine detail, middle .5 */
let made: THREE.DataTexture | undefined
export function noise(): THREE.DataTexture {
  if (made) return made
  const n = 256, D = new Uint8Array(n * n * 4)
  let s = 12345; const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
  for (let c = 0; c < 4; c++) {
    const V = new Float32Array(n * n)
    for (let p = 4, w = 1; p <= 64; p *= 2, w *= .60) {
      // slopes at the corners instead of heights: no visible squares
      const L = new Float32Array(p * p * 2); for (let i = 0; i < p * p; i++) { const a = rnd() * 6.2832; L[i * 2] = Math.cos(a); L[i * 2 + 1] = Math.sin(a) }
      const ox = rnd() * p, oy = rnd() * p, at = (i: number, j: number, x: number, y: number) => { const k = (i % p + (j % p) * p) * 2; return L[k] * x + L[k + 1] * y }
      for (let y = 0; y < n; y++) { const b = y * p / n + oy, j = b | 0, g = b - j, v = g * g * g * (g * (g * 6 - 15) + 10)
        for (let x = 0; x < n; x++) { const a = x * p / n + ox, i = a | 0, f = a - i, u = f * f * f * (f * (f * 6 - 15) + 10); V[x + y * n] += w * ((at(i, j, f, g) * (1 - u) + at(i + 1, j, f - 1, g) * u) * (1 - v) + (at(i, j + 1, f, g - 1) * (1 - u) + at(i + 1, j + 1, f - 1, g - 1) * u) * v) } } }
    let q = 0; for (const v of V) q += v * v; q = Math.sqrt(q / V.length); for (let i = 0; i < V.length; i++) D[i * 4 + c] = Math.max(0, Math.min(255, 127.5 + V[i] / q * 48)) }
  made = new THREE.DataTexture(D, n, n, THREE.RGBAFormat); made.wrapS = made.wrapT = THREE.RepeatWrapping; made.generateMipmaps = true; made.minFilter = THREE.LinearMipmapLinearFilter; made.magFilter = THREE.LinearFilter; made.anisotropy = 2; made.needsUpdate = true; return made
}
