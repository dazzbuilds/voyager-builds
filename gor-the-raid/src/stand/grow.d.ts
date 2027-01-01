export interface Mesh { position: Float32Array; /** x y z, sway */ normal: Int8Array; /** u v dice shade */ extra: Uint8Array; index: Uint32Array; triangles: number }
export interface Grown { bark: Mesh[]; leaves: Mesh[]; twigs: number; H: number; W: number }
export interface Kind { H: number; W: number; [k: string]: number }
export const rng: (seed: number) => () => number
export const TREES: Kind[], BUSHES: Kind[], HERBS: Kind[]
export function grow(seed: number, k: Kind): Grown
