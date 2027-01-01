import { unpacked } from '../core/unpack'
import { fill, late, lean, shown, stub } from '../core/late'
import { Card } from '../animals/pics'
import { CLOTH_GLSL, Cloths } from '../ward/cloth'
import * as THREE from 'three'
import type { Bin, CreateSystem, Pass, Solid, Surfaced, Where } from '../core/types'
import { surface } from '../core/kit'
import { FORT, WINTER } from '../winter/land'
/* The orc hunting fort: palisade, gate with the tyrant's skull, longhouse, watch platform, yard, forge.
   Built by orc-winter/fort/build (fort.py, skull.py, tex.py) into data/fort: mesh.bin + .json, tex_c.webp and tex_n.webp (8 layers of 1024 px each).
   Every corner stands above the ground under the foot of its own piece (ctx.world.height); beyond 35 m a simple stage is drawn. */
export interface FortApi {
  /** circles that block walking: x, z, radius, height; follows gate() */ solids(): Solid[]
  /** where flames belong (they are not drawn here) */ fires: { x: number; y: number; z: number; size: number }[]
  /** 0 shut .. 1 the east leaf stands open into the yard */ gate(open: number): void
  places: Record<string, { x: number; y: number; z: number; turn: number }>
}
interface Meta { centre: number[]; hinge: Record<string, number[]>; open: number; leaf: number; fires: FortApi['fires']; places: FortApi['places']; solids: Solid[] }
const LAYERS = 8, SIZE = 1024

