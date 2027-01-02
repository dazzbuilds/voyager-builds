import type { CreateSystem } from '../core/types'
import { WINTER } from '../winter/land'
import { CSS } from './style'
import { frost } from './frost'
import { createGuide, GUIDE_CSS } from './guide'
import { SETTINGS, onSettings } from '../core/settings'
import { apply, START } from '../core/quality'
import { rush } from '../core/late'
import type { SoundApi } from '../sound/api'
import type { WalkApi } from '../walk/api'
/* Everything that lies over the picture: opening screen, title cards, what to do, the action prompt, hints, subtitles, aiming dot, frost and hurt edges, black bars, fades, pause, end card. DOM and CSS inside ctx.hud, as quiet as a film.
   Subtitles come by themselves from event 'line'. Pause: a lost pointer lock (Escape) emits 'pause'. Tests (?manual): start() and end() resolve at once and show nothing; ?ui=show shows them all the same. */
export interface UiApi {
  /** `ready`: 0..1, how much of what is still being built is there. Who clicks earlier keeps the opening screen until then (at most 30 s; a second click goes at once): the picture stands still again and again while the card builds */ start(ready?: () => number): Promise<void>
  title(big: string, small?: string, seconds?: number): void
  goal(text: string | null): void
  prompt(text: string | null, key?: string, hold?: number): void
  hint(text: string, seconds?: number): void
  /** a hint stands on the picture */ readonly hinting: boolean
  fade(to: number, seconds?: number, colour?: string): Promise<void>
  bars(on: boolean): void
  aim(draw: number | null, hit?: boolean): void
  /** the small eyes over men who have not seen him: x, y in 0..1 of the picture, k how far open */ eyes(list: { x: number; y: number; k: number }[]): void
  state(hurt: number, cold: number): void
  end(rows: [string, string][]): Promise<void>
}
declare module '../core/types' { interface EventMap { line: { name: string; who: string; text: string; seconds: number }; pause: boolean; /** chosen in the guide: begin there */ part: string } }
const CONTROLS: [string, string][] = [['Mouse', 'look'], ['W A S D', 'walk'], ['Shift', 'run'], ['Space', 'dodge'], ['C', 'crouch'], ['E', 'act'], ['Left mouse', 'strike, hold for a heavy blow'], ['Right mouse', 'aim, then left mouse: throw the axe'], ['R', 'call the axe back'], ['Q', 'block; at the last moment: parry'], ['F', 'kick; a beaten man: finish him'], ['V', 'headbutt'], ['T', 'hold: the Stillness'], ['X', 'rage, when the vein is full'], ['Z', 'keep the eye on one enemy'], ['Tab', 'what to do'], ['M', 'sound'], ['H', 'how to play']]
const cl = (x: number) => x > 0 ? Math.min(1, x) : 0

