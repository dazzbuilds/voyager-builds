import * as THREE from 'three'
import type { Ctx } from '../core/types'
import FEET from './feet.json'
/* Where a trunk stands in the ground (owner W4). Floods bank up silt and leaves against it, higher on the side the water comes from, and wash out a hollow behind it; needles, crumbs of bark and twigs are caught there; the soil is damper; moss on the shaded north side.
   Heights 3 to 12 cm as asked for; the shape is a GUESS from trees on flood plains today. All of it is painted into the pictures of the ground (cache.ts), so it costs nothing while they stay the same.
   The water runs along +x here (B8, scripts/world/loose.py flow(): down the river), with some spread from tree to tree, until B8 gives a map of it. */
const MANY = 32
export const uTrunk: Record<string, THREE.IUniform> = { /** x, z, radius, dice */ uTrunk: { value: Array.from({ length: MANY }, () => new THREE.Vector4) }, uTrunks: { value: 0 } }
export const TRUNK_GLSL = /* glsl */`uniform vec4 uTrunk[${MANY}]; uniform int uTrunks;
/** metres of silt round the trunks; m = near a trunk, caught leaves, moss, each 0..1 */
float skirtAt(vec2 x, out vec3 m){ m = vec3(0.); float h = 0.; if (uTrunks == 0) return 0.; vec4 q = textureLod(uNoise, x * .9, 0.), w = textureLod(uNoise, x * 2.7, 0.);
  for (int i = 0; i < uTrunks; i++) { vec4 t = uTrunk[i]; vec2 d = x - t.xy; float l = length(d), e = l - t.z; if (e > 1.1 + t.z) continue; float a = (t.w - .5) * .9, big = smoothstep(.05, .42, t.z), wide = .06 + .30 * t.z + .08 * big, own = fract(t.w * 7.31); vec2 n = d / max(l, .02); float c = -dot(n, vec2(cos(a), sin(a))), up = smoothstep(-.35, .9, c);
    e = max(e + (q.r - .5) * wide * 1.3 + (w.g - .5) * .06, 0.); h += (.030 + .075 * big * (.55 + .65 * own)) * mix(.34, 1., up) * exp(-e / (wide * mix(.6, 1.25, up))) * (.72 + .56 * q.g) - .060 * (.35 + .65 * big) * smoothstep(.10, .85, -c) * exp(-pow((e - .55 * wide - .05) / (.6 * wide + .04), 2.));
    m = max(m, vec3(exp(-e / (.12 + .5 * wide)), up * exp(-e / (wide * 1.6)) * (.55 + .7 * own), smoothstep(.15, .85, -n.y + (q.b - .5) * .8) * exp(-e / (.05 + .7 * wide)) * step(.35, own))); }
  return h; }
float skirtAt(vec2 x){ vec3 m; return skirtAt(x, m); }`
/** trunks widen at the foot: measured on the packed trees (tools/foot_width.py), multiples of the radius in the list of solids */
let wide: Map<string, number> | undefined
const spot = (x: number, z: number) => `${Math.round(x * 50)},${Math.round(z * 50)}`
const feet = (ctx: Ctx) => { if (wide) return wide; wide = new Map; const p = ctx.world.places, f = p.kinds.map(k => (FEET as Record<string, number>)[k] ?? (/metaseq|glypto|taxod|elatid|cypress/.test(k) ? 1.7 : /_(tree|thin)_/.test(k) ? 1.3 : 0)); for (let i = 0; i < p.x.length; i++) if (f[p.kind[i]]) wide.set(spot(p.x[i], p.z[i]), f[p.kind[i]]); return wide }
/** the trunks that stand in a piece of ground, thickest first when there are too many */
export function trunksOf(ctx: Ctx, x0: number, z0: number, x1: number, z1: number) {
  const all = ctx.world.solid((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 1.5).filter(s => s[3] > 2.5 && s[2] >= .05 && s[0] > x0 - 1.5 - s[2] && s[0] < x1 + 1.5 + s[2] && s[1] > z0 - 1.5 - s[2] && s[1] < z1 + 1.5 + s[2]); if (all.length > MANY) all.sort((a, b) => b[2] - a[2])
  uTrunk.uTrunks.value = Math.min(MANY, all.length); all.slice(0, MANY).forEach((s, i) => { const d = Math.sin(s[0] * 12.9898 + s[1] * 78.233) * 43758.5453; uTrunk.uTrunk.value[i].set(s[0], s[1], s[2] * (feet(ctx).get(spot(s[0], s[1])) ?? 1.15), d - Math.floor(d)) }) }
/** Mud thrown up against the bark by rain and floods, 5 to 20 cm above the silt: 1 = covered. up = metres above the land */
export const SPLASH_GLSL = /* glsl */`float splash(vec3 P, vec3 N, float dice){ float up = P.y - landHeight(P.xz); if (up > .55) return 0.; float a = atan(N.z, N.x), s = dice * 40., top = .13 + .035 * sin(a * 3. + s) + .030 * sin(a * 7. - s * 1.7) + .018 * sin(a * 17. + s * 2.3); vec2 q = vec2(a * 11., P.y * 40.); q.y += 7. * fract(sin(floor(q.x) * 91.7 + s) * 43758.5453); vec2 i = floor(q), f = fract(q); vec3 h = fract(sin(vec3(dot(i, vec2(12.9898, 78.233)), dot(i, vec2(39.346, 11.135)), dot(i, vec2(73.156, 52.235))) + s) * 43758.5453); float r = .06 + .20 * h.z * h.z, drop = step(h.x, .5 * smoothstep(top + .22, top, up)) * smoothstep(r, r * .6, length((f - .28 - .44 * h.yx * vec2(1., 1.9)) * vec2(1.25, .8))); return max(smoothstep(top + .05, top - .07, up) * .85, drop * .7); }`
