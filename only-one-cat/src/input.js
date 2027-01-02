// Keys, mouse, pad and touch as one thing. Call step() at the start of a frame and end() after everybody has read it. No menus.
export default function input(ctx) {
  const el = ctx.renderer.domElement, keys = new Set(), subs = {}, move = { x: 0, y: 0 }, look = { x: 0, y: 0 }
  const api = { move, look, run: false, act: false, jump: false, any: false, touch: matchMedia('(pointer: coarse)').matches, locked: false, step, end,
    on(name, fn) { (subs[name] ||= new Set()).add(fn); return () => subs[name].delete(fn) } }
  const emit = (n, v) => subs[n]?.forEach(f => f(v))
  const press = n => { api[n] = true; emit(n) }, any = () => { api.any = true; emit('any') }
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); if (e.repeat) return; keys.add(e.code); any()
    if (e.code === 'Space') press('jump'); if (e.code === 'KeyE' || e.code === 'Enter') press('act'); if (e.code === 'KeyR') emit('restart') })
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); stick = null; knob(false); api.holding = false })

  // mouse: a click into the picture takes the pointer; if that is refused, dragging does the same
  let drag = null
  const lock = () => { try { el.requestPointerLock?.()?.catch?.(() => {}) } catch {} }; api.lock = () => { if (!api.touch) lock() }
  document.addEventListener('pointerlockchange', () => { api.locked = document.pointerLockElement === el; emit('lock', api.locked) })
  // touch: left half is a stick that starts under the thumb, right half looks; a tap or the round button acts
  let stick = null; const fingers = new Map()
  const ui = document.createElement('div'); ui.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:5'; document.body.append(ui)
  const dot = (size, css) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;width:${size}px;height:${size}px;border-radius:50%;box-sizing:border-box;border:2px solid #fff9;background:#ffffff26;display:none;${css}`; ui.append(d); return d }
  const ring = dot(112, ''), nub = dot(48, ''), button = dot(76, 'right:calc(26px + env(safe-area-inset-right));bottom:calc(34px + env(safe-area-inset-bottom));pointer-events:auto;touch-action:none;opacity:0')
  api.button = button
  const showTouch = () => { api.touch = true; button.style.display = 'block' }; if (api.touch) showTouch()
  button.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); any(); press('act'); api.holding = true }); for (const n of ['pointerup', 'pointercancel']) button.addEventListener(n, () => api.holding = false)
  const at = (d, x, y, s) => { d.style.left = x - s / 2 + 'px'; d.style.top = y - s / 2 + 'px' }
  function knob(on) { ring.style.display = nub.style.display = on ? 'block' : 'none'; if (on) { at(ring, stick.x, stick.y, 112); at(nub, stick.x + stick.dx * 56, stick.y + stick.dy * 56, 48) } }
  el.addEventListener('pointerdown', e => { any(); try { el.setPointerCapture(e.pointerId) } catch {}
    if (e.pointerType !== 'mouse') { showTouch(); if (e.clientX < innerWidth / 2 && !stick) { stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; knob(true) } else fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }); return }
    if (api.locked) { if (e.button === 0) { press('act'); api.holding = true } return }
    drag = { x: e.clientX, y: e.clientY, far: 0, button: e.button }; lock() })
  el.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') { if (stick?.id === e.pointerId) { let dx = (e.clientX - stick.x) / 56, dy = (e.clientY - stick.y) / 56; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l } stick.dx = dx; stick.dy = dy; knob(true) }
      const f = fingers.get(e.pointerId); if (f) { look.x += (e.clientX - f.x) * 1.6; look.y += (e.clientY - f.y) * 1.6; f.far += Math.abs(e.clientX - f.x) + Math.abs(e.clientY - f.y); f.x = e.clientX; f.y = e.clientY } return }
    if (api.locked) { look.x += e.movementX; look.y += e.movementY } else if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; look.x += dx * 1.4; look.y += dy * 1.4; drag.far += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY } })
  const up = e => { if (stick?.id === e.pointerId) { stick = null; knob(false) } const f = fingers.get(e.pointerId); if (f) { fingers.delete(e.pointerId); if (f.far < 12 && performance.now() - f.t < 300) press('act') }
    if (e.pointerType === 'mouse') { // a plain click without pointer lock still acts
      if (drag && drag.far < 6 && drag.button === 0 && !api.locked && document.pointerLockElement !== el && refused) press('act'); drag = null; api.holding = false } }
  let refused = !el.requestPointerLock; document.addEventListener('pointerlockerror', () => refused = true)
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('contextmenu', e => e.preventDefault())

  let was = []
  const dead = v => Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84
  function step(dt = 1 / 60) {
    let x = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    let y = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0)
    let run = keys.has('ShiftLeft') || keys.has('ShiftRight')
    if (stick) { x += stick.dx; y -= stick.dy; if (Math.hypot(stick.dx, stick.dy) > .97) run = true }
    const p = [...(navigator.getGamepads?.() || [])].find(p => p?.connected)
    if (p) { const ax = dead(p.axes[0]), ay = dead(p.axes[1]); x += ax; y -= ay; if (Math.hypot(ax, ay) > .95 || p.buttons[5]?.pressed || p.buttons[10]?.pressed) run = true
      look.x += dead(p.axes[2] || 0) * 900 * dt; look.y += dead(p.axes[3] || 0) * 650 * dt
      const b = p.buttons.map(b => b.pressed), edge = i => b[i] && !was[i]; if (b.some((v, i) => v && !was[i])) any(); if (edge(0)) press('jump'); if (edge(2) || edge(1) || edge(7)) press('act'); if (edge(9)) emit('restart'); was = b }
    const l = Math.hypot(x, y); move.x = l > 1 ? x / l : x; move.y = l > 1 ? y / l : y; api.run = run
  }
  function end() { api.act = api.jump = api.any = false; look.x = look.y = 0 }
  return api
}
