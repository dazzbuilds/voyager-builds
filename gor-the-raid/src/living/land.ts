import type { Solid, World } from '../core/types'
import { CEILING, free, RIBS, TRUNK, WAKE } from '../begin/place'
import { SITE, way } from '../core/site'
import { KINDS, type KindName } from '../behave/table'
import { tread } from '../touch/feet'
import { NUMBERS as Q } from './numbers'
import SIZES from './plants.json'
import { SIDE } from './timber'
import { gap, type Wood } from './wood'
/* M1. The land as an animal knows it: where a body fits through, how deep the water is, what hides a view, where food grows. One value per square metre.
   Leaves hide in three layers over the ground: low 0 to 1 m, middle 1 to 3 m, high 3 to 6 m. The numbers are the share of a view lost per metre of way through them. */
export type XZ = [number, number]
const sizes = SIZES as unknown as Record<string, [number, number]>
export const LAYERS = [1, 3, 6]
/** metres from its middle to the water under its bill, size (W10, site.ts) */ const SIP: Partial<Record<KindName, [number, number]>> = { edmonto: [4.5, 1], edmonto_young: [4.5, .462], trike: [2.35, .95], trike_young: [2.35, .6] }
/** R-rage: a young or thin tree, up to about 14 cm thick: a hunter of 8 t in his rush runs through it and it breaks. GUESS */
export const SOFT = .075
export const soft = (s: ArrayLike<number>) => s[2] <= SOFT && s[3] > 2.5
export class Land {
  readonly nx: number; readonly nz: number; readonly x0: number; readonly z0: number
  /** metres to the next trunk or thing too high to step over */ room: Float32Array
  /** the same, but only thick trunks count: what stops a hunter in his rush (R-rage) */ bole: Float32Array
  /** metres of water */ depth: Float32Array; /** rise per metre */ steep: Float32Array; high: Float32Array
  leaf: [Float32Array, Float32Array, Float32Array]
  /** low plants within reach of a large plant eater, 0 none .. 1 much */ food: Float32Array; sky: Float32Array
  /** which cells hang together for a large body; 0 = it does not fit */ part: Uint16Array
  /** 1 = the trodden way, two metres broad: the trail of the herds on which the visitor walks too */ trod: Uint8Array
  /** places everybody knows */ drink: XZ[] = []; hide: XZ[] = []; graze: XZ[] = []; crowns: [number, number, number][] = []; holes: XZ[] = []; sunny: XZ[] = []; logs: XZ[] = []; shore: XZ[] = []; /** open pale sand or mud at the water: small water birds feed here first */ flats: XZ[] = []

  /** metres of free height, 99 = open: under the fallen trunk of the beginning */ roof: Float32Array
  /** the edge of the water, every metre or so: where a snout reaches it, and which way one looks then */ bank: { x: number; z: number; turn: number }[] = []
  /** height without the small bumps, to know what is uphill */ soft: Float32Array
  /** the drinking place that is easiest to reach on foot from here (its number in `drink`, -1 none), and how far that is */ water: Int16Array; toWater: Float32Array
  private over: Solid[] = []
  /** lying wood, if it counts (?timber): the highest within reach of the feet on this square, 0 = none, and which way it lies */ wood: Wood | null = null; lies = new Float32Array(0); along: [Float32Array, Float32Array] = [this.lies, this.lies]
  timber(w: Wood) { const n = this.nx * this.nz; this.wood = w; this.lies = new Float32Array(n); this.along = [new Float32Array(n), new Float32Array(n)]; for (const p of w.pieces) { const R = p.r + SIDE + .8; for (let z = Math.min(p.az, p.bz) - R; z <= Math.max(p.az, p.bz) + R; z++) for (let x = Math.min(p.ax, p.bx) - R; x <= Math.max(p.ax, p.bx) + R; x++) { const k = this.cell(x, z); if (k < 0 || p.top <= this.lies[k] || gap(p, ...this.at(k)) > SIDE - .07) continue; this.lies[k] = p.top; this.along[0][k] = p.ux; this.along[1][k] = p.uz } } }

