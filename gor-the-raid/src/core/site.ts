import type { Loader } from './types'
/* The numbers that belong to this one land: stations, ways of the animals, places of single animals, lake, giant, chase. Made by scripts/next/site.py from parts/world, read from data/world/site.json by createWorld before any other system is loaded,
   so every system may use SITE already in its first line. A new land needs no new numbers in the code. x and z of the walk, turn 0 looks along -z, positive to the left. */
export type XZ = [number, number]
export interface Spot { at?: XZ; from?: XZ; to?: XZ; turn?: number; /** metres of the visitor's way between which it is seen */ seen?: [number, number]; far?: [number, number]; metre: number; off: number }
export interface Site {
  length: number; stations: { metre: number; name: string; at: XZ; look: XZ }[]; ways: { road?: XZ[]; swath?: XZ[]; nest?: XZ[]; /** the hunter's stroll along the lake */ lake?: XZ[] }; /** guest, trex_calm, trike_single_1, trike_single_2 */ places: Record<string, Spot>
  /** place of Astra's flight: x, z = shift + (cos t * x + sin t * z, -sin t * x + cos t * z), turn = own turn + t */ chase: { metre: number; visitor: XZ; shift: XZ; turn: number; hunter: XZ | null; /** who stands where when the scene begins (gap_sentry, gap_near, gap_lead, rush) */ cast: Record<string, { at: XZ; turn: number; size: number; end: XZ; /** the way it runs on when its film is over */ on?: XZ[] }>; /** the way the hunter walks off afterwards */ leave?: XZ[]; /** the roar after the chase (W10, docs/ROAR.md): the rush begins so many metres further back; curves [picture, picture, radians to the left] of the end of the rush, where he gives up and turns round, and of the walk after the roar; the way off from there */ roar?: { back: number; rush: [number, number, number][]; after: [number, number, number][]; leave: XZ[] }; /** young trees in the way that go down */ stands: { at: XZ; cm: number; how: string }[] } | null
  lake: { level: number; area: number; x: XZ; z: XZ; middle: XZ; deep: number } | null; giant: { foot: XZ; turn: number; length: number; metre: number } | null; pit: { at: XZ; water: number; floor: number; rim: number } | null; mist: { x: XZ; z: XZ; level: number; top: number; density: number } | null
  /** small things to find where little happens on a walk without the hunt */ finds?: { /** from here one looks */ metre: number; at: XZ; what: string; /** middle over the ground, m */ up?: number; across?: number; length?: number; turn?: number; between?: XZ[] }[]
}
export const SITE: Site = { length: 0, stations: [], ways: {}, places: {}, chase: null, lake: null, giant: null, pit: null, mist: null }
let L: number[] = [], P: XZ[] = []
export async function readSite(load: Loader, walk: { x: number; z: number }[]) { P = walk.map(p => [p.x, p.z]); L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); SITE.length = L[L.length - 1] ?? 0; if (load.has('world/site.json')) Object.assign(SITE, await load.json('world/site.json', 'first')) }
/** point of the visitor's way at metre m */
export function way(m: number): XZ { let i = 1; while (i < L.length - 1 && L[i] < m) i++; if (L.length < 2) return [0, 0]; const f = Math.max(0, Math.min(1, (m - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]))); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * f, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * f] }
/** station by (part of) its name; stations are named in parts/world/world.json */
export const station = (name: string) => SITE.stations.find(s => s.name.toLowerCase().includes(name.toLowerCase()))
/** turn of something at a that looks at b */
export const towards = (a: XZ, b: XZ) => Math.atan2(a[0] - b[0], a[1] - b[1])
/** What happens on this walk (coordinator, 24 Dec). The first visit is always one `story`: the hunter strolls along the lake and goes into the wood, signs of something big, the fallen giant, the hunt. It is the same animal: one body in memory, never twice in sight, at least a minute between both (flight.ts).
   Later visits are drawn: `story`, `guest` = the stroll, and at the giant no hunt but the Ankylosaurus, `calm` = only the stroll. `chase` = only the hunt (tests). ?scene=... fixes it; pictures for tests (?manual) are `calm` */
export type Scene = 'story' | 'chase' | 'calm' | 'guest'
const BEEN = 'dinoday.walks', been = () => { try { return +(localStorage.getItem(BEEN) ?? 0) || 0 } catch { return 0 } }
/** this visitor has seen a good part of the walk: a mere number in his own browser, nothing else */ export const walked = () => { try { localStorage.setItem(BEEN, String(been() + 1)) } catch { /* private window: then every visit is a first one */ } }
let drawn: Scene | null = null
export function scene(Q: URLSearchParams): Scene { if (drawn) return drawn; const q = Q.get('scene') as Scene | null, r = Math.random(); return drawn = q ?? (Q.has('manual') ? 'calm' : !been() || r < .45 ? 'story' : r < .85 ? 'guest' : 'calm') }
/** metres from the start of a line of points (x, z in turn) to the place on it next to `at` */
export function along(w: ArrayLike<number>, at: XZ) { let best = 1e9, s = 0, l = 0; for (let i = 0; i + 3 < w.length; i += 2) { const dx = w[i + 2] - w[i], dz = w[i + 3] - w[i + 1], n = Math.hypot(dx, dz) || 1e-6, k = Math.max(0, Math.min(1, ((at[0] - w[i]) * dx + (at[1] - w[i + 1]) * dz) / n / n)), d = Math.hypot(at[0] - w[i] - dx * k, at[1] - w[i + 1] - dz * k); if (d < best) { best = d; s = l + k * n } l += n } return s }
