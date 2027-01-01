import type { Birth } from './mind'
import { SITE, towards, way, type XZ } from '../core/site'
/* W11. Who lives where. The names of the herd are those of src/animals/herd.ts (W10). s = metres on the road, the first one furthest on; side = metres to the right of its middle.
   KNOWN: grown and young together (bone beds of all ages). GUESS: one behind the other on a road, as large plant eaters walk today */
export const HERD: (Omit<Birth, 'way'> & { way: 'road' })[] = [
  { id: 'edmonto1', kind: 'edmonto', task: 'road', way: 'road', s: 58, side: .9, herd: 'edmonto', seed: .13 }, { id: 'edmonto2', kind: 'edmonto', size: .94, task: 'road', way: 'road', s: 44, side: -.3, herd: 'edmonto', seed: .57 },
  { id: 'edmonto3', kind: 'edmonto_young', task: 'road', way: 'road', s: 44.4, side: 1.6, herd: 'edmonto', mother: 'edmonto2', seed: .31 }, { id: 'edmonto4', kind: 'edmonto', size: .97, task: 'road', way: 'road', s: 29, side: .7, herd: 'edmonto', seed: .83 }]
/** the others, by station, after docs/LIFE.md (decided 24 Dec 02:15) and docs/fauna/WHO.md. from, to = metres of the visitor's way between which the body has to be loaded.
    Places are from the plan: free of trunks, over 20 m from the way, seen from it (share of the lines of sight in `seen`). Grown Triceratops have no herd: found alone. x, z of the walk */
export interface Placed extends Birth { stations: number[]; from: number; to: number; seen: number }
/** single animals: places of the land itself (data/world/site.json) */ const single = (id: string, aside: number): { x: number; z: number; turn: number; from: number; to: number } => { const p = SITE.places[id], at = p?.at ?? p?.to ?? [0, 0] as XZ, [a, b] = p?.seen ?? [0, 0]; return { x: at[0], z: at[1], turn: p?.turn ?? towards(way((a + b) / 2), at) - aside, from: a - 25, to: b + 8 } }
const bar = { stations: [1, 15], from: 0, to: 55, seen: 1 }
export const PLACED: Placed[] = [
  // names and places 5 to 8 are those of src/animals/herd.ts
  { id: 'edmonto5', kind: 'edmonto', size: .95, task: 'drink', x: 18.8, z: -33, turn: 2.88, herd: 'bar', seed: .21, ...bar }, { id: 'edmonto6', kind: 'edmonto', size: .98, task: 'rest', x: -14.4, z: -45.5, turn: -.8, herd: 'bar', seed: .71, ...bar }, { id: 'edmonto7', kind: 'edmonto_young', task: 'rest', x: -10.1, z: -37.8, turn: -1.74, herd: 'bar', mother: 'edmonto6', seed: .44, ...bar }, { id: 'edmonto8', kind: 'edmonto', task: 'drink', x: -29.1, z: -53.8, turn: -1.49, herd: 'bar', seed: .93, ...bar },
  { id: 'edmonto9', kind: 'edmonto', size: .9, task: 'drink', x: 5, z: -44, turn: 2.2, herd: 'bar', seed: .35, ...bar }, { id: 'edmonto10', kind: 'edmonto', size: .97, task: 'rest', x: -2, z: -56, turn: .6, herd: 'bar', seed: .62, ...bar },
  { id: 'trike1', kind: 'trike', task: 'drink', x: 40, z: -27.9, turn: 1.9, seed: .5, ...bar }, { id: 'trike2', kind: 'trike_young', task: 'eat', x: 33, z: -55, turn: 1, herd: 'young trikes', seed: .27, ...bar }, { id: 'trike3', kind: 'trike_young', size: .9, task: 'eat', x: 36.4, z: -57, turn: 1.6, herd: 'young trikes', seed: .8, ...bar },
  { id: 'trike4', kind: 'trike', size: .96, task: 'eat', ...single('trike_single_1', .75), seed: .12, stations: [6], seen: .8 }, { id: 'trike5', kind: 'trike', size: 1.03, task: 'eat', ...single('trike_single_2', -1.05), seed: .66, stations: [12], seen: .25 }]
/** one rare guest per walk, by lot; only that body is loaded. At the edge of the dry rise, 45 to 34 m from the way */
export const GUESTS: Placed[] = (['ankylo', 'pachy'] as const).map(kind => ({ id: 'guest', kind, task: 'eat', ...single('guest', 0), seed: .5, stations: [13], seen: .95 }))
/** lot 0..1: the same number gives the same guest */ export const guest = (lot: number): Placed => GUESTS[Math.min(1, Math.floor(lot * 2))]
