/* Soft flesh on stiff bones (docs/SOFT.md). Every soft part is an ellipsoid in the resting body with a smooth edge. The flesh in it hangs on its bone by one damped spring in the world: the bone goes ahead, the flesh follows late, swings once or twice and is still. Only how the bone really moves drives it (footfall, turning, braking, a shaken head), so nothing here is a movement of its own.
   Per animal and part one pixel in its row of the bone picture (after the 8 of skin.ts): where the flesh is away from its place (resting body, metres), and how much thicker or thinner the part is. The card moves the skin there by that much and tilts the normal with it (place() in skin.ts). Skull, beak, horn, claws, shins, feet, hands and the end of the tail are held: exactly 0.
   ?soft=off: as before. Beyond 45 m nothing. Middle and low quality: only belly, throat and thigh. */
export const PARTS = 11
export interface Part { name: string; bone: string; at: [number, number, number]; r: [number, number, number]; /** swings a second for the grown animal; a smaller one swings faster, with 1 / root of its size */ hz: number; /** share of the damping at which it would not swing at all */ damp: number; /** most it may be away, m, in the grown animal */ most: number; /** how willingly it goes to the side, up and down, forward and back */ give: [number, number, number]; /** -1 left leg, 1 right leg: this part is hit by that foot */ leg?: -1 | 1; front?: boolean; /** seconds the shock needs from the sole up to it */ late?: number; /** share of the shock */ hit?: number; /** how much thicker the muscle is while it pushes (share) */ push?: number; main?: boolean; /** worked out from the mesh: how much thinner for a metre away, so that the volume stays */ vol?: [number, number, number] }
type P = Part['at']; const two = (p: Omit<Part, 'name'> & { name: string }): Part[] => ([-1, 1] as const).map(s => ({ ...p, name: p.name + (s < 0 ? '.L' : '.R'), bone: /\d$/.test(p.bone) ? p.bone : p.bone + (s < 0 ? '.L' : '.R') /* the trunk has only one */, at: [s * p.at[0], p.at[1], p.at[2]] as P, leg: s }))
/** where the soft parts are: read off the resting bodies (m). What is soft is KNOWN from living animals or RELATIVE, the numbers of the springs are GUESS inside what the films show (docs/SOFT.md) */
export const SOFT: Record<string, { long: number; stiff: RegExp; parts: Part[] }> = {
  trex: { long: 6.249, stiff: /^(head|jaw|eye|mt|foot|toe|fore|mc|hand|t[5-8])/, parts: [
    { name: 'throat', bone: 'n3', at: [0, 2.25, -3.30], r: [.42, .46, .80], hz: 2.8, damp: .30, most: .045, give: [1.35, 1, .6], late: .09, hit: -1.6, main: true },
    { name: 'belly', bone: 'd2', at: [0, 1.52, -1.32], r: [.80, .52, 1.12], hz: 2.5, damp: .30, most: .080, give: [.6, 1, .5], late: .05, hit: -3.2 /* the trunk is caught, the belly falls on for a moment */, main: true },
    ...two({ name: 'thigh', bone: 'femur', at: [.76, 2.22, -.22], r: [.55, .66, .66], hz: 3.2, damp: .32, most: .040, give: [.45, .7, .7], late: .09, hit: 1.8, push: .07, main: true }),
    ...two({ name: 'flank', bone: 'd1', at: [.60, 2.20, -1.12], r: [.40, .66, .46], hz: 2.6, damp: .32, most: .030, give: [.5, .7, .5] }),
    ...two({ name: 'calf', bone: 'tibia', at: [.72, 1.46, -.40], r: [.42, .44, .44], hz: 3.8, damp: .34, most: .025, give: [.45, .7, .7], late: .04, hit: 1.5, push: .035 }),
    ...two({ name: 'shoulder', bone: 'scap', at: [.60, 2.42, -2.02], r: [.40, .62, .62], hz: 3, damp: .4, most: .022, give: [.4, .6, .9] }),
    { name: 'tail', bone: 't1', at: [0, 2.40, .82], r: [.78, .52, .90], hz: 2.8, damp: .34, most: .035, give: [1, 1, .5] }] },
  edmonto: { long: 5.87, stiff: /^(head|jaw|eye|mt|foot|toe|fore|mc|hand|t[1-8])/, parts: [
    { name: 'throat', bone: 'n3', at: [0, 1.70, -3.10], r: [.34, .46, .85], hz: 2.8, damp: .30, most: .040, give: [1.35, 1, .6], late: .09, hit: -1.6, main: true },
    { name: 'belly', bone: 'd2', at: [0, 1.27, -1.15], r: [.72, .50, 1.05], hz: 2.5, damp: .28, most: .080, give: [.6, 1, .5], late: .05, hit: -3.2, main: true },
    ...two({ name: 'thigh', bone: 'femur', at: [.66, 1.82, -.14], r: [.46, .60, .56], hz: 3.4, damp: .32, most: .035, give: [.45, .7, .7], late: .08, hit: 1.8, push: .07, main: true }),
    ...two({ name: 'flank', bone: 'd1', at: [.52, 1.82, -.85], r: [.36, .58, .44], hz: 2.7, damp: .32, most: .030, give: [.5, .7, .5] }),
    ...two({ name: 'calf', bone: 'tibia', at: [.72, 1.08, -.18], r: [.34, .36, .38], hz: 4, damp: .34, most: .020, give: [.45, .7, .7], late: .035, hit: 1.5, push: .035 }),
    ...two({ name: 'shoulder', bone: 'scap', at: [.50, 1.90, -1.98], r: [.34, .56, .56], hz: 3, damp: .4, most: .022, give: [.4, .6, .9], front: true, hit: .5, late: .06 })] },
  trike: { long: 3.64, stiff: /^(head|jaw|foot|toes|fore|hand|fing|tail[2-5])/, parts: [
    { name: 'throat', bone: 'neck2', at: [0, .98, -1.62], r: [.42, .36, .62], hz: 2.8, damp: .30, most: .040, give: [1.35, 1, .6], late: .09, hit: -1.6, main: true },
    { name: 'belly', bone: 'back2', at: [0, .84, .06], r: [.92, .46, 1.05], hz: 2.4, damp: .28, most: .080, give: [.6, 1, .5], late: .05, hit: -3.2, main: true },
    ...two({ name: 'thigh', bone: 'fem', at: [.72, 1.58, .88], r: [.46, .62, .52], hz: 3.3, damp: .32, most: .028, give: [.4, .5, .5], late: .08, hit: 1.8, push: .07, main: true }),
    ...two({ name: 'flank', bone: 'back1', at: [.72, 1.40, .32], r: [.38, .60, .46], hz: 2.6, damp: .32, most: .030, give: [.5, .7, .5] }),
    ...two({ name: 'calf', bone: 'tib', at: [.70, .86, .76], r: [.32, .34, .34], hz: 4, damp: .34, most: .018, give: [.45, .7, .7], late: .035, hit: 1.5, push: .03 }),
    ...two({ name: 'shoulder', bone: 'scap', at: [.62, 1.50, -.74], r: [.38, .60, .52], hz: 3, damp: .4, most: .022, give: [.4, .6, .9], front: true, hit: .7, late: .06 })] },
  ankylo: { long: 3.71, stiff: /^(head|jaw|mt|foot|toe|fore|mc|hand|t[2-8])/, parts: [
    { name: 'throat', bone: 'n3', at: [0, .84, -2.36], r: [.34, .28, .44], hz: 3, damp: .32, most: .030, give: [1.6, 1, .7], late: .09, hit: -.8, main: true },
    { name: 'belly', bone: 'd2', at: [0, .58, -.92], r: [.92, .42, 1.05], hz: 2.6, damp: .30, most: .060, give: [.6, 1, .5], late: .05, hit: -1.7, main: true },
    ...two({ name: 'thigh', bone: 'femur', at: [.62, .95, -.05], r: [.36, .42, .42], hz: 3.6, damp: .34, most: .022, give: [.45, .7, .7], late: .06, hit: 1, push: .03, main: true })] },
  thescelo: { long: 2.25, stiff: /^(head|jaw|eye|mt|foot|toe|fore|mc|hand|t[1-8])/, parts: [
    { name: 'throat', bone: 'n3', at: [0, .74, -1.12], r: [.11, .14, .26], hz: 5, damp: .34, most: .010, give: [1.5, 1, .7], late: .09, hit: -.2, main: true },
    { name: 'belly', bone: 'd2', at: [0, .50, -.42], r: [.24, .18, .38], hz: 4.4, damp: .32, most: .020, give: [.6, 1, .5], late: .05, hit: -.4, main: true },
    ...two({ name: 'thigh', bone: 'femur', at: [.19, .66, -.08], r: [.14, .20, .22], hz: 5.5, damp: .36, most: .009, give: [.45, .7, .7], late: .02, hit: .4, push: .035, main: true })] } }
