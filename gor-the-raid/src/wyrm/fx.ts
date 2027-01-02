import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
/* What the wyrm does to the lake: water and snow in the air, slabs of ice with their own weight, the black channel and the holes it leaves, cracks, and the dark shape under the ice. Nothing here needs another system */
export type Spray = 'drop' | 'sheet' | 'powder' | 'mist' | 'drip'
const KIND: Record<Spray, number> = { drop: 0, sheet: 1, powder: 2, mist: 3, drip: 4 }
/** one point of the channel behind it: middle, half width, age. The same numbers are what an ice shader would need */
export interface Cut { x: number; z: number; w: number; t: number }
const SLABS = 1400, BITS = 7000, CHAN = 260, HOLES = 14, SHADE = 48, CRACKS = 40
let sd = 1234; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 }

export function fx(ctx: Ctx, owner: string) {
  const level = 1.86, ground = (x: number, z: number) => Math.max(level, ctx.world.height(x, z))
  // ---------------------------------------------------------------- in the air
  const quad = new THREE.InstancedBufferGeometry; quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6)
  const buf = (g: THREE.BufferGeometry, name: string, n: number, size = 4) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); return a }
  const A = buf(quad, 'iA', BITS), V = buf(quad, 'iV', BITS), K = buf(quad, 'iK', BITS); (A.array as Float32Array).fill(-99); quad.instanceCount = BITS; let at = 0
  const bits = surface({ name: 'wyrm spray', blend: true, side: THREE.DoubleSide, vertex: `in vec3 position; in vec4 iA, iV, iK; out vec2 vU; flat out vec4 vK; flat out vec3 vE;
void place(out vec3 P, out vec3 N){ float t = uTime - iA.w, q = t / iK.y, k = iK.x, seed = iK.w; N = vec3(0., 1., 0.); P = iA.xyz; vU = position.xy; vK = vec4(k, clamp(q, 0., 1.), seed, 0.); vE = N; if (q < 0. || q >= 1.) { gone = true; return; }
  float drag = k < .5 ? .35 : k < 1.5 ? .5 : k < 2.5 ? 2.2 : k < 3.5 ? 1.6 : .2, G = k < .5 ? 9.8 : k < 1.5 ? 9.8 : k < 2.5 ? 1.3 : k < 3.5 ? .25 : 9.8; float e = (1. - exp(-drag * t)) / drag; vec3 c = iA.xyz + iV.xyz * e - vec3(0., G * (t - e) / drag, 0.); if (c.y < 1.8 && k < 1.5) { gone = true; return; }
  float R = iK.z * (k > .5 && k < 1.5 ? .5 + 1.3 * sqrt(q) : k > 1.5 && k < 3.5 ? .35 + 1.5 * (1. - exp(-2. * t)) : 1.); vec3 vel = iV.xyz * exp(-drag * t) - vec3(0., G * e, 0.), d = normalize(uEye - c), x, u;
  if (k > .5 && k < 1.5) { /* a torn sheet of water: lies along the way it flies */ vec3 w = vel - d * dot(vel, d); u = normalize(w + vec3(0., 1e-3, 0.)); x = normalize(cross(u, d)); float r = (seed - .5) * 1.1; vec3 X = x * cos(r) + u * sin(r); u = u * cos(r) - x * sin(r); x = X; R = min(R, .11 * distance(c, uEye)); P = c + (x * position.x * (.7 + .5 * seed) + u * position.y * (1.15 + min(1., length(w) * .07))) * R; }
  else if (k > .5 && k < 3.5) { float r = seed * 40. + t * (seed - .5); x = normalize(cross(vec3(0., 1., 0.), d)); u = cross(d, x); R = min(R, .11 * distance(c, uEye)); vec3 X = x * cos(r) + u * sin(r); u = u * cos(r) - x * sin(r); x = X; P = c + (x * position.x + u * position.y) * R; } else { u = normalize(vel + 1e-4); x = normalize(cross(u, d)); float l = clamp(length(vel) * .022 / R, 1., 9.); P = c + x * position.x * R + u * position.y * R * l; }
  vE = d; vK.w = distance(c, uEye); if (vK.w < .25) gone = true; }`,
    fragment: `in vec2 vU; flat in vec4 vK; flat in vec3 vE; Surface look(vec3 P, vec3 N){ float r = length(vU), k = vK.x, seed = vK.z * 31., q = vK.y; Surface s; if (r > 1.) discard;
  if (k < .5 || k > 3.5) { s = plain(vec3(.42, .50, .55), normalize(vE + vec3(vU.x, .4, vU.y)), .08); s.thin = .8; s.through = vec3(.9, 1., 1.1); s.alpha = .72 * smoothstep(1., .25, r) * (1. - q * q) * smoothstep(.7, 2.4, vK.w); s.glow = around(P, vec3(0., 1., 0.)) * .12; return s; }
  if (r > .93 || q > .9) discard; float a = sn3(vec3(vU * 2.2, seed)), b = sn3(vec3(vU * 6.5, seed + 7.)), c = sn3(P * 17.), m = smoothstep(1., .15, r + (a - .5) * 1.3 + (b - .5) * .7); m *= smoothstep(.8, 3.5, vK.w) * smoothstep(0., .05, q); if (k > 1.5 && m < .06) discard;
  if (k < 1.5) { /* no ball: a ragged outline, strands along the flight, and it falls into drops as it ages */ float o = sn3(vec3(vU * vec2(1.9, 1.3), seed + 2.)), st = sn3(vec3(vU.x * 6.5 + (o - .5) * 2., vU.y * 2.1 + q * 1.6, seed + 11.)), dr = sn3(P * 27. + seed), body = smoothstep(.98, .2, r * 1.1 + (o - .5) * 2.1 + (b - .5) * .5) * smoothstep(.93, .6, r), t = mix(.36, .6, q); m = body * smoothstep(t, t + .2, st * .55 + dr * .38 + body * .1) * smoothstep(.8, 3.5, vK.w) * smoothstep(0., .05, q) * pow(1. - q, .9); if (m < .03) discard; s = plain(mix(vec3(.16, .23, .28), vec3(.72, .78, .82), smoothstep(.3, .75, st * .5 + dr * .5)), normalize(vE + vec3(st, b, .5) - .5), .25); s.thin = .7; s.through = vec3(.85, .97, 1.1); s.alpha = clamp(m * 1.2, 0., .9); return s; }
  m *= (.45 + .9 * c) * pow(1. - q, 1.3); s = plain(FRESH * (k < 2.5 ? 1. : .9), normalize(vE + vec3(a, b, .5) - .5), 1.); s.thin = .85; s.through = vec3(1.); s.alpha = clamp(m * (k < 2.5 ? .7 : .17), 0., .9); if (s.alpha < .008) discard; return s; }` })
  ctx.frame.add(owner, quad, bits, ['blend'], 60)
  const fly = (kind: Spray, p: THREE.Vector3, v: THREE.Vector3, o: { n?: number; spread?: number; size?: number; life?: number; box?: number } = {}) => { const n = o.n ?? 8, w = o.spread ?? 1, b = KIND[kind], size = o.size ?? [.035, .5, .25, 1.1, .012][b], life = o.life ?? [1.8, 1.7, 2.2, 3.2, 1.3][b], box = o.box ?? .2
    for (let i = 0; i < n; i++) { const q = at * 4; at = (at + 1) % BITS; const e = () => (rnd() + rnd() - 1) * w; A.array.set([p.x + (rnd() - .5) * 2 * box, p.y + (rnd() - .5) * box * .5, p.z + (rnd() - .5) * 2 * box, ctx.time + rnd() * .05], q); V.array.set([v.x + e(), v.y + e(), v.z + e()], q); K.array.set([b, life * (.6 + .7 * rnd()), size * (.5 + rnd()), rnd()], q) } A.needsUpdate = V.needsUpdate = K.needsUpdate = true }

  // ---------------------------------------------------------------- slabs
  const sg = new THREE.InstancedBufferGeometry; { const pos: number[] = [], idx: number[] = [], N = 9
    // a corner = (which corner, which ring, 1): ring 0 top, 1 the chipped edge, 2 bottom; the shape itself comes from the piece's own dice in the shader
    for (let i = 0; i < N; i++) pos.push(i, 0, 1); for (let i = 0; i < N; i++) pos.push(i, 1, 1); for (let i = 0; i < N; i++) pos.push(i, 2, 1); const top = pos.length / 3; pos.push(0, 0, 0); const bot = pos.length / 3; pos.push(0, 2, 0)
    for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(top, j, i, bot, 2 * N + i, 2 * N + j); for (const r of [0, 1]) idx.push(r * N + i, r * N + j, (r + 1) * N + i, (r + 1) * N + i, r * N + j, (r + 1) * N + j) }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx) }
  sg.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); const iP = buf(sg, 'iP', SLABS), iQ = buf(sg, 'iQ', SLABS), iS = buf(sg, 'iS', SLABS); sg.instanceCount = 0
  const slab = surface({ name: 'wyrm ice slabs', side: THREE.DoubleSide, vertex: `in vec3 position; in vec4 iP, iQ, iS; out vec3 vO; out vec2 vL;
#ifndef CAST
uniform vec4 uChest;
#endif
vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
float d_(float a){ return fract(sin(a * 91.73 + iS.w * 37.11) * 4375.85); }
void place(out vec3 P, out vec3 N){
#ifndef CAST
  vec3 see_ = uChest.xyz - uEye, by_ = iP.xyz - uEye; float far_ = max(length(see_), .01), on_ = dot(by_, see_) / far_; if (distance(iP.xyz, uEye) < 1.0 + iS.x * 1.1 && iP.y > uEye.y - .9 || uChest.w > 0. && on_ > 0. && on_ < far_ + .3 && length(by_ - see_ / far_ * on_) < .55 + iS.x * .6) { /* right before the eye it would be a black wall */ gone = true; P = iP.xyz; N = vec3(0., 1., 0.); return; }
#endif
  float i = position.x, ring = position.y; vec3 q = vec3(0.); vL = vec2(ring, position.z);
  if (position.z > .5) { float a = (i + .8 * (d_(i) - .5)) / 9. * 6.2832, r = .5 * (.55 + .75 * d_(i + 20.)); vec2 c = vec2(cos(a), sin(a)); float k = ring < .5 ? .80 + .16 * d_(i + 40.) : 1.; q.xz = c * r * k;
    // one side has broken off at a slant
    float la = d_(61.) * 6.2832, lean = max(0., dot(c, vec2(cos(la), sin(la)))); if (ring > 1.5) q.xz *= 1. - .55 * lean + .2 * (d_(i + 70.) - .5);
    q.y = ring < .5 ? .5 - .22 * d_(i + 80.) * d_(i + 81.) : ring < 1.5 ? .22 - .3 * d_(i + 90.) : -.5 + .25 * d_(i + 95.); }
  else q.y = ring < 1. ? .5 + .08 * d_(7.) : -.55;
  q *= iS.xyz; vO = q + iS.w * 3.1; P = iP.xyz + rot(iQ, q); N = rot(iQ, vec3(0., ring < 1.5 ? 1. : -1., 0.));
#ifdef CAST
  if (iS.x < 1.) gone = true; P -= uSun * .35; /* into the sun map a little behind: its coarse points would stripe the piece's own face */
#endif
}`,
    fragment: `in vec3 vO; in vec2 vL; Surface look(vec3 P, vec3 N0){ vec3 N = normalize(cross(dFdx(P), dFdy(P))); if (dot(N, uEye - P) < 0.) N = -N; float a = sn3(vO * 1.3), b = sn3(vO * 7.), c = sn3(vO * 31.), d = sn3(vO * 90.); vec3 M = normalize(N + (vec3(b, c, d) - .5) * .5); Surface s;
  // the old top of the lake: snow where it lay
  if (vL.x < .08 || vL.y < .5 && vL.x < .9) { float snow = smoothstep(.36, .52, a * .6 + b * .25 + c * .15); s = plain(mix(vec3(.045, .062, .075) * (.7 + .7 * b), FRESH * (.82 + .18 * d), snow), normalize(N + (vec3(b, c, d) - .5) * mix(.08, .4, snow)), mix(.09, .85, snow)); return s; }
  // the break: a white torn band at the rim, clear dark ice with bubbles below
  float rim = smoothstep(1.25, .75, vL.x + (b - .5) * .9 + (c - .5) * .6), bub = smoothstep(.80, .90, sn3(vO * vec3(24., 40., 24.))) + .6 * smoothstep(.83, .93, sn3(vO * 63.)), crk = smoothstep(.035, .0, abs(sn3(vO * vec3(3., 9., 3.)) - .5));
  vec3 col = mix(vec3(.010, .024, .031), vec3(.060, .095, .108), smoothstep(.3, .8, a * .6 + b * .4)); col = mix(col, vec3(.40, .47, .49), clamp(bub + crk * .35, 0., 1.)); col = mix(col, vec3(.55, .61, .63) * (.7 + .5 * d), rim * (.55 + .45 * c));
  s = plain(col, normalize(mix(N, M, .3 + .7 * rim)), mix(.07, .55, rim)); s.wet = .5; s.thin = .5 * (1. - rim); s.through = vec3(.6, .95, 1.); s.glow = vec3(.55, .85, .92) * around(P, normalize(P - uEye)) * .13 * (1. - rim) * (.5 + b) + col * around(P, vec3(0., 1., 0.)) * .25; return s; }` })
  ctx.frame.add(owner, sg, slab, ['main', 'cast'], 3)
  interface Slab { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; w: THREE.Vector3; s: THREE.Vector3; rest: boolean; float: boolean; seed: number; t: number; off: boolean }
  const slabs: Slab[] = []; let next = 0, moving = 0; const QA = new THREE.Quaternion, AX = new THREE.Vector3, UP = new THREE.Vector3(0, 1, 0)
  const put = (i: number) => { const b = slabs[i]; iP.array.set([b.p.x, b.p.y, b.p.z, 0], i * 4); iQ.array.set([b.q.x, b.q.y, b.q.z, b.q.w], i * 4); iS.array.set([b.s.x, b.s.y, b.s.z, b.seed], i * 4) }
  /** size = across in metres; v = where it is thrown */
  const throwSlab = (x: number, y: number, z: number, v: THREE.Vector3, size: number, spin = 1) => { const i = next; next = (next + 1) % SLABS; const b = slabs[i] ??= { p: new THREE.Vector3, v: new THREE.Vector3, q: new THREE.Quaternion, w: new THREE.Vector3, s: new THREE.Vector3, rest: false, float: false, seed: 0, t: 0, off: false }
    b.p.set(x, y, z); b.v.copy(v); b.q.setFromAxisAngle(AX.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), rnd() * .7); b.w.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(spin * 7 / Math.max(.6, size)); b.s.set(size, (size > .6 ? Math.min(.5, .24 + size * .11) : size * .55) * (.8 + .35 * rnd()), size * (.6 + .5 * rnd())); b.rest = b.float = b.off = false; b.seed = rnd() * 20; b.t = 0; sg.instanceCount = Math.max(sg.instanceCount, i + 1); put(i); iP.needsUpdate = iQ.needsUpdate = iS.needsUpdate = true }

  // ---------------------------------------------------------------- black water: channel, holes
  const cuts: Cut[] = [], holes: { x: number; z: number; r: number; t: number }[] = []
  const cg = new THREE.BufferGeometry, cp = new Float32Array(CHAN * 2 * 3), ce = new Float32Array(CHAN * 2 * 2); { const idx: number[] = []; for (let i = 0; i < CHAN - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); cg.setAttribute('position', new THREE.BufferAttribute(cp, 3).setUsage(THREE.DynamicDrawUsage)); cg.setAttribute('e', new THREE.BufferAttribute(ce, 2).setUsage(THREE.DynamicDrawUsage)); cg.setIndex(idx); cg.setDrawRange(0, 0); cg.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6) }
  const WATER = `Surface water(vec3 P, vec2 e){ float t = uTime; vec3 q = vec3(P.xz * 1.3, t * .7), r = vec3(P.xz * 4.1 + 3., t * 1.3); float d = .05; vec2 g = vec2(sn3(q + vec3(d, 0., 0.)) - sn3(q - vec3(d, 0., 0.)), sn3(q + vec3(0., d, 0.)) - sn3(q - vec3(0., d, 0.))) * 1.5 + vec2(sn3(r + vec3(d, 0., 0.)) - sn3(r - vec3(d, 0., 0.)), sn3(r + vec3(0., d, 0.)) - sn3(r - vec3(0., d, 0.))) * .8;
  vec3 M = normalize(vec3(g.x, 1., g.y)), V = normalize(uEye - P), Q = reflect(-V, M); Q.y = abs(Q.y); float F = .02 + .98 * pow(1. - max(dot(V, M), 0.), 5.);
  float line = .13 + .16 * sn3(vec3(normalize(Q.xz + 1e-4) * 9., 1.)) + .06 * sn3(vec3(normalize(Q.xz + 1e-4) * 41., 2.)); float open = smoothstep(line - .02, line + .05, Q.y); vec3 refl = mix(vec3(.018, .028, .032), vec3(.30, .42, .62) + vec3(.35, .28, .16) * pow(1. - Q.y, 4.), open) * uDay;
  float big = sn3(vec3(P.xz * .8, 9.)), mid = sn3(vec3(P.xz * 3.4, 14.)), cell = sn3(vec3(P.xz * 23., 4.)), fine = sn3(vec3(P.xz * 61., 8.)), edge = abs(e.x);
  float slush = smoothstep(.72, .80, big * .3 + mid * .5 + cell * .2 + .30 * smoothstep(.55, 1., edge)), foam = smoothstep(.55, .75, sn3(vec3(P.xz * 7. + g * 2., t * .4))) * smoothstep(.55, .80, big + .35 * smoothstep(.5, 1., edge) - .1) * step(.45, fine), bit = step(.86, cell) * step(.5, mid);
  Surface s = plain(vec3(.012, .022, .026) * .35, M, .08); s.ao = .12; s.rough = .14; s.glow = refl * min(F, .6);
  float w = clamp(max(slush, max(foam * .85, bit)), 0., 1.); s.color = mix(s.color, mix(vec3(.10, .16, .18), vec3(.55, .62, .66), smoothstep(.35, .8, fine * .5 + cell * .5)), w); s.rough = mix(s.rough, .6, w); s.ao = mix(s.ao, .9, w); s.glow *= 1. - w; return s; }`
  const chan = surface({ name: 'wyrm channel', side: THREE.DoubleSide, vertex: `in vec3 position; in vec2 e; out vec2 vE; void place(out vec3 P, out vec3 N){ P = position; P.y += .0016 * distance(P, uEye); N = vec3(0., 1., 0.); vE = e; }`,
    fragment: `in vec2 vE; ${WATER} Surface look(vec3 P, vec3 N){ if (abs(vE.x) > .80 + .42 * sn3(vec3(P.xz * 1.1, 2.)) - .22 * sn3(vec3(P.xz * 4., 5.))) discard; return water(P, vE); }` })
  ctx.frame.add(owner, cg, chan, ['main'], 1)
  const hg = new THREE.InstancedBufferGeometry; { const d = new THREE.CircleGeometry(1.25, 72); d.rotateX(-Math.PI / 2); hg.setAttribute('position', d.getAttribute('position')); hg.setIndex(d.getIndex()); hg.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6) } const iH = buf(hg, 'iH', HOLES); hg.instanceCount = 0
  const hole = surface({ name: 'wyrm hole', side: THREE.DoubleSide, vertex: `in vec3 position; in vec4 iH; out vec2 vE; void place(out vec3 P, out vec3 N){ float a = atan(position.z, position.x), lim = 1. + .10 * sin(a * 3. + 1.) + .07 * sin(a * 7.); vec2 q = position.xz * lim * iH.z; P = vec3(iH.x + q.x, iH.w, iH.y + q.y); P.y += .0016 * distance(P, uEye); N = vec3(0., 1., 0.); vE = vec2(length(position.xz), 0.); }`,
    fragment: `in vec2 vE; ${WATER} Surface look(vec3 P, vec3 N){ if (vE.x > .98 + .3 * sn3(vec3(P.xz * 1.3, 2.)) - .16 * sn3(vec3(P.xz * 5., 5.))) discard; return water(P, vE); }` })
  ctx.frame.add(owner, hg, hole, ['main'], 2)
  /** opens a hole of radius r: black water, a torn rim of slabs standing round it */
  let opened = 0; const openHole = (x: number, z: number, r: number) => { const i = opened++ % HOLES; holes[i] = { x, z, r, t: ctx.time }; iH.array.set([x, z, r, ground(x, z) + .02], i * 4); iH.needsUpdate = true; hg.instanceCount = Math.min(HOLES, holes.length)
    const u = ctx.shared.uHole.value as THREE.Vector4; if (u.w < .5) u.set(x, z, r, 1)
    for (let k = 0, n = Math.round(r * 5); k < n; k++) { const a = (k + rnd() * .6) / n * 6.283, q = r * (1.0 + .14 * rnd()), size = .7 + rnd() * 1.3, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; throwSlab(px, ground(px, pz) + .08, pz, AX.set(0, 0, 0), size, 0); const j = (next + SLABS - 1) % SLABS, b = slabs[j]; b.q.setFromAxisAngle(AX.set(-Math.sin(a), 0, Math.cos(a)), (.12 + .5 * rnd())); QA.setFromAxisAngle(UP, -a); b.q.multiply(QA); b.rest = true; put(j) } }
  /** the serpent passes here on top of the ice: the channel grows */
  const channel = (x: number, z: number, w: number) => { const l = cuts[cuts.length - 1]; if (l && Math.hypot(x - l.x, z - l.z) < 1.1) return false; cuts.push({ x, z, w, t: ctx.time }); if (cuts.length > CHAN) cuts.shift()
    for (let i = 0; i < cuts.length; i++) { const c = cuts[i], a = cuts[Math.max(0, i - 1)], b = cuts[Math.min(cuts.length - 1, i + 1)]; let tx = b.x - a.x, tz = b.z - a.z; const d = Math.hypot(tx, tz) || 1; tx /= d; tz /= d; const gap = i > 0 && Math.hypot(c.x - a.x, c.z - a.z) > 5 || Math.hypot(b.x - c.x, b.z - c.z) > 5; const W = gap ? 0 : c.w * (i === 0 || i === cuts.length - 1 ? .2 : 1)
      for (const [j, side] of [[0, -1], [1, 1]]) { const px = c.x - tz * side * W, pz = c.z + tx * side * W; cp.set([px, ground(px, pz) + .025, pz], (i * 2 + j) * 3); ce.set([side, 0], (i * 2 + j) * 2) } }
    cg.setDrawRange(0, Math.max(0, cuts.length - 1) * 6); cg.attributes.position.needsUpdate = true; cg.attributes.e.needsUpdate = true; return true }
  /** floating or thrown here: is there open water */ const wet = (x: number, z: number) => { for (const h of holes) if (Math.hypot(x - h.x, z - h.z) < h.r * .95) return true; for (let i = cuts.length - 1; i >= 0; i -= 2) if (Math.hypot(x - cuts[i].x, z - cuts[i].z) < cuts[i].w * .7) return true; return false }

  // ---------------------------------------------------------------- the dark shape under the ice
  const dg = new THREE.BufferGeometry, dp = new Float32Array(SHADE * 2 * 3), de = new Float32Array(SHADE * 2 * 2); { const idx: number[] = []; for (let i = 0; i < SHADE - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3).setUsage(THREE.DynamicDrawUsage)); dg.setAttribute('e', new THREE.BufferAttribute(de, 2).setUsage(THREE.DynamicDrawUsage)); dg.setIndex(idx); dg.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6) }
  const dark = surface({ name: 'wyrm under the ice', blend: true, side: THREE.DoubleSide, vertex: `in vec3 position; in vec2 e; out vec2 vE; void place(out vec3 P, out vec3 N){ P = position; P.y += .0022 * distance(P, uEye); N = vec3(0., 1., 0.); vE = e; }`,
    fragment: `in vec2 vE; Surface look(vec3 P, vec3 N){ if (vE.y < .02) discard; float a = sn3(vec3(P.xz * .7, uTime * .2)), b = sn3(vec3(P.xz * 2.9, 4.)), x = abs(vE.x + (a - .5) * .35 + (b - .5) * .14), m = smoothstep(1., .3, x) * vE.y; if (m < .01) discard; float belly = smoothstep(.55, .0, x); Surface s = plain(mix(vec3(.006, .016, .022), vec3(.001, .003, .005), belly), N, .12); s.alpha = min(.97, m * (.74 + .26 * belly) * (.85 + .3 * b)); s.glow = around(P, reflect(normalize(P - uEye), N)) * .05; return s; }` })
  ctx.frame.add(owner, dg, dark, ['blend'], 0)
  // where it waits under the ice: a dark round, and its two eyes burn up through it. uOmen: x, z, how strong, the way it looks
  const uOmen = { value: new THREE.Vector4(0, 0, 0, 0) }, og = new THREE.BufferGeometry; { const d = new THREE.CircleGeometry(4.2, 40); d.rotateX(-Math.PI / 2); const at = [...d.getAttribute('position').array], n = at.length / 3; /* and a haze over it, lit from below: seen over the slabs from a low eye (z 99 = it turns to the eye) */ at.push(-1, 0, 99, 1, 0, 99, 1, 1, 99, -1, 1, 99); og.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); og.setIndex([...d.getIndex()!.array, n, n + 1, n + 2, n, n + 2, n + 3]); og.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); og.setDrawRange(0, 0) } const omenAt = { value: 0 }
  const omen_ = surface({ name: 'wyrm waits under the ice', blend: true, side: THREE.DoubleSide, uniforms: { uOmen, uOmenY: omenAt }, vertex: `in vec3 position; uniform vec4 uOmen; uniform float uOmenY; out vec2 vE; flat out float vF; void place(out vec3 P, out vec3 N){ vF = step(50., position.z); N = vec3(0., 1., 0.); if (vF > .5) { P = vec3(uOmen.x, uOmenY - .1, uOmen.y); vec3 d = normalize(vec3(uEye.x - P.x, 0., uEye.z - P.z)); P += vec3(d.z, 0., -d.x) * position.x * 2.9 + vec3(0., position.y * 4.4, 0.) + d * .6; vE = position.xy; return; } P = vec3(uOmen.x + position.x, uOmenY, uOmen.y + position.z); P.y += .0026 * distance(P, uEye); vE = position.xz; }`,
    fragment: `in vec2 vE; flat in float vF; uniform vec4 uOmen; Surface look(vec3 P, vec3 N){ if (vF > .5) { float n1 = sn3(vec3(P.xz * .9, P.y * .8 - uTime * 2.1)), n2 = sn3(vec3(P.xz * 2.6, P.y * 2.1 - uTime * 3.7)), x = vE.x * (1.25 - .35 * vE.y) + (n1 - .5) * .5, h = vE.y, g = exp(-x * x * 5.5) * smoothstep(1., .25, h) * smoothstep(0., .07, h) * mix(.35, 1., smoothstep(.2, .8, n1 * .6 + n2 * .4 + .2 * (1. - h))) * smoothstep(1., .55, abs(vE.x)) * smoothstep(.62, .30, abs(normalize(P - uEye).y)); Surface s = plain(vec3(.5, .56, .6), N, 1.); float far_ = smoothstep(4., 13., distance(P, uEye)); s.glow = vec3(1., .40, .09) * (2.4 * (1. - h) * (1. - h) + .25 + .5 * far_) * (.45 + .55 * far_) * uOmen.z; s.alpha = clamp(g * mix(.5, .95, far_), 0., .8) * uOmen.z; if (s.alpha < .01) discard; return s; } float r = length(vE) / 4.2, a = sn3(vec3(P.xz * 1.1, uTime * .6)), b = sn3(vec3(P.xz * 3.3, uTime * 1.7)), c = sn3(vec3(P.xz * 9., uTime * .5 + 3.)); vec2 f = vec2(-sin(uOmen.w), -cos(uOmen.w)), q = vE + (vec2(a, b) - .5) * .7; float al = dot(q, f), si = abs(dot(q, vec2(-f.y, f.x))) - .95, e = al * al + si * si;
  float k = uOmen.z, hot = exp(-e * 11.), halo = exp(-e * 1.5), m = smoothstep(1., .35, r + (a - .5) * .5) * .82; Surface s = plain(vec3(.002, .006, .008), N, .2); s.glow = vec3(1., .36, .06) * (hot * 7. + halo * .55 * (.6 + .8 * c)) * k; s.alpha = clamp(max(m, min(1., halo * 1.3)), 0., .95) * k * smoothstep(1., .8, r); if (s.alpha < .01) discard; return s; }` })
  ctx.frame.add(owner, og, omen_, ['blend'], 61)
  const omen = (x: number, z: number, k: number, turn: number) => { uOmen.value.set(x, z, k, turn); omenAt.value = ground(x, z) + .035; og.setDrawRange(0, k > .01 ? 126 : 0) }
  /** the slabs that lie round there are struck from below */ const jolt = (x: number, z: number, r: number, v: number) => { for (const b of slabs) { if (!b || !b.rest || Math.random() > .5) continue; const d = Math.hypot(b.p.x - x, b.p.z - z); if (d > r) continue; const k = v * (1 - .6 * d / r) / Math.max(.7, Math.sqrt(b.s.x)); b.rest = b.float = false; b.v.set((rnd() - .5) * .5, k * (.6 + .6 * rnd()), (rnd() - .5) * .5); b.w.set(rnd() - .5, 0, rnd() - .5).multiplyScalar(1.2) } }
  /** 48 points of the spine: x, z, half width, strength (0 = above the ice or too deep) */
  const shadow = (pts: Float32Array) => { for (let i = 0; i < SHADE; i++) { const a = Math.max(0, i - 1) * 4, b = Math.min(SHADE - 1, i + 1) * 4, x = pts[i * 4], z = pts[i * 4 + 1], w = pts[i * 4 + 2] * 1.5; let tx = pts[b] - pts[a], tz = pts[b + 1] - pts[a + 1]; const d = Math.hypot(tx, tz) || 1; tx /= d; tz /= d
      for (const [j, side] of [[0, -1], [1, 1]]) { const px = x - tz * side * w, pz = z + tx * side * w; dp.set([px, ground(px, pz) + .02, pz], (i * 2 + j) * 3); de.set([side, pts[i * 4 + 3]], (i * 2 + j) * 2) } } dg.attributes.position.needsUpdate = true; dg.attributes.e.needsUpdate = true; let most = 0; for (let i = 0; i < SHADE; i++) most = Math.max(most, pts[i * 4 + 3]); dg.setDrawRange(0, most > .02 ? (SHADE - 1) * 6 : 0) }

  // ---------------------------------------------------------------- cracks
  const kg = new THREE.InstancedBufferGeometry; kg.setAttribute('position', quad.getAttribute('position')); kg.setIndex(quad.getIndex()); kg.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6); const iC = buf(kg, 'iC', CRACKS), iD = buf(kg, 'iD', CRACKS); kg.instanceCount = 0; let ck = 0
  const crack = surface({ name: 'wyrm cracks', blend: true, side: THREE.DoubleSide, vertex: `in vec3 position; in vec4 iC, iD; out vec2 vE; flat out vec2 vD; void place(out vec3 P, out vec3 N){ P = vec3(iC.x + position.x * iC.z, iC.w, iC.y + position.y * iC.z); P.y += .0009 * distance(P, uEye); /* above the ice, below the open water: no cracks across a channel */ N = vec3(0., 1., 0.); vE = position.xy; vD = vec2(min(1., (uTime - iD.x) * 2.2), iD.y); }`,
    fragment: `in vec2 vE; flat in vec2 vD; Surface look(vec3 P, vec3 N){ float r = length(vE), a = atan(vE.y, vE.x), n1 = sn3(vec3(vE * 5., vD.y)), n2 = sn3(vec3(vE * 17., vD.y + 3.)); if (r > 1. || r > vD.x + .05) discard; float ray = abs(fract(a * 1.75 + (n1 - .5) * .7 + vD.y) - .5) * r * 3.2, ring = abs(fract(r * 3.1 + (n1 - .5) * 1.4 + n2 * .2) - .5) * .33, w = .034 * (1.3 - r), line = max(smoothstep(w, w * .2, ray), smoothstep(w * .6, w * .1, ring) * step(.45, n1)); float white = smoothstep(.09, .0, ray) * n2 * .6; float m = max(line, white) * smoothstep(1., .55, r); if (m < .02) discard; Surface s = plain(mix(vec3(.62, .72, .78), vec3(.004, .010, .014), line), N, .3); s.alpha = m * .92; return s; }` })
  ctx.frame.add(owner, kg, crack, ['blend'], 1)
  const cracks = (x: number, z: number, r: number) => { const i = ck; ck = (ck + 1) % CRACKS; kg.instanceCount = Math.max(kg.instanceCount, i + 1); iC.array.set([x, z, r, level + .011], i * 4); iD.array.set([ctx.time, rnd() * 9, 0, 0], i * 4); iC.needsUpdate = iD.needsUpdate = true }

  /** slabs that lie flush over the place and are pushed up (k 0..1), before they fly */
  const bulge: { b: number; a: number; r: number }[] = [], lifted = (x: number, z: number, r: number) => { bulge.length = 0; for (let n = 0; n < 16; n++) { const a = (n % 8) / 8 * 6.283 + (n < 8 ? 0 : .39), q = n < 8 ? r * .35 : r * .8; throwSlab(x + Math.cos(a) * q, ground(x, z) - .2, z + Math.sin(a) * q, W.set(0, 0, 0), n < 8 ? 1.8 : 1.5, 0); const i = (next + SLABS - 1) % SLABS; slabs[i].rest = true; bulge.push({ b: i, a, r: q }) } }
  const heave = (k: number) => { for (let n = 0; n < bulge.length; n++) { const { b: i, a, r } = bulge[n], b = slabs[i]; if (!b) continue; b.p.y = ground(b.p.x, b.p.z) - .25 + k * k * (n < 8 ? .9 : .42); b.q.setFromAxisAngle(AX.set(-Math.sin(a), 0, Math.cos(a)), k * (n < 8 ? .45 : .2) + .03 * k * Math.sin(ctx.time * 40 + n)); put(i) } iP.needsUpdate = iQ.needsUpdate = true; void P }
  /** they go with the burst */ const loose = () => { for (const { b: i, a } of bulge) { const b = slabs[i]; if (!b) continue; b.rest = false; b.v.set(Math.cos(a) * (2 + rnd() * 4), 8 + rnd() * 5, Math.sin(a) * (2 + rnd() * 4)); b.w.set(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(5) } bulge.length = 0 }
  const P = new THREE.Vector3, W = new THREE.Vector3
  const update = (dt: number) => {
    const h = Math.min(dt, .033); moving = 0
    for (let i = 0; i < slabs.length; i++) { const b = slabs[i]; if (!b) continue; if (b.rest) { if (!b.float) continue; b.t += dt; b.p.y = ground(b.p.x, b.p.z) + .03 + .03 * Math.sin(ctx.time * 1.7 + b.seed); b.p.x += b.v.x * h; b.p.z += b.v.z * h; b.v.multiplyScalar(Math.exp(-h * .5)); put(i); moving++; continue }
      b.v.y -= 9.8 * h; b.p.addScaledVector(b.v, h); const sp = b.w.length(); if (sp > 1e-3) b.q.premultiply(QA.setFromAxisAngle(AX.copy(b.w).divideScalar(sp), sp * h)); b.t += dt
      const g = ground(b.p.x, b.p.z), up = AX.set(0, 1, 0).applyQuaternion(b.q), tilt = Math.sqrt(Math.max(0, 1 - up.y * up.y)), low = b.p.y - b.s.y / 2 - tilt * b.s.x * .42
      if (low < g && b.v.y < 0) { const hit = -b.v.y; if (wet(b.p.x, b.p.z)) { if (hit > 2) { fly('drop', P.set(b.p.x, g + .1, b.p.z), W.set(0, hit * .55, 0), { n: Math.min(40, 6 + hit * b.s.x * 3), spread: 1.6, box: b.s.x * .4 }); fly('sheet', P, W.set(0, hit * .3, 0), { n: 2, spread: 1, size: b.s.x * .3, life: .8 }) } b.rest = b.float = true; b.v.multiplyScalar(.25); b.v.y = 0; b.q.setFromAxisAngle(UP, b.seed) }
          else { b.p.y += g - low; if (hit > 2.5) { fly('powder', P.set(b.p.x, g + .1, b.p.z), W.set(b.v.x * .2, .8, b.v.z * .2), { n: Math.min(14, 2 + hit * b.s.x), spread: 1.3, size: .15 + b.s.x * .12, box: b.s.x * .4 }) } b.v.y = hit > 3 ? hit * .18 : 0; b.v.x *= .72; b.v.z *= .72; b.w.multiplyScalar(.45)
            // lies down on its broad side
            up.set(0, 1, 0).applyQuaternion(b.q); const flip = up.y < 0 ? -1 : 1; up.multiplyScalar(flip); QA.setFromUnitVectors(up, UP); b.q.premultiply(QA.slerp(IDQ, 1 - Math.min(.8, .25 + hit * .08)))
            if (b.v.y === 0) { const k = Math.exp(-h * 4); b.v.x *= k; b.v.z *= k; b.w.multiplyScalar(k); if (Math.hypot(b.v.x, b.v.z) < .25 && tilt < .12) { b.rest = true } } } }
      put(i); moving++ }
    if (moving) { iP.needsUpdate = iQ.needsUpdate = true }
  }
  const IDQ = new THREE.Quaternion
  const reset = () => { sg.instanceCount = 0; slabs.length = 0; next = 0; cuts.length = 0; cg.setDrawRange(0, 0); holes.length = opened = 0; hg.instanceCount = 0; kg.instanceCount = 0; ck = 0; (A.array as Float32Array).fill(-99); A.needsUpdate = true; (ctx.shared.uHole.value as THREE.Vector4).w = 0; omen(0, 0, 0, 0) }
  return { omen, jolt, lifted, heave, loose, fly, throwSlab, openHole, channel, cracks, shadow, update, reset, cuts, holes, wet, ground, level, SHADE }
}
export type Fx = ReturnType<typeof fx>
