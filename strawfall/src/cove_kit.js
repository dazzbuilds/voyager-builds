// Small shared tools of the cove: repeatable noise, driftwood shapes, and baking many still things into few meshes
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { file } from './flock.js'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { PI, cl, sm, rng, height, START, MINE } from './coveplan.js'
// the first look out of your door: a fan of 2.5 m kept free of anything higher than a shell
const FX = Math.sin(MINE.a), FZ = Math.cos(MINE.a), FY = height(START.x, START.z) + .15
export const inFan = (x, z) => { const dx = x - START.x, dz = z - START.z, d = Math.hypot(dx, dz); return d < 2.5 && (d < .2 || (dx * FX + dz * FZ) / d > .5) }
const blocks = g => { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox; if (b.max.y < FY || b.min.y > FY + 1.6 || Math.hypot(Math.max(b.min.x - START.x, START.x - b.max.x, 0), Math.max(b.min.z - START.z, START.z - b.max.z, 0)) > 2.5) return false; const p = g.attributes.position; for (let i = 0; i < p.count; i += 2) if (p.getY(i) > FY && inFan(p.getX(i), p.getZ(i))) return true; return false }
// the same shape with fewer triangles (scans), or with every other leaf and the rest a little larger (bushes)
export const ready = MeshoptSimplifier.ready
export function slim(geo, tris) { const g = geo.clone(), p = g.attributes.position, pos = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) pos.set([p.getX(i), p.getY(i), p.getZ(i)], i * 3); let ix = new Uint32Array(g.index.array), [out] = MeshoptSimplifier.simplify(ix, pos, 3, tris * 3, .08); if (out.length > tris * 4.5) [out] = MeshoptSimplifier.simplifySloppy(ix, pos, 3, null, tris * 3, .12); g.setIndex(new THREE.BufferAttribute(out, 1)); return g }
export function thin(geo, keep) { const s = geo.toNonIndexed(), n = s.attributes.position.count, P = s.attributes.position, take = [], mid = []
  for (let i = 0, k = 0; i + 6 <= n; i += 6, k++) if (hash(k, 3.7) < keep) { let x = 0, y = 0, z = 0; for (let j = 0; j < 6; j++) { x += P.getX(i + j) / 6; y += P.getY(i + j) / 6; z += P.getZ(i + j) / 6 } take.push(i); mid.push([x, y, z]) }
  const g = new THREE.BufferGeometry(), grow = 1 / keep ** .24; for (const [name, a] of Object.entries(s.attributes)) { const w = a.itemSize, out = new Float32Array(take.length * 6 * w); take.forEach((i, t) => { for (let j = 0; j < 6; j++) for (let c = 0; c < w; c++) { let v = a.getComponent(i + j, c); if (name === 'position') v = mid[t][c] + (v - mid[t][c]) * grow; out[(t * 6 + j) * w + c] = v } }); g.setAttribute(name, new THREE.BufferAttribute(out, w)) } g.computeBoundingSphere(); g.computeBoundingBox(); return g }
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z), std = o => new THREE.MeshStandardMaterial(o)
export const hash = (x, y, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
export function noise(x, y, z = 0) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), L = (p, q, t) => p + (q - p) * t
  return L(L(L(hash(i, j, k), hash(i + 1, j, k), a), L(hash(i, j + 1, k), hash(i + 1, j + 1, k), a), b), L(L(hash(i, j, k + 1), hash(i + 1, j, k + 1), a), L(hash(i, j + 1, k + 1), hash(i + 1, j + 1, k + 1), a), b), c) }
