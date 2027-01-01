// The slide as pure numbers: where the run goes, what lies on it, and the arcade physics. No three.js, so tools/slidesim.mjs can play it without a browser.
// Coordinates: s = metres down the valley (world z = -s), u = metres right of the run's middle (world x = xc(s) + u).
export const DT = 1 / 120, G = 9.81
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const WOOD = 24, BRIDGE = [236, 254], GAP = [170.3, 173.3], TUNNEL = [303, 326], TOWER = 392, END = 440
// wide S-bends; straight on the wooden slide, over the bridge and into the finish
const amp = s => 8.2 * sm(WOOD, 58, s) * (1 - sm(346, 372, s)) * (1 - .85 * sm(214, 236, s) * (1 - sm(254, 280, s)))
export const xc = s => amp(s) * Math.sin((s - 30) * 6.2832 / 84)
export const dxc = s => (xc(s + .5) - xc(s - .5)), ddxc = s => (xc(s + 1) - 2 * xc(s) + xc(s - 1))
// how steep, metre by metre
const GRADE = [[-99, 0], [0, .05], [2, .28], [WOOD, .23], [60, .21], [130, .23], [176, .21], [228, .09], [256, .15], [262, .24], [300, .27], [332, .23], [374, .16], [384, 0], [999, 0]]
const raw = s => { let i = 0; while (s >= GRADE[i + 1][0]) i++; return GRADE[i][1] }
const YS = new Float32Array(1200); { let y = 0; const gr = s => (raw(s - 2) + raw(s - 1) + raw(s) + raw(s + 1) + raw(s + 2)) / 5; for (let i = 0; i < 1200; i++) { const s = i * .5 - 40; YS[i] = y; y -= gr(s + .25) * .5 } const y0 = YS[80]; for (let i = 0; i < 1200; i++) YS[i] -= y0 }
export const Y = s => { const k = clamp((s + 40) * 2, 0, 1198), i = Math.floor(k); return YS[i] + (YS[i + 1] - YS[i]) * (k - i) }
export const grade = s => (Y(s - .5) - Y(s + .5))
// kickers: [lip s, length, height, half width]. The first of the gap ones throws you over the stream.
export const KICKERS = [[72, 4, .62, 1.0], [GAP[0], 5, .85, 1.5], [203, 4, .6, .9], [287, 4, .7, 1.0], [350, 4, .65, 1.1], [379, 7, 1.5, 1.7]]
export const kick = (s, u) => { let h = 0; for (const [l, n, ht, w] of KICKERS) { if (s < l - n || s > l + .5) continue; const k = s <= l ? ((s - l + n) / n) ** 2 : 1 - (s - l) / .5; h = Math.max(h, ht * k * (1 - sm(w, w + .35, Math.abs(u)))) } return h }
export const ice = s => sm(181, 187, s) * (1 - sm(220, 226, s))
// the shape across the run: flat in the middle, banked like a half pipe, higher on the outside of a bend
export const profile = (s, u) => { const a = Math.abs(u), onWood = 1 - sm(WOOD - 1, WOOD + 6, s), bend = clamp(Math.abs(ddxc(s)) / .04, 0, 1), outer = u * ddxc(s) < 0 ? bend : 0, flat = Math.max(onWood, sm(BRIDGE[0] - 4, BRIDGE[0], s) * (1 - sm(BRIDGE[1], BRIDGE[1] + 4, s)), sm(372, 382, s) * .8)
  return (1 - flat) * ((.17 + .25 * outer) * Math.max(0, a - .75) ** 2 + .9 * Math.max(0, a - 2.25) ** 2) - (1 - flat) * .05 * Math.max(0, 1 - a * a) }
