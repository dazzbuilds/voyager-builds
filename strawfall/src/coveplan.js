// The plan of the cove: plain numbers only, no pictures, so tests can walk and fly through it without a browser.
// Metres. The sea and the mountains lie towards -z. Terraces run round the beach like a horseshoe, open to the sea.
export const PI = Math.PI, cl = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647
export const SEA = 0, Z0 = -1.5, ARM = 11
// along the horseshoe: t 0..1 west arm (from the sea inland), 1..2 the bend, 2..3 east arm (back to the sea). d = how far out from the middle line
const plain = (t, d) => t < 1 ? [-d, Z0 - ARM + ARM * t] : t < 2 ? [-d * Math.cos((t - 1) * PI), Z0 + d * Math.sin((t - 1) * PI)] : [d, Z0 - ARM * (t - 2)]
export const inward = t => t < 1 ? PI / 2 : t < 2 ? PI / 2 + (t - 1) * PI : -PI / 2        // which way a door looks to face the beach (0 = towards +z)
export const where = (x, z) => z < Z0 ? { t: x < 0 ? cl((z - Z0 + ARM) / ARM, -1, 1) : 2 + (Z0 - z) / ARM, d: Math.abs(x) } : { t: 1 + Math.atan2(z - Z0, -x) / PI, d: Math.hypot(x, z - Z0) }
const wob = (x, z) => .55 * Math.sin(x * .37 + 1.1 + Math.sin(z * .29)) + .35 * Math.sin(z * .53 + x * .21 + 2.2) + .16 * Math.sin(x * 1.13 - z * .87)
// a place on the horseshoe, counted from the edges as they really wander
export const at = (t, d) => { let p = plain(t, d); for (let i = 0; i < 8; i++) p = plain(t, d - wob(...p) * 1.15); return p }
// the steps: where each begins and how high it lies
export const STEP = [{ d: 7.3, h: 1.6 }, { d: 10.9, h: 3.5 }, { d: 14.5, h: 5.6 }, { d: 18.7, h: 10.5 }]
const lift = (x, z) => 1 + .17 * Math.sin(x * .19 + .6) + .08 * Math.sin(z * .27 + 1)            // terraces rise and fall a little along their way
// ways up, cut into the steps: t along the horseshoe, which step, half width
export const RAMPS = [{ t: .58, n: 0, w: .62 }, { t: 1.36, n: 0, w: .7 }, { t: 2.27, n: 0, w: .62 }, { t: .885, n: 1, w: .6 }, { t: 1.62, n: 1, w: .62 }, { t: 2.53, n: 1, w: .6 }, { t: 1.12, n: 2, w: .6 }, { t: 1.88, n: 2, w: .6 }]
for (const r of RAMPS) { const s = STEP[r.n], [x, z] = at(r.t, s.d); r.len = 2.4; r.x = x; r.z = z; r.a = inward(r.t); r.c = Math.cos(r.a); r.q = Math.sin(r.a) }
const UPS = STEP.map((s, n) => RAMPS.filter(r => r.n === n)), far = (x, z) => Math.sqrt(x * x + z * z)
export const STACKS = [{ x: -3.9, z: -7.6, r: 1.45, top: 2.5 }, { x: 5.0, z: -9.4, r: 1.3, top: 1.7 }, { x: 1.4, z: -15.4, r: 1.35, top: .8 }]
// two towers stand on ground that is made level for them
const PADS = [[12.5, 10.2], [16.4, -5.0]]
const SPOTTD = [[.75, 5.3], [2.81, 8.2], [1.24, 8.2], [1.28, 11.8], [1.65, 8.2], [2.17, 8.1], [2.42, 11.7], [2.60, 8.1], [.77, 11.8], [1.1, 15.4], [1.55, 15.4], [1.97, 15.4], [1.55, 5.2], [2.425, 2.90], [1.86, 11.8]], SPOTXZ = SPOTTD.map(([t, d]) => at(t, d))
// before every door the land is level, so the house can stand sunk in it and the door starts at the ground. Looked up by half metre cell: height() is called very often
const CELLS = new Map(), cell = (x, z) => (Math.floor(x * 2) + 100) * 1000 + Math.floor(z * 2) + 100
// how far (x, z) is from a house and the way out of its door (0 inside the levelled part), and from the door's middle line
const byDoor = (q, x, z) => { const dx = x - q.x, dz = z - q.z, l = dx * q.f + dz * q.g0, u = dx * q.g0 - dz * q.f - q.dx; return { l, line: Math.hypot(u, l - cl(l, q.zd, q.zd + .9)), e: Math.min(Math.hypot(dx, dz) - Math.max(q.r * .75, q.rf), Math.hypot(u, l - cl(l, q.zd * .5, q.zd + .9)) - .42) } }
const levelled = (x, z, h) => { const list = CELLS.get(cell(x, z)); if (!list) return h; let k = 0, sum = 0, w = 0; for (const q of list) { const e = byDoor(q, x, z).e; if (e >= .7) continue
    const a = sm(.7, 0, e) * sm(q.ground - .8, q.ground - .45, h) * sm(q.ground + 1, q.ground + .6, h), b = a / (1.02 - a); if (a > k) k = a; sum += q.ground * b; w += b }      // never up a cliff or down one
  if (!w) return h; for (const p of SPOTXZ) { const d = Math.hypot(x - p[0], z - p[1]); if (d < .8) k *= sm(.25, .8, d) }   // the slings keep their level ground
  return h + (sum / w - h) * k }
