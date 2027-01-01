import * as THREE from 'three'
import { LAKE, WINTER } from '../winter/land'
import type { CreateSystem, Ctx, Surfaced } from '../core/types'
import { surface } from '../core/kit'
import { beyond, bodies, uWater, WATER_GLSL, type Chunk } from './bodies'
import { createRings, RINGS_GLSL, uRings } from './rings'
import { createDrops } from './drops'
import { createWet } from './wet'
import { HEAD } from '../core/shared'
import { createFloating } from './floating'
import { createShores, SHORES_GLSL, uShores } from './shores'
import { WIND_GLSL } from '../touch/wind'
import { DANCE_GLSL, uDance } from '../touch/glsl'
import type { TouchApi } from '../touch/api'
import { createMirror, MIRROR_GLSL, uMirror, type Seen } from './mirror'
import { bakeGround } from '../ground/bake'
/* Owner W8. River, pond, puddles.
   bodies.ts  where water is, how open to the wind, where it flows      mirror.ts  the true mirror, only for the part that is seen
   rings.ts   rings (true wave law) and mud clouds                      drops.ts   drops in the air        floating.ts  loose leaves on the water
   shores.ts  sky and dark line of trees where there is no mirror
   here       colour of the water, what feet, bodies and falling drops do (docs/PHYSICS.md)
   What lies under water is darkened and coloured by ground/ (same numbers: waterTake). */
export interface WaterApi { /** a falling drop hits here: strength 0..1 */ drop(x: number, z: number, strength?: number): void; /** something plunges in: strength 0 frog or insect .. 1 body of a heavy animal */ splash(x: number, z: number, strength: number): void
  /** something that is under way in the water: call it as often as you like, the water makes a wave when it has moved on. speed m/s, width m */ wade(who: string, x: number, z: number, speed: number, width: number): void }
/** slopes of small waves, tileable, 1.6 m: many waves in one main direction with whole numbers of crests. r g = slope along u and v (40 / 127 = middle size 1), b = height. The card adds them up once at the start */
function waves(ctx: Ctx): THREE.Texture {
  let s = 7, m = 0, h = 0; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, K = Array.from({ length: 46 }, () => { const k = 3 + Math.floor(22 * r() ** 1.6), a = (r() - .5) * 2.1, x = Math.round(k * Math.cos(a)), z = Math.round(k * Math.sin(a)), l = Math.hypot(x, z) || 1, w = 1 / l ** .9; m += w * w * l * l / 2; h += w * w / 2; return new THREE.Vector4(x, z, w, r() * 6.283) })
  const t = new THREE.WebGLRenderTarget(256, 256, { depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 })
  ctx.frame.full('water', 'uniform vec4 K[46]; uniform vec2 M; void main(){ vec3 s = vec3(0.); for (int i = 0; i < 46; i++) { float f = dot(u, K[i].xy) * 6.2831853 + K[i].w, c = cos(f) * K[i].z; s += vec3(c * K[i].xy, sin(f) * K[i].z); } o = vec4(.5 + s / vec3(M.xx, M.y) * .157, 1.); }', { K: { value: K }, M: { value: new THREE.Vector2(Math.sqrt(m), Math.sqrt(h)) } })(t); ctx.renderer.setRenderTarget(null); return t.texture }
