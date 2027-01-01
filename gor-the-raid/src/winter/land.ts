import * as THREE from 'three'
import type { LandData } from '../core/world'
import { shared } from '../core/shared'
/* Winter comes over the land of the dinosaurs before anything is built from it (called by core/world.ts):
   the lake and all puddles are frozen, snow raises the ground (so feet, plants, water and light all know it), low summer plants lie under it, and a clearing for the fort is levelled at the north shore of the lake.
   The river stays open: it runs too fast to freeze. ?summer = the old land */
export const WINTER = !new URLSearchParams(location.search).has('summer')
/** the fort: middle, radius of the palisade, radius of the felled ground around it */ export const FORT = { x: -24, z: 35, r: 15.5, felled: 25, level: 2.62 }
/** the frozen lake: level of the ice */ export const LAKE = { x0: -60, x1: 11, z0: 53, z1: 143, ice: 1.86 }
const S = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const h2 = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
/** smooth noise 0..1, one hill per metre of its argument */ export const wander = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h2(i, j) * (1 - a) + h2(i + 1, j) * a) * (1 - b) + (h2(i, j + 1) * (1 - a) + h2(i + 1, j + 1) * a) * b }
/** how far down the snow is soft, metres (snow/): filled by winterLand, the land's own grid */ export const SOFT = { a: null as Float32Array | null, nx: 0, nz: 0, step: 1, x0: 0, z0: 0 }
/** the new ward that is being built east of the fort (raid/village/plan.json) */ export const WARD: [number, number][] = [[-13, 24.1], [-8.5, 17.5], [-1, 14.8], [8, 14.6], [13.2, 17.2], [20.2, 27.2], [20.6, 35], [18.5, 44], [11, 49.2], [0, 50.2], [-7, 49], [-12.4, 45.2]]
/** metres outside its fence, below 0 inside */ export const fromWard = (x: number, z: number) => { /* nobody asks for more than 10 m: far outside the box round it that box is near enough (this was 2 s of every start) */ const ox = Math.max(-13 - x, x - 20.6, 0), oz = Math.max(14.6 - z, z - 50.2, 0), o = Math.sqrt(ox * ox + oz * oz); if (o > 12) return o; let d = 1e9, in_ = false; for (let i = 0, j = WARD.length - 1; i < WARD.length; j = i++) { const [ax, az] = WARD[j], [bx, bz] = WARD[i], dx = bx - ax, dz = bz - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - dx * k, z - az - dz * k)); if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) in_ = !in_ } return in_ ? -d : d }
/** share of a kind of low plant that still stands above the snow; what is not named stays */
const LEFT: [RegExp, number][] = [[/ranunculus|nettle|ginger|sarcandra|poppy|trampled|raft|lotus|fungi|moss|paranymph|cobbania|quereuxia|dung_plant|wrack_line/, 0], [/palm|nilssonia/, .10], [/fernsmall/, .12], [/fernbig/, .30], [/equisetum/, .30], [/sedge/, .42], [/vitis|cissites/, .35], [/rose_shrub/, .7], [/erlingdorfia_shrub|katsura_shrub/, .5], [/sticks|deadbranch_clump|barkstrip|barkslab/, .55]]
export const trodden = (x: number, z: number) => { const d = Math.hypot(x - FORT.x, z - FORT.z), n = wander(x * .23, z * .23); let t = S(FORT.r + 1.5, FORT.r - 3, d + (n - .5) * 3) * (.42 + .5 * n)
  // the way out of the gate, down to the ice and along the shore
  const way = (ax: number, az: number, bx: number, bz: number, w: number) => { const dx = bx - ax, dz = bz - az, k = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return S(w, w * .25, Math.hypot(x - ax - dx * k + (wander(z * .3, 7) - .5) * 1.6, z - az - dz * k)) }
  t = Math.max(t, .74 * way(FORT.x, FORT.z + 6, FORT.x + 1, FORT.z + FORT.r + 6, 2.2), .42 * way(FORT.x + 1, FORT.z + FORT.r + 6, FORT.x + 6, 62, 1.7)); return t }
