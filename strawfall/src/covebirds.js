// The other birds of the cove. Each has its own deeds (walk, sit, drink, preen, squabble, doze) and flies on its own along curved
// paths that are checked before take-off against ground, houses, flags and the other flights. Logic is pure; pictures only with a browser.
// bird.p is the point under its feet (body middle = p.y + mid).
import * as THREE from 'three'
import { J } from './joints.js'
import { PI, cl, sm, rng, at, height, slope, HOMES, START, STACKS, BIG, TOWERS, CHUTES, FLUME, SPOTS, ROCKS, POSTS, PERCHES, DRINKS, BUNTING, LINES, SQUARE, SOLIDS, trod } from './coveplan.js'
import { CAST } from './covelines.js'

export const KINDS = ['owl', 'goose', 'jay', 'crow', 'cockatoo']
// s: how much bigger than the model (all are at least as big as Tuft), r: room it takes, v: walking pace, air: cruising speed, tilt: how far it leans forward to fly
export const KIND = { owl: { s: 1.4, r: .23, v: .30, air: 3.0, tilt: .85 }, goose: { s: 1.55, r: .30, v: .46, air: 3.6, tilt: .15 }, jay: { s: 1.3, r: .20, v: .52, air: 4.2, tilt: .45 }, crow: { s: 1.38, r: .23, v: .40, air: 3.8, tilt: .45 }, cockatoo: { s: 1.28, r: .24, v: .38, air: 3.4, tilt: .6 } }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// ---- where feet can go: squares of 30 cm, only what is joined to the square by gentle enough steps (ramps, not walls)
const C = .3, X0 = -19.2, Z0g = -18, NX = 128, NZ = 119, gh = new Float32Array(NX * NZ), ok = new Uint8Array(NX * NZ)
const extra = [...TOWERS.map(t => [t.x, t.z, .95]), [BIG.x - .8, BIG.z, .25], [BIG.x + .8, BIG.z, .25], ...SPOTS.map(q => [q.x, q.z, .2]), ...CHUTES.flatMap(c => [0, .5, 1, 1.5, 2, 2.5].map(l => [c.x + Math.sin(c.a) * l, c.z + Math.cos(c.a) * l, .3]))]
const cx = i => X0 + (i + .5) * C, cz = j => Z0g + (j + .5) * C, cellOf = (x, z) => cl(Math.floor((x - X0) / C), 0, NX - 1) + NX * cl(Math.floor((z - Z0g) / C), 0, NZ - 1)
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = cx(i), z = cz(j), h = height(x, z), k = j * NX + i; gh[k] = h; ok[k] = h > .12 && slope(x, z) < 1.25 && !SOLIDS.some(o => h < o.y1 - .04 && Math.hypot(o.x - x, o.z - z) < o.r + (o.r < .06 ? .05 : .13)) && !extra.some(e => Math.hypot(e[0] - x, e[1] - z) < e[2]) ? 1 : 0 }
const STEPUP = .36, NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
const joins = (v, di, dj) => { const i = v % NX + di, j = (v / NX | 0) + dj, w = j * NX + i; if (i < 0 || j < 0 || i >= NX || j >= NZ || !ok[w] || Math.abs(gh[w] - gh[v]) > STEPUP * (di && dj ? 1.4 : 1)) return -1; if (di && dj && (!ok[v + di] || !ok[v + dj * NX])) return -1; return w }
export const WALK = []
{ const seen = new Uint8Array(NX * NZ), q = [cellOf(1.5, .4)]; seen[q[0]] = 1; while (q.length) { const v = q.pop(); WALK.push(v); for (const [di, dj] of NB) { const w = joins(v, di, dj); if (w >= 0 && !seen[w]) { seen[w] = 1; q.push(w) } } } for (let k = 0; k < NX * NZ; k++) ok[k] = seen[k] }
export const walkable = (x, z) => !!ok[cellOf(x, z)]
const nearestOk = (x, z, R = 3) => { if (walkable(x, z)) return [x, z]; for (let r = .2; r < R; r += .2) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (walkable(px, pz)) return [px, pz] } return null }
const straight = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / .1); let prev = cellOf(ax, az); for (let i = 1; i <= n; i++) { const c = cellOf(ax + (bx - ax) * i / n, az + (bz - az) * i / n); if (c !== prev) { if (!ok[c] || Math.abs(gh[c] - gh[prev]) > STEPUP * 1.4) return false; prev = c } } return true }
const G = new Float32Array(NX * NZ), from = new Int32Array(NX * NZ), mark = new Uint32Array(NX * NZ); let stamp = 0
export function route(ax, az, bx, bz) {
  const s = nearestOk(ax, az), e = nearestOk(bx, bz); if (!s || !e) return null; if (straight(...s, ...e)) return [e]
  const a = cellOf(...s), b = cellOf(...e), heap = [[0, a]], bi = b % NX, bj = b / NX | 0, push = (f, v) => { let i = heap.push([f, v]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= f) break; heap[i] = heap[p]; heap[p] = [f, v]; i = p } }, pop = () => { const t = heap[0], l = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= l[0]) break; heap[i] = heap[c]; i = c } heap[i] = l } return t[1] }
  stamp += 2; mark[a] = stamp; G[a] = 0; let left = 7000
  while (heap.length && left-- > 0) { const v = pop(); if (v === b) break; if (mark[v] === stamp + 1) continue; mark[v] = stamp + 1
    for (const [di, dj] of NB) { const w = joins(v, di, dj); if (w < 0) continue; const g = G[v] + (di && dj ? 1.414 : 1); if (mark[w] < stamp || (mark[w] === stamp && g < G[w])) { mark[w] = stamp; G[w] = g; from[w] = v; push(g + Math.hypot(w % NX - bi, (w / NX | 0) - bj), w) } } }
  if (mark[b] < stamp) return null
  const P = [e]; for (let v = from[b]; v !== a; v = from[v]) P.push([cx(v % NX), cz(v / NX | 0)]); P.reverse()
  const out = []; let [x, z] = s; for (let i = 0; i < P.length;) { let j = i; while (j + 1 < P.length && straight(x, z, ...P[j + 1])) j++; out.push(P[j]); [x, z] = P[j]; i = j + 1 } return out
}

// ---- how low one may fly anywhere: ground and sea (widened by a wing), houses, towers, the great sling, flags, the flume
const F = .25, FX = -26, FZ = -32, FW = 208, FH = 224, floor = new Float32Array(FW * FH)
{ const raw = new Float32Array(FW * FH); for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) raw[j * FW + i] = Math.max(0, height(FX + i * F, FZ + j * F))
  for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) { let m = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) m = Math.max(m, raw[cl(j + b, 0, FH - 1) * FW + cl(i + a, 0, FW - 1)]); floor[j * FW + i] = m }
  const disc = (x, z, r, y) => { for (let j = Math.floor((z - r - FZ) / F); j <= (z + r - FZ) / F + 1; j++) for (let i = Math.floor((x - r - FX) / F); i <= (x + r - FX) / F + 1; i++) if (i >= 0 && j >= 0 && i < FW && j < FH && Math.hypot(FX + i * F - x, FZ + j * F - z) < r) floor[j * FW + i] = Math.max(floor[j * FW + i], y) }
  const line = (a, b, sag) => { for (let k = 0; k <= 30; k++) { const t = k / 30; disc(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t, .4, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t) + .1) } }
  for (const h of HOMES) disc(h.x, h.z, h.r + .55, h.y + h.top)
  for (const t of TOWERS) disc(t.x, t.z, 1.2, t.y + t.size * 1.2 + .4)
  disc(BIG.x, BIG.z, 1.3, height(BIG.x, BIG.z) + 3.55)
  for (const [a, b] of [...BUNTING, ...LINES]) line(a, b, .12)
  for (let k = 1; k < FLUME.length; k++) line(FLUME[k - 1], FLUME[k], 0)
  for (const [x, z, s] of ROCKS) disc(x, z, s + .35, height(x, z) + s * .85) }
export const floorAt = (x, z) => floor[cl(Math.round((x - FX) / F), 0, FW - 1) + FW * cl(Math.round((z - FZ) / F), 0, FH - 1)]
export const inHouse = (x, y, z, pad = 0) => HOMES.find(h => Math.hypot(x - h.x, z - h.z) < h.r + pad && y < h.y + h.top + pad * .5)