export function height(x, z) { let h = levelled(x, z, raw(x, z)); for (const p of PADS) { const e = far(x - p[0], z - p[1]); if (e < 1.6) h += ((p[2] ??= raw(p[0], p[1])) - h) * sm(1.6, 1.05, e) } return h }
// called millions of times while the village is built: what lies too far away to matter is left out before any sine is taken
function raw(x, z) {
  const d0 = z < Z0 ? Math.abs(x) : far(x, z - Z0), d = d0 + wob(x, z) * 1.15, k = lift(x, z)
  // the beach: nearly flat, with soft hollows, sinking into the sea
  let h = .62 + .05 * Math.sin(x * .9 + z * .4) * Math.sin(z * .7 - x * .3) + .10 * sm(3, 7, d0) - 2.6 * sm(-5, -18, z) + .06 * sm(-2, 6, z)
  const beach = h; let prev = 0
  for (let n = 0; n < STEP.length; n++) { const s = STEP[n], ups = UPS[n], top = s.h * k, wide = n === 3 ? .9 : .24; let up = sm(s.d - wide, s.d + wide, d)
    for (let i = 0; i < ups.length; i++) { const r = ups[i], dx = x - r.x, dz = z - r.z; if (dx * dx + dz * dz > 16) continue; const c = r.c, q = r.q, out = -(dx * q + dz * c), side = Math.abs(dx * c - dz * q); if (side < r.w + .5 && out > -2 && out < r.len + 1.2) up = up + (sm(-.5, r.len, out) * .35 + .65 * cl((out + .5) / (r.len + .5), 0, 1) - up) * sm(r.w + .22, r.w, side) }
    h += (top - prev) * up; prev = top }
  // the arms end as rocks in the sea
  const end = sm(-12.2, -16, z); h = h * (1 - end) + end * Math.min(h, -1.4 + (h > 2 ? .9 * (h - 2) * sm(15, 19, d) : 0))
  // stacks: pillars of rock standing on the beach and in the surf, flat on top
  for (const q of STACKS) { const near = far(x - q.x, z - q.z); if (near > q.r + .8) continue; const e = near + .16 * Math.sin(Math.atan2(x - q.x, z - q.z) * 3 + q.x) + .07 * Math.sin(Math.atan2(x - q.x, z - q.z) * 7); if (e < q.r + .5) h = Math.max(h, h + (q.top - h) * sm(q.r + .22, q.r - .16, e)) }
  // the far rim leans back into the hills
  return d > 17.5 ? h + 5 * sm(20, 32, d) + .25 * wob(x * 1.7, z * 1.7) * sm(17.5, 21, d) : h
}
export const slope = (x, z) => { const e = .12; return Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e) }

