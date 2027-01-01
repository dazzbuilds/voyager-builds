import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { rng } from '../stand/grow.js'
import { DAMSEL, DRAGON } from './bodies'
import { moving } from './glint'
import { path, sunAtPoints, type Known } from './sites'
import type { surfaces } from './surf'
/* Damselflies on the floating leaves and one dragonfly over its stretch of water. Bodies: scripts/insects/bodies.py. Wings are drawn here: outline and veins in the fragment shader.
   A wing beats 30 to 40 times a second: in the air one sees a fan, never a flap, so three faint wings at three places of the stroke. Sizes and habits: docs/facts_insects.md. */
const MOST = 8, DAMSELS = 5, SECTOR = 14
function bytes(s: string) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer }
function body() {
  const P: number[] = [], N: number[] = [], C: number[] = [], K: number[] = [], I: number[] = []
  ;[DAMSEL, DRAGON].forEach((m, kind) => { const base = P.length / 3, p = new Int16Array(bytes(m.p)), n = new Int8Array(bytes(m.n)), c = new Uint8Array(bytes(m.c)), i = new Uint16Array(bytes(m.i))
    for (let q = 0; q < m.points; q++) { for (let e = 0; e < 3; e++) { P.push(p[q * 3 + e] / 500); N.push(n[q * 3 + e] / 127) } for (let e = 0; e < 4; e++) C.push(c[q * 4 + e] / 255); K.push(kind) }
    for (const x of i) I.push(base + x) })
  const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(C, 4)); g.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I); return g
}
/** four wings, three times over (for the fan of the stroke). aW: along the wing 0..1, across -.5 (hind edge) .. .5, which wing, which copy */
function wings() {
  const P: number[] = [], W: number[] = [], I: number[] = []
  for (let copy = 0; copy < 3; copy++) for (let wing = 0; wing < 4; wing++) { const base = P.length / 3; for (const [u, v] of [[0, -.5], [1, -.5], [1, .5], [0, .5]]) { P.push(u, v, 0); W.push(wing, copy) } I.push(base, base + 1, base + 2, base, base + 2, base + 3) }
  const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(W, 2)); g.setIndex(I); return g
}
const FRAME = /* glsl */`vec3 U = normalize(iUp.xyz), F = normalize(iFwd.xyz - U * dot(iFwd.xyz, U)), R = cross(U, F);
  float kind = iUp.w, d = distance(iPos.xyz, uEye), grow = 1.;`
const BODY_V = /* glsl */`in vec3 position, normal; in vec4 aCol; in float aKind; in vec4 iPos, iFwd, iUp; out vec4 vCol; flat out float vOwn, vK;
void place(out vec3 P, out vec3 N){
  P = N = vec3(0.); ${FRAME} if (abs(aKind - kind) > .5 || d > 25.) { gone = true; return; }
  P = iPos.xyz + (R * position.x + U * position.y + F * position.z) * .001 * grow; N = normalize(R * normal.x + U * normal.y + F * normal.z); vCol = aCol; vOwn = iFwd.w; vK = aKind;
}`
const BODY_F = /* glsl */`in vec4 vCol; flat in float vOwn, vK;
Surface look(vec3 P, vec3 N){ // damselflies: metal blue-green (colour is a GUESS, as in many living ones), so that one finds them on the dark water
  vec3 c = vCol.rgb * vCol.rgb; if (vK < .5) c = c.g > .02 ? vec3(.025, .20, .46) : c * vec3(1.6, 2.4, 3.8);
  Surface s = plain(c, N, 1. - .8 * vCol.a); s.thin = .15; return s; }`
