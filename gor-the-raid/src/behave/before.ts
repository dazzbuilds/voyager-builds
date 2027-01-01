import type { World } from '../core/types'
import { stems, WHO } from './dash'
/* Station 12 before the dash: where the plan has 13 fallen young trunks, living ones stand. Has to run before plants/ reads the places.
   Which kind stood there: GUESS, the young kinds that grow beside the swath in the plan */
const WHICH = ['nyssa_thin_1', 'katsura_thin_1', 'mt019_thin_1', 'nyssa_thin_1', 'katsura_thin_1', 'marmarthia_p_thin_1', 'laurel_thin_1']
export function before(w: World) { const P = w.places; stems(w).forEach((s, n) => { if (!WHO.by[n]) return; /* nobody touches it: it was broken before */ const k = P.kinds.indexOf('P_' + WHICH[n % WHICH.length]); if (k < 0) return; P.kind[s.place] = k; P.size[s.place] = .72 + s.cm / 40; P.leanX[s.place] = P.leanZ[s.place] = 0 }) }
/** ONLY FOR A PICTURE (?clear=n): the low plants that hide the dash from metre 206 are made invisible, to show what it would look like if B8 left them out */
export function clear(w: World, n: number) { const P = w.places, E = w.walk[206], T = [22, 27, 32, 37, 42].map(s => LINE.at(s, 1.2)), hit: [number, number][] = []; for (let i = 0; i < P.n; i++) { if (!/_(young|shrub)_/.test(P.kinds[P.kind[i]])) continue; let c = 0; for (const [x, z] of T) { const dx = x - E.x, dz = z - E.z, L = Math.hypot(dx, dz), u = ((P.x[i] - E.x) * dx + (P.z[i] - E.z) * dz) / L; if (u > .5 && u < L - .3 && Math.abs((P.x[i] - E.x) * dz - (P.z[i] - E.z) * dx) / L < 1) c++ } if (c) hit.push([c, i]) } hit.sort((a, b) => b[0] - a[0]); for (const [, i] of hit.slice(0, n)) P.size[i] = .001; return hit.length }
import { LINE } from './dash'
