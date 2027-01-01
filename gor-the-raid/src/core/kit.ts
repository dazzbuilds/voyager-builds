import * as THREE from 'three'
import type { Surfaced } from './types'
import { shared, HEAD, SHADE } from './shared'
export interface Spec {
  name: string
  /** GLSL with your `in` and `out` and: void place(out vec3 P, out vec3 N){...}  P = place in the world. Set gone = true to leave the point out. */ vertex: string
  /** GLSL with your `in` and: Surface look(vec3 P, vec3 N){...}  N already points to the viewer. With cut also: float cut(){...} = alpha of the picture */ fragment: string
  /** your own uniforms; the shared ones are always there */ uniforms?: Record<string, THREE.IUniform>
  defines?: string[]
  side?: THREE.Side
  /** has a cut-out picture */ cut?: boolean
  /** its depth is drawn first ('depth' and 'main' both used). Give this to things that lie in many layers. */ early?: boolean
  /** its mirror keeps a program of its own: for what fills the picture and is quickly built (sky) */ ownMirror?: boolean
  /** gives way where it stands between the camera and him, and right before the lens */ thin?: boolean
  /** see-through: alpha of the Surface counts */ blend?: boolean
  /** snow comes to lie on it in winter (winter/glsl.ts) */ snow?: boolean
}
export const surfaces: Surfaced[] = []
/** One description of a thing, made into the materials of every pass. */
export function surface(s: Spec): Surfaced {
  const uniforms = Object.assign(Object.create(shared), s.uniforms) as Record<string, THREE.IUniform>      // looks through to the shared ones
  const vs = `${HEAD}out vec3 vP, vN; bool gone = false; invariant gl_Position;\n${s.vertex}\nvoid main(){ vec3 P, N; place(P, N); vP = P; vN = N; gl_Position = gone ? vec4(2., 2., 2., 1.) : VP * vec4(P, 1.); }`
  const fs = `${HEAD}${SHADE}in vec3 vP, vN; out vec4 o;\n${s.fragment}
#ifdef THIN
uniform vec4 uChest; float thinned(vec3 P){ vec3 v = P - uEye, d = uChest.xyz - uEye; float l = max(length(d), .01), t = dot(v, d) / l, r = length(v - d * t / l); float n = clamp(l * .5, .95, 1.4); return max(smoothstep(n, n * .6, length(v)), t > 0. ? smoothstep(.84, .56, r) * smoothstep(l - .40, l - .70, t) : 0.); }
#endif
void main(){ float a = 1.;
#if defined(THIN) && !defined(CAST)
  if (uChest.w > 0. && thinned(vP) * uChest.w > .02 + .97 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715))))) discard;
#endif
#ifdef CUT
  a = cut(); a = (a - .44) / max(fwidth(a), .08) + .5; if (a < (uCover > .5 ? .3 : .5)) discard;
#endif
#ifdef DEPTH
  o = vec4(0., 0., 0., a);
#else
  if (uCount > 0.) { o = vec4(uCount); return; }
  bool mir_ = uMir > .5; if (mir_ && vP.y < uClipY) discard; vec3 N = normalize(gl_FrontFacing != mir_ ? vN : -vN);
  Surface s = look(vP, N);
#ifdef SNOW
  snowOn(s, vP, N);
#endif
#ifdef SNOWBACK
  if (vI.y == 0) snowOnBack(s, vO, N, distance(vP, uEye));
#endif
  if (uCount < 0.) { o = vec4(s.color * (.55 + .45 * s.ao), a > .5 ? 1. : 0.); return; } o = vec4(air(lit(s, vP) + s.glow, vP), min(a, 1.));
#ifdef BLEND
  o = seeThrough(o.rgb, s.alpha);
#endif
#endif
}`
  const side = s.side ?? THREE.FrontSide, make = (defs: string[], x: THREE.ShaderMaterialParameters = {}) => { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms, side, defines: Object.fromEntries([...(s.defines ?? []), ...(s.cut ? ['CUT'] : []), ...(s.blend ? ['BLEND'] : []), ...(s.snow ? ['SNOW'] : []), ...(s.thin ? ['THIN'] : []), ...defs].map(d => d.split('=')).map(([d, v]) => [d, v ?? ''])), ...x }); m.name = s.name + (defs[0] ? ' ' + defs.filter(d => d !== 'MIR=0').join(' ') : ''); return m }
  /* The mirror asks uMir and has no program of its own: 21 fewer to build for a first visitor (N1). Never `#ifdef MIRROR`, it does not exist any more. */ const r: Surfaced = { name: s.name, early: !!s.early, main: make(s.ownMirror ? ['MIR=0'] : [], s.blend ? { transparent: true, depthWrite: false } : {}), depth: make(['DEPTH', 'MIR=0'], { colorWrite: false }), cast: make(['DEPTH', 'CAST', 'MIR=0'], { colorWrite: false, side: THREE.DoubleSide }), mirror: make(s.ownMirror ? ['MIR=1'] : [], { side: side === THREE.DoubleSide ? side : side === THREE.BackSide ? THREE.FrontSide : THREE.BackSide }) }
  surfaces.push(r); return r
}
/** settings that depend on edge smoothing and on whether depth comes first */
export function arrange(depthFirst: boolean, msaa: number) {
  shared.uCover.value = msaa ? 1 : 0
  for (const s of surfaces) { const eq = s.early && depthFirst, cut = 'CUT' in s.main.defines!, cover = (m: THREE.Material, on: boolean) => { if (m.alphaToCoverage !== on) { m.alphaToCoverage = on; m.needsUpdate = true } }
    if (!s.main.transparent) { s.main.depthFunc = eq ? THREE.EqualDepth : THREE.LessEqualDepth; s.main.depthWrite = !eq } cover(s.depth, cut && msaa > 0); cover(s.main, cut && msaa > 0 && !eq) }
}