/** the planting before winter took plants away: the baked light belongs to it (light/) */ export const summer = { n: 0, x: 0, z: 0 }
export function winterLand(d: LandData): void {
  if (!WINTER || d.stand) { (shared.uSnow.value as THREE.Vector4).x = 0; shared.uWinterMap.value = new THREE.DataTexture(new Uint8Array(4), 1, 1); return }
  const { nx, nz, step, x0, z0 } = d, H = d.height, W = d.pool, n = nx * nz, ice = new Uint8Array(n), river = new Uint8Array(n), todo: number[] = []
  // the river: all water that hangs together with the north edge
  for (let i = 0; i < nx; i++) if (W[i] > -90 && W[i] > H[i]) { river[i] = 1; todo.push(i) }
  while (todo.length) { const k = todo.pop()!, i = k % nx; for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (q >= 0 && q < n && !river[q] && W[q] > -90 && W[q] > H[q]) { river[q] = 1; todo.push(q) } }
  const map = new Uint8Array(n * 4)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx, x = x0 + i * step, z = z0 + j * step
    if (river[k]) { continue }
    const lake = x > LAKE.x0 && x < LAKE.x1 && z > LAKE.z0, wet = W[k] > -90 && W[k] > H[k]
    if (wet) { ice[k] = lake ? 1 : 0; H[k] = W[k] } W[k] = river[k] ? W[k] : -99 }
  // the clearing: level, with a soft rise under the palisade
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * step, z = z0 + j * step, r = Math.hypot(x - FORT.x, z - FORT.z); if (r > 24) continue; const k = i + j * nx; if (ice[k]) continue; const t = S(23, 15, r), soft = FORT.level + (wander(x * .11, z * .11) - .5) * .30 + (wander(x * .4 + 9, z * .4) - .5) * .07; H[k] += (soft - H[k]) * t }
  // distance to open water, in cells up to 8, so that snow ends in a thin lip at the river
  const near = new Uint8Array(n).fill(8); for (let k = 0; k < n; k++) if (river[k]) near[k] = 0
  for (let pass = 0; pass < 2; pass++) for (let q = 0; q < n; q++) { const k = pass ? n - 1 - q : q, i = k % nx, s = pass ? 1 : -1; if ((pass ? i < nx - 1 : i) && near[k + s] + 1 < near[k]) near[k] = near[k + s] + 1; const u = k + s * nx; if (u >= 0 && u < n && near[u] + 1 < near[k]) near[k] = near[u] + 1 }
  const g = (x: number, z: number) => { const a = Math.min(d.gnx - 1, Math.max(0, Math.round((x - x0) / d.groundStep))), b = Math.min(d.gnz - 1, Math.max(0, Math.round((z - z0) / d.groundStep))); return d.ground[(a + b * d.gnx) * 8 + 7] / 255 }
  const before = H.slice(), soft = new Float32Array(n)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = i + j * nx; if (river[k]) continue; const x = x0 + i * step, z = z0 + j * step, l = Math.max(0, i - 2), r = Math.min(nx - 1, i + 2), t = Math.max(0, j - 2), b = Math.min(nz - 1, j + 2), slope = Math.hypot(before[l + j * nx] - before[r + j * nx], before[i + t * nx] - before[i + b * nx]) / (4 * step), tr = trodden(x, z)
    const drift = (wander(x * .16, z * .24) - .5) * .13 + (wander(x * .52 + 31, z * .75) - .5) * .05; let deep = (.10 + .12 * g(x, z) + drift) * S(1.1, .35, slope) * S(0, 7, near[k]); deep = Math.max(ice[k] ? .015 : .03 * S(0, 3, near[k]), deep); if (ice[k]) deep = .015 + .10 * S(.52, .85, wander(x * .13 + 5, z * .19)); deep *= 1 - .6 * tr
    // the storm of the night: knee-deep in the open, over the knee in drifts, less where many walk and where the wind sweeps the ice; in the forest it has also raised the land
    const dw = fromWard(x, z), df = Math.hypot(x - FORT.x, z - FORT.z) - FORT.r, wild = S(3, 10, dw) * S(1.5, 7, df), work = dw < 0 ? .25 + .45 * S(.42, .68, wander(x * .21 + 3, z * .21)) : 0, tread = Math.max(tr, work)
    /* on the ice nothing sinks deeper than the snow that lies there */ soft[k] = ice[k] ? deep * 1.15 : (.47 + .10 * g(x, z) + drift * 1.5) * (1 - .74 * tread) * S(1.3, .5, slope) * S(0, 9, near[k]); if (!ice[k]) deep += wild * (.22 + drift * .9) * S(1.1, .35, slope) * S(0, 8, near[k]); H[k] += deep
    map[k * 4] = ice[k] * 255; map[k * 4 + 1] = Math.round(tr * 255); map[k * 4 + 2] = Math.min(255, Math.round(deep / .5 * 255)); map[k * 4 + 3] = Math.min(255, Math.round(soft[k] * 255)) }
  Object.assign(SOFT, { a: soft, nx, nz, step, x0, z0 })
  // half a metre a point is enough for the map
  const mx = Math.ceil(nx / 2), mz = Math.ceil(nz / 2), small = new Uint8Array(mx * mz * 4); for (let j = 0; j < mz; j++) for (let i = 0; i < mx; i++) for (let c = 0; c < 4; c++) small[(i + j * mx) * 4 + c] = map[(Math.min(nx - 1, i * 2) + Math.min(nz - 1, j * 2) * nx) * 4 + c]
  const t = new THREE.DataTexture(small, mx, mz); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; shared.uWinterMap.value = t
  // plants: what the snow covers is taken out of the list, trees go where the fort stands
  { const q = d.places, mean = (v: ArrayLike<number>) => { let t = 0; for (let i = 0; i < q.n; i++) t += v[i]; return t / Math.max(1, q.n) }; summer.n = q.n; summer.x = mean(q.x); summer.z = mean(q.z) }
  const p = d.places, share = p.kinds.map(k => LEFT.find(q => q[0].test(k))?.[1] ?? 1), big = p.kinds.map(k => /_(tree|thin|young)_/.test(k)), dead = p.kinds.map(k => /_log_|_shrub_|_stump_/.test(k)), stay: number[] = []
  for (let i = 0; i < p.n; i++) { const r = Math.hypot(p.x[i] - FORT.x, p.z[i] - FORT.z), dice = (p.seed[i] * 37.7) % 1; if (dice >= share[p.kind[i]]) continue; if (r < FORT.r + 1.5 || (r < FORT.felled && (big[p.kind[i]] ? dice > .10 * S(FORT.r + 3, FORT.felled, r) : dead[p.kind[i]] && dice > .3))) continue
    const a = Math.min(nx - 1, Math.max(0, Math.round((p.x[i] - x0) / step))), b = Math.min(nz - 1, Math.max(0, Math.round((p.z[i] - z0) / step))); if (ice[a + b * nx]) continue; { const w = fromWard(p.x[i], p.z[i]); if (w < 1.2 || w < 4 && (big[p.kind[i]] || dead[p.kind[i]]) || p.x[i] > 13 && p.z[i] < 27 && w < 9 && big[p.kind[i]] && dice > .25) continue } if (r < 24 && r > FORT.r) p.y[i] += H[a + b * nx] - map[(a + b * nx) * 4 + 2] / 510 - before[a + b * nx]; stay.push(i) }
  const take = <T extends Float32Array | Uint16Array>(a: T): T => { const o = a.slice(0, stay.length) as T; stay.forEach((i, k) => { o[k] = a[i] }); return o }
  d.places = { ...p, n: stay.length, x: take(p.x), y: take(p.y), z: take(p.z), turn: take(p.turn), size: take(p.size), leanX: take(p.leanX), leanZ: take(p.leanZ), seed: take(p.seed), kind: take(p.kind) }
  d.solids = d.solids.filter(o => Math.hypot(o[0] - FORT.x, o[1] - FORT.z) > FORT.felled - 1 && fromWard(o[0], o[1]) > 4)
  // earth under the snow is hard; masks of mud and wet go (footprints and sounds ask them)
  for (let i = 0; i < d.ground.length; i += 8) { d.ground[i] = 0; d.ground[i + 3] = 0; d.ground[i + 6] = 0; d.ground[i + 4] = 0 }
}
