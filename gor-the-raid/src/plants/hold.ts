import type { PassKind } from '../core/types'
/* Which plants a pass draws is chosen seldom, not for every picture (W3, 25 Dec; it was 3 to 5 ms of the processor each time).
   A choice is made for all views between the one now and the one a few pictures ahead, if the head goes on turning and the feet go on walking as they do now, and a little wider still. As long as the real view lies in between, the lists on the card stay as they are; as soon as it does not, all is chosen anew in the same picture. So nothing can be missing at the edge, however fast somebody turns.
   How far the shader fades a plant is reckoned by the card for every picture from the true distance; the lists only have to hold enough. */
type Point = { x: number; y: number; z: number }
/** point and edges (length 1) of a view from its four sides: right, left, bottom, top as three.js has them */
const meet = (s: Float64Array, p: Float64Array, ray: Float64Array) => { const c = (i: number, j: number, o: Float64Array, q: number) => { o[q] = s[i + 1] * s[j + 2] - s[i + 2] * s[j + 1]; o[q + 1] = s[i + 2] * s[j] - s[i] * s[j + 2]; o[q + 2] = s[i] * s[j + 1] - s[i + 1] * s[j] }
  c(4, 8, ray, 0); c(8, 0, ray, 3); c(0, 4, ray, 6); const d = s[0] * ray[0] + s[1] * ray[1] + s[2] * ray[2]; for (let k = 0; k < 3; k++) p[k] = -(s[3] * ray[k] + s[7] * ray[3 + k] + s[11] * ray[6 + k]) / d
  const fx = s[0] + s[4] + s[8] + s[12], fy = s[1] + s[5] + s[9] + s[13], fz = s[2] + s[6] + s[10] + s[14]; for (let k = 0; k < 4; k++) { const q = k * 3; c((k & 1) * 4, 8 + (k >> 1) * 4, ray, q); const l = 1 / Math.sqrt(ray[q] ** 2 + ray[q + 1] ** 2 + ray[q + 2] ** 2) * (ray[q] * fx + ray[q + 1] * fy + ray[q + 2] * fz < 0 ? -1 : 1); ray[q] *= l; ray[q + 1] *= l; ray[q + 2] *= l } }
export class Hold {
  /** the planes of the view the choice is made for (n x y z, distance), and those a few pictures later */ a = new Float64Array(24); b = new Float64Array(24); /** a and b differ */ two = false
  /** room to every side: metres for every metre of distance, and metres */ wide = 0; room = 0
  /** passes since the choice, passes asked and lists chosen so far (for the report) */ age = 0; asked = 0; made = 0; /** picture of the last pass */ when = -99
  /** the planes at the last pass, and by how much they changed since the one before */ last = new Float64Array(24); private vel = new Float64Array(24); private most = 0; private step = 0; /** passes without movement; the choice was made for more than standing still */ private still = 0; private large = false; private key = NaN; private kind = ''; private p = new Float64Array(3); private ray = new Float64Array(12); private at: Point = { x: 0, y: 0, z: 0 }; private eye: Point = { x: 0, y: 0, z: 0 }
  /** ahead = for how many passes a choice should last while turning; angle, edge = room (rad, m). calm = after so many passes without movement a choice made for walking or turning is replaced by a narrow one: what it holds beyond the picture costs the graphics card. flat = shadow pictures: the direction stays, only the frame moves */
  constructor(private ahead: number, private angle: number, private edge: number, private calm: number, private flat = false) {}
  /** now = the six planes of this pass, key = everything else a choice depends on. True: the lists still hold; else a and b are those to choose for */
  holds(kind: PassKind, e: Point, now: Float64Array, key: number, picture: number) { const { last, vel, eye } = this; this.age++; this.asked++; let most = 0, slid = 0; for (let j = 0; j < 24; j++) { const d = vel[j] = now[j] - last[j]; if (j < 16) if ((j & 3) < 3) most = Math.max(most, Math.abs(d)); else slid = Math.max(slid, Math.abs(d)) } last.set(now); this.step = Math.hypot(e.x - eye.x, e.y - eye.y, e.z - eye.z); eye.x = e.x; eye.y = e.y; eye.z = e.z
    if (picture - this.when > 7 || kind !== this.kind || most > .3 || this.step > 1) { vel.fill(0); most = 0; this.step = 0 } this.most = most; this.when = picture; this.still = most < .002 && this.step < .004 && (!this.flat || slid < .02) ? this.still + 1 : 0
    const good = key === this.key && kind === this.kind && !(this.large && this.still >= this.calm) && this.covers(e, now); if (!good) this.renew(kind, e, now, key); return good }
  /** would the lists do for a view with these planes? */
  covers(e: Point, now: Float64Array) { const { a, b, two, at, room, wide } = this, dx = e.x - at.x, dy = e.y - at.y, dz = e.z - at.z
    if (this.flat) { if (Math.abs(dx) + Math.abs(dz) > 1.5) return false; for (let j = 0; j < 24; j += 4) { const X = now[j] - a[j], Y = now[j + 1] - a[j + 1], Z = now[j + 2] - a[j + 2]; if (X * X + Y * Y + Z * Z > 1e-7 || now[j + 3] > Math.max(a[j + 3], b[j + 3]) + room * .9) return false } return true }
    if (dx * dx + dy * dy + dz * dz > room * room) return false
    // The view is a point and four edges going out from it. Everything in it is held if point and edges lie inside each side of the choice: the point within `room` metres, the edges within `wide`. Between a and b any place t will do, but one for all five. So a view inside the chosen one is good as well: looking closer, or the mirror when less water is seen (W8's idea)
    const { p, ray } = this; meet(now, p, ray); for (let j = 0; j < 16; j += 4) { const X = b[j] - a[j], Y = b[j + 1] - a[j + 1], Z = b[j + 2] - a[j + 2]; let lo = 0, hi = two ? 1 : 0
      for (let k = 0; k < 15; k += 3) { const x = k < 12 ? ray[k] : p[0], y = k < 12 ? ray[k + 1] : p[1], z = k < 12 ? ray[k + 2] : p[2], at0 = a[j] * x + a[j + 1] * y + a[j + 2] * z + (k < 12 ? wide : a[j + 3] + room), more = X * x + Y * y + Z * z + (k < 12 ? 0 : b[j + 3] - a[j + 3])
        if (more > 1e-9) lo = Math.max(lo, -at0 / more); else if (more < -1e-9) hi = Math.min(hi, -at0 / more); else if (at0 < 0) return false }
      if (lo > hi) return false }
    return true }
  /** a new choice from these planes on; to = where they will be, if somebody knows better than going on as before */
  renew(kind: PassKind, e: Point, from: Float64Array, key: number, to?: Float64Array) { const { a, b, vel, at, ahead } = this; this.age = 0; this.made++; this.key = key; this.kind = kind; at.x = e.x; at.y = e.y; at.z = e.z; a.set(from); b.set(to ?? from); this.two = !!to; const rest = !this.flat && this.still >= this.calm ? .5 : 1; this.wide = this.angle * rest; this.room = this.edge * rest + (this.flat ? 0 : Math.min(.25, this.step * ahead)); this.large = rest === 1 && !this.flat || !!to; if (to) return
    if (this.flat) { for (let j = 3; j < 24; j += 4) { const d = vel[j]; if (d) { b[j] += Math.max(-4, Math.min(4, d * ahead)); this.two = true; if (Math.abs(d) > .1) this.large = true } } return }
    if (this.most > 5e-4) { const t = Math.min(ahead, .1 / this.most); this.two = true; for (let j = 0; j < 24; j++) b[j] += vel[j] * t } }
}
