import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import { surface } from '../core/kit'
import { shared } from '../core/shared'
import { WINTER } from '../winter/land'
import { WIND_GLSL } from '../touch/wind'
/* Falling snow. Three boxes of flakes round the eye (6, 18 and 50 m wide) that repeat like tiles, so the flakes stand still in the world while the visitor walks through them. Every flake is a soft, torn disc; near ones are blurred by the lens and drawn out by their own fall during the open shutter.
   Under crowns fewer come through. api.amount 0..1: how hard it snows (0 = none); air/ is told by nobody, the haze belongs to the hour. */
export interface SnowfallApi { amount: number }
const BOX = [{ size: 5, n: 1500, reach: 2.6 }, { size: 16, n: 5200, reach: 8.2 }, { size: 46, n: 9000, reach: 24 }]
export const create: CreateSystem = async ctx => {
  if (!WINTER) return
  const uBlow = { value: new THREE.Vector4 }, uGale = { value: new THREE.Vector4(1, 0, 1, 0) }, uAmount = { value: +(ctx.query.get('snowfall') ?? .85) }, uShutter = { value: 1 / 110 }
  for (const [k, b] of BOX.entries()) {
    const g = new THREE.InstancedBufferGeometry, d = new Float32Array(b.n * 4); let s = 77 + k * 13; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
    for (let i = 0; i < b.n * 4; i++) d[i] = r()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iA', new THREE.InstancedBufferAttribute(d, 4)); g.instanceCount = b.n; g.boundingSphere = new THREE.Sphere(new THREE.Vector3, 1e6)
    const flake = surface({ name: 'falling snow ' + k, blend: true, side: THREE.DoubleSide, uniforms: { uAmount, uShutter, uBlow, uGale }, vertex: `${WIND_GLSL}uniform vec4 uHearthIn, uStill; in vec3 position; in vec4 iA; uniform float uAmount, uShutter; uniform vec4 uBlow, uGale; out vec2 vU; out vec3 vF; flat out vec2 vS;
      void place(out vec3 P, out vec3 N){ const float S = ${b.size.toFixed(1)}; N = vec3(0., 1., 0.); P = vec3(0.); vU = position.xy; vF = vec3(0.); vS = iA.zw; if (fract(iA.w * 13.7) > uAmount) { gone = true; return; }
        float fall = .75 + .75 * iA.w, seed = iA.w * 91.; float lag = .62 + .45 * iA.x; vec2 w = uGale.xy * uGale.z * lag; vec3 v = vec3(w.x, -fall, w.y), q = iA.xyz * S + vec3(uBlow.x * lag, -fall * uTime, uBlow.y * lag); q += vec3(sin(uTime * (1.1 + iA.x) + seed), 0., cos(uTime * (.9 + iA.y) + seed * 1.7)) * (.10 + .16 * iA.z);
        vec3 c = mod(q - uEye + S * .5, S) - S * .5; float l = length(c); P = uEye + c; if (l > ${b.reach.toFixed(1)} || l < ${k ? (BOX[k - 1].reach * .8).toFixed(2) : '.16'}) { gone = true; return; }
        if (P.y < max(landHeight(P.xz), waterHeight(P.xz)) + .02) { gone = true; return; }
        if (P.y < 9. && P.x > uHearthIn.x && P.x < uHearthIn.z && P.z > uHearthIn.y && P.z < uHearthIn.w) { gone = true; return; }      // under the roof of the house
        // size 2 to 5 mm; what is nearer than the lens can hold sharp becomes a wide faint disc
        float r = (.0009 + .0016 * iA.z * iA.z) * (1. + 1.1 * uStill.x), blur = clamp(.0065 * abs(1. / l - 1. / 5.5), 0., .02) * l, R = max(r + blur, .85 * uPx.y * l * .6); vec3 e = c / l, side = normalize(cross(e, vec3(0., 1., 0.))), up = cross(side, e); vec3 go = v - e * dot(v, e); float way = length(go) * uShutter; vec3 a = way > 1e-5 ? normalize(go) : up, s = normalize(cross(e, a));
        P += s * position.x * R + a * position.y * (R + .5 * way); float cover = (r * r) / (R * (R + .5 * way)); vF = vec3(min(1., cover * 1.6), clamp(r / R, 0., 1.), R); vF.x *= smoothstep(${b.reach.toFixed(1)}, ${(b.reach * .75).toFixed(1)}, l); }`,
      fragment: `uniform vec4 uStill; in vec2 vU; in vec3 vF; flat in vec2 vS; Surface look(vec3 P, vec3 N){ float r = length(vU), a = atan(vU.y, vU.x), edge = 1. - .26 * vF.y * vF.y * (sin(a * 3. + vS.x * 40.) * .5 + sin(a * 5. + vS.y * 60.) * .5); if (r > edge) discard; Surface s = plain(FRESH, normalize(uSun * .6 + vec3(0., .8, 0.)), .9); s.thin = .9; s.through = vec3(1.); s.glow = vec3(.10, .34, .30) * uStill.x * (.4 + .6 * sin(uStill.y * .05 + vS.x * 50.)); s.alpha = vF.x * smoothstep(edge, edge * mix(.05, .5, vF.y), r); return s; }` })
    ctx.frame.add('snowfall', g, flake, ['blend'], 60 - k)
  }
  /* without the gale a light breeze carries them */ void ctx.ready('gale').then(s => { if (s?.api) { const S = shared as Record<string, THREE.IUniform>; uBlow.value = S.uBlow.value; uGale.value = S.uGale.value } })
  const api: SnowfallApi = { get amount() { return uAmount.value }, set amount(v) { uAmount.value = v } }
  return { api }
}
