import type { Ctx } from '../core/types'
import { SITE, type XZ } from '../core/site'
import type { FellApi } from './fell'
/* The young trunks that Astra's two scenes run into (out/astra/dino/rush/cues.csv and gap/scene.json `stem`): her cue says which one and when, touch/fell.ts how it breaks. They are not in B8's plan, because they belong to the movement: if the scene is put somewhere else, they go with it.
   Counted from the movement itself, so the trunks go along when the scene is moved (24 Dec: it crosses the path at metre 249.5). Touched after 9.83, 10.25 and 10.88 s of the hunter's clip, the sentry's at picture 399. More than about 15 cm only shakes and lets twigs and leaves go (rule of the coordinator, GUESS: no measured case of an animal of 9 t). */
export interface Cue { /** metres to the right and ahead of the place where the movement begins */ right: number; ahead: number; kind: string; cm: number; how: 'snap' | 'tip'; who: 'rush' | 'gap_sentry' }
export const CUES: Cue[] = [
  { who: 'rush', right: .62, ahead: 24, kind: 'P_rhamnus_thin_24' /* the same shape as the next one, smaller and turned: of the packed young trees only this one comes down in the crowns of its neighbours, those of 10 to 14 m stay leaning, and one of 14 m reaches the path */, cm: 13.3, how: 'tip' },
  { who: 'rush', right: -.58 /* hers is -.68: there our body only brushes it */, ahead: 26 /* hers 26.9: the crown came down on the path */, kind: 'P_rhamnus_thin_24' /* B12's tree with the root plate, 7.4 m: comes down among the crowns of its neighbours whichever way it is turned (tested, out/touch/cue1.mjs) */, cm: 14, how: 'tip' },
  { who: 'rush', right: .5, ahead: 41 /* hers is .57, 31 (10.92 s): the leading animal rests there, and any tree of 9 m in front of the path falls across it. This one stands 5 m behind the path, is touched at 12.4 s and falls away from it */, kind: 'P_rhamnus_thin_21', cm: 12.3, how: 'snap' },
  { who: 'gap_sentry', right: -1.17, ahead: 21.95, kind: 'P_dryophyllum_thin_2', cm: 10, how: 'snap' }]
/** begin: where the hunter's clip begins (animals/flight.ts line().at) */
export async function cues(ctx: Ctx, fell: FellApi, begin: XZ) { const C = SITE.chase; if (!C) return
  for (const q of CUES) { const me = C.cast[q.who], o: XZ = q.who === 'rush' ? begin : me.at, t = q.who === 'rush' ? me.turn : me.turn - .2269 /* the sentry turns first (W10) */, c = Math.cos(t), s = Math.sin(t), x = o[0] + c * q.right - s * q.ahead, z = o[1] - s * q.right - c * q.ahead, big = ctx.world.solid(x, z, .35).find(w => w[2] > .03)
    if (big) { console.warn('cues: something stands at', x.toFixed(2), z.toFixed(2), 'where Astra has a young trunk'); continue }
    if (!await fell.prepare({ at: [x, z], kind: q.kind, cm: q.cm, how: q.how, push: [-s, -c], weak: 1.3, weakness: .6 })) console.warn('cues: no shape', q.kind) } }
