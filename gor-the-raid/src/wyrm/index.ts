import { late, lean, shown } from '../core/late'
import { unpacked } from '../core/unpack'
import * as THREE from 'three'
import type { CreateSystem, Pass } from '../core/types'
import { Card } from '../animals/pics'
import { WINTER, LAKE } from '../winter/land'
import { body, profile, LENGTH, type Head } from './shape'
import { skins } from './skin'
import { fx } from './fx'
/* The ice wyrm. 70 m of it lie on one line (the spine, M points from snout to tail tip); every motion only says where that line goes:
   run = the body follows the way of the head, column = up out of a hole (burst, loom, strike), dead. The skin is bent along it on the card (skin.ts) */
export type How = 'under' | 'humps' | 'surface'
export type State = 'off' | 'run' | 'burst' | 'loom' | 'strike' | 'grab' | 'sink' | 'die' | 'dead'
export type Thrash = 'shake' | 'roll' | 'whip'
export interface Seat { at: THREE.Vector3; up: THREE.Vector3; along: THREE.Vector3; right: THREE.Vector3; vel: THREE.Vector3 }
export interface WyrmApi {
  on: boolean; readonly state: State; readonly length: number
  /** a point s metres behind the crown (0..45) on top of the back, `side` metres to the right of the middle */ seat(s: number, side: number, out: Seat): Seat
  /** nearest place of the back */ near(p: THREE.Vector3): { s: number; d: number }
  /** the middle of the body as circles on the ice, x, z, radius, height: once it lies still; low: only what hangs less than that over the ice */ lies(step?: number, low?: number): [number, number, number, number][]
  /** way = points to go through (round and round), or a heading (turn, 0 = towards -z) for every moment */ run(way: THREE.Vector3[] | ((t: number, head: THREE.Vector3) => number), speed: number, how: How): void
  swim(way: THREE.Vector3[] | THREE.Vector3, speed: number, depth?: number): void
  /** while somebody holds the horns: -1 left .. 1 right; call every picture, lets go by itself */ steer(turn: number): void
  /** announced by warn(kind, .5) half a second before */ thrash(kind: Thrash, k: number): void
  rear(): void; /** the wound on the skull, 0..3 */ crown(k: number): void
  burst(x: number, z: number, turn: number): void; loom(): void; strike(target: () => THREE.Vector3, speed?: number): void; grab(target: () => THREE.Vector3, speed?: number): void
  /** seconds the head stays caught in the ice after a missed strike */ stuck: number
  recoil(dir: THREE.Vector3, power: number): void; sink(): void; die(): void; reset(): void
  /** places on its skin that somebody standing there can strike, the nearest for every height; key: that place of the body, wherever it is now */ skin(from: THREE.Vector3): { at: THREE.Vector3; out: THREE.Vector3; part: 'head' | 'neck' | 'body'; key: number[] }[]; /** where such a place is now */ follow(key: number[], at: THREE.Vector3, out: THREE.Vector3): void; /** how its eyes burn: 1 as by day */ glare: number; /** a cut at a place of its skin (key of skin()), half its length in metres */ gash(key: number[], r: number): void; readonly gashes: { key: number[]; r: number; t: number }[]; /** cuts that shine instead of bleeding, 0..1 */ gleam: number; /** how much ice flies up when it bites, 1 as by day */ debris: number
  cut(p: THREE.Vector3, q: THREE.Vector3, fat: number): { at: THREE.Vector3; out: THREE.Vector3; part: 'head' | 'neck' | 'body' } | null
  /** world points, kept up to date */ readonly head: THREE.Vector3; readonly mouth: THREE.Vector3; readonly grip: THREE.Vector3; readonly hornL: THREE.Vector3; readonly hornR: THREE.Vector3
  /** where the channel behind it and the holes are: for an ice shader or for whoever falls in */ readonly channel: { x: number; z: number; w: number; t: number }[]; readonly holes: { x: number; z: number; r: number; t: number }[]; openWater(x: number, z: number): boolean
  snap: (at: THREE.Vector3) => void; slam: (at: THREE.Vector3, k: number) => void; warn: (kind: Thrash, seconds: number) => void; hiss: (at: THREE.Vector3) => void; broke: (at: THREE.Vector3, k: number) => void
  /** tests only */ view: { p: THREE.Vector3; look: THREE.Vector3; fov?: number; ride?: [number, number, number] } | null
}
interface HeadInfo extends Head { jaw: { y: number; s: number; rest: number }; eyes: number[][]; horns: { x: number; y: number; s: number; h: number; back: number; out: number; wide: number }[]; grip: number[]; mouth: number[]; hornGrip: number[]; lods: Record<string, { at: number; n: number }>[] }
/* the shore as measured on the land: the ice begins about 9 m inside LAKE.x0 and LAKE.z0 */ const SHORE = { x0: LAKE.x0 + 15, x1: LAKE.x1 - 5, z0: LAKE.z0 + 11, z1: LAKE.z1 - 5 }
const M = 192, DS = LENGTH / (M - 1), HL = 5.6, UP = new THREE.Vector3(0, 1, 0)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }, ease = (t: number) => t * t * (3 - 2 * t)

