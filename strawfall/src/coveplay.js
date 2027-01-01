// The cove: you wake up in it, waddle, talk, and fly the only way a penguin can. Our own place, our own birds.
import { slim, ready } from './cove_kit.js'
import * as THREE from 'three'
import { look } from './look.js'
import { sling } from './flock.js'
import { range } from './range.js'
import { fx } from './fx.js'
import { wind } from './nature.js'
import { frame } from './frame.js'
import { play, stop, tempo, glide, flow, line, lines, music, ambience } from './sound.js'
import { covescene } from './covescene.js'
import { covesim } from './covesim.js'
import { player, WINDS, WIDE } from './covefly.js'
import { covebody } from './covebody.js'
import { covebirds } from './covebirds.js'
import { covetalk } from './covetalk.js'
import { coverooms } from './coverooms.js'
import { covetouch } from './covetouch.js'
import { covestory } from './covestory.js'
import { LINES, CAST } from './covelines.js'
import * as P from './coveplan.js'

const cl = P.cl, near = (k, dt) => 1 - Math.exp(-k * dt), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), $ = s => document.querySelector(s)
const CSS = `body[data-mode=village] #birds,body[data-mode=village] #chain{display:none}body[data-mode=village] #say{top:7%;bottom:auto;left:50%;right:auto;transform:translateX(-50%);white-space:nowrap;padding:7px 16px 8px;border-radius:12px;background:#15110ca8;text-shadow:none}
body[data-mode=village] #say:empty{display:none}#film{position:fixed;inset:0;pointer-events:none;display:none}body[data-mode=village] #film{display:block}body.scene #bells{opacity:0}#bells{transition:opacity .4s}#film .bar{position:absolute;left:0;right:0;height:11vh;background:#000}#film .bar.t{top:0;transform:translateY(-100%)}#film .bar.b{bottom:0;transform:translateY(100%)}
#film .lid{position:absolute;left:-20%;right:-20%;height:75%;background:#080504;box-shadow:0 0 60px 40px #080504}#film .lid.t{top:0;border-radius:0 0 50% 50%/0 0 34% 34%}#film .lid.b{bottom:0;border-radius:50% 50% 0 0/34% 34% 0 0}
#sub{position:absolute;left:0;right:0;bottom:14%;text-align:center;font-size:22px;opacity:0;transition:opacity .18s}#sub span{display:inline-block;max-width:760px;padding:8px 18px 10px;border-radius:14px;background:#15110cb8;text-shadow:none}#sub b{display:block;font-size:14px;color:#f2b84a;font-weight:650}
#opts{position:absolute;left:0;right:0;bottom:5%;display:flex;gap:10px;justify-content:center}#opts button{all:unset;pointer-events:auto;cursor:pointer;padding:8px 15px 9px;border-radius:12px;background:#15110cd0;font-size:16px}#opts button:hover{background:#3a2c1ae8}#opts i{font-style:normal;color:#f2b84a;font-weight:700;margin-right:8px}
#guide{position:absolute;left:50%;bottom:11%;transform:translateX(-50%);display:flex;align-items:center;gap:14px;padding:10px 22px 10px 18px;border-radius:16px;background:#15110cd0;font-size:21px;white-space:nowrap;opacity:0;transition:opacity .25s}#guide.on{opacity:1}#guide .click .b{animation:gb 1s steps(2,jump-none) infinite}@keyframes gb{50%{fill:transparent}}
#wake{position:absolute;inset:0;display:grid;place-items:center;font-size:22px;background:#080504;transition:opacity .5s}`

