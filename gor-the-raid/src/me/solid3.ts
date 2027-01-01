/* He and the hard things of the village (walk/hard.ts): shoulders turn where it is narrow, hands stay out of the wood, and whoever runs into a post feels it. */
import * as THREE from 'three'
import type { Ctx } from '../core/types'
import type { Orc } from '../orcs/body'
import type { Fight } from '../fight'
import type { SnowApi } from '../snow'
import type { Eye3 } from './eye3'
import { HARD } from '../walk/hard'
import { BODIES, CLOTH, Cloths } from '../ward/cloth'
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), G = { x: 0, z: 0 }, A = new THREE.Vector3, B = new THREE.Vector3, C = new THREE.Vector3
export class Solid3 {
  /** the upper body turns by this much, + = to the left */ turn = 0; /** 0..1 how narrow it is */ tight = 0; /** left, right: how far the hand is held back */ readonly off = [new THREE.Vector3, new THREE.Vector3]; private side = 1
  constructor(private ctx: Ctx, private eye: Eye3) {}
  /** where it is narrow the shoulder that would touch goes back */
  narrow(dt: number, o: Orc, fight?: Fight) { BODIES.clear(); BODIES.add(o); Cloths.own = o; for (const f of fight?.list ?? []) BODIES.add(f.orc)
    const H = HARD.map; let want = 0, k = 0; if (H && H.inside(o.at.x, o.at.z)) { const c = Math.cos(o.turn), s = Math.sin(o.turn), w = .42 * o.size, l = H.at(o.at.x - c * w, o.at.z + s * w, 1), r = H.at(o.at.x + c * w, o.at.z - s * w, 1), room = .15, L = cl((room - l) / room), R = cl((room - r) / room); if (Math.abs(L - R) > .25) this.side = L > R ? 1 : -1; k = Math.max(L, R); want = this.side * k * .80 } this.turn += (want - this.turn) * Math.min(1, dt * 9); this.tight += (k - this.tight) * Math.min(1, dt * 7) }
  /** 0..1: a hide hangs right before him and the left hand goes ahead to it */ part = 0
  /** metres to the hide in his way */ near = 9;
  curtain(dt: number, o: Orc, go: boolean) { const fx = -Math.sin(o.turn), fz = -Math.cos(o.turn); let d = -1; if (go) for (const c of CLOTH.all) { const q = c.ahead(o.at.x, o.at.z, fx, fz); if (q >= 0 && (d < 0 || q < d)) d = q } if (d >= 0) this.near = d; const want = d < 0 ? 0 : cl((1.15 - d) / .45); this.part += (want - this.part) * Math.min(1, dt * (want > this.part ? 8 : 5)); if (this.part < .01) this.part = 0; return this.part }
  /** hands and fore arms do not go into walls: how far each has to be moved */
  hands(dt: number, o: Orc, ground: number) { const H = HARD.map; for (const s of [0, 1] as const) { const q = this.off[s]; C.set(0, 0, 0); if (H && H.inside(o.at.x, o.at.z)) { const S = s ? 'Right' : 'Left', sh = o.bone(S + 'Arm').at, el = o.bone(S + 'ForeArm').at, ha = o.bone(S + 'Hand').at, band = (p: THREE.Vector3) => { const y = p.y - ground; return y > .42 && y < 1.95 ? y > 1.05 ? 1 : 0 : -1 }
        for (let i = 2; i <= 6; i++) { A.lerpVectors(sh, ha, i / 6); const b = band(A); if (b < 0 || H.at(A.x, A.z, b as 0 | 1) > .13) continue; A.lerpVectors(sh, ha, Math.max(.45, (i - 1) / 6)); const g = H.out(A.x, A.z, b as 0 | 1, G); C.subVectors(A, ha); C.x += g.x * .05; C.z += g.z * .05; break }
        if (C.lengthSq() === 0) { const b = band(el); if (b >= 0) { const d = H.at(el.x, el.z, b as 0 | 1); if (d < .09) { const g = H.out(el.x, el.z, b as 0 | 1, G); C.set(g.x, 0, g.z).multiplyScalar(.09 - d + .06) } } } }
      q.lerp(C, Math.min(1, dt * 26)); if (q.lengthSq() < 1e-6) q.set(0, 0, 0) } }
  /** n = the way back from it, v = how fast he went into it. Gives back how hard it was, 0..1; below 0 = it broke */
  bump(b: { x: number; z: number; v: number; soft: boolean }, o: Orc, F: Fight | null, snow: SnowApi | undefined) { const k = cl((b.v - 1.4) / 3.2), n = A.set(b.x, 0, b.z), at = B.set(o.at.x - b.x * .42, o.at.y + 1.25, o.at.z - b.z * .42), ear = F?.ear
    if (b.soft && b.v > 1.9 && F?.smash?.(at.clone(), new THREE.Vector3(-b.x, 0, -b.z), .4 + k)) { o.shove(n, .35 + .3 * k, .15); this.eye.push(n, .03); this.eye.shake(.22); ear?.play('punch_armor', { at: at as never, gain: -6, rate: .8 }); return -1 }
    o.shove(n, .30 + .85 * k, .25 + .5 * k); this.eye.push(n, .012 + .05 * k); if (k > .3) this.eye.shake(.10 + .20 * k)
    ear?.play(k > .5 ? 'fall_wood' : 'step_wood', { at: at as never, gain: k > .5 ? -5 : -1, rate: k > .5 ? 1.3 : .75 }); if (k > .25) ear?.play('punch_armor', { at: at as never, gain: -9, rate: .85 }); if (k > .5) ear?.play('g_effort', { gain: -5 })
    // what lay on it comes down
    if (k > .2 && snow) { snow.burst(C.set(at.x, o.at.y + 2.15, at.z).clone(), new THREE.Vector3(b.x * .5, -1.1, b.z * .5), .25 + .55 * k, { lumps: 3 + (k * 9 | 0), powder: 4 + (k * 6 | 0), spread: .9, size: .035 }); if (k > .5) ear?.play('snow_roof', { at: at as never, gain: -11, rate: 1.35 }) }
    return k }
}
