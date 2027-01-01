import type { Guided } from './timber'
import type { KindName } from '../behave/table'
import type { FieldWish as Wish } from './astra'
import type { Ask, Gesture, Me } from './body'
import type { because } from './why'
import type { Living } from './mind'
import type { Hud } from './wild'
/* M1, what others use:  (ctx.ready('living')).then(s => s?.api as LivingApi)      explained in out/living/README.md
   A body that works out its own steps (Astra's solver):   a.mover.think = minds.think('trex')
   A body that plays movements of a file:                  for (const o of minds.orders) draw o.show at o.x, o.z, o.turn */
export type { Wish, Gesture, Me, Hud }
export interface Order {
  id: string; kind: KindName; /** against a grown one of this kind */ size: number; /** hip on the ground, metres; y = height of the ground (birds, midges: of the body) */ x: number; y: number; z: number; turn: number; /** m/s, real: the movement runs so fast that the feet hold */ speed: number; /** radians a second to the left */ turning: number
  /** what it does */ do: Gesture; /** the same, or the nearest movement this body has said it can do */ show: Gesture; /** looks at this point, or null */ look: [number, number, number] | null; /** 0..1 how hard it pushes */ haste: number; /** 0..1 tension, quicker breath */ tense: number
  /** 0 closed .. 1 open */ eyes: number; /** small life while it rests, body.ts Ask */ stir: Ask['stir']
  /** 0 unaware .. 4 flees */ step: number; /** in its hole, under water, not on our land: draw nothing */ hidden: boolean; dead: boolean }
export interface LivingApi {
  orders: Order[]; get(id: string): Order | undefined
  /** hands an animal over to a live body: from now on the body tells where it is, the mind only wishes. can = what this body can show; the mind wants nothing else (missing: all) */ think(id: string, can?: Gesture[]): (me: Me) => Wish
  /** a body of a file says once what it can show */ can(id: string, list: Gesture[]): void
  /** one line: why does it do this? */ why(id: string): string; /** the numbers behind the line, for the field book */ because(id: string): ReturnType<typeof because> | null
  /** Astra's walk over lying wood for one grown body (timber.ts): `body` = his own animal, k = the size its world is drawn at (Triceratops .95). null = switched off (?timber=off), wood not loaded yet, young, or no such kind. Tell the mind with Me.wood = guide.mode */ over(id: string, body: object, k?: number): Guided | null
  /** whom he is rushing at now, on which side of it he is (+1 its right, -1 its left) and how long its strength lasts; null = nobody */ hunt(id: string): { prey: string; side: 1 | -1; strength: number } | null; /** is there a place to fall on its way, away from the hunter: level, dry, no trunk, nobody (grip.ts)? left = share of its strength, 1 fresh .. 0 it falls now, exactly here */ room(x: number, z: number, turn: number, side: number, but: string[], left?: number): boolean
  /** where the wind blows TO, radians, and m/s */ wind: { turn: number; speed: number }; /** this morning again: ?morning=<seed> */ seed: number
  /** once a picture at most, read only: who has noticed the visitor, how far he is heard and smelt, the wind */ hud(): Hud
  /** the visitor was reached: who, from how far it began to run, how fast it was. Stays until again(). At the same moment event 'life' with what = 'caught' */ readonly caught: Living['caught']
  /** behind the black picture: a new first second, every animal at another place. Without seed: by chance. Put the visitor back into the hollow BEFORE this call. Who draws bodies sets them to the new places (event 'again') */ again(seed?: number): { came: Order[]; gone: Order[] }
  /** a noise that is not a step: everybody within reach metres hears it */ noise(x: number, z: number, reach: number, who: string): void }
declare module '../core/types' { interface EventMap {
  /** something begins in the living forest: 'flees', 'alarm', 'calls', 'rush', 'catch', 'threatens' .. (list in the README) */ again: { seed: number; came: string[]; gone: string[] }; life: { what: string; who: string; kind: KindName; x: number; z: number; note?: string } } }
