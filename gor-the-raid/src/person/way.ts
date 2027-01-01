import type { Ctx } from '../core/types'
import type { TouchApi } from '../touch/api'
/* R-run. The way through, at a sprint for life: nobody stands before a stem. What stands or lies too high to jump is a wall one slides along; who holds the key steps round it by himself
   (up to about 35 degrees, more only where all of that is shut); young stems and thin ones are pushed through, slower; a notch or a pit is left the nearest free way. All numbers GUESS. */
export interface Wall { ax: number; az: number; bx: number; bz: number; r: number; soft: boolean; id: string }
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, DEG = Math.PI / 180
const near = (w: Wall, x: number, z: number) => { const dx = w.bx - w.ax, dz = w.bz - w.az, l = dx * dx + dz * dz, t = l < 1e-6 ? 0 : cl(((x - w.ax) * dx + (z - w.az) * dz) / l); return [w.ax + dx * t, w.az + dz * t] }
export function createWay(ctx: Ctx, touch: () => TouchApi | undefined, animals: () => [number, number, number, number][]) {
  const W = ctx.world
  let walls: Wall[] = [], side = 1, bend = 0, escape: number | null = null, hold = 0, tick = 0
  const trail: number[][] = []
  function gather(x: number, z: number, reach = 5) {
    walls = []; const S = touch()?.shapes
    if (S) S.fixed(x - reach, z - reach, x + reach, z + reach, i => { const o = i * 7, f = S.f, r = f[o + 6]
      if (S.kind[i] === 1) { // lying or leaning wood: a wall only where it is between hip and head
        const ax = f[o], ay = f[o + 1], az = f[o + 2], bx = f[o + 3], by = f[o + 4], bz = f[o + 5], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / .6))
        for (let k = 0; k < n; k++) { const t = (k + .5) / n, mx = ax + (bx - ax) * t, mz = az + (bz - az) * t, g = W.height(mx, mz), y = ay + (by - ay) * t; if (y + r - g < .9 || y - r - g > 1.6) continue
          walls.push({ ax: ax + (bx - ax) * k / n, az: az + (bz - az) * k / n, bx: ax + (bx - ax) * (k + 1) / n, bz: az + (bz - az) * (k + 1) / n, r, soft: false, id: 'w' + i }) }
        return }
      const up = Math.max(.3, f[o + 4] - f[o + 1]), k = Math.min(1, 1.25 / up), cx = f[o] + (f[o + 3] - f[o]) * k, cz = f[o + 2] + (f[o + 5] - f[o + 2]) * k
      if (f[o + 4] + r - W.height(cx, cz) < .95) return
      walls.push({ ax: cx, az: cz, bx: cx, bz: cz, r, soft: r < .11, id: 's' + i }) })
    for (const o of animals()) walls.push({ ax: o[0], az: o[1], bx: o[0], bz: o[1], r: o[2] + .55, soft: false, id: 'a' })
  }
  /** metres free from x,z along heading h, most `most` */
  function free(x: number, z: number, h: number, most = 3) {
    const fx = Math.sin(h), fz = -Math.cos(h), y0 = W.height(x, z); let best = most
    for (const w of walls) { if (w.soft) continue; const R = w.r + .34
      for (let d = .15; d < best; d += .2) { const X = x + fx * d, Z = z + fz * d, q = near(w, X, Z); if (Math.hypot(X - q[0], Z - q[1]) < R) { const p = near(w, x, z); if (Math.hypot(x - p[0], z - p[1]) < R && (p[0] - x) * fx + (p[1] - z) * fz <= 0) break /* touching it, and this way leads off */; best = d; break } } }
    for (let d = .6; d < best; d += .6) { const X = x + fx * d, Z = z + fz * d, l = W.water(X, Z), y = W.height(X, Z); if (y - y0 > .55 + .5 * d || l !== null && l - y > .55) { best = d; break } }
    return best
  }
  /** the heading to take when `wish` is asked for */
  function steer(dt: number, x: number, z: number, wish: number, moving: boolean) {
    // has he got on in the last .35 s?
    if (moving) { trail.push([x, z, dt]); let t = 0; for (let i = trail.length - 1; i >= 0; i--) { t += trail[i][2]; if (t > .35) { trail.splice(0, i); break } }
      if (t > .3 && Math.hypot(x - trail[0][0], z - trail[0][1]) < .42 && escape === null) { let best = -1e9; for (let a = -180; a <= 180; a += 20) { const v = Math.min(3, free(x, z, wish + a * DEG)) - Math.abs(a) / 150 + (Math.sign(a) === side ? .1 : 0); if (v > best) { best = v; escape = wish + a * DEG } } hold = .55; trail.length = 0 } }
    else { trail.length = 0; escape = null }
    if (escape !== null) { hold -= dt; if (hold <= 0) escape = null; else return escape }
    if ((tick -= dt) <= 0) { tick = 1 / 30
      let pick = 0, best = -1e9
      for (const a of [0, 9, 18, 27, 36]) { for (const s of a ? [side, -side] : [1]) { const v = Math.min(2.4, free(x, z, wish + s * a * DEG)) - a / 60 + (s === Math.sign(bend) ? .12 : 0); if (v > best + 1e-6) { best = v; pick = s * a * DEG } } }
      if (best < .35) for (const a of [55, 75, 95]) for (const s of [side, -side]) { const v = Math.min(2.4, free(x, z, wish + s * a * DEG)) - a / 100; if (v > best) { best = v; pick = s * a * DEG } }
      if (pick) side = Math.sign(pick)
      bend = pick }
    return wish + bend
  }
  /** after one tick from p to n: out of what one cannot pass, and along it at the same pace. null: nothing in the way. hit: how head on, 0..1 */
  function slide(px: number, pz: number, nx: number, nz: number, h: number): { x: number; z: number; hit: number; soft: string } | null {
    let x = nx, z = nz, hit = 0, soft = '', moved = false
    const want = Math.hypot(nx - px, nz - pz)
    const out = () => { for (const w of walls) { const q = near(w, x, z), dx = x - q[0], dz = z - q[1], d = Math.hypot(dx, dz) || .001
      if (w.soft) { if (d < w.r + .3) soft = w.id; continue }
      const R = w.r + .3; if (d >= R) continue
      // never thrown out at once: a deep overlap (a change of leader inside a ring) leaves over some ticks
      const push = Math.min(R - d, want + .006); x += dx / d * push; z += dz / d * push; moved = true; hit = Math.max(hit, -(Math.sin(h) * dx - Math.cos(h) * dz) / d) } }
    out(); if (!moved) return soft ? { x, z, hit: 0, soft } : null
    const got = Math.hypot(x - px, z - pz)
    if (got < want * .8) { // head on: along its side, the side that was taken before
      let tx = x - px, tz = z - pz; const l = Math.hypot(tx, tz); if (l < want * .15) { tx = Math.cos(h) * side; tz = Math.sin(h) * side } else { tx /= l; tz /= l } x += tx * (want * .85 - got); z += tz * (want * .85 - got); out() }
    return { x, z, hit, soft }
  }
  return { gather, steer, slide, free, get walls() { return walls }, get bend() { return bend }, reset() { trail.length = 0; escape = null; bend = 0 } }
}
