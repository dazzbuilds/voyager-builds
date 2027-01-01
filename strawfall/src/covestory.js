// Waking up, about 25 s, seen from inside your own house. Only numbers and places come out; whoever draws the house uses them.
// The door leaf is the painted one of the house (coverooms.js cuts it out), measured in coveplan's DOOR; it swings inwards. Its own peep window is .507 up.
import { cl, sm, height, MINE, DOOR } from './coveplan.js'
import { BEGIN } from './covefly.js'                              // where the player really stands when the film is over

const F = [Math.sin(MINE.a), Math.cos(MINE.a)], SIDE = [F[1], -F[0]]                // SIDE points to the sea
const place = (out, side, y) => [MINE.x + F[0] * out + SIDE[0] * side, y, MINE.z + F[1] * out + SIDE[1] * side]
const floor = (out, side) => { const p = place(out, side, 0); p[1] = height(p[0], p[2]); return p }
export const FACE = MINE.zd + .006
export const HOLE = place(FACE - .01, MINE.dx, MINE.y + (DOOR.nest_big.y + .101) * MINE.s)
export const INSIDE = place(FACE - .8, 0, HOLE[1] - .01)          // far enough back that the leaf swings past your beak
const DOORWAY = place(FACE + .1, 0, MINE.y + DOOR.nest_big.y * MINE.s), EYE = [BEGIN.x, height(BEGIN.x, BEGIN.z) + .37, BEGIN.z], OUT = (BEGIN.x - MINE.x) * F[0] + (BEGIN.z - MINE.z) * F[1]
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), V = a => ({ x: a[0], y: a[1], z: a[2] })
const dir = a => { const y = a[0], p = a[1]; return [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)] }
const aim = (from, to) => { const x = to[0] - from[0], y = to[1] - from[1], z = to[2] - from[2]; return [Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z))] }
const turn = (a, b, t) => [a[0] + Math.atan2(Math.sin(b[0] - a[0]), Math.cos(b[0] - a[0])) * t, a[1] + (b[1] - a[1]) * t]
// a smooth line through four points
const bez = (P, t) => P[0].map((_, i) => (1 - t) ** 3 * P[0][i] + 3 * (1 - t) ** 2 * t * P[1][i] + 3 * (1 - t) * t * t * P[2][i] + t ** 3 * P[3][i])
// a point as you see it from your doorstep: which way (yaw), how far, how much above your eye
const seen = (yaw, d, up) => [EYE[0] + Math.sin(yaw) * d, EYE[1] + up, EYE[2] + Math.cos(yaw) * d]

// where the three step aside to by the house: out from its middle, to the side
const ASIDE = { jay: [OUT + .1, -1.75], owl: [OUT - .85, -1.35], goose: [OUT - .35, 1.15] }
// heads at the peep hole: size; what of the head is put in the hole (eye towards beak, down, forward; model units); body turned and leant;
// how far the head turns on top; how far that point stays behind the door's face (measured: nothing comes through); a little light of its own, a glint
export const PEEP = { jay: { big: 2, bias: [1, -.01, .012], body: .15, lean: .4, head: .9, far: .09, side: .3, glow: 1, glint: 1 }, goose: { big: 1.7, bias: [1, -.01, .022], body: .3, lean: .1, head: 1.1, far: .08, side: -.35, glow: .25, glint: 1 }, owl: { big: 1.1, bias: [.45, -.01, .01], body: 0, lean: .3, head: 0, far: .07, side: .28, glow: .25 } }
// the two who take off into your first view of the bay
const AWAY = { goose: [seen(2.75, 5, -.8), seen(2.45, 6, -.3), seen(2.0, 8, 0), seen(1.5, 9, .5)], jay: [seen(1.95, 12, .2), seen(1.8, 9, .1), seen(1.55, 7, -.2), seen(1.15, 8, .4)] }
// Soot comes from the bay side, passes close and leaves over the roofs
const CROW = [seen(2.35, 6.5, 1.1), seen(2.1, 1.9, .15), seen(1.2, 1.35, .2), seen(.3, 4.5, 1.7)]
// the sling sticks in the ground to your side, along the terrace (ahead it drops two metres)
const slingAt = floor(OUT + .42, -1.04)