const WING_V = /* glsl */`in vec3 position; in vec2 aW; in vec4 iPos, iFwd, iUp; out vec3 vW; flat out vec2 vI;
void place(out vec3 P, out vec3 N){
  P = N = vec3(0.); ${FRAME} float flying = iPos.w, wing = aW.x, copy = aW.y; if (d > 18. || (flying < .5 && copy > .5)) { gone = true; return; }
  float side = wing < 1.5 ? 1. : -1., hind = mod(wing, 2.);
  float len = kind < .5 ? 23. - hind : 50. - 2. * hind, chord = kind < .5 ? 5. : 10.5 + 3.5 * hind;
  vec3 root = kind < .5 ? vec3(side * .7, 5.6, 5.6 - 1.7 * hind) : vec3(side * 1.6, 11., 11.5 - 4.5 * hind);
  vec3 span, fore;
  if (flying > .5) { // the fan: hind wings half a beat apart from the fore wings, a new place every picture
    float j = fract(sin(uTime * 617.3 + iPos.x * 31. + copy * 5.) * 4375.85), a = (copy - 1. + (j - .5) * .7) * .75 * (hind > .5 && kind > .5 ? -1. : 1.) + .12;
    span = normalize(vec3(side * cos(a), sin(a), (kind < .5 ? -.12 : .02) - .08 * hind)); fore = vec3(0., 0., 1.); }
  else { // damselfly at rest: half open and slanting back, as the spread-winged ones of today hold them (RELATIVE)
    span = normalize(vec3(side * (.62 + .1 * hind), .42 - .16 * hind, -1.)); fore = normalize(vec3(side * .35, .3, 1.)); }
  fore = normalize(fore - span * dot(fore, span));
  vec3 p = root + span * position.x * len + fore * position.y * chord, n = cross(span, fore) * side;
  P = iPos.xyz + (R * p.x + U * p.y + F * p.z) * .001 * grow; N = normalize(R * n.x + U * n.y + F * n.z); vW = vec3(position.x, position.y, len); vI = vec2(kind, flying);
}`
const WING_F = /* glsl */`in vec3 vW; flat in vec2 vI;
float line(float x, float w){ float f = abs(fract(x) - .5), a = fwidth(x); return 1. - smoothstep(w, w + a * 1.2, .5 - f) ; }
Surface look(vec3 P, vec3 N){
  float u = vW.x, v = vW.y * 2., damsel = 1. - vI.x;
  // outline: a stalk at the root (long in damselflies), widest past the middle, round tip
  float half_ = mix(mix(.35, .95, smoothstep(0., .3, u)), mix(.14, .95, smoothstep(.05, .55, u)), damsel) * sqrt(max(0., 1. - pow(max(0., (u - .72) / .28), 2.)));
  float e = abs(v) - half_; if (e > 0.) discard;
  // veins: long ones that fan out from the root, short ones across, a strong front edge and the dark spot near the tip
  float c = v / max(half_, .05), far = smoothstep(.004, .03, fwidth(u));
  float along = line(c * 2.6 + .35 * u * u * 3. + .2 * sin(u * 5.), .07), across = line(u * 34. + floor(c * 2.6 + u) * .43 + .15 * sin(c * 9.), .09), front = smoothstep(.82, .97, c);
  float spot = step(.8, u) * step(u, .9) * smoothstep(.45, .75, c), vein = max(max(along, across * .8), front);
  vein = mix(vein, .3, far);
  vec3 V = normalize(uEye - P); float flat_ = pow(1. - abs(dot(N, V)), 3.), sun = sunThin(P);
  Surface s = plain(mix(vec3(.3, .32, .3), vec3(.02, .017, .012), max(vein, spot)), N, .12); s.thin = .7; s.through = vec3(1.1, 1.1, 1.);
  // shines at a flat angle and when the sun glances off, with the thin colours of the membrane
  float shine = pow(max(dot(reflect(-V, N), uSun), 0.), 24.);
  float through = pow(max(dot(-V, uSun), 0.), 3.);
  s.glow = uSunColor * sun * (.02 * flat_ + .14 * shine + (.012 + .09 * through) * (.35 + .65 * max(vein, spot * 0.))) * (vec3(.85, 1., .9) + .25 * cos(vec3(0., 2.1, 4.2) + u * 9. + flat_ * 7.));
  s.alpha = clamp(.24 + .55 * vein + .7 * spot + .35 * flat_ + .4 * shine, 0., .9) * (vI.y > .5 ? (damsel > .5 ? .34 : .5) : 1.);
  // the dragonfly's wings in motion: a shimmer that comes and goes
  if (damsel < .5) { s.alpha = max(s.alpha, .34); s.glow += uSunColor * (.012 + .012 * sun); }
  if (damsel < .5) s.glow += uSunColor * sun * .09 * pow(.5 + .5 * sin(uTime * 23. + u * 14. + v * 9.), 3.);
  return s;
}`
type State = 'sit' | 'out' | 'hover' | 'back' | 'away'
interface Fly { kind: number; at: THREE.Vector3; fwd: THREE.Vector3; home: THREE.Vector3; heading: number; to: THREE.Vector3; from: THREE.Vector3; state: State; t: number; dur: number; hops: number; yaw: number; hidden: boolean; speed: number }
export function odonata(ctx: Ctx, S: Awaited<ReturnType<typeof surfaces>>, known?: Known | null) {
  const r = rng(57), w = ctx.world, P = path(w), places = w.places
  // ---------- where: tips of sedge, horsetail and water plants beside the way where it runs along the water, in the sun, 0.6 to 1.2 m up. Found stretch by stretch as the visitor comes near.
  const flies: Fly[] = [], V = () => new THREE.Vector3, perch: { p: THREE.Vector3; metre: number }[] = [], done = new Set<number>(), stems = places.kinds.map(k => /sedge|equisetum|lotus|taxodium_clump|_young_|_shrub_|wrack|barwillow|rose|nettle|ginger|poppy/.test(k))
  const wet = (x: number, z: number, r: number) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [r * .7, r * .7], [-r * .7, -r * .7], [r * .7, -r * .7], [-r * .7, r * .7]].some(([a, b]) => w.water(x + a, z + b) !== null)
  const shore: number[] = []; for (let s = 0; s < P.length; s += 2) { const p = P.point(s); if (wet(p.x, p.z, 4)) shore.push(s) }
  let busy = false; const found = new Map<number, number[][]>()
  const make = (kind: number, home: THREE.Vector3): Fly => ({ kind, at: home.clone(), fwd: new THREE.Vector3(0, 0, 1), home: home.clone(), heading: r() * 6.28, to: home.clone(), from: home.clone(), state: 'sit', t: r() * 4, dur: 1, hops: 0, yaw: r() * 6.28, hidden: true, speed: 0 })
  for (let i = 0; i < DAMSELS; i++) flies.push(make(0, new THREE.Vector3(0, -100, 0)))
  const dragon = make(1, new THREE.Vector3(0, -100, 0)); flies.push(dragon)
  async function find(sector: number) {
    const cand: { p: THREE.Vector3; metre: number; off: number }[] = []
    for (const m of shore.filter(s => Math.floor(s / SECTOR) === sector && s % 4 < 2)) { const at = P.point(m), near: number[] = []
      w.near(at.x, at.z, 2.3, i => { if (stems[places.kind[i]]) near.push(i) })
      near.sort((a, b) => Math.hypot(places.x[a] - at.x, places.z[a] - at.z) - Math.hypot(places.x[b] - at.x, places.z[b] - at.z))
      for (const i of near.slice(0, 9)) { const s = await S.skin(i); if (!s) continue; const base = w.water(places.x[i], places.z[i]) ?? w.height(places.x[i], places.z[i]); let top = -1, h = .6
        for (let q = 0; q < s.n; q++) { const y = s.p[q * 3 + 1] - base; if (y <= h || y > 1.25) continue; const off = P.near(s.p[q * 3], s.p[q * 3 + 2]).off; if (off < .5 || off > 1.5) continue; h = y; top = q }
        if (top >= 0) { const p = new THREE.Vector3(s.p[top * 3], s.p[top * 3 + 1] + .001, s.p[top * 3 + 2]); if ([...cand, ...perch].every(o => o.p.distanceTo(p) > .6)) { const n = P.near(p.x, p.z); cand.push({ p, metre: n.metre, off: n.off }) } } } }
    if (!cand.length) return
    const lit: typeof cand = [], eye2 = new THREE.Vector3
    const sun = await sunAtPoints(ctx, Float32Array.from(cand.flatMap(c => [c.p.x, c.p.y + .02, c.p.z])))
    cand.forEach((c, i) => { if (sun[i] > .5) lit.push(c) })
    // only where somebody on the way sees it: nothing in front, from 1.5 and from 3 m before it
    for (const c of lit) { let n = 0; for (const back of [1.5, 3]) { const e = P.point(c.metre - back); n += await S.hidden(c.p, eye2.set(e.x, w.height(e.x, e.z) + 1.6, e.z)) } if (n <= 2) { perch.push({ p: c.p, metre: c.metre }); found.has(sector) ? 0 : found.set(sector, []); found.get(sector)!.push([c.p.x, c.p.y, c.p.z, c.metre]) } }
  }
  /** a free perch 1 to `far` m from a point, farther from the eye than the point */
  const other = (from: THREE.Vector3, eye: THREE.Vector3, far: number) => perch.filter(o => { const d = o.p.distanceTo(from); return d > .8 && d < far && Math.hypot(o.p.x - eye.x, o.p.z - eye.z) > 1.4 && flies.every(f => f.home.distanceTo(o.p) > .3) }).sort((a, b) => a.p.distanceTo(from) - b.p.distanceTo(from))[0]
  // ---------- drawing
  const data = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage))
  const gb = body(), gw = wings(); for (const g of [gb, gw]) { g.setAttribute('iPos', data[0]); g.setAttribute('iFwd', data[1]); g.setAttribute('iUp', data[2]); g.instanceCount = 0 }
  const sb = surface({ name: 'odonata', vertex: BODY_V, fragment: BODY_F }); moving(sb.main)
  const sw = surface({ name: 'wings', blend: true, side: THREE.DoubleSide, vertex: WING_V, fragment: WING_F })
  const meshes = [...ctx.frame.add('small', gb, sb, ['main'], 3), ...ctx.frame.add('small', gw, sw, ['blend'], 3)]
  const a = new THREE.Vector3, eye = new THREE.Vector3
  const go = (f: Fly, to: THREE.Vector3, speed: number, state: State) => { f.from.copy(f.at); f.to.copy(to); f.t = 0; f.dur = Math.max(.12, f.at.distanceTo(to) / speed); f.state = state; f.speed = speed; if (to.x !== f.at.x || to.z !== f.at.z) f.yaw = Math.atan2(to.x - f.at.x, to.z - f.at.z) }
  return {
    meshes, flies, perch, shore, found,
    update(dt: number, time: number, hush: number, keep: number) {
      const v = ctx.visitor; eye.copy(v.position).y += v.eye; let n = 0
      const here = P.near(eye.x, eye.z).metre
      if (!busy) { const k = [0, 1, -1].map(d => Math.floor(here / SECTOR) + d).find(k => k >= 0 && !done.has(k)); if (k !== undefined) { const mid = P.point((k + .5) * SECTOR); ctx.camera.getWorldDirection(a); a.y = 0; a.normalize().multiplyScalar(17).add(ctx.camera.position); if (Math.hypot(mid.x - a.x, mid.z - a.z) < 20) { done.add(k); if (known) for (const [x, y, z, metre] of known.perches[k] ?? []) perch.push({ p: new THREE.Vector3(x, y, z), metre }); else { busy = true; void find(k).catch(e => console.error('perches', e)).finally(() => { busy = false }) } } } }
      // the few damselflies there are live where the visitor is: one left far behind sits down again ahead
      for (const f of flies) if (f.kind === 0 && (f.hidden || f.at.distanceTo(eye) > 16)) { const o = perch.filter(o => { const d = o.p.distanceTo(eye); return d < 14 && d > (f.hidden ? 1.2 : 6) && flies.every(g => g.home.distanceTo(o.p) > .5) }).sort((x, y) => x.p.distanceTo(eye) - y.p.distanceTo(eye))[0]; if (o) { f.home.copy(o.p); f.at.copy(o.p); f.state = 'sit'; f.hidden = false; f.t = 2 + 6 * r() } }
      // the dragonfly patrols along the shore next to the visitor
      let lake = -1; for (const s of shore) if (lake < 0 || Math.abs(s - here) < Math.abs(lake - here)) lake = s
      const patrol = lake >= 0 && Math.abs(lake - here) < 14
      const beat = (o: THREE.Vector3) => { const m = lake + (r() - .5) * 9, p = P.point(m); let side = 0, off = 0; for (const d of [1.4, -1.4, 2.2, -2.2, 3, -3]) if (w.water(p.x - p.dz * d, p.z + p.dx * d) !== null) { side = Math.sign(d); off = Math.abs(d); break } if (!side) { side = r() < .5 ? 1 : -1; off = 1.8 } off += (r() - .3) * .7; const x = p.x - p.dz * side * off, z = p.z + p.dx * side * off; return o.set(x, Math.max(w.height(x, z), w.water(x, z) ?? -99) + .85 + .4 * r(), z) }
      if (patrol && (dragon.hidden || dragon.at.distanceTo(eye) > 18)) { beat(dragon.at); dragon.to.copy(dragon.at); dragon.state = 'hover'; dragon.t = 0; dragon.dur = 1; dragon.hidden = false }
      flies.forEach((f, q) => {
        if (f.hidden && f.kind === 0) return
        if (keep < 1 && f.kind === 0 && (q * .618) % 1 > keep) return
        const close = Math.hypot(f.at.x - eye.x, f.at.z - eye.z) < (f.kind ? 1.1 : .7) + .25 * Math.min(1.5, v.speed)
        const flying = f.state !== 'sit'
        if (f.state === 'sit') { f.t -= dt
          if (close) { const o = other(f.at, eye, 3.5); if (o) { f.home.copy(o.p); go(f, f.home, 1.1, 'back') } else go(f, a.set(f.at.x + (f.at.x - eye.x), f.at.y + .3, f.at.z + (f.at.z - eye.z)), 1.4, 'out') }
          else if (f.t <= 0 && hush < .3) { f.hops = 1 + Math.floor(r() * 2); go(f, a.set(f.home.x + (r() - .5) * .5, f.home.y + .05 + .2 * r(), f.home.z + (r() - .5) * .5), .5 + .4 * r(), 'out') } }
        else if (f.state === 'hover') { f.t += dt
          // stands in the air, trembling a little
          f.at.set(f.to.x + .004 * Math.sin(time * 9 + q), f.to.y + .006 * Math.sin(time * 13 + q * 3), f.to.z + .004 * Math.sin(time * 11 + q * 2))
          if (f.kind === 1) { if (close) go(f, beat(a), 3, 'out')
            else if (f.t > f.dur) { // turns on the spot first, then darts
              if (f.hops++ % 2 === 0) { beat(a); f.yaw = Math.atan2(a.x - f.at.x, a.z - f.at.z); f.from.copy(a); f.t = 0; f.dur = .35 } else go(f, f.from, 1.6 + 1.6 * r(), 'out') } }
          else if (f.t > f.dur) { if (--f.hops > 0) go(f, a.set(f.home.x + (r() - .5) * .5, f.home.y + .05 + .2 * r(), f.home.z + (r() - .5) * .5), .6, 'out'); else go(f, f.home, .5, 'back') } }
        else { f.t += dt / f.dur; const k = Math.min(1, f.t), s = k * k * (3 - 2 * k); f.at.lerpVectors(f.from, f.to, s); f.at.y += Math.sin(k * Math.PI) * .06
          if (k >= 1) {
            if (f.state === 'back') { f.state = 'sit'; f.at.copy(f.home); f.t = 4 + 10 * r(); f.yaw = f.heading }
            else { f.state = 'hover'; f.t = 0; f.dur = f.kind === 1 ? .5 + 1.4 * r() * r() : .2 + .5 * r(); f.to.copy(f.at) } } }
        // the hunter comes: damselflies stay sitting, the dragonfly leaves (GUESS)
        // the dragonfly did not read as one from the way (4 to 5 m: a speck in the haze): off unless asked for with ?dragonfly
        if (f.kind === 1 && (hush > .6 || !patrol || !ctx.query.has('dragonfly'))) return; if (n >= MOST) return
        // turn towards where it is heading, fast
        let now = Math.atan2(f.fwd.x, f.fwd.z), d = Math.atan2(Math.sin(f.yaw - now), Math.cos(f.yaw - now)); now += d * Math.min(1, dt * 14); f.fwd.set(Math.sin(now), flying ? .03 : .1, Math.cos(now))
        data[0].array.set([f.at.x, f.at.y, f.at.z, flying ? 1 : 0], n * 4); data[1].array.set([f.fwd.x, f.fwd.y, f.fwd.z, flying ? (f.state === 'hover' ? .6 : 6) : 0], n * 4); data[2].array.set([0, 1, 0, f.kind], n * 4); n++ })
      gb.instanceCount = gw.instanceCount = n; for (const x of data) x.needsUpdate = true
    },
  }
}
