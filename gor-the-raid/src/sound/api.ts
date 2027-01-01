import type { Mixer } from './mixer'
/* Owner W13. What others may use:  const sound = (await ctx.ready('sound'))?.api as SoundApi   (in create(): use .then, do not await)
   Everything else comes by events: step, brush, break, drop, trunk, timber, alarm, call {who, sound = kind of file, e.g. 'edmonto_call'}, silence, dash, notice {who: 'anzu'}, lift, trex1 {there, walk, gone}, flush {position, to}, roar {state, at, dir} (?roar=1|2|3, 3 is the standard). */
export interface SoundApi {
  /** the wood holds its breath: 0 normal .. 1 silent. Toads and insects stop, drips go down; wind and water stay */ hush(v: number): void; readonly quiet: number
  mute(on: boolean): void; readonly muted: boolean; readonly running: boolean
  readonly mixer: Mixer | null
  /** processor time: n updates that did something, their ms in all and the longest; events and their ms */ stats: { n: number; ms: number; worst: number; events: number; eventMs: number }
  /** tests: as if L5's birds were there, so that their freeze is heard */ birds(): void
  /** tests and films: play into an OfflineAudioContext instead of the loudspeaker; keep = write down every sound */ attach(ac: BaseAudioContext, keep?: boolean, bare?: boolean): Promise<Mixer>
}
