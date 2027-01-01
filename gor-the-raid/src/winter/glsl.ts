import * as THREE from 'three'
/* Winter. One place for all of the snow: how much lies on a thing (snowOn, called by core/kit.ts for every surface with `snow`), how the snow on the ground looks (snowGround, used by ground/), what falls out of the sky (snowfall/).
   uSnow: x 1 = winter, 0 = the old summer; y how much new snow lies on things 0..1; z frost on what stays bare
   uWinterMap (land.ts, half a metre a point): r frozen water, g trodden ground 0..1, b height the snow has given the land (x .5 m), a how far down it is soft (m, snow/) */
export const UNIFORMS: Record<string, THREE.IUniform> = { uSnow: { value: new THREE.Vector4(1, .82, .35, 0) }, uWinterMap: { value: null }, /** broken ice (ice/): x, z, reach, 1 = open */ uHole: { value: new THREE.Vector4(0, 0, 1, 0) },
  /** trenches in the deep snow (snow/): r pressed down m, g ridge m, b blood, a torn; middle x z, half width, on */ uDig: { value: null }, uDigAt: { value: new THREE.Vector4(0, 0, 1, 0) }, /** the wedge before a wading leg; middle x z, width, on */ uBump: { value: null }, uBumpAt: { value: new THREE.Vector4(0, 0, 1, 0) } }
