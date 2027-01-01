import * as THREE from 'three'
import type { Ctx, PassKind } from '../core/types'
import { surface } from '../core/kit'
import { BODY, type Walker } from './gait'
/* Owner W12. The visitor's own body: bare legs and feet, a bare belly, a plain hide round hips and thighs (scripts/body: MakeHuman base mesh CC0, shapes and skin painted by us, files public/body). Head, chest and arms are only in the shadow. Bones: thigh, shin, foot, toe of the right leg 0..3, of the left one 4..7, hips 8. The knee is worked out from hip and ankle; lying and creeping have joints of their own. Mud, water and wetness come from what the feet have been through (gait.ts).
   Two programs: `own body` (all of it, shadow too) and `under the foot`. */
const V = () => new THREE.Vector3
const LOOK = /* glsl */`in vec3 vR; in vec2 vU; in float vAO, vC; flat in float vK, vS; uniform vec4 uDirt[2]; uniform sampler2D uC, uN; uniform float uSlope;
float ss(float a, float b, float x){ float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float h3(vec3 p){ return fract(sin(dot(p, vec3(12.98, 78.23, 37.71))) * 43758.5); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mix(mix(mix(h3(i), h3(i + vec3(1., 0., 0.)), f.x), mix(h3(i + vec3(0., 1., 0.)), h3(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(h3(i + vec3(0., 0., 1.)), h3(i + vec3(1., 0., 1.)), f.x), mix(h3(i + vec3(0., 1., 1.)), h3(i + vec3(1.)), f.x), f.y), f.z); return a; }
vec3 bump(vec3 P, vec3 N, float d){ vec3 a = dFdx(P), b = dFdy(P), u = cross(b, N), v = cross(N, a); float k = dot(a, u); vec3 g = sign(k) * (dFdx(d) * u + dFdy(d) * v); return normalize(abs(k) * N - g); }
/** as on the arm (hands/look.ts): height steps per point of the picture, no directions needed per point */
vec3 relief(vec3 X, vec3 Y, vec2 a, vec2 b, vec3 N, vec2 s){ vec3 r = cross(Y, N), q = cross(N, X); float D = dot(X, r); return normalize(max(abs(D), 1e-14) * N - sign(D) * (dot(s, a) * r + dot(s, b) * q)); }
Surface look(vec3 P, vec3 N){
  vec4 D = uDirt[vS > 0. ? 0 : 1]; vec3 r = vR; float far = distance(P, uEye), h = r.y; vec2 uv = vU;
  if (vK > 4.5) {
    /* strips thinner than a point of the picture keep a width and give way grain by grain */ if (vK != 6. && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > clamp(vC * (vK > 6.5 ? 2.4 : 3.2), .30, 1.)) discard;
    float wet_ = D.y;
    if (vK < 5.5) { vec3 c = mix(vec3(.055, .034, .019), vec3(.40, .28, .16), vU.x * vU.x) * (1. - .4 * wet_); Surface q = plain(c, normalize(N + .5 * normalize(uEye - P)), .46); q.ao = .5 + .5 * vAO; q.thin = .5; q.through = vec3(3.4, 2.5, 1.4); return q; }
    if (vK < 6.5) { vec3 c = vU.x > .7 ? mix(vec3(.20, .115, .030), vec3(.085, .045, .018), vU.y) : mix(vec3(.052, .034, .022), vec3(.27, .205, .135), ss(.1, .5, vU.x) * (.5 + vU.y)); c *= (.8 + .4 * n3(r * 1500.)) * (1. - .4 * wet_); return plain(c, N, .85 - .4 * wet_); }
    float soak_ = max(D.z, 0.) * ss(.80, .68, h); vec3 c = texture(uC, vU).rgb; c = c * c * (.75 + .9 * n3(r * vec3(900., 90., 900.))) * mix(1.9, 1.0, ss(.15, .6, vC)) * (1. - .45 * soak_); Surface q = plain(c, normalize(N + .3 * normalize(uEye - P)), .58 - .2 * soak_); q.ao = .8; q.thin = .35; q.through = vec3(1.9, 1.3, .7); return q; }
  bool hide = vK > 1.5 && vK < 3.5, hair = hide && vK < 2.5 && (gl_FrontFacing != (uMir > .5));
  if (hide && vK < 2.5 && !hair) uv.y += ${(256 / 4096).toFixed(6)};
  vec3 X = dFdx(P), Y = dFdy(P); vec2 ga = dFdx(uv), gb = dFdy(uv), size = vec2(textureSize(uN, 0));
  vec4 T = textureGrad(uC, uv, ga, gb); vec2 sl = (textureGrad(uN, uv, ga, gb).rg * 2. - 1.) * uSlope; vec3 c = T.rgb * T.rgb; float dirt = max(T.a * 2. - 1., 0.), nail = max(1. - T.a * 2., 0.), mid = n3(r * 95. + 3.1), near_ = ss(2.6, 1.0, far), rough = .62 + .14 * (mid - .5), wet = 0., d = 0.;
  N = relief(X, Y, ga * size, gb * size, N, sl * (hide ? 1.3 : 2.0));
  if (hide) { float soak = max(D.z, .0) * ss(.80, .68, h + .04 * (mid - .5)); /* finer than the picture holds: single strands on the hair side, grain of the leather on the other */ float g1 = n3(r * (hair ? vec3(1100., 160., 1100.) : vec3(700.))), g2_ = n3(r * (hair ? vec3(420., 90., 420.) : vec3(230.))); c *= .5 + .65 * g1 + .35 * g2_; d = (hair ? .0009 * g1 + .0016 * g2_ : .00025 * g1 + .0007 * g2_) * near_; c = mix(c, c * .55, dirt * .7) * (1. - .45 * soak); rough = (hair ? .66 : .50 + .24 * dirt + .2 * (mid - .5)) - .2 * soak; }
  else {
    // washed: the dirt of the night goes where the water has been
    float washed = ss(D.z + .012, D.z - .012, h + .03 * (mid - .5)) * step(.015, D.z); dirt *= 1. - .93 * washed;
    float grit = n3(r * 900.), crust = ss(.42, .85, dirt); /* thin dust is pale, thick earth dark: never the other way round, or every edge of a flake becomes a dark ring */ vec3 dc = mix(vec3(.170, .122, .080), vec3(.062, .040, .025) * (.55 + .9 * grit), crust) * (1. - .4 * D.y); float m = ss(.04, .80, dirt) * (.60 + .34 * crust); c = mix(c, dc, m); rough = mix(rough - .05 * D.y, .90 - .40 * D.y, m); rough = mix(rough, .30, nail * (1. - m));
    d = .00012 * crust * grit * near_;
    // fresh mud: thick up to its line, splashes above (the same earth as on the arm)
    float line = D.x + .03 * (n3(r * 34.) - .5) + .018 * (mid - .5), px = length(fwidth(P)), mud = ss(.006 + 1.5 * px, -.006 - 1.5 * px, h - line) * step(.014, D.x), sp = n3(r * 155. + 9.) + .14 * ss(.30, .0, h - D.x) - .10 * ss(.0, .4, h - D.x), sw = .03 + fwidth(sp); mud = max(mud, ss(.76 - sw, .76 + sw, sp) * ss(.45, .10, h) * ss(.015, .06, D.x));
    if (mud > .003) { vec3 e = vec3(.150, .112, .076) * (1. - .45 * D.y) * (.72 + .55 * n3(r * 60.)); c = mix(c, e, mud * .95); rough = mix(rough, .88 - .45 * D.y, mud); d += .0028 * mud * mid; }
    // wet skin: darker, shines, drops stand on it
    float w_ = D.y * (1. - .6 * mud); if (w_ > .25) { c *= 1. - .24 * w_; rough = mix(rough, .24, w_ * (.55 + .45 * ss(.35, .7, n3(r * 45.)))); wet = .5 * w_; vec3 q = r * 140., g = floor(q), f = fract(q) - .5; float k = h3(g), z = .12 + .2 * fract(k * 17.); float l = (1. - ss(z * .7, z, length(f - (vec3(fract(k * 71.), fract(k * 131.), fract(k * 197.)) - .5) * .4))) * step(k, .10 * w_) * near_; d += .0010 * l; rough = mix(rough, .12, l); } }
  N = bump(P, N, d); /* never behind a condition: at its border the card has no neighbour to compare with and draws black dots */
  vec3 G = normalize(cross(X, Y)); if (dot(G, uEye - P) < 0.) G = -G; N = normalize(mix(G, N, .25 + .75 * ss(.08, .45, dot(G, normalize(uEye - P))))); Surface q = plain(c, N, rough); q.ao = vAO; q.wet = wet; if (hide && !hair) q.ao *= .85;
  // below the water: brown and dim; a dark wet rim just above it
  float w = waterHeight(P.xz) - P.y; if (w > 0.) { float k = exp(-w * 9.); q.color = mix(vec3(.030, .024, .013), q.color * vec3(.8, .66, .42), k); q.ao *= .35 + .65 * k; q.rough = .8; q.wet = 0.; } else if (w > -.02) q.wet = max(q.wet, .9 * ss(-.02, -.004, w));
  return q; }`
