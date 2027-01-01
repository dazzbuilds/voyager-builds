// The ground of the cove, drawn from height(): a net that follows the horseshoe, so the terrace edges come out clean; the rock faces are real scanned cliff bent along them
import * as THREE from 'three'
import { PI, cl, sm, rng, Z0, ARM, where, at, STEP, RAMPS, STACKS, ROCKS, GATE, CHUTES, height, slope, trod } from './coveplan.js'
import { std, noise, hash, tile, wrapNoise, models, slim, M4, V3 } from './cove_kit.js'
import { set } from './look.js'
import { one } from './flock.js'
import { wrap } from './rocks.js'
import { TOUCH, DEEP, HIGH, TEX } from './covetouch.js'
import { SUN } from './light.js'

// how far a point is from the snowy gap, across it and into the cliff
export const gap = (x, z) => { const dx = x - GATE.x, dz = z - GATE.z, c = Math.cos(GATE.a), s = Math.sin(GATE.a); return { side: Math.abs(dx * c - dz * s), into: -(dx * s + dz * c) } }
// the ground as drawn: the plan's height, with the gap cut through the far cliff and the ends of the arms let down into the sea
export function seen(x, z) {
  let h = height(x, z); const g = gap(x, z); if (g.into > -1.6 && g.into < 9 && g.side < 2.6) { const w = .85 + .22 * Math.max(0, g.into) * .5 + .25 * noise(x * .8, z * .8), k = sm(w + .5, w, g.side), f = GATE.y + .02 + Math.max(0, g.into - .5) * .12 + .08 * noise(x * 1.7, z * 1.7); if (h > f) h += (f - h) * k }
  // behind the rim the hills fall away to the water, so that nothing ends in the air when seen from high up
  const back = sm(35, 46, where(x, z).d); h += (-3 - h) * back
  const out = sm(-21, -31, z); return h * (1 - out) + Math.min(h, -2.2) * out
}
const steps = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / n)
const inv = u => .5 - Math.sin(Math.asin(1 - 2 * u) / 3)
function rows() {
  const d = [...steps(0, 4, 8), ...steps(4, 7.06, 13)]
  for (let n = 0; n < 3; n++) { const s = STEP[n], w = .24; for (let k = 0; k <= 8; k++) d.push(s.d - w + 2 * w * inv(k / 8)); d.push(...steps(s.d + w + .05, STEP[n + 1].d - (n === 2 ? .9 : .24), n === 2 ? 13 : 10)) }
  for (let k = 0; k <= 15; k++) d.push(17.8 + 1.8 * inv(k / 15)); d.push(...steps(19.8, 24, 6), ...steps(24.4, 34, 6), 34, 37, 41, 46); return d
}
const cols = () => [...steps(-2, -1, 7), ...steps(-1, 0, 24), ...steps(0, 1, 56), ...steps(1, 2, 190), ...steps(2, 3, 56), ...steps(3, 4, 24), ...steps(4, 5, 7), 5]
const place = (t, d) => { const k = sm(2, 5, d); if (!k) return at0(t, d); const a = at(t, d), b = at0(t, d); return [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k] }
const at0 = (t, d) => t < 1 ? [-d, Z0 - ARM + ARM * t] : t < 2 ? [-d * Math.cos((t - 1) * PI), Z0 + d * Math.sin((t - 1) * PI)] : [d, Z0 - ARM * (t - 2)]

