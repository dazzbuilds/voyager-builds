// scripts/look.sh src/sound/check.mjs [walk|parts|scenes|roar|small] [out folder] [seconds] [scene]     renders what would be heard into a wav (OfflineAudioContext in step with the walk), and writes down every sound. Then: python3 src/sound/check.py <folder>
import fs from 'node:fs'; import path from 'node:path'; import { open, say, HOME, power } from '../../scripts/lib.mjs'
const [what = 'walk', out = 'out/check', most = '460', scene = ''] = process.argv.slice(2), dir = path.resolve(HOME, out); fs.mkdirSync(dir, { recursive: true })
const a = await open('manual&only=walk,behave,animals,touch,sound&' + (scene ? `scene=${scene}` : 'guest=none'), [640, 360]); if (a.broken) { say(a.log); process.exit(1) }
const R = 32000
async function fetchWav(name) {
  const n = await a.page.evaluate(() => { const b = window.B, L = b.getChannelData(0), Rr = b.getChannelData(1), q = new Int16Array(L.length * 2); for (let i = 0; i < L.length; i++) { q[2 * i] = Math.max(-32768, Math.min(32767, Math.round(L[i] * 32767))); q[2 * i + 1] = Math.max(-32768, Math.min(32767, Math.round(Rr[i] * 32767))) } window.Q = new Uint8Array(q.buffer); return window.Q.length })
  const parts = []; for (let o = 0; o < n; o += 3 << 20) parts.push(Buffer.from(await a.page.evaluate(([o]) => { const s = window.Q.subarray(o, o + (3 << 20)); let t = ''; for (let i = 0; i < s.length; i += 32768) t += String.fromCharCode.apply(null, s.subarray(i, i + 32768)); return btoa(t) }, [o]), 'base64'))
  const d = Buffer.concat(parts), h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(R, 24); h.writeUInt32LE(R * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); fs.writeFileSync(path.join(dir, name), Buffer.concat([h, d]))
}
if (what === 'walk') {
  const info = await a.page.evaluate(async ([R, most]) => {
    const W = walk, c = W.ctx, S = W.systems.get('sound').api, A = W.systems.get('walk').api, ORDER = ['walk', 'behave', 'animals', 'touch', 'sound'], dt = 1 / 30
    const off = new OfflineAudioContext(2, R * most, R), M = await S.attach(off, true); A.guide(true, 0); const P = c.world.walk; let length = 0; for (let i = 1; i < P.length; i++) length += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z)
    const track = [], steps = [], told = []; for (const n of ['trex1', 'lift', 'dash']) c.events.on(n, e => told.push({ t: off.currentTime, n, state: e.state, run: e.run })); c.events.on('step', e => steps.push({ t: off.currentTime, who: e.who, x: e.position.x, z: e.position.z }))
    let p = off.suspend(dt); const all = off.startRendering(); let k = 1, end = 0; const t0 = performance.now()
    for (;; k++) { await p; c.time += dt; for (const n of ORDER) W.systems.get(n)?.update?.(dt, c.time); c.camera.updateMatrixWorld()
      if (k % 3 === 0) { const v = c.visitor; track.push([+off.currentTime.toFixed(3), +A.metre().toFixed(2), +v.position.x.toFixed(2), +v.position.z.toFixed(2), +S.quiet.toFixed(2), M.voices.length]) }
      if (!end && A.metre() > length - 1) end = off.currentTime + 14
      const next = (k + 1) * dt; if ((end && next > end) || next > most - .1) break; p = off.suspend(next); off.resume() }
    off.resume(); window.B = await all; const n = Math.round((k + 1) * dt * R); const cut = new AudioBuffer({ numberOfChannels: 2, length: Math.min(n, B.length), sampleRate: R }); for (const ch of [0, 1]) cut.copyToChannel(B.getChannelData(ch).subarray(0, cut.length), ch); window.B = cut
    return { seconds: cut.length / R, wall: (performance.now() - t0) / 1000, track, steps, told, log: M.log, stats: S.stats, voices: M.most, dropped: M.dropped, bytes: M.bytes, sounds: M.sounds.size, metre: A.metre(), pcm: [...M.sounds.values()].reduce((s, q) => s + q.buf.length * q.buf.numberOfChannels * 4, 0) }
  }, [R, +most])
  await fetchWav('walk.wav'); fs.writeFileSync(path.join(dir, 'walk.json'), JSON.stringify(info))
  console.log(`walk: ${info.seconds.toFixed(0)} s to metre ${info.metre.toFixed(0)}, rendered in ${info.wall.toFixed(0)} s; ${info.log.length} sounds, most voices ${info.voices}, dropped ${info.dropped}; files ${info.sounds}, ${(info.bytes / 1e6).toFixed(2)} MB, decoded ${(info.pcm / 1e6).toFixed(0)} MB`)
  const s = info.stats; console.log(`cost: update ${(s.ms / s.n).toFixed(3)} ms per 10th of a second (worst ${s.worst.toFixed(1)}), events ${(s.eventMs / Math.max(1, s.events)).toFixed(3)} ms each, ${s.events}; per picture ${((s.ms + s.eventMs) / (info.seconds * 60)).toFixed(3)} ms`)
} else if (what === 'roar') {
  // the hush at the lake, then the roar beside a running-past hunter; own events, the camera stands. 4th argument: the roar 1|2|3
  const info = await a.page.evaluate(async ([R]) => {
    const W = walk, c = W.ctx, sys = W.systems.get('sound'), S = sys.api, E = c.events, T = W.THREE, dur = 100, dt = 1 / 30, off = new OfflineAudioContext(2, R * dur, R), M = await S.attach(off, true), cam = c.camera, P = c.world.walk
    const H = (x, z) => c.world.height(x, z); let ex, ez, fx, fz
    const stand = metre => { let l = 0, i = 1; for (; i < P.length - 1; i++) { l += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); if (l >= metre) break } const n = P[Math.min(P.length - 1, i + 4)]; ex = P[i].x; ez = P[i].z; const d = Math.hypot(n.x - ex, n.z - ez) || 1; fx = (n.x - ex) / d; fz = (n.z - ez) / d; c.visitor.position.set(ex, H(ex, ez), ez); cam.position.set(ex, H(ex, ez) + 1.68, ez); cam.lookAt(ex + fx, H(ex, ez) + 1.68, ez + fz); cam.updateMatrixWorld() }
    const plan = [], marks = [], add = (t, label, f) => plan.push({ t, label, f })
    add(0, 'at 90', () => stand(90)); add(10, 'at 184', () => stand(184)); add(22, 'there', () => E.emit('trex1', { state: 'there' })); add(34, 'gone', () => E.emit('trex1', { state: 'gone' }))
    add(56, 'at 237', () => stand(237))
    let at, dir; const say = state => () => { if (!at) { const x = ex + fx * 13, z = ez + fz * 13; at = [x, H(x, z) + 3.2, z]; dir = [-fx, 0, -fz] } E.emit('roar', { state, at, dir, gape: 40 }) }
    add(64, 'notice', say('notice')); add(66, 'in', say('in')); add(67.2, 'open', say('open')); add(67.7, 'peak', say('peak')); add(70.6, 'close', say('close')); add(71.2, 'out', say('out'))
    plan.sort((x, y) => x.t - y.t); let p = off.suspend(dt); const all = off.startRendering(); let k = 1, i = 0
    for (;; k++) { await p; const now = off.currentTime; while (i < plan.length && plan[i].t <= now) { marks.push({ t: +now.toFixed(2), label: plan[i].label }); plan[i++].f() } c.time += dt; sys.update(dt, c.time); const next = (k + 1) * dt; if (next > dur - .1) break; p = off.suspend(next); off.resume() }
    off.resume(); window.B = await all
    return { marks, log: M.log, voices: M.most, dropped: M.dropped }
  }, [R])
  await fetchWav('roar.wav'); fs.writeFileSync(path.join(dir, 'roar.json'), JSON.stringify(info)); console.log(`roar: ${info.log.length} sounds, most voices ${info.voices}, dropped ${info.dropped}`)
} else if (what === 'small') {
  // turtles (L4's events), then shorebirds (L5's): camera and places from a way given as 4th argument (a land.json with 'walk'), else the walk's own
  const wayFile = process.argv[5], wayPts = wayFile ? JSON.parse(fs.readFileSync(wayFile, 'utf8')).walk : null
  const info = await a.page.evaluate(async ([R, way_]) => {
    const W = walk, c = W.ctx, sys = W.systems.get('sound'), S = sys.api, E = c.events, T = W.THREE, dur = 25, dt = 1 / 30, off = new OfflineAudioContext(2, R * dur, R), M = await S.attach(off, true), cam = c.camera
    S.birds?.()
    if (way_) c.world.walk = way_.map(([x, z]) => new T.Vector3(x, c.world.height(x, z), z)); const P = c.world.walk
    const way = m => { let l = 0; for (let i = 1; i < P.length; i++) { const n = Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); if (l + n >= m) { const k = (m - l) / n; return [P[i - 1].x + (P[i].x - P[i - 1].x) * k, P[i - 1].z + (P[i].z - P[i - 1].z) * k] } l += n } return [P[0].x, P[0].z] }
    const stand = (from, look) => { const [x, z] = from, y = c.world.height(x, z); c.visitor.position.set(x, y, z); cam.position.set(x, y + 1.68, z); cam.lookAt(look[0], y + 1.68, look[1]); cam.updateMatrixWorld() }
    const at = metre => stand(way(metre), way(metre + 6))
    // turtles: their log at (2.5, 85.5), seen from 13 m
    const log = [2.5, 85.5]; let near = 0, best = 1e9; for (let m = 90; m < 200; m += .5) { const [x, z] = way(m), d = Math.abs(Math.hypot(x - log[0], z - log[1]) - 13); if (d < best) { best = d; near = m } }
    const slide = (kg, dx) => () => E.emit('splash', { position: new T.Vector3(log[0] + dx, c.world.height(...log), log[1] + dx * .4), strength: .1 + kg / 30, who: 'turtle', kg })
    const plan = [], marks = [], add = (t, label, f) => plan.push({ t, label, f })
    add(0, 'turtles', () => at(near)); add(3, 'one', slide(5, -.8)); add(4.8, 'two', slide(2, .2)); add(6.3, 'three', slide(8, .9)); add(8.4, 'four', slide(3.5, -.3));
    [[2, .2], [8, .9], [4, -.6], [3, .5], [6, -1.1]].forEach(([kg, x], i) => add(11 + i * .09, 'all', slide(kg, x)))
    // birds: the freeze at metre 153.5, the flush at 154.5
    add(14.8, 'walking', () => at(153.3)); add(16.9, 'freeze', () => at(153.7))
    add(18, 'flush', () => { at(154.5); const V = way(158), A = way(167), l = Math.hypot(A[0] - V[0], A[1] - V[1]) || 1, fx = (A[0] - V[0]) / l, fz = (A[1] - V[1]) / l, a = 35 * Math.PI / 180, fw = Math.cos(a) * 15.5, side = Math.sin(a) * 15.5
      E.emit('flush', { position: new T.Vector3(-34.6, c.world.height(-34.6, 53.6) + .5, 53.6), to: new T.Vector3(V[0] + fx * fw + fz * side, c.world.height(V[0], V[1]) + 1, V[1] + fz * fw - fx * side) }) })
    plan.sort((x, y) => x.t - y.t); let p = off.suspend(dt); const all = off.startRendering(); let k = 1, i = 0
    for (;; k++) { await p; const now = off.currentTime; while (i < plan.length && plan[i].t <= now) { marks.push({ t: +now.toFixed(2), label: plan[i].label }); plan[i++].f() } c.time += dt; sys.update(dt, c.time); const next = (k + 1) * dt; if (next > dur - .1) break; p = off.suspend(next); off.resume() }
    off.resume(); window.B = await all
    return { marks, log: M.log, voices: M.most, dropped: M.dropped, near }
  }, [R, wayPts])
  await fetchWav('small.wav'); fs.writeFileSync(path.join(dir, 'small.json'), JSON.stringify(info)); console.log(`small: ${info.log.length} sounds, most voices ${info.voices}, turtles seen from metre ${info.near}`)
} else if (what === 'scenes') {
  // the first meeting at the lake and the hunter running past, with the beds, at the places of the walk's own data; the camera stands and looks along the way
  const info = await a.page.evaluate(async ([R]) => {
    const W = walk, c = W.ctx, sys = W.systems.get('sound'), S = sys.api, E = c.events, T = W.THREE, dur = 84, dt = 1 / 30, off = new OfflineAudioContext(2, R * dur, R), M = await S.attach(off, true), cam = c.camera, P = c.world.walk
    const st = (await c.load.json('world/land.json')).stations, find = re => st.find(s => re.test(s.name)), H = (x, z) => c.world.height(x, z)
    let ex, ez, fx, fz; const stand = s => { let k = 0, best = 1e9; for (let i = 0; i < P.length - 1; i++) { const d = Math.hypot(P[i].x - s.at[0], P[i].z - s.at[1]); if (d < best) { best = d; k = i } } const n = P[Math.min(P.length - 1, k + 4)]; ex = P[k].x; ez = P[k].z; const l = Math.hypot(n.x - ex, n.z - ez) || 1; fx = (n.x - ex) / l; fz = (n.z - ez) / l; c.visitor.position.set(ex, H(ex, ez), ez); cam.position.set(ex, H(ex, ez) + 1.68, ez); cam.lookAt(ex + fx, H(ex, ez) + 1.68, ez + fz); cam.updateMatrixWorld() }
    /** ahead, right -> world */ const to = (a, r) => [ex + fx * a - fz * r, ez + fz * a + fx * r], V = (a, r) => { const [x, z] = to(a, r); return new T.Vector3(x, H(x, z), z) }
    let m_ = 0, P237 = null; for (let i = 1; i < P.length; i++) { m_ += Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z); if (m_ >= 237) { P237 = [P[i].x, P[i].z]; break } }
    const plan = [], marks = [], add = (t, label, f) => plan.push({ t, label, f })
    const lake = find(/in the light/i)
    add(0, 'at the lake', () => stand(lake)); const say_ = state => () => E.emit('trex1', { state }); add(8, 'there', say_('there')); add(12, 'seen', say_('seen')); add(17, 'walk', say_('walk')); add(21, 'gone', say_('gone'))
    add(46, 'at the crossing', () => stand({ at: P237 }))
    // the run: from the left across the way, nearest 11.5 m, to a stand 16 m away on the right
    let t = 50, foot = 1; const step = (a, r, run) => { const p = V(a, r + .5 * (foot = -foot)); E.emit('step', { who: 'trex1', position: p, turn: 0, weight: run ? 14000 : 7000, length: .85, inWater: false, foot: 'foot', run, push: run ? 1.45 : 1, speed: run ? 5.5 : 1.2 }) }
    for (let r = -32; r <= 10; r += 2.4) { const a = 11.5 + Math.max(0, -r) * .15 + Math.max(0, r - 3) * .5; add(t, `run ${r.toFixed(0)}`, () => step(a, r, true)); add(t + .28, 'lift', () => E.emit('lift', { who: 'trex1', position: V(a, r), turn: 0, weight: 9000, length: .85, foot: 'foot', side: 1, speed: 5.5, run: true })); t += .43 }
    const stood = t; let u = stood + 9.6; for (let i = 0; i < 14; i++) { const r = 10 + i * 1.5; add(u, `walk ${r.toFixed(0)}`, () => step(12, r, false)); u += .95 }
    const fell = (at, kind, a, r, s, place) => add(at, 'tree ' + kind, () => E.emit('timber', { kind, position: V(a, r), energy: 9000, strength: s, place }))
    fell(53.2, 'crack', 9, -9, .9, 1); fell(54.6, 'thud', 9, -7, .9, 1); fell(55, 'crack', 8, -3, .8, 2); fell(56.5, 'thud', 8, -2, .8, 2); fell(57, 'crack', 9, 4, 1, 3)
    plan.sort((x, y) => x.t - y.t); let p = off.suspend(dt); const all = off.startRendering(); let k = 1, i = 0
    for (;; k++) { await p; const now = off.currentTime; while (i < plan.length && plan[i].t <= now) { marks.push({ t: +now.toFixed(2), label: plan[i].label }); plan[i++].f() } c.time += dt; sys.update(dt, c.time); const next = (k + 1) * dt; if (next > dur - .1) break; p = off.suspend(next); off.resume() }
    off.resume(); window.B = await all
    return { marks, stood, log: M.log, voices: M.most, dropped: M.dropped }
  }, [R])
  await fetchWav('scenes.wav'); fs.writeFileSync(path.join(dir, 'scenes.json'), JSON.stringify(info)); console.log(`scenes: ${info.log.length} sounds, most voices ${info.voices}, dropped ${info.dropped}`)
} else {
  // known sounds at known times, no beds: feet, direction, a falling trunk, the hush
  const info = await a.page.evaluate(async ([R]) => {
    const W = walk, c = W.ctx, S = W.systems.get('sound').api, E = c.events, T = W.THREE, dur = 30, off = new OfflineAudioContext(2, R * dur, R)
    const M = await S.attach(off, true); const cam = c.camera, at0 = new T.Vector3(20, c.world.height(20, 20) + 1.68, 20); cam.position.copy(at0); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld()
    const P = (dx, dz) => new T.Vector3(20 + dx, c.world.height(20 + dx, 20 + dz), 20 + dz), me = (side) => E.emit('step', { who: 'visitor', position: P(side * .1, 0), turn: 0, weight: 90, length: .3, inWater: false, foot: 'human', side, ground: ['mud', 'litter', 'sand'][side + 1], wet: .5, depth: 0, force: .6, slip: false })
    const beast = (who, dx, dz, weight, push = 1) => E.emit('step', { who, position: P(dx, dz), turn: 0, weight, length: .6, inWater: false, foot: 'foot', push })
    const plan = [], add = (t, label, f, d = 0) => plan.push({ t, label, f, d })
    for (let i = 0; i < 8; i++) add(3 + i * .7, 'own', () => me(i % 2 ? 1 : -1))
    add(9, 'left', () => beast('edmonto_t1', -10, 0, 2600), 10); add(11, 'right', () => beast('edmonto_t2', 10, 0, 2600), 10); add(13, 'ahead', () => beast('edmonto_t3', 0, -10, 2600), 10)
    add(15, 'trex', () => beast('trex_t', -3, -20, 8000), 20.3); add(17, 'trexrun', () => beast('trex_t2', 2, -14, 9000, 1.6), 14.3); add(19, 'trike', () => beast('trike_t', 4, -12, 2500), 12.8)
    add(21, 'crack', () => E.emit('timber', { kind: 'crack', position: P(5, -9), energy: 4000, strength: .5, place: 1 }), 10.3); add(23.2, 'thud', () => E.emit('timber', { kind: 'thud', position: P(8, -9), energy: 9000, strength: .6, place: 1 }), 12)
    plan.sort((a, b) => a.t - b.t); let p = off.suspend(plan[0].t); const all = off.startRendering(), done = []
    for (let i = 0; i < plan.length; i++) { await p; done.push({ t: off.currentTime, label: plan[i].label, d: plan[i].d }); plan[i].f(); if (i + 1 < plan.length) p = off.suspend(plan[i + 1].t); off.resume() }
    window.B = await all
    const L = window.B.getChannelData(0), Q = window.B.getChannelData(1), fit = []
    for (const l of M.log) { if (!/^(me_|step_walk|step_run)/.test(l.kind)) continue; const s = M.sounds.get(l.name), d = s.buf.getChannelData(0), n = Math.round(Math.min(.35, s.buf.duration / l.rate - .01) * R), ref = new Float32Array(n); for (let i = 0; i < n; i++) { const u = (s.on + i / R * l.rate - .02) * s.buf.sampleRate, k = Math.max(0, Math.floor(u)); ref[i] = d[k] ?? 0 }
      const at = Math.round((l.contact + l.d / 343 - .02) * R); let best = 0, lag = 0; for (let j = -1600; j <= 1600; j++) { let c = 0; for (let i = 0; i < n; i += 1) { const k = at + j + i; c += ref[i] * ((L[k] ?? 0) + (Q[k] ?? 0)) } if (c > best) { best = c; lag = j } } fit.push([l.who, l.name, +(lag / R * 1000 - 4).toFixed(1)]) }
    return { events: done, log: M.log, voices: M.most, fit }
  }, [R])
  await fetchWav('parts.wav'); fs.writeFileSync(path.join(dir, 'parts.json'), JSON.stringify(info)); console.log(`parts: ${info.events.length} events, ${info.log.length} sounds`)
}
const p = power(); console.log(`${p.on}, ${p.watt} W, others: ${p.others.length}`); say(a.log); await a.close(); process.exit(0)
