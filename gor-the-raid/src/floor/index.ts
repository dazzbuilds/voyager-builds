import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { WATER_GLSL } from '../water/bodies'
import { CACHE_GLSL } from '../ground/cacheglsl'
import { bark, bracket, caps, cone, crumbs, dice, fern, frond, leaves, liana, patch, pile, ridge, seedling, shelf, snapped, tuft, twig } from './shapes'
/* F-wild. The floor near the eye as real pieces (twigs, branches, bark, cones, crumbs; how many by the floor map of scripts/wild/wild.py) and the fixed small things of decay (fungi, moss, slime, root plates, vines, leaf piles).
   Each shape = one draw call. What is drawn is gathered anew only when the visitor came to another metre or turned far. Beyond the near ring the painted twigs of the ground go on; the real ones thin out one by one, there is no rim. ?floor=off */
const FRAG = /* glsl */`in vec4 vC; flat in float vT; uniform sampler2D uNoise;
  Surface look(vec3 P, vec3 N){ float n = texture(uNoise, P.xz * 2.7 + P.y * 1.9).r, f = texture(uNoise, P.xz * 13. - P.y * 9.).g; vec3 c = vC.rgb * (.55 + .9 * n) * (.7 + .6 * f) * (.75 + .5 * vT); c = mix(c, vec3(.035, .06, .012), smoothstep(.62, .78, texture(uNoise, P.xz * .9 + P.y * .7).b) * step(.55, vC.a) * .3); N = normalize(N + (vec3(texture(uNoise, P.xy * 9.).r, texture(uNoise, P.zy * 9.).g, texture(uNoise, P.xz * 9.).b) - .5) * 1.3); c *= .82 + .36 * texture(uNoise, vec2(P.x + P.z, P.y * 2.) * 3.).g; Surface s = plain(c, N, vC.a); s.ao = mix(.55, 1., smoothstep(-.3, .8, N.y)); return s; }`
/* caps: smooth and moist, nothing that roughens the outline of light on them */
const CAP = /* glsl */`in vec4 vC; flat in float vT; uniform sampler2D uNoise;
  Surface look(vec3 P, vec3 N){ float n = texture(uNoise, P.xz * 7. + P.y * 5.).r, f = texture(uNoise, P.xz * 31. - P.y * 17.).g; vec3 c = vC.rgb * (.72 + .56 * n) * (.88 + .24 * f) * (.8 + .4 * vT); Surface s = plain(c, N, vC.a); s.ao = mix(.6, 1., smoothstep(-.6, .7, N.y)); return s; }`
/** in0, in1: a ring farther off does not start before these metres */
const LITTER_V = (from: number, to: number, in0 = 0, in1 = 0) => `${WATER_GLSL}${CACHE_GLSL}in vec3 position, normal; in vec4 color, aA, aB; out vec4 vC; flat out float vT;
  void place(out vec3 P, out vec3 N){ P = N = vec3(0.); vC = color; vT = aB.z; float far = length(aA.xy - uEye.xz), keep = 1. - smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, far); if (aB.w >= keep${in1 ? ` || fract(aB.w * 7.31 + aB.z * 3.7) > smoothstep(${in0.toFixed(1)}, ${in1.toFixed(1)}, far)` : ''}) { gone = true; return; }
    float C = cos(aA.z), S = sin(aA.z); vec3 q = position * vec3(aA.w * aB.y, aA.w, aA.w), n = normal / vec3(aB.y, 1., 1.); vec2 at = aA.xy + vec2(C * q.x - S * q.z, S * q.x + C * q.z); float g = landHeight(at) + reliefAt(at, 0); P = vec3(at.x, g + q.y + aB.x, at.y); N = normalize(vec3(C * n.x - S * n.z, n.y, S * n.x + C * n.z));
    P += (uEye - P) / max(distance(uEye, P), .1) * .02 * clamp(far - 2., 0., 7.); P.y -= max(0., .4 - distance(uEye, P)); }`
