import type { LakeEvent, LakePose } from './lake.mjs'
export function wake(api: { wade(who: string, x: number, z: number, speed: number, width: number): void; splash(x: number, z: number, strength: number): void }, id: string, pose: LakePose, events: LakeEvent[]): void
