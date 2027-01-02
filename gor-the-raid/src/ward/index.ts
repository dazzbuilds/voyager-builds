import { fill, late, lean, shown, stub } from '../core/late'
import { unpacked } from '../core/unpack'
import { HARD, hard } from '../walk/hard'
import { CLOTH_GLSL, Cloths } from './cloth'
import * as THREE from 'three'
import type { Bin, CreateSystem, Pass, Solid, Surfaced, Where } from '../core/types'
import { surface } from '../core/kit'
import { WINTER } from '../winter/land'
import { Card } from '../animals/pics'
/* The new ward of the orc village, east of the fort: unfinished palisade and gap, half-built great hall, building work, three dwellings, tannery, smokehouse, pen, well, totem, banners, torches, war drum, things that break.
   Built by orc-winter/raid/village/build (ward.py, tex.py) into data/ward. Ten layers of 1024 px, squeezed on the card (BC7). Every corner stands above the ground under the foot of its own piece; beyond 35 m from the ward's edge a simple stage is drawn. */
export interface Break { name: string; kind: 'barrel' | 'tub' | 'hurdle' | 'rack'; x: number; y: number; z: number; broken: boolean
  /** circles while it stands */ solids: Solid[]
  /** shatters it: the pieces fly off towards (dx, dz) and lie */ hit(dx: number, dz: number, speed?: number): void
  reset(): void }
export interface WardApi {
  /** circles that block walking: x, z, radius, height; broken things are no longer among them */ solids(): Solid[]
  /** where flames belong (they are not drawn here) */ fires: { x: number; y: number; z: number; size: number }[]
  places: Record<string, { x: number; y: number; z: number; turn: number }>
  breakable: Break[]
  /** under these nothing falls: x0, z0, x1, z1, height of the roof's underside above the ground */ roofs: [number, number, number, number, number][]
}
interface Meta { centre: number[]; fires: WardApi['fires']; places: WardApi['places']; solids: Solid[]; roofs: WardApi['roofs']; breakable: { name: string; kind: Break['kind']; x: number; z: number; solids: Solid[] }[] }
const LAYERS = 10, SIZE = 1024, MIDDLE = { x: 4, z: 32, r: 19 }

