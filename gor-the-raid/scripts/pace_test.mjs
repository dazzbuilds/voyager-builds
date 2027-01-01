// node scripts/pace_test.mjs [rule.ts ...]: the automatic quality against made-up cards: at which step it ends, how long it spends at the two blurred steps (5, 6) in 8 minutes, how often it changes
import path from 'node:path'
const files = process.argv.slice(2).length ? process.argv.slice(2) : ['src/core/quality.ts'], r0 = s => () => (s = (s * 16807) % 2147483647) / 2147483647
// share of the full cost at each step, as measured on an RTX 3050 Mobile
const COST = [1, .97, .84, .81, .72, .6, .55]
const CARDS = { 'strong, hiccup at the start': (t, s) => t < 14 ? .012 + (Math.sin(t * 9) > .6 ? .075 : 0) : .010 * COST[s], 'as here, heavy and light parts': (t, s) => (t % 110 < 60 ? .026 : .018) * COST[s], 'as here, others use it for 30 s': (t, s) => .0235 * COST[s] * (t > 5 && t < 35 ? 2.6 : 1), 'weak (20 a second at full)': (t, s) => .050 * COST[s], 'very weak (9 a second at full)': (t, s) => .11 * COST[s] }
for (const f of files) { const { pace, apply } = await import(path.resolve(f)); console.log(f)
  for (const [name, cost] of Object.entries(CARDS)) { let changes = -1; const rnd = r0(7), ctx = { quality: {}, events: { emit: () => changes++ }, renderer: { info: { programs: [] } } }; globalThis.document = { hidden: false }; apply(ctx, 0); const go = pace(ctx), at = {}; let t = 0, n = 0, at60 = null
    while (t < 480) { const c = cost(t, ctx.quality.step) * (.92 + .16 * rnd()), dt = Math.max(1 / 60, c); t += dt; n++; at[ctx.quality.step] = (at[ctx.quality.step] ?? 0) + dt; go(dt); if (at60 === null && t > 60) at60 = ctx.quality.step }
    console.log('  ' + name.padEnd(34), 'after 1 min step', at60, '| at the end', ctx.quality.step, '| blurred', ((at[5] ?? 0) + (at[6] ?? 0)).toFixed(0).padStart(3), 's of 480 |', (n / t).toFixed(0), 'a second |', changes, 'changes') } }