/** fixed things. aB = (size, lean or the radius of the wood to wrap round: minus = a lying log, seed, 0); drawn from near to reach metres */
const FIXED_V = (near: number, reach: number, wrap = false, uv = false) => `in vec3 position, normal; in vec4 color, aA, aB; ${uv ? 'in vec2 uv; out vec2 vUv;' : ''} out vec4 vC; flat out float vT;
  void place(out vec3 P, out vec3 N){ vC = color; vT = aB.z; ${uv ? 'vUv = uv;' : ''} float far = length(aA.xz - uEye.xz), k = aB.x * (1. - smoothstep(${(reach * .85).toFixed(1)}, ${reach.toFixed(1)}, far)); if (k <= 0. || far < ${near.toFixed(1)} || far >= ${reach.toFixed(1)}) { gone = true; P = N = vec3(0.); return; }
    float C = cos(aA.w), S = sin(aA.w); vec3 q = position * k, n = normal;
${wrap ? `    float R = max(abs(aB.y), .03); if (aB.y > 0.) { float a = q.x / R, ca = cos(a), sa = sin(a), o = R + q.z; q = vec3(sa * o, q.y, ca * o - R); n = vec3(ca * n.x + sa * n.z, n.y, ca * n.z - sa * n.x); }
    else { float a = q.y / R, ca = cos(a), sa = sin(a), o = R + q.z; q = vec3(q.x, sa * o, ca * o - R); n = vec3(n.x, ca * n.y + sa * n.z, ca * n.z - sa * n.y); }` : `    float ct = cos(aB.y), st = sin(aB.y); q = vec3(q.x, ct * q.y - st * q.z, st * q.y + ct * q.z); n = vec3(n.x, ct * n.y - st * n.z, st * n.y + ct * n.z);`}
    P = aA.xyz + vec3(C * q.x + S * q.z, q.y, -S * q.x + C * q.z); N = normalize(vec3(C * n.x + S * n.z, n.y, -S * n.x + C * n.z));
    vec3 away = P - uEye; float near_ = length(away); if (near_ < .8) P = uEye + away / max(near_, 1e-3) * (.4 + near_ * near_ / 1.6); }` /* the same room round the eye as the bark under it (plants/shade.ts clearWood) */
/** scans (Poly Haven CC0, reduced by scripts/wild/scans.py): their colour and normal pictures side by side in one sheet each; colour.rgb fits them to our wood */
const SCAN = /* glsl */`in vec4 vC; flat in float vT; in vec2 vUv; uniform sampler2D uNoise, uScanC, uScanN;
  Surface look(vec3 P, vec3 N){ vec3 a = dFdx(P), b = dFdy(P); vec2 s = dFdx(vUv), t = dFdy(vUv); vec3 m = texture(uScanN, vUv).xyz * 2. - 1.; vec3 col = texture(uScanC, vUv).rgb;
    vec3 p1 = cross(b, N), p2 = cross(N, a), T = p1 * s.x + p2 * t.x, B = p1 * s.y + p2 * t.y; float l = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); N = normalize(mat3(T * l, -B * l, N) * m);
    float n = texture(uNoise, P.xz * .8 + P.y * .6).r; vec3 c = col * vC.rgb * 2. * (.75 + .5 * n); c = mix(c, vec3(.03, .055, .012), smoothstep(.6, .8, texture(uNoise, P.xz * .9 + P.y * .7).b) * step(.3, N.y) * .5);
    Surface q = plain(c, N, .9); q.ao = mix(.6, 1., smoothstep(-.3, .8, N.y)) * vC.a; return q; }`
