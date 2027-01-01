/* The body of the shore bird (L5, docs/facts_birds.md), made of numbers: one smooth closed body with the feathers painted on it (colour and a relief of half a millimetre), a few flat feathers for the folded wing tips and the tail,
   and a thin wing for flight. Proportions and build from living waders (RELATIVE), colour a plain GUESS, no pattern of a living kind.
   No imports, so that node can make it too (scripts/birdsheet). Model metres: x right, y up, forward = -z, ground at y = 0 between the feet. Every point has two places: wing open (p) and wing shut (f).
   part: 0..1 body (the number = how much it turns with the head), 2 left wing, 3 right wing, 4 left leg, 5 right leg, 6 tail. col.w = how much light goes through */
export interface BirdMesh { p: Float32Array; f: Float32Array; n: Float32Array; nf: Float32Array; col: Float32Array; part: Float32Array; index: Uint16Array; tris: number }
type V = [number, number, number]
/** linear light, all GUESS */
const BACK: V = [.150, .105, .064], DARK: V = [.052, .037, .025], PALE: V = [.33, .255, .155], BREAST: V = [.34, .26, .155], BELLY: V = [.47, .41, .30], FLIGHT: V = [.050, .038, .028], BILL: V = [.030, .025, .021], LEG: V = [.066, .056, .033], EYE: V = [.005, .004, .003], GLINT: V = [.85, .88, .92]
export const SHOULDER: V = [.018, .148, -.024], HIP: V = [.018, .082, .004], NECK: V = [0, .165, -.040], WRIST = .072
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V) => add(a, b, -1), dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a: V): V => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
const clamp = (t: number) => Math.max(0, Math.min(1, t)), ease = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }, hash = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
/** smooth line through (x, y) pairs */
const curve = (k: number[]) => (x: number) => { const n = k.length / 2; let i = 0; while (i < n - 2 && x > k[2 * i + 2]) i++; const x0 = k[2 * i], x1 = k[2 * i + 2], y = (q: number) => k[2 * Math.max(0, Math.min(n - 1, q)) + 1], slope = (q: number) => { const a = Math.max(0, q - 1), b = Math.min(n - 1, q + 1); return (y(b) - y(a)) / (k[2 * b] - k[2 * a]) }, h = x1 - x0, t = clamp((x - x0) / h), t2 = t * t, t3 = t2 * t
  return (2 * t3 - 3 * t2 + 1) * y(i) + (t3 - 2 * t2 + t) * h * slope(i) + (-2 * t3 + 3 * t2) * y(i + 1) + (t3 - t2) * h * slope(i + 1) }
