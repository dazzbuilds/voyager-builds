import * as THREE from 'three'
/* The wyrm's body, built by code. Rest space of every point: x = to its right, y = up from the axis, s = metres behind the snout tip (the shader lays s along the spine).
   Sizes: 70 m long, head 5.6 m, neck at the cut 2.6 m, thickest 3.2 m, the last 25 m taper into a finned tail. */
export const LENGTH = 70
export interface Head { cut: number; a: number; top: number; bottom: number; crown: number; walk: [number, number][] }
const lerp = (s: number, t: [number, number][]) => { if (s <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (s < t[i][0]) { const [a, x] = t[i - 1], [b, y] = t[i], k = (s - a) / (b - a); return x + (y - x) * k * k * (3 - 2 * k) } return t[t.length - 1][1] }
export function profile(h: Head) {
  const A: [number, number][] = [[h.cut, h.a], [16, 1.47], [24, 1.6], [38, 1.6], [46, 1.4], [55, .88], [63, .45], [68, .18], [LENGTH, .03]], T: [number, number][] = [...h.walk.filter(q => q[0] < h.cut - .2), [h.cut, h.top], [16, 1.45], [24, 1.56], [38, 1.54], [46, 1.34], [55, .86], [63, .45], [68, .19], [LENGTH, .03]], B: [number, number][] = [[h.cut, h.bottom], [16, 1.46], [24, 1.6], [38, 1.58], [46, 1.36], [55, .84], [63, .42], [68, .17], [LENGTH, .03]]
  return { a: (s: number) => lerp(s, A), top: (s: number) => lerp(s, T), bottom: (s: number) => lerp(s, B) }
}
export type Profile = ReturnType<typeof profile>
/** point of the round at angle th from the top (+ = right side): flat on top so that one can stand there */
export function round(P: Profile, s: number, th: number, out: number[] = [0, 0]) { const c = Math.cos(th), n = Math.sin(th), e = c > 0 ? 2 / (2 + 1.3 * c) : 2 / 2.3; out[0] = P.a(s) * Math.sign(n) * Math.abs(n) ** e; out[1] = (c > 0 ? P.top(s) : P.bottom(s)) * Math.sign(c) * Math.abs(c) ** e; return out }

/** height of the skin over the axis at x metres to the right of the middle of the back: the same round as above, asked the other way */
export function over(P: Profile, s: number, x: number) { const q = Math.min(.995, Math.abs(x) / P.a(s)); let c = 1; for (let i = 0; i < 7; i++) { const n = q ** ((2 + 1.3 * c) / 2); c = Math.sqrt(Math.max(1e-4, 1 - n * n)) } return P.top(s) * c ** (2 / (2 + 1.3 * c)) }

/* kinds (k.x): 0 skin of the tube, 1 scale, 2 ice spine, 3 fin, 4 wood, 5 iron, 6 horn, 7 belly plate */
export class Mesh {
  p: number[] = []; n: number[] = []; uv: number[] = []; k: number[] = []; i: number[] = []
  v(x: number, y: number, s: number, u = 0, w = 0, kind = 0, rand = 0, edge = 0, ao = 1) { this.p.push(x, y, s); this.n.push(0, 0, 0); this.uv.push(u, w); this.k.push(kind, rand, edge, ao); return this.p.length / 3 - 1 }
  tri(a: number, b: number, c: number) { this.i.push(a, b, c) }
  quad(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d) }
  geometry() {
    const { p, n, i } = this
    for (let t = 0; t < i.length; t += 3) { const a = i[t] * 3, b = i[t + 1] * 3, c = i[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z } }
    for (let q = 0; q < n.length; q += 3) { const l = Math.hypot(n[q], n[q + 1], n[q + 2]) || 1; n[q] /= l; n[q + 1] /= l; n[q + 2] /= l }
    const g = new THREE.BufferGeometry; g.setAttribute('p', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('n', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('k', new THREE.Float32BufferAttribute(this.k, 4)); g.setAttribute('jw', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3), 1)); g.setIndex(i); g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); return g
  }
}
/* seen from outside, with x right, y up, s backward (= +z of a game mesh): counter-clockwise */
let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
/** metres of skin per picture of the neck: along, around */ export const TILE = [3.0, 2.0]
const uvAt = (s: number, th: number, P: Profile): [number, number] => [s / TILE[0], th * (P.a(s) + P.top(s)) / 2 / TILE[1]]

