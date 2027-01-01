import { Weight } from './weight.mjs'
export class Runner extends Weight {}
export type HoldState = 'open' | 'close' | 'hold' | 'slip' | 'clear' | 'yield' | 'fall' | 'beside' | 'take' | 'pull' | 'pause'
export class Quarters { constructor(hunter: Runner, prey: Runner, marks: unknown, o: { side: 'left' | 'right'; room?: (hunter: Runner, prey: Runner, sign: number) => boolean; stamina?: number; hold?: number }); state: HoldState; age: number; advance(dt: number, hunter: unknown, prey: unknown): { hunter: any; prey: any; state: HoldState; at: [number, number, number]; jaw: [number, number, number]; error: number; aim: number }; drain(): { time: number; state: HoldState; at: [number, number, number]; reason?: string }[] }
