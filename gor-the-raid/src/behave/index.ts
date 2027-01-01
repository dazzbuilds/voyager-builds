import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import type { BehaveApi } from './api'
import { boxes } from './boxes'
import { Dash, LINE, NEIGHBOURS, stems } from './dash'
import { Mind, type Seen } from './mind'
import { guest, HERD, PLACED } from './who'
import { ROAD, Way } from './ways'
/* Owner W11. The minds of all animals: who notices, who runs, when, where. No body and no movement: those are W9/W10 and Astra.
   ?minds=boxes  grey stand-in bodies (for judging behaviour only)   ?minds=off   ?dash  before the dash 13 living young trunks stand at station 12   ?calm  walk without the dash
   Until W10 takes the orders the mind only thinks when ?minds is given, so that nothing invisible shakes the leaves. */
export const create: CreateSystem = ctx => {
  const Q = ctx.query, mode = Q.get('minds'), w = ctx.world; if (!mode || mode === 'off' || w.stand) return
  stems(w); const mind = new Mind(w), dash = new Dash(mind, w), road = new Way(ROAD), path = new Way(w.walk.flatMap(p => [p.x, p.z])), V = ctx.visitor, me: Seen = { id: 'visitor', what: 'visitor', x: 0, z: 0, vx: 0, vz: 0, noise: 0 }, show = mode === 'boxes' || mode === 'mark' ? boxes(ctx) : null; dash.calm = Q.has('calm'); let was = -1, px = NaN, pz = NaN, ahead = 0, quiet = 0, touch: any = null, trees: { lean(i: number, x: number, z: number, up?: number): void } | null = null
  for (const b of HERD) mind.add({ ...b, way: road }); for (const b of NEIGHBOURS) mind.add(b); for (const b of PLACED) mind.add(b); mind.add(guest(Q.has('guest') ? Number(Q.get('guest')) : Math.random()))
  void ctx.ready('touch').then(s => { touch = s?.api }); void ctx.ready('plants').then(s => { trees = (s?.api as any)?.lean ? s!.api as any : null })
  const P = new THREE.Vector3; mind.onStep = (a, d) => { const water = w.water(d.x, d.z), y = w.height(d.x, d.z); ctx.events.emit('step', { who: a.id, position: P.set(d.x, y, d.z).clone(), turn: d.turn, weight: d.weight, length: d.length, inWater: water !== null && water > y + .02, foot: d.name, side: d.side, time: d.time, push: d.speed > 4 ? 1.6 : 1 } as any); if (water !== null && water > y + .02) ctx.events.emit('splash', { position: P.clone().setY(water), strength: Math.min(1, d.weight * d.speed / 20000) }) }
  mind.onAlarm = (a, level) => ctx.events.emit('alarm', { who: a.id, kind: a.kind, x: a.x, z: a.z, level }); mind.onNotice = a => ctx.events.emit('notice', { who: a.id, state: a.step === 0 ? 'calm' : a.step < 3 ? a.step === 1 ? 'notice' : 'warn' : 'leave' })
  // falling trunks: W17 bends and breaks them (event 'trunk'). STAND-IN until then: the whole tree turns about its foot, first the crown stays behind, then it is dragged along
  const falling: { i: number; t: number; dx: number; dz: number; to: number; at: number; x: number; z: number; r: number }[] = []
  dash.onTrunk = h => { ctx.events.emit('trunk', h); ctx.events.emit('break', { position: new THREE.Vector3(h.x, w.height(h.x, h.z) + Math.max(.3, h.at), h.z), strength: Math.min(1, h.cm / 18) }); if (Q.has('dash') && h.place >= 0) falling.push({ i: h.place, t: 0, dx: h.dx, dz: h.dz, to: h.to, at: h.at, x: h.x, z: h.z, r: h.cm / 200 }) }
  dash.onState = () => { if (dash.state !== 'wait' && dash.state !== 'off') ctx.events.emit('dash', { state: dash.state as any, time: dash.T }) }
  const api: BehaveApi = { get orders() { return mind.all.map(a => a.order) }, is: (id, x, z, t) => mind.is(id, x, z, t), dash: { get state() { return dash.state }, get time() { return dash.T }, get calm() { return dash.calm }, set calm(v) { dash.calm = v }, start: () => dash.start() } }; (window as any).minds = { mind, dash, where: (a: { x: number; z: number }) => LINE.near(a.x, a.z)[0] }
  return { api, update(dt, t) { if (dt <= 0) return; dt = Math.min(dt, .1); const x = V.position.x, z = V.position.z; if (px !== px || Math.hypot(x - px, z - pz) > 3) { px = x; pz = z; was = -1 } me.vx = (x - px) / dt; me.vz = (z - pz) / dt; me.x = x; me.z = z; me.noise = V.noise * .4; px = x; pz = z
    const m = path.near(x, z, was, was < 0 ? 1e9 : 12)[0]; if (was >= 0) ahead += ((m - was) / dt - ahead) * Math.min(1, dt * 2); else ahead = 0; was = m; dash.step(dt, m, ahead); mind.step(dt, me); if (Math.abs(mind.silence - quiet) > .02) { quiet = mind.silence; ctx.events.emit('silence', { amount: quiet }) }
    for (const f of falling) if (f.t < 4 && trees) { f.t += dt; const back = -7 * Math.exp(-f.t * 5) * Math.min(1, f.t * 9), go = Math.min(1, Math.max(0, f.t - .12) / 1.15), a = (back + f.to * go * go * (1 + .06 * Math.sin(Math.max(0, f.t - 1.27) * 14) * Math.exp(-Math.max(0, f.t - 1.27) * 4))) * Math.PI / 180, l = Math.tan(Math.min(1.53, Math.max(-.3, a))); trees.lean(f.i, f.dx * l, f.dz * l, f.at * Math.min(1, f.t * 6)) }
    if (show) { show.begin(); for (const a of mind.all) if (!a.gone && Math.hypot(a.x - x, a.z - z) < 90) show.draw(a, t); for (const f of falling) if (f.at > 0) { const y = w.height(f.x, f.z); show.cap([f.x, y - .1, f.z], [f.x, y + f.at, f.z], f.r * 1.15, f.r, [.2, .14, .08]) } show.end() }
    void touch } }
}
