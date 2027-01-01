import * as THREE from 'three'
import { WIND_GLSL } from './wind'
/* What all shaders may use of touch/. Vertex shader (also in fragment shaders): put TOUCH behind the head and `...touchUniforms` into your uniforms.
     vec4 touchAt(vec3 p)               xyz = how far a light leaf at p is pushed aside now (m, springs included), w = trampled 0..1. Two reads near the visitor, one up to 23 m, none beyond
     vec4 touchAt(vec3 p, float heavy)  the same for thick things: heavy 1 = branch or young stem, swings slowly (one read more)
     vec3 touched(vec3 foot, vec3 P, float sway, float heavy)   ready made: the new place of P for a thing that stands at foot
     vec3 gustAt(vec2 xz, float slow [, float above])  vec2 windAt(vec2 xz, float above)   see wind.ts */
/** field of the springs: metres and cells. It travels with the visitor like a tile, nothing is copied */ export const SIZE = 24, CELLS = 256
/** what is trampled */ export const FLAT = 48, FLAT_CELLS = 512
/** borders of the three layers for light things, metres above the ground */ export const LOW = .7, MID = 2, HIGH = 4.6
export const SHAKES = 4
const v4 = () => Array.from({ length: SHAKES }, () => new THREE.Vector4)
export const touchUniforms: Record<string, THREE.IUniform> = {
  /** push low x z, push middle x z */ uTouchA: { value: null }, /** push high x z, trampled, height of the ground */ uTouchB: { value: null }, /** push of heavy things x z, their speed */ uTouchC: { value: null },
  /** lying direction x z times amount, amount (0..3), time */ uTouchT: { value: null }, /** middle of the field x z, middle of the trampled picture x z */ uTouchMid: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) },
  /** trees that were pushed: x, z, reach, time */ uShake: { value: v4() }, /** direction times metres at the top x z, swings per second, height of the foot */ uShakeBy: { value: v4() }, uShakes: { value: 0 },
}
/** the breath of the roar (roar.ts): mouth and speed there in m/s, 0 = none; direction */ export const uJet: Record<string, THREE.IUniform> = { uJetA: { value: new THREE.Vector4 }, uJetB: { value: new THREE.Vector3(0, 0, -1) } }
/** standing ripples on puddles while something very low sounds: middle x z, strength 0..1, reach in m */ export const uDance: Record<string, THREE.IUniform> = { uDance: { value: new THREE.Vector4(0, 0, 0, 1) } }
/** for the water: slope x z of the ripples at x, and how much of them is too fine to be seen at this distance (makes the mirror dull) */
export const DANCE_GLSL = /* glsl */`uniform vec4 uDance;
vec3 danceAt(vec2 x, vec3 E, float dist){ if (uDance.z < .002) return vec3(0.); vec2 d = x - uDance.xy; float r = length(d), a = uDance.z * smoothstep(uDance.w, uDance.w * .25, r); if (a < .002) return vec3(0.); d /= max(r, .01);
  float k = 330., px = dist * uPx.y * 1.15, seen = exp(-.5 * k * k * px * px * .3 / max(E.y / dist, .12)); vec2 c = vec2(.31, .95), e = vec2(-.87, .5); float patchy = .55 + .45 * sin(x.x * 2.3 + 1.7 * sin(x.y * 1.9)) * sin(x.y * 2.9 + x.x);
  vec2 s = d * sin(k * r) + (c * sin(k * dot(c, x)) + e * sin(k * dot(e, x))) * .45; a *= .15 * patchy * (.85 + .15 * sin(uTime * 23.)); return vec3(s * a * seen, a * (1. - seen)); }
`
export const TOUCH = /* glsl */`uniform highp sampler2D uTouchA, uTouchB, uTouchC, uTouchT; uniform vec4 uTouchMid, uShake[${SHAKES}], uShakeBy[${SHAKES}]; uniform int uShakes;
${WIND_GLSL}
/** what is trampled comes up again: light steps mostly within minutes, a broken stem never */
float flatNow(vec4 t){ if (t.z < .02) return 0.; float age = max(0., uTime - t.w), up = t.z > 1.4 ? 0. : .30 * (1. - exp(-age / 4.)) + .45 * (1. - exp(-age / 240.)); return min(t.z, 1.) * (1. - up); }
vec3 shakenAt(vec3 p){ vec3 s = vec3(0.); for (int i = 0; i < uShakes; i++) { vec4 a = uShake[i], b = uShakeBy[i]; float d = distance(p.xz, a.xy), t = uTime - a.w; if (d < a.z && t > 0.) { float y = clamp((p.y - b.w) * .08, 0., 1.); s.xz += b.xy * y * y * smoothstep(a.z, a.z * .6, d) * exp(-t * b.z * .9) * sin(6.283 * b.z * t); } } return s; }
vec4 touchAt(vec3 p, float heavy){
  vec3 more = uShakes > 0 ? shakenAt(p) : vec3(0.); vec2 e = abs(p.xz - uTouchMid.xy); float m = max(e.x, e.y);
  if (m < ${(SIZE / 2 - .3).toFixed(1)}) {
    vec2 u = p.xz / ${SIZE.toFixed(1)}; vec4 b = textureLod(uTouchB, u, 0.); float h = p.y - b.w; if (h > ${(HIGH + .6).toFixed(1)}) return vec4(more, 0.);
    vec4 a = textureLod(uTouchA, u, 0.); vec2 d = mix(mix(a.xy, a.zw, smoothstep(${(LOW - .15).toFixed(2)}, ${(LOW + .15).toFixed(2)}, h)), b.xy, smoothstep(${(MID - .2).toFixed(2)}, ${(MID + .2).toFixed(2)}, h));
#ifdef TOUCH_HEAVY
    if (heavy > .02) d = mix(d, textureLod(uTouchC, u, 0.).xy, heavy * (1. - smoothstep(3., 5., h)));
#endif
    return vec4(vec3(d.x, 0., d.y) * (1. - smoothstep(${(SIZE / 2 - 1.4).toFixed(1)}, ${(SIZE / 2 - .3).toFixed(1)}, m)) * smoothstep(${(HIGH + .6).toFixed(1)}, ${(HIGH - .2).toFixed(1)}, h) + more, b.z); }
  e = abs(p.xz - uTouchMid.zw); if (max(e.x, e.y) > ${(FLAT / 2 - .4).toFixed(1)}) return vec4(more, 0.);
  vec4 t = textureLod(uTouchT, p.xz / ${FLAT.toFixed(1)}, 0.); float w = flatNow(t); return vec4(vec3(t.x, 0., t.y) / max(t.z, .02) * w * .35 + more, w); }
vec4 touchAt(vec3 p){ return touchAt(p, 0.); }
#define TRODDEN
/** Something stepped on a plant that stands at foot: the push (for bend(), so nothing gets longer) that turns its point e down, only as far as it still stands up. The step is asked for close to the foot of the stem, so a whole stem goes down together; asking at every point tore leaves and twigs to twenty times their length (out/touch/trodden.mjs). What is longer than 4.5 m is not trodden down */
vec3 trodden(vec3 foot, vec3 e){
  float l = length(e); vec2 at = foot.xz + e.xz * min(1., .3 / max(l, .01)), m = abs(at - uTouchMid.zw); if (l > 4.5 || max(m.x, m.y) > ${(FLAT / 2 - .4).toFixed(1)}) return vec3(0.);
  vec4 t = textureLod(uTouchT, at / ${FLAT.toFixed(1)}, 0.); float q = flatNow(t) * smoothstep(4.5, 1., l); if (q < .01) return vec3(0.);
  float r = length(e.xz), y = max(e.y, 0.), up = atan(y, max(r, 1e-4)), to = mix(up, min(up, .12), q); vec2 way = dot(t.xy, t.xy) > 1e-4 ? normalize(t.xy) : r > .01 ? e.xz / r : vec2(1., 0.);
  return vec3(way.x, 0., way.y) * clamp(y / max(tan(to), .02) - r, 0., 4. * l); }
/** P seen from its foot goes aside, more at the tip than at the foot, and keeps its length */
vec3 touched(vec3 foot, vec3 P, float sway, float heavy){ vec4 T = touchAt(P, heavy); vec3 v = P - foot; float l = length(v); if (l < 1e-4) return P; vec3 d = T.xyz * smoothstep(.05, .5, sway); float h = max(v.y, 0.); vec3 b = foot + normalize(v + d) * l; b.y -= h * .9 * T.w * (1. - heavy); if (T.w > .01) b.xz += (dot(T.xz, T.xz) > 1e-5 ? normalize(T.xz) : vec2(.7, .7)) * h * .8 * T.w * (1. - heavy); return b; }
`
