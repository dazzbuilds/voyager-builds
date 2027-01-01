// How the slide looks: one snow surface made from the same numbers the bird rides on, and everything that stands on it
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { one } from './flock.js'
import { set, look } from './look.js'
import { firs } from './nature.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { spraying } from './slidespray.js'
import { SUN, SUNC } from './light.js'
import { play } from './sound.js'
import * as T from './slidetrack.js'
const { clamp, sm, xc, Y, surf, grade, OBSTACLES, THINGS, BELLS, KICKERS, WOOD, BRIDGE, GAP, TUNNEL, TOWER, END } = T
const V = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0)
const vn = (x, y) => { const h = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s) }, i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return h(i, j) * (1 - u) * (1 - v) + h(i + 1, j) * u * (1 - v) + h(i, j + 1) * (1 - u) * v + h(i + 1, j + 1) * u * v }
const fbm = (x, y) => vn(x, y) * .6 + vn(x * 2.3 + 9, y * 2.3) * .28 + vn(x * 5.7, y * 5.7 + 3) * .12
// far from the run the ground stops following its bends
export const wx = (s, u) => xc(s) * (1 - sm(7, 34, Math.abs(u))) + u
export const world = (s, u, y, v = new THREE.Vector3()) => v.set(wx(s, u), y, -s)
const bridge = (s, u = 0) => { const k = sm(1.5, 5, Math.abs(u)); s += k * ((fbm(u * .33, 2.7) - .5) * 7 + (fbm(u * 1.4, s * .2) - .5) * 1.6); return sm(BRIDGE[0] - 1.4 - k, BRIDGE[0] + .7 + k, s) * (1 - sm(BRIDGE[1] - .7 - k, BRIDGE[1] + 1.4 + k, s)) }
// the snow itself: the run as the physics knows it, a mountain rising on the left, the valley falling away on the right
export function ground(s, u) {
  const a = Math.abs(u), g = Math.sign(u) || 1; let h = surf(s, g * Math.min(a, 2.9))
  if (a > 2.9) { const d = a - 2.9, n = fbm(s * .09, u * .11) - .5, n2 = fbm(s * .31 + 4, u * .37) - .5
    h += .28 * sm(0, .6, d) * (1 - sm(1.2, 2.6, d)) + n * 2.6 * sm(.5, 7, d) + n2 * .55 * sm(0, 2, d)
    h += g < 0 ? .12 * d + 25 * sm(5, 52, d) * (.7 + .6 * fbm(s * .03, 7)) : -.08 * d - 44 * sm(5, 50, d) ** 1.3 }
  // small drifted mounds beside the run
  if (a > 2.95 && a < 11) h += (Math.max(0, vn(s * .9 + 7, u * 1.15) - .45) * .5 + (fbm(s * 1.7, u * 2.6 + s * .4) - .5) * .09) * sm(2.95, 3.5, a) * (1 - sm(8, 11, a))
  h += T.ditch(s, g) * sm(3.6, 8, a)
  if (s < WOOD + .5 && s > -.3 && a < 1.5) h -= .22 * (1 - sm(WOOD - .5, WOOD + .5, s))
  if (s < -7) h -= (-7 - s) * 1.3
  if (s > END - 12) h -= (s - END + 12) * .7
  for (const [l, len, , w] of KICKERS) if (s > l - len && s < l && a < w - .05) h -= .05
  return h - 6.5 * bridge(s, u) * (.85 + .3 * fbm(u * .3, s * .5)) }

// --- snow ---
const HASH = 'vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }'
// grain and crumbs of snow, made here so that no photographed twig or footprint comes with it: slope x, slope y, height
function grainTexture() {
  const N = 512, h = new Float32Array(N * N); let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const [cells, amp] of [[8, 2.2], [16, 1.3], [64, .8], [128, .62], [256, .4]]) { const v = Float32Array.from({ length: cells * cells }, R), at = (x, y) => v[(y % cells) * cells + x % cells]
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const fx = x / N * cells, fy = y / N * cells, i = fx | 0, j = fy | 0, a = fx - i, b = fy - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); h[y * N + x] += amp * ((at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w) } }
  for (let k = 0; k < 2600; k++) { const x = R() * N, y = R() * N, r = 2 + R() ** 3 * 7, top = r * .22; for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { const d = ((i - x) ** 2 + (j - y) ** 2) / r / r; if (d < 1) h[((j + N) % N) * N + (i + N) % N] += top * Math.sqrt(1 - d) } }
  const data = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = y * N + x, dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x]; data.set([clamp(128 + dx * 120, 0, 255), clamp(128 + dy * 120, 0, 255), clamp((h[k] - 1.2) * 55, 0, 255), 255], k * 4) }
  const t = new THREE.DataTexture(data, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t }
// what the bird pressed into the snow, as a map along the run: 128 = untouched, lower = pressed, higher = thrown up at the edges
function traceMap() {
  const W = 512, H = 2048, STEP = .04, data = new Uint8Array(W * H).fill(128), tex = new THREE.DataTexture(data, W, H, THREE.RedFormat); tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true
  let cleared = -1e9, last = null
  const reset = () => { data.fill(128); tex.needsUpdate = true; cleared = -1e9; last = null }
  const row = i => ((i % H) + H) % H
  // a shallow trough with fine lines drawn lengthwise by the feathers, two scratches from the toes, and crumbs pushed up unevenly at the rims
  const stamp = (s, u, wide, deep) => { const i = Math.floor(s / STEP), o = row(i) * W, n = (vn(s * 5, 3) - .5) * .02, c0 = Math.max(0, Math.floor((u - wide * 2.2 + 3) / 6 * W)), c1 = Math.min(W - 1, Math.ceil((u + wide * 2.2 + 3) / 6 * W))
    for (let c = c0; c <= c1; c++) { const x = (c + .5) / W * 6 - 3 - u - n, d = Math.abs(x) / wide, side = x < 0 ? 3 : 8; if (d > 2.1) continue
      let v = d < 1 ? -1 + d * d * d * .85 + (vn(c * .8, s * .8) - .5) * .42 + (vn(c * .5, s * 9) - .5) * .14 : d < 2 ? Math.sin((d - 1) * Math.PI) * Math.max(0, vn(c * .3 + side, s * 6) * 1.5 - .38) : 0
      if (Math.abs(Math.abs(x) - .052) < .011) v -= .4 * vn(side, s * 3); const q = clamp(128 + Math.round(v * 100 * deep), 0, 255), was = data[o + c]; if (was >= 118 || q < was) data[o + c] = q } }
  const mark = (s, u, on, wide = .15, deep = 1) => { if (on !== false && s > 0) { const ahead = Math.floor(s / STEP) + 1130; if (cleared < ahead - 1330) cleared = ahead - 1330; while (cleared < ahead) data.fill(128, row(++cleared) * W, row(cleared) * W + W) }
    if (!on) { last = null; return } if (last && s - last.s < STEP && s >= last.s) return; const from = last && s - last.s < 2 ? last : { s, u }, n = Math.max(1, Math.round((s - from.s) / STEP)); for (let k = 1; k <= n; k++) stamp(from.s + (s - from.s) * k / n, from.u + (u - from.u) * k / n, wide, deep); last = { s, u }; tex.needsUpdate = true }
  return { tex, mark, reset } }
