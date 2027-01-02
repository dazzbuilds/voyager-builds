import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import { turns } from './turns'
/* Owner W6. STAND-IN: near map (52 m around the visitor) redrawn every 4th picture = a jump in the time of that picture; whole forest once at the start. again() redraws the whole forest (plants that came late). To do: spread the near map evenly over 4 pictures, animals in their own small map every picture, soft spot under animals on low. */
const BIAS = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
/* Width of the two maps in points [near, whole forest] by setting; 0 = none. Graphics memory: depth 2 bytes a point, its colour picture 1 (nobody reads it, but three.js 0.188 cannot make a target without one; R8 is the smallest), depth as numbers .5. */
const SIZES = { high: [2048, 4096], middle: [1536, 3072], low: [1536, 2048] }
type Target = THREE.WebGLRenderTarget
export const create: CreateSystem = ctx => {
  const map = (n: number) => { const d = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; return new THREE.WebGLRenderTarget(n, n, { depthTexture: d, generateMipmaps: false, format: THREE.RedFormat, type: THREE.UnsignedByteType }) }
  // depth as plain numbers at half the size: the maps themselves only answer 'nearer or not'
  const plain = (n: number) => new THREE.WebGLRenderTarget(n, n, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter })
  const cam = new THREE.OrthographicCamera, at = new THREE.Vector3, right = new THREE.Vector3, up = new THREE.Vector3, S = ctx.shared, w = ctx.world, U = { uRaw: { value: null as THREE.Texture | null } }, copy = ctx.frame.full('shadow', 'uniform highp sampler2D uRaw; void main(){ o = vec4(texelFetch(uRaw, ivec2(gl_FragCoord.xy) * 2, 0).r); }', U)
  let /** pictures since the near map was drawn, -1 = never */ n = -1, whole = false, made = '', near: Target | null = null, nearD: Target | null = null, all!: Target, allD!: Target; S.uSunSoft.value = ctx.query.has('hard') ? 0 : 1
  const free = () => { for (const t of [near, nearD, all, allD]) t?.dispose() }
  /** new maps when the setting asks for other sizes; they are drawn in the next before(), ahead of the picture */
  const make = () => { const [a, b] = SIZES[ctx.quality.level], s = ctx.quality.nearShadow ? a : 0; if (made === `${s} ${b}`) return; made = `${s} ${b}`; free()
    near = s ? map(s) : null; nearD = s ? plain(s / 2) : null; all = map(b); allD = plain(b / 2); whole = false
    for (const t of [near, all]) if (t) { ctx.renderer.setRenderTarget(t); ctx.renderer.clear() } ctx.renderer.setRenderTarget(null)      // must exist on the card before anybody reads them
    // without a near map (uNearOn 0, never looked at) its places hold the whole forest, so that every shader has a picture of the right kind
    S.uNear.value = (near ?? all).depthTexture; S.uAll.value = all.depthTexture; S.uNearD.value = (nearD ?? allD).texture; S.uAllD.value = allD.texture }
  make()
  const numbers = (from: THREE.WebGLRenderTarget, to: THREE.WebGLRenderTarget) => { const g = ctx.renderer.getContext() as WebGL2RenderingContext, t = (ctx.renderer.properties.get(from.depthTexture!) as any).__webglTexture, mode = (m: number) => { ctx.renderer.state.bindTexture(g.TEXTURE_2D, t); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_COMPARE_MODE, m); const f = m === g.NONE ? g.NEAREST : g.LINEAR; g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, f); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, f) /* without comparison a smoothed depth map reads as 0 */ }; U.uRaw.value = from.depthTexture; mode(g.NONE); copy(to); mode(g.COMPARE_REF_TO_TEXTURE) }
  const draw = (kind: 'shadow' | 'shadowAll', t: THREE.WebGLRenderTarget, size: number, px: number, M: THREE.Matrix4) => { cam.left = cam.bottom = -size; cam.right = cam.top = size; cam.near = 1; cam.far = 160 + size; cam.position.copy(at).addScaledVector(ctx.sun, 80 + size * .5); cam.lookAt(at); cam.updateMatrixWorld()
    right.setFromMatrixColumn(cam.matrixWorld, 0); up.setFromMatrixColumn(cam.matrixWorld, 1); const u = 2 * size / px, x = right.dot(cam.position), y = up.dot(cam.position); cam.position.addScaledVector(right, Math.round(x / u) * u - x).addScaledVector(up, Math.round(y / u) * u - y); cam.updateMatrixWorld(); cam.updateProjectionMatrix()      // whole pixels only, otherwise the edges crawl while walking
    ctx.frame.pass(kind, cam, t); M.multiplyMatrices(BIAS, cam.projectionMatrix).multiply(cam.matrixWorldInverse); const m = S.uSunMap.value as THREE.Vector4; if (kind === 'shadow') { m.x = 2 * size; m.y = cam.far - cam.near; numbers(t, nearD!) } else { m.z = 2 * size; m.w = cam.far - cam.near; numbers(t, allD) } }
  let film = false
  return { before() { S.uSunTurn.value = (S.uSunTurn.value + .618034) % 1; if (!whole) { whole = true; at.set(w.x0 + w.width / 2, 0, w.z0 + w.depth / 2); draw('shadowAll', all, Math.max(w.width, w.depth) * .52, all.width, S.uAllM.value) }
    S.uNearOn.value = near ? 1 : 0; if ((turns.shadow = !!near && (film || n < 0 || ++n > 4 || n === 4 && !turns.mirror))) { n = 0; ctx.camera.getWorldDirection(at); at.y = 0; at.normalize().multiplyScalar(17).add(ctx.camera.position); draw('shadow', near, 26, near.width, S.uNearM.value) } },
    quality() { make(); n = -1 }, dispose: free,
    api: { /** for recording: a fresh near map in every picture. Drawn every 4th time, a thing that moves fast is striped by its own old shadow, and 4K shows it */ film(on = true) { film = on }, /** draw the whole-forest shadow once more, e.g. when all plants are there */ again() { whole = false } } }
}
