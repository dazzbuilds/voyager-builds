import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { shared } from '../core/shared'
import { noise } from './noise'
import { LEAF_GLSL } from './leafglsl'
import { LITTER } from './litter'
import { drop, pages, stack } from './stack'
/* The six materials of PLANT_FORMAT.md section 6 and the kinds of leaf litter (litter.ts) as two stacks of pictures (builder B7, 2 x 2 m each, tileable), as they lie in data/ground, squeezed on the card.
   uGroundC: rgb = colour (the card makes it linear), a = height.  uGroundN: r g = slope (g upwards, so it is turned round where it is read), b = roughness dry, a = openness.  uLeaves: a sheet with 8 kinds of fallen leaves for touch/ and water/. */
export const uGround: Record<string, THREE.IUniform> = { uGroundC: { value: null }, uGroundN: { value: null }, uLeaves: { value: null }, uNoise: { value: null }, uMasks: { value: null }, /** beds of the cut banks: rgb + upper border, share of sand, silt, clay, roots */ uBeds: { value: Array.from({ length: 12 }, () => new THREE.Vector4(.12, .10, .08, 99)) }, uBedKind: { value: Array.from({ length: 12 }, () => new THREE.Vector4(0, 1, 0, 0)) }, uBedMany: { value: 1 }, /** layer of each kind of litter in uGroundC / uGroundN, -1 = not there */ uLitter: { value: new THREE.Vector4(2, -1, -1, -1) }, /** layer of the forest earth */ uEarth: { value: 0 } }
/** both masks of the land as two layers of one picture: many cards read only 16 pictures in a fragment shader */
export const MASKS_GLSL = `
#ifndef MASKS
#define MASKS
uniform sampler2DArray uMasks; vec4 maskA(vec2 uv){ return textureLod(uMasks, vec3(uv, 0.), 0.); } vec4 maskB(vec2 uv){ return textureLod(uMasks, vec3(uv, 1.), 0.); } /** shares of levee, wet forest, rise, bank */ vec4 zoneAt(vec2 uv){ return textureLod(uMasks, vec3(uv, 2.), 0.); }
#endif
`
/** both masks and the zones of the map, half as fine as the files (33 cm; the borders are frayed by noise anyway). Nobody else reads the files: they are closed */
async function masks(ctx: Ctx) { const zone = ctx.load.has('world/zone.webp') ? await ctx.load.texture('world/zone', { when: 'first', mips: false }) : null, list = [shared.uMaskA.value, shared.uMaskB.value, zone] as (THREE.Texture | null)[], i = list[0]!.image as { width: number; height: number }, k = ctx.quality.level === 'low' ? 4 : 2, w = Math.ceil(i.width / k), h = Math.ceil(i.height / k), t = new THREE.WebGLArrayRenderTarget(w, h, 3, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }), P = pages(ctx.renderer), u = { uM: { value: null as THREE.Texture | null }, uS: { value: new THREE.Vector2(w, h) } }
  const plain = P.material('uniform sampler2D uM; uniform vec2 uS; out vec4 o; void main(){ o = textureLod(uM, gl_FragCoord.xy / uS, 0.); }', u), kinds = P.material('uniform sampler2D uM; uniform vec2 uS; out vec4 o; vec4 is(ivec2 p){ int z = int(texelFetch(uM, clamp(p, ivec2(0), textureSize(uM, 0) - 1), 0).r * 8.5 + .5); return vec4(z == 0 || z == 2 || z == 7, z == 3 || z == 4 || z == 6, z == 5, z == 1); }\nvoid main(){ vec2 q = gl_FragCoord.xy / uS * vec2(textureSize(uM, 0)) - .5, f = fract(q); ivec2 p = ivec2(floor(q)); o = mix(mix(is(p), is(p + ivec2(1, 0)), f.x), mix(is(p + ivec2(0, 1)), is(p + 1), f.x), f.y); }', u)
  list.forEach((m, k) => { if (m) { u.uM.value = m; P.draw(k === 2 ? kinds : plain, t, k) } }); P.end(); list.forEach(drop); shared.uMaskA.value = shared.uMaskB.value = null; uGround.uMasks.value = t.texture }
let done: Promise<void> | null = null
/** water/ and touch/ ask for it too: it is made once */
export const bakeGround = (ctx: Ctx): Promise<void> => done ??= bake(ctx)
async function bake(ctx: Ctx): Promise<void> {
  const names = (e: string) => [0, 1, 2, 3, 4, 5].map(k => k === 2 && kinds.length ? `ground/ground_litter_${kinds[0].name}_${e}` : `ground/ground_${k}_${e}`).concat(kinds.slice(1).map(l => `ground/ground_litter_${l.name}_${e}`), `ground/ground_earth_${e}`), kinds = LITTER.filter(l => ['ktx2', 'webp'].some(e => ctx.load.has(`ground/ground_litter_${l.name}_C.${e}`))), at = uGround.uLitter.value as THREE.Vector4
  at.set(-1, -1, -1, -1); kinds.forEach((l, i) => at.setComponent(l.place, i ? 5 + i : 2)); if (!kinds.length) at.x = 2
  uGround.uEarth.value = names('C').length - 1
  uGround.uNoise.value = noise(); await masks(ctx); const small = ctx.quality.level === 'low'; uGround.uGroundC.value = await stack(ctx, names('C'), true, true, small); uGround.uGroundN.value = await stack(ctx, names('N'), false, true, small)
  const L = new THREE.WebGLRenderTarget(1024, 512, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4 }), P = pages(ctx.renderer); uGround.uLeaves.value = L.texture
  P.draw(P.material(`uniform sampler2D uNoise; out vec4 o; ${LEAF_GLSL} void main(){ vec2 q = gl_FragCoord.xy / 256.; int k = int(q.x) + 4 * int(q.y); vec2 p = fract(q); p = vec2((p.x - .5) * 1.12, p.y * 1.12 - .08); vec4 l = leafShape(k, p, .4); float s = texture(uNoise, p * .16 + float(k) * .37).b, f = texture(uNoise, p * .5 + float(k) * .13).a; o = vec4(clamp((.55 + .75 * s) * (.8 + .4 * f) * (.75 + .25 * smoothstep(0., .02, l.x)) * .8, 0., 1.), l.y, l.z, clamp(.5 + l.x * 22., 0., 1.)); }`, { uNoise: uGround.uNoise }), L); P.end()
}
