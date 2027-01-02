// Destruction and particles for the giant paw.
// use: ctx.px (physics.js) first, then const sm = await smash(ctx); every picture: sm.paw(...), ctx.px.step(dt), sm.step(dt).
// Whole furniture and jars are Rapier bodies only while disturbed. Broken pieces, pots and grit run on a tiny
// own ballistic sim (cheap, smooth in slow motion, never explodes under a kinematic paw). Dust and water move on the GPU.
import * as THREE from 'three'
import { SKY } from './core.js'
// Particles, petals and ground marks are at the end of this file.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Q = () => new THREE.Quaternion()
const R01 = Math.random, rnd = (a = 1, b = 0) => b + R01() * (a - b), sym = a => (R01() - .5) * 2 * a, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp
const FRAGILE = { amphora: 2.6, crate_fish: 3.6, crate_oranges: 3.6, chair: 6.5, table: 6.5, parasol: 99 }   // m/s of a blow that breaks it
const THINGS = ['table', 'chair', 'amphora', 'crate_fish', 'crate_oranges', 'parasol']

// ---------- cutting models into pieces (at load) ----------
const readV = (g, i, o) => o.fromBufferAttribute(g.attributes.position, i)
// triangles that share a place belong together
function connected(g) {
  const n = g.attributes.position.count, ix = g.index.array, par = new Int32Array(n).map((_, i) => i), seen = new Map(), v = V()
  const find = a => { while (par[a] !== a) a = par[a] = par[par[a]]; return a }, join = (a, b) => { par[find(a)] = find(b) }
  for (let i = 0; i < n; i++) { readV(g, i, v); const k = `${Math.round(v.x * 2e3)},${Math.round(v.y * 2e3)},${Math.round(v.z * 2e3)}`; if (seen.has(k)) join(i, seen.get(k)); else seen.set(k, i) }
  for (let t = 0; t < ix.length; t += 3) { join(ix[t], ix[t + 1]); join(ix[t + 1], ix[t + 2]) }
  const out = new Map()
  for (let t = 0; t < ix.length; t += 3) { const r = find(ix[t]); let c = out.get(r); if (!c) out.set(r, c = []); c.push(t) }
  return [...out.values()]
}
const boxOf = (g, tris) => { const b = new THREE.Box3(), v = V(); for (const t of tris) for (let k = 0; k < 3; k++) b.expandByPoint(readV(g, g.index.array[t + k], v)); return b }
function subset(g, tris) {   // a new indexed geometry of some triangles, every attribute kept
  const map = new Map(), from = [], idx = []
  for (const t of tris) for (let k = 0; k < 3; k++) { const i = g.index.array[t + k]; let j = map.get(i); if (j === undefined) { map.set(i, j = from.length); from.push(i) } idx.push(j) }
  const out = new THREE.BufferGeometry()
  for (const [name, a] of Object.entries(g.attributes)) { const f = new Float32Array(from.length * a.itemSize); from.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) f[j * a.itemSize + c] = a.getComponent(i, c) }); out.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize)) }
  out.setIndex(idx); return out
}
// halve every edge longer than `len`, the same way from both sides, so that a break line is not made of long teeth
function refine(g, tris, len) {
  const attrs = Object.entries(g.attributes).map(([name, a]) => ({ name, n: a.itemSize, v: Array.from({ length: a.count * a.itemSize }, (_, i) => a.getComponent(i / a.itemSize | 0, i % a.itemSize)) })), P = attrs.find(a => a.name === 'position').v
  let list = []; for (const t of tris) list.push(g.index.array[t], g.index.array[t + 1], g.index.array[t + 2])
  for (let pass = 0; pass < 3; pass++) {
    const mids = new Map(), out = []
    const mid = (a, b) => { if ((P[a * 3] - P[b * 3]) ** 2 + (P[a * 3 + 1] - P[b * 3 + 1]) ** 2 + (P[a * 3 + 2] - P[b * 3 + 2]) ** 2 < len * len) return -1
      const key = a < b ? a * 1e6 + b : b * 1e6 + a; let m = mids.get(key); if (m === undefined) { mids.set(key, m = P.length / 3); for (const q of attrs) for (let c = 0; c < q.n; c++) q.v.push((q.v[a * q.n + c] + q.v[b * q.n + c]) / 2) } return m }
    for (let t = 0; t < list.length; t += 3) {
      let v = [list[t], list[t + 1], list[t + 2]], m = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])]; const cuts = m.filter(x => x >= 0).length
      if (!cuts) { out.push(...v); continue }
      for (let r = 0; r < 2 && !(cuts === 1 ? m[0] >= 0 : cuts === 2 ? m[0] >= 0 && m[1] >= 0 : true); r++) { v = [v[1], v[2], v[0]]; m = [m[1], m[2], m[0]] }
      const [a, b, c] = v, [ab, bc, ca] = m
      if (cuts === 1) out.push(a, ab, c, ab, b, c)
      else if (cuts === 2) out.push(ab, b, bc, a, ab, bc, a, bc, c)
      else out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
    }
    list = out
  }
  const fine = new THREE.BufferGeometry(); for (const q of attrs) fine.setAttribute(q.name, new THREE.Float32BufferAttribute(q.v, q.n)); fine.setIndex(list)
  return fine
}
// a turned vessel broken into n shards: the skin keeps its picture, inside and broken edges are raw clay
function shards(g, tris, n, thick) {
  g = refine(g, tris, .032); tris = Array.from({ length: g.index.count / 3 }, (_, i) => i * 3)
  const box = boxOf(g, tris), mid = box.getCenter(V()), H = box.max.y - box.min.y, rad = (box.max.x - box.min.x) / 2, v = V()
  const seeds = [...Array(n)].map((_, i) => ({ a: (i * 2.4 + sym(.5)) % TAU, y: box.min.y + H * ((i + .5) / n + sym(.12)) })), cells = seeds.map(() => [])
  for (const t of tris) { const c = V(); for (let k = 0; k < 3; k++) c.add(readV(g, g.index.array[t + k], v)); c.divideScalar(3)
    const a = Math.atan2(c.z - mid.z, c.x - mid.x) + Math.sin(c.y * 17 / H + c.x * 6 / rad) * .17, y = c.y + Math.sin(c.x * 9 / rad + c.z * 7 / rad) * H * .045
    let best = 0, bd = 1e9; seeds.forEach((s, i) => { const da = Math.atan2(Math.sin(a - s.a), Math.cos(a - s.a)) * rad * .8, d = da * da + (y - s.y) ** 2; if (d < bd) { bd = d; best = i } }); cells[best].push(t) }
  return cells.filter(c => c.length > 1).map(c => {
    const outer = subset(g, c), P = outer.attributes.position, N = outer.attributes.normal, pos = [], nor = [], idx = [], inner = []
    for (let i = 0; i < P.count; i++) { const p = V().fromBufferAttribute(P, i), r = V(p.x - mid.x, 0, p.z - mid.z), l = r.length(); r.multiplyScalar(l > 1e-4 ? Math.max(0, l - thick) / l : 0); const q = V(mid.x + r.x, clamp(p.y, box.min.y + thick, box.max.y), mid.z + r.z); inner.push(q); pos.push(q.x, q.y, q.z); nor.push(-N.getX(i), -N.getY(i), -N.getZ(i)) }
    const ix = outer.index.array, edges = new Map(), key = i => `${Math.round(P.getX(i) * 2e3)},${Math.round(P.getY(i) * 2e3)},${Math.round(P.getZ(i) * 2e3)}`
    for (let t = 0; t < ix.length; t += 3) { idx.push(ix[t], ix[t + 2], ix[t + 1]); for (let k = 0; k < 3; k++) { const a = ix[t + k], b = ix[t + (k + 1) % 3], e = [key(a), key(b)].sort().join('|'); edges.has(e) ? edges.set(e, null) : edges.set(e, [a, b]) } }
    for (const e of edges.values()) { if (!e) continue; const [a, b] = e, A = V().fromBufferAttribute(P, a), B = V().fromBufferAttribute(P, b), nn = V().subVectors(inner[a], A).cross(V().subVectors(B, A)).normalize(), o = pos.length / 3
      for (const q of [A, B, inner[b], inner[a]]) { pos.push(q.x, q.y, q.z); nor.push(nn.x, nn.y, nn.z) }
      idx.push(o, o + 2, o + 1, o, o + 3, o + 2) }
    const clay = new THREE.BufferGeometry(); clay.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); clay.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); clay.setIndex(idx)
    const flat = V(); for (let i = 0; i < N.count; i++) flat.add(v.fromBufferAttribute(N, i))
    return [outer, clay, flat.normalize()]
  })
}