/* side outline and width, metres forward of the feet */
const TOP = curve([-.092, .092, -.074, .106, -.045, .130, -.015, .151, .015, .167, .036, .176, .048, .194, .060, .2205, .075, .2295, .087, .228, .094, .220, .098, .210, .100, .199])
const LOW = curve([-.092, .082, -.074, .068, -.050, .061, -.010, .055, .022, .064, .048, .096, .062, .134, .072, .166, .083, .1775, .092, .178, .097, .182, .100, .187])
const WIDE = curve([-.092, .006, -.074, .019, -.045, .032, -.012, .040, .018, .040, .040, .030, .054, .021, .072, .0235, .086, .0215, .094, .016, .100, .0062])
export function birdMesh(far = false): BirdMesh {
  const P: number[] = [], F: number[] = [], H: V[] = [], C: number[] = [], K: number[] = [], I: number[] = []
  const point = (p: V, hint: V, c: V, part: number, f = p, thin = 0) => { P.push(...p); F.push(...f); H.push(hint); C.push(...c, thin); K.push(part); return K.length - 1 }
  const quad = (a: number, b: number, c: number, d: number) => I.push(a, b, c, b, d, c)
  // ---- the body: rings from the tail to the bill
  const sides = far ? 10 : 40, rings = far ? 13 : 58
  for (let r = 0; r <= rings; r++) { const t = r / rings, z = -.092 + .192 * t, top = TOP(z), low = LOW(z), mid = (top + low) / 2, h = (top - low) / 2, w = WIDE(z), end = r === 0 ? .25 : 1
    for (let s = 0; s < sides; s++) {
      const a = s / sides * Math.PI * 2, cx = Math.cos(a), cy = Math.sin(a), x = cx * w * end, y = mid + cy * h * end * (cy < 0 ? 1 : .98), arc = Math.atan2(cy, Math.abs(cx)) / (Math.PI / 2), side = cx < 0 ? 1 : 0      // arc: -1 belly line .. 1 back line
      // which feather: rows that run back along the body, each feather a small leaf with a dark shaft and a paler rim behind
      const head = ease(.048, .066, z), L = .024 - head * .015, W = .30 - head * .05, row = Math.floor((arc + 1) / W + .5 * Math.sin(z * 90)), u = (-z) / L + hash(row, side) * 1.0, cell = Math.floor(u), fu = u - cell, fv = (arc + 1) / W + .5 * Math.sin(z * 90) - row, lot = hash(cell + side * 57, row)
      // the shut wing lies on the flank: from the shoulder back to the rump, above its lower edge
      const wingLow = curve([-.092, .50, -.055, .05, -.010, -.30, .025, -.12, .046, .35])(z), wing = ease(wingLow - .05, wingLow + .07, arc) * ease(-.094, -.074, z) * (1 - ease(.030, .048, z))
      const upper = ease(-.12, .30, arc - ease(.040, .098, z) * .10 - head * .12)
      let c: V = mix(BELLY, BREAST, ease(.02, .09, z) * (1 - head * .6) * ease(-.9, -.1, arc))
      c = mix(c, BACK, Math.max(upper, wing))
      const shaft = (1 - ease(.08, .30, Math.abs(fv - .5))) * ease(.0, .2, fu) * (1 - ease(.82, 1, fu)), rim = ease(.72, .95, fu) * ease(.1, .3, Math.abs(fv - .5)), marked = Math.max(upper * (.6 + .4 * lot), wing)
      c = mix(c, DARK, shaft * (.6 + .4 * lot) * marked * (1 - head * .35)); c = mix(c, PALE, rim * marked * (.2 + .35 * wing) * (1 - head * .7))
      // fine short streaks on the upper breast, soft pale belly
      const fleck = ease(.78, .95, hash(Math.floor(z / .0045 + row * .37), s)) * ease(.03, .06, z) * (1 - head) * (1 - upper) * ease(-.7, -.2, arc); c = mix(c, BACK, fleck * .6)
      const flank = ease(.004, .024, z) * (1 - ease(.052, .070, z)) * ease(-.62, -.3, arc) * (1 - upper) * (1 - wing); c = mix(c, DARK, shaft * flank * (.12 + .25 * lot))
      c = mix(c, DARK, head * ease(.55, .95, arc) * .35 * (.4 + lot)); c = mix(c, BELLY, head * ease(.2, -.2, arc) * .5)
      const shade = .93 + .14 * hash(cell, row + 9); c = [c[0] * shade, c[1] * shade, c[2] * shade]
      // relief: each feather rises to its rim; the wing stands off the flank a little and ends in a soft edge
      const lift = (far ? 0 : (fu - .5) * .0007 * marked + .0022 * wing * (1 - ease(-.06, -.09, z)) )
      const n = norm([cx / Math.max(w, .004), cy / Math.max(h, .004), 0])
      point([x + n[0] * lift, y + n[1] * lift, -z], n, c, ease(.040, .072, z))
    } }
  for (let r = 0; r < rings; r++) for (let s = 0; s < sides; s++) { const a = r * sides + s, b = r * sides + (s + 1) % sides; quad(a, b, a + sides, b + sides) }
  for (const [r, z, dir] of [[0, -.092, 1], [rings, .100, -1]] as const) { const c = point([0, (TOP(z) + LOW(z)) / 2, -z], [0, 0, dir], dir > 0 ? BACK : BILL, dir > 0 ? 0 : 1); for (let s = 0; s < sides; s++) I.push(c, r * sides + s, r * sides + (s + 1) % sides) }
  /** a round tube that tapers: bill, legs, toes */
  function tube(pts: [V, number, V][], n: number, part: number) {
    const base = K.length
    pts.forEach(([c, r, col], i) => { const d = norm(sub(pts[Math.min(pts.length - 1, i + 1)][0], pts[Math.max(0, i - 1)][0])), a = norm(cross(d, Math.abs(d[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), b = cross(a, d)
      for (let s = 0; s < n; s++) { const q = s / n * Math.PI * 2, o = add(add([0, 0, 0], a, Math.cos(q)), b, Math.sin(q)); point(add(c, o, r), o, col, part) } })
    for (let i = 0; i + 1 < pts.length; i++) for (let s = 0; s < n; s++) { const a = base + i * n + s, b = base + i * n + (s + 1) % n; quad(a, b, a + n, b + n) }
  }
  tube([[[0, .1935, -.096], .0058, BILL], [[0, .1905, -.110], .0032, BILL], [[0, .1862, -.125], .0019, BILL], [[0, .1822, -.136], .0004, BILL]], far ? 3 : 8, 1)
  // eyes: small round and dark, each with one point of sky in it
  if (!far) for (const s of [-1, 1]) { const at: V = [s * (WIDE(.079) * .90), .206, -.079], base = K.length, N = 10, R = .0044
    for (let i = 0; i <= 4; i++) { const a = i / 4 * Math.PI / 2; for (let k = 0; k < N; k++) { const q = k / N * Math.PI * 2, o: V = [s * Math.sin(a), Math.cos(a) * Math.cos(q), Math.cos(a) * Math.sin(q)]; point(add(at, [o[0] * .7, o[1], o[2]], R), o, EYE, 1) } }
    for (let i = 0; i < 4; i++) for (let k = 0; k < N; k++) { const a = base + i * N + k, b = base + i * N + (k + 1) % N; quad(a, b, a + N, b + N) }
    const g: V = [at[0] + s * R * .74, at[1] + R * .36, at[2] - R * .30]; I.push(point(add(g, [0, .0009, 0]), [s, 0, 0], GLINT, 1), point(add(g, [0, -.0004, -.0009]), [s, 0, 0], GLINT, 1), point(add(g, [0, -.0004, .0009]), [s, 0, 0], GLINT, 1)) }
  /** a flat feather that lies close: a long narrow leaf, a little hollow */
  function leaf(a: V, b: V, wid: number, nor: V, c: V, tip: V, part: number, shut: boolean) {
    const d = sub(b, a), s = norm(cross(nor, d)), base = K.length, rows = far ? 2 : 6, hide: V = [part === 2 ? -.008 : part === 3 ? .008 : 0, .12, 0]
    for (let r = 0; r <= rows; r++) { const u = r / rows, half = wid / 2 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u * 1.5 - .5), 2.4))) + .0002, m = add(a, d, u), col = mix(c, tip, ease(.35, .8, u))
      for (let e = -1; e <= 1; e++) { const q = add(add(m, s, e * half), nor, e ? 0 : wid * .06); point(shut ? hide : q, nor, e ? mix(col, PALE, .22 * (1 - ease(.5, .9, u))) : mix(col, DARK, .4), part, shut ? q : q) } }
    for (let r = 0; r < rows; r++) for (let e = 0; e < 2; e++) { const q = base + r * 3 + e; quad(q, q + 1, q + 3, q + 4) }
  }
  // the folded wing tips: three long dark feathers each side that cross over the root of the tail (only while the wing is shut)
  for (const s of [-1, 1]) for (let i = 0; i < (far ? 1 : 3); i++) leaf([s * (.028 - i * .004), .108 - i * .005, .030 + i * .006], [s * (.0015 + i * .0008), .0835 - i * .0035, .130 - i * .009], .014, norm([s * .8, .6, 0]), mix(FLIGHT, BACK, .35), FLIGHT, s < 0 ? 2 : 3, true)
  // tail: a few flat feathers, close together
  const tails = far ? 1 : 5
  for (let i = 0; i < tails; i++) { const t = tails > 1 ? i / (tails - 1) - .5 : 0; leaf([t * .012, .0915 - Math.abs(t) * .005, .068], [t * .028, .0775 - Math.abs(t) * .002, .137 - Math.abs(t) * .012], far ? .030 : .015, [0, 1, .25], mix(BACK, DARK, .4), mix(BACK, DARK, .7), 6, false) }
  // ---- the wing in flight: short arm, long pointed hand, front edge a soft S, rear edge smooth with small notches. Folded away it is nothing (inside the body)
  const HALF = .268, FRONT = curve([0, .006, .022, .028, .045, .042, .072, .050, .12, .043, .17, .022, .22, -.010, .25, -.033, .268, -.052]), REAR = curve([0, -.030, .018, -.046, .040, -.038, .072, -.028, .12, -.030, .17, -.038, .22, -.047, .25, -.052, .268, -.054])
  const span = far ? 6 : 24, chord = far ? 2 : 7
  for (const s of [-1, 1]) { const part = s < 0 ? 2 : 3, base = K.length
    for (let i = 0; i <= span; i++) { const x = HALF * i / span, fr = FRONT(x), saw = x > .085 ? Math.abs(((x - .085) / .0176) % 1 - .5) * 2 : 1, re = REAR(x) + (far ? 0 : (1 - Math.sqrt(saw)) * .0045 * (1 - ease(.22, .26, x)))
      for (let j = 0; j <= chord; j++) { const v = j / chord, z = fr + (Math.min(re, fr) - fr) * v, camber = Math.sin(Math.PI * Math.min(1, v * 1.15)) * .006 * (1 - x / HALF) + (v === 0 ? 0 : 0)
        const flight = ease(.42, .62, v + ease(.09, .2, x) * .22), cov = hash(i, j)
        let c: V = mix(mix(BACK, PALE, ease(.55, 1, cov) * .4), FLIGHT, flight); c = mix(c, DARK, (i % 2) * .45); c = mix(c, FLIGHT, ease(.18, .25, x) * .7); if (j === chord) c = mix(c, PALE, .45 * (1 - ease(.12, .2, x)))
        const q: V = [s * (SHOULDER[0] - .006 + x), SHOULDER[1] + camber, -.0 - z - .006]
        point(q, [0, 1, 0], c, part, [s * .008, .12, -z * .2], .25 + .55 * v) } }
    for (let i = 0; i < span; i++) for (let j = 0; j < chord; j++) { const a = base + i * (chord + 1) + j; quad(a, a + chord + 1, a + 1, a + chord + 2) } }
  // ---- legs: thigh hidden in the feathers, thin shank, three toes forward and the long one behind (the tracks: KNOWN)
  for (const s of [-1, 1]) { const part = s < 0 ? 4 : 5, x = s * HIP[0], n = far ? 3 : 6, at = (y: number, z: number): V => [x, y, z]
    tube([[at(.082, .002), .0064, BELLY], [at(.062, -.004), .0029, BELLY], [at(.045, .010), .00215, LEG], [at(.005, -.001), .00175, LEG]], n, part)
    for (const [dx, dz, l] of far ? [[0, -1, .026], [0, 1, .022]] : [[0, -1, .029], [s * .66, -.75, .024], [-s * .55, -.83, .022], [s * .10, 1, .023]]) { const d = norm([dx, 0, dz])
      tube([[[x, .0048, -.001], .0015, LEG], [[x + d[0] * l * .55, .0019, -.001 + d[2] * l * .55], .00115, LEG], [[x + d[0] * l, .0007, -.001 + d[2] * l], .0003, DARK]], far ? 3 : 4, part) } }
  // ---- every triangle turns its front to the side that was meant; then smooth normals, for both places of the points
  const tri = (A: number[], t: number) => { const q = (i: number): V => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]]; return cross(sub(q(I[t + 1]), q(I[t])), sub(q(I[t + 2]), q(I[t]))) }
  for (let t = 0; t < I.length; t += 3) { const shutOnly = P[I[t] * 3] === P[I[t + 1] * 3] && P[I[t] * 3 + 1] === P[I[t + 1] * 3 + 1] && P[I[t] * 3 + 2] === P[I[t + 1] * 3 + 2], g = tri(shutOnly ? F : P, t), h = add(add(H[I[t]], H[I[t + 1]]), H[I[t + 2]]); if (dot(g, h) < 0) { const k = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = k } }
  const smooth = (A: number[]) => { const out = new Float32Array(A.length); for (let t = 0; t < I.length; t += 3) { const g = tri(A, t); for (let e = 0; e < 3; e++) for (let k = 0; k < 3; k++) out[I[t + e] * 3 + k] += g[k] }
    for (let i = 0; i < K.length; i++) { const v = norm([out[i * 3], out[i * 3 + 1], out[i * 3 + 2]]); out.set(out[i * 3] || out[i * 3 + 1] || out[i * 3 + 2] ? v : norm(H[i]), i * 3) } return out }
  return { p: new Float32Array(P), f: new Float32Array(F), n: smooth(P), nf: smooth(F), col: new Float32Array(C), part: new Float32Array(K), index: new Uint16Array(I), tris: I.length / 3 }
}
