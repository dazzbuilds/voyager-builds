import { picture } from './pics'
import * as THREE from 'three'
import type { CreateSystem, Places, System } from '../core/types'
import { surface } from '../core/kit'
import { uWater, WATER_GLSL } from '../water/bodies'
import type { WaterApi } from '../water'
import type { TouchApi } from '../touch/api'
import { contact } from '../animals/contact'
import { Lake, writeRow, type LakePose } from '../animals/live/lake/lake.mjs'
import { wake } from '../animals/live/lake/wake.mjs'
import { HOMES, standIn, type Haul, type Mind, type Wish } from './mind'
/* Owner L3: Borealosuchus sternbergii (docs/facts_croc.md). Skin, water and bank round Astra's living body (lake/lake.mjs, never changed here: bones, breath, lids and wake come from it). What it wants comes from a mind, 8 times a second: mind.ts is a stand-in until M1's is there.
   Files public/croc, made by scripts/croc/web1.py, web2.py and mouth.py (inside of the mouth: kind 4). Pictures: croc_C.bc7 square root of the dry colour, a = .5 + half of `wet` (1 always wet, .8 seams that stay wet) or .5 - half of `dried silt`; croc_N.bc5 direction n in the resting body as n.xz / sqrt(2 + 2 n.y). Packed by scripts/croc/packpics.py.
   What is wet is decided here: below the water and just above it, in the seams near it, and all over when it has just come out (dries from the ridges down).
   Several animals share mesh and pictures; everything that differs lies in one row of the picture of the bones, see `row`. */
