import * as THREE from 'three'
import type { Ctx } from '../core/types'
import type { TouchApi } from '../touch/api'
import type { LivingApi } from '../living/api'
import { surface } from '../core/kit'
import { uDrool } from './wet'
/* D-drool. The saliva of the hungry T. rex (all of it GUESS, FACTS_drool.md): ropes that are real chains of points (Verlet, 120 steps a second), fastened to points of the skin as it is in this picture (same bones and shapes as the vertex shader of animals/skin.ts), beads, tearing, falling drops (touch/bits.ts) and the spray of the roar.
   One call: drool(ctx) once, then update(dt, list, rowOf) after the animals have written their bones. Only trex_adult. */
export interface Mouthed { id: string; kind: string; far: number; size: number; open: number; inView?: boolean }
export interface Kind { body: { json: any; stages: { geometry: THREE.BufferGeometry }[] }; rows: Float32Array; width: number }
const N = 18, STEP = 1 / 120, FAR = 25
/* places on the resting skin, mouth shut, the model's own axes (y up, nose -z). side: 0 on the head, 1 on the jaw, -1 whatever is nearest */
type At = [number, number, number, 0 | 1]
/* bridges: from upper to lower; hang: from one place; loop: a slack piece between two places of the lower lip. tear: metres apart at which it breaks; r: thickest radius, mm */
interface Spec { a: At; b?: At; loop?: boolean; tear?: number; len?: number; r: number }
const SPEC: Spec[] = [
  // deep in the mouth, between the jaws near the corner: these last longest
  { a: [.15, 3.17, -4.19, 0], b: [.12, 3.12, -4.21, 1], tear: .62, r: 1.6 }, { a: [-.155, 3.17, -4.17, 0], b: [-.125, 3.12, -4.17, 1], tear: .56, r: 3.6 },
  // lip to lip at the sides, in front of the teeth: what one sees in the gape. Unequal: one heavy rope, the others thin, not evenly spaced
  { a: [.21, 3.10, -4.27, 0], b: [.19, 3.09, -4.36, 1], tear: .85, r: 3.9 }, { a: [-.215, 3.10, -4.30, 0], b: [-.20, 3.09, -4.28, 1], tear: .50, r: 1.4 }, { a: [.20, 3.10, -4.34, 0], b: [.19, 3.09, -4.29, 1], tear: .44, r: 1.2 }, { a: [-.19, 3.10, -4.56, 0], b: [-.175, 3.10, -4.44, 1], tear: .95, r: 3.0 },
  // tooth to tooth and tooth to lip, further forward: break in the roar
  { a: [.158, 3.05, -4.58, 0], b: [.135, 3.19, -4.50, 1], tear: .52, r: 2.0 }, { a: [.139, 2.99, -4.75, 0], b: [.106, 3.19, -4.82, 1], tear: .40, r: 1.3 }, { a: [-.109, 3.04, -4.87, 0], b: [-.095, 3.20, -4.80, 1], tear: .70, r: 2.6 },
  // from the lower lip outside, down past the chin
  { a: [.19, 3.10, -4.55, 1], len: .42, r: 3.4 }, { a: [-.21, 3.11, -4.38, 1], len: .30, r: 3.0 }, { a: [.07, 3.06, -4.98, 1], len: .24, r: 2.6 }, { a: [-.12, 3.07, -4.85, 1], len: .52, r: 3.0 },
  { a: [.215, 3.09, -4.22, 1], len: .20, r: 2.4 }, { a: [.14, 3.05, -4.80, 1], len: .66, r: 2.4 }, { a: [.0, 3.02, -5.03, 1], len: .15, r: 3.6 },
  // from two upper teeth, short
  { a: [-.131, 3.00, -4.61, 0], len: .13, r: 1.8 }, { a: [.109, 3.04, -4.87, 0], len: .09, r: 1.6 },
]
interface Anchor { bone: number[]; w: number[]; rest: number[]; morph: number[][]; wide: number[]; nrm: number[]; left: boolean; lip: boolean; at: THREE.Vector3; was: THREE.Vector3; out: THREE.Vector3 }
interface Rope { spec: Spec; a: Anchor; b: Anchor | null; p: Float32Array; q: Float32Array; shown: Float32Array; before: Float32Array; /** rest length of the whole rope */ len: number; /** 0 none, 1 whole, 2 torn (two ends) */ state: number; cut: number; /** what is left of the lower half */ tail: number; torn: number; fill: number; seed: number; tear: number; drip: number; lenB: number }

