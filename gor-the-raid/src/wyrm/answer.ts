import * as THREE from 'three'
/* How the serpent answers whoever rides it. Only numbers: index.ts lays them over the way it swims.
   Waves  = displacements of the line (right, up) at a place of the body; the body is laid along the line by its true length afterwards, so nothing stretches.
   Bends  = the line in front of a place is turned piece by piece (arch: the neck comes round to the rider; Swing: head and neck are thrown). Turning keeps every length.
   s here is always metres behind the snout. */
export const HL = 5.6
const cl = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), sm = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** grows like x, never beyond m */ export const soft = (x: number, m: number) => m * Math.tanh(x / m)

/** a number on its way to another without a jerk, whatever it was doing before (position, speed and acceleration go on) */
export class Glide { x = 0; v = 0; a = 0; private c = [0, 0, 0, 0, 0, 0]; private t = 0; private T = 0
  to(goal: number, T: number) { const { x, v, a } = this, d = goal - x; this.c = [x, v, a / 2, (20 * d - 12 * v * T - 3 * a * T * T) / (2 * T ** 3), (-30 * d + 16 * v * T + 3 * a * T * T) / (2 * T ** 4), (12 * d - 6 * v * T - a * T * T) / (2 * T ** 5)]; this.t = 0; this.T = T }
  get done() { return this.t >= this.T }
  step(dt: number) { if (this.done) { this.v = this.a = 0; return } const t = this.t = Math.min(this.T, this.t + dt), c = this.c; this.x = c[0] + t * (c[1] + t * (c[2] + t * (c[3] + t * (c[4] + t * c[5])))); this.v = c[1] + t * (2 * c[2] + t * (3 * c[3] + t * (4 * c[4] + t * 5 * c[5]))); this.a = 2 * c[2] + t * (6 * c[3] + t * (12 * c[4] + t * 20 * c[5])); if (this.done) this.v = this.a = 0 }
  set(x: number) { this.x = x; this.v = this.a = 0; this.t = this.T = 0 } }

// ------------------------------------------------------------------ struck on the back
/** speed of the wave, its length, how long the train is (in lengths) */ const WAVE = 23, LONG = 12, TRAIN = 1.6
export class Blows { list: { t: number; s: number; k: number; d: number }[] = []; /** right, up, swell, scales standing up */ out = [0, 0, 0, 0]; private n = 0
  hit(s: number, k: number) { /* what is still in motion takes part of the next one */ let busy = 0; for (const f of this.list) busy += f.k * Math.exp(-f.t * 3.2); k /= 1 + .55 * busy; if (this.list.length > 15) this.list.shift(); this.list.push({ t: 0, s, k, d: this.n++ % 2 ? 1 : -1 }) }
  step(dt: number) { for (const f of this.list) f.t += dt; if (this.list.length && this.list[0].t > 4) this.list.shift() }
  at(s: number) { let x = 0, y = 0, w = 0, b = 0; for (const f of this.list) { const r = s - f.s, q = Math.sqrt(r * r + 7.3) - 2.7, n = (f.t * WAVE - q) / LONG
      // it gives way where the blade goes in
      if (f.t < 1.1 && Math.abs(r) < 7) { const u = f.t / .14, p = u * u * Math.exp(2 - 2 * u); y -= .42 * f.k * p * Math.exp(-r * r / 6.5); b += f.k * 1.2 * p * Math.exp(-r * r / 9) }
      // and from there the muscles pull together, towards both ends
      if (n > 0 && n < TRAIN) { const e = Math.sin(Math.PI * n / TRAIN) ** 2 * f.k * Math.exp(-q / 34), g = 6.2832 * n; y -= .88 * e * Math.sin(g); x += 1.1 * f.d * e * Math.sin(g + .9); w += .085 * e * (.5 + .5 * Math.sin(g * 2)); b += .9 * e } }
    const o = this.out; o[0] = soft(x, 1.7); o[1] = y < 0 ? soft(y, .75) : soft(y, 1.35); o[2] = soft(w, .11); o[3] = soft(b, 1); return o } }

