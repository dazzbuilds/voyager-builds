/* The body of the forest bird, Avisaurus (L5, docs/facts_birds.md), made of numbers: a lofted body with painted feathers, a short toothed snout without a hook, amber eyes, stout bare legs with four curved claws,
   and real feathers in layers on wing and tail, each with two places: spread in flight (p) and laid along the flank when shut (f). Span about 1 m, snout to tail 52 cm (GUESS), foot after the bones (KNOWN: strong grip).
   Colour a plain GUESS. No imports. Model metres: x right, y up, forward = -z, y = 0 where the foot stands (the top of the branch); body drawn level, the sitting posture is made on the card.
   The legs' second place is the foot wrapped round a branch of 3 cm radius. part: 0..1 body (how much it turns with the head), 2 3 wings, 4 5 legs, 6 short rump feathers, 7 the two ribbon feathers, 8 lower jaw. uv: along and across a feather (across -9 = no feather) */
export interface BirdMesh { p: Float32Array; f: Float32Array; n: Float32Array; nf: Float32Array; col: Float32Array; uv: Float32Array; part: Float32Array; index: Uint16Array; tris: number }
type V = [number, number, number]
/** linear light, all GUESS */
const BACK: V = [.135, .082, .045], DARK: V = [.034, .023, .015], RUFOUS: V = [.28, .125, .045], PALE: V = [.30, .18, .08], THROAT: V = [.66, .58, .42], FLIGHT: V = [.095, .066, .044], JAW: V = [.105, .080, .058], SKIN: V = [.21, .15, .095], MOUTH: V = [.16, .035, .028], CLAW: V = [.012, .009, .007], IRIS: V = [.62, .27, .02], PUPIL: V = [.004, .003, .002], TOOTH: V = [.50, .46, .36], GLINT: V = [.9, .92, .95]
export const HIP: V = [0, .085, .010], NECK: V = [0, .150, -.085], SHOULDER: V = [.040, .160, -.060], BRANCH = .03
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V) => add(a, b, -1), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp = (t: number) => Math.max(0, Math.min(1, t)), ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }, hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
const curve = (k: number[]) => (x: number) => { const n = k.length / 2; let i = 0; while (i < n - 2 && x > k[2 * i + 2]) i++; const x0 = k[2 * i], x1 = k[2 * i + 2], y = (q: number) => k[2 * Math.max(0, Math.min(n - 1, q)) + 1], slope = (q: number) => { const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1); return (y(b) - y(a)) / (k[2 * b] - k[2 * a]) }, h = x1 - x0, t = clamp((x - x0) / h), t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * y(i) + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * y(i + 1) + (t3 - t2) * h * slope(i + 1) }
/* side outline and half width; the first number of each pair is metres forward of the foot */
const TOP = curve([-.11, .118, -.08, .140, -.03, .172, .02, .188, .06, .192, .085, .188, .105, .196, .128, .208, .150, .208, .168, .198, .180, .184])
const LOW = curve([-.11, .098, -.08, .078, -.03, .060, .02, .062, .06, .086, .085, .118, .105, .140, .128, .148, .150, .154, .168, .162, .180, .168])
const WIDE = curve([-.11, .012, -.08, .032, -.03, .056, .02, .063, .06, .055, .085, .040, .105, .036, .128, .041, .150, .036, .168, .024, .180, .013])
/** the head sits back on the shoulders */ const SHORT = .020, back = (z: number) => z - SHORT * ease(.055, .11, z)
export function birdMesh(far = false): BirdMesh {
  const P: number[] = [], F: number[] = [], H: V[] = [], G: V[] = [], C: number[] = [], U: number[] = [], K: number[] = [], I: number[] = []
  const point = (p: V, hint: V, c: V, part: number, f = p, thin = 0, hf = hint, u = 0, v = -9) => { P.push(...p); F.push(...f); H.push(hint); G.push(hf); C.push(...c, thin); U.push(u, v); K.push(part); return K.length - 1 }
  const quad = (a: number, b: number, c: number, d: number) => I.push(a, b, c, b, d, c)
  // ---- body, neck and head in one skin
  const sides = far ? 10 : 36, rings = far ? 12 : 50
  for (let r = 0; r <= rings; r++) { const t = r / rings, z = -.11 + .29 * t, top = TOP(z), low = LOW(z), mid = (top + low) / 2, h = (top - low) / 2, w = WIDE(z), end = r === 0 ? .3 : 1, head = ease(.092, .112, z)
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), arc = Math.atan2(cy, Math.abs(cx)) / (Math.PI / 2), side = cx < 0 ? 1 : 0      // arc: -1 belly .. 1 back
      const L = .030 - head * .019, rowf = (arc + 1) / (.27 - head * .05) + .45 * Math.sin(z * 71) + .9 * (hash(Math.floor(-z / L * 1.3), s) - .5), row = Math.floor(rowf), u = -z / L + hash(row, side), cell = Math.floor(u), fu = u - cell, fv = rowf - row, lot = hash(cell + side * 57, row)
      const upper = ease(-.22, .22, arc - head * .06), shaft = (1 - ease(.06, .32, Math.abs(fv - .5))) * ease(0, .25, fu), rim = ease(.66, .95, fu)
      let c: V = PALE; const bib = ease(.055, .09, z) * (1 - ease(-.35, .05, arc))
      // the breast: rows of dark drops; the belly and thighs barred thinly, rufous
      const breast = (1 - upper) * ease(-.02, .03, z) * (1 - ease(.085, .1, z)); c = mix(c, DARK, breast * shaft * ease(.35, .7, lot) * .9); const low2 = (1 - upper) * (1 - ease(-.02, .04, z)); c = mix(c, RUFOUS, low2 * .55); c = mix(c, DARK, low2 * rim * .5)
      let b: V = mix(BACK, DARK, lot * .5); b = mix(b, RUFOUS, rim * .45 * (1 - head) * hash(cell, row + 3)); b = mix(b, DARK, shaft * .5 * hash(row, cell + 5)); c = mix(c, b, upper)
      c = mix(c, THROAT, bib * (.95 - .3 * shaft * lot))
      c = mix(c, DARK, head * ease(.35, .8, arc) * .75)                                     // dark cap
      c = mix(c, DARK, ease(.105, .125, z) * (1 - ease(.19, .5, Math.abs(arc - .06))) * .92)   // a dark stripe through the eye
      c = mix(c, THROAT, head * (1 - ease(.0, .12, Math.abs(arc - .42))) * .55 * ease(.11, .13, z)) // a pale line over it
      const shade = .95 + .1 * hash(cell, row + 9); c = [c[0] * shade, c[1] * shade, c[2] * shade]
      const lift = far ? 0 : (hash(r * 3, s) - .5) * .0012 * (1 - head * .7), n = norm([cx / Math.max(w, .006), cy / Math.max(h, .006), 0])
      point([cx * w * end + n[0] * lift, mid + cy * h * end + n[1] * lift, -back(z)], n, c, ease(.075, .105, z), undefined, 0, n, z, -10 - (s / sides + .25) % 1)
    } }
  for (let r = 0; r < rings; r++) for (let s = 0; s < sides; s++) { const a = r * sides + s, b = r * sides + (s + 1) % sides; quad(a, b, a + sides, b + sides) }
  // ---- the edge: small loose feathers over the whole body, their tips standing a few millimetres off, so that the outline is not a smooth shell
  const skinned = K.length, loose: [V, V, V, number, number][] = []
  if (!far) for (let r = 2; r < rings - 9; r++) for (let s = 0; s < sides; s += 2) { const i = Math.min(rings - 9, r + Math.floor(hash(s, r) * 2)) * sides + (s + Math.floor(hash(r, s) * 3)) % sides, head = ease(.09, .11, U[i * 2])
    loose.push([[P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], H[i], [C[i * 4], C[i * 4 + 1], C[i * 4 + 2]], K[i], (.030 - .018 * head) * (.7 + .6 * hash(s, r))]) }
  for (const [r, z, d] of [[0, -.11, 1], [rings, .18, -1]] as const) { const c = point([0, (TOP(z) + LOW(z)) / 2, -back(z)], [0, 0, d], d > 0 ? BACK : JAW, d > 0 ? 0 : 1); for (let s = 0; s < sides; s++) I.push(c, r * sides + s, r * sides + (s + 1) % sides) }
  for (const [p, n, c, part, len] of loose) { const h1 = hash(p[2] * 977, p[0] * 631), h2 = hash(p[1] * 733, p[2] * 389), h3 = hash(p[0] * 547, p[1] * 911), l = len * (.55 + 1.0 * h2 * h2), k = .84 + .32 * h1, side = norm(cross(n, [0, 0, 1])), w = l * (.11 + .1 * h3), lean = (h3 - .5) * .7, root = add(p, n, .0004), up = .06 + .3 * h1 * h1, tip = add(add(add(p, n, l * up), [0, -l * .06, l]), side, l * lean), mid = add(add(add(p, n, l * (.06 + up * .4)), [0, 0, l * .55]), side, l * lean * .45), col: V = [c[0] * k, c[1] * k, c[2] * k], lit = mix(col, PALE, .1 + .2 * h2)
    const q = point(root, n, col, part, undefined, .3, n, 0, 0), q1 = point(add(mid, side, w), n, lit, part, undefined, .5, n, l * .5, 1), q2 = point(add(mid, side, -w), n, lit, part, undefined, .5, n, l * .5, -1), t = point(tip, n, lit, part, undefined, .6, n, l, 0); I.push(q, q1, t, q, t, q2) }
  /** a round tube that tapers, flattened sideways by `flat`; `alt` = the same points in the second place */
  function tube(pts: [V, number, V][], n: number, part: number, alt?: V[], flat = 1) {
    const base = K.length
    pts.forEach(([c, r, col], i) => { const at = (q: V[]) => { const d = norm(sub(q[Math.min(q.length - 1, i + 1)], q[Math.max(0, i - 1)])), a = norm(cross(d, Math.abs(d[1]) > .97 ? [0, 0, 1] : [0, 1, 0])); return [a, cross(a, d)] }
      const [a, b] = at(pts.map(q => q[0])), [a2, b2] = alt ? at(alt) : [a, b]
      for (let s = 0; s < n; s++) { const q = s / n * Math.PI * 2, o = add(add([0, 0, 0], a, Math.cos(q) * flat), b, Math.sin(q)), o2 = add(add([0, 0, 0], a2, Math.cos(q) * flat), b2, Math.sin(q)); point(add(c, o, r), o, col, part, alt ? add(alt[i], o2, r) : undefined, 0, o2) } })
    for (let i = 0; i + 1 < pts.length; i++) for (let s = 0; s < n; s++) { const a = base + i * n + s, b = base + i * n + (s + 1) % n; quad(a, b, a + n, b + n) }
  }
  // ---- the snout: two narrow jaws, straight, the upper one over the lower, a few small teeth; no hook
  const m = far ? 4 : 10
  const jaw = (from: number) => { for (let q = from; q < K.length; q++) { const k = .72 + .55 * hash(q, 3); for (let e = 0; e < 3; e++) C[q * 4 + e] *= k } }
  let j0 = K.length; tube([[[0, .180, -.147], .0170, SKIN], [[0, .179, -.164], .0120, JAW], [[0, .177, -.180], .0084, JAW], [[0, .1745, -.193], .0056, JAW], [[0, .1728, -.201], .0018, JAW]], far ? 4 : 12, 1, undefined, .78); jaw(j0)
  j0 = K.length; tube([[[0, .1690, -.150], .0068, SKIN], [[0, .1658, -.164], .0066, JAW], [[0, .1662, -.180], .0046, JAW], [[0, .1672, -.196], .0012, JAW]], far ? 4 : 12, 8, undefined, .78); jaw(j0)
  if (!far) { tube([[[0, .1712, -.150], .0060, MOUTH], [[0, .1706, -.178], .0035, MOUTH], [[0, .1700, -.192], .0006, MOUTH]], 6, 8, undefined, 1)
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const z = -.163 - i * .0048, x = s * (.0090 - i * .00085)
      I.push(point([x, .1722, z - .0016], [s, 0, 0], TOOTH, 1), point([x, .1722, z + .0016], [s, 0, 0], TOOTH, 1), point([x * .95, .1672, z], [s, 0, 0], TOOTH, 1))
      I.push(point([x * .8, .1678, z - .004], [s, 0, 0], TOOTH, 8), point([x * .8, .1678, z - .001], [s, 0, 0], TOOTH, 8), point([x * .78, .1716, z - .0025], [s, 0, 0], TOOTH, 8)) } }
  // ---- eyes: amber ring, black pupil, a point of sky; a brow over each
  if (!far) for (const s of [-1, 1]) { const at: V = [s * (WIDE(.140) - .0045), .191, -.121], N = 14, R = .0095, base = K.length, ang = [0, .34, .62, .95, 1.35]
    ang.forEach((a, i) => { for (let k = 0; k < N; k++) { const q = k / N * Math.PI * 2, o: V = [s * Math.cos(a), Math.sin(a) * Math.cos(q), Math.sin(a) * Math.sin(q)]; point(add(at, [o[0] * .75, o[1], o[2]], R), o, i < 2 ? PUPIL : i === 2 ? mix(PUPIL, IRIS, .8) : i === 3 ? IRIS : PUPIL, 1) } })
    for (let i = 0; i + 1 < ang.length; i++) for (let k = 0; k < N; k++) { const a = base + i * N + k, b = base + i * N + (k + 1) % N; quad(a, b, a + N, b + N) }
    // the lid: a rim of bare skin round the eye, and a second small light low in the pupil
    tube(Array.from({ length: 17 }, (_, k) => { const q = k / 16 * Math.PI * 2; return [[at[0] + s * R * .34, at[1] + Math.cos(q) * R * 1.02, at[2] + Math.sin(q) * R * 1.05], k % 16 < 9 ? .0018 : .0013, SKIN] as [V, number, V] }), 6, 1)
    const g2: V = [at[0] + s * R * .80, at[1] - R * .30, at[2] + R * .26]; I.push(point(add(g2, [0, .0007, 0]), [s, 0, 0], GLINT, 1), point(add(g2, [0, -.0003, -.0007]), [s, 0, 0], GLINT, 1), point(add(g2, [0, -.0003, .0007]), [s, 0, 0], GLINT, 1))
    const g: V = [at[0] + s * R * .80, at[1] + R * .32, at[2] - R * .28]; I.push(point(add(g, [0, .0018, 0]), [s, 0, 0], GLINT, 1), point(add(g, [0, -.0006, -.0017]), [s, 0, 0], GLINT, 1), point(add(g, [0, -.0006, .0017]), [s, 0, 0], GLINT, 1))
  }
  /** one feather: from a to b, width wid, facing nor; in the second place from fa to fb facing fn. A leaf with a shaft, a little hollow */
  function feather(part: number, a: V, b: V, wid: number, nor: V, fa: V, fb: V, fw: number, fn: V, c: V, tip: V, thin: number, point_ = .5, rows = 6) {
    const base = K.length, N = far ? 2 : rows, side = norm(cross(nor, sub(b, a))), fs = norm(cross(fn, sub(fb, fa))), flip = dot(side, fs) < 0 ? -1 : 1
    for (let r = 0; r <= N; r++) { const u = r / N, prof = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * (1 + point_) - point_), 2.4))) * (1 - .25 * ease(.7, 1, u) * point_) + .04, col = mix(c, tip, ease(.62, .95, u))
      for (let e = -1; e <= 1; e++) point(add(add(a, sub(b, a), u), side, e * wid / 2 * prof), add(nor, [0, 0, 0]), col, part, add(add(add(fa, sub(fb, fa), u), fs, e * flip * fw / 2 * prof), fn, e ? 0 : fw * .07), thin, fn, u * Math.hypot(...sub(b, a)) + .036 * hash(base, 51), e) }       // each feather's bars start elsewhere: no steps across a wing
    for (let r = 0; r < N; r++) for (let e = 0; e < 2; e++) { const q = base + r * 3 + e; quad(q, q + 1, q + 3, q + 4) }
  }
  // ---- wings. Spread: the arm out to the wrist at .19, the hand to .30, the feathers to .50 from the middle. Shut: rows on the flank, the long hand feathers crossing over the root of the tail
  for (const s of [-1, 1]) { const part = s < 0 ? 2 : 3, up: V = [0, 1, 0], flank = (o: number): V => norm([s * .85, .5 + o, 0]), X = (z: number, y: number, out: number): V => { const top = TOP(-z), low = LOW(-z), mid = (top + low) / 2, h = Math.max(.012, (top - low) / 2), q = clamp(Math.abs(y - mid) / h), w = WIDE(-z) * Math.sqrt(Math.max(.12, 1 - q * q)); return [s * (w + out), y, z] }
    const lead = curve([.04, .066, .13, .082, .19, .090, .26, .062, .30, .030])      // metres forward of z = -.012
    const front = (x: number) => -.012 - lead(x)
    // hand flight feathers (10), the outer ones spread like fingers
    const n1 = far ? 5 : 10; for (let i = 0; i < n1; i++) { const t = i / (n1 - 1), x = .190 + .105 * t, root: V = [s * x, .163, front(x) + .03], dir = .10 + 1.38 * Math.pow(1 - t, 1.25), len = .150 + .075 * Math.sin(Math.PI * Math.min(1, .25 + .75 * t)) * (t > .9 ? .85 : 1)
      const tipx = x + Math.cos(dir) * len, tipz = root[2] + Math.sin(dir) * len
      const fz = -.015 + .028 * t, fy = .178 - .022 * t
      feather(part, root, [s * tipx, .160 + .004 * t, tipz], (far ? 2 : 1) * (.036 - .012 * t), up, X(fz, fy - .016, .004 + t * .001), X(.110 + .095 * t, .140 + .010 * t, .004), .026, flank(.2), mix(FLIGHT, BACK, .12), DARK, .35, .7, 7) }
    // arm flight feathers (11)
    const n2 = far ? 5 : 11; for (let i = 0; i < n2; i++) { const t = i / (n2 - 1), x = .045 + .142 * t, root: V = [s * x, .1645, front(x) + .045], len = .128 + .018 * t
      const y = .158 - .056 * (1 - t) + .004 * t + .007 * (hash(i, 21) - .5), z = -.045 + .03 * t + .026 * (hash(i, 17) - .5), fl = .105 + .02 * t + .034 * (hash(i, 13) - .5)
      feather(part, root, [s * (x + .012 + .02 * t), .158, root[2] + len], (far ? 2 : 1) * .034, up, X(z, y, .006 + .0004 * i), X(z + fl, y - .004 + .012 * t + .008 * (hash(i, 23) - .5), .005), .030, flank(0), mix(BACK, FLIGHT, .55), mix(BACK, PALE, .25), .3, .15) }
    // two rows of coverts over their roots, and the small ones along the front edge
    for (const [row, n, len, wid] of [[0, far ? 4 : 12, .088, .030], [1, far ? 4 : 13, .056, .026], [2, far ? 0 : 14, .034, .021]] as const) for (let i = 0; i < n; i++) { const t = i / Math.max(1, n - 1), x = .042 + .225 * t, z0 = front(x) + .004 + .004 * row, l = len * (1 - .4 * ease(.75, 1, t)) * (.9 + .2 * hash(i, row))
      const y = .172 - .030 * (1 - t) * (row ? .4 : 1) + .006 * row - .014 * (i % 2), z = -.068 + .050 * t - .006 * row, shade = .8 + .45 * hash(i * 3, row + 4), jz = .018 * (hash(i, row + 31) - .5), jy = .008 * (hash(i, row + 37) - .5), c: V = mix(mix(BACK, DARK, row === 0 ? .3 : 0), RUFOUS, row ? .12 * hash(i, 7) : 0), c2: V = [c[0] * shade, c[1] * shade, c[2] * shade]
      feather(part, [s * x, .1665 + .0022 * row, z0], [s * (x + .006 + .03 * t * t), .1655 + .002 * row, z0 + l], (far ? 2 : 1) * wid, up, X(z + jz, y + jy, .0085 + .003 * row), X(z + l * (.75 + .5 * hash(i, row + 41)) + jz, y - .006 - jy, .008 + .0022 * row), wid * .85, flank(.1), c2, mix(c2, PALE, hash(i, row + 2) > .55 ? .45 : .12), .2, .1, 4) }
    // thumb tuft (alula) at the wrist
    if (!far) feather(part, [s * .188, .170, front(.188) + .004], [s * .245, .169, front(.188) + .028], .014, up, X(-.04, .168, .012), X(.0, .160, .012), .010, flank(.1), DARK, DARK, .2, .6, 4)
    // small claws on two fingers at the bend of the wing
    for (const [x, l] of far ? [] : [[.192, .022], [.232, .017]] as const) { const z = front(x), to: V[] = [X(-.050, .166, .010), X(-.062, .160, .016), X(-.066, .150, .017)]
      tube([[[s * x, .166, z + .006], .0036, SKIN], [[s * (x + .006), .163, z - l * .6], .0024, CLAW], [[s * (x + .010), .153, z - l * .72], .0003, CLAW]], 5, part, to) }
    // the fleshy front of the wing: a thin cambered sheet from the shoulder to the hand, gone inside the body when shut
    const span = far ? 4 : 14, base = K.length
    for (let i = 0; i <= span; i++) { const x = .028 + .272 * i / span, z0 = front(Math.max(.04, x)), dz = .046 * (1 - .6 * ease(.2, .3, x))
      for (let j = 0; j <= 3; j++) { const v = j / 3, c = mix(mix(BACK, DARK, hash(i, j) * .6), PALE, j === 0 ? .2 : 0); point([s * x, .166 + Math.sin(Math.PI * v) * .008 + (j === 0 ? -.002 : 0), z0 - .003 + dz * v], up, c, part, [s * .012, .15, -.04 + .03 * v], .1) } }
    for (let i = 0; i < span; i++) for (let j = 0; j < 3; j++) { const a = base + i * 4 + j; quad(a, a + 4, a + 1, a + 5) }
  }
  // ---- no tail fan: short body feathers end round behind. One bird of the three carries two long ribbons with a wider end (part 7, shown or not on the card)
  for (let i = 0; i < (far ? 3 : 9); i++) { const t = i / (far ? 2 : 8) - .5, lv = .010 * (.5 - Math.abs(t))
    feather(6, [t * .040, .118 + lv, .082], [t * .050, .108 + lv, .140 - t * t * .07], far ? .05 : .032, [0, 1, .15], [t * .040, .118 + lv, .082], [t * .050, .108 + lv, .140 - t * t * .07], far ? .05 : .032, [0, 1, .15], mix(BACK, DARK, .3 * (i % 2)), mix(BACK, RUFOUS, .3), .2, .1, 4) }
  for (const s of [-1, 1]) { const root: V = [s * .010, .112, .095], n = far ? 5 : 16, base = K.length, L = .38
    for (let r = 0; r <= n; r++) { const u = r / n, end = ease(.74, .84, u) * (1 - .85 * ease(.93, 1, u)), half = .0062 + .017 * end, q: V = [root[0] + s * u * .045, root[1], root[2] + u * L]
      for (let e = -1; e <= 1; e++) point([q[0] + e * half * .78, q[1] + (e ? s * e * half * .65 : .0012), q[2]], [0, 1, 0], u > .9 ? THROAT : e ? mix(mix(BACK, FLIGHT, .5), DARK, end) : mix(PALE, BACK, .55 + .45 * u), 7, undefined, .2, [0, 1, 0], u * L, e * end) }
    for (let r = 0; r < n; r++) for (let e = 0; e < 2; e++) { const q = base + r * 3 + e; quad(q, q + 1, q + 3, q + 4) } }
  // ---- legs: feathered thigh, short stout bare shank, three toes forward and one behind with the largest claw. Second place: the same foot closed round a branch
  for (const s of [-1, 1]) { const part = s < 0 ? 4 : 5, x = s * .030, n = far ? 4 : 8, leg: [V, number, V][] = [[[x * .9, .100, .004], .021, RUFOUS], [[x, .070, -.012], .016, mix(RUFOUS, PALE, .3)], [[x, .044, .004], .0082, mix(PALE, BACK, .3)], [[x, .012, -.002], .0066, SKIN], [[x, .006, -.002], .0078, SKIN]]
    tube(leg, n, part)
    for (const [dx, dz, l, claw] of far ? [[0, -1, .040, .012], [0, 1, .030, .012]] : [[0, -1, .040, .014], [s * .62, -.78, .032, .012], [-s * .55, -.83, .030, .013], [s * .06, 1, .026, .018]]) { const d = norm([dx, 0, dz])
      const flat = (u: number, y: number): V => [x + d[0] * u, y, -.002 + d[2] * u]
      /* round the branch: the foot stands on top, the toe goes over the side and down */
      const wrap = (u: number): V => { const along = Math.abs(d[2]) * u, a = Math.min(2.2, along / BRANCH), R = BRANCH + .005; return [x + d[0] * u * .9, R * Math.cos(a) - BRANCH, -.002 + Math.sign(d[2]) * R * Math.sin(a)] }
      const us = [0, l * .35, l * .7, l], cl = [l + claw * .45, l + claw * .9]
      tube([[flat(0, .0068), .0060, SKIN], [flat(us[1], .0058), .0047, SKIN], [flat(us[2], .0056), .0047, SKIN], [flat(us[3], .0054), .0040, SKIN], [flat(cl[0], .0064), .0028, CLAW], [flat(cl[1], .0005), .0003, CLAW]], far ? 3 : 6, part, [...us.map(wrap), wrap(cl[0]), add(wrap(cl[1]), [0, -.001, 0])]) } }
  // ---- each triangle turns its front to the meant side, then smooth normals for both places
  const tri = (A: number[], t: number) => { const q = (i: number): V => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]; return cross(sub(q(I[t + 1]), q(I[t])), sub(q(I[t + 2]), q(I[t]))) }
  for (let t = 0; t < I.length; t += 3) { const g = tri(P, t), h = add(add(H[I[t]], H[I[t + 1]]), H[I[t + 2]]); if (dot(g, h) < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k } }
  const smooth = (A: number[], hint: V[]) => { const out = new Float32Array(A.length); for (let t = 0; t < I.length; t += 3) { let g = tri(A, t); const h = add(add(hint[I[t]], hint[I[t + 1]]), hint[I[t + 2]]); if (dot(g, h) < 0) g = [-g[0], -g[1], -g[2]]; for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) out[I[t + e] * 3 + k] += g[k] }
    for (let i = 0; i < K.length; i++) { const v: V = [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]]; out.set(Math.hypot(...v) > 1e-12 ? norm(v) : norm(hint[i]), i * 3) } return out }
  return { p: new Float32Array(P), f: new Float32Array(F), n: smooth(P, H), nf: smooth(F, G), col: new Float32Array(C), uv: new Float32Array(U), part: new Float32Array(K), index: new Uint16Array(I), tris: I.length / 3 }
}