// ---- homes. kind = model in public/m; doors look towards +z of the model. r: how wide, top: height at size 1; hue: how the paint of the door is turned (0 = as painted)
export const HOME = { nest_big: { r: .62, top: 1.36, door: .5 }, nest_ball: { r: .57, top: 1.17, door: .55 }, nest_straw: { r: .68, top: 1.66, door: .52 }, nest_tall: { r: .54, top: 2.05, door: .5 } }
// the painted door leaf of each model, measured by rays from the front (tools/roomsee.mjs): middle x, y, radius, depth of its face. Its lower edge y - r goes level with the ground
export const DOOR = { nest_big: { x: .01, y: .406, r: .265, z: .549 }, nest_ball: { x: .02, y: .5, r: .265, z: .455 }, nest_straw: { x: .02, y: .446, r: .27, z: .513 }, nest_tall: { x: .05, y: .52, r: .255, z: .288 } }
export const OPEN = { id: null }                                                                   // the one house whose door stands open: pushOut lets you in
const N = 'nest_', BIGGER = 1.42, list = [
  // on the beach itself, against the rock
  [1.27, 6.0, 'ball', .92, .14], [.30, 6.0, 'ball', .8, .55],
  // first terrace: noisy neighbours, close together
  [.10, 9.4, 'ball', 1.0, 0], [.27, 9.5, 'straw', 1.0, 0], [.44, 9.3, 'tall', 1.0, .5], [.735, 9.6, 'big', 1.02, 0], [1.0, 9.5, 'ball', .82, .33], [1.068, 9.6, 'straw', 1.0, .6], [1.18, 9.4, 'ball', 1.02, 0], [1.49, 9.6, 'tall', 1.08, 0], [1.59, 9.5, 'big', 1.0, .5], [1.70, 9.6, 'ball', 1.08, .55], [1.82, 9.5, 'straw', .95, .1], [1.95, 9.5, 'ball', 1.0, .14], [2.08, 9.6, 'big', 1.08, .35], [2.42, 9.4, 'ball', 1.0, 0], [2.69, 9.5, 'straw', 1.0, .75], [2.865, 9.3, 'tall', .92, .3],
  // second terrace
  [.13, 13.0, 'big', 1.0, .6], [.30, 13.1, 'ball', 1.0, .55], [.64, 13.0, 'straw', 1.0, .85], [1.02, 13.1, 'tall', 1.0, 0], [1.11, 13.0, 'ball', 1.0, 0], [1.22, 13.1, 'big', 1.1, 0], [1.33, 13.0, 'straw', 1.05, 0], [1.49, 13.1, 'ball', .95, .14], [1.74, 13.1, 'big', 1.05, .35], [1.93, 13.0, 'ball', 1.12, 0], [2.07, 13.1, 'tall', 1.0, .55], [2.32, 13.0, 'straw', 1.0, .12],
  // third terrace: fewer, with the best view. The first one is yours
  [.90, 16.45, 'big', 1.15, 0, 'home'], [1.25, 16.45, 'straw', 1.05, .5], [1.45, 16.5, 'ball', 1.12, .33], [1.64, 16.5, 'tall', 1.05, 0], [2.08, 16.5, 'ball', 1.0, .6]]
const R = rng(41)
export const HOMES = list.map(([t, d, k, s, hue, name], id) => { s *= BIGGER; const [x, z] = at(t, d); return { id, kind: N + k, x, z, y: height(x, z) - .03, a: inward(t) + (R() - .5) * .5, s, hue, tilt: (R() - .5) * .09, r: HOME[N + k].r * s, top: HOME[N + k].top * s, name } })
{ const q = STACKS[1]; HOMES.push({ id: HOMES.length, kind: 'nest_tall', x: q.x, z: q.z, y: height(q.x, q.z) - .03, a: -.9, s: 1.25, hue: .55, tilt: .05, r: HOME.nest_tall.r * 1.25, top: HOME.nest_tall.top * 1.25 }) }
// sink each house so that its door starts at the ground, and level the land under it and before it. ground: the floor; rd, zd, dx: the door in metres; rf, rc: the floor of the room inside (radius, how far towards the door its middle is)
{ for (const h of HOMES) { const D = DOOR[h.kind]; Object.assign(h, { f: Math.sin(h.a), g0: Math.cos(h.a), dx: D.x * h.s, rd: D.r * h.s, zd: D.z * h.s, rf: Math.max(h.r * .8, D.z * h.s * .9) }); h.rc = h.zd - h.rf
    h.ground = Math.max(.16, raw(h.x + h.f * (h.zd + .1), h.z + h.g0 * (h.zd + .1))); h.y = h.ground - (D.y - D.r) * h.s }
  for (const h of HOMES) { const R = h.zd + 1.8; for (let x = h.x - R; x < h.x + R + .5; x += .5) for (let z = h.z - R; z < h.z + R + .5; z += .5) { const k = cell(x, z); (CELLS.get(k) || CELLS.set(k, []).get(k)).push(h) } } }
