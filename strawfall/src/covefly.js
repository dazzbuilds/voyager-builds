// Tuft on foot, in the water, in the sling, in the air and on the slides. Pure state: no scene, no DOM, so it runs in node.
// p is where Tuft's feet are (also in the air). yaw 0 looks towards -z, pitch + is up; `look` sets both outright.
import { height, slope, trod, HOMES, MINE, START, SPOTS, SOLIDS, ARMS, BIG, CHUTES, FLUME, through, SEA, pushOut, rng, cl } from './coveplan.js'
export const DT = 1 / 120, EYE = .37, R = .13, BODY = .17, MID = .2
export const POUCH = { up: .45, back: .6, low: .05 }          // where Tuft's feet are in the sling: up from the ground, how far back at a full pull, never lower than
// the big sling in the square: you hang between its two arms, above the post, and it throws further. It stands fast, so you aim out of its open side (as far as WIDE to each side)
export const GREAT = { up: 2.35, back: 1.5, low: .3, more: 1.15 }, WIDE = .8; const seat = s => s.big ? GREAT : POUCH
const G = 9.81, GF = 4.5, PI = Math.PI, ease = k => 1 - Math.exp(-k * DT)
// the pushing of pushOut, but not its fence: out at sea and on the far rocks Tuft goes a little further than the others walk
const push = (p, r, y) => { const x = p.x, z = p.z, moved = Math.abs(x) > 18.9 || z < -21.9 || z > 17.4 ? 0 : pushOut(p, r, y); p.x = cl(p.x, -45, 45); p.z = cl(p.z, -74, 31); return moved }
// where you wake: before your door, moved back towards it if the plan's place lies on the edge of the step
// (the plan's rail runs a hand's breadth before your door and would pen Tuft in: the posts just there do not count until the plan leaves a gap)
for (const s of SOLIDS) if (s.r < .1 && Math.hypot(s.x - MINE.x, s.z - MINE.z) < MINE.r + .6) s.y1 = -1e9
export const BEGIN = (() => { let { x, z } = START; for (let i = 0; i < 40 && (pushOut({ x, z }, R + .01, height(x, z)) > 0 || [[0, 0], [.15, 0], [-.15, 0], [0, .15], [0, -.15]].some(([a, b]) => slope(x + a, z + b) > .7)); i++) { x -= Math.sin(MINE.a) * .05; z -= Math.cos(MINE.a) * .05 } return { x, z, yaw: START.yaw } })()
// spots of the plan no sling is put on: 12 stands right beside the big sling and would take its click
export const NOWAY = [12]
export const speedOf = pull => 15.6 * (.3 + .7 * pull)
const fw = (yaw, o) => { o.x = -Math.sin(yaw); o.z = -Math.cos(yaw); return o }
const TOPS = SOLIDS.map((s, i) => [s, i]).filter(([s, i]) => i >= HOMES.length && s.r >= .1 && s.y1 < 50).map(a => a[0]).concat(ARMS)
// the ground under a place: the land, or the flat top of a rock, barrel or crate if you are up there already
export const floor = (x, z, y = -99) => { let h = height(x, z); for (const s of TOPS) if (y >= s.y1 - .08 && s.y1 > h && Math.hypot(x - s.x, z - s.z) < s.r) h = s.y1; return h }
const PIKE = SOLIDS.filter((s, i) => i >= HOMES.length).concat(ARMS)

// ---- the slides as lines in the air: [x, y, z, way so far]
const line = pts => { let s = 0; return pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]); return [p[0], p[1], p[2], s] }) }
export const RIDES = [...CHUTES.map(c => { const dx = Math.sin(c.a), dz = Math.cos(c.a); return { kind: 'chute', pts: line(Array.from({ length: 17 }, (_, i) => { const u = i / 16, k = .4 * u + .6 * u * u * (3 - 2 * u); return [c.x + dx * (u - .5) * 2.85, c.top + .08 + (c.low + .12 - c.top - .08) * k, c.z + dz * (u - .5) * 2.85] })) } }),
  { kind: 'flume', pts: line(through(FLUME)) }]
const along = (pts, s, o) => { let lo = 0, hi = pts.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (pts[m][3] > s) hi = m; else lo = m } const a = pts[lo], b = pts[hi], l = b[3] - a[3] || 1, k = cl((s - a[3]) / l, 0, 1); o.x = a[0] + (b[0] - a[0]) * k; o.y = a[1] + (b[1] - a[1]) * k; o.z = a[2] + (b[2] - a[2]) * k; o.dx = (b[0] - a[0]) / l; o.dy = (b[1] - a[1]) / l; o.dz = (b[2] - a[2]) / l; return o }

