import * as THREE from 'three'
import { surface } from '../core/kit'
import { TILE } from './shape'
/* The wyrm's skin. One program for the head (its own pictures) and one for what was built by code (the neck's skin as a tile, scales, ice spines, fins, iron, wood, horn). Both lie along the spine: a picture of 3 x 2 rows (middle, forwards, up; now and one picture ago) */
const VERTEX = /* glsl */`in vec3 p, n; in vec2 uv; in vec4 k; in float jw; uniform highp sampler2D uSpine; uniform vec4 uSp, uHinge; out vec3 vO, vRn, vT; out vec2 vU, vGo; out vec4 vK;
vec3 along_(float s, int row, vec3 q, vec3 m, out vec3 N, out vec3 T){ float f = s / uSp.y; int i = int(clamp(floor(f), 0., uSp.x - 2.)); float u = clamp(f - float(i), 0., 1.);
  vec3 C = mix(texelFetch(uSpine, ivec2(i, row), 0).xyz, texelFetch(uSpine, ivec2(i + 1, row), 0).xyz, u); T = normalize(mix(texelFetch(uSpine, ivec2(i, row + 1), 0).xyz, texelFetch(uSpine, ivec2(i + 1, row + 1), 0).xyz, u)); vec3 U = mix(texelFetch(uSpine, ivec2(i, row + 2), 0).xyz, texelFetch(uSpine, ivec2(i + 1, row + 2), 0).xyz, u); U = normalize(U - T * dot(U, T)); vec3 R = cross(T, U); if (s < 0.) C -= T * s; N = R * m.x + U * m.y - T * m.z; return C + R * q.x + U * q.y; }
vec3 jawed(vec3 q, inout vec3 m, float a){ if (jw <= 0.) return q; float c = cos(a * jw), s = sin(a * jw), y = q.y - uHinge.x, z = q.z - uHinge.y; q.y = uHinge.x + y * c + z * s; q.z = uHinge.y - y * s + z * c; m.yz = vec2(m.y * c + m.z * s, -m.y * s + m.z * c); return q; }
void place(out vec3 P, out vec3 N){ vec3 m = n, q = jawed(p, m, uHinge.z), T; P = along_(p.z, 0, q, m, N, T); vT = T; vO = p; vRn = n; vU = uv; vK = k; vGo = vec2(0.);
#ifndef DEPTH
  { vec3 m0 = n, q0 = jawed(p, m0, uHinge.w), N0, T0, P0 = along_(p.z, 3, q0, m0, N0, T0); vec4 a = VP * vec4(P, 1.), o = VP * vec4(P0, 1.); if (a.w > .05 && o.w > .05) vGo = (a.xy / a.w - o.xy / o.w) * .5 / uPx * uSp.z; }
#endif
}`
const SHARED = /* glsl */`uniform sampler2DArray uDC, uDN; uniform vec4 uLook, uEyes[2], uWound, uCuts[6]; in vec3 vO, vRn, vT; in vec2 vU, vGo; in vec4 vK;
/** a frame on the surface from how the picture coordinate runs */ mat3 frameOf(vec3 N, vec3 P, vec2 u){ vec3 a = dFdx(P), b = dFdy(P); vec2 c = dFdx(u), d = dFdy(u); vec3 q = cross(b, N), r = cross(N, a), T = q * c.x + r * d.x, B = q * c.y + r * d.y; float l = max(dot(T, T), dot(B, B)); float z = l > 1e-20 ? inversesqrt(l) : 0.; return mat3(T * z, B * z, N); }
/** the skin close by: scales a finger wide with edges, scratches, frost in the gaps, water. um in metres */
void fine(inout Surface s, vec3 P, vec3 N, vec2 um, float k){ float far = distance(P, uEye); if (far > 16. || k <= 0.) return; float w = k * smoothstep(16., 8., far); vec2 u = um / 2.; vec3 m = texture(uDN, vec3(u, 0.)).xyz * 2. - 1.; vec4 c = texture(uDC, vec3(u, 0.)); mat3 F = frameOf(s.normal, P, u);
  s.normal = normalize(mix(s.normal, F * vec3(m.xy * 1.15, max(m.z, .2)), w)); s.color *= mix(1., .6 + .8 * c.r, w); s.ao *= mix(1., .45 + .55 * c.a, w); s.rough = clamp(s.rough + (c.b - .5) * .5 * w, .08, 1.);
  float fr = c.g * w * smoothstep(.25, .75, sn3(vO * 1.7) * .6 + sn3(vO * 7.) * .4) * smoothstep(-.3, .6, N.y); s.color = mix(s.color, FRESH * .7, fr * .5); s.rough = mix(s.rough, .7, fr); }
/** it comes out of the water: dark, glassy, streams running down; then it dries to frost */
void soaked(inout Surface s, vec3 P, vec3 N){ float far = distance(P, uEye), wet = uLook.x; float frost = smoothstep(.55, .95, N.y + (sn3(vO * 2.3) - .5) * .9 + (sn3(vO * 11.) - .5) * .5) * (.06 + .34 * (1. - wet)); s.color = mix(s.color, FRESH * .82, frost * .7); s.rough = mix(s.rough, .72, frost);
  float run = smoothstep(.45, .75, sn3(vec3(P.x * 9., P.y * 1.3 + uTime * 2.6, P.z * 9.)) * .65 + sn3(vec3(P.x * 2.7, P.y * .7 + uTime * 1.4, P.z * 2.7)) * .45) * (1. - abs(N.y)) * wet;
  if (far < 25. && run > .01) { float e = .03; vec3 q = vec3(P.x * 14., P.y * 3. + uTime * 7., P.z * 14.); float a = sn3(q); s.normal = normalize(s.normal + (vec3(sn3(q + vec3(.4, 0., 0.)), sn3(q + vec3(0., .4, 0.)), sn3(q + vec3(0., 0., .4))) - a) * run * .5); }
  s.wet = max(s.wet, wet * (.45 + .55 * run)); s.rough = mix(s.rough, .07, max(run * .85, wet * .35)); s.color *= 1. - .25 * wet * (1. - frost); s.glow += around(P, reflect(normalize(P - uEye), s.normal)) * .05 * (run * .8 + wet * .3); }
/** where an axe has been */
void hurt(inout Surface s){ float g = 0., slit = 0.; if (uWound.w > 0.) { vec3 d = vO - uWound.xyz; float L = length(d.xz * vec2(1.3, .7)), r = .22 + .2 * uWound.w, a = atan(d.z, d.x); if (L < r * 2.4 && abs(d.y) < .6) { float n1 = sn3(vO * 9.), crack = smoothstep(.10, .02, abs(fract(a * (.5 + .32 * uWound.w) + n1 * .35) - .5)) * smoothstep(r * 2.2, r * .5, L); g = max(smoothstep(r * 1.5, r * .5, L + (n1 - .5) * .3), crack * .8); slit = max(smoothstep(r, r * .3, L + (sn3(vO * 23.) - .5) * .25), crack * .6 * step(1.5, uWound.w)); } }
  for (int i = 0; i < 6; i++) { vec4 c = uCuts[i]; if (c.w <= 0.) continue; vec3 d = vO - c.xyz; float l = length(d * vec3(1., 2.6, 1.)); if (l > c.w * 2.) continue; float n1 = sn3(vO * 17.); slit = max(slit, smoothstep(c.w, c.w * .25, l + (n1 - .5) * c.w)); g = max(g, smoothstep(c.w * 1.8, c.w * .4, l + max(d.y, 0.) * 2. + (n1 - .5) * c.w * 1.6)); }
  if (g + slit <= .01) return; vec3 blood = mix(vec3(.14, .008, .012), vec3(.045, .002, .006), sn3(vO * 31.)); s.color = mix(s.color, blood, g); s.color = mix(s.color, mix(vec3(.28, .035, .04), vec3(.02, .001, .002), smoothstep(.5, 1., slit)), slit); s.rough = mix(s.rough, .16, max(g, slit)); s.wet = max(s.wet, .6 * g); s.glow *= 1. - g; s.ao *= mix(1., .45, smoothstep(.6, 1., slit)); if (uLook.w > 0.) { /* in the dream it does not bleed: light comes out of the cut */ float w = uLook.w * (.82 + .18 * sin(uTime * 7. + vO.z * 3.)); s.color = mix(s.color, vec3(.02, .05, .05), w * max(g, slit)); s.glow += w * (vec3(.35, 1., .86) * 5. * slit * slit + vec3(.05, .55, .42) * .9 * g); s.ao = mix(s.ao, 1., w * slit); } }
`
const HEADF = /* glsl */`uniform sampler2DArray uC, uN, uR;
Surface look(vec3 P, vec3 N){ vec3 c = texture(uC, vec3(vU, 0.), -.4).rgb, m = texture(uN, vec3(vU, 0.), -.4).xyz * 2. - 1., r = texture(uR, vec3(vU, 0.)).rgb; mat3 F = frameOf(N, P, vU);
  // the baked directions lie with u to the right and v up the picture, the rows of the picture run downwards
  vec3 W = normalize(F * vec3(m.x, -m.y, max(m.z, .15))); Surface s = plain(c, W, clamp(r.g, .12, 1.)); s.ao = mix(.35, 1., r.r);
  float red = smoothstep(.06, .2, (c.r - c.g) / max(dot(c, vec3(.33)), 1e-3)), tooth = smoothstep(.16, .3, c.g) * smoothstep(1.0, 1.25, c.r / max(c.b, 1e-3));
  vec2 um = abs(vRn.y) > abs(vRn.x) ? vec2(vO.z, vO.x) : vec2(vO.z, vO.y); fine(s, P, N, um, (1. - red) * (1. - tooth) * .9);
  soaked(s, P, N); if (red > 0.) { s.rough = mix(s.rough, .14, red); s.wet = max(s.wet, .4 * red); s.thin = .25 * red; s.through = vec3(1.2, .35, .3); }
  s.ao *= 1. - .45 * red * smoothstep(.2, 1.4, length(vO.xz - vec2(0., 2.6)) < 2. ? 1. : 0.);
  for (int i = 0; i < 2; i++) { vec4 E = uEyes[i]; float d = length(vO - E.xyz); if (d < E.w * 2.6) { float ball = smoothstep(E.w * 1.08, E.w * .92, d); vec3 milk = vec3(.34, .39, .40) * (.55 + .9 * sn3(vO * 26.)) * mix(1., .65, smoothstep(.2, .0, d / E.w)); s.color = mix(s.color, milk, ball); s.rough = mix(s.rough, .06, ball); s.normal = normalize(mix(s.normal, N, ball * .7)); s.glow += vec3(.35, .62, .85) * uLook.y * (ball * .14 + .03 * pow(max(1. - d / (E.w * 2.6), 0.), 2.)); } }
  hurt(s); return s; }`
