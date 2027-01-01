import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import { surface } from '../core/kit'
import { windAt, DIR } from '../touch/wind'
import { takes } from './takes'
/* D1. What a foot throws up from the ground (docs/DUST.md). Damp sand gives no dust: water holds the grains together. It jumps out BEHIND the foot when the toes push off, in torn strands that hold every size at once: grains, crumbs, lumps that break.
   Three moments: the foot comes down (a low short squirt to the sides), the toes push off (the throw), the foot swings forward (what stuck to the sole falls off). Everything flies on a true arc with the drag of its size and lies still when it is down.
   Two programs: grains (tiny quads) and pieces (crumbs, lumps; leaves and bark when a tree falls). The card does the whole flight from what each piece was at birth. ?dust=off switches all off. */
/** floats of one piece: place, birth | speed (leaf: y = height it whirls up), kind 0 grain 1 piece 3 leaf 5 bark | half size, leaf: sinking speed, life, wetness | colour, dice | wind x, wind z, drag time (s), time of landing */
const F = 20, G = 9.81
const ARC = `uniform float uStep; in vec3 position; in vec4 iA, iB, iC, iD, iE;
  vec3 mid(float t){ float T = min(t, iE.w), tau = iE.z, e = tau * (1. - exp(-T / tau)); vec3 w = vec3(iE.x, 0., iE.y), p = iA.xyz + w * (T - e) + iB.xyz * e;
    if (iB.w > 2.5) { p.y = iA.y + iB.y * (1. - exp(-T / .2)) - iC.y * T; p.xz += vec2(sin(T * 7. + iD.w * 40.), cos(T * 5.5 + iD.w * 17.)) * .09 * min(T, 1.); } else p.y -= 9.81 * tau * (T - e); return p; }
  vec2 gone_(vec3 c, float age){ if (age >= iE.w) return vec2(0.); vec4 n = VP * vec4(c, 1.), o = VP * vec4(mid(max(age - uStep, 0.)), 1.); return n.w > .05 && o.w > .05 ? (n.xy / n.w - o.xy / o.w) * .5 / uPx : vec2(0.); }
`
const GRAIN = `${ARC} out vec2 vGo; flat out vec4 vC;
  void place(out vec3 P, out vec3 N){ float age = uTime - iA.w, d = iD.w; P = uEye; N = vec3(0., 1., 0.); vGo = vec2(0.); vC = vec4(iD.rgb, iC.w); if (age < 0. || age > iC.z) { gone = true; return; }
    vec3 c = mid(age), V = uEye - c; float far = length(V); V /= far; if (far < .4) { gone = true; return; }
    vec3 R = normalize(cross(vec3(0., 1., 0.), V) + vec3(1e-4, 0., 0.)), U = cross(V, R); vec4 q = VP * vec4(c, 1.); float perM = abs((VP * vec4(U, 0.)).y) / max(q.w, .05) * .5 / uPx.y, r = iC.x * (1. - smoothstep(iC.z - .7, iC.z, age)), least = .55 / perM;
    // smaller than a point of the screen: fewer of them, not a grey veil
    if (r < least) { if (fract(d * 57.31) > pow(r / least, .7)) { gone = true; return; } r = least; }
    vec3 v = mid(age) - mid(max(age - .004, 0.)); vec2 s = vec2(dot(v, R), dot(v, U)); float l = length(s), a = d * 44.; vec2 y = l > 1e-5 && age < iE.w ? s / l : vec2(cos(a), sin(a)), x = vec2(-y.y, y.x);
    vec2 k = position.xy * (.65 + .7 * fract(sin(dot(position.xy, vec2(3.1, 7.7)) + d * 91.) * 437.5)); vec2 o = x * k.x * r + y * (k.y * r + sign(k.y) * l * .5);
    P = c + R * o.x + U * o.y; N = normalize(V * .6 + vec3(fract(d * 7.7) - .5, fract(d * 13.3) - .2, fract(d * 29.1) - .5) * 1.5); if (age >= iE.w) P.y += r * .5;
#ifndef DEPTH
    vGo = gone_(c, age);
#endif
  }`
