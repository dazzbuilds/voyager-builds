import * as THREE from 'three'
/* F-wild. Small shapes of the forest floor and of decay, built here: no download. Colour per corner (linear), a = rough.
   Forms after living things (docs/WILD.md, photos in docs/REFERENCES.md); that such fungi stood in Hell Creek is RELATIVE, shapes, colours and numbers are GUESS. Small caps (mm to 2 cm), no red caps, no giant ones. */
type V = [number, number, number]; type C = [number, number, number, number]
export function dice(seed: number) { let s = seed >>> 0 || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296 }
function mesh() {
  const p: number[] = [], c: number[] = [], i: number[] = []
  const v = (P: V, C_: C) => { p.push(...P); c.push(...C_); return p.length / 3 - 1 }
  const tri = (a: number, b: number, d: number) => { i.push(a, b, d) }, quad = (a: number, b: number, d: number, e: number) => { tri(a, b, d); tri(a, d, e) }
  /** tube along points, radius per point; rings turned so that no seam twists */
  const tube = (pts: V[], r: number[], sides: number, col: (k: number, s: number) => C) => {
    const rings = pts.map((P, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(pts.length - 1, k + 1)], t = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3(0, 1, 0).cross(t); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const w = t.clone().cross(u)
      return Array.from({ length: sides }, (_, s) => { const q = s / sides * 6.2832, C_ = Math.cos(q) * r[k], S_ = Math.sin(q) * r[k]; return v([P[0] + u.x * C_ + w.x * S_, P[1] + u.y * C_ + w.y * S_, P[2] + u.z * C_ + w.z * S_], col(k, s)) }) })
    for (let k = 0; k + 1 < rings.length; k++) for (let s = 0; s < sides; s++) { const t = (s + 1) % sides; quad(rings[k][s], rings[k][t], rings[k + 1][t], rings[k + 1][s]) }
  }
  const done = () => { const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 4)); g.setIndex(i); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); return g }
  return { v, tri, quad, tube, done }
}
const mul = (c: C, k: number): C => [c[0] * k, c[1] * k, c[2] * k, c[3]]
/* ---- litter: lies on the ground, y = height over it ---- */
export function twig(seed: number, long: number, thick: number, pieces: number, sides = 3) {
  const R = dice(seed), m = mesh(), tone: C = R() < .1 ? [.13, .1, .065, .85] : [.05 + R() * .045, .035 + R() * .028, .024 + R() * .016, .9]
  const line = (from: V, turn: number, L: number, n: number, r0: number) => { const pts: V[] = [from], r = [r0]; let t = turn, [x, y, z] = from; for (let k = 1; k <= n; k++) { t += (R() - .5) * 1.15; x += Math.cos(t) * L / n; z += Math.sin(t) * L / n; y = Math.max(-thick * .4, y + (R() - .5) * thick * 2.2); pts.push([x, y, z]); r.push(r0 * (1 - .55 * k / n)) } m.tube(pts, r, sides, k => mul(tone, .8 + .4 * R() + (k === n ? .3 : 0))); return pts }
  const main = line([-long / 2, thick * .5, 0], 0, long, pieces, thick); line(main[1], (R() < .5 ? 1 : -1) * (.6 + R() * .6), long * (.2 + .3 * R()), 1, thick * .6)
  return m.done()
}
export function bark(seed: number) { const R = dice(seed), m = mesh(), L = .09 + .12 * R(), W = .025 + .04 * R(), tone: C = [.10 + R() * .05, .065 + R() * .03, .042, .92]; const top: number[][] = []; for (let i = 0; i <= 3; i++) { const row: number[] = [], w = W * (i === 0 || i === 3 ? .35 + .4 * R() : .8 + .4 * R()); for (let j = 0; j <= 2; j++) row.push(m.v([(i / 3 - .5) * L + (R() - .5) * .012, .004 + (j === 1 ? .007 + .006 * R() : 0) + R() * .006, (j / 2 - .5) * w], mul(tone, .65 + .7 * R()))); top.push(row) } for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) m.quad(top[i][j], top[i][j + 1], top[i + 1][j + 1], top[i + 1][j]); return m.done() }
export function cone(seed: number) { const R = dice(seed), m = mesh(), n = 6, rows: number[][] = []; const tone: C = [.12, .07, .035, .8]; for (let i = 0; i <= 5; i++) { const t = i / 5, r = .013 * Math.sin(Math.PI * (.08 + .84 * t)); rows.push(Array.from({ length: n }, (_, s) => { const q = (s + i * .5) / n * 6.2832, k = (s + i) % 2 ? 1.3 : .75; return m.v([(t - .5) * .045, .012 + Math.sin(q) * r * k, Math.cos(q) * r * k], mul(tone, k * (.8 + .4 * R()))) })) } for (let i = 0; i < 5; i++) for (let s = 0; s < n; s++) m.quad(rows[i][s], rows[i + 1][s], rows[i + 1][(s + 1) % n], rows[i][(s + 1) % n]); return m.done() }
/** rotten wood broken to bits, and seeds among them */
export function crumbs(seed: number) { const R = dice(seed), m = mesh(); for (let k = 0; k < 7; k++) { const x = (R() - .5) * .22, z = (R() - .5) * .22, s = .004 + .011 * R() * R(), tone: C = R() < .25 ? [.05, .03, .018, .7] : [.17 + .08 * R(), .085 + .04 * R(), .035, .95]; const a = m.v([x - s, 0, z - s * .6], tone), b = m.v([x + s, .001, z - s * .4], tone), c = m.v([x + s * .2, .001, z + s], tone), t = m.v([x, s * .8, z], mul(tone, 1.3)); m.tri(a, t, b); m.tri(b, t, c); m.tri(c, t, a) } return m.done() }
/** fallen leaves blown and washed together: in hollows and against wood */
export function pile(seed: number) { const R = dice(seed), m = mesh()
  for (let k = 0; k < 46; k++) { const d = Math.sqrt(R()) * .36, a = R() * 6.283, l = .035 + .045 * R(); leaf(m, R, Math.cos(a) * d, (1 - (d / .38) ** 2) * .075 * R() + .004, Math.sin(a) * d * .7, R() * 6.283, l, l * (.22 + .18 * R()), DEAD[(R() * DEAD.length) | 0], 5, .2 + .4 * R(), (R() - .5) * .03) }
  return m.done() }
