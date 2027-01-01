import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { HEAD } from '../core/shared'
import { CELLS, FLAT, FLAT_CELLS, HIGH, LOW, MID, SIZE, TOUCH, touchUniforms as U, uJet } from './glsl'
/* The springs. Each cell of 9.4 cm holds how far a plant that stands there is pushed aside, in four layers: light things below LOW, below MID, below HIGH, and heavy things (branches, young stems).
   One step per picture: exact solution of the damped swing (energy can only fall), then every body pushes what lies inside it out to its surface and gives it its own speed; so a leaf is carried in front of a leg, slips off sideways, swings back past its place and settles.
   Bodies come as flat pieces, one per layer they reach, sorted into 64 tiles, so a cell only asks the few bodies near it. */
/** swings per second and damping (share of the critical one) of the four layers. PROVISIONAL, docs/research/touch.md */
export const SPRINGS = [{ hz: 1.7, damp: .11, most: .55 }, { hz: 1.9, damp: .11, most: .60 }, { hz: 1.2, damp: .11, most: .90 }, { hz: .75, damp: .12, most: .60 }]
export const MOST = 640
/** ax, az, bx, bz, radius, layer 0..3, speed x, speed z */
export class Pieces { d = new Float32Array(MOST * 8); n = 0; clear() { this.n = 0 } add(ax: number, az: number, bx: number, bz: number, r: number, layer: number, vx: number, vz: number) { if (this.n >= MOST) return; const o = this.n++ * 8, d = this.d; d[o] = ax; d[o + 1] = az; d[o + 2] = bx; d[o + 3] = bz; d[o + 4] = r; d[o + 5] = layer; d[o + 6] = vx; d[o + 7] = vz } }
const TILES = 8, LIST = 2048, STAMPS = 1200, KEPT = 6000
export function createField(ctx: Ctx) {
  const R = ctx.renderer, gl = R.getContext() as WebGL2RenderingContext, heavy = (gl.getParameter(gl.MAX_DRAW_BUFFERS) as number) >= 5, count = heavy ? 5 : 4, mark = (k: string) => (ctx.frame as any).timer?.mark(k)
  const make = () => { const t = new THREE.WebGLRenderTarget(CELLS, CELLS, { count, type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }); return t }
  let now = make(), next = make(); const was = new THREE.Vector2(1e6, 1e6), mid = U.uTouchMid.value as THREE.Vector4
  // tiles: x, y, first piece, number of pieces
  const tiles = new Float32Array(TILES * TILES * 4), tb = new THREE.InstancedBufferAttribute(tiles, 4); tb.setUsage(THREE.DynamicDrawUsage); const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iT', tb); g.instanceCount = TILES * TILES
  const list = new Float32Array(LIST * 8), lt = new THREE.DataTexture(list, 256, LIST * 2 / 256, THREE.RGBAFormat, THREE.FloatType); lt.needsUpdate = true
  const k = [0, 1, 2, 3].map(() => new THREE.Vector4), own: Record<string, THREE.IUniform> = { uA: { value: null }, uB: { value: null }, uV: { value: null }, uW: { value: null }, uC: { value: null }, uList: { value: lt }, uK: { value: k }, uWas: { value: was }, uDt: { value: 0 }, uMost: { value: new THREE.Vector4(...SPRINGS.map(s => s.most)) }, uFlatten: { value: 1 }, ...uJet }
  const step = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: Object.assign(Object.create(ctx.shared), { uTouchMid: U.uTouchMid, uTouchT: U.uTouchT, uShake: U.uShake, uShakeBy: U.uShakeBy, uShakes: U.uShakes, uTouchA: { value: null }, uTouchB: { value: null }, uTouchC: { value: null } }, own), defines: heavy ? { HEAVY: '' } : {},
    vertexShader: `${HEAD}in vec3 position; in vec4 iT; flat out ivec2 vT; void main(){ vT = ivec2(iT.zw); gl_Position = vec4((iT.xy + position.xy) / ${TILES}. * 2. - 1., 0., 1.); }`,
    fragmentShader: `${HEAD}${TOUCH}
uniform highp sampler2D uA, uB, uV, uW, uC, uList; uniform vec4 uK[4], uMost, uJetA; uniform vec3 uJetB; uniform vec2 uWas; uniform float uDt; flat in ivec2 vT;
layout(location = 0) out vec4 oA; layout(location = 1) out vec4 oB; layout(location = 2) out vec4 oV; layout(location = 3) out vec4 oW;
#ifdef HEAVY
layout(location = 4) out vec4 oC;
#endif
vec2 tileOf(vec2 w, vec2 m){ return floor((m - w) / ${SIZE}. + .5); }
void main(){
  ivec2 i = ivec2(gl_FragCoord.xy); vec2 w = gl_FragCoord.xy * ${(SIZE / CELLS).toFixed(6)}, n0 = tileOf(w, uTouchMid.xy), x = w + n0 * ${SIZE}.; bool fresh = any(notEqual(n0, tileOf(w, uWas)));
  vec4 a = texelFetch(uA, i, 0), b = texelFetch(uB, i, 0), v = texelFetch(uV, i, 0), q = texelFetch(uW, i, 0), c = vec4(0.);
#ifdef HEAVY
  c = texelFetch(uC, i, 0);
#endif
  if (fresh) { a = b = v = q = c = vec4(0.); }
  // what is trampled rests somewhere else: the low and middle layers swing around a place aside
  vec4 T = texture(uTouchT, x / ${FLAT}.); float down = flatNow(T); vec2 lie = T.z > .02 ? T.xy / T.z * down * .35 : vec2(0.);
  // neighbours pull a little
  vec4 na = vec4(0.); vec2 nb = vec2(0.), nc = vec2(0.); if (!fresh) { for (int k = 0; k < 4; k++) { ivec2 j = (i + ivec2(k == 0 ? 1 : k == 1 ? -1 : 0, k == 2 ? 1 : k == 3 ? -1 : 0)) & ${CELLS - 1}; na += texelFetch(uA, j, 0); nb += texelFetch(uB, j, 0).xy; nc += texelFetch(uC, j, 0).xy; } na = na * .25 - a; nb = nb * .25 - b.xy; nc = nc * .25 - c.xy; }
  v += na * 26. * uDt; q.xy += nb * 26. * uDt; c.zw += nc * 16. * uDt;
  vec4 r = a - vec4(lie, lie * .6); a = vec4(lie, lie * .6) + uK[0].xxyy * r + uK[1].xxyy * v; v = uK[2].xxyy * r + uK[3].xxyy * v;
  vec2 s = b.xy; b.xy = uK[0].z * s + uK[1].z * q.xy; q.xy = uK[2].z * s + uK[3].z * q.xy; s = c.xy; c.xy = uK[0].w * s + uK[1].w * c.zw; c.zw = uK[2].w * s + uK[3].w * c.zw;
  // air out of a mouth (roar.ts): a round jet, its speed falls with 1 / way; the force on a leaf goes with the square of the speed
  if (uJetA.w > .05) { vec2 e = x - uJetA.xz; float D = max(dot(uJetB.xz, uJetB.xz), .05), t = dot(e, uJetB.xz) / D; if (t > .0 && t < 5.6) { vec3 A = uJetA.xyz + uJetB * t; float R = .3 + .13 * t, side = distance(x, A.xz), y = A.y - landHeight(x), U = uJetA.w * min(1., 1.7 / t) * smoothstep(5.6, 4., t); if (side < R * 2.2) {
    vec4 lo = vec4(0., ${LOW}, ${MID}, .35), hi = vec4(${LOW}, ${MID}, ${HIGH}, 3.4), gap = max(max(lo - y, y - hi), 0.), u = U * exp(-(side * side + gap * gap) / (R * R)), F = u * u * vec4(1.8, 1.8, 1.8, .2) * (.55 + .45 * sin(uTime * 21. - t * 7. + x.x * 5.) * sin(uTime * 13. + x.y * 6. - t * 3.)) * uDt; vec2 across = vec2(-uJetB.z, uJetB.x) * .5 * sin(uTime * 17. + x.x * 9. + x.y * 7.);
    vec2 w = uJetB.xz + across; v += F.xxyy * w.xyxy; q.xy += F.z * w; c.zw += F.w * w; } } }
  // bodies push out what lies inside them
  vec2 d[4], u[4]; d[0] = a.xy; d[1] = a.zw; d[2] = b.xy; d[3] = c.xy; u[0] = v.xy; u[1] = v.zw; u[2] = q.xy; u[3] = c.zw; float seed = fract(sin(dot(w, vec2(12.98, 78.23))) * 43758.5) - .5;
  for (int k = 0; k < vT.y; k++) { int j = (vT.x + k) * 2; vec4 s = texelFetch(uList, ivec2(j & 255, j >> 8), 0), t = texelFetch(uList, ivec2((j + 1) & 255, j >> 8), 0); int l = int(t.y); vec2 p = x - uTouchMid.xy + d[l], e = s.zw - s.xy, f = p - s.xy - e * clamp(dot(p - s.xy, e) / max(dot(e, e), 1e-6), 0., 1.); float h = length(f), deep = t.x - h;
    if (deep > 0.) { vec2 side = vec2(-t.w, t.z); f += side * seed * .02; f = dot(f, f) > 1e-7 ? normalize(f) : vec2(seed, .5); d[l] += f * deep; vec2 y = u[l] - t.zw; float z = dot(y, f); if (z < 0.) u[l] -= f * z; u[l] += (t.zw - u[l]) * min(.5, uDt * 5.); } }
  for (int k = 0; k < 4; k++) { float h = length(d[k]), m = uMost[k]; if (h > m) { d[k] *= m / h; vec2 f = d[k] / m; u[k] -= f * max(0., dot(u[k], f)); } }
  float want = down, had = fresh ? want : b.z; oA = vec4(d[0], d[1]); oB = vec4(d[2], had + (want - had) * (1. - exp(-uDt * (want > had ? 14. : 3.))), landHeight(x)); oV = vec4(u[0], u[1]); oW = vec4(u[2], 0., 0.);
#ifdef HEAVY
  oC = vec4(d[3], u[3]);
#endif
}` })
  const mesh = new THREE.Mesh(g, step), scene = new THREE.Scene, cam = new THREE.Camera; mesh.frustumCulled = false; mesh.onBeforeRender = () => mark('touch springs'); scene.add(mesh)
  // --- what is trampled: a second picture, written only when something steps. The depth buffer keeps the strongest
  const flat = new THREE.WebGLRenderTarget(FLAT_CELLS, FLAT_CELLS, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: true, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), sd = new Float32Array(STAMPS * 8), sb = new THREE.InstancedInterleavedBuffer(sd, 8), sg = new THREE.InstancedBufferGeometry; sb.setUsage(THREE.DynamicDrawUsage)
  sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.setAttribute('iA', new THREE.InterleavedBufferAttribute(sb, 4, 0)); sg.setAttribute('iB', new THREE.InterleavedBufferAttribute(sb, 4, 4))
  // iA: x, z, radius, time   iB: direction x z, amount, seed
  const press = new THREE.Mesh(sg, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: true, depthWrite: true, depthFunc: THREE.LessDepth, side: THREE.DoubleSide, vertexShader: `precision highp float; in vec3 position; in vec4 iA, iB; out vec2 p; flat out vec4 a, b; void main(){ p = position.xy; a = iA; b = iB; gl_Position = vec4((iA.xy + p * iA.z) / ${FLAT}. * 2. - 1., 0., 1.); }`,
    fragmentShader: `precision highp float; in vec2 p; flat in vec4 a, b; out vec4 o; void main(){ float r = length(p) * (1. + .12 * sin(atan(p.y, p.x) * 5. + b.w * 9.)); if (r > 1.) discard; float k = b.z * (1. - smoothstep(.55, 1., r)); vec2 d = normalize(b.xy + p * .5 + 1e-5); o = vec4(d * k, k, a.w); gl_FragDepth = 1. - k / 4.; }` })), pscene = new THREE.Scene; press.frustumCulled = false; press.onBeforeRender = () => mark('touch trample'); pscene.add(press); void R.compileAsync(press, cam, pscene).catch(() => {})
  const kept = new Float32Array(KEPT * 7); let keptN = 0, stamps = 0
  const stamp = (x: number, z: number, r: number, t: number, dx: number, dz: number, amount: number) => { if (Math.abs(x - mid.z) > FLAT / 2 || Math.abs(z - mid.w) > FLAT / 2) return; const X = ((x % FLAT) + FLAT) % FLAT, Z = ((z % FLAT) + FLAT) % FLAT; for (const ox of [0, FLAT, -FLAT]) for (const oz of [0, FLAT, -FLAT]) { const u = X + ox, v = Z + oz; if (u < -r || v < -r || u > FLAT + r || v > FLAT + r || stamps >= STAMPS) continue; sd.set([u, v, r, t, dx, dz, amount, (x * 7.3 + z * 3.1) % 1], stamps++ * 8) } }
  const wipe = (x0: number, z0: number, w: number, h: number) => { const px = FLAT_CELLS / FLAT, a = ((x0 % FLAT) + FLAT) % FLAT, c = ((z0 % FLAT) + FLAT) % FLAT; flat.scissorTest = true; for (const ox of [0, -FLAT]) for (const oz of [0, -FLAT]) { const X0 = Math.max(0, a + ox), Z0 = Math.max(0, c + oz), X1 = Math.min(FLAT, a + ox + w), Z1 = Math.min(FLAT, c + oz + h); if (X1 <= X0 || Z1 <= Z0) continue; flat.scissor.set(X0 * px, Z0 * px, (X1 - X0) * px, (Z1 - Z0) * px); R.setRenderTarget(flat); R.clear(true, true, false) } flat.scissorTest = false; flat.scissor.set(0, 0, FLAT_CELLS, FLAT_CELLS) }
  const clean = () => { R.setClearColor(0, 0); for (const t of [now, next, flat]) { R.setRenderTarget(t); R.clear(true, true, false) } }
  const publish = () => { U.uTouchA.value = now.textures[0]; U.uTouchB.value = now.textures[1]; U.uTouchC.value = heavy ? now.textures[4] : null; U.uTouchT.value = flat.texture }
  clean(); publish(); R.setRenderTarget(null)
  let lastDt = -1; const springs = (dt: number) => { if (dt === lastDt) return; lastDt = dt; SPRINGS.forEach((s, i) => { const o = s.hz * 2 * Math.PI, z = s.damp * o, w = Math.sqrt(o * o - z * z), e = Math.exp(-z * dt), c = Math.cos(w * dt), n = Math.sin(w * dt) / w; k[0].setComponent(i, e * (c + z * n)); k[1].setComponent(i, e * n); k[2].setComponent(i, -e * o * o * n); k[3].setComponent(i, e * (c - z * n)) }) }
  const span = new Int32Array(4), many = new Uint16Array(TILES * TILES), room = new Uint16Array(TILES * TILES)
  return { heavy, springs: SPRINGS, get target() { return now }, flat,
    /** press down: r metres, amount .8 a person's foot, over 1.4 stays down for good */
    trample(x: number, z: number, r: number, dx: number, dz: number, amount: number) { const o = (keptN % KEPT) * 7; keptN++; kept.set([x, z, r, ctx.time, dx, dz, amount], o); stamp(x, z, r, ctx.time, dx, dz, amount) },
    /** one picture. x, z = middle */
    run(dt: number, x: number, z: number, P: Pieces) {
      const fx = Math.round(x / 2) * 2, fz = Math.round(z / 2) * 2
      if (fx !== mid.z || fz !== mid.w) { const ox = mid.z, oz = mid.w, dx = fx - ox, dz = fz - oz, far = Math.abs(dx) >= FLAT || Math.abs(dz) >= FLAT; R.setClearColor(0, 0); mid.z = fx; mid.w = fz; if (far) { R.setRenderTarget(flat); R.clear(true, true, false); stamps = 0 } else { if (dx) wipe(dx > 0 ? ox + FLAT / 2 : fx - FLAT / 2, fz - FLAT / 2, Math.abs(dx), FLAT); if (dz) wipe(fx - FLAT / 2, dz > 0 ? oz + FLAT / 2 : fz - FLAT / 2, FLAT, Math.abs(dz)) }
        for (let i = 0, n = Math.min(keptN, KEPT); i < n; i++) { const o = i * 7, a = kept[o], c = kept[o + 1]; if (Math.abs(a - fx) < FLAT / 2 && Math.abs(c - fz) < FLAT / 2 && (far || Math.abs(a - ox) >= FLAT / 2 - 1 || Math.abs(c - oz) >= FLAT / 2 - 1)) stamp(a, c, kept[o + 2], kept[o + 3], kept[o + 4], kept[o + 5], kept[o + 6]) } }
      if (stamps) { sg.instanceCount = stamps; sb.clearUpdateRanges(); sb.addUpdateRange(0, stamps * 8); sb.needsUpdate = true; R.setRenderTarget(flat); R.render(pscene, cam); stamps = 0 }
      was.set(mid.x, mid.y); mid.x = x; mid.y = z; if (dt <= 0) return
      // pieces into tiles
      const S = SIZE / TILES, p = P.d, reach = (q: number) => { const a = q * 8, r = p[a + 4] + SPRINGS[p[a + 5]].most, f = (u: number, v: number, o: number) => { const lo = Math.floor((Math.min(u, v) - r) / S), hi = Math.floor((Math.max(u, v) + r) / S); span[o] = lo; span[o + 1] = Math.min(hi, lo + TILES - 1) }; f(p[a], p[a + 2], 0); f(p[a + 1], p[a + 3], 2) }, each = (f: (tile: number) => void) => { for (let j = span[2]; j <= span[3]; j++) for (let i = span[0]; i <= span[1]; i++) f((i & (TILES - 1)) + (j & (TILES - 1)) * TILES) }
      many.fill(0); for (let q = 0; q < P.n; q++) { reach(q); each(t => { many[t]++ }) } let n = 0; for (let t = 0; t < TILES * TILES; t++) { const o = t * 4, m = Math.min(many[t], LIST - n); tiles[o] = t % TILES; tiles[o + 1] = t / TILES | 0; tiles[o + 2] = n; tiles[o + 3] = 0; room[t] = m; n += m }
      for (let q = 0; q < P.n; q++) { reach(q); each(t => { const o = t * 4, k = tiles[o + 3]; if (k >= room[t]) return; tiles[o + 3]++; const b = (tiles[o + 2] + k) * 8, a = q * 8; list[b] = p[a] - x; list[b + 1] = p[a + 1] - z; list[b + 2] = p[a + 2] - x; list[b + 3] = p[a + 3] - z; list[b + 4] = p[a + 4]; list[b + 5] = p[a + 5]; list[b + 6] = p[a + 6]; list[b + 7] = p[a + 7] }) }
      tb.needsUpdate = true; if (n) lt.needsUpdate = true
      springs(dt); own.uDt.value = dt; own.uA.value = now.textures[0]; own.uB.value = now.textures[1]; own.uV.value = now.textures[2]; own.uW.value = now.textures[3]; if (heavy) own.uC.value = now.textures[4]
      R.setRenderTarget(next); R.render(scene, cam); const t = now; now = next; next = t; publish(); mark('') } }
}
export type Field = ReturnType<typeof createField>
void HIGH; void LOW; void MID