export function drool(ctx: Ctx) {
  const rnd = (() => { let s = 91173; return () => (s = (s * 16807) % 2147483647) / 2147483647 })()
  let bits: TouchApi['bits'] | null = null, mind: any = null
  void ctx.ready('touch').then(s => { bits = (s?.api as TouchApi | undefined)?.bits ?? null }); if (ctx.query.get('living') === 'mind') void ctx.ready('living').then(s => { mind = (s?.api as LivingApi) ?? null })
  const Q = ctx.query, forced = Q.has('drool') ? +Q.get('drool')! : -1, off = forced === 0
  const air = new THREE.Vector3, mouth = new THREE.Vector3, roar = { on: false, t: 0, open: -99, close: -99, p: 0, spray: false }
  ctx.events.on('roar', e => { mouth.set(e.at[0], e.at[1], e.at[2]); air.set(e.dir[0], e.dir[1], e.dir[2]); if (e.state === 'open') { roar.open = roar.t; roar.close = 1e9; roar.spray = true } else if (e.state === 'close' || e.state === 'out') roar.close = Math.min(roar.close, roar.t) })

  // ---- the ribbons and beads: one buffer
  const MAXV = SPEC.length * (N * 2 + 2) * 2 + 2400, data = new Float32Array(MAXV * 12), ib = new THREE.InterleavedBuffer(data, 12), index = new Uint16Array(MAXV * 3); ib.setUsage(THREE.DynamicDrawUsage)
  const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.InterleavedBufferAttribute(ib, 3, 0)); g.setAttribute('aT', new THREE.InterleavedBufferAttribute(ib, 3, 3)); g.setAttribute('aD', new THREE.InterleavedBufferAttribute(ib, 3, 6)); g.setAttribute('aM', new THREE.InterleavedBufferAttribute(ib, 3, 9)); g.setIndex(new THREE.BufferAttribute(index, 1)); (g.index as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); g.setDrawRange(0, 0)
  // aD: across -1..1, radius (m), kind: 0 rope, 1 bead (then along -1..1 in aT.x)   aM: move since the last picture
  const VERT = `in vec3 position; in vec3 aT, aD, aM; out vec2 vU; out vec3 vX, vY; out float vA, vK;
    void place(out vec3 P, out vec3 N){ vec3 to = uEye - position; float dist = length(to); vec3 V = to / dist; float px = dist * uPx.y / 1.0 / max(1., uZoom), r = aD.y * mix(.40, .8, smoothstep(1.4, 6., dist)) /* W-film: made thicker so that it is seen from 8 m; near the eye it has its true size, else it looks like rubber */; float wide = max(r, px * .9); vA = mix(.72, 1., smoothstep(1.4, 5., dist)) * clamp(r / wide, 0., 1.) * smoothstep(.16, .45, r / px) * (1. - smoothstep(20., 25., dist)); vK = aD.z; if (vA < .02) gone = true;
      if (aD.z < .5) { vec3 R = normalize(cross(aT, V)); vX = R; vY = V; P = position + R * aD.x * wide; vU = vec2(aD.x, 0.); }
      else { vec3 R = normalize(cross(vec3(0., 1., 0.), V)), U = cross(V, R); vX = R; vY = V; P = position + (R * aD.x + U * aT.x * 1.18) * wide + V * r; vU = vec2(aD.x, aT.x); }
      N = V; }`
  const uZoom = { value: 1 }, V3 = `uniform float uZoom;\n`
  const look = surface({ name: 'saliva', blend: true, side: THREE.DoubleSide, uniforms: { uZoom }, vertex: V3 + VERT, fragment: `in vec2 vU; in vec3 vX, vY; in float vA, vK;
    Surface look(vec3 P, vec3 N){ float u = dot(vU, vU); if (vK > .5 && u > 1.) discard; u = min(u, 1.);
      vec3 V = normalize(uEye - P), U = normalize(cross(vY, vX)), n = normalize(vX * vU.x + U * vU.y + V * sqrt(1. - u) + 1e-5);
      // nearly clear: what is behind shows through the middle; the rim bends the light away (darker) and mirrors the sky (brighter); a small hard glint of the sun; lit up when the sun stands behind
      float fres = .03 + .97 * pow(1. - max(dot(n, V), 0.), 3.), sun = max(sunAt(P, uSun, .5), .4);
      vec3 sky = around(P, reflect(-V, n)), through = around(P, normalize(-V - n * .9));
      float glint = pow(max(dot(n, normalize(uSun + V)), 0.), 140.) * 7. + pow(max(dot(n, normalize(vec3(-.3, .9, .2) + V)), 0.), 60.) * .5 + pow(max(dot(n, normalize(vec3(.6, .25, -.5) + V)), 0.), 220.) * 1.6;
      float behind = pow(max(dot(-V, uSun), 0.), 4.);
      vec3 col = through * (vK > .5 ? .55 + .7 * smoothstep(.75, .0, length(vU - vec2(0., -.35))) : .75) * (1. - .7 * smoothstep(.55, .85, u)) + sky * (fres * .55 + .09) + uSunColor * sun * (glint * .11 + behind * (.10 + .40 * u)) + around(P, vec3(0., 1., 0.)) * (.035 + .15 * u) + uSunColor * sun * .012;
      float a = clamp(.40 + .22 * smoothstep(.25, .95, u) + min(glint, 1.) * .8 + behind * .2 * sun + (vK > .5 ? .12 : 0.), 0., .95) * vA * (1. - smoothstep(.55, 1., u) * .65);
      // not one even white line: thicker and thinner places, glints in spots
      float n_ = .5 + .5 * sin(dot(P, vec3(83., 131., 97.))) * sin(dot(P, vec3(-57., 41., 71.)) + 2.);
      Surface s = plain(vec3(0.), N, .1); s.ao = 0.; s.glow = col * (.62 + .6 * n_); s.alpha = a * (vK > .5 ? 1. : .62 + .45 * n_); return s; }` })
  // what moves says so (air/ else wipes thin moving things away): the same rule as touch/bits.ts
  const uStep = { value: 1 / 60 }, goes = surface({ name: 'saliva goes', blend: true, side: THREE.DoubleSide, uniforms: { uZoom, uStep }, vertex: V3 + VERT.replace('out float vA, vK;', 'out float vA, vK; out vec2 vGo;').replace('N = V; }', 'N = V; vGo = vec2(0.); vec4 a = VP * vec4(position, 1.), o = VP * vec4(position - aM, 1.); if (a.w > .05 && o.w > .05) vGo = (a.xy / a.w - o.xy / o.w) * .5 / uPx; }'), fragment: 'in vec2 vU, vGo; in vec3 vX, vY; in float vA, vK; Surface look(vec3 P, vec3 N){ if (vK > .5 && dot(vU, vU) > 1.) discard; return plain(vec3(0.), N, 1.); }' })
  Object.assign(goes.main, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }); goes.main.fragmentShader = goes.main.fragmentShader.replace(/\}\s*$/, '\n#ifndef DEPTH\n if (uCount == 0.) o = vec4(0., 0., 0., goesSome(length(vGo) * smoothstep(.05, .2, vA)));\n#endif\n}')
  const meshes = [...ctx.frame.add('touch', g, look, ['blend'], 4902), ...ctx.frame.add('touch', g, goes, ['blend'], 4903)]; for (const m of meshes) { m.frustumCulled = false; m.visible = false }

  // ---- anchors on the real mesh
  function anchors(k: Kind) {
    const G = k.body.stages[0].geometry, j = k.body.json, A = (n: string) => G.getAttribute(n).array as any, P = A('p'), Nn = A('n'), B = A('b'), W = A('w'), H = j.half, jaw = j.bones.indexOf('jaw'), ks = j.shapes.length - 1, D = A('v' + ks), M = A('m' + ks), V = Array.from({ length: Math.min(ks, 6) }, (_, i) => A('v' + i))
    const used = new Set<number>(G.index!.array as any), jw = (i: number) => { let s = 0; for (let q = 0; q < 4; q++) if (B[i * 4 + q] === jaw) s += W[i * 4 + q] / 255; return s }
    const list = [...used].filter(i => { const y = P[i * 4 + 1] / 32767 * H[1], z = P[i * 4 + 2] / 32767 * H[2]; return z < -3.9 && y > 2.6 && y < 3.5 && P[i * 4 + 3] === 0 }), side = new Map(list.map(i => [i, jw(i) > .5 ? 1 : 0]))
    const make = (at: At): Anchor => { let best = -1, d = 1e9; for (const i of list) { if (side.get(i) !== at[3]) continue; const e = (P[i * 4] / 32767 * H[0] - at[0]) ** 2 + (P[i * 4 + 1] / 32767 * H[1] - at[1]) ** 2 + (P[i * 4 + 2] / 32767 * H[2] - at[2]) ** 2; if (e < d) { d = e; best = i } }
      const i = best, rest = [0, 1, 2].map(c => P[i * 4 + c] / 32767 * H[c]), wet = M[i * 4 + 3] / 127
      return { bone: [0, 1, 2, 3].map(q => B[i * 4 + q]), w: [0, 1, 2, 3].map(q => W[i * 4 + q] / 255), rest, morph: V.map(v => [0, 1, 2].map(c => v[i * 4 + c] / 127 * j.shapeMost)), wide: [0, 1, 2].map(c => D[i * 4 + c] / 32767 * j.wideMost), nrm: [0, 1, 2].map(c => Nn[i * 4 + c] / 127), left: rest[0] < 0, lip: wet < .3, at: new THREE.Vector3, was: new THREE.Vector3, out: new THREE.Vector3 } }
    const ropes: Rope[] = SPEC.map(s => ({ spec: s, a: make(s.a), b: s.b ? make(s.b) : null, p: new Float32Array(N * 3), q: new Float32Array(N * 3), shown: new Float32Array(N * 3), before: new Float32Array(N * 3), len: .03, state: 0, cut: 0, tail: 0, torn: -99, fill: 0, seed: rnd(), tear: (s.tear ?? 1) * (.85 + .3 * rnd()), drip: rnd() * 3, lenB: 0 }))
    // the lower jaw as a rounded rod, so that what hangs outside does not go through it: two places of its skin, shut, moved with the jaw
    const rod = [make([0, 2.93, -4.15, 1]), make([0, 2.95, -4.90, 1])]
    // and the lip line for the spray
    const lips: Anchor[] = []; for (const s of [-1, 1]) for (const z of [-4.3, -4.45, -4.6, -4.75, -4.9]) { lips.push(make([s * (.2 - (-4.3 - z) * .15), 3.1, z, 1]), make([s * (.19 - (-4.3 - z) * .14), 3.08, z, 0])) }
    return { ropes, rod, lips }
  }
  const skin = (x: Anchor, k: Kind, o: number) => {
    const d = k.rows, X = o + k.body.json.bones.length * 12, z = x.left ? X + 4 : X + 20, gw = d[X + 28], p = [x.rest[0], x.rest[1], x.rest[2]]
    for (let i = 0; i < x.morph.length; i++) { const w = i < 4 ? d[z + i] : d[X + 24 + (x.left ? 0 : 1) + (i - 4) * 2]; if (w) for (let c = 0; c < 3; c++) p[c] += x.morph[i][c] * w }
    for (let c = 0; c < 3; c++) p[c] += x.wide[c] * gw
    let X_ = 0, Y_ = 0, Z_ = 0, a = 0, b = 0, c = 0
    for (let q = 0; q < 4; q++) { const w = x.w[q]; if (!w) continue; const t = o + x.bone[q] * 12; X_ += w * (d[t] * p[0] + d[t + 1] * p[1] + d[t + 2] * p[2] + d[t + 3]); Y_ += w * (d[t + 4] * p[0] + d[t + 5] * p[1] + d[t + 6] * p[2] + d[t + 7]); Z_ += w * (d[t + 8] * p[0] + d[t + 9] * p[1] + d[t + 10] * p[2] + d[t + 11]); const n = x.nrm; a += w * (d[t] * n[0] + d[t + 1] * n[1] + d[t + 2] * n[2]); b += w * (d[t + 4] * n[0] + d[t + 5] * n[1] + d[t + 6] * n[2]); c += w * (d[t + 8] * n[0] + d[t + 9] * n[1] + d[t + 10] * n[2]) }
    x.was.copy(x.at); x.out.set(a, b, c).normalize(); x.at.set(X_, Y_, Z_); if (x.lip) x.at.addScaledVector(x.out, .010)
  }

  let who = '', set: ReturnType<typeof anchors> | null = null, clock = 0, left = 0, fresh = true, amount = .85, wetNow = .8, sprayOwe = 0
  /** 0..1 how much runs: hunger, sleep, prey (read only) */
  let asked = -9, want = .9
  const wanted = (id: string) => { if (forced >= 0) return forced; if (!mind) return .9; if (roar.t - asked < 1) return want; asked = roar.t; const b = mind.because(id); if (!b) return want = .9; const asleep = (mind.get(id)?.eyes ?? 1) < .3, prey = b.knows.length > 0; return want = Math.max(0, Math.min(1, (b.hunger - .35) / .4)) * (asleep ? .15 : prey ? 1 : .65) }

  const reset = (r: Rope) => { r.state = 0; r.fill = 0 }
  /** lays a rope fresh between or under its places */
  const lay = (r: Rope, len: number) => { const a = r.a.at, b = r.b?.at; r.len = len; r.state = 1; r.cut = 0; for (let i = 0; i < N; i++) { const s = i / (N - 1), o = i * 3; const x = b ? a.x + (b.x - a.x) * s : a.x + r.a.out.x * .012 * Math.sin(s * 3), y = b ? a.y + (b.y - a.y) * s - (r.spec.loop ? Math.sin(Math.PI * s) * .05 : 0) : a.y - len * s, z = b ? a.z + (b.z - a.z) * s : a.z + r.a.out.z * .012 * Math.sin(s * 3); r.p[o] = r.q[o] = x; r.p[o + 1] = r.q[o + 1] = y; r.p[o + 2] = r.q[o + 2] = z; r.before.set(r.p) } }
  const drop = (x: number, y: number, z: number, vx: number, vy: number, vz: number, mm: number) => bits?.spit?.(x, y, z, vx, vy, vz, mm)

  const tmp = new THREE.Vector3, ab = new THREE.Vector3
  let lastF = 0
  function step(h: number, f: number, p: number, rod: Anchor[], S: number) {
    const R = set!, df = f > lastF ? f - lastF : f; lastF = f
    for (const r of R.ropes) {
      if (!r.state) continue
      /* W-film: at 7 m/s and in the swing of the head the ropes stayed behind and lay across the face like white sticks. The air and the wet skin carry them: they feel a fifth of the head's own movement */
      { const mx = (r.a.at.x - r.a.was.x) * df * .92, my = (r.a.at.y - r.a.was.y) * df * .92, mz = (r.a.at.z - r.a.was.z) * df * .92; if (Math.abs(mx) + Math.abs(my) + Math.abs(mz) < .3) for (let o = 0; o < N * 3; o += 3) { r.p[o] += mx; r.p[o + 1] += my; r.p[o + 2] += mz; r.q[o] += mx; r.q[o + 1] += my; r.q[o + 2] += mz } }
      const P = r.p, Qp = r.q, A = r.a, B = r.b, bridge = !!B && !r.spec.loop, whole = r.state === 1
      // the fastened ends go with the skin, evenly over the steps of this picture
      const ax = A.was.x + (A.at.x - A.was.x) * f, ay = A.was.y + (A.at.y - A.was.y) * f, az = A.was.z + (A.at.z - A.was.z) * f
      let bx = 0, by = 0, bz = 0; if (B) { bx = B.was.x + (B.at.x - B.was.x) * f; by = B.was.y + (B.at.y - B.was.y) * f; bz = B.was.z + (B.at.z - B.was.z) * f }
      const d = B ? Math.hypot(bx - ax, by - ay, bz - az) : 0
      if (whole && B) { // it gives: the rest length runs after the distance, and draws back slowly; saliva is nearly all flow with a little spring
        const want = r.spec.loop ? d * (1.28 + .35 * r.seed) + .03 : d * (1.01 + .13 * r.seed * r.seed) + .004; r.len += (want - r.len) * Math.min(1, h * (want > r.len ? 7 : 1.1))
        if (bridge && d > r.tear * S) { r.state = 2; r.cut = 5 + Math.floor(rnd() * (N - 10)); r.torn = clock; r.lenB = r.len * (1 - r.cut / (N - 1)); r.len *= r.cut / (N - 1)
          for (let k = 0, n = 2 + Math.floor(rnd() * 3); k < n; k++) { const o = (r.cut + k - 1) * 3; drop(P[o], P[o + 1], P[o + 2], (P[o] - Qp[o]) / h * .6, (P[o + 1] - Qp[o + 1]) / h * .6, (P[o + 2] - Qp[o + 2]) / h * .6, 2.5 + 3 * rnd()) } } }
      if (r.state === 2) { // the torn ends spring back
        r.len = Math.max(.035, r.len * (1 - h * 2.2)); r.lenB = Math.max(.025, r.lenB * (1 - h * 2.8)) }
      const cut = r.state === 2 ? r.cut : N
      const rest = r.state === 2 ? r.len / Math.max(1, cut - 1) : r.len / (N - 1), restB = r.state === 2 ? r.lenB / Math.max(1, N - cut - 1) : rest
      for (let i = 0; i < N; i++) {
        const o = i * 3, s = i / (N - 1)
        const x = P[o], y = P[o + 1], z = P[o + 2]; let vx = (x - Qp[o]), vy = (y - Qp[o + 1]), vz = (z - Qp[o + 2])
        // the air: still, or the breath of the roar, strongest in front of the mouth, fluttering; thin threads follow it more than the bead at the end
        let wx = 0, wy = 0, wz = 0, k = 2.2 + 3 * (1 - (B ? 0 : s))
        if (p > .01) { const dx = x - mouth.x, dy = y - mouth.y, dz = z - mouth.z, far = Math.hypot(dx, dy, dz), u = p * (1 - Math.min(1, far / 2.2)), t = clock * 23 + r.seed * 40 + i * .9, out = 2.4 / Math.max(.12, far)
          const v = bridge ? 2.2 : 2.8, flap = bridge ? 1.6 : 4.2; wx = (air.x * v + dx * out + Math.sin(t) * flap) * u; wy = (air.y * v + dy * out + Math.sin(t * 1.31 + 2) * flap) * u; wz = (air.z * v + dz * out + Math.sin(t * .77 + 4) * flap) * u; k = bridge ? 2.5 + 4 * p : 1.6 + 2.2 * p }
        else { const t = clock * 1.9 + r.seed * 40, u = Math.sin(t + s * 5.5) * .75 + Math.sin(t * 2.3 + s * 11 + r.seed * 9) * .35; wx = (.55 * (r.seed - .5) + .8 * u) * (B ? .5 : s); wz = (.6 * ((r.seed * 7) % 1 - .5) + .65 * Math.sin(t * .73 + s * 7)) * (B ? .5 : s); if (!B) k += 1.4 }
        if (!bridge && s < .75) { const o2 = A.out, q = (B ? 2.6 : 1.5) * Math.sin(Math.PI * Math.min(1, s * (B ? 1 : 1.3))) * h * h; P[o] += o2.x * q; P[o + 2] += o2.z * q }
        const c = Math.min(1, k * h)
        vx += (wx * h - vx) * c; vy += (wy * h - vy) * c * .55; vz += (wz * h - vz) * c
        const calm = r.state === 2 ? .965 : .992; vx *= calm; vy *= calm; vz *= calm
        Qp[o] = x; Qp[o + 1] = y; Qp[o + 2] = z; P[o] = x + vx; P[o + 1] = y + vy - 9.81 * h * h; P[o + 2] = z + vz
      }
      const pin = (i: number, x: number, y: number, z: number) => { P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z }
      pin(0, ax, ay, az); if (B && whole) pin(N - 1, bx, by, bz); else if (B && r.state === 2) pin(N - 1, bx, by, bz)
      for (let it = 0; it < 9; it++) for (let j = 0; j < N - 1; j++) {
        const i = it & 1 ? N - 2 - j : j; if (i === cut - 1) continue
        const a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz), L = i < cut ? rest : restB; if (l <= L || l < 1e-7) continue
        const fa = i === 0 ? 0 : 1, fb = i + 1 === N - 1 ? (B ? 0 : .35 /* the heavy bead at the end */) : 1; if (!fa && !fb) continue
        const c = (l - L) / l / (fa + fb); P[a] += dx * c * fa; P[a + 1] += dy * c * fa; P[a + 2] += dz * c * fa; P[b] -= dx * c * fb; P[b + 1] -= dy * c * fb; P[b + 2] -= dz * c * fb
      }
      // surface tension: a thread of saliva does not crumple into curls
      for (let i = 1; i < N - 1; i++) { if (i === cut || i === cut - 1) continue; const o = i * 3; for (let c = 0; c < 3; c++) { const d2 = ((P[o - 3 + c] + P[o + 3 + c]) / 2 - P[o + c]) * .10; P[o + c] += d2; Qp[o + c] += d2 } }
      if (!bridge) { // outside the jaw
        const u = rod[0].at, v = rod[1].at; ab.subVectors(v, u); const L2 = ab.lengthSq()
        for (let i = 2; i < N - (B ? 2 : 0); i++) { const o = i * 3; tmp.set(P[o] - u.x, P[o + 1] - u.y, P[o + 2] - u.z); const s = Math.max(0, Math.min(1, tmp.dot(ab) / L2)); tmp.addScaledVector(ab, -s); const l = tmp.length(), need = (.19 - .09 * s) * S; if (l < need && l > 1e-5) { const q = (need - l) / l * .5; P[o] += tmp.x * q; P[o + 1] += tmp.y * q; P[o + 2] += tmp.z * q } }
      }
    }
  }

  let nv = 0, ni = 0
  const vert = (x: number, y: number, z: number, tx: number, ty: number, tz: number, u: number, r: number, kind: number, mx: number, my: number, mz: number) => { const o = nv * 12; data[o] = x; data[o + 1] = y; data[o + 2] = z; data[o + 3] = tx; data[o + 4] = ty; data[o + 5] = tz; data[o + 6] = u; data[o + 7] = r; data[o + 8] = kind; data[o + 9] = mx; data[o + 10] = my; data[o + 11] = mz; return nv++ }
  const bead = (x: number, y: number, z: number, r: number, mx = 0, my = 0, mz = 0) => { if (nv + 4 > MAXV) return; const a = vert(x, y, z, -1, 0, 0, -1, r, 1, mx, my, mz); vert(x, y, z, -1, 0, 0, 1, r, 1, mx, my, mz); vert(x, y, z, 1, 0, 0, 1, r, 1, mx, my, mz); vert(x, y, z, 1, 0, 0, -1, r, 1, mx, my, mz); index.set([a, a + 1, a + 2, a, a + 2, a + 3], ni); ni += 6 }
  function draw(S: number) {
    nv = ni = 0
    for (const r of set!.ropes) {
      if (!r.state) continue
      const P = r.p, B = r.before, cut = r.state === 2 ? r.cut : N, bridge = !!r.b && !r.spec.loop
      let total = 0; for (let i = 0; i < N - 1; i++) if (i !== cut - 1) { const x = P[i * 3 + 3] - P[i * 3], y = P[i * 3 + 4] - P[i * 3 + 1], z = P[i * 3 + 5] - P[i * 3 + 2]; total += Math.sqrt(x * x + y * y + z * z) }
      // the same amount of liquid over a longer way: thinner, most in the middle
      const long = Math.min(1, total / (.45 * S)), R0 = r.spec.r * (bridge ? .0036 : .0030) * S * Math.sqrt(r.fill) * (1.15 - .45 * long)
      const radius = (s: number) => { const end = bridge || r.spec.loop ? Math.max(Math.exp(-s / .11), Math.exp(-(1 - s) / .09)) : Math.exp(-s / .12); const mid = 1 - (.25 + .35 * long) * Math.sin(Math.PI * (bridge || r.spec.loop ? s : s * .9)); return R0 * (.62 * mid * (.75 + .45 * Math.sin(s * 17 + r.seed * 30) * Math.sin(s * 7 + r.seed * 11)) + .28 + 1.5 * end) }
      for (const [from, to] of r.state === 2 ? [[0, cut], [cut, N]] : [[0, N]]) {
        if (to - from < 2 || nv + (to - from) * 2 > MAXV) continue
        const first = nv
        for (let i = from; i < to; i++) { const o = i * 3, a = Math.max(from, i - 1) * 3, b = Math.min(to - 1, i + 1) * 3; const tx = P[b] - P[a], ty = P[b + 1] - P[a + 1], tz = P[b + 2] - P[a + 2], l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1, rr = radius(i / (N - 1))
          for (const u of [-1, 1]) vert(P[o], P[o + 1], P[o + 2], tx / l, ty / l, tz / l, u, rr, 0, P[o] - B[o], P[o + 1] - B[o + 1], P[o + 2] - B[o + 2]) }
        for (let i = 0; i < to - from - 1; i++) { const a = first + i * 2; index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], ni); ni += 6 }
      }
      // beads: a few that slide slowly down the thread, and the heavy one at every free end
      const at = (s: number, size: number) => { const x = Math.max(0, Math.min(N - 1.001, s * (N - 1))), i = Math.floor(x), f = x - i; if (i === cut - 1) return; const o = i * 3; bead(P[o] + (P[o + 3] - P[o]) * f, P[o + 1] + (P[o + 4] - P[o + 1]) * f, P[o + 2] + (P[o + 5] - P[o + 2]) * f, size, P[o] - B[o], P[o + 1] - B[o + 1], P[o + 2] - B[o + 2]) }
      const big = r.spec.r * .0015 * S * r.fill
      for (let k = 0; k < 4; k++) { const s = (r.seed * 7 + k * .2618 + clock * (.012 + .01 * k)) % 1; if (s > .08 && s < .93) at(s, big * (.4 + 1.5 * (((r.seed * 13 + k * .37) % 1) ** 2)) * (.7 + .6 * long)) }
      at(0, big * 1.7)
      if (r.state === 2) { at((cut - 1) / (N - 1) - .002, big * 1.3); at(.999, big * 1.2) } else if (!r.b) at(.999, big * (1.0 + .8 * Math.min(1, r.len / (r.spec.len! * 1.45 * S)))); else at(1, big * 1.4)
    }
    // froth and lumps standing on the lip
    set!.lips.forEach((l, i) => { if (i % 3 && nv + 4 < MAXV) return; bead(l.at.x, l.at.y - .004, l.at.z, (.0015 + .0028 * ((i * .618) % 1)) * S * wetNow, l.at.x - l.was.x, l.at.y - l.was.y, l.at.z - l.was.z) })
    
  }

  /** flies on: gravity, and the air holds the fine ones back */
  function fly(dt: number) { let k = 0; for (let i = 0; i < nd; i++) { const o = i * 8, life = D[o + 7] - dt; if (life <= 0) continue; const f = 1 / (1 + dt * Math.min(6, .0035 / D[o + 6])); D[o + 3] *= f; D[o + 4] = (D[o + 4] - 9.81 * dt) * f; D[o + 5] *= f; for (let c = 0; c < 3; c++) D[o + c] += D[o + 3 + c] * dt; D[o + 7] = life; if (k !== i) D.copyWithin(k * 8, o, o + 8); k++ } nd = k }
  function sprayDraw(dt: number) { for (let i = 0; i < nd && nv + 4 <= MAXV; i++) { const o = i * 8, vx = D[o + 3], vy = D[o + 4], vz = D[o + 5], s = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1, len = Math.max(D[o + 6] * 2.2, s / 240), r = D[o + 6] * Math.min(1, D[o + 7] * 4), a = nv
      for (const back of [0, 1]) for (const u of [-1, 1]) vert(D[o] - back * len * vx / s, D[o + 1] - back * len * vy / s, D[o + 2] - back * len * vz / s, vx / s, vy / s, vz / s, u * .55, r * (back ? .5 : 1), 0, vx * dt, vy * dt, vz * dt)
      index.set([a, a + 1, a + 2, a + 2, a + 1, a + 3], ni); ni += 6 } }
  const DROPS = 500, D = new Float32Array(DROPS * 8); let nd = 0
  const stats = { ms: 0, ropes: 0, amount: 0 }; (globalThis as any).drool = stats
  return {
    update(dt: number, list: Mouthed[], rowOf: (a: any) => [Kind, number] | null) {
      roar.t += dt; const no = off || !!(stats as any).off; if (no) { uDrool.value = 0; for (const m of meshes) m.visible = false; fresh = true } if (no || dt <= 0) return
      let a: Mouthed | null = null; for (const x of list) if (x.kind === 'trex_adult' && x.far < FAR && x.inView !== false && (!a || x.far < a.far)) a = x
      const found = a ? rowOf(a) : null
      if (!a || !found) { for (const m of meshes) m.visible = false; fresh = true; return }
      const t0 = performance.now(), [k, row] = found, o = row * k.width * 4
      if (who !== a.id || !set) { set = anchors(k); who = a.id; fresh = true }
      uZoom.value = ctx.camera.zoom; uStep.value = dt
      amount += (wanted(a.id) - amount) * (fresh ? 1 : Math.min(1, dt * .25)); wetNow = .35 + .65 * amount; uDrool.value = wetNow
      for (const r of set.ropes) { skin(r.a, k, o); if (r.b) skin(r.b, k, o) } for (const x of set.rod) skin(x, k, o); for (const l of set.lips) skin(l, k, o)
      // a jump (placed anew, or back into sight): begin again
      const A = set.ropes[0].a, jumped = fresh || A.at.distanceTo(A.was) > .8
      if (jumped) { for (const r of set.ropes) { r.a.was.copy(r.a.at); r.b?.was.copy(r.b.at); reset(r) } for (const l of set.lips) l.was.copy(l.at); set.rod.forEach(x => x.was.copy(x.at)) }
      // the breath of the roar
      const since = roar.t - roar.open, after = roar.t - roar.close; roar.p = since >= 0 && since < 8 ? Math.min(1, since / .22) * (after > 0 ? Math.max(0, 1 - after / .45) : 1) * (1 - .25 * Math.min(1, since / 3)) : 0
      if (mouth.distanceTo(A.at) > 3) roar.p = 0
      // ---- ropes come and go
      const open = a.open
      set.ropes.forEach((r, i) => {
        const share = amount * 1.15 - (i % 5) * .13, bridge = !!r.b && !r.spec.loop
        if (share <= 0) { if (r.state && bridge) r.state = 0; r.fill = Math.max(0, r.fill - dt * .1); if (r.fill <= .05) r.state = 0; return }
        if (r.b) { // strings form where the two sides touch or nearly: between the jaws when the mouth is (nearly) shut, along a lip at any time, after some seconds
          if (!r.state && (jumped || open < 9 && bridge && clock - r.torn > 3 || !bridge && clock - r.torn > 4)) { if (bridge && open > 20) return; lay(r, r.a.at.distanceTo(r.b.at) * (r.spec.loop ? 1.3 : 1.07) + .008); r.fill = jumped ? Math.min(1, share) : .25 }
          if (r.state === 2 && clock - r.torn > 2.2 && open < 9) r.state = 0 }
        else { const L = r.spec.len! * 1.45 * a!.size
          if (!r.state) { lay(r, jumped ? L * (.6 + .5 * r.seed) * Math.min(1, share) : .02); r.fill = jumped ? Math.min(1, share) : .3 }
          r.len += dt * L * (.035 + .05 * r.seed) * share      // it runs out and lengthens: full again in 10 to 20 s
          if (r.len > L * (roar.p > .5 ? 1.35 : 1)) { const e = (N - 1) * 3; drop(r.p[e], r.p[e + 1], r.p[e + 2], (r.p[e] - r.q[e]) / STEP * .7, (r.p[e + 1] - r.q[e + 1]) / STEP * .7, (r.p[e + 2] - r.q[e + 2]) / STEP * .7, 5 + r.spec.r); const keep = .3 + .25 * rnd(), was = r.p.slice(); for (let j = 0; j < N; j++) { const x = j * keep, m = Math.floor(x), f = x - m; for (let c = 0; c < 3; c++) r.p[j * 3 + c] = r.q[j * 3 + c] = was[m * 3 + c] * (1 - f) + was[Math.min(N - 1, m + 1) * 3 + c] * f } r.len *= keep; r.fill *= .7 } }
        r.fill = Math.min(Math.min(1, share), r.fill + dt * .07)
      })
      // ---- spray: at the start a burst from lips and teeth, then a little while the breath lasts, lumps along the chin
      if (roar.p > .05) { sprayOwe += dt * 220 * roar.p * amount; let n = Math.floor(sprayOwe); sprayOwe -= n; if (roar.spray) { n += Math.round(260 * amount); roar.spray = false }
        for (let i = 0; i < n && nd < DROPS; i++) { const l = set.lips[Math.floor(rnd() * set.lips.length)], v = 1.2 + 5 * rnd() * rnd(), lump = rnd() < .04, m = lump ? .45 : 1, o = nd++ * 8
          D.set([l.at.x + (rnd() - .5) * .08, l.at.y + (rnd() - .5) * .1, l.at.z + (rnd() - .5) * .08, (air.x * v + l.out.x * 1.3 + (rnd() - .5) * 2) * m, (air.y * v + (rnd() - .3) * 2) * m, (air.z * v + l.out.z * 1.3 + (rnd() - .5) * 2) * m, lump ? .0035 + .0025 * rnd() : .001 + .0017 * rnd() * rnd(), .7 + .6 * rnd()], o) } }
      // a drop from a lip now and then
      for (const r of set.ropes) if ((r.drip -= dt) < 0) { r.drip = 2.5 + 7 * rnd(); if (amount > .5 && r.state === 1) { const i = (r.b ? 8 : N - 1) * 3; drop(r.p[i], r.p[i + 1], r.p[i + 2], 0, -.1, 0, 3 + 2.5 * rnd()) } }
      // ---- the steps
      for (const r of set.ropes) r.before.set(r.p)
      left = jumped ? 0 : Math.min(left + dt, .06); const n = Math.floor(left / STEP + 1e-6); left -= n * STEP
      for (let i = 1; i <= n; i++) { clock += STEP; step(STEP, i / n, roar.p, set.rod, a.size) }
      // whoever is between two steps: the ends are where the skin is now
      for (const r of set.ropes) if (r.state) { r.p.set([r.a.at.x, r.a.at.y, r.a.at.z], 0); if (r.b) r.p.set([r.b.at.x, r.b.at.y, r.b.at.z], (N - 1) * 3); if (jumped) r.before.set(r.p) }
      fly(dt); draw(a.size); sprayDraw(dt); g.setDrawRange(0, ni); ib.clearUpdateRanges(); ib.addUpdateRange(0, nv * 12); ib.needsUpdate = true; { const I = g.index as THREE.BufferAttribute; I.clearUpdateRanges(); I.addUpdateRange(0, ni); I.needsUpdate = true }
      for (const m of meshes) m.visible = true; fresh = false; stats.ms = performance.now() - t0; { const L = set.lips, m = (i: number, c: 'x' | 'y' | 'z') => L.reduce((v, l, k) => v + (i < 0 || (k % 10 >> 1) === i ? l.at[c] : 0), 0) / (i < 0 ? L.length : 4); Object.assign(stats, { mouth: [m(-1, 'x'), m(-1, 'y'), m(-1, 'z')], fwd: [m(4, 'x') - m(0, 'x'), m(4, 'y') - m(0, 'y'), m(4, 'z') - m(0, 'z')], p: roar.p, open: a.open }) } (stats as any).d = set.ropes.filter(r => r.b && !r.spec.loop).map(r => r.state + ':' + r.a.at.distanceTo(r.b!.at).toFixed(2)).join(' '); stats.ropes = set.ropes.filter(r => r.state).length; stats.amount = amount
    }
  }
}
