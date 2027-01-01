// Nothing here is scripted: pieces have weight, stand on each other, and wood and glass give way when the load is too high.
import RAPIER from '@dimforge/rapier3d-deterministic-compat'
import { crag, RHO, PILLARS, LEDGE } from './crag.js'
import { wrap, rim, H } from './rocks.js'
import { V as RV, I as RI } from './rockshape.js'
import { J } from './joints.js'
export const DT = 1 / 120, G = 9.81
export const ready = () => RAPIER.init()
// newtons a piece takes from one knock before it breaks (or, for bells, before it rings)
const BREAK = { post: 12500, plank: 9000, glass: 2300, hay: 5200, bottle: 420, stone: 1e9, slab: 1e9, ball: 1e9, beam: 1e9, barrel: 1e9, bell: 60 }, HARD = new Set(['stone', 'slab', 'ball', 'beam', 'barrel'])
// what is left of a bird's speed after it went through something
const THROUGH = { post: .52, plank: .6, glass: .86, bottle: .97 }
export const BIRDS = Object.fromEntries([['owl', .8], ['penguin', 1], ['goose', 1], ['jay', .85], ['crow', .95], ['cockatoo', .85]].map(([k, g]) => [k, { r: J[k].r, m: J[k].m, g }]))
const rot = (q, v) => { const [x, y, z] = v, ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z; return [ix * q.w - iw * q.x - iy * q.z + iz * q.y, iy * q.w - iw * q.y - iz * q.x + ix * q.z, iz * q.w - iw * q.z - ix * q.y + iy * q.x] }
const mul = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z })
const conj = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w }), Q = a => ({ x: a[0], y: a[1], z: a[2], w: a[3] }), V = a => ({ x: a[0], y: a[1], z: a[2] })
// list and lay: your own pieces and your own ground in place of the crag
export function create({ awake = false, list, ground: lay } = {}) {
  const world = new RAPIER.World({ x: 0, y: -G, z: 0 }); world.timestep = DT; world.numSolverIterations = 6
  const queue = new RAPIER.EventQueue(true), byCol = new Map(), pieces = [], joints = new Set(), events = []
  const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed())
  if (lay) lay(world, ground, RAPIER); else for (const p of [...PILLARS, LEDGE]) { const w = wrap(RV, RI, { ...p, top: p.top - .06 }); world.createCollider(RAPIER.ColliderDesc.trimesh(w.P, new Uint32Array(w.I)).setFriction(.8), ground); const top = []; for (let i = 0; i < 28; i++) { const [x, z] = rim(p, i / 28 * 6.2832); top.push(x, p.top, z, x, p.top - 3, z) } world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(top)).setFriction(.85).setRestitution(.03), ground) }
  const s = { t: 0, world, pieces, joints, events, bird: null, bells: 0, rung: [false, false, false], snapped: 0, split: 0, glass: 0 }
  const solid = (p, vel, ang) => {
    const d = (p.fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic()).setTranslation(...p.p).setRotation(Q(p.q)).setLinearDamping(.05).setAngularDamping(p.ball ? .02 : .25).setSleeping(!awake && !vel); if (vel) d.setLinvel(...vel).setAngvel(V(ang))
    p.body = world.createRigidBody(d); const [x, y, z] = p.h, c = p.ball ? RAPIER.ColliderDesc.ball(x) : p.round ? RAPIER.ColliderDesc.cylinder(y, x) : RAPIER.ColliderDesc.cuboid(x, y, z)
    p.mass = (p.ball ? 4 / 3 * Math.PI * x ** 3 : p.round ? Math.PI * x * x * 2 * y : 8 * x * y * z) * RHO[p.kind]; c.setMass(p.mass).setFriction(p.kind === 'stone' ? .85 : .65).setRestitution(.04).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(Math.min(240, BREAK[p.kind] * .5))
    p.col = world.createCollider(c, p.body); byCol.set(p.col.handle, p); p.alive = true; p.joints = new Set(); p.gen ??= 0; p.id = pieces.length; pieces.push(p); return p
  }
  const nail = (a, b, at, hold) => {                     // a and b (b = null: the ground) are held together at a place in the world
    const ba = a.body, bb = b ? b.body : ground, pa = ba.translation(), qa = conj(ba.rotation()), pb = bb.translation(), qb = conj(bb.rotation()), la = rot(qa, [at[0] - pa.x, at[1] - pa.y, at[2] - pa.z]), lb = rot(qb, [at[0] - pb.x, at[1] - pb.y, at[2] - pb.z])
    const j = world.createImpulseJoint(RAPIER.JointData.fixed(V(la), qa, V(lb), qb), ba, bb, false); j.setContactsEnabled(false); const n = { a, b, la, lb, qa, qb, j, hold, at }; joints.add(n); a.joints.add(n); b?.joints.add(n); return n
  }
  const pull = (n, tell = true) => { if (!joints.delete(n)) return; world.removeImpulseJoint(n.j, true); n.a.joints.delete(n); n.b?.joints.delete(n); if (tell) { s.snapped++; const p = n.a.body.translation(); events.push({ type: 'snap', t: s.t, x: p.x, y: p.y, z: p.z, kind: n.a.kind }) } }
  const gone = p => { for (const n of [...p.joints]) pull(n, false); byCol.delete(p.col.handle); world.removeRigidBody(p.body); p.alive = false; p.body = null }

  for (const p of list ?? crag()) solid(p); const N = pieces.length
  for (let i = 0; i < N; i++) { const b = pieces[i]; if (b.kind !== 'bell') continue; const best = pieces.find(a => (a.kind === 'plank' || a.kind === 'beam') && Math.abs(a.p[2] - b.p[2]) < a.h[2] + .05 && Math.abs(a.p[0] - b.p[0]) < a.h[0] && a.p[1] - a.h[1] > b.hang - .02 && a.p[1] - a.h[1] < b.hang + .02)
    const la = [0, b.hang - b.p[1], 0], lb = [b.p[0] - best.p[0], b.hang - best.p[1], b.p[2] - best.p[2]], j = world.createImpulseJoint(RAPIER.JointData.spherical(V(la), V(lb)), b.body, best.body, false), n = { a: b, b: best, la, lb, j, hold: .05, free: true }; j.setContactsEnabled(false); joints.add(n); b.joints.add(n); best.joints.add(n) }

  // let everything settle once, note the load each piece carries, and put it to sleep until something hits it
  s.settle = (T = .7) => { s.quiet = true; for (const p of pieces) if (!p.fixed) p.body.wakeUp(); for (let i = 0; i < T / DT; i++) s.step(); s.quiet = false; s.t = 0; events.length = 0
    for (const p of pieces) { p.lim = BREAK[p.kind] + 1.9 * (p.rest || 0); if (p.fixed) continue; p.body.setLinvel({ x: 0, y: 0, z: 0 }, false); p.body.setAngvel({ x: 0, y: 0, z: 0 }, false); if (!awake) p.body.sleep() } }
  s.mates = []; s.away = () => { for (const m of s.mates) { byCol.delete(m.col.handle); world.removeRigidBody(m.body) } s.mates = []; if (s.bird) { byCol.delete(s.bird.col.handle); world.removeRigidBody(s.bird.body); s.bird = null } }
  s.launch = (kind, p, v) => { s.away(); const B = BIRDS[kind], body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(...p).setLinvel(...v).setCcdEnabled(true).setLinearDamping(.02).setAngularDamping(kind === 'penguin' || kind === 'goose' ? 3 : 1.2).setGravityScale(B.g))
    const col = world.createCollider((kind === 'penguin' || kind === 'goose' ? RAPIER.ColliderDesc.capsule(kind === 'goose' ? .2 : .13, B.r).setRotation({ x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 }) : RAPIER.ColliderDesc.ball(B.r)).setMass(B.m).setFriction(kind === 'penguin' ? .03 : .5).setFrictionCombineRule(kind === 'penguin' ? RAPIER.CoefficientCombineRule.Min : RAPIER.CoefficientCombineRule.Average).setRestitution(kind === 'penguin' ? .12 : .28).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(120), body)
    if (kind === 'penguin' || kind === 'goose') body.setEnabledRotations(false, true, false, true); s.bird = { kind, body, col, bird: true, hit: null, t0: s.t, flap: 1 }; byCol.set(col.handle, s.bird); events.push({ type: 'launch', t: s.t, kind }); return s.bird }
  // what each bird can do once, on a click. d: the direction you look in
  const burst = (x, y, z, r) => { let n = 0; for (const p of [...pieces]) { if (!p.alive || (p.kind !== 'glass' && p.kind !== 'bottle')) continue; const c = p.body.translation(), q = p.body.rotation(); if (Math.hypot(c.x - x, c.y - y, c.z - z) > r) continue; s.glass++; n++; events.push({ type: 'glass', t: s.t, x: c.x, y: c.y, z: c.z, seed: p.seed, h: p.h, q: [q.x, q.y, q.z, q.w], v: [0, 0, 0], at: null, pane: p.kind === 'glass' }); gone(p) } return n }
  s.act = d => { const b = s.bird; if (!b || b.used || (b.hit && !['goose', 'cockatoo'].includes(b.kind))) return null; b.used = true; const v = b.body.linvel(), c = b.body.translation(), sp = Math.hypot(v.x, v.y, v.z), go = (x, y, z, B = b) => B.body.setLinvel({ x, y, z }, true)
    if (b.kind === 'owl') { const k = Math.max(27, sp * 1.1); go(d[0] * k, d[1] * k, d[2] * k) }                                 // one strong beat of the wings, wherever you look
    if (b.kind === 'jay') { const k = 44; b.dart = true; b.body.setGravityScale(.15, true); go(d[0] * k, d[1] * k, d[2] * k) }   // folds up and shoots through
    if (b.kind === 'penguin') go(v.x * .35, -17, v.z * .35)                                                                    // drops like a stone, belly first
    if (b.kind === 'crow') for (const a of [-.075, .075]) { const B = BIRDS.crow, m = { kind: 'crow', bird: true, mate: true, hit: null }; m.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(c.x + a * 9, c.y + .25, c.z).setCcdEnabled(true).setLinearDamping(.02).setAngularDamping(1.2).setGravityScale(B.g)); m.col = world.createCollider(RAPIER.ColliderDesc.ball(B.r).setMass(B.m).setFriction(.5).setRestitution(.28).setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS).setContactForceEventThreshold(120), m.body); go(v.x * Math.cos(a) - v.z * Math.sin(a), v.y + 1, v.x * Math.sin(a) + v.z * Math.cos(a), m); byCol.set(m.col.handle, m); s.mates.push(m) }
    if (b.kind === 'cockatoo') burst(c.x, c.y, c.z, 8.5)                                                                       // a scream that no glass survives
    if (b.kind === 'goose') { burst(c.x, c.y, c.z, 3); for (const p of pieces) { if (!p.alive || p.fixed) continue; const q = p.body.translation(), x = q.x - c.x, y = q.y - c.y, z = q.z - c.z, l = Math.hypot(x, y, z); if (l > 6) continue; const k = Math.min(p.mass * 7, 620) * (1 - l / 6); p.body.applyImpulse({ x: (x / l * .6 + d[0] * .7) * k, y: (y / l * .5 + .25) * k, z: (z / l * .6 + d[2] * .7) * k }, true) } }
    events.push({ type: 'act', t: s.t, kind: b.kind, x: c.x, y: c.y, z: c.z }); return b.kind }
  s.steer = (x, y) => { const b = s.bird; if (!b || b.hit) return; const k = { owl: 1, jay: .8, cockatoo: .8, crow: .6 }[b.kind] || .35; x *= k; y *= k; const v = b.body.linvel(); b.body.setLinvel({ x: v.x + x * 9 * DT, y: v.y + y * 7 * DT, z: v.z }, false) }

  const split = (p, where, push) => {                          // a long piece breaks in two where it was struck; nails stay in the half they are in
    const ax = p.h.indexOf(Math.max(...p.h)), L = p.h[ax], t = p.body.translation(), q = p.body.rotation(), l = p.body.linvel(), w = p.body.angvel(), loc = rot(conj(q), [where[0] - t.x, where[1] - t.y, where[2] - t.z])[ax]
    const cut = Math.max(-.5, Math.min(.5, loc / L + (p.seed - .5) * .2)) * L, old = [...p.joints].map(n => ({ o: n.a === p ? n.b : n.a, me: n.a === p ? n.la : n.lb, hold: n.hold, free: n.free, ground: n.b === null })), halves = [[-L, cut], [cut, L]].map(([a, b], i) => { const c = [0, 0, 0]; c[ax] = (a + b) / 2; const r = rot(q, c), h = [...p.h]; h[ax] = (b - a) / 2 - .004
      return { kind: p.kind, p: [t.x + r[0], t.y + r[1], t.z + r[2]], q: [q.x, q.y, q.z, q.w], h, seed: (p.seed * 7.3 + i * .37) % 1, gen: p.gen + 1, off: (p.off || 0) + c[ax], cut: [...(p.cut || [0, 0])].map((v, k) => k === 1 - i ? 1 : v), ax, r } })
    gone(p); s.split++; const out = halves.map(h => { const r = h.r; const k = push ? .3 : 0; return solid(h, [l.x * (1 - k) + k * (push?.x || 0) + w.y * r[2] - w.z * r[1], l.y * (1 - k) + k * (push?.y || 0) + w.z * r[0] - w.x * r[2], l.z * (1 - k) + k * (push?.z || 0) + w.x * r[1] - w.y * r[0]], [w.x, w.y, w.z]) })
    for (const n of old) { if (n.free) continue; const h = out[n.me[ax] < cut ? 0 : 1], r = rot(q, n.me); if (n.ground || n.o?.alive) nail(h, n.ground ? null : n.o, [t.x + r[0], t.y + r[1], t.z + r[2]], n.hold) }
    events.push({ type: 'split', t: s.t, kind: p.kind, x: where[0], y: where[1], z: where[2], v: Math.hypot(l.x, l.y, l.z) })
  }
  const jobs = []
  s.step = () => {
    s.t += DT; const B = s.bird, v0 = B ? B.body.linvel() : null; let through = 1; world.step(queue); jobs.length = 0
    queue.drainContactForceEvents(e => { const f = e.totalForceMagnitude(), a = byCol.get(e.collider1()), b = byCol.get(e.collider2()); if (s.quiet) { if (s.t > .25) for (const p of [a, b]) if (p && !p.bird) p.rest = (p.rest ?? f) * .85 + f * .15; return } jobs.push([a, b, f]) }); if (s.quiet) return
    for (const [a, b, f] of jobs) for (const [p, o] of [[a, b], [b, a]]) { if (!p || (p.alive === false)) continue; const lim = p.bird ? 0 : p.lim ?? BREAK[p.kind], mine = o?.bird && THROUGH[p.kind] && f >= lim; if (mine && o === B) through = Math.min(through, B.dart ? .5 + .5 * THROUGH[p.kind] : THROUGH[p.kind])
      if (p.bird) { if (!o || p.kind === 'penguin' && o.kind === undefined) { if (f > 600) { const c = p.body.translation(); events.push({ type: 'land', t: s.t, x: c.x, y: c.y, z: c.z, f }); if (p.kind !== 'penguin') p.hit ??= s.t } } else { p.hit ??= s.t; const c = p.body.translation(), v = p.body.linvel(); events.push({ type: 'hit', t: s.t, x: c.x, y: c.y, z: c.z, f, kind: o.kind, vx: v.x, vy: v.y, vz: v.z }) } continue }
      const c = p.body.translation()
      if (p.kind === 'bell') { if (f > lim && s.t - (p.last || -9) > .12) { p.last = s.t; events.push({ type: 'bell', t: s.t, x: c.x, y: c.y, z: c.z, f, n: p.n }); if (f > 200 && !s.rung[p.n]) { s.rung[p.n] = true; s.bells++; events.push({ type: 'rung', t: s.t, n: p.n, x: c.x, y: c.y, z: c.z }) } } continue }
      if (f < lim) { if (f > 900 && o && s.t - (p.kn ?? -1) > .15) { const v = p.body.linvel(); if (Math.hypot(v.x, v.y, v.z) > .7) { p.kn = s.t; events.push({ type: 'knock', t: s.t, x: c.x, y: c.y, z: c.z, f, kind: p.kind }) } } if (f > lim * .55) for (const n of [...p.joints]) if (!n.free) pull(n); continue }
      if (p.kind === 'bottle' || p.kind === 'glass') { const v = p.body.linvel(), q = p.body.rotation(), w = mine ? v0 : v; s.glass++; events.push({ type: 'glass', t: s.t, x: c.x, y: c.y, z: c.z, seed: p.seed, h: p.h, q: [q.x, q.y, q.z, q.w], v: [w.x * .5, w.y * .5, w.z * .5], at: o?.body ? Object.values(o.body.translation()) : null, pane: p.kind === 'glass' }); gone(p); continue }
      if (p.kind === 'hay') { events.push({ type: 'hay', t: s.t, x: c.x, y: c.y, z: c.z, f }); if (f > lim * 2.4 && !p.torn) { p.torn = true } continue }
      if (HARD.has(p.kind)) continue
      if (p.gen < 2 && Math.max(...p.h) > .42) { const w = o?.body ? o.body.translation() : c; split(p, [w.x, w.y, w.z], mine ? v0 : null) } else for (const n of [...p.joints]) pull(n) }
    if (through < 1 && v0) { const v = B.body.linvel(), k = through; if (Math.hypot(v.x, v.y, v.z) < Math.hypot(v0.x, v0.y, v0.z) * k) B.body.setLinvel({ x: v0.x * k, y: v0.y * k, z: v0.z * k }, true) }
    for (const p of pieces) if (p.alive && !p.fixed && p.body.translation().y < -30) { events.push({ type: 'deep', t: s.t, kind: p.kind }); gone(p) }
    // hangers that have been dragged too far out let go
    for (const n of [...joints]) { const a = n.a.body, b = n.b ? n.b.body : ground; if (a.isSleeping() && (!n.b || b.isSleeping())) continue; const pa = a.translation(), qa = a.rotation(), pb = b.translation(), qb = b.rotation(), u = rot(qa, n.la), v = rot(qb, n.lb), d = Math.hypot(pa.x + u[0] - pb.x - v[0], pa.y + u[1] - pb.y - v[1], pa.z + u[2] - pb.z - v[2]); let turn = 0
      if (!n.free) { const r = mul(qa, n.qa), k = mul(qb, n.qb); turn = 2 * Math.acos(Math.min(1, Math.abs(r.x * k.x + r.y * k.y + r.z * k.z + r.w * k.w))) } n.worst = Math.max(n.worst || 0, d); n.bent = Math.max(n.bent || 0, turn); if (d > n.hold || turn > n.hold * 4.5) pull(n) }
  }
  // the piece that carries the story on: what rolls and topples counts more than what lies and trembles
  s.lead = (old = null) => { let best = null, top = .55; for (const p of pieces) { if (!p.alive || p.fixed || p.kind === 'bell' || p.kind === 'bottle' || p.body.isSleeping()) continue; const c = p.body.translation(); if (c.y < (p.ball ? -3.5 : c.x < -7 ? 7.4 : c.x < 7 ? 1.2 : -2.8)) continue; const v = p.body.linvel(), w = Math.hypot(v.x, v.y, v.z); if (w < .22) continue; const k = w * (p.ball ? 10 : p.kind === 'slab' ? 5 : Math.min(2, p.mass / 50)) * (p === old ? 1.7 : 1); if (k > top) { top = k; best = p } } return best }
  s.moving = () => { let n = 0; for (const p of pieces) if (p.alive && !p.fixed && !p.body.isSleeping()) { const v = p.body.linvel(); if (Math.hypot(v.x, v.y, v.z) > .25) n++ } return n }
  s.settle(); return s
}
