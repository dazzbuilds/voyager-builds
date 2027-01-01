/* The leaf litter of builder B7, one kind per place: levee, wet forest, rise, bank. Each kind is a ground picture (data/ground/ground_litter_<name>, a layer of uGroundC / uGroundN) and a sheet with 16 single leaves (data/plants/litter_<name>_leaf, a layer of uLeafC / uLeafN).
   New kind: `python3 tools/litter.py <name>` (in walk-team/W4-ground) writes ./litter/<name>.json (places and true sizes of the leaves). A kind whose pictures are not there yet is left out: the next best litter lies in its place. */
const tables = import.meta.glob('./litter/*.json', { import: 'default', eager: true }) as Record<string, { mm: number; leaves: { kind: string; at: number[]; size: number[]; often: number }[] }>
export const LITTER = ['levee', 'wet', 'rise', 'bank'].map((name, place) => ({ name, place, ...tables[`./litter/${name}.json`] })).filter(l => l.leaves)
/** leaves per sheet */ export const SHEET = 16
export const LITTER_GLSL = /* glsl */`
#ifndef LITTER
#define LITTER
uniform vec4 uLitter; uniform float uEarth; const int PLACE[${LITTER.length}] = int[${LITTER.length}](${LITTER.map(l => l.place).join(',')});
/** z: shares of the four places (third layer of uMasks), n: noise that frays the borders */
int litterAt(vec4 z, vec4 n){ z += (n - .5) * .9; int k = 0; float best = -9.; ${LITTER.map((l, i) => { const c = 'xyzw'[l.place]; return `if (uLitter.${c} >= 0. && z.${c} > best) { best = z.${c}; k = ${i}; }` }).join(' ')} return k; }
/** layer of the ground pictures */ float layerOf(int k, int litter){ return k == 2 ? uLitter[PLACE[litter]] : k == 6 ? uEarth : float(k); }
#endif
`