export const MINE = HOMES.find(h => h.name === 'home')
const front = (h, l, side = 0) => [h.x + Math.sin(h.a) * l + Math.cos(h.a) * side, h.z + Math.cos(h.a) * l - Math.sin(h.a) * side]
{ const [x, z] = front(MINE, MINE.r + .42); MINE.out = { x, z } } export const START = { x: MINE.out.x, z: MINE.out.z, yaw: MINE.a + PI }

// ---- things with a meaning
export const SQUARE = { x: 0, z: .4, r: 3.8 }, BIG = { x: 0, z: 1.6, a: PI, s: 1 }                      // the great sling looks out over the sea to the mountains
export const EGGS = { x: STACKS[0].x, z: STACKS[0].z, y: height(STACKS[0].x, STACKS[0].z) - .02 }
export const GATE = (() => { const [x, z] = at(1.84, 18.3); return { x, z, a: inward(1.84), y: height(...at(1.84, 16.6)) } })()    // the snowy gap in the cliff: the way to the slide in the snow
// small slings: any six of these each time you come
export const SPOTS = SPOTTD.map(([t, d], i) => { const [x, z] = SPOTXZ[i]; return { x, z, y: height(x, z), a: inward(t) } })
// towers of planks, each its own; bell: which of the three hangs in it. a: which way it faces, on: rock in the sea with this top
export const TOWERS = [{ x: 4.3, z: -3.9, a: -.6, size: 3, bell: 0 }, { x: -4.4, z: -2.6, a: .7, size: 2 }, { t: 1.76, d: 16.4, size: 2, bell: 1 }, { x: 1.4, z: -15.4, a: 0, size: 2, bell: 2 }, { t: .47, d: 12.7, size: 1 }, { t: 2.32, d: 16.3, size: 1 }].map(o => { if (o.t) { [o.x, o.z] = at(o.t, o.d); o.a = inward(o.t) } o.y = o.on ?? height(o.x, o.z); return o })
// slides carved out of logs. From the top edge down; the model is 1.5 high and 2.85 long, its low end towards +z
export const CHUTES = [{ t: .18, n: 0 }, { t: 1.12, n: 0 }, { t: 1.88, n: 0 }, { t: 1.41, n: 1 }, { t: 2.54, n: 0 }].map(({ t, n }) => { const [x, z] = at(t, STEP[n].d - .55), a = inward(t); return { x, z, a, n, top: height(...at(t, STEP[n].d + .9)), low: height(...at(t, STEP[n].d - 1.9)) } })
// the long flume: from beside your home over the roofs, round the square and out into the sea. Points of its middle line, height of the channel's bottom
export const FLUME = [[-15.31, 6.6, .02], [-12.49, 5.73, 3.8], [-10.53, 4.49, 3.62], [-7.6, 3.62, 1.59], [-4.04, 3.3, 3.28], [-1.2, 3.09, 5.69], [2.77, 2.81, 5.24], [5.4, 2.03, 2.4], [6, 1.7, -1.2], [5.8, 1.3, -4.9], [2.7, .95, -7.7], [-.6, .6, -10.8]]          // half a metre clear of every house, a hand's breadth clear of the ground

