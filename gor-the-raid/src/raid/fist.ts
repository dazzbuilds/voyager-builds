import * as THREE from 'three'
import type { Hold } from '../me/eye3'
import { GRIP, HOLD } from '../me/steer'
import type { Hero3 } from '../me/third'
import type { Troll } from './troll'
/* Gor in the troll's fist. His breast is where the fist is, the legs kick in the air, the left hand pushes against the thumb, and with the left mouse button the axe goes into that thumb: a short blow led by the arm alone, out of a raised hand, 0.15 s long. Afterwards he flies, turning over, until the ground has him.
   third.ts leaves the body alone while something carries him (POSE.seat), so everything of it is set here, late in the picture, when the troll has moved. */
const V = () => new THREE.Vector3, cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), UP = new THREE.Vector3(0, 1, 0)
const A = V(), B = V(), C = V(), D = V(), E = V(), X = V(), Y = V(), Z = V(), TH = V(), M = new THREE.Matrix4, Q = new THREE.Quaternion, BACK = GRIP.clone().invert()
/** over his shoulder up to the face of the one who has him */ const ARM: Hold = { back: 2.75, side: 1.05, up: 1.62, lens: 1.06 }
/** how long the blow falls, how long the steel sits in the thumb, how long until he can strike again */ const FALL = .15, STAY = .08, ALL = .36
export class InFist {
  /** seconds since he was taken, since the blow began (< 0: none), since he flies */ t = 0; blow = -1; air = 0; private met = false; private want = false; private spin = 0; private k = 0; private gaze = V()
  begin() { this.t = this.air = this.spin = this.k = 0; this.blow = -1; this.met = this.want = false }
  /** the button */ strike() { if (this.blow >= 0) { if (this.blow > .12) this.want = true; return } this.blow = 0; this.met = false }
  /** a hand with the axe: the edge lies in `at`, the haft points along y, the edge along e */ private held(at: THREE.Vector3, y: THREE.Vector3, e: THREE.Vector3, size: number, hand: THREE.Vector3, turn: THREE.Quaternion) { Y.copy(y).normalize(); Z.copy(e).addScaledVector(Y, -e.dot(Y)).normalize().negate(); X.crossVectors(Y, Z); Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)); turn.copy(Q).multiply(BACK); hand.copy(at).addScaledVector(Y, -.75).addScaledVector(Z, .17).sub(E.copy(HOLD).multiplyScalar(size).applyQuaternion(turn)) }
  /** one picture. at = the middle of him; flies = the hand is open. true = the steel has just met the thumb */
  put(dt: number, H: Hero3, T: Troll, at: THREE.Vector3, flies: boolean) { const o = H.o_, [L, R] = o.arms; this.t += dt; this.k = cl(this.t / .18); let hit = false; o.self.value = 0; for (const m of o.meshes) m.visible = !m.name.endsWith('depth') || H.ctx.quality.depth; L.k = R.k = 0; o.look = this.gaze.copy(T.orc.head); o.effort = 1; o.fist[1] += (1 - o.fist[1]) * Math.min(1, dt * 14); o.fist[0] += (.55 - o.fist[0]) * Math.min(1, dt * 14)
    const v = H.ctx.visitor, h = T.orc.head, axe = !!H.axe && !H.lost
    if (flies) { this.air += dt; this.spin += dt * 5.2; const c = o.kind.clips.kicked_back ? 'kicked_back' : 'hit_heavy'; if (o.clip.name !== c) o.play(c, { fade: .12, pace: .55 }); o.turn = v.turn; C.set(Math.cos(o.turn), 0, -Math.sin(o.turn)); o.tilt.setFromAxisAngle(C, -Math.min(this.spin, 5.6)) }
    else { const c = o.kind.clips.fight_run ? 'fight_run' : 'run_heavy'; if (o.clip.name !== c) o.play(c, { fade: .15, pace: .9 }); o.pace = .75 + .35 * Math.sin(this.t * 2.3) ** 2; /* his own frame looks at the face; he writhes */ const to = Math.atan2(at.x - h.x, at.z - h.z); o.turn = to; C.set(Math.cos(to), 0, -Math.sin(to)); const w = Math.sin(this.t * 9.5) * .10, n = Math.sin(this.t * 6.1 + 1) * .09; o.tilt.setFromAxisAngle(C, .16 + w); o.tilt.multiply(Q.setFromAxisAngle(D.set(Math.sin(to), 0, Math.cos(to)), n)); o.twist.set(.25 * Math.sin(this.t * 7.3), .1, .12 * Math.sin(this.t * 5.1)) }
    o.update(dt); for (let i = 0; i < 2; i++) { A.copy(at).sub(o.bone('Spine1').at); o.at.add(A); o.update(0, true) }
    if (!flies) { const S = o.size, f = D.set(-Math.sin(o.turn), 0, -Math.cos(o.turn)).clone(), r = C.set(Math.cos(o.turn), 0, -Math.sin(o.turn)).clone(), sh = o.bone('RightArm').at, tb = T.orc.bone('RightThumb2'), t1 = T.orc.bone('RightThumb1').at; TH.copy(tb.at); { /* the near side of it, between its two joints */ B.subVectors(TH, t1).multiplyScalar(.35); TH.add(B); B.subVectors(sh, TH).normalize(); TH.addScaledVector(B, .09 * T.orc.size) }
      if (this.blow >= 0) { this.blow += dt; if (!this.met && this.blow >= FALL) { this.met = true; hit = true } if (this.blow > ALL) { this.blow = -1; if (this.want) { this.want = false; this.strike() } } }
      const b = this.blow, w = b < 0 ? 0 : b < FALL ? (b / FALL) ** 2 : b < FALL + STAY ? 1 : 1 - cl((b - FALL - STAY) / (ALL - FALL - STAY)), W = w * w * (3 - 2 * w) * .4 + w * .6
      const h0 = V(), h1 = V(), q0 = new THREE.Quaternion, q1 = new THREE.Quaternion, sway = .05 * Math.sin(this.t * 8)
      if (axe) { /* raised beside the head; then down into the thumb */ A.copy(sh).addScaledVector(UP, 1.02 * S + sway).addScaledVector(r, .20 * S).addScaledVector(f, -.22 * S); this.held(A, B.copy(UP).multiplyScalar(.9).addScaledVector(f, -.42).addScaledVector(r, .10), E.copy(f).addScaledVector(UP, .3).clone(), S, h0, q0); B.subVectors(TH, sh).normalize(); this.held(TH, B.multiplyScalar(.8).addScaledVector(f, .35).addScaledVector(UP, -.15).clone(), V().copy(UP).negate().addScaledVector(f, .25), S, h1, q1) }
      else { h0.copy(sh).addScaledVector(UP, .22 * S + sway).addScaledVector(r, .16 * S).addScaledVector(f, -.06); q0.copy(o.bone('RightHand').turn); B.subVectors(TH, sh).normalize(); h1.copy(TH).addScaledVector(B, -.13 * S); q1.copy(q0) }
      const reach = (s: 0 | 1, to: THREE.Vector3, turn: THREE.Quaternion, pole: THREE.Vector3, k: number) => { const g = o.arms[s], a = o.bone((s ? 'Right' : 'Left') + 'Arm').at; g.at.copy(to); B.subVectors(g.at, a); if (B.length() > .70 * S) g.at.copy(a).addScaledVector(B.normalize(), .70 * S); g.turn.copy(turn); g.pole.copy(pole); g.k = k }
      reach(1, h0.lerp(h1, W), q0.slerp(q1, W), V().copy(r).multiplyScalar(.8).addScaledVector(UP, -.5), this.k)
      /* the other hand against the thumb */ const la = o.bone('LeftArm').at; B.subVectors(TH, la).normalize(); reach(0, A.copy(TH).addScaledVector(B, -.16 * S).addScaledVector(r, -.12 * S), o.bone('LeftHand').turn, V().copy(r).multiplyScalar(-.9).addScaledVector(UP, -.3), this.k * .9); o.update(0, true); this.at.copy(TH) }
    if (axe && H.axe) { const x = H.axe, ha = o.bone('RightHand'); x.turn.copy(ha.turn).multiply(GRIP); x.at.copy(HOLD).multiplyScalar(o.size).applyQuaternion(ha.turn).add(ha.at); x.on = true; x.rune = Math.max(x.rune, .5) }
    /* the camera: behind him, his back and the face before him in one picture */ const e = H.eye; e.pull = null; e.shot = null; e.hold = ARM; if (!flies) { A.copy(at).setY(at.y + .35); B.copy(h).lerp(A, .55); const d = Math.hypot(B.x - at.x, B.z - at.z) + ARM.back; v.pitch += (Math.atan2(B.y - (at.y + .42), d) - .03 - v.pitch) * Math.min(1, dt * 4) } else v.pitch += (-.12 - v.pitch) * Math.min(1, dt * 2)
    return hit }
  /** the place on the thumb (world) */ readonly at = V()
  /** he stands again */ end(H: Hero3) { const o = H.o_; o.tilt.identity(); o.twist.set(0, 0, 0); for (const a of o.arms) a.k = 0 }
}