export const create: CreateSystem = async ctx => {
  if (!WINTER) return
  const manual = ctx.query.has('manual'), quiet = manual && ctx.query.get('ui') !== 'show', canvas = ctx.renderer.domElement
  const el = (cls: string, parent: Element, text?: string, tag = 'div') => { const e = document.createElement(tag); e.className = cls; if (text !== undefined) e.textContent = text; parent.append(e); return e as HTMLElement }
  const style = document.createElement('style'); style.textContent = CSS + GUIDE_CSS; document.head.append(style)
  for (const f of ['gor-text', 'gor-italic', 'gor-name']) void document.fonts?.load(`20px ${f}`).catch(() => {})
  const ui = el('ui', ctx.hud)
  // ---- from the bottom up: own state, fade, bars, then words
  const cold = el('layer frost', ui), rime = el('', cold, undefined, 'i'), hurt = el('layer hurt', ui); el('', hurt, undefined, 'i')
  const veil = el('layer fade', ui); el('bar a', ui); el('bar z', ui)
  const aim = el('aim', ui), dot = el('', aim, undefined, 'b'), mark = el('', aim, undefined, 's')
  let aims = false; const lids: HTMLElement[] = []
  const goal = el('goal in', ui), goalLine = el('line', goal); el('', goalLine, undefined, 'i'); const goalText = el('', goalLine, undefined, 'span')
  const sub = el('line', el('in', el('row sub', ui))), who = el('who sc', sub, '', 'span'), said = el('said', sub, '', 'span'), subIn = sub.parentElement!
  const promptIn = el('in', el('row prompt', ui)), promptLine = el('line', promptIn), key = el('key', promptLine, undefined, 'span'), keyText = el('', key, undefined, 'span'), promptText = el('', promptLine, '', 'span')
  key.insertAdjacentHTML('beforeend', '<svg><rect pathLength="100"/></svg>'); const ring = key.querySelector('rect')!
  const hintIn = el('in', el('row hint', ui)), hintText = el('line', hintIn)
  const card = el('card', ui), cardLine = el('line', card), big = el('big', cardLine, '', 'span'), small = el('small', cardLine, '', 'span')

  const timers: Record<string, number> = {}, later = (name: string, seconds: number, f: () => void) => { clearTimeout(timers[name]); timers[name] = window.setTimeout(f, seconds * 1000) }
  const on = (e: HTMLElement, v: boolean) => e.classList.toggle('on', v), flow = (e: HTMLElement) => void e.offsetWidth
  // ---- what to do
  let task: string | null = null, hidden = 0
  const showGoal = (seconds: number) => { if (!task) return; on(goal, true); later('goal', seconds, () => { on(goal, false); hidden = performance.now() }) }
  // ---- screens (opening, pause, end): while one is up, the walker does not hear the keys
  let screen: HTMLElement | null = null, playing = false, ending = false, paused: HTMLElement | null = null
  const raise = (cls: string) => { const s = el('full ' + cls, ui); el('veil', s); ui.classList.add('screen'); screen = s; return s }
  const drop = (s: HTMLElement, after: number) => { s.classList.remove('on'); s.classList.add('gone'); if (screen === s) { screen = null; ui.classList.remove('screen') } setTimeout(() => s.remove(), after * 1000) }
  const controls = (s: HTMLElement) => { const k = el('keys', s); for (const [name, what] of CONTROLS) { const q = el('', k, undefined, 'span'); el('', q, name, 'b'); q.append(what) } }
  /** the guide, the parts, the credits: on the first screen and in the pause */
  const menu = (s: HTMLElement) => { const m = el('menu', s); for (const [id, name] of [['first', 'How to play'], ['parts', 'Choose a part'], ['settings', 'Settings'], ['credits', 'Credits']]) { const b = el('', m, name, 'button'); b.addEventListener('click', e => { e.stopPropagation(); read(id) }) } }
  const locked = () => document.pointerLockElement === canvas
  const lock = () => { if (locked() || !matchMedia('(any-pointer: fine)').matches) return; try { const p = canvas.requestPointerLock?.() as unknown as Promise<void> | undefined; p?.catch?.(() => {}) } catch { /* not allowed here */ } }
  // ---- pause
  let held = false
  const pause = (v: boolean) => {
    clearTimeout(timers.pause); if (v === !!paused || v && (ending || screen)) return
    if (v) { const s = paused = raise('pause'); el('paused', s, 'Paused \u2013 click to go on'); el('muted', s, 'Sound is off \u00b7 M turns it on'); menu(s); controls(s); flow(s); on(s, true)
      s.addEventListener('click', () => { lock(); if (!held || !matchMedia('(any-pointer: fine)').matches) pause(false) /* a browser that never gave the pointer: go on without it */ }) }
    else { drop(paused!, .4); paused = null }
    ctx.events.emit('pause', v)
  }
  // ---- the guide: H at any time. Out of the game it stops the game and goes straight back into it
  let back = false; const fine = matchMedia('(any-pointer: fine)')
  const guide = createGuide(ui, {
    muted: () => muted,
    closed() { if (!back) return; back = false; lock(); if (!held || !fine.matches) pause(false) /* else the pointer comes back and ends the pause; if the browser keeps it, the pause screen stays */ },
    part(id) { back = false; if (screen && !paused) drop(screen, 1.8); playing = true; lock(); pause(false); ctx.events.emit('part', id) } })
  const read = (id?: string) => { if (guide.on || ending) return; back = playing && !paused; if (back) { pause(true); if (locked()) document.exitPointerLock() } guide.open(id) }
  document.addEventListener('pointerlockchange', () => { if (locked()) { held = playing = true; pause(false) } else if (playing && !ending && !screen) later('pause', .3, () => pause(true)) })
  addEventListener('keydown', e => {
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey
    if (guide.on) { if (plain && e.code !== 'KeyM') { e.stopPropagation(); if (!e.repeat) guide.key(e.code) } return }
    if (e.code === 'KeyH' && plain && !e.repeat && (playing || screen) && !ending) { e.stopPropagation(); read(); return }
    if (e.code === 'Tab' && !screen) { e.preventDefault(); if (!e.repeat) showGoal(5); return }
    if (e.code === 'Escape' && !e.repeat && playing && !locked()) { if (!paused || !held) pause(!paused); return }
    if (screen && plain && e.code !== 'KeyM') e.stopPropagation() // nothing he presses here happens later in the game
  }, true)
  // ---- M: sound/ turns it off and on; here it is said, and the pause shows it while it is off
  let sound: SoundApi | undefined, muted = false; void ctx.ready('sound').then(s => { sound = s?.api as SoundApi | undefined })
  const signIn = el('in', el('row sign', ui)), signText = el('line sc', signIn)
  addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat) setTimeout(() => { const m = !!sound?.muted; if (m === muted) return; muted = m; ui.classList.toggle('mute', m); signText.textContent = m ? 'Sound off' : 'Sound on'; on(signIn, true); later('sign', 1.8, () => on(signIn, false)); guide.heard() }) }, true)
  // ---- what is set in the guide. Mouse speed lives in walk/, the picture's quality in core/; loudness is taken by osound/, camera shake by me/eye3
  let walk: WalkApi | undefined; const mouse = () => { if (walk) walk.settings.look = SETTINGS.mouse }; void ctx.ready('walk').then(s => { walk = s?.api as WalkApi | undefined; mouse() })
  const LEVEL = { auto: null, high: START.high, medium: START.middle, low: START.low }
  /* chosen by hand: whatever else steps the quality (the pace of main.ts, the level it starts with) is set back at once */
  ctx.events.on('quality', q => { const w = LEVEL[SETTINGS.picture]; if (w !== null && q.step !== w) apply(ctx, w) })
  onSettings((_, what) => { if (what === 'mouse') mouse(); else if (what === 'picture') { apply(ctx, LEVEL[SETTINGS.picture] ?? START.high); if (paused) (ctx.frame as unknown as { render(dt: number): void }).render(0) /* the game stands still: a new size would leave the picture behind the pause black */ } })
  // ---- speech
  ctx.events.on('lineend', () => { clearTimeout(timers.sub); on(subIn, false) })
  ctx.events.on('line', l => {
    if (!l.text) return; who.textContent = l.who; who.style.display = l.who ? '' : 'none'; said.textContent = l.text; on(subIn, true); later('sub', l.seconds + .6, () => on(subIn, false))
  })
  // ---- own state: css glides, we only say where to
  let rimeMade = false, wasHurt = -1, wasCold = -1
  const makeRime = () => { if (rimeMade) return; rimeMade = true; cold.insertBefore(frost(), rime) }
  if (!manual) setTimeout(makeRime, 1500)
  let wait: { resolve(): void } | null = null

  const api: UiApi = {
    start(ready = () => 1) {
      if (quiet) return Promise.resolve()
      const s = raise('start'); el('big', s, 'GOR'); el('small', s, ctx.query.get('story') === 'day' ? 'A day in the life of an orc' : 'The raid'); const go = el('go sc', s, 'Click to wake'); menu(s); controls(s); flow(s); on(s, true)
      return new Promise<void>(resolve => {
        let asked = 0, timer = 0; const KINDS = ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'pointermove', 'mousemove', 'wheel', 'contextmenu']
        /** the pointer is held already, so what the mouse does goes to the game: not yet */ const mouse = (e: Event) => { if (guide.on) return; e.stopImmediatePropagation(); if (e.type === 'click' && performance.now() - asked > 700) begin() }
        const end = () => { if (asked && !rush.dark) rush.stop(); clearInterval(timer); for (const k of KINDS) removeEventListener(k, mouse, true); s.removeEventListener('click', click) }
        const begin = () => { end(); lock(); playing = true; drop(s, 1.8); resolve(); if (asked) later('pause', .5, () => { if (held && !locked() && fine.matches) pause(true) }) }
        const click = () => { lock(); if (ready() >= 1) return begin(); asked = performance.now(); rush.start(false); for (const k of KINDS) addEventListener(k, mouse, true)
          const tell = () => { if (screen !== s) return end(); /* he chose a part in the guide */ const k = ready(); if (!guide.on && (k >= 1 || performance.now() - asked > 30000)) return begin(); go.textContent = `He wakes in a moment   ${Math.floor(k * 100)} %` }; timer = setInterval(tell, 200) as unknown as number; tell() }
        s.addEventListener('click', click) })
    },
    title(t, under, seconds = 3.5) {
      big.textContent = t; small.textContent = under ?? ''; small.style.display = under ? '' : 'none'; flow(card); on(card, true); later('card', 1.2 + seconds, () => on(card, false))
    },
    goal(text) {
      if (!text) { task = null; clearTimeout(timers.goal); on(goal, false); return }
      if (text === task) { if (!goal.classList.contains('on') && performance.now() - hidden > 10000) showGoal(5); return } // the same again: a reminder, not every picture
      const show = () => { task = text; goalText.textContent = text; showGoal(7) }
      if (task && goal.classList.contains('on')) { task = text; on(goal, false); later('goal', .7, show) } else show()
    },
    prompt(text, k = 'E', hold) {
      if (!text) { on(promptIn, false); return }
      if (promptText.textContent !== text) promptText.textContent = text
      if (keyText.textContent !== k) { keyText.textContent = k; key.classList.toggle('long', k.length > 2) }
      const h = cl(hold ?? 0); ring.style.strokeDasharray = `${h * 100} 100`; ring.style.opacity = h > 0 ? '1' : '0'; on(promptIn, true)
    },
    hint(text, seconds = 6) { hintText.textContent = text.replace(/ {4,}/g, '   \u00b7   ').replace(/ {2,3}/g, m => m.length === 2 ? '\u2002' : m); hintText.style.whiteSpace = 'pre-wrap'; on(hintIn, true); later('hint', seconds, () => on(hintIn, false)) },
    get hinting() { return hintIn.classList.contains('on') },
    fade(to, seconds = 1, colour = '#000') {
      // from clear the new colour is simply there; from a standing colour it glides too
      const from = +getComputedStyle(veil).opacity
      veil.style.transition = from < .01 ? 'none' : `opacity ${seconds}s ease, background-color ${seconds}s ease`; veil.style.backgroundColor = colour; flow(veil)
      veil.style.transition = `opacity ${seconds}s ease, background-color ${seconds}s ease`; veil.style.opacity = String(cl(to))
      wait?.resolve(); return new Promise<void>(resolve => { wait = { resolve }; later('fade', Math.max(0, seconds), resolve) })
    },
    bars(v) { ui.classList.toggle('cut', v) },
    eyes(list) { while (lids.length < list.length) { const e = el('eye', ui); e.style.cssText = 'position:absolute;width:34px;height:20px;margin:-10px 0 0 -17px;pointer-events:none;opacity:0;transition:opacity .25s'; e.innerHTML = '<svg viewBox="0 0 34 20" width="34" height="20" style="overflow:visible;filter:drop-shadow(0 0 3px #0009)"><path fill="#0005" stroke-width="1.7" stroke-linecap="round"/><circle cx="17" cy="10"/></svg>'; lids.push(e) }
      lids.forEach((e, i) => { const q = list[i]; if (!q) { e.style.opacity = '0'; return } const h = 1.2 + 7.6 * q.k, c = q.k > .5 ? `rgb(255 ${Math.round(210 - 170 * (q.k - .5) * 2)} ${Math.round(170 - 140 * (q.k - .5) * 2)})` : '#f3ead8'; e.style.opacity = String(.45 + .55 * q.k); e.style.left = q.x * 100 + '%'; e.style.top = q.y * 100 + '%'; const [p, o] = e.querySelectorAll('path,circle') as unknown as SVGElement[]; p.setAttribute('d', `M2 10 Q17 ${10 - h * 1.5} 32 10 Q17 ${10 + h * 1.5} 2 10Z`); p.setAttribute('stroke', c); o.setAttribute('r', String(4.4 * Math.max(0, q.k - .08))); o.setAttribute('fill', c) }) },
    aim(draw, hit) {
      aims = draw !== null; if (aims || !timers.hit) on(aim, aims)
      if (draw !== null) { const d = cl(draw), size = (11 - 6 * d) * Math.max(.85, Math.min(1.5, innerHeight / 1080)); dot.style.width = dot.style.height = size.toFixed(1) + 'px'; dot.style.opacity = (.5 + .5 * d).toFixed(2); dot.style.filter = `blur(${(1.1 * (1 - d)).toFixed(2)}px)` }
      if (hit && !timers.hit) { if (draw === null) dot.style.opacity = '0'; on(aim, true); mark.classList.remove('hit'); flow(mark); mark.classList.add('hit'); timers.hit = window.setTimeout(() => { timers.hit = 0; mark.classList.remove('hit'); if (!aims) on(aim, false) }, 450) }
    },
    state(h, c) {
      h = Math.round(cl(h) * 50) / 50; c = Math.round(cl(c) * 50) / 50
      if (h !== wasHurt) { wasHurt = h; hurt.style.opacity = String(Math.min(1, h * 1.25)); hurt.style.visibility = h ? '' : 'hidden'; if (!h) hurt.style.transition = 'opacity .7s ease, visibility 0s .7s'; else hurt.style.transition = 'opacity .7s ease'
        hurt.style.setProperty('--beat', (h > .66 ? .9 : h > .33 ? 1.15 : 1.5) + 's') }
      if (c !== wasCold) { wasCold = c; if (c) makeRime(); cold.style.setProperty('--cold', String(c)); cold.style.transition = c ? '--cold 1.6s ease' : '--cold 1.6s ease, visibility 0s 1.6s'; cold.style.visibility = c ? '' : 'hidden' }
    },
    end(rows) {
      if (quiet) return Promise.resolve()
      pause(false); ending = true; if (locked()) document.exitPointerLock()
      const s = raise('end'); el('big', s, 'GOR'); const day = el('day', s); for (const [n, v] of rows) { el('sc', day, n, 'span'); el('', day, v, 'b') }
      const go = el('go', s); el('key long', go, 'Click', 'span'); go.append('Another day'); flow(s); on(s, true)
      let ready = false; setTimeout(() => { ready = true; go.classList.add('ready') }, 1600) // a throwing click must not skip the day
      return new Promise<void>(resolve => s.addEventListener('click', () => { if (!ready) return; ready = false; ending = false; lock(); drop(s, 1.8); resolve() }))
    },
  }
  api.state(0, 0)
  return { api }
}
