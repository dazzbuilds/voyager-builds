import * as THREE from 'three'
import type { Bin, Loader, TypedArray, When } from '../core/types'
import type { Job } from './worker'
import { small } from './device'
/* Owner W16. Files for visitors (made by pack.mjs). Everybody calls load.bin, load.texture .. as always. New for whoever wants it:
     load.has('plants/katsura~.bin')        there is a light version (without the large near stage): load.bin('plants/katsura~')
     load.has('plants/katsura_leaf_C~.webp')     there is a tiny picture that comes at once: load.texture('plants/katsura_leaf_C~')
     load.image(path, o)      the bare picture, finished beside the main thread; it is yours: close() it when it is on the card
     load.order(f)            f(path) = metres to where the file is needed; asked again and again, so the order follows the visitor
   Without index of the packed files (vite, tests of all others) the plain loader of core/load.ts works as before. */
/** what this loader can do beyond core/types.ts Loader. The plain one has none of it, so ask: (load as StreamLoader).image?.(..) */
export interface StreamLoader extends Loader { /** the bare picture, made ready beside the main thread, in the size that fits the device; close() it when it is on the card */ image?(path: string, o?: { when?: When }): Promise<ImageBitmap>; /** f(path) = metres to where the file is needed */ order?(f: (path: string) => number): void; /** files that something needed soon is still waiting for */ waiting?(): number }
type File = [string, number]
/** d numbers full, l light, j json; s size of the picture, f full, h half, t tiny, o as the packer wrote it */
interface Entry { d?: File; l?: File; j?: File; s?: [number, number]; f?: File; h?: File; t?: File; o?: File }
interface Task { path: string; rank: number; job: Omit<Job, 'id'>; ok(r: any): void; no(e: any): void; tries: number; /** not before */ from: number; w: number }
const RANK: When[] = ['first', 'soon', 'later'], TYPES: Record<string, any> = { f32: Float32Array, u32: Uint32Array, u16: Uint16Array, i16: Int16Array, u8: Uint8Array, i8: Int8Array }
export async function createLoader(renderer: THREE.WebGLRenderer): Promise<StreamLoader> {
  const link = document.getElementById('index') as HTMLLinkElement | null; if (!link) return (await import('../core/load')).createLoader(renderer)
  const root = link.href.replace(/[^/]*$/, ''), index = await steady(() => early(link.href).then(b => b ? JSON.parse(new TextDecoder().decode(b)) : fetch(link.href).then(r => { if (!r.ok) throw new Error('index ' + r.status); return r.json() }))) as { files: Record<string, Entry>; first?: string[] }, F = index.files
  // ---- two helpers beside the main thread
  const waits = new Map<number, Task>(), queue: Task[] = [], MOST = 6, full = [0, 0]; let nr = 0, busy = 0, metres: ((path: string) => number) | null = null, timer = 0, asked = 0, came = 0
  const helpers = [0, 1].map(() => { const w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }); w.onmessage = e => { const t = waits.get(e.data.id); if (!t) return; waits.delete(e.data.id); full[t.w]--; busy--
    if (e.data.ok) { self.bytes += e.data.got; if (t.rank === 0) came += t.job.bytes; t.ok(e.data) } else if (e.data.final) t.no(new Error(e.data.error))
    else { /* the line is gone or slow: again and again, a little later each time. What stands there already stays */ t.tries++; t.from = performance.now() + Math.min(15000, 400 * 2 ** t.tries); queue.push(t); setTimeout(next, t.from - performance.now() + 5) } next() }; return w })
  addEventListener('online', () => { for (const t of queue) t.from = 0; next() })
  const value = (t: Task) => t.rank * 1e4 + Math.min(9e3, metres ? metres(t.path) : 0)
  function next() { while (busy < MOST && queue.length) { const now = performance.now(); let k = -1, best = Infinity; for (let i = 0; i < queue.length; i++) { const t = queue[i]; if (t.from > now) continue; const v = value(t); if (v < best) { best = v; k = i } } if (k < 0) return
      // while something needed first is still under way, nothing that can wait takes a share of the line
      if (queue[k].rank > 0 && busy > 0 && [...waits.values()].some(t => t.rank === 0)) return
      const t = queue.splice(k, 1)[0], id = nr++; t.w = full[0] <= full[1] ? 0 : 1; busy++; full[t.w]++; waits.set(id, t); const at = t.job.urls[0], w = t.w, b = t.tries ? null : early(at); if (b) b.then(data => helpers[w].postMessage({ ...t.job, id, data }, data ? [data] : [])); else helpers[w].postMessage({ ...t.job, id }) } }
  const ask = (path: string, when: When, job: Pick<Job, 'kind' | 'width'>, files: File[]) => new Promise<any>((ok, no) => { const bytes = files[0][1]; if (when === 'first') asked += bytes; self.firsts?.push([path, when, bytes, Math.round(performance.now())]); queue.push({ path, rank: RANK.indexOf(when), job: { ...job, urls: files.map(f => root + f[0]), bytes }, ok, no, tries: 0, from: 0, w: 0 }); if (!timer) timer = window.setTimeout(() => { timer = 0; next() }, 0) })
  // ---- results are only kept while somebody holds them: the browser has the files itself
  const kept = new Map<string, Promise<any> | WeakRef<any>>(), once = <T extends object>(key: string, f: () => Promise<T>): Promise<T> => { const k = kept.get(key); if (k instanceof Promise) return k; const old = k?.deref(); if (old) return Promise.resolve(old); const p = f(); kept.set(key, p); p.then(v => kept.set(key, new WeakRef(v)), () => kept.delete(key)); return p }
  const split = (p: string, end: string): [Entry | undefined, boolean] => { const lite = p.endsWith('~'); return [F[lite ? p.slice(0, -1) + end : p + end], lite] }
  const bundle = (p: string, w: When) => once('b ' + p, async () => { const [e, lite] = split(p, ''), u = e && (lite ? e.l : e.d); if (!u) throw new Error(`${p}.bin is not in the packed files`); const r = await ask(p, w, { kind: 'bin' }, [u]), at = new Map<string, TypedArray>(r.parts.map(([n, t, b]: [string, string, ArrayBuffer]) => [n, new TYPES[t](b)])); return { json: r.json, has: n => at.has(n), part<T extends TypedArray>(n: string) { const a = at.get(n); if (!a) throw new Error(`${p}.bin has no part ${n}`); return a as T } } as Bin })
  const find = (p: string): [Entry, boolean] | null => { for (const x of ['.webp', '.png']) { const [e, tiny] = split(p, x); if (e) return [e, tiny] } return null }
  // far pictures stay whole on phones: they are small already and stand there from 40 m on
  const image = async (p: string, o: { when?: When } = {}): Promise<ImageBitmap> => { const f = find(p); if (!f) throw new Error(`no picture ${p} in the packed files`); const [e, tiny] = f, half = small && !/_far_[CN]$/.test(p), u = tiny ? e.t! : half ? e.h! : e.f!; return (await ask(p, o.when ?? 'soon', { kind: 'image', width: half ? Math.ceil(e.s![0] / 2) : undefined }, tiny ? [u] : [u, e.o!])).image }
  const self: StreamLoader & { firsts?: [string, When, number, number][] } = { bytes: 0, first: 0, names: [], share: () => asked ? came / asked : 0, progress: () => asked ? came / asked : 0, image, order(f) { metres = f }, waiting: () => queue.filter(t => t.rank < 2).length + [...waits.values()].filter(t => t.rank < 2).length,
    has: p => { const m = /^(.*?)(~?)\.(\w+)$/.exec(p); if (!m) return false; const [, n, lite, x] = m; if (x === 'bin' || x === 'json') { const e = F[n]; return !!(e && (lite ? e.l : e.d)) || (!lite && !!F[p]?.j) } const e = F[`${n}.${x}`]; return !!e && (!lite || !!e.t) },
    json: async (p, w = 'soon') => F[p]?.j ? once('j ' + p, async () => (await ask(p, w, { kind: 'json' }, [F[p].j!])).json) : (await bundle(p.replace(/\.json$/, ''), w)).json,
    raw: async (p, w = 'soon') => { const e = F[p]; if (!e?.o) throw new Error(`${p}: only there in packed form, use load.bin`); return (await ask(p, w, { kind: 'raw' }, [small && e.h ? e.h : e.o])).raw },
    bin: (p, w = 'soon') => bundle(p, w),
    texture: (p, o = {}) => once('t ' + p + (o.srgb ? ' s' : '') + (o.repeat ? ' r' : ''), async () => { const t = new THREE.Texture(await image(p, o)); t.flipY = false; t.generateMipmaps = o.mips !== false; t.minFilter = o.mips === false ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t }) }
  if (new URLSearchParams(location.search).has('files')) (window as any).firsts = self.firsts = []
  // ---- what was needed first when the start was last measured is asked for now, before any system asks: no waiting in a chain
  for (const p of index.first ?? []) if (split(p, '')[0]) bundle(p, 'first').catch(() => {})
  return self
}
/** what the page itself began to fetch before the program was there (public.mjs): each file once */
function early(url: string): Promise<ArrayBuffer | null> { const E = (window as any).early as Record<string, Promise<ArrayBuffer>> | undefined, k = E && Object.keys(E).find(k => url.endsWith('/' + k)); if (!E || !k) return Promise.resolve(null); const p = E[k]; delete E[k]; return p.catch(() => null) }
async function steady<T>(f: () => Promise<T>): Promise<T> { for (let k = 0; ; k++) try { return await f() } catch (e) { if (k > 7) throw e; await new Promise(r => setTimeout(r, Math.min(8000, 300 * 2 ** k))) } }