export default async function smash(ctx) {
  const px = ctx.px, R = px.R, props = ctx.props, kinds = props?.kinds || {}, listeners = { break: [], hit: [] }
  const emit = (e, o) => { for (const f of listeners[e]) f(o) }
  const ground = (x, z, from) => px.ground(x, z, from) ?? 0
  // beds and gutters have no floor in the collision mesh: hold things up there, and let them fall only beyond the shore
  const floorless = p => Math.hypot(p.x, p.z) > 30 ? -5 : p.y - .2
  const group = new THREE.Group(); group.name = 'smash'
  const FX = particles(ctx), petals = petalCloud(ctx), marks = decals(ctx, ground)
  for (const m of [FX.mesh, petals.mesh, marks.mesh]) group.add(m)

  // ---------- batches of broken pieces: one draw call per material ----------
  const batchFix = sh => { sh.vertexShader = sh.vertexShader.replace('vW = (modelMatrix * wq).xyz;', '\n#ifdef USE_BATCHING\nwq = batchingMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz;') }
  const facing = sh => { batchFix(sh); sh.fragmentShader = sh.fragmentShader.replace('vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix);', 'vec3 wn = inverseTransformDirection(normalize(vNormal) * (gl_FrontFacing ? 1. : -1.), viewMatrix);') }
  const dressCopy = m => { const c = new THREE.MeshStandardMaterial().copy(m); return ctx.dress(c, { extra: c.side === THREE.DoubleSide ? facing : batchFix, key: c.side === THREE.DoubleSide ? 'bf' : 'b' }) }
  const clayMat = ctx.dress(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .93, side: THREE.DoubleSide }), { key: 'clay', extra: sh => { facing(sh)
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '{ vec3 q = floor(vW * 140.); float g = fract(sin(dot(q, vec3(12.99, 78.23, 37.71))) * 43758.5453); diffuseColor.rgb *= .8 + .36 * g; }') } })
  const batches = []
  function batch(mat, geos, cap, colour) {
    let nv = 3, ni = 3; for (const g of geos) { nv += g.attributes.position.count; ni += g.index.count }
    const b = new THREE.BatchedMesh(cap + 1, nv, ni, mat); b.frustumCulled = false; b.perObjectFrustumCulled = false; b.sortObjects = false
    const ids = geos.map(g => b.addGeometry(g)), zero = new THREE.Matrix4().makeScale(0, 0, 0), used = []
    const warm = b.addInstance(ids[0]); b.setMatrixAt(warm, zero); if (colour) b.setColorAt(warm, new THREE.Color(1, 1, 1))
    b.onAfterRender = () => { b.userData.drawn = true }
    const draw = b.onBeforeRender; b.onBeforeRender = function (r, sc, camera, ...x) { draw.call(this, r, sc, camera, ...x); if (camera.userData.k > 0) { this._multiDrawCount = 0; this._visibilityChanged = true } }   // no flying barn doors in the giant's world
    ctx.add(b, 'move', group); batches.push(b)
    return { b, count: 0, used, add(geoIndex, color) { if (used.length >= cap) return -1; const i = b.addInstance(ids[geoIndex]); if (colour) b.setColorAt(i, color || white); used.push(i); b.visible = true; return i }, clear() { for (const i of used) b.deleteInstance(i); used.length = 0 } }
  }
  const WET = new THREE.Color(.42, .50, .56), white = new THREE.Color(1, 1, 1), CLAY = new THREE.Color(.50, .22, .11), SOIL = new THREE.Color(.085, .05, .028)

  // ---------- piece definitions ----------
  const DEF = {}   // thing name -> [{ batch, g, clay, c (place in the thing), h (half extents), flat }]
  // a piece's geometry is centred and turned so that the side it lies on is one of its box's: c, r place it back
  const centred = (geos, flat) => { const r = Q(); if (flat && Math.max(Math.abs(flat.x), Math.abs(flat.y), Math.abs(flat.z)) < .999) { r.setFromUnitVectors(flat, UP); for (const g of geos) g.applyQuaternion(r); flat = UP }
    const box = new THREE.Box3(); for (const g of geos) { g.computeBoundingBox(); box.union(g.boundingBox) } const c = box.getCenter(V()), h = box.getSize(V()).multiplyScalar(.5); for (const g of geos) g.translate(-c.x, -c.y, -c.z)
    if (!flat) flat = h.x <= h.y && h.x <= h.z ? V(1, 0, 0) : h.y <= h.z ? V(0, 1, 0) : V(0, 0, 1)
    r.invert(); return { c: c.applyQuaternion(r), r, h, flat } }
  const clayGeos = []
  function makeSet(name, mat, pieces) {   // pieces: [geometry, clayGeometry?, flat?]
    const geos = pieces.map(p => p[0]), defs = pieces.map(([g, clay, flat]) => ({ ...centred(clay ? [g, clay] : [g], flat), clay: clay ? clayGeos.push(clay) - 1 : -1 }))
    const bat = batch(mat, geos, geos.length * ((kinds[name].list.length || 1) + 1)); DEF[name] = defs.map((d, i) => ({ ...d, batch: bat, g: i }))
  }
  const loose = {}   // sardines and oranges that fall out of the crates: where each lay
  for (const name of THINGS) {
    const k = kinds[name]; if (!k) continue
    const g = k.near.geometry, mat = dressCopy(k.near.material), parts = connected(g)
    if (name === 'amphora') { makeSet(name, mat, shards(g, parts.flat(), 9, .026)); continue }
    if (name === 'parasol') { const band = [[], [], []]; for (const t of parts) { const y = boxOf(g, t).getCenter(V()).y, s = boxOf(g, t).getSize(V()); band[y < .15 ? 0 : s.y > 2 ? 1 : 2].push(...t) } makeSet(name, mat, band.filter(b => b.length).map((b, i) => [subset(g, b), null, i === 2 ? V(0, 1, 0) : null])); continue }
    const wood = [], clip = []
    for (const t of parts) { const n = t.length
      if (name === 'crate_fish' && (n === 900 || n === 560 || n <= 20)) { if (n === 900) { const b = boxOf(g, t), s = b.getSize(V()); (loose[name] ||= []).push({ kind: 'sardine', c: b.getCenter(V()), yaw: s.x > s.z ? 0 : Math.PI / 2 }) } }
      else if (name === 'crate_oranges' && (n === 252 || n < 100)) { if (n === 252) (loose[name] ||= []).push({ kind: 'orange', c: boxOf(g, t).getCenter(V()), yaw: rnd(TAU) }) }
      else if (name === 'table' && boxOf(g, t).getSize(V()).length() < .07) clip.push(t)
      else wood.push(t) }
    makeSet(name, mat, wood.map(t => [subset(g, t.length > 2000 ? t.concat(...clip) : t), null, t.length > 2000 ? V(0, 1, 0) : null]))
  }
  // geranium pots: the pot is the biggest part of the near model, the rest is the plant
  const potModels = []
  await Promise.all(['a', 'b', 'c'].map(async (n, i) => {
    const gltf = await ctx.load(`m/p_geranium_${n}.glb`); gltf.scene.updateMatrixWorld(true)
    const flat = o => { const src = o.geometry, g = new THREE.BufferGeometry(); for (const [from, to, k] of [['position', 'position', 3], ['normal', 'normal', 3], ['uv', 'uv', 2], ['color', 'aData', 3]]) { const a = src.getAttribute(from), f = new Float32Array(a.count * k); for (let v = 0; v < a.count; v++) for (let c = 0; c < k; c++) f[v * k + c] = a.getComponent(v, c); g.setAttribute(to, new THREE.BufferAttribute(f, k)) } g.setIndex(Array.from(src.index.array)); g.applyMatrix4(o.matrixWorld); g.computeBoundingBox(); return g }
    const near = flat(gltf.scene.getObjectByName('near')), far = flat(gltf.scene.getObjectByName('far'))
    potModels[i] = { near, far, parts: connected(near) }
  }))
  const plantMat = ctx.plants?.group.children[0]?.material
  let potPlants = null
  if (plantMat) {
    const whole = [], clay = []
    for (const m of potModels) { const sorted = m.parts.slice().sort((a, b) => b.length - a.length), pot = sorted[0]; m.potBox = boxOf(m.near, pot); whole.push(subset(m.near, sorted.slice(1).flat())); clay.push(shards(m.near, pot, 8, .016)) }
    const flatPlant = whole.map(g => centred([g], V(1, 0, 0)))
    const shardGeos = clay.flatMap(s => s.map(x => x[0])); let at = 0
    const skin = batch(plantMat, [...whole, ...shardGeos], 400, true)
    potPlants = flatPlant.map((d, i) => ({ ...d, batch: skin, g: i }))
    clay.forEach((s, v) => { DEF['pot' + v] = s.map(([o, c, flat]) => { const d = centred([o, c], flat); return { ...d, batch: skin, g: 3 + at++, clay: clayGeos.push(c) - 1 } }) })
  }
  // a little heap of earth
  const heap = new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2); { const p = heap.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .22 * Math.sin(x * 9 + z * 4) * Math.sin(z * 11 - x * 3) + .1 * Math.sin(x * 27) * Math.sin(z * 23); p.setXYZ(i, x * k, y * .3 * k, z * k) } heap.deleteAttribute('uv'); heap.computeVertexNormals() }
  const heapAt = clayGeos.push(heap) - 1
  const clayBatch = batch(clayMat, clayGeos, 640, true)

  // ---------- grit: stones, splinters, soil ----------
  const NG = 640, stone = new THREE.IcosahedronGeometry(1, 0); { const p = stone.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .65 * Math.sin(x * 12.1 + y * 7.7) * Math.sin(z * 9.3 - x * 4) + .25 * Math.sin(y * 23 + x * 17); p.setXYZ(i, x * k, y * k * .55, z * k * .8) } stone.computeVertexNormals() }
  const grit = new THREE.InstancedMesh(stone, ctx.dress(new THREE.MeshStandardMaterial({ roughness: .92 }), {}), NG); grit.frustumCulled = false; grit.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  const G = [...Array(NG)].map(() => ({ p: V(), v: V(), q: Q(), s: V(), w: V(), live: false, g: 0 })), m4 = new THREE.Matrix4(), dq = Q(), tv = V(), zero = new THREE.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < NG; i++) { grit.setMatrixAt(i, zero); grit.setColorAt(i, white) } ctx.add(grit, 'move', group)
  // a chip as big as a pea is a flying barn door in the giant's world: up there they are not drawn
  grit.onBeforeRender = (r, sc, camera) => { grit.count = camera.userData.k > 0 ? 0 : NG }; grit.onAfterRender = () => { grit.count = NG }
  let gi = 0, gn = 0
  const STONE = [new THREE.Color(.42, .37, .29), new THREE.Color(.23, .21, .19), new THREE.Color(.46, .41, .33)], WOOD = [new THREE.Color(.04, .13, .34), new THREE.Color(.36, .27, .17)], ICE = new THREE.Color(.75, .82, .88)
  function toss(p, v, size, color, long = 1, floor) {
    const i = gi = (gi + 1) % NG, a = G[i]; gn = Math.min(NG, gn + 1); a.p.copy(p); a.v.copy(v); a.q.setFromAxisAngle(tv.set(sym(1), sym(1), sym(1)).normalize(), rnd(TAU)); a.s.set(size, size * rnd(1, .55), size * long); a.w.set(sym(14), sym(14), sym(14)); a.live = true
    const t = (v.y + Math.sqrt(Math.max(0, v.y * v.y + 19.6 * .6))) / 9.81; a.g = floor ?? px.ground(p.x + v.x * t * .9, p.z + v.z * t * .9, p.y + .8) ?? floorless(p)
    grit.setColorAt(i, color); grit.instanceColor.needsUpdate = true; grit.instanceMatrix.needsUpdate = true; grit.setMatrixAt(i, m4.compose(a.p, a.q, a.s))
  }
  function gritStep(dt) {
    let any = false
    for (let i = 0; i < NG; i++) { const a = G[i]; if (!a.live) continue; any = true
      a.v.y -= 9.81 * dt; a.p.addScaledVector(a.v, dt)
      const r = a.s.y * .8
      if (a.p.y < a.g + r) { a.p.y = a.g + r; if (a.v.y < -.9) { a.v.y *= -.34; a.v.x *= .62; a.v.z *= .62; a.w.multiplyScalar(.6) } else { a.v.y = 0; const f = Math.exp(-7 * dt); a.v.x *= f; a.v.z *= f; a.w.multiplyScalar(f); if (a.v.x * a.v.x + a.v.z * a.v.z < .01) a.live = false } }
      if (a.p.y < -.2) { a.live = false; a.s.setScalar(0) }
      const l = a.w.length(); if (l > .05) a.q.premultiply(dq.setFromAxisAngle(tv.copy(a.w).divideScalar(l), l * dt))
      grit.setMatrixAt(i, m4.compose(a.p, a.q, a.s)) }
    if (any) grit.instanceMatrix.needsUpdate = true
  }

  // ---------- loose bodies of my own: pieces, pots, things ----------
  const bodies = [], moving = new Set(), ax = [V(), V(), V()], flatW = V(), tq = Q()
  function support(b) { const e = m4.makeRotationFromQuaternion(b.q).elements; return (Math.abs(e[1]) * b.h.x + Math.abs(e[5]) * b.h.y + Math.abs(e[9]) * b.h.z) }
  function body(o) { const b = { p: V(), q: Q(), v: V(), w: V(), s: 1, n: 0, age: 0, ...o }; b.g = o.g ?? px.ground(b.p.x, b.p.z, b.p.y + .8) ?? floorless(b.p); bodies.push(b); moving.add(b); b.apply(b); return b }
  function bodyStep(b, dt) {
    b.age += dt; b.v.y -= 9.81 * dt
    const sp = Math.hypot(b.v.x, b.v.z)
    if (sp > .6 && ++b.n % 3 === 0) { const d = tv.set(b.v.x / sp, 0, b.v.z / sp); const h = px.ray(b.p, d, sp * dt * 4 + .08); if (h) { const k = 1.35 * (b.v.x * h.normal.x + b.v.z * h.normal.z); b.v.x = (b.v.x - k * h.normal.x) * .5; b.v.z = (b.v.z - k * h.normal.z) * .5 } const gy = px.ground(b.p.x, b.p.z, b.p.y + .5); if (gy !== null) b.g = gy }
    b.p.addScaledVector(b.v, dt)
    const l = b.w.length(); if (l > .02) b.q.premultiply(dq.setFromAxisAngle(tv.copy(b.w).divideScalar(l), l * dt))
    const ext = support(b) * b.s
    let done = false
    if (b.p.y - ext < b.g) {
      b.p.y = b.g + ext; const hit = -b.v.y
      if (hit > .35) { if (hit > 1.8 && b.age - (b.said || 0) > .15) { b.said = b.age; emit('hit', { kind: b.kind, p: b.p.clone(), speed: hit }) } if (b.onHit && b.onHit(b, hit)) return true
        b.v.y = hit * .2; b.v.x *= .66; b.v.z *= .66; b.w.multiplyScalar(.55); b.w.x += sym(hit * .7); b.w.z += sym(hit * .7) }
      else { b.v.y = 0; const f = Math.exp(-5 * dt); b.v.x *= f; b.v.z *= f; b.w.multiplyScalar(Math.exp(-7 * dt)) }
      // gravity lays it down on its broad side
      flatW.copy(b.flat).applyQuaternion(b.q); const side = flatW.y < 0 ? -1 : 1
      tq.setFromUnitVectors(flatW, tv.set(0, side, 0)); b.q.premultiply(dq.identity().slerp(tq, Math.min(1, dt * 8)))
      done = b.v.lengthSq() < .006 && b.w.lengthSq() < .1 && flatW.y * side > .998
    }
    if (b.p.y < -.05 && b.v.y < 0 && !b.wet) { b.wet = true; if (isWater(b.p.clone().setY(0))) splash(V(b.p.x, 0, b.p.z), .25, .4) }
    if (b.wet) { b.v.multiplyScalar(Math.exp(-4 * dt)); b.v.y += 8 * dt; if (b.p.y < -1) done = true }
    b.apply(b)
    return done || b.age > 8
  }
  const scale = V()
  function pieceApply(b) { m4.compose(b.p, b.q, scale.setScalar(b.s)); if (b.i >= 0) b.def.batch.b.setMatrixAt(b.i, m4); if (b.j >= 0) clayBatch.b.setMatrixAt(b.j, m4) }
  function piece(def, p, q, s, v, w, kind, flatNow) {
    const i = def.batch.add(def.g), j = def.clay >= 0 ? clayBatch.add(def.clay, CLAY) : -1
    const at = def.c.clone().multiplyScalar(s).applyQuaternion(q).add(p)
    const b = body({ def, i, j, p: at, q: q.clone().multiply(def.r), s, h: def.h, flat: def.flat, v, w, kind, apply: pieceApply, g: px.ground(at.x, at.z, p.y + .5) ?? p.y })
    if (flatNow) { flatW.copy(def.flat).applyQuaternion(b.q); b.q.premultiply(tq.setFromUnitVectors(flatW, tv.set(0, flatW.y < 0 ? -1 : 1, 0))); b.q.premultiply(dq.setFromAxisAngle(UP, sym(.5))); b.p.y = b.g + support(b) * s * rnd(1, .6); b.v.set(0, 0, 0); b.w.set(0, 0, 0); pieceApply(b); moving.delete(b) }
    return b
  }

  // ---------- the things of the village ----------
  const things = [], touched = new Set()
  for (const name of [...THINGS, 'boat']) for (const e of kinds[name]?.list || []) things.push({ name, e, k: kinds[name], i: kinds[name].list.indexOf(e), p0: e.p.clone(), q0: e.q.clone(), rb: null, gone: false, shake: null, prev: V(), prevQ: Q(), vel: V() })
  const origCount = { sardine: kinds.sardine?.list.length || 0, orange: kinds.orange?.list.length || 0 }
  const active = new Set()
  const centreOf = (t, o = V()) => o.set(0, t.k.center[1] * t.e.s, 0).applyQuaternion(t.e.q).add(t.e.p)
  function wake(t, v, w) {
    if (t.gone || t.name === 'boat') return
    endShake(t); touched.add(t)
    if (!t.rb) {
      if (active.size >= 36) freeze(active.values().next().value)
      const c = centreOf(t), s = t.e.s, [hx, hy, hz] = t.k.size.map(x => x * s), rb = px.world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(c.x, c.y + .012, c.z).setRotation(t.e.q).setCcdEnabled(true))
      const add = (d, m) => px.world.createCollider(d.setMass(m).setFriction(.7).setRestitution(.15).setCollisionGroups(t.name === 'parasol' ? 0x00080011 : 0x0004001d), rb)
      if (t.name === 'parasol') { add(R.ColliderDesc.cylinder(hy * .96, .05), t.k.mass * .4); add(R.ColliderDesc.cylinder(.1, hx * .9).setTranslation(0, hy * .75, 0), t.k.mass * .3); add(R.ColliderDesc.cylinder(.05, .25).setTranslation(0, -hy * .95, 0), t.k.mass * .3) }
      else if (t.name === 'amphora') add(R.ColliderDesc.roundCylinder(hy - .08, hx - .08, .07), t.k.mass)
      else add(R.ColliderDesc.roundCuboid(hx * .93 - .02, hy * .96 - .02, hz * .93 - .02, .02), t.k.mass)
      t.rb = rb; t.age = 0; t.calm = 0; t.prev.copy(c); t.prevQ.copy(t.e.q); t.vel.set(0, 0, 0); active.add(t); t.e.rest = false
    }
    if (v) t.rb.setLinvel(v, true), t.vel.copy(v); if (w) t.rb.setAngvel(w, true)
  }
  function freeze(t) { if (!t.rb) return; write(t, 1); px.world.removeRigidBody(t.rb); t.rb = null; active.delete(t) }
  function write(t, a) { const p = t.rb.translation(), r = t.rb.rotation(); t.e.q.copy(t.prevQ).slerp(tq.set(r.x, r.y, r.z, r.w), a); t.e.p.set(0, -t.k.center[1] * t.e.s, 0).applyQuaternion(t.e.q).add(tv.copy(t.prev).lerp(p, a)); t.k.set(t.i) }
  px.before.add(() => { for (const t of active) { const p = t.rb.translation(), r = t.rb.rotation(); t.prev.set(p.x, p.y, p.z); t.prevQ.set(r.x, r.y, r.z, r.w) } })
  function thingsStep(dt) {
    for (const t of active) {
      const v = t.rb.linvel(), dv = Math.hypot(v.x - t.vel.x, v.y - t.vel.y, v.z - t.vel.z), was = t.vel.length(); t.vel.set(v.x, v.y, v.z); t.age += dt
      write(t, px.alpha)
      // a sudden change of speed is a blow
      if (dv > 1.6 && t.age > .12 && was > 1) { emit('hit', { kind: t.name, p: centreOf(t), speed: dv }); if (dv > FRAGILE[t.name]) { breakThing(t, t.vel.clone().multiplyScalar(.5)); continue } }
      t.calm = t.rb.isSleeping() || v.x * v.x + v.y * v.y + v.z * v.z < .004 && t.age > .8 ? t.calm + dt : 0
      if (t.e.p.y < -.3) { splash(V(t.e.p.x, 0, t.e.p.z), .6, .5); freeze(t); t.e.hidden = true }
      else if (t.calm > .5 || t.age > 9) freeze(t)
    }
  }

  function breakThing(t, push, under) {
    if (t.gone || !DEF[t.name]) return
    const e = t.e, vel = push || V()
    endShake(t); if (t.rb) { write(t, 1); px.world.removeRigidBody(t.rb); t.rb = null; active.delete(t) }
    t.gone = true; e.hidden = true; e.rest = false; touched.add(t)
    const c = centreOf(t)
    emit('break', { kind: t.name, p: c.clone(), size: Math.max(...t.k.size) * e.s })
    const floor = ground(c.x, c.z, c.y + .5)
    for (const def of DEF[t.name]) {
      const at = def.c.clone().multiplyScalar(e.s).applyQuaternion(e.q).add(e.p), out = V(at.x - c.x + sym(.1), 0, at.z - c.z + sym(.1)).normalize()
      const flatten = under && R01() < (t.name === 'amphora' ? .55 : .7)
      const v = flatten ? V() : out.multiplyScalar(under ? rnd(4, 1.5) : rnd(1.8, .4)).add(vel).setY(under ? rnd(2.6, .5) : rnd(1.2, -.2) + vel.y * .3)
      const b = piece(def, e.p, e.q, e.s, v, V(sym(7), sym(5), sym(7)), t.name, flatten)
      if (flatten) { b.p.x += out.x * rnd(.45); b.p.z += out.z * rnd(.45); pieceApply(b) }
    }
    const fire = (color, n, size, long, sp) => { for (let i = 0; i < n; i++) toss(tv.set(c.x + sym(.2), c.y + sym(.2), c.z + sym(.2)).clone(), V(sym(sp) + vel.x, rnd(2.4, .3), sym(sp) + vel.z), rnd(size, size * .35), color, long, i % 3 ? floor : undefined) }
    if (t.name === 'amphora') { fire(CLAY, 16, .03, 1.2, 2.2); fire(SOIL, 22, .025, 1, 1.4); mound(V(c.x, floor, c.z), .32 * e.s); FX.dust(c, 14, .45, .9, 0x7a5a40) }
    else if (t.name.startsWith('crate')) { fire(WOOD[1], 14, .012, 6, 2.5); if (t.name === 'crate_fish') fire(ICE, 40, .013, 1, 2); spill(t, under) }
    else if (t.name !== 'parasol') { fire(WOOD[0], 9, .011, 7, 3); fire(WOOD[1], 8, .009, 8, 3) }
  }
  function mound(p, r) { const j = clayBatch.add(heapAt, SOIL); if (j >= 0) clayBatch.b.setMatrixAt(j, m4.compose(p, dq.setFromAxisAngle(UP, rnd(TAU)), scale.setScalar(r))) }
  function spill(t, under) {
    for (const f of loose[t.name] || []) {
      const k = kinds[f.kind]; if (!k || k.list.length >= k.near.instanceMatrix.count) break
      const at = f.c.clone().multiplyScalar(t.e.s).applyQuaternion(t.e.q).add(t.e.p), q = t.e.q.clone().multiply(Q().setFromAxisAngle(UP, f.yaw + sym(.6)))
      const entry = { p: at.clone(), q: q.clone(), s: t.e.s, rest: false, hidden: false }, i = k.list.push(entry) - 1; k.set(i)
      const fish = f.kind === 'sardine', out = V(at.x - t.e.p.x + sym(.15), 0, at.z - t.e.p.z + sym(.15)).normalize().multiplyScalar(rnd(under ? 3.4 : 2, .5))
      body({ p: at.clone(), q, h: fish ? V(.09, .016, .022) : V(.037, .037, .037), flat: fish ? V(0, 1, 0) : V(0, 1, 0), kind: f.kind, v: out.setY(rnd(2.6, .4)), w: V(sym(9), sym(9), sym(9)),
        apply(b) { entry.p.copy(b.p); entry.q.copy(b.q); k.set(i) }, roll: !fish })
    }
  }

  // ---------- shaking in place: a rattle and a hop, no physics ----------
  const shaking = new Set()
  function shake(t, amp, delay) { if (t.rb || t.gone || t.shake) return; t.shake = { t: -delay, amp, a: V(sym(1), 0, sym(1)).normalize(), p: t.e.p.clone(), q: t.e.q.clone(), dur: t.name === 'boat' ? 6 : .6 }; shaking.add(t) }
  function endShake(t) { if (!t.shake) return; t.e.p.copy(t.shake.p); t.e.q.copy(t.shake.q); t.k.set(t.i); t.shake = null; shaking.delete(t) }
  function shakeStep(dt) {
    for (const t of shaking) { const s = t.shake; s.t += dt; if (s.t < 0) continue
      if (s.t > s.dur) { endShake(t); continue }
      if (t.name === 'boat') { const d = Math.exp(-s.t * .75); t.e.p.y = s.p.y + Math.sin(s.t * 5) * s.amp * .45 * d; t.e.q.copy(s.q).multiply(dq.setFromAxisAngle(s.a, Math.sin(s.t * 3.6) * s.amp * .38 * d)) }
      else { const d = 1 - s.t / s.dur, hop = Math.abs(Math.sin(s.t * 17)) * d * d; t.e.p.y = s.p.y + hop * s.amp * .09; t.e.q.copy(dq.setFromAxisAngle(s.a, Math.sin(s.t * 34) * d * s.amp * .07)).multiply(s.q); t.k.set(t.i) } }
  }

  // ---------- geranium pots (instances of the plants' BatchedMesh) ----------
  const pots = [], plantB = ctx.plants?.group.children || []
  if (plantB.length) {
    const inst = plantB[0].userData.inst, mm = new THREE.Matrix4(), at = V(), size = new THREE.Box3()
    const where = inst.map((x, k) => { plantB[0].getMatrixAt(x.i, mm); return V().setFromMatrixPosition(mm) })
    for (const [x, y, z] of ctx.village.spots.pot_geranium || []) {
      const k = where.findIndex(w => w.distanceToSquared(at.set(x, y, z)) < 1e-4); if (k < 0) continue
      plantB[0].getMatrixAt(inst[k].i, mm); const P = V(), q = Q(), s = V(); mm.decompose(P, q, s)
      // which of the three shapes: compare the box of what is drawn
      plantB[0].getBoundingBoxAt(plantB[0].getGeometryIdAt(inst[k].i), size)
      let ver = 0, bd = 1e9; potModels.forEach((m, v) => { for (const g of [m.near, m.far]) { const d = g.boundingBox.min.distanceTo(size.min) + g.boundingBox.max.distanceTo(size.max); if (d < bd) { bd = d; ver = v } } })
      pots.push({ k, ver, p: P, q, s, p0: P.clone(), q0: q.clone(), gone: false, b: null })
    }
  }
  function potMatrix(t, p, q) { m4.compose(p, q, t.s); for (const b of plantB) b.setMatrixAt(b.userData.inst[t.k].i, m4) }
  const potHide = (t, on) => { for (const b of plantB) b.setVisibleAt(b.userData.inst[t.k].i, !on) }
  let shadowDue = 0
  function kickPot(t, v, spin, fragile) {
    if (t.gone) return
    touched.add(t)
    if (t.b) { t.b.v.add(v); return }
    const box = potModels[t.ver].potBox, size = box.getSize(V()), sc = Math.abs(t.s.x), c = V(0, box.max.y * .5, 0)
    const centre = c.clone().multiply(t.s).applyQuaternion(t.q).add(t.p)
    t.b = body({ p: centre, q: t.q.clone(), s: 1, h: V(size.x / 2 * sc * .85, box.max.y / 2 * Math.abs(t.s.y), size.z / 2 * sc * .85), flat: V(0, 1, 0), v, w: spin, kind: 'pot',
      apply(b) { t.p.copy(c).multiply(t.s).negate().applyQuaternion(b.q).add(b.p); t.q.copy(b.q); potMatrix(t, t.p, t.q); if (b.age > 0) shadowDue = .7 },
      onHit: (b, hit) => { if (hit > (fragile ?? 2.4)) { breakPot(t, b.v.clone()); return true } return false }, pot: t })
  }
  function breakPot(t, push, under) {
    if (t.gone || !potPlants) return
    t.gone = true; touched.add(t); potHide(t, true); if (t.b) { drop(t.b); t.b = null } shadowDue = .2
    const sc = Math.abs(t.s.x), centre = V(0, .14, 0).multiply(t.s).applyQuaternion(t.q).add(t.p), floor = ground(centre.x, centre.z, centre.y + .3)
    emit('break', { kind: 'pot', p: centre.clone(), size: .3 * sc })
    for (const def of DEF['pot' + t.ver]) {
      const at = def.c.clone().multiplyScalar(sc).applyQuaternion(t.q).add(t.p), out = V(at.x - centre.x + sym(.05), 0, at.z - centre.z + sym(.05)).normalize(), flat = under && R01() < .6
      const b = piece(def, t.p, t.q, sc, flat ? V() : out.multiplyScalar(rnd(under ? 3.5 : 1.6, .4)).add(push || V()).setY(rnd(1.8, .2)), V(sym(9), sym(6), sym(9)), 'pot', flat)
      if (flat) { b.p.x += out.x * rnd(.25); b.p.z += out.z * rnd(.25); pieceApply(b) }
    }
    const d = potPlants[t.ver], lean = Q().setFromAxisAngle(V(sym(1), 0, sym(1)).normalize(), under ? 1.45 : .5).multiply(t.q)
    piece({ ...d, clay: -1 }, t.p, lean, sc, V(sym(1) + (push?.x || 0) * .5, under ? 0 : rnd(1.4, .5), sym(1) + (push?.z || 0) * .5), V(sym(4), sym(2), sym(4)), 'plant', under)
    mound(V(centre.x, floor, centre.z), .19 * sc)
    for (let i = 0; i < 18; i++) toss(V(centre.x + sym(.08), centre.y, centre.z + sym(.08)), V(sym(1.8), rnd(2, .2), sym(1.8)), rnd(.024, .008), i < 5 ? CLAY : SOIL, 1, floor)
    petals.burst(centre, 14, .2, 2, floor, .4)
    FX.dust(centre, 6, .25, .7, 0x6a4a34)
  }
  function drop(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); moving.delete(b) }

  // ---------- paws ----------
  const paws = new Map()
  function inPaw(P, x, z, grow = 0) { const dx = x - P.p.x, dz = z - P.p.z, c = Math.cos(P.yaw), s = Math.sin(P.yaw), u = (dx * c - dz * s) / (P.half.x + grow), w = (dx * s + dz * c) / (P.half.z + grow); return u * u + w * w < 1 }
  function paw(id, p, half = { x: 1.15, y: .7, z: 1.5 }, yaw = 0) {
    let P = paws.get(id)
    if (!p) { if (P) { px.world.removeRigidBody(P.rb); paws.delete(id) } return }
    if (!P) {
      const rb = px.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + half.y, p.z)), r = Math.min(half.x, half.y, half.z) * .65
      const col = px.world.createCollider(R.ColliderDesc.roundCuboid(half.x - r, half.y - r, half.z - r, r).setCollisionGroups(0x0010000c), rb)
      paws.set(id, P = { rb, col, p: V().copy(p), was: V().copy(p), vel: V(), half: { ...half }, yaw, brush: 0 })
    }
    P.p.copy(p); P.yaw = yaw; Object.assign(P.half, half)
    P.rb.setNextKinematicTranslation({ x: p.x, y: p.y + half.y, z: p.z }); P.rb.setNextKinematicRotation(dq.setFromAxisAngle(UP, yaw))
  }
  function pawStep(dt) {
    for (const P of paws.values()) {
      if (dt > 0) P.vel.subVectors(P.p, P.was).divideScalar(dt); P.was.copy(P.p)
      // a paw coming down fast is the slam: impact() deals with what lies under it
      const falling = P.vel.y < -4; P.col.setEnabled(!falling); if (falling) continue
      const speed = Math.hypot(P.vel.x, P.vel.z); P.brush -= dt
      const low = y => P.p.y < y + .25 && P.p.y + P.half.y * 2 > y
      for (const t of things) if (!t.gone && !t.rb && t.name !== 'boat' && speed > .05 && low(t.e.p.y + .3) && inPaw(P, t.e.p.x, t.e.p.z, t.k.size[0] * .8)) wake(t)
      for (const t of pots) if (!t.gone && !t.b && speed > .2 && low(t.p.y + .1) && inPaw(P, t.p.x, t.p.z, .12)) kickPot(t, V(P.vel.x * .9, rnd(.8, .2), P.vel.z * .9), V(P.vel.z * 3, sym(2), -P.vel.x * 3))
      if (speed > .3) for (const b of bodies) if (!moving.has(b) && !b.pot && low(b.p.y) && inPaw(P, b.p.x, b.p.z)) { b.v.set(P.vel.x * rnd(1.2, .7), rnd(1.2, .2), P.vel.z * rnd(1.2, .7)); b.w.set(sym(4), sym(4), sym(4)); b.age = 0; moving.add(b) }
      if (speed > .7 && P.brush <= 0) { P.brush = .25; brushPlants(P.p, Math.max(P.half.x, P.half.z) + .3, 14) }
    }
  }
  function brushPlants(p, r, n) {
    for (const [x, y, z, ry = 0, s = 1] of ctx.village.spots.bougainvillea || []) {
      if (Math.hypot(x - p.x, z - p.z) > r || p.y > y + 4) continue
      const c = V(x + Math.sin(ry) * .35, y + 1.9 * s, z + Math.cos(ry) * .35)
      petals.burst(c, n * 3, 1.1 * s, 0, ground(c.x, c.z, y + 1), 1.4); petals.burst(c, n, 1.1 * s, 1, ground(c.x, c.z, y + 1), 1.2)
    }
    for (const t of pots) if (!t.gone && Math.hypot(t.p.x - p.x, t.p.z - p.z) < r && Math.abs(t.p.y - p.y) < 1.5) petals.burst(V(t.p.x, t.p.y + .45, t.p.z), Math.ceil(n / 4), .15, 2, ground(t.p.x, t.p.z, t.p.y + .1), .8)
  }

  // ---------- the slam ----------
  const isWater = p => p.y < .35 && (px.ground(p.x, p.z, 3) ?? (Math.hypot(p.x, p.z) > 30 ? -9 : 0)) < -.05
  function shock(p, strength, radius, foot) {
    for (const t of [...things]) {
      if (t.gone) continue
      const dx = t.e.p.x - p.x, dz = t.e.p.z - p.z, flat = Math.hypot(dx, dz), dy = t.e.p.y - p.y, d = flat + Math.abs(dy) * 1.3
      if (d > radius * 2.6) continue
      const nx = dx / (flat || 1), nz = dz / (flat || 1), under = Math.abs(dy) < 1.2 && inPaw(foot, t.e.p.x, t.e.p.z, t.k.size[0] * .35)
      if (t.name === 'boat') { shake(t, clamp(strength * (1.3 - flat / (radius * 2.6)), 0, 1.3), flat / 30); continue }
      if (under) { breakThing(t, V(nx * 1.2, 0, nz * 1.2), true); continue }
      const f = clamp(1 - (d - radius * .3) / (radius * .9), 0, 1) * strength
      if (f > .08) {   // it jumps and goes over; near the edge of the paw it flies
        const heavy = t.name === 'amphora' ? .7 : t.name === 'parasol' ? .5 : 1
        wake(t, V(nx * 3.4 * f * heavy + sym(.3), (1.2 + 2.6 * f) * heavy, nz * 3.4 * f * heavy + sym(.3)), V(nz * 6 * f * heavy + sym(1), sym(2.5), -nx * 6 * f * heavy + sym(1)))
      } else shake(t, clamp(strength * (1 - d / (radius * 2.6)) * 2, .15, 1), d / 40)
    }
    for (const t of pots) {
      if (t.gone) continue
      const dx = t.p.x - p.x, dz = t.p.z - p.z, flat = Math.hypot(dx, dz), dy = t.p.y - p.y, d = flat + Math.abs(dy) * .7
      if (d > radius * 2) continue
      if (Math.abs(dy) < 1.1 && inPaw(foot, t.p.x, t.p.z, .05)) { breakPot(t, V(dx, 0, dz).normalize(), true); continue }
      const f = clamp(1 - (d - radius * .3) / radius, 0, 1) * strength, nx = dx / (flat || 1), nz = dz / (flat || 1)
      if (f > .1) kickPot(t, V(nx * 2.4 * f, .8 + 2.4 * f, nz * 2.4 * f), V(nz * 7 * f, sym(2), -nx * 7 * f))
      else kickPot(t, V(sym(.1), .5 * strength, sym(.1)), V(sym(.8), 0, sym(.8)))
    }
    for (const b of bodies) { if (b.pot) continue; const dx = b.p.x - p.x, dz = b.p.z - p.z, d = Math.hypot(dx, dz); if (d > radius || Math.abs(b.p.y - p.y) > 1.5 || inPaw(foot, b.p.x, b.p.z)) continue; const f = (1 - d / radius) * strength; b.v.set(dx / d * f * 2, 1 + 2.4 * f, dz / d * f * 2); b.w.set(sym(6 * f), sym(3), sym(6 * f)); b.age = 0; moving.add(b) }
    for (let i = 0; i < gn; i++) { const a = G[i], d = Math.hypot(a.p.x - p.x, a.p.z - p.z); if (d < radius && Math.abs(a.p.y - p.y) < 1 && a.s.x > 0) { a.v.set(sym(.6), rnd(2.6, .8) * (1 - d / radius) * strength, sym(.6)); a.live = true; a.g = a.p.y - a.s.y } }
  }

  function impact(p, strength = 1, radius = 5) {
    p = V().copy(p)
    let foot = null, best = 4
    for (const P of paws.values()) { const d = Math.hypot(P.p.x - p.x, P.p.z - p.z); if (d < best) { best = d; foot = P } }
    foot = foot ? { p, half: foot.half, yaw: foot.yaw } : { p, half: { x: 1.15, y: .7, z: 1.5 }, yaw: 0 }
    if (isWater(p)) { splash(p.clone().setY(0), Math.max(foot.half.x, foot.half.z) * 1.3, strength); shock(p, strength, radius, foot); return }
    const y = px.ground(p.x, p.z, p.y + 1.2) ?? p.y
    shock(p, strength, radius, foot)
    brushPlants(p, radius, 12)
    FX.ring(px, V(p.x, y, p.z), foot, strength, radius)
    FX.edges(px, V(p.x, y, p.z), radius + 3.5, strength)
    marks.crack(V(p.x, y, p.z), Math.max(foot.half.x, foot.half.z) * 2.9 * Math.sqrt(strength), foot.yaw)
    // grit from under the rim of the paw
    const c = Math.cos(foot.yaw), s = Math.sin(foot.yaw)
    for (let i = 0; i < 130 * strength; i++) {
      const a = rnd(TAU), lx = Math.cos(a) * foot.half.x, lz = Math.sin(a) * foot.half.z, k = rnd(1.12, .96), x = p.x + (lx * c + lz * s) * k, z = p.z + (-lx * s + lz * c) * k, out = V(x - p.x, 0, z - p.z).normalize(), sp = rnd(6, 1) * strength
      const big = i < 18; toss(V(x, y + .07, z), V(out.x * sp * (big ? .45 : 1) + sym(.6), rnd(big ? 2.6 : 4.2, .8) * strength, out.z * sp * (big ? .45 : 1) + sym(.6)), big ? rnd(.062, .028) : rnd(.030, .008), STONE[i % 3], 1, i % 5 ? y : undefined)   // most lie on the slabs they came from
    }
    shadowDue = Math.max(shadowDue, .5)
  }

  function drag(p, velocity) {
    const speed = Math.hypot(velocity.x, velocity.z); if (speed < .25) { marks.lift(); return }
    if (isWater(p)) return
    const y = px.ground(p.x, p.z, p.y + 1) ?? p.y, dx = velocity.x / speed, dz = velocity.z / speed
    let half = { x: 1.15, z: 1.5 }; for (const P of paws.values()) if (Math.hypot(P.p.x - p.x, P.p.z - p.z) < 2) half = P.half
    // the claws are at the trailing end of a paw that is pulled back, so the grooves come out behind it
    marks.scratch(V(p.x - dx * half.z * .9, y, p.z - dz * half.z * .9), dx, dz)
    dragDue += Math.min(speed, 8) * now * 26
    for (; dragDue >= 1; dragDue--) { const s = sym(1.05) * half.x, f = half.z * (R01() < .6 ? rnd(1.2, .9) : -rnd(1.1, .8)), at = V(p.x - dz * s + dx * f, y + .06, p.z + dx * s + dz * f), side = s > 0 ? 1 : -1
      FX.puff(0, at, V(velocity.x * .25 - dz * side * rnd(1.4) , rnd(.9, .2), velocity.z * .25 + dx * side * rnd(1.4)), rnd(2.4, 1.2), .25, rnd(1.4, .6), .5, -.15, 2.2, y)
      if (R01() < .3) toss(at, V(velocity.x * rnd(.8, .3) + sym(.7), rnd(1.8, .4), velocity.z * rnd(.8, .3) + sym(.7)), rnd(.03, .008), STONE[gi % 3]) }
  }
  let dragDue = 0, now = 1 / 60

  function thud(p, radius = 3, wet = false) {
    p = V().copy(p)
    if (isWater(p)) { splash(p.setY(0), radius, 1); return }
    const y = px.ground(p.x, p.z, p.y + 1.5) ?? p.y; p.y = y
    const foot = { p, half: { x: radius * .55, y: 1, z: radius * .55 }, yaw: 0 }
    shock(p, wet ? .75 : 1, radius * 1.3, foot); brushPlants(p, radius, 8)
    FX.ring(px, p, foot, wet ? .45 : .85, radius * 1.3); FX.edges(px, p, radius + 4, wet ? .5 : 1)
    if (wet) {
      for (let i = 0; i < 170; i++) { const a = rnd(TAU), r = radius * rnd(.75, .2), sp = rnd(7, 2); FX.puff(1, V(p.x + Math.cos(a) * r, y + .1, p.z + Math.sin(a) * r), V(Math.cos(a) * sp, rnd(5, 1.5), Math.sin(a) * sp), rnd(1.4, .7), rnd(.055, .02), .025, .5, -9.81, .3, y, WET) }
      marks.stain(p, radius * 1.25)
    } else {
      marks.crack(p, radius * 1.3, rnd(TAU))
      for (let i = 0; i < 110; i++) { const a = rnd(TAU), r = radius * rnd(.55, .2), sp = rnd(6, 1); toss(V(p.x + Math.cos(a) * r, y + .08, p.z + Math.sin(a) * r), V(Math.cos(a) * sp, rnd(4.5, 1), Math.sin(a) * sp), i < 8 ? rnd(.08, .04) : rnd(.03, .008), STONE[i % 3]) }
    }
    shadowDue = Math.max(shadowDue, .5)
  }

  function splash(p, radius = 1.5, strength = 1, k = 1) {
    p = V().copy(p)
    // A splash in the fountain is the same splash as the one 50 times bigger out in the sea: make that one, and the
    // smallest drawing of the world shows it in the fountain (drawn after the fountain's water, as it must be).
    if (k < .1 && Math.hypot(p.x - ctx.F.x, p.z - ctx.F.z) < 1.25) { ctx.up(p, p).y = 0; k = 1 }
    FX.splash(p, radius, strength, k)
    if (k === 1) { ctx.sea?.poke(p.x, p.z, radius, -.55 * strength); wave.push({ x: p.x, z: p.z, r: radius, k: strength, t: .22 }) }
  }
  const wave = []

  // ---------- her: running into things ----------
  function heroStep() {
    const h = ctx.hero; if (!h?.pos) return
    const sp = Math.hypot(h.vel.x, h.vel.z); if (sp < 3) return
    for (const t of things) if (!t.gone && !t.rb && t.name !== 'boat' && t.name !== 'parasol' && Math.abs(t.e.p.y - h.pos.y) < .6 && Math.hypot(t.e.p.x - h.pos.x, t.e.p.z - h.pos.z) < t.k.size[0] * t.e.s + .22) wake(t, V(h.vel.x * .5, .8, h.vel.z * .5), V(h.vel.z * .7, sym(1), -h.vel.x * .7))
    for (const t of pots) if (!t.gone && !t.b && Math.abs(t.p.y - h.pos.y) < .5 && Math.hypot(t.p.x - h.pos.x, t.p.z - h.pos.z) < .36) kickPot(t, V(h.vel.x * .6, 1.1, h.vel.z * .6), V(h.vel.z * 2, sym(2), -h.vel.x * 2), 2.6)
  }

  function step(dt) {
    now = dt
    FX.step(dt); petals.step(dt); marks.step(dt)
    pawStep(dt); heroStep(); thingsStep(dt); shakeStep(dt)
    const h = Math.min(dt, .1)
    for (const b of [...moving]) if (b.roll ? rollStep(b, h) : bodyStep(b, h)) moving.delete(b)
    gritStep(h)
    for (const w of [...wave]) { w.t -= dt; if (w.t < 0) { ctx.sea?.poke(w.x, w.z, w.r * 1.7, .3 * w.k); wave.splice(wave.indexOf(w), 1) } }
    if (shadowDue > 0 && (shadowDue -= dt) <= 0) ctx.stillChanged?.()   // pots are part of the once-drawn shadow
    for (const b of batches) if (b.userData.drawn && b.instanceCount <= 1) b.visible = false
  }
  function rollStep(b, dt) {   // oranges roll on and slow down
    b.age += dt; b.v.y -= 9.81 * dt; b.p.addScaledVector(b.v, dt)
    const r = b.h.y; if (b.age % .2 < dt) { const g = px.ground(b.p.x, b.p.z, b.p.y + .2); if (g !== null) b.g = g }
    if (b.p.y < b.g + r) { b.p.y = b.g + r; if (b.v.y < -.8) b.v.y *= -.35; else b.v.y = 0; const f = Math.exp(-.9 * dt); b.v.x *= f; b.v.z *= f; const sp = Math.hypot(b.v.x, b.v.z); if (sp > .01) b.q.premultiply(dq.setFromAxisAngle(tv.set(b.v.z / sp, 0, -b.v.x / sp), sp * dt / r)) }
    const sp = Math.hypot(b.v.x, b.v.z); if (sp > .2) { const h = px.ray(b.p, tv.set(b.v.x / sp, 0, b.v.z / sp), r + sp * dt); if (h) { const k = 1.5 * (b.v.x * h.normal.x + b.v.z * h.normal.z); b.v.x -= k * h.normal.x; b.v.z -= k * h.normal.z } }
    b.apply(b); return b.age > 6 || (sp < .04 && Math.abs(b.v.y) < .1 && b.p.y <= b.g + r + .001) || b.p.y < -1
  }

  function reset() {
    for (const t of things) { if (t.rb) { px.world.removeRigidBody(t.rb); t.rb = null } t.shake = null; t.gone = false; t.e.p.copy(t.p0); t.e.q.copy(t.q0); t.e.hidden = false; t.e.rest = true; t.k.set(t.i) }
    active.clear(); shaking.clear()
    for (const k of ['sardine', 'orange']) if (kinds[k]) kinds[k].list.length = origCount[k]
    for (const t of pots) { t.gone = false; t.b = null; t.p.copy(t.p0); t.q.copy(t.q0); potHide(t, false); potMatrix(t, t.p, t.q) }
    for (const b of new Set(Object.values(DEF).flatMap(d => d.map(x => x.batch)))) b.clear(); clayBatch.clear()
    bodies.length = 0; moving.clear(); touched.clear(); wave.length = 0
    for (let i = 0; i < NG; i++) { G[i].live = false; G[i].s.setScalar(0); grit.setMatrixAt(i, zero) } gn = 0; grit.instanceMatrix.needsUpdate = true
    FX.clear(); petals.clear(); marks.clear(); ctx.stillChanged?.()
  }

  ctx.add(group)
  // one rehearsal nobody sees, so that the first real slam does not pay for cold code
  for (const [x, z] of [[7.2, 16.6], [-8.6, 16.2], [2, 11]]) { impact(V(x, 3, z)); for (let i = 0; i < 4; i++) step(1 / 60) }
  reset()
  return {
    group, step, paw, impact, drag, thud, splash,
    petals: (p, n = 40) => { const c = V().copy(p), g = ground(c.x, c.z, c.y + .5); petals.burst(c, n * .75 | 0, .6, 0, g, 1); petals.burst(c, n * .25 | 0, .6, 1, g, 1) },
    on: (e, fn) => { listeners[e]?.push(fn) },
    get loose() { return touched.size }, reset,
    stats: () => ({ bodies: active.size, pieces: bodies.length, moving: moving.size, pots: pots.length, things: things.length, grit: gn, parts: Object.fromEntries(Object.entries(DEF).map(([k, v]) => [k, v.length])) }),
  }
}