const E = new THREE.Euler(), Q = new THREE.Quaternion()
export const M4 = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), Array.isArray(s) ? V3(...s) : V3(s, s, s))
const clean = g => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); const n = g.attributes.position.count; if (!g.attributes.color) g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); g.morphAttributes = {}; g.clearGroups(); return g }
export const tint = (g, c) => { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = typeof c === 'function' ? c(p.getX(i), p.getY(i), p.getZ(i), i) : c; a.set(typeof v === 'number' ? [v, v, v] : v, i * 3) } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g }
// still things: put(geometry in world place, material) and at the end one mesh per material and 9 m square; reach: not drawn further away than this
export function bins(scene) {
  const B = new Map(), made = []
  const extra = []
  return { extra, put(g, mat, { shade = true, reach = 0, at = null } = {}) { g = clean(g); if (at) g.applyMatrix4(at); g.boundingBox = null; if (blocks(g)) return; reach = reach && reach <= 30 ? 11 : 0; if (reach) shade = false; g.computeBoundingSphere(); const c = g.boundingSphere.center, x = reach ? Math.floor((c.x + 12) / 24) : 0, z = reach ? Math.floor((c.z + 8) / 24) : 0, k = `${mat.uuid} ${x} ${z} ${shade} ${reach}`; if (!B.has(k)) B.set(k, { mat, shade, reach, list: [] }); B.get(k).list.push(g) },
    done() { for (const { mat, shade, reach, list } of B.values()) { const g = mergeGeometries(list); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = shade && !mat.transparent; m.receiveShadow = true; scene.add(m); made.push({ m, reach }) } B.clear(); return made.concat(extra) } }
}
// a stick of driftwood from a to b: bent, knotted, thinner at the far end; the grain of the plank picture runs along it
export function stick(a, b, r0, r1 = r0 * .8, seed = 0, bend = .04, sides = 5, segs = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) > .7 ? 4 : 2) {
  const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length(), n = d.clone().normalize(), u = V3(0, 1, 0).cross(n); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const v = n.clone().cross(u), pos = [], uv = [], col = [], ix = [], R = rng(17 + Math.floor(Math.abs(seed * 977)) % 99991), bx = (R() - .5) * 2 * bend * L, by = (R() - .5) * 2 * bend * L, ph = R() * 9
  for (let j = -1; j <= segs + 1; j++) { const t = cl(j / segs, 0, 1), end = j < 0 || j > segs, k = Math.sin(PI * t), c = A.clone().addScaledVector(d, t).addScaledVector(u, bx * k + (R() - .5) * r0 * .5).addScaledVector(v, by * k + (R() - .5) * r0 * .5), r = end ? 0 : (r0 + (r1 - r0) * t) * (.86 + .3 * R()), tone = (.8 + .35 * R()) * (end ? .6 : 1)
    for (let i = 0; i <= sides; i++) { const q = i / sides * 6.2832, rr = r * (1 + .16 * Math.sin(q * 3 + ph + t * 5)), p = c.clone().addScaledVector(u, Math.cos(q) * rr).addScaledVector(v, Math.sin(q) * rr); pos.push(p.x, p.y, p.z); uv.push(.03 + .2 * i / sides + (Math.floor(seed * 7) % 4) * .25, t * L / 1.9 + ph); col.push(tone, tone * .98, tone * .95) } }
  const w = sides + 1; for (let j = 0; j < segs + 2; j++) for (let i = 0; i < sides; i++) { const p = j * w + i; ix.push(p, p + 1, p + w, p + 1, p + w + 1, p + w) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); g.computeVertexNormals(); return g
}
// an old board, centred, long along x: half sizes, warped a little, ends ragged
export function board(hx, hy, hz, seed = 0) {
  const g = new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2, 4, 1, 1), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, R = rng(5 + Math.floor(seed * 7919) % 99991), s = [[.01, .23], [.27, .48], [.52, .73], [.77, .98]][Math.floor(R() * 4)], off = R() * 4, warp = (R() - .5) * hy, tone = .72 + .5 * R()
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const u = x / hx; if (Math.abs(u) > .99) x += .02 * (hash(y * 90, z * 90, seed) - .5); y += warp * (u * u - .4); z *= 1 + .08 * Math.sin(u * 3 + off); const along = x / 1.9 + off, across = Math.abs(n.getY(i)) > .5 ? z / hz : y / hy; uv.setXY(i, along, s[0] + (s[1] - s[0]) * (.5 + .5 * across)); p.setXYZ(i, x, y, z) }
  g.computeVertexNormals(); return tint(g, x => tone * (Math.abs(x) > hx * .93 ? .7 : 1))
}
// a rope or cable through points, sagging between them if asked
export function rope(pts, r = .012, sag = 0, segs = 6) { const P = []; for (let i = 0; i < pts.length - 1; i++) { const a = V3(...pts[i]), b = V3(...pts[i + 1]); for (let k = 0; k < segs; k++) { const t = k / segs, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); P.push(p) } } P.push(V3(...pts[pts.length - 1])); return tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), P.length, r, 3), (x, y, z) => .8 + .35 * hash(x * 70, y * 70, z * 70)) }
export const hang = (a, b, t, sag) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]
// every mesh of a model on its own, centred, standing on 0
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
export async function models(n) {
  const g = await gl.parseAsync(await file(n), 'm/'), out = []; g.scene.updateMatrixWorld(true)
  g.scene.traverse(m => { if (!m.isMesh) return; const geo = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(m.geometry.attributes)) { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)) } geo.setIndex(m.geometry.index); geo.applyMatrix4(m.matrixWorld); geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.computeBoundingBox(); geo.computeBoundingSphere(); const mat = m.material; mat.metalness = 0; mat.metalnessMap = null; if (mat.transparent) { mat.transparent = false; mat.alphaTest = .45; mat.depthWrite = true } out.push({ geo, mat }) })
  return out
}
// many copies of many things: all that share a material go into one batch, drawn with one call. Each copy is shown, hidden (reach) or given its lighter shape (far, beyond swap) by its own distance
export function crowds(scene) {
  const B = new Map(), made = []
  return { add(geo, mat, list, { shade = false, reach = 0, far = null, swap = 0 } = {}) {
      if (!geo.boundingBox) geo.computeBoundingBox(); const box = new THREE.Box3(), use = list.filter(it => !(inFan(it.m.elements[12], it.m.elements[14]) && box.copy(geo.boundingBox).applyMatrix4(it.m).max.y > FY)); if (!use.length) return
      const k = `${mat.uuid} ${!!shade} ${!!geo.index} ${Object.keys(geo.attributes).sort()}`; if (!B.has(k)) B.set(k, { mat, shade: !!shade, sets: [] }); B.get(k).sets.push({ geo, far, swap, reach, list: use }) },
    done() { for (const { mat, shade, sets } of B.values()) { const geos = new Set(sets.flatMap(s => s.far ? [s.geo, s.far] : [s.geo])); let v = 0, i = 0, n = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index ? g.index.count : 0 } for (const s of sets) n += s.list.length
        const m = new THREE.BatchedMesh(n, v, i || 1, mat), id = new Map(); for (const g of geos) id.set(g, m.addGeometry(g)); m.sortObjects = false; m.castShadow = shade; m.receiveShadow = true; const items = []
        for (const s of sets) for (const it of s.list) { const k = m.addInstance(id.get(s.geo)); m.setMatrixAt(k, it.m); if (it.c) m.setColorAt(k, it.c); if (s.reach || s.far) { const e = it.m.elements; items.push({ k, x: e[12], y: e[13], z: e[14], reach: s.reach, swap: s.swap, near: id.get(s.geo), far: s.far && id.get(s.far), on: true, lo: false }) } }
        m.userData.k = 'batch'; scene.add(m); made.push({ m, items }) } },
    step(eye) { for (const { m, items } of made) for (const it of items) { const d = Math.hypot(eye.x - it.x, eye.y - it.y, eye.z - it.z); if (it.reach) { const on = d < it.reach; if (on !== it.on) m.setVisibleAt(it.k, it.on = on) } if (it.far !== null && it.far !== undefined) { const lo = d > it.swap; if (lo !== it.lo) m.setGeometryIdAt(it.k, (it.lo = lo) ? it.far : it.near) } } } }
}
// a picture of numbers that repeats without a seam: sum of noise on a grid that wraps
export function tile(N, f) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { d.data.set(f(i / N, j / N), (j * N + i) * 4) } x.putImageData(d, 0, 0); return c }
export const wrapNoise = (u, v, n, seed = 0) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, f = t => t * t * (3 - 2 * t), h = (p, q) => hash((p % n + n) % n, (q % n + n) % n, seed); return (h(i, j) * (1 - f(a)) + h(i + 1, j) * f(a)) * (1 - f(b)) + (h(i, j + 1) * (1 - f(a)) + h(i + 1, j + 1) * f(a)) * f(b) }
export const onGround = (x, z, up = 0) => [x, height(x, z) + up, z]
