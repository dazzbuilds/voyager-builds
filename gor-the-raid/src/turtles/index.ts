import * as THREE from 'three'
import type { CreateSystem, System } from '../core/types'
import { surface } from '../core/kit'
import { Card } from '../animals/pics'
import { moving } from '../small/glint'
import { uWater, WATER_GLSL } from '../water/bodies'
import type { WaterApi } from '../water'
/* Owner L4: five Saxochelys gilberti on their log in the lake (log P_log_log_1 at 2.5, 85.5; docs/facts_pond.md). They lie in the sun, lift and lower the head, look about, one or two stretch a hind leg;
   when a visitor comes too near or the hunter comes, one after the other slides into the water ('splash' for water/ and sound/). They do not come back during the walk (living river turtles stay under for a long time, RELATIVE).
   Files public/turtles, made by scripts/pond/web2.py. Everything keeps the axes of the film body (z up); only the bones carry the turn into the walk. Bones are one small picture, one row per animal.
   wet: a place is wet where its order of drying is above the number of its animal; after the water everything is wet. */
interface Who { scale: number; dry: number; near: number; far: number; slide: { wet: number; hit: [number, number, number]; speed: number; frames: number } }
interface Info { points: number; near: number; far: number; half: [number, number, number]; bones: string[]; parent: number[]; who: Who[]; keys: Record<string, number[]>; at: [number, number, number]; parts: { name: string; offset: number; count: number; type: string }[] }
const VERTEX = (nb: number, n: number) => /* glsl */`
in vec4 p, n; in uvec2 uv; in uvec4 b; in vec4 w; uniform highp sampler2D uBones; uniform vec3 uHalf; uniform float uBig[${n}], uOwn[${n}]; out vec4 vT, vPaint; out vec3 vA, vB, vC; flat out ivec2 vKind; flat out float vOwn;
void place(out vec3 P, out vec3 N){ int id = int(p.w * 32767. + .5), who = id >> 3; vec4 r = vec4(0.), s = vec4(0.), t = vec4(0.);
  for (int k = 0; k < 4; k++) { float g = w[k]; if (g > 0.) { int x = int(b[k]) * 3; r += g * texelFetch(uBones, ivec2(x, who), 0); s += g * texelFetch(uBones, ivec2(x + 1, who), 0); t += g * texelFetch(uBones, ivec2(x + 2, who), 0); } }
  vec4 q = vec4(p.xyz * uHalf * uBig[who], 1.); P = vec3(dot(r, q), dot(s, q), dot(t, q)); mat3 A = transpose(mat3(r.xyz, s.xyz, t.xyz)); N = A * n.xyz; vA = A[0]; vB = A[1]; vC = A[2]; vKind = ivec2(id & 7, who); vOwn = uOwn[who]; if (uOwn[who] < 0.) gone = true;
  vT = vec4(vec2(uv) / 65535., n.w, 0.); vPaint = vec4(float(uv.x >> 8u), float(uv.x & 255u), float(uv.y >> 8u), float(uv.y & 255u)) / 255.; }`
const FRAGMENT = (n: number) => /* glsl */`${WATER_GLSL}
in vec4 vT, vPaint; in vec3 vA, vB, vC; flat in ivec2 vKind; flat in float vOwn; uniform mediump sampler2DArray uC, uN; uniform float uLevel, uDry[${n}];
/** under water: light is taken away and coloured on the way down as ground/ does it, and nothing shines */
void sunk(inout Surface s, vec3 P, float d){ vec3 take = waterTake(poolInfo(poolUv(P.xz)).g); s.color *= exp(-d * take * 1.15) * exp(-d * (take - take.g) * 1.25) * mix(1., .75, smoothstep(0., .03, d)); s.ao *= exp(-d * take.g * 1.6) * mix(1., .35, smoothstep(0., .02, d)); s.wet = 0.; s.rough = 1.; s.normal = normalize(mix(s.normal, vec3(0., 1., 0.), .25)); }
Surface look(vec3 P, vec3 N){ float h = P.y - uLevel;
  if (uMir > .5 && h < 0.) discard;
  vec4 C = vPaint; float seam = 0.; if (vKind.x == 0) { vec3 at = vec3(vT.xy, float(vKind.y)); at.y = 1. - at.y; C = texture(uC, at, -.3); vec4 D = texture(uN, at, -.3); vec3 m = normalize(D.xyz * 2. - 1.); N = normalize(vA * m.x + vB * m.y + vC * m.z); seam = D.a; }
  float dry = uDry[vKind.y], e = C.a * 1.3 - dry, wet = max(smoothstep(-.035, .045, e), smoothstep(.02, .0, h)), rim = smoothstep(-.13, -.02, e) * (1. - wet); vec3 c = C.rgb * C.rgb, soaked = pow(c, vec3(1.34)) * vec3(.80, .77, .70); c = mix(mix(c, soaked, .45 * rim), soaked * 2., wet);
  Surface s = plain(c, N, .74); s.wet = wet; s.ao = clamp(vT.z, 0., 1.) * (1. - .5 * seam); if (h < 0.) sunk(s, P, -h); return s; }`
