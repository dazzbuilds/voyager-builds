import * as THREE from 'three'
/* What the magic of this world looks like, one light for all of it: green that goes over into blue and violet, as in the sky so in the ice, in the dead and in the runes.
   Uniforms live among the shared ones (core/shared.ts); who needs a function takes its text into its own shader. */
const V4 = (n: number) => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)) })
export const BONES = 14
export const UNIFORMS: Record<string, THREE.IUniform> = {
  /** the northern lights: strength 0..2, how far down they hang 0..1, unrest, seconds of their own clock */ uAurora: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** the serpent as a light under the ice: strength, metres below, share of the eye that is open, its own clock */ uDeepAt: { value: new THREE.Vector4(0, 2, 0, 0) },
  /** its middle line from snout to tail: x, z, half width, metres from the snout */ uDeep: V4(BONES),
  /** the eye: x, z, turn, half length */ uDeepEye: { value: new THREE.Vector4(0, 0, 0, 1) },
  /** the third person: nothing green stands between the eye and him. A place a little behind him, half the width of the free way in metres */ uSight: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** his breast; w = 1 while the camera of the third person looks at him: wood between them dissolves (core/kit.ts thin) */ uChest: { value: new THREE.Vector4(0, 0, 0, 0) },
  /** light that beings of light throw on the rest: place, strength */ uSpirit: { value: [0, 1, 2].map(() => new THREE.Vector4(0, -99, 0, 0)) },
  /** where the wind keeps the ice of the lake bare: x, z, radius, how much */ uBare: { value: new THREE.Vector4(-20, 97, 30, 1) },
  /** the runes of the axe: how many are awake (0..5), brightness, breath of the light, 0 */ uRune: { value: new THREE.Vector4(0, 1, 0, 0) },
  /** the Stillness: 0..1, radius of the ring that runs out from him, x, z */ uStill: { value: new THREE.Vector4(0, 0, 0, 0) } }