/** ?soft=off. `on`: tests may switch it while the page runs */
export const SWITCH = { on: typeof location === 'undefined' || new URLSearchParams(location.search).get('soft') !== 'off' }; (globalThis as any).animalSoft = SWITCH
/** soft edge of a part and how it falls off: 1 in the middle, 0 with no kink at the edge */
export const edge = (t: number) => t <= 0 ? 0 : t * t * (3 - 2 * t)
export interface Flesh { parts: Part[]; stiff: [number, number]; /** size of the resting mesh against the grown one of the table */ k: number }
/** the parts of one mesh (its own bones, its own size), and how much each has to get thinner when it hangs out, so that the body keeps its volume: worked out on the third stage of the mesh */
export function flesh(j: { animal: string; bones: string[]; half: number[] }, p: Int16Array, index: Uint16Array): Flesh | null { const T = SOFT[j.animal]; if (!T) return null; const k = j.half[2] / T.long, stiff: [number, number] = [0, 0]; j.bones.forEach((b, i) => { if (T.stiff.test(b)) stiff[i >> 5] |= 1 << (i & 31) })
  const parts = T.parts.map(q => ({ ...q, at: q.at.map(v => v * k) as P, r: q.r.map(v => v * k) as P, most: q.most * k })), h = j.half, V = (i: number) => [p[i * 4] / 32767 * h[0], p[i * 4 + 1] / 32767 * h[1], p[i * 4 + 2] / 32767 * h[2]]
  const D = parts.map(() => [0, 0, 0, 0]); for (let i = 0; i < index.length; i += 3) { const a = V(index[i]), b = V(index[i + 1]), c = V(index[i + 2]), m = [0, 1, 2].map(x => (a[x] + b[x] + c[x]) / 3), u = b.map((v, x) => v - a[x]), v = c.map((q, x) => q - a[x]), n = [(u[1] * v[2] - u[2] * v[1]) / 2, (u[2] * v[0] - u[0] * v[2]) / 2, (u[0] * v[1] - u[1] * v[0]) / 2]
    parts.forEach((q, i) => { let l = 1; for (let x = 0; x < 3; x++) l -= ((m[x] - q.at[x]) / q.r[x]) ** 2; const w = edge(l); if (w) { const d = D[i]; for (let x = 0; x < 3; x++) { d[x] += w * n[x]; d[3] += w * n[x] * (m[x] - q.at[x]) } } }) }
  parts.forEach((q, i) => { const d = D[i]; const most = .7 / k, of = (v: number) => d[3] > 1e-6 ? Math.max(-most, Math.min(most, v / d[3])) : 0 /* never more than 3 % thinner */; q.vol = [of(d[0]), of(d[1]), of(d[2])] }); return { parts, stiff, k } }
