import * as THREE from 'three'
import type { Ctx } from '../core/types'
import { readPlant } from '../plants/format'
/* The real points of a plant as it is drawn (place, lean, mirror, width, turn: as plants/shade.ts), so that what sits or walks there touches it.
   Wind is not followed: only things whose points hardly sway are used (logs, stumps, rafts, low bark). */
export interface Skin { n: number; /** world */ p: Float32Array; nrm: Float32Array; sway: Float32Array; what: Uint8Array; /** neighbours along triangle edges */ next: number[][] }
export async function surfaces(ctx: Ctx) {
  const plants = await ctx.ready('plants') as any, data: Float32Array | undefined = plants?.api?.uniforms?.uPlace?.value?.image?.data, P = ctx.world.places, files = new Map<string, Promise<any>>()
  const skin = async (i: number): Promise<Skin | null> => {
    const name = P.kinds[P.kind[i]], whole = name.replace(/^P_/, '').replace(/_\d+$/, ''), id = [whole, whole.replace(/_(tree|thin|young|shrub|herb|clump|raft|vine|log)$/, '')].find(q => ctx.load.has(`plants/${q}.bin`))
    if (!id) return null
    let f = files.get(id); if (!f) files.set(id, f = readPlant(ctx.load, id, 'later', [0]).catch(() => null))
    const plant = await f, v = plant?.variants.find((q: any) => q.name === name), m = v?.stages[0]?.solid; if (!m) return null
    const d = data ? data.subarray(i * 12, i * 12 + 12) : [P.x[i], P.y[i], P.z[i], P.size[i], P.turn[i], P.leanX[i], P.leanZ[i], 0, 0, 0, 0, 1], size = d[3], W = Math.abs(d[11]) || 1, mir = Math.sign(d[11]) || 1
    const c = Math.cos(d[4]), s = Math.sin(d[4]), a = new THREE.Vector3(d[5], 1, d[6]).normalize(), axis = new THREE.Vector3(a.z, 0, -a.x), t = new THREE.Vector3, u = new THREE.Vector3
    const stand = (x: number, y: number, z: number) => { t.set(c * x + s * z, y, c * z - s * x); u.crossVectors(axis, t); const k = axis.dot(t) / (1 + a.y); return t.multiplyScalar(a.y).add(u).addScaledVector(axis, k) }
    const n = m.position.length / 4, p = new Float32Array(n * 3), nr = new Float32Array(n * 3), sway = new Float32Array(n), what = new Uint8Array(n), h = v.size / 32767
    for (let q = 0; q < n; q++) { let x = m.position[q * 4] * h, y = m.position[q * 4 + 1] * h / W, z = m.position[q * 4 + 2] * h; x = x * d[11] + d[9] * y * y; z = z * W + d[10] * y * y
      stand(x * size, y * size, z * size); p.set([t.x + d[0], t.y + d[1], t.z + d[2]], q * 3); stand(m.normal[q * 4] / 127 * mir, m.normal[q * 4 + 1] / 127, m.normal[q * 4 + 2] / 127); nr.set([t.x, t.y, t.z], q * 3); sway[q] = Math.max(0, m.normal[q * 4 + 3] / 127); what[q] = m.position[q * 4 + 3] & 3 }
    let made: number[][] | null = null
    const neighbours = () => { if (made) return made; const next: number[][] = made = Array.from({ length: n }, () => []), I = m.index; for (let q = 0; q < I.length; q += 3) for (let e = 0; e < 3; e++) { const x = I[q + e], y = I[q + (e + 1) % 3]; if (!next[x].includes(y)) next[x].push(y); if (!next[y].includes(x)) next[y].push(x) }; return next }
    return { n, p, nrm: nr, sway, what, get next() { return neighbours() } }
  }
  /** things whose kind matches, within r of a place, nearest first */
  const find = (kind: RegExp, x: number, z: number, r: number) => { const out: [number, number][] = []; ctx.world.near(x, z, r, i => { const d = Math.hypot(P.x[i] - x, P.z[i] - z); if (d < r && kind.test(P.kinds[P.kind[i]])) out.push([d, i]) }); return out.sort((a, b) => a[0] - b[0]).map(o => o[1]) }
  const points = new Map<number, Promise<Float32Array | null>>(), at = new THREE.Vector3
  /** how many points of drawn plants (and of the ground) stand between an eye and a spot: 0 = it can be seen */
  const hidden = async (p: THREE.Vector3, eye: THREE.Vector3): Promise<number> => {
    const dx = p.x - eye.x, dy = p.y - eye.y, dz = p.z - eye.z, l2 = dx * dx + dy * dy + dz * dz, near: number[] = []; let n = 0
    for (let t = .1; t < .95; t += .08) if (ctx.world.height(eye.x + dx * t, eye.z + dz * t) > eye.y + dy * t) n += 20
    ctx.world.near((p.x + eye.x) / 2, (p.z + eye.z) / 2, Math.sqrt(l2) / 2 + 1.5, i => { const t = Math.max(0, Math.min(1, ((P.x[i] - eye.x) * dx + (P.z[i] - eye.z) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(P.x[i] - eye.x - dx * t, P.z[i] - eye.z - dz * t) < 1.5) near.push(i) })
    for (const i of near) { let k = points.get(i); if (!k) { points.set(i, k = skin(i).then(s => s && s.p)); if (points.size % 6 === 0) await new Promise(r => setTimeout(r)) } // every few new plants a picture may be drawn in between
      const s = await k; if (!s) continue
      for (let q = 0; q < s.length && n < 60; q += 3) { const x = s[q] - eye.x, y = s[q + 1] - eye.y, z = s[q + 2] - eye.z, t = (x * dx + y * dy + z * dz) / l2; if (t < .05 || t > .98) continue
        // near the spot itself its own stem does not count
        if (at.set(x - dx, y - dy, z - dz).lengthSq() < .006) continue
        if (at.set(x - dx * t, y - dy * t, z - dz * t).lengthSq() < .0012 + .002 * t) n++ } }
    return n
  }
  return { skin, find, hidden }
}
