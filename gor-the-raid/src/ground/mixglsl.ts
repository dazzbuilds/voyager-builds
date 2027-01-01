import { WATER_GLSL } from '../water/bodies'
import { TRUNK_GLSL } from './trunks'
import { MASKS_GLSL } from './bake'
import { LITTER, LITTER_GLSL } from './litter'
import { GROUND } from '../winter/glsl'
/* What lies at a place of the ground: materials, relief in metres, wetness. Used by the painter of the cache (cache.ts), by the vertex shaders of the leaves in it and, without the fine parts, by the far land and the steep walls (index.ts). */
/** A floor that nobody sweeps (docs/WILD_AMAZON.md, number 1). Leaves lie everywhere under the crowns; bare silt shows only in torn patches of 2 to 10 m (washed out by the flood, trampled, about a sixth of the floor), and at their edges the leaves are heaped up. Shares and heights GUESS.
   patchAt: x = bare 0..1 with a torn edge, y = heap of leaves 0..1, z = bare 0..1 with a soft edge, for heights (with the torn one the ground broke off in teeth 4 cm high). Whoever wants to know where the bare patches are (seedlings) takes the same formula. */
export const PATCH_GLSL = /* glsl */`
#ifndef PATCH
#define PATCH
vec3 patchAt(vec2 x, vec4 A, vec4 B, vec4 n1, vec4 n2){ vec2 q = vec2(.857 * x.x - .515 * x.y, .515 * x.x + .857 * x.y) * .055; vec4 n = textureLod(uNoise, q, 0.); vec2 s = textureLod(uNoise, q, 2.6).ra; float k = .22 * (A.r - .25) + .45 * B.r + .12 * (B.a - .1) - .25 * (A.g - .2) - .5, v = n.a + k + .30 * (n1.r - .5) + .16 * (n2.g - .5); /* the heap follows only the soft shape of the patch: leaves blown and washed together make gentle ridges, half a metre to a metre wide, no walls */ return vec3(smoothstep(.165, .215, v), exp(-pow((s.y + k - .115) / .055, 2.)) * smoothstep(.38, .56, s.x), smoothstep(.02, .30, s.y + k)); }
/** leaves as they are left then */
void floorOf(inout vec4 A, vec4 B, vec3 p){ A.g = clamp(mix(max(A.g, .68 - .16 * B.b), A.g * .30 + .16, p.x) + .40 * p.y, 0., 1.); A.r *= mix(.40, .8, p.x); }
/** height of the heaps and of the hummocks of rotten leaves and soil, metres. Soft shapes only (slopes up to 25 degrees): what is rough on them are the leaves */
float heapOf(vec2 x, vec3 p, vec4 B){ vec2 n = textureLod(uNoise, x * .17, 3.).ba; return (1. - .8 * B.a) * p.y * (.026 + .040 * n.x) + (1. - .75 * p.z) * (1. - .7 * B.a) * (1. - .8 * B.r) * ((n.y - .5) * .132 + (textureLod(uNoise, x * .73, 2.).a - .5) * .034 + .008); }
#endif
`
/** relief of the six materials from lowest to highest, metres (builder B7, RNG in scripts/ground/ground.py) */
export const MM = `const float MM[7] = float[7](.030, .020, ${((LITTER[0]?.mm ?? 60) / 1000).toFixed(3)}, .025, .040, .030, .030);`
export const MATERIAL_GLSL = /* glsl */`uniform mediump sampler2DArray uGroundC, uGroundN;
#ifndef NOISE
#define NOISE
uniform sampler2D uNoise;
#endif
${WATER_GLSL}${MASKS_GLSL}${LITTER_GLSL}${PATCH_GLSL}${MM}
struct Mat { vec3 c; float h; vec2 s; float rough; float open; };
vec2 turned(vec2 v, float c, float s){ return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
float h21(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec4 h44(vec2 p){ vec4 q = fract(p.xyxy * vec4(.1031, .1030, .0973, .1099)); q += dot(q, q.wzxy + 33.33); return fract((q.xxyz + q.yzzw) * q.zywx); }
/** one six-cornered piece, turned and shifted by dice, so that no pattern repeats; the ripples of the sand come from one current and turn by 11 degrees at most, otherwise they cross like a net. part: 1 height only, 2 colour too, 3 all */
void piece(inout Mat m, inout float sum, float L, vec2 u, float lod, ivec2 id, float w, int part){ if (w < .04) return; float a = fract(sin(dot(vec2(id), vec2(12.9898, 78.233)) + L * 3.1) * 43758.5453), t = L == 1. ? (a - .5) * .4 : a * 6.28319, c = cos(t), s = sin(t); vec3 q = vec3(turned(u, c, s) + vec2(a * 7.31, a * 13.7), L); vec4 C = textureLod(uGroundC, q, lod); w *= .30 + C.a; m.h += w * C.a; if (part > 1) m.c += w * C.rgb; if (part > 2) { vec4 N = textureLod(uGroundN, q, lod); m.s += w * turned(vec2(N.r, 1. - N.g) * 2. - 1., c, -s); m.rough += w * N.b; m.open += w * N.a; } sum += w; }
Mat material(float L, vec2 u, float lod, int part){ Mat m = Mat(vec3(0.), 0., vec2(0.), 0., 0.); float sum = 0.; vec2 q = mat2(1., 0., .57735, 1.1547) * u * 1.8; ivec2 b = ivec2(floor(q)); vec3 f = vec3(fract(q), 0.); f.z = 1. - f.x - f.y; vec3 w; ivec2 i, j, k; if (f.z > 0.) { w = vec3(f.z, f.y, f.x); i = b; j = b + ivec2(0, 1); k = b + ivec2(1, 0); } else { w = vec3(-f.z, 1. - f.y, 1. - f.x); i = b + 1; j = b + ivec2(1, 0); k = b + ivec2(0, 1); } w = pow(w, vec3(7.)); w /= w.x + w.y + w.z; piece(m, sum, L, u, lod, i, w.x, part); piece(m, sum, L, u, lod, j, w.y, part); piece(m, sum, L, u, lod, k, w.z, part); float r = 1. / max(sum, 1e-4); m.c *= r; m.h *= r; m.s *= r; m.rough = part > 2 ? m.rough * r : .75; m.open = part > 2 ? m.open * r : .8; return m; }
#ifdef TRUNKS
${TRUNK_GLSL}
#else
float skirtAt(vec2 x){ return 0.; }
#endif
/** masks and noise of a place */
struct Site { vec4 A, B, I, n0, n1, n2; float land, level, over, heap, bare, forest; vec3 N; int a, b, litter; float border, third, steep; };
/** 1 = under the trees, where no pale smooth earth lies: humus there (layer of its own, scripts/wild/humus.py). 0 = water side, the open sand bar and the hunt place (x 0 to 24, z -6 to 9); borders soft and crooked */
float forestAt(vec2 x, Site s){ vec2 q = x + (s.n1.rg - .5) * 3.4 + (s.n2.gb - .5) * .8; float keep = 1. - smoothstep(.3, 3.5, length(max(abs(q - vec2(12., 1.5)) - vec2(12., 7.5), 0.))), /* the open sand bar of the hunt, no other open sandy place */ bar = (1. - smoothstep(17., 22., length(q - vec2(4., 3.) - vec2(20., -8.) * clamp(dot(q - vec2(4., 3.), vec2(20., -8.)) / 464., 0., 1.)))) * smoothstep(.55, .8, s.B.b) * smoothstep(.2, .45, s.B.r) * (1. - smoothstep(.45, .75, s.over + (s.n1.b - .5) * .2)); return smoothstep(.08, .30, s.over + (s.n1.r - .5) * .16 + (s.n2.r - .5) * .06) * (1. - keep) * (1. - bar); }
Site siteAt(vec2 x){ Site s; vec2 m = landUv(x); s.A = maskA(m); s.B = maskB(m); s.I = poolInfo(poolUv(x)); s.n0 = textureLod(uNoise, x * .037, 0.); s.n1 = textureLod(uNoise, x * .17, 0.); s.n2 = textureLod(uNoise, x * .73, 0.); vec3 patch_ = patchAt(x, s.A, s.B, s.n1, s.n2); s.bare = patch_.x; s.heap = heapOf(x, patch_, s.B); floorOf(s.A, s.B, patch_); s.litter = litterAt(zoneAt(landUv(x + (s.n1.rg - .5) * 7. + (s.n2.rg - .5) * 1.6)), s.n1); s.land = landHeight(x); s.N = normalize(vec3(landHeight(x - vec2(.25, 0.)) - landHeight(x + vec2(.25, 0.)), .5, landHeight(x - vec2(0., .25)) - landHeight(x + vec2(0., .25)))); s.level = poolSink(poolAt(poolUv(x))); s.over = s.land + micro(x) - s.level; s.heap *= smoothstep(-.02, .06, s.over);
  s.forest = forestAt(x, s); /* under the trees only the middle of a trodden way stays bare */ s.B.a *= mix(1., smoothstep(.35, .8, s.B.a), s.forest); /* sandy places under the trees get their leaves too */ float sandy = s.forest * smoothstep(.15, .45, s.B.r); s.B.r *= 1. - .85 * s.forest; s.A.g = max(s.A.g, .5 * sandy);
#ifdef TRUNKS
  vec3 tr; s.over += skirtAt(x, tr); s.B.a *= 1. - .8 * tr.x; s.A.r *= 1. - .6 * tr.y; s.A.g = min(1., s.A.g + .75 * tr.y + .15 * tr.x); s.A.b = min(1., s.A.b + 1.05 * tr.z * step(.02, s.over)); s.A.a = min(1., s.A.a + .20 * tr.x);
#endif
  return s; }
/** the same heaps alone, for their slope */ float heapAt(vec2 x){ vec2 m = landUv(x); vec4 A = maskA(m), B = maskB(m); return heapOf(x, patchAt(x, A, B, vec4(.5), vec4(.5)), B); }
/** which two of the six lie here, borders frayed by noise */
void strongest(inout Site s){ s.steep = smoothstep(.84, .70, s.N.y); float w[7]; vec4 j = (s.n1 - .5) * .62 + (s.n2 - .5) * .46;
  w[0] = s.A.r * (1. - s.I.a) + j.r * .8 + s.steep * .5 + .62 * s.bare * (1. - s.B.r); w[1] = s.B.r * 1.05 + j.g * .7; w[2] = .16 + s.A.g * .95 + j.b * .9 + (s.n0.r - .5) * .35 - s.steep * .9 - .30 * s.bare + (s.over < 0. ? .10 * smoothstep(.35, 0., -s.over) : 0.); w[3] = s.I.a * 1.15 + j.r * .5; w[4] = s.A.b * 1.15 + j.a * 1.1 - .10; w[5] = s.B.a * 1.05 + j.g * .7;
  /* under the trees grey mud and sand give way to the forest earth */ w[6] = -9.; if (s.forest > 0.) { float v = max(w[0], w[1]) + .06; w[6] = mix(-.6, v, s.forest); w[0] = mix(w[0], -.6, s.forest); w[1] = mix(w[1], -.6, s.forest); }
  s.a = 0; s.b = 1; float wa = -9., wb = -9., wc = -9.; for (int i = 0; i < 7; i++) { float v = w[i]; if (v > wa) { wc = wb; wb = wa; s.b = s.a; wa = v; s.a = i; } else if (v > wb) { wc = wb; wb = v; s.b = i; } else wc = max(wc, v); } s.border = wa - wb; s.third = clamp((wb - wc) * 5., 0., 1.); }
/** cut banks: colour of the bed by height above low water, from the land's own list (index.ts, beds()) */
uniform vec4 uBeds[12], uBedKind[12]; uniform int uBedMany;
vec3 layers(float y, out vec4 kind){ int k = 0; for (int i = 0; i < uBedMany - 1; i++) if (y > uBeds[i].w) k = i + 1; kind = uBedKind[k]; return uBeds[k].rgb; }
vec3 layers(float y){ vec4 k; return layers(y, k); }
/** colour of large patches: older and fresher, damp and pale; humus of the closed forest darkens every mud, rust only in thin rims */
vec3 tinted(vec3 c, float h, Site s){ float dark = (1. - s.B.b) * (1. - s.B.r); int k = s.a; if (k == 5 || k == 0) c *= mix(vec3(1.02, .97, .88), vec3(.76, .63, .48), dark); else if (k == 1 || k == 3) c *= mix(vec3(1.), vec3(.74, .63, .48), dark); c *= mix(vec3(.74, .75, .78), vec3(1.20, 1.14, 1.02), smoothstep(.25, .75, s.n0.g * .6 + s.n1.b * .4)) * (.86 + .28 * s.n2.a); float rust = s.B.g * smoothstep(.48, .66, s.n2.r) * (.35 + .65 * s.n1.a); return mix(c, vec3(.215, .082, .030) * (.6 + .8 * h), rust * .55); }
/** the dark edge along water: 10 to 42 cm of soaked ground measured along the slope, never the same width twice, at most 20 cm high on a steep bank */
float shoreAt(Site s){ if (s.over > .22) return 0.; float along = s.over / max(length(s.N.xz) / max(s.N.y, .2), .05), wide = .10 + .32 * smoothstep(.36, .64, s.n1.r * .5 + s.n2.b * .5); return (1. - smoothstep(.62 * wide, wide, along + (s.n2.g - .5) * .06)) * (1. - smoothstep(.10, .20, s.over)); }
/** how wet: rain damp everywhere, soaked near water */
float wetAt(Site s){ float shore = max(shoreAt(s), .6 * (1. - smoothstep(.0, .055 + .05 * s.n1.r, s.over))); return max(clamp(s.A.a * .95 + .30 * (s.n1.g - .5) + .22 * (s.n0.b - .5), 0., 1.), shore); }
/** height of the water that stands in the hollows of the ground, metres from the land (a film: it shows only where the relief is lower) */
float table(float wet, Site s){ return wet < .52 ? -1. : -.030 + (wet - .80) * .085 + (s.n0.a - .5) * .026; }
${GROUND}`
export const RELIEF_GLSL = /* glsl */`
uniform sampler2D uPress; /** x0 z0 of the piece, 1 / metres that uPress is wide, metres per point */ uniform vec4 uWin; uniform float uLod, uPressed;
/** upper limit, time, added earth */ vec3 pressAt(vec2 x){ return uPressed < .5 ? vec3(.25, 0., 0.) : textureLod(uPress, (x - uWin.xy) * uWin.z, 0.).rgb; }
/** ground worked by many feet: dents with rims that cut into one another, metres */
float trodden(vec2 x){ float h = 0.; x += (textureLod(uNoise, x * .55, 0.).rg - .5) * .16; for (int o = 0; o < 2; o++) { float g = o == 0 ? 3.3 : 8.1; vec2 q = x * g + 7.7 * float(o), c = floor(q); for (int y = -1; y < 2; y++) for (int i = -1; i < 2; i++) { vec2 id = c + vec2(i, y); vec4 r = h44(id + 3.7 * float(o)); if (r.w > .78) continue; vec2 p = q - id - r.xy; float a = r.z * 6.283; p = turned(p, cos(a), sin(a)); p.y *= .72; float l = length(p) / (.30 + .28 * r.w); if (l > 1.7) continue; h += (o == 0 ? .030 : .010) * (.4 + .6 * r.z) * (.34 * exp(-pow((l - 1.12) * 4.4, 2.)) - smoothstep(1.02, .50, l)); } } return h; }
/** beside a print the ground is squeezed up in one piece and what lay on it is trodden down: the fine relief calms there, so the walls stay clean */ float beside(float H, float up, Site s, vec2 x){ float base = s.heap + micro(x) * .8; return base + (H - base) * (1. - .7 * smoothstep(.0005, .007, up)); }
/** metres above the land of the height picture, without prints */
float upTo(vec2 x, Site s, float h, float t, float hb){ float mm = mix(MM[s.a], MM[s.b], t), l = (s.a == 2 ? 1. - t : 0.) + (s.b == 2 ? t : 0.); float worn = max(s.B.a, (.45 * s.A.r + .4 * s.I.a) * (1. - .8 * s.bare)) * (1. - .7 * l) * (1. - s.B.r); mm *= 1. - .40 * l; /* the leaves painted one by one bring their own relief */ return skirtAt(x) + micro(x) * .8 + s.heap + (mix(h, hb, t) - .5) * mm + l * (.004 + .012 * s.A.g) + (worn > .05 ? worn * trodden(x) : 0.); }
float blendAt(Site s, float h, float k){ return smoothstep(.10, -.10, s.border / .55 + (h - k) * 1.1) * smoothstep(.36, .26, s.border) * s.third; }
/** x y = height with and without water in the hollows, z = depth of a print here, w = wetness */
vec4 heightAt(vec2 x, Site s){ if (uSnow.x > .5) { float h = snowRise(x, winterAt(x)); vec3 p = pressAt(x); float k = clamp(.5 + .5 * (h - p.x) / .006, 0., 1.); h = mix(h, p.x, k) + p.z; return vec4(h, h, k * max(0., -p.x), 0.); } vec2 u = x * .5; Mat m = material(layerOf(s.a, s.litter), u, uLod, 1); float t = 0., hb = m.h; if (s.border < .36 && s.third > 0.) { hb = material(layerOf(s.b, s.litter), u, uLod, 1).h; t = blendAt(s, m.h, hb); } vec3 p = pressAt(x); /* a foot sinks into the ground as it lies there, hummocks and heaps with it */ float lie = p.x + s.heap, H = beside(upTo(x, s, m.h, t, hb), p.z, s, x), was = H - s.heap, k = clamp(.5 + .5 * (H - lie) / .005, 0., 1.), in_ = k * smoothstep(.01, -.006, p.x); H = mix(H, lie, k) - .005 * k * (1. - k) + in_ * was * .16 + p.z; float wet = wetAt(s), w = table(wet, s); if (s.over < 0. || (p.x < -.003 && uTime - p.y < 150.)) w = -1.; return vec4(max(H, w), H, in_ * max(0., -p.x) , wet); }
`