const G = 9.81, W = [0, 0, 0], Z = [0, 0, 0]
/** the springs of one animal */
export class Wobble { private is: Float64Array; private bone: Int32Array; private known = 0; /** per part: place and speed of the bone's point, place and speed of the flesh against it (world, m), shock still under way (seconds, m/s), muscle */ private S: number; readonly out: Float32Array
  constructor(public flesh: Flesh, bones: string[]) { const n = flesh.parts.length; this.S = 16; this.is = new Float64Array(n * 16); this.bone = Int32Array.from(flesh.parts, q => bones.indexOf(q.bone)); this.out = new Float32Array(PARTS * 4); if (this.bone.some(b => b < 0)) throw Error('soft: a bone is missing') }
  /** it was away or was put somewhere else: the flesh hangs still */
  still() { this.known = 0; this.out.fill(0); this.is.fill(0) }
  /** a foot came down. Shock in m/s: more the faster it goes (GUESS) */
  hit(side: number, front: boolean, speed: number) { if (!this.known) return; this.flesh.parts.forEach((q, i) => { if (q.hit && (!q.leg || q.leg === side) && !!q.front === front) { const o = i * this.S; this.is[o + 12] = q.late ?? 0; this.is[o + 13] = q.hit * (.07 + .025 * Math.min(speed, 10)) } }) }
  /** M: the bones, resting body -> world, 3 x 4 each, from o on. down: which legs (-1/1, hind) push, 0..1 */
  step(dt: number, M: ArrayLike<number>, o0: number, push: (side: number) => number, all: boolean) { const { parts, k } = this.flesh, s = this.is, O = this.out; if (!SWITCH.on) { if (this.known) this.still(); return } if (dt < 1e-5) return; if (dt > .25) this.still()
    for (let i = 0; i < parts.length; i++) { const q = parts[i], b = o0 + this.bone[i] * 12, o = i * this.S; if (!all && !q.main) { O[i * 4] = O[i * 4 + 1] = O[i * 4 + 2] = O[i * 4 + 3] = 0; continue }
      const g2 = M[b] * M[b] + M[b + 4] * M[b + 4] + M[b + 8] * M[b + 8], g = Math.sqrt(g2), own = 2 * Math.PI * q.hz / Math.sqrt(g * k), damp = q.damp * own, ring = own * Math.sqrt(1 - q.damp * q.damp); let shock = 0
      for (let r = 0; r < 3; r++) { const x = M[b + r * 4] * q.at[0] + M[b + r * 4 + 1] * q.at[1] + M[b + r * 4 + 2] * q.at[2] + M[b + r * 4 + 3], v = this.known ? (x - s[o + r]) / dt : 0, dv = this.known > 1 ? v - s[o + 3 + r] : 0; s[o + r] = x; s[o + 3 + r] = v; W[r] = dv; shock += dv * dv } if (shock > 64) { W[0] = W[1] = W[2] = 0; for (let r = 6; r < 12; r++) s[o + r] = 0 }      // nobody's bones jump like this: it was put somewhere else
      if (!this.known) for (let r = 0; r < 3; r++) s[o + 6 + r] = ((r === 1 ? -1 : 0) + M[b + r * 4 + 1] / g) * G / (own * own)
      let left = dt; const free = (t: number) => { const e = Math.exp(-damp * t), c = Math.cos(ring * t), n = Math.sin(ring * t) / ring; for (let r = 0; r < 3; r++) { const z0 = ((r === 1 ? -1 : 0) + M[b + r * 4 + 1] / g) * G / (own * own), y = s[o + 6 + r] - z0, v = s[o + 9 + r]; s[o + 6 + r] = z0 + e * (y * (c + damp * n) + v * n); s[o + 9 + r] = e * (v * (c - damp * n) - y * own * own * n) } }
      for (let r = 0; r < 3; r++) s[o + 9 + r] -= W[r]; if (s[o + 13]) { const t = s[o + 12]; if (t < left) { free(t); s[o + 10] += s[o + 13]; s[o + 13] = 0; left -= t } else s[o + 12] = t - left } free(left)
      // into the resting body; far away from its place the skin holds it more and more
      const most = q.most * g, a = s[o + 6], c = s[o + 7], d = s[o + 8]; for (let r = 0; r < 3; r++) Z[r] = (M[b + r] * a + M[b + 4 + r] * c + M[b + 8 + r] * d) / g2 * q.give[r]; const l = Math.hypot(Z[0], Z[1], Z[2]) * g, h = l > 1e-9 ? most * Math.tanh(l / most) / l : 1; if (q.push) { const to = q.leg ? push(q.leg) : 0; s[o + 14] += (to - s[o + 14]) * (1 - Math.exp(-dt / (to > s[o + 14] ? .09 : .16))) } const V = q.vol!; O[i * 4] = Z[0] * h; O[i * 4 + 1] = Z[1] * h; O[i * 4 + 2] = Z[2] * h; O[i * 4 + 3] = -(V[0] * O[i * 4] + V[1] * O[i * 4 + 1] + V[2] * O[i * 4 + 2]) + (q.push ?? 0) * s[o + 14] }
    if (this.known < 2) this.known++ }
}
