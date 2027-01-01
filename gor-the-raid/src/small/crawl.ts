import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { rng } from '../stand/grow.js'
import { joint } from '../animals/rig'
import type { Skin, surfaces } from './surf'
import { moving } from './glint'
import { path } from './sites'
/* Flies, ants and one beetle: one shape list, one draw call. Everything that sits or walks does so on real points and edges of the drawn plants.
   Sizes and habits: docs/facts_insects.md (mostly GUESS). Units of the shapes: millimetres, head towards +z, feet on y = 0. */
const FLY = 0, ANT = 1, BEETLE = 2, SPIDER = 3, MOST = 150
/** one geometry: kind (which animal), mat 0 body 1 eye 2 wing 3 leg, ph leg phase */
function shapes() {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], idx: number[] = []
  const put = (p: number[], n: number[], k: number, mat: number, ph: number) => { pos.push(...p); nor.push(...n); part.push(k, mat, ph); return pos.length / 3 - 1 }
  const ball = (k: number, mat: number, c: number[], r: number[], around = 7, along = 4) => { const base = pos.length / 3; for (let j = 0; j <= along; j++) { const b = j / along * Math.PI - Math.PI / 2; for (let i = 0; i < around; i++) { const a = i / around * Math.PI * 2, n = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)]; put([c[0] + n[0] * r[0], c[1] + n[1] * r[1], c[2] + n[2] * r[2]], [n[0] / r[0], n[1] / r[1], n[2] / r[2]], k, mat, 0) } }
    for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const a = base + j * around + i, b = base + j * around + (i + 1) % around; idx.push(a, b, b + around, a, b + around, a + around) } }
  /** a thin leg: hip - knee - foot, as two flat strips */
  const leg = (k: number, hip: number[], knee: number[], foot: number[], w: number, ph: number) => { for (const [a, b] of [[hip, knee], [knee, foot]]) { const q = [put([a[0], a[1], a[2] - w], [0, 1, 0], k, 3, ph), put([a[0], a[1], a[2] + w], [0, 1, 0], k, 3, ph), put([b[0], b[1], b[2] + w * .7], [0, 1, 0], k, 3, ph), put([b[0], b[1], b[2] - w * .7], [0, 1, 0], k, 3, ph)]; idx.push(q[0], q[1], q[2], q[0], q[2], q[3]) } }
  const legs = (k: number, y: number, zs: number[], out: number, w: number) => zs.forEach((z, i) => { for (const s of [-1, 1]) leg(k, [s * .6, y, z], [s * out * .55, y + .9, z + (i - 1) * .9], [s * out, 0, z + (i - 1) * 2], w, (i + (s > 0 ? 1 : 0)) % 2) })
  // fly: head with two big eyes, thorax, striped abdomen, two wings laid back over it
  ball(FLY, 0, [0, 1.9, .6], [1.25, 1.25, 1.55]); ball(FLY, 0, [0, 1.75, -2], [1.3, 1.1, 2]); ball(FLY, 0, [0, 1.9, 2.6], [.85, .8, .7]); for (const s of [-1, 1]) ball(FLY, 1, [s * .62, 2.05, 2.75], [.55, .68, .55], 6, 3)
  legs(FLY, 1.4, [1.2, .3, -.6], 3.1, .13)
  for (const s of [-1, 1]) { const at = [[s * .5, 2.9, .9, 0], [s * 1.9, 3.05, -1, .5], [s * 2, 3, -4.2, 1], [s * 1, 3.02, -5.1, 1], [s * .3, 2.95, -2.5, .5]], q = at.map(a => put([a[0], a[1], a[2]], [0, 1, 0], FLY, 2, a[3])); for (let i = 1; i < q.length - 1; i++) idx.push(q[0], q[i], q[i + 1]) }
  // ant: big head, narrow waist, round hind body, long bent legs and feelers
  ball(ANT, 0, [0, 1.2, 1.9], [.75, .65, .85], 6, 3); ball(ANT, 0, [0, 1.15, .3], [.45, .45, 1], 6, 3); ball(ANT, 0, [0, 1.1, -.85], [.25, .4, .25], 5, 2); ball(ANT, 0, [0, 1.25, -2.1], [.8, .7, 1.1], 6, 3)
  legs(ANT, 1, [.8, .2, -.3], 2.9, .09); for (const s of [-1, 1]) leg(ANT, [s * .3, 1.5, 2.6], [s * 1.2, 2.2, 3.2], [s * 1.6, 1, 4.6], .07, s > 0 ? 1 : 0)
  // beetle: domed wing cases with a seam, neck shield, head
  ball(BEETLE, 0, [0, 3.2, -2], [3.8, 2.8, 5.4], 12, 7); ball(BEETLE, 0, [0, 2.8, 3.8], [2.8, 2, 2.2], 10, 5); ball(BEETLE, 0, [0, 2.4, 6.2], [1.5, 1.2, 1.3], 8, 4)
  legs(BEETLE, 2, [3.2, 0, -2.6], 6.8, .35); for (const s of [-1, 1]) leg(BEETLE, [s * .8, 2.8, 7], [s * 2.6, 3.8, 8.4], [s * 3.6, 2.6, 10.6], .14, 0)
  // spider (orb weaver shape, GUESS): small front body, round hind body, eight long legs
  ball(SPIDER, 0, [0, 1.6, 1.4], [1.3, .9, 1.6], 7, 4); ball(SPIDER, 0, [0, 1.9, -2], [2.3, 1.9, 2.9], 10, 6)
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = 2.2 - i * .6, f = [6, 3, -3, -6.5][i]; leg(SPIDER, [s * .9, 1.5, z], [s * 4.5, 3, z + f * .55], [s * (i === 2 ? 5 : 6.5), 0, z + f * 1.25], .2, 0) }
  const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 3)); g.setIndex(idx); return g
}
const VERTEX = /* glsl */`in vec3 position, normal, aPart; in vec4 iPos, iFwd, iUp; out vec3 vM; flat out float vKind, vOwn;
void place(out vec3 P, out vec3 N){
  P = N = vec3(0.); float kind = aPart.x, mat = aPart.y; if (abs(kind - iUp.w) > .5) { gone = true; return; }
  vec3 U = normalize(iUp.xyz), F = normalize(iFwd.xyz - U * dot(iFwd.xyz, U)), R = cross(U, F), p = position, n = normal; float air = iFwd.w, gait = iPos.w;
  if (mat == 3.) { // legs step in two sets of three
    float high = 1. - min(1., position.y / 1.6), s = gait + aPart.z * 3.1416; p.z += sin(s) * .7 * high * step(.001, gait); p.y += max(0., cos(s)) * .5 * high * step(.001, gait) + air * high * .8; p.x *= 1. - .35 * air; }
  if (mat == 2. && air > .5) { // in flight the wings are spread and beat far faster than the eye: a haze that changes every picture
    float s = sign(p.x), h = fract(sin(uTime * 913.7 + iPos.x * 37.) * 4375.85), a = -1.35 + .5 * (h - .5), b = (h - .5) * 2.3; vec2 q = vec2(abs(p.x) - .5, p.z - .9); q = vec2(cos(a) * q.x - sin(a) * q.y, sin(a) * q.x + cos(a) * q.y); p = vec3(s * (.5 + abs(q.x) * cos(b)), 2.6 + abs(q.x) * sin(b), .9 + q.y * 1.5); }
  // never smaller than a little under one point of the screen, so that it does not sparkle in and out
  float d = distance(iPos.xyz, uEye), grow = min(1.7, max(1., d * 1.2 * uPx.y / .006));
  P = iPos.xyz + (R * p.x + U * p.y + F * p.z) * .001 * grow; N = normalize(R * n.x + U * n.y + F * n.z); vM = vec3(mat, position.z, air); vKind = kind; vOwn = air > .5 ? 5. : step(.001, gait); if (d > 16.) gone = true;
}`
const FRAGMENT = /* glsl */`in vec3 vM; flat in float vKind, vOwn;
Surface look(vec3 P, vec3 N){
  float mat = vM.x; vec3 c = vKind < .5 ? vec3(.012, .014, .012) : vKind < 1.5 ? vec3(.022, .009, .004) : vKind < 2.5 ? vec3(.006, .009, .007) : vec3(.07, .04, .014);
  if (vKind < .5 && mat < .5) c *= .7 + .8 * step(.4, fract(vM.y * 1.25)) * step(vM.y, -.2);
  Surface s = plain(c, N, vKind > 1.5 && vKind < 2.5 ? .22 : .35);
  if (mat == 1.) { s.color = vec3(.07, .016, .008); s.rough = .2; }
  if (mat == 2.) { // wings let most of the picture through: left out here and there, another place every picture, the smoothing makes it even
    if (fract(52.9829 * fract(dot(gl_FragCoord.xy + fract(uTime * 7.3) * 61., vec2(.06711056, .00583715)))) > (vM.z > .5 ? .16 : .45)) discard;
    s.color = vec3(.12, .12, .10); s.rough = .08; s.thin = .9; s.through = vec3(1.1); }
  if (mat == 3.) s.color = c * .8;
  return s;
}`
interface Bug { kind: number; at: THREE.Vector3; fwd: THREE.Vector3; up: THREE.Vector3; gait: number; air: number; state: 'sit' | 'walk' | 'fly'; t: number; dur: number; from: THREE.Vector3; to: THREE.Vector3; node: number; goal: number; toUp: THREE.Vector3; hidden: boolean; /** share of the edge walked */ s: number }
interface Spot { x: number; z: number; metre: number; skin: Skin | null; nodes: number[]; bugs: Bug[]; asked: boolean; thing: number; kind: number; want: number; ground: boolean }
export function crawl(ctx: Ctx, S: Awaited<ReturnType<typeof surfaces>>) {
  const r = rng(29), w = ctx.world, P = path(w), places = w.places, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0)
  // ---------- where: flies on dung and eaten log when they are placed, else on logs, stumps and flood litter in reach of the way; ants up a stem at "Knees"; one beetle
  const spots: Spot[] = [], taken = new Set<number>()
  const add = (i: number, kind: number, want: number) => { const m = P.near(places.x[i], places.z[i]).metre; taken.add(i); spots.push({ x: places.x[i], z: places.z[i], metre: m, skin: null, nodes: [], bugs: [], asked: false, thing: i, kind, want, ground: false }) }
  /** things of these kinds no farther than `reach` from the way, with their metre and distance */
  const along = (kinds: RegExp, reach: number) => { const out: { i: number; metre: number; off: number }[] = []; const ok = places.kinds.map(k => kinds.test(k))
    for (let i = 0; i < places.n; i++) if (ok[places.kind[i]]) { const x = places.x[i], z = places.z[i]; if (x < w.x0 || z < w.z0) continue; const n = P.near(x, z); if (n.off < reach && n.off > 1) out.push({ i, metre: n.metre, off: n.off }) }
    return out.sort((a, b) => a.off - b.off) }
  // flies: on every dung and eaten log that can be seen from the way, then on rotting wood, at most one place in 30 m
  for (const o of along(/_dung|log_eaten/, 9)) if (!spots.some(s => Math.hypot(s.x - places.x[o.i], s.z - places.z[o.i]) < 6)) add(o.i, FLY, 22)
  for (const o of along(/_log_log|_stump_|_log_small|heap_branch/, 6)) if (!spots.some(s => Math.abs(s.metre - o.metre) < 30)) add(o.i, FLY, 4 + (o.i % 5))
  // ants up one trunk close to the way, past the middle of the walk; one beetle on a log before that
  const near = (list: { i: number; metre: number; off: number }[], at: number) => list.filter(o => !taken.has(o.i)).sort((a, b) => (Math.abs(a.metre - at * P.length) / 12 + a.off) - (Math.abs(b.metre - at * P.length) / 12 + b.off))[0]
  const trunk = near(along(/_thin_|_young_|_tree_/, 3.5), .68); if (trunk) add(trunk.i, ANT, 34)
  const log = near(along(/_log_log|_stump_|_log_small/, 5), .42); if (log) add(log.i, BEETLE, 1)
  const bug = (kind: number): Bug => ({ kind, at: V(), fwd: V(1), up: V(0, 1), gait: 0, air: 0, state: 'sit', t: r() * 2, dur: 1, from: V(), to: V(), node: 0, goal: 0, toUp: V(0, 1), hidden: true, s: 0 })
  const node = (s: Skin, i: number, o: THREE.Vector3) => o.set(s.p[i * 3], s.p[i * 3 + 1], s.p[i * 3 + 2]), norm = (s: Skin, i: number, o: THREE.Vector3) => o.set(s.nrm[i * 3], s.nrm[i * 3 + 1], s.nrm[i * 3 + 2]).normalize()
  async function ready(sp: Spot) {
    sp.asked = true; const s = await S.skin(sp.thing); if (!s) return; const g = w.height(sp.x, sp.z), all: number[] = []
    for (let i = 0; i < s.n; i++) { const x = s.p[i * 3], y = s.p[i * 3 + 1], z = s.p[i * 3 + 2], above = y - w.height(x, z); if (s.sway[i] > .3 || above < .012 || !s.next[i].length) continue
      if (sp.kind === ANT ? (s.what[i] === 1 && above < 2 && Math.abs(s.nrm[i * 3 + 1]) < .7) : (s.nrm[i * 3 + 1] > .35 && above < 1.4)) all.push(i) }
    if (all.length < 4) return
    if (sp.kind === ANT) { // one road up the bark: from the lowest point always to the neighbour that is highest but not too far round
      const ok = new Set(all),  p = P.point(sp.metre), face = (i: number) => (p.x - s.p[i * 3]) * s.nrm[i * 3] + (p.z - s.p[i * 3 + 2]) * s.nrm[i * 3 + 2]
      let best: number[] = []; for (const start of all.filter(i => face(i) > 0).sort((a, b) => s.p[a * 3 + 1] - s.p[b * 3 + 1]).slice(0, 12)) { const road = [start]; let at = start; for (let k = 0; k < 60; k++) { let to = -1, h = s.p[at * 3 + 1] + .005; for (const j of s.next[at]) if (ok.has(j) && s.p[j * 3 + 1] > h && face(j) > -.3 * Math.hypot(p.x - s.p[j * 3], p.z - s.p[j * 3 + 2])) { h = s.p[j * 3 + 1]; to = j } if (to < 0) break; road.push(to); at = to } if (road.length > best.length) best = road }
      if (best.length < 3) return; sp.nodes = best }
    else { // flies keep to one patch of the wood (where it is damp and rotten), sunny side up
      const c = all[Math.floor(r() * all.length)]; let near = all.filter(i => Math.hypot(s.p[i * 3] - s.p[c * 3], s.p[i * 3 + 1] - s.p[c * 3 + 1], s.p[i * 3 + 2] - s.p[c * 3 + 2]) < .7); if (near.length < 6) near = all; sp.nodes = near }
    sp.skin = s
    for (let i = 0; i < sp.want; i++) { const b = bug(sp.kind); if (sp.kind === ANT) { b.node = 0; b.t = (i + r() * .6) / sp.want; b.dur = r() < .5 ? 1 : -1 } else { b.node = sp.nodes[Math.floor(r() * sp.nodes.length)]; node(s, b.node, b.at); norm(s, b.node, b.up); b.fwd.set(r() - .5, 0, r() - .5) } b.hidden = false; sp.bugs.push(b) }
  }
  // ---------- flies round the heads and backs of large animals (they rest nowhere there: we do not know the skin under them)
  const herd = new Map<string, Bug[]>(), head = V(), back = V(), tmp = [0, 0, 0]; let animals: any = null; void ctx.ready('animals').then(s => { animals = s?.api })
  const bone = (a: any, name: string, o: THREE.Vector3) => { const j = a.rig.at(name); if (j < 0) return null; const q = joint(a.rig, a.L, j, tmp), S2 = a.size, C = Math.cos(a.turn), s = Math.sin(a.turn), cp = Math.cos(a.pitch), sn = Math.sin(a.pitch); return o.set(S2 * (C * q[0] + s * sn * q[1] + s * cp * q[2]) + a.x, S2 * (cp * q[1] - sn * q[2]) + a.y, S2 * (-s * q[0] + C * sn * q[1] + C * cp * q[2]) + a.z) }
  // ---------- drawing
  const g = shapes(), I = [0, 1, 2].map(() => new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('iPos', I[0]); g.setAttribute('iFwd', I[1]); g.setAttribute('iUp', I[2]); g.instanceCount = 0
  const s = surface({ name: 'crawlers', side: THREE.DoubleSide, vertex: VERTEX, fragment: FRAGMENT }); moving(s.main)
  const meshes = ctx.frame.add('small', g, s, ['main'], 2), still: Bug[] = []
  const eye = V(), a = V(), b = V()
  let n = 0; const out = (u: Bug) => { if (u.hidden || n >= MOST) return; I[0].array.set([u.at.x, u.at.y, u.at.z, u.gait], n * 4); I[1].array.set([u.fwd.x, u.fwd.y, u.fwd.z, u.air], n * 4); I[2].array.set([u.up.x, u.up.y, u.up.z, u.kind], n * 4); n++ }
  /** a short nervous flight: an arc with jerks */
  const takeOff = (u: Bug, to: THREE.Vector3, up: THREE.Vector3, dur: number) => { u.state = 'fly'; u.from.copy(u.at); u.to.copy(to); u.toUp.copy(up); u.t = 0; u.dur = dur; u.air = 1; u.gait = 0 }
  const flight = (u: Bug, dt: number, lift: number) => { u.t += dt / u.dur; const k = Math.min(1, u.t), arc = Math.sin(k * Math.PI), j = u.dur * 9 + u.to.x * 5; a.copy(u.at); u.at.lerpVectors(u.from, u.to, k * k * (3 - 2 * k)); u.at.x += arc * (lift * .5 * Math.sin(k * 11 + j) + .03 * Math.sin(k * 37 + j)); u.at.y += arc * (lift + .03 * Math.sin(k * 29 + j)); u.at.z += arc * (lift * .5 * Math.cos(k * 9 + j) + .03 * Math.cos(k * 41 + j))
    b.subVectors(u.at, a); if (b.lengthSq() > 1e-8) u.fwd.lerp(b.normalize(), .5); u.up.lerp(UP, .3); return u.t >= 1 }
  return {
    meshes, spots, /** things that only sit (the spider in its web) */ still(at: THREE.Vector3, fwd: THREE.Vector3, up: THREE.Vector3, kind: number) { still.push({ ...bug(kind), at, fwd, up, hidden: false }) },
    update(dt: number, time: number, hush: number, keep: number) {
      const v = ctx.visitor; eye.copy(v.position).y += v.eye; n = 0; const scare = .8 + .8 * Math.min(1.2, v.speed)
      for (const sp of spots) {
        const d = Math.hypot(sp.x - eye.x, sp.z - eye.z); if (d > 22) continue; if (!sp.asked) void ready(sp); const k = sp.skin; if (!k) continue
        for (let q = 0; q < sp.bugs.length; q++) {
          const u = sp.bugs[q]; if (keep < 1 && ((q * .618) % 1) > keep && sp.kind !== BEETLE) continue
          if (sp.kind === ANT) { // up and down the same road, hurrying, sometimes stopping to touch feelers
            const L = sp.nodes.length - 1, step = Math.floor(time * .7 + q * 1.7), stop = ((step * 7 + q * 13) % 11) === 0; if (!stop) u.t += dt * u.dur * .022 * (1 - .8 * hush) / (L * .06); if (u.t > 1) { u.t = 1; u.dur = -1 } if (u.t < 0) { u.t = 0; u.dur = 1 }
            const f = u.t * L, i = Math.min(L - 1, Math.floor(f)), t = f - i; node(k, sp.nodes[i], a); node(k, sp.nodes[i + 1], b); u.at.lerpVectors(a, b, t); u.fwd.subVectors(b, a).multiplyScalar(u.dur); norm(k, sp.nodes[i], a); norm(k, sp.nodes[i + 1], b); u.up.lerpVectors(a, b, t).normalize(); u.at.addScaledVector(u.up, .001)
            u.fwd.normalize(); b.crossVectors(u.up, u.fwd); u.at.addScaledVector(b, .006 * Math.sin(q * 5.3 + time * 3.1 + u.t * 40)); u.gait = stop ? 0 : (time * 38 + q) % 6.283; out(u); continue }
          const scared = sp.kind === FLY && Math.hypot(sp.x - eye.x, sp.z - eye.z) < scare + .5
          if (scared) { // up in jerking loops over the pile as long as somebody stands there
            const t = time * (5 + (q % 5)) + q * 2.4, R = .12 + .3 * ((q * .37) % 1); node(k, u.node, a); b.copy(u.at); a.x += R * (Math.sin(t) + .5 * Math.sin(t * 2.3 + q)); a.y += .12 + .45 * ((q * .618) % 1) + .1 * Math.sin(t * 1.7); a.z += R * (Math.cos(t * 1.3) + .5 * Math.sin(t * 3.1)); u.at.lerp(a, Math.min(1, dt * 7)); u.fwd.subVectors(u.at, b).normalize(); u.up.copy(UP); u.air = 1; u.gait = 0
            u.state = 'fly'; u.from.copy(u.at); node(k, u.node, u.to); norm(k, u.node, u.toUp); u.t = 0; u.dur = .6 + .9 * ((q * .29) % 1); out(u); continue }
          u.t -= dt
          if (sp.kind === FLY && hush > .5) { // up and away; comes back when it is quiet
            if (hush > .5 && r() < dt * 3) { u.hidden = true } const to = sp.nodes[Math.floor(r() * sp.nodes.length)]; node(k, to, a); norm(k, to, b); takeOff(u, a, b, .5 + 1.2 * r()); out(u); continue }
          if (u.hidden && hush < .25 && r() < dt * .3) u.hidden = false
          if (u.state === 'walk') { // along one edge of the mesh, so always on the wood
            node(k, u.node, a); node(k, u.goal, b); const len = Math.max(.001, a.distanceTo(b)), speed = sp.kind === BEETLE ? .012 : .035; u.s += dt * speed / len; u.at.lerpVectors(a, b, Math.min(1, u.s)); u.fwd.subVectors(b, a); norm(k, u.node, a); norm(k, u.goal, b); u.up.lerpVectors(a, b, Math.min(1, u.s)).normalize(); u.at.addScaledVector(u.up, .0008); u.gait = (time * (sp.kind === BEETLE ? 14 : 45) + q) % 6.283 + .001
            if (u.s >= 1) { u.node = u.goal; u.state = 'sit'; u.gait = 0; u.t = .1 + r() * (sp.kind === BEETLE ? 2.5 : 1.2) } else if (u.t <= 0) { u.state = 'sit'; u.gait = 0; u.t = .2 + r() } }
          else if (u.t <= 0) {
            if (u.s > 0 && u.s < 1) { u.state = 'walk'; u.t = .2 + r() * .8 }      // goes on from where it stopped
            else if (sp.kind === FLY && r() < .3) { const to = sp.nodes[Math.floor(r() * sp.nodes.length)]; node(k, to, a); norm(k, to, b); u.node = to; u.s = 0; takeOff(u, a, b, .35 + .9 * r()) }
            else { const near = k.next[u.node].filter(j => k.sway[j] <= .12 && k.nrm[j * 3 + 1] > .2); if (near.length) { u.goal = near[Math.floor(r() * near.length)]; u.s = 0; u.state = 'walk'; u.t = .2 + r() * .8 } else u.t = 1 } }
          out(u) }
      }
      // large animals near: a handful of flies each, circling the head, some along the back; they lag behind a quick movement, then come again
      if (animals?.ready) for (const an of animals.list) { const d = Math.hypot(an.x - eye.x, an.z - eye.z); if (d > 15 || !bone(an, 'head', head)) continue
        let list = herd.get(an.id); if (!list) { herd.set(an.id, list = Array.from({ length: /anzu/.test(an.id + an.kind) ? 14 : 8 }, () => { const u = bug(FLY); u.at.copy(head); u.hidden = false; u.air = 1; return u })) }
        const hasBack = bone(an, 'chest', back) ?? bone(an, 'd3', back)
        list.forEach((u, q) => { if (keep < 1 && (q * .618) % 1 > keep) return; const c = q % 3 === 2 && hasBack ? back : head, t = time * (2.2 + (q % 5) * .7) + q * 4.1, R = (.16 + .2 * ((q * .37) % 1)) * an.size * (1 + 2.5 * hush)
          a.set(c.x + R * (Math.sin(t) + .5 * Math.sin(t * 2.7)), c.y + (c === back ? .9 * an.size : .2) + R * .6 * Math.sin(t * 1.9 + q), c.z + R * (Math.cos(t * 1.3) + .5 * Math.sin(t * 3.1))); b.copy(u.at); u.at.lerp(a, Math.min(1, dt * 5)); u.fwd.subVectors(u.at, b).normalize(); u.up.set(0, 1, 0); u.hidden = hush > .6; out(u) }) }
      for (const u of still) out(u)
      g.instanceCount = n; for (const x of I) { x.needsUpdate = true; x.clearUpdateRanges(); x.addUpdateRange(0, Math.max(1, n) * 4) }
    },
  }
}
