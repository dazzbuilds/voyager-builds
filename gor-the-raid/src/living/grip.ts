import type { Animal } from './animal'
import { clamp, wrap, turnTo } from './body'
import type { Land } from './land'
import type { Living } from './mind'
import { NUMBERS as Q } from './numbers'
/* M1. The grip, thought through without bodies. Astra's Quarters (out/astra/dino/free/contact/quarters.mjs) moves the real ones; this follows its rules, numbers and names, so that the mornings end as the pictures would.
   He grips out of the run, from behind and beside the tail line. Both still move; then the prey drags him along, pushes, and falls when its strength is gone, or he loses it. No dice. */
export type Hold = 'open' | 'close' | 'hold' | 'slip' | 'yield' | 'fall' | 'beside'
const ahead = (t: number) => [-Math.sin(t), -Math.cos(t)], right = (t: number) => [Math.cos(t), -Math.sin(t)]
/** thin stems break under tonnes: they are no obstacle for a fall or a struggle */
const trunk = (L: Land, x: number, z: number, r: number) => L.solid(x, z, r, .4).some(s => s[2] > Q.thin.v)
/** ground for the prey standing here and falling away from the hunter: level, dry, no trunk, nobody. side = where the hunter is: +1 on its right, -1 on its left. Quarters can ask this too: room */
export function room(L: Land, others: { x: number; z: number }[], x: number, z: number, turn: number, side: number, size = 1) { const [fx, fz] = ahead(turn), [rx, rz] = right(turn)
  for (let u = -Q.fallBack.v; u <= Q.fallFront.v; u += 1.07) for (let w = -Q.fallTo.v; w <= Q.fallAway.v; w += .9) { const X = x + (fx * u - rx * side * w) * size, Z = z + (fz * u - rz * side * w) * size, k = L.cell(X, Z); if (k < 0 || L.steep[k] > Q.fallSteep.v || L.depth[k] > .3 || trunk(L, X, Z, .45)) return false }
  const X = x - rx * side * 1.8 * size, Z = z - rz * side * 1.8 * size; return !others.some(o => Math.hypot(o.x - X, o.z - Z) < 4 * size) }
