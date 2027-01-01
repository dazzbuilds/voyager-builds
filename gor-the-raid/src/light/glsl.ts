import * as THREE from 'three'
/* Owner W5. Light of the forest = sun (through the shadow maps) + a grid of everything else: sky through the gaps, light thrown back by leaves and ground. lit() is used by every surface.
   Units: a white surface facing the open sky at noon is not 1. Sun 18 (straight on, before 1/pi), open sky about 1, under closed crowns .03 to .15, a leaf with the sun behind it about 1. The camera (air/) chooses the exposure. */
export const UNIFORMS: Record<string, THREE.IUniform> = { /** the hour (hours/): colour of everything that comes from the sky, against the baked morning; colour of the sky itself, w = stars; of the far wood */ uDay: { value: new THREE.Vector3(1, 1, 1) }, uSkyTint: { value: new THREE.Vector4(1, 1, 1, 0) }, uWoodTint: { value: new THREE.Vector4(1, 1, 1, 0) }, /** open fires (fire/): place of the flame, strength now; the box is the house (x0, z0, x1, z1): number 1 burns inside it, the others outside, and no light goes through its walls */ uHearth: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uHearthIn: { value: new THREE.Vector4(1e6, 1e6, 1e6, 1e6) }, uSunColor: { value: new THREE.Vector3(1, .77, .49).multiplyScalar(18) }, /** the three grids behind each other in one picture: every program may read only 16 */ uGrid: { value: null }, uGridAt: { value: new THREE.Vector3 }, uGridSize: { value: new THREE.Vector3(1, 1, 1) }, /** E1: the light of the hollow (begin/), beside the big grid in the same picture; read only where DEN is defined */ uPocketAt: { value: new THREE.Vector4 }, uPocketSize: { value: new THREE.Vector3(1, 1, 1) }, uPocketCells: { value: new THREE.Vector4 }, uPocketMouth: { value: new THREE.Vector3 }, uPocketLight: { value: new THREE.Vector3 }, uPocketEye: { value: 0 }, uUnder: { value: null }, uUnderAt: { value: new THREE.Vector4(0, 0, 1, 1) }, /** only for the comparison with Cycles: 1 plain colours (?clay), 2 also without the darkening the materials bring along (?clay=2), 3 no light at all, to measure what lit() costs */ uClay: { value: 0 }, uLine: { value: 0 } }
export const GLSL = /* glsl */`
uniform vec3 uDay; uniform vec4 uHearth[6], uHearthIn, uSpirit[3]; uniform vec3 uSunColor, uGridAt, uGridSize; uniform sampler3D uGrid; uniform sampler2D uUnder; uniform vec4 uUnderAt; uniform float uClay, uLine;
/** all light at one place: per colour all sides, x, y, z */
struct Around { vec4 r, g, b; };
#ifdef DEN
/* Things that can lie in the hollow of the beginning have a second program with these lines (begin/den.ts), used only while it is near and in the picture. Outside it both give the same light. */
uniform vec3 uPocketSize, uPocketMouth, uPocketLight; uniform vec4 uPocketAt, uPocketCells; uniform float uPocketEye;
/** 0..1: how far inside the hollow. uPocketAt.w: fades out in the distance */
float inPocket(vec3 p){ vec3 q = (p - uPocketAt.xyz) / uPocketSize, d = min(q, 1. - q) * uPocketSize; return smoothstep(0., .45, min(min(d.x, d.z), d.y + .3)) * uPocketAt.w; }
/** 0..1: how near to its mouth. There the bank and the forest behind cover half the sky */
float byMouth(vec3 p){ return smoothstep(5.2, 1.8, distance(p.xz, uPocketMouth.xz)) * uPocketAt.w; }
Around bigAt(vec3 p){ vec3 c = (p - uGridAt) / uGridSize; float e = 1.5 / float(textureSize(uGrid, 0).z); c.z = clamp(c.z, e, 1. - e) / 3.; return Around(texture(uGrid, c) * uDay.r, texture(uGrid, c + vec3(0., 0., 1. / 3.)) * uDay.g, texture(uGrid, c + vec3(0., 0., 2. / 3.)) * uDay.b); }
/** in the hollow: the light outside its mouth (uPocketLight) times what is seen of it from here, and a little that the wet soil gives back */
Around aroundAt(vec3 p){ float k = inPocket(p); if (k <= 0.) return bigAt(p); vec3 c = clamp((p - uPocketAt.xyz) / uPocketSize * uPocketCells.xyz, vec3(.5), uPocketCells.xyz - .5); vec4 v = texture(uGrid, vec3(uPocketCells.w + c.z, c.y, c.x) / vec3(textureSize(uGrid, 0))); vec3 m = uPocketLight; float w = .034 + .07 * v.x; Around a = Around((v + vec4(w * 1.30, 0., 0., 0.)) * m.r, (v + vec4(w, 0., 0., 0.)) * m.g, (v + vec4(w * .68, 0., 0., 0.)) * m.b); if (k >= 1.) return a; Around b = bigAt(p); return Around(mix(b.r, a.r, k), mix(b.g, a.g, k), mix(b.b, a.b, k)); }
#else
Around aroundAt(vec3 p){ vec3 c = (p - uGridAt) / uGridSize; float e = 1.5 / float(textureSize(uGrid, 0).z); c.z = clamp(c.z, e, 1. - e) / 3.; return Around(texture(uGrid, c) * uDay.r, texture(uGrid, c + vec3(0., 0., 1. / 3.)) * uDay.g, texture(uGrid, c + vec3(0., 0., 2. / 3.)) * uDay.b); }
#endif
/** from mean and direction to the light on a side. The straight line gets too dark underneath (.67 of the true light), Hazel's form too bright (1.49); their mean is right within .17 stops (line .39, Hazel .30), counted over all cells and 26 directions: scripts/light/bake.py real probe */
vec3 facing0(Around a, vec3 n){ vec3 m = max(vec3(a.r.x, a.g.x, a.b.x), 1e-5), d = vec3(dot(a.r.yzw, n), dot(a.g.yzw, n), dot(a.b.yzw, n)), line = max(m + d, m * .06); if (uLine > .5) return line;
  vec3 l = max(vec3(length(a.r.yzw), length(a.g.yzw), length(a.b.yzw)), 1e-6), r = min(.5 * l / m, .98), k = (1. - r) / (1. + r); return .5 * line + .5 * m * (k + (1. - k) * (2. + 2. * r) * pow(max(.5 + .5 * d / l, 0.), 1. + 2. * r)); }
vec3 facing(Around a, vec3 n){ if (uSnow.x < .5) return facing0(a, n); vec3 e = facing0(a, n), m = vec3(a.r.x, a.g.x, a.b.x) * (.26 - .20 * n.y); e = e * 1.10 + m; return mix(vec3(dot(e, vec3(.2126, .7152, .0722))) * vec3(.95, 1., 1.07), e, .52); }
/** light arriving at p from the side n points to */
vec3 around(vec3 p, vec3 n){ return facing(aroundAt(p), n); }
/** light at the last point given to lit(): air() uses it, so the grid is read only once per point */
Around here; bool known = false;
/** 0..1: light left between shrubs and herbs, dark at the floor */
float under(vec3 P){ vec2 m = texture(uUnder, (P.xz - uUnderAt.xy) / uUnderAt.zw).rg; return exp(-m.x * max(m.y - P.y, 0.)); }
/** what a shiny surface sees in direction R: dark crowns with bright holes, not an even grey */
float holes(vec3 R, vec3 P){ vec2 q = R.xz / (abs(R.y) + .3) * 2.6 + P.xz * .45; float h = sin(q.x * 1.7 + 1.3 * sin(q.y * 1.13 + .7)) * sin(q.y * 2.03 + 1.7 * sin(q.x * .91)); return .42 + 2.3 * smoothstep(.15, .85, h); }
/** the sky seen from P in direction R (for mirrors: R = reflect(-V, N)): its colour there, broken up by dark crowns according to how open the place is on that side. For eyes, drops, wet claws; lit() uses it by itself where rough < .12 */
vec3 skyIn(vec3 P, vec3 R){ vec3 e = around(P, R); float y = max(R.y, 0.), g = max(dot(R, uSun), 0.), k = pow(1. - y, 3.), open = clamp(dot(e, vec3(.2126, .7152, .0722)) * 1.8, 0., 1.), h = (holes(R, P) - .42) / 2.3;
  vec3 sky = vec3(.25, .47, .92) + vec3(.66, .54, .14) * k + vec3(1.5, 1.15, .75) * (.62 * pow(g, 6.) + 1.1 * pow(g, 32.)); sky *= uDay; return mix(e * .7, sky, smoothstep(.95 - open, 1.25 - open, h + .25 * open) * smoothstep(-.02, .2, R.y)
#ifdef DEN
    * (1. - max(inPocket(P), .85 * byMouth(P)))
#endif
  ); }
vec3 lit(Surface s, vec3 P){ if (uClay > 2.5) return s.color * .1; if (uClay > .5) { s.thin = s.thin > 0. ? .85 : 0.; s.color = s.thin > 0. ? vec3(.118, .231, .016) : vec3(.10, .08, .06); s.wet = 0.; s.rough = 1.; s.through = vec3(1.15, 1.25, .35); if (uClay > 1.5) s.ao = 1.; }
  vec3 N = s.normal, V = normalize(uEye - P); float wet = s.wet, nl = dot(N, uSun), nv = max(dot(N, V), .03), leaf = s.thin;
  vec3 alb = s.color * mix(1., .5, wet * (1. - leaf)), c = vec3(0.); float rough = mix(s.rough, min(s.rough, .17), wet);
  // tiny bumps far away become roughness, not sparks
  vec3 nx = dFdx(N), ny = dFdy(N); float a = rough * rough, a2 = min(1., a * a + min(.5 * (dot(nx, nx) + dot(ny, ny)), .18));
#ifdef DEN
  float pk = inPocket(P);      // no ray of the sun gets into the hollow: no need to ask
  float most = nl + fwidth(nl); /* where four points share one shadow (sunQuad) all of them ask as soon as one is lit */ if ((nl > 0. || leaf > 0. || (sunQuad > .5 && most > 0.)) && pk < 1.) {
#else
  float most = nl + fwidth(nl); /* where four points share one shadow (sunQuad) all of them ask as soon as one is lit */ if (nl > 0. || leaf > 0. || (sunQuad > .5 && most > 0.)) {
#endif
    // a leaf with the sun behind it must not lie in its own shadow: ask on the sun's side of it
    float sun = sunExtra * sunAt(P + uSun * .07 * leaf, nl < 0. && sunQuad < .5 ? -N : N, 1.6);
    if (sun > 0.) { vec3 H = normalize(V + uSun), E = uSunColor * sun; float nh = max(dot(N, H), 0.), lh = max(dot(uSun, H), 0.), d = nh * nh * (a2 - 1.) + 1., f = .04 + .96 * pow(1. - lh, 5.), sp = min(a2 / (d * d * max(.1, lh * lh) * (sqrt(a2) * 4. + 2.)), 40.) * f;
      c += E * max(nl, 0.) * (alb + (uClay > .5 ? 0. : sp)) * .318;
      if (leaf > 0.) c += E * alb * s.through * leaf * (max(-nl, 0.) * .29 + (uClay > .5 ? 0. : .16) * pow(max(dot(-V, uSun), 0.), 5.)); } }
  
#ifdef DEN
  here = aroundAt(P + N * (pk > 0. ? .13 : .45));
#else
  here = aroundAt(P + N * .45);
#endif
  // in the house (fire/): day comes only through the doorway in the middle of its south wall, the grid knows nothing of walls
  if (P.x > uHearthIn.x && P.z > uHearthIn.y && P.x < uHearthIn.z && P.z < uHearthIn.w) { vec2 q = P.xz - vec2(.5 * (uHearthIn.x + uHearthIn.z), uHearthIn.w - .1); vec3 to = normalize(vec3(-q.x, 1.2 - (P.y - 2.7), -q.y)); float k = .035 + .75 * smoothstep(-.2, .9, dot(N, to)) / (1. + 1.1 * dot(q, q)); here.r *= k; here.g *= k; here.b *= k; }
  known = true; float ao = sqrt(s.ao) * under(P);      // the grid already knows how dark it is inside a crown, so the darkening of the materials counts by half (in stops)
  c += alb * facing(here, N) * ao;
  if (leaf > 0.) c += alb * s.through * facing(here, -N) * (.9 * leaf * ao);
  { bool in_ = P.x > uHearthIn.x && P.z > uHearthIn.y && P.x < uHearthIn.z && P.z < uHearthIn.w; for (int i = 0; i < 6; i++) { vec4 f = uHearth[i]; if (f.w <= 0. || (i == 1) != in_) continue; vec3 d = f.xyz - P; float q = dot(d, d); if (q > 330.) continue; vec3 l = d / sqrt(q); float n = dot(N, l), h2 = max(dot(N, normalize(l + V)), 0.), g = h2 * h2 * (a2 - 1.) + 1.; vec3 e = vec3(1., .40, .115) * f.w * smoothstep(330., 40., q) / (q + .45);
    c += e * (alb * (.80 * max(n, 0.) + .22 + .55 * smoothstep(1.5, .7, distance(P, uEye)) /* his own hands: a white card beside the camera */ + leaf * .35 * max(-n, 0.)) * sqrt(s.ao) + (n > 0. ? .04 * min(a2 / (g * g * 1.5 + 1e-4), 12.) * n : 0.)); } }
  /* beings of light (spirit/) shine on what stands near them: large soft lights, cold */ for (int i = 0; i < 3; i++) { vec4 f = uSpirit[i]; if (f.w <= .004) continue; vec3 d = f.xyz - P; float q = dot(d, d); if (q > 900.) continue; vec3 l = d / sqrt(q); float n = dot(N, l), h2 = max(dot(N, normalize(l + V)), 0.), g = h2 * h2 * (a2 - 1.) + 1.; vec3 e = (i == 2 ? vec3(.50, .84, .88) /* the axe: paler, skin stays skin */ : vec3(.13, 1., .74)) * f.w * smoothstep(900., 60., q) / (q + 9.); c += e * (alb * (.75 * max(n * .8 + .2, 0.) + .06 + leaf * .3 * max(-n, 0.)) * sqrt(s.ao) + (n > 0. ? .05 * min(a2 / (g * g * 1.5 + 1e-4), 8.) * n : 0.)); }
  if (uClay > .5) return c;      // the comparison pictures of Cycles are matt
  // shine from all around: right amount for roughness and angle (Karis), hidden places see nothing
  vec3 R = reflect(-V, N); float r = sqrt(sqrt(a2)); vec4 k = r * vec4(-1., -.0275, -.572, .022) + vec4(1., .0425, 1.04, -.04); float m = min(k.x * k.x, exp2(-9.28 * nv)) * k.x + k.y, F = .04 * (-1.04 * m + k.z) + 1.04 * m + k.w;
  vec4 w = vec4(1., R * (1.6 - .6 * r)); vec3 e = max(vec3(dot(here.r, w), dot(here.g, w), dot(here.b, w)), 0.); bool mirror = s.rough < .12 && leaf == 0.; if (mirror) e = skyIn(P, R);
  // between other leaves a leaf sees mostly leaves at flat angles, not sky
  return c + e * mix(1., mirror ? 1. : holes(R, P), (1. - r) * smoothstep(-.1, .3, R.y)) * mix(F, min(F, .055), leaf) * ao * ao; }
`
