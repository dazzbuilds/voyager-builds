// The public build opens in two steps: the village comes up with small pictures and light birds, and while you already play the full ones follow, in the order they are needed.
// A picture with a small version lies in t1/ (surfaces) or in its model in m1/ with the full pictures in m2/; tools/steps.mjs makes them and writes steplist.js. In the work version everything loads at once.
import * as THREE from 'three'
import LIST from './steplist.js'
export const PUBLIC = typeof __STEPS__ !== 'undefined' && __STEPS__
const q = new URLSearchParams(location.search), state = { first: PUBLIC && !['mode', 'level', 'best', 'still'].some(k => q.has(k)), open: false }
export const isFirst = () => state.first, running = () => state.open
let card = null, now = () => null
export const use = (renderer, mode) => { card = renderer; now = mode }

// ---- the waiting line of downloads: small rank = sooner, four at a time, from the moment the first view stands
const jobs = []; let busy = 0
const pump = () => { if (!state.open) return; jobs.sort((a, b) => a.rank - b.rank); while (busy < 4 && jobs.length) { const j = jobs.shift(); if (j.gone) continue; busy++; j.run().finally(() => { busy--; pump() }) } }
// do this later; the promise comes true when it is done, p.now() lets it jump the line. Without steps it is done at once
export const later = (rank, work) => { if (!state.first) return Promise.resolve(work()); let ok, no; const p = new Promise((a, b) => { ok = a; no = b }), j = { rank, gone: false, run: () => { j.gone = true; return Promise.resolve().then(work).then(ok, no) } }; p.now = () => { if (!j.gone) j.run() }; jobs.push(j); return p }
export const opened = () => { state.open = true; state.first = false; pump() }
// is the graphics card being filled right now? Then a slow picture says nothing about the computer
export const filling = () => waiting > 0
export const left = () => jobs.filter(j => !j.gone).length + busy + waiting

// ---- the way to the graphics card: one picture after the other, in narrow strips, a few thousandths of a second a frame. In one piece a 4096 picture holds the game up for half a second
// the next frame (or a moment later, if the window is hidden and draws none)
export const beat = () => new Promise(ok => { const t = setTimeout(ok, 90); requestAnimationFrame(() => { clearTimeout(t); ok() }) })
let chain = Promise.resolve(), waiting = 0, rush = 0          // rush: someone stands before a loading screen, so no strips
const line = work => { waiting++; const p = chain.then(work); chain = p.catch(() => 0).then(() => { waiting-- }); return p }
const box = new THREE.Box2(), to = new THREE.Vector2()
const fill = async t => { const { width: w, height: h } = t.image, src = new THREE.Texture(t.image), rows = Math.max(8, Math.floor(131072 / w)); t.source.dataReady = false; card.initTexture(t); t.mipmapsAutoUpdate = false          // (three.js counts that flag among the marks of a picture, so only after the start)
  for (let y = 0; y < h;) { await beat(); const calm = !rush && state.open && !document.hidden, end = performance.now() + 3; let n3 = 0; do { const n = calm ? Math.min(rows, h - y) : h - y; box.min.set(0, y); box.max.set(w, y + n); to.set(0, y); y += n; if (y >= h) t.mipmapsAutoUpdate = true; card.copyTextureToTexture(src, t, box, to) } while (y < h && (!calm || (++n3 < 3 && performance.now() < end))) }
  t.source.dataReady = true }
export const upload = (...textures) => Promise.all([...new Set(textures)].filter(t => t?.image?.width).map(t => line(() => fill(t))))
// shaders of something that joins a running scene: made beside the game, before it is shown
export const warm = async o => { const m = now(); if (state.open && m) await card.compileAsync(o, m.cam, m.scene) }

// ---- pictures that start small
const bitmap = (url, flip) => fetch(url).then(r => { if (!r.ok) throw new Error(r.status + ' ' + url); return r.blob() }).then(b => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
// what lies right before your eyes first
const RANK = [[/plank/, 0], [/nest_big/, 1.5], [/penguin/, 2], [/range|sky/, 4], [/rock|cliff|grass|snow/, 5], [/nest|straw|thatch/, 6]], rank = n => (RANK.find(([r]) => r.test(n)) || [0, 5.5])[1]
const KEYS = ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'internalFormat', 'format', 'type', 'generateMipmaps', 'premultiplyAlpha', 'flipY', 'unpackAlignment', 'colorSpace']          // textures alike in these share one picture on the card
const sharp = new Map(), give = (t, source) => { t.dispose(); t.source = source; t.version++ }
export const small = name => PUBLIC && LIST.t.includes(name)
export const split = name => PUBLIC ? LIST.m[name] : undefined
// the full picture is filled in beside the small one and then takes its place in all textures at once
const swap = (s, i) => line(async () => { const source = new THREE.TextureSource(i), kinds = new Map([...s.users].map(t => [KEYS.map(k => t[k]).join(), t])), stages = []
  for (const t of kinds.values()) { const q = new THREE.Texture(); q.source = source; for (const k of KEYS) q[k] = t[k]; q.version = 1; await fill(q); stages.push(q) }
  s.source = source; for (const t of s.users) { give(t, source); card.initTexture(t) } for (const q of stages) q.dispose() })
// these textures show a small picture; they get the full one when it is there. -> { done, now() }
export const sharpen = (url, flip, textures) => { let s = sharp.get(url + flip)
  if (!s) { s = { users: new Set(), source: null }; const p = later(rank(url), () => bitmap(url, flip).then(i => swap(s, i))); let over = false; s.done = p.catch(e => console.warn('stays small:', url, e.message)).then(() => { over = true }); s.now = () => { if (over) return; rush++; s.done.then(() => { rush-- }); p.now?.() }; sharp.set(url + flip, s) }
  for (const t of textures) { if (s.source) give(t, s.source); s.users.add(t) } return s }
