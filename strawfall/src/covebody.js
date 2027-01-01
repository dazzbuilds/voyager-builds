// What Tuft sees of himself: his whole body under his eyes (breast, belly, flippers, legs and webbed feet), the tip of the beak low in the view and a few yellow brow feathers.
// The body is the penguin the others see, reshaped for his own eye and moved by its own few bones; the feet go where covefly's gait puts them.
import * as THREE from 'three'
import { one } from './flock.js'
import { J } from './joints.js'
import { floor } from './covefly.js'
const lim = (x, a, b) => Math.min(b, Math.max(a, x))
// Beak and brows are laid out on the picture itself, so they cover the same part of it at every angle of view and window shape:
// each corner is (across -1..1, up -1..1, how far in metres) and is put back into camera space whenever the lens changes
function onPicture(n, alpha) {
  const u = new Float32Array(n * 3), col = new Float32Array(n * (alpha ? 4 : 3)), g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(col, alpha ? 4 : 3))
  g.lay = (h, a) => { const P = g.attributes.position.array; for (let i = 0; i < n * 3; i += 3) { const d = u[i + 2]; P[i] = u[i] * h * a * d; P[i + 1] = u[i + 1] * h * d; P[i + 2] = -d } g.attributes.position.needsUpdate = true; g.computeVertexNormals() }
  return Object.assign(g, { u, col })
}
const grid = (nx, ny, flip) => { const idx = []; for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; flip ? idx.push(a, a + nx, a + 1, a + 1, a + nx, a + nx + 1) : idx.push(a, a + 1, a + nx, a + 1, a + nx + 1, a + nx) } return idx }
// the upper beak seen from behind: a rounded ridge, red-orange, dark along the sides and lost in the dark towards the face
function beakShape() {
  const NX = 15, NY = 20, g = onPicture(NX * NY, true), C = new THREE.Color(), red = new THREE.Color(0x9c3d22), horn = new THREE.Color(0xc0673a), dark = new THREE.Color(0x24100b), black = new THREE.Color(0x0c0a09)
  for (let j = 0; j < NY; j++) { const t = j / (NY - 1), w = .098 * Math.pow(1 - Math.pow(t, 2.4), .62) * (1 - .22 * t) + .004 * (1 - t)          // t: 0 at the face, 1 at the tip
    for (let i = 0; i < NX; i++) { const s = i / (NX - 1) * 2 - 1, k = j * NX + i, round = Math.sqrt(Math.max(0, 1 - s * s)), x = s * w, y = -1.09 + .265 * t - .022 * (1 - round) - (t > .9 ? (t - .9) * .09 : 0)
      g.u.set([x, y, .1 + .022 * t - .009 * round], k * 3)
      C.copy(red).lerp(horn, Math.max(0, 1 - Math.abs(s) * 3) * .7).lerp(dark, Math.min(1, Math.pow(Math.abs(s), 2.2) + (Math.abs(Math.abs(s) - .46) < .08 ? .45 : 0))).lerp(black, Math.max(0, 1 - (t - .12) / .34)); const grain = .9 + .2 * (Math.abs(Math.sin(i * 91.7 + j * 47.3) * 43758.5) % 1)
      g.col.set([C.r * grain, C.g * grain, C.b * grain, Math.abs(s) > .99 ? 0 : Math.abs(s) > .8 ? .8 : 1], k * 4) } }
  g.setIndex(grid(NX, NY)); return g
}
// single thin feathers from just outside an upper corner, arching out and down; swept: 0 calm .. 1 streaming back
const FN = 11, SEG = 9
function browShape(side) {
  const g = onPicture(FN * SEG * 2), R = (f, k) => Math.abs(Math.sin(f * 127.1 + k * 311.7 + side * 74.7) * 43758.5453) % 1, idx = []
  for (let f = 0; f < FN; f++) { for (let j = 0; j < SEG; j++) { const tone = (.6 + .5 * R(f, 6)) * (.55 + .5 * j / (SEG - 1)); for (let e = 0; e < 2; e++) g.col.set([.40 * tone, .27 * tone, .055 * tone], ((f * SEG + j) * 2 + e) * 3) }
    for (let j = 0; j < SEG - 1; j++) { const a = (f * SEG + j) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  g.setIndex(idx)
  g.shape = (swept, wave, t) => { for (let f = 0; f < FN; f++) { const x0 = .73 + .22 * R(f, 1), y0 = 1.03 + .03 * R(f, 2), out = (.04 + .11 * R(f, 3)) * (1 + .7 * swept), drop = (.12 + .14 * R(f, 4)) * (1 - .55 * swept), lift = .02 + .05 * R(f, 5), w = .006 + .005 * R(f, 7), sway = Math.sin(t * (1.6 + 29 * swept) + f * 1.9) * wave
      for (let j = 0; j < SEG; j++) { const k = j / (SEG - 1), x = side * (x0 + out * k), y = y0 + lift * Math.sin(Math.PI * k) * (1 - k) - drop * k * k + sway * k * k, half = w * (1 - k * .9)
        for (let e = 0; e < 2; e++) g.u.set([x + (e ? half : -half) * .45, y + (e ? half : -half), .09 + .004 * R(f, 8)], ((f * SEG + j) * 2 + e) * 3) } } }
  g.shape(0, 0, 0); return g
}

// ---------------- the body. Bones: 0 trunk, 1 2 flippers, 3 4 legs, 5 6 feet; L (+x) first
const sm = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
// his own eye sits behind and above a real penguin's, so that he sees his feet: the breast is leant back, the head is pressed down out of the way
const lean = y => .032 + .133 * sm(.045, .2, y)
const SH = [.084, .256, .062 - .15], FOOT = [.056, .018, -.012], LEG = [.053, .066, -.02], TIPD = [.6, -.8, 0]
function shape(geo) {
  const g = geo.clone(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, n = P.count, ji = new Uint8Array(n * 4), jw = new Float32Array(n * 4)
  let white = 0, best = 9; for (let i = 0; i < n; i++) { const d = Math.abs(P.getX(i)) + Math.abs(P.getY(i) - .2) + Math.max(0, .1 - P.getZ(i)) * 3; if (d < best) best = d, white = i }          // a place in the middle of the white breast
  const wu = U.getX(white), wv = U.getY(white), M = new THREE.Vector3(), pale = new Uint8Array(n)
  for (let i = 0; i < n; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i), head = 0, wl = 0, wr = 0, tail = 0
    for (let k = 0; k < 4; k++) { const b = SI.getComponent(i, k), w = SW.getComponent(i, k); if (b >= 3 && b <= 5) head += w; else if (b === 6) wl += w; else if (b === 7) wr += w; else if (b === 8) tail += w }
    const wing = Math.min(1, wl + wr), side = x > 0 ? 0 : 1, ax = Math.abs(x), back = sm(-.064, -.044, z) * sm(.45, .15, tail)          // not the stiff tail, which also reaches the ground
    const foot = wing < .5 && y < .031 && z > -.045 && tail < .3 && ax > .006 && ax < .115 ? 1 : 0, leg = 0          // the feet come away from the trunk; the legs between are drawn by themselves
    const W = [[0, 1 - wing - foot - leg], [1 + side, wing], [3 + side, leg], [5 + side, foot]].sort((a, b) => b[1] - a[1]); W.forEach(([b, w], k) => { ji[i * 4 + k] = b; jw[i * 4 + k] = Math.max(0, w) })
    let Z = z - (wing > .5 ? .15 : lean(y))
    const h = Math.max(sm(.0, .7, head), sm(.29, .34, y)) * (1 - wing); if (h > 0) { x *= 1 - .45 * h; if (y > .272) y += (.272 + (y - .272) * .1 - y) * h; Z += (Math.min(Z, -.045) - Z) * h }
    P.setXYZ(i, x, y, Z)
    // the pressed-down head is breast as far as he can see: white, and lit as one round swelling
    if (h > .08) pale[i] = 1; if (h > 0) { M.set(x * 7, .75, (Z + .07) * 7).normalize(); const nx = N.getX(i) * (1 - h) + M.x * h, ny = N.getY(i) * (1 - h) + M.y * h, nz = N.getZ(i) * (1 - h) + M.z * h, l = Math.hypot(nx, ny, nz) || 1; N.setXYZ(i, nx / l, ny / l, nz / l) } }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(ji, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(jw, 4))
  // a triangle that touches the pale part is pale all over: its corners are its own, or the colours between would be dragged across it
  const isFoot = v => ji[v * 4] >= 5 && jw[v * 4] > .5, I = [], G_ = g.index.array, extra = []; for (let i = 0; i < G_.length; i += 3) { const k = isFoot(G_[i]) + isFoot(G_[i + 1]) + isFoot(G_[i + 2]); const low = k === 0 && [0, 1, 2].every(j => P.getY(G_[i + j]) < .068 && P.getZ(G_[i + j]) > -.3 + .15 && Math.abs(P.getX(G_[i + j])) < .12)          // the old legs, left behind
    if (k === 3 || k === 0 && !low) I.push(G_[i], G_[i + 1], G_[i + 2]) }
  for (let i = 0; i < I.length; i += 3) if (pale[I[i]] || pale[I[i + 1]] || pale[I[i + 2]]) for (let k = 0; k < 3; k++) { extra.push(I[i + k]); I[i + k] = n + extra.length - 1 }
  for (const [name, a] of Object.entries(g.attributes)) { const s = a.itemSize, arr = new a.array.constructor((n + extra.length) * s); arr.set(a.array); extra.forEach((v, j) => { for (let c = 0; c < s; c++) arr[(n + j) * s + c] = a.array[v * s + c] }); if (name === 'uv') for (let j = 0; j < extra.length; j++) arr[(n + j) * 2] = wu, arr[(n + j) * 2 + 1] = wv; g.setAttribute(name, new THREE.BufferAttribute(arr, s)) }
  g.setIndex(I); g.computeBoundingSphere(); return g
}

// small feathers standing off the breast, so that its edge is soft and it is plainly made of feathers. Each takes its colour from where it grows
function down(g, count) {
  const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index.array, W = g.attributes.skinWeight, J_ = g.attributes.skinIndex, tri = [], sum = []; let all = 0, s = 7
  const R = () => (s = s * 16807 % 2147483647) / 2147483647, trunk = i => { for (let k = 0; k < 4; k++) if (J_.getComponent(i, k) === 0) return W.getComponent(i, k) > .9; return false }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3()
  for (let i = 0; i < I.length; i += 3) { const [x, y, z] = [I[i], I[i + 1], I[i + 2]]; if (!trunk(x) || !trunk(y) || !trunk(z)) continue; A.fromBufferAttribute(P, x); B.fromBufferAttribute(P, y); C.fromBufferAttribute(P, z); const cy = (A.y + B.y + C.y) / 3, cz = (A.z + B.z + C.z) / 3; if (cy < .13 || cz < -.12) continue
    all += a.subVectors(B, A).cross(b.subVectors(C, A)).length(); tri.push(i); sum.push(all) }
  const pos = [], nor = [], uv = [], col = [], nn = new THREE.Vector3(), dir = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3()
  for (let f = 0; f < count; f++) { const r = R() * all; let lo = 0, hi = sum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m] < r) lo = m + 1; else hi = m } const i = tri[lo], v = [I[i], I[i + 1], I[i + 2]]; let u = R(), w = R(); if (u + w > 1) u = 1 - u, w = 1 - w; const k = [1 - u - w, u, w]
    at.set(0, 0, 0); nn.set(0, 0, 0); let tu = 0, tv = 0; for (let j = 0; j < 3; j++) { at.addScaledVector(A.fromBufferAttribute(P, v[j]), k[j]); nn.addScaledVector(A.fromBufferAttribute(N, v[j]), k[j]); tu += U.getX(v[j]) * k[j]; tv += U.getY(v[j]) * k[j] } nn.normalize()
    // lying down the body, a little lifted from it
    dir.set((R() - .5) * .5, -1, (R() - .35) * .7).addScaledVector(nn, -dir.dot(nn)).normalize().addScaledVector(nn, .2 + .35 * R()).normalize(); side.crossVectors(dir, nn).normalize().multiplyScalar(.0022 + .0016 * R()); const len = .011 + .015 * R(), rows = at.z * 120 + at.y * 90 + Math.sin(at.x * 260) * .6, tone = (.3 + .25 * R() + .45 * (rows - Math.floor(rows))) * (1 - .4 * sm(.03, .09, Math.abs(at.x)))
    for (const [q, l] of [[-1, 0], [1, 0], [0, 1]]) { pos.push(at.x + side.x * q + dir.x * l * len, at.y + side.y * q + dir.y * l * len, at.z + side.z * q + dir.z * l * len); nor.push(nn.x, nn.y, nn.z); uv.push(tu, tv); const c = tone * (l ? 1.08 : .9); col.push(c, c * (.985), c * .95) } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return o
}

