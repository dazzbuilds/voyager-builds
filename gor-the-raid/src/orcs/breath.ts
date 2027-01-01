import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { WIND_GLSL } from '../touch/wind'
import type { Orc } from './body'
/* Breath in the cold: small clouds that leave the mouth fast, stop within half a metre, widen and are gone after a good second. One ring of clouds for everybody. */
const MOST = 220, N3 = 32
function noise3() { let s = 911; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, d = new Uint8Array(N3 ** 3); for (let i = 0; i < d.length; i++) d[i] = r() * 255; const t = new THREE.Data3DTexture(d, N3, N3, N3); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t }
export function breath(ctx: Ctx) {
  const g = new THREE.InstancedBufferGeometry, A = new Float32Array(MOST * 4).fill(-99), V = new Float32Array(MOST * 4), a = new THREE.InstancedBufferAttribute(A, 4), v = new THREE.InstancedBufferAttribute(V, 4); a.setUsage(THREE.DynamicDrawUsage); v.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', a); g.setAttribute('iV', v); g.instanceCount = MOST; g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6)
  const s = surface({ name: 'breath', blend: true, side: THREE.DoubleSide, uniforms: { uPuff: { value: noise3() } }, vertex: `${WIND_GLSL}uniform vec4 uHearth[6]; in vec3 position; in vec4 iA, iV; out vec2 vU; flat out vec3 vS, vE;
    void place(out vec3 P, out vec3 N){ float seed = fract(iV.w), force = floor(iV.w) / 100., life = 1.1 + .9 * seed, t = uTime - iA.w, a = t / life; N = vec3(0., 1., 0.); P = iA.xyz; vU = position.xy; vS = vec3(0.); vE = N; if (a < 0. || a >= 1.) { gone = true; return; }
      float k = 3.6; vec2 w = windAt(iA.xz, 1.8) * .25; vec3 c = iA.xyz + iV.xyz * (1. - exp(-k * t)) / k + vec3(w.x, .10 + .05 * seed, w.y) * t; float R = .020 + .115 * (1. - exp(-2.6 * t)) * (.7 + .6 * seed) + .05 * t;
      vec3 e = normalize(uEye - c), x = normalize(cross(vec3(0., 1., 0.), e)), u = cross(e, x); P = c + (x * position.x + u * position.y) * R; vE = e; vS = vec3(seed * 19. + t * .3, .075 * force * smoothstep(0., .10, a) * pow(1. - a, 1.7) * smoothstep(.12, .5, distance(uEye, c)) * mix(.12, 1., smoothstep(2.5, 6.5, distance(c, uHearth[0].xyz))), t); /* in the warmth of the fire one hardly sees it */ }`,
    fragment: `uniform mediump sampler3D uPuff; in vec2 vU; flat in vec3 vS, vE; Surface look(vec3 P, vec3 N){ float r = length(vU); if (r > 1.) discard; vec3 q = vec3(vU * .10, vS.x); float a = texture(uPuff, q).r, b = texture(uPuff, q * 2.6 + .3).r, k = smoothstep(1., .05, r + (a - .5) * .9 + (b - .5) * .5); if (k <= .01) discard;
      vec3 X = normalize(cross(vec3(0., 1., 0.), vE)), M = normalize(X * (vU.x + a - .5) + cross(vE, X) * (vU.y + b - .5) + vE * .5); Surface S = plain(vec3(.62, .64, .67), M, 1.); S.thin = .9; S.through = vec3(1.1, 1.05, 1.); S.alpha = clamp(vS.y * k, 0., .9); return S; }` })
  ctx.frame.add('orcs', g, s, ['blend'], 60)
  let next = 0, owed = new Map<Orc, number>(), dir = new THREE.Vector3; const puff = (p: THREE.Vector3, d: THREE.Vector3, force: number) => { const i = next * 4; next = (next + 1) % MOST; A[i] = p.x; A[i + 1] = p.y; A[i + 2] = p.z; A[i + 3] = ctx.time; const s = .8 + .9 * force; V[i] = d.x * s + (Math.random() - .5) * .18; V[i + 1] = d.y * s + (Math.random() - .5) * .14; V[i + 2] = d.z * s + (Math.random() - .5) * .18; V[i + 3] = Math.floor(Math.min(1.6, force + .35) * 100) + Math.random() * .98; a.needsUpdate = v.needsUpdate = true }
  return { puff, update(dt: number, list: Orc[]) { for (const o of list) { if (!o.out || o.at.distanceToSquared(ctx.visitor.position) > 900) continue; const n = (owed.get(o) ?? 0) + dt * 26 * (.5 + o.effort); let k = Math.floor(n); owed.set(o, n - k); while (k-- > 0) { dir.set(0, -.32, -1).applyQuaternion(o.facing); puff(o.mouth, dir, o.out * (.45 + .8 * o.effort)) } } } }
}
