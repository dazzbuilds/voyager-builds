import type { TouchApi } from './api'
import type { Body } from './shapes'
import { CAPS } from './caps'
/* Bodies of the animals as capsules, one or none per bone, fitted to the finished skins (scripts: see the head of caps.ts). In the rest pose, metres, y up, looks along -z.
     const follow = animalBody(touch, 'edmonto1', 'edmonto_adult', 5500, json.bones)
     follow(rows, first)      every picture; rows = the picture of the bones: 12 numbers per bone, the first three rows of  world <- rest  */
export type AnimalKind = keyof typeof CAPS
export function animalBody(touch: TouchApi, who: string, kind: AnimalKind, kg: number, bones: string[]): { body: Body; follow(rows: ArrayLike<number>, first?: number): void } {
  const list = Object.entries(CAPS[kind] as unknown as Record<string, number[]>).filter(([n]) => bones.includes(n)), at = list.map(([n]) => bones.indexOf(n)), body = touch.body(who, kg, list.map(l => l[0]), list.map(l => l[0]).filter(n => /^(t[678]|tail5)$/.test(n)))
  return { body, follow(m, first = 0) { for (let i = 0; i < list.length; i++) { const c = list[i][1], o = first + at[i] * 12, s = Math.hypot(m[o], m[o + 4], m[o + 8]), f = (r: number, k: number) => m[o + r * 4] * c[k] + m[o + r * 4 + 1] * c[k + 1] + m[o + r * 4 + 2] * c[k + 2] + m[o + r * 4 + 3]; body.set(i, f(0, 0), f(1, 0), f(2, 0), f(0, 3), f(1, 3), f(2, 3), c[6] * s) } } } }