  /** begin = with E1's hollow under the roots (src/begin/place.ts) */
  constructor(public world: World, readonly begin = false) {
    const w = world, nx = this.nx = Math.floor(w.width), nz = this.nz = Math.floor(w.depth), n = nx * nz; this.x0 = w.x0; this.z0 = w.z0
    this.room = new Float32Array(n).fill(6); this.bole = new Float32Array(n).fill(6); this.depth = new Float32Array(n); this.steep = new Float32Array(n); this.high = new Float32Array(n); this.food = new Float32Array(n); this.sky = new Float32Array(n); this.part = new Uint16Array(n); this.trod = new Uint8Array(n); for (let u = 0; u < SITE.length; u += .6) { const [x, z] = way(u); for (const [p, q] of [[0, 0], [.8, 0], [-.8, 0], [0, .8], [0, -.8]]) { const k = this.cell(x + p, z + q); if (k >= 0) this.trod[k] = 1 } }; this.roof = new Float32Array(n).fill(99); this.soft = new Float32Array(n); this.water = new Int16Array(n).fill(-1); this.toWater = new Float32Array(n).fill(1e9)
    this.leaf = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const x = this.x0 + i + .5, z = this.z0 + j + .5, y = this.high[k] = w.height(x, z), p = w.water(x, z)
      this.depth[k] = p === null ? 0 : p - y; this.sky[k] = w.ground(x, z).sky
      this.steep[k] = Math.hypot(w.height(x + .7, z) - w.height(x - .7, z), w.height(x, z + .7) - w.height(x, z - .7)) / 1.4 }
    for (let k = 0; k < n; k++) { const i = k % nx, j = Math.floor(k / nx); let s = 0, m = 0; for (let v = Math.max(0, j - 2); v <= Math.min(nz - 1, j + 2); v++) for (let u = Math.max(0, i - 2); u <= Math.min(nx - 1, i + 2); u++) { s += this.high[u + v * nx]; m++ } this.soft[k] = s / m }
    if (begin) this.hollow(); this.plants(); this.trunks(); if (begin) this.fallen(); this.parts(); this.places(); this.edge(); this.ways() }

  cell(x: number, z: number) { const i = Math.floor(x - this.x0), j = Math.floor(z - this.z0); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : i + j * this.nx }
  at(k: number): XZ { return [this.x0 + k % this.nx + .5, this.z0 + Math.floor(k / this.nx) + .5] }
  inside(x: number, z: number, edge = 3) { return x > this.x0 + edge && z > this.z0 + edge && x < this.x0 + this.nx - edge && z < this.z0 + this.nz - edge }

  /** is somebody down in the hollow under the roots? */
  /** can it drink standing here? Astra's bodies reach water from 8 cm under their own feet to 13 cm above them (grown Edmontosaurus; W10, animals/live/site.ts drinkable) */
  sips(kind: KindName, x: number, z: number, turn: number) { const r = SIP[kind]; if (!r) return true; const [u, s] = r, S = Math.sin(turn), C = Math.cos(turn), W = this.world, foot = W.height(x, z); for (let a = -.6; a <= .61; a += .2) { const X = x - S * (u + a) * s, Z = z - C * (u + a) * s, l = W.water(X, Z); if (l !== null && l - W.height(X, Z) > .06 * s && l - foot > -.08 * s && l - foot < .13 * s) return true } return false }
  private stands = new Map<KindName, { x: number; z: number; turn: number }[]>()
  /** where this kind stands to drink, for every place of the bank: as dry as it can, up to 3 m in if the bank is high */
  atBank(kind: KindName, wide: number) { let P = this.stands.get(kind); if (P) return P; const K = KINDS[kind]; P = []; for (const e of this.bank) for (const q of [0, .5, 1, 1.5, 2, 2.5, 3, -.5]) { const d = K.snout - .35 - q * (SIP[kind]?.[1] ?? 1), x = e.x + Math.sin(e.turn) * d, z = e.z + Math.cos(e.turn) * d, k = this.cell(x, z); if (k >= 0 && this.fits(k, wide, K.hip.v, KINDS[kind].hip.v) && this.sips(kind, x, z, e.turn)) { P.push({ x, z, turn: e.turn }); break } } this.stands.set(kind, P); return P }
  private sunk = new Map<KindName, Float32Array>()
  /** how deep this kind sinks here, against what its legs do not mind: 0 = firm enough, 1 = twice that. The depth comes from the one law for prints (touch/feet.ts), worked out when somebody asks for this square */
  bog(kind: KindName, k: number) { const F = KINDS[kind].feet?.[0]; if (!F) return 0; let m = this.sunk.get(kind); if (!m) this.sunk.set(kind, m = new Float32Array(this.nx * this.nz).fill(-1)); if (m[k] < 0) { const [x, z] = this.at(k); m[k] = tread(this.world.ground(x, z), KINDS[kind].kg.v * F[2], F[0], F[1], { x, z }).sink } return Math.max(0, m[k] / KINDS[kind].hip.v / Q.bogFree.v - 1) }
  inHollow(x: number, z: number) { return this.begin && free(x, z) < 9 && free(x, z) > 0 }
  /** the squares of the hollow: its floor for eyes; nothing heavy stands on the thin bank above it (GUESS: it would feel it give way) */
  private hollow() { for (const [x, z] of this.dug()) { const k = this.cell(x, z); this.high[k] = WAKE.floor } }
  private dug() { const c = CEILING, out: XZ[] = []; for (let j = 2; j < c.nz; j += 4) for (let i = 2; i < c.nx; i += 4) { const x = c.x0 + i * c.step, z = c.z0 + j * c.step; if (free(x, z) < 9) out.push([x, z]) } return out }
  private fallen() { const put = (s: Solid) => { const q = Math.floor((s[0] - this.x0) / 8) + Math.floor((s[1] - this.z0) / 8) * Math.ceil(this.nx / 8); this.low[q].push(s); this.tall[q].push(s); for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const k = this.cell(s[0] + i, s[1] + j); if (k < 0) continue; const [x, z] = this.at(k); this.room[k] = Math.min(this.room[k], Math.hypot(x - s[0], z - s[1]) - s[2]); if (!soft(s)) this.bole[k] = Math.min(this.bole[k], Math.hypot(x - s[0], z - s[1]) - s[2]) } }
    for (const [x, z] of this.dug()) put([x, z, .55, 2] as Solid); for (const [x, z, r] of RIBS) put([x, z, r, 2] as Solid)
    for (let i = 1; i < TRUNK.length; i++) for (let q = 0; q < 1; q += .2) { const [x, , z, r, , up] = TRUNK[i - 1].map((v, n) => v + (TRUNK[i][n] - v) * q); if (up < 1.6) put([x, z, r, 3] as Solid); else { this.over.push([x, z, r, up] as Solid); for (let j = -1; j <= 1; j++) for (let n = -1; n <= 1; n++) { const k = this.cell(x + n, z + j); this.roof[k] = Math.min(this.roof[k], up) } } } }
  /** from every drinking place outwards over all ground a large body can walk: the one that is easiest to reach, uphill and steep ground count more */
  private ways() { const { nx, water, toWater } = this, n = water.length, cost = new Float32Array(n).fill(1e9), rings: number[][] = [], put = (k: number, c: number, d: number, w: number) => { if (c < cost[k]) { cost[k] = c; toWater[k] = d; water[k] = w; (rings[Math.floor(c)] ??= []).push(k) } }
    this.drink.forEach((p, i) => put(this.cell(...p), 0, 0, i)); for (let r = 0; r < rings.length; r++) for (const k of rings[r] ?? []) { if (Math.floor(cost[k]) !== r) continue; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = k + i + j * nx, x = k % nx + i, s = i && j ? 1.414 : 1; if (m < 0 || m >= n || x < 0 || x >= nx || this.part[m] !== 1) continue; put(m, cost[k] + s * (1 + Math.max(0, this.steep[m] - .2) * 5 + Math.max(0, 2 - this.room[m]) * .6) + Q.climb.v * Math.max(0, this.soft[k] - this.soft[m]), toWater[k] + s, water[k]) } } }
  /** open dry ground from where the drinking places near this point are the easiest to reach */
  above(p: XZ, near: number, from: number, to: number) { const out: XZ[] = []; for (let k = 0; k < this.water.length; k++) { const w = this.drink[this.water[k]]; if (!w || this.toWater[k] < from || this.toWater[k] > to || this.room[k] < 2.2 || this.steep[k] > .4 || this.depth[k] > .1) continue; if (Math.hypot(w[0] - p[0], w[1] - p[1]) < near) out.push(this.at(k)) } return out }

  /** leaves and food out of the list of all plants */
  private plants() { const p = this.world.places, size = p.kinds.map(k => sizes[k] ?? null), eaten = /equisetum|fern|herb|sedge|nettle|young|ginger|shrub|ranunculus/
    const edible = p.kinds.map(k => eaten.test(k) && !/dung|wrack|chewed|storm|giant/.test(k) ? /young|shrub/.test(k) ? .22 : .16 : 0), type = p.kinds.map(k => /_tree_/.test(k) ? 0 : /_thin_/.test(k) ? 1 : /_young_\d/.test(k) ? 2 : /log|vine|branch/.test(k) ? 3 : 4)
    for (let i = 0; i < p.n; i++) { const s = size[p.kind[i]]; if (edible[p.kind[i]]) { const c = this.cell(p.x[i], p.z[i]); if (c >= 0) this.food[c] = Math.min(1, this.food[c] + edible[p.kind[i]]) } if (!s) continue
      const S = p.size[i], h = s[0] * S, r = Math.min(4, Math.max(.4, s[1] * S)), t = type[p.kind[i]]; if (t === 0) continue
      // GUESS, set by eye on pictures of this wood (a large body fades out at 25 to 40 m): a young tree has leaves from a fifth of its height upwards, a thin one above 4 m, everything low from the ground
      const from = t === 1 ? 4 : t === 2 ? h * .2 : 0, thick = t === 1 ? .008 : t === 2 ? .02 : t === 3 ? .03 : .16 * Math.min(1, 3.14 * (s[1] * S) ** 2), R = Math.ceil(r), ci = p.x[i] - this.x0, cj = p.z[i] - this.z0
      for (let l = 0, a = 0; l < 3; a = LAYERS[l++]) { const part = Math.min(1, Math.max(0, Math.min(h, LAYERS[l]) - Math.max(from, a)) / (LAYERS[l] - a)); if (part <= .05) continue
        for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const u = Math.floor(ci + di), v = Math.floor(cj + dj); if (u < 0 || v < 0 || u >= this.nx || v >= this.nz) continue; const d = Math.hypot(u + .5 - ci, v + .5 - cj); if (d < r + .4) this.leaf[l][u + v * this.nx] += thick * part * Math.min(1, r + .4 - d) } } }
    for (const l of this.leaf) for (let k = 0; k < l.length; k++) l[k] = Math.min(.9, l[k]) }
  private trunks() { const g = Math.ceil(this.nx / 8), G = g * Math.ceil(this.nz / 8); this.low = Array.from({ length: G }, () => []); this.tall = Array.from({ length: G }, () => []); for (const s of this.world.solid(this.x0 + this.nx / 2, this.z0 + this.nz / 2, 400)) { const [x, z, r, h] = s, c = this.cell(x, z); if (c >= 0) { const q = Math.floor((x - this.x0) / 8) + Math.floor((z - this.z0) / 8) * g; this.low[q].push(s); if (h > .5) this.tall[q].push(s) } if (c >= 0) for (let l = 0, a = 0; l < 3; a = LAYERS[l++]) if (h > a) this.leaf[l][c] += 2 * r * Math.min(1, (h - a) / (LAYERS[l] - a))
      if (h < .6) continue; for (let dj = -6; dj <= 6; dj++) for (let di = -6; di <= 6; di++) { const k = this.cell(x + di, z + dj); if (k < 0) continue; const [cx, cz] = this.at(k); this.room[k] = Math.min(this.room[k], Math.hypot(cx - x, cz - z) - r); if (!soft(s)) this.bole[k] = Math.min(this.bole[k], Math.hypot(cx - x, cz - z) - r) } } }
  /** may a body of this half width and hip height stand here? */
  fits(k: number, wide: number, hip: number, tall = 0, over = 1e9) { return !(this.wood && this.lies[k] > over) && this.roof[k] > tall && this.room[k] > wide * .85 && this.depth[k] < hip * .7 && this.steep[k] < .9 }
  private parts() { const { nx, nz, part } = this, n = nx * nz, queue = new Int32Array(n); let id = 0
    for (let s = 0; s < n; s++) { if (part[s] || !this.fits(s, .95, 2.1, 2.95)) continue; id++; let a = 0, b = 0; queue[b++] = s; part[s] = id
      while (a < b) { const k = queue[a++], i = k % nx; for (const q of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (q >= 0 && q < n && !part[q] && this.fits(q, .95, 2.1, 2.95)) { part[q] = id; queue[b++] = q } } }
    const count = new Map<number, number>(); for (const p of part) if (p) count.set(p, (count.get(p) ?? 0) + 1); const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 1; for (let k = 0; k < n; k++) part[k] = part[k] === main ? 1 : part[k] ? 2 : 0 }
  /** the places all animals know: sampled evenly from the land itself, never written by hand */
  private places() { const { nx, nz } = this, taken = (list: XZ[], p: XZ, d: number) => list.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < d), mean = (a: Float32Array, k: number, r: number) => { let s = 0, m = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const q = k + i + j * nx; if (q >= 0 && q < a.length) { s += a[q]; m++ } } return s / m }
    for (let j = 6; j < nz - 6; j++) for (let i = 6; i < nx - 6; i++) { const k = i + j * nx, p = this.at(k), dry = this.depth[k] < .05
      if (dry) { let wet = false; for (const q of [k - 2, k + 2, k - 2 * nx, k + 2 * nx]) wet ||= this.depth[q] > .12 && this.depth[q] < 1.2
        if (wet && !taken(this.shore, p, 6)) this.shore.push(p); if (wet && this.sky[k] > .5 && mean(this.food, k, 1) < .06 && this.steep[k] < .3 && this.wetArea(k) && !taken(this.flats, p, 3)) this.flats.push(p)
        if (wet && this.part[k] === 1 && this.steep[k] < .35 && this.wetArea(k) && !taken(this.drink, p, 11)) this.drink.push(p) }
      if (!dry || this.steep[k] > .4) continue
      if (this.part[k] === 1 && this.room[k] > 2.2 && !(i % 3) && !(j % 3)) { if (mean(this.leaf[1], k, 5) > .085 && !taken(this.hide, p, 18)) this.hide.push(p); if (mean(this.food, k, 3) > .16 && !taken(this.graze, p, 9)) this.graze.push(p) }
      if (this.sky[k] > .75 && mean(this.food, k, 2) < .3 && !taken(this.sunny, p, 9) && !(i % 2)) this.sunny.push(p) }
    const P = this.world.places; for (let i = 0; i < P.n; i++) { const name = P.kinds[P.kind[i]], p: XZ = [P.x[i], P.z[i]]; if (!this.inside(...p, 8)) continue
      if (/_(tree|thin|young)_/.test(name) && !/dead/.test(name)) { const h = (sizes[name]?.[0] ?? 8) * P.size[i], up = Math.min(14, h * .55); if (P.seed[i] < .35) this.crowns.push([...p, up]) }
      else if (/log_log|stump|small_log|heap/.test(name) && this.depth[this.cell(...p)] < .05 && !taken(this.holes, p, 5)) this.holes.push(p)
      else if (/log_log/.test(name) && this.depth[this.cell(...p)] > .3 && !taken(this.logs, p, 5)) this.logs.push(p) } }
  /** along every shore: water that is .1 to 1.2 m deep where the snout is, not steep, and the ground behind it firm */
  private edge() { const { nx, nz } = this; for (let j = 6; j < nz - 6; j++) for (let i = 6; i < nx - 6; i++) { const k = i + j * nx, d = this.depth[k]; if (d < .06 || d > .5 || !this.wetArea(k)) continue; let u = 0, v = 0, dry = false; for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) { const q = Math.min(1, this.depth[k + a + b * nx]); u += a * q; v += b * q; if (Math.abs(a) + Math.abs(b) < 3 && q < .06) dry = true } const s = Math.hypot(u, v); if (!dry || s < 4) continue
      const [x, z] = this.at(k), t = Math.atan2(-u, -v), back = this.cell(x + Math.sin(t) * 5, z + Math.cos(t) * 5); if (back < 0 || this.part[back] !== 1 || this.steep[k] > .5) continue; if (!this.bank.some(p => Math.abs(p.x - x) < 1.2 && Math.abs(p.z - z) < 1.2)) this.bank.push({ x, z, turn: t }) } }
  /** a puddle is no drinking place: at least 60 square metres of water near */
  private wetArea(k: number) { let n = 0; for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) { const q = k + i + j * this.nx; if (q >= 0 && q < this.depth.length && this.depth[q] > .1) n++ } return n > 60 }

  /** share of a thing at b, `tall` metres high, that an eye at a sees: leaves and trunks along the way, and the ground itself */
  sight(ax: number, az: number, eye: number, bx: number, bz: number, tall: number) { const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz), n = Math.ceil(d / 1.5), ca = this.cell(ax, az), cb = this.cell(bx, bz); if (d < 1.5 || ca < 0 || cb < 0) return d < 1.5 ? 1 : 0
    const y0 = this.high[ca] + eye, yb = this.high[cb]; let seen = 0; const step = d / n
    for (const part of tall > 1.2 ? [.85, .45] : [.6]) { const y1 = yb + tall * part; let lost = 0
      for (let i = 1; i < n; i++) { const t = i / n, k = this.cell(ax + dx * t, az + dz * t), y = y0 + (y1 - y0) * t - this.high[k]; if (y < 0) { lost = 99; break } if (y < 6) lost += this.leaf[y < 1 ? 0 : y < 3 ? 1 : 2][k] * step; if (lost > 4) break }
      seen += Math.exp(-lost) / (tall > 1.2 ? 2 : 1) } return seen }
  /** trunks, stumps and logs higher than `over` within r metres. Two lists, so that a large body does not ask about thousands of low logs */
  solid(x: number, z: number, r: number, over = 0, /** height of the asker: what hangs lower is in its way */ tall = 0): Solid[] { const out: Solid[] = tall && this.over.length ? this.over.filter(s => s[3] < tall && Math.hypot(s[0] - x, s[1] - z) < r + s[2]) : [], G = over >= .5 ? this.tall : this.low, n = Math.ceil(this.nx / 8), i0 = Math.max(0, Math.floor((x - r - 1.5 - this.x0) / 8)), i1 = Math.min(n - 1, Math.floor((x + r + 1.5 - this.x0) / 8)), j0 = Math.max(0, Math.floor((z - r - 1.5 - this.z0) / 8)), j1 = Math.min(Math.ceil(this.nz / 8) - 1, Math.floor((z + r + 1.5 - this.z0) / 8))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const s of G[i + j * n]) { const dx = s[0] - x, dz = s[1] - z, R = r + s[2]; if (s[3] > over && dx * dx + dz * dz < R * R) out.push(s) } return out }
  private low: Solid[][] = []; private tall: Solid[][] = []
}