export const create: CreateSystem = async ctx => {
  if (!WINTER || !ctx.load.has('fort/mesh.bin')) return
  /* LO: behind the title nobody sees the fort. What blocks the way, its fires and places are there at once, shapes and pictures come after */ const after = lean(ctx), all = () => Promise.all([ctx.load.bin('fort/mesh', after ? 'soon' : 'first'), ctx.load.raw('fort/tex_c.webp', after ? 'soon' : 'first'), ctx.load.raw('fort/tex_n.webp', after ? 'soon' : 'first')]); let bin: Bin
  const now = after ? null : await all(); if (now) bin = now[0]; const meta = (now ? now[0].json : await ctx.load.json('fort/mesh.json', 'first')) as Meta, [CX, CZ] = meta.centre, ground = (x: number, z: number) => ctx.world.height(x, z)
  const strip = async (buf: ArrayBuffer, srgb: boolean) => {
    const img = await unpacked(buf), c = new OffscreenCanvas(SIZE, SIZE * LAYERS), g = c.getContext('2d', { willReadFrequently: true })!
    g.drawImage(img, 0, 0); img.close()
    const t = new THREE.DataArrayTexture(new Uint8Array(g.getImageData(0, 0, SIZE, SIZE * LAYERS).data.buffer), SIZE, SIZE, LAYERS)
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true
    ctx.renderer.initTexture(t)
    return t
  }
  const uFortC = { value: now ? await strip(now[1], true) : null as THREE.Texture | null }, uFortN = { value: now ? await strip(now[2], false) : null as THREE.Texture | null }, uFires = { value: meta.fires.map(f => new THREE.Vector4(f.x, ground(f.x, f.z) + f.y, f.z, f.size)) }

  const cloths = new Cloths(ctx, [/* the old hide in the door of the long house, tied to the post */ { at: [-24.2, 26.7], axis: [-1, 0], half: .54, low: .19, top: 2.70, deep: .24, layers: [4, 7], wind: 0, gone: true },
    /* two hides instead, one a little behind the other. The doorway is open from -24.68 to -23.32 */ { at: [-24.36, 26.715], axis: [-1, 0], half: .40, low: .07, top: 2.66, deep: .2, layers: [], wind: .4, thick: .5, door: [-24.79, -23.21], made: { layer: 4, tint: [1.0, .94, .88], salt: 1.3 } }, { at: [-23.64, 26.685], axis: [-1, 0], half: .40, low: .05, top: 2.66, deep: .2, layers: [], wind: .4, thick: .5, door: [-24.79, -23.21], made: { layer: 4, tint: [.84, .80, .78], salt: 4.1 } }])
  const vertex = `${CLOTH_GLSL}in vec3 position; in vec4 normal, col, ext; in vec2 uv; uniform vec4 uPose; out vec2 vU; out vec4 vC, vX; flat out float vM;
void place(out vec3 P, out vec3 N){ float c = cos(uPose.w), s = sin(uPose.w); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c); P = R * position + uPose.xyz; N = R * normal.xyz; vU = uv; vC = col; vX = ext; vM = floor(normal.w * 127. + .5);
  /* where snow is trodden away: what stands in the ground goes deeper, snow heaped against it sinks with it (as in the ward) */
  if (uPose == vec4(0.)) { float under = landHeight(P.xz) - P.y; P.y -= vM > 7.5 ? digRaw(P.xz).r * 1.1 * smoothstep(.55, .25, -under) : .45 * smoothstep(-.01, .02, under) * step(N.y, .5); }
#ifdef CLOTH
  drape(P, N);
#endif
}`
  const fragment = `uniform mediump sampler2DArray uFortC, uFortN; uniform vec4 uFires[${meta.fires.length}]; in vec2 vU; in vec4 vC, vX; flat in float vM;
/* turns the picture's slopes into the world, from the way the picture lies on the surface (no tangents are stored) */
vec3 bent(vec3 P, vec3 N, vec2 u, vec2 s){ vec3 dx = dFdx(P), dy = dFdy(P); vec2 ux = dFdx(u), uy = dFdy(u); vec3 py = cross(dy, N), px = cross(N, dx); vec3 T = py * ux.x + px * uy.x, B = py * ux.y + px * uy.y; float m = max(dot(T, T), dot(B, B)); if (m <= 1e-20) return N; float k = inversesqrt(m); return normalize(N + (T * s.x + B * s.y) * k); }
Surface look(vec3 P, vec3 N){
  float layer = vM, ao = vC.a; vec3 tint = vC.rgb * 2.; Surface q;
  vec3 n1 = vec3(sn3(P * 13.), sn3(P * 3.1 + 7.), sn3(P * 6.3 + 19.)), n2 = vec3(sn3(P * 2.2 + 3.), sn3(P * 1.1 + 11.), sn3(P * .63 + 5.));
  if (layer > 7.5) {
    if (vX.r > .5) { q = plain(vec3(.36, .47, .56) * (.8 + .4 * n1.g), N, .12); q.thin = .7; q.through = vec3(.75, .9, 1.05); }
    else { vec3 g = vec3(sn3(P * 9.), sn3(P * 9. + 17.), sn3(P * 9. + 31.)) - .5, f = vec3(sn3(P * 37.), sn3(P * 37. + 17.), sn3(P * 37. + 31.)) - .5; vec3 M = normalize(N + g * .22 + f * .16);
      // old snow by the wall is greyed by soot and feet
      q = plain(FRESH * (.90 + .10 * n2.r) * mix(1., .86, smoothstep(.55, .75, n1.b)), M, .82); }
  } else {
    vec2 u = vU; vec3 a = vec3(u, layer), c = texture(uFortC, a).rgb, m = texture(uFortN, a).rgb;
    if (layer < 1.5 && vX.r > .004 && layer > .5) {
      vec2 bu = u * vec2(1., 1.15) + .37; vec3 bc = texture(uFortC, vec3(bu, 0.)).rgb, bm = texture(uFortN, vec3(bu, 0.)).rgb;
      // bark comes off in ragged sheets with a thin dark lip
      float e = vX.r + (n1.r - .5) * .55 + (n2.g - .5) * .35 + (dot(bc, vec3(1.7)) - .12) * .9, k = smoothstep(.47, .55, e), lip = smoothstep(.34, .47, e) * (1. - k);
      c = mix(c * (1. - .55 * lip), bc, k); m = mix(m, bm, k);
    }
    // every place has its own weather: damp dark, pale dry
    c *= tint * (.78 + .44 * n2.b) * mix(.86, 1.12, n1.g);
    vec2 s = m.rg * 2. - 1.; q = plain(c, bent(P, N, u, s), m.b);
    if (layer == 4. || layer == 7.) { q.thin = .25; q.through = vec3(1.2, .8, .45); }
    // meat hangs on the stone layer with a red tint: flesh with seams of fat, moist, frost on top
    if (layer == 5. && tint.r > tint.g * 2.2) { float m1 = sn3(P * vec3(26., 9., 26.)), seam = smoothstep(.07, .02, abs(sn3(P * vec3(48., 11., 48.) + m1 * 2.) - .62)) * smoothstep(.3, .7, sn3(P * 14.)), ice = smoothstep(.80, .92, sn3(P * 70.)) * smoothstep(-.3, .8, N.y + n1.g - .4) * .6;
      vec3 mc = tint * mix(.28, .85, m1) * vec3(1., .9, .92) * (.7 + .6 * sn3(P * vec3(120., 14., 120.))); mc = mix(mc, vec3(.34, .24, .16), seam * .7); q = plain(mix(mc, vec3(.55, .60, .66), ice * .75), normalize(q.normal + (vec3(m1, seam, n1.r) - .5) * .4), mix(.50, .72, seam)); q.wet = .08; q.thin = .3; q.through = vec3(1.4, .25, .12); }
  }
  // soot lies where the fires are and above them
  float soot = vX.g; for (int i = 0; i < ${meta.fires.length}; i++) { vec3 d = P - uFires[i].xyz; d.y *= .45; soot = max(soot, .4 * smoothstep(1.4 * uFires[i].w, .2, length(d))); }
  q.color = mix(q.color, vec3(.012, .010, .009), clamp(soot * (.55 + 1.1 * n1.r), 0., .93));
  { vec3 d = P - uFires[0].xyz; float r = length(d.xz), bed = smoothstep(.62, .18, r + (n1.g - .5) * .3) * smoothstep(.55, .12, d.y), beat = .8 + .2 * sin(uTime * 5.1 + P.x * 9.) * sin(uTime * 2.3 + P.z * 7.), a = sn3(P * 34. + vec3(0., uTime * .10, 0.)), b = sn3(P * 90.);
    q.color = mix(q.color, vec3(.010, .008, .007) + .05 * step(.72, b), bed * .9); q.glow += mix(vec3(1., .10, .010), vec3(1.3, .42, .07), smoothstep(.6, .85, a)) * bed * smoothstep(.50, .80, a * .75 + b * .25) * beat * 2.6; }
  // frozen dirt splashed up the feet of things
  float low = smoothstep(.45, .02, P.y - landHeight(P.xz) + (n1.g - .5) * .3); if (layer < 7.5) q.color = mix(q.color, vec3(.055, .042, .032), low * .55);
  q.ao = mix(ao, ao * ao, .55); q.color *= mix(.6, 1., ao);
  // in the longhouse: wood browned by years of smoke, and the embers of the pit light what stands round them
  if (max(abs(P.x - ${CX.toFixed(2)}) - 4.53, abs(P.z - ${(CZ - 11.2).toFixed(2)}) - 2.78) < 0. && layer < 7.5) {
    q.color *= vec3(1.1, .98, .84);
    vec3 d = uFires[1].xyz + vec3(0., .25, 0.) - P; float r = length(d), beat = .85 + .15 * sin(uTime * 7.3) * sin(uTime * 3.1 + 1.);
    q.glow += q.color * vec3(1., .42, .13) * (max(dot(N, d / r), 0.) * .8 + .2) * .55 * beat / (.3 + r * r);
    q.glow += vec3(1.2, .26, .03) * smoothstep(.34, .12, length(d.xz)) * step(P.y, uFires[1].y + .09) * smoothstep(.66, .86, sn3(P * 41. + vec3(0., uTime * .15, 0.))) * beat * .6;
  }
#ifdef OPEN
  // under the roof of the longhouse nothing falls
  vec2 hu = abs(P.xz - vec2(${CX.toFixed(2)}, ${(CZ - 11.2).toFixed(2)})) - vec2(4.53, 2.78);
  if (uSnow.x > .5 && layer < 7.5 && max(hu.x, hu.y) > 0.) {
    // standing logs keep only patches of the storm, what lies level keeps it all; frost greys the rest
    float l = dot(q.color, vec3(.3, .6, .1)); q.color = mix(q.color, vec3(l) * vec3(.96, 1., 1.05) + .012, uSnow.z * .6);
    float lies = snowLies(P, vec3(N.x * .25, N.y, N.z * .25), .25) * smoothstep(.05, .3, ao);
    float side = dot(N, normalize(vec3(-.72, .1, -.68))) * (1. - abs(N.y)) + (n1.g - .5) * .9 + (n2.r - .5) * 1.1;
    float warm = 0.; for (int i = 0; i < ${meta.fires.length}; i++) warm = max(warm, 1. - smoothstep(1.08 * uFires[i].w, 1.6 * uFires[i].w, length(P.xz - uFires[i].xz) + (n1.g - .5) * .3));
    whiten(q, P, N, max(lies, smoothstep(1.02, 1.4, side) * .6) * (1. - warm * step(P.y, uFires[0].y + 1.3)));
    { // frozen snow clings to the feet of what stands in it, in a torn collar, thicker to windward
      float foot = P.y - landHeight(P.xz) + digRaw(P.xz).r; if (foot < .5) { float up_ = .025 + .20 * n1.g * n1.g + .16 * max(0., dot(N, normalize(vec3(-.72, 0., -.68)))) * n2.r + .05 * (sn3(P * 31.) - .5); float k_ = smoothstep(up_ + .025, up_ - .035, foot) * (1. - .85 * smoothstep(.25, .7, winterAt(P.xz).g)) * step(abs(N.y), .8); whiten(q, P, N, k_); q.ao = mix(q.ao, max(q.ao, .85), k_); } }
  }
#endif
  return q; }`
  const pose = (x: number, z: number, y = 0) => ({ value: new THREE.Vector4(x, y, z, 0) })
  const spec = (name: string, uPose: THREE.IUniform, snow: boolean, early: boolean, cloth = false) => surface({ name, thin: true, vertex, fragment, side: THREE.DoubleSide, defines: [...snow ? ['OPEN'] : [], ...cloth ? ['CLOTH'] : []], early, uniforms: { uFortC, uFortN, uFires, uPose, ...cloth ? cloths.uniforms : {} } })
  const body = pose(CX, CZ), hinges = { leafL: pose(meta.hinge.leafL[0], meta.hinge.leafL[1], ground(meta.hinge.leafL[0], meta.hinge.leafL[1])), leafR: pose(meta.hinge.leafR[0], meta.hinge.leafR[1], ground(meta.hinge.leafR[0], meta.hinge.leafR[1])) }
  const outside = spec('fort', body, true, true), indoors = spec('fort inside', body, false, false)

  const geometry = (name: string, leaf: boolean) => {
    const p = bin.part<Float32Array>(name + '.p').slice(), a = bin.part<Int16Array>(name + '.a'), g = new THREE.BufferGeometry
    if (!leaf) { const seen = new Map<number, number>(); for (let i = 0; i < a.length / 2; i++) { const key = (a[i * 2] + 32768) * 65536 + a[i * 2 + 1] + 32768; let y = seen.get(key); if (y === undefined) { y = ground(CX + a[i * 2] / 100, CZ + a[i * 2 + 1] / 100); seen.set(key, y) } p[i * 3 + 1] += y } }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(bin.part<Int8Array>(name + '.n'), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(bin.part<Float32Array>(name + '.u'), 2))
    g.setAttribute('col', new THREE.BufferAttribute(bin.part<Uint8Array>(name + '.c'), 4, true)); g.setAttribute('ext', new THREE.BufferAttribute(bin.part<Uint8Array>(name + '.x'), 4, true))
    g.setIndex(new THREE.BufferAttribute(bin.part<Uint32Array>(name + '.i'), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
    return g
  }
  const near: THREE.Mesh[] = [], far: THREE.Mesh[] = [], todo: (() => void)[] = []
  const add = (list: THREE.Mesh[], name: string, s: Surfaced, where: Where[], order: number, leaf = false) => { if (!now) { const m = ctx.frame.add('fort', stub(), s, where, order), c = name === 'house' ? ctx.frame.add('fort', stub(), spec('fort cloth', body, true, false, true), ['main', 'cast'], order) : []; list.push(...c, ...m); todo.push(() => { const g = geometry(name, leaf); if (c.length) { const soft = cloths.split(g, bin.part<Float32Array>('house.p'), CX, CZ); if (soft) for (const x of c) x.geometry = soft } for (const x of m) x.geometry = g }); return } const g = geometry(name, leaf); if (name === 'house') { const soft = cloths.split(g, bin.part<Float32Array>('house.p'), CX, CZ); if (soft) list.push(...ctx.frame.add('fort', soft, spec('fort cloth', body, true, false, true), ['main', 'cast'], order)) } list.push(...ctx.frame.add('fort', g, s, where, order)) }
  add(near, 'leafL', spec('fort gate west', hinges.leafL, true, false), ['main', 'cast'], 1, true)
  const east = spec('fort gate east', hinges.leafR, true, false); add(near, 'leafR', east, ['main', 'cast'], 2, true)
  add(near, 'out', outside, ['depth', 'main', 'cast'], 3); add(near, 'house', outside, ['depth', 'main', 'cast'], 4); add(near, 'yard', outside, ['depth', 'main', 'cast'], 5)
  add(near, 'inside', indoors, ['main', 'cast'], 6)
  add(far, 'far', outside, ['depth', 'main', 'cast'], 7)
  if (!now) void late.add('fort', shown(ctx).then(all).then(async ([b, colour, bump]) => { bin = b; const card = new Card(ctx.renderer), sheet = async (buf: ArrayBuffer, kind: 'colour' | 'plain') => { const i = await unpacked(buf), t = (await card.later(i, SIZE, SIZE, Array.from({ length: LAYERS }, (_, k) => ({ part: [0, k * SIZE, SIZE, SIZE] as [number, number, number, number] })), kind, true))[0]; i.close(); return t }
    await Promise.all([fill(ctx, todo), sheet(colour, 'colour').then(t => { uFortC.value = t }), sheet(bump, 'plain').then(t => { uFortN.value = t })]) }))

  let open = 1
  const AJAR = 1.05, gate = (v: number) => { open = Math.min(1, Math.max(0, v)); hinges.leafR.value.w = -meta.open * open; hinges.leafL.value.w = AJAR * open }
  gate(+(ctx.query.get('gate') ?? 1))
  const solids = (): Solid[] => {
    const out = meta.solids.slice()
    for (const [k, dir, angle] of [['leafL', 1, AJAR * open], ['leafR', -1, -meta.open * open]] as const) {
      const [hx, hz] = meta.hinge[k]; for (let d = .2; d <= meta.leaf; d += .25) out.push([hx + Math.cos(angle) * d * dir, hz - Math.sin(angle) * d * dir, .14, 3.2])
    }
    return out
  }
  const places = Object.fromEntries(Object.entries(meta.places).map(([k, v]) => [k, { ...v, y: ground(v.x, v.z) + v.y }]))
  const api: FortApi = { solids, gate, places, fires: meta.fires.map(f => ({ ...f, y: ground(f.x, f.z) + f.y })) }

  const depthOf = (m: THREE.Mesh) => m.name.endsWith('depth')
  const show = (distant: boolean) => { for (const [list, on] of [[near, !distant], [far, distant]] as const) for (const m of list) m.visible = on && (!depthOf(m) || ctx.quality.depth) }
  show(false)
  return {
    api,
    update(dt: number) { cloths.update(dt) },
    prepare(pass: Pass) { show(pass.kind === 'shadowAll' || Math.hypot(pass.eye.x - FORT.x, pass.eye.z - FORT.z) - FORT.r > 35 * ctx.quality.detail) },
  }
}
