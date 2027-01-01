import * as THREE from 'three'
/* Owner W7. air() = what the air between the eye and a point does to its light: takes some away, adds light of haze, mist and sun shafts.
   In the main picture it is read from a small box of air (volume.ts) that is calculated once per picture, at the true distance of every single point. Therefore mist ends exactly at the edge of a trunk, lies correctly on water and in front of see-through things.
   In the mirror (other eye) and before the box exists a short formula does the same without shafts.
   At the end the light is squeezed into 0..1 before the card smooths the edges: otherwise one bright drop of sky wins over the whole edge of a leaf and it flickers. air/index.ts opens it again. */
export const UNIFORMS: Record<string, THREE.IUniform> = {
  /** haze per metre at the lowest ground, that height, 1 / height in which it thins to a third */ uMist: { value: new THREE.Vector3(.00018, 0, 1 / 20) },
  /** light of the haze around the eye */ uMistIn: { value: new THREE.Vector3(.08, .11, .09) },
  /** where the low mist lies (mist.ts): R per metre, G height of the ground or water below; x0, z0, width, depth */ uMistMap: { value: null }, uMistAt: { value: new THREE.Vector4(0, 0, 1, 1) },
  /** the box of air: rgb light added, a light let through; one layer per distance */ uVol: { value: null },
  /** 1 = the box exists, how far it reaches (m), how much low mist is left at this hour, 1 = squeeze */ uAir: { value: new THREE.Vector4(0, 150, 1, 0) },
  /** size of one point of the box on the screen (0..1), number of the picture: every point looks up at a slightly other place, so the coarse box never shows */ uSpread: { value: new THREE.Vector3 },
  uTry: { value: new THREE.Vector4(.47, .11, .2, .1) },
}
/** shape of the box and how the air throws light: the same in all shaders */
export const PHASE = /* glsl */`
/** droplets throw light mostly forward: bright towards the sun, with a narrow glow around it. co = cosine to the sun, sums to 1 over all directions */
uniform vec4 uTry;
float phase(float co){ return .0796 * (1. - uTry.x - uTry.y + uTry.x * .64 / pow(1.36 - 1.2 * co, 1.5) + uTry.y * .2775 / pow(1.7225 - 1.7 * co, 1.5)); }
/** sunlight inside mist has already been thrown about between droplets: less yellow than the sun itself */
vec3 sunMist(){ return mix(uSunColor, vec3(dot(uSunColor, vec3(.2126, .7152, .0722))), .08); }
`
export const GLSL = /* glsl */`
uniform vec3 uMist, uMistIn, uSpread; uniform vec4 uAir, uMistAt; uniform highp sampler3D uVol; ${PHASE}
/** set this in look() for things that need no haze (the sky) */
bool clear_ = false;
uniform sampler2D uMistMap;
vec3 squeeze(vec3 c){ c = max(c, 0.) * 5.; return c / (1. + max(c.r, max(c.g, c.b))); }
vec3 air(vec3 c, vec3 P){
  vec3 d = P - uEye; float l = length(d);
  if (uMir > .5) {
  // the way starts at the water: thin haze and the low mist over it, both as closed sums
  float dy = max(d.y, .001), s = l * clamp((P.y - uClipY) / dy, 0., 1.), t = (P.y - uClipY) * uMist.z; vec3 m = texture(uMistMap, (mix(uEye.xz, P.xz, .7) - uMistAt.xy) / uMistAt.zw).rgb; float thin = m.z > .1 ? 1. / (.55 * m.z) : .8;      // over the lake: the mean of lowMist() in volume.ts, without its tongues and holes
 
  float up = max(P.y - m.y, .02), haze = clear_ ? 0. : uMist.x * s * (t < .01 ? 1. : (1. - exp(-t)) / t), low = m.x * uAir.z * s * (1. - exp(-up * thin)) / (up * thin), k = 1. - exp(-haze - low); vec3 a = known ? min(vec3(here.r.x, here.g.x, here.b.x), uMistIn * 2.5) : uMistIn;
  return mix(c, mix(uMistIn, a, .5) + sunMist() * phase(min(dot(d / l, uSun), .9)) * .22, k); }
  if (uAir.x > .5) { if (clear_) l = uAir.y; float w = sqrt(l / uAir.y), on = min(1., w * 16.); vec2 q = gl_FragCoord.xy + 5.588 * uSpread.z, j = fract(52.9829 * fract(vec2(dot(q, vec2(.06711056, .00583715)), dot(q, vec2(-.00583715, .06711056))))) - .5; vec4 v = texture(uVol, vec3(gl_FragCoord.xy * uPx + j * uSpread.xy, w));
#ifdef DEN
    { vec3 a_ = P - uPocketAt.xyz; vec2 b_ = min(vec2(a_.x, 9.), uPocketSize.xz - a_.xz); v = mix(v, vec4(0., 0., 0., 1.), .92 * uPocketEye * smoothstep(-.9, -.3, min(b_.x, b_.y)) * smoothstep(.0, .7, a_.z)); }      // no mist in the hollow of the beginning (E1)
#endif
    c = c * mix(1., v.a, on) + v.rgb * on;
    if (l > uAir.y) { float k = 1. - exp(-uMist.x * exp(-max(P.y - uMist.y, 0.) * uMist.z) * (l - uAir.y)); c = mix(c, v.rgb / max(1. - v.a, .05), k); } }
  else if (!clear_) { float t = d.y * uMist.z, h = uMist.x * exp(-max(uEye.y - uMist.y, 0.) * uMist.z) * l * (abs(t) < .01 ? 1. : (1. - exp(-t)) / t); c = mix(c, uMistIn, 1. - exp(-max(h, 0.))); }
  return uAir.w > .5 ? squeeze(c) : c;
}
/** F1: how a thing here moves by itself, points of the picture since the last one. Goes into the alpha of the light picture as 1 + sideways or 1 + upwards, point by point in turn like a chess board (all samples of one point the same, so the smoothing of edges cannot mix them up); air/ puts the two together again.
    goesSome: moves, but nobody says where to (specks, wings that are streaks already): the smoothing knows, nothing is smeared */
float goes(vec2 v){ v *= min(1., 100. / max(length(v), 1e-3)); ivec2 p = ivec2(gl_FragCoord.xy); return 1. + (((p.x + p.y) & 1) == 0 ? v.x : v.y); }
float goesSome(float l){ return l > .05 ? 1001. + 100. * min(l, 30.) : 1.; }
/** for see-through things: c is squeezed, but a weak bright shine (sun on water) must still arrive as strong as if it had been laid over before squeezing. Behind it something of brightness .06 is assumed */
vec4 seeThrough(vec3 c, float a){ if (uAir.w < .5) return vec4(c, a); float m = max(c.r, max(c.g, c.b)), b = min(m, .998), both = a * b / (1. - b) + (1. - a) * .3, e = m - .2308; return vec4(c, abs(e) < .02 ? a : clamp((both / (1. + both) - .2308) / e, 0., 1.)); }
`