// ---- a flight: a smooth line through points, lifted over whatever is in the way, then given a speed along the way
const cr = (p0, p1, p2, p3, t) => { const d = (a, b) => Math.max(.01, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]))), t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t, mix = (a, b, ta, tb) => a.map((v, i) => v + (b[i] - v) * (u - ta) / (tb - ta)), a1 = mix(p0, p1, 0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3); return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2) }
export function flight(pts, { vmax = 3.5, v0 = .9, own = null, free = false } = {}) {
  const q = [pts[0].map((v, i) => 2 * v - pts[1][i]), ...pts, pts.at(-1).map((v, i) => 2 * v - pts.at(-2)[i])], P = [pts[0].slice()]
  for (let k = 1; k + 2 < q.length; k++) { const n = Math.max(3, Math.ceil(Math.hypot(q[k + 1][0] - q[k][0], q[k + 1][1] - q[k][1], q[k + 1][2] - q[k][2]) / .15)); for (let i = 1; i <= n; i++) P.push(cr(q[k - 1], q[k], q[k + 1], q[k + 2], i / n)) }
  const n = P.length, S = new Float32Array(n), flat = () => { for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.max(1e-4, Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])) }; flat()
  const L = S[n - 1], S0 = P[0].slice(), E = P[n - 1].slice(), need = P.map((p, i) => { if (i === 0 || i === n - 1) return p[1]; const e = Math.min(S[i], L - S[i]), k = sm(.3, 1.7, e), low = Math.max(0, height(p[0], p[2])) + .02; return low + Math.max(0, floorAt(p[0], p[2]) + .22 - low) * k })
  for (let i = 1; i < n - 1; i++) P[i][1] = Math.max(P[i][1], need[i])
  // never steeper than a bird can climb or drop: what has to be high is reached early
  const slopes = () => { for (let i = n - 2; i > 0; i--) P[i][1] = Math.max(P[i][1], P[i + 1][1] - 1.25 * (S[i + 1] - S[i])); for (let i = 1; i < n - 1; i++) P[i][1] = Math.max(P[i][1], P[i - 1][1] - 1.1 * (S[i] - S[i - 1])) }
  slopes(); for (let k = 0; k < 24; k++) for (let i = 1; i < n - 1; i++) P[i][1] = Math.max(need[i], (P[i - 1][1] + 2 * P[i][1] + P[i + 1][1]) / 4); slopes()
  if (!free && (P[1][1] - S0[1] > .45 || P[n - 2][1] - E[1] > .45)) return null
  const len = new Float32Array(n); for (let i = 1; i < n; i++) len[i] = len[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2])
  const total = len[n - 1], head = new Float32Array(n); for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)]; head[i] = Math.atan2(b[0] - a[0], b[2] - a[2]) }
  const V = new Float32Array(n), curve = new Float32Array(n)
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 3), b = Math.min(n - 1, i + 3); curve[i] = wrap(head[b] - head[a]) / Math.max(.05, len[b] - len[a]); if (!free && Math.abs(curve[i]) > 3.2 && len[i] > .8 && total - len[i] > .8) return null
    V[i] = Math.min(vmax, Math.sqrt(v0 * v0 + 5 * len[i]), Math.sqrt(.55 + 4 * (total - len[i])), 2.6 / Math.max(.01, Math.abs(curve[i]))) }
  for (let i = 1; i < n; i++) V[i] = Math.max(.45, Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 6 * (len[i] - len[i - 1])))); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 6 * (len[i + 1] - len[i])))
  const T = new Float32Array(n); for (let i = 1; i < n; i++) T[i] = T[i - 1] + (len[i] - len[i - 1]) * 2 / (V[i] + V[i - 1])
  // nothing may be flown through (only near its ends may a path come close to the roof it starts or lands on)
  if (!free) for (let i = 2; i < n - 2; i += 2) { const [x, y, z] = P[i], e = Math.min(len[i], total - len[i]); if (e > .35 && y < height(x, z) + .04) return null; const h = inHouse(x, y + .1, z, e > 1.1 ? .35 : -.08); if (h && !(e <= 1.1 && own?.includes(h.id))) return null }
  const f = { P, T, V, len, total, dur: T[n - 1], curve, end: E }
  f.at = (t, o = {}) => { let a = 0, b = n - 1; if (t >= f.dur) a = b - 1; else if (t > 0) while (b - a > 1) { const m = a + b >> 1; if (T[m] <= t) a = m; else b = m } else b = 1; if (b <= a) b = a + 1
    const k = cl((t - T[a]) / (T[b] - T[a] || 1), 0, 1); o.x = P[a][0] + (P[b][0] - P[a][0]) * k; o.y = P[a][1] + (P[b][1] - P[a][1]) * k; o.z = P[a][2] + (P[b][2] - P[a][2]) * k; o.i = a; o.s = len[a] + (len[b] - len[a]) * k; o.v = V[a] + (V[b] - V[a]) * k; o.yaw = head[a] + wrap(head[b] - head[a]) * k; o.turn = curve[a] * o.v; o.climb = Math.atan2(P[b][1] - P[a][1], Math.hypot(P[b][0] - P[a][0], P[b][2] - P[a][2]) || 1e-4); return o }
  return f
}

