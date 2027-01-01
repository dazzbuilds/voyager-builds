// Ground that answers: fresh prints in a moving window, grains and drops that fly from them, a sound for each ground, and what bends the grass
import * as THREE from 'three'
import { SEA, ROCKS, STACKS, BARRELS, CRATES, CHUTES, HOMES, GATE, height, slope, where, rng, cl, sm } from './coveplan.js'
import { step as sound } from './sound.js'
import { SEAS } from './cove_sea.js'

// shared with the ground's and the plants' shaders, which are built before this part is: a blank window until then
const blank = new THREE.DataTexture(new Uint8Array(2), 1, 1, THREE.RGFormat); blank.needsUpdate = true
export const TOUCH = { tH: { value: blank }, uH: { value: new THREE.Vector4(0, 0, 10, 0) }, bend: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, -99, 0, 0)) } }
export const SIZE = 10.24, TEX = 2048, DEEP = .03, HIGH = .012      // half a centimetre to the dot; what a full channel stands for, in metres
const MAX = 1400, GRAINS = 1100, DROPS = 160

export function kind(x, z) {
  for (const [a, b, s] of ROCKS) if (Math.hypot(x - a, z - b) < s * .9) return 'rock'
  for (const s of STACKS) if (Math.hypot(x - s.x, z - s.z) < s.r) return 'rock'
  for (const [a, b] of BARRELS) if (Math.hypot(x - a, z - b) < .27) return 'wood'
  for (const [a, b] of CRATES) if (Math.hypot(x - a, z - b) < .27) return 'wood'
  for (const c of CHUTES) { const dx = x - c.x, dz = z - c.z, along = dx * Math.sin(c.a) + dz * Math.cos(c.a), side = dx * Math.cos(c.a) - dz * Math.sin(c.a); if (Math.abs(along) < 1.42 && Math.abs(side) < .45) return 'wood' }
  for (const h of HOMES) if (Math.hypot(x - h.x, z - h.z) < h.r - .04) return 'wood'
  { const dx = x - GATE.x, dz = z - GATE.z, c = Math.cos(GATE.a), s = Math.sin(GATE.a), side = Math.abs(dx * c - dz * s), into = -(dx * s + dz * c); if (side < 1.1 && into > -1.2 && into < 8) return 'snow' }
  const y = height(x, z); if (y < SEA - .005) return 'water'; if (y < .2) return 'wet'; if (slope(x, z) > 1.15) return 'rock'
  const d = where(x, z).d; return y < 1.15 && d < 9 ? d < 7.3 ? 'sand' : 'earth' : y > .9 ? 'earth' : 'sand'
}
export const sink = (x, z) => ({ sand: .008, wet: .004, snow: .03, earth: .002 })[kind(x, z)] ?? 0
// where the thin water at the edge stands just now: the very line the ground's shader draws
const swash = (x, t) => .085 + .045 * Math.sin(t * .9 + x * .4) + .03 * Math.sin(t * .53 + x * 1.1 + 2)

