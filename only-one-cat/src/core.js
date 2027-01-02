// The nested world: one scene, drawn at several sizes into one picture.
// Level 0 is where you stand, -1 the same village in the fountain (1/50), 1 and 2 the bigger ones around you.
// p in level k is the same place as M[k] * p in your metres. Only the camera changes per level, so every light, shadow and creature is the same everywhere.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

export const N = 50, F = new THREE.Vector3(0, 3.42, 14), SEA = 60, SUN = new THREE.Vector3(-.55, .80, -.45).normalize()
export const up = (p, o = new THREE.Vector3()) => o.copy(p).sub(F).multiplyScalar(N)          // a thing at the fountain -> where its giant is
export const down = (p, o = new THREE.Vector3()) => o.copy(p).divideScalar(N).add(F)          // a place in the village -> its spot in the fountain
const LV = {}; { const u = new THREE.Matrix4().makeScale(N, N, N).multiply(new THREE.Matrix4().makeTranslation(-F.x, -F.y, -F.z)), d = u.clone().invert(); LV[0] = new THREE.Matrix4(); LV[1] = u; LV[2] = u.clone().multiply(u); LV[-1] = d; LV[-2] = d.clone().multiply(d) }
export const level = LV

export const SKY = /* glsl */`
uniform vec3 uSun; uniform float uT;
vec3 sky(vec3 d) { float h = max(d.y, 0.), s = max(dot(d, uSun), 0.);
  vec3 c = mix(vec3(.60, .77, .93), vec3(.21, .43, .80), 1. - exp(-h * 6.)); c = mix(c, vec3(.055, .165, .47), 1. - exp(-h * 1.7));
  return c * .92 + vec3(1., .82, .58) * (pow(s, 5.) * .07 + pow(s, 60.) * .22); }
vec3 air(vec3 c, float dist, vec3 d, float amount) { vec3 k = exp(-dist * amount * vec3(.00068, .00098, .00150)); vec3 h = normalize(vec3(d.x, max(d.y * .6, .035), d.z)); return c * k + sky(h) * (1. - k); }`

const SHADE = /* glsl */`
uniform highp sampler2DShadow uS0, uS1, uS2, uS3, uS4; uniform mat4 uM0, uM1, uM2, uM3, uM4; uniform vec3 uSunS;
float ring(highp sampler2DShadow s, vec3 q, float r) { if (any(lessThan(q, vec3(.002))) || any(greaterThan(q, vec3(.998)))) return 1.;
  float a = texture(s, q); 
  #ifndef LOW
  a += texture(s, q + vec3(r, 0., 0.)) + texture(s, q - vec3(r, 0., 0.)) + texture(s, q + vec3(0., r, 0.)) + texture(s, q - vec3(0., r, 0.));
  float e = r * .72; a += texture(s, q + vec3(e, e, 0.)) + texture(s, q + vec3(-e, e, 0.)) + texture(s, q + vec3(e, -e, 0.)) + texture(s, q + vec3(-e, -e, 0.)); a /= 9.;
  #endif
  return a; }
float sunAt(vec3 p, vec3 n) { vec3 f = p - vec3(0., 3.42, 14.);
  #ifdef LOW
  n *= 2.1;   // coarser maps need more distance from the surface
  #endif
  // at the fountain everything is also seen fifty times bigger: its own fine maps; from the wide map only what stands high above (the giants)
  if (dot(f.xz, f.xz) < 3.4 && abs(f.y) < .9) { float a = ring(uS4, (uM4 * vec4(p + n * .003, 1.)).xyz, .0006); a = min(a, ring(uS3, (uM3 * vec4(p + n * .004, 1.)).xyz, .0009)); return min(a, ring(uS1, (uM1 * vec4(p + uSunS * 1.4, 1.)).xyz, .0016)); }
  float a = ring(uS0, (uM0 * vec4(p + n * .035, 1.)).xyz, .00030);
  a = min(a, ring(uS1, (uM1 * vec4(p + n * .07, 1.)).xyz, .0016)); return min(a, ring(uS2, (uM2 * vec4(p + n * .012, 1.)).xyz, .0009)); }`

