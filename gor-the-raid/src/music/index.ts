import type { CreateSystem } from '../core/types'
import type { WalkApi } from '../walk/api'
import type { LivingApi } from '../living/api'
import type { SoundApi } from '../sound/api'
import { endOf } from '../sound/limit'
import { createMusic, type Music, type MusicState } from './mixer'
/* K-hook. The music of walk-team/M-music, led by what the living world really says (hud() and the hunter's gesture). Key N: on or off. OFF unless ?music=on (the user did not like the first pieces, 26 Dec): new ones come as public/music/<same names>.ogg with music.json {"bpm", "seconds" of a loop}.
   Loaded after the walk has begun, into the context of sound/ (one context, one recording). */
const RANK = { unaware: 0, listens: 1, watches: 2, comes: 3, hunts: 4 }, VOLUME = .3 /* quiet under animals and birds */
export const create: CreateSystem = ctx => {
  if (ctx.query.get('music') !== 'on' || ctx.query.has('manual')) return
  let walk: WalkApi | undefined, living: LivingApi | undefined, sound: SoundApi | undefined, music: Music | undefined, on = true, ac: AudioContext | undefined
  void ctx.ready('walk').then(s => { walk = s?.api as WalkApi }); void ctx.ready('living').then(s => { living = s?.api as LivingApi }); void ctx.ready('sound').then(s => { sound = s?.api as SoundApi })
  const key = (e: KeyboardEvent) => { if (e.code === 'KeyN' && !e.repeat) { on = !on; music?.volume(on && !sound?.muted ? VOLUME : 0) } }; addEventListener('keydown', key)
  let state: MusicState = 'calm', hunted = 0, lost = 0, was = 0
  ctx.events.on('life', e => { if (e.what === 'caught') { music?.cue('caught'); state = 'calm'; hunted = 0 } }); ctx.events.on('again', () => music?.cue('wake'))
  const log: [number, string][] = []; (window as any).music = log
  return {
    update(dt) {
      if (!music) { const a = sound?.mixer?.ac as AudioContext | undefined; if (!a || !(a instanceof AudioContext) || !walk) return; ac = a; const g = a.createGain(); g.connect(endOf(a)); music = createMusic(a, g, 'music/'); music.volume(VOLUME); music.cue('wake'); return }
      if (!walk || !living || dt <= 0) return
      let top: { who: string; kind: string; metres: number | null; state: keyof typeof RANK } | null = null; for (const a of living.hud().animals) if (!top || RANK[a.state] > RANK[top.state] || RANK[a.state] === RANK[top.state] && (a.metres ?? 999) < (top.metres ?? 999)) top = a
      const rex = living.orders.find(o => o.kind === 'trex' && !o.hidden), rush = rex?.do === 'rush', rank = rush ? 4 : top ? RANK[top.state] : 0
      const next: MusicState = rush ? 'hunt' : rank >= 3 ? 'stalk' : rank >= 1 ? 'noticed' : 'calm'
      if (next === 'hunt' && state !== 'hunt') { if (hunted <= 0) music.cue('seen'); lost = 0 }
      if (state === 'hunt' && next !== 'hunt' && hunted > 3) lost = .01
      if (next === 'hunt') hunted += dt; else if (lost > 0) { lost += dt; if (lost > 4) { if (next !== 'stalk') music.cue('saved'); lost = 0; hunted = 0 } }
      if (next !== state) { log.push([+ctx.time.toFixed(1), next]); state = next }
      const metres = top && top.kind === 'trex' ? top.metres : null
      music.update({ state, danger: state === 'hunt' ? 1 : state === 'stalk' ? .65 : state === 'noticed' ? .35 : 0, metres, awake: walk.awake }, dt)
      const m = on && !sound?.muted ? 1 : 0; if (m !== was) { was = m; music.volume(m * VOLUME) }
    },
    dispose() { removeEventListener('keydown', key); music?.dispose() } }
}
