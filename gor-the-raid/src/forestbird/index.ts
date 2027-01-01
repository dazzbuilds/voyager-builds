/* The forest bird, Avisaurus (L5, docs/facts_birds.md, docs/LIVING.md). Three hunters of small animals with minds of their own and no script: each sits on a dead side twig high on wood, looks about, preens,
   drops on something small on the ground, flies between the trunks, keeps company with whatever large walks through, flees from heavy feet, the hunter, a roar and a visitor who comes too near.
   Door for other minds: `frighten(who, x, z, reach, seconds)` and `wish(i, 'leave' | 'drop' | 'preen')`. Sends `birdcall` {position} and `flush` {position, to} (no sound of its own), `wing` and `birdalarm` (birds/index.ts).
   No metre of the way is read by a bird; the way is used once, to keep only places that can be seen from it. Body: mesh.ts; flight and the swing of the twig: ../birds/astra.mjs (Astra, out/astra/dino/free/flight).
   The twigs are drawn here (the plants' own wood does not bend): at each place a bird may use, a dead side branch cut out of the walk's own dead wood (twig.ts), with its bark, leaves the trunk. */
import * as THREE from 'three'
import type { CreateSystem, Pass } from '../core/types'
import { surface } from '../core/kit'
import { birdMesh } from './mesh'
import { cutTwig } from './twig'
import { PLACES } from './places'
import { Bird as Actor, Twig } from '../birds/astra.mjs'
declare module '../core/types' { interface EventMap { birdcall: { position: THREE.Vector3 } } }
const COUNT = 3, F = 28, NEAR = 24, FAR = 110, TWIGS = 24, OUT = .34
/** tops of dead wood in the wild forest (B8, walk-team/B8-wild/out/events/places_for_animals.json, list `perches`): x, z, height y. Used only where the land really has wood there */
const DEAD = [[27.1, 6.2, 5.62], [70.9, 42, 11.8], [58, 46.9, 5.36], [47, 55, 5.87], [24.5, 92, 15.64], [24.3, 89.8, 8.83], [27, 79.2, 6.33], [23.8, 80.1, 7.39], [29, 78.1, 7.79], [3.1, 50.1, 11.31], [-7.9, 57.2, 9.31], [-25.8, 40.1, 13.5], [-29.7, 36.8, 11.7], [-71.9, -23, 2.5]]
const VERTEX = /* glsl */`in vec4 position, aFold, normal, aCol; in vec3 aFoldN; in vec4 iA, iB, iC, iD, iE, iF, iG, jA, jC, jD, jE; out vec4 vCol; out vec3 vUv; out vec2 vGo; flat out float vBlink;
mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
void about(inout vec3 p, vec3 at, float a){ p.yz = at.yz + turn(a) * (p.yz - at.yz); }
void bird(vec4 iA, vec4 iB, vec4 iC, vec4 iD, vec4 iE, vec4 iF, vec4 iG, out vec3 P, out vec3 N){
  float breath = fract(iG.w) * 2., aPart = position.w; vec2 aUv = vec2(aFold.w, normal.w);      // part and uv ride in the fourth numbers: a card takes 16 attributes, no more
  float open = iC.x, theta = iC.y, hand = iC.z, sweep = iC.w, part = aPart, grip = iF.x, ruffle = iF.y, steer = iF.z, tip = iF.w, gape = iG.x;
  bool wing = part > 1.5 && part < 3.5, leg = part > 3.5 && part < 5.5;
  float k2 = wing ? 1. - open : leg ? grip : 0.;
  vec3 p = mix(position.xyz, aFold.xyz, k2), n = normalize(mix(normal.xyz, aFoldN, k2) + vec3(0., 1e-4, 0.));
  if (wing) {      // the hand bends about the wrist, then the whole wing about the shoulder
    float s = part < 2.5 ? -1. : 1.; vec3 S = vec3(s * .04, .160, -.060), r = p - S; float span = r.x * s, k = smoothstep(.12, .19, span) * open;
    // in a turn the inner wing comes in: with no tail fan the wings do the steering
    float inner = max(0., s * steer); vec3 W = vec3(s * .150, 0., -.035), q = r - W; q.xz = turn(s * (sweep + .8 * inner) * k) * q.xz; q.xy = turn(s * hand * k) * q.xy; r = mix(r, W + q, step(.001, k));
    n.xy = turn(s * (theta + hand * k) * open) * n.xy; r.xy = turn(s * theta * open * smoothstep(-.006, .06, span)) * r.xy; p = S + r; }
  if (leg) { bool left = part < 4.5; float a = left ? iE.x : iE.y, bend = left ? iE.z : iE.w; vec3 hip = vec3(0., .085, .010);
    p.y -= bend * .055 * smoothstep(.008, .07, p.y); about(p, hip, a); n.yz = turn(a) * n.yz; }
  else {
    // feathers stand up when it ruffles
    if (part < 1.5) p += n * ruffle * (.008 + .006 * sin(p.x * 310. + p.z * 190.)) * (1. - part);
    if (part > 6.5 && part < 7.5) {      // the two ribbons: stiff, hanging when it sits, trailing when it flies
      if (iG.y < .5) p = vec3(0., .112, .085); else { float u = clamp((p.z - .095) / .38, 0., 1.); about(p, vec3(0., .112, .095), (iD.x * .8 + .08) * u); p.y += sin(u * 8. - iG.z) * .014 * u * open; p.x += sin(u * 6. - iG.z * .7) * .012 * u * open; } }
    bool jaw = part > 7.5; if (jaw) { about(p, vec3(0., .170, -.146), -.42 * gape); n.yz = turn(-.42 * gape) * n.yz; }
    if (part <= 1. || jaw) { float w = jaw ? 1. : part; vec3 neck = vec3(0., .150, -.085); float a = iD.y * w, t = iD.z * w, r = tip * w; about(p, neck, a); n.yz = turn(a) * n.yz; p.xy = neck.xy + turn(r) * (p.xy - neck.xy); n.xy = turn(r) * n.xy; p.xz = neck.xz + turn(-t) * (p.xz - neck.xz); n.xz = turn(-t) * n.xz; }
    vec3 hip = vec3(0., .085, .010); about(p, hip, iD.x); n.yz = turn(iD.x) * n.yz; p.y -= .5 * (iE.z + iE.w) * .055;
    if (part > 6.5 && part < 7.5 && grip < .5) p.y = max(p.y, .008); }
  // the breath lifts the loose tips a little and lays them down again
  if (part < 1.5 && aUv.y > -2.) p += n * (breath - .45) * .12 * aUv.x;
  p *= iB.z; vec3 mid = vec3(0., .12, 0.) * iB.z; about(p, mid, iB.x); n.yz = turn(iB.x) * n.yz;
  p.xy = mid.xy + turn(-iB.y) * (p.xy - mid.xy); n.xy = turn(-iB.y) * n.xy;
  p.xz = turn(-iA.w) * p.xz; n.xz = turn(-iA.w) * n.xz;
  P = p + iA.xyz; N = n; vBlink = step(.75, iG.w);
  float t = iB.w; vCol = vec4(aCol.rgb * t * mix(vec3(1.), vec3(1.12, .96, .86), clamp((t - 1.) * 5., -1., 1.)), aCol.a); vUv = vec3(aUv, aCol.r);
}
void place(out vec3 P, out vec3 N){ vGo = vec2(0.);
#if !defined(CAST) && !defined(DEPTH)
  if (iD.w > .05 && uMir < .5) { vec3 Q; bird(jA, iB, jC, jD, jE, iF, iG, Q, N); bird(iA, iB, iC, iD, iE, iF, iG, P, N); vec4 a = VP * vec4(P, 1.), o = VP * vec4(Q, 1.); if (a.w > .05 && o.w > .05) vGo = (a.xy / a.w - o.xy / o.w) * .5 / uPx; return; }
#endif
  bird(iA, iB, iC, iD, iE, iF, iG, P, N); }`
