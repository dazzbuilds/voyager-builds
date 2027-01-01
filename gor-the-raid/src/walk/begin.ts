import { WINTER } from '../winter/land'
import type { World, Solid } from '../core/types'
import { CEILING, RIBS, TRUNK, UP, VIEW, WAKE, GAP, OUT, STUMP as PSTUMP, free, roof } from '../begin/place'
import { BODY, type Walker, POSE } from './gait'
/* E2. The body at the beginning (numbers only, nothing for the card): the hollow under the old tree (begin/place.ts, E1), crouching by itself under low places,
   hands and knees, waking, solid roots and walls, the fallen trunk one can walk on, and the guide's two ways. scripts/body_test.mjs walks all of it. */
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a: number, b: number, t: number) => a + (b - a) * t, soft = (x: number) => { x = cl(x); return x * x * (3 - 2 * x) }, turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** eye under a ceiling, lowest eye, room a body needs; how steeply the eye may sink before a low place (m per m); half a cell of the ceiling map */
const UNDER = .18, LOW = .45, ROOM = LOW + UNDER, SLOPE = .7, HALF = CEILING.step / 2
/** the stump of the old tree on the bank over the hollow (from E1's shape, scripts/begin/grey.py; not in place.ts yet) */
const STUMP: [number, number, number] = [PSTUMP.x, PSTUMP.z, PSTUMP.r]
/** eye nearer to anything than this is not allowed (the front plane of the picture lies .08 m ahead) */
const EYE = .16, BODYR = .2
const WAKING = 2.5, LIE = WINTER ? .92 : .5
// ---- the trunk as a way: arc length along its line
interface Pt { s: number; x: number; z: number; top: number; r: number; w: number }
const T: Pt[] = []; for (const [x, top, z, r, w] of TRUNK) { const p = T[T.length - 1]; T.push({ s: p ? p.s + Math.hypot(x - p.x, z - p.z) : 0, x, z, top, r, w }) }
const axis = (x: number, z: number) => { let best = 1e9, q = { s: 0, u: 0, x: 0, z: 0, nx: 0, nz: 0, top: 0, r: 0, w: 0, d: 1e9 }; for (let i = 1; i < T.length; i++) { const a = T[i - 1], b = T[i], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), k = cl(((x - a.x) * dx + (z - a.z) * dz) / (l * l)), px = a.x + dx * k, pz = a.z + dz * k, d = Math.hypot(x - px, z - pz); if (d < best) { best = d; const nx = -dz / l, nz = dx / l; q = { s: a.s + (b.s - a.s) * k, u: (x - px) * nx + (z - pz) * nz, x: px, z: pz, nx, nz, top: mix(a.top, b.top, k), r: mix(a.r, b.r, k), w: mix(a.w, b.w, k), d } } } return q }
export const along = (s: number): [number, number] => { let i = 1; while (i < T.length - 1 && T[i].s < s) i++; const a = T[i - 1], b = T[i], k = cl((s - a.s) / (b.s - a.s)); return [mix(a.x, b.x, k), mix(a.z, b.z, k)] }
const sAt = (x: number) => { for (let i = 1; i < T.length; i++) if (T[i].x >= x) return mix(T[i - 1].s, T[i].s, cl((x - T[i - 1].x) / (T[i].x - T[i - 1].x))); return T[T.length - 1].s }
/** first and last place on the trunk (by the stump; where it gets thin), where one steps over from the bank */
export const S0 = sAt(9.3), S1 = sAt(UP.end)
export const FOOT: [number, number] = (() => { const q = axis(UP.x, UP.z); return along(Math.max(S0, q.s)) })()
const CL = Math.hypot(FOOT[0] - UP.x, FOOT[1] - UP.z), CX = (FOOT[0] - UP.x) / CL, CZ = (FOOT[1] - UP.z) / CL, CW = .3
/** the way over from the bank: t 0 at UP .. 1 on the middle of the trunk, lat to the side */
const corridor = (x: number, z: number) => ({ t: ((x - UP.x) * CX + (z - UP.z) * CZ) / CL, lat: (x - UP.x) * -CZ + (z - UP.z) * CX })
export class Start {
  body!: Walker
  /** on the trunk or on the way up to it */ on = false
  /** still the beginning: nothing that goes by the metre of the way has started */ fresh = false
  /** R-run: Shift held in the hollow: he scrambles out on hands and feet */ haste = false
  /** lies where he woke: eye .5 m until he first moves */ lying = false; wake = 9
  private eyeY = NaN; private reach = 0
  private grid: Float32Array; /** the floor each value belongs to: a low place does not press down who stands far above it */ private under: Float32Array; private gx0 = 3; private gz0 = 3; private gs = .1; private gn = 240; private gm = 120
  constructor(private w: World) {
    // --- the ceiling: how high the eye may be, falling off before a low place so that it sinks in time
    const n = this.gn, m = this.gm, E = this.grid = new Float32Array(n * m).fill(BODY.eye), F = this.under = new Float32Array(n * m)
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = this.gx0 + i * this.gs, z = this.gz0 + j * this.gs, f = free(x, z); F[i + j * n] = w.height(x, z); let v: number = BODY.eye; if (f >= ROOM && f < 9 && F[i + j * n] < 1.8) v = Math.min(v, f - UNDER); const q = axis(x, z); if (q.d < q.r + .15) { const under = q.top - 2 * q.r - w.height(x, z); if (under >= ROOM && F[i + j * n] < 2.3) v = Math.min(v, under - UNDER) } E[i + j * n] = v }
    const a = SLOPE * this.gs, d = a * Math.SQRT2, low = (k: number, from: number, add: number) => { const v = E[from] + add; if (v < E[k]) { E[k] = v; F[k] = F[from] } }
    for (let j = 1; j < m; j++) for (let i = 1; i < n - 1; i++) { const k = i + j * n; low(k, k - 1, a); low(k, k - n, a); low(k, k - n - 1, d); low(k, k - n + 1, d) }
    for (let j = m - 2; j >= 0; j--) for (let i = n - 2; i > 0; i--) { const k = i + j * n; low(k, k + 1, a); low(k, k + n, a); low(k, k + n + 1, d); low(k, k + n - 1, d) }
  }
  // ---- the real shape (begin/: the mesh one sees), so that the eye itself stays clear of every root, also of thin and slanting ones
  private tri = new Float32Array(0); private at = new Uint32Array(0); private list = new Uint32Array(0); private o = [0, 0, 0]; private n3 = [0, 0, 0]
  /** triangles of the earth and of the wood round the hollow, in cells of .2 m (E1's hollow.bin). The hair roots are left out: one brushes through them */
  shape(file: { json: any; part<T>(name: string): T }) {
    const C = .2, T: number[] = [], take = (p: Float32Array, i: Uint32Array, from: number, to: number) => { for (let t = from * 3; t < to * 3; t += 3) { const x = p[i[t] * 3], z = p[i[t] * 3 + 2]; if (x > 3 && x < 14 && z > 4 && z < 13) for (let k = 0; k < 3; k++) { const v = i[t + k] * 3; T.push(p[v], p[v + 1], p[v + 2]) } } }
    const [roots, hairs, outside] = file.json.many as number[], ei = file.part<Uint32Array>('ei'), wp = file.part<Float32Array>('wp'), wi = file.part<Uint32Array>('wi'); take(file.part<Float32Array>('ep'), ei, 0, ei.length / 3); take(wp, wi, 0, roots); take(wp, wi, roots + hairs, roots + hairs + outside)
    const tri = this.tri = Float32Array.from(T), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let k = 0; k < tri.length; k++) { lo[k % 3] = Math.min(lo[k % 3], tri[k]); hi[k % 3] = Math.max(hi[k % 3], tri[k]) }
    const o = this.o = lo.map(v => v - .4), n = this.n3 = hi.map((v, a) => Math.ceil((v + .4 - o[a]) / C) + 1), count = new Uint32Array(n[0] * n[1] * n[2] + 1)
    const each = (f: (cell: number, t: number) => void) => { for (let t = 0; t < tri.length; t += 9) { const r = [0, 1, 2].map(a => [Math.floor((Math.min(tri[t + a], tri[t + 3 + a], tri[t + 6 + a]) - EYE - o[a]) / C), Math.floor((Math.max(tri[t + a], tri[t + 3 + a], tri[t + 6 + a]) + EYE - o[a]) / C)]); for (let x = r[0][0]; x <= r[0][1]; x++) for (let y = r[1][0]; y <= r[1][1]; y++) for (let z = r[2][0]; z <= r[2][1]; z++) f(x + n[0] * (y + n[1] * z), t) } }
    each(c => count[c + 1]++); for (let c = 1; c < count.length; c++) count[c] += count[c - 1]; const list = this.list = new Uint32Array(count[count.length - 1]), fill = count.slice(); each((c, t) => { list[fill[c]++] = t }); this.at = count
  }
  /** nearest point of one triangle to the point, into Q */
  private Q = [0, 0, 0]
  private nearest(px: number, py: number, pz: number, t: number) { const v = this.tri, Q = this.Q, ax = v[t], ay = v[t + 1], az = v[t + 2], abx = v[t + 3] - ax, aby = v[t + 4] - ay, abz = v[t + 5] - az, acx = v[t + 6] - ax, acy = v[t + 7] - ay, acz = v[t + 8] - az, apx = px - ax, apy = py - ay, apz = pz - az, d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let u = 0, w = 0
    if (!(d1 <= 0 && d2 <= 0)) { const d3 = d1 - (abx * abx + aby * aby + abz * abz), d4 = d2 - (abx * acx + aby * acy + abz * acz); if (d3 >= 0 && d4 <= d3) u = 1; else { const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) u = d1 / (d1 - d3); else { const d5 = d1 - (abx * acx + aby * acy + abz * acz), d6 = d2 - (acx * acx + acy * acy + acz * acz); if (d6 >= 0 && d5 <= d6) w = 1; else { const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6); else { const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + d5 - d6); u = 1 - w } else { const k = 1 / (va + vb + vc); u = vb * k; w = vc * k } } } } } }
    Q[0] = ax + abx * u + acx * w; Q[1] = ay + aby * u + acy * w; Q[2] = az + abz * u + acz * w }
  /** moves a point (the eye) out until it is EYE away from the shape; low: it may not sink under this height */
  clear(e: number[], low: number) { const o = this.o, n = this.n3; for (let pass = 0; pass < 14; pass++) { const i = Math.floor((e[0] - o[0]) * 5), j = Math.floor((e[1] - o[1]) * 5), k = Math.floor((e[2] - o[2]) * 5); if (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2]) return; const c = i + n[0] * (j + n[1] * k); let worst = EYE - .002, dx = 0, dy = 0, dz = 0
      for (let q = this.at[c], end = this.at[c + 1]; q < end; q++) { this.nearest(e[0], e[1], e[2], this.list[q]); const x = e[0] - this.Q[0], y = e[1] - this.Q[1], z = e[2] - this.Q[2], d = Math.sqrt(x * x + y * y + z * z); if (d < worst && d > 1e-5) { worst = d; dx = x; dy = y; dz = z } }
      if (!dx && !dy && !dz) return; const m = (EYE - worst) / worst; e[0] += dx * m; e[1] += dy * m; e[2] += dz * m; if (e[1] < low) { e[1] = low; const h = Math.hypot(dx, dz); if (h > 1e-4) { e[0] += dx / h * (EYE - worst) * .5; e[2] += dz / h * (EYE - worst) * .5 } } } }
  private e = [0, 0, 0]
  /** highest eye at a place, metres over the floor */
  room(x: number, z: number, y = this.body?.y ?? 0) { const u = (x - this.gx0) / this.gs, v = (z - this.gz0) / this.gs, i = Math.floor(u), j = Math.floor(v), n = this.gn; if (i < 0 || j < 0 || i >= n - 1 || j >= this.gm - 1) return BODY.eye; const a = u - i, b = v - j, k = i + j * n, at = (c: number) => mix(this.grid[c], BODY.eye, cl((Math.abs(y - this.under[c]) - .7) / .6)); return mix(mix(at(k), at(k + 1), a), mix(at(k + n), at(k + n + 1), a), b) }
  // ---- heights: the hollow's floor, the bank over it, the trunk
  /** the ground of the bank over the hollow (place.ts: roof) */
  private top(x: number, z: number) { const c = CEILING, u = (x - c.x0) / c.step, v = (z - c.z0) / c.step, i = Math.floor(u), j = Math.floor(v); if (i < -1 || j < -1 || i >= c.nx || j >= c.nz) return null; let any = false; const h = (a: number, b: number) => { const X = c.x0 + a * c.step, Z = c.z0 + b * c.step, r = roof(X, Z); if (r > 0) { any = true; return r } return this.w.height(X, Z) }, p = u - i, q = v - j, y = mix(mix(h(i, j), h(i + 1, j), p), mix(h(i, j + 1), h(i + 1, j + 1), p), q); return any ? y : null }
  /** the ground for somebody whose feet are at height y */
  surface(x: number, z: number, y: number) { const low = this.w.height(x, z); if (y - low < 1) return low; const t = this.top(x, z); return t !== null && Math.abs(t - y) < Math.abs(low - y) ? t : low }
  /** feet on the trunk or on the two steps up to it */
  trunk(x: number, z: number) { const q = axis(x, z), c = corridor(x, z); if (Math.abs(q.u) <= q.w / 2 + .02 && q.s >= S0 - .02 || c.t > 1 || c.t < -.3 || Math.abs(c.lat) > CW + .1) return q.top; const h0 = this.surface(UP.x, UP.z, UP.ground), h2 = axis(...FOOT).top, h1 = (h0 + h2) / 2; return c.t < .45 ? mix(h0, h1, soft((c.t - .1) / .22)) : mix(h1, h2, soft((c.t - .45) / .23)) }
  /** the world as the feet know it */
  world(): World { const w = this.w, self = this, dry = { mud: 0, sand: 0, litter: 0, swamp: 0, moss: 0, path: 0, wet: .2, sky: 1 }
    return { ...w, height: (x, z) => self.on ? self.trunk(x, z) : self.surface(x, z, self.body?.y ?? 0), water: (x, z) => self.on ? null : w.water(x, z), ground: (x, z) => self.on ? dry : w.ground(x, z), solid: self.solid((x, z, r) => w.solid(x, z, r)) } }
  /** circles to walk round: none on the trunk, the stump on the bank */
  solid(base: (x: number, z: number, r: number) => Solid[]) { return (x: number, z: number, r: number): Solid[] => { if (this.on) return []; const s = base(x, z, r); return this.body && this.body.y > 2.5 && Math.hypot(x - STUMP[0], z - STUMP[1]) < r + STUMP[2] ? [...s, [STUMP[0], STUMP[1], STUMP[2], 1]] : s } }
  // ---- what one cannot go through
  /** pushes a circle of radius R out of walls, roots, the stump, the trunk; y: height of the feet */
  push(x: number, z: number, R: number, y: number): [number, number] {
    for (let n = 0; n < 4; n++) { let hit = false; const circle = (cx: number, cz: number, r: number) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); if (d < r + R - 1e-4 && d > 1e-4) { x = cx + dx / d * (r + R); z = cz + dz / d * (r + R); hit = true } }
      const c = CEILING, i0 = Math.floor((x - R - HALF - c.x0) / c.step), k0 = Math.floor((z - R - HALF - c.z0) / c.step), up = y - this.w.height(x, z) > 1
      if (i0 > -8 && k0 > -8 && i0 < c.nx + 4 && k0 < c.nz + 4) for (let k = k0; k <= k0 + 5; k++) for (let i = i0; i <= i0 + 5; i++) { const X = c.x0 + i * c.step, Z = c.z0 + k * c.step
        if (up) { const r = roof(X, Z); if (!(r > 0 && r - this.w.height(X, Z) < 1.6)) continue } else if (free(X, Z) >= ROOM) continue
        const nx = cl(x, X - HALF, X + HALF), nz = cl(z, Z - HALF, Z + HALF), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz); if (d >= R - 1e-4) continue; hit = true
        if (d > 1e-4) { x = nx + dx / d * R; z = nz + dz / d * R } else { const ex = x - X, ez = z - Z; if (Math.abs(ex) > Math.abs(ez)) x = X + (HALF + R) * (Math.sign(ex) || 1); else z = Z + (HALF + R) * (Math.sign(ez) || 1) } }
      if (!up) for (const [cx, cz, r] of RIBS) circle(cx, cz, r)
      else circle(...STUMP)
      const q = axis(x, z), bottom = q.top - 2 * q.r; // (up on the bank one does not creep under the low end of the trunk: there one steps on to it)
      if (bottom - y < (y > 2.3 ? 1.2 : ROOM) && q.top - y > .35) circle(q.x, q.z, q.r)
      if (!hit) break }
    return [x, z]
  }
  /** the walker's own collision goes through here after trunks and stems */
  /** the way out is held softly: who creeps roughly along it is turned a little, so that nobody hangs between two roots. Across it one goes where one likes */
  private lead(x: number, z: number, dt: number): [number, number] {
    // ux, uz: what the visitor wishes (vx, vz give way when something blocks)
    const b = this.body, v = Math.hypot(b.ux, b.uz), step = v * dt; if (v < .05) return [x, z]
    let best = 9, k = 0, t = 0; for (let i = 0; i + 1 < OUT.length; i++) { const [ax, az] = OUT[i], dx = OUT[i + 1][0] - ax, dz = OUT[i + 1][1] - az, u = cl(((b.x - ax) * dx + (b.z - az) * dz) / (dx * dx + dz * dz)), d = Math.hypot(b.x - ax - dx * u, b.z - az - dz * u); if (d < best) { best = d; k = i; t = u } }
    if (best > 1.2 || b.z < GAP.z - .5) return [x, z]
    // a point a short way on along the line, forwards or back, whichever the walk goes
    const along = (b.ux * (OUT[k + 1][0] - OUT[k][0]) + b.uz * (OUT[k + 1][1] - OUT[k][1])) / v / Math.hypot(OUT[k + 1][0] - OUT[k][0], OUT[k + 1][1] - OUT[k][1]), out = this.haste && along > -.4 /* W-all, 26 Dec: whoever flees gets out, also when the eye has turned to an animal beside the gap: before, he hung at the root (7.0, 7.6) for as long as he held the keys */
    const sign = out || along >= 0 ? 1 : -1; let i = k, u = t, left = .45, px = 0, pz = 0
    for (;;) { const [ax, az] = OUT[i], dx = OUT[i + 1][0] - ax, dz = OUT[i + 1][1] - az, l = Math.hypot(dx, dz), room = (sign > 0 ? 1 - u : u) * l; if (room >= left) { u = cl(u + sign * left / l); px = ax + dx * u; pz = az + dz * u; break }
      left -= room; if (sign > 0 ? i + 2 >= OUT.length : i === 0) { u = sign > 0 ? 1 : 0; px = ax + dx * u; pz = az + dz * u; break } i += sign; u = sign > 0 ? 0 : 1 }
    const lx = px - b.x, lz = pz - b.z, l = Math.hypot(lx, lz); if (l < .05) return [x, z]
    const wx = b.ux / v, wz = b.uz / v, sx = OUT[k + 1][0] - OUT[k][0], sz = OUT[k + 1][1] - OUT[k][1], hold = out ? 1 : soft((sign * (wx * sx + wz * sz) / Math.hypot(sx, sz) - .25) / .45), nx = mix(wx, lx / l, hold), nz = mix(wz, lz / l, hold), n = Math.hypot(nx, nz) || 1
    return [b.x + nx / n * step, b.z + nz / n * step]
  }
  bounds = (x: number, z: number, dt: number): [number, number] => {
    if (!this.on && this.body.eye < 1.5) [x, z] = this.lead(x, z, dt)
    const c = corridor(x, z)
    if (!this.on) { if (this.body.y > 2.8 && c.t > -.1 && c.t < .15 && Math.abs(c.lat) < CW) this.on = true; else { // low down nobody is thrown about between two roots: a push moves the body no faster than it could move itself
      const b = this.body, [px, pz] = this.push(x, z, BODYR, b.y), d = Math.hypot(px - b.x, pz - b.z), most = b.eye < 1.5 ? (this.haste ? 2.4 : 1.5) * dt + .001 : 9; return d > most ? [b.x + (px - b.x) * most / d, b.z + (pz - b.z) * most / d] : [px, pz] } }
    const q = axis(x, z), h = q.w / 2, strip = q.s >= S0 && q.s <= S1 && Math.abs(q.u) <= h
    if (c.t < .12 && Math.abs(q.u) > h && Math.abs(c.lat) < 1) { this.on = false; return this.push(x, z, BODYR, this.body.y) }      // stepped back down on to the bank
    const over = c.t >= 0 && c.t <= 1 && Math.abs(c.lat) <= CW
    if (strip) { if (!over) { const a = Math.abs(q.u) - h * .5; if (a > 0) { const u = q.u - Math.sign(q.u) * a * Math.min(1, 1.5 * dt); return [x + q.nx * (u - q.u), z + q.nz * (u - q.u)] } } return [x, z] }
    if (over) return [x, z]
    const s = cl(q.s, S0, S1), [ax, az] = along(s), u = cl(q.u, -h, h), A: [number, number] = [ax + q.nx * u, az + q.nz * u], t = cl(c.t), lat = cl(c.lat, -CW, CW), B: [number, number] = [UP.x + CX * CL * t - CZ * lat, UP.z + CZ * CL * t + CX * lat]
    return Math.hypot(A[0] - x, A[1] - z) < Math.hypot(B[0] - x, B[1] - z) ? A : B
  }
  // ---- every picture
  /** somebody puts the visitor somewhere else */
  place(x: number, z: number, y?: number) { this.on = false; this.lying = false; this.wake = 9; this.eyeY = NaN; const b = this.body; b.y = y ?? this.w.height(x, z); b.eye = this.room(x, z, b.y); b.lean = (BODY.eye - b.eye); b.cap = 9 }
  /** wake here: look at the gap, a little tilted, eye .5 m */
  begin(manual: boolean): [number, number, number, number] { this.fresh = true; return [WAKE.x, WAKE.z, Math.atan2(WAKE.x - GAP.x, WAKE.z - GAP.z), WAKE.pitch] }
  /** W-film: while the running body leads, the walker's eye goes with the picture. It stayed at the height where the run began and came back from there at 1.35 m/s: up a bank for half a second under the earth */ carried(y: number) { this.eyeY = y }
  asleep() { const b = this.body; this.lying = true; this.wake = 0; b.eye = LIE; this.eyeY = NaN }
  /** before the walker moves: how high the eye, how fast */
  pre(dt: number) {
    const b = this.body; this.wake += dt
    if (this.lying && Math.hypot(b.vx, b.vz) > .05) this.lying = false // only his own wish gets him up, not a root that pushes him a little
    const low = this.on || b.y - this.w.height(b.x, b.z) > 1; let want = this.lying ? LIE : low ? BODY.eye : Math.max(LOW, Math.min(this.room(b.x, b.z), this.room(b.head.x, b.head.z)))
    want = Math.min(want, BODY.eye - .70 * POSE.crouch); b.eye += (want - b.eye) * (1 - Math.exp(-dt * (WINTER ? want < b.eye ? 6 : this.wake < 6 ? 1.9 : 4.5 : want < b.eye ? 14 : 4.5)))
    b.kind = this.on ? 'wood' : b.eye < 1 ? 'crawl' : b.y - this.w.height(b.x, b.z) > 1 || roof(b.x, b.z) > 0 && b.y > 2 ? 'top' : ''
    const e = this.lying ? this.room(b.x, b.z) : b.eye; b.cap = this.on ? .9 : e > 1.62 ? 9 : this.haste ? 2.2 : cl(.5 + (e - .6) * .8, .45, 1.35); b.flat = this.on
    b.lean = Math.max(0, BODY.eye - b.eye); b.crawl = soft((1.15 - b.eye) / .3)
  }
  /** after the walker: the eye itself stays clear of everything, sways on hands and knees, and never jumps */
  head(dt: number) {
    const b = this.body, H = b.head, S = b.settings.sway
    if (b.crawl > 0) { this.reach += (b.speed * dt) / .34 * Math.PI; const k = b.crawl * S * cl(b.speed / .3), lat = Math.sin(this.reach) * .022 * k; H.x += Math.cos(b.turn) * lat; H.z -= Math.sin(b.turn) * lat; H.roll += Math.sin(this.reach) * .013 * k; H.y -= Math.cos(this.reach) ** 2 * .01 * k }
    if (this.wake < WAKING) H.roll += .12 * (1 - soft(this.wake / WAKING))
    const f = this.w.height(H.x, H.z), low = !this.on && b.y - f < 1; if (low) { const r = this.room(H.x, H.z); if (r < 1.6) H.y = Math.min(H.y, f + r + .02); H.y = Math.max(H.y, f + LOW) }
    if (this.eyeY === this.eyeY && dt > 0) H.y = this.eyeY + cl(H.y - this.eyeY, -1.35 * dt, 1.35 * dt)
    { const e = this.e; e[0] = H.x; e[1] = H.y; e[2] = H.z; this.clear(e, low ? f + LOW : -1e9); const mx = e[0] - H.x, mz = e[2] - H.z; H.x = e[0]; H.z = e[2]; b.x += mx; b.z += mz
      // over a low root the head lifts no faster than it sinks before a low place
      H.y = dt > 0 && this.eyeY === this.eyeY ? this.eyeY + cl(e[1] - this.eyeY, -1.35 * dt, 1.35 * dt) : e[1]; this.eyeY = H.y }
    if (this.fresh && !this.on && b.y < 2 && (Math.hypot(b.x - 1.2, b.z - 2.2) < 2.2 || Math.hypot(b.x - WAKE.x, b.z - WAKE.z) > 16)) this.fresh = false
  }
  /** is the guide's way from here one of the ways of the beginning? */
  near() { const b = this.body; return this.fresh || this.on || this.room(b.x, b.z) < 1.6 && b.y < 2.5 || b.y > 2.6 && Math.hypot(b.x - UP.x, b.z - UP.z) < 7 }
  /** looks at the fallen tree, or is up there already: the guide goes up */
  wantsTrunk() { const b = this.body; if (this.on || b.y > 2.6 && Math.hypot(b.x - UP.x, b.z - UP.z) < 5) return true; const H = b.head, c = Math.cos(b.pitch), dx = -Math.sin(b.turn) * c, dy = Math.sin(b.pitch), dz = -Math.cos(b.turn) * c; if (b.pitch < .12) return false; for (let d = .5; d < 12; d += .25) { const x = H.x + dx * d, z = H.z + dz * d, q = axis(x, z); if (q.s < S1 + 1 && Math.hypot(q.d, H.y + dy * d - (q.top - q.r)) < q.r + .5) return true } return false }
  /** a way on the ground from here to there (A*, cells of .2 m, both levels) */
  route(from: [number, number], fy: number, to: [number, number]): [number, number][] | null {
    const q = .2, x0 = -4, z0 = -3, nx = 160, nz = 100, w = this.w, cell = (x: number, z: number) => [Math.round((x - x0) / q), Math.round((z - z0) / q)], [si, sj] = cell(...from), [ti, tj] = cell(...to), key = (i: number, j: number, l: number) => (i + j * nx) * 2 + l
    const cost = new Map<number, number>(), back = new Map<number, number>(), Y = new Map<number, number>(), heap: [number, number][] = [], put = (f: number, k: number) => { let i = heap.push([f, k]) - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; i = p } heap[i] = [f, k] }, take = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c } heap[i] = last } return top[1] }
    // (a way of the guide never squeezes under the low end of the trunk)
    const stuck = (x: number, z: number, y: number, R: number) => { const o = axis(x, z); if (o.d < o.r + R + .1 && o.top - 2 * o.r - y < 1.2 && o.top - y > .35) return true; const [a, b] = this.push(x, z, R, y); return Math.hypot(a - x, b - z) > .005 }
    const s = key(si, sj, fy - w.height(...from) > 1 ? 1 : 0); cost.set(s, 0); Y.set(s, fy); put(0, s)
    while (heap.length) { const k = take(), c = k >> 1, i = c % nx, j = (c - i) / nx, x = x0 + i * q, z = z0 + j * q, y = Y.get(k)!
      if (Math.abs(i - ti) < 2 && Math.abs(j - tj) < 2) { const out: [number, number][] = [to]; let a: number | undefined = back.get(k); while (a !== undefined && a !== s) { const c = a >> 1; out.push([x0 + (c % nx) * q, z0 + Math.floor(c / nx) * q]); a = back.get(a) } return out.reverse() }
      for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) { if (!di && !dj) continue; const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const X = x0 + I * q, Z = z0 + J * q, h = this.surface(X, Z, y), d = Math.hypot(di, dj) * q, slope = (h - y) / d; if (slope > .55 || slope < -.8 || (this.surface(x + di * q / d * .3, z + dj * q / d * .3, y) - y) / .3 > .65) continue
        const wl = w.water(X, Z); if (wl !== null && wl - h > .25 || stuck(X, Z, h, .22) || w.solid(X, Z, .26).some(o => o[3] > .6) || h > 2.5 && Math.hypot(X - STUMP[0], Z - STUMP[1]) < STUMP[2] + .24) continue
        const K = key(I, J, h - w.height(X, Z) > 1 ? 1 : 0), g = cost.get(k)! + d * (1 + 2 * Math.abs(slope)) * (stuck(X, Z, h, .42) ? 1.8 : 1); if (g < (cost.get(K) ?? 1e9)) { cost.set(K, g); back.set(K, k); Y.set(K, h); put(g + Math.hypot(X - to[0], Z - to[1]), K) } } }
    return null
  }
}
export { VIEW, UP, WAKING }
// ---------- the guide at the beginning
interface Wp { x: number; z: number; /** seconds to stand and where to look */ stop?: number; turn?: number; pitch?: number }
/** where the ways of the beginning end: behind the nest, where the old way begins */
const NEST: [number, number] = [.3, 2.8]
export class Lead {
  on = false; trunkWay = false; private P: Wp[] = []; private i = 0; private wait = 0; private yaw = 0; private vy = 0; private pitch = 0; private vp = 0; private offYaw = 0; private offPitch = 0; private idle = 9; private still = 0; private done: () => void = () => {}
  constructor(private s: Start) {}
  /** false: no way found from here */
  start(trunk: boolean, done: () => void): boolean {
    const b = this.s.body, P: Wp[] = [], home: [number, number] = this.s.fresh || this.s.on ? NEST : [b.x, b.z]
    const ground = (from: [number, number], y: number, to: [number, number]) => { const r = this.s.route(from, y, to); if (!r) return false; for (const [x, z] of r) P.push({ x, z }); return true }
    if (trunk) {
      const vs = axis(VIEW.x, VIEW.z).s, walkTo = (a: number, c: number) => { const n = Math.ceil(Math.abs(c - a) / .5); for (let k = 1; k <= n; k++) { const [x, z] = along(mix(a, c, k / n)); P.push({ x, z }) } }
      if (this.s.on) walkTo(Math.max(S0, axis(b.x, b.z).s), vs); else { if (!ground([b.x, b.z], b.y, [UP.x, UP.z])) return false; P.push({ x: FOOT[0], z: FOOT[1] }); walkTo(axis(...FOOT).s, vs) }
      Object.assign(P[P.length - 1] ?? {}, { stop: 14, turn: VIEW.turn, pitch: VIEW.pitch }); walkTo(vs, axis(...FOOT).s); P.push({ x: UP.x, z: UP.z }); if (!ground([UP.x, UP.z], UP.ground, home)) return false
    } else if (!ground([b.x, b.z], b.y, NEST)) return false
    this.P = P; this.i = 0; this.wait = 0; this.still = 0; this.on = true; this.trunkWay = trunk; this.done = done; this.yaw = b.turn; this.pitch = b.pitch; this.vy = this.vp = this.offYaw = this.offPitch = 0; this.s.lying = false; return true
  }
  stop() { this.on = false }
  nudge(yaw: number, pitch: number) { if (!yaw && !pitch) return; this.offYaw = cl(this.offYaw + yaw, -2.6, 2.6); this.offPitch = cl(this.offPitch + pitch, -1.2, 1.2); if (Math.abs(yaw) + Math.abs(pitch) > 1e-4) this.idle = 0 }
  /** gives the wished direction and turns the head */
  update(dt: number): [number, number] {
    const b = this.s.body, P = this.P; let p = P[this.i], wx = 0, wz = 0, wantYaw = this.yaw, wantPitch = -.1
    while (p && !p.stop && Math.hypot(p.x - b.x, p.z - b.z) < .2) { p = P[++this.i]; this.still = 0 }
    if (p?.stop && Math.hypot(p.x - b.x, p.z - b.z) < .25) { this.wait += dt; wantYaw = p.turn!; wantPitch = p.pitch!; if (this.wait > p.stop) { this.i++; this.wait = 0 } }
    else if (p) { const dx = p.x - b.x, dz = p.z - b.z, l = Math.hypot(dx, dz) || 1; wx = dx / l * .88; wz = dz / l * .88
      let j = this.i; while (j < P.length - 1 && !P[j].stop && Math.hypot(P[j].x - b.x, P[j].z - b.z) < 1.2) j++; wantYaw = Math.atan2(b.x - P[j].x, b.z - P[j].z); wantPitch = this.s.on ? -.22 : -.08
      this.still = b.speed < .08 ? this.still + dt : 0; if (this.still > 2.5) { this.i++; this.still = 0 } }
    if (this.i >= P.length) { this.on = false; this.done(); return [0, 0] }
    const o = 2.6, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let k = 0; k < n; k++) { this.vy += (o * o * turned(wantYaw - this.yaw) - 2 * o * this.vy) * h; this.vp += (o * o * (wantPitch - this.pitch) - 2 * o * this.vp) * h; this.yaw += this.vy * h; this.pitch += this.vp * h }
    this.idle += dt; if (this.idle > 2.5) { const f = Math.exp(-dt * .9 * cl((this.idle - 2.5) / 1.5)); this.offYaw *= f; this.offPitch *= f }
    b.turn = this.yaw + this.offYaw; b.pitch = cl(this.pitch + this.offPitch, -1.36, 1.25); return [wx, wz]
  }
}
