// The crag: three rock pillars like stairs, and what is stacked on them. Our own layout. The glass gate high on the left holds the first boulder; from there everything can go down to the right.
// You stand at 0,0 on your own ledge and look towards -z. Sizes are half sizes in metres.
export const RHO = { post: 520, plank: 480, beam: 520, glass: 900, stone: 800, slab: 900, ball: 1700, hay: 120, bottle: 900, bell: 650, barrel: 260 }
export const Z = -29
export const PILLARS = [ { x: -14, z: Z, top: 8.5, rx: 5.8, rz: 3.0, s: 1.7, from: -18, to: -6.5 }, { x: 0, z: Z, top: 2.2, rx: 5.7, rz: 2.9, s: 1.6, from: 8, to: 19.6 }, { x: 15.2, z: Z, top: -1.8, rx: 5.9, rz: 3.1, s: 1.7, from: -19, to: -7.4, flip: true } ]
export const LEDGE = { x: 0, z: 5.4, top: 0, rx: 10, rz: 7.4, s: 1.5, from: 1, to: 19.8 }
const T = .05, D = .27
export function crag(level = 1) {
  const P = [], add = (kind, x, y, z, hx, hy, hz, o = {}) => (P.push({ kind, p: [x, y, z], h: [hx, hy, hz], q: [0, 0, 0, 1], ...o }), P[P.length - 1]), tilt = a => [0, 0, Math.sin(a / 2), Math.cos(a / 2)]
  const deck = (x, y, hw) => { for (const z of [-1, 1]) add('plank', x, y + T, Z + z * .242, hw, T, .24); return y + 2 * T }
  const four = (kind, x, y, dx, h, a = .1, dz = D) => { for (const i of [-1, 1]) for (const z of [-dz, dz]) add(kind, x + i * dx, y + h, Z + z, a, h, a) }
  const panes = (x, y, dx, h) => { for (const i of [-1, 1]) add('glass', x + i * dx, y + h, Z, .04, h, .44) }
  const bell = (x, top, n, z = 0) => add('bell', x, top - .5, Z + z, .17, .19, .17, { round: true, n, hang: top })
  const bottles = (x, y, xs) => { for (const d of xs) add('bottle', x + d, y + .15, Z + .2, .05, .15, .05, { round: true }) }
  // a chute of two beams from (x0,y0) down to (x1,y1), on legs that stand in the rock; a boulder at its top behind a pane of glass
  const chute = (x0, y0, x1, y1, r, gate, foot) => { const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0) / 2, c = Math.cos(a), s = Math.sin(a), at = t => [x0 + c * t, y0 + s * t]
    for (const z of [-.34, .34]) add('beam', (x0 + x1) / 2, (y0 + y1) / 2, Z + z, L, .09, .09, { q: tilt(a), fixed: true })
    const up = Math.sqrt(r * r - .25 * .25) + .09, [bx, by] = at(r * .9 + .1); add('ball', bx - s * up, by + c * up, Z, r, r, r, { ball: true })
    const [gx, gy] = at(gate); add('glass', gx - s * .56, gy + c * .56, Z, .035, .46, .66, { q: tilt(a), key: true }); for (const z of [-.63, .63]) add('beam', gx + c * .11 - s * .30, gy + s * .11 + c * .30, Z + z, .055, .36, .045, { q: tilt(a), fixed: true })
    for (const [t, f] of foot) { const [fx, fy] = at(t); for (const z of [-.34, .34]) add('beam', fx, (fy + f) / 2 - .05, Z + z, .08, (fy - f) / 2 - .04, .08, { fixed: true }) } }
  // shared by the higher levels: a course of long timber facing you, a wall of them between two stone feet, rock-set timber
  function rock(x, y, z, hx, hy, hz, o) { return add('beam', x, y, z, hx, hy, hz, { fixed: true, ...o }) }
  function wall(x, y, z, hw, feet, courses) { rock(x, y - .04, z, hw + .1, .1, .35); y += .06; for (const i of [-1, 1]) for (let n = 0; n < feet; n++) add('stone', x + i * (hw - .22), y + .2 + n * .4, z, .22, .2, .24); const k = y + feet * .4; for (let n = 0; n < courses; n++) add('plank', x, k + .11 + n * .22, z, hw, .11, .2) }
  // the rock is rough: every stack stands on a sill of timber bedded into it, its top 6 cm proud
  function sill(x, y, hw, hz = .6) { rock(x, y - .04, Z, hw, .1, hz); return y + .06 }
  // a bell on a rock-set frame that straddles a ramp
  function gantry(x, hang, n, foot, z = .8) { for (const d of [-z, z]) rock(x, (foot + hang + .05) / 2, Z + d, .07, (hang + .05 - foot) / 2, .07); add('beam', x, hang + .05, Z, .1, .05, z + .07, { fixed: true }); bell(x, hang, n) }
  // a house of one or more storeys: four posts and a floor, again and again
  function house(x, y, storeys) { let k = sill(x, y, storeys[0][2] + .15); for (const [dx, h, hw, fill] of storeys) { four('post', x, k, dx, h, .12, .32); fill?.(x, k, dx); k = deck(x, k + 2 * h, hw) } return k }
  if (level === 1) {
  let y = 8.5
  // first pillar: the chute with its boulder, a timber hut over it, a bell in the hut
  chute(-14.6, y + 2.9, -8.9, y + 1.35, .55, 1.19, [[.5, y], [2.9, y], [4.9, y]])
  // a floor: two long planks on the posts, short planks laid across them
  const floor = (x, y, hw, dz) => { for (const z of [-dz, dz]) add('plank', x, y + T, Z + z, hw, T, .13); const n = Math.floor(hw / .235); for (let i = 0; i < n; i++) add('plank', x + (i - (n - 1) / 2) * .47, y + 3 * T, Z, .225, T, dz + .2); return y + 4 * T }
  four('post', -14.2, y, 1.45, 1.1, .10, .74); let k = floor(-14.2, y + 2.2, 1.7, .74) - 2 * T; k = y + 2.3; for (const p of P.splice(0).filter(p => !(p.kind === 'plank' && p.h[2] > .9))) P.push(p)
  four('post', -14.2, k, 1.45, 1.05, .10, .74); k = floor(-14.2, k + 2.1, 1.7, .74); four('post', -14.2, k, .75, .6, .08); bell(-14.2, k + 1.2, 1); k = deck(-14.2, k + 1.2, 1.1); add('barrel', -14.5, k + .33, Z, .24, .33, .24, { round: true }); bottles(-14.2, k, [.35, .6, .85])
  four('stone', -17.6, y, .5, .4, .2); k = deck(-17.6, y + .8, .95); add('hay', -17.6, k + .25, Z, .45, .25, .3); add('hay', -17.6, k + .75, Z, .4, .25, .28)
  // second pillar: a row of standing slabs, a bell in the row, and the next boulder behind the next pane
  y = 2.2; const sl = x => add('slab', x, y + 1.0, Z, .15, 1.0, .55); for (const x of [-3.0, -2.15, -1.3, -.45]) sl(x); for (const z of [-.85]) add('beam', .5, y + 1.1, Z + z, .09, 1.1, .09, { fixed: true }); add('beam', .5, y + 2.2 + T, Z - .3, .1, T, .65, { fixed: true }); bell(.5, y + 2.2, 0); for (const x of [1.35, 2.2, 3.05]) sl(x)
  chute(3.9, y + 1.05, 11.4, -1.8 + 1.0, .5, 1.095, [[.5, y], [1.5, y], [7.0, -1.8]])
  // third pillar: the tall tower on two legs, and a smaller one it can take with it
  y = -1.8; four('post', 14.2, y, .95, .8); k = deck(14.2, y + 1.6, 1.3); panes(14.2, k, .85, .55); k = deck(14.2, k + 1.1, 1.2); bell(14.2, k + 1.2, 2); four('post', 14.2, k, .8, .6); k = deck(14.2, k + 1.2, 1.05); panes(14.2, k, .65, .45); k = deck(14.2, k + .9, .9); four('stone', 14.2, k, .45, .22, .18); k = deck(14.2, k + .44, .8); add('barrel', 14.2, k + .33, Z, .24, .33, .24, { round: true })
  four('post', 17.9, y, .85, .8); k = deck(17.9, y + 1.6, 1.15); panes(17.9, k, .75, .55); k = deck(17.9, k + 1.1, 1.1); add('plank', 16.1, k + T, Z, .98, T, .2); four('post', 17.9, k, .7, .45, .08); k = deck(17.9, k + .9, .9); bottles(17.9, k, [-.5, -.2, .1, .4])
  } else if (level === 2) level2()
  else level3()
  P.forEach((p, i) => { let s = Math.imul(i * 7 + 3, 0x9e3779b1); s ^= s >>> 15; p.seed = (s >>> 0) / 4294967296 }); return P

  // level 2, "guarded": a timber screen stands before the first pane, and a great bale on the second ramp holds the second boulder
  function level2() {
    const y = 8.5
    chute(-16.3, y + 2.35, -8.6, y + 1.7, .55, 1.19, [[.45, y], [3.4, y], [6.6, y]])
    wall(-15.1, y, Z + 2.35, 1.05, 5, 9)
    gantry(-11.0, y + 3.55, 1, y)
    house(-18.3, y, [[.6, .8, .95], [.5, .6, .8]]); add('barrel', -18.3, y + 3.0 + .33, Z, .24, .33, .24, { round: true })
    const m = 2.2, sl = x => add('slab', x, m + 1.0, Z, .15, 1.0, .55)
    sill(-1.72, m - .06, 1.6); sill(2.2, m - .06, 1.15); for (const x of [-3.0, -2.15, -1.3, -.45]) sl(x); rock(.5, m + 1.1, Z - .85, .09, 1.1, .09); rock(.5, m + 2.2 + T, Z - .3, .1, T, .65); bell(.5, m + 2.2, 0); for (const x of [1.35, 2.2, 3.05]) sl(x)
    const x0 = 3.9, y0 = m + 1.15, x1 = 11.2, y1 = m + .5, a = Math.atan2(y1 - y0, x1 - x0), at = (t, up) => [x0 + Math.cos(a) * t - Math.sin(a) * up, y0 + Math.sin(a) * t + Math.cos(a) * up]
    chute(x0, y0, x1, y1, .5, 1.095, [[.45, m], [1.7, m], [7.2, -1.8]])
    for (const [hy, hx, up, hz] of [[.27, .5, .09, .56], [.24, .44, .63, .48]]) { const [bx, by] = at(1.72, up + hy); add('hay', bx, by, Z, hx, hy, hz, { q: tilt(a) }) }
    const g = -1.8
    house(13.8, g, [[.95, .8, 1.25], [.85, .55, 1.15, (x, k, dx) => bell(x, k + 1.1, 2, .14)], [.7, .45, .95]]); add('barrel', 13.8, g + 3.9 + .33, Z, .24, .33, .24, { round: true })
    house(17.6, g, [[.85, .8, 1.15, (x, k) => panes(x, k, .55, .55)], [.7, .55, .95]]); bottles(17.6, g + 2.9, [-.5, -.2, .1, .4])
  }
  // level 3, "hard": a taller screen, a tower for the first bell, a see-saw that holds the second boulder, the last bell in a shrine of rock-set timber
  function level3() {
    const y = 8.5
    chute(-16.2, y + 3.35, -8.6, y + 2.35, .55, 1.19, [[.45, y], [3.4, y], [6.6, y]])
    wall(-15.0, y, Z + 2.35, 1.05, 7, 10)
    house(-18.4, y, [[.7, .9, 1.0], [.65, .75, .95], [.6, .6, .9, (x, k) => bell(x, k + 1.2, 1, .14)]])
    const m = 2.2, sl = x => add('slab', x, m + 1.0, Z, .15, 1.0, .55)
    sill(-1.72, m - .06, 1.6); for (const x of [-3.0, -2.15, -1.3, -.45]) sl(x)
    for (const x of [.4, 1.25, 2.1]) sl(x); sill(1.25, m - .06, 1.2)
    // the balanced beam: it lies on a rock-set bar, its weighted end held up by one thin prop. Without the prop it comes down on the second pane
    for (const z of [-.75, .75]) rock(2.2, m + 1.29, Z + z, .09, 1.29, .08)
    rock(2.2, m + 2.66, Z, .12, .08, .83)
    const u = m + 2.74; add('beam', 3.2, u + .12, Z, 2.3, .12, .16); add('stone', 5.15, u + .44, Z, .2, .2, .2); sill(4.0, m - .06, .2, .3); add('post', 4.0, (m + u) / 2, Z, .09, (u - m) / 2, .09)
    const x0 = 4.42, y0 = m + 1.0, x1 = 10.8, y1 = .3
    chute(x0, y0, x1, y1, .5, 1.095, [[.6, m], [1.3, m], [6.4, -1.8]])
    gantry(8.0, y0 + (y1 - y0) * (8.0 - x0) / (x1 - x0) + 1.55, 0, -1.8)
    const g = -1.8, t = sill(14.8, g, 1.3, .9) - .06
    gantry(14.6, t + 1.3, 2, t, .76)
    for (let i = 0; i < 5; i++) rock(13.75 + i * .39, t + .95, Z + .76, .08, .95, .07)
    for (let i = 0; i < 3; i++) rock(13.9 + i * .7, t + .95, Z - .76, .08, .95, .07)
    rock(15.6, t + .95, Z, .1, .95, .83); rock(14.7, t + 1.98, Z, 1.15, .08, .86)
    house(14.7, t + 2.0, [[.8, .55, 1.05], [.6, .45, .85]]); bottles(14.7, t + 4.3, [-.45, -.15, .15, .45])
    house(18.6, g, [[.75, .9, 1.05, (x, k) => panes(x, k, .45, .55)], [.65, .75, .95], [.55, .55, .85]]); add('barrel', 18.6, g + 4.7 + .33, Z, .24, .33, .24, { round: true })
  }
}