function tube(m: Mesh, P: Profile, from: number, to: number, ds: number, sides: number, shrink: number) {
  const rows = Math.max(1, Math.ceil((to - from) / ds)), o = [0, 0]; let first = m.p.length / 3
  for (let r = 0; r <= rows; r++) { const s = from + (to - from) * r / rows; for (let j = 0; j <= sides; j++) { const th = (j / sides) * Math.PI * 2 - Math.PI; round(P, s, th, o); const f = 1 - shrink; const [u, w] = uvAt(s, th, P); m.v(o[0] * f, o[1] * f, s, u, w, Math.abs(th) > 2.05 ? 7 : 0, rnd(), 0, .9) } }
  for (let r = 0; r < rows; r++) for (let j = 0; j < sides; j++) { const a = first + r * (sides + 1) + j, b = a + sides + 1; m.quad(a, a + 1, b + 1, b) }
}
/** one thick keeled scale lying on the round; its root under the one in front, its tip free */
function scale(m: Mesh, P: Profile, s: number, th: number, L: number, W: number, lift: number, keel: number, kind: number, rand: number) {
  const R = Math.max(.15, (P.a(s) + P.top(s)) / 2), o = [0, 0], q = [0, 0], c = uvAt(s, th, P)
  const at = (u: number, v: number, h: number, edge: number, ao: number) => { const t = th + v / R; round(P, s + u, t, o); round(P, s + u, t + .02, q); let nx = q[1] - o[1], ny = -(q[0] - o[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; if (nx * o[0] + ny * o[1] < 0) { nx = -nx; ny = -ny } return m.v(o[0] + nx * h, o[1] + ny * h, s + u, c[0] + u / TILE[0], c[1] + v / TILE[1], kind, rand, edge, ao) }
  const f = at(-.55 * L, 0, -.012, 0, .35), l = at(-.16 * L, -.52 * W, .004, .25, .5), r = at(-.16 * L, .52 * W, .004, .25, .5), bl = at(.3 * L, -.34 * W, lift * .6, .75, .85), br = at(.3 * L, .34 * W, lift * .6, .75, .85), tip = at(.62 * L, 0, lift, 1, 1), k0 = at(-.2 * L, 0, lift * .45 + keel * .6, 0, .9), k1 = at(.2 * L, 0, lift * .8 + keel, .1, 1)
  const dl = at(.3 * L, -.33 * W, -.02, .6, .25), dr = at(.3 * L, .33 * W, -.02, .6, .25), dt = at(.57 * L, 0, -.015, .8, .25)
  // around = +th, backward = +s
  m.tri(f, k0, l); m.tri(f, r, k0); m.tri(l, k0, k1); m.tri(l, k1, bl); m.tri(r, k1, k0); m.tri(r, br, k1); m.tri(bl, k1, tip); m.tri(k1, br, tip)
  m.quad(bl, tip, dt, dl); m.quad(tip, br, dr, dt)
}
function plate(m: Mesh, P: Profile, s: number, L: number, sides: number) {
  const o = [0, 0], first = m.p.length / 3, rand = rnd(), rows: [number, number, number, number][] = [[-.5 * L, -.015, 0, .35], [-.15 * L, .035, .1, .85], [.42 * L, .085, .6, 1], [.55 * L, .06, 1, 1], [.52 * L, -.02, .7, .25]]
  for (const [u, h, edge, ao] of rows) for (let j = 0; j <= sides; j++) { const th = 1.98 + (Math.PI * 2 - 3.96) * j / sides, side = Math.min(1, Math.min(j, sides - j) / 2); round(P, s + u, th, o); const l = Math.hypot(o[0], o[1]) || 1, H = h * side, [a, b] = uvAt(s + u, th > Math.PI ? th - Math.PI * 2 : th, P); m.v(o[0] * (1 + H / l), o[1] * (1 + H / l), s + u + (1 - side) * .1, a, b, 7, rand, edge, ao) }
  for (let r = 0; r < rows.length - 1; r++) for (let j = 0; j < sides; j++) { const a = first + r * (sides + 1) + j, b = a + sides + 1; m.quad(a, a + 1, b + 1, b) }
}
/** a curved blade: root x, y, s; goes up by H, back by `back`, sideways by `out` */
export function spike(m: Mesh, x: number, y: number, s: number, H: number, back: number, out: number, len: number, wide: number, kind: number, rings = 6, sides = 7) {
  const first = m.p.length / 3, rand = rnd(); if (kind === 2) { back *= .6 + .9 * rand; out *= .5 + 1.2 * rnd(); wide *= .75 + .7 * rnd() }
  for (let r = 0; r < rings; r++) { const t = r / rings, w = (1 - t) ** (kind === 6 ? .65 : .8), cx = x + out * t * t + out * .3 * t, cy = y - .12 + (H + .12) * t, cs = s + back * t * t * (kind === 6 ? 1 : .9) + back * .12 * t
    for (let j = 0; j <= sides; j++) { const a = j / sides * Math.PI * 2, rough = 1 + (rnd() - .5) * (j === sides ? 0 : kind === 2 ? .75 : .22); m.v(cx + Math.cos(a) * wide * w * rough, cy, cs - Math.sin(a) * len * w * rough * .5, j / sides * .5, t * H, kind, rand, t, .45 + .55 * Math.min(1, t * 2.5)) } }
  const tip = m.v(x + out * 1.3, y + H, s + back * 1.02, .25, H, kind, rand, 1, 1)
  for (let r = 0; r < rings - 1; r++) for (let j = 0; j < sides; j++) { const a = first + r * (sides + 1) + j, b = a + sides + 1; m.quad(a, a + 1, b + 1, b) }
  for (let j = 0; j < sides; j++) { const a = first + (rings - 1) * (sides + 1) + j; m.tri(a, a + 1, tip) }
  return { first, rings, sides }
}
/** a shaft stuck into the flesh, with a rusty socket; broken or with its barbed end */
function spear(m: Mesh, x: number, y: number, s: number, dx: number, dy: number, ds: number, len: number) {
  const d = new THREE.Vector3(dx, dy, -ds).normalize(), a = new THREE.Vector3(0, 1, 0).cross(d).normalize(), b = d.clone().cross(a), o = new THREE.Vector3(x, y, -s)
  const stick = (from: number, to: number, r0: number, r1: number, kind: number, jag: number) => { const first = m.p.length / 3; for (let e = 0; e < 2; e++) for (let j = 0; j <= 7; j++) { const q = j / 7 * 6.283, r = e ? r1 : r0, l = (e ? to : from) + (e ? (j % 2) * jag : 0), c = o.clone().addScaledVector(d, l).addScaledVector(a, Math.cos(q) * r).addScaledVector(b, Math.sin(q) * r); m.v(c.x, c.y, -c.z, j / 7, l, kind, .5, 0, .9) } for (let j = 0; j < 7; j++) m.quad(first + j, first + j + 1, first + j + 9, first + j + 8); const mid = o.clone().addScaledVector(d, to), t = m.v(mid.x, mid.y, -mid.z, .5, to, kind, .5, 1, 1); for (let j = 0; j < 7; j++) m.tri(first + 8 + j, first + 9 + j, t) }
  stick(-.3, len, .045, .038, 4, .12); stick(-.05, .28, .075, .055, 5, 0)
}
/** a big spine of the two rows: s = metres behind the snout, key = its foot on the skin [x, y, s], hold = where a hand closes round it, on the ice of the side towards the middle of the back, h = height */
export interface Spine { s: number; side: -1 | 1; key: number[]; hold: number[]; h: number }
export interface Extras { horns: { x: number; y: number; s: number; h: number; back: number; out: number; wide: number }[] }
/** chunks of the body, each in two stages of detail; [from, to] in s */
export function body(h: Head, P: Profile, extras: Extras) {
  seed = 9
  const start = h.cut - .35, chunks: { from: number; to: number; near: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = [], C = 8, o = [0, 0]
  const rows: number[] = []; for (let s = start + .2; s < 66;) { rows.push(s); s += Math.max(.14, .31 * P.a(s) / 1.6) }
  const spines: [number, number, number, number, number][] = []; for (const side of [-1, 1]) for (let s = h.cut + (side > 0 ? .4 : 0); s < 66;) { const f = P.a(s) / 1.6, H = (.5 + .7 * rnd() ** 1.4) * Math.min(1, f * 1.15); spines.push([side, s, H, .42 + .2 * rnd(), rnd()]); s += (.62 + .55 * rnd()) * Math.max(.5, f) }
  const held: Spine[] = []
  for (let from = start; from < LENGTH - .5; from += C) { const to = Math.min(LENGTH, from + C), near = new Mesh, far = new Mesh
    tube(near, P, from, to, .4, 44, .03); tube(far, P, from, to, 1.0, 20, 0)
    rows.forEach((s, r) => { if (s < from || s >= to) return; const f = Math.max(.25, P.a(s) / 1.6), R = (P.a(s) + P.top(s)) / 2, W = .40 * f, span = 2.02, n = Math.max(4, Math.round(span * 2 * R / (W * .9)))
      for (let j = 0; j < n; j++) { const th = -span + (j + (r % 2 ? .75 : .25) + (rnd() - .5) * .14) * (span * 2 / n); round(P, s, th, o); const walk = Math.abs(o[0]) < .72 && o[1] > 0, L = (.50 + .1 * rnd()) * f; scale(near, P, s, th, L, W * (.95 + .2 * rnd()), (walk ? .062 + .02 * rnd() : .095 + .04 * rnd()) * f, (walk ? .012 : .05) * f, 1, rnd()) } })
    for (let s = from + .3; s < Math.min(to, 63); s += Math.max(.3, .58 * P.a(s) / 1.6)) plate(near, P, s, .66 * Math.max(.45, P.a(s) / 1.6), 18)
    for (const [side, s, H, len, r] of spines) { if (s < from || s >= to) continue; const x = side * Math.min(.9 + .08 * r, P.a(s) * .62), th = side * Math.asin(Math.min(1, Math.abs(x / P.a(s)) ** 1.55)); round(P, s, th, o); const key = [o[0], o[1], s], g = spike(near, o[0], o[1], s, H, H * .62, side * H * .22, len, .11 + .04 * r, 2);
      // the hand: the ring of the mesh at that height, the point of it that looks to the middle
      { const up = Math.min(.40, .75 * H), t = Math.min((g.rings - 1.001) / g.rings, (up + .12) / (H + .12)) * g.rings, a = Math.floor(t), v = (ring: number, e: number) => { const q = g.first + ring * (g.sides + 1), j = side > 0 ? g.sides / 2 : 0, j0 = Math.floor(j), w = j - j0; return near.p[(q + j0) * 3 + e] * (1 - w) + near.p[(q + Math.min(g.sides, j0 + 1)) * 3 + e] * w }; held.push({ s, side: side as -1 | 1, key, hold: [0, 1, 2].map(e => v(a, e) * (1 - (t - a)) + v(a + 1, e) * (t - a)), h: H }) }
      spike(far, o[0], o[1], s, H, H * .62, side * H * .22, len, .13, 2, 3, 5)
      // smaller ones beside them, down the flank
      if (r > .35) { const t2 = side * (1.05 + .3 * r); round(P, s + .3, t2, o); spike(near, o[0], o[1], s + .3, .22 + .2 * r, .3, side * .22, .24, .07, 2, 4, 5) } }
    for (const m of [near, far]) { // the fins of the tail, above and below
      const f0 = Math.max(from, 55), f1 = Math.min(to, LENGTH); if (f1 > f0) for (const up of [1, -1]) { const n = Math.ceil((f1 - f0) / (m === near ? .35 : 1)), first = m.p.length / 3
        for (let i = 0; i <= n; i++) { const s = f0 + (f1 - f0) * i / n, t = (s - 55) / 15, H = 2.3 * Math.sin(Math.min(1, t) * Math.PI * .86) ** .8 * (up > 0 ? 1 : .7) * (.86 + .14 * Math.abs(Math.sin(s * 3.1))), base = (up > 0 ? P.top(s) : -P.bottom(s)) * .85; for (let j = 0; j <= 3; j++) m.v(Math.sin(s * 1.7) * .05 * j, base + up * H * j / 3, s + H * j / 3 * .7, s, j / 3, 3, .5, j / 3, 1) }
        for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = first + i * 4 + j, b = a + 4; m.quad(a, b, b + 1, a + 1) } } }
    // old weapons of those who tried
    for (const [s, th, len, lean] of [[11.5, .95, 1.5, .5], [17, -1.25, 1.9, -.3], [21.5, 1.35, 1.2, .8], [27, -.85, 1.6, .2], [29, 1.05, .9, -.6], [36, -1.4, 1.7, .4], [44, .7, 1.3, -.2]] as number[][]) if (s >= from && s < to) { round(P, s, th, o); spear(near, o[0], o[1], s, Math.sin(th), Math.cos(th) * .9 + .25, lean, len); spear(far, o[0], o[1], s, Math.sin(th), Math.cos(th) * .9 + .25, lean, len) }
    chunks.push({ from, to, near: near.geometry(), far: far.geometry() }) }
  // what the head's picture does not have: the two horns a man can hold
  const top = new Mesh; for (const q of extras.horns) for (const side of [-1, 1]) spike(top, side * q.x, q.y, q.s, q.h, q.back, side * q.out, q.wide * 2.2, q.wide, 6, 10, 9)
  return { chunks, top: top.geometry(), start, spines: held.sort((a, b) => a.s - b.s) }
}