/* ---- decay: fixed things. +z = out of the wood ---- */
/** A colony of small thin brackets in rows round a trunk (x along the face of the wood, y up, z out; the shader wraps it round). Looked at: the user's photo of rows of
    grey-brown shelves 1 to 5 cm wide with moss between. The whole back edge lies inside the bark, dark there, thin light rim. */
export function bracket(seed: number, fine = true) {
  const R = dice(seed), m = mesh(), kind = seed % 4
  /* zones from the wood to the rim: dark foot, a paler band, a dark band, thin pale rim (rows of one colour each, so they run parallel to the rim) */
  const Z: C[][] = [[[.040, .024, .014, .6], [.150, .095, .050, .55], [.050, .030, .018, .5], [.30, .22, .13, .6]], [[.042, .034, .028, .65], [.135, .120, .100, .6], [.055, .047, .042, .55], [.27, .24, .20, .65]], [[.050, .026, .012, .6], [.165, .085, .030, .55], [.060, .032, .018, .5], [.34, .23, .11, .6]], [[.030, .022, .017, .6], [.095, .070, .048, .6], [.038, .028, .022, .55], [.22, .18, .13, .65]]], UNDER: C = [.26, .215, .15, .9], DARK: C = [.022, .015, .010, .85]
  const one = (x0: number, y0: number, w: number, d: number, roll: number) => {
    const n = fine ? 11 : 5, ph = R() * 6.283, p2 = R() * 6.283, thick = .0012 + w * .09, cr = Math.cos(roll), sr = Math.sin(roll), tint = .45 + .75 * R(), k = (kind + (R() < .3 ? 1 : 0)) % 4
    /* hung: how far the middle of the rim hangs below the two ends (from in front: a half round, not a straight edge). curl: the ends turned up or down. notch: kidney form */
    const hung = d * (R() < .14 ? -.25 - .35 * R() : .55 + .65 * R()), curl = w * (R() - .42) * .7, wave = w * (.10 + .16 * R()), many = 3 + R() * 3.5, notch = R() < .35 ? .24 : 0, skew = (R() - .5) * .3
    const at = (x: number, y: number, z: number): V => [x0 + cr * x - sr * y, y0 + sr * x + cr * y, z]
    /* four rows outwards: inside the bark, the pale band, the dark band, the rim */
    const T = fine ? [0, .5, .82, 1] : [0, .62, 1], top: number[][] = [], bot: number[][] = []
    T.forEach((t, j) => { top.push([]); bot.push([]); for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 3.14159 + skew * Math.sin(Math.PI * i / n), c_ = Math.max(0, Math.cos(a)), edge = 1 + t * .09 * Math.sin(a * many + ph) - notch * t * Math.exp(-a * a * 9), x = t ? Math.sin(a) * w * (.55 + .45 * Math.sin(Math.PI * .5 * Math.min(1, t * 1.7))) * edge : Math.sin(a) * w * .42, z = t ? c_ * d * t * edge : -.022
        const y = -hung * t * t * Math.pow(c_, .8) + curl * t * t * (1 - c_) * 2 + wave * t * t * Math.sin(a * many * .8 + p2), high = thick * (1.6 - 1.4 * t) + (j === 1 ? .0012 : 0)
        const col = j === 0 ? DARK : j === T.length - 1 ? mul(Z[k][3], fine ? 1 : .6) : mul(fine ? Z[k][j] : Z[k][1], (fine ? 1 : .8) * (.85 + .3 * R()))
        top[j].push(m.v(at(x, y + high, z), mul(col, tint)))
        bot[j].push(m.v(at(x, y - thick * (1.3 - 1.15 * t), z), j === 0 ? DARK : mul(UNDER, tint * (.45 + .55 * t)))) } })
    for (let j = 0; j < T.length - 1; j++) for (let i = 0; i < n; i++) { m.quad(top[j][i], top[j + 1][i], top[j + 1][i + 1], top[j][i + 1]); m.quad(bot[j][i], bot[j][i + 1], bot[j + 1][i + 1], bot[j + 1][i]) }
    const l = T.length - 1; for (let i = 0; i < n; i++) m.quad(top[l][i], bot[l][i], bot[l][i + 1], top[l][i + 1])
  }
  /* loose in places, dense in others: rows that wander, with patches where bark and moss are seen */
  const slope = (R() - .5) * .5, ph = R() * 6.283, p3 = R() * 6.283
  for (let row = -7; row <= 7; row++) { const y = row * .0175 + (R() - .5) * .012; let x = -.135 + R() * .04
    while (x < .13) { const e = (x / .135) ** 2 + (y / .13) ** 2 + .25 * Math.sin(x * 40 + y * 55 + ph), thickness = Math.sin(x * 47 + p3) * Math.sin(y * 39 + ph) + .5 * Math.sin((x - y) * 71 + p3), u = R(), w = .005 + .0195 * u * u * (e < .5 ? 1.1 : .8)
      if (e < 1 && thickness > -.45 && R() < .97 - .3 * e) one(x + w, y + x * slope + (R() - .5) * .019, w, w * (.95 + .65 * R()), slope * .5 + (R() - .5) * .45)
      x += w * (1.45 + .7 * R()) + (thickness > .3 ? 0 : .006 * R()) } }
  /* moss between them, low on the bark */
  if (fine) for (let k = 0; k < 220; k++) { const cx = Math.sin(ph + (k % 7) * 2.4) * .09, cy = Math.cos(ph + (k % 7) * 1.7) * .1, x = cx + (R() - .5) * .08, y = cy + (R() - .5) * .06, c: C = [.035, .062 + .04 * R(), .012, .97], a = m.v([x - .0025, y, .001], c), b = m.v([x + .0025, y, .001], c), e = m.v([x + (R() - .5) * .006, y + (R() - .3) * .006, .004 + R() * .006], mul(c, 1.9)); m.tri(a, b, e) }
  return m.done()
}
/** one of the two or three big shelves of the whole forest: thick, zoned, 22 cm */
export function shelf(seed: number) {
  const R = dice(seed), m = mesh(), n = 22, Z: C[] = [[.035, .02, .012, .8], [.11, .062, .03, .7], [.07, .045, .028, .7], [.17, .105, .048, .7], [.09, .055, .032, .7], [.22, .15, .08, .72], [.46, .38, .25, .8]]
  for (const [x0, y0, w, d] of [[0, 0, .115, .13], [.06, -.055, .07, .085]]) { const ph = R() * 6.283, top: number[][] = [], bot: number[][] = []
    for (let j = 0; j <= 6; j++) { const t = j / 6; top.push([]); bot.push([]); for (let i = 0; i <= n; i++) { const a = (i / n - .5) * 3.14159, wave = 1 + .07 * t * Math.sin(a * 5 + ph), x = x0 + Math.sin(a) * w * wave, z = j ? Math.cos(a) * d * t * wave : -.04, y = y0 - .012 * t * t
          top[j].push(m.v([x, y + w * .32 * Math.pow(1 - t, .8) + .004 + (j % 2) * .002, z], mul(Z[j], .85 + .3 * R()))); bot[j].push(m.v([x, y - w * .16 * (1 - t), z], mul([.40, .33, .21, .95], .55 + .45 * t))) } }
    for (let j = 0; j < 6; j++) for (let i = 0; i < n; i++) { m.quad(top[j][i], top[j + 1][i], top[j + 1][i + 1], top[j][i + 1]); m.quad(bot[j][i], bot[j][i + 1], bot[j + 1][i + 1], bot[j + 1][i]) }
    for (let i = 0; i < n; i++) m.quad(top[6][i], bot[6][i], bot[6][i + 1], top[6][i + 1]) }
  return m.done()
}
/** small caps in a group, 6 to 45 mm: round smooth outline, ribbed rim, pale gills below, wet. Orange-brown and grey-brown kinds */
export function caps(seed: number) {
  const R = dice(seed), m = mesh(), tone: C = ([[.46, .17, .035, .22], [.17, .13, .095, .25], [.55, .27, .06, .2], [.24, .15, .08, .24]] as C[])[seed % 4], many = 6 + ((R() * 6) | 0), n = 24
  for (let k = 0; k < many; k++) { const d = Math.pow(R(), .8) * .065, q0 = R() * 6.283, x = Math.cos(q0) * d, z = Math.sin(q0) * d, age = k === 0 ? .6 : R(), r = k === 0 ? .019 + .004 * R() : .003 + .011 * R() * R() + .002 * age, h = r * (1.3 + 1.8 * R()) + .01, lx = Math.cos(q0) * h * (.1 + .4 * R()), lz = Math.sin(q0) * h * (.1 + .4 * R()), c = mul(tone, .8 + .4 * R()), bend = (R() - .5) * h * .4
    m.tube(Array.from({ length: 6 }, (_, s): V => { const t = s / 5; return [x + lx * t * t + bend * Math.sin(Math.PI * t), h * t - (s ? 0 : .004), z + lz * t * t] }), [.22, .17, .15, .14, .14, .16].map(v => v * r + .0004), 8, s => mul([.34, .27, .17, .4], .45 + .13 * s))
    const young = age < .3, high = r * (young ? .95 : age < .82 ? .55 : .22), wide = young ? .72 : 1, X = x + lx, Z = z + lz, tx = (R() - .5) * .3, tz = (R() - .5) * .3, ph = R() * 6.283
    const P = (t: number, i: number, dy: number): V => { const a = i / n * 6.2832, rim = t * t * t, k = r * wide * t * (1 + rim * (.035 * Math.sin(a * 2 + ph) + (i % 2 ? .035 : -.02))), u = Math.cos(a) * k, v = Math.sin(a) * k; return [X + u, h + high * (1 - t * t * (young ? 1 : .9)) + dy + u * tx + v * tz, Z + v] }
    const tip = m.v(P(0, 0, 0), mul(c, .62)), rows = [.3, .56, .78, .92, 1].map((t, j) => Array.from({ length: n }, (_, i) => m.v(P(t, i, j === 4 ? 0 : (i % 2) * r * .02 * j), mul(c, [.75, .95, 1.1, 1.2, 1.55][j] * (j > 1 && i % 2 ? .82 : 1)))))
    const under = [1, .6].map(t => Array.from({ length: n }, (_, i) => m.v(P(t, i, t === 1 ? -r * .05 : -r * .04 - (i % 2) * r * .1), mul([.55, .45, .29, .6], (i % 2 ? 1 : .5) * (t === 1 ? 1 : .7))))), foot = m.v([X, h + high * .35, Z], [.2, .15, .09, .8])
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.tri(tip, rows[0][j], rows[0][i]); for (let q = 0; q < 4; q++) m.quad(rows[q][i], rows[q][j], rows[q + 1][j], rows[q + 1][i]); m.quad(rows[4][i], rows[4][j], under[0][j], under[0][i]); m.quad(under[0][i], under[0][j], under[1][j], under[1][i]); m.tri(under[1][i], under[1][j], foot) } }
  return m.done()
}
/** a flat thing grown over wood (up = out of the wood): crust, moss cushion, slime */
export function patch(seed: number, kind: 'crust' | 'moss' | 'slime') {
  const R = dice(seed), m = mesh(), W = kind === 'moss' ? .12 : kind === 'crust' ? .1 : .06, H = kind === 'moss' ? .024 : kind === 'crust' ? .004 : .012, n = 19, rings = 5
  const col = (t: number): C => kind === 'crust' ? mul(seed % 2 ? [.50, .47, .36, .9] : [.38, .25, .11, .85], .75 + .45 * R() + (t > .8 ? .2 : 0)) : kind === 'slime' ? mul([.28, .2, .045, .18], .7 + .6 * R()) : mul(R() < .3 ? [.12, .15, .025, .95] : [.045, .085, .016, .95], .7 + .7 * R())
  const wave = Array.from({ length: n }, () => kind === 'moss' ? .85 + .25 * R() : .35 + 1.0 * R()), mid = m.v([0, H, 0], col(0)), rows: number[][] = []
  for (let j = 1; j <= rings; j++) { const t = j / rings; rows.push(Array.from({ length: n }, (_, i) => { const q = i / n * 6.2832, k = W * t * (1 + (wave[i] - 1) * t); return m.v([Math.cos(q) * k * 1.3, H * Math.max(0, 1 - t * t) * (kind === 'moss' ? .85 + .3 * R() : .35 + 1.3 * R()) - (j === rings ? .004 : 0), Math.sin(q) * k], col(t)) })) }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.tri(mid, rows[0][j], rows[0][i]); for (let q = 0; q < rings - 1; q++) m.quad(rows[q][i], rows[q][j], rows[q + 1][j], rows[q + 1][i]) }
  if (kind === 'moss') for (let k = 0; k < 420; k++) { const t = Math.sqrt(R()) * 1.04, q = R() * 6.283, x = Math.cos(q) * W * t * 1.2, z = Math.sin(q) * W * t * .9, y = H * (1 - t * t), h = .006 + .012 * R(), c = col(0), a = m.v([x - .003, y, z], c), b = m.v([x + .003, y, z], c), d = m.v([x + (R() - .5) * .012, y + h, z + (R() - .5) * .012], mul(c, 1.8)); m.tri(a, b, d) }
  return m.done()
}
/** a woody vine from the crown down to the ground, hanging free in a bow, its foot lying */
export function liana(seed: number) {
  const R = dice(seed), m = mesh(), H = 8 + 5 * R(), bow = .5 + 1.4 * R(), phase = R() * 6.283, tone: C = [.075 + .03 * R(), .058, .034, .93]
  const strand = (off: number, th: number, turns: number) => { const pts: V[] = [], rad: number[] = []; for (let k = 0; k <= 28; k++) { const t = k / 28, s = Math.sin(Math.PI * t); pts.push([bow * s * Math.cos(phase) * (.6 + .4 * t) + .12 * Math.sin(t * 17 + phase + off) + off * .05 * Math.cos(t * turns), H * (t < .1 ? t * .15 : .015 + (t - .1) * 1.094), bow * s * Math.sin(phase) * .7 + .1 * Math.cos(t * 13 + off) + off * .05 * Math.sin(t * turns) + (t < .1 ? (.1 - t) * 9 : 0)]); rad.push(th * (1.15 - .5 * t)) } m.tube(pts, rad, 5, () => mul(tone, .65 + .7 * R())) }
  strand(0, .028 + .034 * R(), 0); strand(1.6 + R(), .012 + .012 * R(), 26); return m.done()
}
/** stems trodden over and snapped at the edge of a way: a short standing butt with pale splinters, the rest lying */
export function snapped(seed: number) {
  const R = dice(seed), m = mesh()
  for (let k = 0; k < 6; k++) { const x = (R() - .5) * .5, z = (R() - .5) * .35, a = (R() - .5) * 1.1, th = .003 + .006 * R() * R(), h = .03 + .11 * R(), L = .18 + .35 * R(), green = R() < .45, c: C = green ? [.07, .11, .025, .8] : [.085, .055, .032, .9], pale: C = [.42, .31, .16, .9]
    m.tube([[x, -.005, z], [x + .004, h * .6, z], [x + .012, h, z + .003]], [th * 1.2, th, th * .85], 4, i => i === 2 ? pale : c)
    const pts: V[] = [[x + .012, h * .92, z + .003]]; for (let i = 1; i <= 5; i++) { const t = i / 5; pts.push([x + .012 + Math.cos(a) * L * t + (R() - .5) * .02, Math.max(th, h * (1 - t * 1.6)), z + Math.sin(a) * L * t + (R() - .5) * .02]) }
    m.tube(pts, pts.map((_, i) => th * (.9 - .1 * i)), 4, i => i ? c : pale)
    if (green) for (let l = 0; l < 5; l++) { const p = pts[2 + ((R() * 4) | 0)], t = R() * 6.283, len = .018 + .02 * R(), u = Math.cos(t), v = Math.sin(t), lc = mul([.075, .12, .022, .7], .6 + .8 * R()), a0 = m.v([p[0], p[1] + .002, p[2]], lc), a1 = m.v([p[0] + u * len * .5 - v * len * .3, p[1] + .006, p[2] + v * len * .5 + u * len * .3], lc), a2 = m.v([p[0] + u * len, p[1] + .001, p[2] + v * len], mul(lc, 1.3)), a3 = m.v([p[0] + u * len * .5 + v * len * .3, p[1] + .004, p[2] + v * len * .5 - u * len * .3], lc); m.quad(a0, a1, a2, a3) }
  }
  return m.done()
}

