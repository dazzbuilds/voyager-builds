/* The three signs. They differ in shape first, then in word; never only in colour.
   Known: a full disc, the fossil itself. Worked out (from relatives, models, physics; `kin` in the file): half full. Guess: a dotted ring, the outline of something nobody has seen. */
export type Sure = 'known' | 'kin' | 'guess'
export const WORD: Record<Sure, string> = { known: 'Known', kin: 'Worked out', guess: 'Guess' }
const BODY: Record<Sure, string> = {
  known: '<circle cx="12" cy="12" r="7" fill="currentColor"/>',
  kin: '<circle cx="12" cy="12" r="6.3" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M5.7 12a6.3 6.3 0 0 0 12.6 0z" fill="currentColor"/>',
  guess: '<circle cx="12" cy="12" r="6.8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-dasharray=".01 5.34"/>' }
export const sign = (s: Sure) => `<svg class="fb-sign" viewBox="0 0 24 24" aria-hidden="true">${BODY[s]}</svg>`
