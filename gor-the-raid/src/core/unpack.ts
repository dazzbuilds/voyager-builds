import { blob } from './blob'
import { coiled, uncoil } from './coil'
type Got = ImageBitmap | ArrayBuffer
const here = async (b: ArrayBuffer, numbers: boolean): Promise<Got> => numbers ? uncoil(b) : createImageBitmap(blob(b), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), waits = new Map<number, { b: ArrayBuffer; numbers: boolean; ok: (i: any) => void; no: (e: Error) => void }>()
let hands: Worker[] | null = null, nr = 0
const start = () => { if (typeof Worker === 'undefined' || new URLSearchParams(location.search).has('noaside')) return []; try { return Array.from({ length: Math.max(2, Math.min(4, (navigator.hardwareConcurrency || 4) >> 2)) }, () => { const w = new Worker(new URL('./unpack.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = (e: MessageEvent<{ id: number; i?: Got; no?: string }>) => { const r = waits.get(e.data.id); if (!r) return; waits.delete(e.data.id); e.data.i ? r.ok(e.data.i) : r.no(new Error(e.data.no)) }
  /* no helper: what it had and everything after is done on the page */ w.onerror = () => { hands = []; for (const [k, r] of waits) { waits.delete(k); here(r.b, r.numbers).then(r.ok, r.no) } }; return w }) } catch { return [] } }
const ask = (b: ArrayBuffer, numbers: boolean): Promise<Got> => { hands ??= start(); const w = hands[nr % hands.length]; if (!w) return here(b, numbers); return new Promise((ok, no) => { const id = nr++; waits.set(id, { b, numbers, ok, no }); w.postMessage({ id, b, numbers }) }) }
/** a file of data/ as an unpacked picture, exactly its numbers; the file stays as it is */
export const unpacked = (b: ArrayBuffer) => ask(b, false) as Promise<ImageBitmap>
/** a file of numbers as the game knows it, whether it travelled coiled (core/coil.ts) or not */
export const uncoiled = async (b: ArrayBuffer) => coiled(b) ? ask(b, true) as Promise<ArrayBuffer> : b