/** needs uNoise. dice 0..1 of the point */
export const AURORA = /* glsl */`uniform vec4 uAurora;
float auN(vec2 x, float l){ return textureLod(uNoise, x, l).r; }
/** long folded curtains: the places where a slow field crosses its middle value. x = how much light, y = the ray that stands there */
vec2 curtain(vec2 p, float T){ vec2 q = p + 1.1 * (vec2(auN(p * .021 + T * .010, 4.), auN(p.yx * .023 - T * .008 + .4, 4.)) - .5); q += .10 * (vec2(auN(p * .16 + T * .03, 3.), auN(p.yx * .15 - T * .02, 3.)) - .5); float a = auN(q * vec2(.030, .047) + vec2(T * .0021, .13), 3.) - .5, b = auN(q * vec2(.021, .038) + vec2(.51 - T * .0017, .7), 3.) - .5; float w = .030, k = exp(-a * a / (w * w)) + .75 * exp(-b * b / (w * w * .7)); float ray = auN(vec2(q.x * .62 + q.y * .23 + T * .02, q.y * .11), 2.5); return vec2(k, ray); }
vec3 aurora(vec3 d, float dice){ if (uAurora.x < .003 || d.y < .02) return vec3(0.); vec3 sum = vec3(0.); float T = uAurora.w, low = mix(1., .62, uAurora.y); const int N = 26;
  for (int i = 0; i < N; i++) { float f = (float(i) + dice) / float(N), h = low + 1.9 * f * f + .12 * f; vec2 p = d.xz / (d.y + .10) * h * 2.1; vec2 k = curtain(p, T); float r = smoothstep(.30, .72, k.y), e = smoothstep(0., .05, f) * exp(-f * (5.4 - 2.2 * r)) * (.34 + 1.35 * r);
    vec3 c = mix(vec3(.10, 1., .42), vec3(.07, .72, .74), smoothstep(.10, .38, f)); c = mix(c, vec3(.34, .17, .80), smoothstep(.36, .80, f)); c = mix(vec3(.85, .22, .50), c, smoothstep(.0, .07, f + .03 * r)); sum += c * k.x * e * (1.4 * f + .24); }
  float far = smoothstep(.02, .20, d.y), beat = .82 + .18 * sin(T * 1.7 + d.x * 3.) + uAurora.z * .35 * sin(T * 5.3 + d.z * 7.); return sum / float(N) * 4.6 * far * beat * uAurora.x; }
/** the same without curtains: what a rough thing gives back of it */ vec3 auroraSoft(){ return vec3(.10, .62, .38) * uAurora.x; }`
/** the serpent under the ice, seen through it. P on the ice, V to the eye */
export const DEEP = /* glsl */`uniform vec4 uDeepAt, uDeep[${BONES}], uDeepEye;
vec3 deepUnder(vec3 P, vec3 V, float clear){ if (uDeepAt.x < .004) return vec3(0.); vec3 r = refract(-V, vec3(0., 1., 0.), .76); float T = uDeepAt.w; vec2 x = P.xz + r.xz / max(-r.y, .35) * uDeepAt.y; x += (vec2(textureLod(uNoise, P.xz * .19 + T * .006, 1.).r, textureLod(uNoise, P.zx * .17 - T * .005, 1.).g) - .5) * .34;
  float best = 1e9, s = 0., u = 0., w = 1.; for (int i = 0; i < ${BONES - 1}; i++) { vec4 a = uDeep[i], b = uDeep[i + 1]; vec2 e = b.xy - a.xy, q = x - a.xy; float l2 = max(dot(e, e), 1e-4), t = clamp(dot(q, e) / l2, 0., 1.); vec2 o = q - e * t; float R = mix(a.z, b.z, t), d = length(o) - R; if (d < best) { best = d; w = R; s = mix(a.w, b.w, t); u = (e.x * q.y - e.y * q.x) / sqrt(l2) / max(R, .05); } }
  vec3 o = vec3(0.); vec3 teal = vec3(.045, .62, .50), blue = vec3(.05, .26, .78);
  if (best < 9.) { float halo = exp(-max(best, 0.) * .72) * .16 + exp(-max(best, 0.) * 2.6) * .34, in_ = smoothstep(.10, -.16, best), a = abs(u);
    // plates across the back, each with a lit seam; a row of lamps along each flank; a wave of light that runs from head to tail
    float wave = .35 + 1.5 * pow(.5 + .5 * sin(s * .34 - T * 2.1), 6.), plate = abs(fract(s * .92 + a * a * .55) - .5) * 2., seam = smoothstep(.80, .97, plate) * (1. - .55 * a), spine = smoothstep(.10, .02, abs(a - .03)) * smoothstep(.25, .75, sin(s * 9.2)); vec2 g = vec2(fract(s * .78) - .5, (a - .70) * w * .78); float lamp = exp(-dot(g, g) * 90.) * 2.6 + exp(-dot(g, g) * 9.) * .35, skin_ = textureLod(uNoise, vec2(s * .37, u * .6), 0.).g;
    float edge = smoothstep(.62, .98, a) * .55; o += mix(blue, teal, clamp(wave, 0., 1.)) * halo * (.55 + .45 * wave); o *= 1. - .80 * in_; o += in_ * (teal * (seam * .75 + edge) * (.45 + skin_) * wave + mix(teal, vec3(.35, 1., .80), .5) * (lamp + spine * .7) * (.35 + .65 * wave)); o *= smoothstep(72., 58., s); }
  if (uDeepAt.z > .003) { vec2 q = x - uDeepEye.xy; float c = cos(uDeepEye.z), n = sin(uDeepEye.z); q = vec2(c * q.x - n * q.y, n * q.x + c * q.y) / uDeepEye.w; float open = uDeepAt.z, lid = open * .52 * (1. - q.x * q.x * .92) - abs(q.y), in_ = smoothstep(0., .05, lid) * step(abs(q.x), 1.04), R = length(q), A = atan(q.y, q.x); float fib = textureLod(uNoise, vec2(A * .9, R * .35), 0.).r * .6 + textureLod(uNoise, vec2(A * 2.7, R * .9), 0.).g * .5; float sw = (.062 + .018 * sin(T * .8)) * sqrt(max(0., 1. - q.y * q.y * 4.6)), slit = smoothstep(.0, .030, abs(q.x) - sw); vec3 iris = mix(vec3(1.7, .74, .09), vec3(.60, .13, .015), smoothstep(.12, .62, R)) * (.35 + 1.1 * fib); iris = mix(iris, vec3(.9, 1.1, .25), smoothstep(.20, .09, R) * .6); vec3 eye = iris * slit * smoothstep(.98, .55, R); float glow_ = exp(-max(-lid, 0.) * 4.5) * open; o = mix(o * (1. - .7 * smoothstep(1.7, .6, R) * open), eye, in_); o += vec3(1.1, .42, .05) * .10 * glow_ * (1. - in_) * smoothstep(2.6, .4, R); o += smoothstep(.05, .0, abs(lid)) * step(abs(q.x), 1.04) * vec3(.5, .20, .03) * .5 * open; }
  return o * uDeepAt.x * clear; }`