/** shape, how many per m2 (x twigs of the map / 80, or by wood near), thinning from, to (m), size from, to */
const KINDS = [
  ...Array.from({ length: 7 }, (_, i) => ({ make: () => twig(3 + i, [.14, .2, .27, .36, .45, .1, .55][i], [.0025, .0032, .004, .0048, .006, .002, .007][i], i < 5 ? 2 : 3), per: 1 / 7, wood: 0, from: 2.4, to: 5.3, size: [.6, 1.35] })),
  ...Array.from({ length: 3 }, (_, i) => ({ make: () => twig(40 + i, [.6, 1.1, 1.7][i], [.012, .016, .022][i], 4, 3), per: .0085, wood: 0, from: 7, to: 12, size: [.7, 1.4] })),
  { make: () => bark(51), per: .02, wood: 5, from: 6, to: 10, size: [.6, 1.6] }, { make: () => bark(57), per: .02, wood: 3, from: 6, to: 10, size: [.6, 1.6] },
  { make: () => cone(61), per: .025, wood: 0, from: 5, to: 9, size: [.7, 1.4] }, { make: () => crumbs(71), per: .05, wood: 9, from: 3.0, to: 5.0, size: [.7, 1.3] }, { make: () => crumbs(72), per: .03, wood: 5, from: 3.0, to: 5.0, size: [.7, 1.3] },
  /* F-dense. ch: which part of the floor map counts them (0 twigs, 3 leaf carpet, 2 low growth in clumps); their numbers are per m2 at full map */
  ...[0, 1, 2].map(i => ({ make: () => leaves(300 + i, 14, .24, .075, 6), per: 2.0, wood: .5, from: 2.5, to: 4.8, size: [.75, 1.3], ch: 3 })),
  ...[0, 1].map(i => ({ make: () => leaves(310 + i, 9, .42, .15, 3), per: .55, wood: .15, from: 7, to: 12, size: [.75, 1.35], ch: 3, in: [3, 6] })),
  ...[0, 1, 2].map(i => ({ make: () => seedling(320 + i), per: .4, wood: 0, from: 7, to: 13, size: [.6, 1.5], ch: 2 })),
  ...[0, 1, 2].map(i => ({ make: () => fern(330 + i), per: .14, wood: .35, from: 8, to: 14, size: [.6, 1.6], ch: 2 })),
  ...[0, 1].map(i => ({ make: () => frond(340 + i), per: .07, wood: .3, from: 6, to: 11, size: [.7, 1.4], ch: 3 })),
  { make: () => tuft(350), per: .1, wood: 3, from: 5, to: 10, size: [.6, 1.7], ch: 2 },
] as { make: () => THREE.InstancedBufferGeometry; per: number; wood: number; from: number; to: number; size: number[]; ch?: number; in?: number[] }[]
/** shape numbers as in scripts/wild/wild.py: 0-3 brackets, 4-7 caps, 8-9 crust, 10-12 moss, 13 slime, 14-16 root plates (scans), 18-21 vines, 22-24 leaf piles, 25-26 snapped stems, 27 bark (scan).
   One entry per stage: a shape near the eye and a lighter one farther off */
