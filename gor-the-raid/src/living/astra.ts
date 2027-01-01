import * as F from '../animals/live/field/field.mjs'
import * as H from '../animals/live/contact/horns.mjs'
/* M1. Astra's bodies as the minds use them. The files are Astra's originals and lie only in src/animals/live; here are nothing but their types. */
export type Action = 'walk' | 'creep' | 'rush' | 'drink' | 'rest' | 'rise' | 'call' | 'inspect' | 'bite' | 'eat' | 'look' | 'face' | 'threaten' | 'back' | 'pivot' | 'roar' | 'rub' | 'shake' | 'stretch' | 'nuzzle'
export interface FieldWish { speed: number; heading: number; bearing?: number; action: Action; interest: 'ground' | 'air' | 'none'; /** M1's additions, Astra's solver does not read them: 0 closed .. 1 open; small life of a resting body */ eyes?: number; stir?: string; /** Astra's contact/ROOM.md: one to three steps back; the crowded side */ steps?: number; noRoom?: 'left' | 'right'; /** how uneasy, 0..1, and where it believes the cause */ unease?: number; place?: [number, number, number]; look?: [number, number, number]; trunk?: [number, number, number, number]; water?: [number, number, number]; depth?: number; /** the mind's own word (body.ts Gesture), where `action` is only the nearest one of Astra's */ word?: string; /** hollow/README.md */ opening?: { at: [number, number, number]; normal: [number, number, number]; width: number; height: number } }
type Ground = (x: number, z: number) => { height: number; mud: number }
type At = { x: number; z: number; turn: number; young?: boolean; phase?: number }
interface Step { kind: string; to: number[]; from: number[]; h: number; ang?: number; delta?: number; end: number; ticks: number; k: number }
interface Room { side: number; remaining: number }
interface Pose { x: number; z: number; turn: number; speed: number; time: number; kind: string; bones: Float32Array; shape: number[]; down: boolean[]; flat: boolean[]; low: number; high: number }
export interface Field { p: number[]; h: number; speed: number; nose: number; wind: number; time: number; step: Step | null; size: number; room: Room; sit: number; sip: number; vocal: number; rushDistance: number; spent: boolean; intent: FieldWish; plan(): void; advance(dt: number, wish?: FieldWish): Pose; sample(): Pose; drain(): { time: number; foot: 'HL' | 'HR'; kind: string; at: [number, number, number] }[] }
export interface Horns { size: number; room: Room; p: number[]; h: number; v: number; time: number; low: number; step: Step | null; advance(dt: number, wish: FieldWish): unknown; sample(): unknown; drain(): unknown[] }
export const Field = F.Field as unknown as new (bind: unknown, ground?: Ground, at?: At) => Field
export const Horns = H.Horns as unknown as new (bind: unknown, ground?: Ground, at?: At) => Horns
