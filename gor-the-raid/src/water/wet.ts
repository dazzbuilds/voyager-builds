import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { moves } from './moves'
import type { AnimalsApi } from '../animals/api'
import type { Animal } from '../animals/animal'
import type { WalkApi } from '../walk/api'
import type { GroundApi } from '../ground'
import { uWater, type Bodies } from './bodies'
import type { createRings } from './rings'
/* What every leg in water or mud does, of the animals and of the visitor. ?wet=off
   Water: a collar round a standing leg, a bow wave before and two wake arms behind a moving one with a line of bubbles on them, stirred mud, a crown of water where a foot plunges in, a wall of spray at a run.
   Out of it: legs stay dark and wet up to where the water stood (the line rides with the animal), drip for some seconds, leave dark marks on dry sand.
   Mud: the toes drag a furrow from print to print; legs stay brown.
   Heights of the crown: tonnes at a walk about to a person's knee, at a run over his head (the user's measure; elephants and people wading: REF.md). All other numbers GUESS. */
const MAX = 3000, VERTEX = `in vec3 position; in vec4 iA, iB, iC; out vec2 vU; flat out vec3 vK; void place(out vec3 P, out vec3 N){ float t = uTime - iA.w, k = iC.y; vU = position.xy; vK = vec3(k, t / iC.x, iC.z); N = vec3(0., 1., 0.); if (t < 0. || t > iC.x) { gone = true; P = vec3(0.); return; }
    if (k > 1.5) { float a = k > 2.5 ? iB.y : iC.z * 6.28, C = cos(a), S = sin(a), g = k > 2.5 ? 1. : 1. + .5 * t / iC.x; vec2 o = vec2(position.x * (k > 2.5 ? .62 : 1.), position.y) * iB.w * g; vec2 d = k > 2.5 ? vec2(0.) : iB.xz * (1. - exp(-t)); P = iA.xyz + vec3(d.x + C * o.x + S * o.y, 0., d.y - S * o.x + C * o.y); return; }
    vec3 c = iA.xyz + iB.xyz * t; c.y -= 4.905 * t * t; if (c.y < iC.w - .03) { gone = true; P = vec3(0.); return; } vec3 v = iB.xyz - vec3(0., 9.81 * t, 0.), E = uEye - c; float dist = length(E), l = length(v), s = min(iB.w * (k > .5 ? 1. : .7 + 1.3 * t / iC.x), dist * .022); vec3 along = v / max(l, .01), side = normalize(cross(along, E) + 1e-5); float w = max(s, dist * .0007), h = s * (1. + min(l * (k > .5 ? .25 : .32), 2.2));
    P = c + side * position.x * w + along * position.y * h; N = E / dist; vK.y = t / iC.x; }`
