import type { Bind, BroodPose } from './brood.mjs'
export function palette(bind: Bind): (pose: BroodPose, rows: Float32Array, offset?: number) => void
export function unfold<T extends ArrayBufferView>(part: (name: string) => T, patch: object): (name: string) => T
export function eggDriver(meta: object, part: (name: string) => ArrayBufferView, bind: Bind): (pose: BroodPose) => boolean