/** a being of light: skin of the northern lights over the painted body. x there 0..1, y dice, z brightness, w how far up it has become (1 = whole) */
export const GHOST = /* glsl */`uniform vec4 uGhost, uStill; uniform float uTall;
Surface ghostly(vec3 P, vec3 W, vec3 N, vec3 c, vec3 o){ vec3 V = normalize(uEye - P); float nv = max(dot(W, V), 0.), rim = pow(1. - nv, 2.4), T = uTime * .55 + uGhost.y, y = o.y / uTall, lum = dot(c, vec3(.3, .6, .1));
  vec3 q = o * (2.6 / uTall); float a = sn3(q * vec3(2.2, 1.0, 2.2) + vec3(0., -T * .55, T * .2)), b = sn3(q * vec3(5.5, 2.2, 5.5) + vec3(3., -T * .9, 0.)), stream = smoothstep(.075, .0, abs(a - .5 + (b - .5) * .16)), star = smoothstep(.80, .88, sn3(o * (95. / uTall))) * (.4 + .6 * sin(uTime * 3. + sn3(q * 9.) * 40.));
  vec3 A = mix(vec3(.08, .92, .46), vec3(.08, .60, .92), smoothstep(.15, .62, y + (b - .5) * .3)); A = mix(A, vec3(.46, .26, 1.), smoothstep(.62, 1.05, y + (a - .5) * .35));
  float grow = smoothstep(uGhost.w + .02, uGhost.w - .10, y + (b - .5) * .14), edge = smoothstep(.16, .0, abs(y + (b - .5) * .14 - uGhost.w)) * step(uGhost.w, .999), there = uGhost.x * grow * (.14 + .80 * rim + .55 * stream + 2.6 * lum + .35 * star) + edge * uGhost.x * .5;
  ivec2 k = ivec2(gl_FragCoord.xy); float die = fract(52.9829189 * fract(dot(vec2(k) + 5.588 * floor(mod(uStill.y * 2.3, 32.)), vec2(.06711056, .00583715)))); if (uCount == 0. && there < die) discard;
  Surface s = plain(vec3(0.), W, 1.); s.ao = 0.; s.glow = (A * (.10 + 1.25 * rim + .85 * stream + 2.4 * lum) + vec3(.75, 1., .95) * star * .8 + vec3(.6, 1., .85) * edge * 1.6) * uGhost.z; return s; }`
/** the runes cut into the iron: q = along the cheek of the blade and the haft in metres (y up the haft, z to the back) */
export const RUNES = /* glsl */`uniform vec4 uRune;
float rnS(vec2 p, vec2 a, vec2 b){ vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
/** one sign in a box of 1 x 1.6: straight cuts only, as a knife makes them */ float rune(vec2 p, int k){ float d = rnS(p, vec2(0., -.8), vec2(0., .8)); if (k == 0) { d = min(d, rnS(p, vec2(0., .8), vec2(.5, .35))); d = min(d, rnS(p, vec2(0., .25), vec2(.5, -.2))); } else if (k == 1) { d = min(d, rnS(p, vec2(-.45, .1), vec2(0., .8))); d = min(d, rnS(p, vec2(.45, .1), vec2(0., .8))); } else if (k == 2) { d = min(d, rnS(p, vec2(-.45, .45), vec2(.45, -.45))); d = min(d, rnS(p, vec2(-.45, -.45), vec2(.45, .45))); } else if (k == 3) { d = min(d, rnS(p, vec2(0., .8), vec2(.5, .4))); d = min(d, rnS(p, vec2(.5, .4), vec2(0., 0.))); d = min(d, rnS(p, vec2(0., 0.), vec2(.5, -.8))); } else { d = min(rnS(p, vec2(-.4, .8), vec2(-.4, -.8)), rnS(p, vec2(.4, .8), vec2(.4, -.8))); d = min(d, rnS(p, vec2(-.4, .3), vec2(.4, -.3))); } return d; }`
