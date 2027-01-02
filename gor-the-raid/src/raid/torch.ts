import * as THREE from 'three'
import type { FireApi } from '../fire'
import { Fighter, type Blow, type Fight, type Look } from '../fight'
import type { Man } from '../orcs/mind'
/* One with a torch. He does not want to fight: he runs through the gap to the great hall, past everybody, and throws it into the thatch. Struck on the way he turns and fights with what he has in his hand. */
export class Torch extends Fighter {
  /** he has been struck: now he fights */ angry = false; /** the torch is in the hall */ arrives: (() => void) | null = null; /** metres a second */ quick = 3.9; private fire: number | null = null; private thrown = -1; private from = new THREE.Vector3; private to = new THREE.Vector3; private at_ = new THREE.Vector3; private done = false
  constructor(F: Fight, man: Man, readonly flames: FireApi, look: Look, to: [number, number, number]) { super(F, man, 1, { weapon: 'torch', reach: 1.3, ...look }); this.to.set(...to) }
  protected override choose() { if (this.angry || this.done) super.choose(); else this.target = null }
  override update(dt: number) { super.update(dt); if (!this.angry && !this.done && this.state === 'seek' && !this.route.length && this.thrown < 0) { /* there: it flies */ const o = this.orc; o.turn = Math.atan2(o.at.x - this.to.x, o.at.z - this.to.z); this.act('throw_axe', 1.25, .12); this.thrown = 0 }
    if (!this.angry && !this.done && this.state === 'seek' && this.route.length && this.quick !== 3.9) { const k = this.quick / 3.9; this.vx *= 1 - (1 - k) * Math.min(1, dt * 5); this.vz *= 1 - (1 - k) * Math.min(1, dt * 5) }
    if (this.thrown >= 0 && !this.done) { const was = this.thrown; this.thrown += dt; if (was < .46 && this.thrown >= .46 && this.weapon) { this.from.copy(this.now.b) } if (this.thrown >= .46) { const u = Math.min(1, (this.thrown - .46) / .7); this.at_.lerpVectors(this.from, this.to, u); this.at_.y += Math.sin(u * Math.PI) * 1.1; if (this.weapon) { this.F.props?.drop(this.weapon); this.weapon = null } if (u >= 1) { this.done = true; this.out(); this.arrives?.(); this.angry = true; this.hp = Math.min(this.hp, 30) } else this.burns(this.at_, .34) } }
    if (this.weapon && this.alive) this.burns(this.at_.copy(this.now.b), .30); else if (!this.alive) this.out() }
  /** the flame goes where the torch goes */ private burns(p: THREE.Vector3, size: number) { const f = this.flames; if (this.fire !== null) f.out(this.fire); this.fire = f.burn(p.x, p.y - .12, p.z, size, .05); f.strength[this.fire] = 1 }
  private out() { if (this.fire !== null) { this.flames.out(this.fire); this.fire = null } }
  override leaves() { this.out() }
  override take(b: Blow) { const r = super.take(b); if (r !== 'none' && this.alive && this.thrown < 0) { this.angry = true; this.route.length = 0 } return r }
}