// ------------------------------------------------------------------ head and neck thrown about
export class Swing { /** of the whole neck, radians: to its right, up, and lean */ yaw = 0; pitch = 0; lean = 0; private v = [0, 0, 0]; private push = [0, 0, 0]; private tosses: { t: number; k: number; d: number }[] = []; private n = 0
  /** a blow against it: how far it goes (radians), it comes back by itself */ hit(yaw: number, pitch: number, lean = 0) { this.push[0] += yaw; this.push[1] += pitch; this.push[2] += lean }
  toss(k: number) { if (this.tosses.length > 2) this.tosses.shift(); this.tosses.push({ t: 0, k, d: this.n++ % 2 ? 1 : -1 }) }
  get on() { return this.tosses.length > 0 || Math.abs(this.yaw) + Math.abs(this.pitch) + Math.abs(this.lean) > 2e-3 || Math.abs(this.push[0]) + Math.abs(this.push[1]) + Math.abs(this.push[2]) > 2e-3 }
  private z = [0, 0, 0]
  step(dt: number) { const z = this.z, v = this.v, p = this.push; for (let t = dt; t > 1e-6; t -= .008) { const h = Math.min(t, .008); for (let i = 0; i < 3; i++) { const g = p[i] * (1 - Math.exp(-h / .055)); p[i] -= g; v[i] += g * 9.6; v[i] += (-z[i] * 29 - v[i] * 4.4) * h; z[i] += v[i] * h } }
    let y = 0, u = 0, r = 0; for (const q of this.tosses) { q.t += dt; const t = q.t, e = sm(0, .24, t) * sm(1.2, .6, t) * q.k, a = 6.2832 * 1.5 * t; y += .33 * q.d * e * Math.sin(a); u += e * (.24 - .22 * Math.cos(a * 1.0 + .4)); r += .32 * q.d * e * Math.sin(a + .9) } while (this.tosses.length && this.tosses[0].t > 1.2) this.tosses.shift()
    this.yaw = soft(z[0] + y, .95); const up = z[1] + u; this.pitch = up > 0 ? soft(up, .85) : soft(up, .12); this.lean = soft(z[2] + r, .7) }
  clear() { this.yaw = this.pitch = this.lean = 0; this.v.fill(0); this.push.fill(0); this.z.fill(0); this.tosses.length = 0 } }

// ------------------------------------------------------------------ the neck comes round
/* The neck from the place where it leaves the ice (b metres before the rider) to the back of the head, L metres: at u = 0..1 of it the line has been turned up by p and to the side by y.
   p = end * S + b1 sin(pi u)^2 + b2 sin(pi u) sin(2 pi u) + b3 sin(pi u) sin(3 pi u), y the same with a1..a3. The six numbers and b were found for every place of the rider so that the jaws hang before his chest with the widest possible bends
   (radius 2.0 m at 20 m, 2.8 m at 24 m, 3 m beyond); nearer than 18 m behind the crown a neck cannot reach its own back. */