export function covestory({ birds, talk }) {
  const cast = Object.fromEntries(['jay', 'goose', 'owl', 'crow'].map(k => [k, birds.named(k)])), S = { lids: 0, cam: null, door: 0, bars: 1, done: false, knock: 0, sling: null, hole: V(HOLE) }
  for (const b of Object.values(cast)) birds.stage(b, { hide: true })
  birds.clear(V(EYE), 5)
  // it slides in from the side and turns one eye on you
  const peep = (name, k) => { const b = cast[name], P = PEEP[name], t = place(FACE + P.far, P.side * (1 - k), HOLE[1]), yaw = MINE.a + Math.PI + P.body, to = yaw + P.head; birds.stage(b, { p: [t[0] + F[0] * .2, t[1] - b.tall, t[2] + F[1] * .2], yaw, pitch: P.lean, scale: b.s * P.big, eyeAt: t, bias: P.bias, glow: P.glow, glint: P.glint, from: INSIDE, look: [t[0] + Math.sin(to) * 9, t[1], t[2] + Math.cos(to) * 9] }) }
  const away = name => birds.stage(cast[name], { hide: true })
  // beside the door once it is open
  const beside = name => { const p = floor(...ASIDE[name]); birds.stage(cast[name], { p, yaw: Math.atan2(EYE[0] - p[0], EYE[2] - p[2]), look: EYE }) }
  const flyAlong = (name, P, u, roll = 0) => { const p = bez(P, cl(u, 0, 1)), q = bez(P, cl(u, 0, 1) + .02); birds.stage(cast[name], { p, yaw: Math.atan2(q[0] - p[0], q[2] - p[2]), how: 'fly', flap: (u * 7) % 2 < 1.3 ? 1 : .15, pitch: name === 'goose' ? .15 : .42, roll }) }
  const bay = [2.45, -.17], houses = [1.62, -.22]
  let drop = -1, t = 0, i = 0, k = 0, dur = 0
  const look = (from, a) => { const d = dir(a); S.cam = { p: V(from), look: V([from[0] + d[0] * 4, from[1] + d[1] * 4, from[2] + d[2] * 4]) } }
  const inside = () => { const sway = [INSIDE[0] + SIDE[0] * Math.sin(t * .9) * .012, INSIDE[1] + Math.sin(t * 1.7) * .006, INSIDE[2] + SIDE[1] * Math.sin(t * .9) * .012]; look(sway, aim(sway, HOLE)) }
  const say = id => (talk.speak(id) || 1.5) + .25
  // [how long, what happens (k = seconds into the step)]
  const toSling = aim(EYE, [slingAt[0], slingAt[1] + .27, slingAt[2]])
  const STEPS = [
    [1.9, k => { inside(); S.lids = k < .6 ? 0 : k < 1.4 ? .6 * sm(.6, 1.4, k) : .6 - .55 * sm(1.4, 1.85, k) }],
    [() => say('o1'), k => { inside(); peep('jay', sm(0, .3, k)); S.lids = .05 + .95 * sm(.15, .7, k) }],
    [.7, k => { inside(); if (k < .3) peep('jay', 1 - sm(0, .3, k)); else away('jay'); S.knock = k < .3 ? 0 : 1 + Math.min(2, (k - .3) / .13 | 0) }],
    [() => say('o2'), k => { inside(); peep('goose', sm(0, .4, k)); S.lids = 1 - .5 * sm(1.6, 1.9, k) * sm(2.4, 2.1, k) }],
    [() => say('o3'), k => { inside(); away('goose'); peep('owl', sm(0, .45, k)) }],
    [() => say('o4'), k => { inside(); if (k < .4) peep('owl', 1 - sm(0, .4, k)); else away('owl'); S.lids = .45 + .55 * sm(.7, 1.3, k) }],
    // the three are out of the way before the door has opened a finger's width
    [.8, k => { inside(); S.lids = 1; S.door = sm(0, .8, k); beside('owl'); away('jay'); away('goose') }],
    [1.6, k => { const u = sm(0, 1.6, k), p = mix(mix(INSIDE, DOORWAY, u), mix(DOORWAY, EYE, u), u); S.door = 1; look(p, turn(aim(INSIDE, HOLE), bay, u)); flyAlong('goose', AWAY.goose, k / 6.2); flyAlong('jay', AWAY.jay, k / 6.2) }],
    // the first look: from the sea across to the great sling and the houses, goose and jay crossing
    [4.2, k => { flyAlong('goose', AWAY.goose, (k + 1.6) / 6.2); flyAlong('jay', AWAY.jay, (k + 1.6) / 6.2); look(EYE, turn(bay, houses, sm(.4, 4.2, k))) }],
    // Soot: close by, drops the sling on the way; your eyes follow him, then it
    [() => Math.max(3.4, say('o5')), k => { for (const n of ['goose', 'jay']) if (cast[n].stage) birds.unstage(cast[n])
      if (k < 3.3) flyAlong('crow', CROW, k / 3.3, .12); else if (cast.crow.stage) birds.unstage(cast.crow)
      if (k > 1.55 && drop < 0) drop = 0
      const c = bez(CROW, cl(k / 3.3, 0, 1)), a = turn(houses, aim(EYE, [c[0], c[1] + .2, c[2]]), sm(0, .35, k)); look(EYE, turn(a, toSling, sm(1.7, 2.4, k))) }],
    [() => say('o6'), () => look(EYE, toSling)],
    [.4, k => { look(EYE, toSling); S.bars = 1 - sm(0, .4, k) }]]
  const enter = () => { const d = STEPS[i][0]; dur = typeof d === 'function' ? d() : d }
  function end() { if (S.done) return; S.done = true; S.lids = 1; S.door = 1; S.bars = 0; S.cam = null; S.sling = { p: V(slingAt), k: 1 }; birds.clear(null)
    // whoever is in the air flies on; the others stand by the door
    for (const [name, b] of Object.entries(cast)) { if (!b.stage) continue; if (b.stage.how === 'fly') birds.unstage(b); else if (name === 'crow') { b.p = V(bez(CROW, .85)); birds.unstage(b) } else { const p = floor(...ASIDE[name]); b.p = V(p); birds.unstage(b, [p[0], p[2]]) } } }
  enter()
  return {
    state: S,
    step(dt) {
      if (S.done) return S
      t += dt; k += dt
      if (drop >= 0) { drop += dt; const from = bez(CROW, 1.55 / 3.3), u = cl(drop / .7, 0, 1), p = mix(from, slingAt, u); p[1] = from[1] + (slingAt[1] - from[1]) * u * u; S.sling = { p: V(p), k: u } }
      STEPS[i][1](Math.min(k, dur))
      if (k >= dur) { k = 0; if (++i >= STEPS.length) end(); else enter() }
      return S },
    skip() { talk.hush(); end(); return S }
  }
}
