import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { rng } from '../stand/grow.js'
import { glint } from './glint'
import { path, sunAtPoints } from './sites'
import type { surfaces } from './surf'
/* One or two orb webs with dew, stretched between real points of plants beside the way, facing it, where the low sun reaches them.
   No spider or web is known from Hell Creek; orb webs are far older (docs/facts_insects.md: GUESS that one hung here). Silk and drops are seen by the light they throw forward. */
const WEBS = 1, POINTS = 4200
const VERTEX = /* glsl */`in vec3 position, aB; in vec3 aC; out vec3 vQ; flat out vec2 vS;
void place(out vec3 P, out vec3 N){
  // aC: x = across -1..1, y = end 0 or 1 (threads) / up -1..1 (drops), z = real radius in m
  vec3 a = position, b = aB; float drop = step(a.x, b.x) * step(b.x, a.x) * step(a.z, b.z) * step(b.z, a.z) * step(a.y, b.y) * step(b.y, a.y);
  // the web gives way a little to the air
  float sway = sin(uTime * 1.9 + a.x * 3.) * .0025 * uWind * fract(aC.z * 1e6 + .37);
  vec3 m = drop > .5 ? a : mix(a, b, aC.y), v = m - uEye; float d = length(v), px = d * 1.1 * uPx.y, wide = max(aC.z, (drop > .5 ? .7 : .55) * px);
  if (d > 14.) { gone = true; P = N = vec3(0.); return; }
  if (drop > .5) { vec3 R = normalize(cross(v, vec3(0., 1., 0.))), U = normalize(cross(R, v)); P = m + (R * aC.x + U * aC.y) * wide; vQ = vec3(aC.x, aC.y, 1.); }
  else { vec3 S = normalize(cross(b - a, v)); P = m + S * aC.x * wide; vQ = vec3(aC.x, 0., 0.); }
  P.x += sway; N = -v / d; vS = vec2(clamp(aC.z / wide, 0., 1.), fract(sin(dot(a.xy, vec2(91.7, 47.3))) * 4375.85));
}`
const FRAGMENT = /* glsl */`uniform vec3 uFleck;
in vec3 vQ; flat in vec2 vS;
vec3 gLight = vec3(0.); float gCover = 0.;
Surface look(vec3 P, vec3 N){
  float drop = vQ.z, r = length(vQ.xy); if (r > 1.) discard;
  float c = max(dot(-N, uSun), 0.), sun = max(sunThin(P), .8 * smoothstep(.24, .07, distance(P, uFleck))), f = .006 + .03 * pow(c, 4.) + .16 * pow(c, 20.);
  // silk shows here and there in the colours of thin films; a drop is a ball of water: bright point low on the far side, faint ring
  vec3 film = 1. + .35 * cos(vec3(0., 2.1, 4.2) + vS.y * 40. + c * 30.);
  vec3 silk = (uSunColor * sun * f * (.6 + 1.4 * vS.y) * film + .03) * (1. - r * r);
  float point = smoothstep(.4, .1, length(vQ.xy - vec2(.2, -.35))), ring = smoothstep(.55, .95, r);
  vec3 dew = uSunColor * sun * (f * .5 + point * (.05 + .5 * pow(c, 8.)) * (.3 + 1.4 * vS.y)) + ring * .22 + .045 * smoothstep(.0, .8, -vQ.y + .3) + .02;
  gLight = mix(silk, dew, drop); gCover = drop > .5 ? sqrt(vS.x) : .2 + .45 * pow(c, 4.) * sun;
  return plain(vec3(0.), N, 1.);
}`
export function web(ctx: Ctx, S: Awaited<ReturnType<typeof surfaces>>, spider: (at: THREE.Vector3, fwd: THREE.Vector3, up: THREE.Vector3) => void) {
  const w = ctx.world, P = path(w), places = w.places, r = rng(91)
  const A = new Float32Array(POINTS * 4 * 3), B = new Float32Array(POINTS * 4 * 3), C = new Float32Array(POINTS * 4 * 3), I = new Uint32Array(POINTS * 6); let n = 0
  const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.BufferAttribute(A, 3)); g.setAttribute('aB', new THREE.BufferAttribute(B, 3)); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.setDrawRange(0, 0)
  const quad = (a: THREE.Vector3, b: THREE.Vector3, rad: number, corners: number[][]) => { if (n >= POINTS) return; corners.forEach((c, k) => { const j = (n * 4 + k) * 3; A.set([a.x, a.y, a.z], j); B.set([b.x, b.y, b.z], j); C.set([c[0], c[1], rad], j) }); I.set([0, 1, 2, 0, 2, 3].map(q => n * 4 + q), n * 6); n++ }
  const thread = (a: THREE.Vector3, b: THREE.Vector3, rad = .00003) => quad(a, b, rad, [[-1, 0], [1, 0], [1, 1], [-1, 1]])
  const drop = (p: THREE.Vector3, rad: number) => quad(p, p, rad, [[-1, -1], [1, -1], [1, 1], [-1, 1]])
  /** where one fleck of sun falls through the leaves */ const fleck = { value: new THREE.Vector3(0, -100, 0) }
  const s = surface({ name: 'web', blend: true, side: THREE.DoubleSide, uniforms: { uFleck: fleck }, vertex: VERTEX, fragment: FRAGMENT }); glint(s.main); s.main.fragmentShader = s.main.fragmentShader.replace('3. * gCover);', '0.);')
  const meshes = ctx.frame.add('small', g, s, ['blend'], 4)
  // ---------- candidate places: shrubs, young and thin trees 1.1 to 3.5 m beside the way, spread along it
  let frame = 0
  const ok = places.kinds.map(k => /_shrub_|_young_|_thin_|_herb_/.test(k)), C0: { i: number; metre: number; off: number; used: boolean; /** looked dark: ask again from this picture on */ wait?: number; dark?: boolean }[] = []
  for (let i = 0; i < places.n; i++) if (ok[places.kind[i]]) { const q = P.near(places.x[i], places.z[i]); if (q.off > 1 && q.off < 2.2 && q.metre > P.length * .87 && q.metre < P.length * .965) C0.push({ i, metre: q.metre, off: q.off, used: false }) }
  const flat = Math.hypot(w.sun.x, w.sun.z) || 1
  /** how much somebody who walks up to it looks towards the sun */
  const facing = (i: number, metre: number) => { const e = P.point(metre - 2.2), dx = places.x[i] - e.x, dz = places.z[i] - e.z; return (dx * w.sun.x + dz * w.sun.z) / (Math.hypot(dx, dz) || 1) / flat }
  C0.sort((a, b) => facing(b.i, b.metre) - facing(a.i, a.metre))
  const made: { x: number; y: number; z: number; metre: number }[] = []; let busy = false, allow = 6
  const ahead = new THREE.Vector3
  const why = { all: 0, tried: 0, skin: 0, holds: 0, hubs: 0, sun: 0, four: 0, front: 0, best: 99 }
  const up = new THREE.Vector3(0, 1, 0)
  /** draws the web between four holds; `to` points from it to the way */
  function spin(hub: THREE.Vector3, hold: THREE.Vector3[], to: THREE.Vector3, metre: number) {
  const rim: THREE.Vector3[] = []
    // frame threads run inward of the holds, short guy threads hold them
    const corner = hold.map(h => h.clone().lerp(hub, Math.max(.1, 1 - .2 / Math.max(.2, h.distanceTo(hub)))))
    hold.forEach((h, q) => { thread(h, corner[q], .00005); thread(corner[q], corner[(q + 1) % 4], .00005) })
    const spokes = 25; for (let k = 0; k < spokes; k++) { const f = (k + .5 * r()) / spokes * 4, q = Math.floor(f) % 4; rim.push(corner[q].clone().lerp(corner[(q + 1) % 4], f - Math.floor(f))) }
    // the plane sags a little towards the middle
    const at = (k: number, f: number) => hub.clone().lerp(rim[k], f).addScaledVector(up, -.012 * Math.sin(f * Math.PI))
    rim.forEach((_, k) => { let was = hub.clone(); for (let j = 1; j <= 5; j++) { const now = at(k, j / 5); thread(was, now); was = now } })
    let f = .12, k = 0; while (f < .92 && n < POINTS - 40) { const a = at(k % spokes, f), f2 = f + .045 / spokes * (1 + .3 * (r() - .5)), b = at((k + 1) % spokes, f2), mid = a.clone().lerp(b, .5); mid.y -= .0035 * r() + .001; thread(a, mid, .000025); thread(mid, b, .000025)
      const long = a.distanceTo(b); for (let t = r() * .012; t < long; t += .006 + .012 * r()) { const u = t / long, q = u < .5 ? a.clone().lerp(mid, u * 2) : mid.clone().lerp(b, u * 2 - 1); if (r() < .8) drop(q, .00035 + .0011 * r() ** 3) }
      f = f2; k++ }
    spider(hub.clone().addScaledVector(to, .002), new THREE.Vector3(0, -1, 0), to.clone())
    made.push({ x: hub.x, y: hub.y, z: hub.z, metre })
    for (const x of Object.values(g.attributes)) x.needsUpdate = true; g.index!.needsUpdate = true; g.setDrawRange(0, n * 6); g.boundingSphere = null
    fleck.value.copy(hub)
  }
  /** builds one web at a plant if it finds four holds round a sunny spot */
  async function build(c: { i: number; metre: number; dark?: boolean }) {
    c.dark = false
    const skin = await S.skin(c.i); why.tried++; if (!skin) { why.skin++; return false }
    const p = P.point(c.metre - 2.2), px = places.x[c.i], pz = places.z[c.i], to = new THREE.Vector3(p.x - px, 0, p.z - pz).normalize(), side = new THREE.Vector3(to.z, 0, -to.x), ground = w.height(px, pz)
    // holds: points of this plant and its neighbours that hardly move
    const holds: THREE.Vector3[] = [], near: number[] = [c.i]; w.near(px, pz, 1.6, i => { if (i !== c.i && Math.hypot(places.x[i] - px, places.z[i] - pz) < 1.4 && near.length < 7) near.push(i) })
    for (const i of near) { const k = i === c.i ? skin : await S.skin(i); if (!k) continue; for (let q = 0; q < k.n; q++) { const y = k.p[q * 3 + 1] - ground; if (y > .25 && y < 1.8 && k.sway[q] < .45 && Math.hypot(k.p[q * 3] - px, k.p[q * 3 + 2] - pz) < 1.2) holds.push(new THREE.Vector3(k.p[q * 3], k.p[q * 3 + 1], k.p[q * 3 + 2])) } }
    if (holds.length < 8) { why.holds++; return false }
    // hubs to try: between two holds 30 to 70 cm apart, in open air, in the sun
    const hubs: THREE.Vector3[] = []; for (let t = 0; t < 400 && hubs.length < 60; t++) { const a = holds[Math.floor(r() * holds.length)], b = holds[Math.floor(r() * holds.length)], d = a.distanceTo(b); if (d < .28 || d > .9 || Math.abs((b.x - a.x) * side.x + (b.z - a.z) * side.z) < d * .6) continue; const h = a.clone().lerp(b, .5); if (h.y - ground > .65 && h.y - ground < 1.6) hubs.push(h) }
    if (!hubs.length) { why.hubs++; return false }
    const sun = await sunAtPoints(ctx, Float32Array.from(hubs.flatMap(h => [h.x, h.y, h.z])))
    const order = [...hubs.keys()].sort((a, b) => sun[b] - sun[a])
    for (const hi of order.slice(0, 20)) { if (sun[hi] < .4) { why.sun++; c.dark = hi === order[0]; break } const hub = hubs[hi]
      // four holds round it, close to one upright plane that faces the way: left, right, above, below
      const found = [0, 1, 2, 3].map(q => { const want = q * Math.PI / 2 + .35; let best: THREE.Vector3 | null = null, score = 9; for (const h of holds) { const x = (h.x - hub.x) * side.x + (h.z - hub.z) * side.z, y = h.y - hub.y, out = Math.abs((h.x - hub.x) * to.x + (h.z - hub.z) * to.z), d = Math.hypot(x, y); if (d < .14 || d > .8 || out > .25) continue; let e = Math.atan2(y, x) - want; e = Math.abs(Math.atan2(Math.sin(e), Math.cos(e))); if (e > .75) continue; const s = e * .4 + out + Math.abs(d - .26); if (s < score) { score = s; best = h } } return best })
      if (found.some(f => !f)) { why.four++; continue }
      // seen from the way: nothing in front of the middle and of the two sides
      const e = P.point(c.metre - 1.6), eye = new THREE.Vector3(e.x, w.height(e.x, e.z) + 1.6, e.z); let front = 0
      for (const d of [0, -.12, .12]) front += await S.hidden(hub.clone().addScaledVector(side, d), eye)
      why.best = Math.min(why.best, front); if (front > allow) { why.front++; continue }
      spin(hub, found as THREE.Vector3[], to, c.metre)
      return true }
    return false
  }
  // the place the land brings with it (two young trees set for the web): that one, and no searching
  if (ctx.load.has('world/site.json')) { busy = true; void ctx.load.json<any>('world/site.json', 'later').then(site => { const f = site.finds?.find((o: any) => o.what === 'spider web' && o.between); if (!f) { busy = false; return }
    const [a, b] = f.between.map((p: number[]) => new THREE.Vector3(p[0], 0, p[1])), y = w.height(f.at[0], f.at[1]) + (f.up ?? 1.1), h = (f.across ?? .4) * .6, hub = new THREE.Vector3(f.at[0], y, f.at[1])
    const eye = P.point(f.metre - 2), to = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize(); if ((eye.x - hub.x) * to.x + (eye.z - hub.z) * to.z < 0) to.negate()
    spin(hub, [b.clone().setY(y + h * .9), a.clone().setY(y + h), a.clone().setY(y - h), b.clone().setY(y - h * .85)], to, f.metre)
  }).catch(e => { busy = false; console.error('web', e) }) }
  return { meshes, made, why, C0, /** call once per picture: builds where the near shadow map already knows the sun */ update() {
    frame++
    if (busy || made.length >= WEBS) return; const v = ctx.visitor.position
    // only where the near shadow map knows the sun: round a point 17 m ahead of the eye
    ctx.camera.getWorldDirection(ahead); ahead.y = 0; ahead.normalize().multiplyScalar(17).add(ctx.camera.position)
    const c = C0.find(c => !c.used && !(c.wait! > frame) && Math.hypot(places.x[c.i] - v.x, places.z[c.i] - v.z) < 22 && Math.hypot(places.x[c.i] - ahead.x, places.z[c.i] - ahead.z) < 19)
    // none of them free to see: once more, with a little leaf allowed in front
    if (!c) { if (allow < 40 && C0.length && C0.every(c => c.used)) { allow = 60; for (const c of C0) c.used = false } return }
    c.used = true; busy = true; void build(c).then(() => { if (c.dark) { c.used = false; c.wait = frame + 200 } }).catch(e => console.error('web', e)).finally(() => { busy = false }) } }
}