// ---- what you bump into and where a bird may sit
export const SOLIDS = [], PERCHES = [], DRINKS = []
// the two arms of the great sling: in the way only up there (y0 to y1), people walk under them
export const ARMS = [-1, 1].map(s => ({ x: BIG.x + s * .72, z: BIG.z, r: .2, y0: height(BIG.x, BIG.z) + 1.9, y1: height(BIG.x, BIG.z) + 3.4 }))
const circle = (x, z, r, y1 = 99) => SOLIDS.push({ x, z, r, y1 }), perch = (x, y, z, a, kind, home) => PERCHES.push({ x, y, z, a, kind, home, who: null })
for (const h of HOMES) { circle(h.x, h.z, h.r, h.y + h.top); perch(h.x, h.y + h.top * (h.kind === 'nest_ball' ? .985 : .93), h.z, h.a, 'roof', h.id) }
circle(BIG.x, BIG.z, .3, height(BIG.x, BIG.z) + 1.7); for (const s of [-1, 1]) perch(BIG.x + s * .78, height(BIG.x, BIG.z) + 3.36, BIG.z, BIG.a, 'high')
circle(EGGS.x, EGGS.z, .95, EGGS.y + .5); perch(EGGS.x + .7, EGGS.y + .48, EGGS.z + .3, .6, 'nest')
export const BUNTING = [[2, 3], [6, 7], [9, 10], [11, 12], [13, 14], [15, 16], [18, 19], [22, 23], [23, 24], [26, 27], [31, 32], [32, 33]].map(p => p.map(i => HOMES[i])).map(([a, b]) => [[a.x, a.y + a.top + .1, a.z], [b.x, b.y + b.top + .1, b.z]])
export const LINES = [[[BIG.x - .8, height(BIG.x, BIG.z) + 3.1, BIG.z], [HOMES[7].x, HOMES[7].y + HOMES[7].top + .15, HOMES[7].z]], [[BIG.x + .8, height(BIG.x, BIG.z) + 3.1, BIG.z], [HOMES[12].x, HOMES[12].y + HOMES[12].top + .15, HOMES[12].z]]]   // flags from the great sling to the houses
// posts of driftwood along the edges, with rope between them: [t from, t to, step]
export const RAILS = [[.02, .5, 0], [.72, 1.2, 0], [1.44, 1.94, 0], [2.4, 2.6, 0], [.3, .78, 1], [1.0, 1.42, 1], [1.7, 1.92, 1], [2.1, 2.44, 1], [.84, 1.02, 2], [1.22, 1.72, 2]]
// the same curve as the wood is built on (centripetal Catmull-Rom, as in three.js), so that nobody rides through the wall of a bend
export const through = F => { const out = [], n = F.length, ends = (a, b) => a.map((v, j) => 2 * v - b[j]); for (let i = 0; i < n - 1; i++) { const b = F[i], c = F[i + 1], a = F[i - 1] ?? ends(b, c), d = F[i + 2] ?? ends(c, b), gap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) ** .5, t0 = gap(a, b), t1 = gap(b, c), t2 = gap(c, d)
  for (let k = 0; k < 10; k++) { const t = k / 10; out.push([0, 1, 2].map(j => { const m1 = ((b[j] - a[j]) / t0 - (c[j] - a[j]) / (t0 + t1) + (c[j] - b[j]) / t1) * t1, m2 = ((c[j] - b[j]) / t1 - (d[j] - b[j]) / (t1 + t2) + (d[j] - c[j]) / t2) * t1; return b[j] + m1 * t + (-3 * b[j] + 3 * c[j] - 2 * m1 - m2) * t * t + (2 * b[j] - 2 * c[j] + m1 + m2) * t * t * t })) } } out.push([...F[n - 1]]); return out }
