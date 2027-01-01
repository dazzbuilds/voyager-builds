import { Runner } from '../contact/quarters.mjs'
/** lies, sleeps, wakes, gets up; everything else is Runner */ export class Sleeper extends Runner { constructor(bind: unknown, ground: (x: number, z: number) => { height: number; mud: number }, at?: { x?: number; z?: number; turn?: number; phase?: number; /** the eye that opens first: 1 right, -1 left */ side?: 1 | -1 }) }