const FRAGMENT = /* glsl */`in vec4 vCol; in vec3 vUv; in vec2 vGo; flat in float vBlink;
Surface look(vec3 P, vec3 N){
  float shade = 1.;
  if (vUv.y < -5.) { // the small feathers of the body, each thrown a little out of place: the front ones lie over the ones behind
    float a = (-vUv.y - 10.) * 34., head = smoothstep(.07, .11, vUv.x), L = mix(.0185, .0095, head), u = vUv.x / L, fine = 1. - smoothstep(.35, 1., max(fwidth(u), fwidth(a)));
    vec2 q = vec2(a, u), c0 = floor(q); float tone = .0, dim = 0.;
    for (int j = -1; j <= 2; j++) for (int i = -1; i <= 1; i++) { vec2 c = c0 + vec2(i, j); vec3 h = fract(sin(vec3(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)), dot(c, vec2(113.5, 271.9)))) * 43758.5453);
      vec2 d = q - (c + h.xy); float len = .8 + 1.1 * h.z, t = -d.y / len, w = .5 + .35 * h.x, x = (d.x + (h.y - .5) * .9 * d.y) / w;
      float tip = 1. - t - .22 * abs(sin(x * 9. + h.y * 31.)) * step(.35, h.x) - x * x * .85;      // the tip comes apart into points
      if (t > -.25 && tip > 0.) { float edge = 1. - smoothstep(.0, .3, tip); tone = (h.z - .5) * .26 + (t - .5) * .22 + edge * (h.y - .25) * .34 - .16 * (1. - smoothstep(.02, .13, abs(x))) * step(.6, h.y) + .07 * sin((x * sign(x) * 7. - t * 9.) * 1.6); dim = 0.; }
      else if (t > -.25) dim = max(dim, .2 * (1. - smoothstep(0., .22, -tip)) * step(.0, t)); }
    shade *= 1. + fine * (tone - dim); }
  else if (vUv.y > -2.) { // a feather: dark bars across, a shaft, a paler rim
    float at = vUv.x / .036 + .12 * abs(vUv.y), fine = 1. - smoothstep(.25, .7, fwidth(at)), bar = smoothstep(.15, .35, abs(fract(at) - .5));
    shade *= 1. + fine * (bar - .62) * .85;
    float shaft = 1. - smoothstep(.04, .16, abs(vUv.y)); shade *= 1. - .45 * shaft * fine;
    shade *= 1. + .55 * smoothstep(.72, 1., abs(vUv.y));
    // barbs: fine slanting lines from the shaft to the edge, the edge itself uneven; gone before they could flicker
    float b = (vUv.x - abs(vUv.y) * .011) / .0036, near = 1. - smoothstep(.2, .6, fwidth(b)), lot = fract(sin(floor(b) * 77.7) * 4375.3);
    shade *= 1. + near * (.16 * sin(b * 6.283) + (lot - .5) * .6 * smoothstep(.55, 1., abs(vUv.y))); }
  float l = vCol.r + vCol.g, eye = step(l, .01) + step(.8, vCol.r / max(l, .001)) * step(.5, vCol.r);
  vec3 col = vCol.rgb * shade; if (eye > 0. && vBlink > .5) { col = vec3(.19, .15, .13); eye = 0.; }      // the third lid wipes across
  Surface s = plain(col, N, eye > 0. ? .08 : .72); s.thin = vCol.a * .55; s.through = vCol.rgb * 2.2; return s; }`
const TWIG_V = /* glsl */`in vec3 position, normal; in vec2 aUv; in vec4 iT, iS; out vec2 vU;
void place(out vec3 P, out vec3 N){
  float c = cos(iT.w), s = sin(iT.w), w = clamp((position.x + .36) / .36, 0., 1.3); vec3 p = position;
  p.xz = vec2(c * p.x - s * p.z, s * p.x + c * p.z); N = vec3(c * normal.x - s * normal.z, normal.y, s * normal.x + c * normal.z);
  P = p + iT.xyz; P.y += iS.x * w * w; vU = aUv * 64.; }`
const TWIG_F = /* glsl */`in vec2 vU; uniform highp sampler2DArray uBarkTwig; uniform float uLayerTwig;
Surface look(vec3 P, vec3 N){
  vec3 c = uLayerTwig < 0. ? vec3(.12, .10, .075) : texture(uBarkTwig, vec3(vU, uLayerTwig)).rgb;
  return plain(c * mix(.6, .85, smoothstep(-.3, .9, N.y)), N, .9); }`