// ---------- dust, water, mist, foam: camera-facing quads moved on the graphics card ----------
function spriteAtlas() {   // 2x2 puffs: r = density, g b = the lean of a lumpy surface for the light
  const n = 128, data = new Uint8Array(n * n * 16), h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v }
  const fbm = (x, y) => noise(x, y) * .5 + noise(x * 2.1, y * 2.1) * .3 + noise(x * 4.3, y * 4.3) * .2
  for (let t = 0; t < 4; t++) {
    const d = new Float32Array(n * n)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n * 2 - 1, v = y / n * 2 - 1, o = t * 17.3
      const wu = u + (fbm(u * 2.4 + o, v * 2.4) - .5) * .75, wv = v + (fbm(u * 2.4, v * 2.4 + o) - .5) * .75, r = Math.hypot(wu, wv)
      d[y * n + x] = Math.max(0, Math.min(1, (1 - r) * 1.55)) * (Math.max(0, .2 + 1.45 * fbm(u * 3.4 + o, v * 3.4 - o))) * Math.max(0, 1 - (u * u + v * v)) ** .3 }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const at = (i, j) => d[Math.min(n - 1, Math.max(0, j)) * n + Math.min(n - 1, Math.max(0, i))], o = ((t >> 1) * n + y) * n * 2 * 4 + ((t & 1) * n + x) * 4
      data[o] = Math.min(255, d[y * n + x] * 255); data[o + 1] = Math.max(0, Math.min(255, 128 + (at(x - 5, y) - at(x + 5, y)) * 260 + (x / n - .5) * 150)); data[o + 2] = Math.max(0, Math.min(255, 128 + (at(x, y - 5) - at(x, y + 5)) * 260 + (y / n - .5) * 150)); data[o + 3] = 255 }
  }
  const tex = new THREE.DataTexture(data, n * 2, n * 2); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true; return tex
}
function quads(count, stride, names, material) {
  const g = new THREE.InstancedBufferGeometry(), buf = new THREE.InstancedInterleavedBuffer(new Float32Array(count * stride), stride); buf.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = count
  names.forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(buf, 4, i * 4)))
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.userData.noShadow = true
  return { mesh, buf, data: buf.array }
}
function particles(ctx) {
  const N = 1300, uT = { value: 0 }, DUST = new THREE.Color(.70, .59, .43), WATER = new THREE.Color(.80, .90, .95), col = new THREE.Color()
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNow: uT, uSprite: { value: spriteAtlas() }, uSun: ctx.G.uSun, uT: ctx.G.uT, uAir: ctx.G.uAir, uS0: ctx.G.uS0, uM0: ctx.G.uM0 },
    vertexShader: `attribute vec4 A, B, C, D, E; uniform float uNow; uniform highp sampler2DShadow uS0; uniform mat4 uM0; uniform vec3 uSun;
      varying vec2 vUv, vC; varying vec3 vView, vCol, vL; varying float vA, vY, vGround, vSoft, vKind, vSun;
      void main() { float age = uNow - A.w, life = B.w; vKind = floor(C.z); float seed = fract(C.z);
        if (age < 0. || age > life || C.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float x = age / life, k = max(D.y, .001), e = exp(-k * age), f = (1. - e) / k; vec3 off = B.xyz * f; off.y += D.x * (age - f) / k;
        float h = length(off.xz); if (h > D.w) { float over = h - D.w; off.xz *= D.w / h; off.y += over * .7; }   // the ring climbs what stands in its way
        vec3 p = A.xyz + off; float size = mix(C.x, C.y, 1. - exp(-age * (vKind == 1. ? 1. : 2.4)));
        if (vKind == 0. || vKind == 3.) p.y = max(p.y, D.z + size * .32);
        if (vKind == 0.) p += vec3(sin(seed * 40. + age * 1.3), .5 * sin(seed * 71. + age), cos(seed * 23. + age * 1.1)) * .09 * min(age, 2.);
        float vs = length(viewMatrix[0].xyz); vec4 mv = viewMatrix * vec4(p, 1.); vec2 c = position.xy; vC = c;
        vec4 lit = uM0 * vec4(p + uSun * .15, 1.); vSun = any(lessThan(lit.xyz, vec3(0.))) || any(greaterThan(lit.xyz, vec3(1.))) ? 1. : texture(uS0, lit.xyz);
        float rot = seed * 6.283 + (seed - .5) * age * .9, cs = cos(rot), sn = sin(rot); vec2 q = mat2(cs, sn, -sn, cs) * c;
        vUv = (vKind == 1. ? c * .62 : q) * .5 + .5; vUv = vUv * .5 + .5 * vec2(mod(floor(seed * 16.), 2.), mod(floor(seed * 8.), 2.));
        if (vKind == 1.) { vec3 vel = B.xyz * e; vel.y += D.x * f; vec3 d = mat3(viewMatrix) * vel; float sp = length(d.xy); vec2 along = sp > 1e-5 ? d.xy / sp : vec2(0., 1.); float len = size * vs + sp * .022; mv.xy += along * c.y * len + vec2(-along.y, along.x) * c.x * size * vs; }
        else if (vKind == 2.) { mv = viewMatrix * vec4(p + vec3(q.x, 0., q.y) * size, 1.); }
        else { float back = min(size * vs * .45, -mv.z * .5); mv.xyz *= 1. - back / max(length(mv.xyz), 1e-4); mv.xy += c * size * vs * (1. - back / max(-mv.z + back, 1e-4)); }
        vec3 lv = normalize(mat3(viewMatrix) * uSun); vec2 lq = mat2(cs, -sn, sn, cs) * lv.xy; vL = vec3(vKind == 1. ? lv.xy : lq, lv.z);
        float fade = vKind == 1. ? (1. - smoothstep(.75, 1., x)) : smoothstep(0., vKind == 0. ? .035 : .08, x) * pow(1. - x, 1.4);
        vA = C.w * fade * smoothstep(.0, 1.2, -mv.z / max(size * vs, 1e-4)); vView = mv.xyz; vCol = E.rgb; vGround = D.z; vSoft = size;
        vY = p.y + (vKind == 2. ? 0. : (inverse(mat3(viewMatrix)) * vec3(c * size * vs, 0.)).y);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uSprite; uniform float uAir; ${SKY}
      varying vec2 vUv, vC; varying vec3 vView, vCol, vL; varying float vA, vY, vGround, vSoft, vKind, vSun;
      void main() { vec3 t = texture2D(uSprite, vUv).rgb; float a = vKind == 1. ? (1. - smoothstep(.25, 1., length(vC))) * (.55 + .45 * t.r) : t.r; a *= vA;
        if (vKind == 2.) a *= smoothstep(.15, .8, texture2D(uSprite, fract(vUv * 2.3 + t.gb * 2.1) * .5 + .0).r) * smoothstep(.05, .5, t.r) * 1.5; else a *= vKind == 1. ? step(vGround - .02, vY) : smoothstep(vGround - .02, vGround + vSoft * .42, vY);
        if (a < .004) discard;
        vec2 nxy = vKind == 1. ? vC * vec2(.8, .5) : t.gb * 2. - 1.; vec3 n = vec3(nxy, sqrt(max(.08, 1. - dot(nxy, nxy)))); n = normalize(n);
        float d = vKind == 2. ? .8 : max(dot(n, vL) * .85 + .28, 0.);
        vec3 light = vec3(1., .945, .85) * 1.2 * d * mix(.12, 1., vSun) + vec3(.33, .40, .52) * (.85 + .15 * n.y);
        vec3 c = vCol * light; if (vKind == 1.) c += vec3(1., .96, .9) * pow(max(dot(n, normalize(vL + vec3(0., 0., 1.))), 0.), 30.) * .8 * vSun;
        c = air(c, length(vView), normalize(vec3(0., .1, 1.)), uAir);
        gl_FragColor = vec4(c, min(a, .96)); }` })
  const q = quads(N, 20, ['A', 'B', 'C', 'D', 'E'], mat), D = q.data
  q.mesh.layers.set(5); q.mesh.renderOrder = 4
  let next = 0
  function puff(kind, p, v, life, s0, s1, alpha, ay, drag, ground, color, wall = 1e4, delay = 0) {
    const o = next * 20; next = (next + 1) % N; const c = color || (kind === 0 ? DUST : WATER), t = (R01() - .5) * .1 + 1
    D.set([p.x, p.y, p.z, uT.value + delay, v.x, v.y, v.z, life, s0, s1, kind + R01() * .999, alpha, ay, drag, ground, wall, c.r * t, c.g * t, c.b * t, 0], o); q.buf.needsUpdate = true
  }
  return {
    mesh: q.mesh, puff,
    step(dt) { uT.value += dt },
    clear() { D.fill(0); q.buf.needsUpdate = true },
    dust(c, n, spread, size, hex) { col.set(hex); for (let i = 0; i < n; i++) { const a = rnd(TAU), s = rnd(1.8, .3); puff(0, V(c.x + sym(spread), c.y + sym(.1), c.z + sym(spread)), V(Math.cos(a) * s, rnd(1.1, .1), Math.sin(a) * s), rnd(1.7, .7), size * .3, size * rnd(1.3, .6), .5, -.5, 2.6, c.y - .5, i % 2 ? col : DUST) } },
    // the ring that runs out along the ground from the rim of what landed
    ring(px, c, foot, strength, radius) {
      const RAYS = 36, far = [], o = V(c.x, c.y + .45, c.z), d = V()
      for (let i = 0; i < RAYS; i++) { const a = i / RAYS * TAU, h = px.ray(o, d.set(Math.cos(a), 0, Math.sin(a)), radius + 4); far.push(h ? h.dist : 1e3) }
      const cs = Math.cos(foot.yaw), sn = Math.sin(foot.yaw), S = Math.min(1.3, strength)
      const emit = (n, f) => { for (let i = 0; i < n; i++) { const a = (i + R01()) / n * TAU, lx = Math.cos(a) * foot.half.x, lz = Math.sin(a) * foot.half.z, rx = lx * cs + lz * sn, rz = -lx * sn + lz * cs, r = Math.hypot(rx, rz), dx = rx / r, dz = rz / r
        const wall = far[Math.round((Math.atan2(dz, dx) + TAU) / TAU * RAYS) % RAYS]; f(i, r, dx, dz, (rr) => Math.max(.05, wall - rr - .25)) } }
      const at = V(), v = V()
      emit(Math.round(190 * S), (i, r, dx, dz, wall) => { const rr = r * rnd(1.12, .85), s = rnd(15, 5) * S * (i % 5 ? 1 : .55)
        puff(0, at.set(c.x + dx * rr, c.y + rnd(.22, .05), c.z + dz * rr), v.set(dx * s + sym(.8), rnd(1.1, .1), dz * s + sym(.8)), rnd(3.2, 1.4), .2, rnd(1.15, .5) * S, rnd(.42, .2), -.28, rnd(3.1, 2.4), c.y, null, wall(rr)) })
      emit(Math.round(75 * S), (i, r, dx, dz, wall) => { const rr = r * rnd(1.1, .9), s = rnd(5.5, 1.2) * S
        puff(0, at.set(c.x + dx * rr, c.y + rnd(.35, .1), c.z + dz * rr), v.set(dx * s + sym(.7), rnd(3.6, .8) * S, dz * s + sym(.7)), rnd(2.8, 1.2), .25, rnd(1.05, .45) * S, rnd(.3, .13), -.7, rnd(2.8, 2.1), c.y, null, wall(rr)) })
      emit(Math.round(30 * S), (i, r, dx, dz, wall) => { const rr = r * rnd(1.5, .6), s = rnd(4.5, .8)
        puff(0, at.set(c.x + dx * rr, c.y + rnd(.6, .2), c.z + dz * rr), v.set(dx * s, rnd(.8, .1), dz * s), rnd(6, 4), .6, rnd(2.4, 1.4) * S, rnd(.08, .035), -.05, 1.5, c.y, null, wall(rr), rnd(.25)) })
    },
    // dust shaken off the edges of the houses round about
    edges(px, c, radius, strength) {
      const o = V(c.x, c.y + .9, c.z), d = V(); let left = 90
      for (let i = 0; i < 22 && left > 0; i++) { const a = (i + R01()) / 22 * TAU, h = px.ray(o, d.set(Math.cos(a), 0, Math.sin(a)), radius); if (!h) continue
        const nx = h.normal.x, nz = h.normal.z; if (Math.hypot(nx, nz) < .8) continue
        const top = px.ground(h.point.x - nx * .12, h.point.z - nz * .12, c.y + 9); if (top === null || top < c.y + 1.6) continue
        const w = sym(.7), x = h.point.x - nz * w + nx * .09, z = h.point.z + nx * w + nz * .09, when = .04 + h.dist * .025
        for (let j = 0; j < 9 && left > 0; j++, left--) puff(0, V(x - nz * sym(.25), top - rnd(.12), z + nx * sym(.25)), V(nx * rnd(.5, .05), -rnd(.5), nz * rnd(.5, .05)), rnd(2.4, 1.2), .05, rnd(.5, .18), rnd(.6, .3) * Math.min(1, strength), -rnd(4.5, 1.5), 1.8, c.y, null, 1e4, when + rnd(.55)) }
    },
    splash(p, radius, strength, k) {
      const some = clamp(radius / 1.8, .07, 1), n = m => Math.ceil(m * some), g = -9.81 * k, up = Math.sqrt(radius / 1.6 / k) * Math.sqrt(strength), lv = k * up, y = p.y, at = V(), v = V()
      const put = (kind, ox, oy, oz, vx, vy, vz, life, s0, s1, alpha, ay, drag, color, delay = 0) => puff(kind, at.set(p.x + ox * k, y + oy * k, p.z + oz * k), v.set(vx * lv, vy * lv, vz * lv), life, s0 * k, s1 * k, alpha, ay, drag, y, color, 1e4, delay)
      for (let i = 0; i < n(330); i++) { const a = rnd(TAU), r = radius * rnd(1.08, .85), s = rnd(5, 1.2); put(1, Math.cos(a) * r, .1, Math.sin(a) * r, Math.cos(a) * s, rnd(9.5, 3.5) * (.8 + .3 * Math.sin(a * 7)), Math.sin(a) * s, rnd(2.2, 1), rnd(.085, .03), .03, rnd(.95, .55), g, .25) }
      for (let i = 0; i < n(90); i++) { const a = rnd(TAU), r = radius * rnd(1, .8); put(3, Math.cos(a) * r, .2, Math.sin(a) * r, Math.cos(a) * rnd(3, 1), rnd(6, 1.5), Math.sin(a) * rnd(3, 1), rnd(1.6, .8), .25, rnd(1, .5) * radius * .5, rnd(.55, .3), g * .75, .6) }
      for (let i = 0; i < n(80); i++) { const h = R01(); put(3, sym(radius * .28), h * .5, sym(radius * .28), sym(.8), 3 + h * 10, sym(.8), rnd(2.1, 1.2), .3, radius * rnd(.55, .22), rnd(.62, .35), g * .85, .35, null, rnd(.18)) }
      for (let i = 0; i < n(170); i++) { const a = rnd(TAU), s = rnd(2.5); put(1, sym(radius * .3), .3, sym(radius * .3), Math.cos(a) * s, rnd(14, 6), Math.sin(a) * s, rnd(3, 1.6), rnd(.11, .04), .04, rnd(.9, .5), g, .2, null, rnd(.25)) }
      for (let i = 0; i < n(45); i++) { const a = rnd(TAU), r = radius * rnd(1.3, .5); put(3, Math.cos(a) * r, .3, Math.sin(a) * r, Math.cos(a) * rnd(3, .5), rnd(1.6, .2), Math.sin(a) * rnd(3, .5), rnd(4, 2.2), .6, radius * rnd(1.2, .6), rnd(.22, .1), g * .03, 1.4, null, rnd(.5, .1)) }
      for (let i = 0; i < n(150); i++) { const a = rnd(TAU), r = radius * rnd(1.15, .7), s = rnd(4.5, 1.8); put(2, Math.cos(a) * r, .09, Math.sin(a) * r, Math.cos(a) * s / up, 0, Math.sin(a) * s / up, rnd(5, 2.5), .3, rnd(1.1, .45) * radius * .6, rnd(.85, .45), 0, 1.1, null, i < n(90) ? 0 : rnd(.9, .3)) }
    },
  }
}

