/* Frost ferns on the edge of the eye, drawn once by code: fronds that start at the rim, curl inwards and put out side needles, thickest in the corners, with a milky rime and fine grains. */
export function frost(W = 2560, H = 1440): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d'); if (!g) return c
  let s = 4711; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  g.lineCap = 'round'
  // one frond: a curling stem, needles left and right at about 60 degrees, the long ones with needles of their own
  const frond = (x: number, y: number, a: number, len: number, w: number, depth: number, alpha: number) => {
    const step0 = depth > 1 ? 8 : depth ? 6 : 5, n = Math.max(3, Math.round(len / step0)), step = len / n; let curl = (r() - .5) * (depth ? .09 : .14)
    for (let i = 0; i < n; i++) {
      const k = i / n, nx = x + Math.cos(a) * step, ny = y + Math.sin(a) * step
      g.strokeStyle = `rgba(232,241,250,${alpha * (1 - .5 * k)})`; g.lineWidth = Math.max(.7, w * (1 - .8 * k)); g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke()
      if (depth > 1) { g.strokeStyle = `rgba(200,220,240,${.05 * (1 - k)})`; g.lineWidth = 16 * (1 - k) + 3; g.stroke() /* the milk along a stem */ }
      x = nx; y = ny; a += curl + (r() - .5) * .07; curl *= 1.025
      if (depth > 0) for (const side of [-1, 1]) if (r() < .85) frond(x, y, a + side * (.85 + (r() - .5) * .2), len * Math.sin(Math.PI * (.12 + .82 * k)) * (depth > 1 ? .3 : .24) * (.6 + r() * .6), w * .6, depth - 1, alpha * .84)
    }
  }
  // where a frond starts: on the rim, more of them towards the corners; it looks inwards, somewhat askew
  const root = (): [number, number, number, number] => {
    const along = r() * 2 - 1, t = Math.sign(along) * Math.abs(along) ** .55, side = Math.floor(r() * 4)
    const x = side < 2 ? (t + 1) / 2 * W : side === 2 ? -8 : W + 8, y = side >= 2 ? (t + 1) / 2 * H : side === 0 ? -8 : H + 8
    const inward = side === 0 ? Math.PI / 2 : side === 1 ? -Math.PI / 2 : side === 2 ? 0 : Math.PI
    return [x, y, inward + (r() - .5) * 1.7, Math.abs(t)]
  }
  for (let i = 0; i < 130; i++) { const [x, y, a, corner] = root(); frond(x, y, a, (80 + r() * r() * 260) * (.5 + .8 * corner), 3, 2, .6) }
  for (let i = 0; i < 700; i++) { const [x, y, a, corner] = root(); frond(x, y, a, (25 + r() * 75) * (.6 + .6 * corner), 1.6, 1, .42) }
  // rime: soft white along the rim and in the corners, and grains of ice
  for (let i = 0; i < 260; i++) { const [x, y, , corner] = root(), R = 30 + r() * 120 * (.4 + corner), q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, `rgba(214,228,242,${.09 + .07 * corner})`); q.addColorStop(1, 'rgba(214,228,242,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R) }
  for (let i = 0; i < 26000; i++) { const [x, y, a] = root(), d = r() * r() * 260; g.fillStyle = `rgba(238,245,252,${(1 - d / 270) * (.15 + r() * .5)})`; const q = .5 + r() * r() * 2.2; g.fillRect(x + Math.cos(a) * d + (r() - .5) * 40, y + Math.sin(a) * d + (r() - .5) * 40, q, q) }
  // a thin cold shade under the ice, so that it stands out on snow too
  const o = document.createElement('canvas'); o.width = W; o.height = H; const h = o.getContext('2d'); if (!h) return c
  h.filter = 'drop-shadow(1px 2px 2px rgba(34,56,84,.75))'; h.drawImage(c, 0, 0)
  return o
}
