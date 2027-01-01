import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { noise } from '../ground/noise'
import { DIR } from '../touch/wind'
/* Where water stands, how deep, how calm, where it flows. Made once from world.water(); read by water/ and by ground/ (dark wet shore, colour of the bottom).
   No place, level or size of a certain water is written down here: what comes in over one edge of the land and leaves over another is the river, everything small is a rain puddle, the rest is still water (the lake).
   uPools, two layers of one picture (many cards read only 16 pictures in a fragment shader), read with poolAt(uv) and poolInfo(uv).
   poolAt: level carried 3 m over the shore (so that the shore is the exact line where the ground cuts the level), how far outside the water (m), flow x, flow z (m/s)
   poolInfo: r = open to the wind 0..1, g = kind (0 clear tea-coloured lake, .1 to .5 rain puddle: the more mud around it, the more milky, 1 brown river), b = distance from the shore / 8 m, a = black swamp mud of the ground */
export const uWater: Record<string, THREE.IUniform> = { uPools: { value: null }, uPoolAt: { value: new THREE.Vector4(0, 0, 1, 1) }, uNoise: { value: null } }
export const WATER_GLSL = /* glsl */`uniform highp sampler2DArray uPools; uniform vec4 uPoolAt;
#ifndef NOISE
#define NOISE
uniform sampler2D uNoise;
#endif
vec4 poolAt(vec2 uv){ return textureLod(uPools, vec3(uv, 0.), 0.); } vec4 poolInfo(vec2 uv){ return textureLod(uPools, vec3(uv, 1.), 0.); }
vec2 poolUv(vec2 xz){ return (xz - uPoolAt.xy) / uPoolAt.zw; }
/** level of the water that belongs to this place; sinks away more than a metre outside of it, so that small bumps never let it leak over a low rim */
float poolSink(vec4 L){ return L.r - max(0., L.g - .9) * .22; }
float poolLevel(vec2 xz){ return poolSink(poolAt(poolUv(xz))); }
/** small bumps of the ground that the height picture does not hold, in metres: they make the shore line ragged */
float micro(vec2 xz){ return (texture(uNoise, xz * .31).r - .5) * .050 + (texture(uNoise, xz * 1.3).g - .5) * .022; }
/** light that is left after some metres of water, kind 0 pond .35 puddle 1 river */
vec3 waterTake(float kind){ return mix(vec3(1.5, 2.7, 6.2), vec3(9., 11.5, 16.), clamp(kind * 1.05, 0., 1.)); }
`
export interface Chunk { small: boolean; /** outside of the fine land */ wide?: { bed: number[]; go: number[] }; x0: number; x1: number; z0: number; z1: number; level: number; position: number[] }
export interface Bodies { chunks: Chunk[];  /** the real direction of the river from the land (unit vectors, rows along x) */ stream(d: { x0: number; z0: number; step: number; nx: number; nz: number; scale: number }, f: Int8Array): void; level(x: number, z: number): number; kind(x: number, z: number): number; /** speed of the water, m/s */ flow(x: number, z: number): [number, number]; /** open to the wind, 0..1 */ open(x: number, z: number): number }
const made = new WeakMap<object, Bodies>()
export function bodies(ctx: Ctx): Bodies {
  const have = made.get(ctx.world); if (have) return have
  const w = ctx.world, G = .5, nx = Math.ceil(w.width / G) + 1, nz = Math.ceil(w.depth / G) + 1, n = nx * nz, level = new Float32Array(n).fill(-99), wet = new Uint8Array(n)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v = w.water(w.x0 + i * G, w.z0 + j * G); if (v !== null) { level[i + j * nx] = v; wet[i + j * nx] = 1 } }
  // connected waters: size, touches the edge of the land, main direction
  const body = new Int32Array(n).fill(-1), list: { area: number; kind: number; dir: [number, number] }[] = [], stack: number[] = []
  for (let s = 0; s < n; s++) { if (!wet[s] || body[s] >= 0) continue; const id = list.length; let area = 0, sides = 0, mud = 0, sx = 0, sz = 0, xx = 0, zz = 0, xz = 0; stack.push(s); body[s] = id
    while (stack.length) { const k = stack.pop()!, i = k % nx, j = (k - i) / nx; area++; sx += i; sz += j; xx += i * i; zz += j * j; xz += i * j; sides |= (i ? 0 : 1) | (j ? 0 : 2) | (i < nx - 1 ? 0 : 4) | (j < nz - 1 ? 0 : 8); if (area < 400) { const g = w.ground(w.x0 + i * G, w.z0 + j * G); mud += Math.min(1, g.mud + g.path) } for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (q >= 0 && q < n && wet[q] && body[q] < 0 && Math.abs(level[q] - level[k]) < .01) { body[q] = id; stack.push(q) } }
    xx = xx / area - (sx / area) ** 2; zz = zz / area - (sz / area) ** 2; xz = xz / area - sx * sz / area ** 2; const a = .5 * Math.atan2(2 * xz, xx - zz); mud /= Math.min(area, 400); area *= G * G; const through = (sides & 1) + (sides >> 1 & 1) + (sides >> 2 & 1) + (sides >> 3 & 1) > 1; list.push({ area, kind: through && area > 500 ? 1 : area < 150 ? .10 + .75 * mud : 0, dir: [Math.cos(a), Math.sin(a)] }) }
  // distance from the shore inside the water (chamfer), level carried outwards
  const dist = new Float32Array(n), D1 = G, D2 = G * 1.414; for (let k = 0; k < n; k++) dist[k] = wet[k] ? 99 : 0
  const relax = (k: number, i: number, a: number, b: number) => { let d = dist[k]; if (!d) return; if (i) d = Math.min(d, dist[k + a] + D1); d = Math.min(d, dist[k + b] + D1); if (i) d = Math.min(d, dist[k + b - 1] + D2); if (i < nx - 1) d = Math.min(d, dist[k + b + 1] + D2); dist[k] = d }
  for (let j = 1; j < nz; j++) for (let i = 0; i < nx; i++) relax(i + j * nx, i, -1, -nx)
  for (let j = nz - 2; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = i + j * nx; relax(k, i, -1, nx); if (i < nx - 1 && dist[k]) dist[k] = Math.min(dist[k], dist[k + 1] + D1) }
  const out = new Float32Array(n); let edge: number[] = []; for (let k = 0; k < n; k++) if (wet[k]) edge.push(k)
  for (let round = 0; round < 6; round++) { const next: number[] = []; for (const k of edge) { const i = k % nx; for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (q >= 0 && q < n && body[q] < 0) { body[q] = body[k]; level[q] = level[k]; out[q] = (round + 1) * G; next.push(q) } } edge = next }
  const both = new Uint16Array(n * 8), A = both.subarray(0, n * 4), B = both.subarray(n * 4), hf = THREE.DataUtils.toHalfFloat, reach = 40, FX = new Float32Array(n), FZ = new Float32Array(n), OP = new Float32Array(n)
  /** speed: .06 m/s at the bank, .34 in the middle (docs/research/water.md, RELATIVE); along the bank near it, along the stream farther out */
  const run = (way: (i: number, j: number, b: { dir: [number, number] }) => [number, number]) => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx, b = body[k] < 0 ? null : list[body[k]]; if (b?.kind !== 1) continue; const D = way(i, j, b), g = (q: number) => dist[Math.max(0, Math.min(n - 1, q))], r = 3, dx = g(k + r) - g(k - r), dz = g(k + r * nx) - g(k - r * nx), l = Math.hypot(dx, dz) || 1; let tx = -dz / l, tz = dx / l; if (tx * D[0] + tz * D[1] < 0) { tx = -tx; tz = -tz }
    const near = Math.max(0, 1 - dist[k] / 6) * Math.min(1, l * .5), v = .06 + .28 * Math.min(1, dist[k] / 8); FX[k] = (D[0] * (1 - near) + tx * near) * v; FZ[k] = (D[1] * (1 - near) + tz * near) * v; A[k * 4 + 2] = hf(FX[k]); A[k * 4 + 3] = hf(FZ[k]) } }
  // open to the wind: how far the common wind has blown over water before it comes here. 60 m of water under trees of 25 m: full only at the far end
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx, b = body[k] < 0 ? null : list[body[k]]; let open = 0; if (b && wet[k] && b.area > 150) { let f = 0; for (; f < reach; f++) { const u = Math.round(i - DIR[0] * f * 2.5), v = Math.round(j - DIR[1] * f * 2.5); if (u < 0 || v < 0 || u >= nx || v >= nz) { f = reach; break } if (!wet[u + v * nx]) break } open = f / reach }
    OP[k] = open; A.set([hf(level[k]), hf(out[k]), 0, 0], k * 4); B.set([hf(open), hf(b?.kind ?? 0), hf(Math.min(1, dist[k] / 8)), hf(w.ground(w.x0 + i * G, w.z0 + j * G).swamp)], k * 4) }
  run((_i, _j, b) => b.dir)
  const t = new THREE.DataArrayTexture(both, nx, nz, 2); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; uWater.uPools.value = t; uWater.uPoolAt.value.set(w.x0 - G / 2, w.z0 - G / 2, nx * G, nz * G); uWater.uNoise.value = noise()
  // flat pieces of 2 m, gathered in squares of 24 m (rain puddles: all of a square of 8 m together, whatever their level); each square is one draw call and can be asked "are you seen?"
  const S = 4, big = 48, chunks = new Map<string, Chunk>(), areas = new Map<number, number>(); for (let k = 0; k < n; k++) if (wet[k]) areas.set(level[k], Math.max(areas.get(level[k]) ?? 0, list[body[k]].area))
  for (let j = 0; j < nz - 1; j += S) for (let i = 0; i < nx - 1; i += S) { const seen = new Set<number>(); for (let v = 0; v <= S; v++) for (let u = 0; u <= S; u++) { const k = Math.min(nx - 1, i + u) + Math.min(nz - 1, j + v) * nx; if (body[k] >= 0 && out[k] <= 1) seen.add(level[k]) }
    for (const h of seen) { const small = areas.get(h)! < 150, q = small ? 16 : big, key = `${small} ${Math.floor(i / q)} ${Math.floor(j / q)} ${small ? '' : h.toFixed(3)}`; let c = chunks.get(key); if (!c) chunks.set(key, c = { small, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, level: h, position: [] }); const x = Math.max(w.x0, w.x0 + i * G - .25), z = Math.max(w.z0, w.z0 + j * G - .25), X = Math.min(w.x0 + w.width, w.x0 + (i + S) * G - .25), Z = Math.min(w.z0 + w.depth, w.z0 + (j + S) * G - .25); if (X <= x || Z <= z) continue; c.position.push(x, h, z, x, h, Z, X, h, z, X, h, z, x, h, Z, X, h, Z); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, X); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, Z) } }
  const at = (x: number, z: number) => { const i = Math.round((x - w.x0) / G), j = Math.round((z - w.z0) / G); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : i + j * nx }
  const r: Bodies = { chunks: [...chunks.values()], stream(d, f) { run((i, j) => { const u = Math.min(d.nx - 1, Math.max(0, Math.round((i * G + w.x0 - d.x0) / d.step))), v = Math.min(d.nz - 1, Math.max(0, Math.round((j * G + w.z0 - d.z0) / d.step))), o = (u + v * d.nx) * 2; return [f[o] / d.scale, f[o + 1] / d.scale] }); t.needsUpdate = true }, level: (x, z) => { const k = at(x, z); return k < 0 ? -99 : level[k] }, kind: (x, z) => { const k = at(x, z); return k < 0 || body[k] < 0 ? 0 : list[body[k]].kind }, flow: (x, z) => { const k = at(x, z); return k < 0 ? [0, 0] : [FX[k], FZ[k]] }, open: (x, z) => { const k = at(x, z); return k < 0 ? 0 : OP[k] } }
  made.set(ctx.world, r); return r
}
/** River and lake go on where the fine land ends, over the coarse heights of the far land (`far` in world/land): squares of 4 m, of 1 m in the first 12 m where the far heights pass into the fine ones (same rule as wideHeight in ground/index.ts). They start at the water that touches the border and fill only what is connected with it and lies lower than its level */
export function beyond(ctx: Ctx, B: Bodies, f: { x0: number; z0: number; step: number; nx: number; nz: number }, A: Float32Array): Chunk[] {
  const w = ctx.world, x1 = w.x0 + w.width, z1 = w.z0 + w.depth, S = f.step, cx = (x: number) => Math.min(x1, Math.max(w.x0, x)), cz = (z: number) => Math.min(z1, Math.max(w.z0, z)), out = new Map<string, Chunk>(), done = new Set<string>()
  const far = (x: number, z: number) => { const u = Math.min(f.nx - 1.001, Math.max(0, (x - f.x0) / S)), v = Math.min(f.nz - 1.001, Math.max(0, (z - f.z0) / S)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = i + j * f.nx; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + f.nx] * (1 - a) + A[k + f.nx + 1] * a) * b }
  const near = (x: number, z: number) => { const t = Math.min(1, Math.max(0, 1 - Math.hypot(x - cx(x), z - cz(z)) / 12)); return t * t * (3 - 2 * t) }, bed = (x: number, z: number) => { const t = near(x, z); return far(x, z) + (t ? (w.height(cx(x), cz(z)) - far(cx(x), cz(z))) * t : 0) }
  // every metre of the border where a river or a lake (no puddle) touches it
  const doors: { x: number; z: number; ox: number; oz: number; level: number; kind: number }[] = [], look = (x: number, z: number, ox: number, oz: number) => { const X = cx(x) - ox * .3, Z = cz(z) - oz * .3, kind = B.kind(X, Z), level = w.water(X, Z); if (level !== null && (kind === 0 || kind === 1)) doors.push({ x, z, ox, oz, level, kind }) }
  for (let x = w.x0 + .5; x < x1; x++) { look(x, w.z0, 0, -1); look(x, z1, 0, 1) } for (let z = w.z0 + .5; z < z1; z++) { look(w.x0, z, -1, 0); look(x1, z, 1, 0) }
  for (const d of doors) { const key = (i: number, j: number) => `${d.level.toFixed(3)} ${i} ${j}`, first: [number, number] = [Math.floor((d.x + d.ox * .5 - f.x0) / S), Math.floor((d.z + d.oz * .5 - f.z0) / S)]; if (done.has(key(...first))) continue
    // open to the wind and speed of the stream as at this door; near it as at the nearest place of the border
    const same = doors.filter(q => q.ox === d.ox && q.oz === d.oz && q.level === d.level), mean = [0, 0, 0]; for (const q of same) { const [u, v] = B.flow(q.x - q.ox * .3, q.z - q.oz * .3); mean[0] += u / same.length; mean[1] += v / same.length; mean[2] += B.open(q.x - q.ox * .3, q.z - q.oz * .3) / same.length }
    const cells = [first]; done.add(key(...first)); while (cells.length) { const [i, j] = cells.pop()!, X = f.x0 + i * S, Z = f.z0 + j * S, e = [bed(X, Z), bed(X + S, Z), bed(X, Z + S), bed(X + S, Z + S)]
      const fine = Math.max(w.x0 - X - S, X - x1, w.z0 - Z - S, Z - z1) < 12, n = fine ? S : 1, a = S / n, name = `${d.level.toFixed(3)} ${Math.floor(i / 12)} ${Math.floor(j / 12)}`; let c = out.get(name); if (!c) out.set(name, c = { small: false, wide: { bed: [], go: [] }, x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, level: d.level, position: [] })
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const x = X + u * a, z = Z + v * a, mx = x + a / 2, mz = z + a / 2; if (mx > w.x0 && mx < x1 && mz > w.z0 && mz < z1) continue; const q = [[x, z], [x, z + a], [x + a, z], [x + a, z], [x, z + a], [x + a, z + a]], h = q.map(([x, z]) => bed(x, z)); if (Math.min(...h) > d.level + .06) continue
        q.forEach(([x, z], k) => { const t = near(x, z), U = cx(x) - d.ox * .3, V = cz(z) - d.oz * .3, on = t && w.water(U, V) === d.level ? t : 0, g = B.flow(U, V); c.position.push(x, d.level, z); c.wide!.bed.push(h[k], mean[2] + (B.open(U, V) - mean[2]) * on, d.kind); c.wide!.go.push(mean[0] + (g[0] - mean[0]) * on, mean[1] + (g[1] - mean[1]) * on) }); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x + a); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z + a) }
      for (const [p, q, low] of [[i - 1, j, Math.min(e[0], e[2])], [i + 1, j, Math.min(e[1], e[3])], [i, j - 1, Math.min(e[0], e[1])], [i, j + 1, Math.min(e[2], e[3])]]) { if (low >= d.level || p < 0 || q < 0 || p >= f.nx - 1 || q >= f.nz - 1 || done.has(key(p, q))) continue; const u = f.x0 + p * S, v = f.z0 + q * S; if (u >= w.x0 && u + S <= x1 && v >= w.z0 && v + S <= z1) continue; done.add(key(p, q)); cells.push([p, q]) } } }
  return [...out.values()].filter(c => c.position.length)
}