export default async function coveplay({ renderer, px, hud, still, go }) {
  const q = new URLSearchParams(location.search), scene = new THREE.Scene(), ds = new THREE.Scene(), cam = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, .03, 190); cam.rotation.order = 'YXZ'; scene.add(cam)
  const css = document.createElement('style'); css.textContent = CSS; document.head.appendChild(css); const film = document.createElement('div'); film.id = 'film'; film.innerHTML = '<div class="lid t"></div><div class="lid b"></div><div class="bar t"></div><div class="bar b"></div><div id="sub"><span><b></b><em style="font-style:normal"></em></span></div><div id="opts"></div>'; document.body.insertBefore(film, $('#hud'))
  const L = await look(), seed = still ? 7 : 1 + Math.floor(Math.random() * 1e6)
  const [world, body, sim, F, pool] = await Promise.all([covescene(renderer, scene, L), covebody(cam, scene), covesim({ seed }), fx(scene, ds, (x, z) => Math.max(P.SEA, P.height(x, z))), Promise.all(Array.from({ length: 9 }, sling))])
  const far = world.far ?? await range(renderer, scene, { split: 9, reach: 60 }), me = player(sim, { seed }), birds = await covebirds({ seed, per: 3 }); scene.add(birds.scene)
  const rooms = await coverooms({ scene, L, homes: world.homes }), touch = await covetouch({ renderer, scene })
  me.soften = (x, z) => ({ sand: .88, wet: .95, snow: .7 })[touch.kind(x, z)] ?? 1
  F.cl.U.uFlat.value = 0; F.cl.U.near.value = cam.near; F.cl.U.far.value = cam.far
  const say = id => { const w = LINES[id].who, b = birds.birds.find(b => b.kind === w && b.name === CAST[w].name); let v = 1, pan = 0; if (b) { V.set(b.p.x, b.p.y, b.p.z).applyMatrix4(cam.matrixWorldInverse); const d = V.length(); v = cl(1.25 / (1 + (d / 9) ** 2), .4, 1); pan = cl(V.x / (d + .5), -1, 1) * .6 } return line(id, v, pan) }
  const talk = covetalk({ say, birds }), story = covestory({ birds, talk })
  // small slings: one shared shape, and from 4 m on a light one
  await ready; const FORK = pool[0].children[0], LITE = slim(FORK.geometry, 2600); FORK.near = FORK.geometry; for (const s of pool) { const m = s.children[0]; if (m !== FORK) { m.geometry.dispose(); m.geometry = FORK.near; m.material = FORK.material } m.frustumCulled = true; s.fork = m; s.scale.setScalar(1.75); s.visible = false; scene.add(s) }
  // the path your shot will take, and a ring where you will come down
  const NDOT = 56, glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 2.3), transparent: true, opacity: .8, depthWrite: false }), dots = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), glow, NDOT); dots.frustumCulled = false; dots.count = 0; scene.add(dots)
  const ring = new THREE.Group(), amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.4, .25), transparent: true, opacity: .85, depthWrite: false, depthTest: false }); { const g = new THREE.TorusGeometry(1, .09, 8, 48); g.rotateX(Math.PI / 2); ring.add(new THREE.Mesh(g, amber)); const i = new THREE.TorusGeometry(.45, .07, 6, 32); i.rotateX(Math.PI / 2); ring.add(new THREE.Mesh(i, glow)); ring.visible = false; scene.add(ring) }
  let pathKey = '', path = []
  // until the first flight the nearest sling calls you: a red ribbon on its fork, a small light bobbing over it
  const HOMEAT = world.homes.map(h => h.matrix.clone())
  const flag = new THREE.Group(); { const g = new THREE.PlaneGeometry(.5, .06, 14, 1); g.translate(.25, 0, 0); const rib = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xc8231a, roughness: .7, side: THREE.DoubleSide, emissive: 0x3a0503 })); rib.position.set(.13, .55, 0); rib.frustumCulled = false; rib.castShadow = true; const orb = new THREE.Mesh(new THREE.SphereGeometry(.032, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 4.6, 1.6) })); flag.add(rib, orb); flag.rib = rib; flag.orb = orb; flag.visible = false; scene.add(flag) }
  const flutter = (s, t) => { flag.visible = !!s; if (!s) return; flag.position.set(s.x, s.y, s.z); const P_ = flag.rib.geometry.attributes.position; for (let i = 0; i < P_.count; i++) { const x = P_.getX(i), top = i < P_.count / 2 ? 1 : -1, k = x / .5; P_.setY(i, top * .03 * (1 - .5 * k) - k * k * .12 + Math.sin(x * 17 - t * 9) * .035 * k); P_.setZ(i, Math.sin(x * 13 - t * 7) * .07 * k) } P_.needsUpdate = true; flag.rib.geometry.computeVertexNormals(); flag.orb.position.set(0, 1.02 + Math.sin(t * 2.6) * .07, 0); flag.orb.scale.setScalar(1 + .15 * Math.sin(t * 5.2)) }

  // ---- how a sling works, shown once, a step at a time
  const KEEP = 'strawfall.slung', seen = () => { try { return !!localStorage.getItem(KEEP) } catch { return false } }, mouse = how => `<svg width="34" height="46" viewBox="0 0 34 46" class="m ${how}"><rect x="5" y="6" width="24" height="36" rx="12" fill="none" stroke="#f4ead6" stroke-width="2.2"/><path class="b" d="M6.5 20v-2c0-6 4.5-10.5 9.5-10.5V20z" fill="#f2b84a"/><path d="M17 7v13M6 20.5h22" stroke="#f4ead6" stroke-width="1.6"/>${how === 'move' ? '<path d="M3 26l-3 3 3 3M31 26l3 3-3 3M14 3l3-3 3 3" fill="none" stroke="#f2b84a" stroke-width="2"/>' : how === 'up' ? '<path d="M11 5l6-5 6 5" fill="none" stroke="#f2b84a" stroke-width="2.4"/>' : ''}</svg>`
  const STEPS = { climb: ['click', 'Click: climb in'], pull: ['hold', 'Hold the button: pull back'], aim: ['move', 'Move the mouse: aim'], go: ['up', 'Let go!'] }
  const guide = document.createElement('div'); guide.id = 'guide'; film.appendChild(guide)
  const teach = real => { const moved = Math.abs(S.yaw - (S.gy ?? S.yaw)) + Math.abs(S.pitch - (S.gp ?? S.pitch)); S.gy = S.yaw; S.gp = S.pitch
    const sling = me.mode === 'sling'; S.still = sling && moved < .002 && !S.hold ? (S.still || 0) + real : sling && S.still > 6 && !S.hold ? S.still : 0; S.aimed = S.hold ? (S.aimed || 0) + moved : 0
    const on = S.over && !talk.now && (!S.slung || S.still > 6), k = !on ? '' : sling ? !S.hold ? 'pull' : S.aimed < .12 || me.pull < .3 ? 'aim' : 'go' : me.mode === 'walk' && S.sling ? 'climb' : ''
    if (k !== S.teach) { S.teach = k; guide.innerHTML = k ? mouse(STEPS[k][0]) + `<span>${STEPS[k][1]}</span>` : ''; guide.className = k ? 'on' : '' } }

  const S = { clock: 0, yaw: P.START.yaw, pitch: 0, mx: 0, my: 0, hold: false, drag: false, slow: 1, slowFor: 0, shake: 0, lids: 1, blink: 0, wink: 3, exp: 1.22, focus: 8, tear: 0, cine: false, base: null, slung: seen(), bars: 0, fov: 64, roll: 0, bells: 0, told: null, sub: null, opts: null, awake: still || q.has('awake'), began: false, over: null, hint: 0, blur: 0, me }
  const canvas = renderer.domElement, locked = () => document.pointerLockElement === canvas, keys = { fwd: 0, back: 0, left: 0, right: 0, jump: 0, run: 0, dive: 0 }, MAP = { w: 'fwd', arrowup: 'fwd', s: 'back', arrowdown: 'back', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right', shift: 'run', ' ': 'jump' }
  const turnBy = (x, y) => { S.yaw -= x; S.pitch = cl(S.pitch + y, -1.25, 1.2) }, onMouse = e => { if (locked()) { const k = S.hold ? .0014 : .0022; turnBy(e.movementX * k, -e.movementY * k) } }
  const tell = t => { if (t !== S.told) { S.told = t; hud.say(t) } }
  const subtitle = n => { const key = n?.text ? n.who + n.text : null; if (key !== S.sub) { S.sub = key; if (key) { $('#sub b').textContent = n.who; $('#sub em').textContent = n.text } $('#sub').style.opacity = key ? 1 : 0 }
    const o = n?.options?.length ? n.options.join('|') : null; if (o !== S.opts) { S.opts = o; $('#opts').innerHTML = o ? n.options.map((t, i) => `<button data-i="${i}"><i>${i + 1}</i>${t}</button>`).join('') : ''; for (const b of document.querySelectorAll('#opts button')) b.onpointerdown = e => { e.stopPropagation(); talk.choose(+b.dataset.i) } } }

  // ---- what happens, heard, seen and felt
  const slowly = (k, t, cine = true) => { S.slow = Math.min(S.slow, k); S.slowFor = t; S.cine = cine }, on = {
    launch({ big }) { stop('stretch'); play('snap'); if (big) { play('creak', .8); S.twang = S.clock; if (S.bells >= 3) S.away = S.clock + 1.5 } play('whee', 1, 'penguin'); play('wind', .9); S.fov += 12; S.shake = .5; S.flew = S.clock; S.apex = false; slowly(.45, .5, false); S.slung = true; try { localStorage.setItem(KEEP, '1') } catch {} },
    land({ speed = 0 }) { if (speed > 5) play('oof', cl(speed / 9, .3, 1), 'penguin'); S.shake = Math.max(S.shake, cl(speed / 14, 0, .8)); touch.land({ x: me.p.x, y: me.p.y, z: me.p.z, speed }); if (speed > 8) S.blink = 1 },
    step(e) { touch.foot({ x: e.x - Math.sin(e.yaw) * .05, y: e.y, z: e.z - Math.cos(e.yaw) * .05, yaw: e.yaw, side: e.side, power: e.power * 1.3 }) },
    hit({ what, speed = 0 }) { const k = cl(speed / 14, .2, 1); play(what === 'house' ? 'twigs' : what === 'tower' ? 'crack' : what === 'rock' ? 'stone' : 'flap', k); if (speed > 7) { play('oof', k, 'penguin'); slowly(.3, .5); S.blink = 1; F.feathers('penguin', 6, me.p.x, me.p.y + .2, me.p.z, 2) } S.shake = Math.max(S.shake, k) },
    near() { play('flap', .7); play('wind', .6) }, splash({ speed = 0 }) { play('splash', cl(speed / 8, .3, 1.2)); world.sea.splash(me.p.x, me.p.z, cl(speed / 10, .2, 1.4)); if (speed > 5) S.blink = 1 },
    slide() { play('whee', .7, 'penguin') }, flume() { play('whee', 1, 'penguin') }, call() { play('honk', .4); play('drop', 1) },
    bell({ i = 0 }) { play('bell', 1, i); S.bells++; hud.bells(S.bells); slowly(.35, .8) }, all() { play('cheer', 1); setTimeout(() => play('cheer', .8), 2600); birds.cheer(); music('cove_music', .4) }, tower() { play('wood', 1) } }
  const heed = e => { on[e.type]?.(e); if (e.type === 'step') return; talk.on(e); if (e.type === 'hit') birds.scare(me.p.x, me.p.y, me.p.z, cl((e.speed || 0) / 12, .2, 1)) }
  // sounds of planks and glass from the physics
  const RATTLE = { split: ['crack', .9], glass: ['glass', .9], knock: ['wood', .5] }

  const meshes = new Map(), eye = new THREE.Vector3(), headAt = () => me.eye ? V.set(me.eye.x, me.eye.y, me.eye.z) : V.set(me.p.x, me.p.y + .37, me.p.z)
  const planks = () => { for (const p of sim.list) { let m = meshes.get(p); if (!p.alive) { if (m) { scene.remove(m); meshes.delete(p) } continue } if (!m) { m = L.make(p); scene.add(m); meshes.set(p, m) } else if (!p.moving && m.still) continue; m.position.fromArray(p.p); m.quaternion.fromArray(p.q); m.still = !p.moving } if (meshes.size > sim.list.length) for (const [p, m] of meshes) if (!sim.list.includes(p)) { scene.remove(m); meshes.delete(p) } }
  const houses = () => { for (const h of sim.homes) { const w = world.homes[h.id]; if (h.loose) { w.set(M4.compose(V.set(h.p.x, h.p.y, h.p.z), Q.set(h.q.x, h.q.y, h.q.z, h.q.w), W.setScalar(P.HOMES[h.id].s))); w.loose = true } else if (w.loose) { w.set(HOMEAT[h.id]); w.loose = false } } }
  // the sling the crow brings stands with its open side to you
  const facing = p => Math.atan2(-(p.x - me.p.x), -(p.z - me.p.z))
  const slings = () => { if (S.wish && (S.clock > S.wish || (me.mode === 'walk' && me.grounded))) { if (me.mode === 'walk' && me.grounded && !me.call()) S.no = S.clock + 2.5; S.wish = 0 }
    const fall = !S.over && story.state?.sling; pool.forEach((g, i) => { const s = i === 8 && fall ? { ...fall.p, a: P.MINE.a, face: facing(fall.p) } : me.slings[i]; g.visible = !!s; if (!s) return; g.fork.geometry = Math.hypot(s.x - cam.position.x, s.z - cam.position.z) > 4 ? LITE : FORK.near; const mine = me.mode === 'sling' && me.sling === s; g.position.set(s.x, s.y - .04 + (s.called && S.clock - (s.at ??= S.clock) < .3 ? (1 - (S.clock - s.at) / .3) ** 2 * 1.6 : 0), s.z); g.rotation.y = mine ? S.yaw : s.face ?? s.a + Math.PI; g.pull(V.set(0, .285 - (mine ? me.pull * .05 : 0), mine ? .10 + me.pull * .34 : .06)) })
    // the big one: its pouch comes along with you, and swings out when you have gone
    { const g = world.great, mine = me.mode === 'sling' && me.sling.big; if (mine) { const q = (S.gq ??= new THREE.Vector3()).set(-(me.p.x - me.big.x), me.p.y - me.big.y + .16, -(me.p.z - me.big.z)); q.x -= Math.sin(S.yaw) * .1; q.z -= Math.cos(S.yaw) * .1; g.pull(q, S.yaw); S.gy4 = S.yaw } else if (S.gq) { const t = S.clock - (S.twang ?? S.clock - 9), k = Math.exp(-3.2 * t) * Math.cos(t * 17); if (t > 2) { S.gq = null; g.pull(g.rest) } else g.pull(V.copy(S.gq).sub(g.rest).multiplyScalar(k).add(g.rest), Math.cos(S.gy4) < 0 ? Math.PI : 0) } }
    let n = 0; ring.visible = false
    if (me.mode === 'sling' && me.pull > .12) { const key = [me.yaw.toFixed(3), me.pitch.toFixed(3), me.pull.toFixed(3), me.sling.id].join(); if (key !== pathKey) { pathKey = key; path = me.aim() }
      // dots by the length of the way, not by time, and larger the further off they are
      const end = path.at(-1); let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y, path[i].z - path[i - 1].z)
      const gap = Math.max(.45, len / NDOT); let run = 0, next = .8
      for (let i = 1; i < path.length && n < NDOT; i++) { const a = path[i - 1], p = path[i]; run += Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z); if (run >= next) { next += gap; const r = .016 + .0028 * Math.hypot(p.x - cam.position.x, p.y - cam.position.y, p.z - cam.position.z); dots.setMatrixAt(n++, M4.makeScale(r, r, r).setPosition(p.x, p.y, p.z)) } } dots.instanceMatrix.needsUpdate = true
      const d = Math.hypot(end.x - cam.position.x, end.z - cam.position.z), r = (.3 + d * .018) * (1 + .08 * Math.sin(S.clock * 6)); ring.position.set(end.x, Math.max(end.y, P.SEA) + .05, end.z); ring.scale.set(r, r, r); ring.visible = true } else pathKey = ''
    dots.count = n
    let best = null, bd = 12; if (!S.slung && S.over && me.mode === 'walk') for (const s of me.slings) { const d = Math.hypot(s.x - me.p.x, s.z - me.p.z); if (d < bd) best = s, bd = d } flutter(best, S.clock) }

  const nearSling = () => { if (me.mode !== 'walk') return null; let best = null, bd = 9; for (const s of [me.big, ...me.slings]) { const d = Math.hypot(s.x - me.p.x, s.z - me.p.z); if (d < (s.big ? 1.8 : 1.25) && d < bd && Math.abs(s.y - me.p.y) < .6) best = s, bd = d } return best }
  const exit = () => me.mode !== 'walk' ? null : Math.hypot(me.p.x - P.GATE.x, me.p.z - P.GATE.z) < 2.3 ? ['slide', 'Click: through the snow gap'] : null
  // what the eye focuses on (a quarter of a second to change), how it takes to dark and light, and tears at speed
  const look4 = real => { cam.getWorldDirection(W); let far_ = 25; for (let d = .12; d < 25; d *= 1.18) { const x = cam.position.x + W.x * d, y = cam.position.y + W.y * d, z = cam.position.z + W.z * d; if (y < Math.max(P.SEA, P.height(x, z))) { far_ = d; break } }
    const b = talk.now && birds.near(me.p); if (b) far_ = Math.min(far_, Math.hypot(b.p.x - cam.position.x, b.p.z - cam.position.z)); if (rooms.inside !== null) far_ = Math.min(far_, .9)
    far_ = Math.max(.3, far_); S.focus = 1 / (1 / S.focus + (1 / far_ - 1 / S.focus) * (still ? 1 : near(11, real)))
    S.exp += ((rooms.inside !== null ? 1.8 : 1.22) - S.exp) * (still ? 1 : near(1.6, real))
    S.tear += ((me.mode === 'air' || me.mode === 'flume' ? cl((me.speed - 9) / 7, 0, 1) : 0) - S.tear) * near(2, real) }
  const step = dt => { const real = dt; S.clock += dt; wind(S.clock)
    S.slowFor -= dt; if (S.slowFor <= 0) S.slow += (1 - S.slow) * near(5, dt); tempo(S.slow); dt *= S.slow
    const film = S.awake && story.done !== true && !S.over ? story.step(S.began ? real : 0) : null; let lids = 1, bars = 0
    if (film && !film.done) { rooms.step(real, me, { door: film.door, inside: film.door < .98 || W.set(film.cam.p.x - P.MINE.x, 0, film.cam.p.z - P.MINE.z).length() < P.MINE.r + .1 }); if (film.door > 0 && !S.opened) { S.opened = true; play('creak'); music('cove_music', .36) } if (film.cam) { eye.set(film.cam.p.x, film.cam.p.y, film.cam.p.z); V.set(film.cam.look.x, film.cam.look.y, film.cam.look.z).sub(eye); S.yaw = Math.atan2(-V.x, -V.z); S.pitch = Math.atan2(V.y, Math.hypot(V.x, V.z)) } if ((film.knock || 0) > (S.knock || 0)) { S.knock = film.knock; play('knock') } lids = film.lids; bars = film.bars }
    else { if (film || (S.awake && !S.over)) { S.over = true; S.hint = 14; S.fov = 64; const d = story.state?.sling?.p; if (d && (!still || q.has('story'))) me.slings.push({ x: d.x, y: P.height(d.x, d.z), z: d.z, a: P.MINE.a, face: facing(d), id: 99, called: true, at: -9 }) }
      keys.pull = S.hold ? 1 : 0; if (me.mode === 'sling' && !S.hold) me.want = 0; me.others = birds.birds
      if (me.mode === 'sling' && me.sling.big) { const d = Math.atan2(Math.sin(S.yaw - me.big.base), Math.cos(S.yaw - me.big.base)); S.yaw = me.big.base + cl(d, -WIDE, WIDE) } if (S.away && S.clock > S.away) { S.away = 0; leaveTo('crag') }
      if (S.over) me.step(dt, keys, { yaw: S.yaw, pitch: S.pitch }); rooms.step(dt, me, null); while (rooms.events.length) play('creak', rooms.events.shift().type === 'shut' ? .5 : .9); while (me.events.length) heed(me.events.shift()); sim.step(dt); while (sim.events.length) { const e = sim.events.shift(), r = e.type === 'twig' ? RATTLE[e.what] : null; if (r) play(r[0], r[1] * cl((Array.isArray(e.v) ? Math.hypot(...e.v) + 2 : e.v ?? Math.sqrt((e.f || 900) / 900) * 2) / 6, .2, 1)); if (on[e.type]) heed(e) } sim.mend(cam.position, cam.getWorldDirection(W))
      const v = Math.hypot(me.v.x, me.v.z), all = Math.hypot(v, me.v.y), air = me.mode === 'air' || me.mode === 'tumble'
      if (me.mode === 'slide' && me.ride === 'belly' && me.grounded) touch.trough({ x: me.p.x, y: me.p.y, z: me.p.z, yaw: me.heading, speed: v, dt }); glide(me.mode === 'slide' ? cl(all / 6, 0, 1) : 0); flow(me.mode === 'flume' ? cl(all / 5, .3, 1) : 0)
      // at the top of the flight the world holds its breath; past the bay the wind that turns him back is heard
      if (me.launched && !S.apex && me.v.y < 0 && S.clock - S.flew > .8) { S.apex = true; if (me.p.y > 3) slowly(.55, .45, false) }
      if (air && (Math.abs(me.p.x) > WINDS.x || me.p.z < WINDS.z0 || me.p.z > WINDS.z1)) play('wind', .8)
      // the eye follows the ground softly; the step's own rise and fall comes through as it is
      headAt(); if (still || S.jump !== me.mode || air || me.mode === 'sling') eye.copy(V), S.base = V.y - me.lift; else { S.base += (V.y - me.lift - S.base) * near(16, real); eye.set(V.x, S.base + me.lift, V.z) } S.jump = me.mode
      const want = 64 + (air || me.mode === 'flume' || me.mode === 'slide' ? cl(all * 1.05, 0, 22) : 0) - (me.mode === 'sling' ? me.pull * 9 : 0); S.fov += (want - S.fov) * near(5, real); S.blur += ((air ? cl(all / 22, 0, .8) : 0) - S.blur) * near(6, real)
      const turn = (S.yaw - (S.was ?? S.yaw)) / Math.max(real, .001); S.was = S.yaw; S.roll += ((air || me.mode === 'flume' ? cl(turn * .09, -.4, .4) + (me.roll || 0) : 0) - S.roll) * near(5, real)
      if (!locked() && !S.drag && !still && Math.abs(S.mx) > .82) turnBy((Math.abs(S.mx) - .82) * Math.sign(S.mx) * 7 * real, 0) }
    S.blink = Math.max(0, S.blink - real * 5.5); if (!still && me.mode !== 'air' && me.mode !== 'flume' && (S.wink -= real) < 0) { S.wink = 3 + Math.random() * 3; if (S.over && S.blink <= 0) S.blink = 1 } S.shake = Math.max(0, S.shake - real * 2.2); S.lids = lids; S.bars += (Math.max(bars, S.cine && S.slowFor > 0 && S.slow < .6 ? .45 : 0) - S.bars) * near(6, real)
    if (P.height(eye.x, eye.z) < P.SEA - .05) eye.y = Math.max(eye.y, world.sea.level(eye.x, eye.z, S.clock) + .09)
    const sh = S.shake ** 2, T = S.clock; cam.position.set(eye.x, eye.y + Math.sin(T * 1.6) * .0015, eye.z)
    cam.rotation.set(S.pitch + Math.sin(T * 47) * .03 * sh, S.yaw + Math.sin(T * 39) * .03 * sh, S.roll + (S.over && me.mode === 'walk' ? me.roll : 0) + Math.sin(T * 53) * .03 * sh); if (Math.abs(cam.fov - S.fov) > .02) { cam.fov = S.fov; cam.updateProjectionMatrix() } cam.updateMatrixWorld()
    look4(real)
    birds.step(dt, me); talk.step(real); { const b = S.turn > 0 && talk.bird(); S.turn = b ? S.turn - real : 0; if (b) { const d = facing(b.p) - S.yaw; S.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * near(7, real) } } body.step(dt, me, S, touch); world.step(dt, cam.position, S.clock); touch.step(dt, me, cam); planks(); houses(); slings(); F.step(dt, cam)
    document.body.classList.toggle('scene', !S.over); subtitle(talk.now); S.hint = Math.max(0, S.hint - real); const b = S.over && !talk.now ? birds.near(me.p) : null; S.talkTo = me.mode === 'walk' ? b : null; S.exit = exit(); S.sling = nearSling(); teach(real)
    tell(!S.over || talk.now?.options || S.teach && !S.exit ? '' : S.clock < (S.no || 0) ? 'No room for a sling here, waddle on a little' : me.mode === 'sling' ? (me.pull > .1 ? me.sling.big && S.bells >= 3 ? 'Let go: off to the mountain' : 'Let go to fly' : 'Hold to pull, aim with the mouse. S to climb out.') : S.exit ? S.exit[1] : S.sling?.big ? S.bells >= 3 ? 'Click to climb into the big sling. It reaches the mountain now' : `Click to climb into the big sling. With three bells it reaches the mountain (${S.bells} of 3)` : S.sling ? 'Click to climb into the sling' + (S.talkTo ? `, E to talk to ${S.talkTo.name || 'them'}` : '') : S.talkTo ? `E to talk to ${S.talkTo.name || 'them'}` : S.hint > 0 ? 'W A S D to waddle, Space to hop, Q to call for a sling anywhere' : '')
    hud.aim(me.mode === 'sling' && me.pull < .1, 0, 0)
    const f = document.querySelectorAll('#film .lid'), o = cl(S.lids, 0, 1); f[0].style.transform = `translateY(${-o * 118}%)`; f[1].style.transform = `translateY(${o * 118}%)`; const br = document.querySelectorAll('#film .bar'); br[0].style.transform = `translateY(${(S.bars - 1) * 100}%)`; br[1].style.transform = `translateY(${(1 - S.bars) * 100}%)` }
  // (the other parts of the game share this lens: the eye is taken out again after each picture)
  const draw = () => { const U = px.last.U; U.uEye.value = 1; U.uFocus.value = S.focus; U.uShut.value = Math.sin(cl(S.blink, 0, 1) * Math.PI); U.uTear.value = S.tear; frame({ renderer, px, far, scene, dust: ds, cl: F.cl, cam, t: S.clock, base: -22, sea: .03, mist: 1, blur: S.blur * .2, exp: S.exp }); U.uEye.value = U.uShut.value = U.uTear.value = 0 }

  const wake = document.createElement('div'); wake.id = 'wake'; wake.textContent = 'Click to wake up'; if (!S.awake) film.appendChild(wake)
  const begin = () => { S.awake = S.began = true; wake.style.opacity = 0; setTimeout(() => wake.remove(), 600); if (!still) canvas.requestPointerLock?.()?.catch?.(() => {}) }
  const leaveTo = to => { if (locked()) document.exitPointerLock(); go(to).catch(e => { console.error(e); api.enter() }) }
  const act = k => { if (!S.over) return; if (k === 'e' && S.talkTo) { talk.open(S.talkTo); S.turn = 1.8 } else if (k === 'q') S.wish = S.clock + 2.5; else if ('123'.includes(k) && talk.now?.options) talk.choose(+k - 1) }
  const api = { rooms, touch, S, cam, scene, far, me, sim, world, birds, talk, story, body, step, draw, on: heed, keys,
    tap() { if (!S.began && !S.over) { begin(); return true } if (!S.over) return true; if (S.exit?.[0]) { leaveTo(S.exit[0]); return true } if (S.sling && me.mode === 'walk') { S.yaw = S.sling.big ? me.big.base = S.bells < 3 && me.p.z < me.big.z ? Math.PI : 0 : S.sling.a + Math.PI; me.hop(S.sling); S.pitch = .15; if (!locked() && !still) canvas.requestPointerLock?.()?.catch?.(() => {}); return true } return false },
    press() { if (me.mode === 'sling') { S.hold = true; play('stretch', .8) } else { S.drag = true; if (me.mode === 'air') keys.dive = 1 } if (!locked() && !still) canvas.requestPointerLock?.()?.catch?.(() => {}) },
    release() { S.drag = false; keys.dive = 0; if (S.hold) { S.hold = false; stop('stretch'); if (me.mode === 'sling' && me.pull > .12) { const real = me.pull; me.loose(); S.last = real } } },
    move(x, y) { if ((S.drag || S.hold) && !locked() && S.over) turnBy((x - S.mx) * 1.5, -(y - S.my) * -.9); S.mx = x; S.my = y },
    key(k, down) { if (!S.over && S.began && (k === 'escape' || k === 'enter')) { story.skip(); return } if (MAP[k]) keys[MAP[k]] = down ? 1 : 0; if (down) { if (k === 's' && me.mode === 'sling') me.leave(); act(k) } }, keyup(k) { if (MAP[k]) keys[MAP[k]] = 0 },
    enter() { for (const k in keys) keys[k] = 0; S.hold = S.drag = false; S.told = null; hud.show('village', []); hud.bells(S.bells); ambience('sea'); lines(Object.keys(LINES)); document.addEventListener('mousemove', onMouse) },
    leave() { if (me.mode === 'air' && S.clock - (S.twang ?? -9) < 4) { Object.assign(me.p, { x: P.BIG.x + 1.3, z: P.BIG.z + .6 }); me.p.y = P.height(me.p.x, me.p.z); me.v.x = me.v.y = me.v.z = 0; me.mode = 'walk'; me.launched = false; me.grounded = true }   // back from the mountain he stands beside the sling
      document.removeEventListener('mousemove', onMouse); if (locked()) document.exitPointerLock(); document.body.classList.remove('scene'); music(null); glide(0); flow(0); tempo(1); ambience('peaks'); tell('') } }
  addEventListener('blur', () => { for (const k in keys) keys[k] = 0 }); if (still || q.has('awake')) { if (!q.has('story')) story.skip(); S.began = true }   // ?still&story: the waking-up scene in single pictures
  return api
}
