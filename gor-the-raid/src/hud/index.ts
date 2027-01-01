import type { CreateSystem } from '../core/types'
import type { WalkApi } from '../walk/api'
import type { LivingApi } from '../living/api'
import { createHud, type HudState, type Noticed } from './hud'
/* J-wild. The signs on the picture (hud.ts, made by another program) fed with what the walk and the living world really know. Thirst, wounds and cover do not exist yet: 0, not drawn.
   North is -z (GUESS, the sun then stands in the south-south-west). The world's turns go to the left, the compass clockwise; the living wind says where it blows TO, the compass shows where it comes FROM.
   ?hud=off; key H switches off and on. */
const NAMES: Record<string, string> = { trex: 'Tyrannosaurus', edmonto: 'Edmontosaurus', edmonto_young: 'young Edmontosaurus', trike: 'Triceratops', trike_young: 'young Triceratops', thescelo: 'Thescelosaurus' }
export const create: CreateSystem = async ctx => {
  if (ctx.query.get('hud') === 'off' || (ctx.query.has('manual') && !ctx.query.has('hud'))) return
  let walk: WalkApi | undefined, living: LivingApi | undefined, shown = true
  void ctx.ready('walk').then(s => { walk = s?.api as WalkApi }); void ctx.ready('living').then(s => { living = s?.api as LivingApi })
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;inset:0;z-index:5'; ctx.hud.append(box); ctx.hud.style.setProperty('--hint-bottom', '24vh')
  const hud = createHud(box, { fonts: './hud/', scale: +(ctx.query.get('signs') ?? 1.4) }), sun = Math.atan2(ctx.sun.x, -ctx.sun.z), v = ctx.visitor, seen = new Set<string>(), cost = { n: 0, ms: 0, worst: 0, last: null as HudState | null }; (window as unknown as { hudCost: unknown }).hudCost = cost
  addEventListener('keydown', e => { if (e.code !== 'KeyH' || e.repeat || e.ctrlKey || e.metaKey) return; shown = !shown; hud.show(shown); ctx.hud.style.setProperty('--hint-bottom', shown ? '24vh' : '34px') })
  let survived = 0, wet = 0, fresh: string | null = null, wait = 0
  ctx.events.on('again', () => { survived = 0; fresh = null })
  let odd = false, saved = 0
  return { update(dt) { if (!walk || !shown || document.getElementById('load') || document.getElementById('still')) { box.style.visibility = 'hidden'; survived += dt; return }
    box.style.visibility = ''; { const n = box.querySelector<HTMLElement>('.hud-notice'), down = ctx.visitor.pitch < -.85; if (n) { n.style.transition = 'opacity .3s'; n.style.opacity = down ? '.12' : '' } /* looking down it lay over his own feet */ } if ((odd = !odd)) { saved += dt; cost.n++; return } dt += saved; saved = 0; /* every second picture (30 a second): half the processor time */ const t0 = performance.now(), L = living?.hud(), noticed: Noticed[] = [], got = (living as unknown as { caught?: { who: string } | null } | null)?.caught?.who /* the catch: he stays red to the end, the sign blinked before */; wait -= dt
    for (const a of L?.animals ?? []) { const name = NAMES[a.kind] ?? a.kind, rel = v.turn - a.direction; if (a.metres !== null && !seen.has(name) && wait <= 0 && !walk.caught) { seen.add(name); fresh = name; wait = 6 } noticed.push({ id: a.who, name, direction: Math.atan2(Math.sin(rel), Math.cos(rel)), distance: got === a.who ? 1 : a.metres !== null && a.kind === 'trex' ? Math.max(1, a.metres - 5) /* to his mouth, not to his hips (5 m, Sue) */ : a.metres, state: got === a.who ? 'hunts' : a.state === 'comes' && a.kind !== 'trex' ? 'watches' : a.state /* red means one thing: him */ }) }
    // arcs: all who hunt or come (three at most), else the one who watches nearest; the rest stay marks
    const rank = { hunts: 3, comes: 2, watches: 1, listens: 0, unaware: -1 }; let calm = 0, hot = 0; for (const n of [...noticed].sort((a, b) => rank[b.state] - rank[a.state] || (a.distance ?? 999) - (b.distance ?? 999))) n.quiet = rank[n.state] >= 2 ? ++hot > 3 : hot > 0 || ++calm > 1
    const hunted = noticed.some(n => n.state === 'hunts' || n.state === 'comes'), W = walk.water; wet = Math.max(wet - dt / 90, W.mode === 'swimming' ? 1 : Math.min(1, W.depth / 1.2))
    if (!walk.caught) survived += dt
    const s: HudState = { breath: walk.air, effort: walk.effort, pulse: 64 + 80 * walk.effort + (hunted ? 30 : 0) /* GUESS */, wounds: (walk as { person?: { hurt: number } }).person?.hurt ?? 0, thirst: 0, wet, crouched: walk.crouched, hidden: 0,
      heading: -v.turn, sun, wind: L ? { from: -(L.wind.turn + Math.PI), strength: Math.min(1, L.wind.speed / 6) } : { from: 0, strength: 0 }, heardAt: L?.heard ?? 0, smeltAt: L?.smelt ?? 0, noticed, prompt: null, seen: fresh, survived, awake: walk.awake, caught: walk.caught }
    hud.update(s, dt); cost.last = s; const ms = performance.now() - t0; cost.n++; cost.ms += ms; if (ms > cost.worst) cost.worst = ms }, dispose() { hud.dispose(); box.remove() } }
}
