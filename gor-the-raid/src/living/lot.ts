import { Land, type XZ } from './land'
/* The free places from which the lot of a morning draws, frozen (public/living/lot.dat, written by src/animals/live/lot.mjs). Without it every new root in the bank moved everybody in every morning.
   So a morning keeps its number. Whoever would stand in a new root is put on the nearest free spot of the real land at the end of morning(); everything after the first second reads the real land. */
const FLOATS = ['room', 'depth', 'steep', 'roof', 'toWater'] as const, LISTS = ['drink', 'hide', 'graze', 'crowns', 'holes', 'sunny', 'logs', 'shore', 'flats'] as const
export interface Lot { land: Land; begin: XZ }
export function pack(land: Land, begin: XZ, from: string): Uint8Array {
  const head = JSON.stringify({ from, nx: land.nx, nz: land.nz, x0: land.x0, z0: land.z0, begin, lists: Object.fromEntries(LISTS.map(n => [n, land[n]])) }), text = new TextEncoder().encode(head.padEnd(Math.ceil(head.length / 4) * 4)), n = land.nx * land.nz, out = new Uint8Array(4 + text.length + n * (FLOATS.length * 4 + 4)); new DataView(out.buffer).setUint32(0, text.length, true); out.set(text, 4)
  let at = 4 + text.length; for (const a of [...FLOATS.map(f => land[f]), land.water, land.part]) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), at); at += a.byteLength } return out }
export function unpack(b: ArrayBuffer): Lot {
  const len = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, len))), n = h.nx * h.nz, o: Record<string, unknown> = { nx: h.nx, nz: h.nz, x0: h.x0, z0: h.z0, begin: true, ...h.lists }; let at = 4 + len
  for (const f of FLOATS) { o[f] = new Float32Array(b, at, n); at += n * 4 } o.water = new Int16Array(b, at, n); o.part = new Uint16Array(b, at + n * 2, n)
  return { land: Object.assign(Object.create(Land.prototype), o) as Land, begin: h.begin } }
/** null: no file here, the lot draws from the land as it is */
export const lot = async (land: Land): Promise<Lot | null> => { const r = await fetch('living/lot.dat').catch(() => null); if (!r?.ok || /html/.test(r.headers.get('content-type') ?? '')) return null; const l = unpack(await r.arrayBuffer()); if (l.land.nx !== land.nx || l.land.nz !== land.nz) throw Error('living/lot.dat is of another land'); return l }