export const GLSL = /* glsl */`
uniform vec4 uSnow, uHole, uDigAt, uBumpAt; uniform sampler2D uWinterMap; uniform highp sampler2D uDig, uBump;
/** what is pressed into the deep snow here */ vec4 digRaw(vec2 x){ vec2 e = abs(x - uDigAt.xy); float o = max(e.x, e.y); return uDigAt.w < .5 || o > uDigAt.z ? vec4(0.) : textureLod(uDig, x / 48., 0.) * smoothstep(uDigAt.z, uDigAt.z - 3., o); }
float bumpRaw(vec2 x){ vec2 u = (x - uBumpAt.xy) / uBumpAt.z + .5; return uBumpAt.w < .5 || any(greaterThan(abs(u - .5), vec2(.49))) ? 0. : textureLod(uBump, u, 0.).g; }
/** < 1 inside the hole in the ice */ float holeAt(vec2 x){ if (uHole.w < .5) return 9.; vec2 p = x - uHole.xy; if (dot(p, p) > uHole.z * uHole.z * 1.5) return 9.; float a = atan(p.y, p.x); return length(p) / (uHole.z * (1. + .10 * sin(a * 3. + 1.) + .07 * sin(a * 7.))); }
vec4 winterAt(vec2 x){ vec2 u = landUv(x), e = abs(u - .5) - .4985; float o = max(e.x, e.y); vec4 w = texture(uWinterMap, u); return o < 0. ? w : mix(w, vec4(0., 0., .4, .5), smoothstep(0., .006, o)); }
float snH(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float sn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(snH(i), snH(i + vec3(1., 0., 0.)), f.x), mix(snH(i + vec3(0., 1., 0.)), snH(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(snH(i + vec3(0., 0., 1.)), snH(i + vec3(1., 0., 1.)), f.x), mix(snH(i + vec3(0., 1., 1.)), snH(i + vec3(1.)), f.x), f.y), f.z); }
/** single crystals that throw the sun straight into the eye: near, only in sun */
vec3 sparkle(vec3 P, vec3 V, float dist, float snow){ if (dist > 14. || snow < .1) return vec3(0.); vec3 q = P * 260. / max(1., dist * .55); vec3 i = floor(q); float h = snH(i), t = fract(h * 91.7 + dot(V, vec3(13., 7., 17.)) * 1.7); return vec3(1., .96, .88) * step(.9965, h * .5 + t * .5) * snow * smoothstep(14., 5., dist); }
/** fresh snow gives back nine tenths of the light, a little more blue than red */ const vec3 FRESH = vec3(.80, .835, .88);
`
/** needs Surface: comes after core/shared.ts SURFACE */
export const ON = /* glsl */`
/** how much snow lies at P on a side that looks to N, 0..1. hold: 1 = flat things that keep it well, 0 = only what lies level */
float snowLies(vec3 P, vec3 N, float hold){ float far = distance(P, uEye), a = sn3(P * 2.3), b = far < 22. ? sn3(P * 9.1) : .5, up = N.y + (a - .5) * .55 + (b - .5) * .35 + .28 * hold - .12;
  // the storm came from the north-west and has plastered the bark on that side
  float c = far < 9. ? sn3(P * 34.) : .5, side = dot(N, normalize(vec3(-.72, .10, -.68))) * (1. - abs(N.y)) + (a - .5) * .7 + (b - .5) * .8 + (c - .5) * .5, stuck = smoothstep(.78, 1.12, side) * .8; return clamp(max(smoothstep(.34, .62, up), stuck), 0., 1.) * smoothstep(0., .35, uSnow.y + .35 * hold - .1 * a); }
void whiten(inout Surface s, vec3 P, vec3 N, float k){ if (k <= .003) return; float far = distance(P, uEye); vec3 g = far < 9. ? vec3(sn3(P * 61.), sn3(P * 61. + 17.), sn3(P * 61. + 31.)) - .5 : vec3(0.); vec3 M = normalize(mix(s.normal, N, .75) + g * .30 * smoothstep(9., 3., far)); s.color = mix(s.color, FRESH * (.93 + .1 * sn3(P * 1.7)), k); s.normal = normalize(mix(s.normal, M, k)); s.rough = mix(s.rough, .82, k); s.wet *= 1. - k; s.thin *= 1. - .85 * k; s.ao = mix(s.ao, sqrt(max(s.ao, .0)), .6 * k); s.glow *= 1. - k; }
/** snow on a living back: lies in the resting body (vO), so that it moves along with the skin */
void snowOnBack(inout Surface s, vec3 rest, vec3 N, float dist){ if (uSnow.x < .5) return; float a = sn3(rest * 2.6), b = sn3(rest * 11.), c = dist < 16. ? sn3(rest * 47.) : .5, k = smoothstep(.70, .98, N.y + (a - .5) * .55 + (b - .5) * .42 + (c - .5) * .30) * .86; s.color = mix(s.color * .92, FRESH, k); s.rough = mix(s.rough, .85, k); s.wet *= 1. - k; s.normal = normalize(mix(s.normal, N, .5 * k)); }
void snowOn(inout Surface s, vec3 P, vec3 N){ if (uSnow.x < .5) return; s.wet *= .35; /* crimson leaves (plants/) keep their colour */ float red_ = s.through.r > 2.2 ? .22 : 1.; vec3 M = normalize(N + s.normal * .8); float l = dot(s.color, vec3(.3, .6, .1)); s.color = mix(s.color, vec3(l) * vec3(.96, 1., 1.05) + .012, uSnow.z * red_); whiten(s, P, N, snowLies(P, M, .35) * red_); }
`
/** trenches: shape (net of points and picture). Needs uNoise */
export const DIG = /* glsl */`
/** the torn, lumpy top of what was dug: x in metres (already moved aside by digWarp) */
vec2 digWarp(vec2 x, out vec4 n, out vec4 m, float l){ n = textureLod(uNoise, x * .83, l) - .5; m = textureLod(uNoise, x * 2.9 + .4, l) - .5; return x + n.rg * .13 + m.gb * .045; }
float digTop(vec2 y, vec4 n, vec4 m){ vec4 f = digRaw(y); float b = bumpRaw(y), l = m.r * 1.3 + n.b; return -f.r * (1. + .16 * l) + f.g * (1. - smoothstep(.01, .12, f.r)) * (1. + .6 * l) + b * (1. + .6 * l) + l * .035 * f.a; }
float digLift(vec2 x, float s){ if (s > .3) return 0.; vec4 n, m; vec2 y = digWarp(x, n, m, s < .05 ? 0. : 1.); if (s < .2) return digTop(y, n, m); float e = s * .25; return .25 * (digTop(y + vec2(e, e), n, m) + digTop(y + vec2(-e, e), n, m) + digTop(y + vec2(e, -e), n, m) + digTop(y - vec2(e, e), n, m)); }
`
/** and look. Needs SHADE */
export const DUG = /* glsl */`
/** light, colour and direction in the trenches */
void dugOut(inout Surface s, vec3 P, vec2 x, float dist){ if (uDigAt.w < .5) return; vec2 e0 = abs(x - uDigAt.xy); if (max(e0.x, e0.y) > uDigAt.z) return; vec4 n, m; vec2 y = digWarp(x, n, m, 0.); const float E = .22, e = .028; float a = digTop(y + vec2(E, 0.), n, m), b = digTop(y - vec2(E, 0.), n, m), c = digTop(y + vec2(0., E), n, m), d = digTop(y - vec2(0., E), n, m), h = digTop(y, n, m); vec4 f = digRaw(y); float b0 = bumpRaw(y); if (abs(a) + abs(b) + abs(c) + abs(d) + abs(h) + f.b < .002) return;
  vec2 g = vec2(digTop(y + vec2(e, 0.), n, m) - digTop(y - vec2(e, 0.), n, m), digTop(y + vec2(0., e), n, m) - digTop(y - vec2(0., e), n, m)) / (2. * e); float torn = clamp(max(f.a, b0 * 8.) + smoothstep(.02, .10, f.r), 0., 1.); vec4 k = textureLod(uNoise, x * 7.3, 0.) - .5, q = textureLod(uNoise, x * 17. + .3, 0.) - .5; float steep = length(g); g += (k.rg * .9 + q.gb * .7) * torn * smoothstep(12., 2., dist);
  float fade = smoothstep(26., 8., dist); vec3 M = s.normal; M = normalize(vec3(M.x / max(M.y, .2) - g.x * mix(.5, 1., fade), 1., M.z / max(M.y, .2) - g.y * mix(.5, 1., fade))); s.normal = M; float in_ = clamp((.25 * (a + b + c + d) - h) / .30, 0., 1.);
  // the low sun: what stands between this point and it
  vec2 to = uSun.xz / max(length(uSun.xz), .01); float up = uSun.y / max(length(uSun.xz), .01), t = .05, dark = 0.; for (int i = 0; i < 6; i++) { float o = digTop(y + to * t, n, m) - h - t * up; dark = max(dark, o / (.02 + t * .16)); t *= 1.62; } sunExtra = 1. - clamp(dark, 0., 1.);
  // light goes round in snow: hollows are blue, not black
  s.ao *= mix(1., .58, in_); s.color *= mix(vec3(1.), vec3(.74, .86, 1.), in_ * .75) * (1. + .10 * k.b * torn); s.rough = mix(s.rough, .88, torn); s.glow += vec3(.62, .82, 1.) * .045 * in_ * around(P, vec3(0., 1., 0.));
  float soft = max(winterAt(x).a, .05), lake = smoothstep(.4, .8, winterAt(x).r), sunk = f.r / soft, bare = smoothstep(.90, 1.08, sunk + (n.b + k.r) * .30) * smoothstep(.05, .14, f.r); { /* on the ice a foot presses the last snow to a grey crust: the dark comes through it softly, only on the flat floor, never up the walls */ bare = mix(bare, smoothstep(.80, 1.25, sunk + n.b * .22 + k.r * .16 + q.g * .12) * smoothstep(.05, .16, f.r) * smoothstep(1.3, .35, steep), lake); /* under the snow lies earth, on the lake ice */ s.color = mix(s.color, mix(vec3(.20, .165, .13) * (.75 + 1.1 * (k.g + .5) * .8), mix(vec3(.40, .47, .52), vec3(.17, .23, .27), smoothstep(-.10, .45, k.b + n.g * .6 + q.r * .4)), lake), bare * .72); s.rough = mix(s.rough, .42, bare * lake); }
  if (f.b > .01) { float w = f.b + (n.g + m.r) * .5 + k.g * .35, soak = smoothstep(.16, .52, w), pool = smoothstep(.50, .86, w), drop = smoothstep(.16, .22, q.r + k.b * .5) * smoothstep(.02, .25, f.b); s.color = mix(s.color, mix(vec3(.56, .050, .034), vec3(.215, .010, .006), max(pool, drop * .55)), max(soak * .93, drop * .9)); s.rough = mix(s.rough, .30, pool); s.wet = max(s.wet, .4 * pool); s.glow *= 1. - soak; } }
`
/** snow and ice on the ground. Needs uNoise and the lines above */
export const GROUND = /* glsl */`
struct Snow { vec3 c; float h; vec2 sl; float rough; float ice; float worn; };
/** the noise picture repeats after 1/s metres: two turned copies, exchanged in patches of some metres, so that no pattern comes back */
vec4 loose(vec2 x, float s, float l){ float k = smoothstep(.40, .60, textureLod(uNoise, x * .083 + .21, 0.).b); vec2 y = mat2(.788, .616, -.616, .788) * x; return k <= 0. ? textureLod(uNoise, x * s, l) : k >= 1. ? textureLod(uNoise, y * s * .79 + .37, l) : mix(textureLod(uNoise, x * s, l), textureLod(uNoise, y * s * .79 + .37, l), k); }
/** where feet really go: ways and places beaten down, between them snow that only a few have crossed */
float beaten(vec2 x, float g){ float a = textureLod(uNoise, x * .037 + .13, 0.).g, b = textureLod(uNoise, mat2(.6, .8, -.8, .6) * x * .117, 0.).r; return clamp(g * (.25 + 1.5 * smoothstep(.30, .66, a * .6 + b * .4)), 0., 1.); }
/** a coarse level of the noise picture drawn as a smooth curve (cubic B-spline by four looks): with plain straight pieces between its points the slope jumps, and a low sun shows every point as a dark or bright block */
vec4 curved(vec2 u, int l){ vec2 n = vec2(textureSize(uNoise, l)), p = u * n - .5, f = fract(p), g = 1. - f; p -= f; vec2 a = g * g * g / 6., d = f * f * f / 6., b = (4. - 6. * f * f + 3. * f * f * f) / 6., c = 1. - a - b - d, s = a + b, t = c + d, q = (p - .5 + b / s) / n, r = (p + 1.5 + d / t) / n; float k = float(l); return s.y * (s.x * textureLod(uNoise, q, k) + t.x * textureLod(uNoise, vec2(r.x, q.y), k)) + t.y * (s.x * textureLod(uNoise, vec2(q.x, r.y), k) + t.x * textureLod(uNoise, r, k)); }
uniform vec4 uBare; float bareAt(vec2 x){ vec2 d = x - uBare.xy; float q = length(d) / uBare.z; return q > 1.4 ? 0. : uBare.w * smoothstep(1.3, .55, q + (textureLod(uNoise, x * .031, 2.).b - .5) * .9); }
float snowRise(vec2 x, vec4 w){ vec4 a = curved(x * .31, 3), b = curved(x * 1.37 + .3, 2), d = textureLod(uNoise, x * 5.3, 1.); float soft = (a.r - .5) * .098 + (b.g - .5) * .013 + (d.b - .5) * .0016;
  // under crowns lumps have come down and left pits; where many feet went it is kneaded
  float g_ = beaten(x, w.g), knead = g_ > .1 ? (loose(x, .61, 0.).g - .5) * .085 + (loose(x + 3.7, 2.3, 0.).r - .5) * .034 + (a.b - .5) * .05 : 0.; return mix(soft, knead, smoothstep(.15, .7, g_)) * (1. - .97 * w.r * (1. - smoothstep(.46, .60, a.g * .6 + b.r * .4 - .30 * bareAt(x)))); }
/** x in metres, e = width of a point */
Snow snowGround(vec2 x, float e){ Snow s; vec4 w = winterAt(x), a = textureLod(uNoise, x * .31, 0.), b = textureLod(uNoise, x * 1.37 + .3, 0.), f = textureLod(uNoise, x * 7.7, 0.), v = textureLod(uNoise, x * .043, 0.); e = max(e, .004); s.h = snowRise(x, w); s.sl = -vec2(snowRise(x + vec2(e, 0.), w) - snowRise(x - vec2(e, 0.), w), snowRise(x + vec2(0., e), w) - snowRise(x - vec2(0., e), w)) / (2. * e);
  s.c = FRESH * (.92 + .10 * a.g) * mix(vec3(1.), vec3(.97, 1., 1.03), b.r); s.rough = .80; s.sl += (f.rg - .5) * .05; w.g = beaten(x, w.g); s.worn = w.g; vec4 bl = w.g > .05 ? loose(x + 1.9, 1.07, 0.) : b;
  // trodden: grey slush with earth and straw pressed into it, more where more feet go
  float dirt = smoothstep(.18, .85, w.g + (bl.g - .5) * .75 + (a.b - .5) * .35), bare = smoothstep(.62, 1.05, w.g + (bl.r - .5) * .55 + (f.g - .5) * .25); s.c = mix(s.c, vec3(.42, .39, .355) * (.7 + .6 * f.b), dirt * .72); s.c = mix(s.c, vec3(.105, .078, .056) * (.55 + .9 * f.r), bare * .9); s.rough = mix(s.rough, .55, dirt * .7);
  // ice: black and clear where the wind has swept it, with white cracks, old bubbles and frost
  float open = w.r * (1. - smoothstep(.40, .56, v.r * .45 + a.g * .33 + b.r * .22 - .30 * bareAt(x))) * (1. - smoothstep(.055, .095, w.a)); s.ice = open; if (open > .003) { vec2 q = x + (a.rg - .5) * 2.6; float c1 = abs(textureLod(uNoise, q * .061, 0.).r - .5), c2 = abs(textureLod(uNoise, q * .113 + .37, 0.).g - .5), c3 = abs(textureLod(uNoise, q * .29 + .11, 0.).b - .5), crack = max(max(smoothstep(.010, .0, c1), .8 * smoothstep(.009, .0, c2)), .45 * smoothstep(.016, .0, c3)), milk = smoothstep(.45, .75, v.b * .5 + a.b * .5); vec3 ice = mix(vec3(.018, .034, .042), vec3(.20, .27, .30), .55 * milk); ice = mix(ice, vec3(.55, .62, .66), crack * .75); ice = mix(ice, vec3(.5, .55, .6), .16 * smoothstep(.5, .8, f.r)); s.c = mix(s.c, ice, open); s.rough = mix(s.rough, mix(.13, .42, max(crack, milk * .5)), open); s.sl *= 1. - .93 * open; }
  return s; }
`