export const ditch = (s, u) => sm(GAP[0] + .25, GAP[0] + .7, s) * (1 - sm(GAP[1] - .45, GAP[1], s)) * 1.7
export const surf = (s, u) => Y(s) + profile(s, u) + kick(s, u) - ditch(s, u)
// --- what lies on the run ---
let n = 0; const rock = (s, u, r) => ({ id: n++, kind: 'rock', s, u, r, h: r * 1.15 }), tree = (s, u, h = 2.4) => ({ id: n++, kind: 'tree', s, u, r: .2, h: h * .8, tall: h })
export const OBSTACLES = [
  tree(88, -.75, 2.6), tree(97, .7, 2.2), tree(106, -.55, 3.0), tree(115, .85, 2.4), tree(124, -.8, 2.8), tree(124, 1.7, 2.0),
  rock(140, .1, .5), rock(150, -1.0, .42), rock(158, .95, .46),
  rock(194, -.55, .36), rock(214, .65, .34),
  rock(266, -.2, .48), rock(276, 1.0, .4),
  tree(336, -.6, 2.3), tree(343, .8, 2.7), rock(362, -.1, .45),
]
let m = 0; const thing = (kind, s, u, r, h) => ({ id: m++, kind, s, u, r, h })
export const THINGS = [thing('hay', 36, -.55, .42, .6), thing('bottles', 50, .5, .4, .4), thing('planks', 63, -1.0, .5, .6), thing('hay', 132, .9, .45, .6), thing('glass', 163, 0, .9, 1.1), thing('planks', 230, 0, .7, .6), thing('bottles', 259, -.4, .4, .4), thing('planks', 271, .25, .65, .75), thing('glass', 281, -.45, .75, 1.1), thing('hay', 294, .4, .45, .6), thing('planks', 330, .1, .7, .7), thing('glass', 356, 0, 1.0, 1.2), thing('hay', 366, .8, .45, .6)]
// twelve bells: [s, u, height of the middle above the snow]
export const BELLS = [[31, 0, .25], [46, -1.55, .28], [74.8, 0, 1.35], [101, .0, .25], [119, -1.5, .3], [147, 1.6, .3], [186, -1.1, .3], [207, .0, 1.25], [245, 0, .3], [289.6, 0, 1.4], [315, -1.4, .35], [353, 0, 1.2]].map(([s, u, h], n) => ({ n, s, u, h }))
// height of the thing under the bird: bells hang where the run is, not in the hole under them
export const bellY = b => Y(b.s) + profile(b.s, b.u) + b.h