const FRAGMENT = `uniform sampler2D uNoise; in vec2 vU; flat in vec3 vK; Surface look(vec3 P, vec3 N){ float r = dot(vU, vU); if (r > 1.) discard; float k = vK.x, age = vK.y, seed = vK.z;
    if (k > 2.5) { Surface s = plain(vec3(0.), vec3(0., 1., 0.), .2); s.ao = 0.; s.alpha = .42 * (1. - smoothstep(.45, 1., r)) * (1. - smoothstep(.6, 1., age)); return s; }      // a wet mark on dry ground
    float n = texture(uNoise, vU * vec2(.19, .11) + seed * vec2(7.3, 3.1)).r, m = texture(uNoise, vU * .47 + seed * vec2(1.7, 9.2) + age * .1).g;
    if (k > .5 && k < 1.5) { if (r > .45 + 1.1 * (n - .3)) discard; Surface s = plain(vec3(.042, .028, .015), N, .35); s.alpha = .96; return s; }      // a lump or string of mud
    vec3 up = around(P, vec3(0., 1., 0.)); vec3 V = normalize(P - uEye); float low = sunAt(P, vec3(0., 1., 0.), 2.);
    vec3 white = up * 1.25 + uSunColor * low * (.10 + .55 * pow(max(dot(V, uSun), 0.), 4.));
    Surface s = plain(vec3(0.), N, .1); s.ao = 0.;
    if (k > 1.5) { float b = smoothstep(.60, .74, texture(uNoise, vU * 1.9 + seed * vec2(4.1, 6.7)).g * .65 + n * .4); s.glow = white * vec3(.72, .64, .50); s.alpha = b * (1. - smoothstep(.2, 1., r)) * .7 * (1. - age); if (s.alpha < .02) discard; return s; }      // bubbles
    // a sheet of thrown water: whole at first, torn into strings and drops as it flies
    float fine = texture(uNoise, vU * vec2(1.9, .45) + seed * vec2(3.7, 5.3)).r, dots = texture(uNoise, vU * 2.6 + seed * vec2(9.1, 2.3) + age * .2).g;
    float body = smoothstep(.40 + .25 * age, .66 + .2 * age, fine * .65 + n * .45), drop = smoothstep(.62, .72, dots); float cut = max(body * .26, drop * .95) /* W-film: drops, not a white veil */ * (1. - r * r); if (cut < .03) discard; s.glow = white * mix(vec3(.80, .75, .66), vec3(.95), drop) * (.6 + .5 * m); s.alpha = .72 * cut * (1. - smoothstep(.45, 1., age)); return s; }`
