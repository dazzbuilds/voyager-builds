// The second game: fire a bird onto a mountain run and steer it all the way down to the bell tower
import * as THREE from 'three'
import { sling } from './flock.js'
import { create, DT as SDT } from './sim.js'
import { play, stop, tempo, glide, ambience } from './sound.js'
import { range } from './range.js'
import { fx } from './fx.js'
import { wind } from './nature.js'
import { frame } from './frame.js'
import { SKILL } from './birds.js'
import * as T from './slidetrack.js'
import { slidescene, ground, wx, world } from './slidescene.js'
const R = Math.random, Qa = new THREE.Quaternion(), V = new THREE.Vector3(), W = new THREE.Vector3(), U = new THREE.Vector3(), clamp = T.clamp, sm = T.sm, near = (k, dt) => 1 - Math.exp(-k * dt)
const ORDER = ['penguin', 'owl', 'jay', 'goose', 'crow', 'cockatoo'], START = 4.5
const floor = (x, z) => ground(-z, x - wx(-z, 0))
// the tower at the end, in its own small world: x right, y up, z towards you
function tower() {
  const P = [], add = (kind, x, y, z, hx, hy, hz, o = {}) => (P.push({ kind, p: [x, y, z], h: [hx, hy, hz], q: [0, 0, 0, 1], seed: (P.length * .6180339) % 1, ...o }), P[P.length - 1])
  const legs = (x, y, dx, h, a = .08) => { for (const i of [-1, 1]) for (const z of [-.3, .3]) add('post', x + i * dx, y + h, z, a, h, a) }, deck = (x, y, hw) => { for (const z of [-.24, .24]) add('plank', x, y + .05, z, hw, .05, .235); return y + .1 }
  legs(0, 0, 1.05, .55, .1); let y = deck(0, 1.1, 1.3); for (const i of [-1, 1]) add('glass', i * .95, y + .4, 0, .035, .4, .42); add('hay', -.3, y + .2, 0, .3, .2, .3); add('hay', .3, y + .2, 0, .28, .2, .28)
  legs(0, y, .6, .42); y = deck(0, y + .84, 1.15)
  legs(0, y, .75, .55); y = deck(0, y + 1.1, 1.0); const hang = y - .1
  add('bell', 0, hang - .42, 0, .25, .27, .25, { round: true, n: 0, hang, big: true })
  legs(0, y, .55, .36); y = deck(0, y + .72, .8); add('barrel', 0, y + .33, 0, .24, .33, .24, { round: true })
  for (const i of [-1, 1]) { const x = i * 2.2; legs(x, 0, .42, .5); let k = deck(x, 1.0, .65); legs(x, k, .35, .35, .07); k = deck(x, k + .7, .55); for (const d of [-.3, 0, .3]) add('bottle', x + d, k + .15, .1, .05, .15, .05, { round: true }) }
  return P }

