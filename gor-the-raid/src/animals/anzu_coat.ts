// What her standing body needs beyond live/bank/skin.mjs (Astra's opening of the legs): upper arms and forearms, clean seams between flank, hand and leg, feathers bound to the skin they grow from, and new feathers on skin that lies open only when she is up.
// Made by scripts/anzu/living/{pose.mjs,arms.py,feathers.py} -> public/nest/coat.{json,bin}. Sitting stays as it was: no point of the skin moves, no feather more than 9 mm.
// Neck: scripts/anzu/living/{postures.mjs,neck_bind.py,neck_fill.py,neck_write.py}: each feather bends with the skin it lies on, and new ones grow where the skin was open to the eye.
type Bytes = Int16Array | Uint16Array | Uint8Array | Int8Array
export interface CoatFile { points: number; more: number; feathers: number; /** feathers of neck and breast, drawn in every posture */ neck: number; parts: { name: string; type: string; offset: number; count: number }[] }
const KIND: Record<string, new (b: ArrayBuffer, o: number, n: number) => Bytes> = { '<i2': Int16Array, '<u2': Uint16Array, u1: Uint8Array, i1: Int8Array }
export function coat(part: (n: string) => Bytes, file: CoatFile, buf: ArrayBuffer) {
  const get = (n: string) => { const p = file.parts.find(q => q.name === n)!; return new KIND[p.type](buf, p.offset, p.count) }, from = get('copy'), made: Record<string, Bytes> = {}
  if (part('p').length !== file.points * 4) throw Error('coat.json was made for another skin')
  for (const k of ['p', 'n', 'c', 'i', 'w', 'b', 's0', 's1', 's2']) { const a = part(k), o = new (a.constructor as new (n: number) => Bytes)(a.length + file.more * 4); o.set(a); if (k[0] === 's') from.forEach((q, e) => { if (q !== 65535) for (let c = 0; c < 4; c++) o[a.length + e * 4 + c] = o[q * 4 + c] }); else o.set(get('v' + k), a.length); made[k] = o }
  for (const v of get('leg')) { made.i[v * 4] = 0; made.c.set([69, 63, 56, 178], v * 4) }
  for (const k of ['x', 'fb', 'fw']) made[k] = get(k)
  const NEW: Record<string, string> = { fp: 'np', fb: 'nb', fw: 'nw', fi: 'ni', ft: 'nt', fs: 'ns', fu: 'nu' }
  return { part: (n: string) => made[n] ?? part(n), fresh: (n: string) => get(NEW[n]), front: (n: string) => get('q' + NEW[n][1]), feathers: file.feathers, neck: file.neck }
}
