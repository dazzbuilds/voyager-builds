import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { Pics } from '../plants/pics'
import { late, lean, shown } from '../core/late'
import { unpacked } from '../core/unpack'
/* Several pictures of the same size as layers of one, squeezed by the card itself to a quarter (W3's class Pics: BC7, on phones ASTC with W16's version; where neither exists 4 bytes a point). Nothing stays behind in the page: the single pictures are closed. */
const FULL = 'in vec3 position; void main(){ gl_Position = vec4(position.xy, 0., 1.); }'
/** a picture is done with: off the card and out of the page */ export function drop(t: THREE.Texture | null) { if (!t) return; t.dispose(); const i = t.image as unknown as ImageBitmap | null; if (i && 'close' in i) i.close() }
/** draws one full page into a layer */
export function pages(R: THREE.WebGLRenderer) { const scene = new THREE.Scene, cam = new THREE.Camera, tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); tri.frustumCulled = false; scene.add(tri); const used = new Set<THREE.Material>
  return { material: (f: string, uniforms: Record<string, THREE.IUniform>) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: FULL, fragmentShader: `precision highp float; precision highp int; precision highp sampler2D;\n${f}` }),
    draw(m: THREE.Material, to: THREE.WebGLRenderTarget, layer = 0) { used.add(m); tri.material = m; R.setRenderTarget(to, layer); R.render(scene, cam) }, end() { R.setRenderTarget(null); used.forEach(m => m.dispose()); tri.geometry.dispose() } } }
/** names[i] = picture for layer i (path without ending); a layer without a file takes the picture of layer 0. `small` = half the size (phones). Returns null when there is none at all */
export async function stack(ctx: Ctx, names: string[], srgb: boolean, repeat: boolean, small = false): Promise<THREE.Texture | null> {
  const has = (p: string) => ['webp', 'png'].some(e => ctx.load.has(`${p}.${e}`)), use = names.map(n => has(n) ? n : names[0]); if (!use.length || !has(use[0])) return null
  /* LO: the title picture wears a small picture of each layer (scripts/ground_small.py), the large ones come behind it, one per picture of the game */
  const e = srgb ? 'C' : 'N', info = lean(ctx) && !small && ctx.load.has('ground/small.json') ? (await ctx.load.json<Record<string, { size: [number, number]; names: string[] }>>('ground/small.json', 'first'))[e] : null
  if (info && use.every(n => info.names.includes(n))) { const P = new Pics(ctx.renderer, info.size[0], info.size[1], use.length, srgb, repeat, 4), all = await unpacked(await ctx.load.raw(`ground/small_${e}.webp`, 'first')); for (let i = 0; i < use.length; i++) { const t = await createImageBitmap(all, 0, info.names.indexOf(use[i]) * 64, 64, 64, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); await P.put(i, t); t.close() } P.ready(); all.close()
    void late.add('ground ' + e, shown(ctx).then(async () => { for (const n of new Set(use)) { const t = await unpacked(await ctx.load.raw(n + '.webp', 'next')); for (let i = 0; i < use.length; i++) if (use[i] === n) { await new Promise(r => requestAnimationFrame(r)); await P.put(i, t); P.ready() } t.close() } })); return P.tex }
  const one = new Map(await Promise.all([...new Set(use)].map(async n => [n, await ctx.load.texture(n, { repeat, when: 'first' })] as const))), image = (n: string) => one.get(n)!.image as unknown as ImageBitmap, k = small ? 2 : 1, P = new Pics(ctx.renderer, image(use[0]).width / k, image(use[0]).height / k, use.length, srgb, repeat, 4)
  for (let i = 0; i < use.length; i++) await P.put(i, image(use[i])); P.ready(); one.forEach(drop); return P.tex
}
