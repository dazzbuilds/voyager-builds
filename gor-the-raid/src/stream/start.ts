import type { Loader } from '../core/types'
import type { StreamLoader } from './load'
/* Owner W16. From the still picture (index.html, made by still.mjs) to the living one: a thin line shows what has come; when the forest really stands the still melts away. */
const root = document.documentElement, get = (id: string) => document.getElementById(id)
let watch = 0
/** the thin line: share of the files that are needed before the start */
export function begin(load: Loader) { let p = .04; watch = window.setInterval(() => { p = Math.max(p, .04 + .96 * load.progress() * .94); root.style.setProperty('--p', p.toFixed(3)) }, 200) }
const gone = () => { root.classList.add('live'); clearInterval(watch); get('still')?.remove(); get('load')?.remove() }
/** call when the walk is drawing. The first pictures after a start are rough (smoothing over time, brightness), so a few are waited for */
export function melt(at_once = false, load?: StreamLoader) { if (at_once) return gone(); root.style.setProperty('--p', '1'); let n = 0, touched = false; const t0 = performance.now(); addEventListener('pointerdown', () => { touched = true }, { once: true })
  // the animals of the first view may still be on their way: up to 3 s more, but nobody who wants to walk has to wait
  const wait = () => { if ((++n < 14 && performance.now() - t0 < 1500) || (load?.waiting?.() && !touched && performance.now() - t0 < 3000)) return void requestAnimationFrame(wait); (window as any).meter?.mark('melt'); root.classList.add('live'); setTimeout(gone, 1700) }; requestAnimationFrame(wait) }