const FLOW = through(FLUME)
export const POSTS = []; for (const [a, b, n] of RAILS) { const m = Math.round((b - a) * (n ? 34 : 26)); for (let i = 0; i <= m; i++) { const t = a + (b - a) * i / m, [x, z] = at(t, STEP[n].d + .62), y = height(x, z); if (CHUTES.some(c => Math.hypot(c.x - x, c.z - z) < 1.35) || SPOTS.some(s => Math.hypot(s.x - x, s.z - z) < .5) || Math.hypot(START.x - x, START.z - z) < 1.7 || HOMES.some(h => Math.hypot(h.x + h.f * (h.zd + .35) - x, h.z + h.g0 * (h.zd + .35) - z) < .5) || FLOW.some(q => Math.hypot(q[0] - x, q[2] - z) < .62 && q[1] - .35 < y + .5)) { POSTS.push(null); continue } POSTS.push({ x, z, y, top: .36 + .07 * Math.sin(x * 9 + z * 5) }); if (i % 3 === 1) perch(x, y + .37, z, inward(t), 'post') } POSTS.push(null) }
for (const p of POSTS) if (p) circle(p.x, p.z, .05, p.y + .4)
// barrels, crates, stumps to sit on, rocks: [x, z, size]
export const ROCKS = [[-6.8, -11.6, .8], [7.2, -10.6, 1.1], [-1.6, -12.4, .6], [-8.0, -13.4, 1.4], [8.6, -13.2, 1.6], [-5.0, -14.6, 1.0], [-6.3, 1.6, .4], [6.2, 3.4, .4], [.6, -10.4, .3]]
for (const [x, z, s] of ROCKS) { circle(x, z, s * .92, height(x, z) + s * .8); if (s < 1.3) perch(x, height(x, z) + s * .62, z, PI + x, 'rock') }
export const BARRELS = [[-5.6, .2], [-6.0, -.4], [2.2, 5.0], [-2.4, 5.0], [6.3, -6.6]], CRATES = [[-5.3, -4.4, .3], [3.0, 4.7, .9], [-1.7, 5.2, .2], [6.5, -7.3, 1.1]]
for (const [x, z] of BARRELS) { circle(x, z, .26, height(x, z) + .6); perch(x, height(x, z) + .6, z, x, 'barrel') }
for (const [x, z] of CRATES) { circle(x, z, .26, height(x, z) + .36); perch(x, height(x, z) + .37, z, x, 'crate') }
for (const i of [0, 1, 2, 3, 4, 5, 6]) { const x = -5 + i * 1.6; let z = -6; while (height(x, z) > .06 && z > -14) z -= .1; DRINKS.push({ x, z, a: PI, who: null }) }     // the water's edge
// ground worn bare by feet: the square, the paths along the terraces, the ramps
export const trod = (x, z) => { const d = where(x, z).d + wob(x, z) * 1.15; let k = sm(5, 3.4, Math.hypot(x - SQUARE.x, z - SQUARE.z)); for (const s of STEP.slice(0, 3)) k = Math.max(k, sm(.75, .3, Math.abs(d - s.d - 1.25))); for (const r of RAMPS) k = Math.max(k, sm(1.1, .5, Math.hypot(x - r.x, z - r.z))); const list = CELLS.get(cell(x, z)); if (list) for (const h of list) k = Math.max(k, sm(.36, .14, byDoor(h, x, z).line)); return k }

// the open house: free inside its room, outside its wall, and in the doorway between them
function ring(p, r, h, s) { const ex = p.x - h.x, ez = p.z - h.z, l = ex * h.f + ez * h.g0, u = ex * h.g0 - ez * h.f, di = Math.hypot(u, l - h.rc), d = Math.hypot(u, l), room = h.rf - r * .8, gap = Math.max(.05, h.rd - r * .9)
  if (di <= room || d >= s.r + r || l > h.rc && Math.abs(u - h.dx) <= gap) return 0
  let best = 9, U = u, L = l; const try_ = (a, b) => { const m = Math.hypot(a - u, b - l); if (m < best) { best = m; U = a; L = b } }
  try_(u / di * room, h.rc + (l - h.rc) / di * room); if (d > 1e-4) try_(u / d * (s.r + r), l / d * (s.r + r)); if (l > h.rc) try_(cl(u, h.dx - gap, h.dx + gap), l)
  p.x = h.x + U * h.g0 + L * h.f; p.z = h.z - U * h.f + L * h.g0; return best }

// push something round (radius r, feet at y) out of what it stands in; returns how far it had to move
export function pushOut(p, r, y = -99) { let moved = 0; for (let i = 0; i < SOLIDS.length; i++) { const s = SOLIDS[i]; if (y > s.y1 - .04) continue; if (i === OPEN.id) { moved += ring(p, r, HOMES[i], s); continue } const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), m = s.r + r; if (d < m) { const k = d < 1e-6 ? (p.x += m, 0) : (m - d) / d; p.x += dx * k; p.z += dz * k; moved += m - d } }
  if (Math.abs(p.x) > 19) { moved += Math.abs(p.x) - 19; p.x = Math.sign(p.x) * 19 } if (p.z < -22) { moved += -22 - p.z; p.z = -22 } if (p.z > 17.5) { moved += p.z - 17.5; p.z = 17.5 } return moved }