export const create: CreateSystem = async ctx => {
  const B = bodies(ctx); if (!B.chunks.length) return
  let outside: Chunk[] = []; if (ctx.load.has('world/land.bin')) { const l = await ctx.load.bin('world/land', 'first'); if (l.json.flow && l.has('flow')) B.stream(l.json.flow, l.part<Int8Array>('flow')); if (l.json.far && l.has('far')) outside = beyond(ctx, B, l.json.far, l.part<Float32Array>('far')).filter(c => !WINTER || c.z0 < 40) }
  createShores(ctx, (x, z) => B.kind(x, z) === 0 || B.kind(x, z) === 1 ? ctx.world.water(x, z) : null); await bakeGround(ctx); const rings = createRings(ctx, B.flow), drops = createDrops(ctx), mirror = createMirror(ctx), W = ctx.world
  const make = (wide: boolean) => surface({ name: wide ? 'water far' : 'water', defines: wide ? ['WIDE'] : [], blend: true, uniforms: { ...uWater, ...uRings, ...uMirror, ...uShores, ...uDance, uWaves: { value: waves(ctx) } }, vertex: 'in vec3 position;\n#ifdef WIDE\nin vec3 aBed; in vec2 aGo; out vec3 vBed; out vec2 vGo;\n#endif\nvoid place(out vec3 P, out vec3 N){ P = position; N = vec3(0., 1., 0.);\n#ifdef WIDE\nvBed = aBed; vGo = aGo;\n#endif\n}',
    fragment: `${WATER_GLSL}${MIRROR_GLSL}${RINGS_GLSL}${SHORES_GLSL}${WIND_GLSL}${DANCE_GLSL}uniform sampler2D uWaves;
#ifdef WIDE
in vec3 vBed; in vec2 vGo;      // outside of the fine land: height of the bed, open to the wind, river 1 or lake 0; speed of the stream
#endif
    vec2 wave(vec2 x, float s, float a, vec2 go){ vec2 d = vec2(cos(a), sin(a)); mat2 m = mat2(d.x, -d.y, d.y, d.x); vec2 g = texture(uWaves, m * x * s - go * uTime).rg - .498; return vec2(d.x * g.x - d.y * g.y, d.y * g.x + d.x * g.y) * 6.4; }      // slopes of middle size 1
    Surface look(vec3 P, vec3 N){ float bump = micro(P.xz);
#ifdef WIDE
      float d = P.y - vBed.x - bump + .03; if (d < 0.) discard; vec4 L = vec4(P.y, 0., vGo), I = vec4(vBed.yz, min(1., d * 1.2), 0.);
#else
      vec4 L = poolAt(poolUv(P.xz)), I = poolInfo(poolUv(P.xz)); if (abs(L.r - P.y) > .02) discard; float ground = landHeight(P.xz) + bump + L.r - poolSink(L), d = P.y - ground; if (d < 0.) discard;
#endif
      vec3 E = uEye - P; float dist = length(E); vec3 V = E / dist; vec4 n = texture(uNoise, P.xz * .043); float kind = I.g, shore = I.b * 8.;
      // small waves: only where the common wind reaches the water (0.1 to 0.8 m/s over a small pond, up to 1.5 in the open), in patches that run with the gust; dead calm in the lee and near the bank. A breath makes no waves at all (from about .3 m/s here: GUESS, the wind of the forest is a rough model)
      float open = smoothstep(.02, .40, I.r) * smoothstep(0., 2.2, shore), rough = .0006 * uWind * open; if (open > .01) { vec2 W = windAt(P.xz, .4 + 5. * I.r), go = normalize(W + 1e-5) * uTime; float v = length(W) * (.15 + 1.1 * texture(uNoise, P.xz * .021 - go * .011).r + .5 * texture(uNoise, P.xz * vec2(.071, .083) - go * .02).g) * open; rough += .034 * smoothstep(.28, 1.35, v); }
      vec2 s = (wave(P.xz, .62, .527, vec2(.16, 0.)) + .7 * wave(P.xz + n.ba * .6, 1.7, .95, vec2(.30, 0.))) * rough;
      float run = length(L.ba); if (run > .005) { vec2 f = L.ba; float p1 = fract(uTime * .11 + n.r), p2 = fract(p1 + .5), w = abs(p1 * 2. - 1.); vec2 a = P.xz - f * p1 * 9., b = P.xz - f * p2 * 9. + 3.7; vec4 q = mix(texture(uNoise, a * .37), texture(uNoise, b * .37), w), k = mix(texture(uNoise, a * .11), texture(uNoise, b * .11), w); s += ((q.rg - .5) * .040 + (k.ba - .5) * .030) * smoothstep(.02, .22, run); }      // the river: slow boils that drift with the stream
      // even calm water trembles a little (drips, insects, a breath of air): waves of 2 to 25 cm, slopes of a few thousandths (GUESS), in patches. near = distance as the eye sees it: looking closer brings the waves closer. Beyond some metres they are finer than the picture and only spread the light, see mirrored()
      float near = dist * 470. / uMirrorLens, fine = (1. - smoothstep(4., 15., near)) * smoothstep(0., .5, shore) * (.0012 + .0046 * smoothstep(.3, .75, n.b)); if (fine > 0.) s += (wave(P.xz, 1.3, 1.3, vec2(.33, .05)) + .8 * wave(P.xz + n.rg * .3, 2.1, 3.9, vec2(.46, -.07))) * fine;
      vec4 ring = ringsAt(P.xz); s += ring.rg; vec3 low = danceAt(P.xz, E, dist); s += low.xy; float mud = clamp(ring.b, 0., 1.);
      float calm = 1. / (1. + dist * .02); N = normalize(vec3(-s.x, 1., -s.y)); float nv = max(dot(N, V), .02), F = .02 + .98 * pow(1. - nv, 5.); vec3 R = reflect(-V, N); R.y = abs(R.y) + .002; R = normalize(R);
      // mirror
      float blur = rough * 8. * smoothstep(3., 30., near) + low.z * .9; vec4 m = mirrored(P, R, 9., blur); vec3 refl = m.rgb; if (m.a < .99) { vec3 sky = kind > .05 && kind < .95 ? crowns(P, R) : shores(P, R); refl = mix(sky, m.rgb, m.a); }
      // below: way of the bent ray through the water, brown light coming back
      vec3 T = -V; T = refract(-V, vec3(0., 1., 0.), .75); 
#ifdef WIDE
      float deep = d;
#else
      float deep = d > 1.6 ? d : max(0., P.y - landHeight(P.xz + T.xz / max(-T.y, .3) * d) - bump);
#endif
      float way = min(deep, d * 2.5 + .02) / max(-T.y, .35); vec3 take = waterTake(kind) + mud * vec3(16., 19., 24.), pass = exp(-way * take); float gone = pass.g;
      vec3 day = around(P + vec3(0., .3, 0.), vec3(0., 1., 0.)) + uSunColor * (kind > .05 || mud > .02 ? sunAt(P, vec3(0., 1., 0.), 3.) : .5) * uSun.y * .32; vec3 back = mix(mix(vec3(.0125, .0074, .0023), vec3(.100, .077, .050), smoothstep(.2, 1., kind)), vec3(.115, .088, .058), mud) * day; if (uSnow.x > .5) back = mix(vec3(.0065, .0125, .0135), vec3(.05, .045, .038), mud) * day;
      vec3 body = (1. - F) * back * (1. - pass);
      // skin of pollen and dust: only where nothing moves, near the bank, in drawn-out flakes
      float lee = (1. - smoothstep(.0, .35, I.r)) * exp(-shore * .55) * (1. - smoothstep(.5, .9, kind)) * (kind > .2 ? .45 : 1.), film = 0.; if (lee > .02) { vec4 n2 = texture(uNoise, P.xz * .19 + n.rg * .3); film = smoothstep(.70 - .26 * lee, .95 - .24 * lee, n2.r * .62 + n.g * .5) * lee * smoothstep(0., .05, d) * .62 * smoothstep(.30, .55, n2.a + .25 * n2.g) * (1. - clamp(length(s) * 14., 0., 1.)); }
      F *= 1. - .75 * film; vec3 dust = vec3(.21, .185, .055) * day * film * .5;
      // the sun itself on the water: the same sum as in lit(), but its shadow is asked only where there is a glint at all. lit() gets a normal that looks away from the sun, so it leaves this out
      vec3 nx = dFdx(N), ny = dFdy(N), H = normalize(V + uSun), glint = vec3(0.); float a2 = min(1., 2.44e-4 + min(.5 * (dot(nx, nx) + dot(ny, ny)), .18)), nh = max(dot(N, H), 0.), lh = max(dot(uSun, H), 0.), b = nh * nh * (a2 - 1.) + 1., sp = min(a2 / (b * b * max(.1, lh * lh) * (sqrt(a2) * 4. + 2.)), 40.) * (.04 + .96 * pow(1. - lh, 5.)) * max(dot(N, uSun), 0.) * .318; if (sp > .00002) glint = uSunColor * sp * sunAt(P, N, 1.6);
      float cover = 1. - (1. - F) * gone * (1. - film * .5); Surface S = plain(vec3(0.), normalize(vec3(-uSun.x, 0., -uSun.z)), .125); S.ao = 0.; if (uSnow.x > .5) { vec4 i0 = texture(uNoise, P.xz * .19), i1 = texture(uNoise, P.xz * .83 + .2), i2 = texture(uNoise, P.xz * 4.1); float reach = .25 + 2.9 * smoothstep(.25, .80, i0.r * .75 + i1.g * .25), rim = reach - shore + (i1.r - .5) * .35, on = smoothstep(.0, .05, rim); if (on > 0.) { float white = smoothstep(.12, .75, rim + (i1.b - .5) * .8 + (i2.g - .5) * .2); Surface c_ = plain(mix(vec3(.10, .15, .17), FRESH * .94, white), normalize(vec3((i2.rg - .5) * (.05 + .22 * white), 1.).xzy), mix(.16, .80, white)); if (on >= 1.) return c_; if (texture(uNoise, P.xz * 17.).r < on) return c_; } }
      float edge = smoothstep(0., .010, d); S.alpha = max(cover, .004); S.glow = (F * refl + body + dust) / S.alpha + glint; S.alpha *= edge; return S; }` }), water = make(false)
  // all water is ONE mesh and always drawn whole: what is hidden costs next to nothing (the depth is known before), and nothing can come late. Only for the mirror it is asked on the card which squares are seen: a square draws itself now and then with no colour at all, the answer to "was anything of you left?" comes one or two pictures later
  const gl = ctx.renderer.getContext() as WebGL2RenderingContext, F = new THREE.Frustum, M = new THREE.Matrix4, box = new THREE.Box3, PLACE = 'in vec3 position; void place(out vec3 P, out vec3 N){ P = position; N = vec3(0., 1., 0.); }'
  const total = B.chunks.reduce((n, c) => n + c.position.length, 0), all = new Float32Array(total), corner = new THREE.BufferAttribute(all, 3), sheet = new THREE.BufferGeometry().setAttribute('position', corner)
  ctx.frame.add('water', sheet, water, ['blend'], 0)
  // where the fine land ends river and lake go on: one more mesh, coarse, same water
  const flat = (f: (c: Chunk) => number[], n: number) => new THREE.BufferAttribute(new Float32Array(outside.flatMap(f)), n), rest = flat(c => c.position, 3); if (outside.length) ctx.frame.add('water', new THREE.BufferGeometry().setAttribute('position', rest).setAttribute('aBed', flat(c => c.wide!.bed, 3)).setAttribute('aGo', flat(c => c.wide!.go, 2)), make(true), ['blend'], 0)
  const blind = new THREE.RawShaderMaterial({ name: 'water asks', glslVersion: THREE.GLSL3, uniforms: Object.create(ctx.shared), depthWrite: false, colorWrite: false, transparent: true, side: THREE.DoubleSide, vertexShader: `${HEAD}${PLACE} void main(){ vec3 P, N; place(P, N); gl_Position = VP * vec4(P, 1.); }`, fragmentShader: `${HEAD}out vec4 o; void main(){ o = vec4(0.); }` }), asks = { name: 'water asks', main: blind, depth: blind, mirror: blind, cast: blind, early: false } as Surfaced
  let count = 0, end = 0, past = 0; const pieces = [...B.chunks, ...outside].map((c, nr) => { const many = c.position.length / 3; let from = past / 3; if (c.wide) past += c.position.length; else { from = end / 3; all.set(c.position, end); end += c.position.length } const g = new THREE.BufferGeometry().setAttribute('position', c.wide ? rest : corner); g.setDrawRange(from, many)
    const m = ctx.frame.add('water', g, asks, ['blend'], 1)[0], p = { c, m, nr, next: [] as { inView: boolean; seen: boolean }[], due: 0, seen: false, inView: false, asked: null as WebGLQuery | null, open: false, free: null as WebGLQuery | null }, was = m.onBeforeRender
    m.onBeforeRender = (...a) => { was.apply(m, a); if (!p.asked) { p.asked = p.free ?? gl.createQuery(); p.free = null; gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, p.asked!); p.open = true } }; m.onAfterRender = () => { if (p.open) { gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE); p.open = false } }; m.visible = false; return p })
  for (const p of pieces) if (!p.c.small) for (const q of pieces) if (q !== p && !q.c.small && Math.abs(q.c.level - p.c.level) < .02 && q.c.x0 < p.c.x1 + 1 && q.c.x1 > p.c.x0 - 1 && q.c.z0 < p.c.z1 + 1 && q.c.z1 > p.c.z0 - 1) p.next.push(q)
  // what touches the water: one dent when it goes in, spray by weight and speed, a smaller dent and drips when it comes out, mud from the bottom, leaves pushed aside
  const e = ctx.events, deep = (x: number, z: number) => { const l = B.level(x, z); return l < -90 ? 0 : l - W.height(x, z) }, leaves = createFloating(ctx, B), rnd = Math.random
  const spray = (x: number, z: number, n: number, high: number, wide: number, delay = 0) => { const y = B.level(x, z); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, h = high * (.15 + .85 * rnd() ** 2), up = Math.sqrt(2 * 9.81 * h), out = up * (.25 + .55 * rnd()), r = .0010 + (high > .3 ? .0110 : .0050) * rnd() ** 3.5, [t, X, Z] = drops.throw(x + Math.cos(a) * wide, y, z + Math.sin(a) * wide, Math.cos(a) * out, up, Math.sin(a) * out, r, y, delay); if (i % (n > 60 ? 6 : 3) === 0 && deep(X, Z) > .004) rings.ring(X, Z, 0, .25 + 180 * r, t) } }
  const drip = (x: number, z: number, n: number, high: number, wide: number, from: number, long: number) => { const y = B.level(x, z); if (touch?.bits) { for (let i = 0; i < n; i++) touch.bits.drip(x + (rnd() - .5) * wide, y + high * (.3 + .7 * rnd()), z + (rnd() - .5) * wide, 2.6 + 1.8 * rnd(), from + (i / n) ** 1.6 * long); return } for (let i = 0; i < n; i++) { const f = (i / n) ** 1.6, [t, X, Z] = drops.throw(x + (rnd() - .5) * wide, y + high * (.3 + .7 * rnd()), z + (rnd() - .5) * wide, 0, 0, 0, .0015 + .0012 * rnd(), y, from + f * long); if (deep(X, Z) > .004) rings.ring(X, Z, 0, .5 + .4 * rnd(), t) } }
  const plunge = (x: number, z: number, s: number) => { if (s < .15) { rings.ring(x, z, 0, 1 + 8 * s); spray(x, z, 3, .05, .005) } else if (s < .6) { rings.ring(x, z, 1, .5 + 1.2 * s); spray(x, z, 6 + 40 * s | 0, .1 + .5 * s, .05) } else { rings.ring(x, z, 2, s); rings.ring(x, z, 1, 1.2, .1); spray(x, z, 70 * s | 0, .3 + .8 * s, .25) } leaves.push(x, z, .10 + 1.1 * s, .03 + .4 * s) }
  // part of a falling tree meets the water (energy in J): rings and leaves are mine, the drops are thrown by touch/
  e.on('timber', t => { if (t.kind !== 'splash') return; const { x, z } = t.position, s = Math.min(1, .25 + Math.sqrt(Math.max(0, t.energy) / 4000)); if (deep(x, z) <= .01) return; rings.ring(x, z, 2, s); rings.ring(x, z, 1, 1, .12); leaves.push(x, z, .5 + s, .3 * s) })
  let foot = [0, 0, -9]; e.on('splash', s => { if (ctx.time - foot[2] < .05 && Math.hypot(s.position.x - foot[0], s.position.z - foot[1]) < 1) return; if (deep(s.position.x, s.position.z) > 0) plunge(s.position.x, s.position.z, s.strength) })
  e.on('step', s => { const x = s.position.x, z = s.position.z, d = deep(x, z); if (d <= .005) return; foot = [x, z, ctx.time]
    // the visitor deeper than the thighs, or swimming: legs and arms work under the surface, so a soft ring and hardly a drop, and no dent of a falling sole
    if (s.who === 'visitor' && (s.foot === 'swim' || d > .6)) { rings.ring(x, z, 1, .25 + .15 * Math.random()); if (s.foot === 'swim') spray(x, z, 2, .03, .12); leaves.push(x, z, .5, .08); return }
    const heavy = s.length > .36, hard = Math.min(1, Math.sqrt(s.weight / (heavy ? 3500 : 90))), wet = Math.min(1, d / (.45 * s.length)), push = Math.min(1, d / (heavy ? .5 : .28)), k = (.35 + .65 * hard) * wet * (heavy ? .75 + 2.2 * push : .8 + 1.2 * push)      // the deeper the foot goes, the more water it moves: 3 t in half a metre about 130 l; how much of it turns into waves is a GUESS
    rings.ring(x, z, heavy ? 2 : 1, k); if (heavy) rings.ring(x, z, 1, 1.6 * wet, .12); spray(x, z, (heavy ? 30 + 110 * hard : 7 + 11 * hard) * wet | 0, (heavy ? .22 + .45 * hard : .09 + .10 * hard) * (.5 + .5 * wet), s.length * .32)
    // the foot leaves again: a smaller dent, drips from the lifted foot on the way forward
    const out = heavy ? 1.5 : .62, go = heavy ? .7 : .28, X = x - Math.sin(s.turn) * go, Z = z - Math.cos(s.turn) * go; rings.ring(x, z, heavy ? 2 : 1, k * .38, out); if (deep(X, Z) > .005) drip(X, Z, heavy ? 16 : 6, heavy ? .5 : .13, s.length * .6, out + .06, heavy ? 1.6 : .7)
    leaves.push(x, z, s.length * (heavy ? 2.6 : 1.9), s.length * .55 * wet); if (!touch && d < 1.2) { const m = Math.min(1, .30 + .5 * hard + (heavy ? .25 : 0)); rings.mud(x, z, m); rings.mud(x + Math.sin(s.turn) * .12, z + Math.cos(s.turn) * .12, m * .6) } })
  // the common touch interface (touch/): drops that fall from leaves, crowns and bodies arrive as 'drop', the ground tells how deep a foot sank and how much it stirred up as 'tread'
  const wet = ctx.query.get('wet') === 'off' ? null : createWet(ctx, rings, B)
  let touch: TouchApi | null = null; void ctx.ready('touch').then(t => { touch = (t?.api as TouchApi | undefined) ?? null }).catch(() => {})
  e.on('drop', d => { if (d.on !== 'water' || deep(d.position.x, d.position.z) < .003) return; const m = d.mm / 4; rings.ring(d.position.x, d.position.z, 0, Math.min(1.8, m * m * Math.min(1, d.speed / 6) * 1.1 + .08)) })
  e.on('tread', t => { const x = t.position.x, z = t.position.z, d = deep(x, z); if (d <= .005 || d > 1.2) return; const m = Math.min(1, .12 + 3.2 * t.sink + (t.weight > 300 ? .3 : .08)); rings.mud(x, z, m); rings.mud(x + Math.sin(t.turn) * t.length * .45, z + Math.cos(t.turn) * t.length * .45, m * .6) })
  let owed = 0, few = 1; const cell = 1.3, hash = (i: number, j: number, k: number) => { const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return v - Math.floor(v) }, look = new THREE.Vector3, trail = new Map<string, [number, number, number]>()
  const api: WaterApi = { drop: (x, z, s = .5) => rings.ring(x, z, 0, .5 + s), splash: plunge, wade(who, x, z, v, w) { if (v < .1 || deep(x, z) < .02) return; const l = trail.get(who), far = l ? Math.hypot(x - l[0], z - l[1]) : 9; if (far < Math.max(.05, w * .4)) return; trail.set(who, [x, z, ctx.time]); rings.ring(x, z, w > .3 ? 2 : 1, Math.min(1, v * .5) * Math.min(1, w / (w > .3 ? .6 : .12)) * .5); leaves.push(x, z, w * .8 + .1, w * .3) } }
  return { api,
    update(dt) { wet?.update(dt); const near = pieces.some(p => p.inView && p.seen); leaves.move(dt, near); ctx.camera.getWorldDirection(look); look.y = 0; look.normalize()
      // a fish takes something from the surface, now and then, only in deep still or running water in front of the visitor (gar, bowfin, paddlefish: KNOWN from Hell Creek; how often: GUESS)
      if (near && dt > 0 && few && rnd() < dt / 7) { const p = ctx.camera.position, a = Math.atan2(look.x, look.z) + (rnd() - .5) * 1.1, q = rnd() < .5 ? 5 + 4 * rnd() : 11 + 22 * rnd(), x = p.x + Math.sin(a) * q, z = p.z + Math.cos(a) * q; if (deep(x, z) > .5) { if (q < 10) { rings.ring(x, z, 1, .22 + .25 * rnd()); rings.ring(x, z, 0, 1.4, .05) } else rings.ring(x, z, 2, .07 + .08 * rnd()); leaves.push(x, z, .3, .04) } }
      if (!near || !few || touch) return; owed += dt * 16; while (owed > 1) { owed--; const a = rnd() * 6.283, q = 8 * Math.sqrt(rnd()), i = Math.floor((ctx.camera.position.x + look.x * 5 + q * Math.cos(a)) / cell), j = Math.floor((ctx.camera.position.z + look.z * 5 + q * Math.sin(a)) / cell), x = (i + hash(i, j, 1)) * cell, z = (j + hash(i, j, 2)) * cell; if (deep(x, z) > .004 && W.ground(x, z).sky < .3 + .7 * rnd() && hash(i, j, 3) > .35) { const f = hash(i, j, 4); rings.ring(x, z, 0, .55 + .75 * f, drops.fall(x, B.level(x, z), z, 5, 6.2 + 1.8 * f, .0016 + .0010 * f)) } } },
    before() { const c = ctx.camera; F.setFromProjectionMatrix(M.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); const seen: Seen[] = []; count++
      for (const p of pieces) { const q = p.c; if (p.asked && !p.open && gl.getQueryParameter(p.asked, gl.QUERY_RESULT_AVAILABLE)) { p.seen = !!gl.getQueryParameter(p.asked, gl.QUERY_RESULT); p.free = p.asked; p.asked = null }
        box.min.set(q.x0, q.level - .01, q.z0); box.max.set(q.x1, q.level + .01, q.z1); const far = Math.hypot(Math.max(q.x0 - c.position.x, 0, c.position.x - q.x1), Math.max(q.z0 - c.position.z, 0, c.position.z - q.z1)), v = c.position.y > q.level && far < (q.small ? 45 : 400) && F.intersectsBox(box); if (v && !p.inView) { p.seen = true; p.due = count + p.nr % 4 } p.inView = v; const ask = v && !p.asked && count >= p.due; p.m.visible = ask; if (ask) p.due = count + (p.seen ? 11 + p.nr % 3 : 1) }
      // the mirror also reaches over the squares beside a seen one: they may come out from behind the bank in the next picture. "Hidden" squares are asked again at once, seen ones every 12th picture
      for (const p of pieces) if (p.inView && (p.seen || p.next.some(q => q.inView && q.seen))) seen.push(p.c)
      leaves.show(seen.length > 0); drops.show(); if (seen.length) rings.draw(); /* the ice of the lake, only round him: he sees himself in it, and whoever stands before him */ if (WINTER) { const p = c.position, x0 = Math.max(LAKE.x0, p.x - 13), x1 = Math.min(LAKE.x1, p.x + 13), z0 = Math.max(LAKE.z0, p.z - 13), z1 = Math.min(LAKE.z1, p.z + 13); if (x1 > x0 && z1 > z0) { box.min.set(x0, LAKE.ice - .01, z0); box.max.set(x1, LAKE.ice + .01, z1); if (F.intersectsBox(box)) seen.push({ x0, x1, z0, z1, level: LAKE.ice }) } } mirror.draw(ctx.quality.mirror ? seen : [], WINTER && seen.length > 0 && seen[seen.length - 1].level === LAKE.ice) },
    quality(q) { few = q.effects; leaves.many(q.effects === 2 ? 1 : .25) } }
}
