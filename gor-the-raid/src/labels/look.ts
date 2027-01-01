import * as THREE from 'three'
import type { Ctx, Targets } from '../core/types'
/* Is this point really seen, or is a trunk, a leaf, the ground before it? Asked of the finished picture itself: its depth is read at five places round every point and comes back a picture or two later. Costs nothing when nobody asks. */
export const MOST = 128
export interface Look { /** points on the screen 0..1 (y up); resolves to five distances (m, along the view) for each */ ask(p: { u: number; v: number }[]): Promise<Float32Array>; run(t: Targets): void; readonly busy: boolean }
export function createLook(ctx: Ctx): Look {
  const uP = { value: Array.from({ length: MOST }, () => new THREE.Vector2(-9, -9)) }, uD = { value: null as THREE.Texture | null }, uZ = { value: new THREE.Vector2 }, to = new THREE.WebGLRenderTarget(MOST, 5, { type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  const draw = ctx.frame.full('labels', `uniform highp sampler2D uD; uniform vec2 uP[${MOST}], uZ;
void main(){ ivec2 i = ivec2(gl_FragCoord.xy); vec2 p = uP[i.x], k = i.y == 0 ? vec2(0.) : i.y == 1 ? vec2(1., .4) : i.y == 2 ? vec2(-1., -.4) : i.y == 3 ? vec2(-.4, 1.) : vec2(.4, -1.); ivec2 s = textureSize(uD, 0);
  float d = texelFetch(uD, clamp(ivec2(p * vec2(s) + k * float(s.y) * .0045), ivec2(0), s - 1), 0).r, z = uZ.x * uZ.y / (uZ.y - d * (uZ.y - uZ.x)), q = clamp(z / 1000., 0., .9999); vec3 e = fract(q * vec3(1., 255., 65025.)); e -= e.yzz * vec3(1. / 255., 1. / 255., 0.); o = vec4(e, 1.); }`, { uP, uD, uZ })
  let job: { n: number; ok(d: Float32Array): void } | null = null, out = false; const px = new Uint8Array(MOST * 5 * 4)
  return { get busy() { return !!job || out },
    ask(p) { const n = Math.min(MOST, p.length); for (let i = 0; i < n; i++) uP.value[i].set(p[i].u, p[i].v); return new Promise(ok => { job = { n, ok } }) },
    run(t) { if (!job || out) return; const { n, ok } = job; job = null; out = true; uD.value = t.depth; uZ.value.set(ctx.camera.near, ctx.camera.far); draw(to); ctx.renderer.setRenderTarget(null)
      ctx.renderer.readRenderTargetPixelsAsync(to, 0, 0, MOST, 5, px).then(() => { const d = new Float32Array(n * 5); for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) { const o = (i + k * MOST) * 4; d[i * 5 + k] = (px[o] / 255 + px[o + 1] / 65025 + px[o + 2] / 16581375) * 1000 } ok(d) }).catch(() => ok(new Float32Array(n * 5).fill(1e4))).finally(() => { out = false }) } }
}
