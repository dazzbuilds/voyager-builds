import type * as THREE from 'three'
import type { Bits } from './bits'
import type { FellApi } from './fell'
import type { Field } from './field'
import type { BODIES, GroundName, onFoot, Place, Tread } from './feet'
import type { Roar } from './roar'
import type { Body, Shapes } from './shapes'
/* What others use:   const touch = (await ctx.ready('touch'))?.api as TouchApi      (in create(): do not await, use .then, or two systems wait for each other)
   Shaders: glsl.ts. The wind for the processor: import { gust, windAt } from '../touch/wind' */
export interface TouchApi {
  /** animals (W10, W11): one body per animal. Every picture: body.set(part, ax,ay,az, bx,by,bz, radius), world metres. Everything else (leaves, trampling, drops, blocking the visitor) follows. animals.ts makes the parts from the bones */
  body(who: string, kg: number, parts: string[], soft?: string[]): Body
  leave(who: string): void
  /** trunks, stumps, logs and bodies: hit(), clear(), way() */ shapes: Shapes
  /** how deep a foot of this weight and length goes in here */ tread(x: number, z: number, kg: number, length: number, foot: string, at?: Place): Tread; /** kg on ONE foot at this moment, from weight, share of the pair (BODIES), speed, turn */ onFoot: typeof onFoot; BODIES: typeof BODIES
  /** lies down until it rises: amount .8 a person's foot, over 1.4 for good */ trample(x: number, z: number, r: number, dx: number, dz: number, amount: number): void
  /** one push into leaves, twigs, water plants: speed in m/s, r in m, y above sea level like everything */ push(x: number, y: number, z: number, r: number, vx: number, vz: number): void
  /** something hits a tree: kg x m/s. The crown shakes, drops and leaves fall seconds later */ shove(x: number, z: number, impulse: number, dx: number, dz: number): void
  /** a drop (mm) or a leaf begins to fall here */ drip(x: number, y: number, z: number, mm?: number): void; leaf(x: number, y: number, z: number): void
  field: Field; bits: Bits; /** starts by itself from the event `roar` */ roar: Roar; /** young trees that can be pushed over: only those prepared */ fell: FellApi
}
declare module '../core/types' {
  interface EventMap {
    /** after every 'step': what the ground did. ground/ makes the print, water/ the mud, sound/ the squelch */ tread: Tread & { who: string; position: THREE.Vector3; turn: number; foot: string; length: number; weight: number; /** -1 left, 1 right */ side: number; /** metres of water over the ground */ depth: number }
    /** a body moves through leaves. strength 0..1, wet 0..1 */ brush: { who: string; position: THREE.Vector3; strength: number; wet: number; kind: string; place: number }
    /** a falling drop arrives. mm across, speed m/s */ drop: { position: THREE.Vector3; mm: number; speed: number; on: 'leaf' | 'ground' | 'water' | 'body' }
    /** a prepared tree: 'crack' breaks, 'tear' the top comes off its stump, or (tips = true) the first root of a tree that tips gives way, 'swish' the crown begins to rush through the air, 'thud' hits the ground, 'splash' it falls into water, 'root' one more root tears, 'limb' a branch snaps. energy in J */ timber: { kind: 'crack' | 'tear' | 'swish' | 'thud' | 'splash' | 'catch' | 'root' | 'limb'; position: THREE.Vector3; energy: number; strength: number; place: number; /** thickness of the trunk at breast height, cm, and mass of what falls, kg */ cm: number; kg: number; tips?: boolean; /** seconds until its sound is at the visitor (348 m/s): start the sound that much later */ later: number }
    /** a blow has arrived at the visitor's feet through the ground (tremor.ts), some tenths of a second after it happened. mm_s = speed of the ground, a person feels it from about .3 */ tremor: { mm_s: number; energy: number; what: string; who: string; position: THREE.Vector3 }
    /** a body leans against a trunk */ shove: { who: string; position: THREE.Vector3; impulse: number; place: number }
  }
}
export type { Body, Shapes, Tread, GroundName, Field }
