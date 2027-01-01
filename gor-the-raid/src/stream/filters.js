// Turns columns of numbers into a form that squeezes well, and back, without any loss. Used by the packer (node) and by the loader's worker (browser).
// A filter is written as [kind, k, w]:  'p' only sorted into byte planes, elements k apart belong together   'd' difference to the element k before, then planes   'g' picture of width w with k numbers per point: difference to left + above - above left, then planes   'i' triangle list (each corner as difference to the highest so far)   'r' as it is
const OF = { f32: Uint32Array, u32: Uint32Array, u16: Uint16Array, i16: Uint16Array, u8: Uint8Array, i8: Uint8Array }
const ints = (a, type) => new OF[type](a.buffer, a.byteOffset, a.byteLength / OF[type].BYTES_PER_ELEMENT)
/** planes: all lowest bytes of lane 0, then of lane 1 .., then the next bytes */
function split(v, k) { const B = v.BYTES_PER_ELEMENT, n = v.length, out = new Uint8Array(n * B); let o = 0; for (let b = 0; b < B; b++) for (let c = 0; c < k; c++) for (let i = c; i < n; i += k) out[o++] = v[i] >>> (b * 8); return out }
function join(src, n, type, k) { const T = OF[type], B = T.BYTES_PER_ELEMENT; if (B === 1 && k === 1) return new Uint8Array(src); const out = new T(n); let o = 0; for (let b = 0; b < B; b++) { const s = b * 8; for (let c = 0; c < k; c++) if (b) for (let i = c; i < n; i += k) out[i] |= src[o++] << s; else for (let i = c; i < n; i += k) out[i] = src[o++] } return out }
/** small negative numbers become small positive ones */
const zig = (d, bits) => { const s = 32 - bits; d = (d << s) >> s; return ((d << 1) ^ (d >> 31)) >>> 0 }
export function encode(a, type, [kind, k = 1, w = 0]) {
  const v = ints(a, type), n = v.length, bits = v.BYTES_PER_ELEMENT * 8; if (kind === 'r') return new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice(); if (kind === 'p') return split(v, k); const d = new v.constructor(n)
  if (kind === 'd') for (let i = 0; i < n; i++) d[i] = zig(v[i] - (i >= k ? v[i - k] : 0), bits)
  else if (kind === 'g') { const row = w * k; for (let i = 0; i < n; i++) { const l = i % row >= k, u = i >= row; d[i] = zig(v[i] - ((l ? v[i - k] : 0) + (u ? v[i - row] : 0) - (l && u ? v[i - row - k] : 0)), bits) } }
  else if (kind === 'i') { let top = 0; for (let i = 0; i < n; i++) { d[i] = zig(top - v[i], bits); if (v[i] >= top) top = v[i] + 1 } k = 1 }
  return split(d, k) }
/** src: exactly the bytes encode() gave; n: how many numbers. Returns the bytes of the column in their own buffer */
export function decode(src, type, n, [kind, k = 1, w = 0]) {
  if (kind === 'r') return new Uint8Array(src); const v = join(src, n, type, kind === 'i' ? 1 : k); if (kind === 'p') return new Uint8Array(v.buffer, v.byteOffset, v.byteLength)
  if (kind === 'd') { for (let i = 0; i < k && i < n; i++) v[i] = (v[i] >>> 1) ^ -(v[i] & 1); for (let i = k; i < n; i++) v[i] = ((v[i] >>> 1) ^ -(v[i] & 1)) + v[i - k] }
  else if (kind === 'g') { const row = w * k; for (let i = 0; i < n; i++) { const l = i % row >= k, u = i >= row; v[i] = ((v[i] >>> 1) ^ -(v[i] & 1)) + (l ? v[i - k] : 0) + (u ? v[i - row] : 0) - (l && u ? v[i - row - k] : 0) } }
  else if (kind === 'i') { let top = 0; for (let i = 0; i < n; i++) { const x = top - ((v[i] >>> 1) ^ -(v[i] & 1)); v[i] = x; if (v[i] >= top) top = v[i] + 1 } }
  return new Uint8Array(v.buffer, v.byteOffset, v.byteLength) }
