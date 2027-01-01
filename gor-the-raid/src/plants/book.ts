import * as THREE from 'three'
import type { RawMesh } from './raw'
import { sorted } from './table'
/** as many species at most; tag of an entry = species + SPECIES * lump */ export const SPECIES = 128
/* ONE set of buffers for the points and triangles of all plants, and lists that say what to draw of it.
   A picture needs one call per material (WEBGL_multi_draw), no matter how many kinds of plants there are. */
/** a piece of the common buffers. from[k] = index values of triangles with out >= k / 255 (they come first) */
export interface Piece { size: number; start: number; count: number; from: Uint32Array; /** its points: the first, how many */ base: number; points: number }
export class Book {
  geometry = new THREE.InstancedBufferGeometry; private np = 0; private ni = 0; private gl: WebGL2RenderingContext; private room = [0, 0]; private own: { name: string; b: WebGLBuffer; /** bytes a point */ w: number }[] = []
  /** The points lie ONLY on the card, there is no copy in the memory of the processor. points, corners = room from the start; it grows by an eighth (copied from card to card), and trim() cuts it to what is used */
  constructor(private r: THREE.WebGLRenderer, points = 65536, corners = 3 * 65536) { this.gl = r.getContext() as WebGL2RenderingContext; this.geometry.instanceCount = 1; this.geometry.setDrawRange(0, 0); this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3, Infinity); this.resize(points, corners) }      // three.js itself draws nothing, Draws does
  get bytes() { return this.room[0] * 20 + this.room[1] * 4 }
  get used() { return { points: this.np, triangles: this.ni / 3 } }
  /** new buffers of that size with the old content. An index buffer may only ever be that, so it is bound as one first, outside of every vertex array */
  private resize(points: number, corners: number) {
    const gl = this.gl, G = this.geometry, old = this.own, all = [['position', 4, gl.SHORT, 2, false], ['normal', 4, gl.BYTE, 1, true], ['uv', 2, gl.UNSIGNED_SHORT, 2, true], ['extra', 4, gl.UNSIGNED_BYTE, 1, true], ['index', 1, gl.UNSIGNED_INT, 4, false]] as const
    gl.bindVertexArray(null)
    this.own = all.map(([name, k, , size], q) => { const b = gl.createBuffer()!, n = q < 4 ? points : corners, w = k * size, to = q < 4 ? gl.ARRAY_BUFFER : gl.ELEMENT_ARRAY_BUFFER; gl.bindBuffer(to, b); gl.bufferData(to, n * w, gl.STATIC_DRAW); if (old[q]) { gl.bindBuffer(gl.COPY_READ_BUFFER, old[q].b); gl.copyBufferSubData(gl.COPY_READ_BUFFER, to, 0, 0, (q < 4 ? this.np : this.ni) * w); gl.bindBuffer(gl.COPY_READ_BUFFER, null) } gl.bindBuffer(to, null); return { name, b, w } })
    G.dispose(); for (const o of old) gl.deleteBuffer(o.b)      // dispose() also forgets the vertex arrays made with the old ones
    all.forEach(([name, k, type, size, norm], q) => { const a = new (THREE.GLBufferAttribute as any)(this.own[q].b, type, k, size, q < 4 ? points : corners, norm); if (q < 4) G.setAttribute(name, a); else G.index = a }); this.room = [points, corners]; this.r.resetState() }
  /** everything has come: give back what is left over, if it is worth it. New buffers and copying 140 MB hold the page up for 170 to 250 ms (N1, measured 25 Dec): not for 2 MB */
  trim(least = 16e6) { if ((this.room[0] - this.np) * 20 + (this.room[1] - this.ni) * 4 > least) this.resize(Math.max(1, this.np), Math.max(3, this.ni)) }
  add(raw: RawMesh): Piece { const m = sorted(raw), from = m.from!, gl = this.gl
    const n = m.p.length / 4, k = m.i.length, [P, C] = this.room; if (this.np + n > P || this.ni + k > C) this.resize(this.np + n > P ? Math.ceil(Math.max(this.np + n, P * 1.125)) : P, this.ni + k > C ? Math.ceil(Math.max(this.ni + k, C * 1.125)) : C)
    const I = new Uint32Array(k); for (let q = 0; q < k; q++) I[q] = m.i[q] + this.np
    for (const [q, d] of [m.p, m.n, m.u, m.e, I].entries()) { const o = this.own[q]; gl.bindBuffer(gl.COPY_WRITE_BUFFER, o.b); gl.bufferSubData(gl.COPY_WRITE_BUFFER, (q < 4 ? this.np : this.ni) * o.w, d) } gl.bindBuffer(gl.COPY_WRITE_BUFFER, null)
    const r = { size: m.size, start: this.ni * 4, count: k, from, base: this.np, points: n }; this.np += n; this.ni += k; return r }
  /** other triangles on the points of a piece that is there already. out = pairs: distance value, number of triangles, largest value first */
  more(p: Piece, i: Uint16Array | Uint32Array, out: number[]): Piece { const gl = this.gl, k = i.length, C = this.room[1]; if (this.ni + k > C) this.resize(this.room[0], Math.ceil(Math.max(this.ni + k, C * 1.125))); const I = new Uint32Array(k); for (let q = 0; q < k; q++) I[q] = i[q] + p.base; const o = this.own[4]; gl.bindBuffer(gl.COPY_WRITE_BUFFER, o.b); gl.bufferSubData(gl.COPY_WRITE_BUFFER, this.ni * o.w, I); gl.bindBuffer(gl.COPY_WRITE_BUFFER, null)
    const from = new Uint32Array(256); for (let q = 0; q < out.length; q += 2) from[out[q]] = out[q + 1] * 3; for (let q = 254; q >= 0; q--) from[q] += from[q + 1]; const r = { size: p.size, start: this.ni * 4, count: k, from, base: p.base, points: p.points }; this.ni += k; return r }
}
export const WIDE = 1024, REGION = 8192, REGIONS = 5
const data = (rows: number, uint = false) => { const n = WIDE * rows * 4, t = new THREE.DataTexture(uint ? new Uint32Array(n) : new Float32Array(n), WIDE, rows, uint ? THREE.RGBAIntegerFormat : THREE.RGBAFormat, uint ? THREE.UnsignedIntType : THREE.FloatType); if (uint) t.internalFormat = 'RGBA32UI'; t.needsUpdate = true; return t }
/** a data picture that grows; write into .d, then touch(first, count) in numbers (4 per pixel) */
export class Column { tex!: THREE.DataTexture; d: any; n = 0; /** is on the card, so parts are enough from now on */ private there = false
  constructor(rows: number, private uint = false) { this.make(rows) }
  private make(rows: number) { this.there = false; const t = this.tex = data(rows, this.uint); this.d = t.image.data; t.onUpdate = () => { if (t === this.tex) this.there = true } }
  /** makes room for n numbers and returns where they start */
  take(n: number) { const at = this.n; this.n += n; if (this.n > this.d.length) { const old = this.d; let r = this.tex.image.height; while (r * WIDE * 4 < this.n) r *= 2; this.tex.dispose(); this.make(r); this.d.set(old) } return at }
  touch(first: number, count: number) { const W = WIDE * 4; if (this.there) for (let a = first; a < first + count;) { const e = Math.min(first + count, (Math.floor(a / W) + 1) * W), s = a & ~3; this.tex.addUpdateRange(s, ((e + 3) & ~3) - s); a = e } if (count) this.tex.needsUpdate = true }
}
/** what one pass draws: per material a row of entries (which triangles, how many copies), and the list of plants the copies stand for */
export class Draws {
  table = new Column(REGION * REGIONS * 2 / WIDE); list: Column; n = new Int32Array(REGIONS); /** pieces that found no room, per region (must stay 0) */ lost = new Int32Array(REGIONS); ids = 0
  count = Array.from({ length: REGIONS }, () => new Int32Array(REGION)); offset = Array.from({ length: REGIONS }, () => new Int32Array(REGION)); copies = Array.from({ length: REGIONS }, () => new Int32Array(REGION)); triangles = new Float64Array(REGIONS)
  constructor(max: number) { this.list = new Column(Math.ceil(max / WIDE / 4), true) }
  clear() { this.n.fill(0); this.lost.fill(0); this.triangles.fill(0); this.ids = 0 }
  /** size, first (place in the list, or first twig), plant (or -1), tag; then the four distances */
  put(r: number, start: number, count: number, copies: number, size: number, first: number, plant: number, tag: number, a: number, b: number, c: number, e: number) { if (count < 3 || copies < 1) return; const k = this.n[r]; if (k >= REGION) { this.lost[r]++; return } this.n[r]++; this.count[r][k] = count; this.offset[r][k] = start; this.copies[r][k] = copies; this.triangles[r] += count / 3 * copies
    const d = this.table.d, o = (r * REGION + k) * 8; d[o] = size; d[o + 1] = first; d[o + 2] = plant; d[o + 3] = tag; d[o + 4] = a; d[o + 5] = b; d[o + 6] = c; d[o + 7] = e }
  send() { for (let r = 0; r < REGIONS; r++) this.table.touch(r * REGION * 8, this.n[r] * 8); this.list.touch(0, this.ids) }
}
/** lets a mesh that was added with frame.add draw region r of the current Draws */
export function multi(renderer: THREE.WebGLRenderer, now: () => Draws, meshes: THREE.Mesh[], r: number) {
  const gl = renderer.getContext() as WebGL2RenderingContext, ext = drawId(renderer), where = new WeakMap<WebGLProgram, WebGLUniformLocation | null>()
  for (const m of meshes) m.userData.nothing = () => !now().n[r]      // for core/frame.ts: nothing of this kind in this pass, so not even its program is set (N1)
  for (const m of meshes) m.onAfterRender = () => { const q = now(), n = q.n[r]; if (!n) return; const I = renderer.info.render
    if (ext) ext.multiDrawElementsInstancedWEBGL(gl.TRIANGLES, q.count[r], 0, gl.UNSIGNED_INT, q.offset[r], 0, q.copies[r], 0, n)
    else { const p = gl.getParameter(gl.CURRENT_PROGRAM) as WebGLProgram; if (!where.has(p)) where.set(p, gl.getUniformLocation(p, 'uDrawId')); const u = where.get(p)!; for (let k = 0; k < n; k++) { gl.uniform1i(u, k); gl.drawElementsInstanced(gl.TRIANGLES, q.count[r][k], gl.UNSIGNED_INT, q.offset[r][k], q.copies[r][k]) } }
    I.triangles += q.triangles[r] }
}
let known: any; const drawId = (r: THREE.WebGLRenderer) => known === undefined ? known = new URLSearchParams(location.search).has('nomulti') ? null : r.getContext().getExtension('WEBGL_multi_draw') : known
/** the number of the entry is DRAW in the shader; the extension line has to be the very first one */
export function numbered(r: THREE.WebGLRenderer, materials: THREE.RawShaderMaterial[]) { const head = drawId(r) ? '#extension GL_ANGLE_multi_draw : require\n#define DRAW gl_DrawID\n' : '#define DRAW uDrawId\n#define LOOP\n'; for (const m of materials) if (!m.vertexShader.startsWith('#')) m.vertexShader = head + m.vertexShader }
