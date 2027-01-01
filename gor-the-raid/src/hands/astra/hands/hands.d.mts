export interface Build { upper: number; lower: number; shoulders: number; length: number; width: number }
export interface Touch { id: string; kind: 'root' | 'sand' | 'branch' | 'trunk'; position: number[]; direction?: number[]; radius?: number; normal?: number[]; gives?: boolean }
export interface Seen { eye: number[]; look: number[]; speed: number; upright: number; touches?: Touch[]; wipe?: boolean; listen?: boolean }
export interface HandPose { side: number; points: number[][]; axes: number[][]; radii: number[]; wrist: number[]; elbow: number[]; shoulder: number[]; load: number; held: string | null; kind: string | null; brush?: string }
export const joints: string[]
export const builds: Record<string, Build>
export class Hands { /** inner state, for starting afresh after a jump */ last?: unknown; previous?: unknown; arms: { pin?: unknown; reach?: unknown; motion?: unknown; brush?: unknown }[]; constructor(o: { build: string | Build; ground: (x: number, z: number) => { height: number; normal?: number[] } }); advance(dt: number, w: Seen): { hands: HandPose[]; offsets: { id: string; shift: number[] }[]; time: number }; sample(): { hands: HandPose[] }; drain(): { time: number; side: number; id: string; event: 'on' | 'off'; why?: string }[] }
