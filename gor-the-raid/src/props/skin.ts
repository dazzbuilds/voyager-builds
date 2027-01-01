import { unpacked } from '../core/unpack'
import { RUNES } from '../spirit/glsl'
import * as THREE from 'three'
import type { Ctx, Surfaced } from '../core/types'
import { surface } from '../core/kit'
import { Card } from '../animals/pics'
import { shown } from '../core/late'
/* Weapons from data/props/<name>: three stages with one unwrap, colour, normals and ao-rough-metal baked from a dense mesh (raid/props/make).
   One description for all of them: iron mirrors its surroundings and catches the sun, leather and wood get a grain and a soft sheen; blood runs in from the cutting edge (vEdge = metres from it), frost, wet and snow lie over it. */
export interface PropInfo { grip: number[]; grip2?: number[]; tip?: number[]; butt?: number[]; head?: number[]; burn?: number[]; mouth?: number[]; bell?: number[]; length?: number; diameter?: number; face?: number; back?: number; top?: number; edge_len?: number }
export interface Skin { s: Surfaced; lods: THREE.BufferGeometry[]; info: PropInfo }
const VERTEX = /* glsl */`in vec3 position, n; in vec4 t; in vec2 uv; in float edge; in vec4 iA, iB, iC, jA, jB, jC, iK, iL; out vec3 vO, vT; out vec2 vU, vGo; out float vEdge; flat out float vHand; flat out vec4 vK, vL;
void place(out vec3 P, out vec3 N){ vec4 p = vec4(position, 1.); P = vec3(dot(iA, p), dot(iB, p), dot(iC, p)); N = normalize(vec3(dot(iA.xyz, n), dot(iB.xyz, n), dot(iC.xyz, n))); vT = vec3(dot(iA.xyz, t.xyz), dot(iB.xyz, t.xyz), dot(iC.xyz, t.xyz)); vHand = t.w; vU = uv; vO = position; vEdge = edge; vK = iK; vL = iL; vGo = vec2(0.); if (iK.x < .5) gone = true;
#ifndef DEPTH
  vec3 q = vec3(dot(jA, p), dot(jB, p), dot(jC, p)); vec4 a = VP * vec4(P, 1.), o = VP * vec4(q, 1.); if (a.w > .05 && o.w > .05) vGo = (a.xy / a.w - o.xy / o.w) * .5 / uPx;
#endif
}`
const FRAGMENT = /* glsl */`uniform sampler2DArray uC, uN, uR; in vec3 vO, vT; in vec2 vU, vGo; in float vEdge; flat in float vHand; flat in vec4 vK, vL;
Surface look(vec3 P, vec3 N){
  float far = distance(P, uEye), fine = 1. - smoothstep(1.2, 4., far); vec3 c = texture(uC, vec3(vU, 0.), -.4).rgb, m = texture(uN, vec3(vU, 0.), -.4).xyz * 2. - 1., r = texture(uR, vec3(vU, 0.)).rgb;
  float metal = smoothstep(.35, .7, r.b), rough = clamp(r.g, .2, 1.), ao = r.r; vec3 O = vO + vL.y * .37;
  vec3 T = normalize(vT - N * dot(vT, N)), B = cross(N, T) * vHand, W = normalize(T * m.x + B * m.y + N * max(m.z, .05));
  float grain = .5; if (fine > .01) { vec3 q = O * 900.; float d = sn3(q); grain = sn3(O * 260.); vec3 g = vec3(sn3(q + vec3(.5, 0., 0.)), sn3(q + vec3(0., .5, 0.)), sn3(q + vec3(0., 0., .5))) - d; W = normalize(W - (g - W * dot(g, W)) * fine * mix(.55, .12, metal)); c *= 1. - .22 * (grain - .5) * fine * (1. - metal); rough = clamp(rough + (grain - .5) * .16 * fine, .2, 1.); }
  // ---- years of smoke, fat and weather in wood and leather: greyer, streaked along the shaft, black where hands and dirt have been
  if (metal < .99) { float l = dot(c, vec3(.30, .59, .11)), st = sn3(vec3(O.x * 210., O.y * 9., O.z * 210.)), pt = sn3(O * 11.); vec3 old = mix(c, l * vec3(1.08, .97, .86), .50) * (.52 + .36 * st) * mix(.66, 1.14, pt); old = mix(old, vec3(.026, .019, .013), .55 * smoothstep(.52, .78, sn3(O * 27.) * .6 + pt * .4)); c = mix(c, old, .88 * (1. - metal)); rough = mix(rough, clamp(rough + .10 * (st - .3), .3, .95), 1. - metal); }
  vec3 V = normalize(uEye - P); float nv = max(dot(N, V), 0.);
  // ---- iron: scratches, rust in the hollows, the ground edge bright
  vec3 iron = vec3(0.); float shine = 0.;
  if (metal > .01) { float scr = sn3(vec3(O.x * 900., O.y * 70., O.z * 900.)), rust = smoothstep(.56, .80, sn3(O * 21.) * .65 + sn3(O * 83.) * .35 + (1. - ao) * .5); float ground = smoothstep(.024, .006, vEdge + (sn3(O * 60.) - .5) * .008);
    iron = mix(c, vec3(.33, .32, .31), .18) * (.85 + .3 * scr); iron = mix(iron, vec3(.56, .55, .53) * (.75 + .5 * scr), ground * .65); iron = mix(iron, vec3(.11, .045, .018), rust * .6 * (1. - ground));
    rough = mix(rough, mix(max(.24, rough * .7) + .14 * scr, .85, rust * (1. - ground)), metal); rough = mix(rough, .22 + .12 * scr, ground * metal); shine = metal * (1. - .7 * rust * (1. - ground)); c = mix(c, iron * .34, metal); }
  Surface s = plain(c, W, rough); s.ao = ao;
  // ---- blood: in from the edge, streaks that run down the blade, thrown drops
  float blood = 0., thick = 0.;
  if (vK.y > .001) { float b = vK.y, a = sn3(O * 34.), e = sn3(O * 140.), d = vEdge;
    if (d < 5.) { float reach = mix(.008, .072, b), dd = d + (a - .5) * .07 + (e - .5) * .022; float front = 1. - smoothstep(reach * .55, reach * 1.05, dd);
      float run = smoothstep(.60, .70, sn3(vec3(O.x * 170., O.y * 12., O.z * 170.)) * .8 + e * .2) * (1. - smoothstep(reach * 1.4, reach * 3.2 + .01, d + (sn3(O * vec3(60., 25., 60.)) - .5) * .08));
      float drop = smoothstep(.76 - .10 * b, .80 - .10 * b, sn3(O * 120. + 7.) * .75 + e * .25) * (1. - smoothstep(reach * 2., reach * 4. + .02, d));
      float smear = .62 + .38 * smoothstep(.32, .62, a * .6 + sn3(O * 90.) * .4 + (1. - d / reach) * .35); blood = max(front * smear, max(run, drop)); thick = front * smoothstep(.45, .75, a + (1. - d / reach) * .3); thick = max(thick, run * .5); }
    else { float patch_ = sn3(O * 7.) * .55 + sn3(O * 23.) * .3 + e * .15; blood = smoothstep(.82 - .28 * b, .90 - .28 * b, patch_) * (.7 + .3 * a); blood = max(blood, smoothstep(.81 - .08 * b, .85 - .08 * b, sn3(O * 75. + 3.) * .8 + e * .2)); blood = max(blood, smoothstep(.66, .74, sn3(vec3(O.x * 90., O.y * 8., O.z * 90.))) * smoothstep(.70 - .25 * b, .85 - .25 * b, sn3(O * vec3(8., 3., 8.) + 2.))); thick = blood * smoothstep(.5, .8, a); }
    blood *= smoothstep(0., .08, b);
    float dry = vL.z; vec3 film = mix(c * vec3(.30, .030, .022) + vec3(.017, .0008, .0004), vec3(.042, .0024, .0018), thick); film = mix(film, film * .45 + vec3(.022, .009, .004), dry);
    s.color = mix(s.color, film, blood * .96); s.rough = mix(s.rough, mix(.12, .62, dry) + .08 * e, blood); s.normal = normalize(mix(s.normal, N, blood * thick * .6)); shine *= 1. - blood; s.ao = mix(s.ao, max(s.ao, .7), blood); }
  // ---- frost in the hollows and on what looks up, snow, wet
  if (vK.z > .001) { float a = sn3(O * 19.), b = sn3(O * 110.), d = sn3(O * 520.); float k = smoothstep(1.06 - .55 * vK.z, 1.34 - .46 * vK.z, a * .45 + b * .35 + d * .2 + (1. - ao) * .55 + max(N.y, 0.) * .22 + metal * .08); k *= 1. - .8 * blood * thick;
    s.color = mix(s.color, vec3(.52, .60, .70) * (.7 + .6 * d), k * .72); s.rough = mix(s.rough, .42 + .4 * d, k); s.normal = normalize(s.normal + (vec3(b, d, a) - .5) * .5 * k * fine); shine *= 1. - k * .85; }
  if (vL.x > .001) { float a = sn3(O * 9.), b = sn3(O * 57.); float k = smoothstep(.55, .85, N.y * .8 + (a - .5) * .6 + (b - .5) * .4 + vL.x - .6); s.color = mix(s.color, FRESH, k); s.rough = mix(s.rough, .85, k); s.normal = normalize(mix(s.normal, N, k * .6)); shine *= 1. - k; }
  if (vK.w > .001) { float drop = smoothstep(.70, .76, sn3(O * 230.)) * vK.w; s.wet = max(s.wet, vK.w * (.65 + .35 * drop)); s.normal = normalize(s.normal + (vec3(sn3(O * 230. + .5), drop, sn3(O * 230. + 9.)) - .5) * drop * .5); }
  // ---- light lit() does not give: what iron mirrors (sky above, snow below), its glint in the sun, the soft sheen of leather and worn wood
  vec3 R = reflect(-V, s.normal);
  if (shine > .01) { vec3 F = iron + (1. - iron) * pow(1. - nv, 5.) * .5; vec3 env = mix(around(P, R), skyIn(P, R) * .55 + around(P, R) * .45, (1. - s.rough) * smoothstep(-.1, .35, R.y)); float band = 1. + (1. - s.rough) * 1.1 * (smoothstep(-.15, .1, R.y) - .5 - .35 * smoothstep(.15, .6, R.y));
    s.glow += shine * s.ao * env * F * 1.25 * band;
    float nl = dot(s.normal, uSun); if (nl > 0.) { vec3 H = normalize(V + uSun); float a = max(s.rough * s.rough, .03), a2 = a * a, nh = max(dot(s.normal, H), 0.), q = nh * nh * (a2 - 1.) + 1.; s.glow += shine * uSunColor * sunAt(P + N * .02, N, 1.6) * min(a2 / (q * q * 4.), 14.) * nl * F * .318; } }
#ifdef RUNE
  if (vL.w > .01 && uRune.x > .01) { float y = (vO.y - .672) / .042, i = floor(y), bow = -.205 + 1.6 * (vO.y - .777) * (vO.y - .777), on = clamp(uRune.x - i, 0., 1.), beat = .78 + .22 * sin(uTime * 2.1 + i * 1.3); if (i >= 0. && i < 5. && abs(vO.z - bow) < .03) { vec2 p = vec2((vO.z - bow) / .0145, (fract(y) - .5) * .042 / .0195); float d = rune(p, int(i)) * .0155; vec3 lit_ = mix(vec3(.10, .95, .62), vec3(.75, 1., .95), smoothstep(.0022, .0004, d)); s.glow += lit_ * (smoothstep(.0030, .0012, d) * 7. + exp(-d * 210.) * .8) * on * vL.w * uRune.y * beat; }
    float all_ = smoothstep(4., 5., uRune.x) * vL.w * uRune.y; s.glow += vec3(.10, .80, .66) * all_ * metal * (exp(-vEdge * 60.) * .9 + .05) * (.6 + .8 * sn3(vec3(O.y * 30., O.z * 30. - uTime * 1.5, uTime * .6))); }
#endif
  s.glow += (1. - metal) * (1. - blood) * around(P, R) * pow(1. - nv, 4.) * .09 * s.ao * (1. - .5 * s.rough);
  return s; }`