export interface Perch { /** where the feet are */ x: number; y: number; z: number; /** heading of a bird on it */ face: number; /** direction of the twig, out of the wood */ out: number; high: number; kind: string; /** 0..1 how free the view behind it is, seen from the way */ open: number; dead: boolean; twig: any }
export interface Fright { who: string; x: number; z: number; reach: number; left: number }
interface Bird {
  a: any; seed: number; tone: number; x: number; y: number; z: number; ribbon: boolean
  doing: 'sit' | 'fly' | 'ground'; t: number; since: number; next: number; hunger: number; nerve: number; watched: number; bored: number; came: boolean; blink: number; call: number
  perch: Perch | null; goal: Perch | null; prey: THREE.Vector3 | null; home: THREE.Vector3; wish: any; legs: { x: number; y: number; z: number }[]; leg: number; why: string; hurry: boolean
}
const HIDE = -200
export const create: CreateSystem = async ctx => {
  const W = ctx.world, Q = ctx.query
  if (Q.get('birds') === 'off' || Q.get('forestbird') === 'off') return
  let seed = 7 + Math.floor((+(Q.get('morning') ?? 0) || 0) * 99991); const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const floor = (x: number, z: number) => Math.max(W.height(x, z), W.water(x, z) ?? -99)
  const why = { thin: 0, roof: 0, unseen: 0, crowded: 0 }
  // ---- where one can sit: tops of branches, stumps and logs, out of the plants' own shapes as they are drawn
  const trail: [number, number][] = []; { const L = W.walk; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i].x - L[i - 1].x, L[i].z - L[i - 1].z); for (let s = 0; s < d; s += 2) trail.push([L[i - 1].x + (L[i].x - L[i - 1].x) * s / d, L[i - 1].z + (L[i].z - L[i - 1].z) * s / d]) } }
  const perches: Perch[] = [], P = W.places, queue: { i: number; kind: string }[] = []
  for (let i = 0; i < P.n; i++) { const kind = String(P.kinds[P.kind[i]]), near = DEAD.some(q => (q[0] - P.x[i]) ** 2 + (q[1] - P.z[i]) ** 2 < 36); if (!/deadwood|stump|_log_|leanlimb|snag/.test(kind) && !near || /young|shrub|herb|vine|raft|litter|clump|small|fungi|moss|deadbranch|heap|rotlog|palm|fern|flower/.test(kind)) continue
    let d = 1e9; for (const t of trail) d = Math.min(d, (t[0] - P.x[i]) ** 2 + (t[1] - P.z[i]) ** 2); if (near || d < 17 * 17) queue.push({ i, kind }) }
  const dead = (i: number) => DEAD.some(q => (q[0] - P.x[i]) ** 2 + (q[1] - P.z[i]) ** 2 < 36)
  queue.sort((a, b) => +dead(b.i) - +dead(a.i) || (a.i * 7919 % 1009) - (b.i * 7919 % 1009))
  const files = new Map<string, any>()
  const species = (kind: string) => { const id = kind.replace(/^P_/, '').replace(/_(tree|thin|young|log|shrub)_\d+$/, ''); let f = files.get(id); if (f === undefined) { files.set(id, f = null); ctx.load.bin(`plants/${id}`, 'later').then(b => files.set(id, b), () => files.set(id, false)) } return f }
  // bushes and young trees hide what is behind them: a rough column for each, in cells of 4 m
  const bush = new Map<number, number[]>(), cell = (x: number, z: number) => Math.floor(x / 4) * 4096 + Math.floor(z / 4)
  for (let i = 0; i < P.n; i++) if (/_(young|shrub)_\d/.test(String(P.kinds[P.kind[i]]))) { const k = cell(P.x[i], P.z[i]); bush.has(k) ? bush.get(k)!.push(i) : bush.set(k, [i]) }
  const hidden = (x: number, y: number, z: number) => { for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) for (const i of bush.get(cell(x + a * 4, z + c * 4)) ?? []) { const r = Math.min(1.4, P.size[i] * .22); if ((P.x[i] - x) ** 2 + (P.z[i] - z) ** 2 < r * r && y < P.y[i] + P.size[i] && y > P.y[i] + P.size[i] * .2) return true } return false }
  /** seen from the way: is the place in sight from 5 to 14 m, and how far does the eye go on behind it (sky, water, light: the more, the better). Trunks, bushes and ground are asked, leaves of tall trees cannot be */
  function view(x: number, y: number, z: number) { let n = 0, best = 0; for (const t of trail) { const d = Math.hypot(t[0] - x, t[1] - z); if (d < 5 || d > 14) continue; const ey = W.height(t[0], t[1]) + 1.68; if (!clearSight(t[0], ey, t[1], x, y, z)) continue; n++
      const ux = (x - t[0]) / d, uz = (z - t[1]) / d, uy = (y - ey) / d; let free = 0, water = 0
      for (let r = .8; r < 22; r += .8) { const X = x + ux * r, Z = z + uz * r, Y = y + uy * r; if (W.height(X, Z) > Y || W.solid(X, Z, .25).length || hidden(X, Y, Z)) break; free = r; const w = W.water(X, Z); if (w != null && w > W.height(X, Z)) water = .35 }
      best = Math.max(best, free / 22 + water) } return n > 1 ? Math.min(1, best) : -1 }
  function clearSight(ax: number, ay: number, az: number, x: number, y: number, z: number) { const d = Math.hypot(x - ax, z - az), n = Math.ceil(d / .5); for (let k = 1; k < n; k++) { const u = k / n; if (u * d > d - .7) break; const X = ax + (x - ax) * u, Z = az + (z - az) * u; if (W.height(X, Z) > ay + (y - ay) * u || W.solid(X, Z, .05).length || hidden(X, ay + (y - ay) * u, Z)) return false } return true }
  let place: Float32Array | null = null; void ctx.ready('plants').then(s => { place = (s?.api as any)?.uniforms?.uPlace?.value?.image?.data ?? null })
  function survey(ms: number) {
    const t0 = performance.now()
    for (let left = queue.length; left > 0 && performance.now() - t0 < ms; left--) {
      const { i, kind } = queue.shift()!, f = species(kind)
      if (f === false) continue; if (!f || !place) { queue.push({ i, kind }); continue }
      const V = f.json.variants?.find((v: any) => v.name === kind), solid = V?.stages?.[0]?.solid; if (!solid) continue
      const d = i * 12, x0 = place[d], y0 = place[d + 1], z0 = place[d + 2], size = place[d + 3], turn = place[d + 4], lx = place[d + 5], lz = place[d + 6], lostBits = place[d + 8], bx = place[d + 9], bz = place[d + 10], wd = place[d + 11] || 1
      if (lostBits && /_(tree|thin)_/.test(kind)) continue      // a plant that lost limbs: the branch may be gone
      const A = f.part(solid + '.p') as Int16Array, Nn = f.part(solid + '.n') as Int8Array, u = V.size / 32767, c = Math.cos(turn), s = Math.sin(turn), aw = Math.abs(wd)
      const al = Math.hypot(lx, 1, lz), ax = lx / al, ay = 1 / al, az = lz / al, vx = az, vz = -ax
      const n = A.length / 4, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), stump = /stump|_log_|leanlimb/.test(kind)
      for (let q = 0; q < n; q++) { const px = A[q * 4] * u, py = A[q * 4 + 1] * u, pz = A[q * 4 + 2] * u, yy = py / aw, sx = (px * wd + bx * yy * yy) * size, sy = yy * size, sz = (pz * aw + bz * yy * yy) * size, rx = c * sx + s * sz, rz = c * sz - s * sx
        const cx = -vz * sy, cy = vz * rx - vx * rz, cz = vx * sy, dv = (vx * rx + vz * rz) / (1 + ay)
        X[q] = x0 + rx * ay + cx + vx * dv; Y[q] = y0 + sy * ay + cy; Z[q] = z0 + rz * ay + cz + vz * dv }
      // points all over its surface, from its triangles
      const I = f.part(solid + '.i') as Uint16Array, tops: number[] = [], grid = new Map<number, number[]>()
      for (let t = 0; t < I.length; t += 3) { const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2], ex = X[i1] - X[i0], ey = Y[i1] - Y[i0], ez = Z[i1] - Z[i0], gx = X[i2] - X[i0], gy = Y[i2] - Y[i0], gz = Z[i2] - Z[i0], area = Math.hypot(ey * gz - ez * gy, ez * gx - ex * gz, ex * gy - ey * gx) / 2
        const gx0 = Math.floor(Math.min(X[i0], X[i1], X[i2]) / .25), gx1 = Math.floor(Math.max(X[i0], X[i1], X[i2]) / .25), gz0 = Math.floor(Math.min(Z[i0], Z[i1], Z[i2]) / .25), gz1 = Math.floor(Math.max(Z[i0], Z[i1], Z[i2]) / .25)
        for (let a = gx0; a <= gx1; a++) for (let b = gz0; b <= gz1; b++) { const key = a * 100003 + b; let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(t) }
        if (area < 2e-4) continue      // needles and twigs carry nothing
        const ny = (Nn[i0 * 4 + 1] + Nn[i1 * 4 + 1] + Nn[i2 * 4 + 1]) / 381; if (ny > .6) tops.push((X[i0] + X[i1] + X[i2]) / 3, (Y[i0] + Y[i1] + Y[i2]) / 3, (Z[i0] + Z[i1] + Z[i2]) / 3) }
      /** the highest wood under (x, z), not above `from`; null = only air */
      const wood = (x: number, z: number, from: number) => { let top: number | null = null; for (const t of grid.get(Math.floor(x / .25) * 100003 + Math.floor(z / .25)) ?? []) { const i0 = I[t], i1 = I[t + 1], i2 = I[t + 2], ex = X[i1] - X[i0], ez = Z[i1] - Z[i0], gx = X[i2] - X[i0], gz = Z[i2] - Z[i0], det = ex * gz - ez * gx; if (Math.abs(det) < 1e-9) continue; const px = x - X[i0], pz = z - Z[i0], a = (px * gz - pz * gx) / det, b = (ex * pz - ez * px) / det; if (a < -.001 || b < -.001 || a + b > 1.001) continue; const y = Y[i0] + a * (Y[i1] - Y[i0]) + b * (Y[i2] - Y[i0]); if (y <= from && (top === null || y > top)) top = y } return top }
      let got = 0, tried = 0
      // B8's own perches first (the top of the wood within 2.5 m and 1 m of height), then whatever else the plant offers
      const isB8 = (q: number) => DEAD.some(d => (d[0] - tops[q]) ** 2 + (d[1] - tops[q + 2]) ** 2 < 6 && Math.abs(d[2] - tops[q + 1]) < 1)
      const order: number[] = []; for (let j = 0, m = tops.length / 3; j < m; j++) order.push((j * 7919) % m * 3); order.sort((a, b) => +isB8(b) - +isB8(a))
      for (let j = 0; j < order.length && got < 3 && tried < 60; j++) {
        const q = order[j], x = tops[q], y = tops[q + 1], z = tops[q + 2], h = y - W.height(x, z), b8 = isB8(q)
        if (h < (b8 || stump ? .9 : 2) || h > (b8 ? 15 : 6.5)) continue
        if (perches.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 9)) { why.crowded++; continue }
        tried++
        // the branch must come out of real wood, not out of a splinter: a limb at least a hand wide under the root
        if (!b8 && ![0, 1, 2, 3].some(k => { const a = k * Math.PI / 4, cx = Math.cos(a), cz = Math.sin(a); return [[cx * .06, cz * .06], [-cx * .06, -cz * .06], [-cz * .035, cx * .035], [cz * .035, -cx * .035]].every(([dx, dz]) => { const w = wood(x + dx, z + dz, y + .06); return w !== null && y - w < .06 }) })) { why.thin++; continue }
        // the bird faces the nearest stretch of the way; the branch grows out to its right or left, where there is only air
        let near = trail[0], nd = 1e9; for (const t of trail) { const d = (t[0] - x) ** 2 + (t[1] - z) ** 2; if (d > 30 && d < nd) { nd = d; near = t } }
        const face = Math.atan2(-(near[0] - x), -(near[1] - z)), rx = Math.cos(face), rz = -Math.sin(face), fx = -Math.sin(face), fz = -Math.cos(face)
        const air = (X: number, Z: number, under: number) => { const w = wood(X, Z, y + .55); return w === null || w < under }
        let side = 0; for (const s of [j & 1 ? 1 : -1, j & 1 ? -1 : 1]) if ([.16, .26, .34, .42].every(d => air(x + rx * s * d, z + rz * s * d, y - .12)) && [-.3, -.18].every(d => air(x + rx * s * OUT + fx * d, z + rz * s * OUT + fz * d, y - .16)) &&
          // seen from below on the way: nothing of this tree under it or in front of it
          [-.1, 0, .1].every(a => [0, .12, .24, .36, .5].every(d => air(x + rx * s * (OUT + a) + fx * d, z + rz * s * (OUT + a) + fz * d, y - .2 - d * .8)))) { side = s; break }
        if (!side) { why.roof++; continue }
        const X0 = x + rx * side * OUT, Z0 = z + rz * side * OUT, Y0 = y + .05
        const open = view(X0, Y0 + .18, Z0); if (open < 0) { why.unseen++; continue }
        perches.push({ x: X0, y: Y0, z: Z0, face, out: Math.atan2(rz * side, rx * side), high: h, kind, open, dead: b8, twig: new Twig(X0, Y0 + .028, Z0) }); got++ }
    }
  }
  /** which of them get a branch: dead wood and free view first, not crowded */
  function choose(max = TWIGS, apart = 30) { const all = perches.slice().sort((a, b) => +b.dead * 2 + b.open + Math.min(b.high, 6) * .08 - +a.dead * 2 - a.open - Math.min(a.high, 6) * .08); perches.length = 0; for (const p of all) if (perches.length < max && perches.every(q => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 > apart)) perches.push(p) }
  // ---- the places that were looked at from the way and can be seen (scripts/fb/places.mjs writes places.ts). On another land they are searched for, as before
  if (Q.get('perches') !== 'survey' && PLACES.plants !== W.planted) console.info(`forestbird: places.ts was made for ${PLACES.plants} plants, now ${W.planted}: they are searched for in the walk, 6 to 30 ms a picture. New: scripts/fb/places.mjs`)
  if (Q.get('perches') !== 'survey' && PLACES.plants === W.planted) { queue.length = 0; for (const [x, y, z, face, out, high, dead] of PLACES.list) perches.push({ x, y, z, face, out, high, kind: 'seen', open: 1, dead: !!dead, twig: new Twig(x, y + .028, z) }) }
  // ---- the birds
  const birds: Bird[] = Array.from({ length: COUNT }, (_, i) => ({ a: null, seed: rnd(), tone: [.88, 1.06, 1.22][i], x: 0, y: HIDE, z: 0, ribbon: i === 0, doing: 'sit' as const, t: rnd() * 3, since: 0, next: 60, hunger: rnd() * .6, nerve: .9 + rnd() * .2, watched: 0, bored: 0, came: false, blink: 1 + rnd() * 5, call: 9, perch: null, goal: null, prey: null, home: new THREE.Vector3, wish: { action: 'sit' }, legs: [], leg: 0, why: 'resting', hurry: false }))
  // ---- what they know of others
  const frights: Fright[] = []
  function frighten(who: string, x: number, z: number, reach: number, seconds = .5) { const f = frights.find(q => q.who === who); if (f) { f.x = x; f.z = z; f.reach = reach; f.left = seconds } else frights.push({ who, x, z, reach, left: seconds }) }
  const big: { who: string; x: number; z: number; left: number }[] = []
  let hunter: any = null, hx = 0, hz = 0, hunterSpeed = 0, still = 0; void ctx.ready('animals').then(s => { hunter = s?.api })
  let minds: any = null; void ctx.ready('living').then(s => { minds = s?.api ?? null })
  ctx.events.on('step', e => { if (e.weight <= 300) return; frighten(e.who, e.position.x, e.position.z, 7 * Math.log10(e.weight) - 8, 1.5); const b = big.find(q => q.who === e.who); if (b) { b.x = e.position.x; b.z = e.position.z; b.left = 20 } else big.push({ who: e.who, x: e.position.x, z: e.position.z, left: 20 }) })
  ;(ctx.events.on as unknown as (n: string, f: (e: any) => void) => void)('roar', e => { if (e.state === 'open') frighten('roar', e.at?.x ?? ctx.visitor.position.x, e.at?.z ?? ctx.visitor.position.z, 60, 1) })
  function sense(dt: number) {
    for (let i = frights.length - 1; i >= 0; i--) if ((frights[i].left -= dt) <= 0) frights.splice(i, 1)
    for (let i = big.length - 1; i >= 0; i--) if ((big[i].left -= dt) <= 0) big.splice(i, 1)
    const v = ctx.visitor; still = v.speed < .15 ? still + dt : 0
    // walking: 13 m and more the faster (RELATIVE: kookaburra 14 m, kite 23 m, Weston 2012); one who has stood a while is let near (GUESS)
    frighten('visitor', v.position.x, v.position.z, still > 6 ? 6 : still > 0 ? 9 : 12 + 5 * Math.max(0, v.speed - 1.3))
    const t = minds?.get('trex'), h = t ? t.hidden || t.dead ? null : t : hunter?.get('trex1'); if (h) { hunterSpeed += (Math.hypot(h.x - hx, h.z - hz) / Math.max(dt, .001) - hunterSpeed) * Math.min(1, dt * 2); hx = h.x; hz = h.z; frighten(t ? 'trex' : 'trex1', h.x, h.z, hunterSpeed > .25 && hunterSpeed < 12 ? 20 : 9) }
  }
  /** how much too near the worst of them is: 1 = at the distance at which it goes. From high up one feels safer (GUESS) */
  const fear = (x: number, y: number, z: number, nerve: number) => { let m = 0, by: Fright | null = null; const up = Math.max(0, y - W.height(x, z)); for (const f of frights) { const k = f.reach * nerve / Math.max(.5, Math.hypot(f.x - x, f.z - z, up * .8)); if (k > m) { m = k; by = f } } return { m, by } }
  // ---- flight: a curve from here to there that goes round the trunks; Astra's body flies it through two points
  /* Looking for a place and a way there is one long piece of work, and one that found nothing began anew in every picture. Now it is done in small pieces (N1, 25 Dec): `seek` and `drop` stop at every `yield` and go on in the next picture (at most .2 s for one that flees), and after a search in vain it waits before the next */
  type Search<T> = Generator<void, T, void>
  const whole = <T>(g: Search<T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value } }
  const plans = new Map<Bird, { g: Search<boolean>; flee: boolean; none?: () => void }>(), again = new Map<Bird, number>()
  const plan = (b: Bird, g: Search<boolean>, flee: boolean, none?: () => void) => { plans.set(b, { g, flee, none }) }
  function think(b: Bird) { const p = plans.get(b); if (!p) return; const end = performance.now() + (p.flee ? 2.5 : .8); do { const r = p.g.next(); if (r.done) { plans.delete(b); if (!r.value) { again.set(b, age + (p.flee ? .7 : 2)); p.none?.() } return } } while (performance.now() < end) }
  /** ways round trunks: how far to the side at a third and at two thirds of the way. Easy ones first; a bird in fear that finds none of them also takes the winding ones, and squeezes through gaps of 34 cm with its wings half folded (it is 60 cm wide; GUESS) */
  const EASY = [0, 1.8, -1.8, 3.6, -3.6, 6, -6, 9, -9].map(o => [o * .9, o]), WIND = [0, 1.5, -1.5, 3, -3, 5, -5].flatMap(a => [0, 1.5, -1.5, 3, -3, 5, -5].map(b => [a, b])).sort((p, q) => Math.abs(p[0]) + Math.abs(p[1]) + Math.abs(p[0] - p[1]) - Math.abs(q[0]) - Math.abs(q[1]) - Math.abs(q[0] - q[1]))
  function* route(b: Bird, to: THREE.Vector3, tight = false): Search<THREE.Vector3[] | null> {
    const from = new THREE.Vector3(b.x, b.y, b.z), dx = to.x - from.x, dz = to.z - from.z, d = Math.hypot(dx, dz); if (d < 1.2) return null
    const sx = -dz / d, sz = dx / d
    const gap = tight ? .17 : .28; for (const [first, off] of tight ? WIND : EASY) for (const lift of tight ? [1.2] : [0, 1.2]) { yield
      const at = (u: number, side: number, dy: number) => { const x = from.x + dx * u + sx * side, z = from.z + dz * u + sz * side; return new THREE.Vector3(x, Math.max(floor(x, z) + .7, from.y + (to.y - from.y) * u + dy), z) }
      const dip = Math.min(.9, d * .09), pts = [from, at(.35, first, lift - dip), at(.7, off, lift - dip * .7), to.clone()]
      const L = new THREE.CatmullRomCurve3(pts, false, 'centripetal').getSpacedPoints(Math.ceil(d * 4) + 12)
      if (!L.some(p => Math.hypot(p.x - from.x, p.z - from.z) > .8 && Math.hypot(p.x - to.x, p.z - to.z) > .8 && (W.solid(p.x, p.z, gap).length || p.y < floor(p.x, p.z) + .25))) return pts.slice(1, 3) }
    return null
  }
  /** into the air: through the clear points, then down onto `end` (a twig, or a spot on the ground) */
  function* depart(b: Bird, end: any, face: number | null, hurried: boolean, tight = false): Search<boolean> {
    const to = new THREE.Vector3(end.x, end.y, end.z), d = Math.hypot(to.x - b.x, to.z - b.z)
    // come in from behind the place, so that it arrives already looking the way it will sit
    const gate = face === null ? to : new THREE.Vector3(to.x + Math.sin(face) * 1.1, to.y + .25, to.z + Math.cos(face) * 1.1)
    const via = yield* route(b, gate, tight); if (!via) return false
    b.legs = d < 5 ? [] : via.map(p => ({ x: p.x, y: p.y, z: p.z })); if (face !== null) b.legs.push({ x: gate.x, y: gate.y, z: gate.z }); b.legs.push(end); b.leg = 0; b.hurry = hurried
    b.wish = order(b, hurried ? 'startle' : 'fly to'); b.doing = 'fly'; b.since = 0; b.call = 0
    const at = new THREE.Vector3(b.x, b.y, b.z); ctx.events.emit('birdcall', { position: at }); if (hurried) ctx.events.emit('flush', { position: at, to })
    return true
  }
  const order = (b: Bird, how: string) => { const last = b.leg === b.legs.length - 1; return { do: last && how !== 'startle' ? 'land' : how, to: b.legs[b.leg], land: last } }
  const free = (p: Perch, me: Bird) => birds.every(o => o === me || (o.goal !== p && o.perch !== p && (!o.perch || Math.hypot(o.perch.x - p.x, o.perch.z - p.z) > 4)))
  /** whom it keeps company with: a visitor or a large animal it has noticed */
  function company(b: Bird): { x: number; z: number; far: number } | null {
    const v = ctx.visitor, d = Math.hypot(v.position.x - b.x, v.position.z - b.z)
    if (b.bored > 0) return null      // seen enough of it for now (GUESS)
    if (d < (still > 6 ? 120 : 70)) { const ahead = v.speed > .15 ? v.speed * 5 : 0; return { x: v.position.x - Math.sin(v.turn) * ahead, z: v.position.z - Math.cos(v.turn) * ahead, far: still > 6 ? 9 : 12.5 } }
    const g = big.find(q => Math.hypot(q.x - b.x, q.z - b.z) < 50) ; return g ? { x: g.x, z: g.z, far: 20 } : null
  }
  /** off to another place: away from a danger, or towards company, or just elsewhere */
  function* seek(b: Bird, flee: boolean, why: string): Search<boolean> {
    const c = company(b), by = fear(b.x, b.y, b.z, b.nerve).by, /** afraid it also takes a seat that is only much better than this one, and goes on from there (GUESS) */ enough = Math.max(.85, .6 * fear(b.x, b.y, b.z, b.nerve).m)
    const list: { p: Perch; q: number; safe: boolean }[] = []; for (const p of perches.slice()) { const d = Math.hypot(p.x - b.x, p.z - b.z); if (d < 2.5 || d > (flee ? 40 : 34) || !free(p, b)) continue
      const f = fear(p.x, p.y, p.z, b.nerve).m; if (f > (flee ? enough : .92)) continue
      let q = rnd() * .5 + Math.min(p.high, 4) * .2 + p.open * 2.2 - d / 60 + (p.dead ? .5 : 0)
      if (c) q += 3 - Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - c.far) / 3.5 + (d < 40 && clearSight(c.x, W.height(c.x, c.z) + 1.6, c.z, p.x, p.y + .2, p.z) ? 1.2 : 0); else q -= Math.hypot(p.x - b.home.x, p.z - b.home.z) / 40
      if (flee && by) q += (Math.hypot(p.x - by.x, p.z - by.z) - Math.hypot(b.x - by.x, b.z - by.z)) / 8
      list.push({ p, q, safe: f <= .85 }); yield }
    list.sort((a, b) => b.q - a.q)
    const from = new THREE.Vector3(b.x, b.y, b.z)
    for (const { p, tight } of flee ? [...list.filter(q => q.safe).slice(0, 8).map(q => ({ ...q, tight: false })), ...list.filter(q => q.safe).map(q => ({ ...q, tight: true })), ...list.filter(q => !q.safe).map(q => ({ ...q, tight: true }))] : list.slice(0, 8).map(q => ({ ...q, tight: false }))) if (free(p, b) && (yield* depart(b, p.twig, p.face, flee, tight))) { b.goal = p; b.perch = null; b.prey = null; b.why = why
      // the alarm bell of the forest: only when it goes in a hurry
      if (flee) ctx.events.emit('birdalarm', { who: 'avisaurus', position: from, loud: .6, from: by ? { who: by.who, x: by.x, z: by.z } : null }); return true }
    return false
  }
  const leave = (b: Bird, flee: boolean, why: string) => { plans.delete(b); return whole(seek(b, flee, why)) }
  const drop = (b: Bird) => { plans.delete(b); return whole(prey(b)) }
  function* prey(b: Bird): Search<boolean> {
    for (let k = 0; k < 8; k++) { const a = rnd() * 6.28, r = 2.5 + rnd() * 5, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, w = W.water(x, z); if (w != null && w > W.height(x, z) - .02) continue; if (W.solid(x, z, .5).length || fear(x, W.height(x, z), z, b.nerve).m > .7) continue
      const at = new THREE.Vector3(x, W.height(x, z), z); if (yield* depart(b, { x, y: at.y, z }, null, false)) { b.prey = at; b.goal = null; b.perch = null; b.why = 'saw something small move'; b.hunger = 0; return true } }
    return false
  }
  function wish(i: number, what: 'leave' | 'drop' | 'preen') { const b = birds[i]; if (!b || b.doing !== 'sit') return false; if (what === 'preen') { b.wish = { action: 'preen' }; b.t = 2.5; return true } return what === 'drop' ? drop(b) : leave(b, false, 'wished') }
  // ---- what one does
  function sit(b: Bird, dt: number) {
    const doing = b.doing, ground = doing === 'ground', f = fear(b.x, b.y, b.z, b.nerve), v = ctx.visitor.position
    b.since += dt; b.t -= dt; b.hunger += dt / 70
    // interest in one who does nothing wears off after a minute or two, and comes back
    if (b.bored > 0) b.bored -= dt; else if (still > 6 && Math.hypot(b.x - v.x, b.z - v.z) < 18) { if ((b.watched += dt) > 70 + 80 * b.seed) { b.watched = 0; b.bored = 50 + 60 * b.seed } }
    // much too near: at once. Near: watch a moment first
    if (f.m > 1 && (f.m > 1.25 || b.since > .6 && rnd() < dt * 3)) { const p = plans.get(b); if (!p?.flee && (p || age > (again.get(b) ?? 0))) plan(b, seek(b, true, 'fled from ' + f.by!.who), true) }
    if (ground && b.since > b.next) { b.next += 2; if (!plans.has(b)) plan(b, seek(b, false, 'back up with it'), false) }
    if (!ground) {
      if (still === 0) b.came = false
      else if (still > 20 && !b.came && b.bored <= 0) { const d = Math.hypot(b.x - v.x, b.z - v.z); if (d > 14 && d < 90) { b.came = true; b.next = Math.min(b.next, b.since + 4 + rnd() * 50) } }
      // a hunter that waits: one to six minutes, then it drops on something or changes its place, once
      if (b.since > b.next && !plans.has(b)) { b.next = b.since + 30; const other = () => plan(b, seek(b, false, 'another lookout'), false); if (b.hunger > .6 && rnd() < .5) plan(b, prey(b), false, other); else other() } }
    if (plans.has(b)) { think(b); if (b.doing !== doing) return }
    if (b.t <= 0) { const r = rnd(), near = Math.hypot(v.x - b.x, v.z - b.z) < 32, at = f.m > .6 && f.by ? f.by : near && r < .75 ? v : null
      if (at) { b.wish = { action: 'look', look: { x: at.x, z: at.z } }; b.t = 1 + rnd() * 3 }
      else if (r > .92 && f.m < .6) { b.wish = { action: 'preen' }; b.t = 1.5 + rnd() * 2 }
      else { b.wish = { action: 'sit' }; b.t = 2 + rnd() * 5 } }
    // on the twig it shuffles round to sit across it; on the ground it hops about after what it found
    if (!ground && b.perch) { const turn = Math.atan2(Math.sin(b.perch.face - b.a.yaw), Math.cos(b.perch.face - b.a.yaw)); b.a.yaw += Math.max(-dt * 5, Math.min(dt * 5, turn)) }
    if (ground && b.a.state === 'sit' && rnd() < dt * .7) { const a = rnd() * 6.28, x = b.a.x + Math.cos(a) * .18, z = b.a.z + Math.sin(a) * .18; b.wish = { do: 'hop', to: { x, y: W.height(x, z), z } }; b.t = .6 }
  }
  function fly(b: Bird, dt: number) {
    b.since += dt
    if (b.a.state === 'sit' && b.since > .2 && b.leg === b.legs.length - 1) { b.since = 0; b.t = .8; b.wish = { action: 'sit' }
      if (b.prey) { b.doing = 'ground'; b.next = 4 + rnd() * 5 } else { b.doing = 'sit'; b.perch = b.goal; b.goal = null; b.next = 60 + rnd() * 300 } }
  }
  let age = 0, placed = false
  function seat(b: Bird, p: Perch) {
    const i = birds.indexOf(b); p.twig.dy = -p.twig.sag; p.twig.v = 0
    plans.delete(b); b.a = new Actor({ at: p.twig, seed: i + 8, forest: true, ribbon: b.ribbon, yaw: p.face }); b.perch = p; b.goal = null; b.prey = null; b.doing = 'sit'; b.wish = { action: 'sit' }; b.home.set(p.x, p.y, p.z); b.x = p.x; b.y = p.y; b.z = p.z; b.since = 0; b.next = 20 + rnd() * 300; b.came = false; b.bored = b.watched = 0 }
  function start() {
    if (!placed && perches.some(p => p.kind !== 'seen')) choose(); placed = true
    for (const p of perches) p.twig.dy = 0
    birds.forEach((b, i) => { // one home each, spread along the ground where there are places
      const list = perches.slice().sort((p, q) => p.x + p.z * 1.3 - q.x - q.z * 1.3), third = list.slice(Math.floor(i / COUNT * list.length), Math.floor((i + 1) / COUNT * list.length)).sort((p, q) => q.open + q.high * .15 + +q.dead - p.open - p.high * .15 - +p.dead)
      seat(b, third[Math.floor(rnd() * Math.min(4, third.length))]) })
  }
  function update(dt: number) {
    if (dt <= 0) return
    age += dt; if (queue.length && !placed) survey(age < 3 ? 6 : 1.5)
    if (!placed) { if (perches.length > 8 && (!queue.length || age > 25) && !(queue.length && Q.get('perches') === 'survey')) start(); return }
    sense(dt)
    for (const b of birds) {
      if (b.doing === 'fly') fly(b, dt); else sit(b, dt)
      b.a.advance(dt, b.wish)
      for (const e of b.a.drain()) { ctx.events.emit('wing', { who: 'avisaurus', kind: e.type, position: new THREE.Vector3(e.x, e.y, e.z), alarm: e.alarm })
        if (e.type === 'pass' && b.leg < b.legs.length - 1) { b.leg++; b.wish = order(b, 'fly to') } }
      b.x = b.a.x; b.y = b.a.y; b.z = b.a.z
      b.call += dt; if ((b.blink -= dt) < -.12) b.blink = 1.5 + rnd() * 6
    }
  }
  // ---- drawing
  const make = (far: boolean) => {
    const m = birdMesh(far), g = new THREE.InstancedBufferGeometry, att = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k))
    const four = (a: Float32Array, w: (i: number) => number) => { const o = new Float32Array(a.length / 3 * 4); for (let i = 0; i < a.length / 3; i++) { o.set(a.subarray(i * 3, i * 3 + 3), i * 4); o[i * 4 + 3] = w(i) } return o }
    att('position', four(m.p, i => m.part[i]), 4); att('aFold', four(m.f, i => m.uv[i * 2]), 4); att('normal', four(m.n, i => m.uv[i * 2 + 1]), 4); att('aFoldN', m.nf, 3); att('aCol', m.col, 4); g.setIndex(new THREE.BufferAttribute(m.index, 1))
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(COUNT * F), F); data.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE', 'iF', 'iG'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(data, 4, i * 4))); g.instanceCount = 0
    /** the same numbers a picture earlier */ const before = new THREE.InstancedInterleavedBuffer(new Float32Array(COUNT * F), F); before.setUsage(THREE.DynamicDrawUsage); ([['jA', 0], ['jC', 2], ['jD', 3], ['jE', 4]] as const).forEach(([n, i]) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(before, 4, i * 4)))
    return { g, data, before, tris: m.tris, bytes: m.part.length * 76 + m.index.byteLength + COUNT * F * 4 }
  }
  const near = make(false), farOne = make(true), skin = surface({ name: 'forestbird', vertex: VERTEX, fragment: FRAGMENT, side: THREE.DoubleSide }); skin.main.fragmentShader = skin.main.fragmentShader.replace(/\}\s*$/, '\n  if (uCount == 0. && uMir < .5) o.a = goes(vGo);\n}')
  for (const s of [near, farOne]) for (const m of ctx.frame.add('forestbird', s.g, skin, ['main', 'mirror', 'cast'], s === near ? 0 : 1)) m.frustumCulled = false
  // the branches: three shapes, one of them at each place. Their bark is the plants' own picture, taken over when it is there
  const barkU = { uBarkTwig: { value: null as THREE.Texture | null }, uLayerTwig: { value: -1 } }, wood = surface({ name: 'forestbird_twig', vertex: TWIG_V, fragment: TWIG_F, side: THREE.DoubleSide, uniforms: barkU })
  const twigs: { g: THREE.InstancedBufferGeometry; data: THREE.InstancedInterleavedBuffer; bytes: number }[] = []
  void ctx.load.bin('plants/drift_wood', 'soon').then(async (f: any) => {
    for (const variant of [1, 3]) { const m = cutTwig(f.json, f.part, variant), g = new THREE.InstancedBufferGeometry
      g.setAttribute('position', new THREE.BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.n, 3)); g.setAttribute('aUv', new THREE.BufferAttribute(m.uv, 2)); g.setIndex(new THREE.BufferAttribute(m.index, 1))
      const data = new THREE.InstancedInterleavedBuffer(new Float32Array(TWIGS * 8), 8); data.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iT', new THREE.InterleavedBufferAttribute(data, 4, 0)); g.setAttribute('iS', new THREE.InterleavedBufferAttribute(data, 4, 4)); g.instanceCount = 0
      twigs.push({ g, data, bytes: m.p.length * 4 * 2 + m.uv.length * 4 + m.index.byteLength + TWIGS * 32 }); for (const mesh of ctx.frame.add('forestbird', g, wood, ['main', 'cast'], 0)) mesh.frustumCulled = false }
    const plants: any = (await ctx.ready('plants'))?.api, list: any = await ctx.load.json('plants/list.json').catch(() => null)
    const tex = () => plants?.uniforms?.uBarkC?.value as THREE.Texture | undefined
    bark = () => { const t = tex(); if (t) { barkU.uBarkTwig.value = t; barkU.uLayerTwig.value = list?.barks.indexOf('oaklike') ?? -1 } }
  }).catch(e => console.warn('forestbird: no wood for the branches', e))
  let bark = () => {}
  const eye = new THREE.Vector3, was = new Map<Bird, Float32Array>()
  function prepare(p: Pass) {
    near.g.instanceCount = 0; farOne.g.instanceCount = 0; for (const t of twigs) t.g.instanceCount = 0
    // behind the loading screen every program is drawn once (N1): one instance without size
    if ((ctx.frame as { warm?: boolean }).warm) { near.g.instanceCount = farOne.g.instanceCount = 1; for (const t of twigs) t.g.instanceCount = 1; return }
    if (p.kind === 'shadowAll' || !placed || !twigs.length) return
    bark()
    perches.forEach((q, k) => { const d = eye.set(q.x, q.y, q.z).distanceTo(p.eye); if (d > 60 || p.kind === 'shadow' && d > 20) return; const t = twigs[k % twigs.length]; (t.data.array as Float32Array).set([q.x, q.y, q.z, q.out, q.twig.dy + q.twig.sag, 0, 0, 0], t.g.instanceCount++ * 8) })
    for (const t of twigs) t.data.needsUpdate = true
    for (const b of birds) { if (b.y <= HIDE) continue; const d = eye.set(b.x, b.y, b.z).distanceTo(p.eye); if (d > FAR || p.kind === 'shadow' && d > 30) continue
      const s = d < NEAR && p.kind === 'main' ? near : farOne, a = s.data.array as Float32Array, o = s.g.instanceCount++ * F
      a.set(b.a.row, o); a[o + 7] = b.tone; if (b.call < .6) a[o + 24] = Math.sin(Math.PI * b.call / .6)
      // breath (a waiting bird: a little under once a second) and the blink in one number
      a[o + 27] = .5 * (.5 + .5 * Math.sin(age * 5.2 + b.seed * 9)) * .98 + (b.blink < 0 ? 1 : 0)
      if (p.kind === 'main') { let w = was.get(b); if (!w) was.set(b, w = a.slice(o, o + F)); (s.before.array as Float32Array).set(w, o); w.set(a.subarray(o, o + F)) } }
    near.data.needsUpdate = farOne.data.needsUpdate = true; if (p.kind === 'main') near.before.needsUpdate = farOne.before.needsUpdate = true
  }
  console.info(`forestbird: ${COUNT}, ${near.tris} / ${farOne.tris} triangles, ${((near.bytes + farOne.bytes) / 1e6).toFixed(2)} MB on the card, ${queue.length} plants to look at for places`)
  let held = false
  const api = { why, birds, perches, queue, big, frighten, frights, wish, survey, start, seat, choose, plants: P.n, sense, step: update, clearSight, hold(v: boolean) { held = v }, leave, drop, get placed() { return placed }, bytes: near.bytes + farOne.bytes }
  ;(window as any).forestbird = api
  return { api, update: (dt: number) => { if (!held) update(dt) }, prepare }
}
