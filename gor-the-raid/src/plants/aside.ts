import type { Loader, When } from '../core/types'
import type { Answer, Ask } from './aside.worker'
import type { Ready } from './table'
import { dials } from './dials'
/* Plants are worked out beside the page: up to 3 threads, the plant that is asked for first goes first. Where threads are not to be had, on the page itself. */
export function aside(load: Loader) {
  const many = Math.max(1, Math.min(6, (navigator.hardwareConcurrency ?? 4) - 2)), free: Worker[] = [], wait: { ask: Ask; ok: (r: Ready) => void; no: (e: Error) => void }[] = [], runs = new Map<number, { w: Worker; ok: (r: Ready) => void; no: (e: Error) => void }>(); let made = 0, nr = 0, open = 0, none = typeof Worker === 'undefined' || new URLSearchParams(location.search).has('noaside')
  const make = () => { try { const w = new Worker(new URL('./aside.worker.ts', import.meta.url), { type: 'module' }); w.onmessage = (e: MessageEvent<Answer>) => { const r = runs.get(e.data.nr); if (!r) return; runs.delete(e.data.nr); free.push(w); 'ready' in e.data ? r.ok(e.data.ready) : r.no(new Error(e.data.error)); next() }; w.onerror = e => { for (const [k, r] of runs) if (r.w === w) { runs.delete(k); r.no(new Error(`thread: ${e.message}`)) } made--; next() }; made++; free.push(w) } catch { none = true } }
  const next = () => { while (wait.length && (free.length || made < many) && !none) { if (!free.length) make(); const w = free.pop(); if (!w) break; const q = wait.shift()!; runs.set(q.ask.nr, { w, ok: q.ok, no: q.no }); w.postMessage(q.ask) }
    if (none) for (const q of wait.splice(0)) import('./aside.worker').then(m => m.work(q.ask)).then(q.ok, q.no) }
  return { /** all threads are given back when nothing is left to do */ end() { if (!open) for (const w of free.splice(0)) { w.terminate(); made-- } },
    async plant(id: string, when: When, card: ImageBitmap | null, cardN: ImageBitmap | null, crown: number[] = []): Promise<Ready> { open++; try { const [json, buf] = await Promise.all([load.json<any>(`plants/${id}.json`, when), load.raw(`plants/${id}.bin`, when)]); return await new Promise<Ready>((ok, no) => { wait.push({ ask: { nr: nr++, id, json, buf, card, cardN, full: dials.full, crown: dials.sprays ? crown : [] }, ok, no }); next() }) } finally { open-- } } } }