const VERTEX = `in vec3 position; in vec4 normal; in vec2 uv; in vec4 aB, aW, aT; in float aS; uniform mat4 uB[9]; uniform vec3 uThigh[4], uSwing; uniform vec4 uDirt[2]; uniform vec2 uLoad; uniform float uSit, uShort, uPix; out vec3 vR; out vec2 vU; out float vAO, vC; flat out float vK, vS;
    void place(out vec3 P, out vec3 N){ vec3 r = position; float k = aB.w * 255.; vR = r; vU = uv; vAO = normal.w; vK = floor(k + .5); vS = aS; vC = 1.;
    bool skin = vK < .5 || (vK > 4.5 && vK < 6.5), cloth = (vK > 1.5 && vK < 3.5) || vK > 6.5;
    // crumbs go in the water
    if (vK == 6.) { float line = uDirt[aS > 0. ? 0 : 1].z; if (line > .015 && r.y < line - .012 * uv.y) { gone = true; return; } }
    // sitting up from the night the hide has ridden up: only a short piece of it
    if (cloth) { r.y = mix(r.y, 1.0 - (1.0 - r.y) * uShort, uSit); r.x *= 1. + .16 * uSit; r.z *= 1. + .24 * uSit; }
    // toes spread under the weight
    if (skin) { float toe = smoothstep(.12, .16, -r.z) * step(r.y, .1); r.x *= 1. + .10 * toe * (aS > 0. ? uLoad.x : uLoad.y); }
    // what the hide always covers is drawn in under it, so that it cannot come through (not thrown away: the depth picture would leave a black hole)
    if (skin) r.xz *= 1. - mix(.22, .5, uSit) * smoothstep(mix(.82, .86, uSit), mix(.90, .94, uSit), r.y); else if (vK < 1.5) r.xz *= 1. - .18 * (1. - smoothstep(.95, 1.03, r.y));
    vec4 p = vec4(r, 1.); P = vec3(0.); N = vec3(0.); vec3 Tg = vec3(0.); bool sat = uSit > 0. && cloth; for (int i = 0; i < 3; i++) { if (aW[i] <= 0. && !sat) continue; int b = int(aB[i] * 255. + .5); float g = aW[i]; if (sat) { float low = smoothstep(.98, .80, position.y) * smoothstep(.07, -.03, r.z); g = mix(g, b == 8 ? 1. - low : low * (b == 0 ? smoothstep(-.03, .03, r.x) : 1. - smoothstep(-.03, .03, r.x)), uSit); } P += g * (uB[b] * p).xyz; N += g * (mat3(uB[b]) * normal.xyz); Tg += g * (mat3(uB[b]) * aT.xyz); } N = normalize(N);
    // the hide lies on the thighs and goes with them
    if (cloth) { float front = smoothstep(.05, -.04, r.z), back = smoothstep(.0, .06, r.z); vec3 move = vec3(0.); float most = 0.; for (int i = 0; i < 2; i++) { vec3 a = uThigh[i * 2], e = uThigh[i * 2 + 1] - a, fr = mat3(uB[i * 4]) * vec3(0., 0., -1.), u = normalize(e); fr = normalize(fr - u * dot(fr, u)); float t = clamp(dot(P - a, e) / max(dot(e, e), 1e-4), 0., 1.); vec3 o = P - a - e * t; float h = dot(o, fr), lat = length(o - fr * h), R = mix(.116, .086, t) + (vK > 2.5 && vK < 3.5 ? .005 : 0.), side = 1. - smoothstep(.55 * R, 1.25 * R, lat);
        float need = max(0., R - h) * side * front, need_ = max(0., .8 * R + h) * side * back; if (need > most) { most = need; move = fr * need; } if (need_ > most) { most = need_; move = -fr * need_; } } P += move * (1. - smoothstep(.95, 1.02, position.y));
      // heavy: it swings after the hips
      P += uSwing * (1. - smoothstep(.74, .99, r.y)); }
    // a band that turns to the eye; never thinner than a part of a point of the picture
    if (vK > 4.5 && vK != 6.) { vec3 V = uEye - P; float l = length(V), w0 = abs(aT.w) * .0006, w = max(w0, .42 * uPix * l); vec3 s = cross(normalize(Tg), V / l); P += normalize(s + vec3(0., 1e-5, 0.)) * w * sign(aT.w); vC = w0 / w; } }`
