import { POSE } from '../walk/gait'
import type { Ctx, Solid } from '../core/types'
import type { Walker } from '../walk/gait'
import type { TouchApi } from '../touch/api'
import type { Mixer } from '../sound/mixer'
import type { HandsApi } from '../hands'
import { kindsOf, type Kind } from '../touch/plants'
import { createBreath } from './breath'
import { createWay } from './way'
import { endOf } from '../sound/limit'
// @ts-ignore Astra's file, unchanged and exchangeable (scripts/person/build.sh copies it in)
import { Person, STRONG } from './astra/person/person.mjs'
// @ts-ignore his blink at a twig (and his own lens, which we do not use)
import { view as lens_ } from './astra/person/view.mjs'
/* The visitor's body for the run. Person (Astra) leads while he runs, jumps, falls and gets up; the Walker (walk/gait.ts) everywhere else.
   This file: when who leads, what Person is told about the world, what his events do, and the blend between the two. It draws nothing. */
type V = number[]
export interface Head { x: number; y: number; z: number; yaw: number; pitch: number; roll: number }
export interface Body { w: number; fear: number; noise: number; lift: number; lead: boolean; fallen: boolean; legs: any[]; hands: any[]; hip: V; chest: V; turn: number; hurt: number; eye: Head }
const cl = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a: number, b: number, t: number) => a + (b - a) * t, ang = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const mv = (a: V, b: V, t: number) => a.map((x, i) => mix(x, b[i], t))
const BRISK = 2.2, RUN = 4.5, TICK = 1 / 120, IN = .3, OUT = .32

