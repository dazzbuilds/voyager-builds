import type { Vector3 } from 'three'
import type { Animal } from './animal'
import type { Member } from './herd'
/* What others use (behave/ of W11, sound, labels):  (ctx.ready('animals')).then(s => s?.api as AnimalsApi)
   A living animal: a.play('drink') plays a movement of the file (names: a.rig.clips) · a.go(way) follows x, z, x, z .. · a.look = [x, y, z] or null · a.place(x, z, turn) · a.x a.y a.z a.turn · a.clip.name · a.pace (m/s, measured) · a.running · a.gape (degrees the mouth is held open, at most 20).
   Every foot that comes down sends 'step' (weight on this one foot), in water also 'splash'; every foot that goes up sends 'lift'. */
export interface AnimalsApi { list: Animal[]; ready: boolean; add(m: Member): Animal | null; remove(id: string): void; get(id: string): Animal | undefined; /** loads a species that nobody of this morning is */ bring?(animal: string): Promise<void>; /** the class of the living bodies is there */ born?: Promise<unknown> }
declare module '../core/types' { interface EventMap {
  /** a foot leaves the ground: where it stood, how fast the animal is (m/s). run: over a Froude number of .5 */ lift: { who: string; position: Vector3; turn: number; weight: number; length: number; foot: string; side: number; speed: number; run: boolean } } }
