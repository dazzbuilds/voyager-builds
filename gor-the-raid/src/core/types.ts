import type * as THREE from 'three'
/* THE CONTRACT. Only W1 changes this file; write wishes into walk/WISHES.md.
   Metres, seconds, radians. y up. Blender (x, y, z) is (x, z, -y) here. Turn 0 looks along -z (an animal that looks along +Y in Blender does the same), positive = to the left. */

/** Which picture is being drawn. main: what the visitor sees. mirror: the same upside down for water. shadow: from the sun, near the visitor. shadowAll: from the sun, whole forest, drawn once. */
export type PassKind = 'main' | 'mirror' | 'shadow' | 'shadowAll'
export interface Pass {
  kind: PassKind
  camera: THREE.Camera
  /** projection x view of this pass (for mirror: already flipped) */ viewProjection: THREE.Matrix4
  frustum: THREE.Frustum
  /** where the visitor's eye is, also in shadow passes: choose the stage of detail from the distance to this point */ eye: THREE.Vector3
  target: THREE.WebGLRenderTarget | null
}
/** Where a mesh is drawn. depth: first, only depth, for everything with many layers. main: colour. blend: see-through, after main. mirror, cast: those two passes. */
export type Where = 'depth' | 'main' | 'blend' | 'mirror' | 'cast'

export interface System {
  /** once per picture, before anything is drawn */ update?(dt: number, time: number): void
  /** after all updates: extra pictures that others need (shadow, mirror), through ctx.frame.pass(...) */ before?(): void
  /** right before a pass is drawn: fill your instance lists for this camera. Never draw here. */ prepare?(pass: Pass): void
  /** only air/: turns the finished light picture into the screen picture */ finish?(targets: Targets): void
  /** the settings changed */ quality?(q: Quality): void
  dispose?(): void
  /** anything others may use, described in a type in your own folder */ api?: unknown
}
export type CreateSystem = (ctx: Ctx) => Promise<System | void> | System | void
export interface Targets { /** linear light, half float, edges already smoothed */ color: THREE.Texture; depth: THREE.DepthTexture; width: number; height: number }

export interface Quality {
  level: 'high' | 'middle' | 'low'
  /** position in the list of settings, 0 = best */ step: number
  /** lines of the picture, never more than the screen has */ lines: number
  /** edge smoothing */ msaa: 0 | 2 | 4
  /** multiply all your change-of-detail distances with this */ detail: number
  /** depth is drawn first */ depth: boolean
  nearShadow: boolean; mirror: boolean
  /** most large animals drawn at once */ animals: number
  /** 2 all, 1 without the small things, 0 only what is needed */ effects: 0 | 1 | 2
}

/** Every plant, log and stone of the forest as columns (one value per thing), sorted by squares of 8 m. */
export interface Places {
  n: number
  x: Float32Array; y: Float32Array; z: Float32Array; turn: Float32Array; size: Float32Array
  /** lean: how far the top moves sideways per metre of height */ leanX: Float32Array; leanZ: Float32Array
  /** index into `kinds` */ kind: Uint16Array
  /** 0..1, fixed for this one plant */ seed: Float32Array
  /** e.g. P_katsura_tree_1 */ kinds: string[]
  squares: { size: number; nx: number; nz: number; /** things of square i are start[i] .. start[i+1]-1, i = column + row * nx */ start: Uint32Array }
}
export interface Ground { mud: number; sand: number; litter: number; swamp: number; moss: number; path: number; /** 0 dry, .5 soaked, 1 film of water */ wet: number; /** 0 under closed leaves, 1 open sky */ sky: number }
/** x, z, radius, height; for walking around */
export type Solid = [number, number, number, number]
/** Questions about the land. Cheap, may be asked many times per picture. */
export interface World { /** plants in the file, before the hollow took the few in its way: lists that were made for a planting compare with this, not with places.n */ readonly planted: number
  /** true while the made-up land of the test is in use */ stand: boolean
  x0: number; z0: number; width: number; depth: number
  height(x: number, z: number): number
  /** height of standing water here, or null */ water(x: number, z: number): number | null
  ground(x: number, z: number): Ground
  places: Places
  /** calls f with the index of every thing within r metres (squares are only roughly round: check the distance yourself) */
  near(x: number, z: number, r: number, f: (i: number) => void): void
  solid(x: number, z: number, r: number): Solid[]
  /** middle of the visitor's path from start to end */ walk: THREE.Vector3[]
  /** direction towards the sun, belongs to the baked light */ sun: THREE.Vector3
}