const TAB = [[-1.371, .578, .353, 1.507, -.405, .792, 1.172], [-.898, .054, .284, 1.514, -.299, .55, 3.242], [-.567, -.155, .071, 1.516, -.137, .441, 5.128], [-.158, -.167, -.01, 1.519, .025, .397, 6.932], [.046, -.188, -.03, 1.447, .099, .379, 7.81], [.146, -.216, -.035, 1.375, .171, .369, 8.452], [.264, -.225, -.016, 1.315, .227, .38, 9.118], [.38, -.226, .022, 1.262, .271, .407, 9.77], [.486, -.226, .065, 1.215, .3, .449, 10.391], [.673, -.228, .229, 1.169, .284, .59, 10.964], [.76, -.236, .279, 1.129, .273, .669, 11.459], [.916, -.31, .519, 1.078, .184, .893, 11.103], [.902, -.405, .591, 1.031, .137, 1.01, 10.412]]
export const NEAREST = 18, FARTHEST = 42
export class Arch { /** how far the line is turned up / round, 0..1 */ up = new Glide; round = new Glide; /** 0 hangs .. 1 at his chest */ reach = new Glide; /** metres before the rider where the neck leaves the ice */ b = 6; side = 1
  private x = new Float64Array(6); private d = new Float64Array(6); private n = 0; private ds = .3; private first = 0; private L = 1; pe = 0; ye = 0; private S: Float64Array = new Float64Array(0); private cols = 0
  get on() { return this.up.x > 1e-4 || this.round.x > 1e-4 || !this.up.done }
  /** the numbers for a rider s metres behind the crown */ take(s: number) { const f = (cl(s, NEAREST, FARTHEST) - NEAREST) / 2, i = Math.min(TAB.length - 2, Math.floor(f)), k = f - i; for (let e = 0; e < 6; e++) this.x[e] = TAB[i][e] * (1 - k) + TAB[i + 1][e] * k; this.b = Math.max(.7, TAB[i][6] * (1 - k) + TAB[i + 1][6] * k - 3 * this.reach.x) }
  /** the pieces between the ice and the head: L metres, the first piece `first` long, then n of ds */ cutUp(L: number, first: number, ds: number) { this.L = L; this.first = first; this.ds = ds; this.n = Math.max(1, Math.round((L - first) / ds + .5)); this.cols = this.n + 1; if (this.S.length < this.cols * 5) this.S = new Float64Array(this.cols * 5 + 60); let at = 0; for (let j = 0; j <= this.n; j++) { const l = j ? Math.min(ds, L - at) : first, u = cl((at + l / 2) / L, 0, 1), a = Math.sin(Math.PI * u); this.S.set([u * u * u * (u * (u * 6 - 15) + 10), a * a, a * Math.sin(2 * Math.PI * u), a * Math.sin(3 * Math.PI * u), Math.max(0, l)], j * 5); at += l } }
  private end(d: ArrayLike<number>, out: number[]) { let X = 0, Y = 0, Z = 0; const S = this.S, x = this.x; for (let j = 0; j < this.cols; j++) { const q = j * 5, p = this.pe * S[q] + (x[3] + d[3]) * S[q + 1] + (x[4] + d[4]) * S[q + 2] + (x[5] + d[5]) * S[q + 3], y = this.ye * S[q] + (x[0] + d[0]) * S[q + 1] + (x[1] + d[1]) * S[q + 2] + (x[2] + d[2]) * S[q + 3], l = S[q + 4], c = Math.cos(p) * l; X += c * Math.cos(y); Y += Math.sin(p) * l; Z += c * Math.sin(y) } out[0] = X; out[1] = Y; out[2] = Z; return out }
  /** small changes of the six numbers, as small as possible, until the neck ends at (x ahead, y up, z to the side) of where it leaves the ice; returns what is left in metres */
  solve(gx: number, gy: number, gz: number, times: number) { const d = this.d, r = [0, 0, 0], e = [0, 0, 0], A = new Float64Array(18), q = new Float64Array(6); let left = 0
    for (let n = 0; n < times; n++) { this.end(d, r); for (let i = 0; i < 6; i++) { q.set(d); q[i] += 1e-3; this.end(q, e); for (let c = 0; c < 3; c++) A[c * 6 + i] = (e[c] - r[c]) * 1e3 } const t = [0, 0, 0], g = [gx, gy, gz]; for (let c = 0; c < 3; c++) { let w = g[c] - r[c]; for (let i = 0; i < 6; i++) w += A[c * 6 + i] * d[i]; t[c] = w }
      const m = (a: number, b: number) => { let w = a === b ? .03 : 0; for (let i = 0; i < 6; i++) w += A[a * 6 + i] * A[b * 6 + i]; return w }, a = m(0, 0), b = m(0, 1), c = m(0, 2), f = m(1, 1), h = m(1, 2), k = m(2, 2), D = a * (f * k - h * h) - b * (b * k - h * c) + c * (b * h - f * c), u = ((f * k - h * h) * t[0] + (c * h - b * k) * t[1] + (b * h - c * f) * t[2]) / D, v = ((h * c - b * k) * t[0] + (a * k - c * c) * t[1] + (b * c - a * h) * t[2]) / D, w = ((b * h - f * c) * t[0] + (b * c - a * h) * t[1] + (a * f - b * b) * t[2]) / D
      for (let i = 0; i < 6; i++) d[i] = cl(A[i] * u + A[6 + i] * v + A[12 + i] * w, -1.6, 1.6) }
    this.end(d, r); left = Math.hypot(gx - r[0], gy - r[1], gz - r[2]); return left }
  forget() { this.d.fill(0) }
  /** how the line is turned at u of the neck: [up, round] */ turned(u: number, out: number[]) { u = cl(u, 0, 1); const S = u * u * u * (u * (u * 6 - 15) + 10), a = Math.sin(Math.PI * u), h1 = a * a, h2 = a * Math.sin(2 * Math.PI * u), h3 = a * Math.sin(3 * Math.PI * u), x = this.x, d = this.d; out[0] = this.up.x * (this.pe * S + (x[3] + d[3]) * h1 + (x[4] + d[4]) * h2 + (x[5] + d[5]) * h3); out[1] = this.round.x * (this.ye * S + (x[0] + d[0]) * h1 + (x[1] + d[1]) * h2 + (x[2] + d[2]) * h3); return out }
}

