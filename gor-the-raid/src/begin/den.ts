import * as THREE from 'three'
import type { Ctx, Pass } from '../core/types'
import { shared } from '../core/shared'
/* E1. The light of the hollow costs nothing where the hollow is not. Whatever can lie inside it (floor, loose leaves, the visitor's body, beetles) has a second program with `DEN` defined (light/glsl.ts, air/glsl.ts). Outside the hollow and 5 m round its mouth both programs give the same picture, so nobody sees the change as long as that place is out of sight.
   The second program is used while the place is near, in the picture and not behind the land. It is built beside the main thread and drawn once behind the loading screen, so the change is only another pointer. */
/* measured one by one at eight places: midges, drops, falling leaves, lumps, root ends and the trunk above make no difference one can see; every name here is one more program to build while loading */ const CAN = /^(land|wall|loose leaf|legs|crawlers)/
/** the place that differs: middle and radius; how far it is worked out, m (fades out over the last 12) */ const PLACE = new THREE.Sphere(new THREE.Vector3(7.6, 1.6, 6.6), 7.2), FAR = 45
/** always from here on, m; further away only if one of the points of the opening (x, m above the land, z) is not behind the land */ const NEAR = 20, LOOK = [[6.7, .9, 6.6], [8.6, .9, 6.6], [5.6, .9, 6.6], [6.7, .4, 6.4]]
type M = THREE.RawShaderMaterial
export function den(ctx: Ctx) {
  const all = (ctx.frame as unknown as { all(): THREE.Scene[] }).all, twins = new Map<M, { m: M; ready: boolean }>(), camera = new THREE.PerspectiveCamera, SAME = ['side', 'transparent', 'depthWrite', 'depthTest', 'depthFunc', 'colorWrite', 'blending', 'blendSrc', 'blendDst', 'blendEquation'] as const
  /** only for measuring: ?den=0 builds none of them */ const off = new URLSearchParams(location.search).get('den') === '0'
  let list: { mesh: THREE.Mesh; a: M; b: { m: M; ready: boolean } }[] = [], known: unknown = null, turn = 0; const last = (s: THREE.Scene) => s.children.length + ' ' + s.children[s.children.length - 1]?.id; const out: { on: boolean; count: number; force: number; list(): unknown[] } = { on: false, count: 0, /** only for measuring: 1 always, 0 never */ force: -1, list: () => list }
  const collect = (scene: THREE.Scene) => { known = last(scene); list = list.filter(l => l.mesh.parent); const have = new Set(list.map(l => l.mesh)); for (const o of scene.children) { const mesh = o as THREE.Mesh, a = mesh.material as M; if (!a?.defines || have.has(mesh) || 'DEPTH' in a.defines || 'DEN' in a.defines || !CAN.test(a.name)) continue
    let b = twins.get(a); if (!b) { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: a.vertexShader, fragmentShader: a.fragmentShader, uniforms: a.uniforms, defines: { ...a.defines, DEN: '' } }); m.name = a.name + ' den'; const t: { m: M; ready: boolean } = { m, ready: false }; b = t; twins.set(a, t); same(a, m); const own = new THREE.Mesh(mesh.geometry, m); void Promise.resolve((ctx.frame as any).fed).then(() => ctx.renderer.compileAsync(own, camera, scene)).catch(() => {}).finally(() => { t.ready = true }) }
    list.push({ mesh, a, b }) } out.count = twins.size }
  /** settings that change with the quality */ const same = (a: M, m: M) => { for (const k of SAME) if (m[k] !== a[k]) (m as any)[k] = a[k]; if (m.alphaToCoverage !== a.alphaToCoverage) { m.alphaToCoverage = a.alphaToCoverage; m.needsUpdate = true } }
  const sees = (e: THREE.Vector3) => LOOK.some(([x, h, z]) => { const y = ctx.world.height(x, z) + h, d = Math.hypot(x - e.x, z - e.z), n = Math.ceil(d / .4); for (let i = 2; i < n; i++) { const t = i / n; if (ctx.world.height(e.x + (x - e.x) * t, e.z + (z - e.z) * t) > e.y + (y - e.y) * t + .1) return false } return true })
  // while the walk is still loading: begin with whatever is there already, so that the loading screen does not have to wait for these programs one after the other
  let early: ReturnType<typeof setInterval> | undefined = off ? undefined : setInterval(() => { const scene = all()[0]; if (scene && last(scene) !== known) collect(scene) }, 150)
  return Object.assign(out, { /** before every picture of the eye */ prepare(p: Pass) { clearInterval(early); early = undefined; const scene = all()[0]; if (!off && last(scene) !== known) collect(scene)
    const d = p.eye.distanceTo(PLACE.center), at = shared.uPocketAt.value as THREE.Vector4, s = shared.uPocketSize.value as THREE.Vector3, warm = !!(ctx.frame as { warm?: boolean }).warm; at.w = THREE.MathUtils.smoothstep(FAR - d, 0, 12)
    { const x = Math.min(p.eye.x - at.x, at.x + s.x - p.eye.x), y = Math.min(p.eye.y - at.y, at.y + s.y - p.eye.y) + .3, z = Math.min(p.eye.z - at.z, at.z + s.z - p.eye.z); shared.uPocketEye.value = THREE.MathUtils.smoothstep(Math.min(x, y, z), 0, .45) }
    out.on = out.force >= 0 ? out.force > 0 : warm && turn++ % 2 ? false : warm || d < FAR && p.frustum.intersectsSphere(PLACE) && (d < NEAR || sees(p.eye))
    for (const l of list) { const m = out.on && (l.b.ready || warm) ? l.b.m : l.a; if (m !== l.a) same(l.a, m); if (l.mesh.material !== m) l.mesh.material = m } } })
}
