import type { Clip } from '../orcs/body'
import type { Kind } from '../fight'
import type { Where } from '../fight/skin'
import { lerpTip, type Spotted } from './steer'
/* The blows of the third person. Every one is a captured or keyed movement of the whole body; nothing here says when it hurts: that is the moment the edge is in the flesh (steer.ts finds it in the way the axe head goes). */
export interface Act {
  name: string; clip: string[]; /** seconds of the clip where he begins, how fast it runs */ from: number; pace: number; power: number; damage: number; kind: Kind; hand: 'axe' | 'r' | 'l' | 'foot' | 'brow' | 'both'
  /** places it is meant for, best first */ spots: Where[]; /** how far he may throw himself forward, metres */ far: number; /** how deep the edge goes in, metres */ deep: number
  /** seconds the axe sits in the wound before he tears it out */ stay?: number; /** seconds the two stand still with the steel in the flesh */ bite: number; /** after the contact the next blow may begin so many seconds later */ chain: number; next: string; sound: string; /** the arm waits here while the button is held (seconds of the clip) */ winds?: number; /** metres the camera leans along the blow */ lean: number; /** he comes flying */ hop?: boolean }
const A = (name: string, clip: string, o: Partial<Act>): Act => ({ name, clip: [clip], from: 0, pace: 1.3, power: 1, damage: 48, kind: 'axe', hand: 'axe', spots: ['ribsL', 'belly', 'collarL'], far: 2.6, deep: .095, bite: .085, chain: .20, next: 'a1', sound: 'axe_swing_light', lean: .05, ...o })
export const ACTS: Record<string, Act> = {
  a1: A('a1', 'slash_r', { from: .42, pace: 1.48, spots: ['shoulderL', 'ribsL', 'armL', 'collarL', 'belly'], next: 'a2' }),
  a2: A('a2', 'slash_l', { from: .46, pace: 1.45, spots: ['shoulderL', 'collarL', 'breast', 'collarR', 'templeR', 'ribsR'], damage: 52, next: 'a3' }),
  a3: A('a3', 'chop_down', { from: .66, pace: 1.48, spots: ['collarL', 'collarR', 'crown', 'breast'], power: 1.7, damage: 84, bite: .13, stay: .20, chain: .30, far: 2.8, deep: .13, sound: 'axe_swing_heavy', lean: .09, next: 'a1' }),
  heavy: A('heavy', 'heavy', { from: .84, pace: 1.5, stay: .24, winds: 1.36, spots: ['collarL', 'crown', 'collarR', 'breast'], power: 2.4, damage: 130, bite: .19, chain: .42, far: 3.2, deep: .16, sound: 'axe_swing_heavy', lean: .15, next: 'a1' }),
  leap: A('leap', 'chop_down', { from: .54, pace: 1.35, stay: .22, spots: ['collarL', 'crown', 'breast'], power: 2.1, damage: 104, bite: .16, chain: .36, far: 4.4, deep: .15, sound: 'axe_swing_heavy', lean: .12, next: 'a1' }),
  /** he was out of reach: three, four, five metres through the air and the axe comes down with him */ spring: A('spring', 'chop_down', { from: .50, pace: 1.30, stay: .24, spots: ['shoulderL', 'collarL', 'crown', 'collarR', 'breast'], power: 2.2, damage: 96, bite: .17, chain: .36, far: 7.6, deep: .15, sound: 'axe_swing_heavy', lean: .12, next: 'a1', hop: true }),
  end: A('end', 'heavy', { from: .80, pace: 1.0, spots: ['collarL', 'nape', 'crown', 'breast'], power: 3, damage: 999, bite: .34, stay: .42, chain: .7, far: 2.6, deep: .22, sound: 'axe_swing_heavy', lean: .10 }),
  hush: A('hush', 'chop_down', { from: .50, pace: 1.15, spots: ['nape', 'collarR', 'collarL', 'crown'], power: 3, damage: 999, bite: .26, stay: .36, chain: .6, far: 2.2, deep: .18, lean: .04 }),
  kick: A('kick', 'kick', { from: .10, pace: 1.25, kind: 'kick', hand: 'foot', spots: ['belly', 'breast'], power: 2.0, damage: 16, bite: .07, chain: .34, far: 2.0, deep: .03, sound: 'punch_swing', lean: .07 }),
  p1: A('p1', 'fist_1', { clip: ['fist_1', 'punch_r'], pace: 1.12, kind: 'fist', hand: 'r', spots: ['jawL', 'nose', 'templeL'], power: 1.4, damage: 19, bite: .075, chain: .16, far: 2.0, deep: .016, sound: 'punch_swing', lean: .035, next: 'p2' }),
  p2: A('p2', 'fist_2', { clip: ['fist_2', 'hook_l'], pace: 1.10, kind: 'fist', hand: 'l', spots: ['jawR', 'templeR', 'nose'], power: 1.5, damage: 21, bite: .08, chain: .18, far: 2.0, deep: .018, sound: 'punch_swing', lean: .04, next: 'p3' }),
  p3: A('p3', 'fist_3', { clip: ['fist_3', 'uppercut'], pace: 1.10, kind: 'fist', hand: 'r', spots: ['belly', 'ribsL', 'chin'], power: 1.7, damage: 24, bite: .10, chain: .22, far: 1.8, deep: .024, sound: 'punch_swing', lean: .05, next: 'p4' }),
  p4: A('p4', 'fist_4', { clip: ['fist_4', 'punch_r'], pace: 1.05, kind: 'fist', hand: 'r', spots: ['crown', 'templeL', 'nose', 'jawL'], power: 2.4, damage: 42, bite: .15, chain: .40, far: 2.4, deep: .022, sound: 'axe_swing_light', lean: .10, next: 'p1' }),
  pounce: A('pounce', 'fist_4', { clip: ['fist_4', 'punch_r'], pace: 1.0, kind: 'fist', hand: 'r', spots: ['jawL', 'templeL', 'nose', 'crown'], power: 2.2, damage: 34, bite: .14, chain: .36, far: 7.6, deep: .022, sound: 'fist_swing', lean: .10, next: 'p2', hop: true }),
  head: A('head', 'headbutt', { pace: 1.15, kind: 'head', hand: 'brow', spots: ['nose', 'chin'], power: 2.0, damage: 30, bite: .12, chain: .30, far: 1.8, deep: .010, sound: 'punch_swing', lean: .06, next: 'p1' }) }
/** the first of its movements that this body has */ export const clipOf = (a: Act, clips: Record<string, Clip>) => { for (const c of a.clip) if (clips[c]) return clips[c]; return null }
void lerpTip; export type { Spotted }