interface Info { points: number; triangles: number; /** the first triangles, always drawn; the rest is the inside of the mouth */ inner: number; /** the same for the coarse list `far` */ farInner: number; half: [number, number, number]; parts: { name: string; offset: number; count: number }[]; bones: string[]; }
const VERTEX = (bones: number) => /* glsl */`
in vec4 p, n, w; in vec2 uv; in uvec4 b; in float iA; uniform highp sampler2D uBones, uWas; uniform vec3 uHalf; out vec3 vO, vA, vB, vC; out vec2 vGo; out vec3 vU; flat out int vKind; flat out vec4 vLife; flat out float vLevel;
#define BONE(k) texelFetch(uBones, ivec2(k, y), 0)
void place(out vec3 P, out vec3 N){ int y = int(iA + .5); vec4 air = BONE(${bones * 3}); vLife = vec4(air.zw, BONE(${bones * 3 + 1}).xy); vLevel = BONE(${bones * 3 + 1}).z; vec4 r = vec4(0.), s = vec4(0.), t = vec4(0.); for (int k = 0; k < 4; k++) { float g = w[k]; int x = int(b[k]) * 3; if (g > 0.) { r += g * BONE(x); s += g * BONE(x + 1); t += g * BONE(x + 2); } }
  vec4 q = vec4(p.xyz * uHalf, 1.); if (p.w < .5 / 32767.) { float c = (q.z + .07) / .17, d = (q.z + .60) / .07; q.xyz += n.xyz * (air.x * exp(-c * c) * vec3(1., .5, .3) + air.y * exp(-d * d) * smoothstep(.0, -.8, n.y)); }      // ribs and throat
  mat3 A = transpose(mat3(r.xyz, s.xyz, t.xyz)); P = vec3(dot(r, q), dot(s, q), dot(t, q)); N = A * n.xyz; vO = q.xyz; vA = A[0]; vB = A[1]; vC = A[2]; vU = vec3(uv, max(n.w, 0.)); vKind = int(p.w * 32767. + .5);
  vGo = vec2(0.);
#ifndef DEPTH
  { int k = w.x >= w.y && w.x >= w.z && w.x >= w.w ? 0 : w.y >= w.z && w.y >= w.w ? 1 : w.z >= w.w ? 2 : 3, x = int(b[k]) * 3; vec3 d; for (int e = 0; e < 3; e++) d[e] = dot(BONE(x + e) - texelFetch(uWas, ivec2(x + e, y), 0), q); vec4 a = VP * vec4(P, 1.), o = VP * vec4(P - d, 1.); if (a.w > .05 && o.w > .05) vGo = (a.xy / a.w - o.xy / o.w) * .5 / uPx; }      // its own way on the screen since the last picture, as in animals/skin.ts
#endif
}`
const FRAGMENT = /* glsl */`${WATER_GLSL}
in vec2 vGo; in vec3 vO, vA, vB, vC, vU;      // vU.z = next to the cut between the jaws
 flat in int vKind; flat in vec4 vLife; flat in float vLevel; uniform sampler2D uC, uN; uniform float uMud;
#define uLids vLife.xy
#define uDamp vLife.z
#define uGape vLife.w
#define uLevel vLevel

float h3(vec3 p){ p = fract(p * vec3(.1031, .11369, .13787)); p += dot(p, p.yxz + 19.19); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * (3. - 2. * f); vec2 e = vec2(0., 1.); return mix(mix(mix(h3(i), h3(i + e.yxx), f.x), mix(h3(i + e.xyx), h3(i + e.yyx), f.x), f.y), mix(mix(h3(i + e.xxy), h3(i + e.yxy), f.x), mix(h3(i + e.xyy), h3(i + e.yyy), f.x), f.y), f.z); }
/** iris gold inside, green outside, dark veins, upright slit: as living crocodiles by day; the colour is GUESS. vU = place on the front of the ball, seen along its axis */
Surface eyeball(vec3 P, vec3 N){ vec2 e = vU.xy * 2. - 1.; float r = length(e), a = atan(e.y, e.x), px = fwidth(e.x) + .004; vec3 v = vec3(cos(a) * 6., sin(a) * 6., r * 2.2); float f = n3(v * 1.7) * .6 + n3(v * 4.) * .4, g = n3(v * 9.); vec3 c = mix(vec3(.238, .162, .040), vec3(.065, .072, .019), smoothstep(.10, .62, r + (f - .5) * .5)); c = mix(c, vec3(.034, .025, .006), .7 * smoothstep(.48, .66, f)); c = mix(c, vec3(.40, .30, .093), .4 * smoothstep(.58, .74, g)); c = mix(c, vec3(.006, .005, .003), smoothstep(.66, .84, r));
  float w = .085 * sqrt(max(0., 1. - e.y * e.y * 2.4)), d = abs(e.x) - w; c = mix(c, vec3(.0012), smoothstep(px, -px, d)); c *= mix(.30, 1., smoothstep(.62, .12, e.y)); float rough = .05, ao = mix(.45, 1., smoothstep(.75, .1, e.y)); c *= .85;
  // third eyelid: from the front corner backwards, milky, one still guesses the pupil. Lower lid: rises, skin with small beads. The upper lid stays (RELATIVE: living crocodiles, Morris & Parsons 2023)
  float t = smoothstep(px * 2., -px * 2., .85 - 1.85 * uLids.x + .10 * e.y * e.y - e.x); if (uLids.x > .01) { c = mix(c, vec3(.115, .108, .080) * (.85 + .3 * f), .80 * t); c *= 1. - .35 * t * smoothstep(.10, .0, abs(.80 - 1.85 * uLids.x - e.x)); rough = mix(rough, .14, t); }
  float k = smoothstep(px * 2., -px * 2., e.y + .95 - 1.75 * uLids.y + .22 * e.x * e.x); if (uLids.y > .01) { float b = n3(vec3(e * 19., 1.)); c = mix(c, vec3(.062, .054, .030) * (.65 + .7 * b), k); rough = mix(rough, .38, k); ao = mix(ao, .8, k); }
  Surface s = plain(c, N, rough); s.ao = ao; return s; }
/** under water: light is taken away and coloured on the way down as ground/ does it, and nothing shines */
void sunk(inout Surface s, vec3 P, float d){ vec3 take = waterTake(poolInfo(poolUv(P.xz)).g); s.color *= exp(-d * take * 1.15) * exp(-d * (take - take.g) * 1.25) * mix(1., .75, smoothstep(0., .03, d)); s.ao *= exp(-d * take.g * 1.6) * mix(1., .35, smoothstep(0., .02, d)); s.wet = 0.; s.rough = 1.; s.normal = normalize(mix(s.normal, vec3(0., 1., 0.), .25)); }
/** inside of the mouth: palate, floor, tongue, fold at the throat. Living crocodiles are pale yellow to pink there (RELATIVE, from memory); the exact tone is GUESS. vU = on the tongue, distance to the lip / 80 mm */
Surface lining(vec3 P, vec3 N){ float y = -vO.z - .548, open = max(y + .018, .01) * sin(uGape), d = vU.y * .08, a = n3(vO * vec3(150., 150., 60.)), f = n3(vO * 420.), v = smoothstep(.60, .74, n3(vO * vec3(70., 50., 160.) + 7.)), tongue = smoothstep(.2, .9, vU.x), deep = smoothstep(.10, .045, y);
  vec3 c = mix(vec3(.30, .185, .105), vec3(.29, .175, .098), tongue) * (.62 + .45 * a + .25 * f); c = mix(c, vec3(.21, .080, .055), .35 * v * (1. - tongue) + .55 * deep); c *= 1. - .35 * smoothstep(.55, .75, n3(vO * 38. + 5.)); c = mix(c, vec3(.16, .115, .07), .5 * smoothstep(.0022, .0, d) * (1. - deep));      // rim of the lip
  float ridge = sin(y * 900. + 5. * a) * (1. - tongue) * smoothstep(.004, .012, d) * smoothstep(.12, .17, y); N = normalize(N + vC * ridge * .10 + (vA * (a - .5) + vC * (f - .5)) * mix(.25, .40, tongue));
  Surface s = plain(c, N, .42); s.ao = clamp((open + .001) / (open + 1.1 * d + .001), .05, 1.); s.color *= mix(.45, 1., s.ao); s.wet = .75; float h = P.y - uLevel; if (h < 0.) sunk(s, P, -h); return s; }
Surface look(vec3 P, vec3 N){
  float h = P.y - uLevel;
  if (uMir > .5 && h < 0.) discard;      // the mirror keeps a strip below the surface: jaw and teeth must not be mirrored
  if (vKind == 4) return lining(P, N);
  if (vKind == 3) return eyeball(P, N); if (vKind == 1) { Surface s = plain(mix(vec3(.10, .066, .026), vec3(.36, .29, .17), smoothstep(.0, .75, vU.x)), N, .3); if (h < 0.) sunk(s, P, -h); return s; } if (vKind == 2) { Surface s = plain(vec3(.045, .036, .024), N, .45); s.wet = step(h, .01); if (h < 0.) sunk(s, P, -h); return s; }
  vec2 t = vec2(vU.x, 1. - vU.y); vec4 C = texture(uC, t, -.5); vec2 q = texture(uN, t, -.7).rg * 2. - 1.; float f = min(dot(q, q), 1.), always = max(C.a * 2. - 1., 0.), silt = max(1. - C.a * 2., 0.); q *= 2. * sqrt(1. - f); vec3 m = vec3(q.x, 1. - 2. * f, q.y), col = C.rgb * C.rgb; N = normalize(vA * m.x + vB * m.y + vC * m.z);
  col = mix(col, vec3(.125, .100, .055) * (.7 + .5 * n3(vO * 330.)), smoothstep(.15, .75, vU.z) * .9); col *= .62 * pow(clamp(dot(col, vec3(.3, .6, .1)) / .085, .2, 1.4), .45);      // full sun makes the skin of the film body too pale here: darker, and the bars a little stronger
  col *= vec3(1.12, 1., .78); col = max(mix(vec3(dot(col, vec3(.3, .6, .1))), col, 1.35), 0.);
  float rag = n3(vO * 90.) * .6 + n3(vO * 260.) * .4, big = n3(vO * 17. + 3.), line = 1. - smoothstep(.0, .008, h - .004 - .012 * big * big + (rag - .5) * .010), fix = smoothstep(.82, .97, always), seam = always * (1. - fix), run = smoothstep(.56, .70, n3(vO * vec3(46., 9., 24.) + 4.)) * (1. - smoothstep(.014, .036, h)) * .8;
  float damp = seam * (1. - smoothstep(.012, .050, h)) * .95, soak = smoothstep(0., .25, .35 * rag + .25 * big + .4 * (1. - clamp(N.y, 0., 1.)) - mix(1., -.25, uDamp)), wet = clamp(max(max(max(line, fix), max(run, damp)), soak), 0., 1.); col = mix(col, vec3(.150, .122, .085) * (.8 + .4 * rag), .80 * silt * (1. - wet));
  // dry horn is dull: greyish olive brown, the bars less strong (GUESS, after living freshwater crocodiles ashore). Dried mud of the bank on feet, belly and jaw, worn off on the ridges
  float dry = 1. - wet, lum = dot(col, vec3(.3, .6, .1)); col = mix(col, mix(vec3(lum), col, .50) * vec3(1.02, .97, .92) * mix(.74, .54, smoothstep(.10, .24, lum)), dry); float low = vO.y + .05 * (n3(vO * 11.) - .5) + .030 * (rag - .5), mud = (1. - smoothstep(.055, .125, low)) * smoothstep(.22, .48, big * .6 + rag * .5) * uMud; col = mix(col, vec3(.066, .047, .031) * (.7 + .6 * rag), .80 * mud * mix(.35, 1., dry) * step(0., h));
  Surface s = plain(col, N, mix(.62, .72, rag)); s.color *= mix(1., .72, wet); s.wet = wet; s.ao = 1. - .55 * seam; if (h < 0.) sunk(s, P, -h);
  if (uMir > .5) s.color = mix(s.color, vec3(dot(s.color, vec3(.3, .6, .1))) * vec3(.98, 1., .98), .75);      // the mirror's simple light has no grey sheen of the sky on wet skin; without this the mirrored brow is red-brown
  return s; }`