/** room for the body itself where it stands */
const free = (L: Land, x: number, z: number, turn: number, size: number) => { const [fx, fz] = ahead(turn); for (let u = -2; u <= 2.6; u += .9) { const X = x + fx * u * size, Z = z + fz * u * size, k = L.cell(X, Z); if (k < 0 || L.steep[k] > Q.fallSteep.v || L.depth[k] > .3 || trunk(L, X, Z, .85 * size)) return false } return true }
/** as long as it has strength left it drags him on in its own direction: is there a place to fall on that way? left = share of its strength, 1 fresh .. 0 it falls now, here */
export function reach(L: Land, others: { x: number; z: number }[], x: number, z: number, turn: number, side: number, size = 1, left = 1) { const [fx, fz] = ahead(turn); for (let u = 0; u <= Q.dragsOn.v * left; u++) { const X = x + fx * u, Z = z + fz * u; if (u && !free(L, X, Z, turn, size)) return false; if (room(L, others, X, Z, turn, side, size)) return true } return false }
/** while they are bound: the prey drags him wherever it can walk itself; only when its strength is nearly gone there must be a place to fall, here or some steps on. A trunk in the way tears them apart */
export const holds = (L: Land, others: { x: number; z: number }[], x: number, z: number, turn: number, side: number, size = 1, left = 1) => free(L, x, z, turn, size) && (left > .12 || reach(L, others, x, z, turn, side, size, .5))
/** how good is the ground for a rush, 0 .. 1: can a body as broad as his run where the prey stands and on the first 20 metres of its way, away from him? Whether it can fall there he does not ask */
export function ground(L: Land, a: { x: number; z: number }, o: { x: number; z: number; turn: number; v: number }) { const t = o.v > 1 ? o.turn : turnTo(o.x - a.x, o.z - a.z), [fx, fz] = ahead(t); let s = 0; for (let u = 0; u <= 20; u += 5) { const k = L.cell(o.x + fx * u, o.z + fz * u); if (k >= 0 && L.depth[k] < .5 && L.steep[k] < .5) s += clamp((L.room[k] - .6) / 1, 0, 1) } return s / 5 }
export class Grip {
  /** true = there must be room for the fall at every step from the snap on (the first rule, for the comparison in the README) */ static strict = false
  state: Hold = 'open'; reason = ''; /** seconds in this state */ age = 0; private timer = 0; private loss = 0; private left = 0; private pause = 0; private more = 0; private step: { t: number; sec: number; a: number[]; o: number[]; A: number[]; O: number[] } | null = null
  /** what happened, for the field book and the count */ pushes = 0; carried = 0; held = 0
  constructor(public side: number, readonly strength: number) {}
  /** the chosen place on the thigh: just before the hip, half a metre to the side */
  patch(o: { x: number; z: number; turn: number; size: number }) { const [fx, fz] = ahead(o.turn), [rx, rz] = right(o.turn), n = o.size, s = this.side; return [o.x + (fx * .39 + rx * s * .49) * n, o.z + (fz * .39 + rz * s * .49) * n] }
  /** metres to that place, angle to it, metres beside the middle line of the prey, metres before its hip */
  line(a: Animal, o: Animal) { const [x, z] = this.patch(o), [fx, fz] = ahead(o.turn), [rx, rz] = right(o.turn), X = a.x - o.x, Z = a.z - o.z; return { d: Math.hypot(x - a.x, z - a.z), yaw: Math.abs(wrap(turnTo(x - a.x, z - a.z) - a.turn)), out: this.side * (X * rx + Z * rz), along: X * fx + Z * fz } }
  private enter(s: Hold, reason = '') { this.state = s; this.age = 0; this.reason = reason }
  /** bite = he wants it now */
  go(m: Living, a: Animal, o: Animal, dt: number, bite: boolean) { const n = o.size, { d, yaw, out } = this.line(a, o), others = m.large.filter(q => q !== a && q !== o && !q.out && !q.dead && Math.abs(q.x - o.x) < 9 && Math.abs(q.z - o.z) < 9), p = o.body.ahead(), space = () => Grip.strict ? room(m.land, others, p.x, p.z, p.turn, this.side, n) : !this.held || holds(m.land, others, p.x, p.z, p.turn, this.side, n, 1 - this.loss), near = d > Q.gripNear.v && d < Q.gripFar.v && yaw < Q.gripSide.v && out > Q.gripOut.v * n; this.age += dt
    if (this.state === 'open') { if (bite && d < Q.gripAsk.v) { if (out < Q.gripOut.v * n) this.enter('slip', 'he was behind its tail, not beside it'); else if (!space()) this.enter('slip', 'no room'); else this.enter('close') } return this.state }
    if (this.state === 'close') { if (!space()) { this.enter('slip', 'no room'); return this.state } if (near && this.age > Q.gripReady.v) this.timer += dt; else this.timer = Math.max(0, this.timer - 2 * dt)
      if (this.timer >= Q.gripHold.v - dt / 2) this.enter('hold'); else if (this.age > Q.gripTry.v || yaw > .76 || d < 3.35 || d > 6.55) this.enter('slip', 'missed'); return this.state }
    if (this.state === 'hold') { this.held += dt; if (!space()) this.enter('slip', !Grip.strict && !free(m.land, p.x, p.z, p.turn, n) ? 'a trunk came between them' : 'no room'); else if (!near) this.enter('slip', 'it tore loose'); else { this.struggle(a, o, dt); if ((this.state as Hold) === 'yield' && !room(m.land, others, o.x, o.z, o.turn, this.side, n)) { if (!Grip.strict && this.more++ < Q.moreSteps.v) { this.state = 'hold'; this.loss = .93 } else this.enter('slip', 'no room') } } return this.state }
    if (this.state === 'yield' && this.age > Q.yields.v) this.enter('fall'); else if (this.state === 'fall' && this.age > Q.falls.v) this.enter('beside'); return this.state }
  /** touched it, and it hurts */ get wound() { return this.held > 0 || this.timer > .1 }
  /** loaded steps, one leg after the other: the prey pulls away, he is dragged along; a pause for breath, then again */
  private struggle(a: Animal, o: Animal, dt: number) { const s = this.side, S = this.step, n = o.size; if (this.pause > 0) this.pause -= dt
    if (S) { S.t += dt; const u = clamp(S.t / S.sec, 0, 1), q = u * u * (3 - 2 * u), mix = (x: number[], y: number[]) => [x[0] + (y[0] - x[0]) * q, x[1] + (y[1] - x[1]) * q, x[2] + wrap(y[2] - x[2]) * q], O = mix(S.o, S.O), A = mix(S.a, S.A); this.carried += Math.hypot(O[0] - o.x, O[1] - o.z); o.body.drag(O[0], O[1], O[2]); a.body.drag(A[0], A[1], A[2]); if (u >= 1) this.step = null; return }
    if (a.v > .05 || o.v > .05) { this.carried += o.v * dt; return } if (this.pause > 0) return
    if (this.loss >= 1 && !this.left) { this.enter('yield'); return }
    const effort = clamp(.5 + .5 * o.needs.breath, 0, 1); if (!this.left) { this.left = effort > .67 ? 3 : 2; this.pushes++ } const last = !--this.left, drive = (.52 + .38 * effort) * (1 - .39 * this.loss) * (last ? .59 : 1) * n, lean = clamp(wrap(turnTo(o.x - a.x, o.z - a.z) - o.turn), -.21, .21), delta = clamp((this.pushes % 2 ? -s * .18 : s * .068) + .24 * lean, -.21, .21), h = o.turn + delta, [fx, fz] = ahead(o.turn + delta / 2), O = [o.x + fx * drive, o.z + fz * drive, h]
    const [px, pz] = this.patch(o), lead = s * wrap(turnTo(px - a.x, pz - a.z) - o.turn), turn = clamp(wrap(h + s * clamp(lead - .09 - s * delta, .66, 1.21) - a.turn), -.19, .19), [gx, gz] = this.patch({ x: O[0], z: O[1], turn: h, size: n }), [ax, az] = ahead(a.turn + turn), dx = gx - ax * 4.76 - a.x, dz = gz - az * 4.76 - a.z, q = Math.min(1, .9 / Math.max(.01, Math.hypot(dx, dz))), sec = .62 - .12 * effort + .11 * this.loss
    this.step = { t: 0, sec, a: [a.x, a.z, a.turn], o: [o.x, o.z, o.turn], A: [a.x + dx * q, a.z + dz * q, a.turn + turn], O }; this.loss += (.15 + .09 * effort) / this.strength; if (last) this.pause = sec + .72 + .56 * this.loss } }