export function core(canvas, { low = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true, stencil: false }), gl = renderer.getContext()
  renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.shadowMap.enabled = false; renderer.info.autoReset = false; renderer.setClearColor(0, 0)
  const rev = !!renderer.capabilities.reversedDepthBuffer, world = new THREE.Scene(); world.matrixWorldAutoUpdate = false
  const sunLight = new THREE.DirectionalLight(new THREE.Color(1, .945, .85), 3.6 * 1.02); sunLight.position.copy(SUN).multiplyScalar(100); world.add(sunLight, sunLight.target)
  const cam = new THREE.PerspectiveCamera(50, 1, .05, 2.5e5); cam.position.set(0, 5, 8)

  // --- shadows: 0 the still village, 1 everything that moves on the island incl. the giants, 2 close round the hero, 3 the fountain with the cat
  const S = [[low ? 2048 : 4096, 41, [0, 0, 0]], [low ? 1024 : 2048, 44, [0, 0, 0]], [low ? 1024 : 2048, 4.2, null], [low ? 1024 : 2048, 2.0, [F.x, F.y + .1, F.z]], [low ? 1024 : 4096, 2.0, [F.x, F.y + .1, F.z]]].map(([n, r, at], i) => {
    const c = new THREE.OrthographicCamera(-r, r, r, -r, 1, i < 2 ? 420 : 60), t = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, format: THREE.RedFormat, type: THREE.UnsignedByteType })
    t.depthTexture = new THREE.DepthTexture(n, n, THREE.FloatType); t.depthTexture.compareFunction = rev ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.LinearFilter
    c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; return { c, t, n, r, at: new THREE.Vector3(...(at || [0, 4, 11])), back: i < 2 ? 260 : 30, m: new THREE.Matrix4(), v: new THREE.Matrix4(), w: new THREE.Matrix4() } })
  const basis = new THREE.Matrix4().lookAt(SUN, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)), X = new THREE.Vector3().setFromMatrixColumn(basis, 0), Y = new THREE.Vector3().setFromMatrixColumn(basis, 1)
  function aim(s) { const px = 2 * s.r / s.n, a = s.at.dot(X), b = s.at.dot(Y), p = s.at.clone().addScaledVector(X, Math.round(a / px) * px - a).addScaledVector(Y, Math.round(b / px) * px - b).addScaledVector(SUN, s.back)
    s.w.copy(basis).setPosition(p); s.v.copy(s.w).invert(); if (rev && !s.c.reversedDepth) { s.c._reversedDepth = true } s.c.updateProjectionMatrix()
    s.m.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, rev ? 1 : .5, rev ? 0 : .5, 0, 0, 0, 1).multiply(s.c.projectionMatrix).multiply(s.v) }
  S.forEach(aim)
  const G = { uSun: { value: SUN }, uT: { value: 0 }, uAir: { value: 1 }, uSunS: { value: SUN }, uAmb: { value: 1 }, uPix: { value: 0 } }; S.forEach((s, i) => { G['uS' + i] = { value: s.t.depthTexture }; G['uM' + i] = { value: s.m } })

  // --- every surface goes through here: shared sun shadow, haze that depends on real distance, baked light, light through leaves
  function dress(mat, o = {}) {
    mat.onBeforeCompile = sh => { Object.assign(sh.uniforms, G); if (o.light) sh.uniforms.uLight = { value: o.light }; if (low) sh.fragmentShader = '#define LOW\n' + sh.fragmentShader
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;${o.light ? 'attribute vec2 uv1; varying vec2 vL;' : ''}`).replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvW = (modelMatrix * wq).xyz; ${o.light ? 'vL = uv1;' : ''} }`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform float uAir, uAmb; ${o.light ? 'varying vec2 vL; uniform sampler2D uLight;' : ''}\n${SKY}${SHADE}`)
        .replace('#include <lights_fragment_begin>', `vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float sunIn = sunAt(vW, wn);
          ` + THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= sunIn;'))
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n' + (o.light ? `{ vec3 l = texture2D(uLight, vL).rgb; l = l * l * 8.; irradiance = l * PI * uAmb; radiance *= clamp(dot(l, vec3(.33)) * 2.2, .04, 1.); }` : '') + (o.ao ? `{ float o = ${o.ao}; irradiance *= o; radiance *= o; }` : ''))
        .replace('#include <opaque_fragment>', (o.leaf ? `{ vec3 vn = normalize(vNormal); float b = saturate(dot(-vn * (dot(vn, normalize(vViewPosition)) < 0. ? -1. : 1.), directionalLights[0].direction)); outgoingLight += diffuseColor.rgb * vec3(1.15, 1.1, .55) * b * sunIn * .85; }\n` : '') + '#include <opaque_fragment>\ngl_FragColor.rgb = air(gl_FragColor.rgb, length(vViewPosition), normalize(vW - cameraPosition), uAir);')
      o.extra?.(sh); mat.userData.shader = sh }
    const key = JSON.stringify([!!o.light, !!o.leaf, o.ao || 0, low]) + (o.extra ? o.extra.toString() + (o.key || '') : ''); mat.customProgramCacheKey = () => key; return mat }

  // --- light from the sky and from the white village
  { const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: G.uSun, uT: G.uT }, vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 d; ${SKY} void main() { vec3 n = normalize(d), c = sky(n); vec3 g = vec3(.62, .57, .49) * mix(.55, .95, smoothstep(-.1, -.9, n.y)); gl_FragColor = vec4(mix(g, c, smoothstep(-.06, .05, n.y)), 1.); }` })
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m)); const g = new THREE.PMREMGenerator(renderer); world.environment = g.fromScene(s, 0, .1, 100).texture; world.environmentIntensity = .95; g.dispose() }

  // --- the sky itself, drawn last into what is still empty
  const tri = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)), quad = new THREE.Mesh(tri), flat = new THREE.Scene(), fcam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; flat.add(quad); flat.matrixWorldAutoUpdate = false
  const pass = (mat, target) => { quad.material = mat; renderer.setRenderTarget(target); renderer.render(flat, fcam) }
  const V0 = 'varying vec2 uv0; void main() { uv0 = position.xy * .5 + .5; gl_Position = vec4(position.xy, FARZ, 1.); }', FS = (frag, uniforms, o = {}) => new THREE.ShaderMaterial({ vertexShader: V0.replace('FARZ', o.far ? (rev ? '0.' : '1.') : '0.'), fragmentShader: 'varying vec2 uv0;\n' + frag, uniforms, depthTest: !!o.far, depthWrite: false, depthFunc: THREE.LessEqualDepth, ...o.mat })
  const ray = { uP: { value: new THREE.Matrix4() }, uW: { value: new THREE.Matrix4() } }
  const skyMat = FS(`uniform mat4 uP, uW; ${SKY}
    float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
    float fb(vec2 p) { float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += ns(p) * w; p = mat2(1.6, 1.2, -1.2, 1.6) * p; w *= .5; } return a; }
    void main() { vec4 q = uP * vec4(uv0 * 2. - 1., .5, 1.); vec3 d = normalize((uW * vec4(q.xyz / q.w, 0.)).xyz), c = sky(d);
      if (d.y > .0) { vec2 p = d.xz / (d.y + .16) * vec2(.55, 1.5) + uT * .003; float w = smoothstep(.50, .92, fb(p + fb(p * 1.7) * .7)) * smoothstep(.02, .22, d.y) * .42; c = mix(c, vec3(1.0, .98, .96) * 1.02, w); }
      float s = dot(d, uSun); c += vec3(1., .9, .72) * smoothstep(.99988, .99996, s) * 60.; gl_FragColor = vec4(c, 1.); }`, { ...ray, uSun: G.uSun, uT: G.uT }, { far: true })

  // --- targets
  const T = {}; let samples = 4, W = 0, H = 0, scale = 1
  function size(w, h, k = 1) { scale = k; W = Math.max(2, Math.round(w * k)); H = Math.max(2, Math.round(h * k)); renderer.setPixelRatio(1); renderer.setSize(W, H, false); for (const k in T) { T[k].depthTexture?.dispose(); T[k].dispose(); delete T[k] }
    T.main = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: low ? 0 : samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); T.main.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType)
    if (low || !samples) { T.copy = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType }); T.copy.depthTexture = new THREE.DepthTexture(W, H, THREE.FloatType) }
    for (let i = 0, a = W, b = H; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); T['b' + i] = new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false }) }
    cam.aspect = w / h; cam.updateProjectionMatrix(); wet.uRes.value.set(W, H); G.uPix.value = (low || !samples ? .8 : .3) / H }   // hairs never get thinner than about a pixel

  // --- what the water needs to know about the picture behind it
  const wet = { uBack: { value: null }, uDeep: { value: null }, uRes: { value: new THREE.Vector2() }, uProj: { value: new THREE.Matrix4() }, uRev: { value: rev ? 1 : 0 } }
  const downMat = FS('uniform sampler2D a; uniform vec2 px; uniform float cut; void main() { vec3 c = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1) * 2. - 1.; vec3 q = min(texture2D(a, uv0 + o * px).rgb, vec3(14.)); c += q; } c *= .25; if (cut > 0.) c *= smoothstep(cut, cut + 1.1, max(c.r, max(c.g, c.b))); gl_FragColor = vec4(c, 1.); }', { a: { value: null }, px: { value: new THREE.Vector2() }, cut: { value: 0 } })
  const upMat = FS('uniform sampler2D a; uniform vec2 px; void main() { vec3 c = vec3(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) c += texture2D(a, uv0 + vec2(x, y) * px).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(c / 16. * .8, 1.); }', { a: { value: null }, px: { value: new THREE.Vector2() } }, { mat: { blending: THREE.AdditiveBlending, transparent: true } })
  const look = { a: { value: null }, b: { value: null }, uE: { value: 1.0 }, uT: G.uT, uFade: { value: 0 }, uHit: { value: 0 }, uSoft: { value: low ? 1 : 0 }, uRes: wet.uRes, uWarm: { value: 0 } }
  const lastMat = FS(`uniform sampler2D a, b; uniform float uE, uT, uFade, uHit, uWarm, uSoft; uniform vec2 uRes; vec3 P(vec2 o) { return texture2D(a, uv0 + o / uRes).rgb; } float Lu(vec3 c) { float l = dot(c, vec3(.3, .59, .11)); return l / (1. + l); }
    vec3 tone(vec3 x) { const mat3 i = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777), o = mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602); x = i * x; x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081); return clamp(o * x, 0., 1.); }
    void main() { vec2 c = uv0 - .5; float r = dot(c, c); vec3 q = texture2D(a, uv0).rgb;
      // without multisampling: single stray pixels go, edges are blended along their direction (FXAA)
      if (uSoft > .5) { vec3 n = P(vec2(0., 1.)), s = P(vec2(0., -1.)), e = P(vec2(1., 0.)), w = P(vec2(-1., 0.)); float l = Lu(q), a4 = min(min(Lu(n), Lu(s)), min(Lu(e), Lu(w))), b4 = max(max(Lu(n), Lu(s)), max(Lu(e), Lu(w)));
        if (l < a4 * .74 || l > b4 * 1.3) q = (n + s + e + w) * .25;
        else if (max(b4, l) - min(a4, l) > .035) { float nw = Lu(P(vec2(-1., 1.))), ne = Lu(P(vec2(1., 1.))), sw = Lu(P(vec2(-1., -1.))), se = Lu(P(vec2(1., -1.))), mn = min(l, min(min(nw, ne), min(sw, se))), mx = max(l, max(max(nw, ne), max(sw, se)));
          vec2 d = vec2((sw + se) - (nw + ne), (ne + se) - (nw + sw)); d /= min(abs(d.x), abs(d.y)) + max((nw + ne + sw + se) * .03, .008); d = clamp(d, -6., 6.);
          vec3 A = .5 * (P(d * -.1667) + P(d * .1667)), B = A * .5 + .25 * (P(d * -.5) + P(d * .5)); float lb = Lu(B); q = lb < mn || lb > mx ? A : B; } }
      if (uHit > .001) { q.r = texture2D(a, uv0 + c * .012 * uHit).r; q.b = texture2D(a, uv0 - c * .012 * uHit).b; }
      q += texture2D(b, uv0).rgb * .055; q *= uE * (1. - r * .42); q *= mix(vec3(1.), vec3(1.10, .97, .82), uWarm); q = tone(q * 1.22); float l = dot(q, vec3(.2126, .7152, .0722)); q = mix(vec3(l), q, 1.13); q = clamp(q, 0., 1.); q = mix(q * 12.92, 1.055 * pow(max(q, 1e-5), vec3(1. / 2.4)) - .055, step(.0031308, q));
      q += (fract(sin(dot(gl_FragCoord.xy + fract(uT) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .016; gl_FragColor = vec4(q * (1. - uFade), 1.); }`, look)

  // --- drawing
  const parts = [], waters = [], cams = {}, plain = new Map(), casters = { still: [], move: [] }, m4 = new THREE.Matrix4(), box = new THREE.Vector3(); for (const k in LV) { const c = new THREE.PerspectiveCamera(); c.matrixAutoUpdate = false; c.matrixWorldAutoUpdate = false; c.userData.k = +k; cams[k] = c }
  const depthOf = m => { let d = plain.get(m); if (!d) { d = new THREE.MeshBasicMaterial({ map: m.alphaTest > 0 ? m.map : null, alphaTest: m.alphaTest > 0 ? .4 : 0, side: m.userData.shadowSide ?? THREE.DoubleSide, colorWrite: false }); plain.set(m, d) } return d }
  // cast: 'still' (drawn once), 'move' (every picture) or nothing
  function add(o, cast, parent = world) { parent.add(o); o.traverse(c => { if (c.isMesh && !c.userData.noShadow && cast) { c.layers.enable(cast === 'still' ? 2 : 3); casters[cast].push(c) } }); if (cast === 'still') stale = true; return o }
  let stale = true
  function shadows(list, layer, s, extra) { if (!list.length) return; const was = list.map(m => m.material); for (const m of list) m.material = Array.isArray(m.material) ? m.material.map(depthOf) : depthOf(m.material)
    s.c.layers.set(layer); s.c.matrixWorldInverse.copy(s.v); s.c.matrixWorld.copy(s.w); renderer.render(world, s.c); if (extra) { s.c.matrixWorldInverse.multiplyMatrices(s.v, extra); s.c.matrixWorld.copy(s.c.matrixWorldInverse).invert(); renderer.render(world, s.c) }
    list.forEach((m, i) => m.material = was[i]) }
  const seen = new THREE.Sphere(new THREE.Vector3(F.x, F.y, F.z), 1.45), fr = new THREE.Frustum()
  const api = { renderer, world, cam, G, S, T, N, F, SUN, up, down, level: LV, look, wet, rev, low, dress, add, parts, waters, casters, sun: sunLight, size, quality: q => { samples = q.samples ?? samples; look.uSoft.value = low || !samples ? 1 : 0 }, get scale() { return scale }, dive: null, focus: S[2].at, levels: [0, -1, 1, 2], stillChanged: () => stale = true,
    load: (l => (l.setMeshoptDecoder(MeshoptDecoder), async u => { if (!import.meta.env.PROD) return l.loadAsync(u); let b = await (await fetch(u.replace(/\.glb$/, '.bin'))).arrayBuffer(); const h = new Uint8Array(b, 0, 2)
      if (h[0] === 31 && h[1] === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); return l.parseAsync(b, '') }))(new GLTFLoader()),
    texture: (u, o = {}) => new THREE.TextureLoader().loadAsync(u).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = low ? 2 : 8; return Object.assign(t, o.set || {}) }),
    draw(t) { G.uT.value = t; renderer.info.reset(); cam.updateMatrixWorld(); world.updateMatrixWorld(); if (rev && !cam.reversedDepth) { cam._reversedDepth = true; cam.updateProjectionMatrix() }
      // shadows
      const P = k => { for (const p of parts) p.level?.(k) }
      if (stale) { stale = false; P(0); renderer.setRenderTarget(S[0].t); renderer.clear(); shadows(casters.still, 2, S[0]); renderer.setRenderTarget(S[4].t); renderer.clear(); shadows(casters.still, 2, S[4]) }
      P(0); for (const i of [1, 2, 3]) { aim(S[i]); renderer.setRenderTarget(S[i].t); renderer.clear(); shadows(casters.move, 3, S[i], i === 1 ? LV[1] : null) }
      // the picture: nearest world first (what it hides is never worked out), everything solid, then the sky, then all the water
      renderer.setRenderTarget(T.main); renderer.clear(); fr.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), THREE.WebGLCoordinateSystem, cam.reversedDepth); const mini = fr.intersectsSphere(seen), D = api.dive, used = api.levels.filter(k => k >= 0 || mini); if (D && D.s < .5) used.push(-2)
      for (const k of used) { const c = cams[k]; c.projectionMatrix.copy(cam.projectionMatrix); c.projectionMatrixInverse.copy(cam.projectionMatrixInverse); c._reversedDepth = cam.reversedDepth; c.matrixWorldInverse.multiplyMatrices(cam.matrixWorldInverse, LV[k]); c.matrixWorld.copy(c.matrixWorldInverse).invert(); c.layers.set(0); box.setFromMatrixPosition(c.matrixWorld); const kk = D && k < 0 ? k + 1 : k; for (const p of parts) { p.look?.(box, kk); p.level?.(kk) } T.main.resolveDepthBuffer = false; const cat = kk === 2 && api.cat?.group, over = cat && cat.visible && Math.hypot(api.cat.pos.x - F.x, api.cat.pos.z - F.z) < .24; if (over) cat.visible = false; renderer.render(world, c); if (over) cat.visible = true }   // the cat above the giant: not while it stands right on top of us, its paw would be the whole sky
      ray.uP.value.copy(cam.projectionMatrixInverse); ray.uW.value.copy(cam.matrixWorld); T.main.resolveDepthBuffer = true; pass(skyMat, T.main)
      let src = T.main; if (T.copy) { const a = renderer.properties; copy(T.main, T.copy); src = T.copy }
      wet.uBack.value = src.texture; wet.uDeep.value = src.depthTexture; wet.uProj.value.copy(cam.projectionMatrix); T.main.resolveDepthBuffer = false
      renderer.setRenderTarget(T.main); for (const k of [2, 1, -2, -1, 0]) { if (!used.includes(k)) continue; cams[k].layers.set(5); renderer.render(world, cams[k]) }
      // glow, colour
      let from = T.main; for (let i = 0; i < 5; i++) { downMat.uniforms.a.value = from.texture; downMat.uniforms.px.value.set(.5 / from.width, .5 / from.height).multiplyScalar(i ? 1.4 : 1); downMat.uniforms.cut.value = i ? 0 : 1.0; pass(downMat, T['b' + i]); from = T['b' + i] }
      for (let i = 4; i > 0; i--) { upMat.uniforms.a.value = T['b' + i].texture; upMat.uniforms.px.value.set(1 / T['b' + i].width, 1 / T['b' + i].height); pass(upMat, T['b' + (i - 1)]) }
      look.a.value = T.main.texture; look.b.value = T.b0.texture; pass(lastMat, null) } }
  function copy(a, b) { renderer.setRenderTarget(b); const p = renderer.properties, fa = p.get(a).__webglFramebuffer, fb = p.get(b).__webglFramebuffer; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fb); gl.blitFramebuffer(0, 0, a.width, a.height, 0, 0, a.width, a.height, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); renderer.setRenderTarget(a) }
  return api
}