/** nose to tip: thickness between the ten points Astra's body gives */ const RADII = [.035, .055, .07, .085, .088, .078, .06, .042, .026]
/** share of W10's cloth of darkness it needs */ const CLOTH = .36
/** Where a crocodile hauls out again and again its belly keeps a slide free of plants (RELATIVE: living crocodiles and alligators). Takes the low plants, never wood, off the place where it lies and off its way to the water. Has to run before plants/ reads the places */
function slide(P: Places, h: Haul) { const [X, Z] = h.dry!, fx = -Math.sin(h.turn), fz = -Math.cos(h.turn), L: [number, number, number, number, number][] = [[X - 1.9 * fx, Z - 1.9 * fz, X + 1.1 * fx, Z + 1.1 * fz, .8]]; let a = h.dry!; for (const b of [...h.way ?? [], h.out]) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(1, 4 / l); L.push([a[0], a[1], a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, .6]); a = b }
  for (let i = 0; i < P.n; i++) { const x = P.x[i], z = P.z[i]; if (Math.abs(x - X) + Math.abs(z - Z) > 16 || /_(tree|young|thin|log|stump|snag)_/.test(P.kinds[P.kind[i]])) continue; for (const [ax, az, bx, bz, r] of L) { const ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); if (Math.hypot(x - ax - ux * t, z - az - uz * t) < r) P.size[i] = .001 } } }
