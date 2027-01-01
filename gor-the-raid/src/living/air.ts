import type { Land } from './land'
import { NUMBERS as Q } from './numbers'
/* M1. The wind of this morning, what it carries, and the smell of steps on the ground. */
export class Air {
  /** direction the wind blows TO, radians like every turn: 0 = towards -z */ turn: number; /** m/s between the trunks */ speed: number; private t = 0
  constructor(private from: number, private calm: number, private seed: number) { this.turn = from; this.speed = calm; this.step(0) }
  /** it swings slowly: three waves of different length, no two mornings alike */
  step(dt: number) { this.t += dt; const t = this.t, s = this.seed * 100, swing = Q.windSwing.v * Math.PI / 180; this.turn = this.from + swing * (.6 * Math.sin(t / 310 + s) + .3 * Math.sin(t / 97 + s * 1.7) + .1 * Math.sin(t / 31 + s * 2.3)); this.speed = Math.max(.08, this.calm * (1 + .45 * Math.sin(t / 143 + s * 3.1) + .2 * Math.sin(t / 41 + s))) }
  /** how strongly somebody at (x, z) smells a source at (sx, sz): 0 nothing .. 1 beside it. A widening ribbon down the wind, and a little in all directions near by */
  smell(x: number, z: number, sx: number, sz: number, reach: number) { const dx = x - sx, dz = z - sz, fx = -Math.sin(this.turn), fz = -Math.cos(this.turn), along = dx * fx + dz * fz, d = Math.hypot(dx, dz), near = Math.max(0, 1 - d / 12) * .8; if (along <= 0 || along > reach) return near; const across = Math.abs(dx * fz - dz * fx), wide = 3 + along * Q.plume.v; return Math.max(near, (1 - along / reach) * Math.exp(-((across / wide) ** 2))) }
}
/** smell of steps: who went over this square (4 m) when. A nose reads which of two neighbours is fresher */
export class Trails { private nx: number; private when: Float32Array; private who: Int16Array; constructor(private land: Land) { this.nx = Math.ceil(land.nx / 4); const n = this.nx * Math.ceil(land.nz / 4); this.when = new Float32Array(n).fill(-1e9); this.who = new Int16Array(n).fill(-1) }
  private k(x: number, z: number) { return Math.floor((x - this.land.x0) / 4) + Math.floor((z - this.land.z0) / 4) * this.nx }
  lay(x: number, z: number, who: number, time: number) { if (!this.land.inside(x, z, 1)) return; const k = this.k(x, z); this.when[k] = time; this.who[k] = who }
  read(x: number, z: number): [number, number] { if (!this.land.inside(x, z, 1)) return [-1, -1e9]; const k = this.k(x, z); return [this.who[k], this.when[k]] }
  /** the freshest square around that is fresher than the one under the nose */
  next(x: number, z: number, want: (who: number) => boolean): { x: number; z: number; who: number; time: number } | null { let best = this.read(x, z)[1], r = null; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i * 4, Z = z + j * 4, [w, t] = this.read(X, Z); if (w >= 0 && want(w) && t > best + .5) { best = t; r = { x: X, z: Z, who: w, time: t } } } return r } }
