import * as THREE from 'three'
import type { Ground, Loader, Places, Solid, World } from './types'
import { shared } from './shared'
import { standLand } from '../stand/land'
import { readSite } from './site'
import { carve } from '../begin/data'
import { WINTER, winterLand } from '../winter/land'
/** The land as plain numbers; comes from data/world/land.bin + places.bin (packer, W2) or from the stand-in. */
export interface LandData {
  stand: boolean; x0: number; z0: number; step: number; nx: number; nz: number; /** metres, rows along x, first row at z0 */ height: Float32Array; /** standing water, -99 = none, same grid */ pool: Float32Array
  groundStep: number; gnx: number; gnz: number; /** mud sand litter swamp moss path wet sky, 0..255 */ ground: Uint8Array
  places: Omit<Places, 'squares'>; solids: Solid[]; walk: THREE.Vector3[]; sun: THREE.Vector3; masks?: string[]
}
const SQ = 8
export async function createWorld(load: Loader): Promise<World> {
  const d = load.has('world/land.bin') ? await fromFiles(load) : standLand(), planted = d.places.n; if (!WINTER) await carve(d); winterLand(d); const W = (d.nx - 1) * d.step, D = (d.nz - 1) * d.step, places = sortSquares(d, W, D); await readSite(load, d.walk)
  const grid = (a: Float32Array, x: number, z: number) => { const u = Math.min(d.nx - 1.001, Math.max(0, (x - d.x0) / d.step)), v = Math.min(d.nz - 1.001, Math.max(0, (z - d.z0) / d.step)), i = u | 0, j = v | 0, f = u - i, g = v - j, k = i + j * d.nx; return (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + d.nx] * (1 - f) + a[k + d.nx + 1] * f) * g }
  const s = places.squares, sol: Solid[][] = Array.from({ length: s.nx * s.nz }, () => []); for (const o of d.solids) { const i = Math.floor((o[0] - d.x0) / SQ), j = Math.floor((o[1] - d.z0) / SQ); if (i >= 0 && j >= 0 && i < s.nx && j < s.nz) sol[i + j * s.nx].push(o) }
  const squares = (x: number, z: number, r: number, f: (k: number) => void) => { const i0 = Math.max(0, Math.floor((x - r - d.x0) / SQ)), i1 = Math.min(s.nx - 1, Math.floor((x + r - d.x0) / SQ)), j0 = Math.max(0, Math.floor((z - r - d.z0) / SQ)), j1 = Math.min(s.nz - 1, Math.floor((z + r - d.z0) / SQ)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = Math.max(0, d.x0 + i * SQ - x, x - d.x0 - (i + 1) * SQ), dz = Math.max(0, d.z0 + j * SQ - z, z - d.z0 - (j + 1) * SQ); if (dx * dx + dz * dz <= r * r) f(i + j * s.nx) } }
  // the same land for the shaders
  const tex = (data: ArrayBufferView, w: number, h: number, format: THREE.PixelFormat, type: THREE.TextureDataType) => { const t = new THREE.DataTexture(data as any, w, h, format, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t }, hf = THREE.DataUtils.toHalfFloat, hw = new Uint16Array(d.nx * d.nz * 2)
  for (let i = 0; i < d.nx * d.nz; i++) { hw[i * 2] = hf(d.height[i]); hw[i * 2 + 1] = hf(d.pool[i]) } shared.uHeight.value = tex(hw, d.nx, d.nz, THREE.RGFormat, THREE.HalfFloatType); (shared.uLand.value as THREE.Vector4).set(d.x0 - d.step / 2, d.z0 - d.step / 2, d.nx * d.step, d.nz * d.step)
  if (d.masks) [shared.uMaskA.value, shared.uMaskB.value] = await Promise.all(d.masks.map(m => load.texture(m, { when: 'first' })))
  else { const n = d.gnx * d.gnz, a = new Uint8Array(n * 4), b = new Uint8Array(n * 4), g = d.ground; for (let i = 0; i < n; i++) { const k = i * 8; a.set([Math.max(g[k], g[k + 3]), g[k + 2], g[k + 4], g[k + 6]], i * 4); b.set([g[k + 1], 0, g[k + 7], g[k + 5]], i * 4) } shared.uMaskA.value = tex(a, d.gnx, d.gnz, THREE.RGBAFormat, THREE.UnsignedByteType); shared.uMaskB.value = tex(b, d.gnx, d.gnz, THREE.RGBAFormat, THREE.UnsignedByteType) }
  const near: Solid[] = []
  return { stand: d.stand, planted, x0: d.x0, z0: d.z0, width: W, depth: D, places, walk: d.walk, sun: d.sun, height: (x, z) => grid(d.height, x, z),
    water(x, z) { const i = Math.round((x - d.x0) / d.step), j = Math.round((z - d.z0) / d.step); if (i < 0 || j < 0 || i >= d.nx || j >= d.nz) return null; const p = d.pool[i + j * d.nx]; return p > -90 && p > grid(d.height, x, z) ? p : null },
    ground(x, z): Ground { const i = Math.min(d.gnx - 1, Math.max(0, Math.round((x - d.x0) / d.groundStep))), j = Math.min(d.gnz - 1, Math.max(0, Math.round((z - d.z0) / d.groundStep))), k = (i + j * d.gnx) * 8, g = d.ground, v = (n: number) => g[k + n] / 255; return { mud: v(0), sand: v(1), litter: v(2), swamp: v(3), moss: v(4), path: v(5), wet: v(6), sky: v(7) } },
    near(x, z, r, f) { squares(x, z, r, k => { for (let i = s.start[k], e = s.start[k + 1]; i < e; i++) f(i) }) },
    solid(x, z, r) { near.length = 0; squares(x, z, r + 1.5, k => { for (const o of sol[k]) if (Math.hypot(o[0] - x, o[1] - z) < r + o[2]) near.push(o) }); return near } }
}
/** brings the plants into the order of the 8 m squares, so that a square is one piece of every column */
function sortSquares(d: LandData, W: number, D: number): Places { const p = d.places, nx = Math.ceil(W / SQ), nz = Math.ceil(D / SQ), at = (i: number) => Math.min(nx - 1, Math.max(0, Math.floor((p.x[i] - d.x0) / SQ))) + Math.min(nz - 1, Math.max(0, Math.floor((p.z[i] - d.z0) / SQ))) * nx, start = new Uint32Array(nx * nz + 1); for (let i = 0; i < p.n; i++) start[at(i) + 1]++; for (let i = 0; i < nx * nz; i++) start[i + 1] += start[i]; const fill = start.slice(), to = new Uint32Array(p.n); for (let i = 0; i < p.n; i++) to[i] = fill[at(i)]++
  const mv = <T extends Float32Array | Uint16Array>(a: T): T => { const b = a.slice() as T; for (let i = 0; i < p.n; i++) b[to[i]] = a[i]; return b }; return { n: p.n, kinds: p.kinds, x: mv(p.x), y: mv(p.y), z: mv(p.z), turn: mv(p.turn), size: mv(p.size), leanX: mv(p.leanX), leanZ: mv(p.leanZ), kind: mv(p.kind), seed: mv(p.seed), squares: { size: SQ, nx, nz, start } } }
