import type * as THREE from 'three'
import { REGION, WIDE } from './book'
import { BARK_UV } from './format'
import { WOOD_FRAGMENT, WOOD_VERTEX } from './dead'
import { SPLASH_GLSL } from '../ground/trunks'
import { noise } from '../ground/noise'
/* Where a point of a plant is (stage, lean, wind, visitor) and what it looks like. */
/** pushes and the one common wind come from W17 (src/touch/glsl.ts) as soon as that file exists; until then the visitor pushes without swinging back and the wind is made here */
const touch = import.meta.glob<{ TOUCH: string; touchUniforms: Record<string, THREE.IUniform> }>('../touch/glsl.ts', { eager: true })['../touch/glsl.ts']
export const touchUniforms: Record<string, THREE.IUniform> = { ...touch?.touchUniforms, /** soft clouds, the same picture as on the ground: the twigs of far bare crowns (twigs()) */ uNoise: { get value() { return noise() }, set value(_) { /* there is only one */ } } }
const TOUCH = touch?.TOUCH ?? /* glsl */`
/** xyz = how far a light leaf at p is pushed aside (m), w = trampled 0..1 */
vec4 touchAt(vec3 p){ vec3 v = p - vec3(uEye.x, clamp(p.y, uEye.y - 1.7, uEye.y + .1), uEye.z); float l = max(length(v), .01); return l < 1.6 ? vec4(v / l * (sqrt(l * l + .5) - l) * smoothstep(1.6, .7, l), 0.) : vec4(0.); }
/** the common wind at a place, 1 = strong gust. slow: 0 leaves, 1 trunks */
vec3 gustAt(vec2 p, float slow){ float t = uTime - slow * .8; return vec3(.86, 0., .5) * uWind * (.3 + .7 * smoothstep(-.5, 1., .6 * sin(dot(p, vec2(.09, .05)) - t * .7) + .4 * sin(dot(p, vec2(-.031, .07)) - t * .31))); }`
const LOOKUP = /* glsl */`
#ifdef LOOP
uniform int uDrawId;
#endif
uniform highp sampler2D uTable, uPlace, uLump; uniform highp usampler2D uList, uTwig; uniform highp sampler2D uKinds; uniform float uFlower, uThin; /** dials.ts: wind, look, share of twigs */ uniform vec4 uDial; /** x distances times this, y 0 = draw a stage whole (shadows), z stages exist from here (mirror: 1) */ uniform vec3 uStage;
const int WIDE = ${WIDE}, REGION = ${REGION}; ivec2 at(int i){ return ivec2(i % WIDE, i / WIDE); } vec4 entry(int region, int k){ return texelFetch(uTable, at((region * REGION + DRAW) * 2 + k), 0); }
int listed(int i){ uvec4 v = texelFetch(uList, at(i >> 2), 0); return int(v[i & 3]); }
float ramp(float a, float b, float x){ return smoothstep(a, b, x); }
/** metres from the eye to a plant with its foot at p, r = its radius (below 0). What hangs above the visitor is as far away as it is high (index.ts fill reckons the same) */
float aside(vec3 p, float r){ float l = max(0., length(p.xz - uEye.xz) + r);
#ifndef CAST
  if (uMir < .5) l = length(vec2(l, max(0., p.y - uEye.y)));
#endif
  return l; }
#ifdef TWIG
#define IN b.y < 0. ? 2. : ramp(.72 * b.y, b.y, d)      // b.x is the limit of the size there
#else
#define IN b.x < 0. ? 2. : ramp(b.x, b.y, d)
#endif
/** leans the axis of a plant: l = how far the top moves sideways per metre */ vec3 tilt(vec2 l, vec3 p){ vec3 a = normalize(vec3(l.x, 1., l.y)), v = vec3(a.z, 0., -a.x); return p * a.y + cross(v, p) + v * dot(v, p) / (1. + a.y); }
/** no two trees alike (WILD.md C): s2 = lost limbs as bits, sweep of the trunk (x z per metre squared), width of the crown (height 1 / width), negative = mirrored */
vec3 shape(vec3 p, vec4 s2){ float w = abs(s2.w), y = p.y / w; return vec3(p.x * s2.w + s2.y * y * y, y, p.z * w + s2.z * y * y); }
vec3 spin(float t, vec3 p){ float c = cos(t), s = sin(t); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
`
export const MOVE = /* glsl */`${TOUCH}
uniform vec4 uSight;
/** reeds, ferns and grass between the camera and him lean out of the way, to the side on which they stand; wood does not (flex) */
vec3 sight(vec3 p){ if (uSight.w <= 0.) return vec3(0.); vec2 a = uEye.xz, d = uSight.xz - a; float l = max(length(d), .01), t = dot(p.xz - a, d) / l; if (t < -.8 || t > l) return vec3(0.); vec2 o = vec2(-d.y, d.x) / l; float s = dot(p.xz - a, o), w = uSight.w * smoothstep(l, l * .72, t) * smoothstep(-.8, -.1, t); return abs(s) < w ? vec3(o.x, 0., o.y) * (s < 0. ? -1. : 1.) * (w - abs(s)) * 1.7 : vec3(0.); }
/** how much a point gives way, by its sway: thick wood does not, a leaf fully */ float flex(float s){ return smoothstep(.12, .5, s); }
/** a branch can swing aside only about as far as it is long: k (how much of the push D the point v follows) gets smaller, c = the trunk at the same height. A dinosaur in a thicket pushes by one or two metres; the outer half of every branch followed him, the trunk did not, and the wood between them became a wire several metres long */
float within(vec3 v, vec3 c, vec3 D, float k){ float s = k * length(D), most = .7 * distance(v, c) + .1 * max(v.y, 0.); return s > most ? k * most / s : k; }
/** pushes v (seen from its foot) aside by d. Its length stays, so nothing is stretched, and the leaf turns with it */
vec3 bend(vec3 v, vec3 d, inout vec3 N){ float l = length(v); if (l < 1e-4 || dot(d, d) < 1e-8) return v; vec3 a = v / l, b = normalize(v + d), c = cross(a, b); float k = dot(a, b); if (k > -.95) N = N * k + cross(c, N) + c * dot(c, N) / (1. + k); return b * l; }
/** swinging of branches and stems. Only place and sway count, so what touches with the same sway stays together */
vec3 swing(vec3 p, float s, float seed, float g){ float a = dot(p, vec3(.55, .35, .6)) + seed * 6.28, b = dot(p, vec3(9., 5., 7.)) + seed * 40., t = smoothstep(.55, .95, s); return min(1., max(p.y, 0.) * .7 + .1) * g * (s * s * .1 * vec3(sin(uTime * 1.7 + a), .7 * sin(uTime * 2.1 + a * 1.3), cos(uTime * 1.5 + a)) + t * .016 * vec3(sin(uTime * 3.3 + b), cos(uTime * 2.7 + b * 1.4), sin(uTime * 3.9 + b * .7)) + vec3(0., t * t * .012 * sin(uTime * 7. + dot(p, vec3(37., 11., 41.))), 0.)); }
`
/* Last safety for the visitor's eye: nothing of a plant comes nearer than about .4 m, softly from .8 m on (walk/WISHES.md, W12, metre 95.9).
   Wood gives way around the eye. A twig keeps its foot on the wood and turns about it as ONE stiff piece (a low plant about its root), so no leaf is stretched or torn; ahead of the eye it turns sideways out of the view. */