// --- the bird ---
// each rides a little differently: drag on the snow, grip, how heavy the air feels, what a crash costs, how quick it turns, how high it hops, flaps in the air
const BASE = { drag: 1, grip: 0, airG: 1, rock: .55, thing: .93, turn: 1, jump: 1, flaps: 1 }
export const RIDE = { penguin: { drag: .86, grip: .45 }, owl: { airG: .72 }, goose: { rock: .86, thing: .995, drag: 1.14 }, jay: { turn: 1.55 }, crow: { jump: 1.2 }, cockatoo: { flaps: 2 } }
export function run(kind) {
  const B = { ...BASE, ...RIDE[kind] }
  const S = { B, flaps: 0, s: -4.5, u: 0, y: .72, vs: 0, vu: 0, vy: 0, psi: 0, t: 0, ground: false, flapped: false, air: 0, gsy: 0, fall: 0, done: false, hits: 0, bells: 0, rung: BELLS.map(() => false), broken: new Set(), events: [], cool: new Map(), jumped: 0, speed: 0 }
  const ev = (type, o = {}) => S.events.push({ type, s: S.s, u: S.u, y: S.y, t: S.t, ...o })
  S.launch = (draw, aim = 0) => { S.flaps = 0; S.s = -4.5; S.u = 0; S.y = .72; S.vs = 6.5 + 4.5 * draw; S.vu = aim * 1.4; S.vy = 2.0 + draw * .5; S.ground = false; S.flapped = true; S.jumped = 1 }
  S.jump = () => { if (S.done || S.fall) return false
    if (S.ground) { S.vy = Math.max(-1, S.gsy) + 3.7 * B.jump; S.ground = false; S.y += .02; S.jumped = .25; ev('jump'); return true }
    if (!S.flapped) { S.flapped = ++S.flaps >= B.flaps; S.vy = Math.max(S.vy + 3.2, 2.2); ev('flap'); return true } return false }
  S.step = x => { if (S.done) return; const dt = DT; S.t += dt; x = clamp(x, -1, 1); S.jumped = Math.max(0, S.jumped - dt)
    if (S.fall > 0) { S.fall -= dt; S.y = Math.max(Y(S.s) - 1.6, S.y - 2 * dt); if (S.fall <= 0) { S.fall = 0; S.s = GAP[1] + .6; S.u = 0; S.y = surf(S.s, 0); S.vs = 6.5; S.vu = 0; S.vy = 0; S.ground = true; ev('back') } return }
    S.psi += (x * .40 - S.psi) * Math.min(1, 7 * B.turn * dt)
    const slick = ice(S.s), v = S.vs, curve = ddxc(S.s)
    if (S.ground) { const du = (profile(S.s, S.u + .05) - profile(S.s, S.u - .05)) * 10, grip = (3.1 + B.grip) * (B.turn > 1 ? 1.15 : 1) - 2.45 * slick
      S.vs += (G * grade(S.s) * .97 - (.42 - .27 * slick) - .0125 * B.drag * v * v) * dt; if (S.vs < 5.2) S.vs += (5.2 - S.vs) * 2.2 * dt
      S.vu += (grip * (v * Math.tan(S.psi) - S.vu) - curve * v * v - G * du - .35 * S.vu) * dt }
    else { S.vs += -.004 * v * v * dt; S.vu += (-curve * v * v * .7 + x * 5.5 * B.turn - .5 * S.vu) * dt; if (S.s > 0 && S.vs < 6) S.vs += (6 - S.vs) * dt }
    S.vs = Math.min(S.vs, 14.5); S.s += S.vs * dt; S.u += S.vu * dt
    // the walls: you can ride high, never out
    const lim = S.s < WOOD ? 1.2 : S.s > BRIDGE[0] - .5 && S.s < BRIDGE[1] + .5 ? 1.05 : 2.75
    if (Math.abs(S.u) > lim) { const k = Math.sign(S.u); if (S.vu * k > 2.5) ev('wall'); S.u = k * lim; if (S.vu * k > 0) S.vu *= -.25 }
    const h = surf(S.s, S.u), was = S.ground, yb = S.y + S.vy * dt - G * B.airG * dt * dt / 2, sy = (h - surf(S.s - S.vs * dt, S.u - S.vu * dt)) / dt
    if (ditch(S.s, S.u) > .2 && S.y < Y(S.s) - .25) { S.fall = .7; S.ground = false; ev('splash'); return }
    if (yb <= h + (was && S.jumped <= 0 ? .035 : 0)) { const hit = S.vy - sy
      if (!was) { S.flapped = false; S.flaps = 0; if (hit < -2.2 && S.s > -1) { ev('land', { f: -hit }); S.vs *= .975 } }
      S.y = h; S.vy = clamp(sy, -9, 4.2); S.ground = true; S.air = 0 }
    else { S.y = yb; S.vy -= G * B.airG * dt; S.ground = false; S.air += dt; if (was) { S.flapped = false; S.flaps = 0 } }
    S.gsy = clamp(sy, -9, 9); S.speed = Math.hypot(S.vs * Math.hypot(1, dxc(S.s)), S.vu)
    for (const o of OBSTACLES) { const ds = S.s - o.s; if (ds > 1.2 || ds < -1.2) continue; const du = S.u - o.u, R = o.r + .2; if (ds * ds + du * du >= R * R || S.y - surf(o.s, o.u) > o.h) continue
      let c = S.cool.get(o.id); if (!c || S.t - c.t > 1) { const side = Math.abs(du) > .08 ? Math.sign(du) : o.u > 0 ? -1 : 1; S.cool.set(o.id, c = { t: S.t, side }); S.hits++; ev('hit', { kind: o.kind, o }); S.vs = Math.max(3.8, S.vs * B.rock); S.vu = side * 3.2 * (B.rock > .7 ? .7 : 1); if (S.ground) { S.vy += 1.4 * (B.rock > .7 ? .3 : 1); S.ground = false; S.jumped = .12; S.y += .02 } }
      S.u = o.u + c.side * Math.max(c.side * du, Math.sqrt(Math.max(0, R * R - ds * ds))) }
    for (const o of THINGS) if (!S.broken.has(o.id) && Math.abs(S.s - o.s) < .35 && Math.abs(S.u - o.u) < o.r + .15 && S.y - surf(o.s, o.u) < o.h) { S.broken.add(o.id); ev('smash', { kind: o.kind, o, v: S.speed }); S.vs *= B.thing }
    for (const b of BELLS) if (!S.rung[b.n] && Math.abs(S.s - b.s) < .55 && Math.abs(S.u - b.u) < .55 && Math.abs(S.y + .18 - bellY(b)) < .55) { S.rung[b.n] = true; S.bells++; ev('bell', { n: b.n }) }
    if (S.s >= TOWER - 1.3) { S.done = true; ev('finish') } }
  return S
}
// A player that does the obvious: aim for the next bell, keep clear of what would hurt, hop when the bell hangs high
export function bot(S) {
  const b = BELLS.find(b => !S.rung[b.n] && b.s > S.s - .3 && b.s - S.s < 32); let tu = b ? b.u : 0
  for (const o of OBSTACLES) { const d = o.s - S.s; if (d < -.4 || d > 11 || Math.abs(tu - o.u) > o.r + .6 && Math.abs(S.u - o.u) > o.r + .5) continue; const side = Math.abs(tu - o.u) > .3 ? Math.sign(tu - o.u) : S.u > o.u ? 1 : -1; tu = o.u + side * (o.r + .65); break }
  const v = Math.max(4, S.vs), slick = ice(S.s), grip = 3.1 + S.B.grip - 2.45 * slick, du = (profile(S.s, S.u + .05) - profile(S.s, S.u - .05)) * 10, want = clamp((tu - S.u) * 3, -4, 4)
  let x = S.ground ? Math.atan((want + (ddxc(S.s + v * .2) * v * v + G * du + .35 * S.vu) / grip + (want - S.vu) * .5) / v) / .40 : ((want - S.vu) * 1.6 + ddxc(S.s) * v * v * .7) / (5.5 * S.B.turn)
  if (b) { const t = (b.s - S.s) / v, need = bellY(b) - .18 - S.y; if (S.ground && need > .55 && t < .36 && t > .26 && surf(b.s, b.u) - S.y < .2) S.jump(); else if (!S.ground && !S.flapped && t < .25 && t > .1 && need + .5 * G * t * t - S.vy * t > .45) S.jump() }
  return clamp(x, -1, 1)
}
