import type { Walker } from './gait'
/* Owner W12. The visitor in water: wading by depth, swimming with the head out, the current, banks, cold. Numbers only, nothing for the card. ?dry=on: no Aqua at all, the old border at BODY.wade.
   Speeds: people in water choose a clearly lower speed, shorter and slower steps than on land, more so the deeper (aquatic gait studies; about half of the land speed at chest height). The single values of the table are a GUESS.
   Breast stroke with the head out, rhythm, tiredness, cold, the pull of the current on somebody standing: GUESS. */
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a: number, b: number, t: number) => a + (b - a) * t, to = (k: number, dt: number) => 1 - Math.exp(-k * dt)
/** metres of water, share of the speed on land: ankle, knee, thigh, hip, chest (GUESS) */
const SLOW: [number, number][] = [[0, 1], [.1, .9], [.25, .8], [.5, .66], [.75, .55], [.95, .47], [1.3, .36]]
export const WATER = { /** swims from this depth in still water; a current takes the feet earlier (the river here is at most 1.30 m) */ swim: 1.32, lift: .25, /** eye over the surface while swimming */ eye: .15, calm: .65, brisk: 1.0 }
export class Aqua {
  mode: 'dry' | 'wading' | 'swimming' = 'dry'
  /** metres of water under the visitor */ depth = 0
  /** 0 warm .. 1 cold through: time and depth in the water */ cold = 0
  /** 0 .. 1 noise made in the water */ noise = 0
  /** 0 .. 1 tired of swimming */ tired = 0
  /** 0 .. 1 through one stroke */ stroke = 0
  /** pull of the water, m/s */ flow: (x: number, z: number) => [number, number] = () => [0, 0]
  /** something hits the water: one stroke of the arms, a slip at a bank */
  onStroke: (x: number, z: number, strength: number, side: number) => void = () => {}
  /** extra steepness one gets over for a moment after some tries at a bank */ grip = 0
  /** seconds since the feet were last under water */ since = 999; private blend = 0; private level = 0; private t = 0; private hold = 0; private seed = 29; private heave = 0; private tries = 0; private rest = 9; private slipped = false; private side = 1; private lean = [0, 0]
  private rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }
  /** somebody puts the visitor elsewhere */ reset() { this.mode = 'dry'; this.since = 999; this.blend = this.hold = this.heave = this.grip = this.tries = 0; this.lean = [0, 0] }
  /** is this ground low enough over the water to scramble on to? */ low(h: number) { return h - this.level < 1.5 }
  get swimming() { return this.mode === 'swimming' }
  slow(d: number) { for (let i = 1; i < SLOW.length; i++) if (d < SLOW[i][0]) return mix(SLOW[i - 1][1], SLOW[i][1], (d - SLOW[i - 1][0]) / (SLOW[i][0] - SLOW[i - 1][0])); return SLOW[SLOW.length - 1][1] }
  /** a foot in shallow water over soft mud is held now and then */
  stepped(depth: number, mud: number) { if (depth > .03 && depth < .5 && mud > .4 && this.rnd() < mud * .22) this.hold = .3 + .25 * this.rnd() }
  /** share of the speed that is left while the mud holds */ get held() { return this.hold > 0 ? .4 : 1 }
  /** every picture, before the walker moves */
  sense(dt: number, b: Walker) {
    const w = b.w, l = w.water(b.x, b.z), d = this.depth = b.depth; if (l !== null) this.level = l; this.t += dt; this.hold -= dt; this.rest += dt; this.heave -= dt; this.grip = this.heave > 0 && this.tries === 0 ? this.grip : 0
    this.since = d > .02 ? 0 : this.since + dt
    const f = d > .02 ? this.flow(b.x, b.z) : [0, 0], run = Math.hypot(f[0], f[1]), from = WATER.swim - WATER.lift * Math.min(.34, run)
    if (this.mode === 'swimming') { if (d < from - .1) { this.mode = d > .015 ? 'wading' : 'dry'; b.foothold() } } else { this.mode = d > from ? 'swimming' : d > .015 ? 'wading' : 'dry'; if (this.mode === 'swimming') { this.stroke = 0; this.onStroke(b.x, b.z, .45, this.side) } }
    const deep = this.mode === 'swimming' ? 1 : cl(d / 1.2)
    this.cold = cl(this.cold + dt * (deep > .05 ? deep / 240 : -1 / 600)); this.tired = cl(this.tired + dt * (this.mode === 'swimming' ? (.5 + b.speed) / 70 : -1 / 30))
    const v = b.speed, want = this.mode === 'swimming' ? .14 + .22 * cl(v - .3) : d < .03 ? 0 : cl(v / 1.35 * (1.1 - .5 * cl((d - .5) / .6)) + (v > .1 ? .08 : 0)); this.noise += (want - this.noise) * to(3, dt)
  }
  /** where a standing person is carried a little: only while walking, chest deep */
  drift(b: Walker): [number, number] { if (b.speed < .06 || b.depth < .7) return [0, 0]; const f = this.flow(b.x, b.z), k = .35 * cl((b.depth - .7) / .6); return [f[0] * k, f[1] * k] }
  /** a bank too steep to walk up, from the water or its edge: a try or two, then it goes; very steep never */
  bank(slope: number) {
    if (slope > 2.5 || this.heave > 0) return
    if (this.rest > 3) this.tries = 0
    if (!this.tries) this.tries = slope > 1.6 ? 3 : slope > 1 ? 2 : 1
    else if (--this.tries === 0) { this.grip = Math.max(0, slope - .6); this.heave = 3.5; this.rest = 0; return }
    this.heave = 1.3; this.rest = 0; this.slipped = false
  }
  /** swimming: instead of the steps */
  swim(dt: number, b: Walker, wx: number, wz: number, brisk: number) {
    const w = b.w, l = Math.hypot(wx, wz); if (l > 1) { wx /= l; wz /= l }
    const go = Math.min(1, l), period = go > .1 ? mix(1.55, 1.2, brisk) : 1.8, was = this.stroke; this.stroke = (this.stroke + dt / period) % 1
    if (go > .1 && this.stroke < was) this.side = -this.side
    if (was < .12 && this.stroke >= .12) this.onStroke(b.x - Math.sin(b.turn) * .55, b.z - Math.cos(b.turn) * .55, go > .1 ? .22 + .18 * brisk : .1, this.side)
    // arms and legs push once each stroke: the speed comes in waves
    const back = go > .1 && wx * -Math.sin(b.turn) + wz * -Math.cos(b.turn) < -.3 * go ? .65 : 1, pulse = 1 + .3 * Math.sin(2 * Math.PI * (this.stroke - .08)), v = mix(WATER.calm, WATER.brisk, brisk) * (1 - .3 * this.tired) * back * pulse, k = to(2.2, dt)
    b.ux += (wx * v - b.ux) * k; b.uz += (wz * v - b.uz) * k; b.vx = b.ux; b.vz = b.uz
    const f = this.flow(b.x, b.z); let x = b.x + (b.vx + f[0]) * dt, z = b.z + (b.vz + f[1]) * dt
    // what stands out of the water is in the way, what lies deep under it is swum over
    for (let n = 0; n < 3; n++) for (const o of b.solid(x, z, .3)) { if (o[3] < Math.max(.6, b.depth - .5)) continue; const ex = x - o[0], ez = z - o[1], d = Math.hypot(ex, ez) || .01, R = o[2] + .3; if (d < R) { x = o[0] + ex / d * R; z = o[1] + ez / d * R } }
    x = cl(x, w.x0 + 2, w.x0 + w.width - 2); z = cl(z, w.z0 + 2, w.z0 + w.depth - 2); const m = Math.hypot(x - b.x, z - b.z); b.speed += (m / Math.max(dt, 1e-4) - b.speed) * to(14, dt); b.way += m; b.x = x; b.z = z; b.y = w.height(x, z); b.stuck = b.squeeze = 0
    b.effort += (cl(.3 + .25 * go + .35 * brisk * go + .3 * this.tired) - b.effort) * to(.12, dt)
    if (b.speed < .12 && go < .01) b.still += dt; else if (go > .01) b.still = 0
    // body and legs trail under the head
    let turn = Math.atan2(Math.sin(b.turn - b.body), Math.cos(b.turn - b.body)); b.body += turn * to(3, dt)
    const s = Math.sin(b.body), c = Math.cos(b.body), kick = Math.sin(2 * Math.PI * (this.stroke - .5))
    for (const q of b.feet) { const out = q.side * (.12 + .1 * Math.max(0, kick)), behind = .75 + .15 * kick; q.x = x + c * out + s * behind; q.z = z - s * out + c * behind; q.y = this.level - .65 - .1 * kick; q.turn = b.body; q.pitch = -.9; q.roll = 0; q.load = 0; q.mud = 0; q.wet = q.soak = 1 }
  }
  /** the head, after the walker has set it: stroke, current, heaving at a bank; the eye never goes under */
  pose(dt: number, b: Walker) {
    const H = b.head, S = b.settings.sway, swim = this.mode === 'swimming', d = b.depth
    this.blend += ((swim ? 1 : 0) - this.blend) * to(swim ? 2.4 : 2.0, dt); if (dt <= 0) this.blend = swim ? 1 : 0
    // standing in a current one leans against it and rocks
    const f = d > .2 ? this.flow(b.x, b.z) : [0, 0], k = swim ? 0 : cl((d - .2) / .8), k2 = to(1.5, dt); this.lean[0] += (-f[0] * .3 * k - this.lean[0]) * k2; this.lean[1] += (-f[1] * .3 * k - this.lean[1]) * k2
    const run = Math.hypot(f[0], f[1]), rock = S * k * (.35 + 2 * run), T = this.t
    H.x += this.lean[0] + Math.cos(b.turn) * .014 * rock * Math.sin(T * 1.9); H.z += this.lean[1] - Math.sin(b.turn) * .014 * rock * Math.sin(T * 1.9); H.roll += .012 * rock * Math.sin(T * 1.9 + .7 * Math.sin(T * .73))
    if (this.hold > 0) H.y -= .025 * S * Math.min(1, this.hold * 4)
    if (this.heave > 0 && this.tries > 0) { const p = cl((1.3 - this.heave) / 1.3); H.y += .07 * Math.sin(Math.PI * cl(p / .6)) - .05 * Math.sin(Math.PI * cl((p - .6) / .4)); H.pitch -= .05 * Math.sin(Math.PI * p); if (p > .6 && !this.slipped) { this.slipped = true; b.ux *= -.4; b.uz *= -.4; this.onStroke(b.x, b.z, .35, this.side) } }
    if (this.blend > .001) { const p = this.stroke, bob = (.025 * Math.sin(2 * Math.PI * (p - .05)) + .006 * Math.sin(4 * Math.PI * p)) * (.4 + .6 * S), y = this.level + WATER.eye + bob - .012 * this.tired * Math.max(0, -Math.sin(2 * Math.PI * p))
      H.y = mix(H.y, y, this.blend); H.pitch += .012 * S * this.blend * Math.sin(2 * Math.PI * (p - .15)); H.roll += .01 * S * this.blend * Math.sin(Math.PI * p) * this.side; b.hip.y = mix(b.hip.y, this.level - .45, this.blend) }
    if (d > .5) H.y = Math.max(H.y, this.level + .12)
  }
}