const LENS = /* glsl */`uniform vec4 uAhead;      // where the visitor looks; w = size of the free room, 0 = off
/** wanted distance for a distance d: R / 2 at the eye, unchanged from R on, no kink */ float room(float d, float R){ return d < R ? .5 * R + d * d / (2. * R) : d; }
vec3 clearWood(vec3 P){ vec3 c = P - uEye; float d = max(length(c), 1e-3); return d < uAhead.w ? uEye + c * room(d, uAhead.w) / d : P; }
/** P is a point of a twig, F its foot, v the twig from foot to tip */
vec3 clearTwig(vec3 P, vec3 F, vec3 v, float side, inout vec3 N){ float l = length(v), wide = min(.4 * l, .16), R = uAhead.w + 2. * wide; vec3 G = clearWood(F), c0 = G - uEye; if (uAhead.w <= 0. || length(c0) > R + l) return P;
  float t = clamp(-dot(c0, v) / (l * l), 0., 1.); vec3 c = c0 + v * t; float d = max(length(c), 1e-3), need = room(d, R) - d, front = dot(c, uAhead.xyz); vec3 p = P - F; if (need > 0.) {
    vec3 s = c - uAhead.xyz * front; s += normalize(cross(uAhead.xyz, vec3(0., 1., .01))) * (side < .5 ? -.02 : .02); vec3 q = normalize(mix(c / d, normalize(s), smoothstep(0., .3, front / d)));
    vec3 a = v / l, b = normalize(v + q * need / max(t, .35)), x = cross(a, b); float k = dot(a, b); if (k > -.95) { p = p * k + cross(x, p) + x * dot(x, p) / (1. + k); N = N * k + cross(x, N) + x * dot(x, N) / (1. + k); } }
  return G + p; }
`
export const VERTEX = (region: string) => /* glsl */`float redTree(float seed, float keep){ return uSnow.x > .5 && fract(seed * 29.7 + .13) < (keep < .06 ? .20 : keep > .45 && keep < .86 ? .26 : 0.) ? 1. : 0.; }
in vec4 position, normal, extra; in vec2 uv; out vec2 vU; /** wood, dead.ts woodOf */ out vec4 vW; /** layers of fresh wood, old wood, rot, moss; -1 not there yet */ uniform highp vec4 uWood; flat out vec4 vD; /** where the picture of a twig lies in its layer, when the card is drawn larger than the twig; else 0 */ flat out vec4 vR; flat out ivec3 vK; flat out float vL; /** several twigs in one picture (bunch.ts): 0 one twig, 0..1 the others come, 1 all there; below 0 it goes, its neighbour has it now */ flat out float vG; uniform highp vec2 uBunch; ${LOOKUP}${MOVE}${LENS}${WOOD_VERTEX}
vec3 turnBy(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void place(out vec3 P, out vec3 N){
  vec4 a = entry(${region}, 0), b = entry(${region}, 1); int w = int(position.w), tag = int(a.w), what = w & 3, lump, id, wood = uWood.y < 0. ? w & 255 : w; if (what == 1) w &= 127; vec3 p = position.xyz * a.x, n = normal.xyz; vec2 uv1 = uv; float sway = normal.w, dIn = extra.x, dOut = extra.y, shade = extra.z; bool sorted = false; vR = vec4(0.); vG = 0.;
#ifdef TWIG
  // twigs near the eye come one by one (number of the twig, plant) and their stage is settled already; others in lumps of one plant
  int t; if (a.z < 0.) { int i = int(a.y) + gl_InstanceID * 2; uvec4 v = texelFetch(uList, at(i >> 2), 0); ivec2 o = ivec2((i & 2) == 0 ? v.xy : v.zw); t = o.x * 2; id = o.y; sorted = true; } else { t = (int(a.y) + gl_InstanceID) * 2; id = int(a.z); }
  uvec4 t0 = texelFetch(uTwig, at(t), 0), t1 = texelFetch(uTwig, at(t + 1), 0); vec4 q = vec4(unpackSnorm2x16(t1.x), unpackSnorm2x16(t1.y)), z = vec4(t1.z & 255u, (t1.z >> 8) & 255u, (t1.z >> 16) & 255u, t1.z >> 24) / 255.;
  int card = -1; if (a.x < 0.) { card = int(-a.x) - 1 + int(t1.z & 3u) * 8; int c = card + int(position.x) * 2; vec4 c0 = texelFetch(uLump, at(c), 0), c1 = texelFetch(uLump, at(c + 1), 0); p = c0.xyz; uv1 = vec2(mod(c0.w, 4096.), floor(c0.w / 4096.)) / 4095.94; n = c1.xyz; sway = c1.w; a.x = 1. / 32767.; }      // a twig as a picture
  vec3 foot = uintBitsToFloat(t0.xyz); n = turnBy(q, n); dIn = dOut = z.y; shade = z.z; lump = (tag >> 7) + int(t1.w & 4095u); float larger = 1.; int limb = int(t1.z >> 2) & 31; bool thinned = true; vec3 low = foot;
#else
  id = listed(int(a.y) + gl_InstanceID); lump = (tag >> 7) + (w >> 7); int limb = (w >> 2) & 31; bool thinned = w > 127; vec3 low = vec3(0.);
#endif
  vec4 s0 = texelFetch(uPlace, at(id * 3), 0), s1 = texelFetch(uPlace, at(id * 3 + 1), 0), s2 = texelFetch(uPlace, at(id * 3 + 2), 0); P = N = vec3(0.); if (limb > 0 && ((int(s2.x) >> (limb - 1)) & 1) == 1) { gone = true; return; } float mir = sign(s2.w); float chew = floor(s1.w) / 255.; s1.w = fract(s1.w);
  if (uStage.y > .5 && !sorted) { vec4 L = texelFetch(uLump, at(lump), 0); vec3 c = tilt(s1.yz, spin(s1.x, shape(L.xyz, s2) * s0.w)); float d = uStage.x * (L.w < 0. ? aside(s0.xyz, L.w * s0.w) : distance(s0.xyz + c, uEye)), hi = IN, lo = ramp(b.z, b.w, d);
#ifdef TWIG
    if ((t1.z & 128u) != 0u) { bool late = d > 4. + 2. * fract(.618034 * float((t1.z >> 8) & 255u)); if (what == 3) { if (late) hi = 2.; } else if (late) { gone = true; return; } }      // surplus twigs of young trees (format.ts card)
    if (what == 3) { if ((t1.w & 4096u) != 0u) hi = 2.; if (uBunch.x > 0. && t1.w >= 2097152u) { float g = clamp(((d - uBunch.x) / (uBunch.y - uBunch.x) * 1.2 - float((t1.w >> 13) & 255u) / 255.) / .2, 0., 1.); if ((t1.w & 4194304u) != 0u) vG = g; else if (g >= 1.) { gone = true; return; } else vG = -g; } float left = uDial.z * (d > uThin ? pow(uThin / d, 1.4) : 1.); lo = max(lo, 1. - left); larger = inversesqrt(left); }      // pictures of twigs: far away fewer and larger, without any step
#endif
    if (hi >= 1.) hi = 2.; if (dIn >= hi || dOut < lo) { gone = true; return; } }
#if defined(TWIG) && defined(CAST)
  if (what == 3) { if (uBunch.x > 0. && t1.w >= 2097152u) { if ((t1.w & 4194304u) == 0u) { gone = true; return; } vG = 1.; } if (dIn < b.z) { gone = true; return; } larger = inversesqrt(1. - b.z); }      // shadow: fewer and larger
#endif
  // up to a fifth of the twigs is missing, others on every plant; animals have eaten more of them, up to 2.4 m
  if ((thinned || chew > .1) && what != 1 && fract(dIn * 157.31 + s1.w * 13.7) < (thinned ? .2 * fract(s1.w * 5.31) : 0.) + .7 * chew * step(low.y * s0.w, 2.4)) { gone = true; return; }
  // winter: most leaves have fallen; pictures lose theirs point by point (cut)
  if (uSnow.x > .5 && (what == 2 || (what == 0 && fract(dIn * 331.7 + s1.w * 3.1 + extra.w * 7.7) > mix(texelFetch(uKinds, ivec2(2, tag & 127), 0).x, .8, redTree(s1.w, texelFetch(uKinds, ivec2(2, tag & 127), 0).x))))) { gone = true; return; }
#ifdef TWIG
  // far away one card stands for several twigs and is larger. Its leaves must not be: it shows its twig more than once in true size (a twig drawn at twice its size looks like one leaf as large as an animal)
  if (card >= 0 && larger > 1.05) { vec4 r = vec4(texelFetch(uLump, at(card), 0).w, texelFetch(uLump, at(card + 6), 0).w, 0., 0.); vec2 A = vec2(mod(r.x, 4096.), floor(r.x / 4096.)) / 4095.94, B = vec2(mod(r.y, 4096.), floor(r.y / 4096.)) / 4095.94; int c = int(position.x); vR = vec4(A, B - A); uv1 = A + (.5 + (vec2(c & 1, c >> 1) - .5) * larger) * (B - A); }
  if (vG > 0.) { uv1.y += .5; if (vR.z != 0.) vR.y += .5; }      // the bunch of a twig lies half a page lower
  bool flat1 = what == 3; vec3 side = vec3(p.x, 0., 0.); if (flat1) p.x = 0.; float big = min(uintBitsToFloat(t0.w), -b.x / s0.w) * larger; p = turnBy(q, p * big); side = turnBy(q, side * big); p.x *= mir; side.x *= mir; foot = shape(foot, s2); vec3 axis = turnBy(q, vec3(0., 0., -.8 * 32767. * a.x * min(uintBitsToFloat(t0.w), -b.x / s0.w))); axis.x *= mir; axis = tilt(s1.yz, spin(s1.x, axis * s0.w));      // -b.x: a big tree has more leaves, not bigger ones (check.ts)
#else
  p = shape(p, s2);
#endif
  n.x *= mir; p = tilt(s1.yz, spin(s1.x, p * s0.w)); N = tilt(s1.yz, spin(s1.x, n));
#if defined(TWIG) && defined(CAST)
  p += tilt(s1.yz, spin(s1.x, side * s0.w));
#elif defined(TWIG)
  // a flat twig seen from its edge would be a line, a real one never is: it turns about its own axis until it is open enough. Its light keeps the true direction
  if (flat1 && dot(side, side) > 1e-10) { side = tilt(s1.yz, spin(s1.x, side * s0.w)); float l = length(side); vec3 s = side / l, to = normalize(uEye - s0.xyz - tilt(s1.yz, spin(s1.x, foot * s0.w))), c = cross(normalize(axis), to); float open = abs(dot(N, to)); c *= sign(dot(c, s)) / max(length(c), .1); p += l * normalize(mix(s, c, .85 * smoothstep(.75, .25, open))); }
#endif
  // pushes, then wind: gusts wander through the wood; the trunk leans, branches swing slowly, twigs faster, leaves fastest. Low plants hardly move
#ifdef TWIG
  vec3 f = tilt(s1.yz, spin(s1.x, foot * s0.w)), e = f + p * .35;      // the twig turns about its foot, and the foot goes where the branch goes
#else
  vec3 e = p;
#endif
  vec4 T = uDial.x > .5 ? touchAt(s0.xyz + e) : vec4(0.); vec3 D = T.xyz + sight(s0.xyz + e);
#ifdef TRODDEN
  if (uDial.x > .5) D += trodden(s0.xyz, e);      // touch/glsl.ts (W17): whole stems turn down about their foot
#endif
#ifdef TWIG
  float k = flex(z.w), m = sway; vec3 g0 = N, D0 = D; float d2 = dot(D, D); if (d2 > .02) { D0 = touchAt(s0.xyz + f).xyz;
#ifdef TRODDEN
    D0 += trodden(s0.xyz, f);
#endif
    D0 = mix(D, D0, smoothstep(.02, .06, d2)); } /* pushed hard: the foot of the twig asks where the branch asks, or it comes off */ vec3 F = bend(f, D0 * within(f, tilt(s1.yz, spin(s1.x, shape(vec3(0., low.y, 0.), s2) * s0.w)), D0, k), g0); p = F + bend(p, D * (max(k, flex(z.w + (1. - z.w) * .9 * m)) - k + .25 * m * k), N); float y = max(f.y + p.y - F.y, 0.);
#else
  float y = max(p.y, 0.); vec3 f = p; float k = flex(sway); if (k * dot(D, D) > .01 && texelFetch(uLump, at(tag >> 7), 0).w < -.002) k = within(p, tilt(s1.yz, spin(s1.x, shape(vec3(0., position.y * a.x, 0.), s2) * s0.w)), D, k); /* only plants with a trunk and twigs; grass and herbs all start at the foot */ p = bend(p, D * k, N);
#endif
  vec3 G = vec3(0.), H = G; if (uDial.x > .5) { G = gustAt(s0.xz, 0.); H = gustAt(s0.xz, 1.); } float high = .35 + .65 * smoothstep(1., 14., y), g = length(G) * high; P = s0.xyz + p; P.xz += H.xz * high * y * y * .0004 * (1. + .35 * sin(uTime * 1.3 + s1.w * 6.28));
#ifdef TWIG
  float calm = smoothstep(26., 16., distance(s0.xz, uEye.xz)); if (uDial.x > .5) P += swing(f, z.w, s1.w, g); if (uDial.x > .5 && calm > 0.) P += calm * min(1., y * .7 + .1) * g * m * (.05 * vec3(sin(uTime * 1.7 + dIn * 9.), .7 * sin(uTime * 2.1 + dIn * 11.), cos(uTime * 1.5 + dIn * 7.)) + .022 * vec3(sin(uTime * 3.3 + dIn * 40.), cos(uTime * 2.7 + dIn * 61.), sin(uTime * 3.9 + dIn * 23.)) + vec3(0., m * .014 * sin(uTime * 7. + dot(position.xyz * a.x, vec3(37., 11., 41.)) + dIn * 50.), 0.));
  if (uMir < .5 && distance(s0.xyz + F, uEye) < 2.2) { float y0 = max(f.y, 0.), h0 = .35 + .65 * smoothstep(1., 14., y0); vec3 W = s0.xyz + F, n0 = N; W.xz += H.xz * h0 * y0 * y0 * .0004 * (1. + .35 * sin(uTime * 1.3 + s1.w * 6.28)); W += swing(f, z.w, s1.w, length(G) * h0); P = clearTwig(P, W, bend(axis, D * max(k, .6), n0), s1.w, N); }
#else
  if (uDial.x > .5) P += swing(f, sway, s1.w, g);
  if (uMir < .5 && (distance(s0.xyz, uEye) < 4. || what == 1)) { float tall = 2. * texelFetch(uLump, at(tag >> 7), 0).y * s0.w; if (what != 1 && tall < 2.2) P = clearTwig(P, s0.xyz, tilt(s1.yz, vec3(0., tall, 0.)), s1.w, N); else P = clearWood(P); }      // low plants lean away as a whole
#endif
  vU = what == 1 ? uv1 * ${BARK_UV.toFixed(1)} : uv1; vD = vec4(dIn, shade, extra.w, s1.w); vW = what == 1 ? woodOf(wood, extra.w, shade) : vec4(0.); vK = ivec3(tag & 127, what, (mir < 0. ? 1 : 0) + (what == 1 ? ((wood >> 8) & 7) * 2 : 0)); N *= mir;      // mirrored triangles turn their other side to the eye, core/kit.ts turns the normal by that side
  vL = what == 2 ? uFlower : what == 1 ? woodLayer(wood, texelFetch(uKinds, ivec2(3, vK.x), 0).x, uWood) : texelFetch(uKinds, ivec2(what == 0 ? 0 : 1, vK.x), 0).w; if (what == 3) { float own = fract(vL) * 1024.; vL = vG > 0. && own > .5 ? own : floor(vL); } }`
