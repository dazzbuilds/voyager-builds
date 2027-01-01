// What grows: short coastal grass, cushions of thyme, shrubs on the far slope, weeds and little flowers in the corners
import * as THREE from 'three'
import { PI, sm, rng, height, slope, where, at, trod, STEP, RAMPS, SOLIDS, SPOTS, CHUTES, HOMES } from './coveplan.js'
import { std, M4, models, noise, thin, slim, inFan } from './cove_kit.js'
import { grass } from './nature.js'
import { seen, gap } from './cove_ground.js'
import { TOUCH } from './covetouch.js'

// what grows within a hand or two of Tuft leans away from him and swings back (covetouch moves the four points)
const PUSH = `uniform vec4 uTuft[4];
vec2 pushed(vec3 base){ vec2 r = vec2(0.); for (int i = 0; i < 4; i++) { vec2 d = base.xz - uTuft[i].xz; float l = length(d); if (l < .35 && abs(base.y - uTuft[i].y) < .35) r += d / max(l, .03) * uTuft[i].w * smoothstep(.35, .07, l); } float m = length(r); return m > 1. ? r / m : r; }
`
const give = (mat, blades) => { if (mat.userData.give) return; mat.userData.give = true; const before = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat), k = key()
  mat.onBeforeCompile = (s, r) => { before.call(mat, s, r); s.uniforms.uTuft = TOUCH.bend; s.vertexShader = PUSH + (blades
    ? s.vertexShader.replace('vB = aB; vH = t;', 'vec2 ph = pushed(aA.xyz); transformed.xz += ph * t * t * aA.w * 1.25; transformed.y -= dot(ph, ph) * t * t * aA.w * .6; vB = aB; vH = t;')
    : s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_BATCHING
 { vec2 ph = pushed(batchingMatrix[3].xyz); if (ph.x != 0. || ph.y != 0.) { float hh = max(transformed.y, 0.) * length(batchingMatrix[1].xyz); transformed += transpose(mat3(batchingMatrix)) * vec3(ph.x * .9, -dot(ph, ph) * .45, ph.y * .9) * hh / dot(batchingMatrix[0].xyz, batchingMatrix[0].xyz); } }
#endif`)) }
  mat.customProgramCacheKey = () => 'give' + blades + k }

export async function plants(scene, C) {
  const R = rng(771), free = (x, z, r = 0) => !SOLIDS.some(s => Math.hypot(x - s.x, z - s.z) < s.r + r) && !SPOTS.some(s => Math.hypot(x - s.x, z - s.z) < .45) && !CHUTES.some(s => Math.hypot(x - s.x, z - s.z) < 1) && !RAMPS.some(s => Math.hypot(x - s.x, z - s.z) < s.w + .1) && !(gap(x, z).side < 1.2 && gap(x, z).into > -1.5 && gap(x, z).into < 8)
  const flat = (x, z) => slope(x, z) < .8, pick = (dMin, dMax) => { const t = -.6 + R() * 4.2, d = dMin + R() * (dMax - dMin), [x, z] = at(t, d); return [x, z, d] }
  // ---- grass in squares, thinner with distance
  const CS = 16, cells = [], lists = new Map(), blade = (x, z, h, tone) => { const k = `${Math.floor(x / CS)} ${Math.floor(z / CS)}`; if (!lists.has(k)) lists.set(k, []); lists.get(k).push([x, seen(x, z) - .006, z, inFan(x, z) ? Math.min(h, .1) : h, tone]) }
  const clump = (x, z, n, r, h, tone) => { for (let i = 0; i < n; i++) { const a = R() * 6.3, q = r * Math.sqrt(R()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (flat(px, pz) && free(px, pz)) blade(px, pz, h * (.5 + .7 * R()), tone + R() * .25 - .12) } }
  for (let i = 0; i < 5200; i++) { const [x, z, d] = pick(7.7, 30), t = trod(x, z); if (height(x, z) < .9 || !flat(x, z) || t > .45 || (d > 20 && R() < .35)) continue; clump(x, z, 5 + R() * 12, .06 + .2 * R(), (.05 + .13 * R() ** 2) * (1 - t) * (d > 19 ? 2 : 1), noise(x * .6, z * .6) > .55 ? .85 : .35) }
  for (const s of SOLIDS) for (let i = 0; i < 4; i++) { const a = R() * 6.3, x = s.x + Math.cos(a) * (s.r + .08), z = s.z + Math.sin(a) * (s.r + .08); if (trod(x, z) < .6 && height(x, z) > (R() < .25 ? .3 : 1)) clump(x, z, 14, .14, .08 + .12 * R(), .6) }
  for (let t = -.4; t < 3.4; t += .012) for (const s of STEP) { if (R() < .45) { const [x, z] = at(t, s.d + .32 + R() * .18); clump(x, z, 9, .12, .09 + .09 * R(), .5) } if (R() < .22) { const [x, z] = at(t, s.d - .36); clump(x, z, 7, .09, .07 + .1 * R(), .8) } }
  for (let i = 0; i < 110; i++) { const [x, z] = pick(5.6, 7.0); if (trod(x, z) < .5 && height(x, z) > .45) clump(x, z, 8 + R() * 14, .14, .1 + .14 * R(), .95) }
  // dry grass and herbs that hang on the ledges of the walls
  const onWall = []; for (let i = 0; i < 2200; i++) { const n = R() * 4 | 0, t = -.5 + R() * 4, w = n === 3 ? .9 : .24, d = STEP[n].d - w * .55 + R() * w * 1.1, [x, z] = at(t, d - (n === 3 ? .3 : .13)), [a, b] = at(t, d), y = seen(a, b); if (noise(t * 9, y * 3) < .46 || !free(x, z) || seen(...at(t, STEP[n].d + 1)) - seen(...at(t, STEP[n].d - 1)) < .5) continue; onWall.push([x, y, z]); const k = `${Math.floor(x / CS)} ${Math.floor(z / CS)}`; if (!lists.has(k)) lists.set(k, []); for (let j = 0; j < 8; j++) lists.get(k).push([x + (R() - .5) * .14, y + (R() - .5) * .04, z + (R() - .5) * .14, .11 + .2 * R(), .75 + .25 * R()]) }
  for (const [k, list] of lists) { const [cx, cz] = k.split(' ').map(Number), mx = (cx + .5) * CS, mz = (cz + .5) * CS; const lay = near => { const g = grass(list, near, [0, 0]).children[0]; g.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, seen(mx, mz), mz), CS * .75 + 4); g.frustumCulled = true; give(g.material, true); scene.add(g); return g }; cells.push({ x: mx, z: mz, n: list.length, near: lay(1e9), far: lay(-1) }) }

  // ---- cushions of thyme: domes of tiny leaves, some in flower
  const leaf = (n, r, size, lift) => { const pos = [], nor = [], col = [], Q = rng(n + 3); for (let i = 0; i < n; i++) { const a = Q() * 6.283, u = Q() ** .6, y = Math.sqrt(1 - u * u) * lift + Q() * .12, px = Math.cos(a) * u * r, pz = Math.sin(a) * u * r, b = Q() * 6.283, s = size * (.6 + .8 * Q()), tx = Math.cos(b) * s, tz = Math.sin(b) * s, t = .5 + .7 * Q() * (.4 + y)
      pos.push(px - tx, y, pz - tz, px + tz * .55, y + s * .5, pz - tx * .55, px + tx, y + s * .2, pz + tz, px - tx, y, pz - tz, px + tx, y + s * .2, pz + tz, px - tz * .55, y + s * .45, pz + tx * .55); for (let k = 0; k < 6; k++) { nor.push(px * .7, .8, pz * .7); col.push(t, t, t) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g }
  const leafM = std({ roughness: .85, side: THREE.DoubleSide, vertexColors: true }); leafM.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;') }
  const cush = [], bloom = [], greens = [0x5d6e38, 0x71804a, 0x4a5c2c, 0x808a62, 0x8a8247], blooms = [0x9a6cc0, 0xc97ab0, 0xf2efe2, 0xe8c22e, 0xb184d0]
  const thyme = (x, z, s) => { if (!free(x, z, s * .5) || slope(x, z) > 1.4) return; const y = seen(x, z) - .012; cush.push({ m: M4(x, y, z, R() * 6, 0, 0, [s, s * (.45 + .4 * R()), s * (.7 + .5 * R())]), c: new THREE.Color(greens[R() * 5 | 0]) }); if (R() < .42) bloom.push({ m: M4(x, y + s * .06, z, R() * 6, 0, 0, [s * .9, s * .6, s * .8]), c: new THREE.Color(blooms[R() * 5 | 0]) }) }
  for (let i = 0; i < 1300; i++) { const [x, z, d] = pick(7.7, 27); if (trod(x, z) < .3 && height(x, z) > .9) thyme(x, z, (.06 + .2 * R() ** 2) * (d > 19 ? 2.2 : 1)) }
  for (let t = -.5; t < 3.5; t += .028) for (const s of STEP) if (R() < .5) thyme(...at(t + R() * .02, s.d + .3 + R() * .25), .1 + .14 * R())
  for (let i = 0; i < 90; i++) { const [x, z] = pick(6.1, 7.1); if (height(x, z) > .5 && trod(x, z) < .5) thyme(x, z, .08 + .12 * R()) }
  for (let i = 0; i < onWall.length; i += 3) { const [x, y, z] = onWall[i], s = .06 + .12 * R(); cush.push({ m: M4(x, y - .03, z, R() * 6, 0, 0, [s, s * .8, s]), c: new THREE.Color(greens[R() * 5 | 0]) }) }
  for (let i = 0; i < onWall.length; i += 3) { const [x, y, z] = onWall[i], s = .06 + .12 * R(); cush.push({ m: M4(x, y - .03, z, R() * 6, 0, 0, [s, s * .8, s]), c: new THREE.Color(greens[R() * 5 | 0]) }) }
  // fine leaves close by, a few broad ones further off; only the big ones on the far slope are seen from across the bay
  const fine = cush.filter(c => c.m.elements[13] < 9.5), broad = cush.filter(c => c.m.elements[13] >= 9.5), few = leaf(26, 1, .36, .62)
  C.add(leaf(90, 1, .2, .62), leafM, fine, { reach: 16, far: few, swap: 4 })
  C.add(few, leafM, broad, { cell: 24 })
  C.add(leaf(16, .95, .095, .78).translate(0, .06, 0), leafM, bloom, { reach: 12 })

  // ---- shrubs, weeds and dry branches from the scans
  const [shrub, weed, nettle, dry, gr] = await Promise.all(['shrub_02', 'weed_plant_02', 'nettle_plant', 'dry_branches_medium_01', 'grass_medium_02'].map(models))
  const sow = (vs, list, { keep = 1, keepFar = 0, ...o }) => { vs.forEach((v, k) => { v.mat.side = THREE.DoubleSide; const l = list.filter(p => p.k % vs.length === k); if (l.length) C.add(keep < 1 ? thin(v.geo, keep) : v.geo, v.mat, l, keepFar ? { ...o, far: thin(v.geo, keepFar), swap: o.swap ?? 6 } : o) }) }
  for (const v of shrub) v.mat.color.set(1.25, 1.3, 1.05)
  for (const v of [...weed, ...nettle, ...gr]) give(v.mat, false)
  const far = [], big = [], mid = []
  for (let i = 0; i < 110; i++) { const [x, z] = pick(19.8, 33), g = gap(x, z); if (g.side < 2.2 && g.into < 9) continue; far.push({ k: i, m: M4(x, seen(x, z) - .12, z, R() * 6, 0, 0, .45 + .95 * R() ** 2) }) }
  for (let i = 0; i < 40; i++) { const [x, z] = pick(19.0, 20.2), g = gap(x, z); if (g.side > 1.9 || g.into > 9) big.push({ k: i, m: M4(x, seen(x, z) - .1, z, R() * 6, (R() - .5) * .3, 0, .3 + .5 * R()) }) }
  for (let i = 0; i < 70; i++) { const n = R() * 3 | 0, t = -.4 + R() * 3.8, [x, z] = at(t, STEP[n + 1].d - .45 - R() * .25); if (free(x, z, .2) && slope(x, z) < 1) mid.push({ k: i, m: M4(x, seen(x, z) - .05, z, R() * 6, 0, 0, .17 + .3 * R() ** 2) }) }
  for (const h of HOMES) if (h.y > 1) for (const side of [-1, 1]) if (R() < .4) { const x = h.x + Math.cos(h.a) * side * (h.r + .15) - Math.sin(h.a) * .2, z = h.z - Math.sin(h.a) * side * (h.r + .15) - Math.cos(h.a) * .2; mid.push({ k: mid.length, m: M4(x, seen(x, z) - .03, z, R() * 6, 0, 0, .18 + .24 * R()) }) }
  for (let i = 0; i < onWall.length; i += 9) { const [x, y, z] = onWall[i]; mid.push({ k: i, m: M4(x, y - .06, z, R() * 6, (R() - .5) * .8, (R() - .5) * .8, .09 + .13 * R()) }) }
  sow(shrub, far, { cell: 32, keep: .22 }); sow(shrub, big, { cell: 32, keep: .26 }); sow(shrub, mid, { reach: 30, keep: .45, keepFar: .14 })
  const low = (vs, n, dMin, dMax, s0, s1, ok) => { const l = []; for (let i = 0; i < n; i++) { const [x, z] = pick(dMin, dMax); if (ok(x, z) && free(x, z) && slope(x, z) < .9) l.push({ k: i, m: M4(x, seen(x, z) - .008, z, R() * 6, (R() - .5) * .2, (R() - .5) * .2, s0 + (s1 - s0) * R()) }) } return l }
  sow(weed, low(weed, 420, 6, 20, .9, 2.3, (x, z) => trod(x, z) < .4 && height(x, z) > .5), { reach: 10, keep: .5 })
  sow(nettle, low(nettle, 90, 7.6, 20, .6, 1.6, (x, z) => trod(x, z) < .2 && height(x, z) > .9), { reach: 12, keep: .4 })
  sow(dry, low(dry, 90, 5.5, 19, .25, .6, (x, z) => trod(x, z) < .5 && height(x, z) > .3), { reach: 14 })
  sow(gr, low(gr, 260, 7.8, 24, .5, 1.1, (x, z) => trod(x, z) < .3 && height(x, z) > .9), { reach: 14, keep: .5 })
  // ---- little flowers in the grass
  { const g = new THREE.CircleGeometry(1, 10).rotateX(-PI / 2), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const k = i % 2 ? 1 : .42; p.setXYZ(i, p.getX(i) * k, .25 * k, p.getZ(i) * k) } const list = []
    for (let k = 0; k < 420 && list.length < 2600; k++) { const [x, z] = pick(7.7, 24), col = [0xf4f1e4, 0xf4f1e4, 0xeac32c, 0x9a7ac8, 0xe58aa0][R() * 5 | 0]; if (height(x, z) < .9) continue; for (let i = 0; i < 4 + R() * 14; i++) { const fx = x + (R() - .5) * .7, fz = z + (R() - .5) * .7; if (trod(fx, fz) > .3 || !free(fx, fz) || !flat(fx, fz)) continue; list.push({ m: M4(fx, seen(fx, fz) + .045 + .07 * R(), fz, R() * 6, (R() - .5) * .7, (R() - .5) * .7, .01 + .012 * R()), c: new THREE.Color(col) }) } }
    C.add(g, std({ roughness: .8, side: THREE.DoubleSide }), list, { reach: 12 }) }
  return eye => { for (const c of cells) { const d = Math.hypot(eye.x - c.x, eye.z - c.z) - CS * .7, near = d < 6; c.near.visible = near && d < 40; c.far.visible = !near && d < 38; (near ? c.near : c.far).geometry.instanceCount = c.n * (d < 5 ? 1 : d < 11 ? .7 : d < 18 ? .45 : .28) | 0 } }
}