export const STRIDE = 13
/** `behind`: only the list comes before the title; the shape stays empty and the pictures black until their files are there, and what brings them is put into `behind` */
export async function skin(ctx: Ctx, card: Card, name: string, behind?: Promise<unknown>[]): Promise<Skin> {
  const L = ctx.load, p = 'props/' + name, pic = async (f: string) => { const b = await L.raw(p + f, behind ? 'soon' : 'first'); if (behind) await shown(ctx); return unpacked(b) }
  const info = L.json<any>(p + '.json', 'first').then(i => i), files = () => Promise.all([L.raw(p + '.bin', behind ? 'soon' : 'first'), pic('_c.webp'), pic('_n.webp'), pic('_orm.webp')]), now = behind ? null : await files()
  return dress(ctx, card, name, await info, now, behind, files)
}
type Files = [ArrayBuffer, ImageBitmap, ImageBitmap, ImageBitmap]
function dress(_: Ctx, card: Card, name: string, info: any, now: Files | null, behind: Promise<unknown>[] | undefined, files: () => Promise<Files>): Skin {
  const buf = now?.[0] ?? new ArrayBuffer(Math.max(...info.lods.flatMap((q: any) => [q.v + q.vertices * STRIDE * 4, q.i + q.triangles * 12])))
  const lods = info.lods.map((q: any) => { const g = new THREE.BufferGeometry, v = new THREE.InterleavedBuffer(new Float32Array(buf, q.v, q.vertices * STRIDE), STRIDE); for (const [a, s, o] of [['position', 3, 0], ['n', 3, 3], ['t', 4, 6], ['uv', 2, 10], ['edge', 1, 12]] as const) g.setAttribute(a, new THREE.InterleavedBufferAttribute(v, s, o)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, q.i, q.triangles * 3), 1)); return g })
  const made = (b: ImageBitmap, k: 'colour' | 'plain') => { const t = card.make(b, b.width, b.height, [{}], k)[0]; b.close(); return t as THREE.Texture | null }, tex = (i: 1 | 2 | 3, k: 'colour' | 'plain') => ({ value: now ? made(now[i], k) : null }), maps = { uC: tex(1, 'colour'), uN: tex(2, 'plain'), uR: tex(3, 'plain') }
  if (behind) behind.push(files().then(async f => { await shown(_); const turn = () => new Promise(r => requestAnimationFrame(r)); for (const [u, i, k] of [['uC', 1, 'colour'], ['uN', 2, 'plain'], ['uR', 3, 'plain']] as const) { await turn(); maps[u].value = made(f[i], k) } await turn(); new Uint8Array(buf).set(new Uint8Array(f[0], 0, Math.min(buf.byteLength, f[0].byteLength))); for (const g of lods as THREE.BufferGeometry[]) { (g.getAttribute('position') as THREE.InterleavedBufferAttribute).data.needsUpdate = true; g.index!.needsUpdate = true } }))
  const s = surface({ name: 'weapon ' + name, vertex: VERTEX, fragment: name === 'axe' ? RUNES + FRAGMENT : FRAGMENT, defines: name === 'axe' ? ['RUNE'] : [], side: THREE.DoubleSide, uniforms: maps })
  s.main.fragmentShader = s.main.fragmentShader.replace(/\}\s*$/, '\n#ifndef DEPTH\n if (uCount == 0. && uMir < .5) o.a = goes(vGo);\n#endif\n}')
  return { s, lods, info }
}