const LOOKS = /* glsl */`float redTree(float seed, float keep){ return uSnow.x > .5 && fract(seed * 29.7 + .13) < (keep < .06 ? .20 : keep > .45 && keep < .86 ? .26 : 0.) ? 1. : 0.; }
in vec2 vU; flat in vec4 vD; flat in ivec3 vK; flat in float vL; uniform sampler2DArray uLeafC, uLeafN; uniform highp sampler2D uKinds; uniform highp vec4 uDial;

#define FACE ((gl_FrontFacing != ((vK.z & 1) == 1)) != (uMir > .5))
/** directions of the picture on the surface */
mat3 grain(vec3 P, vec3 N, vec2 dx, vec2 dy){ vec3 a = dFdx(P), b = dFdy(P); float s = dx.x * dy.y - dx.y * dy.x < 0. ? -1. : 1.; vec3 T = s * (a * dy.y - b * dx.y), B = -s * (b * dx.x - a * dy.x); return mat3(T / max(length(T), 1e-9), B / max(length(B), 1e-9), N); }
/** big sheets fill a layer, small ones a quarter of it: k.w = layer * 4 + quarter, + 4096 when small */
vec3 sheet(float k, vec2 u){ int i = int(k); if (i >= 4096) { i -= 4096; u = u * .5 + .5 * vec2(i & 1, (i >> 1) & 1); } return vec3(u, float(i >> 2)); }      // all four points of a block lie in the same triangle, so side and sheet may be chosen freely before texture()
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
/** what all leaves share: no two alike, red young ones, deep green and dark inside the crown, wet above with drops near the eye */
/** number of the leaf inside a card */ float one = 0.;
Surface leafy(vec3 P, vec3 N, vec4 c, vec4 n, mat3 M, vec2 u, float whole){
  float far0 = distance(P, uEye);
  vec4 k0 = texelFetch(uKinds, ivec2(0, vK.x), 0), k2 = texelFetch(uKinds, ivec2(2, vK.x), 0); float id = vD.z, a = fract(id * 7.31 + vD.x * 3.17 + vD.w), b = fract(id * 3.77 + vD.x * 11.3), shade = vD.y; if (vK.y == 3) { a = mix(.5, a, .3); b = mix(.5, b, .35); }      // a card holds many leaves, their colours are in its picture
  vec3 C = c.rgb * texelFetch(uKinds, ivec2(3, vK.x), 0).yzw, G = N; float lum = dot(C, vec3(.25, .65, .1));
  C *= (.84 + .32 * vD.w) * mix(vec3(.91, 1., 1.), vec3(1.11, 1.03, .82), fract(vD.w * 7.7));      // every plant its own green
  C *= (.74 + .5 * a) * mix(vec3(.84, .97, .95), vec3(1.2, 1.05, .66), b); C *= mix(vec3(.72, .9, .6), vec3(1.), smoothstep(.2, .8, shade));
  float red_ = redTree(vD.w, k2.x); if (red_ > .5) { float t_ = fract(id * 17.7 + vD.x * 5.1), l0 = lum; C = mix(mix(vec3(.34, .018, .014), vec3(.56, .055, .020), a), vec3(.62, .19, .035), smoothstep(.80, 1., t_) * .8) * (.55 + 5.2 * l0) * mix(.6, 1.15, smoothstep(.1, .9, shade)); k2.w = 0.; } else if (uSnow.x > .5) { C = mix(C * vec3(.60, .70, .66), vec3(.27, .185, .115) * (.30 + 4.4 * lum), clamp(k2.y * (.75 + .5 * b), 0., 1.)); k2.w = 0.; }
  float shoot = fract(vD.x * 91.7 + vD.w * 5.), young = max(whole, .6) * smoothstep(.45, .8, shade) * smoothstep(0., .3, k2.w * 2. * fract(vD.w * 3.3 + .2) - shoot) * (.55 + .45 * fract(id * 31.7)); C = mix(C, k2.rgb * (.35 + 5. * lum), min(young, .9)); if (fract(id * 53.1 + vD.x * 5.3) < .012 * whole) C = mix(C, vec3(.30, .23, .04) * (.4 + 5. * lum), .7);
  float ill = uDial.y < 1.5 ? 0. : smoothstep(.35 * fract(vD.w * 3.1) + .04, 0., fract(id * 19.3 + vD.x * 2.7)) * whole, spot = smoothstep(.35, .7, sin(u.x * 41. + id * 9.) * sin(u.y * 33. + id * 47.) + .3 * sin(u.y * 91. + u.x * 57.)); C = mix(C, vec3(.15, .095, .035) * (.3 + 4. * lum), ill * spot * .8);      // brown spots
  // the soft sun shadow looks 6 times, turned differently at every point and in every picture; on near leaves the smoothing cannot average that while one walks, and it stood there as a grid of light dots. So every near leaf has its own fixed turn, and up to 2.3 to 3.2 m 18 looks instead of 6: with 6 a large leaf shows the steps as hard false shadows. Costs .05 ms at metre 56; up to 5 m it would be .25
  if (far0 < 12.) { sunPhase = fract(id * 5.7 + vD.x * 13.1);
    if (uDial.y > 1.5 && uMir < .5) sunSteady = step(far0, 2.3 + .9 * fract(id * 3.3 + vD.x * 9.1));
  }
  if (uDial.y > .5) N = normalize(M * vec3((n.xy * 2. - 1.) * 1.1, 1.)); Surface s = plain(C, N, clamp(n.z, .25, .9)); s.thin = n.a * .95; s.through = mix(k0.rgb, vec3(1.35, .55, .22), young * .7) * mix(.8, 1.2, b);
  if (uSnow.x > .5) { s.through = mix(vec3(.80, .86, .62), vec3(1.15, .78, .48), k2.y); s.thin *= .55; if (red_ > .5) { s.through = vec3(2.3, .42, .16); s.thin *= 1.7; } }
  s.ao = mix(.10, 1., pow(clamp(shade, 0., 1.), 1.5)); float up = FACE ? smoothstep(-.1, .5, G.y) : 0.; s.wet = up * (.35 + .6 * fract(id * 9.7 + vD.x * 2.1 + one)); float far = far0;
#ifndef CUT
  // drops lie on the leaf: round, clear, bright where they mirror a gap in the crowns, a light spot at the side away from the light
  // their size is true: cells of about 14 and 6 mm (steps of 2, so that a cell stays the same all over a leaf), drops of 1 to 4 mm
  if (FACE && far < 4. && uDial.y > 1.5) { vec2 dx = dFdx(u), dy = dFdy(u); vec3 a3 = dFdx(P), b3 = dFdy(P); float cells = exp2(floor(log2(length(a3 * dy.y - b3 * dx.y) / max(abs(dx.x * dy.y - dx.y * dy.x), 1e-12) / .014) + .5));
    for (int k = 0; k < 2; k++) { vec2 q = u * cells * (k == 0 ? 1. : 2.6) + vD.x * 9., f = fract(q) - .5, g = floor(q) + float(k) * 31.; float h = hash(g), r = .08 + .24 * pow(fract(h * 17.), 2.); f = (f - (vec2(fract(h * 71.), fract(h * 131.)) - .5) * (1. - 2. * r)) / r; float d = dot(f, f); if (h < .3 * up && d < 1.) { float t = smoothstep(k == 0 ? 4. : 1.8, k == 0 ? 2. : .8, far); vec3 b = normalize(M * vec3(f.x, -f.y, .8 * sqrt(1. - d) + .1)); s.normal = normalize(mix(N, b, t)); s.rough = mix(s.rough, .08, t); s.wet = mix(s.wet, 1., t); s.color *= 1. - t * .3 * smoothstep(.35, 1., d); s.thin *= 1. - .6 * t; s.glow += t * around(P, b) * s.color * 1.2 * smoothstep(.2, -.8, dot(f, normalize(vec2(.6, .8)))); break; } } }
#endif
  return s; }
`
/** Trunks far away: the shadow map knows nothing of the crowns there, so they stood pale in full sun. They are in the moving shade of crowns, in patches of 1 to 2 m, greener and darker at the foot. The same place in the world has the same shade in the model and in the far picture, and it comes slowly between 45 and 100 m: nothing jumps where one becomes the other (110 m) */
const INWOOD = /* glsl */`float hash1(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash1(i), hash1(i + vec2(1., 0.)), f.x), mix(hash1(i + vec2(0., 1.)), hash1(i + 1.), f.x), f.y); }
vec3 inWood(vec3 P){ float far = smoothstep(45., 100., distance(P.xz, uEye.xz)); if (far <= 0.) return vec3(1.); float dapple = soft(vec2((P.x + P.z) * .9, P.y * .45)) * .65 + soft(vec2((P.x - P.z) * 2.3, P.y * 1.3)) * .35; return mix(vec3(1.), .66 * mix(.42, 1.12, smoothstep(.38, .66, dapple)) * mix(vec3(.70, .82, .58), vec3(1.), smoothstep(0., 4.5, P.y - landHeight(P.xz))), far); }
`
export const SOLID = LOOKS + INWOOD + /* glsl */`uniform sampler2DArray uBarkC, uBarkN; /** bark: age, root; bare wood: moss, colour, damp, shade */ in vec4 vW; uniform highp vec4 uWood; /** z layer of the picture over whole trunks (-1 none), w level of the flood */ uniform highp vec4 uBare; ${SPLASH_GLSL}${WOOD_FRAGMENT}
/** wood that stands in water (idea and numbers W8): the bark draws the water up by 1 to 7 cm, unevenly round the stem and higher in its clefts, fading out softly; under water it turns amber with the depth */
void soak(vec3 P, vec3 N, float dice, inout Surface s){ float over = P.y - waterHeight(P.xz); if (over > .11 || over < -.8) return; vec2 q = vec2(atan(N.z, N.x) * 2.2 + dice * 31., P.y * 9.); float high = .012 + .055 * lumps(q) + .022 * lumps(q * vec2(4.3, 2.1) + 7.) + .012 * (1. - s.ao), wet = 1. - smoothstep(high * .35, high + .012, over);
  s.color *= mix(1., .46, wet); s.wet = max(s.wet, .8 * wet); s.ao *= mix(1., .55, 1. - smoothstep(0., .02, over)); if (over < 0.) s.color *= exp(over * vec3(.25, 3.1, 11.5)); }
Surface look(vec3 P, vec3 N){ vec2 u = vU, dx = dFdx(u), dy = dFdy(u); mat3 M = grain(P, N, dx, dy);
  // the grid of light dots, as on near leaves (leafy): on wood one fixed turn would show its steps along the whole trunk, so the turn changes slowly over the bark. 18 looks up to 3.2 to 4.1 m. Costs .06 to .09 ms
  if (vK.y == 1) { float d = distance(P, uEye); if (d < 14.) { sunPhase = fract(vD.w * 7.3) + lumps(vec2((P.x + P.z) * 2.2, P.y * 1.6)) + .3 * lumps(vec2((P.x - P.z) * 7., P.y * 5.));
    if (uDial.y > 1.5 && uMir < .5) sunSteady = step(d, 3.2 + .9 * fract(sunPhase * 3.));
  } }
  if (vK.y == 1) { int kind = vK.z >> 1; if (kind > 0) { Surface s = deadwood(P, N, M, u, dx, dy, kind, vL, uWood.w, vW, vD.w); float mud = kind == 4 ? 0. : splash(P, N, vD.w); s.color = mix(s.color, vec3(.074, .058, .040), mud); s.normal = normalize(mix(s.normal, N, mud * .6)); s.color *= mix(vec3(1.), inWood(P), smoothstep(.8, 2.5, P.y - landHeight(P.xz))); soak(P, N, vD.w, s); return s; }
    vec4 k1 = texelFetch(uKinds, ivec2(1, vK.x), 0), k3 = texelFetch(uKinds, ivec2(3, vK.x), 0); vec3 at = vec3(u, vL); vec4 c = texture(uBarkC, at), n = texture(uBarkN, at);
    float twig = smoothstep(.30, .42, vD.z), old = smoothstep(.06, .5, vW.x), root = smoothstep(.1, .8, vW.y), cav = mix(n.a, 1., twig), relief = (1. - twig) * mix(.4, 1., old) * (1. - .6 * root), bark = 1. - twig;
    if (old < 1.) c.rgb = mix(textureLod(uBarkC, vec3(.5, .5, at.z), 9.).rgb, c.rgb, mix(.5, 1., old)); c.rgb = mix(c.rgb, mix(vec3(.033, .018, .010), vec3(.198, .107, .054), clamp(.7 * n.a + .25 * sin(u.x * 170. + 6. * n.a), 0., 1.)), .85 * root);      // young bark: even, hardly any relief. Root: brown and fibrous, no plates (B1: #33241A to #7B5C42)
    vec2 bump = (n.xy * 2. - 1.) * relief; vec3 young = vec3(0.);
    // true radius in metres, from the curvature; u runs in turns round the stem, so all patterns below grow with it
    vec3 across = dFdx(P) * dy.y - dFdy(P) * dx.y, bend = dFdx(N) * dy.y - dFdy(N) * dx.y; float radius = length(across) / max(length(bend), 1e-6);
    // A young stem is not a pipe of one colour: it wears the thin bark of its species as light and dark around its mean, in the colour of the shoot, or of the bark once it is thicker than a finger, with patches, pale pores and grey film
    if (twig > 0.) { vec3 mean = textureLod(uBarkC, vec3(.5, .5, vL), 9.).rgb + .004; vec2 m = u * vec2(.5, 1.) + vD.w * 31.; float near = smoothstep(6., 1.5, distance(P, uEye)), woody = smoothstep(.0045, .012, radius), patches = lumps(m * vec2(6., 2.2)), small = .6 * lumps(m * vec2(38., 7.) + 1.7 * lumps(m * vec2(9., 14.) + 3.)) + .4 * lumps(m * vec2(80., 21.) + 9.);
      young = mix(k1.rgb, mean, max(.42 * smoothstep(1., .45, vD.z), .92 * woody)) * (.7 + .6 * vD.w) * mix(vec3(1.), clamp(c.rgb / mean, .25, 2.2), .9) * (.66 + .52 * patches) * mix(1., .66 + .68 * small, near); young = mix(young, vec3(.17, .175, .14), .4 * smoothstep(.62, .85, lumps(m * vec2(3.5, 1.3) + 9.)));
      float crack = abs(lumps(vec2(m.x * 15. + 1.2 * lumps(m * vec2(4., 2.5)), m.y * 1.6)) - .5) * 2., open = smoothstep(.0, .22, crack); young *= mix(1., mix(.42, 1., open), .85 * woody);      // bark that has become woody splits lengthwise
      young *= mix(vec3(1.), vec3(1.14, .95, .77), .7 * woody);
      if (near > 0.) { vec2 k = vec2(m.x * 4., m.y * 1.7), j = floor(k), g = (fract(k) - .5 - .45 * (vec2(hash(j + 5.), hash(j + 11.)) - .5)) * vec2(1., 1.9); float r = length(g) + .05 * (small - .5), knot = near * step(hash(j + 2.), .34) * (.35 + .65 * woody); young *= 1. - .55 * knot * smoothstep(.17, .07, r); young = mix(young, young * 1.35 + .012, knot * smoothstep(.055, .02, abs(r - .2))); }      // scars of leaves and lost twigs: a dark dent with a paler lip
      vec2 q = m * vec2(30., 13.), i = floor(q), f = (fract(q) - .5 - .5 * (vec2(hash(i + 3.), hash(i + 8.)) - .5)) * vec2(1., 2.2); young = mix(young, mean * 1.3 + .05, near * .6 * step(hash(i), .2) * smoothstep(.34, .14, length(f)));
      bump = mix(bump, (n.xy * 2. - 1.) * mix(.3, .8, woody), twig); cav = mix(cav, (mix(.45, .15, woody) + mix(.55, .85, woody) * n.a) * mix(1., .5 + .5 * open, woody), twig * .85); }
    vec3 C = mix(c.rgb, young, twig), W = normalize(M * vec3(bump, 1.)); float up = P.y - landHeight(P.xz), rain = smoothstep(-.3, .7, dot(N, vec3(-.55, .45, .7))), m1 = .5 + .5 * sin(P.x * 5.1 + 3. * sin(P.y * 1.7 + P.z * 4.)) * sin(P.y * 2.3 + 2. * sin(P.z * 3.1)), foot = exp(-max(up, 0.) * .7), moss = uDial.y < 1.5 ? 0. : smoothstep(.55, .95, .45 * rain + .55 * foot + .35 * m1 + .25 * (1. - cav) + .34 * (fract(vD.w * 23.7) - .5)) * smoothstep(.012, .06, radius);
    C *= (.74 + .42 * vD.w) * mix(vec3(1.08, .98, .88), vec3(.88, .98, 1.05), fract(vD.w * 11.3));
    // the large layer over a whole trunk (B11, scripts/bark/trunk.py): tone from old to young, damp green side, dark wet streaks, lichen, and the mud of the last flood, which stood at ONE height everywhere (land.json: 3 m, weaker lines below)
    if (uBare.z >= 0. && bark > .1 && uDial.y > .5) { float a = atan(N.z, N.x) / 6.2831853, sh = fract(vD.w * 17.3); vec2 w = vec2(a + fract(vD.w * 5.7), sh - up / 8.), wx = dFdx(w), wy = dFdy(w); wx.x -= round(wx.x); wy.x -= round(wy.x); vec4 m = textureGrad(uBarkN, vec3(w, uBare.z), wx, wy); vec2 f = vec2(a * 3. + sh, -up * .9), k = vec2(3., 7.2); float fine = textureGrad(uBarkN, vec3(f, uBare.z), wx * k, wy * k).z, damp = dot(normalize(N.xz + 1e-4), vec2(-.55, .83));
      C *= mix(vec3(1.), ((1. + .55 * (m.a - .5)) * mix(.8, 1.12, smoothstep(0., 5., up))) * mix(vec3(1.), vec3(.68, 1., .46), .7 * smoothstep(2.4, .1, up + 1.2 * (m.a - .5)) * smoothstep(.0, .9, damp + .5 * (m.b - .5)) * smoothstep(.47, .66, .55 * m.b + .45 * fine + .18 * (.5 - n.a))) * (1. - .55 * smoothstep(.12, .6, m.r)), bark);
      // lichen: many single round crusts of a few centimetres, never two alike: uneven edge, pale growing rim, darker older middle, a narrow shade under the lifted edge. The large layer only says where they are many
      float many = bark * old * smoothstep(.15, .6, fract(vD.w * 41.3)) * smoothstep(.50, .70, m.g + .30 * (fine - .5) + .10 * smoothstep(-.2, 1., -damp)) * smoothstep(16., 9., distance(P, uEye));
      if (many > .02) { vec3 mean = textureLod(uBarkC, vec3(.5, .5, vL), 9.).rgb; many *= smoothstep(1.7, 1.35, mean.r / mean.g); }      // red fibrous bark peels too fast for crusts
      if (many > .02) for (int q = 0; q < 2; q++) { vec2 g = u * vec2(.5, 1.) * (q == 0 ? 15. : 34.) + vD.w * 13. + float(q) * 5.3, o = floor(g), e = fract(g) - .5 - .36 * (vec2(hash(o + 2.), hash(o + 7.)) - .5); if (hash(o + 1.) > .75 * many) continue; float grainy = lumps(g * 9.), r = (length(e) + .13 * (lumps(g * 3.7 + 3.) - .5) + .09 * (grainy - .5)) / (.09 + .19 * hash(o + 4.)); if (r > 1.25) continue;
        float on = smoothstep(1., .9, r), pick = hash(o + 9.); vec3 tone = mix(mix(vec3(.175, .172, .118), vec3(.225, .222, .165), pick), vec3(.31, .315, .245), smoothstep(.5, .92, r)) * (.68 + .56 * grainy) * mix(.55, 1., n.a); C *= 1. - .3 * smoothstep(1.25, 1.02, r) * (1. - on); C = mix(C, tone, on * (.55 + .35 * grainy)); }
      float line = uBare.w - P.y + (m.a - .5) * .24 + (m.b - .5) * .4 + (fine - .5) * .08, silt = smoothstep(-.06, .09, line) * (.45 + .45 * smoothstep(.3, .7, m.a)), l2 = uBare.w - P.y - .38 + (m.a - .5) * .14, l3 = l2 - .52; C = mix(C, vec3(.27, .22, .16) * .62, bark * .75 * smoothstep(cav * .55, cav * .55 + .45, silt * mix(1., .55, smoothstep(.1, 1.6, line)))); C *= 1. - bark * .35 * (exp(-l2 * l2 * 3900.) + .7 * exp(-l3 * l3 * 3900.)) * smoothstep(.35, .6, m.b); }
    else C *= 1. - .4 * bark * smoothstep(.1, .9, .5 + .5 * sin(atan(N.z, N.x) * 9. + vD.w * 40. + sin(P.y * .9 + vD.w * 9.))) * fract(vD.w * 41.3);
    float hold = max(n.z, mix(.5, .78, twig));
    // moss: the picture of W2's logs. It grows out of the clefts and ends where its own cushions end, never along an edge of the model; peeling thin stems hold hardly any
    if (moss > .02 && uWood.w >= 0.) { vec3 b = vec3(u * vec2(1., 1.2) + .5, uWood.w); vec4 g = textureGrad(uBarkC, b, dx, dy * 1.2), h = textureGrad(uBarkN, b, dx, dy * 1.2); moss = smoothstep(.40, .62, moss * .95 + g.a - .5 + .16 * (.5 - n.a) - .55 * smoothstep(.62, .34, .7 * lumps(u * vec2(1.6, 2.4) + vD.w * 9.) + .3 * lumps(u * vec2(5., 8.)))); C = mix(C, mix(vec3(max(g.r, max(g.g, g.b))), g.rgb, .82) * vec3(.76, .89, 1.) * (.18 + .30 * m1), moss); W = normalize(mix(W, normalize(M * vec3(h.xy * 2. - 1., 1.)), moss)); hold = mix(hold, .95, moss); cav = mix(cav, .45 + .55 * g.a, moss); } else moss = 0.; C *= inWood(P); float mud = splash(P, N, vD.w) * (1. - .3 * twig); C = mix(C, vec3(.074, .058, .040) * (.6 + .7 * n.a), mud); W = normalize(mix(W, N, mud * .6)); Surface s = plain(C, W, hold); s.ao = mix(1., .35 + .65 * cav, max(twig * .8, mix(.5, 1., old))) * mix(.25, 1., vD.y); s.wet = (1. - moss) * (.2 + .6 * rain) * (.5 + .5 * m1) * (1. - .85 * twig); soak(P, N, vD.w, s); return s; }
  vec2 q = u; if (!FACE) q.x += .5; vec3 at = sheet(vL, q); return leafy(P, N, texture(uLeafC, at), texture(uLeafN, at), M, u, 1.); }`