export async function covebirds({ seed = 5, per = 3, draw = typeof document !== 'undefined' } = {}) {
  const R = rng(seed * 977 + 13), pick = a => a[R() * a.length | 0], between = (a, b) => a + (b - a) * R()
  const birds = [], you = { x: START.x, y: height(START.x, START.z), z: START.z, vx: 0, vy: 0, vz: 0, mode: 'walk', known: false }, eye = [0, 0, 0]
  for (let n = 0; n < per; n++) for (const kind of KINDS) { const K = KIND[kind], j = J[kind], s = K.s * (n === 0 ? 1.04 : .94 + .07 * R()); birds.push({ id: birds.length, kind, n, name: n ? '' : CAST[kind].name, s, r: K.r * s / K.s, mid: (j.mid[0] - j.foot) * s, tall: (j.tall - j.foot) * s, p: { x: 0, y: 0, z: 0 }, yaw: R() * 6.28, pitch: 0, roll: 0, state: 'stand', how: 'sit', flap: 0, spd: 0, look: null, stare: false, shut: 0, up: 0, squash: 0, ev: [], perch: null, drink: null, fl: null, ft: 0, off: 0, gen: null, rest: R() * 20, calm: 0, hold: null, stage: null, quiet: between(3, 20), temper: kind === 'goose' || kind === 'jay' ? .75 : .35, curious: kind === 'jay' || kind === 'crow' ? .8 : .45 }) }
  // every house has somebody who calls it theirs
  const owner = HOMES.map((h, i) => birds[(i * 7 + 2) % birds.length])
  const flying = b => !!b.fl, voice = (b, len = .5) => { b.ev.push(['say', len], ['voice']) }
  let keep = null
  const kept = (x, y, z) => keep && Math.hypot(x - keep.p.x, z - keep.p.z) < keep.r && Math.abs(y - keep.p.y) < 2.5
  const busy = (x, z, r, me, y) => kept(x, y, z) || birds.some(o => o !== me && !o.stage && (() => { const q = o.fl ? o.fl.end : null, near = (px, py, pz, pad) => Math.hypot(px - x, pz - z) < r + o.r + pad && Math.abs(py - y) < .7; return q ? near(q[0], q[1], q[2], .12) : near(o.p.x, o.p.y, o.p.z, .04) || (o.to && near(o.to[0], height(...o.to), o.to[1], .1)) })())
  // a free bit of ground round a place
  const spot = (x, z, rad, me, tries = 40) => { for (let i = 0; i < tries; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * rad + i * .03, p = nearestOk(x + Math.cos(a) * q, z + Math.sin(a) * q, 1.5); if (p && !busy(p[0], p[1], me.r, me, height(...p)) && !(you.known && Math.hypot(you.x - p[0], you.z - p[1]) < 1.1) && !inHouse(p[0], height(...p) + .1, p[1], me.r * .9)) return p } return null }
  const haunt = b => b.n === 0 ? { goose: [1.6, 1.4], crow: [-1.8, -.4], jay: [2.6, -4], owl: [-3.6, 3.4], cockatoo: [-4.6, -1.6] }[b.kind] : R() < .45 ? [between(-4, 4), between(-5, 4)] : at(between(.1, 2.6), pick([8.8, 9, 12.4, 16]))
  const likes = { owl: ['roof', 'roof', 'high', 'post', 'rock'], goose: ['rock', 'crate', 'barrel', 'roof', 'nest'], jay: ['roof', 'post', 'high', 'crate', 'barrel', 'rock', 'nest'], crow: ['post', 'high', 'roof', 'barrel', 'nest', 'rock'], cockatoo: ['roof', 'post', 'high', 'barrel'] }
  const freePerch = b => { const k = likes[b.kind]; for (let i = 0; i < 30; i++) { const p = PERCHES[R() * PERCHES.length | 0]; if (p.kind && k.includes(p.kind) && !p.used && p !== b.perch && (b.n || R() < .7 || Math.hypot(p.x, p.z) < 11) && !busy(p.x, p.z, b.r, b, p.y)) return p } return null }
  const taken = new Map(), claim = (p, b) => { p.used = true; taken.set(b, p) }, unclaim = b => { const p = taken.get(b); if (p) p.used = false; taken.delete(b) }
  for (const p of PERCHES) p.used = false

  // ---- flying: where to, which way round
  const air = (x, z, up) => [x, floorAt(x, z) + up, z]
  const WAYS = {
    bay(b) { const dir = R() < .5 ? 1 : -1, a0 = R() * 6.28, rx = between(5, 10), rz = between(4, 7), y = between(3.2, 8), cz = between(-11, -8); return [0, 1, 2, 3, 4].slice(0, 3 + R() * 3 | 0).map(k => { const a = a0 + dir * k * 1.35; return [Math.sin(a) * rx, y + Math.sin(a * 1.7) * 1.2, cz + Math.cos(a) * rz] }) },
    sling(b) { const dir = R() < .5 ? 1 : -1, a0 = Math.atan2(b.p.x - BIG.x, b.p.z - BIG.z), r = between(2.3, 4), y = height(BIG.x, BIG.z) + between(2.4, 4.6); return [1, 2, 3, 4, 5, 6].slice(0, 3 + R() * 4 | 0).map(k => { const a = a0 + dir * k * 1.2; return [BIG.x + Math.sin(a) * r, y + Math.sin(a * 2) * .4, BIG.z + Math.cos(a) * r] }) },
    terraces(b) { const t0 = cl(Math.hypot(b.p.x, b.p.z) > 6 ? 1 + Math.atan2(b.p.z + 1.5, -b.p.x) / PI : R() * 3, .1, 2.8), dir = t0 > 1.5 ? -1 : 1, d = between(7.5, 14), up = between(.4, 1.4); return [1, 2, 3, 4].map(k => air(...at(cl(t0 + dir * k * .42, .02, 2.95), d + Math.sin(k * 1.9) * 1.2), up)) },
    stacks() { const q = pick(STACKS), a = R() * 6.28, dir = R() < .5 ? 1 : -1; return [0, 1, 2].map(k => [q.x + Math.sin(a + dir * k * 1.5) * (q.r + 1.4), q.top + 1.2 + k * .3, q.z + Math.cos(a + dir * k * 1.5) * (q.r + 1.4)]) },
    hop() { return [] } }
  // how: names of ways, to: a perch or [x, z] on the ground
  function plan(b, to, ways, o = {}) {
    const S = [b.p.x, b.p.y + (b.fl ? b.off : b.up), b.p.z], perch = to && !Array.isArray(to) ? to : null, T = perch ? [perch.x, perch.y, perch.z] : [to[0], height(...to), to[1]]
    let via = o.via || ways.flatMap(w => WAYS[w](b)); const d = Math.hypot(T[0] - S[0], T[2] - S[2]); if (!via.length && d < 3.2) via = [[(S[0] + T[0]) / 2, Math.max(S[1], T[1]) + .35 + d * .1, (S[2] + T[2]) / 2]]
    const pts = [S], toward = (a, c) => { const x = c[0] - a[0], z = c[2] - a[2], l = Math.hypot(x, z) || 1; return [x / l, z / l, l] }
    const first = via[0] || T, f0 = toward(S, first), h = b.fl ? [Math.sin(b.yaw), Math.cos(b.yaw)] : f0, skew = o.skew || 0, c = Math.cos(skew), s = Math.sin(skew), out = [h[0] * c + h[1] * s, h[1] * c - h[0] * s], run = Math.min(1.2, f0[2] * .45)
    if (f0[2] > 1.4 || b.fl) pts.push([S[0] + out[0] * run, S[1] + run * (b.fl ? .2 : .55), S[2] + out[1] * run])
    pts.push(...via)
    const last = pts.at(-1); let back = toward(T, last); if (perch && ways.length && !o.via) { const fx = Math.sin(perch.a), fz = Math.cos(perch.a); if (R() < .7) back = [fx, fz, back[2]] }
    const run2 = Math.min(1.5, toward(T, last)[2] * .45); if (run2 > .5) pts.push([T[0] + back[0] * run2, T[1] + run2 * .55, T[2] + back[1] * run2])
    pts.push(T)
    const fl = flight(pts, { vmax: KIND[b.kind].air * between(.85, 1.1), v0: b.fl ? b.spd : .9, own: [perch?.home, b.perch?.home], free: o.free }); if (!fl) return null
    if (!o.free && clash(b, fl)) return null
    if (keep && crosses(fl)) return null
    return fl }
  const crosses = (fl, t0 = 0) => { for (let t = t0; t < fl.dur; t += .15) { fl.at(t, tmp); if (kept(tmp.x, tmp.y, tmp.z)) return true } return false }
  // two flights may not want the same air at the same moment, and nobody flies through somebody sitting
  const tmp = {}, tmp2 = {}
  const clash = (b, fl) => { for (let t = .25; t < fl.dur; t += .12) { fl.at(t, tmp); for (const o of birds) { if (o === b || o.stage) continue; let x, y, z; if (o.fl) { o.fl.at(o.ft + t, tmp2); ({ x, y, z } = tmp2) } else ({ x, y, z } = o.p); const r = (b.r + o.r) * (o.fl ? 1.25 : .95); if (Math.abs(tmp.x - x) < r && Math.abs(tmp.z - z) < r && Math.hypot(tmp.x - x, tmp.y + b.mid - y - o.mid, tmp.z - z) < r) return true } } return false }
  const take = (b, fl, to, tag = 'fly') => { if (b.drink) b.drink.used = false, b.drink = null; unclaim(b); const perch = to && !Array.isArray(to) ? to : null; if (perch) claim(perch, b); b.perch = null; b.to = null; b.fl = fl; b.ft = 0; b.off = 0; b.land = perch; b.state = tag; b.gen = null; b.up = 0; b.shut = 0; b.ev.push(['beat']) }
  // one try; true if it took off
  function launch(b, o = {}) { if (b.stage || b.hold) return false; const ground = !o.perchOnly && R() < (b.kind === 'goose' || b.n === 0 ? .6 : .25); const to = ground ? spot(...haunt(b), 2.5, b, 12) : freePerch(b); if (!to) return false
    const W = o.ways || (() => { const w = [pick(['bay', 'bay', 'sling', 'sling', 'terraces', 'terraces', 'stacks'])]; if (R() < .4) w.push(pick(['bay', 'sling', 'terraces'])); return w })()
    const fl = plan(b, to, W, o); if (!fl) return false; take(b, fl, to, o.tag); return true }
  // land nearby when a fancy route cannot be found
  const getDown = b => { for (let i = 0; i < 6; i++) { const to = i % 2 ? freePerch(b) : spot(b.p.x, b.p.z, 6, b, 10); if (!to) continue; const fl = plan(b, to, [], { skew: (i - 3) * .5 }); if (fl) { take(b, fl, to); return true } } return false }

  // ---- deeds on the ground and on a perch. Each is a generator: one yield is one step and hands back dt
  function* wait(b, t, each) { while (t > 0) { const dt = yield; t -= dt; if (each?.(dt) === false) return } }
  function* face(b, x, z, t = 1.6) { while (t > 0) { const dt = yield, d = wrap(Math.atan2(x - b.p.x, z - b.p.z) - b.yaw); if (Math.abs(d) < .08) return; b.yaw += cl(d, -3.6 * dt, 3.6 * dt); b.shuffle = .06; t -= dt } }
  function* goto(b, x, z, go = {}) {
    let path = route(b.p.x, b.p.z, x, z); if (!path) return false; b.to = path.at(-1); let best = 1e9, since = 0, age = 0
    while (path.length) { const dt = yield; if (go.until?.()) break; const [wx, wz] = path[0], dx = wx - b.p.x, dz = wz - b.p.z, d = Math.hypot(dx, dz)
      if (d < (path.length > 1 ? .18 : .1)) { path.shift(); best = 1e9; continue }
      let a = Math.atan2(dx, dz)
      for (const o of birds) { if (o === b || o.fl || o.stage || Math.abs(o.p.y - b.p.y) > .5) continue; const ox = o.p.x - b.p.x, oz = o.p.z - b.p.z, q = Math.hypot(ox, oz), m = b.r + o.r + .3; if (q < m) { const side = wrap(Math.atan2(ox, oz) - a); if (Math.abs(side) < 1.2) a += (side > 0 ? -1 : 1) * (1.25 - Math.abs(side)) * cl((m - q) * 3.5, 0, 1) } }
      const off = wrap(a - b.yaw); b.yaw += cl(off, -4 * dt, 4 * dt); const v = KIND[b.kind].v * b.s * (go.fast || 1) * Math.max(0, Math.cos(off)); b.mx = Math.sin(b.yaw) * v * dt; b.mz = Math.cos(b.yaw) * v * dt; if (Math.abs(off) > .5) b.shuffle = .07
      if (d < best - .1) { best = d; since = 0 } else since += dt; age += dt; if (since > 2.5 || age > 30 || kept(b.p.x + Math.sin(a) * .5, b.p.y, b.p.z + Math.cos(a) * .5)) break }
    b.to = null; return !path.length }
  const others = (b, m, f = () => true) => birds.filter(o => o !== b && !o.fl && !o.stage && !o.hold && dist(o.p, b.p) < m && Math.abs(o.p.y - b.p.y) < 1.2 && f(o))
  const bodyAt = o => [o.p.x, o.p.y + o.tall * .8, o.p.z]
  const side = (b, a, d = .5, h = .05) => [b.p.x + Math.sin(b.yaw + a) * d, b.p.y + h, b.p.z + Math.cos(b.yaw + a) * d]
  const DEEDS = {
    *stand(b) { let next = 0, look = null; yield* wait(b, between(2, 6), dt => { if ((next -= dt) < 0) { next = between(1, 3); const o = pick(others(b, 6)); look = o && R() < .6 ? bodyAt(o) : null; if (R() < .15) b.yaw += between(-.4, .4), b.shuffle = .1 } b.look = look }) },
    // head round into the feathers, a nibble, a shake
    *preen(b) { const s = R() < .5 ? 1 : -1; for (let k = 0; k < 3 + R() * 3; k++) { const at = side(b, s * between(1.0, 1.5), .3, between(0, .15)); b.ev.push(['peck']); yield* wait(b, between(.4, .7), () => { b.look = at; b.stare = true }) } b.ev.push(['ruffle']); if (R() < .5) b.ev.push(['beat']); yield* wait(b, between(.6, 1.6)) },
    *doze(b) { yield* wait(b, between(5, 14), () => { b.shut = 1 }); b.ev.push(['ruffle']); yield* wait(b, 1) },
    *call(b) { voice(b, .6); b.ev.push(['beat']); yield* wait(b, 1.2, () => { b.how = 'cheer' }) },
    *wander(b) { for (let k = 0; k < 1 + R() * 2; k++) { const c = R() < .45 ? [b.p.x + between(-4, 4), b.p.z + between(-4, 4)] : haunt(b), p = spot(c[0], c[1], 1.5, b, 15); if (!p || Math.hypot(p[0] - b.p.x, p[1] - b.p.z) > 12) continue; yield* goto(b, ...p); yield* wait(b, between(.3, 2)) } },
    *peck(b) { for (let k = 0; k < 2 + R() * 2; k++) { const p = spot(b.p.x, b.p.z, .9, b, 10); if (p && trod(...p) < .5) yield* goto(b, ...p); for (let j = 0; j < 2 + R() * 3; j++) { b.ev.push(['peck']); yield* wait(b, between(.5, .9)) } } },
    *drink(b) { const free = DRINKS.filter(d => !d.used && walkable(d.x, d.z + .1)), d = free.length && pick(free); if (!d) return; const p = nearestOk(d.x, d.z + .15); if (!p || Math.hypot(p[0] - b.p.x, p[1] - b.p.z) > 9) return; d.used = true; b.drink = d; if (yield* goto(b, ...p)) { yield* face(b, b.p.x, b.p.z - 1); for (let j = 0; j < 3 + R() * 3; j++) { b.ev.push(['peck']); yield* wait(b, between(.7, 1.3)) } b.ev.push(['ruffle']) } d.used = false; b.drink = null },
    *hop(b) { for (let k = 0; k < 2 + R() * 3; k++) { let t = 0; const T = between(.4, .55), h = between(.07, .18), p = spot(b.p.x, b.p.z, .5, b, 8); if (!p || !straight(b.p.x, b.p.z, ...p)) return; const x = b.p.x, z = b.p.z; if (Math.hypot(p[0] - x, p[1] - z) > .9) continue; b.yaw = Math.atan2(p[0] - x, p[1] - z); b.ev.push(['beat']); while (t < 1) { const dt = yield; t = Math.min(1, t + dt / T); b.mx = x + (p[0] - x) * t - b.p.x; b.mz = z + (p[1] - z) * t - b.p.z; b.up = Math.sin(PI * t) * h; b.how = 'fly'; b.flap = .8 } b.up = 0; yield* wait(b, between(.2, .7)) } },
    *squabble(b) { const o = pick(others(b, 4, o => !o.perch && ['stand', 'wander', 'peck', 'preen'].includes(o.state))); if (!o) return; const gap = b.r + o.r + .2; o.state = 'squabble'; o.gen = DEEDS.stand2(o, b)
      yield* goto(b, o.p.x, o.p.z, { fast: 1.4, until: () => dist(o.p, b.p) < gap + .1 }); if (o.state !== 'squabble' || dist(o.p, b.p) > gap + .6) return
      yield* face(b, o.p.x, o.p.z); for (let k = 0; k < 4 + R() * 3 && o.state === 'squabble'; k++) { const me = k % 2 ? o : b; voice(me, .6); me.ev.push(['beat']); if (R() < .4) me.ev.push(['ruffle']); yield* wait(b, between(.6, 1.1), () => { b.look = bodyAt(o); b.stare = true }) }
      if (o.state === 'squabble') { o.state = 'wander'; o.gen = DEEDS.retreat(o, b) } yield* wait(b, 1, () => { b.how = 'cheer' }) },
    *stand2(b, o) { yield* wait(b, 12, () => { if (o.state !== 'squabble') return false; const d = wrap(Math.atan2(o.p.x - b.p.x, o.p.z - b.p.z) - b.yaw); b.yaw += cl(d, -.07, .07); b.look = bodyAt(o); b.stare = true }) },
    *retreat(b, o) { const a = Math.atan2(b.p.x - o.p.x, b.p.z - o.p.z), p = spot(b.p.x + Math.sin(a) * 1.6, b.p.z + Math.cos(a) * 1.6, .7, b, 12); if (p) yield* goto(b, ...p, { fast: 1.5 }); b.ev.push(['ruffle']) },
    *aside(b, fast) { const sp = Math.hypot(you.vx, you.vz), a = sp > .3 ? Math.atan2(you.vz, -you.vx) : Math.atan2(b.p.x - you.x, b.p.z - you.z); let best = null; for (const k of [a, a + PI, a + .8, a - .8]) { const p = [b.p.x + Math.sin(k), b.p.z + Math.cos(k)], w = Math.hypot(p[0] - you.x, p[1] - you.z) + (straight(b.p.x, b.p.z, ...p) && !busy(p[0], p[1], b.r, b, height(...p)) ? 2 : 0); if (!best || w > best[0]) best = [w, p] }
      b.ev.push(['beat']); if (fast) voice(b, .5); yield* goto(b, ...best[1], { fast: fast ? 2.6 : 1.5 }); yield* face(b, you.x, you.z); yield* wait(b, between(.6, 1.5), () => { b.look = eye; b.stare = true }) },
    *jump(b, from) { let t = 0; const a = Math.atan2(b.p.x - from[0], b.p.z - from[1]); b.yaw = a + PI; b.ev.push(['beat'], ['ruffle']); while (t < 1) { const dt = yield; t = Math.min(1, t + dt / .5); b.mx = Math.sin(a) * dt * 1.1; b.mz = Math.cos(a) * dt * 1.1; b.up = Math.sin(PI * t) * .3; b.how = 'fly'; b.flap = 1 } b.up = 0; yield* wait(b, .8, () => { b.look = eye; b.stare = true }) },
    // out of the house, furious
    *pop(b, x, z) { let t = 0; b.ev.push(['ruffle']); while (t < 1) { const dt = yield; t = Math.min(1, t + dt / .4); b.squash = (1 - t) * .6; b.up = Math.sin(PI * t) * .25; b.how = 'fly'; b.flap = 1 } b.up = 0; b.squash = 0; yield* face(b, x, z, .8); voice(b, 1.4); for (let k = 0; k < 3; k++) { b.ev.push(['beat']); yield* wait(b, .5, () => { b.how = 'cheer'; b.look = [x, b.p.y + .8, z] }) } yield* wait(b, 2.5, () => { b.look = eye; b.stare = true }) },
    // face you, at a comfortable distance: a few small steps back (or nearer), so that you do not have to move
    *talk(b) { let to = null
      if (you.known) { const d = dist(b.p, you), want = d < .8 ? .86 : d > .95 ? .9 : 0; if (want) for (const k of [0, .25, -.25, .5, -.5, .8, -.8]) { const a = Math.atan2(b.p.x - you.x, b.p.z - you.z) + k, x = you.x + Math.sin(a) * want, z = you.z + Math.cos(a) * want; if (walkable(x, z) && Math.abs(height(x, z) - b.p.y) < .45 && !busy(x, z, b.r * .7, b, height(x, z))) { to = [x, z]; break } } }
      if (to && b.perch) { unclaim(b); b.perch = null; b.ev.push(['beat']) }
      while (b.hold) { const dt = yield; b.look = eye; b.stare = true
        if (to) { const dx = to[0] - b.p.x, dz = to[1] - b.p.z, d = Math.hypot(dx, dz), v = Math.min(d, .7 * dt); if (d < .03) to = null; else b.mx = dx / d * v, b.mz = dz / d * v }
        const turnTo = wrap(Math.atan2(you.x - b.p.x, you.z - b.p.z) - b.yaw); if (Math.abs(turnTo) > .06) b.yaw += cl(turnTo, -3 * dt, 3 * dt), b.shuffle = .05 } },
    *sit(b) { let next = 0, look = null; yield* wait(b, between(3, b.kind === 'owl' || b.n === 0 ? 30 : 14), dt => { if ((next -= dt) < 0) { next = between(1, 3.5); const o = pick(birds.filter(o => o !== b && dist(o.p, b.p) < 9)); look = o && R() < .6 ? bodyAt(o) : null } b.look = look }) } }
  const start = (b, name, ...a) => { if (b.drink) b.drink.used = false, b.drink = null; b.state = name === 'stand2' ? 'squabble' : name; b.to = null; b.up = 0; b.squash = 0; b.gen = DEEDS[name](b, ...a) }
  const choose = b => { if (b.hold) return start(b, 'talk')
    if (b.perch) { const r = R(); return start(b, r < .45 ? 'sit' : r < .7 ? 'preen' : r < .82 ? 'doze' : r < .9 ? 'call' : 'sit') }
    const W = { stand: .5, wander: 1.4, peck: b.kind === 'owl' ? .15 : .8, drink: .5, preen: .6, doze: b.kind === 'owl' ? .6 : .2, hop: b.kind === 'jay' ? .8 : .2, squabble: b.temper * .6, call: .15 }; let sum = 0; for (const k in W) sum += W[k]; let t = R() * sum; for (const k in W) if ((t -= W[k]) <= 0) return start(b, k); start(b, 'stand') }

  // ---- the beginning: everybody somewhere, some already in the air
  for (const b of birds) { const p = b.kind === 'owl' || R() < .3 ? freePerch(b) : null; if (p) { claim(p, b); b.perch = p; b.p = { x: p.x, y: p.y, z: p.z }; b.yaw = p.a } else { const q = spot(...haunt(b), 2, b, 80) || [cx(WALK[b.id * 97 % WALK.length] % NX), cz(WALK[b.id * 97 % WALK.length] / NX | 0)]; b.p = { x: q[0], y: height(...q), z: q[1] } } choose(b) }
  let aloft = 5, change = 0, cheering = 0, popped = null
  for (let i = 0; i < 200 && birds.filter(flying).length < 5; i++) { const b = pick(birds.filter(b => !b.fl && b.n)); if (launch(b)) b.ft = R() * b.fl.dur * .6 }
  for (const b of birds) if (b.fl) { b.fl.at(b.ft, tmp); b.p = { x: tmp.x, y: tmp.y, z: tmp.z }; b.yaw = tmp.yaw }

  function cheerFlight(b) { const k = b.id, rad = 2.6 + (k % 5) * .85, y = 4.5 + k * .34, dir = k % 2 ? 1 : -1, a0 = Math.atan2(b.p.x - SQUARE.x, b.p.z - SQUARE.z), v = KIND[b.kind].air, sweep = Math.min(2 * PI * 3, v * Math.max(2, cheering - 1) / rad), n = Math.max(3, Math.ceil(sweep / 1.1))
    const via = Array.from({ length: n }, (_, i) => { const a = a0 + dir * (.5 + sweep * i / n); return [SQUARE.x + Math.sin(a) * rad, y, SQUARE.z + Math.cos(a) * rad] })
    for (let i = 0; i < 5; i++) { const to = i < 3 ? freePerch(b) : spot(...haunt(b), 3, b, 10); if (!to) continue; const fl = plan(b, to, [], { via, free: i > 2 }); if (fl) { take(b, fl, to, 'cheer'); voice(b, .8); return true } } return false }

  function step(dt, u) {
    if (!(dt > 0)) return
    if (u) { const p = u.p || u; if (p.x !== undefined) { you.x = p.x; you.y = p.y ?? height(p.x, p.z); you.z = p.z; you.vx = u.v?.x || 0; you.vy = u.v?.y || 0; you.vz = u.v?.z || 0; you.mode = u.mode || 'walk'; you.known = true } }
    eye[0] = you.x; eye[1] = you.y + .37; eye[2] = you.z
    const soaring = you.known && ['air', 'tumble', 'flume', 'slide'].includes(you.mode), yv = Math.hypot(you.vx, you.vz)
    cheering = Math.max(0, cheering - dt); if ((change -= dt) < 0) { change = between(6, 14); aloft = 4 + (R() * 3 | 0) }
    let up = 0, planned = false; for (const b of birds) if (b.fl) up++
    // somebody takes off when the sky gets empty: the one who has sat longest
    if (up < aloft && !cheering) { let best = null, w = 0; for (const b of birds) { if (b.fl || b.hold || b.stage || b.state === 'pop') continue; const near = you.known && Math.hypot(b.p.x - you.x, b.p.z - you.z) < 6; if (b.n === 0 && (near || up > 2)) continue; const v = (b.rest + 2) * (b.n ? 1 : .2) * (near ? .3 : 1) * (.5 + R()); if (v > w) w = v, best = b } if (best) { planned = true; if (!launch(best)) best.rest *= .7 } }
    for (const b of birds) {
      b.ev.length = 0; if (b.stage) continue
      b.how = 'sit'; b.flap = 0; b.shut = 0; b.look = null; b.stare = false; b.mx = b.mz = 0; b.shuffle = 0; b.calm -= dt; b.quiet -= dt
      // planning a path costs a few milliseconds: one bird per step is enough
      if (b.wantCheer && cheering > 3 && !b.hold && !planned) { planned = true; if (cheerFlight(b)) b.wantCheer = false }
      if (b.wantFlee && !planned && !b.hold && !b.fl) { planned = true; b.wantFlee = false; flee(b) }
      if (b.fl) { fly(b, dt, soaring); continue }
      b.rest += dt; b.roll *= Math.max(0, 1 - dt * 6); b.pitch *= Math.max(0, 1 - dt * 6)
      const dx = b.p.x - you.x, dz = b.p.z - you.z, d = Math.hypot(dx, dz), level = Math.abs(b.p.y - you.y) < .7
      if (you.known && !b.hold && b.calm < 0 && b.state !== 'pop') {
        if (soaring && Math.hypot(d, b.p.y - you.y) < 1.8) { b.calm = 3; voice(b, .5); if (b.perch || R() < .5) b.wantFlee = true; if (!b.perch) start(b, 'jump', [you.x, you.z]) }
        else if (!b.perch && level && (d < b.r + .36 || (yv > 1.4 && d < 1.3 && (dx * you.vx + dz * you.vz) > .6 * d * yv))) { b.calm = 2; start(b, 'aside', yv > 1.4) } }
      if (b.fl) continue
      if (!b.gen || b.gen.next(dt).done) choose(b)
      if (b.fl) continue
      if (!b.look && b.state !== 'doze' && you.known && d < 4 && Math.abs(b.p.y - you.y) < 2.5) b.look = eye, b.stare = d < 2.2 && b.state !== 'peck' && b.state !== 'drink'
      if (b.quiet < 0) { b.quiet = between(10, 35); if (b.state !== 'doze' && b.state !== 'talk') voice(b, .35) }
      b.ox = b.p.x; b.oz = b.p.z; if (!b.perch) move(b, b.mx, b.mz)
    }
    // nobody stands in anybody, nor in you
    for (let k = 0; k < 3; k++) for (let i = 0; i < birds.length; i++) { const a = birds[i]; if (a.fl || a.stage || a.perch) continue
      for (const b of birds) { if (b === a || b.fl || b.stage || Math.abs(a.p.y - b.p.y) > .5) continue; let dx = a.p.x - b.p.x, dz = a.p.z - b.p.z, d = Math.hypot(dx, dz); const m = a.r + b.r; if (d >= m) continue; if (d < 1e-4) dx = .01, d = .01; const f = (m - d) / d * (b.perch || b.hold ? 1 : .5) * (a.hold ? .1 : 1); move(a, dx * f, dz * f) }
      if (you.known && !soaring && Math.abs(a.p.y - you.y) < .5) { const dx = a.p.x - you.x, dz = a.p.z - you.z, d = Math.hypot(dx, dz), m = a.r + .25; if (d < m && d > 1e-4) move(a, dx / d * (m - d), dz / d * (m - d)) } }
    for (const b of birds) { if (b.fl || b.stage) { continue } if (!b.perch) b.p.y = height(b.p.x, b.p.z)
      // the legs go as fast as the bird really gets along
      if (b.how !== 'sit' || b.perch) { b.spd = 0; continue } const j = J[b.kind], stride = 2 * (j.leg[1] - j.foot) * Math.sin(.62), v = Math.max(Math.hypot(b.p.x - (b.ox ?? b.p.x), b.p.z - (b.oz ?? b.p.z)) / dt, b.shuffle) / b.s; if (v > .03) { const a = v * PI / ((b.kind === 'goose' ? 17 : b.kind === 'jay' ? 30 : 24) * (b.kind === 'jay' ? .07 : stride)); b.how = 'walk'; b.spd = a >= .25 ? a : Math.sqrt(a * .25) } else b.spd = 0 }
    if (draw) paint(dt)
  }
  // on foot: only onto squares that are joined, so a push cannot throw anybody off a terrace
  const move = (b, x, z) => { if (!x && !z) return; const c = cellOf(b.p.x, b.p.z), good = (px, pz) => { const q = cellOf(px, pz); return q === c || (ok[q] && Math.abs(gh[q] - gh[c]) <= STEPUP * 1.4) || !ok[c] }; const nx = b.p.x + x, nz = b.p.z + z; if (good(nx, nz)) b.p.x = nx, b.p.z = nz; else if (good(nx, b.p.z)) b.p.x = nx; else if (good(b.p.x, nz)) b.p.z = nz; b.p.y = height(b.p.x, b.p.z) }
  function fly(b, dt, soaring) {
    b.ft += dt; const f = b.fl, o = f.at(b.ft, tmp), ox = b.p.x, oz = b.p.z
    // if somebody is in the way after all, go over them
    const ends = sm(0, 1.3, Math.min(o.s, f.total - o.s)); let want = 0
    const over = (x, y, z, r) => { const d = Math.hypot(o.x - x, o.z - z), m = b.r + r + .06; if (d < m && Math.abs(o.y + b.off + b.mid - y) < m) want = Math.max(want, y + Math.sqrt(m * m - d * d) - o.y - b.mid) }
    for (const q of birds) if (q !== b && !q.stage && !(q.fl && (q.fl.end === f.end || q.p.y > o.y + b.off + (q.id < b.id ? -.02 : .02)))) over(q.p.x, q.p.y + q.mid + q.up, q.p.z, q.r)
    if (you.known) over(you.x, you.y + .25, you.z, soaring ? .7 : .3)
    want = cl(want, 0, 1.2) * ends; b.off += cl(want - b.off, -1.2 * dt, 2.2 * dt)
    b.p.x = o.x; b.p.y = o.y + b.off; b.p.z = o.z; b.how = 'fly'; const left = f.dur - b.ft
    b.yaw += cl(wrap(o.yaw - b.yaw), -4.5 * dt, 4.5 * dt); b.spd = o.v
    // flapping when climbing or slow, wings spread and still when gliding; a few lazy beats now and then
    const slow = o.v < KIND[b.kind].air * .55, beat = o.climb > .12 || slow || ((b.ft + b.id * .7) % 3.1) < .9, flare = left < .7
    b.flap += ((beat ? 1 : 0) - b.flap) * Math.min(1, dt * 6); if (!beat && b.flap < .3) b.how = 'glide'
    b.roll += (-cl(Math.atan(o.turn * o.v / 9.8) * 1.15, -.75, .75) * sm(0, .5, left) - b.roll) * Math.min(1, dt * 5)
    const lean = KIND[b.kind].tilt, pitch = flare ? -.35 * sm(0, .35, left) : lean * sm(0, .5, b.ft) * sm(.6, 1.4, left) - cl(o.climb, -.7, .7) * .6
    b.pitch += (pitch - b.pitch) * Math.min(1, dt * 7); if (flare) b.flap = 1, b.how = 'fly'
    if (you.known && Math.hypot(b.p.x - you.x, b.p.z - you.z) < 2.5 && b.calm < 0) b.look = eye
    if (b.ft >= f.dur) { b.fl = null; b.rest = 0; b.perch = b.land; b.p.y = b.land ? b.land.y : height(b.p.x, b.p.z); b.off = 0; b.spd = 0; b.flap = 0; b.how = 'sit'; b.ev.push(['ruffle']); if (b.land) { const a = b.land.a; start(b, 'settle', a) } else choose(b) } }
  DEEDS.settle = function* (b, a) { let t = 1.2; while (t > 0) { const dt = yield, d = wrap(a - b.yaw); if (Math.abs(d) < .06) break; b.yaw += cl(d, -3 * dt, 3 * dt); b.shuffle = .05; t -= dt } }
  function flee(b) { if (b.hold || b.stage) return false; for (let i = 0; i < 5; i++) if (launch(b, { ways: i < 3 ? [pick(['sling', 'bay', 'terraces'])] : [], skew: (i - 2) * .4 })) return true; return b.perch ? getDown(b) : false }

  function scare(x, y, z, power = 1) {
    const rad = cl(1.2 + power * .3, 1.2, 5)
    for (const b of birds) { if (b.stage || b.hold || b.fl) continue; const d = Math.hypot(b.p.x - x, b.p.y + b.mid - y, b.p.z - z); if (d > rad) continue; b.calm = 3; voice(b, .4)
      if (d < rad * .55 || b.perch) b.wantFlee = true; if (!b.perch) start(b, 'jump', [x, z]) }
    const h = HOMES.find(h => Math.hypot(x - h.x, z - h.z) < h.r + .5 && y > h.y - .4 && y < h.y + h.top + .5); if (!h) return
    const free = b => !b.fl && !b.hold && !b.stage && b.state !== 'pop', away = b => !you.known || Math.hypot(b.p.x - you.x, b.p.z - you.z) > 8
    let b = owner[h.id]; if (!free(b) || (dist(b.p, h) > 4 && !away(b))) b = birds.filter(b => free(b) && b.n && away(b))[0] || birds.filter(b => free(b) && b.n)[0]; if (!b) return
    for (let k = 0; k < 15; k++) { const a = h.a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .4, l = h.r + b.r + .2, p = [h.x + Math.sin(a) * l, h.z + Math.cos(a) * l]; if (!walkable(...p) || busy(p[0], p[1], b.r, b, height(...p))) continue
      unclaim(b); b.perch = null; b.p = { x: p[0], y: height(...p), z: p[1] }; b.yaw = a; b.calm = 6; popped = b; start(b, 'pop', x, z); return } }

  const api = { birds, you, step, scare, scene: new THREE.Group(), get popped() { return popped },
    near(u) { const p = u?.p || u || you; let best = null, bd = 2.8; for (const b of birds) { if (!b.name || b.fl || b.stage || b.state === 'pop') continue; const d = Math.hypot(b.p.x - p.x, b.p.z - p.z), dy = Math.abs(b.p.y - (p.y ?? b.p.y)); if (d < bd && dy < 2.4) best = b, bd = d } return best },
    cheer() { cheering = 11; for (const b of birds) if (!b.stage) b.wantCheer = true },
    // for talking and the waking-up scene
    named: k => birds.find(b => b.kind === k && b.n === 0),
    // nobody wanders or flies within r of p (a scene is being played there); clear(null) lifts it
    clear(p, r) { keep = p ? { p, r } : null; if (!p) return; for (const b of birds) { if (b.stage || !(b.fl ? crosses(b.fl, b.ft) : kept(b.p.x, b.p.y, b.p.z))) continue; unclaim(b); b.fl = null; b.perch = null; b.roll = b.pitch = b.off = 0; const to = freePerch(b); if (to) { claim(to, b); b.perch = to; b.p = { x: to.x, y: to.y, z: to.z }; b.yaw = to.a } else { const q = spot(...haunt(b), 3, b, 60) || [1.5, .4]; b.p = { x: q[0], y: height(...q), z: q[1] } } choose(b) } },
    say(who, len = 1) { const b = typeof who === 'string' ? (popped?.kind === who && popped.state === 'pop' ? popped : birds.find(b => b.kind === who && b.n === 0)) : who; if (b) b.spoke = (b.spoke || 0) + 1, b.saying = len; return b },
    hold(b) { b.hold = true; if (!b.fl) start(b, 'talk') }, release(b) { if (!b.hold) return; b.hold = null; if (!b.fl && !b.stage) choose(b) },
    // stage: the story puts a bird somewhere by hand. {p, yaw, scale, eyeAt, turn, how}
    stage(b, o) { if (!b.stage) { unclaim(b); b.perch = null; b.fl = null; b.hold = null; b.gen = null } b.stage = o; b.state = 'stage'; if (o.p) b.p = { x: o.p[0], y: o.p[1], z: o.p[2] }; if (o.yaw !== undefined) b.yaw = o.yaw; b.how = o.how || 'sit'; b.flap = o.flap || 0; b.pitch = o.pitch || 0; b.roll = o.roll || 0; b.look = o.look || null; b.stare = !!o.look; b.up = 0; b.off = 0 },
    // back to its own life: at [x, z] on foot, or (in the air) on to a perch
    unstage(b, p) { if (!b.stage) return; b.stage = null; b.pitch = b.roll = 0; b.rest = 0; if (p) { const q = spot(p[0], p[1], .5, b) || nearestOk(...p, 6) || [p[0], p[1]]; b.p = { x: q[0], y: height(...q), z: q[1] }; choose(b) } else { for (let i = 0; i < 6; i++) { const to = freePerch(b); if (!to) continue; const fl = plan(b, to, i < 3 ? ['terraces'] : [], { free: i === 5 }); if (fl) return take(b, fl, to) } const q = spot(b.p.x, b.p.z, 4, b) || nearestOk(b.p.x, b.p.z, 8); b.p = { x: q[0], y: height(...q), z: q[1] }; choose(b) } }
  }
  let paint = () => {}
  if (draw) paint = await pictures(api, eye, you)
  return api
}

