// Thrown snow: crumbs that fly like stones, fine grains the air stops at once, a thin veil of powder that stays where it was thrown, and its faint shadow
import * as THREE from 'three'
import { SUN, SUNC } from './light.js'
const R = Math.random, rr = (a, b) => a + (b - a) * R()
const NOISE = 'float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }'
export function spraying(scene, ground, slope, shaded) {
  const NP = 420, NG = 14000, sunU = { value: SUN }, sunC = { value: SUNC }, hero = { value: new THREE.Vector3(0, -1e4, 0) }
  const quad = new THREE.PlaneGeometry(2, 2)
  const inst = (n, names) => { const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); const a = names.map(k => { const q = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q }); g.instanceCount = 0; return { g, a } }
  const add = (geo, mat, order) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = order; scene.add(m); return m }
  // the clouds: a ragged ball, lit like one, brightest when the sun is behind it
  const C = inst(NP, ['aP', 'aQ'])
  add(C.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sun: sunU, sunC, hero },
    vertexShader: 'attribute vec4 aP, aQ; varying vec2 u; varying vec4 q; varying vec3 vR, vU, vW; varying float vD, vG; void main(){ vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float c = cos(aQ.y), s = sin(aQ.y); vR = r; vU = up; u = mat2(c, s, -s, c) * position.xy; q = aQ; vec3 w = aP.xyz + (r * position.x + up * position.y) * aP.w; vW = w; vG = (w.y - aQ.w) / max(aP.w, .01); vec4 v = viewMatrix * vec4(w, 1.); vD = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform vec3 sun, sunC, hero; varying vec2 u; varying vec4 q; varying vec3 vR, vU, vW; varying float vD, vG; ${NOISE}
      void main(){ float n = n2(u * 2.6 + q.x * 17.) * .65 + n2(u * 6.5 + q.x * 31.) * .35, d = length(u) + (n - .5) * .85; float a = smoothstep(.95, .3, d) * (.82 + .3 * n2(u * 7. - q.x * 13.)); a = min(a, 1.) * q.z * smoothstep(1., .65, length(u)); vec3 ch = hero - cameraPosition; float lh = length(ch); ch /= lh; float along = clamp(dot(vW - cameraPosition, ch), 0., lh), off = length(vW - cameraPosition - ch * along); a *= mix(1., mix(.12, 1., smoothstep(.10, .42, off)), step(along, lh - .02));
        a *= smoothstep(.35, 1.2, vD) * mix(.55, 1., smoothstep(.9, 1.6, vD)) * smoothstep(-.2, .5, vG); if (a < .004) discard;
        vec3 fw = normalize(cross(vR, vU)), N = normalize(vR * u.x + vU * u.y + fw * sqrt(max(0., 1. - dot(u, u))) + (vec3(n, n2(u * 4.), 1. - n) - .5) * .5);
        vec3 V = normalize(cameraPosition - vW); float lit = clamp(dot(N, sun) * .55 + .45, 0., 1.), back = pow(max(dot(-V, sun), 0.), 3.);
        float shade = q.y > 50. ? .18 : 1.; vec3 col = vec3(.90, .93, .97) * (sunC / 3.1416 * (lit * .75 + .30 + back * .8) * shade + vec3(.50, .64, .92) * (.75 + .35 * N.y));
        gl_FragColor = vec4(col, a); }` }), 3)
  // their shadows: a soft darkening where the sun is blocked
  const S = inst(NP, ['aP', 'aQ'])
  add(S.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: 'attribute vec4 aP, aQ; varying vec2 u; varying float a; void main(){ u = position.xy; a = aQ.x; vec3 w = aP.xyz + vec3(position.x, 0., position.y) * aP.w; w.y += position.y * aP.w * aQ.y; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: 'varying vec2 u; varying float a; void main(){ float k = smoothstep(1., .1, length(u)) * a; gl_FragColor = vec4(1. - k * vec3(.34, .27, .17), 1.); }', side: THREE.DoubleSide }), 2)
  // grains: each is drawn as the short line it covers while the shutter is open, seen from the moving camera
  const GR = inst(NG, ['aP', 'aV']), camV = { value: new THREE.Vector3() }, px = { value: 800 }, asp = { value: 1.78 }
  add(GR.g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { sun: sunU, sunC, px, asp, camV },
    vertexShader: `attribute vec4 aP, aV; uniform float px, asp; uniform vec3 camV; varying vec2 u; varying float a, k, len;
      void main(){ if (aP.w <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } float shut = .0065; vec3 rel = aV.xyz - camV; vec4 A = viewMatrix * vec4(aP.xyz, 1.), B = viewMatrix * vec4(aP.xyz - rel * shut, 1.); float d = -A.z; if (d < .2) { gl_Position = vec4(2., 2., 2., 1.); return; } B.z = min(B.z, -.15);
        vec4 ca = projectionMatrix * A, cb = projectionMatrix * B; vec2 sa = ca.xy / ca.w * vec2(asp, 1.), sb = cb.xy / cb.w * vec2(asp, 1.), dir = sa - sb; float l = length(dir); dir = l > 1e-5 ? dir / l : vec2(1., 0.); l = min(l, .16);
        float r = aP.w * projectionMatrix[1][1] / d, rr = max(r, 1.5 / px); vec2 mid = sa - dir * l * .5, p = mid + dir * position.x * (l * .5 + rr) + vec2(-dir.y, dir.x) * position.y * rr; u = position.xy; len = (l * .5 + rr) / rr; k = aV.w;
        a = min(1., r / rr) * sqrt(1. / len) * smoothstep(.25, .8, d); gl_Position = vec4(p / vec2(asp, 1.) * ca.w, ca.z, ca.w); }`,
    fragmentShader: 'uniform vec3 sunC; varying vec2 u; varying float a, k, len; void main(){ float x = max(0., abs(u.x) * len - (len - 1.)); float r = length(vec2(x, u.y)); float al = smoothstep(1., .35, r) * smoothstep(1., .3, abs(u.x)) * a * 1.2; if (al < .012) discard; float lit = .45 + .55 * clamp(.55 + u.y * .5, 0., 1.); gl_FragColor = vec4(vec3(.88, .91, .95) * (sunC / 3.1416 * lit * (.75 + .9 * step(.95, k)) * (1. - .75 * step(1.5, k)) + vec3(.42, .54, .80)), al); }' }), 4)

  const clouds = [], G = Array.from({ length: NG }, () => null); let ga = 0
  const cloud = (x, y, z, vx, vy, vz, r0, r1, life, a) => { if (clouds.length >= NP) clouds.shift(); clouds.push({ x, y, z, vx, vy, vz, r0, r1, life, a, t: 0, seed: R(), turn: R() * 6.28, spin: rr(-1.2, 1.2), g: ground(x, z), z0: z, k: slope(z), dark: shaded(z) }) }
  // the air stops a fine grain within a hand's breadth and lets a crumb fly on
  const grain = (x, y, z, vx, vy, vz, r, life) => { G[ga] = { x, y, z, vx, vy, vz, r, life, t: 0, g: ground(x, z), z0: z, k: slope(z), drag: Math.min(9, .016 / r), q: R() * .999 + (shaded(z) ? 1.5 : 0) }; ga = (ga + 1) % NG }
  const order = [], fw = new THREE.Vector3()
  const lastCam = new THREE.Vector3(1e9, 0, 0)
  const step = (dt, cam, height) => { px.value = height; asp.value = cam.aspect; if (dt > 1e-4) { camV.value.subVectors(cam.position, lastCam).divideScalar(dt); if (camV.value.length() > 40) camV.value.set(0, 0, 0); lastCam.copy(cam.position) }
    cam.getWorldDirection(fw); order.length = 0
    for (let i = clouds.length - 1; i >= 0; i--) { const p = clouds[i]; p.t += dt; if (p.t > p.life) { clouds.splice(i, 1); continue } const k = Math.exp(-dt * 4.2); p.vx = p.vx * k + .5 * (1 - k); p.vz *= k; p.vy = p.vy * k - 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const f = p.g + p.k * (p.z - p.z0); if (p.y < f + .02) { p.y = f + .02; p.vy = 0 } p.floor = f; const u = p.t / p.life; p.r = p.r0 + (p.r1 - p.r0) * Math.sqrt(u); p.al = p.a * Math.min(1, p.t / .04) * (1 - u) ** 1.4; p.d = (p.x - cam.position.x) * fw.x + (p.y - cam.position.y) * fw.y + (p.z - cam.position.z) * fw.z; if (p.d > -p.r) order.push(p) }
    order.sort((a, b) => b.d - a.d)
    let n = 0, m = 0; for (const p of order) { C.a[0].setXYZW(n, p.x, p.y, p.z, p.r); C.a[1].setXYZW(n, p.seed, p.dark ? 100 : p.turn + p.spin * p.t, p.al, p.floor); n++
      const h = p.y - p.floor; if (!p.dark && h < 1.4) { const dx = -SUN.x / SUN.y * h, dz = -SUN.z / SUN.y * h; S.a[0].setXYZW(m, p.x + dx, p.floor + p.k * dz + .025, p.z + dz, p.r * (1.1 + h * .4)); S.a[1].setXYZW(m, p.al * (1 - h / 1.5), p.k, 0, 0); m++ } }
    C.g.instanceCount = n; S.g.instanceCount = m; for (const q of [...C.a, ...S.a]) q.needsUpdate = true
    let g = 0; const P = GR.a[0].array, W = GR.a[1].array
    for (let i = 0; i < NG; i++) { const o = G[i]; if (!o) continue; o.t += dt; if (o.t > o.life) { G[i] = null; continue } const k = Math.exp(-dt * o.drag); o.vx *= k; o.vz *= k; o.vy = o.vy * k - 9.81 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; const f = o.g + o.k * (o.z - o.z0) + .004; if (o.y < f) { o.y = f; if (o.r > .004 && o.vy < -1) { o.vy *= -.25; o.vx *= .5; o.vz *= .5 } else { o.vx = o.vy = o.vz = 0; o.life = Math.min(o.life, o.t + .25) } }
      const j = g * 4; P[j] = o.x; P[j + 1] = o.y; P[j + 2] = o.z; P[j + 3] = o.r; W[j] = o.vx; W[j + 1] = o.vy; W[j + 2] = o.vz; W[j + 3] = o.q; g++ }
    GR.g.instanceCount = g; for (const q of GR.a) { q.clearUpdateRanges(); q.addUpdateRange(0, g * 4); q.needsUpdate = true } }
  const keepClear = p => hero.value.copy(p)
  const reset = () => { clouds.length = 0; G.fill(null); C.g.instanceCount = S.g.instanceCount = GR.g.instanceCount = 0 }
  return { cloud, grain, step, reset, keepClear }
}
