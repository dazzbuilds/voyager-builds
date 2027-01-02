// Keeps the game fluid on any computer: watches the time between pictures and changes how sharp they are drawn.
const TIERS = [{ s: 1.25, m: 4 }, { s: 1, m: 4 }, { s: .85, m: 4 }, { s: .75, m: 2 }, { s: .66, m: 2 }, { s: .55, m: 0 }]
// down to three quarters of the size smoothness comes first, below that sharpness: a calm game may run at 40 pictures a second
const SLOW = [21.5, 21.5, 23, 26, 29, 99]
export default function quality(ctx, { start = 1, fixed = null } = {}) {
  const dpr = () => Math.min(devicePixelRatio || 1, 2); let i = fixed ?? start, n = 0, sum = 0, good = 0, last = 0, fails = TIERS.map(() => 0), before = 0, from = -1, wait = 90, stuck = false
  const set = k => { i = Math.max(0, Math.min(TIERS.length - 1, k)); const q = TIERS[i]; ctx.quality({ samples: ctx.low ? 0 : q.m }); ctx.size(innerWidth, innerHeight, Math.min(q.s, dpr()) * (ctx.low ? .9 : 1)); wait = 30; n = sum = 0 }
  addEventListener('resize', () => set(i)); document.addEventListener('visibilitychange', () => { wait = 60; n = sum = 0 }); set(i)
  return { get tier() { return i }, get ms() { return last }, set, frame(ms) { if (fixed !== null || ms > 250 || document.hidden) return; if (wait > 0) { wait--; return } sum += ms; if (++n < 40) return; last = sum / n; n = sum = 0
    if (from >= 0) { if (last > before * .94 && i - from >= 2) { stuck = true; set(from) } if (last < 21) from = -1 }   // smaller pictures did not help (screen or battery limit): back to the sharp one
    if (stuck) return; if (last > SLOW[i] && i < TIERS.length - 1) { if (from < 0) { from = i; before = last } fails[i]++; good = 0; set(i + (last > 42 ? 2 : 1)) } else if (last < 17.6 && i > 0 && fails[i - 1] < 2 && ++good > (fails[i - 1] ? 30 : 8) && TIERS[i - 1].s <= dpr()) { good = 0; set(i - 1) } } }
}