// ---- wings for the air: the models carry theirs folded, so in flight real feathered ones open from the shoulder
// span: one wing in metres, beat: per second, base/tip: colours of a feather, bar: cross bars, cover: the small feathers on top
const WING = { owl: { span: .60, beat: 3.4, base: '#8a6c4e', tip: '#5a432f', bar: '#d9c4a0', cover: '#86674a', dot: '#eadfc8' }, goose: { span: .88, beat: 2.9, base: '#f1ede4', tip: '#aaa59c', cover: '#f6f3ec' }, jay: { span: .50, beat: 4.8, base: '#4d78ae', tip: '#e9eef2', bar: '#14213a', cover: '#6a8fc0' }, crow: { span: .68, beat: 3.5, base: '#191a1f', tip: '#0c0d11', cover: '#202128' }, cockatoo: { span: .68, beat: 3.8, base: '#f6f3e8', tip: '#efe6b8', cover: '#fbf9f2' } }
function featherSheet(W, small) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const q = c.getContext('2d'), R = rng(small ? 7 : 3), half = y => 30 * Math.pow(Math.max(0, Math.sin(PI * Math.min(.97, .08 + .9 * y / 256))), .45)
  q.beginPath(); for (let y = 0; y <= 256; y += 8) q.lineTo(32 - half(y) * .8, y); for (let y = 256; y >= 0; y -= 8) q.lineTo(32 + half(y), y); q.closePath(); q.clip()
  const g = q.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, small ? W.cover : W.base); g.addColorStop(.6, small ? W.cover : W.base); g.addColorStop(.97, small ? W.cover : W.tip); q.fillStyle = g; q.fillRect(0, 0, 64, 256)
  if (W.bar && !small) { q.fillStyle = W.bar; q.globalAlpha = .8; for (let y = 70; y < 225; y += 36) q.fillRect(0, y, 64, 11); q.globalAlpha = 1 }
  if (W.dot && small) { q.fillStyle = W.dot; for (let i = 0; i < 9; i++) { q.beginPath(); q.ellipse(10 + R() * 44, 90 + R() * 160, 4, 9, 0, 0, 7); q.fill() } }
  for (let i = 0; i < 260; i++) { const y = R() * 256, s = R() < .5 ? -1 : 1; q.strokeStyle = R() < .5 ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.12)'; q.lineWidth = 1; q.beginPath(); q.moveTo(32, y); q.lineTo(32 + s * 32, y + 18 + R() * 8); q.stroke() }
  q.strokeStyle = 'rgba(40,30,20,.45)'; q.lineWidth = 2; q.beginPath(); q.moveTo(32, 0); q.lineTo(32, 235); q.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