// ------------------------------------------------------------------ it wants to be rid of him
export type Throw = 'shake' | 'roll' | 'whip'
/** seconds of tension, then of the throw */ export const TENSE = .5, LASTS: Record<Throw, number> = { shake: 1.55, roll: 2.1, whip: 1.95 }
/** right, up, lean at s, t seconds after the call; d = which side first */
export const thrown = (kind: Throw, k: number, d: number, t: number, s: number, out: number[]) => {
  const q = t - TENSE, T = LASTS[kind], h = s - HL; out[0] = out[1] = out[2] = 0
  // drawn together: pressed on the ice, drawn to the side from which it will throw itself
  { const e = sm(0, .42, t) * sm(.22, 0, q); out[1] -= .22 * k * e; out[0] -= d * k * e * (kind === 'roll' ? .35 : .55) * Math.cos(h * .12); out[2] -= d * k * e * (kind === 'roll' ? .30 : .12) }
  if (q <= 0) return out
  if (kind === 'shake') { /* like a wet dog, from the head backwards, twice and a half */ const e = sm(0, .25, q) * sm(T, T - .6, q) * k, a = 6.2832 * 1.7 * q - h * .25; out[0] += d * 1.25 * e * Math.sin(a); out[1] += .34 * e * (.5 - .5 * Math.cos(2 * a)); out[2] += d * .44 * e * Math.sin(a - .7) }
  else if (kind === 'roll') { /* over on its side, slowly and far, then back over the other one */ const w = q - Math.max(0, h) * .0085, a = sm(0, .55, w) * sm(1.02, .62, w), b = sm(.66, 1.0, w) * sm(1.46, 1.06, w); out[2] += d * k * (1.14 * a - .50 * b); out[0] += d * k * (1.35 * a - .7 * b); out[1] += k * (.42 * a + .16 * b) }
  else { /* one wave from head to tail, as through a whip: off the ice and down again */ const c = -8 + 41 * q, g = (x: number) => { const r = (h - x) / 6.4; return Math.exp(-r * r) }, e = sm(0, .2, q) * sm(T, T - .25, q) * k * /* the head is heavy */ (.5 + .5 * sm(-1, 9, h)), a = g(c), b = g(c - 11.5); out[0] += d * e * (3.5 * a - 1.5 * b); out[1] += e * (1.25 * g(c - 1.5) + .25 * b); out[2] -= d * e * (.42 * g(c + 4) - .5 * g(c - 5)) }
  return out }

// ------------------------------------------------------------------ through the ice and out again
/** the way down and up again, in metres along its way: every piece of the body goes through the same two places */
export interface Dive { a: number; b: number; t: number; phase: 'in' | 'under' | 'out'; landed: boolean; d: number; next: number }
const ramp = (x: number, a: number, b: number) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
/** height over the way it swims, for a piece s behind the snout that is at the metre d; low = how deep it goes (below zero) */
export const plunge = (q: Dive, s: number, d: number, low: number) => { const f = sm(HL, HL + 14, s), h1 = 1.9 - .8 * f, h2 = 3.1 - 1.7 * f, x = d - q.a, y = d - q.b
  if (x < -6.5) return h1 * ramp(x, -15, -6.5); if (x < 4.5) return h1 + (low - h1) * ramp(x, -6.5, 4.5); if (y < -9.5) return low; if (y < 2.5) return low + (h2 - low) * ramp(y, -9.5, 2.5); return h2 * (1 - ramp(y, 2.5, 13)) }