// ---------- bracts and leaves ----------
function petalCloud(ctx) {
  const N = 600, uT = { value: 0 }
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uNow: uT, uSun: ctx.G.uSun, uT: ctx.G.uT, uAir: ctx.G.uAir, uS0: ctx.G.uS0, uM0: ctx.G.uM0 },
    vertexShader: `attribute vec4 A, B, C; uniform float uNow; uniform highp sampler2DShadow uS0; uniform mat4 uM0; uniform vec3 uSun; varying vec2 vC; varying vec3 vView, vCol, vN; varying float vSun;
      void main() { float age = uNow - A.w, seed = fract(C.z), kind = floor(C.z); if (age < 0. || age > C.w || C.x <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
        float fall = .45 + .55 * fract(seed * 7.13), land = max(0., (A.y - B.w + B.y / 3.) / fall + .33), a = min(age, land), air_ = 1. - smoothstep(land - .25, land, age);
        vec3 p = A.xyz + vec3(B.x, 0., B.z) * (1. - exp(-2. * a)) / 2.; float f = (1. - exp(-3. * a)) / 3.; p.y += B.y * f - fall * (a - f);
        p.xz += vec2(sin(a * (2.1 + seed * 2.) + seed * 20.), cos(a * (1.7 + seed) + seed * 50.)) * .14 * min(a, 1.);
        p.y = max(p.y, B.w + .012 + .01 * seed);
        float yaw = seed * 6.283 + a * (seed - .5) * 7., tilt = sin(a * (3. + seed * 5.) + seed * 9.) * 1.35 * air_ + .12 * (seed - .5), roll = sin(a * (2.3 + seed * 3.)) * .9 * air_;
        vec3 t1 = vec3(cos(yaw), sin(roll), sin(yaw)), t2 = normalize(vec3(-sin(yaw) * cos(tilt), sin(tilt), cos(yaw) * cos(tilt)));
        float s = C.x * (1. - smoothstep(C.w - 2., C.w, age));
        p += (t1 * position.x * .72 + t2 * position.y) * s + cross(t2, t1) * s * .28 * (position.x * position.x - .3); vN = normalize(cross(t2, t1)); vC = position.xy;
        vec4 lit = uM0 * vec4(p + uSun * .04, 1.); vSun = any(lessThan(lit.xyz, vec3(0.))) || any(greaterThan(lit.xyz, vec3(1.))) ? 1. : texture(uS0, lit.xyz);
        vCol = kind < .5 ? mix(vec3(.42, .006, .13), vec3(.62, .03, .25), fract(seed * 3.7)) : kind < 1.5 ? mix(vec3(.045, .12, .02), vec3(.13, .22, .04), fract(seed * 5.1)) : mix(vec3(.75, .02, .02), vec3(.85, .12, .10), fract(seed * 2.9));
        vec4 mv = viewMatrix * vec4(p, 1.); vView = mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uAir; ${SKY} varying vec2 vC; varying vec3 vView, vCol, vN; varying float vSun;
      void main() { float w = 1. - vC.y * vC.y; if (abs(vC.x) > w * (.95 - .2 * vC.y)) discard; vec3 n = normalize(vN); float s = dot(n, uSun) * (gl_FrontFacing ? 1. : -1.);
        float vein = 1. - .22 * smoothstep(.09, 0., abs(vC.x - .12 * vC.y)) - .1 * smoothstep(.1, 0., abs(fract((vC.y - abs(vC.x)) * 3.) - .5));
        vec3 c = vCol * vein * ((vec3(1., .945, .85) * 1.17 * (abs(s) * .75 + .3)) * mix(.1, 1., vSun) + vec3(.30, .36, .46));
        gl_FragColor = vec4(air(c, length(vView), normalize(vec3(0., .1, 1.)), uAir), 1.); }` })
  const q = quads(N, 12, ['A', 'B', 'C'], mat), D = q.data
  q.mesh.renderOrder = 1
  let next = 0
  return {
    mesh: q.mesh, step(dt) { uT.value += dt }, clear() { D.fill(0); q.buf.needsUpdate = true },
    burst(c, n, spread, kind, ground, speed = 1) {
      for (let i = 0; i < n; i++) { const o = next * 12; next = (next + 1) % N
        D.set([c.x + sym(spread * .45), Math.max(ground + .05, c.y + sym(spread * .8)), c.z + sym(spread * .45), uT.value + rnd(.18), sym(2.2 * speed), rnd(1.9, -.5) * speed, sym(2.2 * speed), ground, rnd(.036, .019) * (kind === 1 ? 1.2 : 1), 0, kind + R01() * .999, rnd(75, 45)], o) }
      q.buf.needsUpdate = true
    },
  }
}

