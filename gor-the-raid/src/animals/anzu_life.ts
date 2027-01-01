import * as THREE from 'three'
/* What Anzu does (master: scripts/anzu/web/anzu_life.ts). Only turns of joints against their parent and the values of Mood; anzu.ts draws.
   0 to 60 s after she is first seen: the motion by Astra (out/astra/dino/nest, README there), once, never as a loop.
   After that quiet life: calm pieces of the same motion between 20 and 60 s in changing order and length, each time held a little differently, with quick head turns between them; breath and blinking run on their own clock.
   All the time: while an eye rests on the visitor it stays on him if he moves: the ball first (4 degrees), then the upper neck, together 15 degrees at most, 12 a second.
   Nearer than 1.5 m to her body: neck down along the rim, coat pressed (docs/body_anzu_move.md, Alarm). She never leaves the eggs. What a living Anzu did is GUESS, see docs/facts_anzu.md. */
export interface Values { ruffle: number; press: number; breath: number; throat: number; blinkL: number; blinkR: number; yaw: number }
type Q = THREE.Quaternion
/** calm pieces: from, to (seconds in the motion), degrees of the head to the left */
const CALM: [number, number, number][] = [[19.83, 25.04, 95], [25.33, 27.92, 74], [28.29, 31.29, 29], [31.58, 35.79, 12], [36.75, 41.33, 96], [41.58, 44.5, 88], [44.88, 49.96, 40], [50.25, 52.71, 20], [53, 56.04, 46], [56.42, 59.96, 95]]
const NEAR = 1.5, FREE = 2.1, REACH = 15, BALL = 4, cl = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x, ss = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t) }, deg = 180 / Math.PI, wrap = (a: number) => ((a % 360) + 540) % 360 - 180
export class Life {
  /** seconds since she was first seen */ clock = 0
  /** correction of the gaze, degrees to the left: neck, ball of the eye */ neck = 0; ball = 0; /** 0 head up .. 1 flat */ flat = 0
  /** for tests and labels */ state = 'minute'
  readonly local: Q[]; private from: Q[]; private a = new THREE.Quaternion; private b = new THREE.Quaternion; private low: Q[][][]
  private m: { fps: number; frames: number; active: number[]; channels: string[]; data: Int16Array; stride: number }; private at0 = 0; private piece = -1; private last: number[] = []; private inPiece = 0; private hold = 0; private rate = 1; private turn = 1; private long = .3; private nod = 0; private side = 1; private low0 = 0; private own = false; private lift = 0
  private coat = 0; private gular = 0; private air = 0; private deep = 1; private len = 11.5; private blink = 0; private blinkAt = 4; private seen = false; private was: Values = { ruffle: 0, press: 0, breath: 0, throat: 0, blinkL: 0, blinkR: 0, yaw: 0 }; private raw = 0
  constructor(private j: any, data: Int16Array, private rnd = Math.random) {
    const m = j.motion; this.m = { ...m, data, stride: 4 * m.active.length + m.channels.length }; this.local = j.bones.map(() => new THREE.Quaternion); this.from = j.bones.map(() => new THREE.Quaternion)
    this.low = j.flat.map((s: number[][][]) => s.map(t => t.map(q => new THREE.Quaternion(q[0], q[1], q[2], q[3])))); if (data.length !== this.m.stride * m.frames) throw new Error('anzu: motion and file do not fit')
  }
  /** joints and values of the motion at a second, read between its pictures */
  private read(t: number, out: Q[], v: Values) {
    const { fps, frames, active, channels, data, stride } = this.m, f = Math.max(0, Math.min(frames - 1, t * fps)), i = Math.floor(f), u = f - i, r = i * stride, n = Math.min(frames - 1, i + 1) * stride; for (const q of out) q.identity()
    active.forEach((bone, k) => { out[bone].fromArray(data as any, r + 4 * k).normalize().slerp(this.b.fromArray(data as any, n + 4 * k).normalize(), u) })
    channels.forEach((name, k) => { const o = 4 * active.length + k; (v as any)[name] = (data[r + o] * (1 - u) + data[n + o] * u) / 32767 * (name === 'yaw' ? 180 : 1) }); const coat = v.ruffle - v.press; v.ruffle = Math.max(0, coat); v.press = Math.max(0, -coat)
  }
  /** head turned to a side with the measured share of every joint (used when the motion has no picture of it: visitor on her right) */
  private turned(yaw: number, out: Q[]) { const ys = this.j.yaws as number[], f = (Math.min(94.99, Math.max(-95, yaw)) + 95) / 19, i = Math.min(Math.floor(f), ys.length - 2), u = f - i; out.forEach((q, k) => q.fromArray(this.j.turns[i][k]).slerp(this.b.fromArray(this.j.turns[i + 1][k]), u)) }
  private next(near: boolean, bearing: number) {
    const R = this.rnd, look = near && R() < .5, l = wrap(bearing - 79), r = wrap(bearing + 79), g = Math.abs(l) < Math.abs(r) ? l : r; this.from.forEach((q, k) => q.copy(this.local[k])); const y0 = this.raw
    this.own = look && Math.abs(g - 95) > REACH && Math.abs(g) <= 100
    let best = 0, score = -9; CALM.forEach((c, k) => { const s = R() - (this.last.includes(k) ? 2 : 0) + (look ? 1.5 - Math.abs(c[2] - g) / 30 : near ? .0 : c[2] > 80 ? -.6 : .2); if (s > score) { score = s; best = k } })
    this.piece = best; this.last.push(best); if (this.last.length > 3) this.last.shift(); this.raw = this.own ? Math.max(-95, Math.min(95, g)) : CALM[best][2] + (look ? 0 : (R() - .5) * 12); this.nod = (R() - .5) * (look ? 2 : 7); this.inPiece = R() * .35 * (CALM[best][1] - CALM[best][0]); this.rate = .7 + .5 * R(); this.hold = (look ? 3 + 7 * R() : 1.6 + 6 * R() * R() + 1.2) * (R() < .12 ? 2 : 1); this.turn = 0; this.long = .16 + Math.abs(this.raw - y0) * .0026 + .1 * R(); if (R() < .7) this.blink = 1
  }
  /** one picture. bearing: direction from her head to the visitor, degrees, 0 ahead, left plus; miss: how far the nearer eye still looks past him (left plus); near: he is close enough to matter; body: metres from her body */
  step(dt: number, bearing: number, miss: number, near: boolean, body: number, v: Values) {
    dt = Math.min(dt, .1); this.clock += dt; const R = this.rnd, t = this.clock, end = (this.m.frames - 1) / this.m.fps
    if (t <= end) { this.state = 'minute'; this.read(t, this.local, v); this.raw = v.yaw; this.air = 0; Object.assign(this.was, v) } else {
      if (this.piece < 0) { this.state = 'life'; this.at0 = t; this.next(near, bearing) }
      if ((this.hold -= dt) < 0 && this.flat < .02) this.next(near, bearing)
      const c = CALM[this.piece]; this.inPiece += dt * this.rate; const span = c[1] - c[0], w = this.inPiece % (2 * span), s = c[0] + .04 + (span - .08) * ss(0, 1, (w < span ? w : 2 * span - w) / span)       // there and back inside a piece that is almost still: no jump
      this.read(s, this.local, v); if (this.own) this.turned(this.raw, this.local)
      if (this.nod) { const k = this.j.bones.indexOf('n8'); for (const i of [k, k + 1]) this.local[i].multiply(this.a.setFromAxisAngle(SIDE, this.nod / 2 / deg)) }
      this.turn = Math.min(1, this.turn + dt / this.long); if (this.turn < 1) { const u = this.turn * this.turn * (3 - 2 * this.turn); this.local.forEach((q, k) => q.slerpQuaternions(this.from[k], this.a.copy(q), u)) }
      // own clock for breath and lids: 5 breaths a minute, none like the last (docs/research/anzu.md)
      this.air += dt / this.len; if (this.air >= 1) { this.air -= 1; this.deep = .6 + .4 * R(); this.len = 9.5 + 5 * R() } const b = this.air < .42 ? .5 - .5 * Math.cos(Math.PI * this.air / .42) : .5 + .5 * Math.cos(Math.PI * (this.air - .42) / .58), mix = ss(0, 2.5, t - this.at0); v.breath = this.was.breath * (1 - mix) + b * this.deep * mix
      v.press = this.was.press + (v.press - this.was.press) * ss(0, 6, t - this.at0); v.ruffle = 0; if ((this.blinkAt -= dt) < 0) { this.blinkAt = 5 + 11 * R(); this.blink = 1 }
      const e = this.blink > 0 ? Math.sin(Math.PI * Math.pow(1 - this.blink, .7)) : 0; this.blink = Math.max(0, this.blink - dt / .24); v.blinkL = Math.max(v.blinkL * .3, e); v.blinkR = Math.max(v.blinkR * .3, e * .97) }
    // too near: flat over the eggs; up again only when he has stepped back, slowly and with stops
    if (!this.seen && body < NEAR) { this.seen = true; this.low0 = this.flat; const off = (s: number) => Math.min(Math.abs(wrap(bearing - 96 * s - 79)), Math.abs(wrap(bearing - 96 * s + 79))) - (Math.sign(v.yaw) === s ? 12 : 0); if (this.flat < .02) this.side = off(1) <= off(-1) ? 1 : -1; this.blink = 1; this.lift = 0 }
    if (this.seen && body > FREE && (this.lift += dt) > 3) { this.seen = false; this.lift = 0 } else if (body <= FREE) this.lift = 0
    if (this.seen) this.flat = Math.min(1, this.flat + dt / .75); else if (this.flat > 0) this.flat = Math.max(0, this.flat - dt / 3.2 * (Math.sin(this.flat * 19) > -.2 ? 1 : .15))
    if (this.flat > 0) { if (this.clock > end) this.hold = Math.max(this.hold, 2); this.state = 'flat'; const u = ss(0, 1, this.flat), w = ss(0, .3, u), f = u * 4, i = Math.min(3, Math.floor(f)), S = this.low[this.side > 0 ? 0 : 1]; this.local.forEach((q, k) => q.slerp(this.a.copy(S[i][k]).slerp(this.b.copy(S[i + 1][k]), f - i), w)); v.press = Math.max(v.press, u); v.ruffle = 0; v.breath *= 1 - .7 * u; v.throat *= 1 - u } else if (this.clock > end) this.state = 'life'
    // coat and throat never jump when a new piece begins
    this.coat += Math.max(-2.5 * dt, Math.min(2.5 * dt, v.press - this.coat)); v.press = this.coat; this.gular += Math.max(-7 * dt, Math.min(7 * dt, v.throat - this.gular)); v.throat = this.gular
    // the gaze stays on him
    const all = miss + this.neck + this.ball, on = near ? 1 - ss(18, 30, Math.abs(all)) : 0, want = Math.max(-REACH, Math.min(REACH, all)) * on, be = Math.max(-BALL, Math.min(BALL, want - this.neck)); this.ball += (be - this.ball) * (1 - Math.exp(-dt * 9)); const d = (want - this.neck) * (1 - Math.exp(-dt * 1.3)), top = 12 * dt; this.neck += Math.max(-top, Math.min(top, d)); this.neck = Math.max(-REACH - Math.min(0, this.ball), Math.min(REACH - Math.max(0, this.ball), this.neck))
  }
}
const SIDE = new THREE.Vector3(1, 0, 0)
