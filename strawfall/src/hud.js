// Bells, the birds to pick, the clock of the chain, one line of text
const $ = s => document.querySelector(s), BELL = 'M12 3.2v1.6M6.2 16.8c1.4-1.5 1.5-3.6 1.5-5.6 0-3.4 1.6-6.2 4.3-6.2s4.3 2.8 4.3 6.2c0 2 .1 4.1 1.5 5.6zM10.4 19.3a1.7 1.7 0 0 0 3.2 0'
let names = {}, onPick = () => {}, shown = ''
export const hud = { setup(n, pick) { names = n; onPick = pick },
  show(mode, order) { document.body.dataset.mode = mode; $('#birds').innerHTML = order.map((k, i) => `<button data-k="${k}"><b>${names[k][0]}</b><span>${names[k][mode === 'slide' && names[k][2] ? 2 : 1]}</span></button>`).join(''); for (const b of document.querySelectorAll('#birds button')) b.onpointerdown = e => { e.stopPropagation(); onPick(b.dataset.k) } },
  birds(S) { for (const b of document.querySelectorAll('#birds button')) { b.classList.toggle('on', S.kind === b.dataset.k); b.classList.toggle('gone', S.gone.has(b.dataset.k)) } },
  place(k, x, y, on) { const b = document.querySelector(`#birds [data-k=${k}]`); if (!b) return; b.style.opacity = on ? '' : 0; if (on) b.style.transform = `translate(${(x * .5 + .5) * innerWidth}px, ${(.5 - y * .5) * innerHeight}px) translate(-50%, 0)` },
  bells(n) { $('#bells').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}"><path d="${BELL}"/></svg>`).join('') },
  chain(S) { const on = S.name === 'watch' && S.chain > .6, t = on ? S.chain.toFixed(1) + ' s' : ''; if (t !== shown) { shown = t; $('#chain b').textContent = t; $('#chain').classList.toggle('on', on) } },
  say(t) { $('#say').textContent = t; $('#say').style.opacity = t ? 1 : 0 }, aim(on, x, y) { const a = $('#aim'); a.style.opacity = on ? 1 : 0; a.style.left = (x * .5 + .5) * innerWidth + 'px'; a.style.top = (.5 - y * .5) * innerHeight + 'px' } }
