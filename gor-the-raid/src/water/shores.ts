import * as THREE from 'three'
import type { Ctx } from '../core/types'
/* What still water shows where there is no mirror (phones, weak cards, the edge of the mirror picture): sky above, the dark line of the wood below it, from the real trees.
   Once at the start the processor looks from points on the water, 6 m apart, into 64 directions: how high does the wood reach there? One small picture (R8), one look-up in the shader.
   Heights and places of the trees are the real ones; crowns are taken as .17 of the height wide (RELATIVE); the ragged edge is made up. Colours: same numbers as the far wood in air/sky.ts. */
export const uShores: Record<string, THREE.IUniform> = { uShores: { value: null }, uShoresAt: { value: new THREE.Vector4(0, 0, 1, 1) } }
export const SHORES_GLSL = /* glsl */`uniform highp sampler3D uShores; uniform vec4 uShoresAt;
/** light from direction R at point P on open water. Needs uNoise */
vec3 shores(vec3 P, vec3 R){ float l = length(R.xz), s = R.y / (R.y + l), a = atan(R.x, R.z) / 6.2831853; vec3 q = vec3((P.xz - uShoresAt.xy) / uShoresAt.zw, a); float h = texture(uShores, q).r; vec4 n = textureLod(uNoise, vec2(a * 5. + P.x * .002, s * .9 + .3), 0.), f = textureLod(uNoise, vec2(a * 17., s * 5.), 0.);
  h = max(h + (n.r - .5) * .16 * h + (f.g - .5) * .10 * h, .075 + .05 * n.g); float wood = smoothstep(h + .008, h - .030, s + .05 * h * smoothstep(.35, .8, f.b)), up = clamp(s / h, 0., 1.);
  float y = max(R.y, 0.), g = max(dot(R, uSun), 0.), k = pow(1. - y, 3.), c = smoothstep(.42, .66, textureLod(uNoise, R.xz / (R.y + .25) * .11 + uTime * .0004, 0.).a * .7 + n.b * .3);
  vec3 sky = mix(vec3(.25, .47, .92) + vec3(.66, .54, .14) * k, vec3(.74, .80, .90), c * .75) + vec3(1.5, 1.15, .75) * (.62 * pow(g, 6.) + 1.1 * pow(g, 32.));
  vec3 M = normalize(vec3(-R.x, .75 * l, -R.z)); vec3 trees = mix(vec3(.030, .048, .016), vec3(.058, .076, .022), f.r) * (uSunColor * .318 * max(dot(M, uSun), 0.) * up * up * (.15 + 1.1 * f.b) + vec3(.36, .47, .62) * (.10 + .55 * up * up));
  return mix(sky, trees, wood); }
/** what a puddle under trees shows without a mirror of its own: the light of skyIn(), but the gaps between the crowns have the edge of leaves, twigs and trunks, not of a cloud. Looked up on a roof 11 m above */
vec3 crowns(vec3 P, vec3 R){ vec3 e = around(P, R); float y = max(R.y, 0.), g = max(dot(R, uSun), 0.), k = pow(1. - y, 3.), open = clamp(dot(e, vec3(.2126, .7152, .0722)) * 1.8, 0., 1.); vec2 u = P.xz + R.xz / (y + .12) * 11.;
  vec4 a = textureLod(uNoise, u * .021, 0.), b = textureLod(uNoise, u * .083 + a.rg * .15, 0.), c = textureLod(uNoise, u * .31 + b.ba * .1, 0.), d = textureLod(uNoise, u * vec2(.93, .87), 0.); float h = .5 * a.r + .27 * b.g + .16 * c.b + .13 * d.r;
  float at = atan(R.x, R.z) * 1.27 + P.x * .013, stem = smoothstep(.045, .02, abs(textureLod(uNoise, vec2(at, P.z * .002 + .05 * y), 0.).g - .5)) * smoothstep(.93, .55, y), gap = smoothstep(.62 - .30 * open, .66 - .28 * open, h) * (1. - .85 * stem) * smoothstep(-.02, .2, R.y);
  vec3 sky = vec3(.25, .47, .92) + vec3(.66, .54, .14) * k + vec3(1.5, 1.15, .75) * (.62 * pow(g, 6.) + 1.1 * pow(g, 32.)); return mix(e * (.45 + .5 * c.r) * mix(1., .55, stem), sky, gap); }
`
/** level: height of open water at a place, or null */
export function createShores(ctx: Ctx, water: (x: number, z: number) => number | null) {
  const W = ctx.world, C = 3, cx = Math.ceil(W.width / C) + 1, cz = Math.ceil(W.depth / C) + 1, top = new Float32Array(cx * cz), S = 6, nx = Math.ceil(W.width / S) + 1, nz = Math.ceil(W.depth / S) + 1, A = 64, D = new Uint8Array(nx * nz * A).fill(255)
  for (const [x, z, , h] of W.solid(W.x0 + W.width / 2, W.z0 + W.depth / 2, W.width + W.depth)) { if (h < 3) continue; const r = Math.max(1.2, h * .17), y = W.height(x, z), i0 = Math.max(0, Math.round((x - r - W.x0) / C)), i1 = Math.min(cx - 1, Math.round((x + r - W.x0) / C)), j0 = Math.max(0, Math.round((z - r - W.z0) / C)), j1 = Math.min(cz - 1, Math.round((z + r - W.z0) / C))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(W.x0 + i * C - x, W.z0 + j * C - z) / r; if (d < 1.3) { const t = y + h * (1 - .35 * Math.min(1, d) ** 2), k = i + j * cx; if (t > top[k]) top[k] = t } } }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = W.x0 + i * S, z = W.z0 + j * S; let l: number | null = null; for (const [u, v] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) l ??= water(x + u, z + v); if (l === null) continue
    for (let a = 0; a < A; a++) { const t = (a + .5) / A * 6.2831853, sx = Math.sin(t), sz = Math.cos(t); let m = 0; for (let d = 3; d < 150; d *= 1.14) { const u = Math.round((x + sx * d - W.x0) / C), v = Math.round((z + sz * d - W.z0) / C); if (u < 0 || v < 0 || u >= cx || v >= cz) break; const h = top[u + v * cx] - l; if (h > m * d) m = h / d } D[i + (j + a * nz) * nx] = 255 * m / (1 + m) } }
  const t = new THREE.Data3DTexture(D, nx, nz, A); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; uShores.uShores.value = t; uShores.uShoresAt.value.set(W.x0 - S / 2, W.z0 - S / 2, nx * S, nz * S)
}