export const create: CreateSystem = async ctx => {
  if (!WINTER || !ctx.load.has('ward/mesh.bin')) return
  const after = lean(ctx), when = after ? 'soon' : 'first'; let bin: Bin; if (!after) bin = await ctx.load.bin('ward/mesh', 'first'); const todo: (() => void)[] = [], pictures = () => Promise.all([ctx.load.raw('ward/tex_c.webp', when), ctx.load.raw('ward/tex_n.webp', when)])
  const meta = (after ? await ctx.load.json('ward/mesh.json', 'first') : bin!.json) as Meta, [CX, CZ] = meta.centre, ground = (x: number, z: number) => ctx.world.height(x, z), card = new Card(ctx.renderer)
  const sheet = async (buf: ArrayBuffer, kind: 'colour' | 'plain') => {
    const img = await unpacked(buf)
    const t = (await card[shown_ ? 'later' : 'make'](img, SIZE, SIZE, Array.from({ length: LAYERS }, (_, i) => ({ part: [0, i * SIZE, SIZE, SIZE] as [number, number, number, number] })), kind, true))[0]; img.close(); return t
  }
  const uWardC = { value: null as THREE.Texture | null }, uWardN = { value: null as THREE.Texture | null }, hang = async () => { await shown_; const shapes = shown_ ? ctx.load.bin('ward/mesh', when).then(b => { bin = b; return fill(ctx, todo) }) : null; const [colour, bump] = await pictures(); uWardC.value = await sheet(colour, 'colour'); uWardN.value = await sheet(bump, 'plain'); await shapes }, shown_ = lean(ctx) ? shown(ctx) : null; if (shown_) void late.add('ward', hang()); else await hang()
  const uRoof = { value: meta.roofs.map(r => new THREE.Vector4(r[0], r[1], r[2], r[3])) }, uRoofH = { value: meta.roofs.map(r => ground((r[0] + r[2]) / 2, (r[1] + r[3]) / 2) + r[4]) }
  const uFires = { value: meta.fires.map(f => new THREE.Vector4(f.x, ground(f.x, f.z) + f.y, f.z, f.size)) }, N_ROOF = meta.roofs.length, N_FIRE = meta.fires.length

  const cloths = new Cloths(ctx, [
  /* skins before the two tents */ { at: [-2.5, 43.8], axis: [-1, 0], half: .66, low: .03, top: 1.86, deep: .22, layers: [5], wind: .5 }, { at: [5.0, 43.68], axis: [-.985, -.17], half: .42, low: .05, top: 1.72, deep: .20, layers: [5], wind: .5 },
  /* banners */ { at: [-8.2, 40.2], axis: [.5, .866], half: .52, low: 1.37, top: 3.34, deep: .22, layers: [5], wind: .55 }, { at: [-8.1, 31.9], axis: [.05, .999], half: .52, low: 1.36, top: 3.34, deep: .22, layers: [5], wind: .55 }, { at: [1.8, 15.0], axis: [-.966, .259], half: .56, low: 1.37, top: 3.34, deep: .22, layers: [5], wind: .55 }, { at: [19.8, 36.2], axis: [-.35, .937], half: .56, low: 1.40, top: 3.34, deep: .26, layers: [5], wind: .55 }])
  const vertex = `${CLOTH_GLSL}in vec3 position; in vec4 normal, col, ext; in vec2 uv; uniform vec4 uPose; out vec2 vU; out vec4 vC, vX; out vec3 vR; flat out float vM;
#ifdef BREAK
/* uBreak: x = seconds since the blow (< 0 it stands), y z = where the blow drives, w = height of the ground there. uAt = its foot */
in vec3 piece; uniform vec4 uBreak; uniform vec3 uAt;
mat3 turnAbout(vec3 a, float g){ float c = cos(g), s = sin(g), k = 1. - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
#endif
void place(out vec3 P, out vec3 N){ P = position + uPose.xyz; N = normal.xyz; vU = uv; vC = col; vX = ext; vM = floor(normal.w * 127. + .5);
  /* what stands in the snow goes on under it: where the snow is trodden away nobody may see a post end in the air */ float under = landHeight(P.xz) - P.y;
#ifdef BREAK
  if (uBreak.x < 0.)
#endif
  P.y -= abs(vM - 10.) < .5 || abs(vM - 7.) < .5 ? /* snow and earth heaped against a foot sink with the snow round them */ digRaw(P.xz).r * 1.1 * smoothstep(.55, .25, -under) : .45 * smoothstep(-.01, .02, under) * step(N.y, .5);
#ifdef CLOTH
  drape(P, N);
#endif
#ifdef BREAK
  if (uBreak.x >= 0.) {
    vec3 m = piece + uPose.xyz;
    vec3 h = fract(sin(vec3(dot(piece, vec3(12.9, 78.2, 37.7)), dot(piece, vec3(39.3, 11.1, 83.1)), dot(piece, vec3(73.1, 52.2, 9.7)))) * 43758.5);
    vec2 out_ = piece.xz - (uAt.xz - uPose.xz); out_ /= length(out_) + .05;
    vec3 v = vec3(uBreak.y * (.6 + h.x) + out_.x * (.4 + 1.4 * h.y) , .6 + 2.4 * h.z, uBreak.z * (.6 + h.y) + out_.y * (.4 + 1.4 * h.x));
    float low = uBreak.w + .07, fall = (v.y + sqrt(max(0., v.y * v.y + 19.6 * (m.y - low)))) / 9.8, t = min(uBreak.x, fall);
    vec3 axis = normalize(h - .5 + vec3(.01)); float spin = (2. + 6. * h.x) * t;
    mat3 R = turnAbout(axis, spin);
    vec3 c = m + vec3(v.x * t, v.y * t - 4.9 * t * t, v.z * t);
    vec3 q = R * (P - m); float settle = smoothstep(fall - .15, fall + .05, uBreak.x); q.y *= mix(1., .35, settle);
    P = c + q; P.y = max(P.y, uBreak.w + .015); N = R * N;
  }
#endif
}`
  const fragment = `uniform mediump sampler2DArray uWardC, uWardN; uniform vec4 uFires[${N_FIRE}], uRoof[${N_ROOF}]; uniform float uRoofH[${N_ROOF}]; in vec2 vU; in vec4 vC, vX; flat in float vM;
#ifdef BREAK
uniform vec4 uBreak;
#endif
vec3 bent(vec3 P, vec3 N, vec2 u, vec2 s){ vec3 dx = dFdx(P), dy = dFdy(P); vec2 ux = dFdx(u), uy = dFdy(u); vec3 py = cross(dy, N), px = cross(N, dx); vec3 T = py * ux.x + px * uy.x, B = py * ux.y + px * uy.y; float m = max(dot(T, T), dot(B, B)); if (m <= 1e-20) return N; float k = inversesqrt(m); return normalize(N + (T * s.x + B * s.y) * k); }
#ifdef CUT
float cut(){ // shell fur: a hair in most cells of a fine grid on the skin, each of its own length, thinning upwards
  float h = vX.r; vec2 g = vU * 230.; g += vec2(sn3(vec3(vU * 60., 1.)), sn3(vec3(vU * 60., 9.))) * 1.6;
  vec2 c = floor(g), f = fract(g) - .5; float r = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453);
  float len = (.35 + .65 * r) * (.55 + .75 * sn3(vec3(vU * 28., 4.)));
  float hair = step(h, len) * step(length(f), .72 * (1. - .55 * h / max(len, .01)));
  float far = smoothstep(.6, 1.8, length(fwidth(vU * 230.)));
  return mix(hair, step(h, .55 * len + .12), far);
}
#endif
Surface look(vec3 P, vec3 N){
  float layer = vM, ao = vC.a; vec3 tint = vC.rgb * 2.; Surface q;
#ifdef BREAK
  /* the inside of a barrel is dark as long as it is an inside: lying open its staves are pale, split wood */ float open_ = smoothstep(0., .22, uBreak.x); tint *= 1. + .55 * open_ * (1. - ao); ao = mix(ao, max(ao, .84), open_);
#endif
  vec3 n1 = vec3(sn3(P * 13.), sn3(P * 3.1 + 7.), sn3(P * 6.3 + 19.)), n2 = vec3(sn3(P * 2.2 + 3.), sn3(P * 1.1 + 11.), sn3(P * .63 + 5.));
  float dist = distance(P, uEye);
  if (layer > 9.5) {
    if (layer < 10.5) {          // snow that has been lying: soft crumbs, blue in its hollows, light goes into it
      vec3 g = vec3(sn3(P * 7.), sn3(P * 7. + 17.), sn3(P * 7. + 31.)) - .5, f = dist < 9. ? vec3(sn3(P * 34.), sn3(P * 34. + 17.), sn3(P * 34. + 31.)) - .5 : vec3(0.);
      q = plain(FRESH * (.92 + .10 * n2.r) * mix(vec3(.86, .92, 1.), vec3(1.), smoothstep(.25, .85, ao)) * mix(1., .9, smoothstep(.62, .8, n1.b)), normalize(N + g * .34 + f * .26), .78); q.thin = .22; q.through = vec3(.62, .78, 1.05);
      q.color *= min(tint.r, 1.1); ao = sqrt(ao);
    } else if (layer < 11.5) {   // ice: clear and dark in the middle, milky in streaks
      float milk = smoothstep(.35, .8, sn3(P * vec3(31., 6., 31.)));
      q = plain(mix(vec3(.16, .24, .30), vec3(.55, .63, .70), milk) * min(tint, vec3(1.1)), normalize(N + (vec3(n1.r, n1.g, n1.b) - .5) * .35), mix(.06, .35, milk)); q.thin = .75; q.through = vec3(.7, .92, 1.15);
    } else if (layer < 12.5) {   // meat: dark red flesh, fat in seams, frost crystals
      float a = sn3(P * vec3(26., 9., 26.)), b = sn3(P * 70.), seam = smoothstep(.07, .02, abs(sn3(P * vec3(48., 11., 48.) + a * 2.) - .62)) * smoothstep(.3, .7, sn3(P * 14.));
      vec3 c = tint * mix(.30, .95, a) * vec3(1., .9, .92) * (.7 + .6 * sn3(P * vec3(120., 14., 120.))); c = mix(c, vec3(.36, .25, .17), seam * .7); c = mix(c, vec3(.55, .60, .66), smoothstep(.80, .92, b) * smoothstep(-.3, .8, N.y + n1.g - .4) * .45);
      q = plain(c, normalize(N + (vec3(a, b, n1.r) - .5) * .45), mix(.50, .72, seam)); q.wet = .08; q.thin = .3; q.through = vec3(1.4, .25, .12);
    } else if (layer < 13.5) {   // bone, horn, fat
      float g = sn3(P * 17.), pore = smoothstep(.72, .85, sn3(P * 90.));
      q = plain(vec3(.50, .44, .32) * tint * mix(.55, 1.1, smoothstep(.15, .75, g * .6 + n1.g * .4)) * (1. - .35 * pore), normalize(N + (vec3(n1.r, g, n1.b) - .5) * .3), .55);
    } else if (layer < 14.5) {   // the cut face of a log: rings, checks from the middle
      vec2 c = vU - .5 - floor(vU - .5 + .5); c = fract(vU) - .5; float r = length(c) + .025 * sn3(P * 9.), a = atan(c.y, c.x);
      float ring = smoothstep(.45, .95, sin(r * 92. + sn3(P * 5.) * 7.) * .5 + .5), check = smoothstep(.9, 1., sin(a * 5. + sn3(P * 3.) * 9. + r * 6.)) * smoothstep(.04, .2, r);
      vec3 col = vec3(.20, .145, .09) * tint * (1. - .24 * ring) * (1. - .75 * check) * (.6 + .8 * sn3(P * 24.)) * (1. - .3 * smoothstep(.3, .5, r));
      q = plain(col, normalize(N + (vec3(n1.r, n1.g, n1.b) - .5) * .35), .9);
    } else {                     // split fish: silver belly, scales
      float s = sn3(P * 110.); q = plain(vec3(.36, .31, .22) * tint * (.7 + .6 * s), normalize(N + (vec3(s, n1.g, n1.b) - .5) * .4), .32); q.wet = .2; q.thin = .35; q.through = vec3(1.4, .8, .35);
    }
  } else {
    vec2 u = vU; vec3 a = vec3(u, layer); vec4 c = texture(uWardC, a), m = texture(uWardN, a);
    if (layer < 1.5 && vX.r > .004) {
      vec2 bu = u * vec2(1., 1.15) + .37; vec4 bc = texture(uWardC, vec3(bu, 2.)), bm = texture(uWardN, vec3(bu, 2.));
      float e = vX.r + (n1.r - .5) * .55 + (n2.g - .5) * .35 + (dot(bc.rgb, vec3(1.7)) - .12) * .9, k = smoothstep(.47, .55, e), lip = smoothstep(.34, .47, e) * (1. - k);
      c.rgb = mix(c.rgb * (1. - .55 * lip), bc.rgb, k); m = mix(m, bm, k);
    }
    float fur = step(5.5, layer) * step(layer, 6.5), metal = step(7.5, layer) * step(layer, 8.5) * c.a;
    vec3 col = c.rgb * tint * (.80 + .40 * n2.b) * mix(.88, 1.10, n1.g);
    vec2 s = m.rg * 2. - 1.; q = plain(col, fur > .5 ? N : bent(P, N, u, s), m.b); ao *= mix(1., m.a, .85);
    if (layer > 2.5 && layer < 3.5) { q.thin = .15; q.through = vec3(1.2, .9, .4); }
    if (layer > 3.5 && layer < 4.5) { q.thin = .12; q.through = vec3(1.4, .6, .25); }
    if (layer > 4.5 && layer < 5.5) { q.thin = .55; q.through = vec3(1.5, .85, .4); }
    if (fur > .5) { float h = vX.r, clump = sn3(vec3(u * 28., 4.)); q.color = tint * vec3(.56, .50, .44) * (.30 + 1.25 * h) * (.65 + .7 * clump) * mix(.85, 1.15, n1.g); ao *= .55 + .45 * h; }
    if (fur > .5) { q.thin = .35; q.through = vec3(1.35, .95, .55); q.rough = .8; }
    if (metal > .01) q.color *= 1. - .45 * metal;   // the engine knows no metal: dark, and its gloss from the roughness
  }
  // soot near the fires, coals that glow
  float soot = vX.g; for (int i = 0; i < ${N_FIRE}; i++) { vec3 d = P - uFires[i].xyz; d.y *= .45; soot = max(soot, .35 * smoothstep(.9 * uFires[i].w, .15, length(d))); }
  if (layer < 9.5 || layer > 13.5) q.color = mix(q.color, vec3(.012, .010, .009), clamp(soot * (.55 + 1.1 * n1.r), 0., .93));
  if (vX.b > .004) { float a = sn3(P * 31. + vec3(0., uTime * .2, 0.)), beat = .8 + .2 * sin(uTime * 5.1 + P.x * 9.) * sin(uTime * 2.3 + P.z * 7.);
    q.color = mix(q.color, vec3(.012, .010, .009) + .16 * step(.6, sn3(P * 55.)), vX.b); q.glow += mix(vec3(1., .12, .012), vec3(1.4, .5, .08), smoothstep(.6, .85, a)) * smoothstep(.45, .75, a) * vX.b * beat * 3.; }
  float low = smoothstep(.55, .03, P.y - landHeight(P.xz) + (n1.g - .5) * .35);
  if (layer < 9.5) { q.color = mix(q.color, q.color * .45 + vec3(.012, .009, .006), low * .7); q.wet = max(q.wet, low * .35 * step(P.y - landHeight(P.xz), .3)); }
  q.ao = mix(ao, ao * ao, .5); q.color *= mix(.66, 1., ao);
  float roofed = 0.; for (int i = 0; i < ${N_ROOF}; i++) { vec4 b = uRoof[i]; if (P.x > b.x && P.z > b.y && P.x < b.z && P.z < b.w && P.y < uRoofH[i]) roofed = 1.; }
  if (uSnow.x > .5 && layer < 9.5 && roofed < .5) {
    // the weather: frost greys what stands, the storm from the north-west sticks on that side, what lies level keeps the snow
    float l = dot(q.color, vec3(.3, .6, .1)); q.color = mix(q.color, vec3(l) * vec3(.96, 1., 1.06) + .014, uSnow.z * .45 * smoothstep(.1, .7, ao));
    float fz = smoothstep(.62, .9, sn3(P * 19.) * .6 + n2.g * .4) * smoothstep(.3, .9, ao); q.color = mix(q.color, vec3(.45, .50, .58), fz * .25); q.rough = mix(q.rough, .42, fz * .5);
    if (layer > 5.5 && layer < 6.5) { whiten(q, P, N, smoothstep(.75, 1.25, N.y + (n1.g - .5) * .9 + (n2.r - .5) * .7) * .75); return q; }
    float lies = snowLies(P, vec3(N.x * .3, N.y, N.z * .3), layer > 3.5 && layer < 5.5 ? .05 : .22) * smoothstep(.05, .35, ao);
    float side = dot(N, normalize(vec3(-.72, .1, -.68))) * (1. - abs(N.y)) + (n1.g - .5) * .9 + (n2.r - .5) * 1.1;
    float warm = 0.; for (int i = 0; i < ${N_FIRE}; i++) warm = max(warm, step(.5, uFires[i].w) * (1. - smoothstep(.9 * uFires[i].w, 1.5 * uFires[i].w, length(P - uFires[i].xyz))));
    whiten(q, P, N, max(lies, smoothstep(1.08, 1.5, side) * .45) * (1. - warm) * (1. - vX.b));
    { // frozen snow clings to the feet of what stands in it, in a torn collar, thicker to windward
      float foot = P.y - landHeight(P.xz) + digRaw(P.xz).r; if (foot < .5) { float up_ = .025 + .20 * n1.g * n1.g + .16 * max(0., dot(N, normalize(vec3(-.72, 0., -.68)))) * n2.r + .05 * (sn3(P * 31.) - .5); float k_ = smoothstep(up_ + .025, up_ - .035, foot) * (1. - .85 * smoothstep(.25, .7, winterAt(P.xz).g)) * step(abs(N.y), .8); whiten(q, P, N, k_); q.ao = mix(q.ao, max(q.ao, .85), k_); } } }
  return q; }`
  const pose = () => ({ value: new THREE.Vector4(CX, 0, CZ, 0) })
  const spec = (name: string, extra: { cut?: boolean; early?: boolean; defines?: string[]; uniforms?: Record<string, THREE.IUniform> }) => surface({ name, thin: true, vertex, fragment, side: THREE.DoubleSide, cut: extra.cut, early: extra.early, defines: extra.defines, uniforms: { uWardC, uWardN, uFires, uRoof, uRoofH, uPose: pose(), ...extra.uniforms } })
  const solid = spec('ward', { early: true }), furred = spec('ward fur', { cut: true, early: true })

  const geometry = (name: string, breaks: boolean) => {
    const p = bin.part<Float32Array>(name + '.p').slice(), a = bin.part<Int16Array>(name + '.a'), g = new THREE.BufferGeometry
    const seen = new Map<number, number>(); for (let i = 0; i < a.length / 2; i++) { const key = (a[i * 2] + 32768) * 65536 + a[i * 2 + 1] + 32768; let y = seen.get(key); if (y === undefined) { y = ground(CX + a[i * 2] / 100, CZ + a[i * 2 + 1] / 100); /* in even steps: otherwise the corners of a broken piece round differently and thin cracks open */ if (name.startsWith('b_')) y = Math.round(y * 512) / 512; seen.set(key, y) } p[i * 3 + 1] += y }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3))
    g.setAttribute('normal', new THREE.BufferAttribute(bin.part<Int8Array>(name + '.n'), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(bin.part<Float32Array>(name + '.u'), 2))
    g.setAttribute('col', new THREE.BufferAttribute(bin.part<Uint8Array>(name + '.c'), 4, true)); g.setAttribute('ext', new THREE.BufferAttribute(bin.part<Uint8Array>(name + '.x'), 4, true))
    if (breaks) { const q = bin.part<Float32Array>(name + '.q').slice(); for (let i = 0; i < q.length / 3; i++) q[i * 3 + 1] += p[i * 3 + 1] - bin.part<Float32Array>(name + '.p')[i * 3 + 1]; g.setAttribute('piece', new THREE.BufferAttribute(q, 3)) }
    g.setIndex(new THREE.BufferAttribute(bin.part<Uint32Array>(name + '.i'), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
    return g
  }
  const near: THREE.Mesh[] = [], far: THREE.Mesh[] = []
  const clothSpec = spec('ward cloth', { defines: ['CLOTH'], uniforms: cloths.uniforms }), add = (list: THREE.Mesh[], name: string, s: Surfaced, where: Where[], order: number, breaks = false) => { if (after) { const soft_ = name === 'homes' || name === 'yard', m = ctx.frame.add('ward', stub(), s, where, order), c = soft_ ? ctx.frame.add('ward', stub(), clothSpec, ['main', 'cast'], order) : []; list.push(...c, ...m); todo.push(() => { const g = geometry(name, breaks); if (c.length) { const soft = cloths.split(g, bin.part<Float32Array>(name + '.p'), CX, CZ); if (soft) for (const x of c) x.geometry = soft } for (const x of m) x.geometry = g }); return } const g = geometry(name, breaks); if (name === 'homes' || name === 'yard') { const soft = cloths.split(g, bin.part<Float32Array>(name + '.p'), CX, CZ); if (soft) list.push(...ctx.frame.add('ward', soft, clothSpec, ['main', 'cast'], order)) } list.push(...ctx.frame.add('ward', g, s, where, order)) }
  let order = 1; for (const n of ['wall', 'hall', 'works', 'homes', 'yard']) add(near, n, solid, ['depth', 'main', 'cast'], order++)
  add(near, 'fur', furred, ['depth', 'main', 'cast'], order++)

  const breakable: (Break & { u: THREE.Vector4; at: number })[] = meta.breakable.map(b => {
    const u = new THREE.Vector4(-1, 0, 0, 0), y = ground(b.x, b.z), uBreak = { value: u }, uAt = { value: new THREE.Vector3(b.x, y, b.z) }
    add(near, 'b_' + b.name, spec('ward break ' + b.name, { defines: ['BREAK'], uniforms: { uBreak, uAt } }), ['main', 'cast'], order++, true)
    const o = { name: b.name, kind: b.kind, x: b.x, y, z: b.z, broken: false, solids: b.solids, u, at: 0,
      hit(dx: number, dz: number, speed = 3) { if (o.broken) return; o.broken = true; o.at = ctx.time; const l = Math.hypot(dx, dz) || 1; u.set(0, dx / l * speed * .6, dz / l * speed * .6, y) },
      reset() { o.broken = false; u.x = -1 } }
    return o
  })
  add(far, 'far', solid, ['depth', 'main', 'cast'], order++)

  const places = Object.fromEntries(Object.entries(meta.places).map(([k, v]) => [k, { ...v, y: ground(v.x, v.z) + v.y }]))
  /* whoever asks the fort what is solid gets the ward too */ void ctx.ready('fort').then(s => { const f = s?.api as { solids(): Solid[] } | undefined; if (!f) return; const own = f.solids.bind(f); let at = -9, all: Solid[] = []; f.solids = () => { if (Math.abs(ctx.time - at) > .08) { at = ctx.time; all = own().concat(api.solids()) } return all } })
  /* the exact outlines of all this */ void hard(ctx.load); { const moving = new Set<Solid>(meta.breakable.flatMap(b => b.solids)); const was = HARD.loose; HARD.loose = s => moving.has(s) || was(s) }
  const api: WardApi = { solids: () => meta.solids.concat(...breakable.filter(b => !b.broken).map(b => b.solids)), places, breakable, roofs: meta.roofs, fires: meta.fires.map(f => ({ ...f, y: ground(f.x, f.z) + f.y })) }
  ;(card as unknown as { bytes: number }).bytes && console.debug('ward pictures MB', (card.bytes / 1e6).toFixed(1))

  const depthOf = (m: THREE.Mesh) => m.name.endsWith('depth')
  const show = (distant: boolean) => { for (const [list, on] of [[near, !distant], [far, distant]] as const) for (const m of list) m.visible = on && (!depthOf(m) || ctx.quality.depth) }
  show(false)
  return {
    api,
    update(dt: number) { cloths.update(dt); for (const b of breakable) if (b.broken) b.u.x = Math.min(8, ctx.time - b.at) },
    prepare(pass: Pass) { show(pass.kind === 'shadowAll' || Math.hypot(pass.eye.x - MIDDLE.x, pass.eye.z - MIDDLE.z) - MIDDLE.r > 35 * ctx.quality.detail) },
  }
}