interface Leg { x: number; y: number; z: number; in: boolean; go: number; still: number; fx: number; fz: number; has: boolean }
interface Who { legs: Leg[]; /** metres above its ground that are wet */ high: number; out: number; mud: number; drip: number; touched: number }
export function createWet(ctx: Ctx, rings: ReturnType<typeof createRings>, B: Bodies) {
  const d = new Float32Array(MAX * 12), buf = new THREE.InstancedInterleavedBuffer(d, 12), g = new THREE.InstancedBufferGeometry; for (let i = 0; i < MAX; i++) d[i * 12 + 3] = 1e9; buf.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = MAX
  const meshes = ctx.frame.add('water', g, surface({ name: 'wet', blend: true, side: THREE.DoubleSide, vertex: VERTEX, fragment: FRAGMENT, uniforms: { uNoise: uWater.uNoise } }), ['blend'], 6); meshes.push(...moves(ctx, 'water', g, 7, VERTEX, 'vK.x < 1.5 ? 4. : 0.', 'flat in vec3 vK;')); for (const m of meshes) m.visible = false      // moves(): without it the smoothing over time swallows everything that flies
  let next = 0, until = -1; const rnd = Math.random, W = ctx.world
  const add = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, kind: number, floor: number, delay = 0, seed = rnd()) => { const o = next++ % MAX; d.set([x, y, z, ctx.time + delay, vx, vy, vz, size, life, kind, seed, floor], o * 12); buf.addUpdateRange(o * 12, 12); buf.needsUpdate = true; until = Math.max(until, ctx.time + delay + life) }
  /** water thrown up to `high` metres from a ring of radius r, carried on with (vx, vz) */
  const sheets = (x: number, level: number, z: number, n: number, high: number, r: number, size: number, vx: number, vz: number, out: number) => { for (let i = 0; i < n * 1.5; i++) { const a = rnd() * 6.283, h = high * (.25 + .75 * rnd()), up = Math.sqrt(19.6 * h), o = out * (.3 + .7 * rnd()), c = Math.cos(a), s = Math.sin(a), many = size * (.45 + .9 * rnd() * rnd()); add(x + c * r, level + many * .3, z + s * r, c * o + vx, up, s * o + vz, many, Math.max(.25, up / 4.905 * (.8 + .3 * rnd())), 0, level, rnd() * .06) } }
  const foam = (x: number, level: number, z: number, vx: number, vz: number, size: number, life: number) => add(x, level + .006, z, vx, 0, vz, size, life, 2, level)
  let animals: AnimalsApi | null = null, walk: WalkApi | null = null, ground: GroundApi | null = null
  void ctx.ready('animals').then(s => { animals = (s?.api as AnimalsApi) ?? null }); void ctx.ready('walk').then(s => { walk = (s?.api as WalkApi) ?? null }); void ctx.ready('ground').then(s => { ground = (s?.api as GroundApi) ?? null })
  const all = new Map<string, Who>(), who = (id: string) => { let w = all.get(id); if (!w) all.set(id, w = { legs: [], high: 0, out: 99, mud: 0, drip: 0, touched: 0 }); return w }, leg = (w: Who, i: number) => w.legs[i] ??= { x: 0, y: 0, z: 0, in: false, go: 0, still: 0, fx: 0, fz: 0, has: false }
  /** one leg of this picture. p = its lowest joint, sole = how far the sole lies under it, R = half its thickness, big = 0.3 a person .. 1.3 eight tonnes */
  const one = (w: Who, q: Leg, x: number, y: number, z: number, sole: number, R: number, big: number, run: boolean, near: number, dt: number) => {
    const dx = x - q.x, dz = z - q.z, moved = Math.hypot(dx, dz), ok = q.has && moved < 1.5 * Math.max(1, dt * 20); q.x = x; q.z = z; q.y = y; q.has = true
    const level = B.level(x, z), depth = level < -90 ? 0 : level - W.height(x, z), under = depth > .03 && y - sole < level - .01, was = q.in; q.in = under
    if (!ok || dt <= 0) return
    const v = moved / dt, ux = moved > 1e-5 ? dx / moved : 0, uz = moved > 1e-5 ? dz / moved : 0, wet = Math.min(1, depth / (.25 + .5 * big))
    if (!under) { if (was && level > -90) { w.drip = 9; sheets(x, level, z, 2 + 5 * big | 0, .10 + .25 * big, R, .02 + .03 * big, ux * v * .5, uz * v * .5, .4) } return }
    w.out = 0; w.high = Math.max(w.high, Math.min(depth, 1.1) + (run ? .3 : .15) * big); w.touched = 1
    const fast = run || v > 3.2
    if (!was) { // plunges in: a crown, sheets falling back, rings and bubbles
      const high = (fast ? 2.3 : .65) * Math.pow(big, .7) * (.4 + .6 * wet) * Math.min(1, .35 + v / 2.5); if (near < 60) { sheets(x, level, z, (fast ? 34 : 18) * (.4 + .6 * big) | 0, high, R * 1.3, (.035 + .085 * big) * (.6 + .4 * wet), ux * v * .35, uz * v * .35, .5 + 1.3 * big * (fast ? 1.6 : 1)); sheets(x, level, z, 14 * big | 0, high * 1.25, R, .014 + .016 * big, ux * v * .4, uz * v * .4, 1.2 + big); for (let i = 0; i < 5 + 7 * big; i++) { const a = rnd() * 6.283, r = R + rnd() * R * 2; foam(x + Math.cos(a) * r, level, z + Math.sin(a) * r, Math.cos(a) * .25, Math.sin(a) * .25, .03 + .06 * big * rnd(), 2 + 3 * rnd()) } }
      rings.collar(x, z, R * 1.5, .5 * big + .12, 1.2); rings.mud(x, z, Math.min(1, .35 + .5 * big)) }
    // standing or moving: the water stands up round the leg
    if ((q.still -= dt) <= 0) { q.still = v > .15 ? .09 : .45; rings.collar(x, z, R, (v > .15 ? .11 + .10 * Math.min(1, v) : .035) * (.5 + .5 * big), v > .15 ? .35 : 1.1); if (v <= .15 && rnd() < .3) rings.ring(x, z, 1, .08 + .12 * big) }
    if (v < .12) return
    q.go += moved; const step = fast ? .16 : .10 + R * .6
    if (q.go >= step) { q.go %= step; const push = Math.min(1.6, .35 + v * .5), amp = (.09 + .13 * big) * push, out = .22 + .16 * Math.min(v, 3), px = -uz, pz = ux, long = fast ? 1.3 : 1
      // wake: two arms that run out to the sides and on to the bank
      for (const s of [-1, 1]) { const X = x + px * s * R, Z = z + pz * s * R; rings.crest(X, Z, (px * s * .92 - ux * .1) * out, (pz * s * .92 - uz * .1) * out, step * 1.5 + R, .045 + R * .35, amp, (4 + 3 * big) * long); if (near < 30 && rnd() < .85) foam(X - ux * .05, level, Z - uz * .05, px * s * out * .9, pz * s * out * .9, .03 + .06 * big * rnd() + (fast ? .03 : 0), 2.5 + 3 * rnd()) }
      // bow wave before the leg
      rings.crest(x + ux * R * 1.4, z + uz * R * 1.4, ux * v * .6, uz * v * .6, R * 2 + .06, .04 + R * .3, amp * 1.15, .5)
      if (rnd() < .45) rings.mud(x - ux * R * 2, z - uz * R * 2, Math.min(.8, (.2 + .35 * big) * (depth < .9 ? 1 : .5)))
      if (near < 60) { if (fast) { sheets(x, level, z, 9 + 9 * big | 0, (.9 + 1.5 * big) * (.45 + .55 * wet), R, .045 + .075 * big, ux * v * .55, uz * v * .55, 1. + big); sheets(x, level, z, 3, 1.2 * big + .5, R, .014, ux * v * .8, uz * v * .8, 1.5) }
        else if (v > .6) sheets(x + ux * R, level, z + uz * R, 3 + 5 * big | 0, .08 + .13 * big * Math.min(v, 2.5), R * .9, .022 + .035 * big, ux * v * .8, uz * v * .8, .35) } } }
  ctx.events.on('step', e => { const x = e.position.x, z = e.position.z, level = B.level(x, z), depth = level < -90 ? 0 : level - W.height(x, z); if (depth < .06 || e.who === 'visitor' && ctx.visitor.speed < 2.3) return
    const big = Math.min(1.3, Math.max(.25, Math.pow(e.weight / 1500, .3))), run = (e as { run?: boolean }).run ?? (e.who === 'visitor'), high = (run ? 2.2 : .55) * big * Math.min(1, .35 + depth / .5), R = e.length * .3
    if (Math.hypot(x - ctx.visitor.position.x, z - ctx.visitor.position.z) > 60) return
    sheets(x, level, z, (run ? 40 : 16) * big | 0, high, R, .028 + .07 * big, 0, 0, .5 + big * (run ? 2 : .8)); sheets(x, level, z, 24 * big | 0, high * 1.3, R, .012 + .012 * big, 0, 0, 1.2 + big)
    for (let i = 0; i < 6 * big + 2; i++) { const a = rnd() * 6.283, r = R * (.8 + 1.6 * rnd()); foam(x + Math.cos(a) * r, level, z + Math.sin(a) * r, Math.cos(a) * .35, Math.sin(a) * .35, .04 + .08 * big * rnd(), 2.5 + 3 * rnd()) } })
  // prints of the same foot: from one to the next the toes drag through the mud
  const last = new Map<string, [number, number, number]>()
  ctx.events.on('tread', e => { const w = who(e.who), x = e.position.x, z = e.position.z, G = W.ground(x, z), l = B.level(x, z), deep = l < -90 ? 0 : l - W.height(x, z)
    if (deep <= .01 && w.out > 0 && w.out < 40 && w.high > .02 && G.sand + G.path > .4) add(x, W.height(x, z) + .012, z, 0, e.turn, 0, e.length * .55, 50 - w.out, 3, 0)
    const muddy = (e.ground === 'mud' || e.ground === 'swamp') && e.wet > .5 && e.sink > .012; if (muddy) w.mud = 1
    const key = e.who + e.foot + e.side, p = last.get(key); if (!muddy) { last.delete(key); return } last.set(key, [x, z, ctx.time])
    if (!p || !ground || e.who === 'visitor' && ctx.visitor.speed < 1.8 || ctx.time - p[2] > 9) return; const dx = x - p[0], dz = z - p[1], far = Math.hypot(dx, dz), L = e.length; if (far < L * .9 || far > L * 8 + 1.5 || deep > .1) return
    const turn = Math.atan2(-dx, -dz), ux = dx / far, uz = dz / far, side = (rnd() - .5) * L * .25, depth = Math.min(.035, .006 + e.sink * .35)
    // strongest where the foot leaves and where it comes in again
    for (const [a, b] of [[L * .35, far * (.5 + .2 * rnd())], [far * (.72 + .1 * rnd()), far - L * .4]]) if (b - a > L * .2) { const m = (a + b) / 2; ground.print(p[0] + ux * m - uz * side, p[1] + uz * m + ux * side, turn, b - a, depth, 'furrow', 1) } })
  return { update(dt: number) {
      if (animals) for (const a of animals.list as Animal[]) { if (a.far > 90) continue; const w = who(a.id), big = Math.min(1.3, Math.max(.35, Math.pow(a.mass / 4000, .3))), run = a.running
        w.out += dt; w.touched = 0
        for (let i = 0; i < a.legs.length; i++) { const l = a.legs[i], p = a.footAt(i), L = l.length * a.size; one(w, leg(w, i), p[0], p[1], p[2], L * .45, Math.max(.035, L * (l.front && a.legs.length > 2 ? .26 : .22)), big, run, a.far, dt) }
        if (!w.touched && w.high > 0) { w.high = Math.max(0, w.high - dt * (w.high / 130 + .001))
          if (w.drip > 0) { w.drip -= dt; if (a.far < 35) for (let n = dt * 26 * big * Math.min(1, w.drip / 4) + rnd(); n >= 1; n--) { const i = rnd() * a.legs.length | 0, p = a.footAt(i), r = a.legs[i].length * a.size * .25; add(p[0] + (rnd() - .5) * r, p[1] + rnd() * w.high * .8, p[2] + (rnd() - .5) * r, 0, 0, 0, .006 + .006 * rnd(), .55, 0, W.height(p[0], p[2])) } } }
        if (w.high > .03) a.line = a.ground + w.high
        if (w.mud > .02) { w.mud = Math.max(0, w.mud - dt / 240); const k = Math.min(1, w.mud * 1.6); a.mud = Math.max(a.mud, .8 + .2 * k); a.soil[0] += (.050 - a.soil[0]) * k; a.soil[1] += (.032 - a.soil[1]) * k; a.soil[2] += (.018 - a.soil[2]) * k; a.soil[3] = Math.max(a.soil[3], k) } }
      const v = ctx.visitor, f = walk?.feet
      if (f) { const w = who('visitor'), run = v.speed > 2.3; w.out += dt; w.touched = 0; for (let i = 0; i < 2; i++) one(w, leg(w, i), f[i].x, f[i].y, f[i].z, .03, .075, .34, run, 0, dt); if (!w.touched && w.high > 0) w.high = Math.max(0, w.high - dt / 200)
        // running through the shallows: the spray of his own feet flies up before his eyes
        const l = B.level(v.position.x, v.position.z), depth = l < -90 ? 0 : l - W.height(v.position.x, v.position.z); if (run && depth > .04 && depth < .75 && dt > 0) { const sx = -Math.sin(v.turn), sz = -Math.cos(v.turn); for (let n = dt * 170 * Math.min(1, depth / .2) + rnd(); n >= 1; n--) { const side = (rnd() - .5) * 1.5, a = .7 + rnd() * 1.1; add(v.position.x + sx * a + sz * side * .5, l + .02, v.position.z + sz * a - sx * side * .5, sx * v.speed * (.8 + .5 * rnd()) + sz * side, 3 + 2.8 * rnd(), sz * v.speed * (.8 + .5 * rnd()) - sx * side, .02 + .055 * rnd() * rnd(), 1.1, 0, l) } } }
      for (const m of meshes) m.visible = ctx.time <= until } }
}
