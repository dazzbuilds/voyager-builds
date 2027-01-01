/* W11, for W17: what a trunk does when a heavy body runs into it. Same rule and same numbers as docs/BEHAVIOUR.md 2: green wood breaks at 50 MPa, pushed 2.5 m above the ground.
   [ours] = calculated here, nobody has measured this for a Tyrannosaurus. */
export type Falls = 'trample' | 'snap' | 'tip' | 'bend' | 'lean' | 'stands'
export interface Hit { how: Falls; /** kN needed at the height of the push */ push: number; /** the same as share of the weight of the animal */ share: number; /** kJ it costs */ work: number; /** share of the speed that is lost */ slower: number; /** m above the ground where it breaks */ at: number; /** degrees from upright in the end */ to: number }
const GREEN = 50e6, STIFF = 8e9
/** force in N at height h that breaks a trunk of d metres at its foot */
export const breaking = (d: number, h = 2.5, strength = GREEN) => Math.PI / 32 * d ** 3 * strength / h
/** cm = thickness at breast height, soaked 0..1 = wetness of the ground, chance 0..1 = fixed number of this one trunk, dead = dry and rotten */
export function meet(cm: number, kg: number, v: number, soaked = .5, chance = .5, dead = false): Hit {
  const d = cm / 100, h = 2.5, F = breaking(d, h, dead ? GREEN * .35 : GREEN), W = kg * 9.81, I = Math.PI * d ** 4 / 64, spring = .5 * F * F * h ** 3 / (3 * STIFF * I)
  // tearing the fibres: the moment falls while the trunk turns over about .7 rad (GUESS); and the tree itself has to be set in motion: a third of its mass at the speed of the push
  const tear = F * h * .35, tree = 900 * d * d * .5 * 110 * d * 1.4, move = .5 * tree / 3 * v * v, work = spring + tear + move, E = .5 * kg * v * v, slower = 1 - Math.sqrt(Math.max(0, 1 - work / E)), o = { push: F / 1000, share: F / W, work: work / 1000, slower }
  if (cm < 6) return { ...o, how: 'trample', at: 0, to: 80 }
  // on foot nothing larger than its own grip on mud (.4 of the weight); running it may use its swing for one stem, but not lose more than a fifth of its speed
  const can = o.share < .4 || (v > 4 && slower < .2 && o.share < .75); if (!can) return { ...o, slower: 0, how: o.share < 1.6 && v > 4 ? 'lean' : 'stands', at: 0, to: o.share < 1.6 ? 4 : 0 }
  if (!dead && cm < 11 && chance < .25) return { ...o, how: 'bend', at: 0, to: 62 }
  // as many uprooted as broken where elephants do it (KR23 in docs/research/deadwood_moss.md), more on soaked ground
  return chance < .3 + .35 * soaked && !dead ? { ...o, how: 'tip', at: 0, to: 78 + 10 * chance } : { ...o, how: 'snap', at: .45 + 1.2 * chance, to: 65 + 20 * chance } }
/** from which thickness on an animal goes round a trunk rather than through, cm: it can push more, but a fall kills an animal of this size */
export const ROUND = 20
