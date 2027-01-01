/* Dead and bare wood, colours like the film version (scripts/wood_big/write.py weather(), scripts/wood/wmat.py wood()). Values per point come from the packer (format.ts WOOD) and run smoothly over the surface. */
/** vertex: takes position.w and the 4th byte of `extra` apart. Bark: x = age 0 thin .. 1 old and low, y = root 0..1. Bare wood: x = moss, y = 0 warm .. 1 silver, z = damp. w = shade */
export const WOOD_VERTEX = /* glsl */`
vec4 woodOf(int w, float e, float shade){ float r = float((w >> 11) & 15) / 15.; if (((w >> 8) & 7) == 0) return vec4(clamp(1. - e / .35, 0., 1.), r, 0., shade); int b = int(e * 255. + .5); return vec4(float(b >> 4) / 15., float(b & 15) / 15., r, shade); }
/** layer in the bark array: kinds 0, 4 and 7 the bark of the plant (4: a painted picture of its own, one or four layers one after the other), 1 and 2 freshwood, 3 to 5 deadwood, 6 rot. layers = freshwood, deadwood, rot, moss */
float woodLayer(int w, float own, vec4 layers){ int k = (w >> 8) & 7; return k == 4 ? own + float((w >> 11) & 15) : k % 7 == 0 ? own : k < 3 ? layers.x : k < 6 ? layers.y : layers.z; }`
/** fragment, needs hash() and the bark arrays. at = uv of the bark (0.5 x 1 m), M = directions of the picture, w = woodOf, one = number of the plant 0..1 */
export const WOOD_FRAGMENT = /* glsl */`
float lumps(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
Surface deadwood(vec3 P, vec3 N, mat3 M, vec2 at, vec2 dx, vec2 dy, int kind, float layer, float mossy, vec4 w, float one){
  if (kind == 4) { float k = min(1., 14. / max(max(length(dx * vec2(512., 1024.)), length(dy * vec2(512., 1024.))), 1e-4)); vec4 c = textureGrad(uBarkC, vec3(at, layer), dx * k, dy * k), n = textureGrad(uBarkN, vec3(at, layer), dx * k, dy * k); Surface s = plain(c.rgb * w.y * 1.875, normalize(M * vec3(n.xy * 2. - 1., 1.)), max(n.z, .35)); s.ao = (.5 + .5 * n.a) * mix(.25, 1., w.w); s.wet = .12; return s; }      // dung, moss, fungi, chewed wood: painted, read as it is; k keeps the fields from running into each other far away
  vec2 m = at * vec2(.5, 1.), k2 = vec2(1.31, .73); float n1 = .5 * lumps(m * 5.) + .3 * lumps(m * 11. + 7.) + .2 * lumps(m * 24. + 3.), two = smoothstep(.46, .54, lumps(m * 2.3 + 19.));
  vec4 c = textureGrad(uBarkC, vec3(at, layer), dx, dy), n = textureGrad(uBarkN, vec3(at, layer), dx, dy); if (two > 0.) { vec3 b = vec3(at * k2 + vec2(.37, .53), layer); c = mix(c, textureGrad(uBarkC, b, dx * k2, dy * k2), two); n = mix(n, textureGrad(uBarkN, b, dx * k2, dy * k2), two); }
  vec3 C = c.rgb; if (kind == 2) C *= vec3(.80, .68, .52);
  float grain1 = lumps(m * vec2(38., 1.6) + 3.), tone = lumps(m * vec2(15., .7) + 11.);      // streaks along the grain, grey and brown
  C *= (.72 + .5 * one) * (.70 + .6 * n1) * (.4 + .6 * n.a) * mix(.45, 1., smoothstep(.15, .6, n.a)) * (.76 + .44 * grain1) * mix(vec3(1.10, 1., .86), vec3(.92, .98, 1.04), tone) * (kind == 7 ? .56 : kind > 4 ? .70 : .82); if (kind == 7) C = mix(vec3(dot(C, vec3(.21, .72, .07))), C, .45);      // the film moves the surface itself: its clefts lie in real shadow, here that is a number
  float silver = max(0., 2. * w.y - 1.), warm = max(0., 1. - 2. * w.y);
  C = mix(C, mix(vec3(max(C.r, max(C.g, C.b))), C, .16) * vec3(1.17, 1.235, 1.365), silver); C *= mix(vec3(1.), vec3(1.45, .90, .52), warm) * mix(vec3(1.), vec3(.36, .35, .32), w.z);
  if (kind == 5) C = vec3(.10, .055, .035) * (.45 + .6 * n1 + .5 * grain1) * mix(.6, 1.05, n.a) * mix(1., .4, w.z);      // inner bark of wood that has lain for years: dull dark brown, a little uneven (coordinator, 24 Dec, GUESS). A fresh break is kind 1, falling trees draw their own in touch/fell.ts
  vec3 W = normalize(M * vec3(n.xy * 2. - 1., 1.)); float rough = max(n.z, .55), moss = 0.;
  if (w.x > .02) { vec2 k = vec2(.25, .5); vec3 b = vec3(at * k, mossy); vec4 g = textureGrad(uBarkC, b, dx * k, dy * k), h = textureGrad(uBarkN, b, dx * k, dy * k); moss = smoothstep(.38, .60, w.x + g.a - .5); vec3 G = mix(vec3(max(g.r, max(g.g, g.b))), g.rgb, .82) * vec3(.76, .89, 1.) * (.14 + .36 * n1);
    // the cushion stands up over the wood: slope of its height on the surface
    float H = .016 * moss * (.4 + g.a); vec3 a = dFdx(P), e = dFdy(P), r1 = cross(e, N), r2 = cross(N, a); float det = dot(a, r1); vec3 up = N - (dFdx(H) * r1 + dFdy(H) * r2) * sign(det) / max(abs(det), 1e-9); W = normalize(mix(W, normalize(normalize(up) + M * vec3(h.xy * 2. - 1., 0.)), moss)); C = mix(C, G, moss); rough = mix(rough, .95, moss); }
  Surface s = plain(C, W, rough); s.ao = (.55 + .45 * n.a) * mix(.25, 1., w.w); s.wet = (1. - moss) * (kind == 6 ? .04 : .14) * (.5 + .5 * n1); return s; }`
