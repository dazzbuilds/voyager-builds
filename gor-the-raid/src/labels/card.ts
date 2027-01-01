import { sign, WORD, type Sure } from './signs'
export interface Fact { t: string; sure: Sure; src?: string }
export interface Source { short: string; full: string; url?: string }
/** public/data/cards.json, made by scripts/labels/cards.mjs from docs/field_book/cards.json */
export interface Card { id: string; kind: 'animal' | 'plant' | 'thing' | 'place'; name: string; line: string; facts: Fact[]; where: { object?: string; plant?: string; metre?: [number, number] }; sources?: Source[]; /** a photograph of the real fossil, only after the user has said yes to it */ photo?: { file: string; credit: string; alt: string } }
export const safe = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/(^|[\s(])&quot;/g, '$1\u201c').replace(/&quot;/g, '\u201d').replace(/'/g, '\u2019').replace(/(\d) (?=[a-z\u00b0])/g, '$1\u00a0')
/** the same for running text: words with a hyphen stay together */
const words = (s: string) => safe(s).replace(/[A-Za-z]+(-[A-Za-z\u2019]+)+/g, '<span class="fb-one">$&</span>')
/** a guess of our own has no source: then only the sign and its word */
export const facts = (c: Card) => `<ul class="fb-facts">${c.facts.map(f => `<li>${sign(f.sure)}<p>${words(f.t)}</p><p class="src"><b>${WORD[f.sure]}</b>${f.src ? safe(f.src) : ''}</p></li>`).join('')}</ul>`
export const html = (c: Card) => `<h2 id="fb-name">${safe(c.name)}</h2><p class="line">${words(c.line)}</p>${facts(c)}${c.photo ? `<figure><img src="data/${encodeURI(c.photo.file)}" alt="${safe(c.photo.alt)}"><figcaption>${safe(c.photo.credit)}</figcaption></figure>` : ''}`
let got: Promise<Card[]> | null = null
/** the file is fetched once, when the walk has begun and there is time, or at the first E */
export const load = () => got ??= fetch(new URL('data/cards.json', document.baseURI)).then(r => { if (!r.ok) throw Error(`cards ${r.status}`); return r.json() as Promise<Card[]> }).catch(e => { got = null; throw e })
