/** Astra's original, 25 Dec 2026 02:10: contact/REVIEW33.md */
interface Capsule { ax: number; ay: number; az: number; bx: number; by: number; bz: number; r: number }
/** in the body's own size; p = [x, -z, y] */ interface Segment { r: number; axis: number[]; gap(p: number[]): number; nearest(p: number[]): number[] }
interface Foot { p: number[]; held?: boolean; raise?: number }
export class Timber { constructor(body: unknown, ground?: (x: number, z: number) => { height: number }); limit: number; mode: string; horns: boolean; ed: boolean; shy: boolean; call: number; pause: number; plan(w: object, choice?: [string, number]): void; duck: number; logs: Segment[]
  top(o: Segment, p: number[]): number; transfer(old: Foot, goal: Foot, dir: number[], hand?: boolean): Foot
  go(seconds: number, wish: object, logs?: Capsule[]): void; sample(): { bones: Float32Array; down: boolean[] }; drain(): { time: number; mode: string; high?: number }[] }
