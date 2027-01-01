// What breaks in the cove: towers of planks (each its own little world, asleep until touched), bells, and houses that can be knocked loose. Pure state, runs in node.
// Built on sim.js: a flying penguin is lent to the tower's world as a real body, so wood, glass and weight do the rest.
import RAPIER from '@dimforge/rapier3d-deterministic-compat'
import { create, ready, DT } from './sim.js'
import { height, HOMES, TOWERS, SOLIDS, ROCKS, SEA, cl } from './coveplan.js'
const G = 9.81, qy = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) })
const mul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z })
// turn (x,y,z) by q into o
const turn = (q, x, y, z, o) => { const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z; o.x = ix * q.w - iw * q.x - iy * q.z + iz * q.y; o.y = iy * q.w - iw * q.y - iz * q.x + ix * q.z; o.z = iz * q.w - iw * q.z - ix * q.y + iy * q.x; return o }
const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 }, CONJ = { x: 0, y: 0, z: 0, w: 1 }

// ---- the towers, each in its own frame: x across, z towards its front, y from the top of its sill. Sizes are half sizes.
function design(i) {
  const P = [], add = (kind, x, y, z, hx, hy, hz, o) => { P.push({ kind, p: [x, y, z], h: [hx, hy, hz], q: [0, 0, 0, 1], ...o }); return P[P.length - 1] }
  const posts = (y, dx, dz, h, a = .055) => { for (const x of [-dx, dx]) for (const z of dz ? [-dz, dz] : [0]) add('post', x, y + h, z, a, h, a); return y + 2 * h }
  const deck = (y, hw, hd) => { for (const z of [-1, 1]) add('plank', 0, y + .035, z * hd / 2, hw, .035, hd / 2 - .004); return y + .07 }
  const floorOf = (y, hw, hd) => { add('plank', 0, y + .035, 0, hw, .035, hd); return y + .07 }       // one broad board, under what stands on the middle line
  const barrel = (x, y, z, r = .15, h = .2) => add('barrel', x, y + h, z, r, h, r, { round: true })
  const pane = (x, y, h, hd) => add('glass', x, y + h, 0, .025, h, hd)
  const straw = (x, y, z, hx, hy, hz) => add('hay', x, y + hy, z, hx, hy, hz)
  const bottles = (y, xs, z = 0) => { for (const x of xs) add('bottle', x, y + .12, z, .042, .12, .042, { round: true }) }
  const belfry = (y, n, hw, h) => { posts(y, hw - .08, 0, h, .075); const top = y + 2 * h; add('beam', 0, top + .055, 0, hw, .055, .09); add('bell', 0, top - .38, 0, .15, .16, .15, { round: true, n, hang: top }); return top + .11 }
  let y = 0
  if (i === 0) { y = deck(posts(y, .62, .28, .42, .065), .82, .4); pane(-.3, 0, .41, .24); pane(.3, 0, .41, .24); straw(0, 0, 0, .2, .14, .18)
    y = floorOf(posts(y, .5, .25, .34), .68, .36); barrel(-.2, y - .75, 0, .16, .2); barrel(.2, y - .75, 0, .16, .2)
    y = belfry(y, 0, .55, .37); straw(0, y, 0, .5, .06, .2); barrel(-.24, y + .12, 0, .14, .17); add('stone', .3, y + .22, 0, .1, .1, .12) }
  else if (i === 1) { y = deck(posts(y, .55, .24, .36), .74, .36); straw(-.25, 0, 0, .2, .15, .18); straw(.25, 0, 0, .2, .15, .18); barrel(-.45, y, 0)
    pane(.05, y, .3, .24); y = deck(posts(y, .6, .24, .31), .8, .34); add('stone', -.6, y + .1, 0, .13, .1, .2); add('stone', .6, y + .1, 0, .13, .1, .2); barrel(0, y, 0, .17, .22); bottles(y, [-.3, .3]) }
  else if (i === 2) { for (const x of [-.55, .55]) for (let n = 0; n < 2; n++) add('stone', x, .14 + n * .28, 0, .17, .14, .26); y = deck(.56, .78, .38); straw(0, 0, 0, .25, .17, .2)
    y = belfry(y, 1, .52, .38); straw(0, y, 0, .46, .06, .2); add('stone', 0, y + .22, 0, .13, .1, .13) }
  else if (i === 3) { y = floorOf(posts(y, .46, .24, .38), .66, .36); pane(0, 0, .37, .22); barrel(-.578, y, 0, .075, .14); y = belfry(y, 2, .5, .38); straw(0, y, 0, .42, .06, .2); bottles(y + .12, [-.25, 0, .25]) }
  else if (i === 4) { y = deck(posts(y, .42, .22, .3), .6, .34); pane(-.18, 0, .29, .2); pane(.18, 0, .29, .2); barrel(-.32, y, 0); bottles(y, [.05, .2, .35]); add('plank', .15, y + .335, 0, .42, .035, .12); add('post', -.14, y + .15, 0, .05, .15, .05); add('post', .44, y + .15, 0, .05, .15, .05); straw(.15, y + .37, 0, .2, .08, .1) }
  else { for (const x of [-.38, .38]) { add('stone', x, .11, 0, .15, .11, .22); add('post', x, .52, 0, .06, .3, .06) } add('beam', 0, .875, 0, .56, .055, .09); add('plank', 0, .965, 0, .7, .035, .24); barrel(-.45, 1, 0); barrel(.45, 1, 0); add('glass', 0, 1.2, 0, .025, .2, .2); add('plank', 0, 1.435, 0, .3, .035, .2); bottles(1.47, [-.15, .15]) }
  P.forEach((p, k) => { let s = Math.imul(k * 7 + 3 + i * 977, 0x9e3779b1); s ^= s >>> 15; p.seed = (s >>> 0) / 4294967296 }); return P
}