const GRAIN_LOOK = `in vec2 vGo; flat in vec4 vC; Surface look(vec3 P, vec3 N){ if (dot(N, uEye - P) < 0.) N = -N; Surface s = plain(vC.rgb, N, .8); s.wet = vC.a * .5; return s; }`
const PIECE = `${ARC} out vec3 vO; out vec2 vGo; flat out vec4 vR; flat out vec3 vC;
  vec3 dice(float n){ return fract(sin(vec3(n, n + 1.7, n + 3.9) * vec3(127.1, 311.7, 74.7)) * 43758.5); }
  void place(out vec3 P, out vec3 N){ float k = iB.w, d = iD.w, age = uTime - iA.w; vO = position; vGo = vec2(0.); vR = vec4(k, d, iC.w, iC.x); vC = iD.rgb; P = uEye; N = vec3(0., 1., 0.);
    if (age < 0. || age > iC.z) { gone = true; return; }
    vec3 v = position, n = position; float flat_ = .7;
    if (k < 2.5) { // a lump of damp sand is many small lumps that stick together: the outermost of six balls
      float r = .42; for (float i = 0.; i < 6.; i++) { vec3 h = dice(d * 71. + i * 5.3), q = (h - .5) * 1.05; float R = .30 + .30 * h.y, b = dot(position, q), D = R * R - dot(q, q) + b * b; if (D > 0. && b + sqrt(D) > r) { r = b + sqrt(D); n = normalize(position * r - q); } }
      r *= .90 + .20 * fract(sin(dot(position, vec3(12.9, 78.2, 37.7)) + d * 91.) * 43758.5); vec3 S = .72 + .5 * dice(d * 13. + 2.); S.y *= .82; v = position * r * S; n = normalize(n / S); vO = v; }
    else { bool leaf = k < 3.5; flat_ = .16; v *= leaf ? vec3(.58, .07, 1.) : vec3(.34, .16, 1.); v *= 1. + .4 * (fract(sin(dot(position, vec3(12.9, 78.2, 37.7)) + d * 91.) * 43758.5) - .5); n = normalize(v); }
    v *= iC.x; vec3 c = mid(age); float T = min(age, iE.w), down = smoothstep(iE.w - .12, iE.w, age), turn = (d - .5) * 6. + T * (k < 2.5 ? mix(16., 7., smoothstep(.01, .05, iC.x)) : 5.) * (fract(d * 3.3) + .3);
    vec3 a = normalize(vec3(fract(d * 7.7) - .5, fract(d * 13.3) - .5, fract(d * 29.1) - .5) + 1e-3); if (k > 2.5) { turn *= 1. - down; a = normalize(mix(a, vec3(a.x, 0., a.z + 1e-3), down)); }
    float cs = cos(turn), sn = sin(turn); v = v * cs + cross(a, v) * sn + a * dot(a, v) * (1. - cs); n = n * cs + cross(a, n) * sn + a * dot(a, n) * (1. - cs);
    // down: slides a little, settles into the soft ground, at the end crumbles away into it
    if (age >= iE.w) { c.xz += iB.xz * .035 * (1. - exp(-(age - iE.w) / .05)); c.y = landHeight(c.xz) + iC.x * flat_ * .45; } c.y -= smoothstep(iC.z - 1.5, iC.z, age) * iC.x * 1.4;
    P = c + v; N = n; if (distance(uEye, c) < .35) gone = true;
#ifndef DEPTH
    vGo = gone_(c, age);
#endif
  }`
