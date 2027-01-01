/* The shore birds at the lake (L5, docs/facts_birds.md, docs/LIVING.md). Five small waders with minds of their own and no script: they feed on the wet edge and the half-sunk logs, move on, look up, notice who comes near
   (a walker, heavy feet, the hunter, a roar), stand stock still, go up together, cross low over the water, come down on another shore out of reach, and go back when it has been quiet for a while.
   Who frightens them is one small list: `frighten(who, x, z, reach, seconds)`, so that other minds can take over. Sends `flush` {position, to} when they leave the ground and `stiffen` {position} when they go stock still.
   No metre of the way is read here. Body: mesh.ts, one instanced draw per stage; the pose is made on the graphics card from 20 numbers per bird. */
import * as THREE from 'three'
import type { CreateSystem, Pass } from '../core/types'
import { surface } from '../core/kit'
import { SITE } from '../core/site'
import { birdMesh } from './mesh'
import { Bird as Actor, Flock } from './astra.mjs'
declare module '../core/types' { interface EventMap { flush: { position: THREE.Vector3; to: THREE.Vector3 }; stiffen: { position: THREE.Vector3 }
  /** for the sound (W13): one bird's wings. load = crouch before the first beat, off = the feet leave, pass = turning in the air, touch = feet down. `alarm` = in a hurry */ wing: { who: 'shorebird' | 'avisaurus'; kind: 'load' | 'off' | 'pass' | 'touch'; position: THREE.Vector3; alarm: boolean }
  /** for other animals (M1): birds are leaving in a hurry. loud 0..1; `from` = what they flee from, if they know it */ birdalarm: { who: 'shorebird' | 'avisaurus'; position: THREE.Vector3; loud: number; from: { who: string; x: number; z: number } | null } } }
const COUNT = 5, F = 20, NEAR = 18, FAR = 90
const VERTEX = /* glsl */`in vec3 position, aFold, normal, aFoldN; in vec4 aCol; in float aPart; in vec4 iA, iB, iC, iD, iE, jA, jB, jC, jD, jE; out vec4 vCol; out vec3 vWing; out vec2 vGo;
mat2 turn(float a){ float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }      // turns (first, second) by a, first towards second
void about(inout vec3 p, vec3 at, float a){ p.yz = at.yz + turn(a) * (p.yz - at.yz); }      // nose up for a > 0 (forward is -z)
void bird(vec4 iA, vec4 iB, vec4 iC, vec4 iD, vec4 iE, out vec3 P, out vec3 N){
  float open = iC.x, theta = iC.y, hand = iC.z, sweep = iC.w, part = aPart;
  vec3 p = mix(aFold, position, open), n = normalize(mix(aFoldN, normal, open) + vec3(0., 1e-4, 0.));
  vWing = part > 1.5 && part < 3.5 ? vec3(abs(position.x), position.z, open) : vec3(0.);
  if (part > 1.5 && part < 3.5) {      // wing: the hand bends about the wrist, then the whole wing about the shoulder
    float s = part < 2.5 ? -1. : 1.; vec3 S = vec3(s * .018, .148, -.024), r = p - S; float span = r.x * s, k = smoothstep(.045, .13, span) * open;
    vec3 W = vec3(s * .072, 0., -.012), q = r - W; q.xz = turn(s * sweep * k) * q.xz; q.xy = turn(s * hand * k) * q.xy; r = mix(r, W + q, step(.001, k));
    n.xy = turn(s * (theta + hand * k) * open) * n.xy; r.xy = turn(s * theta * open * smoothstep(-.006, .042, span)) * r.xy; p = S + r; }      // the root stays on the body and the arm bends out of it
  if (part > 3.5 && part < 5.5) {
    bool left = part < 4.5; float a = left ? iE.x : iE.y, bend = left ? iE.z : iE.w; vec3 hip = vec3(left ? -.018 : .018, .082, .004);
    p.y = hip.y + (p.y - hip.y) * (1. - bend * step(p.y, hip.y)); about(p, hip, a); n.yz = turn(a) * n.yz; }
  else {
    if (part <= 1.) { vec3 neck = vec3(0., .15, -.042); float a = iD.y * part, t = iD.z * part; about(p, neck, a); n.yz = turn(a) * n.yz; p.xz = neck.xz + turn(-t) * (p.xz - neck.xz); n.xz = turn(-t) * n.xz; }
    vec3 hip = vec3(0., .082, .004); about(p, hip, iD.x); n.yz = turn(iD.x) * n.yz; }
  // the whole bird: size, nose up, bank (positive = right wing down), heading, place
  p *= iB.z; vec3 mid = vec3(0., .12, 0.) * iB.z; about(p, mid, iB.x); n.yz = turn(iB.x) * n.yz;
  p.xy = mid.xy + turn(-iB.y) * (p.xy - mid.xy); n.xy = turn(-iB.y) * n.xy;
  p.xz = turn(-iA.w) * p.xz; n.xz = turn(-iA.w) * n.xz;
  P = p + iA.xyz; N = n; vCol = vec4(aCol.rgb * iB.w, aCol.a);
}
void place(out vec3 P, out vec3 N){ vGo = vec2(0.);
#if !defined(CAST) && !defined(DEPTH)
  // F1: where this point of the bird was a picture ago, wings and all: air/ follows it and smears it as an open shutter does
  if (iD.w > .05 && uMir < .5) { vec3 Q; bird(jA, jB, jC, jD, jE, Q, N); bird(iA, iB, iC, iD, iE, P, N); vec4 a = VP * vec4(P, 1.), o = VP * vec4(Q, 1.); if (a.w > .05 && o.w > .05) vGo = (a.xy / a.w - o.xy / o.w) * .5 / uPx; return; }
#endif
  bird(iA, iB, iC, iD, iE, P, N); }`