function snowMaterial(tex, trace) {
  const m = new THREE.MeshStandardMaterial({ roughness: .8, metalness: 0, envMapIntensity: .75 }), U = { tF: { value: tex[0].map }, tR: { value: tex[1].map }, tG: { value: grainTexture() }, tK: { value: trace }, sunDir: { value: SUN }, sunCol: { value: SUNC } }
  for (const t of [U.tF, U.tR]) t.value.anisotropy = 8
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U)
    s.vertexShader = 'attribute vec3 aT; attribute float aL; varying float vL; varying vec3 vT, vW, vN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vT = aT; vL = aL; vW = (modelMatrix * vec4(transformed, 1.)).xyz; vN = mat3(modelMatrix) * objectNormal;')
    s.fragmentShader = `varying float vL; varying vec3 vT, vW, vN; uniform sampler2D tF, tR, tG, tK; uniform vec3 sunDir, sunCol; ${HASH}\n` + s.fragmentShader
      .replace('#include <map_fragment>', `vec2 p = vec2(vT.z + vL, vW.z); float near = distance(vW, cameraPosition), trk = vT.x, icy = vT.y * trk, uu = vT.z;
        vec3 g1 = texture2D(tG, p / 1.15).xyz, g2 = texture2D(tG, p.yx / 4.3 + .37).xyz, g3 = texture2D(tG, p / 19. + .11).xyz;
        vec2 ku = vec2((uu + 3.) / 6., -vW.z / 81.92); float onK = step(abs(uu), 2.9) * smoothstep(45., 25., near), kv = (texture2D(tK, ku).r - .502) * onK;
        vec2 kd = vec2(texture2D(tK, ku + vec2(1. / 512., 0.)).r - texture2D(tK, ku - vec2(1. / 512., 0.)).r, texture2D(tK, ku + vec2(0., 1. / 2048.)).r - texture2D(tK, ku - vec2(0., 1. / 2048.)).r) * onK;
        vec3 col = mix(vec3(.62, .675, .745), vec3(.56, .625, .71), trk) * (.93 + .14 * g3.z) * (1. + (g1.z - .45) * .10 + (g2.z - .45) * .06);
        col *= 1. + kv * mix(.22, .5, step(kv, 0.)) * vec3(1.25, 1., .6);
        float crack = 1. - smoothstep(.0, .09, abs(texture2D(tF, p / 7.).g - .22));
        float streak = texture2D(tF, vec2(uu / 1.7, vW.z / 23.)).g, l3 = texture2D(tF, p.yx / 5.3).g / .25;
        col = mix(col, mix(mix(vec3(.16, .37, .52), vec3(.34, .54, .68), smoothstep(.6, 1.7, l3)) + crack * .07, vec3(.60, .69, .77), smoothstep(.24, .42, streak)), icy);
        // too steep for snow to stay: rock shows, with snow left in its ledges
        vec3 gN = normalize(vN); vec2 side = abs(gN.x) > abs(gN.z) ? vW.zy : vW.xy; float ledge = texture2D(tF, side / vec2(9., 2.6)).g, bare = smoothstep(.66, .44, gN.y + (ledge - .25) * .5) * max(smoothstep(3.4, 4.8, abs(uu)), smoothstep(.5, .3, gN.y) * max(step(171.4, -vW.z) * step(-vW.z, 174.), step(${(BRIDGE[0] - 2).toFixed(1)}, -vW.z) * step(-vW.z, ${(BRIDGE[1] + 2).toFixed(1)})));
        float stone = dot(texture2D(tR, side / 3.1).rgb, vec3(.3, .55, .15)) * mix(.6, 1.4, texture2D(tF, side / 17.).g / .5);
        col = mix(col, vec3(.55, .57, .62) * stone, bare); col = mix(col, vec3(.70, .73, .78), bare * smoothstep(.28, .5, texture2D(tF, side.yx / vec2(4.5, 6.)).g));
        diffuseColor.rgb = col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.88, .68, trk) - max(-kv, 0.) * .25, .14 + .4 * smoothstep(.24, .42, texture2D(tF, vec2(vT.z / 1.7, vW.z / 23.)).g), icy);')
      .replace('#include <normal_fragment_maps>', `{ vec3 N = normalize(vN), gN = N; float soft = 1. - trk, firm = 1. - icy * .9;
        vec2 n1 = g1.xy * 2. - 1., n2 = g2.xy * 2. - 1., n0 = texture2D(tG, p / .37 + .5).xy * 2. - 1.;
        vec2 bump = n1 * (.30 - .15 * trk) + n2 * (.10 + .30 * soft) + n0 * (.28 - .08 * trk) * smoothstep(9., 2., near) + (g3.xy * 2. - 1.) * .25 * soft;
        N.x -= bump.x * firm; N.z -= bump.y * firm;
        // wind ripples in the loose snow: gentle back, steep front, in patches
        float w1 = texture2D(tG, p / 27.).z, w2 = texture2D(tG, p.yx / 11. + .6).z; float ph = dot(p, vec2(5.2, 17.)) + 7. * w1 + 4.5 * w2 + n2.x * .8, rip = cos(ph) + .5 * cos(2. * ph + .6);
        N.xz += vec2(.05, .17) * rip * soft * smoothstep(.55, .85, gN.y) * smoothstep(.22, .55, w1) * smoothstep(60., 8., near) * 1.35;
        // soft grooves left lengthwise in the packed run
        float wa = 1.6 * sin(vW.z * .31) + 5. * w2; float gr = cos(uu * 21. + wa) * .5 + cos(uu * 47. + wa * 1.9 + 1.3) * .4 + (texture2D(tG, vec2(uu * 1.9, vW.z / 31.)).z - .45) * 1.6; N.x += gr * .17 * trk * (1. - icy) * smoothstep(.1, .5, texture2D(tG, vec2(uu / 2.3, vW.z / 9.)).z + .15) * smoothstep(20., 4., near);
        // the pressed trace
        N.x -= kd.x * 4.6; N.z += kd.y * 1.4;
        normal = normalize((viewMatrix * vec4(normalize(N), 0.)).xyz); }`)
      .replace('#include <opaque_fragment>', `{ vec3 Nw = inverseTransformDirection(normal, viewMatrix), Vw = normalize(cameraPosition - vW);
        float lit = clamp(dot(reflectedLight.directDiffuse, vec3(.333)) / (dot(diffuseColor.rgb, vec3(.333)) * 2.4), 0., 1.);
        // shade on snow: light grey-blue, not paint blue
        float lum = dot(outgoingLight, vec3(.25, .6, .15)); outgoingLight = mix(outgoingLight, mix(outgoingLight, lum * vec3(.90, .99, 1.14), .5) * 1.12, 1. - lit);
        // thin crests glow when the sun stands behind them
        float rim = pow(1. - max(dot(Nw, Vw), 0.), 3.) * pow(max(dot(-Vw, sunDir) * .5 + .5, 0.), 3.); outgoingLight += vec3(1.0, .98, .95) * rim * (.5 + .5 * lit) * .55 * (1. - icy);
        // single crystals that catch the sun
        for (int i = 0; i < 2; i++) { float sc = i == 0 ? 130. : 48.; vec3 cell = floor(vW * sc), r = h33(cell), f = fract(vW * sc) - .5; vec3 gn = normalize(Nw + (h33(cell + 7.) - .5) * 1.5); float g = pow(max(dot(reflect(-Vw, gn), sunDir), 0.), 40.) * step(.86, r.x) * smoothstep(.5, .15, length(f)) * smoothstep(i == 0 ? 5. : 11., 1.5, near); outgoingLight += sunCol * g * lit * (i == 0 ? 2.2 : 1.6); }
      }\n#include <opaque_fragment>`) }
  return m }

// a borrowed model: every part with its own material, sizes in metres, standing on 0
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const parts = async n => { const g = await loader.loadAsync(`m/lib_${n}.glb`), out = [], box = new THREE.Box3(); g.scene.updateMatrixWorld(true)
  g.scene.traverse(o => { if (!o.isMesh) return; const geo = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(o.geometry.attributes)) { if (!/^(position|normal|uv)$/.test(k)) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)) } geo.setIndex(o.geometry.index); geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); box.union(geo.boundingBox); out.push({ geo, mat: o.material }) })
  const c = box.getCenter(new THREE.Vector3()); for (const p of out) { p.geo.translate(-c.x, -box.min.y, -c.z); p.geo.computeBoundingSphere() } return out }