const PIECE_LOOK = `in vec3 vO; in vec2 vGo; flat in vec4 vR; flat in vec3 vC;
  float cell(vec3 i){ return fract(sin(dot(i, vec3(127.1, 311.7, 74.7)) + vR.y * 57.) * 43758.5); }
  float soft(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(cell(i), cell(i + e.yxx), f.x), mix(cell(i + e.xyx), cell(i + e.yyx), f.x), f.y), mix(mix(cell(i + e.xxy), cell(i + e.yxy), f.x), mix(cell(i + e.xyy), cell(i + e.yyy), f.x), f.y), f.z); }
  Surface look(vec3 P, vec3 N){ if (dot(N, uEye - P) < 0.) N = -N;
    if (vR.x > 2.5) { vec3 n = normalize(cross(dFdx(P), dFdy(P))); if (dot(n, uEye - P) < 0.) n = -n; Surface s = plain(vC * (.8 + .4 * cell(floor(vO * 5.))), normalize(n + .25 * N), .85); s.wet = vR.z * .6; if (vR.x < 3.5) { s.thin = .5; s.through = vec3(1.3, 1.1, .35); } return s; }
    // grain of the sand in millimetres, seen only from near; the crumbs it is made of always
    float px = length(fwidth(vO)) * vR.w, near = 1. - smoothstep(.0012, .004, px), b = soft(vO * 5.), c = soft(vO * 11. + 7.), g = mix(.5, cell(floor(vO * vR.w / .0022)), near);
    vec3 tilt = vec3(soft(vO * 9. + 3.), soft(vO * 9. + 31.), soft(vO * 9. + 57.)) - .5; tilt += near * .5 * (vec3(cell(floor(vO * vR.w / .003) + 3.), cell(floor(vO * vR.w / .003) + 9.), g) - .5);
    // one side was the surface of the bar: paler, drier. All the rest was torn out from below: dark and damp
    vec3 a = normalize(vec3(fract(vR.y * 5.1), fract(vR.y * 9.7), fract(vR.y * 17.3)) - .5 + 1e-3); float old = smoothstep(.18, .34, dot(vO, a) + .3 * (b - .5)) * step(.45, fract(vR.y * 23.)) * (1. - .7 * smoothstep(.5, .9, vR.z));
    Surface s = plain(vC * mix(1., 2.2, old) * (.72 + .34 * c + .22 * g) * mix(.62, 1.08, smoothstep(.22, .55, b)), normalize(N + tilt * 1.1), .86); s.wet = vR.z * mix(.7, .15, old); s.ao = mix(.6, 1., smoothstep(.2, .55, b)); return s; }`
