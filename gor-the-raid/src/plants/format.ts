import type { Bin, Loader, When } from '../core/types'
/* PACKED PLANTS, version 1. Written by scripts/pack (W2), drawn by src/plants (W3). Both may change this file: say so in the list at the end of this comment.

FILES in public/data (use them only if load.has(...) says so)
  plants/list.json          all plants there are: ListEntry[] (small, load first: tells how many layers your picture arrays need)
  plants/<id>.bin/.json     shapes of all variants; readPlant() below unpacks them. Twigs travel as points + 4 modules and are put together here, that is why a tree of 100,000 triangles is a small file.
  plants/<id>_leaf_C|N      leaf sheet. left half = upper sides, right half = undersides at u + .5.     1024 x 1024 (key plants) or 512 x 512, see list.json
  plants/<id>_card_C|N      photographed twigs, clusters, fronds, whole small plants. EVERY plant 512 x 512, so all fit in one picture array. Same rule: right half = seen from behind, u + .5
  plants/<id>_far_C|N       only for variants of type tree and thin: 1024 x 256 per row, 8 views side by side (0, 45, .. 315 degrees)
  plants/bark_<name>_C|N    1024 x 2048 at most (all the same size), repeats both ways, 0.5 m x 1 m
  plants/flowers_C|N        one common sheet for flowers, fruit, fungi
  _C: sRGB colour, A = cut-out (bark: height).  _N: linear. R G = normal, B = roughness when dry, A = leaf: how much light comes through, bark: cavity.   far_N: B = shade (0 deep inside .. 1 open) instead of roughness.
  Pictures come with flipY = false: v = 0 is the TOP row. uv below is already right for that. Green = up in the picture, so  N = normalize(T * n.x + B * n.y + Ng * n.z)  with T = dP/du, B = -dP/dv.

ONE POINT = 20 bytes in 4 columns (three.js cannot mix types in one interleaved buffer)
  position i16 x 4   x y z: times variant.size / 32767 = metres, foot of the plant = 0. y up, already turned.   w: WHAT the triangle is, a whole number: 0 leaf sheet, 1 bark, 2 flower sheet, 3 card sheet. (Not normalised: use it as int or divide.)
  normal   i8  x 4   x y z: normalised.   w: sway 0..127 = 0..1 (0 trunk foot, .9 leaf tip)
  uv       u16 x 2   normalised 0..1; for bark (what = 1) times BARK_UV
  extra    u8  x 4   normalised:  x = in, y = out, z = shade (.25 deep in the crown .. 1 open), w = leafid (bark: 0 thick bark .. 1 young twig: mix to plant.twig colour)

WOOD, a fifth column (24 Dec, 07:40): <shape>.w, u8 x 2 per point, only in shapes that hold bark and come from a toolkit that knows it (b.has(name + '.w') false: then all 0). 22 bytes per point there. dead.ts draws it, `woody` puts it into free bits of the other columns, so the card needs no fifth attribute.
  byte 1 = low + 16 * bare.   bare 0..7: 0 bark, bare wood 1 fresh cream (torn a few days ago), 2 fungus tan, 3 weathered wood (dark and damp: low 15), 4 a painted picture of its own (floor life; root plate and path roots), read as it is, 5 the warm wood just under the bark, 6 rot, 7 old bark that still hangs on dead wood. It is the same in all three corners of a triangle (points on the border are doubled).
  bare 0: byte 0 = age of the bark, 0 thin and young .. 255 old, low on a thick trunk; low = root 0..15, 0 trunk .. 15 a root (brown, fibrous, no plates). The age also stands in the 4th byte of extra: up to .35 it is .35 * (1 - age), above that young twig as before.
  bare 1..7: byte 0 = colour, 0 warm brown .. 128 as the picture .. 255 silver grey; low = damp 0..15; 4th byte of extra = moss. All run smoothly and are the values of the film version. Kind 4: byte 0 = brightness, 136 as the picture, 255 x 1.875; low = quarter: bark_giantplate and bark_root_path are 1024 x 2048 in four layers, bark_<n>, <n>_1, <n>_2, <n>_3, always next to each other in list.json barks; no moss. Pictures: bark_freshwood for 1 and 2, bark_deadwood for 3 and 5, bark_rot for 6, the plant's own bark for 0, 4 and 7, bark_moss, same uv; no moss of the shader on 1..7.
  Leaf points in the same shape have 0 in both.

CHANGE OF DETAIL, one rule for everything (leaves, wood, cards):   DRAW THE POINT IF  in < hi  &&  out >= lo
  stage 0: lo = f0, hi = 2.   stage 1: lo = f1, hi = f0 >= 1 ? 2 : f0.   stage 2: lo = f2 (0 if a far picture follows), hi = f1 >= 1 ? 2 : f1.      f0, f1, f2 run 0..1 around variant.reach[0..2], as in the stand-in.
  Twigs: in = out = dice. Twig cards: in = dice of the twig, out = dice of the cluster that will replace them, so a cluster appears at the moment its own twigs go. Wood: in = 0 or 1, out = 1, so it is never drawn twice; thin branches which the next stage lacks have a random out and vanish one by one.
  All corners of a triangle have the same in and out. Triangles are sorted by out, largest first: triangles that are drawn for a given lo are always the first countFor(shape, lo) index values.

SOLID and CUT are separate because cut-out needs another shader: solid = real leaves + wood (what 0, 1), cut = needles, flowers, cards (what 0, 2, 3). Either may be null. Leaves and cards are to be seen from both sides, wood only from outside (its back is never seen, DoubleSide does no harm).
For few draw calls: all shapes of all plants have the same columns, so they can lie one behind the other in one big buffer (add the start to the index), pictures in arrays (leaf 1024, leaf 512, card 512, bark), layer number and tints per kind in a small data picture.

NEAR (CHANGE of 24 Dec in PLANT_FORMAT.md), optional in the file, W3 draws it as soon as it is there:
  <id>.json  near: 4 entries like modules (solid, cut, size), from M_<id>_0..3_near. Entry q is the SAME twig as modules[q]: same origin, same axes, same length at scale 1, leaves at the same places, so one twig point fits both.
  <id>.json  variants[..].near: { solid, cut } names of parts like a stage, size = variant.size, from <name>_near. Only for plants without modules. in = 0, out = 1.
  Columns as everywhere. SWAY MUST NOT JUMP: where a stalk sits on a twig (or a leaf blade on its stalk) both points have the same sway. The wind moves a point by its place and its sway only, so what touches stays together.
  Drawn up to 3 to 4 m, each twig by itself by its dice; beyond that the twig from modules.

WHAT THE PACKER PROMISES (24 Dec, tested on the finished files by scripts/pack/verify.py): plants with leaves in the air are refused, they are not in list.json. Every twig foot lies inside the packed wood of stage 0 (0 mm outside), 16 bit moves a point by at most .7 mm in the tallest tree and .02 mm in twigs and herbs. So keep twig points as floats (.at) and add them in the shader.
  Wood of stage 0 below 4.5 m has 6 to 16 sides, so it also serves the near stage.
  LEAF AREA (24 Dec, 02:40): stage 0 of trees may have a `cut` part next to its twigs: cards of twigs higher than 6 m, behind the real leaves (the light twigs carry only a fifth to half of the leaves). Draw it as you already do, in the
  same CUT call, with the same rule; it needs no new draw call. In stage 1 and 2 `cut` as before; stage 2 may hold a second, crossed card for the leafiest groups. <id>.json leaf_m2 = square metres of leaves per variant: planting table, film, stages 0, 1, 2.
WHOLE BODIES (type log: log, stump, rootpiece, giant): three complete bodies that change at once (in 0 / .5, out .5), no leaf sheet (leaf = 0 in list.json, no _leaf and _card pictures), bark deadwood. For them the 4th byte of extra is MOSS 0..1 instead of young twig; json twig is already the mean colour of moss, so the mix with the twig colour looks right without any change. Nicer: mix to the bark picture 'moss' (= ground_4 of the ground, 512 x 1024 for 2 x 2 m, uv of UVGround), which the moss cushions use as their bark.
FUNGI: P_fungi_clump_1 and _3 are shelves that grow out of WOOD: the wood is at z > 0 (browser), they must lie against a trunk. _2 stands on the ground.
CARDS SEEN ALONG THEIR EDGE, wish to W3: CUTOUT cut() lifts the outline by the LARGER derivative, so a card seen from the side turns into a full smeared line (visible under every crown). Tried in the packer's copy, please take it over:
  walk-team/W2-packer/src/plants/shade.ts, cut(), the line `if (vK.y == 3)`: cosine between card and eye from the derivatives, fades from .34 to .10, lift by the area. Pictures out/look/w2_below_erlingdorfia.jpg.
PLACES (24 Dec, 02:55): world/places.bin has two new bytes per place. mirror: 1 = the model is flipped in its own x before size, lean and turn (B8 counts on it, plants AND loose pieces).
  one: number of the individual, 0..23, never the same for two of one kind closer than 8 m: take it as the seed of the individual life (limbs left out, height, twist), then no twins stand side by side. Lean is already 0 to 12 degrees
  in the places. From nr places.json.plants on: loose pieces (branches, sticks, bark, wrack), only kinds that are packed. land.json: flood (mud line on trunks), soft + churn (half-metre grid, 8 bit), maskC (kinds of litter).
LITTER: plants/litter has one variant per dead leaf, twig, cone (type 'litter', only stage 0, never in places): for the ground, W4.
LEAFID: colour from leaf to leaf as in the film: r1 r2 r3 random from leafid and dice, brightness x (.8 + .4 r2), saturation x (.86 + .26 r1), hue a little. In card and far pictures (what = 3) it is ALREADY in the picture. Light coming through a leaf takes the colour of the UPPER side (u without + .5), and where A of _N is 0 (ribs, stalks) nothing comes through and no front light is lost.

OPEN (24 Dec 00:25, please answer here):
 1 settled 24 Dec 00:55, see NEAR above.
 2 W2: pictures are WebP, so about 4 bytes per pixel on the card. If memory gets tight I can write a small GPU step that squeezes them to BC7 / ETC2 when loading.
 3 W2: normals of cards are the plain normal of the card. If clusters look flat I bend them outwards. Tell me what you see.
 4 W3: anything missing for one draw call per stage?
*/
export const VERSION = 1, BARK_UV = 64
export const LEAF = 0, BARK = 1, FLOWER = 2, CARD = 3
export type PlantType = 'tree' | 'thin' | 'young' | 'shrub' | 'herb' | 'clump' | 'raft' | 'vine' | 'log' | 'litter'
export interface ListEntry { id: string; /** twigs (of the 4) that hang only high in the crown: pictures at every distance */ crown?: number[]; /** side of the leaf sheet, 0 = none */ leaf: number; bark: string | null; /** rows of <id>_far, 0 = no far picture */ far: number; /** one file can hold trees, thin and young trees of the same species: type and distances belong to the variant */ variants: { /** as in places.kinds */ name: string; type: PlantType; reach: [number, number, number]; far: boolean; height: number; /** per stage */ triangles: number[] }[] }
export interface List { version: number; plants: ListEntry[]; /** order = layer */ barks: string[]; flowers: boolean; /** side of the pictures */ sizes: { card: number; far: [number, number]; bark: [number, number] } }
export interface Shape { points: number; triangles: number; position: Int16Array; normal: Int8Array; uv: Uint16Array; extra: Uint8Array; index: Uint32Array; /** [k] = how many index values belong to triangles with out >= k / 255 */ from: Uint32Array }
export interface Stage { solid: Shape | null; cut: Shape | null }
export interface Variant {
  /** P_katsura_tree_1 */ name: string; type: PlantType; /** m: change of detail 0 to 1, 1 to 2, 2 to far picture or nothing */ reach: [number, number, number]
  /** metres that 32767 stands for: put size x plant size into the instance */ size: number
  /** highest point; largest distance from the middle axis */ height: number; radius: number
  /** 0 near, 1 cards, 2 clusters (may be missing for the smallest plants) */ stages: Stage[]
  /** names of parts: whole plant for less than 4 m, see NEAR */ near?: { solid: string | null; cut: string | null } | null
  /** picture for beyond reach[2]: row in <id>_far, the upright board goes from low to high and is width wide (m). View q was taken from the direction (sin a, 0, cos a), a = q x 45 degrees */ /** share of its twigs that are surplus for the near body (B1, 24 Dec; twigs.card = 1). They have the smallest dice, all below this number, and are pictures from 4 to 6 m on, each at its own distance; without the pictures the plant would be bare */ card?: number; far: { row: number; width: number; low: number; high: number; /** views in one row, 8 if not given. 4: a wide crown takes two rows, else a point of its picture is 26 x 13 cm and the crown consists of dashes */ views?: number } | null
}
export interface Plant { id: string; /** tint of light through the leaf, linear */ through: [number, number, number]; /** colour of young twigs, linear */ twig: [number, number, number]; bark: string | null; variants: Variant[]; labels: Record<string, string> }