// ---------- marks in the paving: cracks, claw scratches, wet ----------
function markAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.lineCap = 'round'
  let seed = 11; const r = (a = 1, b = 0) => (seed = seed * 16807 % 2147483647) / 2147483647 * (a - b) + b
  const jag = (x, y, a, len, w, depth) => {   // one crack in stone: straight runs, sudden turns, forks
    let px = x, py = y
    for (let d = 0; d < len;) { const step = r(26, 7), b = a + r(.75, -.75), nx = px + Math.cos(b) * step, ny = py + Math.sin(b) * step, ww = Math.max(.6, w * (1 - d / len) * r(1.25, .6))
      g.strokeStyle = 'rgba(236,230,214,.55)'; g.lineWidth = ww; g.beginPath(); g.moveTo(px + 1.6, py + 1.6); g.lineTo(nx + 1.6, ny + 1.6); g.stroke()
      g.strokeStyle = 'rgba(44,38,31,.82)'; g.lineWidth = ww; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke()
      px = nx; py = ny; d += step; if (depth && r() < .2) jag(px, py, a + r(1.3, .6) * (r() < .5 ? -1 : 1), (len - d) * r(.6, .25), ww * .65, depth - 1) }
  }
  for (let cell = 0; cell < 2; cell++) {
    const cx = cell * 512 + 256, cy = 256
    g.save(); g.beginPath(); g.rect(cell * 512, 0, 512, 512); g.clip()
    const halo = g.createRadialGradient(cx, cy, 40, cx, cy, 250); halo.addColorStop(0, 'rgba(120,108,90,.20)'); halo.addColorStop(.45, 'rgba(214,204,182,.22)'); halo.addColorStop(1, 'rgba(214,204,182,0)'); g.fillStyle = halo; g.fillRect(cell * 512, 0, 512, 512)
    for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2 + r(.3, -.3), s = r(125, 85); jag(cx + Math.cos(a) * s, cy + Math.sin(a) * s, a, r(150, 60), r(4.6, 2.4), 2) }
    for (let i = 0; i < 16; i++) { const a = r(6.283), s = r(140, 80); jag(cx + Math.cos(a) * s, cy + Math.sin(a) * s, a + Math.PI / 2 + r(.3, -.3), r(80, 30), r(2.8, 1.4), 1) }
    for (let i = 0; i < 10; i++) { const a = r(6.283); jag(cx + Math.cos(a) * r(40, 10), cy + Math.sin(a) * r(40, 10), a + r(1, -1), r(90, 30), r(2.4, 1.2), 1) }
    for (let i = 0; i < 420; i++) { const a = r(6.283), s = 70 + Math.abs(r(1, -1) + r(1, -1)) * 90; g.fillStyle = r() < .5 ? 'rgba(235,228,212,.7)' : 'rgba(70,62,52,.6)'; const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s, z = r(2.2, .5); g.beginPath(); g.moveTo(x - z, y); g.lineTo(x + r(1, -1), y - z * r(1.4, .5)); g.lineTo(x + z, y + r(1.5, -.5)); g.fill() }
    g.restore()
  }
  // a claw scratch: a pale bruised groove with a dark heart, along x
  g.save(); g.beginPath(); g.rect(0, 512, 512, 512); g.clip()
  for (const [col, w, j] of [['rgba(236,230,215,.55)', 150, 22], ['rgba(240,236,224,.8)', 80, 30], ['rgba(60,52,44,.8)', 46, 26], ['rgba(30,26,22,.9)', 22, 34]]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-20, 768); for (let x = 0; x <= 540; x += 36) g.lineTo(x, 768 + r(j, -j)); g.stroke() }
  g.restore()
  // wet: a dark splat with fingers and drops
  g.fillStyle = 'rgba(34,32,30,.5)'; g.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * 6.283, s = 140 + (i % 5 === 0 ? r(85, 20) : r(22, -22)); const x = 768 + Math.cos(a) * s, y = 768 + Math.sin(a) * s; i ? g.lineTo(x, y) : g.moveTo(x, y) } g.fill()
  for (let i = 0; i < 130; i++) { const a = r(6.283), s = r(245, 140); g.fillStyle = `rgba(34,32,30,${r(.55, .25)})`; g.beginPath(); g.arc(768 + Math.cos(a) * s, 768 + Math.sin(a) * s, r(9, 2), 0, 7); g.fill() }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}