// ---- the window of prints, drawn anew from a list whenever it changes: nothing to wrap, and old ones can fade
function printer(renderer) {
  const rt = new THREE.WebGLRenderTarget(TEX, TEX, { format: THREE.RGFormat, depthBuffer: false }); rt.texture.generateMipmaps = false
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
  const at = ['iA', 'iB', 'iC'].map(n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a })
  const m = new THREE.ShaderMaterial({ uniforms: { uH: TOUCH.uH }, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec4 iA, iB, iC; uniform vec4 uH; varying vec2 vQ, vW; varying vec4 vB, vC; varying float vT;
      void main(){ vec2 q = position.xy * iB.xy; float s = sin(iA.z), c = cos(iA.z); vec2 w = iA.xy + vec2(c, -s) * q.x + vec2(-s, -c) * q.y; vQ = q; vB = iB; vC = iC; vT = iA.w; vW = w; gl_Position = vec4((w - uH.xy) * 2. / uH.z, 0., 1.); }`,
    fragmentShader: `varying vec2 vQ, vW; varying vec4 vB, vC; varying float vT;
      float cap(vec2 p, vec2 a, vec2 b, float r0, float r1){ vec2 d = b - a; float k = clamp(dot(p - a, d) / dot(d, d), 0., 1.); return length(p - a - d * k) - mix(r0, r1, k); }
      void main(){ float soft = vC.x, press = 0., rim = 0., d;
        if (vT < .5) { vec2 p = vQ; vec2 heel = vec2(0., -.026);
          float toes = min(min(cap(p, heel, vec2(-.027, .024), .0085, .0048), cap(p, heel, vec2(0., .036), .0095, .0052)), cap(p, heel, vec2(.027, .024), .0085, .0048));
          // the web: between the outer toes, its front edge scalloped
          float ax = abs(p.x), side = ax - (p.y - heel.y) * .54, front = p.y - (.020 - .009 * abs(sin(ax * 116.))), web = max(max(side, front), heel.y - p.y);
          d = min(toes, web); press = max(smoothstep(soft, -soft, toes) * (.82 + .18 * smoothstep(-.01, .03, p.y)), smoothstep(soft, -soft, web) * .72);
          press = max(press, smoothstep(.0055, .001, min(min(length(p - vec2(-.030, .028)), length(p - vec2(0., .042))), length(p - vec2(.030, .028))))); }
        else if (vT < 1.5) { vec2 p = vQ / (vB.xy / 1.55); float r = length(p); d = (r - 1.) * min(vB.x, vB.y) / 1.55; press = smoothstep(1.02, .42, r) * (.82 + .18 * smoothstep(.0, .7, 1. - r)); }
        else { float half_ = vC.z, w = vC.y; vec2 p = vQ; float x = length(vec2(p.x, max(abs(p.y) - half_, 0.))); d = x - w; // ragged, not ruled: its width wanders and its floor is churned, by where it lies (so the pieces join)
          float a = sin(vW.x * 41. + vW.y * 23.) * sin(vW.x * 19. - vW.y * 37.), b = sin(vW.x * 97. - vW.y * 61.) * sin(vW.x * 53. + vW.y * 113.); w *= 1. + .16 * a + .07 * b; d = x - w;
          press = smoothstep(w, w * .55, x) * (.8 + .12 * b + .08 * cos(p.x * 170. + a * 3.)); }
        float out_ = (d - soft * 1.1) / (soft * .9 + .002); rim = d > -soft ? exp(-out_ * out_) : 0.;
        gl_FragColor = vec4(press * vB.z, rim * vB.w, 0., 1.); }` })
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh); const cam = new THREE.Camera(), was = new THREE.Color()
  return list => { let n = 0; const c = TOUCH.uH.value
    for (const s of list) { if (n >= MAX || s.k <= 0 || Math.abs(s.x - c.x) > SIZE / 2 + .5 || Math.abs(s.z - c.y) > SIZE / 2 + .5) continue
      at[0].array.set([s.x, s.z, s.yaw, s.type], n * 4); at[1].array.set([s.hw, s.hl, s.depth * s.k / DEEP, s.rim * s.k / HIGH], n * 4); at[2].array.set([s.soft, s.w || 0, s.half || 0, 0], n * 4); n++ }
    g.instanceCount = n; for (const a of at) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(1, n) * 4); a.needsUpdate = true }
    const rtWas = renderer.getRenderTarget(), auto = renderer.autoClear, alpha = renderer.getClearAlpha(), shadows = renderer.shadowMap.needsUpdate; renderer.getClearColor(was); renderer.shadowMap.needsUpdate = false
    renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); if (n) renderer.render(sc, cam)
    renderer.setRenderTarget(rtWas); renderer.setClearColor(was, alpha); renderer.autoClear = auto; renderer.shadowMap.needsUpdate = shadows; TOUCH.tH.value = rt.texture; c.w = 1; return n }
}

// ---- things that fly: grains and clumps (lit, with the sun), drops of water. Real gravity, and they stay where they fall
function flyers(scene, max, mat, rest) {
  const geo = new THREE.TetrahedronGeometry(1, 0), m = new THREE.InstancedMesh(geo, mat, max); m.frustumCulled = false; m.count = 0; m.name = 'grains'; m.setColorAt(0, new THREE.Color(1, 1, 1)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene?.add(m)
  const L = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); let frame = 0
  return { list: L, mesh: m,
    add(o) { if (L.length >= max) L.shift(); L.push(o) },
    step(dt, landed) { frame++; let n = 0
      for (let i = 0; i < L.length; i++) { const o = L[i]; if (o.rest === undefined) { o.vy -= 9.81 * dt; const d = 1 - o.drag * dt; o.vx *= d; o.vz *= d; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt
            if (o.floor === undefined || (frame + i) % 4 === 0) o.floor = height(o.x, o.z)
            if (o.vy < 0 && o.y <= o.floor + o.r * .5) { o.y = o.floor + o.r * .35; if (landed?.(o)) continue; o.rest = rest * (.6 + .8 * o.a) } }
          else if ((o.rest -= dt) <= 0) continue
        const k = o.rest === undefined ? 1 : Math.min(1, o.rest * 2.5); S.set(o.r * k, o.r * k * (o.rest === undefined ? 1 : .7), o.r * k)
        m.setMatrixAt(n, M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.a * 6, o.a * 17, o.a * 31)), S)); m.setColorAt(n, o.c); L[n++] = o }
      L.length = n; m.count = n; m.visible = n > 0; if (n) { for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true } } } }
}
const COL = { sand: [.95, .78, .52], wet: [.27, .20, .13], earth: [.24, .17, .10], snow: [.86, .9, .96] }

export async function covetouch({ renderer, scene } = {}) {
  const draw = renderer && printer(renderer), R = rng(4211), list = [], eye = new THREE.Vector3(0, -99, 0), U = TOUCH.uH.value
  const grains = flyers(scene, GRAINS, new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true }), 2.4), drops = flyers(scene, DROPS, new THREE.MeshStandardMaterial({ roughness: .08, envMapIntensity: 2.5, transparent: true, opacity: .75, depthWrite: false }), .05)
  let pushes = 0, pushes2 = 1, t = 0, dirty = true, fadeAt = 0, last = null, anchors = [], on = null
  const stamp = o => { list.push({ t, k: 1, yaw: 0, ...o }); if (list.length > MAX) { const i = list.findIndex(s => s.life !== Infinity); list.splice(Math.max(0, i), 1) } dirty = true }
  const near = (x, z, d = 7) => eye.y === -99 || Math.hypot(x - eye.x, z - eye.z) < d
  // how long a print stays, and how it looks in each ground
  const SOFT = { sand: { depth: .0075, rim: .0032, soft: .0042, life: 100 }, wet: { depth: .0065, rim: .0014, soft: .0016, life: 80 }, earth: { depth: .0022, rim: 0, soft: .004, life: 45 }, snow: { depth: .028, rim: .006, soft: .007, life: 120 } }
  // n bits thrown from a place: mostly along (dx, dz), some any way
  const spray = (k, x, y, z, n, speed, up, dx = 0, dz = 0, width = .02) => { if (!near(x, z)) return
    const col = COL[k] ?? COL.sand, clump = k === 'wet'
    for (let i = 0; i < n; i++) { const a = R() * 6.283, s = speed * (.25 + .75 * R()), ahead = (dx || dz) && R() < .55 ? 1 : 0, tone = .75 + .5 * R()
      const r = clump ? .0022 + .0055 * R() ** 2 : k === 'snow' ? .002 + .005 * R() ** 2 : .0016 + .0028 * R() ** 2
      grains.add({ x: x + (R() - .5) * width * 2, y: y + .004, z: z + (R() - .5) * width * 2, vx: Math.cos(a) * s * (ahead ? .35 : 1) + dx * s * ahead, vz: Math.sin(a) * s * (ahead ? .35 : 1) + dz * s * ahead, vy: up * (.25 + .75 * R()), r, a: R(), drag: clump ? .3 : 1.4, c: new THREE.Color(col[0] * tone, col[1] * tone, col[2] * tone) }) } }
  const wetDrops = (x, z, y, n, speed, up) => { if (!near(x, z)) return; for (let i = 0; i < n; i++) { const a = R() * 6.283, s = speed * (.2 + .8 * R()); drops.add({ x: x + (R() - .5) * .05, y: y + .01, z: z + (R() - .5) * .05, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: up * (.3 + .7 * R()), r: .003 + .007 * R() ** 2, a: R(), drag: .2, c: new THREE.Color(.75, .86, .9) }) } }
  const onThing = (x, y, z) => { const g = height(x, z); return y === undefined || y < g + .09 ? null : ROCKS.some(([a, b, s]) => Math.hypot(x - a, z - b) < s * 1.1) || STACKS.some(s => Math.hypot(x - s.x, z - s.z) < s.r) ? 'rock' : 'wood' }
  const loud = (x, z) => { if (eye.y === -99) return 1; const d = Math.hypot(x - eye.x, z - eye.z); return d < .6 ? 1 : d < 6 ? .6 / d : 0 }

  return {
    kind, sink, list, grains, drops, TOUCH, P: { height },
    foot({ x, y, z, yaw = 0, side = 1, power = 1 }) {
      const up = onThing(x, y, z), k = up ?? kind(x, z), p = cl(power, .2, 2), s = side === 'left' || side === 'l' || side < 0 ? -1 : 1, fx = -Math.sin(yaw), fz = -Math.cos(yaw), v = loud(x, z), g = up ? y : height(x, z)
      sound(k, v * (.55 + .4 * Math.min(1.3, p)))
      if (k === 'water') { wetDrops(x, z, Math.max(SEA, g), Math.round(8 + 10 * p), .35 + .25 * p, .5 + .5 * p); SEAS.splash?.(x, z, .12 + .1 * p); return k }
      const o = SOFT[k]; if (!o) return k
      stamp({ ...o, type: 0, x, z, y: g, yaw: yaw - s * .13, hw: .058, hl: .066, depth: o.depth * (.82 + .2 * p), rim: o.rim * (.7 + .35 * p), wash: k === 'wet' })
      // dry sand is kicked back; wet sand goes in a few clumps; snow in little puffs; earth hardly at all
      const n = k === 'sand' ? 22 + 26 * Math.max(0, p - .6) : k === 'wet' ? 4 + 6 * p : k === 'snow' ? 14 * p : 3 * p
      spray(k, x - fx * .02, g, z - fz * .02, Math.round(n), .22 + .38 * p, .25 + .45 * p, -fx, -fz)
      if (k === 'wet' && g < .15) wetDrops(x, z, g, Math.round(3 * p), .3 * p, .4 * p)
      return k },
    land({ x, y, z, speed = 3 }) {
      const up = onThing(x, y, z), k = up ?? kind(x, z), g = up ? y : height(x, z); sound(k, loud(x, z) * cl(.6 + speed / 10, .6, 1.3))
      if (k === 'water') { wetDrops(x, z, SEA, Math.round(20 + speed * 8), .4 + speed * .1, .8 + speed * .2); SEAS.splash?.(x, z, cl(speed / 8, .2, 1.4)); return k }
      const o = SOFT[k]; if (!o) return k
      if (speed > 2) { const r = cl(.06 + .009 * speed, .07, .15), soft = k === 'wet' ? .006 : .014; stamp({ type: 1, x, z, y: g, yaw: R() * 6, hw: r * 1.55, hl: r * 1.55 * 1.15, depth: k === 'earth' ? .004 : cl(.005 + .0022 * speed, .008, .027), rim: k === 'earth' ? .001 : cl(.0015 * speed, .002, .011), soft, life: o.life, wash: k === 'wet' }) }
      spray(k, x, g, z, Math.round(cl(speed * (k === 'sand' ? 24 : k === 'wet' ? 9 : 6), 8, 240)), .25 + speed * .13, .35 + speed * .17, 0, 0, .09)
      return k },
    trough({ x, y, z, yaw = 0, speed = 2, dt = 1 / 60 }) {
      const up = onThing(x, y, z), k = up ?? kind(x, z), g = up ? y : height(x, z), o = SOFT[k]
      if (k === 'water') { last = null; wetDrops(x, z, SEA, Math.round(speed * dt * 40), speed * .3, speed * .35); return k }
      if (!o) { last = null; return k }
      if (!last || t - last.t > .3 || Math.hypot(x - last.x, z - last.z) > .8) last = { x: x + Math.sin(yaw) * .04, z: z + Math.cos(yaw) * .04, t }
      const dx = x - last.x, dz = z - last.z, l = Math.hypot(dx, dz)
      if (l > .05) { const w = .11, rim = k === 'earth' ? .001 : .009; stamp({ type: 2, x: x - dx / 2, z: z - dz / 2, y: g, yaw: Math.atan2(-dx, -dz), hw: w * 1.6, hl: l / 2 + w * 1.6, w, half: l / 2, depth: k === 'earth' ? .0035 : k === 'snow' ? .03 : .018, rim, soft: k === 'wet' ? .006 : .012, life: o.life, wash: k === 'wet' }); last = { x, z, t }
        if ((pushes = (pushes + 1) % 3) === 0) { const s = pushes2 = -pushes2, a = yaw - s * .5; stamp({ type: 1, x: x + Math.cos(yaw) * s * .15, z: z - Math.sin(yaw) * s * .15, y: g, yaw: a, hw: .034, hl: .085, depth: k === 'earth' ? .002 : .009, rim: k === 'earth' ? 0 : .004, soft: .008, life: o.life, wash: k === 'wet' }) } } else last.t = t
      // thrown off to both sides of the belly
      const n = speed * dt * (k === 'sand' ? 90 : 35); for (const s of [-1, 1]) { const m = Math.floor(n + R()); if (m) spray(k, x + Math.cos(yaw) * s * .11, g, z - Math.sin(yaw) * s * .11, m, .2 + speed * .22, .25 + speed * .2, Math.cos(yaw) * s, -Math.sin(yaw) * s) }
      return k },
    step(dt, me, cam) {
      t += dt; if (cam) eye.copy(cam.position ?? cam)
      const p = me?.p
      if (p) {
        // the window keeps round him, moved a metre at a time and by whole dots so that nothing crawls
        if (!U.w || Math.abs(p.x - U.x) > 1.2 || Math.abs(p.z - U.y) > 1.2) { const dot = SIZE / TEX; U.x = Math.round(p.x / dot) * dot; U.y = Math.round(p.z / dot) * dot; U.z = SIZE; dirty = true }
        // where each sling stands it has pressed the ground
        for (const s of me.slings || []) if (!s.dented) { s.dented = true; const k = kind(s.x, s.z); if (SOFT[k]) stamp({ type: 1, x: s.x, z: s.z, y: s.y, yaw: 0, hw: .15, hl: .15, depth: k === 'earth' ? .005 : .016, rim: k === 'earth' ? .001 : .006, soft: .01, life: Infinity }) }
        // grass gives way round him, and swings back where he was a moment ago
        const B = TOUCH.bend.value, moving = me.mode !== 'sling' && me.mode !== 'air'
        B[0].set(p.x, p.y, p.z, moving || p.y - height(p.x, p.z) < .15 ? 1 : 0)
        if (!on || Math.hypot(p.x - on.x, p.z - on.z) > .22) { if (on && B[0].w) anchors.unshift({ ...on, t }); on = { x: p.x, y: p.y, z: p.z }; anchors.length = Math.min(3, anchors.length) }
        for (let i = 1; i < 4; i++) { const a = anchors[i - 1], age = a ? t - a.t : 9; age < 1.6 ? B[i].set(a.x, a.y, a.z, Math.exp(-age * 2.6) * Math.cos(age * 10)) : B[i].w = 0 }
      }
      // old prints sink away; in the wet edge the next wash takes them
      if (t > fadeAt) { fadeAt = t + .25; const water = SEAS.now ?? t
        for (let i = list.length - 1; i >= 0; i--) { const s = list[i]; if (s.wash && !s.gone && s.y < swash(s.x, water) + .004 && t - s.t > .4) s.gone = t
          const k = s.gone ? Math.max(0, 1 - (t - s.gone) / 1.2) : cl((s.life - (t - s.t)) / 10, 0, 1); if (k !== s.k) { s.k = k; dirty = true } if (k <= 0) list.splice(i, 1) } }
      grains.step(dt); drops.step(dt, o => { if (o.floor < SEA + .01 && R() < .3) SEAS.splash?.(o.x, o.z, .06); return true })
      if (dirty && draw) { draw(list); dirty = false } }
  }
}
