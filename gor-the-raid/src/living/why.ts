import type { Animal } from './animal'
import type { Living } from './mind'
/* M1. The reason in words, for "How do we know?" (W15): one line of at most about 12 words per animal, true in this second. */
const names: Record<string, string> = { edmonto: 'Edmontosaurus', edmonto_young: 'young Edmontosaurus', trike: 'Triceratops', trike_young: 'young Triceratops', trex: 'Tyrannosaurus', thescelo: 'Thescelosaurus', ornitho: 'ornithomimid', anzu: 'Anzu', ankylo: 'Ankylosaurus', pachy: 'Pachycephalosaurus', visitor: 'you' }
export const NAME = (k: string) => names[k] ?? k
/** north is -z, away from the pond and over the river */
export const compass = (turn: number) => ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'][((Math.round(turn / (Math.PI / 4)) % 8) + 8) % 8]
export const why = (a: Animal) => (a.hurt && !a.dead && a.step < 3 ? 'Bitten in the tail, but got away. ' : '') + (typeof a.why === 'function' ? a.why() : a.why)
/** the numbers behind the line, for those who want to see more */
export function because(m: Living, a: Animal) { const n = a.needs, r = (x: number) => Math.round(x * 100) / 100; return { wants: a.wants.slice(0, 4).map(([w, s]) => [w, r(s)] as [string, number]), hunger: r(n.hunger), thirst: r(n.thirst), tired: r(n.tired), breath: r(n.breath), fear: r(a.fear), wind: compass(m.air.turn + Math.PI), knows: [...a.known.values()].filter(b => m.time - b.t < 60).map(b => ({ who: b.id, how: b.how, metres: Math.round(Math.hypot(b.x - a.x, b.z - a.z)), ago: Math.round(m.time - b.t) })) } }
