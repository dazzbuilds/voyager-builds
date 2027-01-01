// The sea: the same waves in the picture and in level(), turquoise over pale sand, foam where it is shallow, the sky in it
import * as THREE from 'three'
import { SUN, SUNC, SKYC } from './light.js'
import { SKY } from './range.js'
import { cl, sm, SEA, ROCKS, height } from './coveplan.js'
import { noise } from './cove_kit.js'

// long swell and short chop: direction x, z, length, height
const W = [[.15, 1, 7.5, .032], [-.45, 1, 4.3, .021], [.7, .72, 2.3, .011], [-.9, .25, 1.35, .006], [.3, -1, .8, .003]].map(([x, z, L, a]) => { const l = Math.hypot(x, z), k = 6.2832 / L; return [x / l * k, z / l * k, Math.sqrt(9.81 * k), a] })
const DEEP = -14, X0 = -32, Z0 = -44, SX = 64, SZ = 52, NX = 513, NZ = 417
// for those who only know the water from outside: the ground's prints and drops
export const SEAS = { splash: null, now: null }
export function sea(scene, far, turn, U) {
  const bed = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i / (NX - 1) * SX, z = Z0 + j / (NZ - 1) * SZ; let h = height(x, z); const o = sm(-21, -31, z); h = h * (1 - o) + Math.min(h, -2.2) * o
    // the bright shallows end with the cove: past its arms the bed drops away, before the drawn ground stops, so nobody looks through the water at the land behind it
    h = Math.max(h, -.9); h += (DEEP - h) * sm(-20, -33, z + 7 * (noise(x * .11 + 5, z * .11) - .5))
    for (const [rx, rz, s] of ROCKS) if (rz < -8 && height(rx, rz) + s * .8 > .08) h = Math.max(h, h + (.3 - h) * sm(s * 1.5, s * .55, Math.hypot(x - rx, z - rz)))
    bed[j * NX + i] = h }
  const tex = new THREE.DataTexture(bed, NX, NZ, THREE.RedFormat, THREE.FloatType); tex.internalFormat = 'R32F'; tex.needsUpdate = true; tex.magFilter = tex.minFilter = THREE.NearestFilter
  const bedAt = (x, z) => { const u = cl((x - X0) / SX, 0, 1) * (NX - 1), v = cl((z - Z0) / SZ, 0, 1) * (NZ - 1), i = Math.min(NX - 2, u | 0), j = Math.min(NZ - 2, v | 0), a = u - i, b = v - j, p = j * NX + i; return (bed[p] * (1 - a) + bed[p + 1] * a) * (1 - b) + (bed[p + NX] * (1 - a) + bed[p + NX + 1] * a) * b }
  const rings = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)); let next = 0, now = 0
  const level = (x, z, t = now) => { const damp = .12 + .88 * sm(.02, .7, -bedAt(x, z)); let y = 0; for (const [kx, kz, w, a] of W) y += a * Math.sin(kx * x + kz * z - w * t)
    y = SEA + y * damp + .03 * Math.sin(t * .9 + x * .4)
    for (const r of rings) { const s = t - r.z; if (s < 0 || s > 4) continue; const d = Math.hypot(x - r.x, z - r.y) - (.12 + .8 * s); if (Math.abs(d) < .5) y += r.w * .05 * Math.exp(-d * d * 22 - s * 1.1) * Math.cos(d * 18) } return y }
  const uni = { tSky: far.tSky, tBed: { value: tex }, uT: U.t, uRing: { value: rings }, SUN: { value: SUN }, SUNC: { value: SUNC }, SKYC: { value: SKYC } }
  const wave = W.map(([kx, kz, w, a]) => `y += ${a.toFixed(4)} * sin(${kx.toFixed(5)} * p.x + ${kz.toFixed(5)} * p.y - ${w.toFixed(5)} * uT);`).join(' ')
  const common = `uniform float uT; uniform sampler2D tBed; uniform vec4 uRing[8];
    float bedAt(vec2 p){ vec2 q = clamp((p - vec2(${X0}., ${Z0}.)) / vec2(${SX}., ${SZ}.), 0., 1.) * vec2(${NX - 1}., ${NZ - 1}.); ivec2 i = ivec2(min(floor(q), vec2(${NX - 2}., ${NZ - 2}.))); vec2 f = q - vec2(i); float a = texelFetch(tBed, i, 0).r, b = texelFetch(tBed, i + ivec2(1, 0), 0).r, c = texelFetch(tBed, i + ivec2(0, 1), 0).r, d = texelFetch(tBed, i + ivec2(1, 1), 0).r; float h = mix(mix(a, b, f.x), mix(c, d, f.x), f.y), off = p.y > -1.50 ? length(p - vec2(0., -1.50)) : abs(p.x); return mix(h, ${DEEP}., smoothstep(33., 43., off)); }   // behind the hills there is open water again
    float level(vec2 p){ float y = 0.; ${wave} y = y * (.12 + .88 * smoothstep(.02, .7, -bedAt(p))) + .03 * sin(uT * .9 + p.x * .4);
      for (int i = 0; i < 8; i++) { float s = uT - uRing[i].z; if (s < 0. || s > 4.) continue; float d = distance(p, uRing[i].xy) - (.12 + .8 * s); if (abs(d) < .5) y += uRing[i].w * .05 * exp(-d * d * 22. - s * 1.1) * cos(d * 18.); } return y; }`
  const skyFn = SKY.replace(/\+ \.5 - [\d.]+\)/, `+ .5 - ${turn.toFixed(6)})`)
  const m = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `${common} varying vec3 vW; void main(){ vec3 p = (modelMatrix * vec4(position, 1.)).xyz; float near = step(abs(p.x), 40.) * step(-50., p.z); p.y = near > .5 ? level(p.xz) : 0.; vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `${common} ${skyFn} uniform vec3 SUN, SUNC, SKYC; varying vec3 vW;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.54); } float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vW.xz; float bed = bedAt(p), depth = vW.y - bed; if (depth < -.004) discard; float dist = distance(vW, cameraPosition), e = .06; vec2 g = vec2(level(p + vec2(e, 0.)) - level(p - vec2(e, 0.)), level(p + vec2(0., e)) - level(p - vec2(0., e))) / (2. * e);
        // ripples too small for the net: two sheets of noise drifting across each other
        float fade = 1. / (1. + dist * .035); for (int i = 0; i < 3; i++) { float s = i == 0 ? 2.1 : i == 1 ? 5.3 : .55, a = (i == 0 ? .055 : i == 1 ? .028 : .1) * (i == 1 ? smoothstep(30., 5., dist) : fade); vec2 q = p * s + uT * vec2(i == 1 ? -.7 : .35, i == 2 ? .25 : .55); float c = n2(q); g += vec2(n2(q + vec2(.15, 0.)) - c, n2(q + vec2(0., .15)) - c) / .15 * a * s * .6; }
        vec3 N = normalize(vec3(-g.x, 1., -g.y)), V = normalize(cameraPosition - vW), R = reflect(-V, N); R.y = abs(R.y) + .02; R = normalize(R); float F = .02 + .98 * pow(1. - max(dot(N, V), 0.), 5.);
        vec3 sky = skyAt(R);
        // the cliffs and arms of the cove stand in the water near them
        float shut = max(smoothstep(.35, .0, R.y) * smoothstep(-.2, .7, R.z) * smoothstep(-24., -12., p.y), smoothstep(.3, .0, R.y) * smoothstep(.55, .9, abs(R.x)) * smoothstep(-30., -14., p.y) * .8); sky = mix(sky, vec3(.30, .24, .16) * (.7 + .5 * n2(vec2(R.x * 14., R.y * 30.))), shut * .85);
        float path = depth / max(V.y, .25); vec3 T = exp(-path * vec3(1.35, .34, .30)); vec3 deep = mix(vec3(.012, .30, .27), vec3(.004, .070, .135), smoothstep(.5, 2.4, depth)); vec3 lit = SUNC * max(SUN.y, 0.) * .3183 + SKYC * .9;
        vec3 body = deep * lit * (.75 + .35 * max(dot(N, SUN), 0.)); body += vec3(.01, .12, .09) * max(0., dot(N, normalize(vec3(-SUN.x, .25, -SUN.z)))) * 2.;
        float cover = 1. - smoothstep(0., .9, dot(T, vec3(.2, .45, .35))) ; cover = clamp(cover, 0., 1.); float a = cover + F * (1. - cover); vec3 c = body * cover * (1. - F) + sky * F;
        float spec = pow(max(dot(R, SUN), 0.), 700.); c += SUNC * spec * mix(.10, 6., smoothstep(1.2, 11., dist)) * smoothstep(0., .05, depth) + SUNC * pow(max(dot(R, SUN), 0.), 60.) * .06;
        // caustic net on the sand under thin water
        float c1 = n2(p * 3.3 + uT * vec2(.4, .2)), c2 = n2(p * 3.9 - uT * vec2(.25, .45) + 7.); c += lit * vec3(.6, .9, .8) * pow(1. - abs(c1 - c2), 9.) * .055 * smoothstep(.0, .12, depth) * smoothstep(1.3, .3, depth) * smoothstep(20., 6., dist);
        // foam: a lace at the edge, lines that run in, and a collar round every rock
        float lace = n2(p * 9. + vec2(uT * .3, 0.)) * .5 + n2(p * 23. - vec2(0., uT * .5)) * .3 + n2(p * 2.3 + uT * .15) * .5; float edge = smoothstep(.085, .012, depth) * smoothstep(.34, .72, lace + .25 * smoothstep(.04, 0., depth)); float run = fract(depth * 2.6 + uT * .22 + n2(p * .7) * .8); float line = smoothstep(.16, .0, abs(run - .5)) * smoothstep(.45, .08, depth) * smoothstep(.55, .85, lace); float foam = clamp(edge + line * .8, 0., 1.) * smoothstep(-.004, .006, depth);
        c = mix(c, vec3(.9, .93, .92) * lit * .34, foam); a = mix(a, .96, foam); float thin = smoothstep(0., .025, depth); c *= mix(thin, 1., foam); a *= mix(thin, 1., foam);
        float haze = 1. - exp(-max(dist - 30., 0.) * .0011); c = mix(c, hazeAt(-V) * .9, haze); a = mix(a, 1., haze); gl_FragColor = vec4(c, a); }` })
  const near = new THREE.PlaneGeometry(80, 58, 200, 140).rotateX(-Math.PI / 2).translate(0, 0, -21), add = g => { const s = new THREE.Mesh(g, m); s.frustumCulled = false; s.renderOrder = 1; s.name = 'sea'; scene.add(s); return s }
  add(near)
  // the far water: four great sheets round the near one, out to the horizon
  for (const [x0, x1, z0, z1] of [[-1500, -40, -1500, 1500], [40, 1500, -1500, 1500], [-40, 40, -1500, -50], [-40, 40, 40, 1500]]) add(new THREE.PlaneGeometry(x1 - x0, z1 - z0, 30, 30).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2))
  const splash = SEAS.splash = (x, z, power = 1) => { rings[next].set(x, z, now, Math.min(2.5, power)); next = (next + 1) % 8 }
  return { level, mat: m, step(t) { now = SEAS.now = t }, splash }
}