export default async function slideplay(ctx) {
  const { renderer, flock, px, hud } = ctx, scene = new THREE.Scene(), ds = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .06, 460); scene.add(cam)
  const [far, sl, F] = await Promise.all([range(renderer, scene, { up: 900, snow: .72, bare: 1, yaw: .06 }), sling(), fx(scene, ds, floor)]); F.cl.U.uFlat.value = 0; F.cl.U.near.value = cam.near; F.cl.U.far.value = cam.far
  const P = await slidescene(scene, F)
  const SC = 2.05, REST = new THREE.Vector3(0, .285, .13), pull = REST.clone(), pv = new THREE.Vector3(); sl.scale.setScalar(SC); sl.position.set(0, -.05, START); scene.add(sl)
  const SEAT = [[-.95, .05], [.95, .05], [-1.55, -.25], [1.55, -.25], [-2.15, .05], [2.15, .05]].map(([x, z]) => new THREE.Vector3(x, 0, START + z))
  // where the others end up, to cheer
  const CHEER = [[-3.5, .9], [3.3, 1.2], [-3.9, -.6], [3.9, -.4], [-2.9, 2.1], [2.8, 2.4]].map(([u, ds]) => world(T.TOWER + ds, u, ground(T.TOWER + ds, u)))
  const HOME = new THREE.Vector3(0, T.Y(T.TOWER), -T.TOWER), yard = new THREE.Group(); yard.position.copy(HOME); scene.add(yard)

  const style = document.createElement('style'); style.textContent = `#slidehud{position:absolute;top:22px;left:26px;display:none;gap:10px}body[data-mode=slide] #slidehud{display:flex}body[data-mode=slide] #bells,body[data-mode=slide] #chain{display:none}
#slidehud div{padding:6px 14px 7px;border-radius:12px;background:#15110ca8;min-width:86px;text-shadow:none}#slidehud b{display:block;font-size:26px;font-weight:750;font-variant-numeric:tabular-nums;line-height:1.1}#slidehud span{font-size:12px;opacity:.75}#slidehud .got b{color:#f2b84a}`; document.head.append(style)
  const box = document.createElement('div'); box.id = 'slidehud'; box.innerHTML = '<div><b></b><span>bells</span></div><div><b></b><span>seconds</span></div><div><b></b><span>km/h</span></div>'; document.querySelector('#hud').append(box); const [hb, ht, hv] = box.querySelectorAll('b'); let shown = ''
  const meter = () => { const n = run?.bells ?? 0, t = (S.time ?? 0).toFixed(1), v = S.name === 'run' ? Math.round(run.speed * 3.6) : '', k = n + '/' + t + '/' + v; if (k === shown) return; shown = k; hb.textContent = n + '/12'; hb.parentNode.className = n ? 'got' : ''; ht.textContent = t; hv.textContent = v; hv.parentNode.style.display = v === '' ? 'none' : '' }

  const S = { name: 'aim', kind: null, gone: new Set(), hold: false, draw: 0, mx: 0, my: .1, yaw: 0, t: 0, clock: 0, time: 0, slow: 1, slowT: 0, shake: 0, freeze: 0, hop: 1, keys: 0, auto: false, wob: 0, squash: 0 }
  let run = null, sim = null, meshes = new Map(), acc = 0, rel = 0, side = 1, smashed = false, sprayed = 0, puffed = 0
  const off = new THREE.Vector3(), fwd = new THREE.Vector3(0, 0, -1), lk = new THREE.Vector3(), vel = new THREE.Vector3(), bp = new THREE.Vector3(), cp = new THREE.Vector3(), target = new THREE.Vector3()

  const sync = () => { for (const [p, m] of meshes) if (!p.alive) { yard.remove(m); meshes.delete(p) } for (const p of sim.pieces) { if (!p.alive) continue; let m = meshes.get(p); if (!m) { m = P.L.make(p); if (p.big) m.scale.setScalar(1.5); yard.add(m); meshes.set(p, m) } m.position.copy(p.body.translation()); m.quaternion.copy(p.body.rotation()) } }
  const build = () => { for (const m of meshes.values()) yard.remove(m); meshes.clear(); sim?.world.free(); sim = create({ list: tower(), ground: (w, body, RP) => w.createCollider(RP.ColliderDesc.cuboid(14, .5, 12).setTranslation(0, -.5, 0).setFriction(.7), body) }); smashed = false; sync() }
  const home = (b, i) => { b.seat = SEAT[i]; b.position.copy(SEAT[i]).setY(b.mid - b.foot); b.rotation.set(0, Math.atan2(-SEAT[i].x * .55, 3.2), 0); b.visible = true; b.back = undefined; b.cheerAt = false }
  const pick = k => { if (S.name !== 'aim' || S.hold || S.kind === k) return; if (S.kind) { const o = flock[S.kind]; o.back = 0; o.from = o.position.clone() } S.kind = k; S.hop = 0; const b = flock[k]; b.from = b.position.clone(); b.say(.7); b.mind.next = 0; play('grumble', .8, k); hud.birds(S) }
  const fresh = () => { S.name = 'aim'; S.kind = null; S.gone.clear(); S.t = 0; S.time = 0; S.slow = 1; S.hold = false; S.draw = 0; S.slowT = 0; S.shake = 0; S.wob = 0; S.cine = -1; S.helping = false; run = null; pull.copy(REST); pv.set(0, 0, 0); ORDER.forEach((k, i) => { scene.add(flock[k]); home(flock[k], i) }); P.reset(); build(); pick('penguin'); hud.say('Pick a bird. Hold to pull, let go to fire.'); hud.birds(S) }
  const seat = () => { V.copy(pull).add(W.set(0, .045, -.012)).multiplyScalar(SC).applyAxisAngle(W.set(0, 1, 0), sl.rotation.y).add(sl.position); return V }
  const fire = (draw = S.draw, aim = -sl.rotation.y * 2) => { if (S.name !== 'aim' || !S.kind) return; run = T.run(S.kind); run.launch(draw, aim); S.name = 'run'; S.t = 0; S.hold = false; S.gone.add(S.kind); acc = 0; rel = run.y; off.copy(cam.position).sub(flock[S.kind].position); fwd.set(0, 0, -1); pv.set(0, 0, -6)
    const b = flock[S.kind], p = b.position; stop('stretch'); play('snap'); play('wind', .8); play('whee', 1, S.kind); b.say(.9); F.feathers(S.kind, 6, p.x, p.y, p.z, 3); hud.say('Mouse or A D steers. Click or space: jump, and once more in the air'); hud.birds(S); S.helping = true; S.cine = -1; S.shown = new Set(); S.peek = 0; S.peekIn = 2.5 }
  const press = () => { if (S.name === 'aim') { if (S.kind && S.t > .25) { S.hold = true; S.hop = 1 } } else if (S.name === 'run') jump(); else if (S.name === 'end' && S.t > .8) fresh() }
  const jump = () => { const was = run.ground; if (!run.jump()) return; const b = flock[S.kind]; b.beat(); play('flap', was ? .7 : 1) }
  const release = () => { if (S.name !== 'aim' || !S.hold) return; S.hold = false; stop('stretch'); if (S.draw > .12) fire() }
  const ray = new THREE.Raycaster(), move = (x, y) => { S.mx = x; S.my = y }, tap = () => { if (S.name !== 'aim' || S.hold) return false; ray.setFromCamera({ x: S.mx, y: S.my }, cam); for (const k of ORDER) { const b = flock[k]; if (k === S.kind) continue; if (ray.ray.distanceToPoint(b.position) < .24) { pick(k); return true } } return false }
  const key = k => { if (k === 'r') return fresh(); if (k === 'v') { try { Promise.resolve(ctx.go('village')).catch(() => ctx.go('slide')) } catch { } return } const i = +k - 1; if (ORDER[i]) pick(ORDER[i]); if (k === 'a' || k === 'arrowleft') S.keys = -1; if (k === 'd' || k === 'arrowright') S.keys = 1; if (k === ' ') { if (S.name === 'aim' && S.kind) { S.hold = true; S.hop = 1 } else press() } }
  const keyup = k => { if ((k === 'a' || k === 'arrowleft') && S.keys < 0 || (k === 'd' || k === 'arrowright') && S.keys > 0) S.keys = 0; if (k === ' ') release() }
  const steer = () => S.auto ? T.bot(run) : S.keys || clamp(Math.sign(S.mx) * Math.max(0, Math.abs(S.mx) - .03) * 2.2, -1, 1)

  // what happened on the way down
  const tell = e => { const b = flock[S.kind], p = b.position
    if (e.type === 'jump') { for (let i = 0; i < 8; i++) P.puff(p, vel, R() - .5, .45, .5); P.spray(p, vel, 0, 120) }
    if (e.type === 'flap') { play('wind', .5); F.feathers(S.kind, 3, p.x, p.y, p.z, 2, .34) }
    if (e.type === 'land') { const k = Math.min(1, e.f / 5); P.spray(p, vel, 1, 1400 * k, 1.25); P.spray(p, vel, -1, 1400 * k, 1.25); for (let i = 0; i < 30 * k; i++) P.puff(p, vel, (i % 2 ? 1 : -1) * (.6 + R() * 2), .42, .45 + R() * .35); play('snow', k); S.squash = .8 * k; S.shake = Math.max(S.shake, .35 * k) }
    if (e.type === 'hit') { play('oof', 1, S.kind); play(e.kind === 'rock' ? 'stone' : 'wood', .8); F.feathers(S.kind, 7, p.x, p.y, p.z, 3, .34); P.spray(p, vel, 1, 900, 1.2); P.spray(p, vel, -1, 900, 1.2); for (let i = 0; i < 3; i++) P.puff(p, vel, R() - .5, .22, .3);   /* loose grains, no ball of smoke */ S.slowT = .4; S.shake = .9; S.wob = 1; b.say(.5) }
    if (e.type === 'wall') { P.spray(p, vel, -Math.sign(run.u), 700, 1.1); for (let i = 0; i < 3; i++) P.puff(p, vel, -Math.sign(run.u), .22, .3) }
    if (e.type === 'smash') { P.smash(e.o, vel); S.shake = Math.max(S.shake, .6); if (e.kind === 'glass' || e.kind === 'planks') S.slowT = .22 }
    if (e.type === 'bell') { P.ring(e.n, vel); play('bell', 1, e.n % 3); b.say(.5); S.got = .5 }
    if (e.type === 'splash') { play('wind', 1); play('oof', 1, S.kind); for (let i = 0; i < 12; i++) P.puff(p, vel, R() * 2 - 1, .6, .8) }
    if (e.type === 'back') { for (let i = 0; i < 6; i++) P.puff(p, vel, R() * 2 - 1, .5, .6); b.ruffle() }
    if (e.type === 'finish') crash() }
  const crash = () => { S.name = 'crash'; S.t = 0; S.ct = 0; S.time = run.t; const b = flock[S.kind], u = clamp(run.u, -1.4, 1.4), h = clamp(run.y - HOME.y, .5, 2.4); sim.launch(S.kind, [u, h, 1.5], [-u * 3.5, 2.6 - (h - 1.4), -17]); side = u > 0 ? 1 : -1; glide(0); hud.say(''); b.say(1); play('whee', 1, S.kind) }
  // the bird hits: the whole thing gets one good shove, so it all comes down
  const shove = () => { smashed = true; const c = sim.bird.body.translation(); for (const p of sim.pieces) { if (!p.alive || p.fixed) continue; const q = p.body.translation(), x = q.x - c.x, y = q.y - c.y, z = q.z - c.z, l = Math.hypot(x, y, z), k = Math.min(p.mass * 5, 210) * Math.max(.15, 1 - l / 3.4); p.body.applyImpulse({ x: x / (l || 1) * k * .7 + (R() - .5) * k * .4, y: k * (.15 + .25 * R()), z: -k * (.45 + .4 * R()) }, true) }
    S.freeze = .08; S.shake = 1; S.slowT = 1.3; const w = U.set(c.x, c.y, c.z).add(HOME); F.feathers(S.kind, 30, w.x, w.y, w.z, 7); for (let i = 0; i < 24; i++) P.puff(w, W.set(0, 0, -4), R() * 4 - 2, .55, 1.3); P.spray(w, W.set(0, 2, -5), 1, 500, 2); play('oof', 1, S.kind); play('crack', 1); play('bell', 1, 0) }

  const collapse = dt => { acc += dt; let n = 0; while (acc >= SDT && n++ < 10) { sim.step(); acc -= SDT } if (n > 9) acc = 0; for (const e of sim.events.splice(0)) F.burst({ ...e, x: e.x + HOME.x, y: e.y + HOME.y, z: e.z + HOME.z }, cam.position); sync() }

  const others = dt => ORDER.forEach((k, i) => { const b = flock[k]; if (k === S.kind) return
    // past half way the others are flown on ahead, to wait by the tower
    if (run && run.s > 230 && !b.cheerAt) { b.cheerAt = true; b.back = undefined; b.position.copy(CHEER[i]); b.position.y += b.mid - b.foot; b.rotation.set(0, Math.atan2(-b.position.x, 6), 0) }
    if (b.cheerAt) { if (run.s < T.TOWER - 110) return; b.live(dt, S.name === 'crash' || S.name === 'end' ? 'cheer' : 'sit', { look: flock[S.kind]?.position, stare: true }); return }
    if (b.back !== undefined && b.back < 1) { b.back = Math.min(1, b.back + dt * 2.2); b.position.lerpVectors(b.from, V.copy(b.seat).setY(b.mid - b.foot), b.back); b.position.y += Math.sin(Math.PI * b.back) * .3; b.live(dt, 'fly', { flap: 1 }); b.rotation.y *= 1 - near(6, dt) }
    else { if (run && run.s > 40) return; const busy = S.name !== 'aim', want = busy ? Math.PI : Math.atan2(-b.seat.x * .55, 3.2); b.rotation.y += (want - b.rotation.y) * near(4, dt); b.position.y = b.mid - b.foot; b.live(dt, busy && S.t < 4 ? 'cheer' : 'sit', { look: busy ? flock[S.kind].position : S.draw > .1 ? flock[S.kind]?.position : cam.position, stare: busy }); if (R() < dt * .05) b.ruffle(); else if (R() < dt * .06 && !busy) { b.say(.5); play('grumble', .3, k) } } })

  const aim = dt => { S.draw = S.hold ? Math.min(1, S.draw + dt / 1.0) : Math.max(0, S.draw - dt * 5); const e = S.draw * S.draw * (3 - 2 * S.draw)
    S.yaw += (-S.mx * .18 - S.yaw) * near(6, dt); cp.set(Math.sin(S.yaw) * 3.8, 1.72 + .06 * e + Math.sin(S.clock * 1.3) * .004, START + Math.cos(S.yaw) * 3.8); const k = S.t < 1.2 ? near(4, dt) : near(9, dt); cam.position.lerp(cp, S.still ? 1 : k); lk.lerp(W.set(-Math.sin(S.yaw) * 20, -3.1 + S.my * 1.2, START - 20), S.still ? 1 : k); cam.up.set(0, 1, 0); cam.lookAt(lk); cam.fov += (46 - 3 * e - cam.fov) * near(8, dt)
    sl.rotation.y += (-S.mx * .22 - sl.rotation.y) * near(10, dt); pull.lerpVectors(REST, W.set(0, .20, .46), e); const sh = S.draw ** 3 * .0022; pull.x += Math.sin(S.clock * 47) * sh; pull.y += Math.sin(S.clock * 53) * sh; sl.pull(pull); if (S.hold && Math.floor(S.draw * 14) !== S.cr) { S.cr = Math.floor(S.draw * 14); if (S.cr <= 1) play('stretch', .8) }
    if (!S.kind) return; const b = flock[S.kind]; S.hop = Math.min(1, S.hop + dt * 2.4); const h = S.hop * S.hop * (3 - 2 * S.hop), s = seat(); s.y += .02; target.set(sl.position.x - Math.sin(sl.rotation.y) * 9, -.5, START - 9)
    if (S.hop < 1) { b.position.lerpVectors(b.from, s, h); b.position.y += Math.sin(Math.PI * S.hop) * .45; b.live(dt, 'fly', { flap: 1 }) } else { b.position.copy(s); b.live(dt, 'tense', { pull: S.draw, look: S.draw > .1 ? target : cam.position, stare: S.draw < .1 && S.t < 2 }) }
    const face = S.draw > .05 || S.hold ? Math.PI : 0; b.turn = (b.turn ?? 0) + (face - (b.turn ?? 0)) * near(7, dt); b.rotation.set(.12 * S.draw, b.turn + sl.rotation.y, 0, 'YXZ') }

  // the bird on the snow and the camera behind it
  const ride = (dt, wdt) => { const b = flock[S.kind], x = steer(); acc += wdt; let n = 0; while (acc >= T.DT && n++ < 12 && S.name === 'run') { run.step(x); acc -= T.DT; for (const e of run.events.splice(0)) tell(e) } if (n > 11) acc = 0; if (S.name !== 'run') return
    const s = run.s, u = run.u, slope = T.dxc(s); S.time = run.t; vel.set(slope * run.vs + run.vu, run.ground ? run.gsy : run.vy, -run.vs)
    const low = b.mid - b.foot; world(s, u, run.y, bp); bp.x = T.xc(s) + u; b.position.copy(bp); b.position.y += low * (b.kind === 'penguin' ? .62 : .8)
    S.squash = Math.max(0, S.squash - wdt * 3); S.wob = Math.max(0, S.wob - wdt * 1.4)
    const yaw = Math.atan2(vel.x, vel.z) - x * .28, pitch = clamp(Math.atan2(-vel.y, Math.hypot(vel.x, vel.z)), -.5, .6), bank = run.ground ? clamp((T.profile(s, u + .1) - T.profile(s, u - .1)) * 5, -.9, .9) : 0
    b.rot = b.rot ?? { y: yaw, p: pitch, r: 0 }; if (S.t < .05) { b.rot.y = Math.PI; b.rot.p = 0; b.rot.r = 0 } let dy = yaw - b.rot.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.rot.y += dy * near(12, wdt); b.rot.p += (pitch - b.rot.p) * near(8, wdt); b.rot.r += (bank * .7 + x * .22 - b.rot.r) * near(9, wdt)
    b.rotation.set(b.rot.p + Math.sin(S.wob * 17) * S.wob * .3, b.rot.y + Math.sin(S.wob * 13) * S.wob * .7, b.rot.r + Math.sin(S.wob * 21) * S.wob * .5, 'YXZ')
    const bumpy = run.ground && !run.fall ? (1 - T.ice(s) * .85) * (s < T.WOOD ? .35 : 1) * sm(1, 8, run.speed) : 0; S.bumpy = (S.bumpy ?? 0) + (bumpy - (S.bumpy ?? 0)) * near(10, wdt)
    b.position.y += S.bumpy * .009 * (Math.sin(s * 2.7) + .7 * Math.sin(s * 6.3 + 1) + .5 * Math.sin(s * 12.1 + 2)); b.rotation.x -= S.bumpy * .035 * (Math.cos(s * 2.7) + .9 * Math.cos(s * 6.3 + 1) + .6 * Math.cos(s * 12.1 + 2)); b.rotation.z += S.bumpy * .035 * (Math.sin(s * 4.1 + u * 5) + .5 * Math.sin(s * 9.7))
    if (run.ground) b.live(wdt, 'slide', { speed: 1, push: b.kind === 'penguin' && s > 0 ? sm(8.5, 5.5, run.speed) : 0, wind: sm(5, 13, run.speed), lean: x, brake: 0, squash: S.squash, pitch: b.kind === 'penguin' ? .9 : .3 }); else b.live(wdt, s < 4 || run.flaps && run.air < .5 ? 'fly' : 'glide', { flap: run.flaps ? 1 : .35, lean: x * .6 })
    // the trace and the snow it throws
    P.keepClear(b.position)
    const drift = sm(1.0, 2.1, Math.abs(u)); P.mark(s, u, run.ground && !run.fall && T.ice(s) < .5, b.kind === 'penguin' ? .125 : b.kind === 'goose' ? .13 : .095, .34 + .66 * Math.max(drift, sm(.35, 1, Math.abs(x)) * .7, S.squash))
    // little from the worn run, a sheet of it from the loose snow on the banks and wherever the bird digs in to turn
    if (run.ground && !run.fall) { const carve = Math.min(1.6, Math.abs(run.vu) * .3 + Math.abs(x) * .8), away = -Math.sign(run.vu || x) * Math.min(1, carve * 1.3), wooden = s < T.WOOD || s > T.BRIDGE[0] - 1 && s < T.BRIDGE[1] + 1, loose = (wooden ? .04 : .3 + .7 * drift) * (1 - T.ice(s) * .8), fast = sm(3, 13, run.speed), front = bp.clone().addScaledVector(U.copy(vel).normalize(), .06).setY(bp.y + .02)
      sprayed += wdt * loose * (1200 + 9000 * fast * (.5 + drift) + 11000 * carve * fast); P.spray(front, vel, away, sprayed, .45 + .5 * carve + .4 * drift); sprayed %= 1
      puffed += wdt * loose * (10 + 70 * fast * (.3 + drift) + 90 * carve * fast); while (puffed >= 1) { puffed--; const e = R() < .5 + away * .4 ? 1 : -1; P.puff(front, vel, e * (.5 + carve * R()), .22 + .25 * carve, .28 + .3 * fast * (.5 + carve)) } }
    glide(run.ground ? clamp(run.speed / 11, 0, 1) : 0)
    // camera: behind and a little above, looking into the bend
    const ax = T.xc(s + 6) - T.xc(s); U.set(vel.x, 0, vel.z).normalize().multiplyScalar(.5).add(W.set(ax, 0, -6).normalize().multiplyScalar(.5)).normalize(); fwd.lerp(U, near(5, dt)).normalize()
    let jumpNear = 0; for (const [l] of T.KICKERS) if (l - s > 0 && l - s < 9) jumpNear = 1; S.low = (S.low ?? 0) + (jumpNear - (S.low ?? 0)) * near(3, dt)
    // the two big jumps: time slows and the camera swings round to the shouting face, and is back before it lands
    for (const k of [1, 5]) if (!S.shown.has(k) && !run.ground && !run.fall && s > T.KICKERS[k][0] + .1 && s < T.KICKERS[k][0] + 2.5) { S.shown.add(k); S.cine = 0; S.side = u > 0 ? -1 : 1; b.say(.55); play('whee', 1, S.kind) }
    if (S.cine >= 0) { S.cine += dt; if (run.ground && S.cine < .55) S.cine = .55; if (S.cine > .85) S.cine = -1 }
    const swing = S.cine < 0 ? 0 : sm(0, .26, S.cine) * (1 - sm(.55, .83, S.cine))
    cp.copy(fwd).multiplyScalar(-1.16 - .035 * Math.max(0, run.speed - 6)); cp.y = .54 - .10 * S.low; off.lerp(cp, near(S.t < 1 ? 3 + S.t * 6 : 8, dt)); rel += (run.y - T.Y(s) - rel) * near(run.ground ? 9 : 4, dt)
    cam.position.set(bp.x + off.x, T.Y(s) + rel + off.y + .12, bp.z + off.z); const cs = -cam.position.z, cu = cam.position.x - T.xc(cs); const lim = 2.7; if (cs > 0 && Math.abs(cu) > lim) cam.position.x = T.xc(cs) + Math.sign(cu) * lim; cam.position.y = Math.max(cam.position.y, ground(cs, cam.position.x - wx(cs, 0)) + .42)
    for (const o of T.OBSTACLES) { const ox = T.xc(o.s) + o.u, dx = cam.position.x - ox, dz = cam.position.z + o.s, d = Math.hypot(dx, dz), m = o.kind === 'tree' ? .4 + .3 * o.tall : o.r + .25; if (d < m && d > .01 && cam.position.y < T.surf(o.s, o.u) + (o.tall ?? o.r * 2)) { cam.position.x = ox + dx / d * m; cam.position.z = -o.s + dz / d * m } }
    const ls = s + 5.5; lk.set(T.xc(ls) + u * .45 + fwd.x * 1.2, T.Y(ls) + rel * .7 + .12, -ls); cam.up.set(clamp(-T.ddxc(s + 1) * 2.2 - x * .045, -.14, .14), 1, 0).normalize(); if (swing > 0) { // round the bird to its front quarter, a little closer
      V.copy(cam.position).sub(b.position); const h = Math.hypot(V.x, V.z), a = Math.atan2(V.x, V.z) + S.side * 2.55 * swing, r = h + (1.02 - h) * swing
      cam.position.set(b.position.x + Math.sin(a) * r, b.position.y + V.y + (.16 - V.y) * swing, b.position.z + Math.cos(a) * r); const cs2 = -cam.position.z; cam.position.y = Math.max(cam.position.y, ground(cs2, cam.position.x - wx(cs2, 0)) + .2)
      lk.lerp(W.copy(b.position).setY(b.position.y + .05), Math.min(1, swing * 1.25)); cam.up.lerp(W.set(0, 1, 0), swing).normalize() }
    cam.lookAt(lk); cam.fov += (62 + 14 * sm(6, 13, run.speed) - cam.fov) * near(3, dt)
    // now and then, and all through the slow motion, the head turns to whoever is watching
    if ((S.peekIn -= wdt) < 0 && run.ground) { S.peekIn = 3.5 + R() * 3.5; S.peek = 1.25; S.over = R() < .6 ? 2.6 : 1.4; S.way = R() < .5 ? -1 : 1 }
    S.peek = Math.max(0, S.peek - wdt)
    const glance = sm(0, .3, S.peek) * sm(1.25, .95, S.peek)
    let turn = 0, amount = 0
    if (swing > 0) { V.copy(cam.position).sub(b.position); const a = Math.atan2(V.x, V.z) - b.rotation.y; turn = clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.7, 1.7); amount = swing } else if (glance > 0) { turn = S.way * S.over; amount = glance }
    // the whole body skews a little with it
    if (amount > 0) b.rotation.y += turn * .2 * amount
    // turned about the upright, however far the body leans, so a bird on its belly can still look back
    if (amount > 0) for (const [o, share] of [[b.bones.neck, .4], [b.bones.head, .6]]) { o.parent.updateWorldMatrix(true, false); V.set(0, 1, 0).applyQuaternion(Qa.setFromRotationMatrix(o.parent.matrixWorld).invert()); o.quaternion.premultiply(Qa.setFromAxisAngle(V, turn * share * amount))
      // and lifted, so it looks over the shoulder and not under it
      if (run.ground) o.rotateX(-(b.kind === 'penguin' ? .9 : .2) * amount) }
    // loose snow and planks shake the camera, more at speed
    const rough = .0032 * sm(5, 13, run.speed) * (run.ground && !run.fall ? (s < T.WOOD ? 1.5 : (1 + 1.3 * sm(1.3, 2.3, Math.abs(u))) * (1 - .8 * T.ice(s))) : 0)
    cam.rotateX((Math.sin(S.clock * 67) + .6 * Math.sin(S.clock * 29 + s * 3)) * rough * .6); cam.rotateZ((Math.sin(S.clock * 41 + 1) + .5 * Math.sin(s * 5.3)) * rough * .5) }

  const watch = (dt, wdt) => { const b = sim.bird, m = flock[S.kind]; if (S.freeze > 0) S.freeze -= dt; else collapse(wdt)
    const c = b.body.translation(), v = b.body.linvel(); S.ct += dt; const up = S.ct > 3.2 && smashed; if (up) { const k = Math.min(1, (S.ct - 3.2) * 1.6), e = k * k * (3 - 2 * k); m.position.set(c.x, Math.max(c.y, .2), c.z).add(HOME).lerp(W.set(HOME.x + side * .55, HOME.y + m.mid - m.foot, HOME.z + 2.3), e); m.position.y += Math.sin(Math.PI * k) * .9; m.rotation.set(0, Math.atan2(cam.position.x - m.position.x, cam.position.z - m.position.z), 0); m.live(wdt, k < 1 ? 'fly' : 'cheer', { flap: 1 }) } else m.position.set(c.x, c.y, c.z).add(HOME); if (up) { } else if (!smashed) { m.lookAt(V.set(v.x, v.y, v.z).add(m.position)); m.live(wdt, 'fly', { flap: 1 }); if (b.hit !== null || c.z < .45) shove() } else { m.quaternion.slerp(V4.copy(b.body.rotation()), .12); m.position.y = Math.max(m.position.y, HOME.y + m.mid * .7); m.live(wdt, 'limp', { since: S.t * .8 }) }
    P.mark(0, 0, false)
    if (!smashed) { cp.copy(m.position); cp.x += side * .5; cp.y += .55; cp.z += 2.1; cam.position.lerp(cp, near(6, dt)); lk.lerp(V.copy(HOME).setY(HOME.y + 1.6), near(5, dt)); cam.fov += (58 - cam.fov) * near(4, dt) }
    else { const a = side * (.5 + Math.min(S.ct, 6) * .035); cp.set(HOME.x + Math.sin(a) * 6.6, HOME.y + 1.9, HOME.z + Math.cos(a) * 6.6); cam.position.lerp(cp, near(2.4, dt)); lk.lerp(V.copy(HOME).setY(HOME.y + 1.25), near(4, dt)); cam.fov += (50 - cam.fov) * near(3, dt) }
    cam.up.set(0, 1, 0); cam.lookAt(lk)
    if (S.name === 'crash' && S.t > 4.6) { S.name = 'end'; S.t = 0; hud.say(`${run.bells} of 12 bells in ${S.time.toFixed(1)} s. Click to go again`); [1, 0, 2, 1].forEach((n, i) => setTimeout(() => play('bell', .7, n), i * 170)) } }
  const V4 = new THREE.Quaternion()

  const step = dt => { S.clock += dt; S.t += dt; wind(S.clock); S.slowT = Math.max(0, S.slowT - dt); S.slow += ((S.cine >= 0 && S.cine < .6 && S.name === 'run' ? .3 : S.slowT > 0 ? (S.name === 'crash' ? .25 : .45) : 1) - S.slow) * near(14, dt); const wdt = dt * S.slow
    if (S.helping && S.name === 'run' && S.time > 4) { S.helping = false; hud.say('') }
    if (S.name === 'aim') aim(dt); else { pv.addScaledVector(V.subVectors(REST, pull), 900 * dt).multiplyScalar(Math.exp(-9 * dt)); pull.addScaledVector(pv, Math.min(dt, .016)); sl.pull(pull); if (S.name === 'run') ride(dt, wdt); else watch(dt, wdt) }
    others(wdt); if (S.shake > .002) { const a = S.shake ** 2 * .025; cam.rotateX(Math.sin(S.clock * 71) * a); cam.rotateY(Math.sin(S.clock * 59 + 1) * a); cam.rotateZ(Math.sin(S.clock * 43 + 2) * a * .7); S.shake *= Math.exp(-dt * 4) }
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); for (const k of ORDER) { const b = flock[k]; V.copy(b.position); if (k === S.kind) V.set(0, .30, START + .25); else V.y = -.03; V.project(cam); hud.place(k, V.x, V.y, S.name === 'aim' && !S.hold && b.visible && S.t > .7) }
    P.update(wdt, S.clock, cam, renderer.domElement.height); F.step(S.freeze > 0 ? 0 : wdt, cam); hud.aim(S.name === 'aim', S.mx, S.my); meter() }
  const draw = () => { tempo(S.slow); frame({ renderer, px, far, scene, dust: ds, cl: F.cl, cam, t: S.clock, base: -120, sea: 0, exp: .84, blur: S.name === 'run' ? .034 * sm(6.5, 13.5, run.speed) : 0 }) }
  return { S, cam, scene, far, P, F, step, draw, press, release, move, tap, key, keyup, pick, fresh, fire, get run() { return run }, get sim() { return sim }, enter() { hud.show('slide', ORDER); ambience('peaks'); fresh() }, leave() { glide(0); stop('stretch') } }
}