/** land.json: {x0,z0,step,nx,nz,heightMin,heightStep,groundStep,gnx,gnz,walk:[[x,z]..],sun:[x,y,z],masks:["world/masks_a","world/masks_b"]}; land.bin parts: height, pool (uint16, 65535 = no water), ground (uint8 x 8), solids (float32 x 4).
 *  places.json: {n, kinds}; places.bin parts: x y z turn size leanX leanZ seed (float32), kind (uint16) */
async function fromFiles(load: Loader): Promise<LandData> { const [L, P] = await Promise.all([load.bin('world/land', 'first'), load.bin('world/places', 'first')]), j = L.json, un = (n: string) => Float32Array.from(L.part<Uint16Array>(n), v => v === 65535 ? -99 : j.heightMin + v * j.heightStep), height = un('height'), f = (n: string) => P.part<Float32Array>(n), s = L.has('solids') ? L.part<Float32Array>('solids') : new Float32Array, d = { ...j, stand: false, height, pool: un('pool'), ground: L.part<Uint8Array>('ground'), places: { n: P.json.n, kinds: P.json.kinds, x: f('x'), y: f('y'), z: f('z'), turn: f('turn'), size: f('size'), leanX: f('leanX'), leanZ: f('leanZ'), seed: f('seed'), kind: P.part<Uint16Array>('kind') }, solids: Array.from({ length: s.length / 4 }, (_, i) => [...s.subarray(i * 4, i * 4 + 4)] as Solid) } as LandData
  d.walk = (j.walk as number[][]).map(([x, z]) => new THREE.Vector3(x, height[Math.round((x - j.x0) / j.step) + Math.round((z - j.z0) / j.step) * j.nx], z)); d.sun = new THREE.Vector3(...(j.sun as [number, number, number])).normalize(); return d }