export async function slidescene(scene, F) {
  const [L, field, stoneT, boulder, moss, cliff, stump, branch, shrub] = await Promise.all([look(), set('snow_field_aerial'), set('rock_face'), one('boulder'), one('moss'), one('cliff_low'), one('stump'), one('dry_branches_medium_01'), one('shrub_02')])
  // rocks and stumps by size: the full scan only for what is big, light ones (index m, l) for the rest
  const LOD = Object.fromEntries(await Promise.all(['boulder', 'moss', 'stump'].map(async n => [n, await Promise.all(['m', 'l'].map(k => one(`${n}_${k}`)))])))
  scene.fog = new THREE.FogExp2(0, .0042); scene.fog.color.setRGB(.86, 1.08, 1.42)
  let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R()
  const trace = traceMap(), snow = snowMaterial([field, stoneT], trace.tex), root = new THREE.Group(); scene.add(root)
  const add = (o, cast = true) => { o.castShadow = cast; o.receiveShadow = true; root.add(o); return o }

  // --- the ground, in pieces of 30 m so what is behind you is not drawn ---
  { const half = [2.9]; for (let u = 3.12, d = .22; u < 60; d *= 1.15, u += d) half.push(u); const mid = []; for (let u = -2.7; u < 2.71; u += .18) mid.push(u); const US = [...half.slice().reverse().map(u => -u), ...mid, ...half], nu = US.length
    for (let s0 = -30; s0 < END + 20; s0 += 30) { const ds = .25, ns = Math.round(30 / ds) + 1, P = new Float32Array(ns * nu * 3), N = new Float32Array(ns * nu * 3), A = new Float32Array(ns * nu * 3), AL = new Float32Array(ns * nu), mid0 = nu >> 1, ix = []
      for (let j = 0; j < ns; j++) { const s = s0 + j * ds, icy = T.ice(s); for (let i = 0; i < nu; i++) { const u = US[i], k = (j * nu + i) * 3, h = ground(s, u), e = .12; P[k] = wx(s, u); P[k + 1] = h; P[k + 2] = -s
          // the normal from the neighbours, so pieces meet without a seam
          const du = e, hu = (ground(s, u + du) - ground(s, u - du)) / (wx(s, u + du) - wx(s, u - du)), hs = (ground(s + e, u) - ground(s - e, u)) / (2 * e), xs = (wx(s + e, u) - wx(s - e, u)) / (2 * e); V.set(-hu, 1, hs - hu * xs).normalize(); N[k] = V.x; N[k + 1] = V.y; N[k + 2] = V.z
          const on = (1 - sm(1.7, 2.6, Math.abs(u))) * sm(WOOD - 2, WOOD + 4, s) * (1 - bridge(s)) * (1 - sm(TOWER - 3, TOWER + 3, s)); A[k] = on; A[k + 1] = icy; A[k + 2] = u }
        for (const g of [-1, 1]) for (let i = mid0 + g, l = 0; i >= 0 && i < nu; i += g) { const k = j * nu + i, du = Math.abs(US[i] - US[i - g]); l += Math.hypot(du, P[k * 3 + 1] - P[(k - g) * 3 + 1]) - du; AL[k] = g * l } }
      for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; ix.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 3)); g.setAttribute('aL', new THREE.BufferAttribute(AL, 1)); g.setIndex(ix); g.computeBoundingSphere(); add(new THREE.Mesh(g, snow)) } }

  // --- rocks, wood and brush with snow lying on whatever faces up ---
  const snowed = (src, { amount = 1, tone = [1, 1, 1], from = .34, grey = 0 } = {}) => { const m = src.clone(); m.metalness = 0; m.metalnessMap = null; if (m.map) m.map.anisotropy = 8; m.color.setRGB(...tone)
    m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vSw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 q = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vSw = (modelMatrix * q).xyz; }')
      s.fragmentShader = `varying vec3 vSw; ${HASH}\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .55, .15))) * vec3(.95, .98, 1.04), ${grey.toFixed(2)});\n { vec3 wn = inverseTransformDirection(normal, viewMatrix); float nz = sin(vSw.x * 9. + sin(vSw.z * 7.)) * sin(vSw.z * 11. + vSw.y * 5.) * .10 + (h33(floor(vSw * 40.)).x - .5) * .12; float c = smoothstep(${from.toFixed(2)}, ${(from + .2).toFixed(2)}, wn.y + nz) * ${amount.toFixed(2)}; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .80, .87), c); roughnessFactor = mix(roughnessFactor, .8, c); normal = normalize(mix(normal, nonPerturbedNormal, c * .8)); }`) }
    m.customProgramCacheKey = () => 'snowed' + amount + from + grey; return m }
  // bring a scanned thing to a size: middle at 0, longest side of its ground plan = 2
  const unit = (src, base = false) => { const g = src.geo.clone(); g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = 2 / Math.max(s.x, s.z); g.translate(-c.x, base ? -b.min.y : -c.y, -c.z); g.scale(k, k, k); g.computeBoundingSphere(); return g }
  const many = (geo, mat, list, cast = true) => { if (geo.lod) { const size = o => Math.cbrt(Math.abs(o.m.determinant())), [mid, light] = geo.lod, g = geo.clone(); g.lod = null; many(g, mat, list.filter(o => size(o) >= 1.1), cast); many(mid, mat, list.filter(o => size(o) < 1.1 && size(o) >= .3), cast); many(light, mat, list.filter(o => size(o) < .3), false); return } const by = {}; for (const o of list) (by[Math.floor(o.s / 45)] ??= []).push(o); for (const l of Object.values(by)) { const m = new THREE.InstancedMesh(geo, mat, l.length); { const z = l.map(o => -o.m.elements[14]), big = Math.max(...l.map(o => Math.cbrt(Math.abs(o.m.determinant())))); m.userData.see = [Math.min(...z), Math.max(...z), 25 + big * 190] } l.forEach((o, i) => m.setMatrixAt(i, o.m)); m.computeBoundingSphere(); add(m, cast) } }
  const at = (s, u, y, sx, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) => ({ s, m: new THREE.Matrix4().compose(new THREE.Vector3(wx(s, u), y, -s), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz)) })
  const lump = new THREE.SphereGeometry(1, 12, 8), lumpM = new THREE.MeshStandardMaterial({ color: new THREE.Color(.74, .77, .83), roughness: .85, envMapIntensity: .75 })
  const lods = (src, n, base) => { const g = unit(src, base); g.lod = LOD[n].map(q => unit(q, base)); return g }, rockG = lods(boulder, 'boulder'), mossG = lods(moss, 'moss'), rockM = snowed(boulder.mat, { tone: [1, 1, 1], grey: .6 }), mossM = snowed(moss.mat, { tone: [.85, .82, .8], from: .25, grey: .5 })
  { const A = [], B = []
    for (const o of OBSTACLES) if (o.kind === 'rock') A.push(at(o.s, o.u, surf(o.s, o.u) + o.r * .34, o.r * 1.2, o.r * 1.25, o.r * 1.1, o.s * 3))
    for (let i = 0; i < 430; i++) { const s = rr(-6, END - 10), g = R() < .6 ? -1 : 1, u = g * (3.3 + R() ** 1.7 * (g < 0 ? 26 : 12)), k = .12 + R() ** 3 * 1.5; if (bridge(s) > .1 && Math.abs(u) < 8) continue; (R() < .5 ? A : B).push(at(s, u, ground(s, u) + k * .12, k, k * rr(.7, 1.3), k * rr(.7, 1.2), R() * 6.28, rr(-.2, .2), rr(-.2, .2))) }
    // right beside the run: lumps and half buried stones, never a bare stretch
    for (let s = -4; s < END - 20; s += 2.3) for (const g of [-1, 1]) if (R() < .6) { const u = g * rr(3.0, 4.4), k = rr(.07, .3); (R() < .5 ? A : B).push(at(s + rr(-1, 1), u, ground(s, u) + k * .1, k, k * rr(.6, 1.1), k, R() * 6.28)) }
    // the walls of the ravine
    for (let i = 0; i < 46; i++) { const e = i % 2, s = BRIDGE[e] + (e ? rr(-1.2, .2) : rr(-.2, 1.2)), u = rr(-14, 14), k = rr(.5, 1.6); if (Math.abs(u) > 1.6) A.push(at(s, u, ground(s, u) - .2, k, k * 1.6, k, R() * 6.28)); else A.push(at(s, u, Y(s) - rr(2.5, 5), k, k * 1.6, k, R() * 6.28)) }
    many(rockG, rockM, A); many(mossG, mossM, B) }
  // big crags: scanned cliff, stood along the mountain side and far down the valley
  { const cm = snowed(cliff.mat, { tone: [1.1, 1.08, 1.06], from: .5, grey: .65 }), cg = unit(cliff, true), l = []
    for (const [s, u, k, turn, sink] of [[20, -24, 9, 1.35, 2], [66, -30, 12, 1.7, 3], [118, -21, 8, 1.45, 2], [182, -26, 11, 1.62, 3], [262, -23, 9, 1.4, 2], [352, -27, 12, 1.65, 3], [425, -20, 10, 1.1, 2], [95, 34, 9, -1.4, 3], [215, 38, 12, -1.75, 4], [318, 33, 10, -1.5, 3], [462, 4, 16, .1, 4]]) l.push(at(s, u, ground(s, u) - sink, k, k * 1.25, k, turn))
    // the tunnel: two walls and a roof of fallen rock
    const [a, b] = TUNNEL, mid = (a + b) / 2, half = (b - a) / 2
    for (const g of [-1, 1]) l.push(at(mid, g * 4.6, surf(mid, g * 2.8) - 1.2, half * 1.15, half * 1.15, 6, g * -1.5708))
    many(cg, cm, l)
    const roof = []; for (let s = a + 1; s < b - .5; s += 1.7) for (const u of [-2.6, 0, 2.6]) { const k = rr(1.7, 2.3); roof.push(at(s + rr(-.5, .5), u + rr(-.5, .5), Y(s) + 3.5 + Math.abs(u) * .08 + rr(-.1, .5), k, k * .62, k * .95, R() * 6.28, Math.PI + rr(-.25, .25), rr(-.2, .2))) }
    for (let s = a; s < b; s += 2.4) for (const u of [-1.8, 1.8, -4, 4]) { const k = rr(1.6, 2.6); roof.push(at(s + rr(-.8, .8), u, Y(s) + 4.6 + rr(-.2, .6) - (Math.abs(u) > 3 ? 1.2 : 0), k, k * .8, k, R() * 6.28)) }
    many(rockG, rockM, roof)
    // icicles under the roof
    const ice = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, roughness: .08, transparent: true, opacity: .7, envMapIntensity: 2.2 }), cone = new THREE.ConeGeometry(1, 1, 7).rotateX(Math.PI).translate(0, -.5, 0), ic = []; for (let i = 0; i < 90; i++) { const s = R() < .5 ? rr(a + .3, a + 3) : rr(b - 4, b - .5), u = rr(-2.6, 2.6), k = rr(.015, .05); ic.push(at(s, u, Y(s) + rr(2.55, 2.9), k, k * rr(5, 14), k)) } many(cone, ice, ic, false) }
  // stumps, dead branches, bushes poking out of the snow
  { const l1 = [], l2 = [], l3 = []; for (let i = 0; i < 520; i++) { const s = rr(-6, END - 15), g = R() < .5 ? -1 : 1, u = g * (3.05 + R() ** 2 * 9); if (bridge(s) > .05 || Math.abs(s - (TUNNEL[0] + TUNNEL[1]) / 2) < 14) continue; const y = ground(s, u), q = R(); if (q < .12) l1.push(at(s, u, y - .08, rr(.2, .42), rr(.25, .5), rr(.2, .42), R() * 6)); else if (q < .55) l2.push(at(s, u, y - .03, rr(.25, .6), rr(.3, .8), rr(.25, .6), R() * 6)); else l3.push(at(s, u, y - rr(.05, .2), rr(.2, .5), rr(.2, .45), rr(.2, .5), R() * 6)) }
    many(lods(stump, 'stump', true), snowed(stump.mat, { tone: [1.2, 1.1, 1] }), l1); many(unit(branch, true), snowed(branch.mat, { amount: .8, tone: [1.1, 1, .9], from: .5 }), l2); const sm2 = snowed(shrub.mat, { amount: .85, tone: [1.3, 1.1, .7], from: .45 }); sm2.alphaTest = .4; sm2.side = THREE.DoubleSide; many(unit(shrub, true), sm2, l3, false) }

  // --- borrowed from the Voyager library: fallen trunks, barrels, a chest, an axe, old skis, lanterns ---
  { const [big, long, barrel, chest, axe, skis, lantern] = await Promise.all(['log_big', 'log_long', 'barrel', 'chest', 'axe', 'skis', 'lantern'].map(parts))
    const lay = (ps, list, o = {}) => { for (const p of ps) many(p.geo, /glass/i.test(p.mat.name) ? glow : snowed(p.mat, { from: .45, ...(p.mat.map ? {} : { tone: p.mat.color.toArray() }), ...o }), list) }, glow = new THREE.MeshStandardMaterial({ color: 0x5a3208, emissive: 0xffa040, emissiveIntensity: 5, roughness: .3 })
    // trunks lying beside the run, half sunk in the snow
    const A = [], B = []; for (let s = 33; s < END - 45; s += 8.5) { const ss = s + rr(-2.5, 2.5), g = R() < .5 ? -1 : 1, u = g * rr(3.7, 6.2); if (bridge(ss) > .02 || ss > TUNNEL[0] - 4 && ss < TUNNEL[1] + 4 || Math.abs(ss - GAP[0]) < 5) continue; const k = rr(.45, .95), ry = Math.PI / 2 + rr(-.7, .7), half = 1.6 * k; (R() < .5 ? A : B).push(at(ss, u, ground(ss, u) - .10 * k, k, k, k, ry, 0, Math.atan2(ground(ss + half, u) - ground(ss - half, u), 2 * half))) }
    // two that came down right across it: the bird goes underneath
    // both ends rest on the banks, a third of the wood sunk in the snow
    for (const [s, k] of [[110.5, 2.75], [216, 2.6]]) { const w = 3.5, r = .138 * k, a = ground(s, -w) + r * .55, b = ground(s, w) + r * .55; B.push(at(s, 0, (a + b) / 2, k, k, k, rr(-.06, .06), 0, Math.atan2(b - a, 2 * w))) }
    lay(big, A); lay(long, B, { from: .3 })
    // the yard at the start and the one at the finish
    const stand = (s, u, k, ry = 0, rx = 0, rz = 0, up = 0) => at(s, u, ground(s, u) + up, k, k, k, ry, rx, rz), T0 = TOWER
    lay(barrel, [stand(-5.2, 3.1, .72, .4, 0, 0, -.05), stand(-4.5, 3.7, .72, 2, 0, 0, -.06), stand(T0 - 5, -4.2, .8, 1, 0, 0, -.05), stand(T0 - 4.2, -4.75, .8, 2.4, 0, 0, -.05), stand(T0 + 2, 4.4, .8, .3, Math.PI / 2, 0, .26), stand(58, 4.1, .7, 1.2, Math.PI / 2 - .2, 0, .2), stand(262, 3.9, .7, 2, .12, .1, -.12)])
    lay(chest, [stand(-3.4, 3.5, .95, -.5, 0, 0, -.03), stand(T0 - 3.4, 4.2, .95, .7, 0, 0, -.03), stand(246 + 12, -4.1, .9, .3, 0, .12, -.08)])
    lay(axe, [stand(-3.1, 3.05, 1, .8, 0, .32, -.03), stand(T0 - 3, 3.3, 1, 2, 0, -.3, -.03)])
    lay(skis, [stand(-3.2, -3.3, .8, .4, -Math.PI / 2 + .12, 0, .1), stand(41, 3.9, .8, 1.1, -Math.PI / 2 - .16, .1, -.1), stand(T0 - 2.4, -4.5, .8, 2.7, -Math.PI / 2 + .1, 0, .1)], { amount: .6 })
    const lit = [stand(-2.5, 3.4, 1), stand(T0 - 5.6, -3.7, 1, .6), stand(T0 - 4.6, 4.0, 1, 2)], ropes = []; for (let s = TUNNEL[0] + 2.5, g = 1; s < TUNNEL[1]; s += 4.4, g = -g) { const y = Y(s) + rr(1.7, 1.95); lit.push(at(s, g * 1.6, y, .9, .9, .9, R() * 3, 0, rr(-.05, .05))); ropes.push(at(s, g * 1.6, y + 1.25, 1, 1.62, 1)) }
    many(new THREE.CylinderGeometry(.007, .007, 1, 5), new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 }), ropes, false)       // they hang from the roof
    lay(lantern, lit, { amount: .5 }) }

  // --- firs ---
  { const list = [], put = (s, u, h, y) => { const x = wx(s, u); for (let i = list.length - 1; i > list.length - 14 && i >= 0; i--) { const q = list[i]; if (Math.hypot(q[0] - x, q[2] + s) < .9) return } list.push([x, (y ?? ground(s, u)) - .12 - h * .02, -s, h, list.length ? (list.at(-1)[4] + 1 + (R() < .5 ? 1 : 0)) % 3 : 0, R()]) }
    for (const o of OBSTACLES) if (o.kind === 'tree') put(o.s, o.u, o.tall, surf(o.s, o.u))
    for (let i = 0; i < 520; i++) { const s = rr(-4, END + 6), g = R() < .62 ? -1 : 1, d = R() ** 1.6 * (g < 0 ? 30 : 16), n = 1 + (R() * 4 | 0)
      for (let k = 0; k < n; k++) { const ss = s + rr(-2.5, 2.5), h = (g < 0 ? 1.3 + d * .22 : 1.1 + d * .12) * rr(.55, 1.55), u = g * (3.7 + h * .24 + d + rr(-1, 1)); if (Math.abs(u) < 3.5 + h * .22 || bridge(ss) > .02 && Math.abs(u) < 10 || ss > TUNNEL[0] - 3 && ss < TUNNEL[1] + 3 && Math.abs(u) < 10 || ss > TOWER - 14 && Math.abs(u) < 7 || ss < 3 && Math.abs(u) < 7) continue; put(ss, u, Math.min(h, 8.5)) } }
    for (let i = 0; i < 260; i++) { const s = rr(0, END - 15), g = R() < .5 ? -1 : 1, u = g * rr(3.4, 5); if (bridge(s) > .02 || s > TUNNEL[0] - 2 && s < TUNNEL[1] + 2 || s < 26) continue; put(s, u, rr(.35, 1.0)) }
    // young firs right at the edge of the run, to rush past
    for (let s = 27; s < END - 30; s += 2.6) for (const g of [-1, 1]) if (R() < .42 && bridge(s) < .02 && !(s > TUNNEL[0] - 2 && s < TUNNEL[1] + 2)) put(s + rr(-1, 1), g * rr(3.0, 3.45), rr(.28, .75))
    root.add(await firs(list, { snow: .8 })) }
  // sticks and dead twigs along both edges, and crumbs of snow lying where the run has thrown them
  { const sticks = [], twigs = [], crumbs = []; for (let s = 27; s < END - 30; s += 1.7) for (const g of [-1, 1]) { if (bridge(s) > .02 || s > TUNNEL[0] - 1 && s < TUNNEL[1] + 1) continue
      const ss = s + rr(-.8, .8), u = g * rr(2.86, 3.15), y = surf(ss, g * 2.9); if (R() < .4) sticks.push(at(ss, u, y + .12, .012, rr(.3, .8), .012, 0, rr(-.25, .25), rr(-.25, .25))); else if (R() < .25) twigs.push(at(ss, u, ground(ss, u) - .02, rr(.12, .25), rr(.14, .34), rr(.12, .25), R() * 6)) }
    for (let i = 0; i < 4200; i++) { const s = rr(WOOD + 1, END - 40), u = (R() < .5 ? -1 : 1) * (1.5 + R() ** .8 * 1.7), k = .008 + R() ** 4 * .05; if (bridge(s) > .02 || KICKERS.some(([l, len, , w]) => s > l - len - .3 && s < l + .6 && Math.abs(u) < w + .3)) continue; crumbs.push(at(s, u, (Math.abs(u) < 2.9 ? surf(s, u) : ground(s, u)) + k * .25, k, k * rr(.55, .85), k * rr(.7, 1.3), R() * 6)) }
    many(new THREE.CylinderGeometry(.6, 1, 1, 5), new THREE.MeshStandardMaterial({ color: 0x3d2c1e, roughness: .9 }), sticks); many(unit(branch, true), snowed(branch.mat, { amount: .7, tone: [.9, .82, .72], from: .55 }), twigs)
    const c = new THREE.IcosahedronGeometry(1, 1), p = c.attributes.position, nm = c.attributes.normal; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .5 * (vn(x * 2.2 + 3, z * 2.2 + y * 1.7) - .5); p.setXYZ(i, x * k, y * k, z * k); nm.setXYZ(i, x, y, z) }
    many(c, lumpM, crumbs, false) }

  // --- timber: the wooden slide, kickers, bridge, fences. Pieces of one material become one mesh per 30 m ---
  const wood = new Map(), piece = (kind, x, y, z, h, rx = 0, ry = 0, rz = 0, s = -z) => { const m = L.make({ kind, p: [x, y, z], h, seed: R() }); m.position.set(x, y, z); m.rotation.set(rx, ry, rz, 'YXZ'); m.updateMatrix(); const g = m.geometry.applyMatrix4(m.matrix), key = m.material.uuid + '/' + Math.floor(s / 30); if (!wood.has(key)) wood.set(key, [m.material, []]); wood.get(key)[1].push(g) }
  const put = (kind, s, u, y, h, rx = 0, ry = 0, rz = 0) => piece(kind, wx(s, u), y, -s, h, rx, ry, rz)
  const pitch = s => -Math.atan(grade(s)), cap = [], white = (s, u, y, sx, sy, sz, ry = 0) => cap.push(at(s, u, y, sx, sy, sz, ry))
  for (let s = 0; s < WOOD; s += 3) { const c = s + 1.5, th = pitch(c)
    for (let i = 0; i < 7; i++) put('plank', c + rr(-.03, .03), (i - 3) * .385, Y(c) - .04 - R() * .008, [.186, .035, 1.51], th, rr(-.004, .004))
    for (const g of [-1, 1]) { put('plank', c, g * 1.42, Y(c) + .10, [.045, .13, 1.52], th); put('plank', c + .02, g * 1.46, Y(c) + .26, [.07, .03, 1.5], th); put('post', s + .1, g * 1.55, Y(s) - .35, [.07, .75, .07])
      for (let k = 0; k < 7; k++) white(s + rr(0, 3), g * 1.47, Y(c) + .30 + grade(c) * 0, rr(.06, .12), rr(.025, .06), rr(.2, .5)) }
    put('beam', s + .1, 0, Y(s) - .17, [1.55, .08, .08]) }
  // kickers: cross planks with small gaps, no two alike, on two side beams; the low end lies buried in a wedge of snow
  const wedges = []
  // on the wooden slide the wind has laid a soft drift along both walls
  for (const g of [-1, 1]) { const nu = 8, ns = Math.round(WOOD / .09), P = new Float32Array(nu * ns * 3), A = new Float32Array(nu * ns * 3), ix = []
    for (let j = 0; j < ns; j++) { const s = WOOD * j / (ns - 1), n = fbm(s * .9 + 3, g * 4) * .65 + fbm(s * 3.7, g * 9 + 2) * .35, wid = .03 + .62 * Math.max(0, n - .34), top = .010 + .17 * wid
      for (let i = 0; i < nu; i++) { const v = i / (nu - 1), u = g * (1.378 - wid * v), k = (j * nu + (g < 0 ? i : nu - 1 - i)) * 3; P.set([wx(s, u), Y(s) - .008 + top * (1 - v ** 1.7) * (.85 + .3 * fbm(s * 7, v * 3)) - .010 * v ** 4, -s], k); A.set([0, 0, u], k) } }
    for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; ix.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu) }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('aT', new THREE.BufferAttribute(A, 3)); q.setIndex(ix); q.computeVertexNormals(); wedges.push(q) }
  for (const [l, len, ht, w] of KICKERS) { const n = Math.round(len / .3), tilt = s => Math.atan(2 * ht * clamp((s - l + len) / len, 0, 1) / len - grade(s))
    for (let i = 1; i <= n; i++) { const s = l - len + len * (i - .5) / n; put('plank', s + rr(-.008, .008), rr(-.035, .035), surf(s, 0) - .012 + rr(-.006, .005), [w * rr(.95, 1.04), rr(.022, .03), len / n / 2 - rr(.011, .022)], tilt(s), rr(-.022, .022), rr(-.008, .008)) }
    for (const g of [-1, 1]) { for (let k = 0; k < 4; k++) { const s = l - len + len * (k + .5) / 4; put('post', s, g * (w - .035), surf(s, 0) - .085, [.055, .055, len / 8 + .02], tilt(s)) }
      put('post', l - .14, g * (w - .14), surf(l - .14, 0) - .62, [.07, .55, .07]); put('post', l - len * .4, g * (w - .14), surf(l - len * .4, 0) - .46, [.06, .38, .06])
      // snow shovelled against both sides, as on every built jump: one bank, no loose lumps
      { const nu = 13, ns = 41, wide = .72, a0 = l - len - .5, a1 = l - .06, P = new Float32Array(nu * ns * 3), A = new Float32Array(nu * ns * 3), ix = []
        for (let j = 0; j < ns; j++) for (let i = 0; i < nu; i++) { const s = a0 + (a1 - a0) * j / (ns - 1), out = i / (nu - 1), u = g * (w - .015 + wide * out), k = (j * nu + (g > 0 ? i : nu - 1 - i)) * 3, low = ground(s, u) - .04, top = surf(s, g * (w - .03)) - .045 - .10 * fbm(s * 1.9, g * 3 + l), fall = (1 - sm(0, 1, out)) ** 1.25 * (1 - .55 * sm(l - .5, l - .06, s))
          P.set([wx(s, u), low + Math.max(0, top - low) * fall + (fbm(u * 4.3, s * 3.1) - .5) * .07 * Math.sin(Math.PI * Math.min(1, out + .12)), -s], k); A.set([0, 0, u], k) }
        for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; ix.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu) }
        const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('aT', new THREE.BufferAttribute(A, 3)); q.setIndex(ix); q.computeVertexNormals(); wedges.push(q) } }
    // a bank of snow leaning against the back of the lip, so it is not a wall
    if (l !== GAP[0]) { const nu = 25, ns = 15, P = new Float32Array(nu * ns * 3), A = new Float32Array(nu * ns * 3), ix = []
      for (let j = 0; j < ns; j++) for (let i = 0; i < nu; i++) { const t = j / (ns - 1), s = l + .02 + 1.7 * t, u = (i / (nu - 1) * 2 - 1) * (w + .65), k = (j * nu + i) * 3, q = (1 - sm(w * .7, w + .6, Math.abs(u))), top = surf(l, clamp(u, -w, w)) - .07, end = ground(l + 1.72, u) - .03, bank = top + (end - top) * t ** .8 + (fbm(u * 2.4, s * 2.1) - .5) * .2 * t * (1 - t) * 4
        const g = ground(s, u) - .03; P.set([wx(s, u), g + Math.max(0, bank - g) * q, -s], k); A.set([0, 0, u], k) }
      for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; ix.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 3)); g.setIndex(ix); g.computeVertexNormals(); wedges.push(g) }
    // the wedge: snow drifted against the foot of the ramp
    const nu = 25, ns = 17, s0 = l - len - 1.1, s1 = l - len * .55, P = new Float32Array(nu * ns * 3), A = new Float32Array(nu * ns * 3), ix = []
    for (let j = 0; j < ns; j++) for (let i = 0; i < nu; i++) { const s = s0 + (s1 - s0) * j / (ns - 1), u = (i / (nu - 1) * 2 - 1) * (w + .5), k = (j * nu + i) * 3, edge = 1 - sm(w + .1, w + .48, Math.abs(u)), reach = l - len + len * (.1 + .16 * fbm(u * 3.1, l))
      const c = .05 * sm(s0, l - len - .15, s) * (1 - sm(reach - .25, reach + .2, s)) * edge - .02 + (fbm(u * 5, s * 4) - .5) * .018 * edge
      P.set([wx(s, u), (Math.abs(u) <= w ? surf(s, u) : ground(s, u)) + c, -s], k); A.set([(1 - sm(1.7, 2.6, Math.abs(u))) * sm(WOOD - 2, WOOD + 4, s), 0, u], k) }
    for (let j = 0; j < ns - 1; j++) for (let i = 0; i < nu - 1; i++) { const a = j * nu + i; ix.push(a, a + 1, a + nu, a + 1, a + nu + 1, a + nu) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 3)); g.setIndex(ix); g.computeVertexNormals(); wedges.push(g) }
  for (const g of wedges) add(new THREE.Mesh(g, snow), false)
  { const [a, b] = BRIDGE
    for (let s = a - .6; s < b + .6; s += .42) put('plank', s, rr(-.02, .02), Y(s) - .045, [1.22 + rr(-.04, .06), .035, .185], pitch(s), rr(-.02, .02))
    for (let s = a; s <= b; s += 3) { for (const g of [-1, 1]) { put('post', s, g * 1.3, Y(s) + .2, [.055, .5, .055]); white(s, g * 1.3, Y(s) + .72, .09, .05, .09) } put('post', s, -.85, Y(s) - 3.6, [.1, 3.5, .1], 0, 0, .06); put('post', s, .85, Y(s) - 3.6, [.1, 3.5, .1], 0, 0, -.06); put('beam', s, 0, Y(s) - .2, [1.3, .09, .09]) }
    for (let s = a; s < b - 1; s += 3) for (const g of [-1, 1]) { put('plank', s + 1.5, g * 1.3, Y(s + 1.5) + .62, [.03, .04, 1.52], pitch(s + 1.5)); put('beam', s + 1.5, g * .85, Y(s + 1.5) - .17, [.08, .09, 1.55], pitch(s + 1.5)) } }
  for (const [a, b, g] of [[26, 66, 1], [96, 134, -1], [180, 232, 1], [258, 296, 1], [362, 384, 1], [362, 384, -1]]) for (let s = a; s < b; s += 2.1) { const u = g * 3.25, y = ground(s, u), y2 = ground(s + 2.1, u), x = wx(s, u), x2 = wx(s + 2.1, u), ry = Math.atan2(x - x2, 2.1), sl = Math.atan2(y2 - y, 2.1)
    put('post', s, u, y + .3, [.05, .46, .05], 0, R(), rr(-.07, .07)); white(s, u, y + .78, .075, .045, .075); for (const h of [.34, .6]) piece('plank', (x + x2) / 2, (y + y2) / 2 + h + rr(-.02, .02), -s - 1.05, [.022, .045, 1.1], sl, ry) }
  // the finish yard
  for (const [s, u, h] of []) put('barrel', s, u, ground(s, u) + h - .04, [.24, h, .24])
  for (const [mat, l] of wood.values()) { const g = mergeGeometries(l); g.computeBoundingSphere(); add(new THREE.Mesh(g, mat)) }
  // soft snow heaped on timber
  { const p = lump.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + .9 * (fbm(p.getX(i) * 2.4 + 5, p.getZ(i) * 2.4 + p.getY(i)) - .5); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k) } lump.computeVertexNormals(); many(lump, lumpM, cap, false) }

  // --- the stream ---
  { const s = (GAP[0] + GAP[1]) / 2, len = GAP[1] - GAP[0] - .4, out = u => Math.abs(u) > 2.9 ? ground(s - 2, u) - surf(s - 2, clamp(u, -2.9, 2.9)) : 0
    // a sheet across the ravine at one depth under the run
    const sheet = (nu, ns, lift) => { const g = new THREE.PlaneGeometry(13, len, nu, ns).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i), ss = s - p.getZ(i); p.setXYZ(i, wx(ss, u), surf(s, clamp(u, -2.9, 2.9)) + 1.7 + lift(ss, u) + out(u), -ss) } g.computeVertexNormals(); return g }
    // the bed: dark gravel and stones, seen through clear water
    const bed = stoneT.map.clone(); bed.wrapS = bed.wrapT = THREE.RepeatWrapping; bed.repeat.set(7, 1.3); bed.needsUpdate = true
    add(new THREE.Mesh(sheet(64, 8, (ss, u) => -1.6 + (fbm(u * 2.1, ss * 2.4) - .5) * .28), new THREE.MeshStandardMaterial({ map: bed, color: new THREE.Color(1.5, 1.42, 1.2), roughness: .75 })), false)
    const pebbles = []; for (let i = 0; i < 420; i++) { const ss = rr(GAP[0] + .4, GAP[1] - .4), u = rr(-6.4, 6.4), k = rr(.04, .15) * (R() < .08 ? 2.4 : 1); pebbles.push(at(ss, u, surf(s, clamp(u, -2.9, 2.9)) + .14 + out(u), k, k * .6, k, R() * 6)) } many(rockG, rockM, pebbles, false)
    const nm = field.normalMap.clone(); nm.wrapS = nm.wrapT = THREE.RepeatWrapping; nm.repeat.set(9, 1.4); nm.needsUpdate = true
    const m = new THREE.MeshStandardMaterial({ color: 0x1f5c58, roughness: .04, metalness: 0, envMapIntensity: 2.4, normalMap: nm, normalScale: new THREE.Vector2(1.3, 1.3), transparent: true })
    // clear where you look into it, a mirror where you look along it
    m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '{ float f = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.); diffuseColor.a = .42 + .5 * f; outgoingLight += vec3(.035, .115, .125) + vec3(.10, .16, .20) * f; }\n#include <opaque_fragment>') }
    const water = add(new THREE.Mesh(sheet(64, 4, () => -1.15), m), false); water.userData.tex = nm; root.water = water
    // floes: broken, their edges worn round, snow lying on them
    const plate = k => { const sh = new THREE.Shape(), n = 26; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, q = .55 + .55 * vn(Math.cos(a) * 1.7 + k * 5, Math.sin(a) * 1.7) + .14 * vn(i * .9, k * 3.3); sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q) } return new THREE.ExtrudeGeometry(sh, { depth: .5, bevelThickness: .3, bevelSize: .13, bevelSegments: 3 }).rotateX(-Math.PI / 2) }
    const top = new THREE.MeshStandardMaterial({ color: new THREE.Color(.66, .76, .86), roughness: .55 }), rim = new THREE.MeshStandardMaterial({ color: 0x9cc6d2, roughness: .1, envMapIntensity: 1.8 }), lv = u => surf(s, clamp(u, -2.9, 2.9)) + .55 + out(u), snowTops = []
    for (let k = 0; k < 4; k++) { const l = []; for (let i = 0; i < 22; i++) { const shelf = i < 15, e = i % 2, ss = shelf ? (e ? GAP[1] - .45 : GAP[0] + .65) + rr(-.12, .12) : rr(GAP[0] + 1, GAP[1] - .9), u = rr(-7, 7), w = shelf ? rr(.35, .75) : rr(.1, .3), d = shelf ? rr(.18, .32) : w * rr(.6, 1), turn = shelf ? rr(-.25, .25) : R() * 6, y = lv(u) + rr(-.015, .015)
      l.push(at(ss, u, y, w, shelf ? .09 : .055, d, turn)); if (R() < .85) snowTops.push(at(ss + rr(-.04, .04), u + rr(-.05, .05), y + (shelf ? .068 : .042), w * rr(.55, .8), shelf ? rr(.035, .06) : .025, d * rr(.55, .8), turn)) } many(plate(k), [top, rim], l, false) }
    many(lump, lumpM, snowTops, false)
    const wet = []; for (let i = 0; i < 12; i++) { const ss = rr(GAP[0] + .8, GAP[1] - .7), u = (R() < .5 ? -1 : 1) * rr(1.3, 6.5), k = rr(.16, .45); wet.push(at(ss, u, lv(u) - k * .15, k, k, k, R() * 6)) } many(rockG, rockM, wet) }

  // --- red cloth on sticks where the run bends, moving in the wind ---
  const uT = { value: 0 }
  { const sticks = [], cloths = []; for (let s = 28; s < END - 50; s += 4.2) { const k = T.ddxc(s); if (bridge(s) > 0 || s > TUNNEL[0] - 1 && s < TUNNEL[1] + 1 || Math.abs(k) < .014 && Math.round(s / 4.2) % 3) continue; const g = k > 0 ? -1 : 1, u = g * 2.85, y = surf(s, u); sticks.push(at(s, u, y + .35, .016, .9, .016, 0, 0, rr(-.1, .1))); cloths.push(at(s, u, y + .68, .34, .2, .34, rr(-.3, .3))) }
    for (const g of [-1, 1]) for (let i = 0; i < 5; i++) { const s = TOWER - 1 + i * 3.2, u = g * 5.4, y = ground(s, u); sticks.push(at(s, u, y + .55, .02, 1.3, .02)); cloths.push(at(s, u, y + 1.0, .45, .3, .45, rr(-.3, .3))) }
    many(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: .8 }), sticks)
    const cm = new THREE.MeshStandardMaterial({ color: 0xc0261b, roughness: .75, side: THREE.DoubleSide, emissive: 0x2a0502 }); cm.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n { float k = position.x, ph = instanceMatrix[3].z * .7 + instanceMatrix[3].x; transformed.z += sin(k * 7. - uT * 9. + ph) * .22 * k + sin(k * 3. - uT * 5.) * .1 * k; transformed.y -= k * k * (.25 + .15 * sin(uT * 1.7 + ph)); transformed.y *= 1. - k * .35; }') }
    many(new THREE.PlaneGeometry(1, 1, 10, 2).translate(.5, 0, 0), cm, cloths) }

  // --- the twelve bells, each on a rope strung over the run ---
  const bells = BELLS.map(b => { const y = T.bellY(b), top = Math.max(y + .75, surf(b.s, 0) + 2.45), piv = new THREE.Group(); piv.position.set(wx(b.s, b.u), top, -b.s); root.add(piv)
    const m = L.make({ kind: 'bell', p: [0, 0, 0], h: [.17, .19, .17], seed: .5 }); m.material = L.M.bell.clone(); m.material.emissive.set(0x3a2205); m.scale.setScalar(1.08); m.position.y = y - top; piv.add(m)
    const str = new THREE.Mesh(new THREE.CylinderGeometry(.007, .007, top - y - .26, 5), L.M.iron); str.position.y = -(top - y - .26) / 2; piv.add(str)
    const tie = new THREE.Mesh(new THREE.BoxGeometry(.035, .22, .035), new THREE.MeshStandardMaterial({ color: 0xb8231a, roughness: .7 })); tie.position.y = -.16; piv.add(tie)
    const span = b.s > TUNNEL[0] && b.s < TUNNEL[1] ? 0 : 3.3
    if (span) { const pts = []; for (let i = 0; i <= 16; i++) { const u = -span + i / 16 * span * 2; pts.push(new THREE.Vector3(wx(b.s, u), top + .02 - .18 * (1 - ((u - b.u) / (span + Math.abs(b.u))) ** 2) + .18, -b.s)) } add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .012, 5), L.M.iron), false)
      for (const g of [-1, 1]) { const u = g * span, gy = bridge(b.s) > .5 ? Y(b.s) - .2 : ground(b.s, u), h = top + .2 - gy; const p = L.make({ kind: 'post', p: [0, 0, 0], h: [.06, h / 2, .06], seed: R() }); p.position.set(wx(b.s, u), gy + h / 2, -b.s); add(p) } }
    return { piv, m, ring: 0, t: 0 } })

  // --- things to crash through ---
  const loose = [], things = THINGS.map(o => { const list = [], y0 = surf(o.s, o.u), make = (kind, u, y, s, h, ry = 0) => { const m = L.make({ kind, p: [0, 0, 0], h, seed: R() }); m.position.set(wx(o.s + s, o.u + u), surf(o.s + s, o.u + u) + y, -o.s - s); m.rotation.y = ry; add(m); list.push({ m, kind, h, home: m.position.clone(), q: m.quaternion.clone() }) }
    if (o.kind === 'hay') { make('hay', -.2, .16, 0, [.24, .16, .2], .2); make('hay', .26, .16, .05, [.22, .16, .2], -.3); make('hay', 0, .47, 0, [.25, .14, .19], .1) }
    if (o.kind === 'planks') { const w = o.r; for (let k = 0; k < 5; k++) { if (k % 2) for (const u of [-.6, 0, .6]) make('plank', u * w, .06 + k * .11, 0, [.07, .05, .28], rr(-.15, .15)); else for (const s of [-.17, .17]) make('plank', rr(-.04, .04), .06 + k * .11, s, [w * .86, .05, .09], rr(-.08, .08)) } }
    if (o.kind === 'bottles') { make('plank', 0, .09, 0, [.4, .09, .18]); for (let i = 0; i < 5; i++) make('bottle', -.3 + i * .15, .33, rr(-.05, .05), [.05, .15, .05]) }
    if (o.kind === 'glass') { for (const g of [-1, 1]) make('post', g * (o.r + .12), .6, 0, [.055, .62, .055]); make('glass', 0, .55, 0, [o.r + .03, .5, .025]) }
    return { o, list, broken: false } })
  const chunkOf = (x, z, y) => ground(-z, x - wx(-z, 0)) 
  const smash = (o, v) => { const th = things[o.id]; if (th.broken) return; th.broken = true
    for (const p of th.list) { const m = p.m; if (p.kind === 'post') continue
      if (p.kind === 'glass') { F.burst({ type: 'glass', x: m.position.x, y: m.position.y, z: m.position.z, h: p.h, q: [0, 0, 0, 1], v: [v.x * .7, 1, v.z * .7], pane: true }, m.position); m.visible = false; continue }
      if (p.kind === 'bottle' && R() < .7) { F.burst({ type: 'glass', x: m.position.x, y: m.position.y, z: m.position.z, h: p.h, q: [0, 0, 0, 1], v: [v.x * .7, 2, v.z * .7], pane: false }, m.position); m.visible = false; continue }
      loose.push({ m, v: new THREE.Vector3(v.x * rr(.6, 1.25) + rr(-2.5, 2.5), rr(1.5, 4.5), v.z * rr(.6, 1.25) + rr(-1, 1)), w: new THREE.Vector3(rr(-9, 9), rr(-9, 9), rr(-9, 9)), low: Math.min(...p.h) }) }
    const c = th.list[0].home; if (o.kind === 'hay') F.burst({ type: 'hay', x: c.x, y: c.y + .2, z: c.z }, c); if (o.kind === 'planks') { F.burst({ type: 'split', x: c.x, y: c.y + .2, z: c.z, clean: true }, c); play('wood', 1) } }

  // --- the groove the bird leaves, and the snow it throws ---
  const mark = (s, u, on, wide, deep) => trace.mark(s, u, on && bridge(s) <= 0 && s > WOOD && !KICKERS.some(([l, len, , w]) => s > l - len - .4 && s < l + .5 && Math.abs(u) < w + .25), wide, deep)
  const flat = (x, z) => { const s = -z, u = x - wx(s, 0); return Math.abs(u) < 2.9 ? surf(s, u) : ground(s, u) }
  const SP = spraying(scene, flat, z => grade(-z), z => -z > TUNNEL[0] && -z < TUNNEL[1])
  F.cl.U.tint.value.setRGB(.86, .9, .98); F.cl.U.gndC.value.setRGB(.42, .48, .6)
  // v: the bird's velocity; side: which way it leans. Snow leaves the belly slower than the bird goes, sideways and low; most of it is fine and stops at once, a few crumbs fly on
  const size = () => { const q = R(); return q < .74 ? rr(.0008, .0019) : q < .982 ? rr(.0019, .0040) : rr(.0042, .0080) }
  const spray = (p, v, side, amount, spread = 1) => { const n = amount | 0; for (let i = 0; i < n; i++) { const e = R() < .5 + side * .38 ? 1 : -1, f = rr(.12, .62), k = R() ** 1.6; SP.grain(p.x + e * rr(.04, .15), p.y - .05 + rr(0, .05), p.z + rr(-.16, .16), v.x * f + e * (.35 + 2.7 * k) * spread + side * .5, (.25 + 2.3 * R() ** 1.8) * (.6 + .5 * spread), v.z * f + rr(-.5, .5), size(), rr(.3, .95)) } }
  const keepClear = SP.keepClear, puff = (p, v, side, a = .5, size = .5) => { const f = rr(.12, .42); SP.cloud(p.x + clamp(side, -1, 1) * .15 + rr(-.08, .08), p.y - .05 + rr(0, .05), p.z + rr(-.12, .12), v.x * f + side * rr(.4, 1.6) + rr(-.3, .3), rr(.2, 1.1), v.z * f + rr(-.3, .3), size * rr(.12, .2), size * rr(.5, .95), rr(.4, 1.0), a * .55) }

  // --- fine snow that drifts past ---
  const DN = 1400, dp = new Float32Array(DN * 3); for (let i = 0; i < DN * 3; i++) dp[i] = R()
  const drift = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dp, 3)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT, eye: { value: new THREE.Vector3() }, fwd: { value: new THREE.Vector3() }, px: { value: 800 } },
    vertexShader: 'uniform float uT, px; uniform vec3 eye, fwd; varying float vA; void main(){ vec3 box = vec3(24., 9., 24.), p = position * box + vec3(uT * 1.9, -uT * .25 + sin(uT + position.x * 40.) * .2, uT * .5); vec3 c = eye + fwd * 9.; p = mod(p - c + box * .5, box) - box * .5 + c; vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z; vA = smoothstep(.8, 2.5, d) * smoothstep(20., 8., d) * (.25 + .5 * fract(position.z * 77.)); gl_PointSize = clamp(px * .011 / d, 1., 5.); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float vA; void main(){ float a = smoothstep(.5, .1, length(gl_PointCoord - .5)) * vA; gl_FragColor = vec4(vec3(2.6, 2.8, 3.1), a); }' })); drift.frustumCulled = false; scene.add(drift)

  const small = []
  const reset = () => { loose.length = 0; for (const o of small) o.userData.off = undefined; for (const th of things) { th.broken = false; for (const p of th.list) { p.m.visible = true; p.m.position.copy(p.home); p.m.quaternion.copy(p.q) } } for (const b of bells) { b.ring = 0; b.m.material.emissive.set(0x3a2205); b.piv.rotation.set(0, 0, 0) } trace.reset(); SP.reset() }
  const ring = (n, v) => { const b = bells[n]; b.ring = 1; b.t = 0; b.dir = Math.sign(v.x) || 1; b.m.material.emissive.set(0x140c02) }
  const update = (dt, t, cam, height) => { cull(-cam.position.z); uT.value = t; drift.material.uniforms.eye.value.copy(cam.position); cam.getWorldDirection(drift.material.uniforms.fwd.value); drift.material.uniforms.px.value = height
    if (root.water) root.water.userData.tex.offset.set(t * .02, t * .11)
    for (const b of bells) { b.m.getWorldPosition(V); b.m.visible = V.distanceTo(cam.position) > 1.25 }
    for (const b of bells) if (b.ring > .01) { b.t += dt; b.ring *= Math.exp(-dt * .9); b.piv.rotation.x = Math.sin(b.t * 7) * .9 * b.ring; b.piv.rotation.z = Math.sin(b.t * 5.3) * .5 * b.ring * b.dir } else b.piv.rotation.z = Math.sin(t * 1.3 + b.piv.position.z) * .02
    for (let i = loose.length - 1; i >= 0; i--) { const o = loose[i], m = o.m; o.v.y -= 9.81 * dt; m.position.addScaledVector(o.v, dt); m.rotateX(o.w.x * dt); m.rotateY(o.w.y * dt); m.rotateZ(o.w.z * dt); const fl = chunkOf(m.position.x, m.position.z) + o.low + .02; if (m.position.y < fl) { m.position.y = fl; if (o.v.y < -1.5) { o.v.y *= -.3; o.v.x *= .6; o.v.z *= .6; o.w.multiplyScalar(.5) } else loose.splice(i, 1) } }
    SP.step(dt, cam, height) }
  // what is too small to be seen from here is not drawn (and throws no shadow): a pebble goes at 35 m, a tree stays for hundreds
  const V9 = new THREE.Vector3(); root.updateMatrixWorld(true); root.traverse(o => { if (!o.isMesh) return; if (!o.userData.see && !o.isInstancedMesh && !o.isSkinnedMesh && !o.geometry.isInstancedBufferGeometry) { if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const b = o.geometry.boundingSphere, r = b.radius * o.getWorldScale(V9).x; if (r < 2.5) { const z = -V9.copy(b.center).applyMatrix4(o.matrixWorld).z; o.userData.see = [z, z, 30 + r * 130] } } if (o.userData.see) small.push(o) })
  function cull(s) { for (const o of small) { const [a, b, far] = o.userData.see, on = a - s < far && s - b < 14; if (o.userData.off === on || o.userData.off === undefined) o.visible = on; o.userData.off = !on } }
  return { L, snowed, smash, ring, mark, spray, puff, keepClear, reset, update, root, snow }
}