export const create: CreateSystem = async ctx => {
  if (!WINTER) return
  const L = ctx.load, level = LAKE.ice, card = new Card(ctx.renderer), big = ctx.quality.level === 'high' && !!card.bc7
  /* it breaks out of the ice in his dream already, in the third part: online its pictures come behind the title */ const after_ = lean(ctx) ? shown(ctx) : null; let row: Promise<unknown> = Promise.resolve(after_); const hung: Promise<unknown>[] = []
  const hang = async (u: { value: THREE.Texture | null }, name: string, kind: 'colour' | 'plain', wrap: boolean) => { const raw = await L.raw(`wyrm/${name}.webp`, after_ ? 'next' : 'first'), mine = async () => { const b = await unpacked(raw); u.value = (await card[after_ ? 'later' : 'make'](b, b.width, b.height, [{}], kind, wrap))[0]; b.close() }; await (after_ ? row = row.then(mine) : mine()) }, pic = async (name: string, kind: 'colour' | 'plain', wrap = false) => { const u = { value: null as THREE.Texture | null }, p = hang(u, name, kind, wrap); if (after_) hung.push(p); else await p; return u }
  const [info, bin_, uC, uN, uR, uTC, uTN, uDC, uDN] = await Promise.all([L.json<HeadInfo>('wyrm/head.json', 'first'), after_ ? null : L.raw('wyrm/head.bin', 'first'), pic(big ? 'head_C' : 'head_C2', 'colour'), pic(big ? 'head_N' : 'head_N2', 'plain'), pic('head_R', 'plain'), pic('neck_C', 'colour', true), pic('neck_N', 'plain', true), pic('det_C', 'plain', true), pic('det_N', 'plain', true)]); 
  /* LO: under the ice nobody sees his head: an empty one until the file has come */ const bin = bin_ ?? new ArrayBuffer(Math.max(...info.lods.flatMap(q => Object.values(q).map(p => p.at + p.n * 4)))); if (after_) { hung.push(L.raw('wyrm/head.bin', 'next').then(b => { new Uint8Array(bin).set(new Uint8Array(b, 0, Math.min(b.byteLength, bin.byteLength))); for (const g of headGeo) { for (const k of ['position', 'p', 'n', 'uv', 'jw']) { const a = g.getAttribute(k) as THREE.BufferAttribute | undefined; if (a) a.needsUpdate = true } g.index!.needsUpdate = true } })); void late.add('wyrm', Promise.all(hung)) }
  const P = profile(info), effects = fx(ctx, 'wyrm')

  // ------------------------------------------------------------------ the line
  const C = new Float32Array(M * 3), T = new Float32Array(M * 3), U = new Float32Array(M * 3), snap = new Float32Array(M * 3), rows = new Float32Array(M * 6 * 4), tex = new THREE.DataTexture(rows, M, 6, THREE.RGBAFormat, THREE.FloatType)
  const u = { uSpine: { value: tex }, uSp: { value: new THREE.Vector4(M, DS, 0, 0) }, uHinge: { value: new THREE.Vector4(info.jaw.y, info.jaw.s, 0, 0) }, uLook: { value: new THREE.Vector4(0, 1, 0, 0) }, uEyes: { value: info.eyes.map(e => new THREE.Vector4(...e as [number, number, number, number])) }, uWound: { value: new THREE.Vector4(0, P.top(info.crown) + .02, info.crown - .7, 0) }, uCuts: { value: Array.from({ length: 6 }, () => new THREE.Vector4) }, uC, uN, uR, uTC, uTN, uDC, uDN }
  const look = skins(u)
  // ------------------------------------------------------------------ the pieces
  const headGeo = info.lods.map(q => { const g = new THREE.BufferGeometry, f = (n: string, size: number) => { const a = new Float32Array(bin, q[n].at, q[n].n); g.setAttribute(n, new THREE.BufferAttribute(a, size)); return a.length / size }; const nv = f('p', 3); f('n', 3); f('uv', 2); f('jw', 1); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(nv * 4), 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(bin, q.i.at, q.i.n), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); return g })
  const parts = body(info, P, { horns: info.horns }), box = new THREE.Box3, V = new THREE.Vector3
  interface Piece { from: number; to: number; geo: THREE.BufferGeometry[]; meshes: THREE.Mesh[]; box: THREE.Box3; head: boolean; swap: number[] }
  const piece = (from: number, to: number, geo: THREE.BufferGeometry[], head: boolean, swap: number[]): Piece => ({ from, to, geo, head, swap, box: new THREE.Box3, meshes: ctx.frame.add('wyrm', geo[0], head ? look.head : look.body, ['depth', 'main', 'cast'], 2) })
  const pieces: Piece[] = [piece(-1, info.cut + .5, headGeo, true, [22, 60]), piece(info.crown - .5, info.cut + 6, [parts.top, parts.top], false, [30, 60]), ...parts.chunks.map(c => piece(c.from, c.to, [c.near, c.far], false, [28]))]

  // ------------------------------------------------------------------ where it goes
  const J = new THREE.Vector3(LAKE.x0 + 35, level - 6, 95), F = new THREE.Vector3(0, 0, -1), JV = new THREE.Vector3, hole = new THREE.Vector3, trail: { x: number; z: number; d: number }[] = []
  let state: State = 'off', clock = 0, since = 0, speed = 0, want = 0, heading = 0, facing = 0, way: THREE.Vector3[] | ((t: number, head: THREE.Vector3) => number) | null = null, at = 0, how: How = 'under', depth = 1.2, turn = 0, turnLeft = 0, wet = 0, blend = 1, blendT = 1, jaw = 6, jawV = 0, jawWant = 6, wrote = false, rollAll = 0, dieV = 0, eyes = 1
  const mix = { under: 1, surface: 0, humps: 0 }
  const reseed = (x: number, z: number, psi: number) => { trail.length = 0; for (let i = 240; i >= 0; i--) trail.push({ x: x + Math.sin(psi) * i * .4, z: z + Math.cos(psi) * i * .4, d: (240 - i) * .4 }) }
  const change = (s: State, over = .8) => { state = s; since = 0; if (over > 0 && wrote) { snap.set(C); blend = 0; blendT = over } else blend = 1 }
  const out2 = [0, 0]
  /** the way behind the head, u metres of it, from the trail */
  const behind = (u: number, out: { x: number; z: number; d: number }) => { const d = trail[trail.length - 1].d - u; let lo = 0, hi = trail.length - 1; if (d <= trail[0].d) { const a = trail[0], b = trail[1], k = (d - a.d) / (b.d - a.d); out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; out.d = d; return out } while (hi - lo > 1) { const m = (lo + hi) >> 1; if (trail[m].d < d) lo = m; else hi = m } const a = trail[lo], b = trail[hi], k = (d - a.d) / Math.max(1e-5, b.d - a.d); out.x = a.x + (b.x - a.x) * k; out.z = a.z + (b.z - a.z) * k; out.d = d; return out }
  const yAt = (s: number, d: number) => { const under = level - depth - P.top(s), top = level + P.bottom(s) - .7, surf = top + (level - 1.4 - P.top(s) - top) * smooth(50, 62, s), humps = level - 1.5 + 3.3 * Math.sin(d * 6.2832 / 27); return (under * mix.under + surf * mix.surface + humps * mix.humps) / (mix.under + mix.surface + mix.humps) }
  // acts laid over the motion
  let act: { kind: Thrash | 'rear'; t: number; k: number } | null = null
  const rearUp = (t: number) => t < 1.2 ? ease(t / 1.2) : t < 2.4 ? 1 : t < 3.3 ? 1 - ((t - 2.4) / .9) ** 2 : 0
  const lift = (s: number) => act?.kind === 'rear' ? 12 * rearUp(act.t) * (1 - smooth(8, 36, s)) : 0
  const side = (s: number) => { if (!act) return 0; const t = act.t - .5; if (act.kind === 'rear') return 0; if (t < 0) return .06 * act.k * Math.sin(act.t * 31 - s * .5) * act.t * 2; const e = Math.sin(Math.PI * clamp(t / 1.2, 0, 1)) ** .7; return act.kind === 'shake' ? .75 * act.k * e * Math.sin(t * 15.5 - s * .2) : act.kind === 'whip' ? 2.6 * act.k * e * Math.exp(-(((s - 2 - t * 42) / 8) ** 2)) * (t < .6 ? 1 : -.7) : .3 * act.k * e * Math.sin(t * 5) }
  const roll = (s: number) => { let r = rollAll; if (act && act.kind !== 'rear') { const t = act.t - .5 - s * .004, e = Math.sin(Math.PI * clamp(t / 1.2, 0, 1)); r += act.kind === 'roll' ? 1.05 * act.k * e : act.kind === 'shake' ? .28 * act.k * e * Math.sin(t * 17) : .12 * act.k * e * Math.sin(t * 8) } return r }

  const line: THREE.Vector3[] = Array.from({ length: 420 }, () => new THREE.Vector3); let n = 0
  const add = (x: number, y: number, z: number) => { if (n < line.length) line[n++].set(x, y, z) }
  const tmp = { x: 0, z: 0, d: 0 }, tmp2 = { x: 0, z: 0, d: 0 }
  /** lays M points: the head is straight and rigid, the rest follows `line` by its true length */
  const lay = () => {
    const fx_ = F.x, fy = F.y, fz = F.z
    let i = 0; for (; i < M && i * DS <= HL; i++) { const k = HL - i * DS; C[i * 3] = J.x + fx_ * k; C[i * 3 + 1] = J.y + fy * k; C[i * 3 + 2] = J.z + fz * k }
    let gone = 0, a = J; for (let q = 0; q < n && i < M; q++) { const b = line[q], l = a.distanceTo(b); while (i < M && i * DS - HL <= gone + l) { const k = l > 0 ? (i * DS - HL - gone) / l : 0; C[i * 3] = a.x + (b.x - a.x) * k; C[i * 3 + 1] = a.y + (b.y - a.y) * k; C[i * 3 + 2] = a.z + (b.z - a.z) * k; i++ } gone += l; a = b }
    for (; i < M; i++) for (let e = 0; e < 3; e++) C[i * 3 + e] = 2 * C[(i - 1) * 3 + e] - C[(i - 2) * 3 + e]
  }
  const Ti = new THREE.Vector3, Ui = new THREE.Vector3, Ri = new THREE.Vector3, up = new THREE.Vector3
  const frames = () => {
    for (let i = 0; i < M; i++) { const a = Math.max(0, i - 2) * 3, b = Math.min(M - 1, i + 2) * 3; Ti.set(C[a] - C[b], C[a + 1] - C[b + 1], C[a + 2] - C[b + 2]).normalize(); if (!Ti.lengthSq()) Ti.copy(F)
      if (i === 0) Ui.copy(UP); Ui.addScaledVector(Ti, -Ui.dot(Ti)).normalize(); if (!Ui.lengthSq()) Ui.set(0, 0, 1)
      // where it lies level, its back is up again
      up.copy(UP).addScaledVector(Ti, -Ti.y); const h = up.length(); if (h > .05) Ui.lerp(up.divideScalar(h), Math.min(1, .25 * h * h)).normalize()
      T[i * 3] = Ti.x; T[i * 3 + 1] = Ti.y; T[i * 3 + 2] = Ti.z
      const r = roll(i * DS); Ri.crossVectors(Ti, Ui); const c = Math.cos(r), s = Math.sin(r); U[i * 3] = Ui.x * c + Ri.x * s; U[i * 3 + 1] = Ui.y * c + Ri.y * s; U[i * 3 + 2] = Ui.z * c + Ri.z * s }
  }
  const store = () => { rows.copyWithin(M * 3 * 4, 0, M * 3 * 4); for (let i = 0; i < M; i++) { rows.set([C[i * 3], C[i * 3 + 1], C[i * 3 + 2], 0], i * 4); rows.set([T[i * 3], T[i * 3 + 1], T[i * 3 + 2], 0], (M + i) * 4); rows.set([U[i * 3], U[i * 3 + 1], U[i * 3 + 2], 0], (2 * M + i) * 4) } if (!wrote || jumped) rows.copyWithin(M * 3 * 4, 0, M * 3 * 4); wrote = true; jumped = false; tex.needsUpdate = true }
  let jumped = false
  /** the point of the resting body in the world (row 0 now, 3 before) */
  const world = (x: number, y: number, s: number, out: THREE.Vector3, row = 0) => { const f = s / DS, i = clamp(Math.floor(f), 0, M - 2), k = clamp(f - i, 0, 1), g = (r: number, e: number) => rows[((row + r) * M + i) * 4 + e] * (1 - k) + rows[((row + r) * M + i + 1) * 4 + e] * k
    const tx = g(1, 0), ty = g(1, 1), tz = g(1, 2), ux = g(2, 0), uy = g(2, 1), uz = g(2, 2), rx = ty * uz - tz * uy, ry = tz * ux - tx * uz, rz = tx * uy - ty * ux, past = s < 0 ? -s : 0
    return out.set(g(0, 0) + rx * x + ux * y + tx * past, g(0, 1) + ry * x + uy * y + ty * past, g(0, 2) + rz * x + uz * y + tz * past) }

  // ------------------------------------------------------------------ things that happen
  const q1 = new THREE.Vector3, q2 = new THREE.Vector3, q3 = new THREE.Vector3
  const erupt = (x: number, z: number, r: number, k: number) => { const n = Math.round(150 * k); for (let i = 0; i < n + 260 * k; i++) { const a = Math.random() * 6.283, q = Math.sqrt(Math.random()) * r, big_ = i < 9 * k, size = big_ ? 1.2 + Math.random() * .8 : i < n * .4 ? .4 + Math.random() * .7 : i < n ? .14 + Math.random() * .24 : .04 + Math.random() * .07; effects.throwSlab(x + Math.cos(a) * q, level + .2 + Math.random() * .6, z + Math.sin(a) * q, q1.set(Math.cos(a) * (1.5 + Math.random() * 5), big_ ? 9 + Math.random() * 4 : 3 + Math.random() * 11, Math.sin(a) * (1.5 + Math.random() * 5)).multiplyScalar(.55 + .45 * Math.min(1, k)), size) }
    for (let i = 0; i < 14 * k; i++) { const a = i / (14 * k) * 6.283, q = r * (.5 + .5 * Math.random()); q2.set(x + Math.cos(a) * q, level + .3, z + Math.sin(a) * q); effects.fly('sheet', q2, q1.set(Math.cos(a) * 3, 9 * k + 3, Math.sin(a) * 3), { n: 9, spread: 3, size: .8, life: 1.8 }); effects.fly('drop', q2, q1, { n: 60, spread: 5, box: 1 }); effects.fly('powder', q2, q1.set(Math.cos(a) * 7, 1.5, Math.sin(a) * 7), { n: 7, spread: 2, size: .9, box: .8 }); effects.fly('mist', q2, q1.set(Math.cos(a) * 2, 2, Math.sin(a) * 2), { n: 1, spread: 1.5, size: 1.3, life: 2 }) }
    api.broke(q2.set(x, level, z), k) }
  let travelled = 0, lastSplash = 0
  /** what the body does to the ice where it goes through it, and what runs off it */
  const wash = (dt: number) => {
    // ploughing: the front breaks the ice to both sides
    if ((state === 'run' || state === 'die') && speed > 1) { travelled += speed * dt; while (travelled > 1.15) { travelled -= 1.15
        for (const s of [2.2, 6.5]) { world(0, 0, s, q2); if (q2.y - P.bottom(s) > level + .25 || q2.y + P.top(s) < level + .5) continue; const w = P.a(s) + .7; if (s < 3 && effects.channel(q2.x, q2.z, w)) { effects.cracks(q2.x, q2.z, w + 2.5 + Math.random() * 3); for (let k = 0; k < 2; k++) effects.throwSlab(q2.x + (Math.random() - .5) * w * 1.6, level + .2, q2.z + (Math.random() - .5) * w * 1.6, q1.set(0, 0, 0), .3 + Math.random() ** 2 * 1.4, .2) }
          for (const d of [-1, 1]) { const tx = T[Math.round(s / DS) * 3], tz = T[Math.round(s / DS) * 3 + 2], rx = -tz * d, rz = tx * d, px = q2.x + rx * w, pz = q2.z + rz * w, v = 1.5 + speed * .28
            for (let i = 0; i < 9; i++) { const huge = i === 0 && Math.random() < .2, size = huge ? 1.3 + Math.random() * .8 : i < 2 ? .5 + Math.random() * .7 : i < 5 ? .15 + Math.random() * .25 : .04 + Math.random() * .08; effects.throwSlab(px + (Math.random() - .5), level + .25, pz + (Math.random() - .5), q1.set(rx * v * (.4 + Math.random()) + tx * speed * .35 * Math.random(), 1 + Math.random() * (huge ? 2 : 2 + speed * .4), rz * v * (.4 + Math.random()) + tz * speed * .35 * Math.random()), size, huge ? .4 : 1) }
            q3.set(px, level + .2, pz); effects.fly('powder', q3, q1.set(rx * v + tx * speed * .3, 1.2 + speed * .12, rz * v + tz * speed * .3), { n: 2, spread: 1.6, size: .6, box: .6 }); effects.fly('drop', q3, q1.set(rx * v * .8 + tx * speed * .5, 2 + speed * .3, rz * v * .8 + tz * speed * .5), { n: 12, spread: 2.4, box: .5 }); effects.fly('sheet', q3, q1, { n: 1, spread: 1.4, size: .5, life: 1 }) } } } }
    // humps: every place where it comes out or goes in
    if (state === 'run' && how === 'humps') { for (let i = 8; i < M - 20; i += 5) { const s = i * DS, now = rows[i * 4 + 1] + P.top(s) * .5 - level, was = rows[(3 * M + i) * 4 + 1] + P.top(s) * .5 - level; if (now > 0 === was > 0 || ctx.time - lastSplash < .09) continue; lastSplash = ctx.time; const x = C[i * 3], z = C[i * 3 + 2]; if (now > 0) { effects.channel(x, z, P.a(s) + .6); erupt(x, z, P.a(s) + .8, i < 30 ? .7 : .3); wet = 1 } else { effects.fly('drop', q2.set(x, level + .2, z), q1.set(0, 4, 0), { n: 60, spread: 4, box: P.a(s) }); effects.fly('sheet', q2, q1.set(0, 3, 0), { n: 6, spread: 2, size: .7 }); effects.cracks(x, z, 4) } } }
    // water running off
    if (wet > .05) { const many = wet * wet * 260 * dt; for (let i = 0; i < many + Math.random() - .5; i++) { const s = Math.random() * 48; world((Math.random() - .5) * 1.7 * P.a(s), -P.bottom(s) * (.5 + Math.random() * .5), s, q2); if (q2.y > level + .7) effects.fly('drip', q2, q1.set(0, -.5, 0), { n: 1, spread: .25 }) } }
  }

  const goal = new THREE.Vector3, gf = new THREE.Vector3, from = new THREE.Vector3, fromF = new THREE.Vector3, aim = new THREE.Vector3, loomAt = new THREE.Vector3
  let target: (() => THREE.Vector3) | null = null, rate = 1, grabbing = false, bitten = false, risen = false
  const spring = (p: THREE.Vector3, v: THREE.Vector3, g: THREE.Vector3, k: number, dt: number) => { const d = 2 * Math.sqrt(k); for (let t = dt; t > 0; t -= .016) { const h = Math.min(t, .016); v.x += ((g.x - p.x) * k - v.x * d) * h; v.y += ((g.y - p.y) * k - v.y * d) * h; v.z += ((g.z - p.z) * k - v.z * d) * h; p.addScaledVector(v, h) } }
  const fwd = (out: THREE.Vector3) => out.set(-Math.sin(facing), 0, -Math.cos(facing))
  /** the neck from the head down into the hole, and on under the ice */
  const column = () => {
    n = 0; const back = fwd(q1).negate(), h = Math.max(0, J.y - level), k = h * .46
    const p0 = J, p1 = q2.copy(J).addScaledVector(F, -k), p2 = q3.set(hole.x + back.x * h * .6, level + h * .34, hole.z + back.z * h * .6), p3 = hole
    if (h > .1) for (let i = 1; i <= 48; i++) { const t = i / 48, m = 1 - t, a = m * m * m, b = 3 * m * m * t, c = 3 * m * t * t, d = t * t * t; add(p0.x * a + p1.x * b + p2.x * c + p3.x * d, p0.y * a + p1.y * b + p2.y * c + (level - .5) * d, p0.z * a + p1.z * b + p2.z * c + p3.z * d) }
    const top = Math.min(J.y, level - .5); for (let i = 1; i <= 8; i++) add(hole.x + back.x * i * i * .09, top - i * .65, hole.z + back.z * i * i * .09)
    for (let i = 1; i <= 80; i++) { const d = 5.8 + i; add(hole.x + back.x * d + Math.sin(i * .09 + ctx.time * .6) * 2 * back.z, top - 5.2 + 1.4 * smooth(0, 14, i), hole.z + back.z * d - Math.sin(i * .09 + ctx.time * .6) * 2 * back.x) }
  }

  const step = (dt: number) => {
    since += dt; clock += dt; turnLeft -= dt; if (turnLeft <= 0) turn = 0
    if (act) { const before = act.t; act.t += dt; if (act.kind === 'rear') { if (before < 3.3 && act.t >= 3.3) { world(0, 0, 8, q2); erupt(q2.x, q2.z, 3, .8); api.slam(q2, 1); act = null } } else if (act.t > 1.75) act = null }
    wet = Math.max(0, wet - dt / 14)
    if (state === 'run' || state === 'die') {
      if (state === 'die') { speed = Math.max(0, speed - dieV * dt); mix.surface += 1.6 * dt; mix.under *= Math.exp(-dt * 2); mix.humps *= Math.exp(-dt * 2); rollAll += (1.2 - rollAll) * (1 - Math.exp(-dt * .7)); eyes = Math.max(0, eyes - dt / 3.5); jawWant = 24; if (speed <= .05 && since > 1) { state = 'dead' } }
      else { speed += clamp(want - speed, -6 * dt, 4 * dt); for (const k of ['under', 'surface', 'humps'] as const) mix[k] += ((how === k ? 1 : 0) - mix[k]) * (1 - Math.exp(-dt * .9)) }
      // where the head turns to
      let aim_ = heading; const weave = .42 * Math.sin(trail[trail.length - 1].d * .17) * (state === 'run' ? 1 : 0); if (typeof way === 'function') aim_ = way(clock, J); else if (way?.length) { const p = way[at % way.length]; aim_ = Math.atan2(J.x - p.x, J.z - p.z); if (Math.hypot(p.x - J.x, p.z - J.z) < Math.max(6, speed)) at++ }
      // the shore: from 5 m before it the way bends back to the open lake
      { const look = 6 + speed * 1.6, px = J.x - Math.sin(heading) * look, pz = J.z - Math.cos(heading) * look, over = Math.max(SHORE.x0 - px, px - SHORE.x1, SHORE.z0 - pz, pz - SHORE.z1); if (over > 0 && state === 'run') aim_ = Math.atan2(J.x - (SHORE.x0 + SHORE.x1) / 2, J.z - (SHORE.z0 + SHORE.z1) / 2) }
      const most = Math.min(.8, .14 + speed * .055), d = Math.atan2(Math.sin(aim_ - heading), Math.cos(aim_ - heading))
      heading += (turn ? -turn * most * 1.75 : state === 'die' ? 0 : clamp(d * 1.4, -most, most)) * dt; const swung = heading + weave * smooth(0, 6, speed)
      // it winds as it goes
      const x = clamp(J.x - Math.sin(swung) * speed * dt, SHORE.x0, SHORE.x1), z = clamp(J.z - Math.cos(swung) * speed * dt, SHORE.z0, SHORE.z1), l = trail[trail.length - 1], dd = Math.hypot(x - l.x, z - l.z), prev = trail[trail.length - 2]
      J.x = x; J.z = z; if (Math.hypot(x - prev.x, z - prev.z) > .4) trail.push({ x, z, d: l.d + dd }); else { l.x = x; l.z = z; l.d = prev.d + Math.hypot(x - prev.x, z - prev.z) } if (trail.length > 900) trail.splice(0, 300)
      const dNow = trail[trail.length - 1].d; let wantY = yAt(HL, dNow) + .25 * mix.surface; if (state === 'die') wantY = level + 1.15
      J.y += (wantY - J.y) * (1 - Math.exp(-dt * 5))
      behind(3.5, tmp); F.set(J.x - tmp.x, 0, J.z - tmp.z).normalize(); let pitch = Math.atan((J.y - yAt(HL + 4, dNow - 4)) / 4) * .7; if (state === 'die') pitch = -.2 * smooth(0, 1.2, since) - .0; if (act?.kind === 'rear') pitch += .42 * rearUp(act.t); F.y = Math.tan(clamp(pitch, -.8, .8)); F.normalize()
      facing = swung
      n = 0; const rz = { x: 0, z: 0 }; for (let u = .5, k = 0; k < 190; u += .5, k++) { const s = HL + u; behind(u, tmp); const o = side(s); if (o) { behind(u + .6, tmp2); const dx = tmp.x - tmp2.x, dz = tmp.z - tmp2.z, m = Math.hypot(dx, dz) || 1; rz.x = -dz / m * o; rz.z = dx / m * o } else rz.x = rz.z = 0; let y = yAt(s, tmp.d); if (state === 'die') y = Math.min(y, level + P.bottom(s) * .72); add(tmp.x + rz.x, y + (J.y - yAt(HL, dNow)) * (1 - smooth(0, 9, u)) + lift(s), tmp.z + rz.z) }
      const j0 = J.y; J.y += lift(HL); lay(); J.y = j0
    } else if (state === 'dead') { return false
    } else if (state !== 'off') {
      const f = fwd(q1)
      if (state === 'burst') { if (since < .5) { effects.heave(since / .5); J.set(hole.x, level - 7, hole.z); F.set(0, 1, 0) } else { if (!risen) { risen = true; effects.loose(); erupt(hole.x, hole.z, 3.2, 1.4); effects.openHole(hole.x, hole.z, 4.6); wet = 1 } const t = (since - .5) / .55, k = t < 1 ? 1 - (1 - t) ** 3 : 1; J.set(hole.x + f.x * 2.5 * k, level - 7 + 18 * k, hole.z + f.z * 2.5 * k); F.set(f.x * k * k, 1 - .9 * k * k, f.z * k * k).normalize(); JV.set(0, 0, 0); jawWant = 46; if (since < 2.2) { for (let i = 0; i < 90 * dt; i++) { const s = 6 + Math.random() * 10; world((Math.random() - .5) * 2.4, (Math.random() - .5) * 2.4, s, q2); if (q2.y > level + 1) effects.fly(Math.random() < .5 ? 'sheet' : 'powder', q2, q3.set((Math.random() - .5) * 2, -1, (Math.random() - .5) * 2), { n: 1, spread: .6, size: .35, life: 1.1 }) } } if (t > 1.15) { change('loom', 0); api.hiss(J) } } }
      else if (state === 'loom' || state === 'strike' || state === 'grab') {
        const sway = Math.sin(clock * .62), h = 10.2 + .8 * Math.sin(clock * 1.1); loomAt.set(hole.x + f.x * 5 - f.z * sway * 2.6, level + h, hole.z + f.z * 5 + f.x * sway * 2.6)
        const head = Math.sin(clock * .9 + 1) * .5; gf.set(f.x - f.z * head, -.62 + .1 * Math.sin(clock * 1.7), f.z + f.x * head).normalize()
        if (state === 'loom') { goal.copy(loomAt); spring(J, JV, goal, 9, dt); F.lerp(gf, 1 - Math.exp(-dt * 4)).normalize(); jawWant = 14 + 12 * Math.max(0, Math.sin(clock * .8)) ** 3; if (Math.random() < dt * 2.5) { world(0, info.mouth[1], info.mouth[2], q2); effects.fly('mist', q2, q3.copy(F).multiplyScalar(4), { n: 3, spread: .6, size: .45, life: 1.6 }) } }
        else { const t = since * rate, T1 = .45, T2 = .61; const tg = target!(); if (!bitten) { aim.copy(tg); from.set(hole.x, level + 7, hole.z); gf.copy(tg).sub(from).normalize() }
          const contact = q2.copy(aim).addScaledVector(gf, -(HL - info.grip[2])); contact.y = Math.max(contact.y, level + 1.2)
          if (t < T1) { const back = fwd(q3); goal.copy(loomAt).addScaledVector(back, -3.5); goal.y += 1.2; spring(J, JV, goal, 40, dt); fromF.copy(gf).lerp(F, .2); F.lerp(gf, 1 - Math.exp(-dt * 8)).normalize(); jawWant = 50; fromStrike.copy(J) }
          else if (t < T2) { const k = ((t - T1) / (T2 - T1)) ** 2; J.lerpVectors(fromStrike, contact, k); F.copy(gf); JV.set(0, 0, 0); jawWant = 50 }
          else if (!bitten) { bitten = true; jerk = -1; J.copy(contact); F.copy(gf); jawWant = grabbing ? 15 : 3; jawV = -900; world(0, info.grip[1], info.grip[2], q3); api.snap(q3.copy(aim)); if (aim.y < level + 3.5) { api.slam(aim, 1); effects.cracks(aim.x, aim.z, 6); erupt(aim.x, aim.z, 1.6, .45 * api.debris) } fromStrike.copy(contact) }
          else if (!grabbing && state === 'strike') { // teeth caught in the ice: it wrenches left and right, then tears free
            const e = since - T2 / rate, k = Math.floor(e * 3), u = e * 3 - k, side = k % 2 ? 1 : -1, pull = smooth(0, .18, u) * smooth(1, .35, u) * smooth(0, .25, e), yaw = side * pull * .2, c = Math.cos(yaw), s = Math.sin(yaw)
            F.set(gf.x * c + gf.z * s, gf.y + .1 * pull, gf.z * c - gf.x * s).normalize(); J.copy(contact).addScaledVector(q3.set(-gf.z, 0, gf.x).normalize(), side * pull * .35).addScaledVector(gf, -.2 * pull); J.y += .22 * pull - Math.max(0, aim.y - level - .2) * smooth(0, .12, e) /* down into the ice, whatever it was aimed at */; JV.set(0, 0, 0); jawWant = 6 + 8 * pull
            if (k !== jerk && e > .1) { jerk = k; effects.fly('powder', aim, q3.set(0, 2.5, 0), { n: Math.round(10 * api.debris), spread: 1.6, size: .5, life: .9 }); for (let i = 0; i < 14; i++) { const a = Math.random() * 6.283; effects.throwSlab(aim.x + Math.cos(a), level + .15, aim.z + Math.sin(a), q3.set(Math.cos(a) * 2.5, 2 + Math.random() * 3, Math.sin(a) * 2.5), .05 + Math.random() ** 2 * .3) } }
            if (e >= api.stuck) tear() }
          else if (t < T2 + .3) { J.copy(contact) }
          else if (!grabbing) { /* torn free */ }
          else { state = 'grab'; const e = t - T2 - .3; goal.copy(loomAt); spring(J, JV, goal, 14, dt); const shake = Math.sin(e * 22) * .55 * smooth(.3, .8, e) * smooth(2.4, 1.8, e); F.lerp(q3.set(f.x - f.z * shake, -.25 + .3 * Math.abs(shake), f.z + f.x * shake), 1 - Math.exp(-dt * 25)).normalize(); jawWant = 15; if (e > 2.4) { grabbing = false; change('loom', 0); jawWant = 40 } } }
      } else if (state === 'sink') { goal.set(hole.x + f.x * .5, level - 9, hole.z + f.z * .5); spring(J, JV, goal, 5, dt); gf.set(f.x * .3, -1 + clamp((J.y - level) / 9, 0, 1) * 1.3, f.z * .3).normalize(); F.lerp(gf, 1 - Math.exp(-dt * 3)).normalize(); jawWant = 5; if (since > .3 && since - dt <= .3) effects.fly('sheet', hole, q3.set(0, 3, 0), { n: 30, spread: 3, size: 1 })
        if (J.y < level - 6.5) { reseed(J.x, J.z, facing); heading = facing; mix.under = 1; mix.surface = mix.humps = 0; depth = 1.2; want = speed = 4; way = null; how = 'under'; change('run', 1.5) } }
      column(); lay()
    }
    return true
  }
  const fromStrike = new THREE.Vector3; let dieFall = -1, jerk = -1
  /** out of the ice, with what was stuck to the teeth */ const tear = () => { erupt(aim.x, aim.z, 1.8, .5); change('loom', 0); JV.set(0, 6, 0); jawWant = 38; api.hiss(J) }
  /** dies standing: the whole length comes down on the ice */

  const api: WyrmApi = {
    on: false, length: LENGTH, get state() { return api.on ? state : 'off' }, view: null,
    head: new THREE.Vector3, mouth: new THREE.Vector3, grip: new THREE.Vector3, hornL: new THREE.Vector3, hornR: new THREE.Vector3,
    channel: effects.cuts, holes: effects.holes, openWater: (x, z) => effects.wet(x, z),
    snap: () => {}, slam: () => {}, warn: () => {}, hiss: () => {}, broke: () => {},
    seat(s, sd, out) { const bs = info.crown + clamp(s, 0, 45), h = P.top(bs) + .04, x = sd; world(x, h, bs, out.at); world(x, h, bs, out.vel, 3); out.vel.subVectors(out.at, out.vel).divideScalar(Math.max(dtLast, 1e-3)); const i = clamp(Math.round(bs / DS), 0, M - 1) * 3; out.along.set(T[i], T[i + 1], T[i + 2]); const f = bs / DS, k = clamp(Math.floor(f), 0, M - 2), w = f - k; out.along.set(T[k * 3] * (1 - w) + T[k * 3 + 3] * w, T[k * 3 + 1] * (1 - w) + T[k * 3 + 4] * w, T[k * 3 + 2] * (1 - w) + T[k * 3 + 5] * w).normalize(); out.up.set(U[k * 3] * (1 - w) + U[k * 3 + 3] * w, U[k * 3 + 1] * (1 - w) + U[k * 3 + 4] * w, U[k * 3 + 2] * (1 - w) + U[k * 3 + 5] * w).addScaledVector(out.along, -out.up.dot(out.along)).normalize(); out.right.crossVectors(out.along, out.up); return out },
    lies(step = 1.1, low = 99) { const l: [number, number, number, number][] = [], c = new THREE.Vector3; for (let s = 1; s < LENGTH - 2; s += step) { world(0, 0, s, c); const r = Math.max(.35, (P.a(s) + P.top(s)) / 2); if (c.y + r > level + .15 && c.y - r < level + low) l.push([c.x, c.z, r, Math.max(.2, c.y + r - level)]) } return l },
    near(p) { let bs = 0, bd = 1e9; for (let s = 0; s <= 45; s += .5) { world(0, P.top(info.crown + s), info.crown + s, V); const d = V.distanceToSquared(p); if (d < bd) { bd = d; bs = s } } return { s: bs, d: Math.sqrt(bd) } },
    run(w, v, h) { if (state !== 'run') { if (state === 'off') { const start = Array.isArray(w) && w.length ? w[0] : null; if (start) { const nx = w instanceof Array && w.length > 1 ? w[1] : start; heading = Math.atan2(start.x - nx.x, start.z - nx.z); J.set(start.x, level - 4, start.z); at = 1 } reseed(J.x, J.z, heading); mix.under = h === 'under' ? 1 : 0; mix.surface = h === 'surface' ? 1 : 0; mix.humps = h === 'humps' ? 1 : 0; J.y = yAt(HL, trail[trail.length - 1].d); speed = v; change('run', 0); jumped = true } else change('run', 1.2) } if (w !== way) { way = w; if (Array.isArray(w) && w.length && at >= w.length) at = 0 } want = v; how = h; rollAll = 0; eyes = 1; api.on = true },
    swim(w, v, d = 1.2) { depth = d; api.run(Array.isArray(w) ? w : [w], v, 'under') },
    steer(t) { turn = clamp(t, -1, 1); turnLeft = .12 },
    thrash(kind, k) { if (act) return; act = { kind, t: 0, k: clamp(k, 0, 1) }; api.warn(kind, .5) },
    rear() { if (!act) act = { kind: 'rear', t: 0, k: 1 } },
    crown(k) { u.uWound.value.w = clamp(k, 0, 3) },
    burst(x, z, t) { api.on = true; x = clamp(x, SHORE.x0, SHORE.x1); z = clamp(z, SHORE.z0, SHORE.z1); hole.set(x, level, z); facing = t; J.set(x, level - 7, z); F.set(0, 1, 0); JV.set(0, 0, 0); risen = false; act = null; rollAll = 0; eyes = 1; change('burst', 0); jumped = true; effects.cracks(x, z, 10); effects.cracks(x, z, 6); effects.cracks(x, z, 4); effects.lifted(x, z, 4) },
    stuck: 1.7,
    loom() { if (state === 'strike' || state === 'grab') return; if (state !== 'loom') { hole.set(J.x, level, J.z); change('loom') } },
    strike(tg, v = 1) { if (state !== 'loom') return; target = tg; rate = v; grabbing = false; bitten = false; change('strike', 0) },
    grab(tg, v = 1) { if (state !== 'loom') return; target = tg; rate = v; grabbing = true; bitten = false; change('strike', 0) },
    recoil(d, k) { if (state === 'strike' && bitten && !grabbing) tear(); JV.addScaledVector(d, 7 * k); F.addScaledVector(d, -.25 * k).normalize(); jawWant = 40; jawV += 300 * k; if (state === 'run') heading += (Math.random() - .5) * .2 * k },
    sink() { if (state === 'loom' || state === 'strike' || state === 'grab') { change('sink', 0) } else if (state === 'run') { how = 'under' } },
    die() { if (state === 'die' || state === 'dead' || state === 'off') return; act = null; if (state === 'run') { speed = Math.max(speed, 3); dieV = speed * speed / 80; change('die', 0) } else { /* standing: it falls forward, the whole length on the ice */ const f = fwd(q1); reseed(hole.x + f.x * 20, hole.z + f.z * 20, facing); heading = facing; speed = 2.5; dieV = .5; J.x = hole.x + f.x * 20; J.z = hole.z + f.z * 20; J.y = level + 1.15; mix.surface = 1; mix.under = mix.humps = 0; change('die', 1.5); setTimeout(() => {}, 0); dieFall = 0 } },
    reset() { api.gashes.length = 0; api.glare = api.debris = 1; api.gleam = 0; api.on = false; state = 'off'; wrote = false; way = null; speed = want = 0; wet = 0; act = null; rollAll = 0; eyes = 1; u.uWound.value.w = 0; for (const c of u.uCuts.value) c.set(0, 0, 0, 0); effects.reset() },
    skin(from) { if (!api.on || state === 'off') return []; const best: ({ d: number; at: THREE.Vector3; out: THREE.Vector3; s: number; key: number[] } | null)[] = [null, null, null, null, null, null], p = new THREE.Vector3, c = new THREE.Vector3
      for (let s = .8; s < 40; s += s < 14 ? .3 : .8) { world(0, 0, s, c); const r = P.a(s) + P.top(s); if (c.y - r > from.y + 2.2 || c.y + r < from.y + .4 || Math.hypot(c.x - from.x, c.z - from.z) > 7) continue; for (let i = 0; i < 20; i++) { const t = i / 20 * 6.2832, sn = Math.sin(t); const kx = P.a(s) * Math.cos(t), ky = (sn > 0 ? P.top(s) : P.bottom(s)) * sn; world(kx, ky, s, p); const y = p.y - from.y; if (y < .45 || y > 2.15) continue; const k = Math.min(5, Math.floor((y - .45) / .284)), d = Math.hypot(p.x - from.x, p.z - from.z), b = best[k]; if (!b || d < b.d) best[k] = { d, at: p.clone(), out: p.clone().sub(c).normalize(), s, key: [kx, ky, s] } } }
      return best.filter(b => !!b).map(b => ({ at: b!.at, out: b!.out, part: b!.s < HL ? 'head' as const : b!.s < 14 ? 'neck' as const : 'body' as const, key: b!.key })) },
    follow(k, at, out) { world(0, 0, k[2], out); world(k[0], k[1], k[2], at); out.subVectors(at, out).normalize() }, glare: 1, gleam: 0, debris: 1, gashes: [], gash(key, r) { u.uCuts.value[cuts++ % 6].set(key[0], key[1], key[2], r); api.gashes.push({ key, r, t: ctx.time }); if (api.gashes.length > 6) api.gashes.shift() },
    cut(p, q, fat) { if (!api.on) return null; const d = q2.subVectors(q, p), l2 = Math.max(1e-6, d.lengthSq()); let best = 1e9, bs = -1; const c = new THREE.Vector3, hit = new THREE.Vector3
      for (let s = 1; s < 60; s += .8) { const r = (P.a(s) + P.top(s)) / 2 * (s < 3 ? .65 : 1); world(0, 0, s, c); const t = clamp(q3.subVectors(c, p).dot(d) / l2, 0, 1); hit.copy(p).addScaledVector(d, t); if (hit.distanceTo(c) < r + fat && t < best) { best = t; bs = s } }
      if (bs < 0) return null; const at_ = new THREE.Vector3().copy(p).addScaledVector(d, best); world(0, 0, bs, c); const o = at_.clone().sub(c).normalize(); at_.copy(c).addScaledVector(o, (P.a(bs) + P.top(bs)) / 2)
      // the wound stays where it was made, in the resting body
      const i = clamp(Math.round(bs / DS), 0, M - 1) * 3, tx = T[i], ty = T[i + 1], tz = T[i + 2], ux = U[i], uy = U[i + 1], uz = U[i + 2], x = o.x * (ty * uz - tz * uy) + o.y * (tz * ux - tx * uz) + o.z * (tx * uy - ty * ux), y = o.x * ux + o.y * uy + o.z * uz, rr = (P.a(bs) + P.top(bs)) / 2; u.uCuts.value[cuts++ % 6].set(x * rr, y * rr, bs, .3)
      return { at: at_, out: o, part: bs < HL ? 'head' : bs < 14 ? 'neck' : 'body' } },
  }
  let cuts = 0, dtLast = 1 / 60
  const seat: Seat = { at: new THREE.Vector3, up: new THREE.Vector3, along: new THREE.Vector3, right: new THREE.Vector3, vel: new THREE.Vector3 }, shade = new Float32Array(effects.SHADE * 4)

  const update = (dt: number) => {
    effects.update(dt)
    if (api.on && state !== 'off' && dt > 0) { dtLast = dt
      if (step(dt)) {
        if (blend < 1) { blend = Math.min(1, blend + dt / blendT); const k = ease(blend); for (let i = 0; i < M * 3; i++) C[i] = snap[i] + (C[i] - snap[i]) * k; if (dieFall >= 0 && blend >= 1) { dieFall = -1; world(0, 0, 6, q2); erupt(q2.x, q2.z, 3, .8); api.slam(q2, 1) } }
        frames(); store() }
      else rows.copyWithin(M * 3 * 4, 0, M * 3 * 4), tex.needsUpdate = true
      // jaw, eyes, the wet shine
      for (let t = dt; t > 0; t -= .016) { const h = Math.min(t, .016); jawV += ((jawWant - jaw) * 260 - jawV * 26) * h; jaw = clamp(jaw + jawV * h, 0, 52) } const was = u.uHinge.value.z; u.uHinge.value.w = was; u.uHinge.value.z = (jaw - info.jaw.rest) * Math.PI / 180
      u.uLook.value.set(wet, eyes * api.glare, 0, api.gleam)
      // blur: the head seen from outside only 55 % of it; but who sits on the back moves with it, and there the whole way of the body must be given or it does not cancel the way of his eye
      wash(dt)
      world(0, 0, 3, api.head); world(0, info.mouth[1], info.mouth[2], api.mouth); world(0, info.grip[1], info.grip[2], api.grip); world(-info.hornGrip[0], info.hornGrip[1], info.hornGrip[2], api.hornL); world(info.hornGrip[0], info.hornGrip[1], info.hornGrip[2], api.hornR)
      // the shape under the ice
      for (let i = 0; i < effects.SHADE; i++) { const s = 1 + i * (LENGTH - 6) / (effects.SHADE - 1), k = Math.round(s / DS) * 3, under = level - (C[k + 1] + P.top(s) * .4); shade[i * 4] = C[k]; shade[i * 4 + 1] = C[k + 2]; shade[i * 4 + 2] = P.a(s); shade[i * 4 + 3] = smooth(-.2, .5, under) * smooth(7, 2.5, under) }
      effects.shadow(shade)
      // boxes for what is seen
      for (const p of pieces) { p.box.makeEmpty(); const a = clamp(Math.floor(p.from / DS), 0, M - 1), b = clamp(Math.ceil(p.to / DS), 0, M - 1); for (let i = a; i <= b; i += 2) p.box.expandByPoint(V.fromArray(C, i * 3)); p.box.expandByPoint(V.fromArray(C, b * 3)); p.box.expandByScalar(p.head ? 4 : 3.6) }
    }
    const v = api.view; if (v) { const c = ctx.camera; if (v.ride) { api.seat(v.ride[0], v.ride[1], seat); c.position.copy(seat.at).addScaledVector(seat.up, v.ride[2]); v.look.copy(c.position).addScaledVector(seat.along, 10).addScaledVector(seat.up, -2.6) } else c.position.copy(v.p); c.lookAt(v.look); if (v.fov && c.fov !== v.fov) { c.fov = v.fov; c.updateProjectionMatrix() } }
    u.uSp.value.z = 1 - .45 * smooth(3, 7, api.near(ctx.camera.position).d)
  }

  const prepare = (pass: Pass) => { const far = ctx.quality.detail; for (const p of pieces) { const on = api.on && state !== 'off' && (pass.kind === 'shadowAll' ? false : pass.frustum.intersectsBox(p.box)); let g = p.geo[p.geo.length - 1]
        if (on && pass.kind === 'main') { const d = p.box.distanceToPoint(pass.eye); g = p.geo[d < p.swap[0] * far ? 0 : p.swap.length > 1 && d < p.swap[1] * far ? 1 : p.geo.length - 1] } else if (p.head) g = p.geo[1]
        for (const m of p.meshes) { m.visible = on; if (on && m.geometry !== g) m.geometry = g } } }
  return { api, update, prepare }
}
