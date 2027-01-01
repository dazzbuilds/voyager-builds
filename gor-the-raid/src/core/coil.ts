/* Files of numbers as they travel (scripts/coil.py): every number is the step from the one `stride` places before (in a grid: from its three neighbours), low bytes first, then the next ones. That packs to about half. Here they become exactly the bytes again that the game knows.
   "COIL", length of the list, list [{ t type, o offset, n count, s stride, q steps per 1 (0: whole numbers), w width of a grid }], then the bytes; what no entry names is as it was. */
const WIDE: Record<string, number> = { f32: 4, u32: 4, i32: 4, u16: 2, i16: 2, u8: 1, i8: 1 }
export interface Piece { t: string; o: number; n: number; s: number; q: number; w: number }
export const coiled = (b: ArrayBuffer) => b.byteLength > 8 && new Uint32Array(b, 0, 1)[0] === 0x4c494f43
export function uncoil(b: ArrayBuffer): ArrayBuffer {
  const long = new Uint32Array(b, 4, 1)[0], list = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, long))).parts as Piece[], from = new Uint8Array(b, 8 + long), out = from.slice()
  for (const { t, o, n, s, q, w } of list) { const k = WIDE[t], a = k === 4 ? new Int32Array(out.buffer, o, n) : k === 2 ? new Uint16Array(out.buffer, o, n) : new Uint8Array(out.buffer, o, n), b0 = o, b1 = o + n, b2 = o + 2 * n, b3 = o + 3 * n
    if (k === 4) for (let i = 0; i < n; i++) { const z = from[b0 + i] | from[b1 + i] << 8 | from[b2 + i] << 16 | from[b3 + i] << 24; a[i] = (z >>> 1 ^ -(z & 1)) + (i >= s ? a[i - s] : 0) }
    else if (k === 2) for (let i = 0; i < n; i++) { const z = from[b0 + i] | from[b1 + i] << 8, d = z >>> 1 ^ -(z & 1); a[i] = d + (w ? (i % w ? a[i - 1] : 0) + (i >= w ? a[i - w] - (i % w ? a[i - w - 1] : 0) : 0) : i >= s ? a[i - s] : 0) }
    else for (let i = 0; i < n; i++) { const z = from[b0 + i]; a[i] = (z >>> 1 ^ -(z & 1)) + (i >= s ? a[i - s] : 0) }
    if (q) { const f = new Float32Array(out.buffer, o, n); for (let i = 0; i < n; i++) f[i] = a[i] / q } }
  return out.buffer }