function decals(ctx, ground) {
  const CR = 10, CN = 15, ST = 4, SN = 11, SC = 480, nv = CR * CN * CN + ST * SN * SN + SC * 4
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), color = new Float32Array(nv * 4), idx = []
  for (let i = 0; i < nv; i++) { nor[i * 3 + 1] = 1; color.set([1, 1, 1, 0], i * 4) }
  const gridIndex = (base, n) => { for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = base + j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) } }
  for (let k = 0; k < CR; k++) gridIndex(k * CN * CN, CN)
  const stainAt = CR * CN * CN, scratchAt = stainAt + ST * SN * SN
  for (let k = 0; k < ST; k++) gridIndex(stainAt + k * SN * SN, SN)
  for (let k = 0; k < SC; k++) { const a = scratchAt + k * 4; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  const g = new THREE.BufferGeometry(); const A = (n, a, s) => { const b = new THREE.BufferAttribute(a, s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); return b }
  A('position', pos, 3); A('normal', nor, 3); A('uv', uv, 2); A('color', color, 4); g.setIndex(idx)
  const mat = ctx.dress(new THREE.MeshStandardMaterial({ map: markAtlas(), vertexColors: true, transparent: true, depthWrite: false, roughness: .95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, side: THREE.DoubleSide }), {})
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.userData.noShadow = true; mesh.renderOrder = 1
  const dirty = () => { for (const a of Object.values(g.attributes)) a.needsUpdate = true }
  let crackN = 0, stainN = 0, scratchN = 0, last = null, ends = []
  const cracks = []   // alpha of each slot, newest last
  function patch(base, n, c, size, yaw, cu, cv) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw)
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / (n - 1), v = j / (n - 1), lx = (u - .5) * size, lz = (v - .5) * size, x = c.x + lx * cs + lz * sn, z = c.z - lx * sn + lz * cs, o = base + j * n + i
      const y = ground(x, z, c.y + .7), ok = Math.abs(y - c.y) < .22   // not over steps, walls or the fountain
      pos.set([x, (ok ? y : c.y) + .012, z], o * 3); uv.set([cu * .5 + u * .5, cv * .5 + v * .5], o * 2); color[o * 4 + 3] = ok ? 1 : 0 }
    dirty()
  }
  const fadeSlot = (base, count, a) => { for (let i = 0; i < count; i++) if (color[(base + i) * 4 + 3] > 0) color[(base + i) * 4 + 3] = a }
  return {
    mesh,
    crack(c, size, yaw) {
      const k = crackN++ % CR; patch(k * CN * CN, CN, c, size, yaw + sym(.3), crackN & 1, 0)
      const at = cracks.indexOf(k); if (at >= 0) cracks.splice(at, 1); cracks.push(k)
      // the older, the fainter
      cracks.forEach((s, i) => { const age = cracks.length - 1 - i; if (age > 5) fadeSlot(s * CN * CN, CN * CN, Math.max(.12, 1 - (age - 5) * .2)) })
    },
    stain(c, size) { const k = stainN++ % ST; patch(stainAt + k * SN * SN, SN, c, size * 1.9, sym(3), 1, 1) },
    lift() { last = null },
    // four claws drawn along the ground from where the paw was to where it is
    scratch(p, dx, dz) {
      if (!last || Math.hypot(p.x - last.x, p.z - last.z) > 1.5) { last = p.clone(); ends = []; return }
      const lx = p.x - last.x, lz = p.z - last.z, len = Math.hypot(lx, lz); if (len < .14) return
      for (let claw = 0; claw < 4; claw++) {
        const s = (claw - 1.5) * .46, fwd = claw === 0 || claw === 3 ? -.3 : 0, w = .026, k = scratchN++ % SC, o = scratchAt + k * 4
        const ox = -dz * s + dx * fwd, oz = dx * s + dz * fwd, jit = sym(.010), x1 = p.x + ox - dz * jit, z1 = p.z + oz + dx * jit, from = ends[claw] || { x: last.x + ox, z: last.z + oz }, x0 = from.x, z0 = from.z; ends[claw] = { x: x1, z: z1 }
        const wide = w * (.6 + R01() * .9), ex = -lz / len * wide, ez = lx / len * wide, u = (scratchN % 20) / 45
        const y0 = ground(x0, z0, p.y + .6), y1 = ground(x1, z1, p.y + .6), ok = Math.abs(y0 - p.y) < .22 && Math.abs(y1 - p.y) < .22 ? .72 : 0
        pos.set([x0 + ex, y0 + .014, z0 + ez, x0 - ex, y0 + .014, z0 - ez, x1 + ex, y1 + .014, z1 + ez, x1 - ex, y1 + .014, z1 - ez], o * 3)
        uv.set([u, .66, u, .84, u + .03, .66, u + .03, .84], o * 2); for (let i = 0; i < 4; i++) color[(o + i) * 4 + 3] = ok
      }
      last.copy(p); dirty()
    },
    step() {},
    clear() { for (let i = 0; i < nv; i++) color[i * 4 + 3] = 0; cracks.length = 0; crackN = stainN = scratchN = 0; last = null; dirty() },
  }
}