const BODYF = /* glsl */`uniform sampler2DArray uTC, uTN;
/* the torn edge of the fins, for depth and shadow as well: left out only in the colour, the depth drawn before keeps everything behind it black */ float cut(){ float kind = floor(vK.x + .5); if (kind < 2.5 || kind > 3.5) return 1.; return .44 + .72 + .5 * sn3(vec3(vU.x * 25., vK.z * 3., 2.)) - vK.z; }
Surface look(vec3 P, vec3 N){ float kind = floor(vK.x + .5), rand = vK.y, edge = vK.z; vec2 um = vU * vec2(${TILE[0].toFixed(1)}, ${TILE[1].toFixed(1)}); Surface s;
  if (kind < 1.5 || kind > 6.5) { vec3 c = texture(uTC, vec3(vU, 0.)).rgb, m = texture(uTN, vec3(vU, 0.)).xyz * 2. - 1.; mat3 F = frameOf(N, P, vU); vec3 W = normalize(F * vec3(m.x, -m.y, max(m.z, .25))); float rough = .42;
    if (kind > .5 && kind < 1.5) { vec3 tone = textureLod(uTC, vec3(vU, 0.), 3.).rgb; c = mix(c, tone, .45) * (.66 + .55 * rand * rand) * mix(.5, 1.12, edge); c = mix(c, c * vec3(.75, .92, 1.15), step(.6, fract(rand * 7.31))); c += vec3(.035, .045, .052) * smoothstep(.85, 1., edge) * step(.35, fract(rand * 3.7)); float ridge = sn3(vec3(um.y * 38., um.x * 3., rand * 9.)); W = normalize(W + (vec3(sn3(vO * 14.), sn3(vO * 14. + 5.), sn3(vO * 14. + 9.)) - .5) * .28 + F[1] * (ridge - .5) * .35); rough = .30 + .25 * rand; }
    if (kind > 6.5) { vec3 pale = vec3(.175, .165, .135) * (.6 + .5 * sn3(vO * 4.) + .3 * sn3(vO * 13.)); c = mix(pale, c * 1.4, smoothstep(.7, .1, edge) * .25) * mix(.55, 1.05, vK.w); rough = .45; }
    s = plain(c, W, rough); s.ao = mix(.3, 1., vK.w);
    // old scars across the scales
    float sc = sn3(vec3(vO.z * .55, vO.x * 2.1 + vO.z * .9, vO.y * 2.1)), line = smoothstep(.022, .004, abs(sc - .5)) * smoothstep(.62, .75, sn3(vO * .23 + 4.)); s.color = mix(s.color, vec3(.23, .14, .13), line * .7); s.rough = mix(s.rough, .6, line);
    fine(s, P, N, um, 1.);
    // snow and ice caught where one scale goes under the next
    float caught = smoothstep(.75, .3, vK.w) * smoothstep(.15, .75, N.y) * smoothstep(.42, .62, sn3(vO * 5.) * .6 + sn3(vO * 23.) * .4); s.color = mix(s.color, FRESH * (.8 + .2 * sn3(vO * 70.)), caught); s.rough = mix(s.rough, .8, caught); s.ao = mix(s.ao, .85, caught);
  } else if (kind < 2.5) { float a = sn3(vO * vec3(7., 2.5, 7.)), b = sn3(vO * 31.), t = edge; vec3 c = mix(vec3(.012, .022, .030), vec3(.20, .28, .33), smoothstep(.15, 1., t + (a - .5) * .8)) * (.6 + .8 * rand); c *= .7 + .6 * sn3(vO * vec3(23., 3., 23.)); c = mix(c, FRESH * .8, smoothstep(.62, .85, a * .6 + b * .4) * smoothstep(.55, .1, t));
    s = plain(c, normalize(N + (vec3(a, b, sn3(vO * 13.)) - .5) * .55), .10 + .22 * b); s.ao = vK.w; s.thin = .4 * smoothstep(.1, .8, t); s.through = vec3(.7, .95, 1.2); vec3 V = normalize(uEye - P); s.glow = around(P, reflect(-V, s.normal)) * .16 * (.3 + pow(1. - max(dot(V, s.normal), 0.), 3.)) * s.ao + c * around(P, -V) * .18 * s.thin;
    hurt(s); return s;
  } else if (kind < 3.5) { float u = um.x / ${TILE[0].toFixed(1)}, t = edge, way_ = (vU.x * ${TILE[0].toFixed(1)} - t * 1.3) * 7., soft_ = clamp(1.6 - fwidth(way_) * 1.4, 0., 1.), ray = smoothstep(.78, 1., abs(sin(way_))) * soft_ + .16 * (1. - soft_), tear = sn3(vec3(vU.x * 25., t * 3., 2.)); vec3 c = mix(vec3(.040, .060, .072), vec3(.13, .17, .19), t) * (.70 + .6 * sn3(vO * 9.)); c = mix(c, vec3(.20, .215, .205) * (.7 + .5 * tear), ray * .8); c = mix(c, FRESH * .75, .7 * smoothstep(.52, .74, sn3(vO * 13.) * .6 + sn3(vO * 47.) * .4) * smoothstep(.25, .8, t));
    s = plain(c, normalize(N + (vec3(sn3(vO * 8.), 0., sn3(vO * 8. + 3.)) - .5) * .5), .28); s.thin = .65 * (1. - .7 * ray); s.through = vec3(.62, .80, .92);
  } else if (kind < 4.5) { float g = sn3(vec3(vU.x * 60., vU.y * 4., 1.)), h = sn3(vO * 40.); s = plain(mix(vec3(.050, .030, .016), vec3(.20, .14, .085), g * .7 + h * .3), normalize(N + (vec3(g, h, g) - .5) * .5), .75);
  } else if (kind < 5.5) { float a = sn3(vO * 30.), b = sn3(vO * 90.); s = plain(mix(vec3(.09, .085, .080), vec3(.11, .040, .015), smoothstep(.35, .7, a * .7 + b * .3)), normalize(N + (vec3(a, b, a) - .5) * .3), .5);
  } else { float g = sn3(vec3(vU.x * 45. + sn3(vO * 3.) * 3., vO.y * 2.2, vO.z * 2.2)), ring = abs(sin(vU.y * 26. + g * 4.)), b = sn3(vO * 25.); vec3 c = mix(vec3(.038, .026, .018), vec3(.21, .16, .105), smoothstep(.2, .9, g * .7 + b * .3)); c = mix(c, vec3(.33, .29, .21), smoothstep(.7, 1., edge)); c *= .7 + .3 * ring;
    mat3 F = frameOf(N, P, vec2(vU.x * 9., vU.y)); s = plain(c, normalize(N + F[0] * (g - .5) * .9 + (vec3(b, ring, g) - .5) * .25), .5); s.ao = vK.w; }
  soaked(s, P, N); hurt(s); return s; }`
export interface Skins { uSpine: { value: THREE.DataTexture }; uSp: { value: THREE.Vector4 }; uHinge: { value: THREE.Vector4 }; uLook: { value: THREE.Vector4 }; uEyes: { value: THREE.Vector4[] }; uWound: { value: THREE.Vector4 }; uCuts: { value: THREE.Vector4[] } }
export function skins(u: Skins & Record<string, THREE.IUniform>) {
  const make = (name: string, f: string, side: THREE.Side) => { const s = surface({ name, vertex: VERTEX, fragment: SHARED + f, early: true, cut: f === BODYF, side, uniforms: u }); s.main.fragmentShader = s.main.fragmentShader.replace(/\}\s*$/, '\n#ifndef DEPTH\n if (uCount == 0. && uMir < .5) o.a = goes(vGo);\n#endif\n}'); return s }
  return { head: make('wyrm head', HEADF, THREE.DoubleSide), body: make('wyrm body', BODYF, THREE.DoubleSide) }
}