export const CUTOUT = LOOKS + /* glsl */`uniform sampler2DArray uCardC, uCardN; uniform float uFirst;
/** see VERTEX: mirrored again and again inside its own piece of the picture */ flat in vec4 vR; flat in float vG;
vec2 turned(vec2 u){ if (vR.z != 0.) u = vR.xy + (1. - abs(mod((u - vR.xy) / vR.zw, 2.) - 1.)) * vR.zw; return vK.y != 2 && !FACE ? vec2(u.x + .5, u.y) : u; }
vec4 got(bool second, vec2 u){ u = turned(u); if (vK.y == 3) return second ? texture(uCardN, vec3(u, vL)) : texture(uCardC, vec3(u, vL)); vec3 at = sheet(vL, u); return second ? texture(uLeafN, at) : texture(uLeafC, at); }
/** when the depth is drawn first, colour is only asked for where something is seen: no second look at the outline */
/** cushions of snow on a flat twig, 0..1: where its needles stand close enough to carry them, and only where the twig lies flat */
float cushion(){ if (uSnow.x < .5 || vK.y != 3) return 0.; float hold = texelFetch(uKinds, ivec2(2, vK.x), 0).z, flat_ = abs(normalize(vN).y); if (hold < .3 || flat_ < .22) return 0.; vec2 u = turned(vU); float close_ = textureLod(uCardC, vec3(u, vL), 4.2).a; vec2 q = vU * 9. + vD.xw * 37., i = floor(q), f = fract(q); f = f * f * (3. - 2. * f); float n = mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); q = vU * 31. + vD.wx * 17.; i = floor(q); f = fract(q); n = n * .68 + .32 * mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
  return smoothstep(.0, .16, close_ * (.75 + .45 * flat_) * hold + (n - .5) * .85 - .30 + .22 * (uSnow.y - .8)); }
float cut(){
#ifndef DEPTH
  if (uFirst > .5 && uMir < .5) return 1.;
#endif
#ifdef CAST
  // shadow: as much of it is dark as the leaves really cover, so the gaps between leaves stay and sun comes through
  return step(.02 + .96 * hash(floor(vU * 40.) + vD.xw * 17.), got(false, vU).a);
#endif
  vec2 dx = dFdx(vU), dy = dFdy(vU); float a = got(false, vU).a, sx = dot(dx, dx), sy = dot(dy, dy); float snow_ = cushion(); bool bare_ = false;
  if (uSnow.x > .5) { float keep_ = texelFetch(uKinds, ivec2(2, vK.x), 0).x; keep_ = mix(keep_, .8, redTree(vD.w, keep_)); if (keep_ < .95 && got(true, vU).a > .16 && hash(floor(vU * (vK.y == 3 ? 44. : 5.)) + vD.xw * 31.) > keep_) return 0.; bare_ = keep_ < .5; }
  if (vG != 0. && vG != 1. && vK.y == 3) { float b = vG < 0. ? 0. : texture(uCardC, vec3(turned(vU) - vec2(0., .5), floor(texelFetch(uKinds, ivec2(1, vK.x), 0).w))).a, h = hash(floor(vU * 64.) + vD.xw * 23.); a = vG > 0. ? (h < vG ? a : b) : h < -vG ? 0. : a; }      // leaf by leaf (6 cm) the others come and the neighbours go
  if (vK.y == 3) { // a card of many leaves: the smaller it gets, the harder the border, at the height where the covered area stays the same; so leaves stay apart and do not melt into one
    float lod = max(0., 9. + .25 * log2(max(sx * sy, 1e-20))); float whole = clamp((a - mix(.5, .4, min(1., lod / 4.))) * (1. + 1.1 * lod) + .5, 0., 1.), loose = smoothstep(1.7, 3., lod);
    // from about 40 m a leaf is smaller than two points of the screen and the picture knows only how much of a spot is covered: a hard border made one solid patch of a whole twig, pale and as large as an animal. So it falls apart into spots of the size of leaves, as many as are covered
    // a bare twig far away: fine strokes that run along it, one point of the screen wide, as many as the wood covers
    if (bare_) { loose = smoothstep(.6, 1.6, lod); float g = 512. / exp2(max(0., ceil(lod - .35))), lean = vU.x > .5 ? -.55 : .55, col = floor((vU.x + lean * vU.y) * g); a = mix(whole, clamp((a * 1.15 - .05 - .90 * hash(vec2(col, floor(vU.y * g * .17 + 7. * hash(vec2(col, vD.x))) ) + vD.xw * 17.)) * 4. + .5, 0., 1.), loose); }
    else if (loose > 0.) { float g = 512. / exp2(ceil(max(3., lod + .3))); a = mix(whole, clamp((a - .04 - .82 * hash(floor(vU * g) + vD.xw * 17.)) * 4. + .5, 0., 1.), loose); } else a = whole;
#ifndef TWIG
    a *= smoothstep(.10, .34, abs(dx.x * dy.y - dx.y * dy.x) / max(max(sx, sy), 1e-12));      // seen along its edge it would be a smeared line (W2)
#endif
    return max(a, snow_); }
  return min(1., a * (1. + .2 * max(0., 9. + .5 * log2(max(dot(dx, dx), dot(dy, dy)))))); }
Surface look(vec3 P, vec3 N){ vec2 dx = dFdx(vU), dy = dFdy(vU); vec4 c = got(false, vU), n = got(true, vU); mat3 M = grain(P, N, dx, dy); if (vK.y == 2) { Surface s = plain(c.rgb, normalize(M * vec3(n.xy * 2. - 1., 1.)), n.z); s.thin = .5 * n.a; s.through = vec3(1.1, 1., .7); s.ao = mix(.2, 1., vD.y); return s; }
  if (vK.y == 3) { // 30 leaves on one card, each with its own direction, light and gloss: cells of about a leaf, gone where a cell is under 2 pixels (it would flicker)
    vec2 q = vU * 48.; q += .35 * sin(q.yx * 2.3 + vD.x * 6.); float h = hash(floor(q) + floor(vD.x * 255.)), h2 = fract(h * 57.3), t = smoothstep(.55, .25, max(length(dx), length(dy)) * 48.); one = h * t; n.xy = clamp(n.xy + .42 * t * (vec2(h, h2) - .5), 0., 1.); c.rgb *= 1. + .5 * t * (h2 - .5); }
  Surface s = leafy(P, N, c, n, M, vU, vK.y == 3 ? .4 : 1.); float k_ = cushion() * (redTree(vD.w, texelFetch(uKinds, ivec2(2, vK.x), 0).x) > .5 ? .30 : 1.); if (k_ > 0.) { vec3 U_ = normalize(N * sign(N.y + 1e-4) + vec3(0., .6, 0.)); whiten(s, P, N.y > 0. ? U_ : N, k_); s.ao = max(s.ao, .55 * k_); s.thin = max(s.thin, .22 * k_); s.through = mix(s.through, vec3(.9, .95, 1.), k_); } return s; }`