export const create: CreateSystem = async ctx => {
  for (const h of Object.values(HOMES)) if (h.dry) slide(ctx.world.places, h)
  const base = 'croc/croc', [J, B, C, D] = await Promise.all([fetch(base + '.json').then(r => r.json() as Promise<Info>), ...['.bin', '_C.bc7', '_N.bc5'].map(e => fetch(base + e).then(r => r.arrayBuffer()))]) as [Info, ArrayBuffer, ArrayBuffer, ArrayBuffer]
  const part = (n: string) => J.parts.find(p => p.name === n)!, g = new THREE.InstancedBufferGeometry, put = <T extends THREE.TypedArray>(n: string, A: new (b: ArrayBuffer, o: number, c: number) => T, size: number, norm: boolean) => { const q = part(n), a = new THREE.BufferAttribute(new A(B, q.offset, q.count), size, norm); if (n === 'b') a.gpuType = THREE.IntType; g.setAttribute(n, a) }
  put('p', Int16Array, 4, true); put('n', Int8Array, 4, true); put('uv', Uint16Array, 2, true); put('b', Uint8Array, 4, false); put('w', Uint8Array, 4, true); { const q = part('i'); g.setIndex(new THREE.BufferAttribute(new Uint16Array(B, q.offset, q.count), 1)) }
  const ids = Object.keys(HOMES), most = ids.length, nb = J.bones.length, wide = nb * 12 + 16
  /** picture of the bones: 12 numbers a bone, then breath (ribs, throat), lids (third, lower) | damp, gape, level of its water, 0 | - | size of the cloth */ const rows = new Float32Array(wide * most), bones = new THREE.DataTexture(rows, wide / 4, most, THREE.RGBAFormat, THREE.FloatType), /** the same one picture earlier */ before = new Float32Array(wide * most), was = new THREE.DataTexture(before, wide / 4, most, THREE.RGBAFormat, THREE.FloatType), who = new THREE.InstancedBufferAttribute(new Float32Array(most), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', who); g.instanceCount = 0
  /** 6,500 triangles over the same points, 2.4 mm beside the fine ones (scripts/croc/far.mjs): from 9 m on, in the mirror and in the shadow */ const gFar = new THREE.InstancedBufferGeometry, whoFar = new THREE.InstancedBufferAttribute(new Float32Array(most), 1).setUsage(THREE.DynamicDrawUsage); for (const n of ['p', 'n', 'uv', 'b', 'w']) gFar.setAttribute(n, g.getAttribute(n)); gFar.setAttribute('iA', whoFar); gFar.instanceCount = 0; { const q = part('far'); gFar.setIndex(new THREE.BufferAttribute(new Uint16Array(B, q.offset, q.count), 1)) }
  const u = { uBones: { value: bones }, uWas: { value: was }, uHalf: { value: new THREE.Vector3(...J.half) }, uC: { value: picture(ctx.renderer, C, 1312, false) }, uN: { value: picture(ctx.renderer, D, 1312, true) }, uMud: { value: 1 } }, all = Object.assign({}, uWater, u)
  const skin = surface({ name: 'croc', vertex: VERTEX(nb), fragment: FRAGMENT, uniforms: all, early: true }); skin.main.fragmentShader = skin.main.fragmentShader.replace(/\}\s*$/, '\n#ifndef DEPTH\n if (uCount == 0. && uMir < .5) o.a = goes(vGo);\n#endif\n}'); const meshes = ctx.frame.add('croc', g, skin, ['depth', 'main']), coarse = ctx.frame.add('croc', gFar, skin, ['depth', 'main', 'mirror', 'cast'])
  // the sky it takes from the ground: W10's cloth, with balls in Astra's order of bones, places in the resting body (x, height, -forward)
  const ball = (b: string, y: number, h: number, r: number, x = 0) => ({ bone: J.bones.indexOf(b), at: [x, h, -y] as [number, number, number], r: r / CLOTH })
  const cloth = contact(ctx, bones, nb, most, [ball('pelvis', -.22, .165, .085), ball('d2', 0, .16, .09), ball('d4', .19, .16, .085), ball('n2', .345, .16, .07), ball('head', .60, .155, .05), ball('t2', -.40, .16, .07), ball('t4', -.60, .13, .055), ball('t7', -.86, .095, .035)], ['L', 'R'].flatMap(q => [ball('foot.' + q, -.18, .013, .05, q === 'L' ? -.19 : .19), ball('hand.' + q, .28, .012, .035, q === 'L' ? -.18 : .18)]), 'croc')
  const W = ctx.world, P3 = new THREE.Vector3; let water: WaterApi | undefined, touch: TouchApi | undefined; void ctx.ready('water').then(w => { water = w?.api as WaterApi | undefined }).catch(() => {}); void ctx.ready('touch').then(t => { touch = t?.api as TouchApi | undefined }).catch(() => {})
  /** height of the water this animal belongs to, lake (1.84 m) or river (0 m): the level that has most of the water deeper than half a metre within 15 m. Pools near the bank lie up to 3 m higher and are never so deep; tried on 2,500 banks of both, none wrong. Lake and river are 67 m apart, M1 looks for banks within 60 m: once for each place is enough */
  const sea = (x: number, z: number) => { const votes = new Map<number, [number, number]>(); for (let r = 0; r < 16; r++) for (let a = 0; a < 6.28; a += .4) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, w = W.water(X, Z); if (w === null || w - W.height(X, Z) < .5) continue; const k = Math.round(w * 50), v = votes.get(k); if (v) v[0] += r + .5; else votes.set(k, [r + .5, w]) } let best: [number, number] | null = null; for (const v of votes.values()) if (!best || v[0] > best[0]) best = v; return best ? best[1] : W.height(x, z) - 9 }
  class Croc {
    body!: Lake; pose!: LakePose; wish: Wish = { action: 'bask' }; level = 0; head = new THREE.Vector3; box = new THREE.Sphere(new THREE.Vector3, 1.45); far = 1e9; mind: Mind; /** tests: a fixed wish, how wet, lids */ hold: { wish?: Wish; damp?: number; lids?: [number, number] } = {}
    private left = 0; private wait = 0; private damp = 0; private down = [true, true, true, true]; private solid: ReturnType<TouchApi['body']> | undefined; readonly row: Float32Array
    constructor(readonly id: string, readonly k: number) { this.row = rows.subarray(k * wide, (k + 1) * wide); this.row[nb * 12 + 12] = CLOTH; this.mind = standIn(ctx, HOMES[id]); const h = HOMES[id], p = h.dry ?? h.out; this.put(p[0], p[1], h.turn) }
    /** set down here; turn 0 looks along -z */ put(x: number, z: number, turn: number) { this.level = sea(x, z); this.body = new Lake({ x, z, turn, level: this.level, height: (x, z) => W.height(x, z), phase: 7 + this.k * 19 }); this.pose = this.body.sample(); this.damp = this.pose.wet; this.down.fill(true); this.show(); before.set(this.row, this.k * wide); was.needsUpdate = true }
    /** 0 its back or eyes are out of the water .. 1 gone */ get under() { return this.pose.wet * Math.min(1, this.pose.depth / .32) }
    step(dt: number) { this.far = Math.hypot(ctx.visitor.position.x - this.pose.x, ctx.visitor.position.z - this.pose.z); this.wait += dt; if (this.far > 80 && this.wait < .1) return      // nobody can see it: ten steps a second are enough
      for (let t = Math.min(this.wait, .25); t > 1e-6;) { if (this.left <= 1e-6) { this.wish = this.hold.wish ?? this.mind(this.pose); this.left = 1 / 8 } const d = Math.min(t, this.left); this.pose = this.body.advance(d, this.wish); this.left -= d; t -= d }
      const dT = this.wait, p = this.pose, events = this.body.drain(); this.wait = 0; if (water) { const deep = p.wet > .98
        // under way with the whole body only snout and chest draw their rings: all five would push the rings of everybody else out of the water's memory of 360
        wake(water, this.id, deep ? { ...p, cuts: p.cuts.filter(c => c.part === 'nose' || c.part === 'chest') } : p, events)
        // the trunk pushes water aside as one broad body. Volume: about .02 square metres under water, .8 to 2.5 litres every 12 cm; the dent below holds 1 to 2 litres (GUESS inside this range). Without it nothing is seen of him beyond 10 m, where the fine picture of the rings ends
        if (deep && p.speed > .15 && p.depth < .1) { const c = p.probes[3]; water.wade(this.id + ':trunk', c[0], c[2], p.speed * 2, .31) } }
      // feet that come down: print, squelch and mud are made by the others
      p.down.forEach((on, i) => { if (on && !this.down[i] && this.far < 40) { const { q, yaw } = this.body.pads[i], hind = i < 2, x = q[0], z = -q[1], y = W.height(x, z), w = W.water(x, z); ctx.events.emit('step', { who: this.id, position: P3.set(x, y, z).clone(), turn: yaw, weight: hind ? 10 : 7, length: hind ? .13 : .085, inWater: w !== null && w > y + .02, foot: hind ? 'croc_foot' : 'croc_hand', side: i % 2 ? 1 : -1 } as any) } this.down[i] = on })
      this.damp = p.wet > .5 && p.eye[1] < this.level + .045 ? Math.min(1, this.damp + dT * 2) : Math.max(0, this.damp - dT / 500); this.show() }
    show() { const p = this.pose, r = this.row, o = nb * 12, l = this.hold.lids ?? p.lids; writeRow(p, r); r[o] = p.air[0]; r[o + 1] = p.air[1]; r[o + 2] = l[0]; r[o + 3] = l[1]; r[o + 4] = this.hold.damp ?? this.damp; r[o + 5] = p.gape * Math.PI / 180; r[o + 6] = this.level; bones.needsUpdate = true; this.head.set(p.eye[0], p.eye[1], p.eye[2]); this.box.center.set(p.x, p.probes[4][1], p.z)
      if (touch && !this.solid) this.solid = touch.body(this.id, 34, RADII.map((_, i) => 'part' + i), ['part6', 'part7', 'part8']); if (this.solid) for (let i = 0; i < RADII.length; i++) { const a = p.probes[i], b = p.probes[i + 1]; this.solid.set(i, a[0], a[1], a[2], b[0], b[1], b[2], RADII[i]) } }
  }
  const list = ids.map((id, k) => new Croc(id, k)); let near = list[0]
  /** at, head and under belong to the one nearest to the visitor (labels, guide) */
  const at = { x: 0, z: 0, turn: 0, /** height of the head: the label */ level: 0 }, head = new THREE.Vector3, api = { at, head, get under() { return near.under }, list, info: J, u, get near() { return near }, get: (id: string) => list.find(c => c.id === id),
    /** another mind: M1's living.think('croc1'), and where its body begins */ think(id: string, mind: Mind, place?: { x: number; z: number; turn: number }) { const c = list.find(c => c.id === id); if (!c) return; c.mind = mind; if (place) c.put(place.x, place.z, place.turn) } }
  const nearest = () => { for (const c of list) { c.far = Math.hypot(ctx.visitor.position.x - c.pose.x, ctx.visitor.position.z - c.pose.z); if (c.far < near.far) near = c } const p = near.pose; at.x = p.x; at.z = p.z; at.turn = p.turn; at.level = p.wet > .5 ? near.level : p.eye[1]; head.copy(near.head) }; nearest(); (window as any).croc = api
  // M1's mind takes over as soon as src/living is there (his line of 24 Dec 22:45); without it the stand-in of mind.ts goes on
  void ctx.ready('living').then(s => { const M = s?.api as { get(id: string): { x: number; z: number; turn: number } | undefined; think(id: string): unknown } | undefined; if (M) for (const c of list) { const o = M.get(c.id); if (o) api.think(c.id, M.think(c.id) as Mind, o) } })
  return { api, update(dt) { if (dt > 0) { before.set(rows); was.needsUpdate = true; for (const c of list) c.step(dt) } nearest() },
    // it moves: never in the shadow of the whole forest that is drawn once; in the mirror only what stands out of the water
    prepare(p) { let n = 0, f = 0, m = 0, open = false; const fine = p.kind === 'shadow' || p.kind === 'mirror' ? 0 : 9 * ctx.camera.zoom; if (p.kind !== 'shadowAll') for (const c of list) { const d = p.eye.distanceTo(c.box.center); if (d > (p.kind === 'shadow' ? 24 : 75) || p.kind !== 'shadow' && !p.frustum.intersectsSphere(c.box) || p.kind === 'mirror' && c.pose.nose[1] < c.level - .02) continue; if (d < fine) (who.array as Float32Array)[n++] = c.k; else (whoFar.array as Float32Array)[f++] = c.k; open ||= c.pose.gape > .2; if (d < 45 && c.pose.wet < .99) cloth.rows[m++] = c.k }
      g.instanceCount = n; gFar.instanceCount = f; who.needsUpdate = whoFar.needsUpdate = true; g.setDrawRange(0, 3 * (open ? J.triangles : J.inner)); gFar.setDrawRange(0, open ? Infinity : 3 * J.farInner); cloth.g.instanceCount = m; cloth.at.needsUpdate = true; for (const [list, k] of [[meshes, n], [coarse, f]] as const) for (const q of list) q.visible = k > 0 && (q.name !== 'croc depth' || ctx.quality.depth) } } satisfies System
}