// half a right wing (towards +x, trailing towards -z), one unit for the whole span. A feather: [x, z of the root, direction (0 = straight back, 1.57 = outwards), length, width, height]
function feathers(list) {
  const pos = [], uv = [], ix = []
  for (const [x, z, a, l, w, y] of list) { const n = pos.length / 3, dx = Math.sin(a), dz = -Math.cos(a)
    for (let i = 0; i <= 4; i++) { const t = i / 4; for (const s of [-1, 1]) { pos.push(x + dx * l * t - dz * s * w / 2, y - .035 * t * t - .004 * s, z + dz * l * t + dx * s * w / 2); uv.push(.5 + s * .5, 1 - t) } }
    for (let i = 0; i < 4; i++) { const k = n + i * 2; ix.push(k, k + 2, k + 1, k + 1, k + 2, k + 3) } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}
const ARM = .44, row = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)))
const SHAPE = {
  inner: [row(10, t => [.02 + t * ARM, -.02, .05 + t * .1, .33 + .06 * t, .12, 0]), [...row(9, t => [.01 + t * ARM, .02, .12, .22, .12, .008]), ...row(10, t => [t * ARM, .065, .2, .15, .11, .016])]],
  outer: [row(10, t => [.02 + t * .14, -.02, .22 + 1.3 * t ** 1.1, .31 + .14 * Math.sin(PI * (.15 + .7 * t)), .11 - .045 * t, -.003 * t]), [...row(7, t => [t * .2, .02, .35 + .9 * t, .23, .1, .008]), ...row(7, t => [t * .2, .06, .7 + .75 * t, .16, .09, .016])]] }
