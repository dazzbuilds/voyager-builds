/* Thin lines and points over the picture, as in the plate of a nature book: a straight fine line from the word to the thing, a small point where it touches. Every line has a dark, soft twin under it, so that it is seen before bright sky as well as before dark trunks. */
export interface P { x: number; y: number }
const f = (n: number) => n.toFixed(1), INK = '#f5eedf', DARK = '#0b0e09'
const line = (a: P, b: P, o: number, em: number) => ['M', f(a.x), ' ', f(a.y), 'L', f(b.x), ' ', f(b.y)].join('').replace(/.+/, d => `<path d="${d}" stroke="${DARK}" stroke-opacity="${.38 * o}" stroke-width="${(em * .15).toFixed(2)}"/><path d="${d}" stroke="${INK}" stroke-opacity="${.85 * o}" stroke-width="${Math.max(1, em * .055).toFixed(2)}"/>`)
const dot = (p: P, r: number, o: number) => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r + 1.4)}" fill="${DARK}" fill-opacity="${.45 * o}"/><circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r)}" fill="${INK}" fill-opacity="${o}"/>`
/** a thing one can look up: a point on it and a short stem, at whose end its name appears */
export const mark = (p: P, em: number, o = 1) => { const q = { x: p.x + em * .55, y: p.y - em * 1.5 }; return line(p, q, o, em) + dot(p, em * .13, o) }
export function lines(svg: SVGElement, at: P, from: P, more: P[], em: number) { svg.innerHTML = `<g fill="none" stroke-linecap="round">${line(from, at, 1, em)}${dot(at, em * .17, 1)}${more.map(p => mark(p, em, .8)).join('')}</g>` }
