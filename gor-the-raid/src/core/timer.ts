import type * as THREE from 'three'
/** Milliseconds, triangles and draw calls per system. Off in the real walk; costs a little when on. */
export class Timer {
  on = false; gpu: Record<string, number[]> = {}; cpu: Record<string, number[]> = {}; tris: Record<string, number> = {}; calls: Record<string, number> = {}
  private gl: WebGL2RenderingContext; private ext: any; private free: WebGLQuery[] = []; private wait: [string, WebGLQuery][] = []; private now = ''; private at = [0, 0]; private sum = new Map<string, [WebGLQuery, string][]>()
  constructor(private r: THREE.WebGLRenderer) { this.gl = r.getContext() as WebGL2RenderingContext; this.ext = this.gl.getExtension('EXT_disjoint_timer_query_webgl2') }
  /** from here on everything drawn belongs to `key` ("plants main"); '' stops */
  mark(key: string) { if (!this.on || key === this.now) return; const i = this.r.info.render
    if (this.now) { this.tris[this.now] = (this.tris[this.now] ?? 0) + i.triangles - this.at[0]; this.calls[this.now] = (this.calls[this.now] ?? 0) + i.calls - this.at[1]; if (this.ext) this.gl.endQuery(this.ext.TIME_ELAPSED_EXT) }
    this.now = key; this.at = [i.triangles, i.calls]; if (key && this.ext) { const q = this.free.pop() ?? this.gl.createQuery()!; this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q); this.wait.push([key, q]) } }
  work<T>(key: string, f: () => T): T { if (!this.on) return f(); const t = performance.now(), r = f(); this.add[key] = (this.add[key] ?? 0) + performance.now() - t; return r }
  private add: Record<string, number> = {}
  /** end of one picture */ end() { if (!this.on) return; this.mark(''); for (const k in this.add) (this.cpu[k] ??= []).push(this.add[k]); this.add = {}; this.frames.push(this.wait); this.wait = [] }
  private frames: [string, WebGLQuery][][] = []
  /** picks up finished measurements; several pieces of one system in one picture are added up */
  collect() { const g = this.gl; while (this.frames.length) { const f = this.frames[0]; if (f.length && !g.getQueryParameter(f[f.length - 1][1], g.QUERY_RESULT_AVAILABLE)) return false; const s: Record<string, number> = {}; for (const [k, q] of f) { s[k] = (s[k] ?? 0) + g.getQueryParameter(q, g.QUERY_RESULT) / 1e6; this.free.push(q) } for (const k in s) (this.gpu[k] ??= []).push(s[k]); this.frames.shift() } return true }
  clear() { this.gpu = {}; this.cpu = {}; this.tris = {}; this.calls = {} }
}
