// M1. Three visitors for the measurement, and what a person can see and hear of the animals. The animals know nothing of this file.
/** walks the way · stands still long · runs about */
export const CHARACTERS = ['walks', 'stands', 'runs']
export function visitor(kind, land, SITE, way, rnd) {
  if (land.begin) { const go = after(kind, land, SITE, way, rnd); let t = 0, i = 0, x = WAKE[0], z = WAKE[1], up = 0; const stay = { walks: 100, stands: 240, runs: 45 }[kind], list = OUT.map(p => [p[0], p[1], .5, 0]).concat(kind === 'stands' ? [[11, 6.5, .8, 0], [12.5, 8.4, .8, 3.5], [15.2, 8.2, .5, 4], [15.2, 8.2, 0, 4], [12.5, 8.4, .5, 3.5], [11, 5, .8, 0]] : [], [[...way(0), 1, 0]]); let hold = 150
    // wakes in the hollow under the roots, stays there for a while, creeps out; the one who likes to stand climbs on the fallen trunk first
    return dt => { t += dt; if (i >= list.length) return go(dt); if (t < stay) return { x, z, vx: 0, vz: 0, noise: 0, up }; const [X, Z, v, u] = list[i]; if (!v) { if ((hold -= dt) < 0) i++; return { x, z, vx: 0, vz: 0, noise: 0, up } } const d = Math.hypot(X - x, Z - z), s = Math.min(1, v * dt / (d || 1)), vx = (X - x) * s / dt, vz = (Z - z) * s / dt; x += vx * dt; z += vz * dt; up += (u - up) * s; if (d < .05 || s >= 1) i++; return { x, z, vx, vz, noise: .1, up } } }
  return after(kind, land, SITE, way, rnd) }
const OUT = [[8, 9.1], [7.55, 8.5], [6.98, 7.62], [6.75, 6.4], [6.4, 5.2]], WAKE = [8.35, 9.75]
function after(kind, land, SITE, way, rnd) {
  const end = SITE.length - 1; let s = 0, wait = kind === 'stands' ? 60 : 4, x = way(0)[0], z = way(0)[1], vx = 0, vz = 0, to = null, dir = 1
  /** somewhere within 12 m of the way, on ground one can walk on */
  const place = () => { for (let i = 0; i < 60; i++) { const p = way(rnd() * end), q = [p[0] + (rnd() - .5) * 24, p[1] + (rnd() - .5) * 24], k = land.cell(...q); if (k >= 0 && land.part[k] === 1 && land.depth[k] < .3 && Math.hypot(q[0] - x, q[1] - z) < 70) return q } return way(rnd() * end) }
  return dt => {
    if (wait > 0) { wait -= dt; vx = vz = 0; return { x, z, vx, vz, noise: 0 } }
    const v = { walks: 1.1, stands: .9, runs: 2.8 }[kind]; let nx, nz
    if (kind === 'runs') { if (!to || Math.hypot(to[0] - x, to[1] - z) < 2) { if (to && rnd() < .3) wait = 3 + rnd() * 12; to = place() } const d = Math.hypot(to[0] - x, to[1] - z) || 1; nx = x + (to[0] - x) / d * v * dt; nz = z + (to[1] - z) / d * v * dt; if ((land.depth[land.cell(nx, nz)] ?? 0) > .5) { to = null; nx = x; nz = z } }
    else { s += v * dt * dir; if (s > end || s < 0) { dir = -dir; s = Math.max(0, Math.min(end, s)); wait = 40 } if (rnd() < dt * (kind === 'walks' ? 1 / 45 : 1 / 28)) wait = kind === 'walks' ? 5 + rnd() * 15 : 60 + rnd() * 150; [nx, nz] = way(s) }
    vx = (nx - x) / dt; vz = (nz - z) / dt; x = nx; z = nz; return { x, z, vx, vz, noise: Math.min(1, Math.hypot(vx, vz) / 5) } } }
/** metres a voice or a step carries for a person (GUESS): steps of a large body walking and running, frogs, birds */
const HEARD = { step: 25, run: 90, frog: 40, bird: 40, shorebird: 35 }
/** what of the animals does a person notice now? Rule of the coordinator: seen counts only what is at least 25 points tall on a picture 1080 points high (62 degrees from top to bottom) and mostly not hidden */
const POINT = 1080 / 2 / Math.tan(62 / 2 * Math.PI / 180), LEAST = 25
export function perceive(m, land, g, far = 40) { const out = [], den = land.inHollow(g.x, g.z), eye = den ? .6 : 1.65 + (g.up ?? 0)
  for (const a of m.all) { if (a.out || a.hidden) continue; const d = Math.max(.5, Math.hypot(a.x - g.x, a.z - g.z)); if (d > (a.large ? 120 : far)) continue
    const swarm = a.kind === 'midges', tall = swarm ? .5 : a.kg < 20 ? Math.max(.03, a.k.hip.v * 2.2) : a.ask.do === 'lie' ? a.hip * .8 : a.life.tall * a.size
    const sees = tall / d * POINT > LEAST && (!swarm || d < 9) && (!den || a.z < g.z - 1.5 && Math.abs(a.x - g.x) < (g.z - a.z) * 1.4 + 1) /* between the roots one sees only the river side */ && land.sight(g.x, g.z, eye, a.x, a.z, Math.max(tall, a.body.up)) > (den ? .5 : .35)
    const hears = a.large ? a.v > .4 && d < HEARD.step + (HEARD.run - HEARD.step) * Math.min(1, a.v / 6) ** 2 : (a.kind === 'frog' || a.kind === 'bird') && a.act.name === 'sing' && d < HEARD[a.kind] || a.kind === 'shorebird' && a.act.name === 'fly' && d < HEARD.shorebird
    if (sees || hears) out.push({ a, d, sees, hears }) } return out }