// what a falling body is carried along by: gravity (lighter at the very top), air, flippers, the dive. Aiming uses the very same
// Out past the bay a wind stands against him and brings him round: no wall anywhere he can see
export const WINDS = { x: 32, z0: -63, z1: 20 }
function fly(p, v, k, g0 = G) {
  const g = g0 * (1 - .45 * Math.exp(-v.y * v.y / 3)), d = .0006 * Math.hypot(v.x, v.y, v.z) * DT
  v.x -= v.x * d; v.y -= v.y * d + g * DT; v.z -= v.z * d
  if (g0 < G && v.y < 0) v.y += Math.min(1, Math.hypot(v.x, v.z) * .07) * DT          // the air carries a bird that moves
  if (Math.abs(p.x) > WINDS.x) v.x -= Math.sign(p.x) * (Math.abs(p.x) - WINDS.x) * 1.5 * DT; if (p.z < WINDS.z0) v.z += (WINDS.z0 - p.z) * 1.5 * DT; if (p.z > WINDS.z1) v.z -= (p.z - WINDS.z1) * 1.5 * DT
  if (k) { const turn = ((k.left ? 1 : 0) - (k.right ? 1 : 0)) * .6 * DT; if (turn) { const c = Math.cos(turn), s = Math.sin(turn), x = v.x; v.x = x * c + v.z * s; v.z = v.z * c - x * s }
    if (k.fwd) v.y -= 1.6 * DT; if (k.back && Math.hypot(v.x, v.z) > 2) { v.y += 1.8 * DT; v.x -= v.x * .12 * DT; v.z -= v.z * .12 * DT }
    if (k.dive) { v.y -= 11 * DT; if (Math.hypot(v.x, v.z) < 17) { v.x += v.x * .28 * DT; v.z += v.z * .28 * DT } } }
  p.x += v.x * DT; p.y += v.y * DT; p.z += v.z * DT
}