let geos = null
function wings(kind) {
  const W = WING[kind]; geos ??= Object.fromEntries(Object.entries(SHAPE).map(([k, v]) => [k, v.map(feathers)])); W.mats ??= [false, true].map(s => new THREE.MeshStandardMaterial({ map: featherSheet(W, s), alphaTest: .5, side: THREE.DoubleSide, roughness: .75 }))
  const half = k => { const g = new THREE.Group(); geos[k].forEach((geo, i) => { const m = new THREE.Mesh(geo, W.mats[i]); m.castShadow = true; g.add(m) }); return g }
  return [1, -1].map(side => { const root = new THREE.Group(), arm = half('inner'), hand = half('outer'); hand.position.x = ARM; arm.add(hand); root.add(arm); root.visible = false; root.rotation.order = 'YXZ'; return { side, root, arm, hand } })
}

// ---- what is seen: a coarse bird far off, the light one nearer, the full one for one at a time, a soft dark patch under the feet
async function pictures(api, eye, you) {
  const { bird } = await import('./flock.js'), { birds, scene } = api
  const body = await Promise.all(birds.map(async b => { const g = await bird(b.kind, { small: true, detail: true }); g.scale.setScalar(b.s); g.rotation.order = 'YXZ'; g.full = false; g.lid = 0; g.seen = new THREE.Vector3(); g.spoke = 0; b.g = g; g.skins = []; const skin = o => { const m = o.material; m.emissiveMap = m.map; m.emissive.setScalar(0); g.skins.push(m); if (o === g.mesh) g.light = o; else g.fine = o }; g.traverse(o => { if (o.isSkinnedMesh) skin(o) }); g.grown = skin; g.lightMat = g.light.material; const j = J[b.kind]; g.wings = wings(b.kind); g.air = 0; g.amp = 0; g.phase = b.id; for (const w of g.wings) { w.root.position.set(w.side * j.wing[0] * .55, j.wing[1] - j.mid[0] + .015, j.wing[2]); g.add(w.root) } scene.add(g); return g }))
  // a third, coarser model for birds far off: the same points and bones, fewer triangles
  const { MeshoptSimplifier: S } = await import('three/addons/libs/meshopt_simplifier.module.js'); await S.ready; const coarse = new Map()
  for (const g of body) { const q = g.light.geometry; if (!coarse.has(q)) { const P = q.attributes.position, pos = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) pos.set([P.getX(i), P.getY(i), P.getZ(i)], i * 3); const [ix] = S.simplify(new Uint32Array(q.index.array), pos, 3, 3600 * 3, .08), c = new THREE.BufferGeometry(); for (const k in q.attributes) c.setAttribute(k, q.attributes[k]); c.setIndex(new THREE.BufferAttribute(ix, 1)); c.boundingSphere = q.boundingSphere; coarse.set(q, c) } g.near = q; g.coarse = coarse.get(q) }
  const c = document.createElement('canvas'); c.width = c.height = 64; { const q = c.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.45, '#999'); r.addColorStop(1, '#000'); q.fillStyle = r; q.fillRect(0, 0, 64, 64) }
  const blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: 0, alphaMap: new THREE.CanvasTexture(c), transparent: true, opacity: .55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), birds.length), M = new THREE.Matrix4(), Q = new THREE.Matrix4(), E = new THREE.Vector3(), E2 = new THREE.Vector3(), F = new THREE.Vector3(); blobs.frustumCulled = false; scene.add(blobs)
  const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }); let ticks = 0
  // the little light in an eye that looks at you from close
  const glint = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 3.1, 3.4) })); glint.visible = false; scene.add(glint)
  return dt => {
    glint.visible = false
    // the full model only for whoever talks to you (or looks in at your door), else for one that is very close
    let best = -1, bd = 1e9; birds.forEach((b, i) => { if (b.stage?.hide) return; const d = Math.hypot(b.p.x - you.x, b.p.y - you.y, b.p.z - you.z), k = b.stage?.eyeAt ? -2 : b.hold ? -1 : d < (body[i].full ? 1.8 : 1.6) ? d : 1e9; if (k < bd) bd = k, best = i })
    body.forEach((g, i) => { const full = i === best && !!g.fine; if (full === g.full) return; g.detail(g.full = full); g.light.material = full ? ghost : g.lightMat; g.light.visible = true; g.fine.castShadow = false })
    body.forEach((g, i) => { const b = birds[i], d = Math.hypot(b.p.x - you.x, b.p.y - you.y, b.p.z - you.z), far = !g.full && !b.stage?.eyeAt && d > (g.light.geometry === g.coarse ? 8 : 9); if ((g.light.geometry === g.coarse) !== far) g.light.geometry = far ? g.coarse : g.near })
    // shadows: only of the eight nearest within twelve metres (looked at every tenth picture)
    if (ticks++ % 10 === 0) { const near = birds.map((b, i) => [Math.hypot(b.p.x - you.x, b.p.y - you.y, b.p.z - you.z), i]).sort((a, b) => a[0] - b[0]); near.forEach(([d, i], n) => { const g = body[i], on = n < 8 && d < 12; g.light.castShadow = on; for (const w of g.wings) w.root.traverse(o => { if (o.isMesh) o.castShadow = on }) }) }
    birds.forEach((b, i) => { const g = body[i], K = KIND[b.kind], st = b.stage, s = st?.scale || b.s; g.visible = !st?.hide; g.scale.setScalar(s)
      g.position.set(b.p.x, b.p.y + b.up + b.mid * s / b.s, b.p.z); g.rotation.set(b.pitch, b.yaw, b.roll)
      for (const [e, v] of b.ev) { if (e === 'say') g.say(v); else if (e === 'ruffle') g.ruffle(); else if (e === 'beat') g.beat(); else if (e === 'peck') g.peck() }
      if (b.spoke !== g.spoke && b.spoke) g.spoke = b.spoke, g.say(b.saying)
      if (b.look) g.seen.fromArray(b.look); g.live(dt, b.how, { speed: b.spd, flap: b.flap, look: b.look ? g.seen : null, stare: b.stare, lean: cl(-b.roll, -1, 1) * .4, squash: b.squash })
      g.lid += ((b.shut ? 1.03 : 0) - g.lid) * Math.min(1, dt * (b.shut ? 1.6 : 6)); if (g.lid > g.U.uLid.value) g.U.uLid.value = g.lid
      // in the air the feathered wings open from the shoulders; the folded ones of the model stay where they are
      const flies = b.fl || st?.how === 'fly' || st?.how === 'glide', aloft = flies ? 1 : b.up > .05 ? .75 : 0; g.air += (aloft - g.air) * Math.min(1, dt * (aloft ? 8 : 5))
      const W = WING[b.kind], f = flies ? Math.min(1, b.flap) : b.up > .05 ? 1 : 0; g.amp += (f - g.amp) * Math.min(1, dt * 7); g.phase += dt * W.beat * 2 * PI * (.55 + .45 * g.amp)
      for (const w of g.wings) { w.root.visible = g.air > .06; if (!w.root.visible) continue; const o = g.air * g.air * (3 - 2 * g.air), up = Math.sin(g.phase), late = Math.sin(g.phase - 1.1), tw = Math.cos(g.phase) * g.amp, k = W.span / b.s
        w.root.scale.set(w.side * k * o, k, k * (.55 + .45 * o)); w.root.rotation.set(-b.pitch - .1, w.side * (1 - o) * 1.3, 0)
        w.root.rotation.z = w.side * (.22 + g.amp * .75 * up); w.arm.rotation.y = .08 - .1 * tw; w.hand.rotation.set(-.12 * tw, .1 + .12 * (1 - g.amp), -.06 + g.amp * .6 * late) }
      if (g.air > .4) for (const [q, side] of [[g.bones.wingL, 1], [g.bones.wingR, -1]]) q.rotation.set(0, 0, -g.W.fold * side)
      // a face at the peep hole is in its own shadow: a little light of its own, or nothing is to be seen
      for (const m of g.skins) m.emissive.setScalar(st?.eyeAt ? st.glow ?? 0 : 0)
      if (st?.eyeAt) { g.U.uLid.value = Math.min(g.U.uLid.value, .03); g.U.uScowl.value *= .25; g.updateMatrixWorld(true); const [ex, ey, ez] = J[b.kind].eye, hd = g.bones.head, m = J[b.kind]; const h = m.neck2 || [m.neck[0] + .03, m.neck[1] + .02]; const [kx, dy, dz] = st.bias || [1, 0, 0]; hd.localToWorld(E.set(ex * kx, ey + dy - h[0], ez + dz - h[1])); hd.localToWorld(E2.set(-ex * kx, ey + dy - h[0], ez + dz - h[1])); E2.toArray(st.tmp ??= []); const t = st.eyeAt, fx = st.from[0], fz = st.from[2]; if (Math.hypot(E2.x - fx, E2.z - fz) < Math.hypot(E.x - fx, E.z - fz)) E.copy(E2); g.position.x += t[0] - E.x; g.position.y += t[1] - E.y; g.position.z += t[2] - E.z ; if (st.glint) { g.updateMatrixWorld(true); const er = J[b.kind].eye[3] * s; hd.localToWorld(E.set(ex, ey - h[0], ez - h[1])); hd.localToWorld(E2.set(-ex, ey - h[0], ez - h[1])); const fr = E2.distanceToSquared(F.fromArray(st.from)) < E.distanceToSquared(F) ? E2 : E; F.sub(fr).normalize(); glint.visible = true; glint.scale.setScalar(er * .16); glint.position.copy(fr).addScaledVector(F, er * 1.05); glint.position.x += F.z * er * .3; glint.position.z -= F.x * er * .3; glint.position.y += er * .34 } }
      const ground = b.perch ? b.p.y : height(b.p.x, b.p.z), low = b.p.y + b.up - ground, k = st?.eyeAt || st?.hide || low > 1.2 ? 0 : b.s * .34 * (1 + low * .4); blobs.setMatrixAt(i, M.makeScale(k, 1, k * 1.25).premultiply(Q.makeRotationY(b.yaw)).setPosition(b.p.x, ground + .008, b.p.z)) })
    blobs.instanceMatrix.needsUpdate = true }
}
