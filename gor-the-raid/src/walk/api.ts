import type * as THREE from 'three'
import type { EventMap, Solid } from '../core/types'
/* Owner W12. What others may use of the visitor:  const walk = (await ctx.ready('walk'))?.api as WalkApi */
/** goes out as the normal 'step' event; these fields are extra (read them with `e as VisitorStep`) */
export type VisitorStep = EventMap['step'] & { /** -1 left, 1 right */ side: number; ground: GroundName; /** 0 dry .. 1 film of water */ wet: number; /** metres of water over the ground */ depth: number; /** 0 .. 1 how hard the foot comes down */ force: number; /** the foot slides a little in the mud */ slip: boolean }
export type GroundName = 'mud' | 'sand' | 'litter' | 'swamp' | 'moss' | 'path' | 'wood' | 'water'
export interface WalkEvents {
  /** the visitor has stood still for so many seconds: sent at 2, 6, 15, 40, 90. Animals may come back, frogs begin again */ still: { seconds: number }
  /** begins to walk again after standing */ go: { after: number }
  /** begin of a breath. effort 0 calm .. 1 after a climb */ breath: { in: boolean; effort: number }
  /** the hand meets something */ touch: { position: THREE.Vector3; what: 'trunk' | 'leaf' | 'log' }
  /** the guided walk comes to a station (number in WALK.md, name) or leaves it (null) */ station: { metre: number; name: string } | null
}
export interface Foot { side: number; x: number; y: number; z: number; turn: number; /** toe up positive */ pitch: number; roll: number; /** 0 in the air .. 1 whole weight */ load: number; /** height of the mud line on the boot, metres */ mud: number; /** 0 dry .. 1 dripping */ wet: number; /** trouser leg */ soak: number }
export interface Settings { /** 1 natural head movement, 0 none: the picture glides (for people who feel sick) */ sway: number; /** small looks down at the next step by themselves */ glance: boolean; /** 0.3 .. 3 */ look: number; invert: boolean; /** own boots visible */ body: boolean; /** how much the head moves when he runs, 0..1 */ motion?: number }
export interface WalkApi {
  on<K extends keyof WalkEvents>(name: K, f: (e: WalkEvents[K]) => void): () => void
  settings: Settings; /** changes settings and remembers them in this browser */ set(s: Partial<Settings>): void
  /** guided walk on or off. metre: where on the way */ guide(on: boolean, metre?: number): void; readonly guided: boolean
  /** true: the visitor stands and reads (labels/, W15); the guided walk goes on afterwards where it was */ halt?: boolean
  /** a small film: where to stop and what to look at, see guide.ts */ play(script: Shot[]): void
  /** something happens here on this walk: the guide stops at this metre (once), looks where `look` says and goes on when `until` is true, after `most` seconds in any case */ hold(h: Hold): void
  /** metres on the path of the point next to the visitor */ metre(): number
  /** more things to keep 1.2 m away from, as circles x, z, radius, height, asked for in every picture. Animals that have a body in touch/ are known already */ animals(f: () => Solid[]): void
  /** K-hook: > 0 just after he ran into something while looking back */ bumped?: number
  /** the run (person/lead.ts): the body Person leads */ person?: import('../person/lead').Body; run_?: unknown; ownBreath?: boolean
  feet: [Foot, Foot]; /** 0..1 through one step, for sound */ phase: number; /** seconds of standing still */ still: number; /** 0..1 */ effort: number
  /** breath left (1 rested), 0..1 how much he runs, low in crouch or crawl, m/s, 0..1 blacked out after a catch */ air: number; run: number; crouched: boolean; speed: number; caught: number
  /** 0 lying with shut eyes .. 1 awake */ awake: number
  /** the visitor in water, for the living world (which may hide smell) and the HUD */ readonly water: InWater
  /** put the visitor somewhere, feet and all */ place(x: number, z: number, turn: number, pitch?: number): void
}
export interface InWater { /** metres */ depth: number; mode: 'dry' | 'wading' | 'swimming'; /** 0 .. 1, time in the water */ cold: number; /** 0 .. 1 noise made in the water */ noise: number; /** 0 .. 1 tired of swimming */ tired: number }
export interface Hold { metre: number; most: number; /** x, y above ground, z */ look(): [number, number, number]; until(): boolean; /** the guide looks closer at it, so many times (1.5 to 1.8), while it rests (N1) */ close?: number; /** goes slowly on the last metres before it: [metres, metres per second] */ slow?: [number, number] }
/** one piece of a guided film. Without `stop` the piece lasts until the visitor passes `to` */
export interface Shot { /** metre on the path */ to?: number; /** stand for so many seconds */ stop?: number; /** point looked at: x, y above ground, z */ look?: [number, number, number]; /** or only up and down, radians, ahead along the path */ pitch?: number; speed?: number; /** seconds the head needs to turn */ ease?: number; /** a stop with a moving thing to look at and an end of its own */ hold?: Hold }