export const FAR_VERTEX = (region: string) => /* glsl */`float redTree(float seed, float keep){ return uSnow.x > .5 && fract(seed * 29.7 + .13) < (keep < .06 ? .20 : keep > .45 && keep < .86 ? .26 : 0.) ? 1. : 0.; }
in vec4 position; out vec3 vU; flat out vec3 vD; flat out vec2 vT; out float vF; ${LOOKUP}
void place(out vec3 P, out vec3 N){ vec4 a = entry(${region}, 0), b = entry(${region}, 1); vT = texelFetch(uKinds, ivec2(2, int(a.w) & 127), 0).xy; int id = listed(int(a.y) + gl_InstanceID); { vec4 q_ = texelFetch(uPlace, at(id * 3 + 1), 0); if (redTree(fract(q_.w), vT.x) > .5) vT = vec2(.8, 3.); } vec4 s0 = texelFetch(uPlace, at(id * 3), 0), s1 = texelFetch(uPlace, at(id * 3 + 1), 0), s2 = texelFetch(uPlace, at(id * 3 + 2), 0); float mir = sign(s2.w), w = abs(s2.w); s1.w = fract(s1.w); vec2 e = uEye.xz - s0.xz; float l = length(e); e /= max(l, .1); vec3 s = vec3(e.y, 0., -e.x), p = position.xyz; float y = mix(b.y, b.z, p.y) / w * s0.w; N = vec3(e.x, 0., e.y); P = s0.xyz + s * p.x * b.x * .5 * s0.w * w + spin(s1.x, vec3(s2.y, 0., s2.z)) * y * y / s0.w + vec3(s1.y * y, y, s1.z * y);
  vU = vec3(p.x * mir * .5 + .5, 1. - p.y, b.w); vD = vec3(mod(floor(mir * (atan(e.x, e.y) - s1.x) / .7853982 + .5), 8.), s1.w, mir); vF = uStage.y > .5 ? smoothstep(a.x * .88, a.x, l * uStage.x) : 1.; if (vF <= 0.) gone = true; }`
