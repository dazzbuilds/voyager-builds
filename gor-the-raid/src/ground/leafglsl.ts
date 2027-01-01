/* Shapes of fallen leaves and twigs, used for the litter picture and for the loose leaves. Kinds follow docs/forest/plants.json (forms KNOWN, brown colours of old leaves GUESS):
   0 laurel, narrow and smooth   1 "Dryophyllum", long and toothed   2 katsura, round   3 Erlingdorfia (plane family), three parts with bays
   4 Marmarthia, broad with drip tip   5 nyssa, wide towards the tip   6 ginkgo fan   7 dawn redwood: whole twig with needles */
export const LEAF_GLSL = /* glsl */`
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
vec4 h42(vec2 p){ vec4 q = fract(p.xyxy * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
/** length of the kinds in metres, middle */ float leafLength(int k){ return k == 0 ? .10 : k == 1 ? .115 : k == 2 ? .055 : k == 3 ? .15 : k == 4 ? .12 : k == 5 ? .09 : k == 6 ? .06 : .10; }
/** half width at y (0 foot, 1 tip), in lengths */
float leafHalf(int k, float y, float x){
  if (y < 0. || y > 1.) return -1.;
  float s = sin(3.1416 * pow(y, .85));
  if (k == 0) return .155 * pow(s, .9);
  if (k == 1) return .165 * pow(s, .75) * (.90 + .16 * fract(y * 13.)) * (y > .96 ? .6 : 1.);
  if (k == 2) return .46 * pow(max(0., 1. - pow(abs(y - .46) / .54, 2.4)), .52) * (1. + .022 * sin(y * 62.)) * (y < .46 ? 1. : .96);
  if (k == 4) return .30 * pow(sin(3.1416 * pow(y, .72)), 1.) * (1. - .75 * smoothstep(.78, .98, y)) + .012;
  if (k == 5) return .24 * pow(sin(3.1416 * pow(y, 1.35)), .75);
  return -1.; }
/** p: x sideways, y from foot 0 to tip 1, in lengths. returns x inside (> 0, distance to the edge), y veins 0..1, z height profile 0..1, w thickness of flesh */
vec4 leafShape(int k, vec2 p, float seed){
  float ax = abs(p.x), stalk = p.y > -.075 && p.y < .06 ? .010 - abs(p.x + .02 * sin(p.y * 9. + seed * 6.)) : -1., in_ = -1., v = 0.;
  if (k == 7) { float w = .20 * smoothstep(0., .12, p.y) * (1. - .75 * smoothstep(.45, 1., p.y)), q = p.y * 24. - ax * 5., n = abs(fract(q) - .5) * 2.; float body = p.y > 0. && p.y < 1. ? min(w - ax, (.60 - n) * .020) : -1., stem = p.y > -.07 && p.y < .97 ? .009 - ax : -1.; in_ = max(body, stem); return vec4(in_, step(0., stem), .5, 1.); }
  if (k == 6) { vec2 c = p - vec2(0., .02); float r = length(c), a = atan(c.x, c.y); in_ = min(.93 + .03 * sin(a * 17. + seed * 9.) - .10 * exp(-pow(a * 9., 2.)) - r, (.60 - abs(a)) * r); v = smoothstep(.35, .5, abs(fract(a * 15.) - .5)) * .6; return vec4(max(in_, stalk), v, .5 + .3 * sin(a * 3.), 1.); }
  if (k == 3) { vec2 c = p - vec2(0., .06); in_ = -1.; v = 0.;
    for (int i = -1; i < 2; i++) { float t = float(i) * (.92 + .1 * seed), L = i == 0 ? .92 : .60; vec2 q = vec2(cos(t) * c.x - sin(t) * c.y, sin(t) * c.x + cos(t) * c.y) / L; float y = q.y, w = .165 * pow(max(0., sin(3.1416 * pow(clamp(y, 0., 1.), .62 + .35 * step(.5, abs(float(i)))))), .7) * (1. + (i == 0 ? .75 : .35) * sin(y * 11.5 + 3.4) * smoothstep(.22, .5, y)); float e = y > 0. && y < 1. ? (w - abs(q.x)) * L : -1.; if (e > in_) in_ = e; float s = abs(fract((y - abs(q.x) * .9) * 6.) - .5); v = max(v, (1. - smoothstep(.006, .018, abs(q.x))) * step(0., y) * step(y, .97)); if (e > 0.) v = max(v, .5 * (1. - smoothstep(.0, .06, s))); }
    return vec4(max(in_, stalk), v, .5, 1.); }
  float w = leafHalf(k, p.y, p.x); in_ = w - ax; float n = k == 1 ? 13. : k == 2 ? 5. : 8., s = abs(fract((p.y - ax * (k == 2 ? .5 : .75)) * n) - .5);
  v = max(1. - smoothstep(.004, .014, ax), .55 * (1. - smoothstep(.0, .05, s))); return vec4(max(in_, stalk), v, clamp(ax / max(w, .02), 0., 1.), 1.); }
/** old leaf colours, linear: t = age and kind of decay */
vec3 leafColour(int k, vec4 r){
  vec3 c = r.x < .32 ? vec3(.128, .070, .035) : r.x < .54 ? vec3(.205, .130, .070) : r.x < .78 ? vec3(.060, .037, .021) : r.x < .93 ? vec3(.140, .112, .080) : r.x < .975 ? vec3(.270, .175, .060) : vec3(.150, .052, .026);
  if (k == 7) c = mix(vec3(.20, .078, .028), vec3(.10, .045, .02), r.x); if (k == 6) c = mix(c, vec3(.27, .19, .075), .5); if (k == 0) c *= vec3(.85, .82, .9);
  return c * (.72 + .6 * r.y); }
`