type Fixed = { id: number; make: () => THREE.InstancedBufferGeometry; near: number; reach: number; cast: boolean; wrap?: boolean; fragment: string }
const F = (id: number, make: Fixed['make'], reach: number, near = 0, cast = false, wrap = false, fragment = FRAG): Fixed => ({ id, make, near, reach, cast, wrap, fragment })
const FIXED: Fixed[] = [
  ...[0, 1, 2, 3].flatMap(i => [F(i, () => bracket(100 + i), 4.5, 0, false, true), F(i, () => bracket(100 + i, false), 18, 4.5, false, true)]), ...[0, 1, 2, 3].map(i => F(4 + i, () => caps(120 + i), 11, 0, false, false, CAP)), F(29, () => ridge(360), 16), F(29, () => ridge(361), 16), F(30, () => shelf(370), 30, 0, false, true),
  ...[0, 1].map(i => F(8 + i, () => patch(140 + i, 'crust'), 18)), ...[0, 1, 2].map(i => F(10 + i, () => patch(150 + i, 'moss'), 17)), F(13, () => patch(160, 'slime'), 14),
  ...[0, 1, 2, 3].map(i => F(18 + i, () => liana(180 + i), 26)), ...[0, 1, 2].map(i => F(22 + i, () => pile(190 + i), 10)), ...[0, 1].map(i => F(25 + i, () => snapped(200 + i), 11)),
  /* F-humus: clumps in the glade (more()) */ F(31, () => fern(331), 32), F(32, () => seedling(321), 30), F(33, () => twig(44, 1.5, .022, 5, 3), 34),
]
/** F-humus, added to the fixed things of the file (shape, x y z, yaw, tilt, size). Caps of 2 to 4 cm in groups where one looks: at the foot of the giant trunk, along the big logs, beside the path in its first 100 m. And the open hill by the root plate grown over: ferns, seedlings and fallen branches in clumps. Places and numbers GUESS */
function more(ctx: Ctx): number[] {
  const R = dice(911), out: number[] = [], W = ctx.world.walk, at = (id: number, x: number, z: number, lift: number, size: number, tilt = 0) => { out.push(id, x, ctx.world.height(x, z) + lift, z, R() * 6.283, tilt, size) }
  const group = (x: number, z: number) => { for (let k = 0, n = 2 + ((R() * 3) | 0); k < n; k++) at(4 + ((R() * 4) | 0), x + (R() - .5) * .28, z + (R() - .5) * .28, .024, 1.0 + .55 * R()) }
  for (let q = 0; q < 14; q++) { const a = 2.78 + (R() - .5) * 2.6, r = .95 + .8 * R(); group(23.25 + Math.sin(a) * r, 27.82 + Math.cos(a) * r) }
  let gone = 0, next = 5
  for (let i = 1; i < W.length && gone < 100; i++) { const dx = W[i].x - W[i - 1].x, dz = W[i].z - W[i - 1].z, l = Math.hypot(dx, dz); gone += l; if (gone < next || l < 1e-3) continue; next = gone + 4 + 5 * R(); const side = (R() < .5 ? -1 : 1) * (.8 + .7 * R()); group(W[i].x - dz / l * side, W[i].z + dx / l * side) }
  const P = ctx.world.places
  for (let i = 0; i < P.n; i++) if (/log_log/.test(P.kinds[P.kind[i]]) && P.size[i] > .3 && P.z[i] > 0 && P.z[i] < 80 && P.x[i] > 15 && P.x[i] < 45) for (let q = 0; q < 6; q++) { const t = (R() - .5) * 5 * P.size[i], side = (R() < .5 ? -1 : 1) * (.34 * P.size[i] + .08), c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]); group(P.x[i] + c * t + s * side, P.z[i] - s * t + c * side) }
  for (let q = 0; q < 130; q++) { const r = 13 * Math.sqrt(R()), a = R() * 6.283, x = -79 + Math.cos(a) * r, z = 32 + Math.sin(a) * r, kind = R(); if (ctx.world.water(x, z) !== null) continue
    if (kind < .72) { const id = kind < .42 ? 31 : 32; for (let k = 0, n = 3 + ((R() * 7) | 0); k < n; k++) at(id, x + (R() - .5) * 1.3, z + (R() - .5) * 1.3, .03, 1.0 + 1.8 * R() * R()) }
    else for (let k = 0, n = 2 + ((R() * 4) | 0); k < n; k++) at(33, x + (R() - .5) * .8, z + (R() - .5) * .8, .03 + .05 * k * R(), .6 + R(), (R() - .5) * .3) }
  return out
}
/** sandy places under the trees (carpet of the floor map there) get their twigs, branches and low growth in clumps like the rest of the forest: the file gave them almost none */
function overSand(ctx: Ctx, grid: Uint8Array, J: { x0: number; z0: number; step: number; nx: number; nz: number }) {
  const R = dice(77), low = Array.from({ length: (J.nx >> 2) + 2 }, () => Array.from({ length: (J.nz >> 2) + 2 }, () => R()))
  for (let j = 0; j < J.nz; j++) for (let i = 0; i < J.nx; i++) { const k = (j * J.nx + i) * 4; if (grid[k + 3] < 60) continue; const x = J.x0 + i * J.step, z = J.z0 + j * J.step; if (ctx.world.ground(x, z).sand <= .25 || (x > -3 && x < 27 && z > -9 && z < 12)) continue
    const c = low[i >> 2][j >> 2]; grid[k] = Math.max(grid[k], 70 + 60 * R()); grid[k + 2] = Math.max(grid[k + 2], c > .45 ? 255 * Math.min(1, (c - .35) * 1.8) : 25) }
}
/** scanned shapes: name in scans.bin, the shape number, from, to (m), throws a shadow */
const SCANS: [string, number, number, number, boolean][] = [...[0, 1, 2].flatMap(i => [[`plate${i}`, 14 + i, 0, 12, true], [`plate${i}far`, 14 + i, 12, 45, false]] as [string, number, number, number, boolean][]), ['bark', 27, 0, 12, false]]
export async function createFloor(ctx: Ctx, uniforms: Record<string, THREE.IUniform>): Promise<{ update(): void } | null> {
  if (ctx.query.get('floor') === 'off' || !ctx.load.has('world/floor.bin')) return null
  const file = await ctx.load.bin('world/floor', 'soon'), J = file.json, grid = file.part<Uint8Array>('grid').slice(), stored = file.part<Float32Array>('items'), items = new Float32Array([...stored.subarray(0, (J.items as number) * 7), ...more(ctx)]), many = items.length / 7
  overSand(ctx, grid, J)
  const attr = (g: THREE.InstancedBufferGeometry, n: number) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', a); g.setAttribute('aB', b); g.instanceCount = 0; return { a, b } }
  const put = (g: THREE.InstancedBufferGeometry, x: { a: THREE.InstancedBufferAttribute; b: THREE.InstancedBufferAttribute }, n: number) => { g.instanceCount = n; for (const t of [x.a, x.b]) { t.clearUpdateRanges(); t.addUpdateRange(0, n * 4); t.needsUpdate = true } }
  /* ---- the litter ---- */
  const litter = KINDS.map((k, i) => { const g = k.make(), far = Math.PI * (k.from + (k.to - k.from) * .5) ** 2, cap = Math.ceil(k.ch ? far * (k.per + k.wood * .2) * .9 + 300 : far * (k.per * (k.per > .1 ? 130 : 160) + k.wood * .5) + 200); const x = attr(g, cap); ctx.frame.add('ground', g, surface({ name: 'litter ' + i, side: THREE.DoubleSide, uniforms, vertex: LITTER_V(k.from, k.to, ...(k.in ?? [])), fragment: FRAG }), ['main'], 650); return { k, g, x, cap, n: 0 } })
  /** pieces of one square metre of one kind: made once, kept */
  const cells = litter.map(() => new Map<number, Float32Array>()), NONE = new Float32Array(0)
  const cell = (q: number, i: number, j: number) => { const key = i + j * J.nx; let c = cells[q].get(key); if (c) return c
    if (i < 0 || j < 0 || i >= J.nx || j >= J.nz) return NONE
    const k = litter[q].k, R = dice((key * 31 + q * 7919 + 17) >>> 0), twigs = k.ch ? grid[key * 4 + k.ch] / 255 : grid[key * 4] / 2, near = grid[key * 4 + 1] / 255; R(); R()
    const want = k.per * twigs + k.wood * near * (twigs > 0 ? 1 : 0), n = Math.floor(want + R()); c = new Float32Array(n * 8)
    for (let e = 0; e < n; e++) c.set([J.x0 + i - .5 + R(), J.z0 + j - .5 + R(), R() * 6.283, k.size[0] + (k.size[1] - k.size[0]) * R(), R() < .5 ? -.003 : .004 + .012 * R() * R(), .75 + .5 * R(), R(), e / Math.max(1, n) * .5 + R() * .5], e * 8)
    cells[q].set(key, c); if (cells[q].size > 3000) cells[q].delete(cells[q].keys().next().value!); return c }
  /* ---- the fixed things, sorted into squares of 8 m ---- */
  const SQ = 8, squares = new Map<string, number[]>(); for (let i = 0; i < many; i++) { const key = Math.floor(items[i * 7 + 1] / SQ) + ',' + Math.floor(items[i * 7 + 3] / SQ); (squares.get(key) ?? squares.set(key, []).get(key)!).push(i) }
  const count_ = (id: number) => { let c = 0; for (let i = 0; i < many; i++) if ((items[i * 7] | 0) === id) c++; return c }
  const stage = (id: number, g: THREE.InstancedBufferGeometry, near: number, reach: number, name: string, cast: boolean, vertex: string, fragment: string, u: Record<string, THREE.IUniform>) => { const cap = count_(id), x = attr(g, Math.max(1, cap)); if (cap) ctx.frame.add('ground', g, surface({ name, side: THREE.DoubleSide, uniforms: u, vertex, fragment }), cast ? ['depth', 'main', 'cast'] : ['main'], 640); return { id, near, reach, g, x, cap } }
  const fixed = FIXED.map((f, s) => stage(f.id, f.make(), f.near, f.reach, 'decay ' + s, f.cast, FIXED_V(f.near, f.reach, f.wrap), f.fragment, { uNoise: uniforms.uNoise }))
  if (ctx.load.has('world/scans.bin')) {
    const [S, C, Nm] = await Promise.all([ctx.load.bin('world/scans', 'soon'), ctx.load.texture('world/scans_c', { srgb: true, when: 'soon' }), ctx.load.texture('world/scans_n', { when: 'soon' })]), su = { uNoise: uniforms.uNoise, uScanC: { value: C }, uScanN: { value: Nm } }
    for (const [name, id, near, reach, cast] of SCANS) { const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.BufferAttribute(S.part<Float32Array>(name + '.p'), 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.part<Int8Array>(name + '.n'), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(S.part<Uint16Array>(name + '.u'), 2, true)); g.setAttribute('color', new THREE.BufferAttribute(S.part<Uint8Array>(name + '.c'), 4, true)); g.setIndex(new THREE.BufferAttribute(S.part<Uint32Array>(name + '.i'), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6)
      fixed.push(stage(id, g, near, reach, 'scan ' + name, cast, FIXED_V(near, reach, false, true), SCAN, su)) } }
  const stagesOf = new Map<number, number[]>(); fixed.forEach((F, s) => (stagesOf.get(F.id) ?? stagesOf.set(F.id, []).get(F.id)!).push(s))
  let lx = 1e9, lz = 1e9, lt = 9, fx = 1e9, fz = 1e9; const look = new THREE.Vector3
  return { update() {
    const v = ctx.visitor.position; ctx.camera.getWorldDirection(look); const t = Math.atan2(look.x, look.z), flat = Math.hypot(look.x, look.z), ci = Math.round(v.x - J.x0), cj = Math.round(v.z - J.z0)
    const turned = Math.abs(Math.atan2(Math.sin(t - lt), Math.cos(t - lt)))
    if (ci !== lx || cj !== lz || turned > .35) { lx = ci; lz = cj; lt = t
      const cx = Math.sin(t), cz = Math.cos(t), behind = flat > .55 ? -.25 : -2
      for (let q = 0; q < litter.length; q++) { const l = litter[q], A = l.x.a.array as Float32Array, B = l.x.b.array as Float32Array, to = l.k.to, r = Math.ceil(to + 1); let n = 0
        for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const d = Math.hypot(di, dj); if (d > to + 1.2 || (d > 2.5 && (di * cx + dj * cz) / d < behind)) continue
          const c = cell(q, ci + di, cj + dj), u = Math.min(1, Math.max(0, (d - 1.2 - l.k.from) / (to - l.k.from))), keep = 1 - u * u * (3 - 2 * u)
          for (let e = 0; e < c.length && n < l.cap; e += 8) { if (c[e + 7] > keep) continue; const p = n * 4; A[p] = c[e]; A[p + 1] = c[e + 1]; A[p + 2] = c[e + 2]; A[p + 3] = c[e + 3]; B[p] = c[e + 4]; B[p + 1] = c[e + 5]; B[p + 2] = c[e + 6]; B[p + 3] = c[e + 7]; n++ } }
        put(l.g, l.x, n) } }
    if (Math.hypot(v.x - fx, v.z - fz) > 1.5) { fx = v.x; fz = v.z
      const count = fixed.map(() => 0)
      for (let j = Math.floor((v.z - 68) / SQ); j <= Math.floor((v.z + 68) / SQ); j++) for (let i = Math.floor((v.x - 68) / SQ); i <= Math.floor((v.x + 68) / SQ); i++) for (const e of squares.get(i + ',' + j) ?? []) { const o = e * 7, id = items[o] | 0, d = Math.hypot(items[o + 1] - v.x, items[o + 3] - v.z)
        for (const s of stagesOf.get(id) ?? []) { const F = fixed[s]; if (d > F.reach + 2 || d < F.near - 2) continue
          const p = count[s]++ * 4; (F.x.a.array as Float32Array).set([items[o + 1], items[o + 2], items[o + 3], items[o + 4]], p); (F.x.b.array as Float32Array).set([items[o + 6], items[o + 5], (e * .6180339) % 1, 0], p) } }
      fixed.forEach((F, s) => put(F.g, F.x, count[s])) }
  } }
}
