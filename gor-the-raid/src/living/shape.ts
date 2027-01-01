import { KINDS, type KindName } from '../behave/table'
/* M1. What a body looks like from above. Measured on the skins of public/data/animals: those of Tyrannosaurus and Edmontosaurus while Astra's bodies stand and walk (out/necks.mjs), the others in their rest pose.
   Point 0 is the root of the body as Astra moves it: the hip, but for Triceratops .9 m before it. */
export type Line = [ahead: number, half: number][]
export interface Shape { /** from snout to tail */ line: Line; /** the stiff part: chest to thick tail. Neck and thin tail bend round a trunk */ front: number; back: number; /** where the mouth is when it eats or drinks */ mouth: number }
const EDMONTO: Line = [[5.1, .15], [4.6, .28], [3.4, .28], [2.7, .7], [1.8, .8], [1, .95], [.4, 1.1], [-.4, 1.08], [-1.1, .6], [-1.8, .42], [-3, .32], [-4.4, .32], [-5.8, .25]], TRIKE: Line = [[3.3, .3], [2.7, .44], [2, .7], [1.5, .8], [1, .92], [.3, .9], [-.5, .91], [-1.1, .84], [-1.6, .57], [-2.2, .34], [-2.9, .16], [-3.6, .06]]
const REX: Line = [[5.1, .2], [4.4, .48], [3.6, .58], [2.6, .82], [1.8, .97], [1.1, 1.2], [.2, 1.22], [-.5, 1.05], [-1.2, .8], [-2, .55], [-3.2, .48], [-4.6, .42], [-6.2, .3]], ANKYLO: Line = [[3.2, .2], [2.6, .48], [2, .8], [1.3, 1.02], [.4, 1], [-.3, .88], [-1, .52], [-1.8, .36], [-2.7, .22], [-3.6, .25]]
const small = (l: Line, k: number): Line => l.map(([u, r]) => [u * k, r * k])
const KNOWN: Record<string, Shape> = {
  trex: { line: REX, front: 2.6, back: 2.6, mouth: 4.6 }, edmonto: { line: EDMONTO, front: 2.7, back: 2.2, mouth: 4.5 }, edmonto_young: { line: small(EDMONTO, .462), front: 1.25, back: 1.02, mouth: 2.08 },
  trike: { line: TRIKE, front: 2.6, back: 1.7, mouth: 2.35 }, trike_young: { line: small(TRIKE, .632), front: 1.64, back: 1.07, mouth: 1.41 }, ankylo: { line: ANKYLO, front: 2.2, back: 1.6, mouth: 2.9 } }
/** no skin yet: drawn from length and width in the table */
const plain = (kind: string): Shape => { const k = KINDS[kind as KindName], w = k.wide.v; return { line: [[k.snout, w * .3], [k.front + (k.snout - k.front) * .3, w * .45], [k.front * .8, w * .85], [0, w], [-k.tail * .2, w * .7], [-k.tail * .45, w * .35], [-k.tail, w * .15]], front: k.front, back: k.tail * .4, mouth: k.snout } }
const ALL = new Map<string, Shape>()
export function shape(kind: string): Shape { let s = ALL.get(kind); if (!s) ALL.set(kind, s = KNOWN[kind] ?? plain(kind)); return s }
/** circles along the body, so close together that nothing slips between them */
const DOTS = new Map<string, Line>()
export function dots(kind: string): Line { let d = DOTS.get(kind); if (!d) { const l = shape(kind).line, end = l[l.length - 1][0], n = l[0][0] - end; d = []; for (let u = l[0][0]; u > end; u -= Math.max(n * .045, half(l, u) * .8)) d.push([u, half(l, u)]); d.push(l[l.length - 1]); DOTS.set(kind, d) } return d }
export const widest = (kind: string) => shape(kind).line.reduce((m, q) => Math.max(m, q[1]), 0)
/** half width this many metres before (+) or behind (-) the root */
export function half(l: Line, u: number) { if (u >= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (u >= l[i][0]) { const [a, p] = l[i - 1], [b, q] = l[i]; return q + (p - q) * (u - b) / (a - b) } return l[l.length - 1][1] }
