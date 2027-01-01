/* A heavy hunter after somebody does not stop to turn: he keeps running in an arc, the radius by his speed; only for more than about 120 degrees two or three quick steps round.
   Numbers GUESS. Top speed and push are Astra's. Used by the real body (animals/live/body.ts) and by the mind that looks ahead (living/body.ts). No page, no three. */
/** sideways push of the feet in an arc, m/s^2 */ export const HOLD = 2.6
/** radians a second at most */ const MOST = .95
/** beyond this angle he goes round on the spot */ export const ROUND = 2.1
const ease = (e: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (e - a) / (b - a))); return t * t * (3 - 2 * t) }
/** the speed he wants under an angle e (radians) to where he goes */
export const pace = (speed: number, e: number) => e > ROUND ? 0 : Math.max(Math.min(speed, 2.2), speed * (1 - .5 * ease(e, .35, ROUND)))
/** how far one step of `sec` seconds at v m/s may turn him */
export const swing = (v: number, sec: number) => Math.min(.62, Math.min(MOST, HOLD / Math.max(1, v)) * sec)
/** a quick step round on the spot */ export const QUICK = { sec: .6, turn: .8 }