export const readList = (load: Loader): Promise<List | null> => load.has('plants/list.json') ? load.json<List>('plants/list.json', 'first') : Promise.resolve(null)
/** the first so many index values are all triangles with out >= lo */
export const countFor = (s: Shape, lo: number) => s.from[Math.min(255, Math.max(0, Math.ceil(lo * 255)))]
/** stages: which ones to put together, e.g. [1, 2] while the plant is far away (stage 0 is the big one) */
export async function readPlant(load: Loader, id: string, when: When = 'soon', stages = [0, 1, 2], wood = false): Promise<Plant> {
  const b = await load.bin(`plants/${id}`, when), j = b.json; if (j.version !== VERSION) throw new Error(`plants/${id}: version ${j.version}, this program reads ${VERSION}`)
  const mods: (Part | null)[][] = (j.modules as { solid: string | null; cut: string | null; size: number }[]).map(m => [part(b, m.solid, m.size, wood), part(b, m.cut, m.size)])
  // in slices of 12 ms: a whole kind at once was a standstill of .1 to .25 s for somebody who is already walking (N1)
  let t = performance.now(); const rest = async () => { if (performance.now() - t > 12) { await new Promise(r => setTimeout(r)); t = performance.now() } }, variants: Variant[] = []
  for (const v of j.variants) { const made: Stage[] = []; for (const [l, s] of (v.stages as any[]).entries()) { if (!stages.includes(l)) { made.push({ solid: null, cut: null }); continue } await rest(); const tw = s.twigs ? twigs(b, s.twigs, s.out, s.base) : null, solid = join(part(b, s.solid, v.size, wood), tw, mods.map(m => m[0]), v.size); await rest()
    made.push({ solid, cut: join(part(b, s.cut, v.size), tw, mods.map(m => m[1]), v.size) }) } variants.push({ ...v, stages: made }) }
  return { ...j, variants }
}
interface Part { size: number; p: Int16Array; n: Int8Array; u: Uint16Array; e: Uint8Array; i: Uint16Array | Uint32Array }
interface Twigs { n: number; at: Float32Array; rot: Int16Array; scale: Float32Array; /** module, dice, shade, sway at its foot */ b: Uint8Array; /** 'out' of the twig when it is not its dice (stage 1) */ out: Uint8Array | null; /** first module: 0 real leaves, 4 cards */ base: number }
/** WOOD, for a shader that masks these bits (last argument of readPlant; dead.ts takes them apart): position.w gets the kind 0..7 in bits 8..10 and root or damp 0..15 in bits 11..14; for bare wood the 4th byte of extra becomes moss (upper 4 bits) and colour (lower 4) */
export function woody(b: Bin, name: string): { p: Int16Array; e: Uint8Array } {
  let p = b.part<Int16Array>(name + '.p'), e = b.part<Uint8Array>(name + '.e'); if (!b.has(name + '.w')) return { p, e }
  const w = b.part<Uint8Array>(name + '.w'); p = p.slice(); e = e.slice()
  for (let i = 0; i < p.length / 4; i++) if ((p[i * 4 + 3] & 3) === BARK) { const k = w[i * 2 + 1] >> 4; p[i * 4 + 3] |= k << 8 | (w[i * 2 + 1] & 15) << 11; if (k) e[i * 4 + 3] = Math.round(e[i * 4 + 3] / 17) << 4 | Math.round(w[i * 2] / 17) }
  return { p, e }
}
const part = (b: Bin, name: string | null | undefined, size: number, wood = false): Part | null => name ? { size, ...(wood ? woody(b, name) : { p: b.part<Int16Array>(name + '.p'), e: b.part<Uint8Array>(name + '.e') }), n: b.part(name + '.n'), u: b.part(name + '.u'), i: b.part(name + '.i') } : null
const twigs = (b: Bin, name: string, out?: string, base = 0): Twigs => { const at = b.part<Float32Array>(name + '.at'); return { n: at.length / 3, at, rot: b.part(name + '.rot'), scale: b.part(name + '.scale'), b: b.part(name + '.b'), out: out ? b.part(out) : null, base } }
/** finished points + modules set onto the twig points, sorted by out */
/** 16 bit must never run over: a point beyond size would jump to the other side of the plant */ const clip = (v: number) => Math.max(-32767, Math.min(32767, Math.round(v)))
function join(a: Part | null, t: Twigs | null, mods: (Part | null)[], size: number): Shape | null {
  let np = a ? a.p.length / 4 : 0, ni = a ? a.i.length : 0; if (t) for (let k = 0; k < t.n; k++) { const m = mods[t.base + (t.b[k * 4] & 3)]; if (m) { np += m.p.length / 4; ni += m.i.length } } if (!ni) return null
  const P = new Int16Array(np * 4), N = new Int8Array(np * 4), U = new Uint16Array(np * 2), E = new Uint8Array(np * 4), I = new Uint32Array(ni); let p = 0, i = 0
  if (a) { P.set(a.p); N.set(a.n); U.set(a.u); E.set(a.e); I.set(a.i); p = a.p.length / 4; i = a.i.length }
  if (t) for (let k = 0; k < t.n; k++) { const m = mods[t.base + (t.b[k * 4] & 3)]; if (!m) continue
    const c = m.p.length / 4, s = t.scale[k] * m.size / size, x = t.rot[k * 4] / 32767, y = t.rot[k * 4 + 1] / 32767, z = t.rot[k * 4 + 2] / 32767, w = t.rot[k * 4 + 3] / 32767, ox = t.at[k * 3] / size * 32767, oy = t.at[k * 3 + 1] / size * 32767, oz = t.at[k * 3 + 2] / size * 32767, dice = t.b[k * 4 + 1], shade = t.b[k * 4 + 2], foot = t.b[k * 4 + 3] / 255
    const m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y - z * w), m2 = 2 * (x * z + y * w), m3 = 2 * (x * y + z * w), m4 = 1 - 2 * (x * x + z * z), m5 = 2 * (y * z - x * w), m6 = 2 * (x * z - y * w), m7 = 2 * (y * z + x * w), m8 = 1 - 2 * (x * x + y * y)
    for (let q = 0; q < c; q++) { const o = (p + q) * 4, r = q * 4, X = m.p[r], Y = m.p[r + 1], Z = m.p[r + 2], A = m.n[r], B = m.n[r + 1], C = m.n[r + 2]
      P[o] = clip(ox + s * (m0 * X + m1 * Y + m2 * Z)); P[o + 1] = clip(oy + s * (m3 * X + m4 * Y + m5 * Z)); P[o + 2] = clip(oz + s * (m6 * X + m7 * Y + m8 * Z)); P[o + 3] = m.p[r + 3]
      N[o] = Math.round(m0 * A + m1 * B + m2 * C); N[o + 1] = Math.round(m3 * A + m4 * B + m5 * C); N[o + 2] = Math.round(m6 * A + m7 * B + m8 * C); N[o + 3] = Math.round(127 * (foot + (1 - foot) * .9 * m.n[r + 3] / 127))
      E[o] = dice; E[o + 1] = t.out ? t.out[k] : dice; E[o + 2] = shade; E[o + 3] = m.e[r + 3] }
    U.set(m.u, p * 2); for (let q = 0; q < m.i.length; q++) I[i + q] = p + m.i[q]; p += c; i += m.i.length }
  // sort whole triangles by out, largest first (counting sort, keeps the order inside one value)
  const from = new Uint32Array(256), n = ni / 3; for (let k = 0; k < n; k++) from[E[I[k * 3] * 4 + 1]] += 3; for (let k = 254; k >= 0; k--) from[k] += from[k + 1]
  const at = new Uint32Array(256); for (let k = 0; k < 255; k++) at[k] = from[k + 1]; const S = new Uint32Array(ni); for (let k = 0; k < n; k++) { const o = E[I[k * 3] * 4 + 1], d = at[o]; S[d] = I[k * 3]; S[d + 1] = I[k * 3 + 1]; S[d + 2] = I[k * 3 + 2]; at[o] = d + 3 }
  return { points: np, triangles: n, position: P, normal: N, uv: U, extra: E, index: S, from }
}
