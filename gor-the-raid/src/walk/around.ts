import type { Solid, World } from '../core/types'
import type { Shapes } from '../touch/shapes'
/* Owner W12. Trunks, logs and animals of W17 (touch/shapes.ts, capsules) as circles next to the visitor: the walk only needs the nearest point of each. */
const near = (px: number, pz: number, d: Float32Array, o: number): [number, number, number, number] => { const ax = d[o], az = d[o + 2], bx = d[o + 3] - ax, bz = d[o + 5] - az, l = bx * bx + bz * bz, t = l < 1e-6 ? 0 : Math.min(1, Math.max(0, ((px - ax) * bx + (pz - az) * bz) / l)); return [ax + bx * t, az + bz * t, d[o + 1] + (d[o + 4] - d[o + 1]) * t, t] }
/** metres free that a visitor needs over the ground, he is 1.81 m tall */ const HEAD = 1.95
export function circles(w: World, S: Shapes) {
  return (x: number, z: number, r: number): Solid[] => { const out: Solid[] = []; S.fixed(x - r, z - r, x + r, z + r, i => { const o = i * 7, f = S.f, R = f[o + 6]
    if (S.kind[i] === 1) { const [cx, cz, cy] = near(x, z, f, o); if (cy - R - w.height(cx, cz) > HEAD) return; /* it hangs over the way, one walks under it (B8's great trunks at 29, 150, 173, 199; N1) */ if (Math.hypot(cx - x, cz - z) < r + R) out.push([cx, cz, R, Math.max(.02, cy + R - w.height(cx, cz))]); return }
    // a leaning trunk: where it is between knee and shoulder
    const up = Math.max(.3, f[o + 4] - f[o + 1]), k = Math.min(1, 1.25 / up), cx = f[o] + (f[o + 3] - f[o]) * k, cz = f[o + 2] + (f[o + 5] - f[o + 2]) * k; if (Math.hypot(cx - x, cz - z) < r + R) out.push([cx, cz, R, f[o + 4] + R - w.height(cx, cz)]) }); return out }
}
/** nearest part of each animal within `reach` metres */
export function herd(S: Shapes, reach = 9) {
  return (x: number, z: number): Solid[] => { const out: Solid[] = []; for (const b of S.bodies.values()) { if (b.who === 'visitor' || !b.reach || Math.hypot(b.x - x, b.z - z) > b.reach + reach) continue; let best = 1e9, n: Solid | null = null; for (let p = 0, o = 0; p < b.parts.length; p++, o += 7) { const R = b.d[o + 6]; if (R <= 0) continue; const [cx, cz] = near(x, z, b.d, o), d = Math.hypot(cx - x, cz - z) - R; if (d < best) { best = d; n = [cx, cz, R, 2] } } if (n) out.push(n) } return out }
}
