/* The one wind of the forest, the same formula for the card (WIND_GLSL) and for the processor (gust, windAt).
   A gust is a front that travels through the wood with FRONT metres per second in direction DIR; it reaches the crowns first and the ground LAG seconds later.
   Big gusts every 37 s with smaller ones between, near the ground 5 to 15 % of the crown wind, up to 22 % in gusts (docs/research/touch.md part 2; the delay of 7 s is calculated, weak).
   Strength 0..1: 1 = a strong gust of a calm spring morning, about TOP metres per second in the crowns. */
export const DIR = [.8645, .5026] as const, FRONT = 3.2, LAG = 7, TOP = 3.4, CROWN = 16
const f = (x: number) => x.toFixed(4)
export const WIND_GLSL = /* glsl */`
float gustAlong(vec2 p, float t){ float s = t - dot(p, vec2(${f(DIR[0] / FRONT)}, ${f(DIR[1] / FRONT)})), c = dot(p, vec2(${f(-DIR[1])}, ${f(DIR[0])})); float q = .6 * sin(s * .17 + .9 * sin(c * .045)) + .4 * sin(s * .47 + 1.7 + 1.2 * sin(c * .07 + 1.)); q = clamp((q + .35) / 1.35, 0., 1.); return .10 + .90 * q * q * (3. - 2. * q); }
/** the common wind at a place, as a vector about 0..1 long. slow: 0 leaves, 1 trunks (they answer later and less sharply). above: metres above the ground, crowns feel the gust first */
vec3 gustAt(vec2 xz, float slow, float above){ float t = uTime - ${f(LAG)} * (1. - clamp(above / ${f(CROWN)}, 0., 1.)); float g = slow < .05 ? gustAlong(xz, t) : mix(gustAlong(xz, t), .5 * (gustAlong(xz, t - .5) + gustAlong(xz, t - 1.6)), slow); return vec3(${f(DIR[0])}, 0., ${f(DIR[1])}) * (uWind * g); }
vec3 gustAt(vec2 xz, float slow){ return gustAt(xz, slow, ${f(CROWN * .5)}); }
/** metres per second along x and z, for water, mist, drops: weak near the ground */
vec2 windAt(vec2 xz, float above){ vec2 g = gustAt(xz, 0., above).xz; return g * ${f(TOP)} * mix(.08 + .14 * length(g), 1., clamp(above / ${f(CROWN)}, 0., 1.)); }
`
const cl = (x: number) => x < 0 ? 0 : x > 1 ? 1 : x
/** strength 0..1 of the gust at a place and time */
export function gust(x: number, z: number, t: number, above = CROWN * .5) { t -= LAG * (1 - cl(above / CROWN)); const s = t - (x * DIR[0] + z * DIR[1]) / FRONT, c = -x * DIR[1] + z * DIR[0], q = cl((.6 * Math.sin(s * .17 + .9 * Math.sin(c * .045)) + .4 * Math.sin(s * .47 + 1.7 + 1.2 * Math.sin(c * .07 + 1)) + .35) / 1.35); return .1 + .9 * q * q * (3 - 2 * q) }
/** metres per second (length; the direction is always DIR). on = shared.uWind.value */
export const windAt = (x: number, z: number, t: number, above: number, on = 1) => { const g = on * gust(x, z, t, above), low = .08 + .14 * g; return TOP * g * (low + (1 - low) * cl(above / CROWN)) }