// the feathering itself: small overlapping scales drawn over the skin by where they lie, so that even the pressed-down part has them
function feathered(m) {
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <map_fragment>', `#include <map_fragment>
      { float w = (vAt.z + vAt.y * .8) / .0095, row = floor(w), a = vAt.x / .0085 + .5 * mod(row, 2.), q = fract(a) * 2. - 1., f = fract(w + .45 * q * q), cell = fract(sin(dot(vec2(floor(a), floor(w + .45 * q * q)), vec2(12.99, 78.23))) * 43758.5);
        float k = (.66 + .34 * smoothstep(0., .7, f) + .22 * (cell - .5)) * (1. - .38 * smoothstep(.028, .085, abs(vAt.x)));
        k *= .9 + .12 * sin(vAt.x * 140. + sin(vAt.z * 90.) * 2.) * sin(vAt.z * 120. + vAt.y * 70.);
        diffuseColor.rgb *= mix(1., k * .86, smoothstep(.07, .12, vAt.y)); }`) }
  m.customProgramCacheKey = () => 'tuft'; return m
}

export async function covebody(cam, scene) {
  const { geo, mat } = await one('penguin')
  const skin = mat.clone(); skin.metalness = 0; skin.metalnessMap = null; skin.envMapIntensity = .7; skin.roughness = Math.max(skin.roughness, 1)
  const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; return o }
  const all = new THREE.Group(); cam.add(all); cam.near = .02; cam.updateProjectionMatrix()
  const horny = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, transparent: true, side: THREE.DoubleSide, envMapIntensity: .8 })
  const beak = mesh(beakShape(), horny); beak.renderOrder = 8; all.add(beak)
  const straw = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, side: THREE.DoubleSide, envMapIntensity: .7 })
  const brows = [1, -1].map(side => { const o = mesh(browShape(side), straw); all.add(o); return { o, side } })
  // ---- the body stands in the world, not on the lens
  const body = new THREE.Group(); body.rotation.order = 'YXZ'; (scene ?? cam.parent ?? cam).add(body)
  const rest = [[0, 0, 0], SH, [-SH[0], SH[1], SH[2]], LEG, [-LEG[0], LEG[1], LEG[2]], FOOT, [-FOOT[0], FOOT[1], FOOT[2]]], bones = rest.map(r => { const b = new THREE.Bone(); b.position.set(...r); return b })
  const top = new THREE.Group(); top.add(...bones); body.add(top); top.updateMatrixWorld(true)
  const shaped = shape(geo), plume = feathered(skin.clone()); plume.side = THREE.DoubleSide; plume.vertexColors = true; const fluff = mesh(down(shaped, 7000), plume); fluff.receiveShadow = true; body.add(fluff)
  const coat = feathered(skin.clone())
  const trunk = new THREE.SkinnedMesh(shaped, coat); trunk.frustumCulled = false; trunk.castShadow = trunk.receiveShadow = true; body.add(trunk); trunk.bind(new THREE.Skeleton(bones), new THREE.Matrix4())
  // the head he cannot see still throws its shadow
  const ghost = new THREE.Mesh(new THREE.SphereGeometry(.062, 14, 10), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); ghost.position.set(0, .325, -.04); ghost.castShadow = true; body.add(ghost)
  // the top of each foot, closed where it came away from the trunk
  const knob = new THREE.SphereGeometry(1, 14, 10), skinned = new THREE.MeshStandardMaterial({ color: 0x9a6a72, roughness: .6, envMapIntensity: .7 }), insteps = [0, 1].map(() => { const o = mesh(knob, skinned); o.scale.set(.022, .011, .027); o.castShadow = o.receiveShadow = true; body.add(o); return o })
  // legs: short, feathered white where they leave the belly, bare and pink at the ankle. Each is stretched from hip to foot every frame
  const shank = new THREE.CylinderGeometry(.021, .0195, 1, 12, 5); shank.translate(0, .5, 0); { const P = shank.attributes.position, c = new Float32Array(P.count * 3), pink = new THREE.Color(0x9c6e78), white = new THREE.Color(0xc9c2b4), C = new THREE.Color(); for (let i = 0; i < P.count; i++) { C.copy(pink).lerp(white, sm(.3, .75, P.getY(i) + .06 * Math.sin(i * 7.3))); c.set([C.r, C.g, C.b], i * 3) } shank.setAttribute('color', new THREE.BufferAttribute(c, 3)) }
  const flesh = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .7 }), legs = [0, 1].map(() => { const o = mesh(shank, flesh); o.castShadow = o.receiveShadow = true; body.add(o); return o }), UP = new THREE.Vector3(0, 1, 0)
  const D0 = [1, -1].map(s => new THREE.Vector3(s * TIPD[0], TIPD[1], TIPD[2]).normalize()), dir = [0, 1].map(i => D0[i].clone()), V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), M = new THREE.Matrix4()
  const foot = [1, -1].map(s => ({ s, at: new THREE.Vector3(s * FOOT[0], FOOT[1], FOOT[2]), tip: 0, yaw: 0 }))
  let t = 0, raise = 0, sweep = 0, flap = 0, aside = 0, swept = 0, lensH = 0, lensA = 0, fwd = 0, shift = 0

  return { group: all, body, step(dt, me, S, touch) {
    if (dt <= 0) return; t += dt; const k = x => 1 - Math.exp(-x * dt), sp = me.speed || 0, m = me.mode, h = Math.tan(cam.fov * Math.PI / 360), a = cam.aspect || 16 / 9, G = me.gait
    const u = G.phase - Math.floor(G.phase), stride = Math.sin(Math.PI * u) * G.k, by = stride * .0016
    // in the sling the beak gets out of the way of the target; in the air the brows stream back
    aside += ((m === 'sling' ? .65 + .35 * Math.min(1, (me.pull || 0) * 4) : 0) - aside) * k(9); swept += ((m === 'air' || m === 'flume' || m === 'tumble' ? Math.min(1, sp / 12) : 0) - swept) * k(5)
    if (h !== lensH || a !== lensA) { lensH = h; lensA = a; beak.geometry.lay(h, a) }
    beak.position.set(0, by - aside * .17 * h * .11, 0); beak.visible = aside < .97 || (me.pull || 0) < .1
    for (const b of brows) { b.o.geometry.shape(swept, sp > 3 ? .006 + .006 * swept : .004, t + b.side); b.o.geometry.lay(h, a); b.o.position.set(0, aside * .15 * h * .09 + by * .3, 0) }

    // ---- where the trunk is
    body.visible = (!S || !!S.over) && m !== 'tumble'          // (in the waking-up film he lies elsewhere than where he will stand); if (!body.visible) return
    const walking = m === 'walk', yaw = walking ? G.yaw : m === 'slide' || m === 'flume' ? me.heading : me.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx
    let back = 0, up = 0, prone = 0, roll = -G.body
    if (m === 'slide' && me.ride === 'belly') back = -.33, up = .05, prone = 1.35; else if (m === 'slide' || m === 'flume') up = -.075, roll = m === 'flume' ? me.bank || 0 : 0
    else if (m === 'air') prone = me.diving ? .25 : .08, back = -.02
    shift += (((walking ? G.side : 0)) - shift) * k(20)
    body.position.set(me.p.x + fx * back + rx * shift, me.p.y + up + (walking ? me.lift * .6 : 0), me.p.z + fz * back + rz * shift)
    body.rotation.set(prone + (walking ? .05 * G.k : 0), yaw + Math.PI, roll); body.updateMatrix(); M.copy(body.matrix).invert(); E.set(0, yaw + Math.PI, 0); Q.setFromEuler(body.rotation).invert()

    // ---- feet and legs
    foot.forEach((f, i) => { const bf = bones[5 + i]
      if (walking && me.grounded) { const g = G.feet[i], dx = -Math.sin(g.yaw), dz = -Math.cos(g.yaw), heel = floor(g.x - dx * .02, g.z - dz * .02, me.p.y + .06), toe = floor(g.x + dx * .1, g.z + dz * .1, me.p.y + .06)          // the sole lies along the ground, never in it
        const slope = Math.atan2(toe - heel, .12), y = Math.max(g.y, (heel * 5 + toe) / 6) - (g.up ? 0 : touch?.sink?.(g.x, g.z) ?? 0)
        f.at.copy(W.set(g.x, y + FOOT[1], g.z).applyMatrix4(M)); f.yaw = g.yaw + Math.PI + f.s * .2; f.tip = -slope + g.up * .38 }
      else { const z = m === 'swim' ? Math.sin(t * 9 + i * Math.PI) * .03 : m === 'air' ? -.075 + Math.sin(t * 6 + i * 2.6) * .006 : m === 'sling' ? .01 : -.02
        V.set(f.s * FOOT[0], FOOT[1] + (m === 'air' ? .025 : m === 'walk' ? .03 : 0), FOOT[2] + z); f.at.lerp(V, k(14)); f.yaw = yaw + Math.PI + f.s * .24; f.tip += ((m === 'air' ? .95 : m === 'swim' ? .8 : m === 'walk' ? .5 : .25) - f.tip) * k(10) }
      bf.position.copy(f.at); E.set(f.tip, f.yaw, 0); bf.quaternion.copy(Q).multiply(R.setFromEuler(E)); bf.scale.setScalar(1.24)
      insteps[i].position.set(0, .005, .016).applyQuaternion(bf.quaternion).add(f.at); insteps[i].quaternion.copy(bf.quaternion); const o = legs[i]; o.position.copy(f.at); o.position.y -= .003; W.set(f.s * .045, .1, -.045 + (f.at.z - FOOT[2]) * .3).sub(o.position); const l = W.length(); o.scale.set(1, l, 1); o.quaternion.setFromUnitVectors(UP, W.divideScalar(l || 1)) })

    // ---- flippers: looking ahead their ends swing at the lower corners, looking down they hang at his sides
    const look = sm(-.85, -.2, me.pitch); let want, beat = 0, rate = 0, lift = 0
    if (m === 'walk') { if (!me.grounded) want = [.8, .45, .35], beat = .25, rate = 22, lift = 1
      else if (me.run && sp > 1.2) want = [.62 - .14 * look, -.7 + .6 * look, .35 + .5 * look], beat = .16, rate = 21, lift = look
      else want = [.42 - .12 * look, -.75 + 1.02 * look, .12 + .84 * look], lift = look }
    else if (m === 'air') { if (me.diving) want = [.28, -.45, -.85]; else want = [.4, .2 + (me.weightless ? .06 : 0), .9], beat = me.weightless ? .4 : .14, rate = me.weightless ? 14 : 27, lift = 1 }
    else if (m === 'swim') want = [.72, -.15, .45], beat = .5, rate = 4 + sp * 2, lift = .6
    else if (m === 'slide') want = [.68, .12, .55], beat = .08, rate = 11, lift = .5
    else if (m === 'flume') want = [.8, .2, .5], beat = .12, rate = 9, lift = .6
    else want = [.42, -.78, -.15], lift = 0          // in the sling: out of the way of the target
    flap += rate * dt; raise += (lift - raise) * k(8)
    for (let i = 0; i < 2; i++) { const s = i ? -1 : 1, swing = walking && me.grounded ? Math.sin(Math.PI * G.phase) * G.k * s : 0
      V.set(s * want[0], want[1] + Math.sin(flap) * beat + swing * .07, want[2] + swing * .16).normalize(); dir[i].lerp(V, k(11)).normalize()
      const b = bones[1 + i]; b.quaternion.setFromUnitVectors(D0[i], dir[i]); b.quaternion.premultiply(R.setFromAxisAngle(dir[i], -s * 1.35 * raise))
      b.position.set(s * (SH[0] + .012 * raise), SH[1], SH[2] + .065 * raise); b.scale.setScalar(1 + .16 * raise) }
  } }
}