export const FAR = INWOOD + /* glsl */`in vec3 vU; flat in vec3 vD; flat in vec2 vT; in float vF; uniform sampler2DArray uFarC, uFarN; /** wide crowns have 4 views in a row and two rows (format.ts views), told by half a layer */ bool wide(){ return abs(fract(vU.z) - .5) < .25; } vec3 at(){ float x = clamp(vU.x, .004, .996), l = floor(vU.z + .1); return wide() ? vec3((mod(vD.x, 4.) + x) / 4., vU.y, l + floor(vD.x / 4. + .01)) : vec3((vD.x + x) / 8., vU.y, l); }
/** a point of the picture is 10 to 15 cm, one leaf. It knows how much of the spot is covered; the core makes every outline hard (more than .44 = full), and whole crowns became solid pale patches. So each point is one leaf that is there or not, as many as are covered; farther away 2 x 2 points together, never smaller than a point of the screen. k: another throw for the same leaf */
float leafAt(float k){ vec2 px = vU.xy * vec2(wide() ? 256. : 128., 256.), a = dFdx(px), b = dFdy(px); float g = exp2(ceil(max(0., .5 * log2(max(dot(a, a), dot(b, b))) - .15))); return fract(sin(dot(floor(px / g) + k * 17., vec2(12.98, 78.23)) + vD.y * 91. + vD.x * 3.) * 43758.5); }
/** the same for a bare crown: fine wood, down to 3 cm thick, never thinner than a point of the screen. Its threads are the lines where a long drawn cloud crosses its middle value, one cloud leaning to each side, the outer side stronger: they bend, fork and cross as twigs do. (Until 1 Jan: short strokes, parallel inside squares of 24 points. Large in the picture those were combs.) cover = share of the spot that is wood; more than .44 = wood */
#ifndef NOISE
#define NOISE
uniform sampler2D uNoise;
#endif
float twigs(float cover){ float w = wide() ? 256. : 128.; vec2 px = vU.xy * vec2(w, 256.), a = dFdx(px), b = dFdy(px); float l = .5 * log2(max(dot(a, a), dot(b, b))), g = ceil(max(-2., l - .3)), lod = max(0., l - g + 2.3), side = clamp((vU.x - .5) * 2.2 + .5, 0., 1.); vec2 q = vec2(px.x - .5 * w, px.y) * .024 * exp2(-g);
  float r = min(abs(textureLod(uNoise, vec2(dot(q, vec2(.80, .60)), .30 * dot(q, vec2(.60, -.80))) + vD.yx * vec2(7.3, .37), lod).r - .5) * (1.9 - 1.1 * side), abs(textureLod(uNoise, vec2(dot(q, vec2(.98, -.63)), .30 * dot(q, vec2(-.63, -.98))) + vD.xy * vec2(.41, 5.9), lod + .2).g - .5) * (.8 + 1.1 * side));
  return .44 + 6. * (.30 * (1. - sqrt(1. - clamp((cover - .05) / .88, 0., 1.))) - .012 - r); }
uniform float uFirst; float cut(){
#ifndef DEPTH
  if (uFirst > .5 && uMir < .5) return 1.;
#endif
  float t = texture(uFarC, at()).a, r = fract(sin(dot(floor(vU.xy * vec2(48., 96.)), vec2(12.98, 78.2)) + vD.y * 9.) * 43758.5); if (texture(uFarN, at()).a > .1) { if (uSnow.x > .5 && vT.x < .5) t = twigs(t * .62); else t = step(.05 + .88 * leafAt(0.), t); }      // wood lets no light through: trunks keep their smooth border
  return r < vF * 1.001 ? t : 0.; }
Surface look(vec3 P, vec3 N){ vec4 c = texture(uFarC, at()), n = texture(uFarN, at()); vec2 q = n.xy * 2. - 1.; vec3 side = vec3(N.z, 0., -N.x); N = normalize(side * q.x * vD.z + vec3(0., q.y, 0.) + N * max(.25, sqrt(max(0., 1. - dot(q, q))))); Surface s = plain(c.rgb * (.84 + .32 * vD.y) * mix(vec3(.91, 1., 1.), vec3(1.11, 1.03, .82), fract(vD.y * 7.7)), N, .7); s.ao = mix(.12, 1., n.b);
  // the flat picture stands in the middle of the crown, the shadow map cannot tell its leaves apart: which ones the others keep the sun from follows from how deep they sit
  if (n.a > .1) { float open = smoothstep(.25, 1., n.b) * .8 + .08, lit1 = smoothstep(-.2, .2, open - leafAt(1.)); s.color *= vec3(.86, .95, .72) * mix(vec3(.72, .9, .6), vec3(1.), smoothstep(.2, .8, n.b)) * mix(.36, 1., lit1) * (.8 + .4 * leafAt(2.)); }
  else s.color *= inWood(P);
  if (vT.y > 2. && n.a > .1) { float l_ = dot(s.color, vec3(.3, .6, .1)), t_ = leafAt(4.); s.color = mix(vec3(.36, .020, .014), vec3(.60, .075, .022), t_) * (.60 + 5.4 * l_); float k_ = smoothstep(.62, .85, .5 * n.b + .5 * leafAt(5.) * n.b + .22 * q.y) * .30; s.color = mix(s.color, FRESH * .92, k_); s.thin = .7 * n.b * (1. - k_); s.through = vec3(2.3, .42, .16); return s; }
  if (uSnow.x > .5) { float l_ = dot(s.color, vec3(.3, .6, .1)); s.color = n.a > .1 ? mix(mix(vec3(.115, .098, .084), vec3(.27, .165, .09), .35 * vT.y) * (.5 + leafAt(4.)), s.color * vec3(.60, .70, .66), smoothstep(.3, .8, vT.x)) : s.color; float k_ = n.a > .1 ? smoothstep(.42, .75, .5 * n.b + .5 * leafAt(5.) * n.b + .30 * q.y) * mix(.35, .9, vT.x) : 0.; s.color = mix(s.color, FRESH * .92, k_); s.thin = .3 * n.b * (1. - k_); return s; }
  s.thin = .5 * n.b; return s; }`
