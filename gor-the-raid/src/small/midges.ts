import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { rng } from '../stand/grow.js'
import { DIR, windAt } from '../touch/wind'
import type { Swarm } from './sites'
import { glint } from './glint'
/* Midges dancing in columns. Each is a speck of 2 to 5 mm, drawn as the short streak it makes during one exposure; its light is the sun thrown forward through body and wings,
   so it shines gold looking towards the sun, is faint across it and nearly gone in shade. Numbers of behaviour: docs/facts_insects.md. */
export const MOST = 16
const EACH = 320
const VERTEX = /* glsl */`in vec3 position; in vec4 iA; in vec4 iB;
uniform vec4 uCol[${MOST}], uPart[${MOST}]; uniform float uWide[${MOST}]; uniform float uHush; uniform vec2 uLook; out vec3 vQ; out float vShine, vFar;
/** where midge is at time t, from the middle of its column: its own place (thick in the middle and the lower half, thinning out to nothing, a few far outside) and round it a quick zigzag */
float tri(float x){ return abs(fract(x) - .5) * 4. - 1.; }
vec3 dance(float t, vec4 b, float r, float h){
  float u = fract(b.x * 13.17 + b.z * 5.71), g = sqrt(-2. * log(max(.002, b.x))), a = b.y * 6.283, f = .7 + .6 * b.w;
  float out_ = 1. + 1.4 * step(.9, b.z);      // the strays
  float y0 = sqrt(-2. * log(max(.002, u))) * cos(6.283 * fract(b.z * 9.13 + b.w * 3.3));
  vec3 home = vec3(cos(a) * g * .55 * r, (y0 * .42 - .18) * h, sin(a) * g * .55 * r) * out_;
  vec3 zig = vec3(tri(t * 1.9 * f + b.z) + .6 * tri(t * 4.3 * f + b.w * 7.), .7 * tri(t * 2.6 * f + b.y * 3.) + .4 * tri(t * 5.9 * f + b.x * 5.), tri(t * 2.3 * f + b.w) + .6 * tri(t * 3.7 * f + b.z * 11.));
  vec3 drift = vec3(sin(t * .9 * f + a), sin(t * 1.3 * f + b.w * 6.), sin(t * 1.1 * f + b.z * 6.));
  return home + zig * vec3(.09, .07, .09) * (.6 + r) + drift * vec3(.3 * r, .12 * h, .3 * r);
}
void place(out vec3 P, out vec3 N){
  int i = int(iA.x); vec4 col = uCol[i], part = uPart[i]; float t = uTime + iA.y * 40.;
  P = N = vec3(0.); if (part.w <= 0. || distance(col.xyz, uEye) > 50. || fract(iB.z * 7.77) > part.w || iA.z < uHush) { gone = true; return; }
  float r = uWide[i], h = col.w; vec3 p = dance(t, iB, r, h), q = dance(t - .011, iB, r, h);
  // taller columns lean with the wind, the top more
  vec3 c = col.xyz; c.y += .25 * sin(uTime * (.75 + .25 * fract(float(i) * .618)) + float(i) * 2.4); p += c; q += c;
  p.xz += part.xy * (p.y - col.y + h) ; q.xz += part.xy * (q.y - col.y + h);
  // the swarm opens round a body that walks through it, and closes again
  vec2 e = p.xz - uEye.xz; float l = max(length(e), .05); if (part.z > 0.) { float push = part.z * max(0., 1.25 - l) * (.7 + .6 * iB.w); p.xz += e / l * push; q.xz += e / l * push; p.y += part.z * max(0., 1. - l) * (iB.y - .3) * .5; q.y += part.z * max(0., 1. - l) * (iB.y - .3) * .5; }
  vec3 v = p - uEye; float dist = length(v); if (dist < .3) { gone = true; return; }
  // beyond about 9 m a midge is far smaller than a point: it may no longer be one full dot, only its share of a soft one
  float far = smoothstep(9., 25., dist); vFar = far;
  float real = .0008 + .0009 * iB.w * iB.w + .0005 * step(.93, iB.x), px = dist * 1.997 * uPx.y / length(vec3(VP[0].y, VP[1].y, VP[2].y)) /* 1.2 at 62 degrees; looking closer the size in the picture stays the same (W3) */, wide = max(real, mix(uLook.y, 1.8, far) * px);
  vec3 along = p - q; along -= v * dot(along, v) / (dist * dist); float len = length(along); vec3 T = len > 1e-5 ? along / len : vec3(0., 1., 0.), S = normalize(cross(T, v)); len = min(len, .012);
  float u = position.x, s = position.y;      // u along the streak -1..1, s across -1..1
  P = p - T * len * .5 + T * u * (len * .5 + wide) + S * s * wide; N = -v / dist;
  vQ = vec3(u * (len * .5 + wide), s * wide, len * .5) / wide;
  // most are faint; one flashes when its wings catch the sun
  float flash = pow(max(0., sin(uTime * (5. + 6. * iB.y) + iB.z * 40.)), 40.), lum = .28 + 1.1 * pow(fract(iB.w * 17.3 + iB.x * 3.1), 4.) + 2.5 * flash;
  vShine = mix(lum, .42, far) * mix(1., min(1., 9. / dist) * .4, far) * uLook.x * smoothstep(48., 34., dist) * smoothstep(.3, .8, dist);
}`
const FRAGMENT = /* glsl */`in vec3 vQ; in float vShine, vFar;
vec3 gLight = vec3(0.); float gCover = 0.;
Surface look(vec3 P, vec3 N){
  float d = length(vec2(max(abs(vQ.x) - vQ.z, 0.), vQ.y)), a = (1. - smoothstep(.45, 1.15, d)) * clamp(vShine, 0., 1.);
  if (a < .004) discard;
  float c = max(dot(-N, uSun), 0.), f = .025 + .08 * c * c + .4 * pow(c, 6.) + .7 * pow(c, 24.);
  gLight = uSunColor * sunThin(P) * f * mix(vec3(1., .8, .48), vec3(.8, .6, .34), vFar); gCover = a * smoothstep(.02, .3, max(gLight.r, gLight.g));
  return plain(vec3(0.), N, 1.);
}`
export function midges(ctx: Ctx, S: (Swarm | null)[]) {
  const r = rng(11), count = MOST * EACH, A = new Float32Array(count * 4), B = new Float32Array(count * 4)
  for (let i = 0, k = 0; i < MOST; i++) for (let j = 0; j < EACH; j++, k++) { A.set([i, r(), r(), 0], k * 4); B.set([r(), r(), r(), r()], k * 4) }
  const g = new THREE.InstancedBufferGeometry; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = count
  const uCol = { value: Array.from({ length: MOST }, () => new THREE.Vector4(0, -100, 0, .3)) }, uPart = { value: Array.from({ length: MOST }, () => new THREE.Vector4) }, uWide = { value: new Float32Array(MOST) }, uHush = { value: 0 }, uLook = { value: new THREE.Vector2(...(ctx.query.get('gnat') ?? '1,.75').split(',').map(Number) as [number, number]) }
  const s = surface({ name: 'midges', blend: true, side: THREE.DoubleSide, uniforms: { uCol, uPart, uWide, uHush, uLook }, vertex: VERTEX, fragment: FRAGMENT })
  glint(s.main); s.main.fragmentShader = s.main.fragmentShader.replace('goesSome(3. * gCover)', 'goesSome(4. * step(.03, gCover))')
  const meshes = ctx.frame.add('small', g, s, ['blend'], 1), wind = [0, 0], lean = S.map(() => [0, 0]), open = S.map(() => 0)
  return { meshes, count, look: uLook, /** keep: share of the midges this machine draws; hush: the forest holds its breath */ update(dt: number, time: number, hush: number, keep: number) {
    uHush.value = 1 - keep * (1 - .85 * hush); const v = ctx.visitor
    S.forEach((w, i) => { if (!w) { uPart.value[i].w = 0; return } uCol.value[i].set(w.x, w.y, w.z, w.h); uWide.value[i] = w.r; const dx = v.position.x - w.x, dz = v.position.z - w.z, d = Math.hypot(dx, dz), body = d < w.r + .9 && Math.abs(v.position.y + 1 - w.y) < 1.8
      // react .1 s, close again within about 3 s (GUESS, behave/table.ts)
      open[i] += body ? Math.min(1 - open[i], dt * (3 + 3 * v.speed)) : -open[i] * Math.min(1, dt / 1.2)
      const speed = d < 35 ? windAt(w.x, w.z, time, 1) : 0; wind[0] = DIR[0] * speed; wind[1] = DIR[1] * speed
      const L = lean[i], e = Math.min(1, dt * .8); L[0] += (wind[0] * .12 - L[0]) * e; L[1] += (wind[1] * .12 - L[1]) * e
      uPart.value[i].set(L[0], L[1], open[i], w.n / EACH) }) } }
}
