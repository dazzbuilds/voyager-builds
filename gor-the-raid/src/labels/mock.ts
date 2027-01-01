import { dress } from './style'
import { html, load } from './card'
/* only for scripts/labels/mock.mjs */
export async function mock(s: { right?: boolean; mark?: [number, number]; more?: [number, number][]; id?: string }) {
  dress(); const all = await load(), c = all.find(q => q.id === (s.id ?? 'trex')) ?? all[0], d = document.createElement('div'); d.className = 'fb on card' + (s.right ? ' right' : ''); const [x, y] = s.mark ?? [900, 560]
  d.innerHTML = `<div class="fb-dim" style="--x:${x + 60}px;--y:${y - 60}px"></div><div class="fb-burn"></div><svg class="fb-lines"></svg><article class="fb-card">${html(c)}</article><p class="fb-foot"><span><b>E</b><i>back to the walk</i></span><span><b>\u2190 \u2192</b><i>the next thing</i></span></p>`; document.body.append(d); await document.fonts.ready; await Promise.all(['400 20px "Field Book"', 'italic 400 20px "Field Book"', '400 20px "Field Book Name"'].map(f => document.fonts.load(f)))
  const { lines } = await import('./lines'); const h2 = d.querySelector('h2')!, r = document.createRange(); r.selectNodeContents(h2); const b = r.getBoundingClientRect(), em = parseFloat(getComputedStyle(d).fontSize); lines(d.querySelector('svg.fb-lines')!, { x, y }, s.right ? { x: b.left - em, y: b.top + b.height * .6 } : { x: b.right + em, y: b.top + b.height * .6 }, (s.more ?? [[1240, 690], [470, 640], [1440, 850]]).map(([x, y]) => ({ x, y })), em)
}