export function createLead(ctx: Ctx, b: Walker, calm: boolean) {
  const W = ctx.world, v = ctx.visitor, off = ctx.query.get('person') === 'off', kinds: Kind[] = kindsOf(W)
  let touch: TouchApi | undefined, mixer: (() => Mixer | null) | undefined, hands: HandsApi | undefined, rex: { id: string; x: number; z: number; hidden?: boolean; kind: string; do?: string } | undefined, orders: any[] | undefined, life: { hud(): { animals: { kind: string; state: string }[] } } | undefined
  void ctx.ready('touch').then(s => { touch = s?.api as TouchApi })
  void ctx.ready('sound').then(s => { const a = s?.api as { mixer: Mixer | null } | undefined; if (a) mixer = () => a.mixer })
  void ctx.ready('hands').then(s => { hands = s?.api as HandsApi })
  void ctx.ready('living').then(s => { life = s?.api as typeof life; orders = (s?.api as { orders?: any[] })?.orders })

  let p: any = null, lead = false, w = 0, bank = 0, prev: any = null, cur: any = null, age = 0, stuck = 0, hurt = 0, bad = 1, footfall = false, jumpAsk = -1, look = 0, footTime: number | undefined, T = 0, roared = 0
  let sinceFall = 25, runSince = 25, seed = 1 + Math.floor(Math.random() * 1e6), dice = seed, from: Head | null = null, fromAt = [0, 0], gather = 0, gx = 1e9, gz = 0, trip = false, virtual: any = null
  let shown: Head | null = null, wasTurn = b.turn, curve = 0, runOut = 0, wait = 0, mind = 1, cx = 0, cz = 0, endAt = [0, 0], logs: any[] = [], stems: any[] = [], twigs: any[] = []
  const air = createBreath(() => mixer?.() ?? null)
  const lens = lens_()
  let pitchWas = b.pitch, steered = 9
  const way = createWay(ctx, () => touch, () => b.animals())
  let fix: number[] | null = null, drag = 0, clamber = 0, rustled = '', over: { ax: number; az: number; bx: number; bz: number; top: number }[] = []
  ctx.events.on('roar' as never, ((e: { at?: number[]; state: string }) => { const at = e.at; if (at && T - roared > 6 && Math.hypot(at[0] - b.x, at[2] - b.z) < 45 && e.state !== 'notice') { roared = T; air.catch_() } }) as never)
  let warmed = false
  const dead = new Set<string>(), log: { t: number; e: any }[] = [], counts: Record<string, number> = {}
  const body: Body = { w: 0, fear: 0, noise: 0, lift: 0, lead: false, fallen: false, legs: [], hands: [], hip: [0, 0, 0], chest: [0, 0, 0], turn: 0, hurt: 0, eye: { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 } }
  const key = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && !/INPUT|TEXTAREA/.test((e.target as HTMLElement)?.tagName ?? '')) { jumpAsk = .35; e.preventDefault() } }
  addEventListener('keydown', key)
  ctx.events.on('step', e => { if (/trex/.test(e.who) && e.weight > 400) footTime = T })

  const ground = (x: number, z: number) => ({ height: W.height(x, z), get kind() { const g = W.ground(x, z); return g.mud * g.wet > .55 ? 'mud' : g.litter > .75 ? 'root' : g.sand > .5 ? 'sand' : 'litter' } })
  const depthAt = (x: number, z: number) => { const l = W.water(x, z); return l === null ? 0 : Math.max(0, l - W.height(x, z)) }

  // ---- what stands and lies near
  function near(x: number, z: number, fx: number, fz: number) {
    logs = []; stems = []; twigs = []; over = []; way.gather(x + fx * 2, z + fz * 2, 5)
    const S = touch?.shapes
    if (S) for (const o of S.lying(x + fx * 4, z + fz * 4, 5, .05)) {
      if (Math.min(o.ay, o.by) - o.r - W.height((o.ax + o.bx) / 2, (o.az + o.bz) / 2) > 1.1) continue /* hangs over the way */
      if (o.top > .92) continue /* too high to jump: a wall to slide along (way.ts) */
      over.push({ ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, top: o.top })
      logs.push({ id: 'l' + o.place, ax: o.ax, az: o.az, bx: o.bx, bz: o.bz, r: o.r, ay: o.ay, by: o.by })
    }
    // for his shoulder off a stem only: a little thinner than way.ts holds him off, so that he himself never runs into one and loses his speed
    for (const o of way.walls) if (!o.soft && o.ax === o.bx && o.az === o.bz && o.id !== 'a' && o.r > .13) stems.push({ x: o.ax, z: o.az, r: o.r - .1 })
    // twigs: where the crown of a bush or young tree reaches into the way at face height
    const P = W.places, y0 = W.height(x, z)
    W.near(x + fx * 1.7, z + fz * 1.7, 2.2, i => {
      const k = kinds[P.kind[i]]; if (k.type !== 'shrub' && k.type !== 'young' && k.type !== 'thin' && k.type !== 'vine') return
      const s = P.size[i], R = Math.min(1.3, k.radius * s) * .85, low = P.y[i] + k.low * s, top = P.y[i] + k.height * s
      if (top < y0 + 1.2 || low > y0 + 1.9 || twigs.length >= 10) return
      const dx = P.x[i] - x, dz = P.z[i] - z, along = dx * fx + dz * fz, side = dz * fx - dx * fz
      if (along < .2 || along > 3.2 || Math.abs(side) > R + .35) return
      const reach = Math.sign(side) * Math.max(0, Math.abs(side) - R), id = 'p' + i
      if (!dead.has(id)) twigs.push({ id, position: [x + fx * along - fz * reach, cl(y0 + 1.5, low, top), z + fz * along + fx * reach] })
    })
  }

  // ---- change-over
  /** the run's own dice: the same seed, the same stumbles (films, tests) */
  const roll = () => (dice = (Math.imul(dice, 1664525) + 1013904223) >>> 0) / 4294967296
  function begin() {
    const H = b.head, turn = b.turn
    p = new Person({ seed: seed++, motion: .7, ground, x: b.x, z: b.z, heading: -turn })
    const orig = p.trip?.bind(p)
    if (orig) p.trip = (cause: string) => {
      const since = Math.min(sinceFall, runSince), danger = fear > .2
      if (calm || since < (danger ? 8 : 35) || roll() > (danger ? cl((since - 11) / 34, .05, 1) : cl((since - 35) / 60, .03, 1))) return
      counts['fall_' + cause] = (counts['fall_' + cause] ?? 0) + 1; sinceFall = runSince = 0; orig(cause)
    }
    if (ctx.query.has('stumble')) (window as any).STUMBLE = () => orig?.('stem') // tests only: he falls now
    // the feet stay where they stand, the speed and the eye go on
    if (p.feet) for (let i = 0; i < 2; i++) { const f = b.feet[i], a = p.feet[i]; const far = Math.hypot(f.x - b.x, f.z - b.z) > .45, fx_ = far ? b.x + Math.cos(b.turn) * f.side * .095 : f.x, fz_ = far ? b.z - Math.sin(b.turn) * f.side * .095 : f.z; a.at = [fx_, W.height(fx_, fz_), fz_]; a.down = !far && f.load > .25; a.from = a.at; a.age = 0; a.hold = .2 }
    if (p.feet) { p.next = b.feet[0].load > b.feet[1].load ? 1 : 0; p.timer = b.speed < 1 ? 0 : .2; p.interval = .28; p.v = Math.max(.35, b.speed); p.eyeY = H.y; p.hurt = hurt; p.fatigue = 1 - b.air }
    from = shown ? { ...shown } : { x: H.x, y: H.y, z: H.z, yaw: b.turn + H.yaw, pitch: b.pitch + H.pitch, roll: H.roll }; fromAt = [b.x, b.z]
    lead = true; age = stuck = 0; bank = 0; clamber = drag = 0; gather = 0; gx = 1e9; dead.clear(); prev = cur = null; counts.enter = (counts.enter ?? 0) + 1
    bank = TICK; step(0, { heading: -turn, speed: b.speed, lookBack: 0 })
  }
  function end() {
    lead = false; from = null; endAt = [b.x, b.z]; counts.exit = (counts.exit ?? 0) + 1
    const c = cur, B = b as any
    b.speed = c.speed; const h = -c.heading
    b.vx = b.ux = -Math.sin(h) * c.speed; b.vz = b.uz = -Math.cos(h) * c.speed; b.body = h
    const y = W.height(b.x, b.z); B.gy = B.ground = y; B.sy = B.sx = B.s1 = B.s2 = B.dip = B.dipV = B.hit = B.rd = B.rdV = 0; B.swing = 1; B.phase = 0; B.rest = false; B.was = b.turn; fix = null; way.reset()
    b.head.y = c.eye[1]
  }
  function follow() { // the walker's place and feet go with Person, so that nothing jumps when he takes over again
    const c = cur, h = -c.heading
    if (b.bounds) { const [x, z] = b.bounds(c.position[0], c.position[2], 1 / 60); c.position[0] = x; c.position[2] = z } b.x = c.position[0]; b.z = c.position[2]; b.y = W.height(b.x, b.z); b.speed = c.speed; b.body = h; { const B = b as any; B.gy = B.ground = b.y } /* W-film: the walker's own ground stayed where the run began; up a bank his eye came back .7 m under the earth */ b.g = W.ground(b.x, b.z); b.depth = depthAt(b.x, b.z); b.inWater = b.depth > .015; b.still = 0
    for (let i = 0; i < 2; i++) { const L = c.legs[i], f = b.feet[i]; f.x = L.foot[0]; f.z = L.foot[2]; f.y = L.foot[1]; f.turn = h - f.side * .08; f.pitch = Math.atan2(L.toe[1] - L.foot[1], .177) - .107; f.roll = 0; f.load = L.down ? .5 : 0 }
    b.hip.x = c.hip[0]; b.hip.y = c.hip[1]; b.hip.z = c.hip[2]
  }
  function step(dt: number, input: any) {
    bank += dt
    while (bank >= TICK - 1e-9) { bank -= TICK; T += TICK; input.trip = trip; trip = false
      if (input.hunter) input.hunter.footTime = footTime == null ? undefined : (p.time ?? 0) - (T - footTime)
      if (fix) { input.position = [fix[0], 0, fix[1]]; fix = null } else delete input.position
      const px = p.x, pz = p.z; prev = cur; cur = structuredCopy(p.advance(TICK, input)); if (!prev) prev = cur
      if (p.tick > 1) { const q = way.slide(px, pz, p.x, p.z, p.h)
        if (q) { if (q.hit) { fix = [q.x, q.z]; p.x = q.x; p.z = q.z; cur.position = [q.x, cur.position[1], q.z]; if (q.hit > .8 && p.v > 2.8 && Math.abs(p.look) > .25) p.trip('stem') }
          if (q.soft) { drag = .35; if (q.soft !== rustled) { rustled = q.soft; twigNoise(q.x, q.z) } } } } }
  }
  // Person hands out his own arrays; keep what the blend reads
  const structuredCopy = (c: any) => ({ time: c.time, state: c.state, speed: c.speed, heading: c.heading, hurt: c.hurt, position: c.position, eye: c.eye, yaw: c.yaw, pitch: c.pitch, roll: c.roll, hip: c.hip, chest: c.chest, legs: c.legs, hands: c.hands, offsets: c.offsets })

  // ---- what his events do
  function twigNoise(x: number, z: number) { const m = mixer?.() ?? null, y = W.height(x, z) + 1.1; if (touch) { touch.push(x, y, z, .5, b.vx * .8, b.vz * .8); for (let i = 0; i < 5; i++) touch.bits.leaf(x + Math.random() * .4 - .2, y + Math.random() * .3, z + Math.random() * .4 - .2, .3 + .4 * Math.random(), Math.random() - .5, Math.random() - .5) }
    m?.one('twig', { d: undefined, pan: 0, db: 0, bus: 'own', who: 'visitor', rate: .7 + .25 * Math.random() }) }
  let actx: AudioContext | null = null, noise: AudioBuffer | null = null
  function thud(level: number) {
    const ac = mixer?.()?.ac as AudioContext | undefined; if (!ac || !(ac instanceof AudioContext)) return
    if (ac !== actx) { actx = ac; noise = ac.createBuffer(1, ac.sampleRate >> 1, ac.sampleRate); const q = noise.getChannelData(0); let y = 0; for (let i = 0; i < q.length; i++) { y += (Math.random() * 2 - 1 - y) * .06; q[i] = y * 3 } }
    const t = ac.currentTime, g = ac.createGain(), low = ac.createBiquadFilter(), n = ac.createBufferSource(); low.type = 'lowpass'; low.frequency.value = 260; n.buffer = noise; n.connect(low).connect(g); g.connect(endOf(ac))
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + .28); n.start(t); n.stop(t + .3); n.onended = () => g.disconnect()
  }
  const P3 = (x: number, y: number, z: number) => v.position.clone().set(x, y, z)
  function thrown(x: number, z: number, turn: number, force: number) { // sand, leaves and the print of it
    const y = W.height(x, z), g = W.ground(x, z), fx = -Math.sin(turn), fz = -Math.cos(turn)
    ctx.events.emit('lift' as never, { who: 'visitor', position: P3(x, y, z), turn, length: .24, weight: 500 * force, foot: 'hand', side: 1, run: true, speed: 3 } as never)
    if (!touch) return
    const t = touch.tread(x, z, 45 * force, .2, 'hand')
    if (depthAt(x, z) < .1) { touch.field.trample(x, z, .16, fx, fz, .9); ctx.events.emit('tread', { ...t, who: 'visitor', position: P3(x, y, z), turn, foot: 'hand', length: .2, weight: 45 * force, side: 1, depth: 0 } as never) }
    const n = Math.round((3 + 14 * g.litter) * force)
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; touch.bits.leaf(x + Math.cos(a) * .15, y + .03, z + Math.sin(a) * .15, .3 + .4 * Math.random(), Math.cos(a) * .7 + fx, Math.sin(a) * .7 + fz) }
  }
  function event(e: any) {
    log.push({ t: +T.toFixed(3), e }); if (log.length > 400) log.shift()
    const m = mixer?.() ?? null, turn = -cur.heading
    if (e.event === 'landing') (ctx.camera.userData as { landed?: boolean }).landed = true
    if (e.event === 'foot') {
      const i = e.side < 0 ? 0 : 1, f = b.feet[i], B = b as any; f.x = e.at[0]; f.z = e.at[2]; f.y = e.at[1]; f.turn = turn - f.side * .08
      B.forced = e.force; B.slipped = !!e.slip; B.down(f, .9); B.forced = undefined; footfall = true; air.step(b.air, cur.speed > 2.8)
      // tiredness, what lies under the foot, wet: whether he stumbles here
      let wood = 0; for (const o of b.solid(e.at[0], e.at[2], .22)) if (o[3] < .4) wood = 1
      const g = W.ground(e.at[0], e.at[2]), danger = fear > .2 ? 1 : 0, risk = .09 * wood + .05 * cl((g.mud * g.wet - .45) * 3) + .02 * look + danger * (.002 + .03 * cl((g.litter - .6) * 3) + .02 * cl(1 - b.air * 1.6) + (e.slip ? .02 : 0))
      if (p.v > 2.6 && roll() < risk) trip = true
    } else if (e.event === 'landing') thud(.35 + .15 * e.force)
    else if (e.event === 'hand') { thrown(e.at[0], e.at[2], turn, e.force); thud(.5 * e.force); if (hands) { hands.own.dirt = Math.min(.62, hands.own.dirt + .12); hands.own.wet = Math.min(1, hands.own.wet + (W.ground(e.at[0], e.at[2]).wet - hands.own.wet) * .4) } }
    else if (e.event === 'body') { thrown(e.at[0] - Math.sin(turn) * .3, e.at[2] - Math.cos(turn) * .3, turn, 1.6); thud(.9); air.fall(); for (const f of b.feet) f.mud = Math.max(f.mud, .5) /* the mud line: knees */
      if (depthAt(e.at[0], e.at[2]) > .03) ctx.events.emit('splash', { position: P3(e.at[0], W.water(e.at[0], e.at[2]) ?? 0, e.at[2]), strength: .9 }) }
    else if (e.event === 'twig') {
      const [x, y, z] = e.at; dead.add(e.id); const fx = -Math.sin(turn), fz = -Math.cos(turn)
      if (touch) { touch.push(x, y, z, .5, fx * 4, fz * 4); for (let i = 0; i < 9; i++) touch.bits.leaf(x + Math.random() * .4 - .2, y + Math.random() * .3 - .1, z + Math.random() * .4 - .2, .3 + .4 * Math.random(), fx + Math.random() - .5, fz + Math.random() - .5); for (let i = 0; i < 3; i++) touch.bits.twig(x, y, z, Math.random() * 6.28, .1 + .2 * Math.random(), fx * 2 + Math.random() - .5, fz * 2 + Math.random() - .5) }
      m?.one('twig', { d: undefined, pan: .3 * e.side, db: 3, bus: 'own', who: 'visitor', rate: .75 + .2 * Math.random() }); m?.one('wood_snap_10cm', { d: undefined, pan: .3 * e.side, db: -14, rate: 1.7, anchor: 'hit', bus: 'own', who: 'visitor' })
    } else if (e.event === 'pain') { air.catch_(); bad = e.side }
  }

  /** how near the hunter is and what he means to do, 0..1: up within .3 s, down over about 6 s */
  let fear = 0, fearWant = 0, fearIn = 0
  function dread(dt: number) {
    if (orders && (!rex || rex.hidden)) rex = orders.find(o => o.kind === 'trex' && !o.hidden)
    if ((fearIn -= dt) <= 0) { fearIn = .25; fearWant = 0
      if (rex && !rex.hidden) { const d = Math.hypot(rex.x - b.x, rex.z - b.z), st = life?.hud().animals.find(a => a.kind === 'trex')?.state ?? 'unaware'
        if (st === 'hunts' && (rex.do === 'rush' || rex.do === 'bite')) fearWant = .8 + .2 * cl((14 - d) / 10)
        else if (st === 'hunts' || st === 'comes') fearWant = .4 + .25 * cl((18 - d) / 14)
        else if (st === 'watches' && d < 40) fearWant = .4
        fearWant *= cl((60 - d) / 15); if (d < 6) fearWant = Math.max(fearWant, .6) } }
    if (fear < .35 && fearWant >= .35) air.catch_()
    fear = fearWant > fear ? Math.min(fearWant, fear + dt / .3) : Math.max(fearWant, fear - dt / 6)
  }

  /** wx, wz: wished direction in the world. true: Person leads, the walker stands aside */
  function update(dt: number, wx: number, wz: number, brisk: number, back: number, free: boolean) {
    const t0 = performance.now(), l = Math.min(1, Math.hypot(wx, wz))
    if (!warmed && touch) { warmed = true; near(b.x, b.z, 0, -1) } /* the grids, once, while the page is young */
    jumpAsk -= dt; dread(dt); body.fear = fear
    if (!lead) { hurt = Math.max(0, hurt - dt * .008); sinceFall += dt; if (b.speed > 2.5) runSince += dt }
    // the sprint of the game: Shift and a direction (not backwards). Winded he goes on heavily, never stops
    const ahead = l > .3 && (wx * -Math.sin(b.turn) + wz * -Math.cos(b.turn)) / l > -.3, sprint = brisk > .6 && ahead
    const rate = dt > 0 ? ang(b.turn - wasTurn) / dt : 0; wasTurn = b.turn; curve += ((Math.abs(rate) < 9 ? rate : 0) - curve) * (1 - Math.exp(-dt * 8))
    const wishRun = sprint ? (b.tired ? 2.35 : mix(2.6, RUN, cl(b.air * 3))) * (1 - .35 * cl(Math.abs(curve) / 3)) : l * BRISK
    const can = !off && !POSE.view /* the orc runs on his own legs (gait.ts): this sprint of the forest walker knows no village and went through every wall */ && free && b.eye > 1.55 && depthAt(b.x, b.z) < .5 && b.aqua?.mode !== 'swimming'
    const tb = performance.now(); wait -= dt; if (!lead && can && wait <= 0 && (sprint || jumpAsk > 0 && b.speed > 1.45)) { begin(); w = Math.min(w, .999); if (T > 1) parts.begin = Math.max(parts.begin ?? 0, +(performance.now() - tb).toFixed(2)) }
    footfall = false
    // the gaze is his own (next foothold in flight) as long as nobody steers up or down; the mouse leads as soon as it moves
    if (Math.abs(b.pitch - pitchWas) > .002) steered = 0; else steered += dt; pitchWas = b.pitch
    ;(ctx.camera.userData as { run?: boolean; blink?: number }).run = lead; (ctx.camera.userData as { blink?: number }).blink = 0
    if (lead) {
      age += dt
      const falling = cur.state === 'trip' || cur.state === 'scramble', busy = falling || cur.state === 'air'
      const x = cur.position[0], z = cur.position[2]
      let heading = l > .1 ? Math.atan2(wx, -wz) : cur.heading
      // let go: he runs out over two or three steps
      runOut = sprint ? wishRun : Math.max(l * BRISK, runOut - 3.4 * dt)
      const fx = Math.sin(heading), fz = -Math.cos(heading)
      let t1 = performance.now(); const part = (n: string) => { const t = performance.now(); if (T > 1) parts[n] = Math.max(parts[n] ?? 0, +(t - t1).toFixed(2)); t1 = t }
      gather -= dt; if (gather <= 0 || Math.hypot(x - gx, z - gz) > .5) { gather = .25; gx = x; gz = z; near(x, z, fx, fz) } part('near')
      // round what is in the way, in good time, and out of a notch by himself
      if (look < .45 && !busy) heading = way.steer(dt, x, z, heading, sprint && age > .25); else way.reset()
      // Space: a low thing of the mind lies across the way, so that he jumps
      virtual = null
      if (jumpAsk > 0 && cur.speed > 1.45 && !logs.some(o => Math.hypot((o.ax + o.bx) / 2 - x - fx * 1.2, (o.az + o.bz) / 2 - z - fz * 1.2) < 1.3)) { const d = Math.max(.4, cur.speed * .5 * .49) * .92, cx = x + Math.sin(cur.heading) * d, cz = z - Math.cos(cur.heading) * d, rx = Math.cos(cur.heading) * .6, rz = Math.sin(cur.heading) * .6; virtual = { id: 'jump', ax: cx - rx, az: cz - rz, bx: cx + rx, bz: cz + rz, r: .06, height: .12 } }
      if (cur.state === 'air') jumpAsk = -1
      look = cl(look + (back ? dt / .32 : -dt / .28))
      const g = W.ground(x, z), ex = x + Math.sin(cur.heading) * .8, ez = z - Math.cos(cur.heading) * .8, steep = Math.abs(W.height(ex, ez) - W.height(x, z)) / .8 > .6
      let wish = runOut; const deep = depthAt(x, z); wish *= 1 - .55 * cl(deep / .45); if (steep) wish = Math.min(wish, 2)
      let lift = 0; const slowly = cur.speed < 1.55 && cur.state !== 'air', slow = new Set<any>()
      for (const o of over) { const dx = o.bx - o.ax, dz = o.bz - o.az, t = cl(((x - o.ax) * dx + (z - o.az) * dz) / (dx * dx + dz * dz || 1)), d = Math.hypot(x - o.ax - dx * t, z - o.az - dz * t); if (d < .7) lift = Math.max(lift, Math.min(.5, o.top) * .6 * cl((.7 - d) / .5)); if (slowly && d < 1.3) slow.add(o) }
      clamber += (lift - clamber) * (1 - Math.exp(-dt * 7)); if (slow.size) logs = logs.filter(l => ![...slow].some(o => o.ax === l.ax && o.az === l.az)), gather = Math.min(gather, .1)
      drag = Math.max(0, drag - dt); if (drag > 0) wish *= .7
      // a calm sprint is a strong one: he shoulders off stems and strides unevenly a little, also with nothing behind him
      const strong = Math.max(fear, sprint ? +(ctx.query.get('base') ?? .25) : 0)
      const input: any = { heading, speed: wish, fear: strong, pitch: steered < 2.5 || Math.abs(b.pitch + .05) > .2 ? b.pitch - .04 : undefined, lookBack: back, hunter: rex && !rex.hidden ? { x: rex.x, z: rex.z } : undefined, wetness: cl((g.mud * g.wet - .4) * 1.2), hurt, breath: 1 - b.air, motion: b.settings.sway > .5 ? b.settings.motion ?? .7 : 0, logs: virtual ? [virtual, ...logs] : logs, stems, twigs }
      part('pre'); step(dt, input); part('advance')
      if (x < W.x0 + 3 || x > W.x0 + W.width - 3 || z < W.z0 + 3 || z > W.z0 + W.depth - 3) wish = 0
      follow()
      const got = p.drain(); (ctx.camera.userData as { blink?: number }).blink = lens(cur.time !== undefined ? cur : { speed: cur.speed, time: p.time }, got, dt, input.motion ? 1 : .5).blink
      for (const e of got) { event(e); part(e.event) }
      for (const o of cur.offsets ?? []) { const t = twigs.find(q => q.id === o.id); if (t && touch) touch.push(t.position[0], t.position[1], t.position[2], .35, o.shift[0] * 8, o.shift[2] * 8) }
      hurt = cur.hurt
      if (falling) sinceFall = 0; else { sinceFall += dt; if (cur.speed > 2.5) runSince += dt }
      // the walker's breath goes on by the same rule (gait.ts)
      const fast = cl((cur.speed - BRISK - .1) / (RUN - BRISK - .1)); b.air = cl(b.air + (fast > 0 ? -(.45 + .55 * fast) / 13 : 1 / 35) * dt); if (b.air <= 0) b.tired = true; if (b.tired && b.air > .35) b.tired = false
      b.effort = 1; b.run = cl((cur.speed - 2) / 1.5); b.way += cur.speed * dt
      stuck = sprint && !busy && cur.speed < .8 && age > .7 ? stuck + dt : 0
      const now = cur.state !== 'trip' && cur.state !== 'scramble' && cur.state !== 'air'
      if (now && (depthAt(x, z) > .55 || !free || !sprint && age > .3 && !(jumpAsk > 0) && (cur.speed < .6 || cur.speed < 1.75 && footfall))) end()
    }
    if (!lead) { air.update(dt, b.air, b.tired, b.speed) } else air.update(dt, b.air, b.tired, cur.speed)
    body.noise = air.out.noise; body.lift = air.out.lift
    // the walker's chest and the picture go with the same breath
    if (b.air < .65 || air.out.noise > .02) b.breath = Math.floor(b.breath) + air.out.phase /* rested, the walker breathes as before */
    body.lead = lead
    w = cl(w + (lead ? dt / IN : -dt / OUT)); body.w = w * w * (3 - 2 * w); body.hurt = hurt
    body.fallen = lead && (cur.state === 'trip' || cur.state === 'scramble')
    if (w > 0 && cur) pose(); else { p = null }
    stats.n++; const ms = performance.now() - t0; if (w > 0) { stats.run++; stats.ms += ms; if (T > 1) stats.worst = Math.max(stats.worst, ms) }
    return lead
  }
  // ---- the catch: Person turns to the gape (hunter.head, hunter.caughtFor); the page shows the jaws (animals/live/strike.ts), this is only his own head
  let round = false, hit = -1, hitV = 0, last: Head | null = null, gape: number[] | null = null, dr = 0, dy = 0, dp = 0
  /* He is all but on him (walk/index.ts): the blow of his feet and his breath, and the eye goes round to him before the teeth do. Only the eye: feet and steering stay the visitor's, who may still get away */
  function loom(head: number[] | null, dt: number) { if (head && !dr) { thud(.8); huff() } gape = head ?? gape; dr = cl(dr + (head ? dt / .3 : -dt / .45)); return dr }
  function huff() { const ac = mixer?.()?.ac as AudioContext | undefined; if (!ac || !(ac instanceof AudioContext) || !noise) return
    const t = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(), n = ac.createBufferSource(); f.type = 'bandpass'; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(190, t + .7); f.Q.value = .8; n.buffer = noise; n.loop = true; n.connect(f).connect(g); g.connect(endOf(ac)); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.9, t + .25); g.gain.exponentialRampToValueAtTime(.001, t + .85); n.start(t); n.stop(t + .9); n.onended = () => g.disconnect() }
  function strike(dt: number, x: number, z: number, head: number[], t: number) {
    if (off) return
    if (hit < 0 && last) { shown = { ...last }; older = { ...last }; dy = dp = 0; round = Math.abs(ang(Math.atan2(last.x - head[0], last.z - head[2]) - last.yaw)) > .9 }
    if (round) gape = head
    if (!lead) { begin(); w = 0 }
    if (hit < 0) hitV = cur.speed
    hit = t; age += dt
    step(dt, { heading: cur.heading, speed: hitV * cl(1 - t / .6), fear: 1, hunter: { x, z, head, caughtFor: t + .18 * dr }, lookBack: 0, hurt, breath: 1 - b.air, motion: b.settings.sway > .5 ? b.settings.motion ?? .7 : 0, logs: [], stems: [], twigs: [] })
    follow(); p.drain(); w = cl(w + dt / .15); body.lead = lead; body.w = w * w * (3 - 2 * w); air.update(dt, b.air, b.tired, cur.speed); pose()
  }
  /** one low dull blow, and every sound is gone; `back`: the sound may come again after so many seconds (the mixer then comes up slowly by itself) */
  function blow() {
    const ac = mixer?.()?.ac as AudioContext | undefined; if (!ac) return
    const t = ac.currentTime, all = (endOf(ac) as GainNode).gain; all.cancelScheduledValues(t); all.setValueAtTime(1, t); all.linearRampToValueAtTime(0, t + .012)
    const g = ac.createGain(), o = ac.createOscillator(); o.frequency.setValueAtTime(78, t); o.frequency.exponentialRampToValueAtTime(34, t + .3); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.7, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + .42); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .45); o.onended = () => g.disconnect()
  }
  function unhush(back: number) { const ac = mixer?.()?.ac as AudioContext | undefined; if (ac) (endOf(ac) as GainNode).gain.setValueAtTime(1, ac.currentTime + back) }
  const parts: Record<string, number> = {}
  const stats = { parts, n: 0, run: 0, ms: 0, worst: 0 }
  /** between the last two ticks, so that the picture moves evenly at any rate */
  function pose() {
    const k = cl(bank / TICK), a = prev, c = cur, E = body.eye
    // leaving: head, hips and arms are carried along with the walker; the feet stay where they stand
    const most = .045; cx = lead ? 0 : cx + cl(b.x - endAt[0] - cx, -most, most); cz = lead ? 0 : cz + cl(b.z - endAt[1] - cz, -most, most); const ox = cx, oz = cz /* a push of the walker's walls comes over a few pictures */, go = (q: V) => [q[0] + ox, q[1], q[2] + oz]
    const e = go(mv(a.eye, c.eye, k)); E.x = e[0]; E.y = e[1]; E.z = e[2]; E.yaw = -(a.yaw + ang(c.yaw - a.yaw) * k); E.pitch = mix(a.pitch, c.pitch, k); E.roll = mix(a.roll, c.roll, k)
    body.turn = -(a.heading + ang(c.heading - a.heading) * k); body.hip = go(mv(a.hip, c.hip, k)); body.chest = go(mv(a.chest, c.chest, k))
    body.legs = c.legs.map((L: any, i: number) => ({ side: L.side, hip: go(mv(a.legs[i].hip, L.hip, k)), knee: go(mv(a.legs[i].knee, L.knee, k)), ankle: mv(a.legs[i].ankle, L.ankle, L.down && !a.legs[i].down ? 1 : k), foot: mv(a.legs[i].foot, L.foot, L.down && !a.legs[i].down ? 1 : k), toe: mv(a.legs[i].toe, L.toe, L.down && !a.legs[i].down ? 1 : k), down: L.down }))
    // to the knee: high splashing steps, the swinging foot is lifted clear of the water and the knee bent to it
    for (const L of body.legs) { const lift = L.down ? 0 : Math.min(.22, depthAt(L.foot[0], L.foot[2])); if (lift < .03) continue; for (const q of [L.foot, L.ankle, L.toe]) q[1] += lift; bend(L) }
    body.hands = c.hands.map((H: any, i: number) => { const o = a.hands[i]; return { ...H, wrist: go(mv(o.wrist, H.wrist, k)), elbow: go(mv(o.elbow, H.elbow, k)), shoulder: go(mv(o.shoulder, H.shoulder, k)), points: H.points.map((q: V, j: number) => go(mv(o.points[j], q, k))) } })
  }
  /** knee again from hip and ankle (.44 and .44), bent the way it was */
  function bend(L: any) { const h = L.hip, t = L.ankle, d = [t[0] - h[0], t[1] - h[1], t[2] - h[2]], l = Math.min(.875, Math.hypot(d[0], d[1], d[2])) || .01, u = d.map(x => x / Math.hypot(d[0], d[1], d[2])), k = [L.knee[0] - h[0], L.knee[1] - h[1], L.knee[2] - h[2]], n = k[0] * u[0] + k[1] * u[1] + k[2] * u[2], o = k.map((x, i) => x - u[i] * n), m = Math.hypot(o[0], o[1], o[2]) || 1, out = Math.sqrt(Math.max(0, .1936 - l * l / 4)); L.knee = h.map((x: number, i: number) => x + u[i] * l / 2 + o[i] / m * out) }

  /** the one place where the head is decided: walker's in, the blend out */
  let older: Head | null = null, goal: Head | null = null, lastDt = 1 / 60
  function view(walk: Head, dt = 1 / 60): Head { const H = blended(walk), to = { ...H }; let snap = false
    // only a fall or a knock may throw the head. Else: from one picture to the next it neither changes its way by more than 3 cm, nor its turning by more than 4 degrees, beyond what the mouse does
    // It brakes in time: without that it shot past the head, was set back, took that for speed and threw the view to and fro by over a metre (26 Dec, at a thin stem)
    if (body.w > 0 && shown && older && dt > 0 && !body.fallen && !((b.bumped ?? 0) > 0)) { const k = Math.min(3, dt / lastDt), s = shown, o = older, g = goal ?? shown, q = Math.min(4, (dt * 60) ** 2)
      if (Math.hypot(H.x - s.x, H.z - s.z) >= .6) snap = true
      else for (const [f, most] of [['x', .02], ['y', .024], ['z', .02], ['pitch', .05], ['roll', .05]] as const) { const a = most * q, v = (s[f] - o[f]) * k, e = g[f] - s[f], want = H[f] - g[f] + Math.sign(e) * Math.min(Math.abs(e), .8 * Math.sqrt(2 * a * Math.abs(e))); H[f] = s[f] + v + cl(want - v, -a, a) } }
    /* the catch: he turns to the jaws only as fast as a person can (about 6 radians a second, after a short start) */ if (hit >= 0 && shown) { const most = Math.min(6, 1 + 30 * hit) * dt; H.yaw = shown.yaw + cl(ang(H.yaw - shown.yaw), -most, most) }
    older = snap ? { ...H } : shown ? { ...shown } : null; goal = to; if (dt > 0) lastDt = dt
    shown = H
    // caught from behind: a person's neck does not get round far enough by Astra's clock, the eye is taken to the jaws and stays on them
    if (hit >= 0 && round && gape && last) { const flat = Math.hypot(gape[0] - H.x, gape[2] - H.z) || .01; return last = { ...H, yaw: last.yaw + cl(ang(Math.atan2(H.x - gape[0], H.z - gape[2]) - last.yaw), -9 * dt, 9 * dt), pitch: last.pitch + cl(cl(Math.atan2(gape[1] - H.y, flat), -.3, 1) - last.pitch, -4 * dt, 4 * dt) } }
    if (hit >= 0 || !gape || !dr && Math.abs(dy) < .01 && Math.abs(dp) < .01) { dy = dp = 0; last = { ...H }; return { ...H } /* a copy: what the page still does to the view (out of the wood, a fall) must not come back in here, or the eye hangs behind a thin stem */ }
    const flat = Math.hypot(gape[0] - H.x, gape[2] - H.z) || .01, k = dr * dr * (3 - 2 * dr), wy = ang(Math.atan2(H.x - gape[0], H.z - gape[2]) - H.yaw) * k, wp = (cl(Math.atan2(gape[1] - H.y, flat), -.3, .7) - H.pitch) * k
    dy += cl(ang(wy - dy), -5.5 * dt, 5.5 * dt); dp += cl(wp - dp, -2 * dt, 2 * dt)
    return last = { ...H, yaw: H.yaw + dy, pitch: H.pitch + dp } }
  function blended(walk: Head): Head {
    if (body.w <= 0 || !cur) return walk
    const E = body.eye, t = body.w
    // coming in, the walker's side of the blend is where his head was, carried along
    const q = lead && from ? { ...from, x: from.x + b.x - fromAt[0], z: from.z + b.z - fromAt[1] } : walk
    // the mouse turns the view at once; the body follows. Fallen, the head is the body's
    mind = cl(mind + (body.fallen ? -.12 : .06))
    const own = b.turn + ang(E.yaw - body.turn), yaw = E.yaw + ang(own - E.yaw) * mind
    const lean = b.settings.sway * cl(curve * b.speed * .011, -.07, .07)
    return { x: mix(q.x, E.x, t), y: mix(q.y, E.y, t) + (.014 * body.lift * b.settings.sway + clamber) * t, z: mix(q.z, E.z, t), yaw: q.yaw + ang(yaw - q.yaw) * t, pitch: mix(q.pitch, E.pitch, t), roll: mix(q.roll, E.roll + lean, t) }
  }
  // warm up while the page loads, a few hundred steps each: trunk, vault, twigs, shoulder on a stem, fall, winded
  for (const seedW of [3, 11]) { const g = () => ({ height: 0, kind: 'sand' }), q: any = new Person({ seed: seedW, ground: g })
    for (let i = 0; i < 1500; i++) { q.advance(TICK, { heading: 0, speed: 4.5, fear: seedW > 5 ? .95 : 0, trip: i === 800, breath: i > 1300 ? 1 : .2, hurt: i > 1000 ? .6 : 0, logs: [{ id: 'a', ax: -1, az: -5, bx: 1, bz: -5, r: .15, ay: .15, by: .15 }, { id: 'v', ax: -1.5, az: -14, bx: 1.5, bz: -14, r: .25, ay: .5, by: .5 }], stems: [{ x: .34, z: -18, r: .2 }], twigs: [{ id: 't', position: [.2, 1.5, -9] }], hunter: { x: 0, z: 9, footTime: i / 120 }, lookBack: i > 1200 ? 1 : 0 }); q.drain() } }
  return { breath: air, reseed(n: number) { seed = dice = n >>> 0; T = 0; sinceFall = runSince = 25; hurt = 0; look = 0; jumpAsk = -1; log.length = 0 }, walker: b, body, update, strike, loom, blow, unhush, view, stats, log, counts, get fatigue() { return p?.fatigue ?? 0 }, person: () => p, limp(side: number) { if (hurt > .15 && side === bad && !lead) (b as any).dipV -= .3 * hurt }, reset() { hit = -1; round = false; dr = dy = dp = 0; gape = last = null; if (lead) end(); w = 0; body.w = 0; hurt = 0; shown = older = null; way.reset() /* a teleport: nothing to blend from */ }, dispose() { removeEventListener('keydown', key) }, STRONG }
}