export interface Legs { /** lying: just woken, on his back */ update(b: Walker, show: boolean, lying: boolean, dt: number, run?: import('../person/lead').Body): void; /** not in the shadow of the whole forest: that one is drawn only once */ pass(kind: PassKind): void; dirt: THREE.Vector4[]; /** for tests: the foot bones */ bones: THREE.Matrix4[] }
export async function createLegs(ctx: Ctx): Promise<Legs> {
  const get = async (f: string) => { const r = await fetch('body/' + f); if (!r.ok) throw new Error(f + ' ' + r.status); return r }
  const [j, buf, bc, bn] = await Promise.all([get('body.json').then(r => r.json()), get('body.bin').then(r => r.arrayBuffer()), get('skin_C.bc7').then(r => r.arrayBuffer()), get('skin_N.bc5').then(r => r.arrayBuffer())])
  const TY = { f32: Float32Array, i8: Int8Array, u8: Uint8Array, u16: Uint16Array } as const, part = <T,>(n: string) => { const q = j.parts.find((p: any) => p.name === n); return new TY[q.type as keyof typeof TY](buf, q.offset, q.count) as T }
  /** the two pictures, packed beforehand (scripts/body/bake.py), all sizes one after the other; 2048 x 4096, so not croc/pics.ts, which knows only squares. A card without these formats shows one flat skin colour */
  const packed = (file: ArrayBuffer, two: boolean) => { const R = ctx.renderer, B = new Uint8Array(file), levels: { data: Uint8Array; width: number; height: number }[] = []; for (let w = j.atlas[0], h = j.atlas[1], o = 0; o < B.length; w >>= 1, h >>= 1) { const n = Math.ceil(w / 4) * Math.ceil(h / 4) * 16; levels.push({ data: B.subarray(o, o + n), width: w, height: h }); o += n }
    const t: THREE.Texture = R.extensions.has(two ? 'EXT_texture_compression_rgtc' : 'EXT_texture_compression_bptc') ? new THREE.CompressedTexture(levels as any, j.atlas[0], j.atlas[1], two ? THREE.RED_GREEN_RGTC2_Format : THREE.RGBA_BPTC_Format) : new THREE.DataTexture(new Uint8Array(two ? [128, 128, 128, 255] : [128, 92, 72, 128]), 1, 1)
    t.minFilter = (t as any).isCompressedTexture ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t }
  const texC = packed(bc, false), texN = packed(bn, true)
  /** parts -> one geometry; side -1 = mirror picture, the left leg */
  const build = (list: { k: number; side: number }[]) => {
    let nv = 0, ni = 0; for (const { k } of list) { nv += part<Float32Array>('p' + k).length / 3; ni += part<Uint16Array>('t' + k).length }
    const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), U = new Uint16Array(nv * 2), B = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), S = new Int8Array(nv), Tn = new Int8Array(nv * 4), I = new Uint32Array(ni); let v = 0, i = 0
    for (const { k, side } of list) { const p = part<Float32Array>('p' + k), t = part<Uint16Array>('t' + k), n = p.length / 3; P.set(p, v * 3); N.set(part<Int8Array>('n' + k), v * 4); U.set(part<Uint16Array>('u' + k), v * 2); B.set(part<Uint8Array>('b' + k), v * 4); W.set(part<Uint8Array>('w' + k), v * 4); Tn.set(part<Int8Array>('a' + k), v * 4); S.fill(side, v, v + n)
      if (side < 0) for (let a = v; a < v + n; a++) { P[a * 3] *= -1; N[a * 4] *= -1; Tn[a * 4] *= -1; if (B[a * 4 + 3] === 0) U[a * 2 + 1] += Math.round(j.legH / j.atlas[1] * 65535); for (let c = 0; c < 3; c++) if (B[a * 4 + c] < 8) B[a * 4 + c] += 4 }
      for (let a = 0; a < t.length; a += 3) { I[i++] = v + t[a]; I[i++] = v + t[a + (side < 0 ? 2 : 1)]; I[i++] = v + t[a + (side < 0 ? 1 : 2)] } v += n }
    const g = new THREE.BufferGeometry; g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2, true)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(W, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setAttribute('aT', new THREE.BufferAttribute(Tn, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g }
  const B = Array.from({ length: 9 }, () => new THREE.Matrix4), thigh = Array.from({ length: 4 }, V), dirt = [new THREE.Vector4(.02, .3, 0, 0), new THREE.Vector4(.02, .3, 0, 0)], load = new THREE.Vector2, sit = { value: 0 }, short = { value: .5 }, pix = { value: .001 }, swing = V(), vel = V(), last = V(), lastV = V()
  const s = surface({ name: 'own body', side: THREE.DoubleSide, uniforms: { uB: { value: B }, uDirt: { value: dirt }, uThigh: { value: thigh }, uLoad: { value: load }, uSit: sit, uShort: short, uPix: pix, uSwing: { value: swing }, uC: { value: texC }, uN: { value: texN }, uSlope: { value: j.slope } }, vertex: VERTEX, fragment: LOOK })
  const add = (g: THREE.BufferGeometry, passes: PassKind[] | string[]) => ctx.frame.add('walk', g, s, passes as any, 0)
  const both = (k: number) => [{ k, side: 1 }, { k, side: -1 }]
  // hairs and tufts are thin bands: only in the main picture (no depth before it, no shadow), there they can give way grain by grain
  const legs = [...add(build([...both(0), ...both(6), { k: 2, side: 1 }, { k: 3, side: 1 }, { k: 4, side: 1 }]), ['depth', 'main', 'cast']), ...add(build([...both(5), { k: 7, side: 1 }]), ['main'])], belly = add(build([{ k: 1, side: 1 }]), ['depth', 'main', 'cast']), head = add(build([{ k: 8, side: 1 }]), ['cast']), meshes = [...legs, ...belly, ...head]
  // soft dark under the soles: no light gets there, also where the sun does not shine
  const q = new THREE.PlaneGeometry(1, 1), uF = [new THREE.Matrix4, new THREE.Matrix4], uD = [0, 0], ig = new THREE.InstancedBufferGeometry; ig.setAttribute('position', q.attributes.position); ig.setIndex(q.index); ig.setAttribute('iK', new THREE.InstancedBufferAttribute(new Float32Array([0, 1]), 1)); ig.instanceCount = 2
  const under = surface({ name: 'under the foot', blend: true, side: THREE.DoubleSide, uniforms: { uF: { value: uF }, uD: { value: uD } }, vertex: `in vec3 position; in float iK; uniform mat4 uF[2]; uniform float uD[2]; out vec2 vU; flat out float vD; void place(out vec3 P, out vec3 N){ int k = int(iK); vU = position.xy * 2.; vD = uD[k]; P = (uF[k] * vec4(position.x * .20, 0., -position.y * .40 - .065, 1.)).xyz; P.y = max(P.y, waterHeight(P.xz) + .002); P += normalize(uEye - P) * .012; N = vec3(0., 1., 0.); if (vD < .02) gone = true; }`, fragment: `in vec2 vU; flat in float vD; Surface look(vec3 P, vec3 N){ Surface s = plain(vec3(0.), N, 1.); s.ao = 0.; float e = length(max(abs(vU) - vec2(.16, .38), 0.) / vec2(.84, .62)); s.alpha = vD * pow(1. - clamp(e, 0., 1.), 2.2); return s; }` })
  const shade = ctx.frame.add('walk', ig, under, ['blend'], 5)
  // ---- movement
  const A0 = V().fromArray(j.ankle), K0 = V().fromArray(j.knee), H0 = V().fromArray(j.hip), rest = (from: THREE.Vector3, to: THREE.Vector3) => { const y = V().subVectors(to, from).normalize(), x = V().set(1, 0, 0), z = V().crossVectors(x, y).normalize(); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(from).invert() }, shinRest = rest(A0, K0), thighRest = rest(K0, H0)
  const X = V(), Y = V(), Z = V(), m1 = new THREE.Matrix4, m2 = new THREE.Matrix4, E = new THREE.Euler
  const bone = (out: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3, ahead: THREE.Vector3, r: THREE.Matrix4) => { Y.subVectors(to, from).normalize(); Z.copy(ahead).negate(); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); out.makeBasis(X, Y, Z).setPosition(from).multiply(r) }
  /** joints of one leg: hip, knee, ankle, which way the knee looks (thigh, shin), foot, bend of the toes */
  const pose = () => ({ h: V(), k: V(), a: V(), f: V(), g: V(), p: V(), q: new THREE.Quaternion, bend: 0 }), now = [pose(), pose()], other = pose(), one = V().set(1, 1, 1), F = new THREE.Matrix4, sc = V(), up = V().set(0, 1, 0)
  const solve = (o: ReturnType<typeof pose>) => { const L1 = BODY.thigh, L2 = BODY.shin, d = o.a.distanceTo(o.h), top = L1 + L2 - .002; if (d > top) o.h.lerp(o.a, 1 - top / d); const D = Math.min(d, top), x = (L2 * L2 - L1 * L1 + D * D) / (2 * D), y = Math.sqrt(Math.max(1e-5, L2 * L2 - x * x)); Y.subVectors(o.h, o.a).normalize(); o.f.addScaledVector(Y, -o.f.dot(Y)).normalize(); o.g.copy(o.f); o.k.copy(o.a).addScaledVector(Y, x).addScaledVector(o.f, y) }
  /** foot turned (pitch, yaw, roll) with its ankle at o.a */
  const footAt = (o: ReturnType<typeof pose>, pitch: number, yaw: number, roll: number) => { o.q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')); o.p.copy(A0).applyQuaternion(o.q).negate().add(o.a) }
  const mixPose = (a: ReturnType<typeof pose>, b: ReturnType<typeof pose>, t: number) => { a.h.lerp(b.h, t); a.k.lerp(b.k, t); a.a.lerp(b.a, t); a.f.lerp(b.f, t).normalize(); a.g.lerp(b.g, t).normalize(); a.p.lerp(b.p, t); a.q.slerp(b.q, t); a.bend += (b.bend - a.bend) * t }
  const clean = [0, 0], frustum = new THREE.Frustum, ball = new THREE.Sphere
  let wl = 0, wc = 0, ph = 0, way = 0, on = true
  return { dirt, bones: B, pass(kind) { if (kind === 'shadow' || kind === 'shadowAll') for (const m of meshes) if (m.name.endsWith('cast')) m.visible = on && kind === 'shadow' },
    update(b, show, lying, dt, run) { const rw = run?.w ?? 0; const swim = b.aqua?.mode === 'swimming'; show = show && !swim; on = show; for (const m of meshes) m.visible = show && (!m.name.endsWith('depth') || ctx.quality.depth); for (const m of shade) m.visible = show; if (!show) return
      const w = b.w, k = dt > 0 ? 1 - Math.exp(-5 * dt) : 1; wl += ((lying ? 1 : 0) - wl) * (lying ? 1 : k); wc += ((lying ? 0 : b.crawl) - wc) * k; if (wl < .002) wl = 0; if (wc < .002) wc = 0; ph += Math.min(.3, Math.max(0, b.way - way)) / .34 * Math.PI; way = b.way
      const yaw = wl > .5 || wc > .5 ? b.turn : b.body, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw), c = Math.cos(b.body), n = Math.sin(b.body)
      /** a place so far ahead and to the side of the body, so high over the ground */
      const at = (o: THREE.Vector3, ahead: number, side: number, high: number) => { o.x = b.x + fx * ahead + rx * side; o.z = b.z + fz * ahead + rz * side; o.y = w.height(o.x, o.z) + high; return o }
      let bellyUp = b.lean < .2
      // one who looks down at himself puts the hips back and the head forward: the hide hides less of the legs
      const tuck = .06 * Math.min(1, Math.max(0, (-b.pitch - .6) / .6)) * (1 - Math.max(wl, wc))
      b.feet.forEach((q, i) => { const sd = q.side, P = now[i], st = Math.sin(q.turn), ct = Math.cos(q.turn), slope = Math.atan((w.height(q.x - st * .13, q.z - ct * .13) - w.height(q.x + st * .13, q.z + ct * .13)) / .26) * q.load, extra = q.pitch - slope, piv = extra < 0 ? -.135 : .05
        // heel up: turns round the ball of the foot, the toes stay lying; toes up: round the heel
        E.set(q.pitch, q.turn, q.roll * (q.load > 0 ? 1 : .5), 'YXZ'); P.q.setFromEuler(E); X.set(0, 0, -piv).applyAxisAngle(Z.set(1, 0, 0), extra); X.z += piv; P.p.set(q.x + st * X.z, q.y + X.y, q.z + ct * X.z); P.bend = Math.min(.85, Math.max(0, -extra)) * (q.load > 0 ? 1 : .35)
        // leg too long for this place: the heel comes up
        P.a.copy(A0).applyQuaternion(P.q).add(P.p); P.h.set(b.hip.x + c * .095 * sd + n * tuck, b.hip.y - b.hip.tilt * sd, b.hip.z - n * .095 * sd + c * tuck); P.f.set(-Math.sin(b.body * .45 + q.turn * .55), 0, -Math.cos(b.body * .45 + q.turn * .55)); P.f.x += c * .06 * sd; P.f.z -= n * .06 * sd; solve(P)
        if (rw > 0 && run!.legs[i]) { const o = other, J = run!.legs[i]; o.h.fromArray(J.hip); o.k.fromArray(J.knee); o.a.fromArray(J.ankle)
          Y.subVectors(o.h, o.a).normalize(); X.subVectors(o.k, o.a); X.addScaledVector(Y, -X.dot(Y)); if (X.lengthSq() < 1e-5) X.set(-Math.sin(run!.turn), 0, -Math.cos(run!.turn)); o.f.copy(X.normalize()); o.g.copy(o.f)
          const tx = J.toe[0] - J.foot[0], ty = J.toe[1] - J.foot[1], tz = J.toe[2] - J.foot[2]; footAt(o, Math.atan2(ty, Math.hypot(tx, tz)) - .107, Math.atan2(-tx, -tz), 0); o.bend = 0; mixPose(P, o, rw) }
        if (wc > 0) { const o = other, step = Math.sin(ph + (sd > 0 ? 0 : Math.PI)), lift = Math.max(0, Math.cos(ph + (sd > 0 ? 0 : Math.PI))) * Math.min(1, b.speed / .3); at(o.k, -.14 + .10 * step, .12 * sd, .062 + .035 * lift); at(o.a, -.56 + .10 * step, .13 * sd, .075 + .03 * lift); at(o.h, -.27, .095 * sd, .45); o.f.set(fx, -.15, fz).normalize(); o.g.set(fx * .15, -1, fz * .15).normalize(); footAt(o, -2.65, yaw, .12 * sd); o.bend = -.25; mixPose(P, o, wc) }
        if (wl > 0) { const o = other; at(o.h, .18, .10 * sd, .12); at(o.a, sd > 0 ? 1.06 : .97, (sd > 0 ? .17 : .21) * sd, .077); o.f.set(rx * .25 * sd, 1, rz * .25 * sd); solve(o); footAt(o, 1.05, yaw - .28 * sd, .2 * sd); o.bend = 0; mixPose(P, o, wl) }
        const u = sd > 0 ? 0 : 4; thigh[i * 2].copy(P.h); thigh[i * 2 + 1].copy(P.k); bone(B[u], P.k, P.h, P.f, thighRest); bone(B[u + 1], P.a, P.k, P.g, shinRest); B[u + 2].compose(P.p, P.q, one)
        B[u + 3].copy(B[u + 2]).multiply(m1.makeTranslation(0, .02, j.ball[2])).multiply(m2.makeRotationX(P.bend)).multiply(m1.makeTranslation(0, -.02, -j.ball[2]))
        // water takes off what is on the skin, up to where it has stood
        const lv = w.water(q.x, q.z), deep = lv === null ? 0 : lv - q.y; if (deep > .02 && dt > 0) clean[i] += (Math.min(.6, deep + .02) - clean[i]) * (deep + .02 > clean[i] ? Math.min(1, dt * .8) : 0)
        const D = dirt[sd > 0 ? 0 : 1]; D.set(clean[i] > .05 ? q.mud : Math.max(q.mud, .17) /* J-wild: he slept in the hollow; water takes it */, q.wet, clean[i], q.soak); if (sd > 0) load.x = q.load * (1 - wl - wc); else load.y = q.load * (1 - wl - wc)
        const high = Math.max(0, q.y - w.height(q.x, q.z)); uF[i].makeRotationFromEuler(E.set(slope, q.turn, q.roll * q.load, 'YXZ')).setPosition(q.x, w.height(q.x, q.z) + .004, q.z); uD[i] = .82 * Math.exp(-high * 22) * (1 - Math.max(wl, wc)) })
      // hips: bent forward a little when one looks down; leaning back when lying, forward on hands and knees
      { const lean = -.02 - .02 * Math.max(0, -b.pitch - .5) - b.lean * (1 - Math.max(wl, wc)) + 1.38 * wl - 1.25 * wc; X.copy(now[0].h).add(now[1].h).multiplyScalar(.5); if (wl < .001 && wc < .001) X.set(b.hip.x + n * tuck, b.hip.y, b.hip.z + c * tuck)
        let lean_ = lean, yaw_ = yaw
        if (rw > 0) { const fx_ = -Math.sin(run!.turn), fz_ = -Math.cos(run!.turn), bend = Math.atan2((run!.chest[0] - run!.hip[0]) * fx_ + (run!.chest[2] - run!.hip[2]) * fz_, run!.chest[1] - run!.hip[1]); lean_ += (-bend - lean_) * rw; yaw_ += Math.atan2(Math.sin(run!.turn - yaw_), Math.cos(run!.turn - yaw_)) * rw; X.copy(now[0].h).add(now[1].h).multiplyScalar(.5) }
        m1.makeTranslation(0, -BODY.hip, 0); m2.makeRotationFromEuler(E.set(lean_, yaw_, b.hip.tilt * .5 * (1 - rw), 'YXZ')); B[8].copy(m2).multiply(m1); const e = B[8].elements; e[12] += X.x; e[13] += X.y; e[14] += X.z }
      // the hide is heavy: a slow pendulum pushed by the start and stop of the hips
      { const h = Math.min(.033, dt); pix.value = 2 * Math.tan(ctx.camera.fov * Math.PI / 360) / ctx.camera.zoom / Math.max(1, ctx.frame.height)
        if (h > 0) { Y.subVectors(X, last).divideScalar(dt); last.copy(X); Z.subVectors(Y, lastV).divideScalar(dt); lastV.copy(Y); if (Z.lengthSq() > 900 || Y.lengthSq() > 25) Z.set(0, 0, 0); Z.clampLength(0, 9); vel.addScaledVector(swing, -80 * h).addScaledVector(Z, -.9 * h).multiplyScalar(Math.exp(-3.2 * h)); swing.addScaledVector(vel, h).clampLength(0, .045); if (wl > .5) { swing.set(0, 0, 0); vel.set(0, 0, 0) } } }
      sit.value = Math.max(wl, wc); if (wl > .5) bellyUp = true; for (const m of belly) if (!m.name.endsWith('cast')) m.visible &&= bellyUp
      for (const m of shade) m.visible = wl < .5 && wc < .5
      // nothing of it in the picture: nothing is drawn (the shadow may be)
      const cam = ctx.camera; frustum.setFromProjectionMatrix(F.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let seen = false
      for (const P of now) for (const [p, R] of [[P.p, .24], [P.a, .2], [P.k, .2], [P.h, .34]] as const) { ball.center.copy(p); ball.radius = R; seen ||= frustum.intersectsSphere(ball) }
      if (!seen) for (const m of [...legs, ...belly, ...shade]) if (!m.name.endsWith('cast')) m.visible = false } }
}