export function player(sim, { seed = sim?.seed ?? 1 } = {}) {
  const me = { p: { x: BEGIN.x, y: height(BEGIN.x, BEGIN.z), z: BEGIN.z }, v: { x: 0, y: 0, z: 0 }, yaw: BEGIN.yaw, pitch: -.08, mode: 'walk', sling: null, pull: 0, want: 0, slings: [], events: [], others: [],
    eye: { x: 0, y: 0, z: 0 }, roll: 0, lift: 0, launched: false, soften: null,
    gait: { phase: 0, swing: 0, k: 0, side: 0, body: 0, yaw: BEGIN.yaw, on: false, feet: [0, 1].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, fx: 0, fy: 0, fz: 0, fa: 0, up: 0 })) }, tip: 0, bank: 0, heading: BEGIN.yaw, speed: 0, diving: false, weightless: false, grounded: true, phase: 0, ride: null, run: false, soft: false }
  const p = me.p, v = me.v
  { const R7 = rng((Math.abs(seed | 0) * 7919 + 13) % 2147483646 + 1); R7(); R7(); const l = SPOTS.map((s, i) => ({ ...s, id: i, called: false })).filter(s => !NOWAY.includes(s.id)); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R7() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] } me.slings = l.slice(0, 6) }
  let called = 0, acc = 0, t = 0, age = 0, modeT = 0, jumpWas = false, peak = p.y, stuck = 0, still = 0, pv = 0, rideT = 0, rideS = 0, hopT = 1, hopFrom = null, nearSet = new Set(), pts = [], pool = []
  const ev = (type, o) => { if (me.events.length > 200) me.events.splice(0, 100); me.events.push({ type, ...o }) }
  const F = { x: 0, z: 0 }, c = { x: 0, y: 0, z: 0 }, at = {}, ap = { x: 0, y: 0, z: 0 }, av = { x: 0, y: 0, z: 0 }, hit = { kind: null, ride: -1, s: 0 }
  const go = m => { if (me.mode === m) return; if (m !== 'air') me.launched = false; me.mode = m; modeT = 0; still = 0; if (m !== 'slide' && m !== 'flume') { me.ride = null; me.bank = 0 } if (m === 'air' || m === 'walk') me.soft = false }
  const depth = (x, z) => SEA - height(x, z)
  const splash = sp => ev('splash', { speed: sp })

  // ---------------- the sling
  const elev = () => cl(me.pitch + .32, -.15, me.sling?.big ? 1.05 : 1.25)      // (steeper, the big one would throw you against its own post)
  const pouch = (s, pull, o) => { const e = elev(), ce = Math.cos(e), k = seat(s), b = k.back * pull; fw(me.yaw, F); o.x = s.x - F.x * ce * b; o.z = s.z - F.z * ce * b; o.y = Math.max(s.y + k.low, s.y + k.up - Math.sin(e) * b); return o }
  const shot = (s, o) => { const e = elev(), sp = speedOf(me.pull) * (seat(s).more || 1); fw(me.yaw, F); o.x = F.x * Math.cos(e) * sp; o.y = Math.sin(e) * sp; o.z = F.z * Math.cos(e) * sp; return o }
  me.big = { x: BIG.x, z: BIG.z, y: height(BIG.x, BIG.z), a: BIG.a, id: 'big', big: true, base: 0 }
  me.hop = s => { if (me.mode === 'sling') { me.leave(); return true } if (me.mode !== 'walk' || !s || s !== me.big && !me.slings.includes(s) || Math.hypot(p.x - s.x, p.z - s.z) > (s.big ? 2 : 1.4) || Math.abs(p.y - s.y) > .8) return false
    me.sling = s; me.pull = 0; me.want = 0; pv = 0; hopT = 0; hopFrom = { x: p.x, y: p.y, z: p.z }; v.x = v.y = v.z = 0; go('sling'); return true }
  me.leave = () => { if (me.mode !== 'sling') return; const s = me.sling; fw(me.yaw, F)
    if (s.big) { me.pull = 0; pouch(s, 0, p); v.x = F.x * 2.4; v.y = .4; v.z = F.z * 2.4; me.sling = null; me.want = 0; hopT = 1; age = 0; peak = p.y; nearSet.clear(); go('air'); return }   // a little jump down
    p.x = s.x + F.x * .5; p.z = s.z + F.z * .5; push(p, R, s.y); p.y = floor(p.x, p.z, s.y); me.sling = null; me.pull = me.want = 0; go('walk') }
  // the path the bird would take: the same steps as the flight, up to the first thing it meets
  me.aim = () => { pts.length = 0; const s = me.sling; if (me.mode !== 'sling' || !s) return pts
    pouch(s, me.pull, ap); shot(s, av); const put = () => { const q = pool[pts.length] ??= { x: 0, y: 0, z: 0 }; q.x = ap.x; q.y = ap.y; q.z = ap.z; pts.push(q) }; put()
    for (let i = 1, a = 0; i < 1500; i++) { const y = ap.y; fly(ap, av, null, GF); a += DT; const h = meet(ap, av, a, y) || (a > .12 && sim && (c.x = ap.x, c.y = ap.y + MID, c.z = ap.z, sim.touch(c, BODY))); if (h) { put(); break } if (i % 3 === 0) put() }
    return pts }
  me.loose = () => { if (me.mode !== 'sling' || me.pull < .12) return false; const s = me.sling; pouch(s, me.pull, p); shot(s, v); const sp = Math.hypot(v.x, v.y, v.z); me.sling = null; me.want = 0; hopT = 1; age = 0; peak = p.y; nearSet.clear(); go('air'); me.launched = true; ev('launch', { speed: sp, pull: me.pull, big: !!s.big }); me.pull = 0; return true }
  // a sling is dropped just in front of you, where the ground is level enough
  me.call = () => { if (me.mode !== 'walk' || !me.grounded) return null
    // first right in front of you on level ground, then wider and wider round you, and at last on any ground a sling can stand on
    const free = (x, z, y, steep, room) => Math.abs(y - p.y) < .6 && y > SEA + .06 && ![[0, 0], [.2, 0], [-.2, 0], [0, .2], [0, -.2]].some(([i, k]) => slope(x + i, z + k) > steep) && pushOut({ x, z }, room, y) < .001 && !me.slings.some(s => !(s.called && me.slings.filter(o => o.called).length >= 3) && Math.hypot(s.x - x, s.z - z) < .7)
    for (const [ds, as, steep, room] of [[[1, 1.2, .8], [0, .4, -.4, .8, -.8], .4, .4], [[.8, 1, 1.25, 1.5, 1.8], [0, .5, -.5, 1, -1, 1.6, -1.6, 2.3, -2.3, PI], .6, .3], [[.6, .8, 1.1, 1.5, 2, 2.6, 3.2], [0, .4, -.4, .8, -.8, 1.2, -1.2, 1.6, -1.6, 2, -2, 2.5, -2.5, PI], .9, .22]]) for (const d of ds) for (const a of as) { fw(me.yaw + a, F); const x = p.x + F.x * d, z = p.z + F.z * d, y = height(x, z)
      if (!free(x, z, y, steep, room)) continue
      if (me.slings.filter(s => s.called).length >= 3) me.slings.splice(me.slings.findIndex(s => s.called), 1)
      const s = { x, z, y, a: me.yaw + a + PI, id: 100 + called++, called: true }; me.slings.push(s); ev('call', { sling: s }); return s }
    return null }

  // ---------------- what a flying body runs into (changes nothing)
  function meet(q, w, a, yWas) {
    if (Math.abs(q.x) > 46 || q.z < -92 || q.z > 32) return hit.kind = 'bound'
    if (q.y < SEA - .12 && height(q.x, q.z) < q.y) return hit.kind = 'sea'
    if (a < .12) return null
    if (w.y < 0) for (let i = 0; i < RIDES.length; i++) { const L = RIDES[i].pts, wide = RIDES[i].kind === 'chute' ? .48 : .5; if (i < CHUTES.length && Math.hypot(q.x - CHUTES[i].x, q.z - CHUTES[i].z) > 2.2) continue
      for (let k = 1; k < L.length - (i < CHUTES.length ? 3 : 14); k++) { const A = L[k - 1], B = L[k], dx = B[0] - A[0], dz = B[2] - A[2], u = cl(((q.x - A[0]) * dx + (q.z - A[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = q.x - A[0] - dx * u, ez = q.z - A[2] - dz * u; if (ex * ex + ez * ez > wide * wide) continue; const y = A[1] + (B[1] - A[1]) * u; if (q.y < y + .12 && yWas > y - .2) { hit.ride = i; hit.s = A[3] + (B[3] - A[3]) * u; return hit.kind = 'ride' } } }
    for (const s of PIKE) { if (q.y > s.y1 - .04 || q.y + .4 < s.y0 || yWas >= s.y1 - .08 && s.r >= .1) continue; const dx = q.x - s.x, dz = q.z - s.z; if (dx * dx + dz * dz < (s.r + .12) ** 2 && q.y + .4 > height(s.x, s.z)) { hit.s = s; return hit.kind = 'solid' } }
    if (q.y <= floor(q.x, q.z, yWas)) return hit.kind = 'ground'
    return null }
  const startRide = (i, s) => { const r = RIDES[i]; me.ride = r.kind; rideS = s; rideT = 0; me.rideIndex = i; go(r.kind === 'chute' ? 'slide' : 'flume'); me.ride = r.kind; ev(r.kind === 'chute' ? 'slide' : 'flume', { index: i }) }
  const tumble = soft => { go('tumble'); me.soft = soft }
  const ground = (yWas) => {
    const h = floor(p.x, p.z, yWas), e = .1, gx = h > height(p.x, p.z) + .001 ? 0 : (height(p.x + e, p.z) - height(p.x - e, p.z)) / (2 * e), gz = gx === 0 && h > height(p.x, p.z) + .001 ? 0 : (height(p.x, p.z + e) - height(p.x, p.z - e)) / (2 * e)
    const l = Math.hypot(gx, 1, gz), nx = -gx / l, ny = 1 / l, nz = -gz / l, vn = -(v.x * nx + v.y * ny + v.z * nz), sp = Math.hypot(v.x, v.y, v.z)
    if (ny < .68) {      // the face of a step or a rock: you cannot stand here, off you bounce and down
      p.y = Math.max(p.y, Math.min(h, p.y + .03)); const out = Math.hypot(nx, nz) || 1; for (let k = 0; k < 40 && height(p.x, p.z) > p.y; k++) { p.x += nx / out * .03; p.z += nz / out * .03 }
      if (vn > 0) { v.x += nx * vn * 1.25; v.y += ny * vn * 1.25; v.z += nz * vn * 1.25 } if (vn > 2) { v.x *= .6; v.y *= .6; v.z *= .6 } if (vn > 4) { ev('hit', { what: 'rock', speed: sp }); if (me.mode === 'air') tumble(false) } return }
    p.y = h
    if (me.mode === 'tumble') { if (vn > 3.5) { v.y = vn * .22; v.x *= .65; v.z *= .65; p.y += .005 } else { v.y = 0; me.grounded = true } return }
    ev('land', { speed: sp }); const flat = Math.hypot(v.x, v.z)
    if (vn > 8.5) { v.y = vn * .2; v.x *= .5; v.z *= .5; p.y += .01; tumble(false) }
    else if (flat > 3.2) { v.y = 0; const k = Math.min(1, 7.5 / flat) * .85; v.x *= k; v.z *= k; go('slide'); me.ride = 'belly'; me.grounded = true; ev('slide', { belly: true }) }
    else { v.y = 0; v.x *= .35; v.z *= .35; go('walk'); me.grounded = true } }
  const intoSea = () => { const sp = Math.hypot(v.x, v.y, v.z); if (sp > 1) splash(sp); v.x *= .45; v.z *= .45; v.y = Math.max(v.y * .25, -3); go('swim') }

  // air and tumble
  const air = keys => {
    age += DT; const yWas = p.y, tum = me.mode === 'tumble'; fly(p, v, tum ? null : keys, me.launched && !tum ? GF : G); me.diving = !tum && !!keys.dive; me.weightless = !tum && Math.abs(v.y) < 1.6; peak = Math.max(peak, p.y)
    if (age > .12 && sim) { c.x = p.x; c.y = p.y + MID; c.z = p.z; const o = sim.bird(c, v, BODY); p.x = c.x; p.y = c.y - MID; p.z = c.z; if (o && !tum && o.speed > 9) { tumble(false) } }
    const h = meet(p, v, age, yWas)
    if (h === 'sea') { intoSea(); return }
    if (h === 'ride') { if (!tum || modeT > .3) { startRide(hit.ride, hit.s); return } }
    if (h === 'bound') { if (Math.abs(p.x) > 46) { p.x = Math.sign(p.x) * 46; v.x *= -.3 } if (p.z < -92) { p.z = -92; v.z *= -.3 } if (p.z > 32) { p.z = 32; v.z *= -.3 } }
    if (h === 'solid') { const s = hit.s, dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz) || 1, nx = dx / d, nz = dz / d, k = v.x * nx + v.z * nz; p.x = s.x + nx * (s.r + .125); p.z = s.z + nz * (s.r + .125); if (k < 0) { v.x -= nx * k * 1.35; v.z -= nz * k * 1.35; if (k < -4) { ev('hit', { what: 'rock', speed: -k }); v.x *= .6; v.z *= .6; if (!tum && k < -7) tumble(false) } } }
    if (h === 'ground' || p.y <= floor(p.x, p.z, yWas)) ground(yWas)
    if (me.mode !== 'air' && me.mode !== 'tumble') return
    // things passed closely, and birds in the way
    const sp = Math.hypot(v.x, v.y, v.z)
    if (sp > 6) { for (let i = 0; i < HOMES.length; i++) { const o = HOMES[i]; if (nearSet.has(i) || Math.abs(p.x - o.x) > 2.4 || Math.abs(p.z - o.z) > 2.4) continue; const d = Math.hypot(p.x - o.x, p.z - o.z) - o.r; if (d < .8 && d > .2 && p.y < o.y + o.top + .7 && p.y > o.y - .3) { nearSet.add(i); ev('near', { bird: null, home: i }) } } }
    for (const b of me.others) { if (!b?.p || nearSet.has(b)) continue; const d = Math.hypot(b.p.x - p.x, b.p.y - p.y - .05, b.p.z - p.z); if (d < .38) { nearSet.add(b); ev('hit', { what: 'bird', bird: b, speed: sp }); v.x *= .8; v.z *= .8; v.y += 1 } else if (d < 1.1 && sp > 5) { nearSet.add(b); ev('near', { bird: b }) } }
    if (me.mode === 'tumble') { p.y = Math.max(p.y, floor(p.x, p.z, p.y + .1)); const on = p.y - floor(p.x, p.z, p.y) < .03
      if (on) { const f = Math.exp(-(me.soft ? 1.5 : 2.5) * DT); v.x *= f; v.z *= f; push(p, R, p.y) }
      if ((modeT > (me.soft ? .35 : .7) && on && slope(p.x, p.z) < 1) || modeT > 1.4) { if (on) { go('walk'); me.grounded = true; v.y = 0 } else go('air') } }
    if (p.y < height(p.x, p.z) && height(p.x, p.z) > SEA - .1) p.y = height(p.x, p.z)
    // wedged somewhere: hop free
    still = sp < .7 ? still + DT : 0; if (still > .6 || (modeT > 14 && me.mode === 'air')) { push(p, R + .02, p.y); p.y = floor(p.x, p.z, p.y); v.x = v.y = v.z = 0; go('walk'); me.grounded = true } }

  // belly slide after a fast landing
  const belly = keys => {
    const e = .08, gx = (height(p.x + e, p.z) - height(p.x - e, p.z)) / (2 * e), gz = (height(p.x, p.z + e) - height(p.x, p.z - e)) / (2 * e), k = 1 / (1 + gx * gx + gz * gz)
    v.x -= G * gx * k * DT; v.z -= G * gz * k * DT; let s = Math.hypot(v.x, v.z); const ns = Math.max(0, s - (3.2 + (keys.back ? 4 : 0)) * DT), turn = ((keys.left ? 1 : 0) - (keys.right ? 1 : 0)) * 1.4 * DT, co = Math.cos(turn), si = Math.sin(turn)
    if (s > 0) { const x = v.x * ns / s, z = v.z * ns / s; v.x = x * co + z * si; v.z = z * co - x * si; s = ns }
    const x = p.x, z = p.z; p.x += v.x * DT; p.z += v.z * DT; const moved = push(p, R, p.y) + (sim ? sim.block(p, R) : 0); if (moved > .002) { if (s > 4) ev('hit', { what: 'rock', speed: s }); v.x *= .9; v.z *= .9 }
    const h = floor(p.x, p.z, p.y)
    if (h > p.y + s * DT * 1.2 + .006) { p.x = x; p.z = z; v.x *= -.25; v.z *= -.25 }
    else if (h < p.y - Math.max(.035, s * DT * 1.6)) { v.y = 0; if (p.y - height(p.x + v.x * .15, p.z + v.z * .15) > .6) tumble(true); else go('air'); age = 1; return }
    else p.y = h
    if (depth(p.x, p.z) > .25 && p.y < SEA - .1) { intoSea(); return }
    if ((s < .7 && Math.hypot(gx, gz) < .6) || modeT > 3.5 || (keys.jump && modeT > .25)) { v.x *= .5; v.z *= .5; go('walk'); me.grounded = true } }

  const riding = () => {
    const r = RIDES[me.rideIndex], L = r.pts, len = L[L.length - 1][3], chute = r.kind === 'chute'; rideT += DT
    const vmax = 2 + (RIDES[CHUTES.length].pts.at(-1)[3] - 16) / 6.5, sp = chute ? 1 + 1.6 * rideT : 2 + (vmax - 2) * Math.min(1, rideT / 3); rideS += sp * DT
    along(L, rideS, at); p.x = at.x; p.y = at.y; p.z = at.z; v.x = at.dx * sp; v.y = at.dy * sp; v.z = at.dz * sp; me.heading = Math.atan2(-at.dx, -at.dz)
    if (!chute) { along(L, Math.min(len, rideS + 1), at); let d = Math.atan2(-at.dx, -at.dz) - me.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); me.bank += (cl(Math.atan(sp * d / G), -.6, .6) - me.bank) * ease(5) }
    if (rideS < len) return
    if (chute) { const k = 3.6 / (Math.hypot(v.x, v.z) || 1); v.x *= k; v.z *= k; v.y = 0; p.y = Math.max(p.y, floor(p.x, p.z, p.y)); if (p.y - floor(p.x, p.z, p.y) > .3) { go('air'); age = 1 } else { go('slide'); me.ride = 'belly' } }
    else { const k = 3.2 / (Math.hypot(v.x, v.z) || 1); v.x *= k; v.z *= k; v.y = 2; go('air'); age = 0; peak = p.y } }

  const swim = keys => {
    const f = (keys.fwd ? 1 : 0) - (keys.back ? .6 : 0), side = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), n = Math.hypot(f, side) || 1, sp = keys.run ? 5.4 : 3.6; fw(me.yaw, F); const q = ease(3.2)
    v.x += ((F.x * f - F.z * side) / n * sp - v.x) * q; v.z += ((F.z * f + F.x * side) / n * sp - v.z) * q
    me.diving = !!keys.dive; const bed = height(p.x, p.z), want = me.diving ? Math.max(bed + .02, SEA - 1.3) : SEA - .25; v.y += ((want - p.y) * 14 - v.y * 6) * DT
    const x = p.x, z = p.z; p.x += v.x * DT; p.y += v.y * DT; p.z += v.z * DT; push(p, R, p.y)
    if (Math.abs(p.x) > 30) v.x -= Math.sign(p.x) * Math.min(6, Math.abs(p.x) - 30) * 2 * DT; if (p.z < -52) v.z += Math.min(6, -52 - p.z) * 2 * DT          // a current brings him home
    const h = height(p.x, p.z); if (h > p.y + .3 && h > SEA - .1) { p.x = x; p.z = z; v.x *= -.2; v.z *= -.2 } else if (p.y < h) { p.y = h; v.y = Math.max(0, v.y) }
    me.heading = Math.hypot(v.x, v.z) > .3 ? Math.atan2(-v.x, -v.z) : me.yaw
    if (keys.jump && !jumpWas && !me.diving && p.y > SEA - .4) { v.y = 3.2; v.x *= 1.1; v.z *= 1.1; age = 1; peak = p.y; p.y = SEA - .1; go('air'); splash(2); return }
    if (depth(p.x, p.z) < .22) { p.y = height(p.x, p.z); v.y = 0; go('walk'); me.grounded = true } }

  const walk = keys => {
    const f = (keys.fwd ? 1 : 0) - (keys.back ? 1 : 0), side = (keys.right ? 1 : 0) - (keys.left ? 1 : 0), n = Math.hypot(f, side) || 1; me.run = !!keys.run
    fw(me.yaw, F); const q = ease(me.grounded ? 10 : 2)
    // loose sand drags at his feet, and uphill is work
    const h0 = height(p.x, p.z), vh = Math.hypot(v.x, v.z), up = vh > .1 ? cl((height(p.x + v.x / vh * .12, p.z + v.z / vh * .12) - h0) / .12, 0, .8) : 0
    const sp = (keys.run ? 2 : .85) * (f < 0 ? .7 : 1) * (depth(p.x, p.z) > .08 ? .6 : 1) * (me.soften?.(p.x, p.z) ?? (h0 < .95 && trod(p.x, p.z) < .5 ? .9 : 1)) * (1 - up * .4)
    if (me.grounded || f || side) { v.x += ((F.x * f - F.z * side) / n * sp - v.x) * q; v.z += ((F.z * f + F.x * side) / n * sp - v.z) * q }
    const x = p.x, z = p.z; p.x += v.x * DT; p.z += v.z * DT; push(p, R, p.y); if (sim) sim.block(p, R)
    let h = floor(p.x, p.z, p.y), d = Math.hypot(p.x - x, p.z - z)
    if (h > p.y + d * 1.0 + .003 && h > p.y + (me.grounded ? .003 : .02)) {          // too steep to climb: slide along its foot
      const e = .06, gx = height(p.x + e, p.z) - height(p.x - e, p.z), gz = height(p.x, p.z + e) - height(p.x, p.z - e), g = Math.hypot(gx, gz) || 1, dx = p.x - x, dz = p.z - z, up = Math.max(0, (dx * gx + dz * gz) / g)
      p.x = x + dx - gx / g * up; p.z = z + dz - gz / g * up; h = floor(p.x, p.z, p.y); d = Math.hypot(p.x - x, p.z - z)
      if (h > p.y + d * 1.0 + .003) { p.x = x; p.z = z; h = floor(x, z, p.y); d = 0 } }
    const steep = slope(p.x, p.z) > 1.05 && h === height(p.x, p.z)
    if (me.grounded) {
      if (h < p.y - Math.max(.03, d * 1.3)) { me.grounded = false; peak = p.y; v.y = 0; if (p.y - Math.min(height(p.x + v.x * .25, p.z + v.z * .25), h) > .6) { tumble(true); age = 1; v.x *= .8; v.z *= .8; return } }
      else p.y = h
      if (me.grounded && steep) { me.grounded = false; peak = p.y; v.y = 0 } }
    if (me.grounded && keys.jump && !jumpWas) { v.y = 2.28; me.grounded = false; peak = p.y }
    if (!me.grounded) { v.y -= G * DT; p.y += v.y * DT; h = floor(p.x, p.z, p.y + .05)
      if (p.y <= h) { p.y = h
        if (slope(p.x, p.z) > 1.05 && h === height(p.x, p.z)) { const e = .08, gx = (height(p.x + e, p.z) - height(p.x - e, p.z)) / (2 * e), gz = (height(p.x, p.z + e) - height(p.x, p.z - e)) / (2 * e), k = G / (1 + gx * gx + gz * gz); v.x -= gx * k * DT; v.z -= gz * k * DT; v.y = Math.max(v.y, -3); still += DT; if (still > 1.2) { const g = Math.hypot(gx, gz) || 1; p.x -= gx / g * .12; p.z -= gz / g * .12; p.y = Math.max(p.y, height(p.x, p.z)); still = 0; peak = p.y; v.x = -gx / g * .9; v.z = -gz / g * .9; v.y = .4; if (p.y - height(p.x, p.z) > .5) { tumble(true); age = 1; return } } }
        else { if (v.y < -1.6) ev('land', { speed: -v.y }); if (peak - p.y > .9) { v.y = 0; tumble(true); age = 1; return } v.y = 0; me.grounded = true; still = 0 } } }
    if (depth(p.x, p.z) > .25 && p.y < SEA - .1) { if (v.y < -1) splash(-v.y); go('swim'); me.grounded = true; return }
    me.heading = me.yaw
    // walking into the top of a slide
    if (d > 0 && modeT > .5) for (let i = 0; i < RIDES.length; i++) { const L = RIDES[i].pts, a = L[0], chute = i < CHUTES.length; if (Math.hypot(p.x - a[0], p.z - a[2]) > (chute ? .5 : .45) || Math.abs(p.y - a[1]) > (chute ? .5 : 1.6)) continue
      const dx = L[1][0] - a[0], dz = L[1][2] - a[2]          // only when you head straight down it, not when you pass by
      if (v.x * dx + v.z * dz > .75 * Math.hypot(v.x, v.z) * Math.hypot(dx, dz)) { startRide(i, 0); return } } }

  // closed in on every side (a crack between rocks): after a second of trying he wriggles out to the nearest open place
  const last = { x: 1e9, z: 0 }, q = { x: 0, z: 0 }
  const open = (x, z, y) => { q.x = x; q.z = z; const h = height(x, z); return pushOut(q, R, Math.max(y, h)) < .001 && (h < SEA - .3 || h < y + .2) }
  // in how many of eight directions can he get a third of a metre away, sliding along whatever is there?
  const ways = (x, z, y) => { let n = 0; for (let a = 0; a < 8; a++) { const c = Math.cos(a * PI / 4) * .04, e = Math.sin(a * PI / 4) * .04; let X = x, Z = z, Y = y; for (let i = 0; i < 16; i++) { q.x = X + c; q.z = Z + e; pushOut(q, R, Y); const h = height(q.x, q.z); if (h > SEA - .3 && h > Y + .06) break; X = q.x; Z = q.z; Y = h < SEA - .3 ? SEA - .25 : h } if (Math.hypot(X - x, Z - z) > .3) n++ } return n }
  const wriggle = keys => { if (!(keys.fwd || keys.back || keys.left || keys.right) || Math.hypot(p.x - last.x, p.z - last.z) > .15) { last.x = p.x; last.z = p.z; stuck = 0; return }
    if ((stuck += DT) < 1) return; stuck = 0; if (ways(p.x, p.z, p.y)) return
    for (let d = .3; d < 3.5; d += .15) for (let a = 0; a < 16; a++) { const x = p.x + Math.cos(a * PI / 8) * d, z = p.z + Math.sin(a * PI / 8) * d, h = height(x, z), y = h < SEA - .3 ? SEA - .25 : h; if (!open(x, z, y) || (y === h && slope(x, z) > .7) || ways(x, z, y) < 3) continue
      p.x = x; p.z = z; p.y = y; v.x = v.y = v.z = 0; last.x = x; last.z = z; go(y === h ? 'walk' : 'swim'); me.grounded = y === h; return } }
  // ---------------- one rhythm for feet, body and eye. A foot that stands stays where it was put; the other swings past it.
  // gait.phase counts footfalls; feet[0] is the left one
  const G8 = me.gait, neutral = (i, o) => { const a = G8.yaw, s = i ? 1 : -1; o.x = p.x - Math.sin(a) * .062 + Math.cos(a) * s * .064; o.z = p.z - Math.cos(a) * .062 - Math.sin(a) * s * .062; return o }, N8 = { x: 0, z: 0 }
  const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
  const plant = () => { G8.yaw = me.yaw; G8.phase = Math.ceil(G8.phase); G8.feet.forEach((f, i) => { neutral(i, f); f.y = floor(f.x, f.z, p.y + .05); f.yaw = G8.yaw; f.up = 0; f.fx = f.x; f.fy = f.y; f.fz = f.z; f.fa = f.yaw }); G8.on = true }
  const gait = () => {
    if (me.mode !== 'walk' || !me.grounded) { G8.on = false; G8.k *= 1 - ease(8); G8.yaw = me.yaw; return }
    if (!G8.on || G8.feet.some(f => Math.hypot(f.x - p.x, f.z - p.z) > .6 || Math.abs(f.y - p.y) > .5)) plant()
    const sp = Math.hypot(v.x, v.z), go1 = sp > .06, L = me.run && sp > 1.2 ? .30 : .17
    // standing, the body only follows the head when it has turned well away
    const d = turnTo(G8.yaw, me.yaw); if (go1) G8.yaw += d * ease(9); else if (Math.abs(d) > .7) G8.yaw += d - Math.sign(d) * .7
    G8.k += ((go1 ? Math.min(1, sp / .6) : 0) - G8.k) * ease(9)
    let u = G8.phase - Math.floor(G8.phase)
    const off = G8.feet.some((f, i) => { neutral(i, N8); return Math.hypot(f.x - N8.x, f.z - N8.z) > .045 || Math.abs(turnTo(f.yaw, G8.yaw)) > .35 })
    if (!go1 && !off && u < 1e-6) return
    let adv = go1 ? Math.max(sp * DT / L, DT * 2.5) : DT * 4.5; if (!go1 && !off) adv = Math.min(adv, 1 - u)
    const n = Math.floor(G8.phase), w = G8.feet[n & 1], nu = Math.min(1, u + adv), k = nu * nu * (3 - 2 * nu), lead = go1 ? L * (1 - nu + .5) / sp : 0
    neutral(n & 1, N8); const tx = N8.x + v.x * lead, tz = N8.z + v.z * lead, ty = floor(tx, tz, p.y + .12)
    w.x = w.fx + (tx - w.fx) * k; w.z = w.fz + (tz - w.fz) * k; w.up = Math.sin(PI * nu); w.y = Math.max(floor(w.x, w.z, p.y + .12), w.fy + (ty - w.fy) * k) + w.up * (L > .2 ? .065 : .045); w.yaw = w.fa + turnTo(w.fa, G8.yaw) * k
    G8.phase = n + nu
    if (nu >= 1) { w.y = ty; w.up = 0; ev('step', { x: w.x, y: w.y, z: w.z, yaw: w.yaw, side: n & 1 ? 1 : -1, power: go1 ? cl(sp / 2, .35, 1) : .2 }); const o = G8.feet[1 - (n & 1)]; o.fx = o.x; o.fy = o.y; o.fz = o.z; o.fa = o.yaw } }

  const tick = keys => {
    t += DT; modeT += DT; const m = me.mode
    if (m === 'walk') walk(keys)
    else if (m === 'swim') swim(keys)
    else if (m === 'air' || m === 'tumble') air(keys)
    else if (m === 'slide') { if (me.ride === 'chute') riding(); else belly(keys) }
    else if (m === 'flume') riding()
    else if (m === 'sling') { const s = me.sling; if (keys.pull || keys.back) me.want = Math.min(1, me.want + DT / .9); if (keys.fwd) me.want = Math.max(0, me.want - DT / .5)
      pv += ((me.want - me.pull) * 110 - pv * 13) * DT; me.pull = cl(me.pull + pv * DT, 0, 1); pouch(s, me.pull, p)
      if (hopT < 1) { hopT = Math.min(1, hopT + DT / (s.big ? .7 : .35)); const k = hopT * hopT * (3 - 2 * hopT); p.x = hopFrom.x + (p.x - hopFrom.x) * k; p.z = hopFrom.z + (p.z - hopFrom.z) * k; p.y = hopFrom.y + (p.y - hopFrom.y) * k + Math.sin(PI * hopT) * .25 }
      me.heading = me.yaw; if (keys.jump && !jumpWas && me.pull < .05 && hopT === 1) me.leave() }
    gait()
    if (m === 'walk' || m === 'swim') wriggle(keys); else { stuck = 0; last.x = 1e9 }
    jumpWas = !!keys.jump
    if (me.mode !== 'walk' && me.mode !== 'sling') me.grounded = me.mode === 'slide' }

  // where the eye is and how the head moves
  const head = () => {
    const m = me.mode, sp = Math.hypot(v.x, v.y, v.z); me.speed = m === 'sling' ? 0 : sp
    let y = EYE, roll = 0, side = 0, tip = 0, lift = 0; G8.side = G8.body = 0; me.phase = G8.phase * PI
    // the weight goes over the standing foot; it comes down as the other lands. The horizon tips 1.3 degrees, never more than 2
    if (m === 'walk' && me.grounded) { const u = G8.phase - Math.floor(G8.phase), s = Math.sin(PI * u), on = Math.floor(G8.phase) & 1 ? -1 : 1, k = G8.k; G8.side = side = on * s * .015 * k; G8.body = -on * s * .052 * k; roll = -on * s * .022 * k
      lift = (me.run && sp > 1.2 ? .034 * s - .02 : .013 * s - .008 - .004 * Math.exp(-u * 9)) * k }
    else if (m === 'slide') { if (me.ride === 'belly') y = .2; else y = .26; roll = Math.sin(t * 9) * .012 }
    else if (m === 'flume') { y = .28; roll = me.bank }
    else if (m === 'tumble') { const k = Math.max(0, 1 - modeT / 1.4); y = .22; roll = Math.sin(modeT * 9) * (me.soft ? .25 : .55) * k; tip = -Math.sin(modeT * 7) * (me.soft ? .18 : .4) * k }
    else if (m === 'swim') roll = Math.sin(t * 2.4) * .02
    else if (m === 'air') roll = cl((v.x * Math.cos(me.yaw) - v.z * Math.sin(me.yaw)) * -.012, -.12, .12)
    me.roll = roll; me.tip = tip; me.lift = lift; me.eye.x = p.x + Math.cos(me.yaw) * side; me.eye.y = p.y + y + lift; me.eye.z = p.z - Math.sin(me.yaw) * side }

  me.step = (dt, keys = {}, look) => { if (look) { me.yaw = look.yaw ?? me.yaw; me.pitch = look.pitch ?? me.pitch } acc += Math.min(Math.max(dt, 0), .1); let n = 0; while (acc >= DT - 1e-9) { acc -= DT; tick(keys); n++ } if (n) head() }
  head()
  return me
}