const FRAGMENT = /* glsl */`in vec4 vCol; in vec3 vWing; in vec2 vGo;
Surface look(vec3 P, vec3 N){
  // the flight feathers: a dark shaft and a paler edge each, slanting back towards the tip; they fade out before they could flicker
  float at = (vWing.x - (vWing.y + .03) * .55) / .014; at += .28 * sin(at * 1.9) + .17 * sin(at * .83 + 2.); float own = .35 + 1.1 * fract(sin(floor(at) * 91.7) * 437.5), f = fract(at), seen = vWing.z * smoothstep(.04, .075, vWing.x) * (1. - smoothstep(.3, .8, fwidth(at)));
  float shade = 1. + seen * own * (.2 * smoothstep(.72, .97, f) - .24 * (1. - smoothstep(.02, .28, abs(f - .3))));
  Surface s = plain(vCol.rgb * shade, N, vCol.r + vCol.g < .012 ? .12 : .78); s.thin = vCol.a * .55; s.through = vCol.rgb * 2.2; return s; }`
interface Bird {
  seed: number; size: number; tone: number; x: number; y: number; z: number; yaw: number; pitch: number; roll: number; open: number; theta: number; hand: number; sweep: number; body: number; head: number; look: number; own: number; legL: number; legR: number; bendL: number; bendR: number
  /** feeding: the spot it works around */ home: THREE.Vector3; goal: THREE.Vector3; doing: 'walk' | 'stop' | 'peck' | 'up'; t: number; step: number; lookTo: number
  /** flight: seconds until it follows the first one up, metres flown, wingbeat, where it left from, where it will come down */ delay: number; s: number; v: number; phase: number; beat: number; off: number[]; from: THREE.Vector3; down: boolean; gone: boolean
}
/** somebody to be afraid of: where, and from how many metres they go up. `left` = seconds it is remembered */
export interface Fright { who: string; x: number; z: number; reach: number; left: number }
/** a place to feed: one spot for each bird; `logs` = they stand on wood, at the height given */
interface Site { spots: THREE.Vector3[]; at: THREE.Vector3; logs: boolean }
// The half-sunk logs at the water's edge north of the lake, where they are on the morning's start: the tops of the two logs, measured on the land of 24 Dec (scripts/birdsheet/perch.mjs). Seen from the path over the grass
const PERCH = [[-17.02, 1.99, 59.88], [-15.42, 2.01, 58.82], [-16.78, 1.94, 58.17], [-15.31, 1.98, 60.22], [-15.1, 2.01, 59.21]]
/** a person walking: they go up at about this many metres. RELATIVE: walkers toward Red-necked Stints 16.4 and 18.7 m, Sharp-tailed Sandpipers 14.8 and 20.3 m (Weston et al. 2012, Emu 112: 269, table) */ const WALKER = 17
export const create: CreateSystem = async ctx => {
  const W = ctx.world, Q = ctx.query, lake = SITE.lake
  if (Q.get('birds') === 'off' || !lake) return
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const wet = (x: number, z: number) => { const p = W.water(x, z); return p !== null && p > W.height(x, z) + .012 }, floor = (x: number, z: number) => Math.max(W.height(x, z), W.water(x, z) ?? -99)
  const site = (spots: THREE.Vector3[], logs: boolean): Site => ({ spots, logs, at: spots.reduce((c, p) => c.add(p), new THREE.Vector3).divideScalar(spots.length) })
  // ---- where there is food: the logs, and every stretch of wet edge the land has (ground within a few centimetres of the water)
  const sites: Site[] = [site(PERCH.map(p => new THREE.Vector3(p[0], p[1], p[2])), true)], edge: THREE.Vector3[] = []
  for (let x = sites[0].at.x - 60; x <= sites[0].at.x + 40; x += .8) for (let z = sites[0].at.z - 25; z <= sites[0].at.z + 55; z += .8) { const p = W.water(x, z); if (p === null) continue; const d = p - W.height(x, z); if (d > -.03 && d < .06) edge.push(new THREE.Vector3(x, floor(x, z), z)) }
  for (const c of edge) { if (sites.some(s => s.at.distanceTo(c) < 7)) continue; const near = [c]; for (const q of edge) if (near.length < COUNT && q.distanceTo(c) < 4 && near.every(n => n.distanceTo(q) > .7)) near.push(q); if (near.length === COUNT) sites.push(site(near, false)) }
  let here = sites[0]
  const birds: Bird[] = Array.from({ length: COUNT }, (_, i) => { const h = here.spots[i]
    return { seed: rnd(), size: .93 + rnd() * .13, tone: .84 + rnd() * .34, x: h.x, y: h.y, z: h.z, yaw: (rnd() - .5) * 6, pitch: 0, roll: 0, open: 0, theta: 0, hand: 0, sweep: 0, body: 0, head: 0, look: 0, own: 0, legL: 0, legR: 0, bendL: 0, bendR: 0,
      home: h.clone(), goal: h.clone(), doing: 'stop' as const, t: rnd() * 2, step: rnd() * 6, lookTo: 0, delay: 0, s: 0, v: 0, phase: rnd() * 6.3, beat: 8.4 + rnd() * 1.1, off: [(rnd() - .5) * 1.6, (rnd() - .5) * .45], from: h.clone(), down: true, gone: false }
  })
  // ---- flight bodies (Astra, out/astra/dino/free/flight): they write a bird's numbers while it is off its feet; on the ground feed() writes them
  const actors = birds.map((b, i) => new Actor({ at: { x: b.x, y: b.y, z: b.z }, yaw: b.yaw, size: b.size, seed: i + 1 })), flight = new Flock(actors)
  const legs: { x: number; y: number; z: number }[][] = [], leg: number[] = [], wishes: any[] = [], left: boolean[] = [], waits: number[] = []
  // ---- drawing
  const make = (far: boolean) => {
    const m = birdMesh(far), g = new THREE.InstancedBufferGeometry, att = (n: string, a: Float32Array, k: number) => g.setAttribute(n, new THREE.BufferAttribute(a, k))
    att('position', m.p, 3); att('aFold', m.f, 3); att('normal', m.n, 3); att('aFoldN', m.nf, 3); att('aCol', m.col, 4); att('aPart', m.part, 1); g.setIndex(new THREE.BufferAttribute(m.index, 1))
    const data = new THREE.InstancedInterleavedBuffer(new Float32Array(COUNT * F), F); data.setUsage(THREE.DynamicDrawUsage); ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(data, 4, i * 4))); const before = new THREE.InstancedInterleavedBuffer(new Float32Array(COUNT * F), F); before.setUsage(THREE.DynamicDrawUsage); ['jA', 'jB', 'jC', 'jD', 'jE'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(before, 4, i * 4))); g.instanceCount = 0
    return { g, data, before, tris: m.tris, bytes: m.part.length * 68 + m.index.byteLength + COUNT * F * 4 }
  }
  const near = make(false), farOne = make(true), skin = surface({ name: 'shorebird', vertex: VERTEX, fragment: FRAGMENT, side: THREE.DoubleSide }); skin.main.fragmentShader = skin.main.fragmentShader.replace(/\}\s*$/, '\n  if (uCount == 0. && uMir < .5) o.a = goes(vGo);\n}')
  for (const s of [near, farOne]) for (const m of ctx.frame.add('birds', s.g, skin, ['main', 'mirror', 'cast'], s === near ? 0 : 1)) m.frustumCulled = false
  // ---- what they know of others
  const frights: Fright[] = [], nerve = .93 + rnd() * .14      // this flock, this morning
  /** the one door for whoever frightens them (other minds included) */
  function frighten(who: string, x: number, z: number, reach: number, seconds = .5) { const f = frights.find(q => q.who === who); if (f) { f.x = x; f.z = z; f.reach = reach; f.left = seconds } else frights.push({ who, x, z, reach, left: seconds }) }
  let hunter: any = null, hx = 0, hz = 0, hunterSpeed = 0; void ctx.ready('animals').then(s => { hunter = s?.api })
  // where M1's minds are awake (?living), he is theirs ('trex'), else the hunter of the walk ('trex1')
  let minds: any = null; void ctx.ready('living').then(s => { minds = s?.api ?? null })
  // heavy feet of anybody: the heavier, the earlier (GUESS): 8 t 31 m, 3 t 27 m, 500 kg 19 m
  ctx.events.on('step', e => { if (e.weight > 300) frighten(e.who, e.position.x, e.position.z, 10 * Math.log10(e.weight) - 8, 1.5) })
  ;(ctx.events.on as unknown as (n: string, f: (e: any) => void) => void)('roar', e => { if (e.state === 'open') frighten('roar', e.at?.x ?? here.at.x, e.at?.z ?? here.at.z, 1000, 1) })
  function sense(dt: number) {
    for (let i = frights.length - 1; i >= 0; i--) if ((frights[i].left -= dt) <= 0) frights.splice(i, 1)
    const v = ctx.visitor, fast = v.speed < .15 ? .7 : 1 + .4 * Math.max(0, v.speed - .9)      // standing is less to fear, hurrying and breaking twigs more (direction RELATIVE, factors GUESS)
    frighten('visitor', v.position.x, v.position.z, WALKER * nerve * fast)
    const t = minds?.get('trex'), h = t ? t.hidden || t.dead ? null : t : hunter?.get('trex1'); if (h) { hunterSpeed += (Math.hypot(h.x - hx, h.z - hz) / dt - hunterSpeed) * Math.min(1, dt * 2); hx = h.x; hz = h.z; frighten(t ? 'trex' : 'trex1', h.x, h.z, hunterSpeed > .25 && hunterSpeed < 12 ? 30 : 12) } else hunterSpeed = 0
  }
  /** how much too near the worst of them is to this place: 1 = at the distance at which they go */ const fear = (p: THREE.Vector3) => { let m = 0, by: Fright | null = null; for (const f of frights) { const k = f.reach / Math.max(.5, Math.hypot(f.x - p.x, f.z - p.z)); if (k > m) { m = k; by = f } } return { m, by } }
  // ---- what they do
  let state: 'feed' | 'freeze' | 'fly' = 'feed', T = 0, wait = 1, quiet = 0, away = 0, next = here, L: THREE.Vector3[] = [], len: number[] = []
  const flock = () => { const c = new THREE.Vector3; for (const b of birds) c.add(new THREE.Vector3(b.x, b.y, b.z)); return c.divideScalar(COUNT) }
  /** a shore out of reach: away from what frightened them, across water, not too far */
  function choose(from: THREE.Vector3) {
    let best = here, top = -1e9; const by = fear(from).by, ax = by ? from.x - by.x : 0, az = by ? from.z - by.z : 0, al = Math.hypot(ax, az) || 1
    for (const s of sites) { const d = s.at.distanceTo(from); if (s === here || d < 14) continue
      let over = 0; for (let i = 1; i < 12; i++) if (wet(from.x + (s.at.x - from.x) * i / 12, from.z + (s.at.z - from.z) * i / 12)) over++
      const room = Math.min(...frights.filter(f => f.who !== 'roar').map(f => Math.hypot(f.x - s.at.x, f.z - s.at.z) - f.reach), 40), flee = ((s.at.x - from.x) * ax + (s.at.z - from.z) * az) / (al * d)
      const q = flee * 2 + over / 11 + Math.min(room, 10) / 10 + (room < 4 ? -10 : 0) - Math.abs(d - 36) / 10 + rnd() * .2; if (q > top) { top = q; best = s } }
    return best
  }
  /** one curve, low, bowed out over the open water */
  function route(c: THREE.Vector3, to: THREE.Vector3) {
    const dx = to.x - c.x, dz = to.z - c.z, d = Math.hypot(dx, dz) || 1, sx = -dz / d, sz = dx / d, side = Math.sign((lake!.middle[0] - c.x) * sx + (lake!.middle[1] - c.z) * sz) || 1, bow = Math.min(9, d * .28)
    const at = (u: number, b: number, h: number) => { const x = c.x + dx * u + sx * side * b, z = c.z + dz * u + sz * side * b; return new THREE.Vector3(x, floor(x, z) + h, z) }
    const curve = new THREE.CatmullRomCurve3([c.clone().setY(c.y + .02), at(.12, bow * .45, 1), at(.35, bow * .95, .9), at(.62, bow, 1), at(.86, bow * .45, .9), to.clone().setY(to.y + .25)], false, 'centripetal')
    L = curve.getSpacedPoints(160); len = [0]; for (let i = 1; i < L.length; i++) len.push(len[i - 1] + L[i].distanceTo(L[i - 1]))
  }
  const onLine = (s: number, out: THREE.Vector3) => { const n = len.length - 1; let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] > s) hi = m; else lo = m } const k = (s - len[lo]) / Math.max(1e-6, len[hi] - len[lo]); return out.copy(L[lo]).lerp(L[hi], k) }
  /** they stiffen; `soon` = seconds until they leave */ function flush(soon = 1) {
    if (state !== 'feed') return false
    state = 'freeze'; T = 0; wait = soon; ctx.events.emit('stiffen', { position: flock() }); return true
  }
  /** they go up now: out low over the water, a bend, and down on another shore. In a hurry the nearest to the danger is first and the others follow through their neighbours */
  function leave(to: Site, hurried: boolean) {
    const c = flock(), by = fear(c).by; next = to; route(c, next.at); const total = len[len.length - 1]
    birds.forEach((b, i) => { const a = actors[i], ox = (b.x - c.x) * .8 + b.off[0] * .5, oz = (b.z - c.z) * .8 + b.off[0] * .3
      a.x = b.x; a.y = b.y; a.z = b.z; a.yaw = b.yaw; a.home = { x: b.x, y: b.y, z: b.z }; a.wish = { action: 'sit' }; a.action = 'sit'
      const through = [.34, .7].map(u => { const p = onLine(total * u, new THREE.Vector3); return { x: p.x + ox, y: Math.max(floor(p.x + ox, p.z + oz) + .35, p.y + b.off[1]), z: p.z + oz } }), h = next.spots[i]
      legs[i] = [...through, { x: h.x, y: h.y, z: h.z }]; leg[i] = 0; left[i] = false; b.down = false; b.home.copy(h); wishes[i] = null; waits[i] = hurried ? 0 : i * .2 + rnd() * .3 })
    flight.until = 0; if (hurried) flight.frighten(by ?? { x: c.x + 1, z: c.z }, legs.map(l => l[0]), false)
    state = 'fly'; T = 0; ctx.events.emit('flush', { position: c, to: next.at.clone() })
    if (hurried) ctx.events.emit('birdalarm', { who: 'shorebird', position: c, loud: 1, from: by ? { who: by.who, x: by.x, z: by.z } : null })
  }
  const go = () => leave(choose(flock()), true)
  function flying(dt: number) {
    T += dt
    birds.forEach((b, i) => { if (waits[i] > 0 && T >= waits[i]) { waits[i] = 0; wishes[i] = { do: 'fly to', to: legs[i][0], land: false } } })
    flight.advance(dt, wishes); let all = true
    birds.forEach((b, i) => {
      const a = actors[i]
      for (const e of a.drain()) { ctx.events.emit('wing', { who: 'shorebird', kind: e.type, position: new THREE.Vector3(e.x, e.y, e.z), alarm: e.alarm })
        if (e.type === 'pass') { const k = ++leg[i], last = k === legs[i].length - 1; wishes[i] = { do: last ? 'land' : 'fly to', to: legs[i][k], land: last } } }
      if (b.down) { feed(b, dt, false, false); return }
      if (a.state !== 'sit') left[i] = true
      if (!left[i]) { feed(b, dt, true, true); all = false; return }
      const r = a.row; b.x = r[0]; b.y = r[1]; b.z = r[2]; b.yaw = r[3]
      if (a.state === 'sit' && leg[i] === legs[i].length - 1) { b.down = true; const h = b.home; b.x = h.x; b.y = h.y; b.z = h.z; b.open = b.pitch = b.roll = b.body = b.head = b.look = b.legL = b.legR = b.bendL = b.bendR = 0; b.doing = 'stop'; b.t = .4 + rnd() * 1.5 }
      else all = false
    })
    if (all) { here = next; state = 'feed'; quiet = away = 0 }
  }
  const ease = (q: number) => { const c = Math.max(0, Math.min(1, q)); return c * c * (3 - 2 * c) }, to = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, k)
  function feed(b: Bird, dt: number, still: boolean, wary: boolean) {
    b.t -= dt; b.own = 0
    if (!still && b.t <= 0) { const r = rnd()
      if (b.doing === 'walk' || r < .1) { b.doing = 'stop'; b.t = .3 + rnd() * 1.2 }
      else if (r < (wary ? .3 : .5)) { b.doing = 'peck'; b.t = .34 * (1 + Math.floor(rnd() * 3)) }
      else if (r < (wary ? .8 : .65)) { b.doing = 'up'; b.t = .8 + rnd() * 1.8; b.lookTo = (rnd() - .5) * 1.8 }
      else { b.doing = 'walk'
        // a few steps about its spot; now and then it moves on to where another one was (that is where the food is)
        const g = r > .95 ? here.spots[Math.floor(rnd() * here.spots.length)] : b.home, w = here.logs ? .12 : .9; b.goal.set(g.x + (rnd() - .5) * w, g.y, g.z + (rnd() - .5) * w); if (!here.logs) b.goal.y = floor(b.goal.x, b.goal.z); b.t = Math.hypot(b.goal.x - b.x, b.goal.z - b.z) / .22 + .2 } }
    let body = 0, head = still ? .22 : 0, look = still ? b.look : 0, legL = 0, legR = 0, bl = 0, br = 0, yaw = b.yaw
    if (!still && b.doing === 'walk') { const dx = b.goal.x - b.x, dz = b.goal.z - b.z, d = Math.hypot(dx, dz), k = Math.min(1, .22 * dt / Math.max(d, 1e-4)); b.x += dx * k; b.z += dz * k; b.y = here.logs ? to(b.y, b.goal.y, k) : floor(b.x, b.z); if (d > .02) yaw = Math.atan2(-dx, -dz)
      if (d < .03) b.t = 0; b.step += dt * 17; const s = Math.sin(b.step); legL = .42 * s; legR = -.42 * s; bl = .3 * Math.max(0, Math.cos(b.step)); br = .3 * Math.max(0, -Math.cos(b.step)); head = .09 * Math.sin(b.step * 2); b.own = 1 }
    if (!still && b.doing === 'peck') { const k = Math.sin(Math.PI * ((b.t / .34) % 1)); body = -.62 * ease(k * 1.4); head = -.55 * ease(k * 1.2) }
    if (!still && b.doing === 'up') { head = .28; look = b.lookTo }
    let turn = yaw - b.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); b.yaw += turn * Math.min(1, dt * 7)
    b.body = to(b.body, body, dt * 16); b.head = to(b.head, head, dt * 14); b.look = to(b.look, look, dt * 10); b.legL = to(b.legL, legL, dt * 20); b.legR = to(b.legR, legR, dt * 20); b.bendL = to(b.bendL, bl, dt * 20); b.bendR = to(b.bendR, br, dt * 20)
    b.open = 0; b.pitch = 0; b.roll = 0
  }
  const eye = new THREE.Vector3
  function update(dt: number) {
    if (dt <= 0) return
    sense(dt)
    if (state === 'feed') { const c = flock(), f = fear(c); for (const b of birds) feed(b, dt, false, f.m > .72)
      // much too near or a roar: no time to stiffen
      if (f.m >= 1) flush(f.m > 1.8 ? .2 : .9)
      // back to where they were, when it has been quiet there long enough
      else if (here !== sites[0]) { away += dt; quiet = f.m < .5 && fear(sites[0].at).m < .5 ? quiet + dt : 0; if (quiet > 20 && away > 60) { leave(sites[0], false) } } }
    else if (state === 'freeze') { T += dt; const by = fear(flock()).by, near = by ? birds.map(b => Math.hypot(b.x - by.x, b.z - by.z)) : [], first = by ? Math.min(...near) : 0
      birds.forEach((b, i) => { feed(b, dt, true, true); if (by && T > (near[i] - first) * .16) { let a = Math.atan2(-(by.x - b.x), -(by.z - b.z)) - b.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); b.look = to(b.look, Math.max(-1.45, Math.min(1.45, a)), dt * 12); b.head = to(b.head, .3, dt * 12) } }); if (T > wait) go() }
    else flying(dt)
  }
  /** the numbers of each bird in the picture before (F1) */ const was = new Map<Bird, Float32Array>()
  function prepare(p: Pass) {
    near.g.instanceCount = 0; farOne.g.instanceCount = 0; if (p.kind === 'shadowAll') return
    for (const b of birds) { if (b.gone) continue; const d = eye.set(b.x, b.y, b.z).distanceTo(p.eye); if (d > FAR || p.kind === 'shadow' && d > 30) continue
      const s = d < NEAR && p.kind === 'main' ? near : d < 8 ? near : farOne, a = s.data.array as Float32Array, o = s.g.instanceCount++ * F
      const i = birds.indexOf(b)
      if (state === 'fly' && left[i] && !b.down) { a.set(actors[i].row, o); a[o + 7] = b.tone }
      else a.set([b.x, b.y, b.z, b.yaw, b.pitch, b.roll, b.size, b.tone, b.open, b.theta, b.hand, b.sweep, b.body, b.head, b.look, b.own, b.legL, b.legR, b.bendL, b.bendR], o)
      if (p.kind === 'main') { let w = was.get(b); if (!w) was.set(b, w = a.slice(o, o + F)); (s.before.array as Float32Array).set(w, o); w.set(a.subarray(o, o + F)) } }
    near.data.needsUpdate = farOne.data.needsUpdate = true; if (p.kind === 'main') near.before.needsUpdate = farOne.before.needsUpdate = true
  }
  console.info(`birds: ${COUNT}, ${sites.length} feeding places, ${near.tris} / ${farOne.tris} triangles, ${((near.bytes + farOne.bytes) / 1e6).toFixed(2)} MB on the card`)
  /** for tests and pictures */ const reset = () => { state = 'feed'; T = quiet = away = 0; here = next = sites[0]; frights.length = 0; flight.until = 0; birds.forEach((b, i) => { Object.assign(actors[i], { state: 'sit', goal: null, home: { ...here.spots[i] }, wish: { action: 'sit' }, action: 'sit' }); flight.pending[i] = Infinity; left[i] = false; const h = here.spots[i]; b.home.copy(h); b.goal.copy(h); b.x = h.x; b.y = h.y; b.z = h.z; b.down = true; b.gone = false; b.open = b.pitch = b.roll = 0; b.doing = 'stop'; b.t = rnd() }) }
  let held = false
  const api = { actors, legs, leave: (k: number) => leave(sites[k], true), flush, birds, sites, frighten, frights, reset, get state() { return state }, get seconds() { return T }, set(i: number, q: Partial<Bird>) { held = true; for (const [k, b] of birds.entries()) { b.gone = k !== i; b.own = 0 } Object.assign(birds[i], q) }, bytes: near.bytes + farOne.bytes }
  ;(window as any).birds = api
  return { api, update: (dt: number) => { if (!held) update(dt) }, prepare }
}
