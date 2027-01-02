/* What the player sets in the guide's page "Settings", kept in this browser. Whoever needs a value reads SETTINGS at the moment he uses it; whoever must act at once on a change listens with onSettings. */
export interface Settings { /** loudness 0..100 */ volume: number; /** mouse speed 0.4..2, 1 as made */ mouse: number; /** the quality of the picture; auto: the game finds it itself */ picture: 'auto' | 'high' | 'medium' | 'low'; /** camera shake 0..100 */ shake: number }
export const SETTINGS: Settings = { volume: 100, mouse: 1, picture: 'auto', shake: 100 }
export const RANGE = { volume: [0, 100, 5], mouse: [.4, 2, .1], shake: [0, 100, 10] } as const
export const PICTURES: [Settings['picture'], string][] = [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']]
const KEEP = 'gor.settings', told = new Set<(s: Settings, what: keyof Settings) => void>()
/** what may be stored: anything else is left as it is made */
function take(what: string, v: unknown) {
  if (what === 'picture') { if (PICTURES.some(p => p[0] === v)) SETTINGS.picture = v as Settings['picture']; return }
  if ((what === 'volume' || what === 'mouse' || what === 'shake') && typeof v === 'number' && Number.isFinite(v)) { const [lo, hi] = RANGE[what]; SETTINGS[what] = Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100 }
}
try { for (const [k, v] of Object.entries(JSON.parse(localStorage.getItem(KEEP) ?? '{}') ?? {})) take(k, v) } catch { /* private window, or nothing sensible there */ }
export function setSetting<K extends keyof Settings>(what: K, v: Settings[K]) {
  const was = SETTINGS[what]; take(what, v); if (SETTINGS[what] === was) return
  try { localStorage.setItem(KEEP, JSON.stringify(SETTINGS)) } catch { /* private window: it holds until the page is left */ }
  told.forEach(f => f(SETTINGS, what))
}
export function onSettings(f: (s: Settings, what: keyof Settings) => void) { told.add(f); return () => { told.delete(f) } }