// ripples and grain of the sand, and the tracks of webbed feet, as pictures made here
function sandTile() {
  const N = 512, H = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N, v = j / N, bend = wrapNoise(u, v, 4, 3) * 2.2 + wrapNoise(u, v, 9, 4) * .7, amp = sm(.25, .7, wrapNoise(u, v, 3, 9)), r = Math.sin((v * 17 + bend) * 6.2832); H[j * N + i] = amp * (1 - Math.abs(r)) ** 1.6 * 2.2 + wrapNoise(u, v, 24, 1) * 1.6 + wrapNoise(u, v, 64, 2) * .8 + wrapNoise(u, v, 256, 5) * .55 }
  return tile(N, (u, v) => { const i = Math.round(u * N), j = Math.round(v * N), h = (a, b) => H[((b + N) % N) * N + (a + N) % N], nx = (h(i - 1, j) - h(i + 1, j)) * .5, nz = (h(i, j - 1) - h(i, j + 1)) * .5, g = hash(i, j), speck = wrapNoise(u, v, 128, 8), c = g > .985 ? 70 : g < .02 ? 255 : 150 + 80 * speck + 25 * (g - .5); return [128 + cl(nx * 170, -127, 127), 128 + cl(nz * 170, -127, 127), c, 255] })
}
export const PRINTS = { x: -13, z: -10, w: 26, h: 24 }
function printTile() {
  const N = 1536, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }), R = rng(311), sx = N / PRINTS.w, sz = N / PRINTS.h
  x.fillStyle = 'rgb(128,128,128)'; x.fillRect(0, 0, N, N)
  const foot = (px, pz, a, s, side) => { x.save(); x.translate((px - PRINTS.x) * sx, (pz - PRINTS.z) * sz); x.scale(sx, sz); x.rotate(a); x.scale(s, s); x.fillStyle = 'rgba(190,190,190,.55)'; x.beginPath(); x.ellipse(0, .012, .052, .066, 0, 0, 7); x.fill(); x.fillStyle = 'rgba(40,40,40,.62)'; x.beginPath(); x.moveTo(0, -.035); for (const [tx, tz] of [[-.045, .045], [-.02, .024], [0, .062], [.02, .024], [.045, .045]]) x.lineTo(tx + side * .004, tz); x.closePath(); x.fill(); x.lineWidth = .014; x.lineCap = 'round'; x.strokeStyle = 'rgba(30,30,30,.55)'; for (const [tx, tz] of [[-.045, .045], [0, .064], [.045, .045]]) { x.beginPath(); x.moveTo(0, -.02); x.lineTo(tx, tz); x.stroke() } x.restore() }
  for (let n = 0; n < 130; n++) { let px = (R() - .5) * 13, pz = -7 + R() * 14, a = R() * 6.28; if (n < 30) { px = (R() - .5) * 6; pz = R() * 5 - 1 } const len = 8 + R() * 45, s = .75 + R() * .5; for (let i = 0; i < len; i++) { a += (R() - .5) * .35; px += -Math.sin(a) * .11 * s; pz += Math.cos(a) * .11 * s; const side = i % 2 ? 1 : -1; if (height(px, pz) > 1.1 || height(px, pz) < .05) break; foot(px + Math.cos(a) * .045 * side, pz + Math.sin(a) * .045 * side, a + side * .12, s, side) } }
  for (let i = 0; i < 9000; i++) { const px = PRINTS.x + R() * PRINTS.w, pz = PRINTS.z + R() * PRINTS.h, r = (.012 + .05 * R() ** 3) * sx; x.fillStyle = R() < .5 ? 'rgba(60,60,60,.22)' : 'rgba(200,200,200,.2)'; x.beginPath(); x.arc((px - PRINTS.x) * sx, (pz - PRINTS.z) * sz, r, 0, 7); x.fill() }
  // soften all at once: a filter on every stamp takes minutes
  const o = document.createElement('canvas'); o.width = o.height = N; const y = o.getContext('2d'); y.filter = 'blur(1.6px)'; y.drawImage(c, 0, 0); return o
}

// a small picture of chance numbers: one look into it replaces four sines
const NOISE = (() => { const n = 256, d = new Uint8Array(n * n); let a = 7; for (let i = 0; i < d.length; i++) { a = Math.imul(a ^ a >>> 15, a | 1); a ^= a + Math.imul(a ^ a >>> 7, a | 61); a = a + 0x6D2B79F5 | 0; d[i] = (a ^ a >>> 14) & 255 } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t })()

// one sandstone for the walls, the scanned cliff and every loose rock: grey-buff layers, dark cracks, a breath of orange, wet and dark at the water
const STONE = `uniform sampler2D tR, tRn, tN; float h2(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.54); } float n2(vec2 p){ vec2 i = floor(p), f = p - i; return textureLod(tN, (i + f * f * (3. - 2. * f) + .5) / 256., 0.).r; }
  vec3 stoneAt(vec3 p, vec3 wn, out vec3 bump){ vec3 w = pow(abs(wn), vec3(4.)); w /= w.x + w.y + w.z; vec3 a = p / 1.5; vec3 r = vec3(0.); if (w.x > .004) r += texture2D(tR, a.zy).rgb * w.x; if (w.y > .004) r += texture2D(tR, a.xz).rgb * w.y; if (w.z > .004) r += texture2D(tR, a.xy).rgb * w.z;
    float warp = n2(p.xz * .8) * .35 + n2(p.xz * 3.1) * .08, y = p.y + warp + p.x * .03, l1 = n2(vec2(y * 4.3, .5)), l2 = n2(vec2(y * 14., 7.5)), big = n2(p.xz * .33 + p.y * .2);
    vec3 c = mix(vec3(.155, .135, .112), vec3(.385, .33, .25), l1 * .65 + l2 * .35); c = mix(c, c * vec3(1.18, .98, .8), smoothstep(.55, .85, big)); c = mix(c, vec3(.27, .255, .235), smoothstep(.55, .8, n2(p.xz * .9 + 9. + p.y)) * .7);
    c *= clamp(dot(r, vec3(.333)) / .2, .4, 1.8);
    float seam = smoothstep(.09, .0, abs(fract(y * 2.7 + n2(p.xz * 2.) * .5) - .5)) * step(.35, n2(vec2(y * 2.7, p.x * .7 + p.z * .7))); float crack = smoothstep(.045, .0, abs(n2(vec2((p.x + p.z) * 2.6 + warp * 3., p.y * .55)) - .5)) * step(.45, n2(p.xz * 1.3 + 4.)); c *= 1. - .55 * max(seam * .8, crack);
    vec3 nx = texture2D(tRn, a.zy).xyz * 2. - 1., nz = texture2D(tRn, a.xy).xyz * 2. - 1.; bump = (vec3(0., nx.y, nx.x) * w.x + vec3(nz.x, nz.y, 0.) * w.z) * 1.3;
    c = mix(c, c * vec3(.4, .4, .36), smoothstep(.5, .12, p.y)); return c; }
`