export async function covesim({ seed = 1, awake = false } = {}) {
  await ready()
  const sim = { seed, t: 0, homes: [], bells: [], list: [], events: [], towers: [], version: 0 }
  const emit = e => { if (sim.events.length > 300) sim.events.splice(0, 100); sim.events.push(e) }
  // ---------------- towers
  const towers = sim.towers
  const build = T => {
    const { o, i } = T, c = Math.cos(o.a), s = Math.sin(o.a)
    const list = design(i); let hw = 0, hd = 0; for (const p of list) if (p.p[1] - p.h[1] < .02) { hw = Math.max(hw, Math.abs(p.p[0]) + p.h[0]); hd = Math.max(hd, Math.abs(p.p[2]) + p.h[2]) } hw += .1; hd += .08
    let lo = 1e9, hi = -1e9; for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) { const lx = u / 2 * hw, lz = v / 2 * hd, h = height(o.x + c * lx + s * lz, o.z - s * lx + c * lz); lo = Math.min(lo, h); hi = Math.max(hi, h) }
    T.base = hi + .04; const hy = (T.base - lo) / 2 + .06
    for (const p of list) { p.p[1] += T.base; if (p.hang !== undefined) p.hang += T.base }
    list.unshift({ kind: 'beam', p: [0, T.base - hy, 0], h: [hw, hy, hd], q: [0, 0, 0, 1], fixed: true, seed: .31 + i * .09 })
    T.S = create({ list, awake, ground: (world, body) => {
      // the real ground round the tower, in its own frame
      const n = 24, R = 3.6, P = [], I = []; for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) { const lx = (u / n * 2 - 1) * R, lz = (v / n * 2 - 1) * R; P.push(lx, height(o.x + c * lx + s * lz, o.z - s * lx + c * lz), lz) }
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const a = v * (n + 1) + u; I.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2) }
      const col = d => world.createCollider(d.setFriction(.85).setRestitution(.03).setCollisionGroups(0x0002ffff), body)
      col(RAPIER.ColliderDesc.trimesh(new Float32Array(P), new Uint32Array(I)))
      for (const h of HOMES) { const dx = h.x - o.x, dz = h.z - o.z; if (Math.hypot(dx, dz) < R + h.r) col(RAPIER.ColliderDesc.cylinder(h.top / 2, h.r * .85).setTranslation(c * dx - s * dz, h.y + h.top / 2, s * dx + c * dz)) }
    } })
    T.views = T.S.pieces.map(p => view(T, p)); sim.list.push(...T.views); T.start = T.S.pieces.map(p => { const q = p.body.translation(); return [q.x, q.y, q.z] })
    T.R = 0; T.top = 0; for (const p of T.S.pieces) { const q = p.body.translation(); T.R = Math.max(T.R, Math.hypot(q.x, q.z) + Math.hypot(p.h[0], p.h[2])); T.top = Math.max(T.top, q.y + p.h[1]) }
    T.live = awake; T.debt = 0; T.still = 0; T.on = 0; T.down = false; T.broken = false; T.unseen = 0; T.proxy = null; sim.version++
  }
  const view = (T, p) => { const v = { tower: T.i, id: T.i * 1000 + p.id, kind: p.kind, p: [0, 0, 0], q: [0, 0, 0, 1], h: p.h, seed: p.seed, round: !!p.round, fixed: !!p.fixed, cut: p.cut, n: p.n, hang: p.hang, alive: true, moving: false, src: p }; place(T, v); return v }
  const place = (T, v) => { const b = v.src.body; if (!b) return; const q = b.translation(), r = b.rotation(), c = Math.cos(T.o.a), s = Math.sin(T.o.a), Y = T.yaw; v.p[0] = T.o.x + c * q.x + s * q.z; v.p[1] = q.y; v.p[2] = T.o.z - s * q.x + c * q.z
    v.q[0] = Y.w * r.x + Y.y * r.z; v.q[1] = Y.w * r.y + Y.y * r.w; v.q[2] = Y.w * r.z - Y.y * r.x; v.q[3] = Y.w * r.w - Y.y * r.y }
  const sync = T => { const S = T.S; let fresh = false
    if (S.pieces.length > T.views.length) { for (let k = T.views.length; k < S.pieces.length; k++) { const v = view(T, S.pieces[k]); T.views.push(v); sim.list.push(v) } sim.version++ }
    for (const v of T.views) { if (!v.alive) continue; if (!v.src.alive) { v.alive = false; v.moving = false; sim.version++; continue } const b = v.src.body; v.moving = !v.fixed && !b.isSleeping(); if (v.moving || fresh) place(T, v) } }
  const toLocal = (T, x, z, o) => { const c = Math.cos(T.o.a), s = Math.sin(T.o.a); o.x = c * x - s * z; o.z = s * x + c * z; return o }
  const bellsNow = () => { for (const T of towers) if (T.o.bell !== undefined) { const b = sim.bells[T.o.bell], v = T.views.find(v => v.kind === 'bell' && v.alive); if (v) { b.x = v.p[0]; b.y = v.p[1]; b.z = v.p[2] } } }
  const stepTower = T => { const S = T.S; S.step(); T.on += DT
    for (const e of S.events) if (e.type === 'rung') { const i = T.o.bell, b = sim.bells[i]; if (!b.rung) { b.rung = true; emit({ type: 'bell', i }); if (sim.bells.every(b => b.rung)) emit({ type: 'all' }) } }
      else if (e.type === 'glass' || e.type === 'split' || e.type === 'knock') { const c = Math.cos(T.o.a), s = Math.sin(T.o.a); emit({ ...e, type: 'twig', what: e.type, x: T.o.x + c * e.x + s * e.z, z: T.o.z - s * e.x + c * e.z }); if (e.type !== 'knock') T.broken = true }
    S.events.length = 0 }
  // one frame's worth of checks: has it started to fall, has it come to rest
  const watch = T => { const S = T.S; sync(T)
    if (!T.down) for (let k = 1; k < T.start.length; k++) { const p = S.pieces[k]; if (!p.alive) continue; const q = p.body.translation(), a = T.start[k]; if (Math.abs(q.x - a[0]) + Math.abs(q.y - a[1]) + Math.abs(q.z - a[2]) > .3 && p.kind !== 'bell') { T.down = true; emit({ type: 'tower', i: T.i }); break } }
    T.still = !T.proxy && S.moving() === 0 ? T.still + DT * 8 : 0
    if (!T.proxy && (T.still > 1 || T.on > 14)) { T.live = false; for (const p of S.pieces) if (p.alive && !p.fixed) p.body.sleep(); sync(T); for (const v of T.views) if (v.alive) { v.moving = false; place(T, v) } } }
  const drop = T => { if (T.proxy) { T.S.away(); T.proxy = null } }

  // ---------------- houses
  const house = HOMES.map(h => ({ h, id: h.id, loose: false, p: { x: h.x, y: h.y, z: h.z }, q: mul(qy(h.a), { x: 0, y: 0, z: Math.sin(h.tilt / 2), w: Math.cos(h.tilt / 2) }), ball: h.kind === 'nest_ball', body: null, col: null, v: { x: 0, y: 0, z: 0 }, t: 0, still: 0, unseen: 0 }))
  sim.homes = house; for (const h of HOMES) SOLIDS[h.id].y1 = h.y + h.top
  let W = null, loose = 0, hacc = 0
  const world = () => { if (W) return W; W = new RAPIER.World({ x: 0, y: -G, z: 0 }); W.timestep = DT; const ground = W.createRigidBody(RAPIER.RigidBodyDesc.fixed()), col = d => W.createCollider(d.setFriction(.8).setRestitution(.12), ground)
    const x0 = -23, z0 = -25, c = .3, nx = 154, nz = 158, P = new Float32Array(nx * nz * 3), I = new Uint32Array((nx - 1) * (nz - 1) * 6); let k = 0
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const n = (j * nx + i) * 3, x = x0 + i * c, z = z0 + j * c; P[n] = x; P[n + 1] = height(x, z); P[n + 2] = z }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; I.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], k); k += 6 }
    col(RAPIER.ColliderDesc.trimesh(P, I)); for (const [x, z, s] of ROCKS) col(RAPIER.ColliderDesc.ball(s * .85).setTranslation(x, height(x, z), z))
    for (const o of TOWERS) col(RAPIER.ColliderDesc.cylinder(.6, .6).setTranslation(o.x, o.y + .6, o.z))
    for (const e of house) if (!e.loose) e.col = col(fixedShape(e.h)); W.ground = ground; return W }
  const fixedShape = h => RAPIER.ColliderDesc.cylinder(h.top / 2, h.r * .85).setTranslation(h.x, h.y + h.top / 2, h.z)
  const centre = h => h.ball ? h.h.r : h.h.top / 2
  const free = (e, p, v) => { const h = e.h; world(); if (e.col) { W.removeCollider(e.col, true); e.col = null }
    const c = centre(e), mass = 55 * h.s ** 3
    e.body = W.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(h.x, h.ground + c + .06, h.z).setRotation(e.q).setLinearDamping(.08).setAngularDamping(e.ball ? .25 : .5).setCcdEnabled(true))
    const d = e.ball ? RAPIER.ColliderDesc.ball(h.r) : RAPIER.ColliderDesc.roundCylinder(h.top / 2 - .28, h.r - .28, .26); W.createCollider(d.setMass(mass).setFriction(.7).setRestitution(.2), e.body)
    const k = 36 * 1.15; e.body.applyImpulseAtPoint({ x: v.x * k, y: Math.abs(v.y) * k * .3 + mass * 1.1, z: v.z * k }, { x: p.x, y: Math.max(p.y, h.y + c * .8), z: p.z }, true)
    e.loose = true; e.t = 0; e.still = 0; e.unseen = 0; loose++; SOLIDS[e.id].y1 = -1e9; sim.version++ }
  const restore = e => { if (!e.loose) return; const h = e.h; W.removeRigidBody(e.body); e.body = null; e.col = W.createCollider(fixedShape(h).setFriction(.8), W.ground); e.p.x = h.x; e.p.y = h.y; e.p.z = h.z; Object.assign(e.q, mul(qy(h.a), { x: 0, y: 0, z: Math.sin(h.tilt / 2), w: Math.cos(h.tilt / 2) })); e.loose = false; loose--; SOLIDS[e.id].y1 = h.y + h.top; sim.version++ }
  const stepHouses = () => { let any = false; for (const e of house) if (e.loose && !e.body.isSleeping()) { any = true; const b = e.body, p = b.translation(), v = b.linvel(); e.t += DT
      if (p.y - centre(e) * .3 < SEA) b.setLinvel({ x: v.x * .99, y: v.y * .97 + (SEA + .1 - p.y) * .12, z: v.z * .99 }, true)
      if (Math.abs(p.x) > 21 || p.z < -23 || p.z > 19) b.setLinvel({ x: -p.x * .1, y: v.y, z: -p.z * .1 }, true)
      e.still = Math.hypot(v.x, v.y, v.z) < .08 ? e.still + DT : 0; if (e.still > 1 || e.t > 20) b.sleep() }
    if (!any) return; W.step(); for (const e of house) if (e.loose && !e.body.isSleeping()) pose(e) }
  const pose = e => { const t = e.body.translation(), r = e.body.rotation(), l = e.body.linvel(); turn(r, 0, -centre(e), 0, A); e.p.x = t.x + A.x; e.p.y = t.y + A.y; e.p.z = t.z + A.z; e.q.x = r.x; e.q.y = r.y; e.q.z = r.z; e.q.w = r.w; e.v.x = l.x; e.v.y = l.y; e.v.z = l.z }

  // ---------------- touching
  // a house is a rounded shape: how deep a ball at c sits in it; n gets the way out
  const n = { x: 0, y: 0, z: 0 }
  const inHouse = (e, c, r) => { const h = e.h; let cx = e.p.x, cy = e.p.y, cz = e.p.z, ry = h.top / 2; if (e.loose) { const t = e.body.translation(); cx = t.x; cy = t.y; cz = t.z; if (e.ball) ry = h.r } else cy += ry
    const dx = c.x - cx, dy = c.y - cy, dz = c.z - cz, a = h.r + r, b = ry + r; if (Math.abs(dx) > a || Math.abs(dz) > a || Math.abs(dy) > b) return 0
    const k = Math.sqrt((dx * dx + dz * dz) / (a * a) + (dy * dy) / (b * b)); if (k >= 1) return 0; let nx = dx / (a * a), ny = dy / (b * b), nz = dz / (a * a); const l = Math.hypot(nx, ny, nz) || 1; n.x = nx / l; n.y = l ? ny / l : 1; n.z = nz / l; return Math.min(a, b) * (1 - k) + 1e-4 }
  const nearTower = (T, c, r) => Math.hypot(c.x - T.o.x, c.z - T.o.z) < T.R + r && c.y < T.top + r + .2 && c.y > T.base - 1.2
  // is a ball at c inside a piece of this tower? (the box of each piece)
  const inPiece = (T, c, r, skip = 0) => { toLocal(T, c.x - T.o.x, c.z - T.o.z, B); for (let k = skip; k < T.S.pieces.length; k++) { const p = T.S.pieces[k]; if (!p.alive) continue; const q = p.body.translation(), x = B.x - q.x, y = c.y - q.y, z = B.z - q.z, m = Math.max(p.h[0], p.h[1], p.h[2]) + r; if (Math.abs(x) > m * 1.5 || Math.abs(y) > m * 1.5 || Math.abs(z) > m * 1.5) continue
      const Qr = p.body.rotation(); CONJ.x = -Qr.x; CONJ.y = -Qr.y; CONJ.z = -Qr.z; CONJ.w = Qr.w; turn(CONJ, x, y, z, A); const dx = A.x - cl(A.x, -p.h[0], p.h[0]), dy = A.y - cl(A.y, -p.h[1], p.h[1]), dz = A.z - cl(A.z, -p.h[2], p.h[2]); if (dx * dx + dy * dy + dz * dz < r * r) return p } return null }
  // does a flying body touch anything here? changes nothing (for aiming)
  sim.touch = (c, r) => { for (const e of house) if (inHouse(e, c, r)) return 'house'; for (const T of towers) if (nearTower(T, c, r) && inPiece(T, c, r)) return 'tower'; return null }
  let hitT = -9, hitId = -1
  const told = (what, id, speed) => { if (speed < 1.2 || (sim.t - hitT < .3 && hitId === what + id)) return; hitT = sim.t; hitId = what + id; emit({ type: 'hit', what, id, speed }) }
  // carry a flying body through houses and towers. c: its middle, v: its speed (both are changed), r: its size
  sim.bird = (c, v, r) => { let out = null
    for (const e of house) { const deep = inHouse(e, c, r); if (!deep) continue; const rx = v.x - (e.loose ? e.v.x : 0), ry = v.y - (e.loose ? e.v.y : 0), rz = v.z - (e.loose ? e.v.z : 0), vn = -(rx * n.x + ry * n.y + rz * n.z), speed = Math.hypot(rx, ry, rz)
      c.x += n.x * deep; c.y += n.y * deep; c.z += n.z * deep; if (vn <= 0) continue
      if (!e.loose && speed > 9 && vn > 5 && loose < 3) { free(e, c, v); v.x *= .45; v.y *= .45; v.z *= .45 } else if (e.loose && vn > 2) { e.body.applyImpulse({ x: -n.x * vn * 30, y: -n.y * vn * 10, z: -n.z * vn * 30 }, true) }
      const k = -(v.x * n.x + v.y * n.y + v.z * n.z); if (k > 0) { v.x += n.x * k * 1.35; v.y += n.y * k * 1.35; v.z += n.z * k * 1.35; if (speed > 4) { v.x *= .75; v.y *= .8; v.z *= .75 } }
      told('house', e.id, speed); out = { what: 'house', id: e.id, speed } }
    for (const T of towers) { const near = nearTower(T, c, r + .45); if (!near) { if (T.proxy) drop(T); continue }
      if (!T.proxy && !nearTower(T, c, r + .3)) continue
      const speed = Math.hypot(v.x, v.y, v.z), x = c.x - v.x * DT - T.o.x, z = c.z - v.z * DT - T.o.z, y = c.y - v.y * DT; toLocal(T, x, z, B); const px = B.x, pz = B.z; toLocal(T, v.x, v.z, B); const vx = B.x, vz = B.z
      if (!T.proxy) { for (const U of towers) drop(U); T.proxy = T.S.launch('penguin', [px, y, pz], [vx, v.y, vz]); T.proxy.col.setCollisionGroups(0x00010001) }
      const b = T.proxy.body, yaw = Math.atan2(vx, vz); b.setTranslation({ x: px, y, z: pz }, true); b.setLinvel({ x: vx, y: v.y, z: vz }, true); b.setRotation(qy(yaw), true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); T.proxy.hit = null
      T.live = true; T.on = 0; T.still = 0; stepTower(T); T.debt--
      const l = b.linvel(), k = 1 - .02 * DT, dx = l.x - vx * k, dy = l.y - (v.y - G * DT) * k, dz = l.z - vz * k; if (Math.hypot(dx, dy, dz) < .12) continue
      const t = b.translation(), C = Math.cos(T.o.a), S = Math.sin(T.o.a); c.x = T.o.x + C * t.x + S * t.z; c.y = t.y; c.z = T.o.z - S * t.x + C * t.z; v.x = C * l.x + S * l.z; v.y = l.y; v.z = -S * l.x + C * l.z
      told('tower', T.i, speed); out = { what: 'tower', id: T.i, speed } }
    return out }
  // for walking: keeps you out of what stands or lies about (p: feet). Returns how far it pushed
  sim.block = (p, r) => { let moved = 0
    for (const e of house) if (e.loose) { const t = e.body.translation(), dx = p.x - t.x, dz = p.z - t.z, d = Math.hypot(dx, dz), m = e.h.r + r; if (d < m && d > 1e-5 && p.y < t.y + centre(e) && p.y + .4 > t.y - centre(e)) { p.x += dx / d * (m - d); p.z += dz / d * (m - d); moved += m - d } }
    for (const T of towers) { if (Math.hypot(p.x - T.o.x, p.z - T.o.z) > T.R + r) continue
      for (const piece of T.S.pieces) { if (!piece.alive) continue; const q = piece.body.translation(), Qr = piece.body.rotation(); CONJ.x = -Qr.x; CONJ.y = -Qr.y; CONJ.z = -Qr.z; CONJ.w = Qr.w
        for (const h of [.14, .3]) { toLocal(T, p.x - T.o.x, p.z - T.o.z, B); turn(CONJ, B.x - q.x, p.y + h - q.y, B.z - q.z, A); const hx = piece.h[0], hy = piece.h[1], hz = piece.h[2], dx = A.x - cl(A.x, -hx, hx), dy = A.y - cl(A.y, -hy, hy), dz = A.z - cl(A.z, -hz, hz), d = Math.hypot(dx, dy, dz); if (d >= r || d < 1e-5) continue
          turn(Qr, dx / d * (r - d), dy / d * (r - d), dz / d * (r - d), A); const C = Math.cos(T.o.a), S = Math.sin(T.o.a), wx = C * A.x + S * A.z, wz = -S * A.x + C * A.z; p.x += wx; p.z += wz; moved += Math.hypot(wx, wz) } } }
    return moved }

  // ---------------- time
  let acc = 0, seen = 0
  sim.step = dt => { acc += Math.min(dt, .1); let ran = 0; while (acc >= DT - 1e-9) { acc -= DT; sim.t += DT; ran++
      for (const T of towers) if (T.live) { if (++T.debt > 0) { stepTower(T); T.debt-- } if (++T.tick % 8 === 0) watch(T) }
      stepHouses() }
    if (ran) { for (const T of towers) if (T.live) sync(T); bellsNow() } }
  // put back what is out of sight for a while. eye: where you are, dir (optional): where you look
  const hidden = (eye, dir, x, y, z) => { const dx = x - eye.x, dy = y - eye.y, dz = z - eye.z, d = Math.hypot(dx, dy, dz); if (d < 4) return false; if (d > 14 || (dir && (dx * dir.x + dy * dir.y + dz * dir.z) / d < .2)) return true; for (let k = 1; k < 24; k++) { const t = k / 24; if (height(eye.x + dx * t, eye.z + dz * t) > eye.y + dy * t + .05) return true } return false }
  sim.mend = (eye, dir) => { const d = sim.t - seen; if (d < .5) return; seen = sim.t
    for (const e of house) if (e.loose) { const t = e.body.translation(); e.unseen = (e.body.isSleeping() || e.t > 8) && hidden(eye, dir, t.x, t.y, t.z) && hidden(eye, dir, e.h.x, e.h.y + 1, e.h.z) ? e.unseen + d : 0; if (e.unseen > 8) { restore(e); return } }
    for (const T of towers) if (T.down || T.broken) { T.unseen = !T.live && hidden(eye, dir, T.o.x, T.base + .7, T.o.z) ? T.unseen + d : 0; if (T.unseen > 8) { sim.reset(T.i); return } } }
  sim.reset = i => { const T = towers[i]; drop(T); for (const v of T.views) v.alive = false; for (let k = sim.list.length - 1; k >= 0; k--) if (sim.list[k].tower === i) sim.list.splice(k, 1); T.S.world.free(); build(T); bellsNow() }
  sim.moving = i => { const T = towers[i]; return T.live ? T.S.moving() : 0 }

  TOWERS.forEach((o, i) => { const T = { o, i, yaw: qy(o.a), tick: 0 }; towers.push(T); if (o.bell !== undefined) sim.bells[o.bell] = { x: o.x, y: o.y + 1, z: o.z, rung: false, i: o.bell }; build(T) })
  bellsNow(); world()
  return sim
}
