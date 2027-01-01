import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { HEAD } from '../core/shared'
import { GLSL as SHADOW } from '../shadow/glsl'
import { PHASE } from './glsl'
import type { Mist } from './mist'
/* Owner W7. The box of air in front of the eye: a fifth of the picture wide, 8 layers deep, each layer holds all light added and lost from the eye up to its distance (0.6 to 132 m, close layers near the eye).
   One single full-screen step per picture writes all 8 layers at once: it walks along each line of sight and asks at 18 places: how much haze and mist, does the sun get here (shadow map = sun shafts), how bright is it all around (light grid).
   The places jump about from picture to picture and the results are laid over the earlier box at the right place, so few places are enough. */
export const LAYERS = 8, REACH = 150
const E = Array.from({ length: LAYERS }, (_, k) => REACH * ((k + .5) / LAYERS) ** 2), STEPS = [1, 3, 3, 3, 2, 2, 2, 2]
const FS = (steps: number[]) => /* glsl */`${HEAD}${SHADOW}
in vec2 u; ${E.map((_, k) => `layout(location = ${k}) out vec4 o${k};`).join(' ')}
uniform vec3 uDay, uSunColor, uMist, uBox0, uBox1, uWasEye; uniform vec4 uAir, uMistAt; uniform sampler2D uMistMap, uMistNoise; uniform highp sampler3D uLightIn, uVolOld; uniform mat4 uBack, uWas; uniform float uTurn, uKeepVol; uniform vec4 uGo; ${PHASE}
vec3 S = vec3(0.), sunny, d; vec2 aside; float T = 1., n;
/** mist that lies in hollows and over water: a flat sheet with slow billows, from which thin veils rise and drift with the wind */
float lowMist(vec3 p){ vec3 m = texture(uMistMap, (p.xz - uMistAt.xy) / uMistAt.zw).rgb; float up = p.y - m.y; if (m.x < .0004) return 0.; up = max(up, 0.); float damp = uTry.z * clamp(m.x - .005, 0., .0075) * exp(-up * .11) * uAir.z; if (up > 7.) return damp;
  float big = texture(uMistNoise, (p.xz - uGo.xy) * .021).r, fine = texture(uMistNoise, (p.xz - uGo.zw + up * vec2(.9, .5)) * .083 + big * .22).g, high = .35 + 2.2 * big * big + .7 * fine, body = .25 + 1.9 * smoothstep(.22, .85, .62 * big + .38 * fine);
  // over a lake: thickest on the water and thinner upwards without any edge (LAKE). How high it reaches changes from place to place, .3 to 2 times the height on the map: tongues and holes that drift, torn into veils at the top. Three sizes, 40, 12 and 2 m: far away many small ones lie behind each other and would make a straight line again
  if (m.z > .1) { float wide = texture(uMistNoise, (p.xz - uGo.xy) * .0067 + .37).r, t = smoothstep(.28, .74, .46 * wide + .36 * big + .18 * fine), x = up / (m.z * (.28 + 1.75 * t * t)); return m.x * uAir.z * (.12 + 1.75 * smoothstep(.25, .78, .45 * big + .35 * fine + .2 * wide)) * exp(-x - x * x) * mix(1., 1.7 * smoothstep(.15, .75, fine), min(x, 1.)) + damp * uTry.w; }
  return damp + m.x * uAir.z * exp(-up * up / (high * high)) * body; }
void go(float a, float b, float N){ float st = (b - a) / N; for (float i = 0.; i < N; i++) { vec3 p = uEye + d * (a + (i + n) * st); float haze = uMist.x * exp(-max(p.y - uMist.y, 0.) * uMist.z), k = haze + lowMist(p); if (k < 1e-6) continue;
    vec3 all = texture(uLightIn, (p - uBox0) / uBox1).rgb * uDay; float f = exp(-k * st); S += T * (1. - f) * (all + sunny * sunThin(p)); T *= f; } }
vec4 calm(float dist){ vec4 now = vec4(S, T); if (uKeepVol <= 0.) return now; vec3 p = uEye + d * dist; vec4 q = uWas * vec4(p, 1.); vec3 w = vec3(q.xy / q.w * .5 + .5, sqrt(distance(p, uWasEye) / ${REACH.toFixed(1)})); if (q.w <= 0. || any(lessThan(w.xy, vec2(0.))) || any(greaterThan(w.xy, vec2(1.)))) return now; return mix(now, texture(uVolOld, w + vec3(aside, 0.)), uKeepVol); }
void main(){ vec4 w = uBack * vec4(u * 2. - 1., 1., 1.); d = normalize(w.xyz / w.w - uEye); n = fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + uTurn * .618034); aside = (fract(vec2(n * 7.31, n * 23.17 + uTurn * .381966)) - .5) * 1.3 * fwidth(u); sunny = sunMist() * phase(dot(d, uSun));
${E.map((e, k) => `  go(${(k ? E[k - 1] : 0).toFixed(3)}, ${e.toFixed(3)}, ${steps[k].toFixed(1)}); o${k} = calm(${e.toFixed(3)});`).join('\n')} }`
export function createVolume(ctx: Ctx, mist: Mist) {
  const R = ctx.renderer, gl = R.getContext() as WebGL2RenderingContext, S = ctx.shared; if (gl.getParameter(gl.MAX_DRAW_BUFFERS) < LAYERS || gl.getParameter(gl.MAX_COLOR_ATTACHMENTS) < LAYERS) return null
  const U = { uVolOld: { value: null as THREE.Texture | null }, uLightIn: { value: mist.light.texture }, uBox0: { value: mist.light.at }, uBox1: { value: mist.light.size }, uMistNoise: { value: mist.noise }, uBack: { value: new THREE.Matrix4 }, uWas: { value: new THREE.Matrix4 }, uWasEye: { value: new THREE.Vector3 }, uTurn: { value: 0 }, uKeepVol: { value: 0 }, uGo: { value: new THREE.Vector4 } }
  const uniforms = Object.assign(Object.create(S), U), flat = new THREE.Camera, scene = new THREE.Scene, tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))
  const mat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms, vertexShader: `${HEAD}in vec3 position; out vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: FS(STEPS) }), mesh = new THREE.Mesh(tri, mat); mesh.frustumCulled = false; mesh.onBeforeRender = () => (ctx.frame as any).timer?.mark(ctx.query.has('parts') ? 'air.box full' : 'air full'); scene.add(mesh)
  interface Box { tex: THREE.WebGL3DRenderTarget; to: THREE.WebGLRenderTarget; f: WebGLFramebuffer }
  const make = (w: number, h: number): Box => { const tex = new THREE.WebGL3DRenderTarget(w, h, LAYERS, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); R.initRenderTarget(tex as any); const id = ((R as any).properties.get(tex.texture)).__webglTexture, f = gl.createFramebuffer()!, state = (R as any).state
    state.bindFramebuffer(gl.FRAMEBUFFER, f); for (let k = 0; k < LAYERS; k++) gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + k, id, 0, k); gl.drawBuffers(E.map((_, k) => gl.COLOR_ATTACHMENT0 + k)); const to = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); (R as any).setRenderTargetFramebuffer(to, f); R.setRenderTarget(null); return { tex, to, f } }
  let B: Box[] = [], w0 = 0, k = 0, fresh = 0; const vp = new THREE.Matrix4, old = new THREE.Matrix4, oldEye = new THREE.Vector3
  const free = () => { for (const b of B) { b.tex.dispose(); gl.deleteFramebuffer(b.f) } B = [] }
  return { again() { fresh = 0 }, dispose: free,
    draw(turn: number) { const F = ctx.frame, div = ctx.quality.effects ? 5 : 8, w = Math.ceil(F.width / div), h = Math.ceil(F.height / div); if (w * 4096 + h !== w0) { free(); B = [make(w, h), make(w, h)]; w0 = w * 4096 + h; fresh = 0 }
      const c = ctx.camera; vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uBack.value.copy(vp).invert(); U.uWas.value.copy(old); U.uWasEye.value.copy(oldEye); old.copy(vp); oldEye.copy(S.uEye.value as THREE.Vector3); U.uTurn.value = turn; S.uSpread.value.set(1.2 / w, 1.2 / h, turn); U.uKeepVol.value = Math.min(.92, fresh / (fresh + 1)); fresh++; U.uGo.value.copy(mist.go)
      S.uVol.value = null; U.uVolOld.value = B[k].tex.texture; k ^= 1; R.setRenderTarget(B[k].to); R.render(scene, flat); (ctx.frame as any).timer?.mark(''); S.uVol.value = B[k].tex.texture; S.uAir.value.x = 1 } }
}
