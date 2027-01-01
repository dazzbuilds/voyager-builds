export interface Cut { part: string; at: [number, number, number]; width: number; velocity: [number, number, number]; strength: number; index: number }
export interface LakePose { bones: Float32Array; x: number; z: number; turn: number; time: number; speed: number; depth: number; wet: number; down: boolean[]; nose: number[]; eye: number[]; bite: number[]; gape: number; air: [number, number]; lids: [number, number]; cuts: Cut[]; probes: number[][] }
export interface LakeEvent { type: 'splash' | 'snap'; time: number; at: [number, number, number]; strength: number; caught?: boolean }
export const names: string[]
export function writeRow(pose: LakePose, row: Float32Array, offset?: number): Float32Array
export class Lake { constructor(o: { x?: number; z?: number; turn?: number; height?: (x: number, z: number) => number; level?: number; phase?: number }); level: number; pads: { q: [number, number, number]; yaw: number }[]; advance(seconds: number, wish?: unknown): LakePose; sample(): LakePose; drain(): LakeEvent[] }
