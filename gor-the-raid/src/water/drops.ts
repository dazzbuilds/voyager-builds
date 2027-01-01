import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { surface } from '../core/kit'
import { moves } from './moves'
/* Drops in the air: thrown up by feet and bodies (free flight), falling from the crowns (about 7 m/s, a drop of 4 mm falls no faster through a few metres of air) and dripping from a lifted foot.
   Against the sun they are far brighter than everything round them: a ball of water sends nearly all light on forwards.
   Every drop that comes down on water makes its own ring at that moment (index.ts asks for the time and place of landing). */
const MAX = 900, VERTEX = `in vec3 position; in vec4 iA, iB, iC; out vec2 vU; flat out float vA; void place(out vec3 P, out vec3 N){ float t = uTime - iA.w; vU = position.xy; vA = 0.; N = vec3(0., 1., 0.); if (t < 0. || t > iC.x) { gone = true; P = vec3(0.); return; } vec3 c = iA.xyz + iB.xyz * t; c.y -= .5 * iC.y * t * t; vec3 v = iB.xyz - vec3(0., iC.y * t, 0.), E = uEye - c; float dist = length(E), l = length(v), w = max(iB.w, dist * .00062); vec3 along = v / max(l, .01), side = normalize(cross(along, E) + 1e-5); P = c + side * position.x * w + along * position.y * (iB.w + l * .004); N = E / dist; vA = clamp(iB.w * iB.w * 2.6 / (w * (iB.w + l * .004)), .10, .95) * smoothstep(26., 14., dist); }`
export function createDrops(ctx: Ctx) {
  const d = new Float32Array(MAX * 12), b = new THREE.InstancedInterleavedBuffer(d, 12), g = new THREE.InstancedBufferGeometry; for (let i = 0; i < MAX; i++) d[i * 12 + 3] = 1e9; b.setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); ['iA', 'iB', 'iC'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(b, 4, i * 4))); g.instanceCount = MAX
  // iA: place, birth   iB: speed, radius   iC: life, pull downwards (m/s2)
  const s = surface({ name: 'drops', blend: true, side: THREE.DoubleSide, vertex: VERTEX,
    fragment: `in vec2 vU; flat in float vA; Surface look(vec3 P, vec3 N){ float r = dot(vU, vU); if (r > 1.) discard; Surface s = plain(vec3(0.), N, .1); s.ao = 0.; vec3 V = normalize(P - uEye); vec3 up = around(P, vec3(0., 1., 0.)), day = mix(around(P, normalize(V + vec3(0., .4, 0.))) * .7, up * 1.5, smoothstep(.35, -.55, vU.y));      // a drop shows the world upside down: the sky below, the dark wood above
 s.glow = day + uSunColor * sunAt(P, vec3(0., 1., 0.), 2.) * (.03 + .9 * pow(max(dot(V, uSun), 0.), 5.)) * smoothstep(1.2, .1, length(vU - vec2(-.2, .3))); s.alpha = vA * (1. - r * r); return s; }` })
  const mesh = [...ctx.frame.add('water', g, s, ['blend'], 5), ...moves(ctx, 'water', g, 6, VERTEX, '4.')]; let next = 0, until = -1; for (const m of mesh) m.visible = false
  const add = (x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, life: number, pull: number, delay = 0) => { const o = next++ % MAX; d.set([x, y, z, ctx.time + delay, vx, vy, vz, r, life, pull, 0, 0], o * 12); b.addUpdateRange(o * 12, 12); b.needsUpdate = true; until = Math.max(until, ctx.time + delay + life) }
  return { /** flies freely from (x, y, z) until it is back at height `floor`; returns when and where it lands */ throw(x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, floor: number, delay = 0): [number, number, number] { const t = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * 9.81 * (y - floor)))) / 9.81; add(x, y, z, vx, vy, vz, r, t, 9.81, delay); return [t + delay, x + vx * t, z + vz * t] },
    /** falls evenly from h metres above; returns the time until it hits */ fall(x: number, floor: number, z: number, h: number, v: number, r: number): number { add(x, floor + h, z, 0, -v, 0, r, h / v, 0); return h / v },
    /** before the picture */ show() { for (const m of mesh) m.visible = ctx.time <= until; b.clearUpdateRanges() } }
}
