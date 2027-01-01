// Pictures for surfaces. Decoded beside the main thread (an <img> would be decoded in one go at the moment of drawing: 3 s at the start),
// and each file goes to the graphics card once, however many surfaces use it.
import * as THREE from 'three'
import { small, sharpen, isFirst } from './steps.js'
const got = new Map(), fetched = (url, flip) => { const k = url + flip; if (!got.has(k)) got.set(k, fetch(url).then(r => { if (!r.ok) throw new Error(r.status + ' ' + url); return r.blob() }).then(b => createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(i => new THREE.TextureSource(i))); return got.get(k) }
const half = new Set()          // pictures that came small at the start
// flip = true: the lower edge of the picture is v = 0, as with every ordinary three.js texture
export const picture = async (url, flip = true) => { const t = new THREE.Texture(), n = url.slice(2, -5), two = small(n) && (isFirst() || half.has(url + flip)); if (two) half.add(url + flip)
  t.source = await fetched(two ? `t1/${n}.webp` : url, flip); t.flipY = false; t.needsUpdate = true; if (two) { const s = sharpen(url, flip, [t]); if (!isFirst()) { s.now(); await s.done } } return t }