const D2 = Math.PI / 180
export const create: CreateSystem = async ctx => {
  // only where their log really lies (land of 24 Dec 12:24 or later)
  let log = false; const L = ctx.world.places; ctx.world.near(2.5, 85.5, 1, i => { if (L.kinds[L.kind[i]] === 'P_log_log_1' && Math.hypot(L.x[i] - 2.5, L.z[i] - 85.5) < .03) log = true }); if (!log) return
  const base = 'turtles/turtles', image = async (n: string) => createImageBitmap(await (await fetch(`${base}_${n}.webp`)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
  const [J, B, C, N] = await Promise.all([fetch(base + '.json').then(r => r.json() as Promise<Info>), fetch(base + '.bin').then(r => r.arrayBuffer()), image('C'), image('N')])
  const n = J.who.length, nb = J.bones.length, part = (k: string) => J.parts.find(p => p.name === k)!, f32 = (k: string) => new Float32Array(B, part(k).offset, part(k).count)
  const body = (index: string) => { const g = new THREE.BufferGeometry; for (const [k, a] of Object.entries(attrs)) g.setAttribute(k, a); const q = part(index); g.setIndex(new THREE.BufferAttribute(new Uint16Array(B, q.offset, q.count), 1)); return g }
  const attr = <T extends THREE.TypedArray>(k: string, A: new (b: ArrayBuffer, o: number, c: number) => T, size: number, norm: boolean) => { const q = part(k), a = new THREE.BufferAttribute(new A(B, q.offset, q.count), size, norm); if (!norm) a.gpuType = THREE.IntType; return a }
  const attrs = { p: attr('p', Int16Array, 4, true), n: attr('n', Int8Array, 4, true), uv: attr('uv', Uint16Array, 2, false), b: attr('b', Uint8Array, 4, false), w: attr('w', Uint8Array, 4, true) }
  const card = new Card(ctx.renderer), layers = J.who.map((_, i) => ({ part: [i * C.height, 0, C.height, C.height] as [number, number, number, number] })), S = C.height, pictures = [C, N].map(i => card.make(i, S, S, layers, 'plain')[0]); C.close(); N.close()
  const data = new Float32Array(nb * 3 * 4 * n), bones = new THREE.DataTexture(data, nb * 3, n, THREE.RGBAFormat, THREE.FloatType); bones.needsUpdate = true
  const own = J.who.map(() => 0), dry = J.who.map(q => q.dry), u = { uBones: { value: bones }, uHalf: { value: new THREE.Vector3(...J.half) }, uBig: { value: J.who.map(q => q.scale) }, uOwn: { value: own }, uDry: { value: dry }, uC: { value: pictures[0] }, uN: { value: pictures[1] }, uLevel: { value: 1.843 } }
  const skin = surface({ name: 'turtles', vertex: VERTEX(nb, n), fragment: FRAGMENT(n), uniforms: Object.assign({}, uWater, u), early: true }); moving(skin.main)
  const near = ctx.frame.add('turtles', body('near'), skin, ['depth', 'main']), far = ctx.frame.add('turtles', body('far'), skin, ['depth', 'main', 'mirror', 'cast'])
  // ---- poses: angles of the bones (degrees x, y, z, shift) -> places. Same order of turning as in the film body: z, x, y
  const joints = f32('J'), key = (i: number, k: string) => ('abcde'[i] + '_' + k) in J.keys ? f32('abcde'[i] + '_' + k) : null, M = new Float64Array(nb * 12), P = new Float32Array(nb * 6)
  const solve = (i: number, at: ArrayLike<number>) => { for (let b = 0; b < nb; b++) {
    const o = b * 6, jx = joints[(i * nb + b) * 3], jy = joints[(i * nb + b) * 3 + 1], jz = joints[(i * nb + b) * 3 + 2], cx = Math.cos(P[o] * D2), sx = Math.sin(P[o] * D2), cy = Math.cos(P[o + 1] * D2), sy = Math.sin(P[o + 1] * D2), cz = Math.cos(P[o + 2] * D2), sz = Math.sin(P[o + 2] * D2)
    const a = [cz * cy - sz * sx * sy, -sz * cx, cz * sy + sz * sx * cy, sz * cy + cz * sx * sy, cz * cx, sz * sy - cz * sx * cy, -cx * sy, sx, cx * cy], t = [jx - a[0] * jx - a[1] * jy - a[2] * jz + P[o + 3], jy - a[3] * jx - a[4] * jy - a[5] * jz + P[o + 4], jz - a[6] * jx - a[7] * jy - a[8] * jz + P[o + 5]]
    const up = J.parent[b], G = up < 0 ? at : M, g = up < 0 ? 0 : up * 12, m = b * 12
    for (let r = 0; r < 3; r++) { const x = G[g + r * 4], y = G[g + r * 4 + 1], z = G[g + r * 4 + 2]; for (let c = 0; c < 3; c++) M[m + r * 4 + c] = x * a[c] + y * a[c + 3] + z * a[c + 6]; M[m + r * 4 + 3] = x * t[0] + y * t[1] + z * t[2] + G[g + r * 4 + 3] }
    const d = (i * nb * 3 + b * 3) * 4; for (let c = 0; c < 4; c++) { data[d + c] = M[m + c]; data[d + 4 + c] = M[m + 8 + c]; data[d + 8 + c] = -M[m + 4 + c] } data[d + 3] += J.at[0]; data[d + 7] += J.at[1]; data[d + 11] += J.at[2] } bones.needsUpdate = true }
  const rnd = Math.random, ease = (x: number) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x) }
  // how near the visitor may come (m): the small ones go first, the old female stays longest (living river turtles: 6.6 to 14 m, RELATIVE; who when: GUESS). c, b, e lie alone, d lies on a
  const LEAVE = [9.4, 11.4, 11.0, 11.8, 12.2], NECK = J.bones.map((b, i) => /^(n\d|head)$/.test(b) ? i : -1).filter(i => i >= 0), LEG = J.bones.map((b, i) => /^(fem|tib|foot|z[abc])\./.test(b) ? i : -1).filter(i => i >= 0)
  const T = J.who.map((q, i) => { const s = f32('abcde'[i] + '_slide'); return { i, name: 'abcde'[i], q, slide: s, keys: Object.fromEntries(['rest', 'low', 'high', 'legmid', 'leg', 'push1', 'push2'].map(k => [k, key(i, k)])) as Record<string, Float32Array | null>, x: J.at[0] + s[3], y: J.at[1] + s[11], z: J.at[2] - s[7],
    /** height of the head -1 .. 1, turned to the side in degrees */ up: 0, side: 0, upTo: 0, sideTo: 0, speed: .8, next: 1 + 7 * rnd(), leg: 0, legTo: 0, legNext: 14 + 30 * rnd(), go: Infinity, t: -1, wet: false, gone: false, still: false } })
  let water: WaterApi | undefined, fear = 0, clock = 0, first = true; void ctx.ready('water').then(w => { water = w?.api as WaterApi | undefined }).catch(() => {})
  const box = new THREE.Sphere(new THREE.Vector3(2.5, 1.95, 85.3), 2.6), run = (t: typeof T[0], wait: number) => { if (t.t < 0 && !t.gone) t.go = Math.min(t.go, clock + wait) }, all = (long: number) => { for (const t of T) run(t, .2 + long * rnd()) }
  // the hunter at the lake, or anything heavy that steps near: all go
  ctx.events.on('trex1' as any, (e: any) => { if (e.state === 'there' || e.state === 'walk') all(2.6) }); ctx.events.on('step', e => { if (e.who !== 'visitor' && e.weight > 300 && Math.hypot(e.position.x - 2.5, e.position.z - 85.5) < 40) all(2.2) })
  const pose = (t: typeof T[0]) => { const K = t.keys, r = K.rest!; P.set(r)
    const h = Math.max(-1, Math.min(1, t.up)), to = h > 0 ? K.high! : K.low!; for (const b of NECK) for (let c = 0; c < 6; c++) P[b * 6 + c] += (to[b * 6 + c] - r[b * 6 + c]) * Math.abs(h); for (const [k, b] of NECK.entries()) P[b * 6 + 2] += t.side * (k < 1 ? .08 : k < 5 ? .13 : .40)
    if (K.leg && t.leg > 0) { const g = ease(t.leg), a = g < .5 ? r : K.legmid!, b2 = g < .5 ? K.legmid! : K.leg, f = g < .5 ? g * 2 : g * 2 - 1; for (const b of LEG) for (let c = 0; c < 6; c++) P[b * 6 + c] = a[b * 6 + c] + (b2[b * 6 + c] - a[b * 6 + c]) * f }
    if (t.t < 0) return solve(t.i, t.slide)
    const beat = .5 + .5 * Math.sin(t.t * (t.wet ? 13 : 21) + t.i), on = ease(t.t / .16); for (let k = 0; k < P.length; k++) P[k] += (K.push1![k] * (1 - beat) + K.push2![k] * beat - P[k]) * on
    const f = Math.min(t.t * 30, t.q.slide.frames - 1.001), a = Math.floor(f), g = f - a, at = new Float32Array(12); for (let k = 0; k < 12; k++) at[k] = t.slide[a * 12 + k] * (1 - g) + t.slide[(a + 1) * 12 + k] * g; solve(t.i, at) }
  const api = { /** tests; calm: nobody frightens them */ T, u, calm: false, pose: (i: number, up: number, side: number, leg: number) => { Object.assign(T[i], { up, upTo: up, side, sideTo: side, leg, legTo: leg, next: 1e9, legNext: 1e9 }); pose(T[i]) }, get left() { return T.filter(t => !t.gone).length }, scare: (i = -1) => { if (i < 0) all(2.5); else run(T[i], 0) }, info: { near: J.near / 3, far: J.far / 3, get MB() { return { pictures: +(card.bytes / 1e6).toFixed(2), points: +(J.parts.filter(p => ['p', 'n', 'uv', 'b', 'w', 'near', 'far'].includes(p.name)).reduce((s, p) => s + p.count * (/16/.test(p.type) ? 2 : 1), 0) / 1e6).toFixed(2) } } } }
  ;(window as any).turtles = api
  return { api,
    update(dt) { const v = ctx.visitor, away = Math.hypot(v.position.x - 2.5, v.position.z - 85.5); clock += dt; if (first) { first = false; for (const t of T) pose(t); return } if ((away > 70 && !T.some(t => t.t >= 0 || t.go < Infinity)) || !api.left) return
      const px = ctx.frame.height * ctx.camera.zoom / (2 * Math.tan((ctx.camera as THREE.PerspectiveCamera).fov * D2 / 2) * Math.max(3, away)); fear = Math.max(0, fear - dt * .1); if (api.calm) fear = 0; else if (away < 16.5 || (v.noise > .7 && away < 24)) fear = Math.max(fear, Math.min(1, (17 - away) / 3 + (v.noise > .7 ? .6 : 0)))
      for (const t of T) { if (t.gone) continue; const far_ = Math.hypot(v.position.x - t.x, v.position.z - t.z), reach = LEAVE[t.i] * (1 + .4 * ease((v.noise - .75) / .25)) * (.74 + .26 * ease((v.speed - .55) / .3)) /* who comes slowly or stands is let nearer, 7 to 9 m, inside the range above (how much: GUESS; N1) */
        if (t.t < 0) { if (far_ < reach && !api.calm) run(t, .15 + .9 * rnd())
          if (clock >= t.go && !(t.name === 'a' && T[3].t < .9 && !T[3].gone)) { t.t = 0; dry[t.i] = t.q.dry; for (const o of T) if (o !== t && rnd() < .55 && Math.hypot(o.x - t.x, o.z - t.z) < 1.3 && o.name !== 'a') run(o, .5 + 2 * rnd()) } else if (clock >= t.go) run(T[3], 0) }
        if (t.t >= 0) { const was = t.t; t.t += dt; const s = t.q.slide; if (was < s.wet && t.t >= s.wet) { t.wet = true; dry[t.i] = -.1; const at = new THREE.Vector3(J.at[0] + s.hit[0], u.uLevel.value, J.at[2] - s.hit[1]), big = .07 + .28 * t.q.scale ** 2; ctx.events.emit('splash', { position: at, strength: Math.min(.55, big), who: 'turtle', kg: 3 * t.q.scale ** 3 } as any) }
          if (t.wet && t.t < s.wet + .9) { const k = Math.min(s.frames - 1, Math.floor(t.t * 30)) * 12; water?.wade('turtle ' + t.name, J.at[0] + t.slide[k + 3], J.at[2] - t.slide[k + 7], .5, .14) }
          if (t.t > Math.min(s.wet + (t.name === 'e' ? .9 : 1.4), (s.frames - 1) / 30)) { t.gone = true; own[t.i] = -1; continue } own[t.i] = Math.min(12, .012 * px); pose(t); continue }
        // the head: slow, with long rests; when something comes near all look up and hold still
        const alert = fear > .25; t.next -= dt; if (alert && !t.still) { t.still = true; t.next = .2 + 1.1 * rnd(); } if (!alert) t.still = false
        if (t.next < 0) { if (t.still) { t.upTo = .75 + .25 * rnd(); const s = t.slide, dx = v.position.x - t.x, dy = -(v.position.z - t.z), look = Math.atan2(dx * s[0] + dy * s[4], dx * s[1] + dy * s[5]) / D2; t.sideTo = Math.max(-32, Math.min(32, -look * .5)); t.speed = 2.6; t.next = 3 + 5 * rnd() } else { const k = rnd(); t.upTo = k < .34 ? -.4 - .6 * rnd() : k < .7 ? .3 + .7 * rnd() : .5 * (rnd() - .5); t.sideTo = rnd() < .5 ? t.sideTo * .3 : 50 * (rnd() - .5); t.speed = .7 + .9 * rnd(); t.next = 3.5 + 11 * rnd() } }
        const k = 1 - Math.exp(-dt * t.speed * 1.6), du = (t.upTo - t.up) * k, ds = (t.sideTo - t.side) * k; t.up += du; t.side += ds
        // the hind leg: out into the sun for half a minute, and back (living turtles; how often: GUESS)
        let dl = 0; if (t.keys.leg) { if (alert) t.legTo = 0; else if ((t.legNext -= dt) < 0) { t.legTo = t.legTo ? 0 : 1; t.legNext = t.legTo ? 22 + 25 * rnd() : 25 + 40 * rnd() } dl = Math.max(-dt / 1.9, Math.min(dt / 2.6, t.legTo - t.leg)); t.leg += dl }
        const move = Math.abs(du) * .07 + Math.abs(ds) * .0012 + Math.abs(dl) * .06; own[t.i] = Math.min(6, move * px); if (move > 2e-6) pose(t) } },
    prepare(p) { const d = p.eye.distanceTo(box.center), on = api.left > 0 && d < 75 && (p.kind === 'shadow' ? d < 22 : p.kind !== 'shadowAll' && p.frustum.intersectsSphere(box)), close = d < 22 * ctx.quality.detail; for (const m of near) m.visible = on && close && p.kind === 'main' && (m.name !== 'turtles depth' || ctx.quality.depth); for (const m of far) m.visible = on && (p.kind !== 'main' || !close) && (m.name !== 'turtles depth' || ctx.quality.depth) } } satisfies System
}
