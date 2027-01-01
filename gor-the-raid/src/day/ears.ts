import * as THREE from 'three'
import type { Ctx } from '../core/types'
import type { EarApi } from '../osound'
import { LAKE } from '../winter/land'
/* What the ear hears of what happens: spears, ice, animals, work in the yard. Lines and music belong to the story (index.ts) */
export function ears(ctx: Ctx, ear: EarApi, rex: () => { id: string; head: () => THREE.Vector3 } | null, shake: (k: number, side: number) => void) {
  const E = ctx.events, V = ctx.visitor.position; let ping = 6
  E.on('thrown', e => { ear.play('spear_whoosh', { at: e.at }); if (e.by === 'visitor') ear.play('g_throw', { gain: 1 }); else ear.play('o_grunt', { at: e.at, gain: -1 }) })
  E.on('stuck', e => { const at = e.at.clone(); if (e.in === 'flesh') { ear.play('spear_flesh', { at, gain: 5, far: 6 }) } else if (e.in === 'wood') ear.play('spear_wood', { at, far: 3 }); else ear.play('spear_ice', { at, gain: e.in === 'snow' ? -9 : 0, far: 3 }) })
  E.on('icecrack', e => { ear.play('ice_crack', { at: e.at.clone(), gain: -4 + 8 * e.strength, far: 7 }); if (e.strength > .5) ear.play('ice_ping', { at: e.at.clone(), gain: -4, far: 9 }) })
  E.on('icebreak', e => { ear.play('ice_break', { at: e.at.clone(), gain: 8, far: 14 }); ear.play('ice_crack', { at: e.at.clone(), gain: 6, far: 12, delay: .1 }) })
  E.on('wound', e => { if (e.who !== 'tyrant') ear.play('beast_pain', { gain: 2, far: 9, delay: .12, at: e.who === 'bull' ? undefined : undefined }) })
  E.on('falls', e => { ear.play('beast_die', { at: e.at.clone(), gain: 3, far: 10 }); ear.play('body_fall', { at: e.at.clone(), gain: 8, far: 12, delay: 1.35 }) })
  E.on('mauled', () => { const r = rex(); if (r) ear.play('rex_growl', { at: r.head, gain: 8, far: 9 }) });
  E.on('mauled', () => { ear.play('g_hurt', { gain: 3 }); ear.play('g_fall', { gain: 0, delay: .25 }) })
  // the tyrant: a voice of its own, and steps one feels
  let pain = 0, foot = 1; E.on('tyrant', e => { const r = rex(); if (!r) return; const at = r.head; if (e.does === 'seen') ear.play('rex_growl', { at, gain: 4, far: 22 }); else if (e.does === 'roar') { ear.play('rex_roar', { at, gain: 1, far: 22 }); shake(.10, 1) } else if (e.does === 'charge') { ear.play('rex_roar', { at, gain: -2, far: 18, rate: 1.14 }) } else if (e.does === 'miss') ear.play('rex_growl', { at, gain: 5, far: 12 }); else if (e.does === 'in') ear.play('rex_roar', { at, gain: 2, far: 22, rate: .84, delay: .5 }); else if (e.does === 'out') ear.play('rex_growl', { at, gain: 3, far: 16, rate: .9 }); else if (e.does === 'hurt' && ctx.time > pain) { pain = ctx.time + 3.2; ear.play('rex_growl', { at, gain: 1, far: 14, rate: 1.25 }) } })
  E.on('step', e => { const r = rex(); if (!r || e.who !== r.id || e.inWater) return; const d = Math.hypot(e.position.x - V.x, e.position.z - V.z); if (d > 60) return; ear.play('rex_step', { at: e.position.clone(), gain: 2, far: 9, rate: .92 + .12 * Math.random() }); if (d < 22) { foot = -foot; shake(.10 * Math.pow(1 - d / 22, 1.6), foot) } })
  return { update(dt: number) { const on = V.x > LAKE.x0 && V.x < LAKE.x1 && V.z > LAKE.z0; if ((ping -= dt) < 0) { ping = 9 + 15 * Math.random(); if (on) { const a = Math.random() * 6.28, d = 25 + 45 * Math.random(); ear.play('ice_ping', { at: new THREE.Vector3(V.x + Math.cos(a) * d, 1.9, V.z + Math.sin(a) * d), gain: -5, far: 12 }) } } } }
}