const cl = (v: number) => v < 0 ? 0 : v > 1 ? 1 : v, step = (a: number, b: number, v: number) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t) }
/** colours, linear (GUESS, matched to the ground of the walk): sand dry and damp, mud, leaves, bark */
const SAND = [.235, .188, .130], DAMP = [.092, .069, .045], MUD = [.070, .050, .033], PALE = [.34, .24, .11], LEAF = [.2, .11, .036], GREEN = [.085, .135, .024], BARK = [.085, .056, .036]
/** a ball cut from an icosahedron, n times finer: 12 or 162 points */
function ball(n: number) { const g = new THREE.IcosahedronGeometry(1, n), p = g.getAttribute('position') as THREE.BufferAttribute, at = new Map<string, number>(), v: number[] = [], ix: number[] = []; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => q.toFixed(4)).join(); let j = at.get(k); if (j === undefined) { at.set(k, j = v.length / 3); v.push(p.getX(i), p.getY(i), p.getZ(i)) } ix.push(j) } const o = new THREE.InstancedBufferGeometry; o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); o.setIndex(ix); return o }
type P3 = [number, number, number]
export const create: CreateSystem = ctx => {
  if (ctx.query.get('dust') === 'off') return {}
  takes.clods = true
  const W = ctx.world, rnd = Math.random, mid = () => rnd() + rnd() - 1, share = ctx.quality.level === 'high' ? 1 : ctx.quality.level === 'middle' ? .5 : .25
  /** a ring of `max` pieces; drawn are the slots ever used, and nothing at all once the last one has died */
  const ring = (max: number, g: THREE.InstancedBufferGeometry) => {
    const data = new Float32Array(max * F), buf = new THREE.InstancedInterleavedBuffer(data, F); buf.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0
    let next = 0, used = 0, from = 0, count = 0, dies = 0, sum = 0
    return { put(v: number[], death: number) { data.set(v, next * F); dies = Math.max(dies, death); if (!count) from = next; count++; sum++; next = (next + 1) % max; used = Math.max(used, next || max) },
      count: () => ({ used, alive: ctx.time < dies, max, sum }),
      send(on: boolean) { if (count) { buf.clearUpdateRanges(); if (count >= max) buf.addUpdateRange(0, max * F); else { const a = Math.min(count, max - from); buf.addUpdateRange(from * F, a * F); if (count > a) buf.addUpdateRange(0, (count - a) * F) } buf.needsUpdate = true; count = 0 }
        g.instanceCount = on && ctx.time < dies ? used : 0 } } }
  const quad = new THREE.InstancedBufferGeometry; quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3])
  const small = ball(0), big = ball(3), grains = ring(Math.round(12288 * share), quad), crumbs = ring(Math.round(4096 * share), small), lumps = ring(Math.round(224 * share), big)
  /** seconds since the picture before: the smoothing must hear the true way, at every speed of the page */ const uStep = { value: 1 / 60 }
  const fine = surface({ name: 'grains of sand', uniforms: { uStep }, vertex: GRAIN, fragment: GRAIN_LOOK, side: THREE.DoubleSide }), hard = surface({ name: 'thrown from the ground', uniforms: { uStep }, vertex: PIECE, fragment: PIECE_LOOK })
  // thrown things tell air/ how far they moved (as touch/bits.ts does), otherwise the smoothing over time wipes them out
  for (const s of [fine, hard]) s.main.fragmentShader = s.main.fragmentShader.replace(/\}\s*$/, '\n#ifndef DEPTH\n if (uCount == 0. && uMir < .5) o.a = goes(vGo);\n#endif\n}')
  ctx.frame.add('dust', big, hard, ['main', 'cast'], 1); ctx.frame.add('dust', small, hard, ['main'], 2); ctx.frame.add('dust', quad, fine, ['main'], 3)
  const wind = { x: 0, z: 0 }, blow = (x: number, z: number) => { const v = windAt(x, z, ctx.time, 1, ctx.shared.uWind.value as number); wind.x = DIR[0] * v; wind.z = DIR[1] * v }
  const many = (n: number) => Math.floor(n * share + rnd()), tone = (c: number[], v = .84 + .32 * rnd()) => [c[0] * v, c[1] * v, c[2] * v]
  /** time of the fall with drag down to height h */
  const falls = (y: number, vy: number, tau: number, h: number) => { let T = (vy + Math.sqrt(Math.max(.01, vy * vy + 2 * G * Math.max(0, y - h)))) / G; for (let i = 0; i < 3; i++) { const q = Math.exp(-T / tau), f = y + (vy + G * tau) * tau * (1 - q) - G * tau * T - h, s = (vy + G * tau) * q - G * tau; if (s < -.05) T -= f / s } return Math.max(.03, T) }
  const at = (p: P3, v: P3, tau: number, t: number): [P3, P3] => { const q = Math.exp(-t / tau), e = tau * (1 - q); return [[p[0] + v[0] * e, p[1] + (v[1] + G * tau) * e - G * tau * t, p[2] + v[2] * e], [v[0] * q, (v[1] + G * tau) * q - G * tau, v[2] * q]] }
  /** drag time from the size: end speed of the fall / 9.81, sand of 1 mm falls at about 6 m/s, a crumb of 10 mm at 17 */
  const drag = (half: number) => Math.max(.12, 6.2 * Math.sqrt(half * 2000) / G)
  const grain = (p: P3, v: P3, half: number, c: number[], wet: number, wait: number, h: number) => { const tau = drag(half), T = falls(p[1], v[1], tau, h), born = ctx.time + wait, life = T + 1 + rnd() * 1.6; grains.put([...p, born, ...v, 0, half, 0, life, wet, ...tone(c), rnd(), wind.x, wind.z, tau, T], born + life) }
  const piece = (p: P3, v: P3, half: number, c: number[], wet: number, wait: number, breaks: 0 | 1 | 2 = 0) => {
    const tau = drag(half); let T = falls(p[1], v[1], tau, W.height(p[0], p[2])); { const q = at(p, v, tau, T)[0]; T = falls(p[1], v[1], tau, W.height(q[0], q[2])) }
    const born = ctx.time + wait, end = breaks === 1 ? T * (.3 + .4 * rnd()) : breaks === 2 ? T : T + 5 + 5 * rnd(), into = half > .017 ? lumps : crumbs; into.put([...p, born, ...v, 1, half, 0, end, wet, ...tone(c), rnd(), 0, 0, tau, breaks === 1 ? T : Math.min(T, end)], born + end)
    if (!breaks) return
    // it comes apart: a few pieces and loose sand. In flight they go on together, on the ground they hop on
    const [q, u] = at(p, v, tau, end), hit = breaks === 2, n = 3 + Math.floor(rnd() * 4), h = W.height(q[0], q[2]); if (hit) q[1] = h + half * .3
    for (let i = 0; i < n; i++) { const s = half * (i ? .22 + .3 * rnd() : .66), k = hit ? (i ? .15 + .3 * rnd() : .06) : 1, j = hit ? .5 : .45; piece([q[0] + mid() * half * .6, q[1] + (hit ? 0 : mid() * half * .6), q[2] + mid() * half * .6], [u[0] * k + mid() * j, hit ? (i ? .3 + .9 * rnd() : .15) : u[1] + mid() * j, u[2] * k + mid() * j], s, c, wet, wait + end) }
    for (let i = many(16); i > 0; i--) { const k = hit ? .1 + .35 * rnd() : .92, j = hit ? .8 : .6; grain([q[0] + mid() * half, q[1] + (hit ? .005 : mid() * half), q[2] + mid() * half], [u[0] * k + mid() * j, hit ? .3 + 1.1 * rnd() : u[1] + mid() * j, u[2] * k + mid() * j], .0008 + .003 * rnd() * rnd(), c, wet, wait + end, h) } }
  /** a leaf or a flake of bark: whirls up `high` metres and sails down at `sink` m/s */
  const flake = (kind: number, x: number, y: number, z: number, vx: number, high: number, vz: number, size: number, c: number[], wet: number, sink: number, lies: number) => {
    const born = ctx.time + rnd() * .12, tau = .35, wx = wind.x, wz = wind.z; let T = .2; for (; T < 5; T += .08) { const e = tau * (1 - Math.exp(-T / tau)); if (y + high * (1 - Math.exp(-T / .2)) - sink * T < W.height(x + wx * (T - e) + vx * e, z + wz * (T - e) + vz * e)) break }
    crumbs.put([x, y, z, born, vx, high, vz, kind, size, sink, T + lies, wet, ...tone(c), rnd(), wx, wz, tau, T], born + T + lies) }
  /** what this ground gives; null where water stands. damp: holds together in crumbs and lumps. loose: dry right through, only grains */
  const soil = (x: number, z: number) => { const g = W.ground(x, z), h = W.height(x, z), q = W.water(x, z); if (q !== null && q > h + .012) return null
    const mud = Math.min(1, g.mud + g.swamp * .6 + g.path * .5), sum = Math.min(1, g.sand + mud), sand = g.sand / Math.max(.01, g.sand + mud), damp = step(.08, .2, g.wet)
    return { h, much: sum * (1 - .6 * g.litter), sand, damp, wet: cl(.25 + g.wet), c: [0, 1, 2].map(i => MUD[i] + ((damp > .5 ? DAMP : SAND)[i] - MUD[i]) * sand), litter: g.litter } }
  type Soil = NonNullable<ReturnType<typeof soil>>
  const seen = (x: number, z: number) => { const e = ctx.shared.uEye.value as THREE.Vector3, d = Math.hypot(x - e.x, z - e.z); return d > 70 ? 0 : d > 35 ? .4 : 1 }
  /** the toes push off: the sand under and behind them is pressed back and tears loose. It leaves in strands, each with one way and one speed, a little faster at its head, so it is drawn long in flight and falls apart */
  const fling = (S: Soil, x: number, z: number, turn: number, L: number, power: number, speed: number, run: boolean, thin: number, wait = 0) => {
    const fx = -Math.sin(turn), fz = -Math.cos(turn), root = Math.sqrt(power), wide = L * .3, V = run ? (2.2 + .72 * Math.min(8, speed)) * (.72 + .28 * Math.min(1.2, root)) : .8 + .25 * speed, k = S.much * thin * power, strands = run ? Math.round(5 + 7 * Math.min(1.2, root)) : 3, sandy = .25 + .75 * S.sand
    const per = (run ? 1900 : 80) * k * sandy / strands, bits = (run ? 190 : 10) * k * (.3 + .7 * S.damp) / strands, whole = run && power > .3 ? (7 + 7 * rnd()) * Math.min(1, power) * S.damp * S.much * (.6 + .4 * S.sand) : 0; let left = Math.round(whole * share)
    for (let s = 0; s < strands; s++) { const u = s / strands, az = mid() * (run ? .6 : .3), el = (run ? .34 : .2) + .66 * rnd() ** 1.35, v0 = V * (.6 + .5 * rnd()), t0 = wait + (run ? .045 + u * .085 : u * .12), ox = mid() * wide, oy = L * (.30 - .60 * rnd()), some = .4 + 1.2 * rnd()
      const way = (loose: number): [P3, P3] => { const f = rnd(), w = v0 * (.62 + .5 * f) * (1 + loose * mid() * .5), a = az + mid() * (.09 + .5 * loose), e = Math.max(.08, el + mid() * (.08 + .35 * loose)), slow = 1 - .5 * Math.max(0, e - .5), b = Math.cos(e) * w * slow, cx = -fx * Math.cos(a) + fz * Math.sin(a), cz = -fz * Math.cos(a) - fx * Math.sin(a), o = ox + mid() * L * (.05 + .2 * loose), l = oy + mid() * L * .06; return [[x + fx * l - fz * o, S.h + .01 + .04 * rnd(), z + fz * l + fx * o], [cx * b, Math.sin(e) * w * slow, cz * b]] }
      for (let i = many(per * some); i > 0; i--) { const [p, v] = way(rnd() < .4 ? 1 : 0); grain(p, v, .0008 + .0047 * rnd() ** 1.8, S.c, S.wet, t0 + rnd() * .03, S.h) }
      for (let i = many(bits * some); i > 0; i--) { const [p, v] = way(rnd() < .25 ? 1 : 0); piece(p, v, .004 + .012 * rnd() ** 1.4, S.c, S.wet, t0 + rnd() * .03) }
      for (let i = Math.ceil(left / (strands - s)); i > 0 && left > 0; i--, left--) { const [p, v] = way(.2), half = (.024 + .042 * rnd() ** 1.4) * Math.min(1, L / .6); piece(p, v, half * (S.sand < .5 ? 1.2 : 1), S.c, S.wet, t0, rnd() < .45 * S.sand ? 1 : rnd() < .8 ? 2 : 0) } } }
  /** the foot comes down: from under its edge, low and short, mostly to the sides */
  const squirt = (S: Soil, x: number, z: number, turn: number, L: number, power: number, thin: number) => { const fx = -Math.sin(turn), fz = -Math.cos(turn), k = S.much * power * thin, jets = 5 + Math.floor(rnd() * 4)
    for (let j = 0; j < jets; j++) { const side = rnd() < .5 ? -1 : 1, a = side * (1.25 + .75 * mid()), ca = Math.cos(a), sa = Math.sin(a), v0 = (.7 + 1.3 * rnd()) * Math.sqrt(power), el = .2 + .3 * rnd()
      const way = (): [P3, P3] => { const q = a + mid() * .22, w = v0 * (.5 + .7 * rnd()), e = el + mid() * .12, b = Math.cos(e) * w; return [[x + (fx * ca - fz * sa) * L * .42 + mid() * .04, S.h + .015, z + (fz * ca + fx * sa) * L * .42 + mid() * .04], [(fx * Math.cos(q) - fz * Math.sin(q)) * b, Math.sin(e) * w, (fz * Math.cos(q) + fx * Math.sin(q)) * b]] }
      for (let i = many(20 * k); i > 0; i--) { const [p, v] = way(); grain(p, v, .0007 + .003 * rnd() ** 2, S.c, S.wet, rnd() * .03, S.h) }
      for (let i = many(1.6 * k * S.damp); i > 0; i--) { const [p, v] = way(); piece(p, v, .004 + .007 * rnd() ** 2, S.c, S.wet, rnd() * .03) } } }
  /** what sticks to sole and toes and falls off while the foot swings forward */
  const HOLD = .42, held: { a: any; leg: number; t: number; L: number; S: Soil; grains: number; crumbs: number; at: number[] }[] = []
  let animals: any = null; void ctx.ready('animals').then((s: any) => { animals = s?.api ?? null })
  /** kg on the foot, m/s, running */
  const power = (kg: number, speed: number, run: boolean) => Math.min(1.5, Math.sqrt(kg / 3000)) * (.14 + .5 * cl((speed - 1.2) / 4.5) + (run ? .36 : 0))
  const heard = (lift: boolean) => (e: any) => {
    const you = e.who === 'visitor', speed: number = you ? ctx.visitor.speed : e.speed ?? (e.push > 1 ? 5 : 1.3), run: boolean = you ? speed > 2.8 : e.run ?? e.push > 1
    if (e.inWater || (!you && e.weight < 14) || ctx.quality.effects === 0) return; const x = e.position.x, z = e.position.z, thin = seen(x, z), p = power(e.weight, speed, run); if (!thin || p < .05) return
    const S = soil(x, z); if (!S || S.much < .05) return; blow(x, z); const L = Math.max(.25, e.length)
    if (!lift) { if (run && !you) squirt(S, x, z, e.turn, L, p, thin); if (you && run) fling(S, x, z, e.turn, L, p, speed, true, thin, .16); return }
    fling(S, x, z, e.turn, L, p, speed, run, thin)
    const a = animals?.get(e.who), leg = a ? a.legs.findIndex((l: any) => l.name === e.foot && l.side === e.side) : -1; if (a && leg >= 0 && thin === 1) held.push({ a, leg, t: 0, L, S, grains: (run ? 120 : 45) * p * S.much, crumbs: (run ? 13 : 9) * p * S.much * S.damp, at: a.footAt(leg) }) }
  ctx.events.on('step', heard(false)); ctx.events.on('lift' as never, heard(true) as never)
  const drop = (dt: number) => { for (let i = held.length - 1; i >= 0; i--) { const h = held[i], p = h.a.footAt(h.leg), v = [0, 1, 2].map(k => Math.max(-7, Math.min(7, (p[k] - h.at[k]) / dt))); h.at = p; h.t += dt; if (h.t > HOLD || !animals?.get(h.a.id)) { held.splice(i, 1); continue }
    const w = dt / HOLD * 2 * (1 - h.t / HOLD), from = (): [P3, P3] => { const f = .1 + .4 * rnd(); return [[p[0] + mid() * h.L * .3, Math.max(h.S.h + .02, p[1] - h.L * .12 + mid() * .05), p[2] + mid() * h.L * .3], [v[0] * f + mid() * .35, Math.max(-1, v[1] * .4) + mid() * .4, v[2] * f + mid() * .35]] }
    for (let n = many(h.grains * w); n > 0; n--) { const [q, u] = from(); grain(q, u, .0007 + .0035 * rnd() ** 2, h.S.c, h.S.wet, rnd() * dt, h.S.h) }
    for (let n = many(h.crumbs * w); n > 0; n--) { const [q, u] = from(), s = .004 + .016 * rnd() ** 2.2; piece(q, u, s, h.S.c, h.S.wet, rnd() * dt, s > .013 ? 2 : 0) } } }
  /** a tree hits the ground: leaves, bark and soil along the whole trunk, once per tree */
  const fallen = new Map<number, number>()
  ctx.events.on('timber', e => { if (e.kind !== 'thud' || ctx.quality.effects === 0 || ctx.time - (fallen.get(e.place) ?? -9) < 4) return; fallen.set(e.place, ctx.time)
    const Q = W.places, x0 = Q.x[e.place] ?? e.position.x, z0 = Q.z[e.place] ?? e.position.z, len = Math.min(14, Math.max(4, e.cm * .45)); let dx = e.position.x - x0, dz = e.position.z - z0, d = Math.hypot(dx, dz)
    if (d < .5 || d > 30) { const a = rnd() * 6.283; dx = Math.cos(a); dz = Math.sin(a); d = 1 } dx /= d; dz /= d
    const heavy = Math.min(1.3, Math.max(.5, Math.sqrt(e.kg / 2000)))
    for (let u = .3; u < len; u += .45) for (const side of [-1, 1]) { const x = x0 + dx * u + dz * side * .25 * rnd(), z = z0 + dz * u - dx * side * .25 * rnd(), S = soil(x, z); if (!S) continue; blow(x, z); const y = S.h + .06
      const out = () => { const v = (.6 + 3 * rnd()) * heavy * side; return [dz * v + dx * (rnd() - .5), -dx * v + dz * (rnd() - .5)] }
      for (let i = many(12 * heavy); i > 0; i--) { const [vx, vz] = out(), bark = rnd() < .4; flake(bark ? 5 : 3, x, y, z, vx, (.5 + 1.5 * rnd()) * heavy, vz, bark ? .05 + .12 * rnd() * rnd() : .06 + .06 * rnd(), bark ? BARK : rnd() < .4 ? GREEN : rnd() < .6 ? PALE : LEAF, bark ? .5 : .3, .6 + .7 * rnd(), 4 + 4 * rnd()) }
      for (let i = many(3 * heavy); i > 0; i--) { const [vx, vz] = out(); piece([x, y, z], [vx, 1.2 + 2.5 * rnd(), vz], .005 + .012 * rnd(), S.c, S.wet, rnd() * .05) } } })
  return { api: { /** for tests */ count: () => ({ grains: grains.count(), crumbs: crumbs.count(), lumps: lumps.count() }) },
    update(dt: number) { uStep.value = Math.min(.1, dt); if (dt > 1e-3) drop(dt); const on = ctx.quality.effects > 0; grains.send(on); crumbs.send(on); lumps.send(on) } }
}