/* ---- F-dense: the carpet. Real leaf outlines, curled, in layers; low plants; fallen fronds; mud pushed up at the rim of a way ---- */
type M = ReturnType<typeof mesh>
/** one leaf from its foot (x, y, z) towards turn: stations along the midrib, outline with teeth, edges curled up, tip bent */
function leaf(m: M, R: () => number, x: number, y: number, z: number, turn: number, L: number, W: number, col: C, seg: number, curl: number, rise = 0) {
  const u = Math.cos(turn), w = Math.sin(turn), mid: number[] = [], l: number[] = [], r: number[] = [], bend = (R() - .5) * L * .3, teeth = R() < .6 ? .16 : .05, a = R() - .5
  for (let i = 0; i <= seg; i++) { const t = i / seg, hw = W * 1.35 * Math.pow(Math.sin(Math.PI * Math.pow(t, .7)), .9) * (1 - .45 * t * t) * (i % 2 ? 1 + teeth : 1 - teeth), X = x + u * L * t, Z = z + w * L * t, Y = y + rise * t + bend * t * t
    mid.push(m.v([X, Y, Z], mul(col, .62 + .1 * R())))
    if (i && i < seg) { l.push(m.v([X + w * hw, Y + curl * W * (1 + a) * (.5 + R()), Z - u * hw], mul(col, .85 + .35 * R()))); r.push(m.v([X - w * hw, Y + curl * W * (1 - a) * (.5 + R()), Z + u * hw], mul(col, .85 + .35 * R()))) } }
  for (const [e, f] of [[l, 1], [r, 0]] as [number[], number][]) { const t = (p: number, q: number, s: number) => f ? m.tri(p, q, s) : m.tri(p, s, q); t(mid[0], e[0], mid[1]); for (let i = 1; i < seg - 1; i++) { t(mid[i], e[i - 1], e[i]); t(mid[i], e[i], mid[i + 1]) } t(mid[seg - 1], e[seg - 2], mid[seg]) }
}
const DEAD: C[] = [[.15, .078, .03, .7], [.23, .135, .048, .68], [.075, .043, .022, .55], [.30, .20, .065, .7], [.032, .021, .013, .3], [.17, .12, .07, .8], [.11, .055, .025, .6], [.042, .028, .016, .35]]
/** a patch of fallen leaves, several deep */
export function leaves(seed: number, many: number, spread: number, L: number, seg: number) {
  const R = dice(seed), m = mesh()
  for (let k = 0; k < many; k++) { const d = Math.sqrt(R()) * spread, a = R() * 6.283, l = L * (.55 + .8 * R()); leaf(m, R, Math.cos(a) * d, .002 + (k / many) * .016 + .006 * R(), Math.sin(a) * d, R() * 6.283, l, l * (.2 + .2 * R()), DEAD[(R() * DEAD.length) | 0], seg, .1 + .45 * R(), (R() - .5) * l * .25) }
  return m.done()
}
const GREEN: C[] = [[.055, .115, .022, .6], [.085, .16, .03, .55], [.038, .08, .022, .6], [.13, .17, .035, .6]]
/** a seedling: thin stem, a few leaves held out */
export function seedling(seed: number) {
  const R = dice(seed), m = mesh(), h = .06 + .16 * R(), col = GREEN[seed % 4], lx = (R() - .5) * h * .4, lz = (R() - .5) * h * .4
  m.tube([[0, -.01, 0], [lx * .3, h * .55, lz * .3], [lx, h, lz]], [.0028, .002, .0012], 4, () => [.075, .075, .025, .7])
  const n = 4 + ((R() * 5) | 0); for (let k = 0; k < n; k++) { const t = .4 + .6 * (k + 1) / n, l = .025 + .05 * R(); leaf(m, R, lx * t, h * t, lz * t, k * 2.4 + R(), l, l * (.28 + .14 * R()), mul(col, .8 + .45 * R()), 5, .25, l * (R() * .35 - .1)) }
  return m.done()
}
/** a young fern: arching fronds with pairs of narrow leaflets */
export function fern(seed: number) {
  const R = dice(seed), m = mesh(), col = GREEN[(seed + 1) % 4], n = 5 + ((R() * 4) | 0), size = .2 + .2 * R()
  for (let f = 0; f < n; f++) { const a = f / n * 6.283 + R() * .7, u = Math.cos(a), w = Math.sin(a), L = size * (.65 + .6 * R()), up = L * (.45 + .7 * R()), dead = R() < .16, c = dead ? DEAD[1] : mul(col, .75 + .55 * R())
    const P = (t: number): V => [u * L * t, up * (1.8 * t - 1.35 * t * t) + .004, w * L * t]
    m.tube([0, .25, .5, .75, 1].map(P), [.0022, .0018, .0014, .001, .0005], 3, () => mul(c, .6))
    for (let i = 1; i < 10; i++) { const t = i / 10, p = P(t), q = P(t + .07), l = L * .24 * Math.sin(Math.PI * (t * .85 + .1)); for (const s of [1, -1]) { const b = m.v(p, mul(c, .8)), tipx = p[0] - w * s * l + u * l * .35, tipz = p[2] + u * s * l + w * l * .35, e = m.v([tipx, p[1] - l * .18, tipz], mul(c, 1.35)), h1 = m.v([(p[0] + tipx) / 2 + u * l * .2, p[1] + .002, (p[2] + tipz) / 2 + w * l * .2], c), h2 = m.v(q, c); m.tri(b, h1, e); m.tri(b, h2, h1) } } }
  return m.done()
}
/** a frond that fell: rib and leaflets flat on the litter */
export function frond(seed: number) {
  const R = dice(seed), m = mesh(), L = .35 + .35 * R(), col: C = ([[.19, .10, .038, .75], [.27, .18, .06, .7], [.10, .12, .03, .7], [.10, .055, .028, .6]] as C[])[seed % 4], bow = (R() - .5) * .18
  const P = (t: number): V => [(t - .5) * L, .022 + .012 * Math.sin(t * 9 + seed), bow * Math.sin(Math.PI * t)]
  m.tube([0, .2, .4, .6, .8, 1].map(P), [.0035, .003, .0025, .002, .0015, .0006], 4, () => mul(col, .6))
  for (let i = 1; i < 14; i++) { const t = i / 14, p = P(t), l = L * .17 * Math.sin(Math.PI * (t * .8 + .12)); for (const s of [1, -1]) if (R() < .88) leaf(m, R, p[0], p[1], p[2], s * (1.1 + .25 * R()), l * (.7 + .5 * R()), l * .11, mul(col, .7 + .6 * R()), 6, .5, -.012) }
  return m.done()
}
/** a cushion of moss on the ground */
export function tuft(seed: number) {
  const R = dice(seed), m = mesh()
  for (let k = 0; k < 150; k++) { const t = Math.sqrt(R()), q = R() * 6.283, x = Math.cos(q) * .09 * t, z = Math.sin(q) * .065 * t, y = .022 * (1 - t * t), c: C = [.035 + .03 * R(), .07 + .055 * R(), .012, .97], a = m.v([x - .004, y - .006, z], c), b = m.v([x + .004, y - .006, z + .002], c), e = m.v([x + (R() - .5) * .01, y + .004 + .009 * R(), z + (R() - .5) * .01], mul(c, 1.9)); m.tri(a, b, e) }
  return m.done()
}
/** wet mud squeezed up at the rim of a way, sticks and leaves pressed into it; x along the way */
export function ridge(seed: number) {
  const R = dice(seed), m = mesh(), n = 18, k = 6, rows: number[][] = [], ph = R() * 6.283
  for (let i = 0; i <= n; i++) { const t = i / n, x = (t - .5) * .9, end = Math.sin(Math.PI * (.03 + .94 * t)), W = (.09 + .03 * Math.sin(t * 11 + ph)) * end, H = (.045 + .022 * Math.sin(t * 17 + ph * 2) + .012 * R()) * end
    rows.push(Array.from({ length: k + 1 }, (_, j) => { const u = j / k * 2 - 1, s = Math.pow(Math.max(0, 1 - u * u), u > 0 ? .5 : 1.2); return m.v([x + (R() - .5) * .025, H * s * (.75 + .5 * R()) - .006, u * W + .03 * Math.sin(t * 8 + ph)], mul([.052, .033, .019, .45], .65 + .7 * R())) })) }
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) m.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j])
  for (let q = 0; q < 5; q++) { const x = (R() - .5) * .7, a = (R() - .5) * 2.4, l = .08 + .16 * R(); m.tube([[x, .03, -.02], [x + Math.cos(a) * l * .5, .05, Math.sin(a) * l * .5], [x + Math.cos(a) * l, .012, Math.sin(a) * l]], [.004, .0032, .0022], 4, i => i === 2 ? [.34, .25, .13, .8] : [.06, .04, .025, .8]) }
  for (let q = 0; q < 9; q++) leaf(m, R, (R() - .5) * .8, .02 + .025 * R(), (R() - .5) * .18, R() * 6.283, .03 + .035 * R(), .011, DEAD[(R() * DEAD.length) | 0], 4, .3, (R() - .5) * .02)
  return m.done()
}