export async function ground(scene, B, C, U) {
  const [grassT, pathT, rockT, snowT, low] = await Promise.all([set('aerial_grass_rock'), set('grass_path_2'), set('rock_face'), set('snow_02'), one('cliff_low')])
  const tex = (c, rep = true) => { const t = new THREE.CanvasTexture(c); t.flipY = false; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t }, sand = tex(sandTile()), prints = tex(printTile(), false)
  const gm = std({ color: 0xffffff, roughness: 1 })
  gm.onBeforeCompile = s => { Object.assign(s.uniforms, { tS: { value: sand }, tF: { value: prints }, tG: { value: grassT.map }, tP: { value: pathT.map }, tPn: { value: pathT.normalMap }, tR: { value: rockT.map }, tRn: { value: rockT.normalMap }, tN: { value: NOISE }, tW: { value: snowT.map }, uT: U.t, tH: TOUCH.tH, uH: TOUCH.uH, uSunH: { value: SUN } })
    s.vertexShader = 'attribute vec4 mixw; varying vec4 vMix; varying vec3 vW, vN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vMix = mixw; vW = position; vN = normal;')
    s.fragmentShader = `uniform sampler2D tS, tF, tG, tP, tPn, tW, tH; uniform vec4 uH; uniform vec3 uSunH; uniform float uT; varying vec4 vMix; varying vec3 vW, vN; float gWet = 0., gRough = .95; vec3 gBump = vec3(0.);
      // the fresh prints as a height in metres: hollow from red, the pushed-up rim from green
      float hAt(vec2 u){ vec2 c = textureLod(tH, u, 0.).rg; return c.g * ${HIGH.toFixed(4)} * (1. - smoothstep(0., .1, c.r)) - c.r * ${DEEP.toFixed(4)}; }
      ${STONE}` + s.fragmentShader.replace('#include <map_fragment>', `
      { vec2 p = vW.xz; float y = vW.y, dist = distance(vW, cameraPosition), big = n2(p * .45) * .6 + n2(p * 1.3) * .4, fine = n2(p * 7.3); vec3 wn = normalize(vN);
        float rk = smoothstep(.83, .62, wn.y + (n2(p * 3.1 + y) - .5) * .22); vec3 gc2 = texture2D(tG, p / .9 + .5).rgb; float tg = smoothstep(.3, .7, vMix.y + (gc2.g - .15) * 1.2 + (big - .5) * .35); vec3 col = vec3(.5), pert = vec3(0.); vec2 sl = vec2(0.);
        // sand
        if (rk < .998 && tg < .998) { vec2 q = mat2(.94, -.34, .34, .94) * p; vec4 s1 = texture2D(tS, q / 1.9), s2 = texture2D(tS, p / .43 + .37); col = mix(vec3(.50, .355, .20), vec3(.64, .485, .30), big) * (.72 + .48 * s1.b) * (.86 + .24 * s2.b); sl = (s1.xy * 2. - 1.) * mat2(.94, -.34, .34, .94) * .75 + (s2.xy * 2. - 1.) * .45 * smoothstep(9., 3., dist);
        vec2 fu = (p - vec2(${PRINTS.x}., ${PRINTS.z}.)) / vec2(${PRINTS.w}., ${PRINTS.h}.); if (fu.x > 0. && fu.x < 1. && fu.y > 0. && fu.y < 1.) { vec2 e = vec2(.014 / ${PRINTS.w}., 0.), e2 = vec2(0., .014 / ${PRINTS.h}.); float f0 = texture2D(tF, fu).r; sl += vec2(texture2D(tF, fu - e).r - texture2D(tF, fu + e).r, texture2D(tF, fu - e2).r - texture2D(tF, fu + e2).r) * 4.5; col *= .3 + 1.4 * f0; }
        if (dist < 14.) { vec2 k = p * 5.5; float c0 = n2(k) + .5 * n2(k * 2.3); vec2 gr = vec2(n2(k + vec2(.2, 0.)) + .5 * n2(k * 2.3 + vec2(.46, 0.)) - c0, n2(k + vec2(0., .2)) + .5 * n2(k * 2.3 + vec2(0., .46)) - c0); float tr = .25 + .75 * max(vMix.x, smoothstep(.45, .7, n2(p * .8 + 5.))); sl -= gr * 1.1 * tr * smoothstep(14., 4., dist); col *= 1. - .14 * tr * smoothstep(.75, .35, c0); }
        pert = vec3(sl.x, 0., sl.y); }
        // grass, earth and worn paths on the terraces
        if (rk < .998 && (tg > .002 || vMix.x > .004)) { vec3 gc = texture2D(tG, p / 3.1).rgb; vec3 green = gc * vec3(1.02, 1.1, .7) * (.75 + 1.2 * gc2.g) * mix(vec3(1.), vec3(1.5, 1.2, .8), smoothstep(.45, .75, n2(p * .7 + 3.)));
        vec3 pc = texture2D(tP, p / 1.7).rgb; vec3 earth = pc * vec3(1.75, 1.4, 1.02) * (.8 + .5 * big); float worn = smoothstep(.12, .8, vMix.x + (pc.g - .14) * 2.2 + (fine - .5) * .25); vec3 land = mix(green, earth, max(worn, smoothstep(.62, .8, n2(p * 1.9 + 9.)) * .8));
        col = mix(col, land, tg); vec3 tn = texture2D(tPn, p / 1.7).xyz * 2. - 1.; pert = mix(pert, vec3(tn.x, 0., -tn.y) * 1.1, tg);
        col = mix(col, mix(col, earth * 1.5, .6), vMix.x * (1. - tg) * .25); }
        // bare rock where it is steep, laid on from three sides
        if (rk > .002) { vec3 rp; vec3 r = stoneAt(vW, wn, rp); col = mix(col, r, rk); pert = mix(pert, rp, rk); }
        // snow in the gap
        float sn = smoothstep(.35, .75, vMix.z + (n2(p * 2.7) - .5) * .5 - rk * .55); if (sn > 0.) { col = mix(col, texture2D(tW, p / 1.7).rgb * vec3(1.0, 1.08, 1.22), sn); pert *= 1. - .7 * sn; }
        // the wet edge, breathing with the swell, and small glints
        float swash = .085 + .045 * sin(uT * .9 + p.x * .4) + .03 * sin(uT * .53 + p.x * 1.1 + 2.) + (n2(p * 4.) - .5) * .035; gWet = smoothstep(swash + .07, swash - .02, y) * (1. - tg); col *= mix(vec3(1.), vec3(.56, .53, .50), gWet); gRough = mix(.94, .12, gWet * smoothstep(swash + .03, swash - .06, y)); gRough = mix(gRough, .55, sn);
        col *= 1. + .9 * step(.992, h2(floor(p * 260.))) * (1. - tg) * smoothstep(4., 1., dist);
        pert *= 1. - gWet * .7;
        // fresh prints: one look settles most points; only in and beside a print the slope, a step of depth and its own shadow are worked out
        vec2 hu = (p - uH.xy) / uH.z + .5;
        if (uH.w > .5 && rk < .9 && dist < 9. && abs(hu.x - .5) < .49 && abs(hu.y - .5) < .49) {
          // ragged by grains, more in dry sand than in wet
          hu += (vec2(n2(p * 190.), n2(p * 190. + 31.)) - .5) * (.0045 * (1. - gWet * .7)) / uH.z;
          vec2 c0 = textureLod(tH, hu, 0.).rg; if (c0.r + c0.g > .006) {
            vec3 V = normalize(cameraPosition - vW); float h0 = hAt(hu); vec2 u = hu + V.xz / max(V.y, .35) * h0 / uH.z; float h = hAt(u), far = smoothstep(9., 5., dist), e = 1.3 / ${TEX}.; float d = e * uH.z;
            vec2 g = vec2(hAt(u + vec2(e, 0.)) - hAt(u - vec2(e, 0.)), hAt(u + vec2(0., e)) - hAt(u - vec2(0., e))) / (2. * d);
            float hollow = smoothstep(0., .0055, -h) * far, loose = 1. - .55 * tg;
            pert *= 1. - .6 * hollow; pert -= vec3(g.x, 0., g.y) * 1.2 * far * loose;
            vec2 sd = normalize(uSunH.xz) / uH.z; float tn = uSunH.y / length(uSunH.xz), over = max(hAt(u + sd * .008) - h - .008 * tn * .55, hAt(u + sd * .02) - h - .02 * tn * .55);
            float shade = smoothstep(0., .0022, over) * far;
            col *= 1. - shade * .38; col *= 1. - hollow * mix(.23, .36, gWet) * loose; col *= 1. + .14 * smoothstep(.0004, .003, h) * far * (1. - gWet); col *= 1. - tg * .3 * smoothstep(0., .0018, -h) * far;
            gRough = mix(gRough, .2, gWet * hollow * .6); } }
        col *= mix(.55, 1., smoothstep(0., 1., vMix.w)); gBump = pert; diffuseColor.rgb = col; }`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gBump, 0.)).xyz);') }
  // the net
  const T = cols(), D = rows(), nt = T.length, nd = D.length, pos = new Float32Array(nt * nd * 3), mixw = new Float32Array(nt * nd * 4), ix = []
  const nearStack = (x, z) => STACKS.find(q => Math.hypot(x - q.x, z - q.z) < q.r + .55)
  for (let i = 0; i < nt; i++) for (let j = 0; j < nd; j++) { let [x, z] = place(T[i], D[j]), y = seen(x, z); const q = nearStack(x, z); if (q) { const a = Math.atan2(x - q.x, z - q.z), r = q.r + .62; y = Math.min(y, seen(q.x + Math.sin(a) * r, q.z + Math.cos(a) * r)) }
    const e = .1, gx = (seen(x + e, z) - seen(x - e, z)) / (2 * e), gz = (seen(x, z + e) - seen(x, z - e)) / (2 * e), sl = Math.hypot(gx, gz), d = where(x, z).d, gp = gap(x, z), beach = y < 1.15 && d < 9
    // steep faces get ledges and hollows
    const steep = q ? 0 : sm(1.2, 3, sl); let foot = 1; if (steep) { const lay = noise((y + .3 * noise(x, z)) * 4.6, 7.7) - .5, lump = noise(x * 1.9, y * 2.6, z * 1.9) - .5 + .5 * (noise(x * 4.3, y * 5, z * 4.3) - .5), k = (lay * .24 + lump * .34) * steep; x -= gx / sl * k; z -= gz / sl * k; y += lump * .08 * steep }
    if (!steep && d > 6.5) for (let n = 0; n < 4; n++) { const u = d - STEP[n].d; if (u > -1.2 && u < -.2) foot = Math.min(foot, .45 + .55 * sm(-.25, -.9, u)) }
    pos.set([x, y, z], (i * nd + j) * 3); const snow = Math.max(sm(2.3, .9, gp.side) * sm(-1.6, .2, gp.into) * sm(9, 7, gp.into), 0)
    mixw.set([trod(x, z), beach ? sm(7.0, 7.6, d + .6 * (noise(x * 2, z * 2) - .5)) : sm(.55, 1.5, y), snow, steep ? .5 + .5 * sm(0, .5, noise(y * 6, x + z)) : foot], (i * nd + j) * 4) }
  for (let i = 0; i < nt - 1; i++) for (let j = 0; j < nd - 1; j++) { const a = i * nd + j, b = a + nd; ix.push(a, b, a + 1, a + 1, b, b + 1) }
  const net = (pos, mixw, ix) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('mixw', new THREE.BufferAttribute(mixw, 4)); g.setIndex(ix); g.computeVertexNormals(); const n = g.attributes.normal; let up = 0; for (let i = 0; i < n.count; i += 97) up += n.getY(i); if (up < 0) { for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t } g.setIndex(ix); g.computeVertexNormals() } return g }
  // cut into parts, so that what is behind you is not drawn
  const whole = net(pos, mixw, ix), idx = whole.index.array, parts = 3, per = Math.ceil((nt - 1) / parts) * (nd - 1) * 6
  for (let p = 0; p < parts; p++) { // only the walls of the terraces throw shadows: flat ground has nothing to throw them on
    const steep = [], flat = [], P = whole.attributes.position, N = whole.attributes.normal; for (let i = p * per; i < Math.min(idx.length, (p + 1) * per); i += 3) { const a = idx[i], b = idx[i + 1], c = idx[i + 2], to = Math.min(N.getY(a), N.getY(b), N.getY(c)) < .75 && P.getY(a) > .3 && Math.hypot(P.getX(a), P.getZ(a)) < 27 ? steep : flat; to.push(a, b, c) }
    for (const [list, cast] of [[steep, true], [flat, false]]) { if (!list.length) continue; const q = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'mixw']) q.setAttribute(k, whole.attributes[k]); q.setIndex(list); const box = new THREE.Box3(), v = V3(); for (const i of list) box.expandByPoint(v.fromBufferAttribute(P, i)); q.boundingBox = box; q.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); const m = new THREE.Mesh(q, gm); m.receiveShadow = true; m.castShadow = cast; m.name = 'ground'; m.renderOrder = 1; scene.add(m) } }
  // the pillars of rock get their own round net, fine at the edge
  for (const s of STACKS) { const na = 72, R = [0, .4, .7, s.r - .5, s.r - .3, s.r - .17, s.r - .09, s.r - .02, s.r + .05, s.r + .12, s.r + .2, s.r + .32, s.r + .5, s.r + .66], p = [], w = [], f = []
    for (let i = 0; i <= na; i++) for (let j = 0; j < R.length; j++) { const a = i / na * 6.2832, x = s.x + Math.sin(a) * R[j], z = s.z + Math.cos(a) * R[j], y = seen(x, z) - (j === R.length - 1 ? .08 : 0); p.push(x, y, z); w.push(0, sm(s.top - .5, s.top - .05, y) * .6, 0, 1) }
    for (let i = 0; i < na; i++) for (let j = 0; j < R.length - 1; j++) { const a = i * R.length + j, b = a + R.length; f.push(a, a + 1, b, a + 1, b + 1, b) }
    const m = new THREE.Mesh(net(new Float32Array(p), new Float32Array(w), f), gm); m.receiveShadow = m.castShadow = true; scene.add(m) }

  // ---- the rock: the scanned cliff, coloured as the same sandstone
  const dress = (m, keep) => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { tR: { value: rockT.map }, tRn: { value: rockT.normalMap }, tN: { value: NOISE } }); s.vertexShader = 'varying vec3 vWp, vWn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 wp = vec4(transformed, 1.); vec3 wm = objectNormal;\n#ifdef USE_INSTANCING\n wp = instanceMatrix * wp; wm = mat3(instanceMatrix) * wm;\n#endif\n#ifdef USE_BATCHING\n wp = batchingMatrix * wp; wm = mat3(batchingMatrix) * wm;\n#endif\n vWp = (modelMatrix * wp).xyz; vWn = mat3(modelMatrix) * wm; }')
    s.fragmentShader = 'varying vec3 vWp, vWn; vec3 gB = vec3(0.);\n' + STONE + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n { vec3 wn = normalize(vWn); if (!gl_FrontFacing) wn = -wn; vec3 c = stoneAt(vWp, wn, gB); float l = dot(diffuseColor.rgb, vec3(.333)); ${keep ? 'c *= mix(1., clamp(l / .16, .45, 1.6), .6);' : ''} c = mix(c, c * vec3(.85, .95, .6), smoothstep(.65, .92, wn.y) * n2(vWp.xz * 3.) * .9); diffuseColor.rgb = c * vec3(1.) ; }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gB, 0.)).xyz);') }; m.customProgramCacheKey = () => 'stone' + keep; return m }
  const rock = dress(low.mat, true); rock.metalness = 0; rock.metalnessMap = null; rock.color.set(1, 1, 1); rock.side = THREE.DoubleSide; for (const t of [rock.map, rock.normalMap, rock.roughnessMap]) if (t) t.anisotropy = 8
  const loose = dress(std({ roughness: .93 }), false)
  const scan = slim(low.geo, 5600), src = low.geo.attributes.position.array, uvA = low.geo.attributes.uv, I = scan.index.array, quarters = new Map()
  // where the face of the scan stands, metre by metre
  const bins = new Array(43).fill(-9); for (let i = 0; i < src.length; i += 3) if (src[i + 1] > .5 && src[i + 1] < 7) { const k = cl(Math.round(src[i] + 21), 0, 42); bins[k] = Math.max(bins[k], src[i + 2]) } const front = x => { const u = cl(x + 21, 0, 41.99), k = u | 0; return bins[k] + (bins[k + 1] - bins[k]) * (u - k) }
  // one piece of the scan, from scan x0 to x1, laid along the horseshoe from t0 to t1 on step n
  const face = (n, t0, t1, x0, x1, flip, deep) => { const P = new Map(), pos = [], uv = [], ix = [], col = new Map(), R = rng(n * 97 + Math.floor((t0 + 3) * 131)), lean = .03 + .06 * R(), column = t => { const k = Math.round(t * 400); let c = col.get(k); if (!c) { const s = STEP[n], w = n === 3 ? 1.1 : .5, a = at(t, s.d + w), b = at(t, s.d - w); col.set(k, c = { top: seen(...a), low: seen(...b), x: at(t, s.d)[0], z: at(t, s.d)[1] }) } return c }
    const vert = v => { let q = P.get(v); if (q !== undefined) return q; const x = src[v * 3], y = src[v * 3 + 1], z = src[v * 3 + 2]; if (x < x0 - .4 || x > x1 + .4) { P.set(v, -1); return -1 } let u = cl((x - x0) / (x1 - x0), 0, 1); if (flip) u = 1 - u; const t = t0 + (t1 - t0) * u, c = column(t), h = c.top - c.low, v01 = y / 7.6, yy = Math.min(c.top - .035, c.low - .12 + (h + .14) * v01)
      let r = (z - front(x)) * deep; if (r < 0) r = -.55 * (1 - Math.exp(r / .55)); const out = r + .05; const w = n === 3 ? .9 : .24, d = STEP[n].d + w * .7 * (cl(v01, 0, 1) * 2 - 1) - out - lean * (1 - v01) - (n === 3 ? .15 : .05), [px, pz] = at(t, d); q = pos.length / 3; pos.push(px, yy, pz); uv.push(uvA.getX(v), uvA.getY(v)); P.set(v, q); return q }
    for (let i = 0; i < I.length; i += 3) { const a = vert(I[i]), b = vert(I[i + 1]), c = vert(I[i + 2]); if (a < 0 || b < 0 || c < 0) continue; const mx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, mz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3, g = gap(mx, mz)
      if (RAMPS.some(r => r.n === n && [a, b, c, -1].some(v => Math.hypot((v < 0 ? mx : pos[v * 3]) - r.x, (v < 0 ? mz : pos[v * 3 + 2]) - r.z) < r.w + .3)) || (n > 2 && g.side < 1.6 && g.into > -2) || height(...at(t0 + (t1 - t0) * .5, STEP[n].d + 1)) - height(...at(t0 + (t1 - t0) * .5, STEP[n].d - 1)) < .4) continue
      flip ? ix.push(a, c, b) : ix.push(a, b, c) }
    if (!ix.length) return; const key = `${pos[0] > 0} ${pos[2] > 2}`, Q = quarters.get(key) || quarters.set(key, { pos: [], uv: [], ix: [] }).get(key), base = Q.pos.length / 3, used = new Map(); for (const v of ix) { let w = used.get(v); if (w === undefined) { used.set(v, w = base + used.size); Q.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); Q.uv.push(uv[v * 2], uv[v * 2 + 1]) } Q.ix.push(w) } }
  const R = rng(19)
  STEP.forEach((s, n) => { const hi = s.h - (n ? STEP[n - 1].h : .7); let t = -.55; while (t < 3.55) { const perT = t < .95 || t > 2.02 ? ARM : PI * s.d, len = Math.min(3.55 - t, (n === 3 ? 13 : n === 0 ? 5.5 : 6.5) * (.8 + .4 * R()) / perT), sl = len * perT, span = cl(sl / (hi / 7.6 * (n === 3 ? 1.25 : 1.5)), 9, 30), x0 = -20 + R() * (40 - span); face(n, t, t + len * 1.04, x0, x0 + span, R() < .5, cl(hi / 7.6, .16, .55)); t += len } })
  for (const Q of quarters.values()) { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(Q.pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(Q.uv, 2)); geo.setIndex(Q.ix); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, rock); m.receiveShadow = true; m.name = 'cliff'; m.renderOrder = 1; scene.add(m) }
  for (const [k, s] of STACKS.entries()) { const sc = (s.top + .9) / 7.6, { P, I: ix } = wrap(src, I, { x: s.x, z: s.z, top: s.top - .06, rx: s.r - .12, rz: s.r - .12, s: sc, from: -19 + k * 9, to: -19 + k * 9 + Math.min(22, 6.28 * s.r / sc * .8), open: 6.3 }); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', uvA); geo.setIndex(ix); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, rock); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; scene.add(m) }
  // ---- loose rock: at the foot of the walls, along their lips, the named rocks, the headlands and the sea
  const [mossM, mossL, boulM, boulL] = await Promise.all(['moss_m', 'moss_l', 'boulder_m', 'boulder_l'].map(models)); const stone = [...[0, 3].map(i => ({ m: { geo: slim(mossM[i].geo, 260) }, l: { geo: slim(mossL[i].geo, 90) } })), { m: { geo: slim(boulM[0].geo, 420) }, l: { geo: boulL[0].geo } }]
  for (const s of stone) { s.m.geo.computeBoundingBox(); const b = s.m.geo.boundingBox; s.w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z); s.h = b.max.y - b.min.y; s.list = [] }
  const lay = (k, x, y, z, w, ry, sy = 1, tone = 1) => { const s = stone[k], f = w / s.w; s.list.push({ m: M4(x, y, z, ry, (R() - .5) * .3, (R() - .5) * .3, [f, f * sy, f]), c: new THREE.Color().setScalar(tone * (.9 + .2 * R())) }) }
  const pick = () => R() * stone.length | 0
  STEP.forEach((s, n) => { for (let t = -.7; t < 3.7;) { const perT = t < 1 || t > 2 ? ARM : PI * s.d; t += (.65 + R() * 1.05) / perT; if (RAMPS.some(r => r.n === n && Math.abs(r.t - t) * perT < r.w + .5) || CHUTES.some(c => { const [x, z] = at(t, s.d); return Math.hypot(c.x - x, c.z - z) < 1.6 })) continue
    { const [x, z] = at(t, s.d - .28 - R() * .2), g = gap(x, z), w = .16 + .55 * R() ** 2.5; if (!(n > 2 && g.side < 1.5)) lay(pick(), x, seen(x, z) - w * .2, z, w, R() * 6, .55 + .3 * R()) }
    if (R() < .7) { const [x, z] = at(t + .2 / perT, s.d + (n === 3 ? 1.1 : .28) + R() * .12), w = .2 + .42 * R() ** 2, g = gap(x, z); if (!(n > 2 && g.side < 1.5)) lay(pick(), x, seen(x, z) - w * (n === 3 ? .25 : .34), z, w, R() * 6, .5 + .3 * R()) } } })
  for (const [x, z, s] of ROCKS) { const k = s < .5 ? (R() * 2 | 0) : 2; lay(k, x, height(x, z) - .12 * s, z, s * 2.05, R() * 6, Math.min(1.5, s * .95 / (stone[k].h * s * 2.05 / stone[k].w))); for (let i = 0; i < 4; i++) { const a = R() * 6.28, q = s * (.9 + .5 * R()), w = s * (.3 + .45 * R()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; lay(pick(), px, height(px, pz) - w * .2, pz, w, R() * 6, .8) } }
  // headlands where the arms run out, and skerries further off
  for (let i = 0; i < 70; i++) { const side = i % 2 ? 1 : -1, z = -13 - R() * 13, x = side * (9.5 + R() ** .7 * 15), w = 1 + 4.5 * R() ** 2; lay(R() < .5 ? 2 : pick(), x, Math.max(-1.6, seen(x, z)) - w * .28, z, w, R() * 6, .6 + .7 * R(), .9) }
  for (const [x, z, w, h] of [[-17, -34, 7, 1.4], [-13, -38, 4, 1], [19, -44, 9, 1.7], [24, -39, 5, 1.2], [6, -60, 6, .8], [-33, -55, 12, 1.5]]) { lay(2, x, -.8, z, w, R() * 6, h, .8); for (let i = 0; i < 6; i++) lay(pick(), x + (R() - .5) * w * 1.3, -.4, z + (R() - .5) * w, w * (.2 + .4 * R()), R() * 6, 1, .8) }
  // small rocks high on the far slope, so the sky line is broken
  for (let i = 0; i < 90; i++) { const t = -.8 + R() * 4.6, d = 19.6 + R() ** 2 * 13, [x, z] = at(t, d), w = .5 + 3 * R() ** 2.5, g = gap(x, z); if (g.side < 2.5 && g.into < 9) continue; lay(pick(), x, seen(x, z) - w * .3, z, w, R() * 6, .6 + .6 * R()) }
  // only stones big enough to matter throw shadows; pebbly ones are gone at a distance
  for (const s of stone) { const wide = it => Math.hypot(it.m.elements[0], it.m.elements[1], it.m.elements[2]) * s.w; C.add(s.m.geo, loose, s.list.filter(it => wide(it) > .5), { shade: true, far: s.l.geo, swap: 6 }); C.add(s.m.geo, loose, s.list.filter(it => wide(it) <= .5), { reach: 14, far: s.l.geo, swap: 5 }) }
  return { rock, grain: rockT, sand, mat: gm }
}
