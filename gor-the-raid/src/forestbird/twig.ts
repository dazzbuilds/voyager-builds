/* A dead side branch for one bird, cut out of the dead wood the walk already has (drift_wood: bent and forked pieces with their bark).
   The piece is turned so that its thinner end is the tip, sized so that the wood under the feet has 3 cm radius, and its thick part is bent down to where it leaves the trunk.
   Result: origin = top of the wood where the feet stand, +x to the tip, the root about 36 cm back at -x. No imports, so node can make it too. */
export interface TwigMesh { p: Float32Array; n: Float32Array; uv: Float32Array; index: Uint16Array; radius: number; scale: number; from: number; to: number }
export function cutTwig(json: any, part: (name: string) => ArrayLike<number>, variant: number): TwigMesh {
  const V = json.variants[variant], id = V.stages[0].solid as string, A = part(id + '.p'), N = part(id + '.n'), U = part(id + '.u'), I = part(id + '.i'), u = V.size / 32767, n = A.length / 4
  const x = new Float64Array(n), y = new Float64Array(n), z = new Float64Array(n); let lo = 1e9, hi = -1e9
  for (let i = 0; i < n; i++) { x[i] = A[i * 4] * u; y[i] = A[i * 4 + 1] * u; z[i] = A[i * 4 + 2] * u; lo = Math.min(lo, x[i]); hi = Math.max(hi, x[i]) }
  /** the wood crossing the plane x = at: centre, top and radius of the biggest limb there */
  const slice = (at: number) => { const q: [number, number][] = []
    for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = I[t + e], b = I[t + (e + 1) % 3]; if ((x[a] - at) * (x[b] - at) >= 0) continue; const k = (at - x[a]) / (x[b] - x[a]); q.push([y[a] + (y[b] - y[a]) * k, z[a] + (z[b] - z[a]) * k]) }
    // limbs: points that lie within 3 cm of one another
    const limbs: [number, number][][] = []; for (const p of q) { const near = limbs.filter(l => l.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < .03)); const all = [p, ...near.flat()]; for (const l of near) limbs.splice(limbs.indexOf(l), 1); limbs.push(all) }
    let best: { y: number; z: number; top: number; r: number } | null = null
    for (const l of limbs) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [py, pz] of l) { a = Math.min(a, py); b = Math.max(b, py); c = Math.min(c, pz); d = Math.max(d, pz) } const r = (b - a + d - c) / 4; if (!best || r > best.r) best = { y: (a + b) / 2, z: (c + d) / 2, top: b, r } }
    return best }
  // where to grip: a place near one end where the limb is about thick enough and enough wood lies behind it
  let pick: { at: number; dir: number; s: number; top: number; z: number; r: number; score: number } | null = null
  for (const dir of [1, -1]) for (let back = .06; back < (hi - lo) * .5; back += .03) {
    const at = dir > 0 ? hi - back : lo + back, c = slice(at); if (!c || c.r < .012) continue
    const s = Math.max(.45, Math.min(1.8, .030 / c.r)), behind = (hi - lo - back) * s, tip = back * s; if (behind < .45) continue
    const inner = slice(at - dir * .3 / s), score = Math.abs(Math.log(c.r * s / .030)) * 4 + Math.abs(tip - .12) * 3 + Math.abs(Math.log(s)) + (inner && inner.r >= c.r * .9 ? 0 : 1.5)
    if (!pick || score < pick.score) pick = { at, dir, s, top: c.top, z: c.z, r: c.r * s, score } }
  if (!pick) pick = { at: hi - .1, dir: 1, s: 1, top: slice(hi - .1)?.top ?? 0, z: slice(hi - .1)?.z ?? 0, r: .03, score: 99 }
  const { at, dir, s } = pick, P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), uv = new Float32Array(n * 2)
  for (let i = 0; i < n; i++) { P.set([(x[i] - at) * dir * s, (y[i] - pick.top) * s, (z[i] - pick.z) * dir * s], i * 3); Nn.set([N[i * 4] / 127 * dir, N[i * 4 + 1] / 127, N[i * 4 + 2] / 127 * dir], i * 3); uv.set([U[i * 2] / 65535, U[i * 2 + 1] / 65535], i * 2) }
  // bend the thick part to the root: at -36 cm the limb's middle lies 9 cm under the grip's top
  const root = slice(at - dir * Math.min(.36 / s, (hi - lo) * .9)), dy = root ? -.09 - (root.y - pick.top) * s : 0, dz = root ? -(root.z - pick.z) * dir * s : 0
  for (let i = 0; i < n; i++) { const k = Math.max(0, Math.min(1, -P[i * 3] / .36)); P[i * 3 + 1] += dy * k * k; P[i * 3 + 2] += dz * k * k }
  const keep: number[] = []; for (let t = 0; t < I.length; t += 3) if (P[I[t] * 3] > -.46 || P[I[t + 1] * 3] > -.46 || P[I[t + 2] * 3] > -.46) keep.push(I[t], I[t + 1], I[t + 2])
  // only the points that are used
  const map = new Map<number, number>(), order: number[] = []; const index = new Uint16Array(keep.map(i => { let k = map.get(i); if (k === undefined) { map.set(i, k = order.length); order.push(i) } return k }))
  const take = (a: Float32Array, w: number) => { const o = new Float32Array(order.length * w); order.forEach((i, k) => o.set(a.subarray(i * w, i * w + w), k * w)); return o }
  let from = 1e9, to = -1e9; for (const i of order) { from = Math.min(from, P[i * 3]); to = Math.max(to, P[i * 3]) }
  const p = take(P, 3), m = take(Nn, 3), w = take(uv, 2), count = order.length
  // crooked, not a stick: it kinks between root and feet and beyond them, and runs to a broken point
  for (let i = 0; i < count; i++) { const k = i * 3, X = p[k], env = Math.sin(Math.PI * Math.max(0, Math.min(1, -X / .34))), end = Math.max(0, Math.min(1, (X - .03) / Math.max(.02, to - .03)))
    p[k + 1] = -.03 + (p[k + 1] + .03) * (1 - .8 * end) + env * .018 * Math.sin(X * 23 + variant) + end * .025; p[k + 2] = p[k + 2] * (1 - .8 * end) + env * .028 * Math.sin(X * 17 + variant * 2.1) + end * .03 * (variant % 2 ? 1 : -1) }
  // two side shoots of the same wood, small: one backwards and up, one forwards and down, behind the feet
  const shoots = [[-.13, .36, 1, -.75, .55], [-.23, .42, -1, -.35, -.9]], all = 1 + shoots.length, P2 = new Float32Array(p.length * all), N2 = new Float32Array(m.length * all), U2 = new Float32Array(w.length * all), I2 = new Uint16Array(index.length * all), length = to - from
  P2.set(p); N2.set(m); U2.set(w); I2.set(index)
  shoots.forEach(([at, size, side, rise, yaw], j) => { const k = .2 * size / Math.max(.4, length) / .4, o = (j + 1) * count, c = Math.cos(yaw * side), sn = Math.sin(yaw * side), cr = Math.cos(rise * -side), sr = Math.sin(rise * -side)
    for (let i = 0; i < count; i++) { const q = i * 3, u = (p[q] - from) * k, y = (p[q + 1] + .03) * k * 1.6, z = p[q + 2] * k * 1.6
      // turned first upwards or downwards, then aside
      const x1 = u * cr - y * sr, y1 = u * sr + y * cr
      P2.set([at + x1 * c - z * sn, -.035 + y1, (x1 * sn + z * c) * 1], o * 3 + q)
      const nx = m[q] * cr - m[q + 1] * sr, ny = m[q] * sr + m[q + 1] * cr; N2.set([nx * c - m[q + 2] * sn, ny, nx * sn + m[q + 2] * c], o * 3 + q) }
    U2.set(w, o * 2); I2.set(index.map(i => i + o), (j + 1) * index.length) })
  return { p: P2, n: N2, uv: U2, index: I2, radius: pick.r, scale: s, from, to }
}
