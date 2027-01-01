import type { World } from '../../core/types'
/* A place for ten metres of body to lie: level from jaw to tail, dry, no trunk, no root. Measures of the lying Tyrannosaurus (Astra, sleeper): 4.9 m before and 6.4 m behind the hip; half as wide as [behind, middle, head]. */
const BACK = 6.4, FRONT = 4.9, HALF = (u: number) => u < -3 ? .35 : u > 2.2 ? .55 : 1.1
/** metres between the highest and the lowest ground under it; null = something is in the way */
export function bed(W: World, x: number, z: number, turn: number): number | null { const fx = -Math.sin(turn), fz = -Math.cos(turn); let up = -9, down = 9; const h0 = W.height(x, z)
  for (let u = -BACK; u <= FRONT; u += .4) { const w = HALF(u), X = x + fx * u, Z = z + fz * u; for (let v = -w; v <= w + .01; v += w / 2) { const a = X - fz * v, b = Z + fx * v, h = W.height(a, b), p = W.water(a, b); if (!Number.isFinite(h) || p !== null && p > h) return null; up = Math.max(up, h - h0); down = Math.min(down, h - h0) } for (const s of W.solid(X, Z, w + .3)) if (Math.hypot(s[0] - X, s[1] - Z) < s[2] + w) return null }
  return up - down }
/** the best one near by: rather the same place and the same way round */
export function lieDown(W: World, x: number, z: number, turn: number, within = 3) { let best = { x, z, turn }, least = Infinity; for (let i = -within; i <= within; i += .5) for (let j = -within; j <= within; j += .5) for (let k = 0; k < 24; k++) { const t = turn + k * Math.PI / 12, far = .03 * Math.hypot(i, j) + .035 * Math.min(k, 24 - k) / 4; if (far >= least) continue; const b = bed(W, x + i, z + j, t); if (b !== null && b + far < least) { least = b + far; best = { x: x + i, z: z + j, turn: Math.atan2(Math.sin(t), Math.cos(t)) } } } return { ...best, free: least < Infinity } }
