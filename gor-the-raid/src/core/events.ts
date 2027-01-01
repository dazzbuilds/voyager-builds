import type { EventMap, Events } from './types'
export function createEvents(): Events { const all: Partial<Record<keyof EventMap, Set<(e: any) => void>>> = {}; return { on(n, f) { (all[n] ??= new Set).add(f); return () => { all[n]!.delete(f) } }, emit(n, e) { all[n]?.forEach(f => f(e)) } } }
