import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { uWater, WATER_GLSL, type Bodies } from './bodies'
import { RINGS_GLSL, uRings } from './rings'
import { DIR, windAt } from '../touch/wind'
import { uGround } from '../ground/bake'
import { LEAF_GLSL } from '../ground/leafglsl'
/* Loose leaves on the water. Each has a place and a speed of its own (worked out by the processor): it goes with the current, a little with the wind (3 % of its speed, RELATIVE, only where the wind reaches),
   gives way to feet and bodies and comes to rest again, stops at the shore and goes round trunks. The card tilts and lifts it with the waves of rings.ts, if the wave is longer than the leaf. */
const N = 1500, S = 28
export function createFloating(ctx: Ctx, B: Bodies) {
  let q = 99; const r = () => { q = (q * 16807) % 2147483647; return q / 2147483647 }, D = new Float32Array(N * 8), V = new Float32Array(N * 3), T = new Float32Array(N * 2), W = ctx.world; for (let i = 0; i < N; i++) D.set([r() * S, r() * S, r() * 6.283, .7 + .6 * r(), r(), r(), r(), r()], i * 8)
  const ib = new THREE.InstancedInterleavedBuffer(D, 8), g = new THREE.InstancedBufferGeometry, P: number[] = [], X: number[] = []; ib.setUsage(THREE.DynamicDrawUsage); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { P.push(i / 2 - .5, 0, j / 3); if (i && j) { const k = j * 3 + i; X.push(k, k - 1, k - 3, k - 1, k - 4, k - 3) } } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(X); g.setAttribute('iA', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = N
  const leaf = surface({ name: 'floating leaf', cut: true, side: THREE.DoubleSide, uniforms: { ...uWater, ...uRings, uLeaves: uGround.uLeaves }, vertex: `${WATER_GLSL}${RINGS_GLSL}${LEAF_GLSL}in vec3 position; in vec4 iA, iB; out vec2 vU; flat out vec4 vR; flat out float vK;
    void place(out vec3 P, out vec3 N){ int k = int(iB.x * 7.99); vec2 c = iA.xy; vec4 L = poolAt(poolUv(c)), I = poolInfo(poolUv(c)); float far = length(c - uEye.xz), d = L.r - landHeight(c) - micro(c), want = length(L.ba) > .005 ? .10 : .10 + .85 * exp(-I.b * 8. * .8) * smoothstep(.35, .62, texture(uNoise, c * .05).b + .1), here = smoothstep(want, want - .05, iB.y);
      if (far > 14. || d < .004 || here < .05) { gone = true; P = N = vec3(0.); return; } float len = leafLength(k) * iA.w * here * (1. - smoothstep(11., 14., far)), a = iA.z; vec2 p = vec2(position.x, position.z - .5) * len * 1.12; float curl = (.05 + .16 * iB.z) * len, y = curl * (4. * position.x * position.x * .6 + pow(abs(position.z - .5) * 2., 2.) * iB.w); vec2 o = vec2(cos(a) * p.x + sin(a) * p.y, -sin(a) * p.x + cos(a) * p.y);
      vec4 w = (ringsAt(c) * 2. + ringsAt(c + vec2(len * .4, 0.)) + ringsAt(c - vec2(len * .4, 0.)) + ringsAt(c + vec2(0., len * .4)) + ringsAt(c - vec2(0., len * .4))) / 6.;      // mean over the leaf: waves shorter than the leaf cancel out
      P = vec3(c.x + o.x, L.r + .0012 + y + w.a + dot(w.rg, o), c.y + o.y); vec2 s = vec2(-position.x * 3. * curl / len, -(position.z - .5) * 4. * iB.w * curl / len); N = normalize(vec3(cos(a) * s.x + sin(a) * s.y - w.r, 1., -sin(a) * s.x + cos(a) * s.y - w.g)); vU = vec2(position.x + .5, position.z); vR = iB; vK = float(k); }`,
    fragment: `${LEAF_GLSL}in vec2 vU; flat in vec4 vR; flat in float vK; uniform sampler2D uLeaves; vec4 leaf(){ return texture(uLeaves, (vec2(mod(vK + .1, 4.) - .1, floor(vK / 4. + .01)) + clamp(vU, .004, .996)) / vec2(4., 2.)); } float cut(){ return leaf().a; }
      Surface look(vec3 P, vec3 N){ vec4 l = leaf(); vec3 c = leafColour(int(vK + .5), vR.yzwx); if (vR.w > .86) c = mix(c, vec3(.13, .16, .03), .7); N.y = abs(N.y); Surface s = plain(c * (.5 + .8 * l.r) * (1. + .4 * l.g), normalize(N), .62); s.wet = .2; s.ao = .8; s.thin = .25; return s; }` })
  const meshes = ctx.frame.add('water', g, leaf, ['main'], 0); let turn = 0, live = N, first = true
  // where a trunk or log is near: half-metre squares, so that only those leaves ask for the exact places
  const cw = Math.ceil(W.width * 2) + 1, ch = Math.ceil(W.depth * 2) + 1, trunk = new Uint8Array(cw * ch), at = (x: number, z: number) => Math.min(cw - 1, Math.max(0, Math.round((x - W.x0) * 2))) + Math.min(ch - 1, Math.max(0, Math.round((z - W.z0) * 2))) * cw; for (const [x, z, R] of W.solid(W.x0 + W.width / 2, W.z0 + W.depth / 2, W.width + W.depth)) { const e = R + .6; for (let u = -e; u <= e; u += .5) for (let v = -e; v <= e; v += .5) trunk[at(x + u, z + v)] = 1 }
  const fits = (x: number, z: number) => { const l = B.level(x, z); return l > -90 && l - W.height(x, z) > .008 }
  return {
    /** pushes everything within `reach` metres outwards, by `far` metres in the middle, less further out */ push(x: number, z: number, reach: number, far: number) { for (let i = 0; i < live; i++) { const o = i * 8, dx = D[o] - x, dz = D[o + 1] - z, l = Math.hypot(dx, dz); if (l > reach) continue; const f = far * (1 - l / reach) / .55, u = l > .01 ? 1 / l : 0; V[i * 3] += dx * u * f; V[i * 3 + 1] += dz * u * f; V[i * 3 + 2] += (r() - .5) * f * 6 } },
    move(dt: number, near: boolean) { if (!near && !first) return; first = false; const e = ctx.camera.position, slow = Math.exp(-dt / .55); turn++; if (dt > .1) dt = .1
      for (let i = 0; i < live; i++) { const o = i * 8, v = i * 3, t = i * 2; let x = D[o], z = D[o + 1]; const wx = Math.round((e.x - x) / S), wz = Math.round((e.z - z) / S), jump = wx || wz; if (jump) { x += wx * S; z += wz * S; V[v] = V[v + 1] = V[v + 2] = 0 }
        if (jump || (i + turn) % 12 === 0) { const f = B.flow(x, z), q = B.open(x, z), w = windAt(x, z, ctx.time, .4 + 5 * q, ctx.shared.uWind.value) * .03 * Math.min(1, .15 + q * 3); T[t] = f[0] + DIR[0] * w; T[t + 1] = f[1] + DIR[1] * w; if (trunk[at(x, z)] && fits(x, z)) for (const s of W.solid(x, z, .1)) { const dx = x - s[0], dz = z - s[1], l = Math.hypot(dx, dz) || .01, over = s[2] + .05 - l; if (over > 0) { V[v] += dx / l * Math.min(.3, over * 3); V[v + 1] += dz / l * Math.min(.3, over * 3) } } if (jump) { V[v] = T[t]; V[v + 1] = T[t + 1] } }
        V[v] = T[t] + (V[v] - T[t]) * slow; V[v + 1] = T[t + 1] + (V[v + 1] - T[t + 1]) * slow; V[v + 2] *= slow; const X = x + V[v] * dt, Z = z + V[v + 1] * dt; if (Math.abs(V[v]) + Math.abs(V[v + 1]) > .0005) { if (fits(X, Z) || !fits(x, z)) { x = X; z = Z } else V[v] = V[v + 1] = V[v + 2] = 0 } D[o] = x; D[o + 1] = z; D[o + 2] += V[v + 2] * dt }
      ib.clearUpdateRanges(); ib.addUpdateRange(0, live * 8); ib.needsUpdate = true },
    show(on: boolean) { for (const m of meshes) m.visible = on }, many(share: number) { live = Math.round(N * share); g.instanceCount = live } }
}