export interface Visitor {
  /** feet */ position: THREE.Vector3; turn: number; /** up positive */ pitch: number
  /** metres per second, real movement */ speed: number; /** 0 still .. 1 running through twigs; animals listen to this */ noise: number
  inWater: boolean; /** eye above feet */ eye: number
  /** tests and the guided walk drive the visitor: keys and mouse are ignored */ driven: boolean
}
export interface Events { on<K extends keyof EventMap>(name: K, f: (e: EventMap[K]) => void): () => void; emit<K extends keyof EventMap>(name: K, e: EventMap[K]): void }
export interface EventMap {
  /** a foot, of the visitor or an animal, touches the ground. weight in kg on this foot; who: 'visitor' or animal id */
  step: { who: string; position: THREE.Vector3; turn: number; weight: number; /** metres */ length: number; inWater: boolean; /** outline of the foot */ foot: string }
  splash: { position: THREE.Vector3; /** 0..1 */ strength: number }
  break: { position: THREE.Vector3; strength: number }
  call: { who: string; position: THREE.Vector3; sound: string }
  /** how much the forest holds its breath, 0 normal .. 1 silent */ silence: { amount: number }
  notice: { who: string; state: 'calm' | 'notice' | 'warn' | 'leave' }
  quality: Quality
  /** the visitor looks at something with a label for a while */ look: { id: string; position: THREE.Vector3 } | null
}

export interface Loader {
  /** is this file in public/data (as listed in manifest.json)? */ has(path: string): boolean
  json<T = unknown>(path: string, when?: When): Promise<T>
  /** <path>.bin with <path>.json beside it */ bin(path: string, when?: When): Promise<Bin>
  raw(path: string, when?: When): Promise<ArrayBuffer>
  /** path without ending: takes .ktx2 when the packer made one, else .webp, else .png */
  texture(path: string, o?: { srgb?: boolean; repeat?: boolean; mips?: boolean; when?: When }): Promise<THREE.Texture>
  /** 0..1 of everything asked for with 'first' */ progress(): number; bytes: number; /** bytes that came with 'first', and which files */ first: number; names: string[]; /** 0..1 of everything asked for up to this rank */ share(upTo: When): number
}
/** first: needed for the first picture. soon: next 30 m. next, later, last: in this order behind it */
export type When = 'first' | 'soon' | 'next' | 'later' | 'last'
export interface Bin { json: any; part<T extends TypedArray = TypedArray>(name: string): T; has(name: string): boolean }
export type TypedArray = Float32Array | Uint32Array | Uint16Array | Int16Array | Uint8Array | Int8Array

/** What core/kit.ts gives back: one surface, ready for every pass */
export interface Surfaced { name: string; main: THREE.RawShaderMaterial; depth: THREE.RawShaderMaterial; mirror: THREE.RawShaderMaterial; cast: THREE.RawShaderMaterial; early: boolean }
export interface Frame {
  /** put a geometry into passes. order: small numbers are drawn first inside your system; give near things small numbers */
  add(system: string, geometry: THREE.BufferGeometry, surface: Surfaced, where: Where[], order?: number): THREE.Mesh[]
  remove(meshes: THREE.Mesh[]): void
  /** draw the forest from somewhere else (shadow, mirror). viewProjection only if it is not simply that of the camera */
  pass(kind: PassKind, camera: THREE.Camera, target: THREE.WebGLRenderTarget, o?: { viewProjection?: THREE.Matrix4; clear?: boolean }): void
  /** one full-screen triangle with your own fragment shader, input vec2 u, output vec4 o */
  full(system: string, fragment: string, uniforms?: Record<string, THREE.IUniform>): (target: THREE.WebGLRenderTarget | null) => void
  width: number; height: number
}
export interface Ctx {
  renderer: THREE.WebGLRenderer; camera: THREE.PerspectiveCamera; hud: HTMLElement; query: URLSearchParams
  /** uniforms every shader can read, see core/shared.ts */ shared: Record<string, THREE.IUniform>
  frame: Frame; quality: Quality; load: Loader; world: World; visitor: Visitor; events: Events
  /** direction towards the sun */ sun: THREE.Vector3
  time: number
  /** waits until another system has been created; undefined if it is switched off */ ready(name: string): Promise<System | undefined>
}
