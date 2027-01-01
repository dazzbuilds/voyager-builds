import * as THREE from 'three'
import type { Ctx, Surfaced } from '../core/types'
import { HEAD } from '../core/shared'
/* Small, fast things in see-through layers (drops, wings) are swallowed by the smoothing over time in air/: it keeps 95 % of the earlier pictures. air/ trusts them less where the alpha of the light picture is above 1:
   1 + n = this point moves n points per picture by itself (W10, animals/skin.ts). A see-through surface cannot write that itself, its alpha is needed for blending. So the same geometry is drawn once more, colour untouched, and adds n.
   Not for wide things such as rings: without the smoothing the fine dots of sun and mist show there (tried).
   vertex: the same place() as in surface(). own: GLSL expression, points per picture; may use `in`s declared in `head` */
export function moves(ctx: Ctx, system: string, geometry: THREE.BufferGeometry, order: number, vertex: string, own: string, head = '', uniforms: Record<string, THREE.IUniform> = {}): THREE.Mesh[] {
  const m = new THREE.RawShaderMaterial({ name: `${system} own movement`, glslVersion: THREE.GLSL3, uniforms: Object.assign(Object.create(ctx.shared), uniforms), transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `${HEAD}out vec3 vP; bool gone = false; invariant gl_Position;\n${vertex}\nvoid main(){ vec3 P, N; place(P, N); vP = P; gl_Position = gone ? vec4(2., 2., 2., 1.) : VP * vec4(P, 1.); }`,
    fragmentShader: `${HEAD}in vec3 vP; out vec4 o;\n${head}\nvoid main(){ if (uCount != 0.) discard; vec3 P = vP; o = vec4(0., 0., 0., ${own}); }` })
  return ctx.frame.add(system, geometry, { name: m.name, main: m, depth: m, mirror: m, cast: m, early: false } as Surfaced, ['blend'], order)
}
