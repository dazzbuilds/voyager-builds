import type { Hit } from './trunks'
import type { KindName } from './table'
/* W11, what others use:  (ctx.ready('behave')).then(s => s?.api as BehaveApi) */
/** steps of fear, docs/BEHAVIOUR.md 1 */ export const STEPS = ['unaware', 'notices', 'watches', 'moves away', 'flees'] as const
export type Step = 0 | 1 | 2 | 3 | 4
/** what the body shall play. Astra's movements get these names; until one is there the nearest is taken (see NEAREST) */
export type Clip = 'stand' | 'eat' | 'drink' | 'rest' | 'brood' | 'alert' | 'turn' | 'walk' | 'hurry' | 'run' | 'dash' | 'face' | 'press flat' | 'fly' | 'slide'
export const NEAREST: Record<Clip, Clip[]> = { stand: [], eat: ['stand'], drink: ['stand'], rest: ['stand'], brood: ['stand'], alert: ['stand'], turn: ['walk', 'stand'], walk: [], hurry: ['walk'], run: ['hurry', 'walk'], dash: ['run', 'hurry', 'walk'], face: ['alert', 'stand'], 'press flat': ['brood', 'stand'], fly: [], slide: ['walk'] }
/** the whole wish of the mind for one animal in this picture. The body (W10) plays it and says back where it really is, if the movement file carries the animal: `mind.is(id, x, z, turn)` */
export interface Order {
  id: string; kind: KindName; /** against a grown one of this kind */ size: number; clip: Clip; /** m/s wanted; the movement may run .85 to 1.15 times as fast, beyond that another clip */ speed: number
  /** where the mind has it: hip on the ground */ x: number; y: number; z: number; turn: number; /** radians per second to the left */ turning: number; /** the point it goes to next, about one length ahead */ to: [number, number]
  /** looks at this point (world, metres), or null: as the movement has it */ look: [number, number, number] | null; /** who looked at: name */ at: string | null
  step: Step; /** 0..1 tension of neck and tail, breath faster */ tense: number; /** place in the cycle of steps 0..1: only for bodies without a movement file */ phase: number; /** out of the picture */ hidden: boolean }
/** a trunk is met. `at` seconds from now = 0. W17 bends, breaks or tips it; W13 makes the crack */
export interface TrunkHit extends Hit { x: number; z: number; cm: number; /** number in world.places, -1 = not known */ place: number; /** who and how fast */ by: string; speed: number; kg: number; /** direction of the push, length 1 */ dx: number; dz: number; /** order of the scene, 0 = first */ nr: number }
declare module '../core/types' { interface EventMap {
  /** W17, W13, W3 */ trunk: TrunkHit
  /** the dash: seconds before (-) or after (+) the hunter crosses the way */ dash: { state: 'hush' | 'run' | 'after' | 'over'; time: number }
  /** somebody warns: birds first. level 1..4 */ alarm: { who: string; kind: KindName; x: number; z: number; level: number } } }
export interface BehaveApi { orders: Order[]; /** the body tells where the movement file has carried it */ is(id: string, x: number, z: number, turn: number): void; dash: { readonly state: string; readonly time: number; /** 'calm walk' at the start: no dash, the swath is old */ calm: boolean; /** tests: begin now */ start(): void } }
