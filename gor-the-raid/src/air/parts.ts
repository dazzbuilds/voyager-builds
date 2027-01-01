import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { HEAD } from '../core/shared'
/* Owner W7. Pieces of shader for air/index.ts */
/** like Frame.full, but writes two pictures at once: `o` and `o1` */
export function pair(ctx: Ctx, name: string, fragment: string, uniforms: Record<string, THREE.IUniform>) {
  const s = new THREE.Scene, g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), flat = new THREE.Camera, R = ctx.renderer, timer = (ctx.frame as any).timer
  const m = new THREE.Mesh(g, new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: Object.assign(Object.create(ctx.shared), uniforms), vertexShader: `${HEAD}in vec3 position; out vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `${HEAD}in vec2 u; layout(location = 0) out vec4 o; layout(location = 1) out vec4 o1;\n${fragment}` }))
  m.frustumCulled = false; m.onBeforeRender = () => timer?.mark(name + ' full'); s.add(m); /* built now, not at the first use in the middle of the game */ void R.compileAsync(m, flat, s).catch(() => {}); return (to: THREE.WebGLRenderTarget) => { R.setRenderTarget(to); R.render(s, flat); timer?.mark('') } }
export const LIN = 'uniform vec2 uNF; float lin(float z){ return uNF.x * uNF.y / (uNF.y - z * (uNF.y - uNF.x)); }'
/** open: squeezed light (glsl.ts) back to 5 x light, shut: the other way. parts: brightness and two colour differences, whole: back */
export const OPEN = `vec3 open(vec3 c){ return c / (1. - clamp(max(c.r, max(c.g, c.b)), 0., .998)); } vec3 shut(vec3 c){ return c / (1. + max(c.r, max(c.g, c.b))); }
vec3 parts(vec3 c){ return vec3(dot(c, vec3(.25, .5, .25)), .5 * (c.r - c.b), dot(c, vec3(-.25, .5, -.25))); } vec3 whole(vec3 k){ float t = k.x - k.z; return clamp(vec3(t + k.y, k.x + k.z, t - k.y), 0., 1.); }
/** the picture that is kept (4 bytes a point): colour differences lie around .5 there */ vec3 kept(vec3 k){ return k - vec3(0., .5, .5); }`
/** film curve AgX as in Blender (short form by B. Wrensch), a little more contrast and colour than its neutral look */
export const AGX = `vec3 agx(vec3 c){ c = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * c; c = clamp((log2(max(c, 1e-6)) + 12.47393) / 16.5, 0., 1.); vec3 a = c * c, b = a * a; c = 15.5 * b * a - 40.14 * b * c + 31.96 * b - 6.868 * a * c + .4298 * a + .1191 * c - .00232;
  c = pow(max(c, 0.), vec3(1.45)); c = max(mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, 1.16), 0.); return clamp(mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * c, 0., 1.); }`
