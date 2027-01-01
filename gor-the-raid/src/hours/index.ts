import * as THREE from 'three'
import type { CreateSystem } from '../core/types'
import type { AirApi } from '../air'
import type { SnowfallApi } from '../snowfall'
import { WINTER } from '../winter/land'
/* The hour and the weather. The shadows of the forest are baked for one place of the sun, so the sun stays where it is and changes: gold in the morning, gone behind the storm, red and low in strength at dusk, and at night the moon stands there.
   sun: light of it, in the units of light/glsl.ts (noon 18) · day: colour of all light from the sky against the baked morning · sky, wood: what one sees of them · haze per metre · low mist · stops of the eye · how hard it snows · wind */
export interface Hour { sun: number[]; day: number[]; sky: number[]; wood: number[]; stars: number; haze: number; mist: number; ev: number; snow: number; wind: number; white: number[]; /** new snow on things, frost */ lies: number }
const BAL = [.882, 1, 1.129]
export const HOURS: Record<string, Hour> = {
  dawn: { sun: [15, 9.2, 4.6], day: [.62, .64, .78], sky: [.80, .74, .86], wood: [.72, .68, .78], stars: 0, haze: .0024, mist: 1.4, ev: .10, snow: .35, wind: .7, white: [.90, 1, 1.13], lies: .82 },
  morning: { sun: [18, 13.9, 8.8], day: [1, 1, 1], sky: [1, 1, 1], wood: [1, 1, 1], stars: 0, haze: .0013, mist: 1, ev: 0, snow: .5, wind: 1, white: BAL, lies: .82 },
  grey: { sun: [7.0, 6.0, 4.7], day: [.88, .92, 1.0], sky: [.74, .78, .84], wood: [.80, .84, .90], stars: 0, haze: .0085, mist: 1.6, ev: .05, snow: .8, wind: 1.3, white: [.93, 1, 1.09], lies: .86 },
  storm: { sun: [1.1, 1.05, 1.0], day: [.60, .66, .75], sky: [.46, .51, .58], wood: [.56, .61, .69], stars: 0, haze: .034, mist: 2.2, ev: -.10, snow: 1, wind: 2.1, white: [.98, 1, 1.05], lies: .92 },
  dusk: { sun: [5.6, 2.25, .92], day: [.215, .245, .345], sky: [.42, .345, .40], wood: [.25, .225, .275], stars: .10, haze: .0030, mist: 1.3, ev: -.55, snow: .28, wind: .8, white: [.93, 1, 1.09], lies: .92 },
  /* the raid: smoke before a red dawn, fires are the light */ raid: { sun: [8.2, 3.3, 1.25], day: [.235, .25, .335], sky: [.46, .355, .37], wood: [.25, .22, .25], stars: 0, haze: .0072, mist: 2.0, ev: -.42, snow: .55, wind: 1.35, white: [.94, 1, 1.08], lies: .9 },
  /* the chase over the lake: grey, driven snow */ chase: { sun: [3.6, 2.7, 1.9], day: [.60, .65, .75], sky: [.52, .54, .60], wood: [.52, .54, .60], stars: 0, haze: .0135, mist: 2.0, ev: -.05, snow: 1, wind: 2.2, white: [.96, 1, 1.07], lies: .92 },
  /* under the ice, on the serpent's neck */ under: { sun: [.10, .20, .26], day: [.035, .085, .115], sky: [.012, .040, .055], wood: [.012, .04, .055], stars: 0, haze: .20, mist: 1, ev: .10, snow: 0, wind: 0, white: [1, 1, 1], lies: .9 },
  /* the duel: the sun breaks through low under the clouds */ duel: { sun: [17, 9.6, 4.4], day: [.52, .55, .70], sky: [.78, .66, .68], wood: [.60, .54, .62], stars: 0, haze: .0052, mist: 2.2, ev: .05, snow: .75, wind: 1.5, white: [.91, 1, 1.12], lies: .92 },
  /* the dream before the raid: moon and northern lights (spirit/) */ dream: { sun: [.95, 1.15, 1.5], day: [.052, .074, .118], sky: [.026, .042, .080], wood: [.034, .050, .076], stars: 1, haze: .0014, mist: .7, ev: -1.05, snow: .20, wind: .35, white: [1, 1, 1.03], lies: .92 },
  night: { sun: [.50, .62, .80], day: [.026, .034, .054], sky: [.017, .024, .042], wood: [.022, .028, .040], stars: 1, haze: .0016, mist: 1, ev: -1.35, snow: .22, wind: .6, white: [.97, 1, 1.05], lies: .92 } }
export interface HoursApi { /** glides there in so many seconds (0 = at once) */ to(name: keyof typeof HOURS, seconds?: number): void; now: Hour; readonly name: string; /** gusts by themselves */ gust: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k, copy = (h: Hour): Hour => JSON.parse(JSON.stringify(h))
export const create: CreateSystem = async ctx => {
  if (!WINTER) return
  const S = ctx.shared; let air: (AirApi & { balance?: THREE.IUniform }) | undefined, snow: SnowfallApi | undefined; void ctx.ready('air').then(s => { air = s?.api as AirApi }); void ctx.ready('snowfall').then(s => { snow = s?.api as SnowfallApi })
  let from = copy(HOURS.morning), goal = HOURS.morning, now = copy(HOURS.morning), t = 1, T = 1, name = 'morning', haze0 = -1
  const api: HoursApi = { gust: 0, get now() { return now }, get name() { return name }, to(n, seconds = 0) { from = copy(now); goal = HOURS[n]; name = n as string; T = Math.max(1e-3, seconds); t = seconds > 0 ? 0 : 1; if (!seconds) set(1) } }
  function set(k: number) { const a = from, b = goal, log = (x: number, y: number) => Math.exp(mix(Math.log(Math.max(x, 1e-4)), Math.log(Math.max(y, 1e-4)), k)), v = (p: number[], q: number[]) => p.map((x, i) => log(x, q[i])); now = { sun: v(a.sun, b.sun), day: v(a.day, b.day), sky: v(a.sky, b.sky), wood: v(a.wood, b.wood), stars: mix(a.stars, b.stars, k), haze: log(a.haze, b.haze), mist: mix(a.mist, b.mist, k), ev: mix(a.ev, b.ev, k), snow: mix(a.snow, b.snow, k), wind: mix(a.wind, b.wind, k), white: a.white.map((x, i) => mix(x, b.white[i], k)), lies: mix(a.lies, b.lies, k) } }
  const start = ctx.query.get('hour'); if (start && HOURS[start]) api.to(start as keyof typeof HOURS)
  return { api, update(dt) { if (t < 1) { t = Math.min(1, t + dt / T); set(t * t * (3 - 2 * t)) }
    const n = now; if (haze0 < 0) haze0 = 1; (S.uSunColor.value as THREE.Vector3).fromArray(n.sun); (S.uDay.value as THREE.Vector3).fromArray(n.day); (S.uSkyTint.value as THREE.Vector4).set(n.sky[0], n.sky[1], n.sky[2], n.stars); (S.uWoodTint.value as THREE.Vector4).set(n.wood[0], n.wood[1], n.wood[2], 0); const G = 1 + .35 * api.gust * Math.sin(ctx.time * .37) * Math.sin(ctx.time * .23 + 1); (S.uMist.value as THREE.Vector3).x = n.haze * G; S.uWind.value = n.wind * (1 + .3 * (G - 1)); (S.uSnow.value as THREE.Vector4).y = n.lies; if (air) { air.offset = n.ev; air.mist = n.mist; air.balance?.value.fromArray(n.white) } if (snow) snow.amount = n.snow } }
}
