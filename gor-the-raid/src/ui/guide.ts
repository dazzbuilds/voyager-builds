import { SETTINGS, RANGE, PICTURES, setSetting, type Settings } from '../core/settings'
/* The guide: what every key does, when it is worth using, who the enemies are, where to begin. Opens from the first screen, from the pause and with H. Words and pictures only; the game stands still behind it. */
type Row = [keys: string[], name: string, text: string]
interface Page { /** many short rows: name and words on one line */ tight?: boolean; id: string; name: string; picture?: string; lead: string; rows: Row[]; tip?: string }
export const PARTS: [id: string, name: string, what: string][] = [
  ['ember', 'The ember', 'Night. Follow what flies out of the dying fire'], ['lake', 'The lake', 'Over the black ice, softly'], ['wolf', 'The First Wolf', 'The axe learns to come home. Then something breaks out of the ice'],
  ['wake', 'The longhouse', 'A raider and your bare hands'], ['yard', 'The yard', 'The axe, burning roofs, the first of them'], ['stores', 'The stores', 'Three who have not heard you'],
  ['volley', 'The burning sky', 'Stop the arrows, throw the fire back'], ['ward', 'The new wall', 'Side by side with the clan, and the wolves'], ['troll', 'The troll', 'Its legs first'],
  ['ice', 'Under the ice', 'Something very long is down there'], ['ride', 'The ride', 'On its back, through their ranks'], ['duel', 'The warlord', 'One of you'], ['end', 'The fire', 'The clan, and the dead']]
export const PAGES: Page[] = [
  { id: 'first', tight: true, name: 'First steps', picture: 'first', lead: 'Look, walk, and read the line at the upper left: it says what to do.', rows: [
    [['Mouse'], 'Look', 'You walk where you look.'],
    [['W', 'A', 'S', 'D'], 'Walk', 'Deep snow holds your legs. Trodden paths are faster.'],
    [['Shift'], 'Run', 'Hold it while you walk.'],
    [['E'], 'Act', 'Whenever the sign shows: take, kneel, leap, strike the ground.'],
    [['C'], 'Crouch', 'Once to get low, once more to stand up.'],
    [['Tab'], 'What to do now', 'Shows your task again.'],
    [['H'], 'This guide', 'At any time. The game waits for you.'],
    [['Esc'], 'Pause', 'Gives the mouse back.'],
    [['M'], 'Sound', 'Off and on.']] },
  { id: 'axe', name: 'The axe', picture: 'axe', lead: 'Look at a man and strike. Gor steps in by himself, and the edge stays in the flesh.', rows: [
    [['Left mouse'], 'Strike', 'Click again and again for a row of blows.'],
    [['Left mouse', 'hold'], 'Heavy blow', 'Slower and much harder. Use it on a man who keeps his guard up, and on the troll.'],
    [['Right mouse', 'left mouse'], 'Throw', 'Hold the right button to aim, click the left. The axe stays where it hits.'],
    [['R'], 'Call it back', 'It flies home and cuts whoever stands in its way. So throw it past a man, then call.'],
    [['F'], 'Kick, finish', 'Makes room. With a fire behind him he lands in it. A man on his knees it kills.']],
    tip: 'While the axe is away you fight with your fists.' },
  { id: 'hands', name: 'Bare hands', picture: 'hands', lead: 'In the longhouse, after a throw, and when the warlord takes your axe.', rows: [
    [['Left mouse'], 'Punch', 'Click on for left, right and hook.'],
    [['V'], 'Headbutt', 'Grabs the man in front of you by the collar. Works with the axe in hand too. Not for wolves and not for the troll.'],
    [['F'], 'Kick', 'Throws him back a step.'],
    [['F'], 'By the throat', 'When he is nearly finished, with the axe or without. The sign shows F.']] },
  { id: 'alive', name: 'Staying alive', picture: 'alive', lead: 'Three ways out of a blow. The later you take them, the more they give.', rows: [
    [['Q', 'hold'], 'Block', 'Stops what comes from the front. Not the fists of the troll, and not the serpent.'],
    [['Q', 'late'], 'Parry', 'Press it just before the blow lands. Time slows, he stands open, your rage grows.'],
    [['Space'], 'Dodge', 'Goes the way you walk. In the last moment it slows time too.'],
    [['Z'], 'Keep your eye on one', 'Or the middle mouse button. Once more lets him go.']],
    tip: 'Red edges mean wounds. Stay untouched for five seconds and they close. Every kill closes some of them.' },
  { id: 'unseen', name: 'Unseen', picture: 'unseen', lead: 'At the stores. An eye stands over every man: it opens with what he sees and hears.', rows: [
    [['C'], 'Get low', 'They see you from half as far, and hardly hear you. Low behind the well, a barrel or a stack of wood nobody sees you.'],
    [['F'], 'Kill in silence', 'From behind, close to him. The sign shows F.']],
    tip: 'Do not run. Begin with the one nobody is looking at: they notice a dead man too. All three in silence give you half a vein of rage.' },
  { id: 'magic', name: 'Stillness and rage', picture: 'magic', lead: 'The First Wolf gives you two things.', rows: [
    [['T', 'hold'], 'The Stillness', 'The world stands, you do not. Lasts about five seconds; the thin pale line is your breath. It comes back by itself, and with every blow that lands.'],
    [['X'], 'Rage', 'The red vein fills with blows, kills and parries. When it beats, press X: eleven seconds, half your wounds close, and the wolf fights beside you.'],
    [['T', 'E', 'E'], 'The burning sky', 'When the arrows fall: hold T, go to Rask, E to strike the ground, E once more to throw the fire back.']] },
  { id: 'foes', name: 'Who you meet', picture: 'foes', lead: 'Each of them has one thing that works best.', rows: [
    [[], 'Raiders', 'While you strike one, the next comes at your side: block, or step away. If one hides behind his guard: heavy blow or headbutt. The one with the horn calls more of them: throw the axe at him.'],
    [[], 'Torch bearers', 'At the new wall. They run past the fight to set the hall on fire: at three torches it burns. Stop them first.'],
    [[], 'War wolves', 'They circle, then leap. Strike them in the leap, or dodge aside.'],
    [[], 'The troll', 'The legs, right after its own blow or with a heavy one, until it kneels. Then the head, quickly. Twice. You cannot block its fists: press Space. If it grabs you, strike its thumb. Lure it into the scaffold, and that falls on it.'],
    [[], 'The serpent', 'It comes twice: in the dream, and by day. Where its shadow waits under the ice, it comes up: get away from there. Step aside when it strikes. While its teeth are in the ice, strike its head. By day: then up onto its back.'],
    [[], 'The warlord', 'He fights in three ways. First turn his axe aside: Q just before it lands. When he throws it and comes running: Space, out of his way. With bare hands: V breaks his guard, F takes his throat.']] },
  { id: 'ride', tight: true, name: 'The ride', picture: 'ride', lead: 'You are on its back, and it feels every blow. It will do anything to be rid of you.', rows: [
    [['E'], 'Leap', 'When it ploughs past and the sign shows.'],
    [['W', 'S'], 'Climb', 'From spine to spine, to its head and back.'],
    [['Left mouse'], 'Strike', 'Anywhere on its back. Hold the button: twice as deep.'],
    [[], 'Old harpoons', 'Three stand in its back, with red cloth on them. Drive each one home to get past.'],
    [['Right mouse', 'hold'], 'Hold on', 'When it hisses and tenses, when it dives, when it rears. Whoever lets go is thrown.'],
    [['Left mouse'], 'In the face', 'When its head comes back to bite you, strike first.'],
    [['A', 'D'], 'Steer', 'With the horn in your hand: through their ranks.'],
    [['Left mouse', 'hold'], 'Split its skull', 'At the very end.']] },
]
export const CREDITS: [string, string][] = [
  ['The three orcs', 'Made with Voyager. Further models, voices, effects and music: generated with Voyager for this game.'],
  ['Motion', 'Partly from the CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu (created with funding from NSF EIA-0196217), and from Mixamo.'],
  ['Sounds of wind, water, wood and animals', 'Contain changed recordings by the Department of Conservation (NZ), CC BY 4.0; Stoeger et al. 2012, PLoS ONE 7: e48907, CC BY 4.0; Fuchs et al. 2021, PLoS ONE 16: e0260284, CC BY 4.0; Dakin et al. 2016, PLoS ONE 11: e0152759, CC BY; david m, Matt Rogalsky, Niklas Dahlmann and Vincent Duseigne (radio aporee), CC BY 3.0; soundz (radio aporee), CC BY-SA 3.0; U.S. Fish and Wildlife Service, Info-farmer, hugh and ezwa, public domain; schots, mikeask and Felix Blume. Instruments: Versilian Studios VSCO-2-CE and VCSL, CC0.'],
  ['Surfaces', 'Poly Haven and ambientCG, CC0. Hands from MakeHuman, CC0.'],
  ['Places of the trees', 'After measured flood forest plots at Leipzig: Rieland et al. 2024, PANGAEA 968663, turned and joined, CC BY-SA 4.0.'],
  ['Colours of the leaves', 'After measured leaves of living plants, all CC BY 4.0: Hovi and Rautiainen 2022, Kuusinen et al. 2022, Salko 2024, Lamour et al. 2021.'],
  ['Letters', 'Source Serif by Adobe, SIL Open Font License 1.1.'],
  ['Engine', 'three.js, MIT.']]
export const GUIDE_CSS = `
.ui .menu{display:flex;gap:2.6em;justify-content:center;margin-top:3.4vh}
.ui button{all:unset;cursor:pointer;color:var(--dim);font-feature-settings:"smcp","c2sc";letter-spacing:.12em;text-shadow:var(--shade);transition:color .2s}
.ui .menu button{padding:.35em .1em;border-bottom:1px solid rgba(233,226,211,.35)}
.ui button:hover,.ui button:focus-visible,.ui button.here{color:#fff}.ui button:focus-visible{outline:1px solid rgba(233,226,211,.8);outline-offset:.3em}
.ui .menu button:hover{border-color:var(--bone)}
.ui .guide{position:absolute;inset:0;z-index:30;pointer-events:none;cursor:default;background:rgba(9,8,8,.9);-webkit-backdrop-filter:blur(14px) saturate(.7);backdrop-filter:blur(14px) saturate(.7);display:grid;grid-template-columns:minmax(11em,15em) minmax(0,46em);justify-content:center;column-gap:4.5em;padding:max(6vh,2.4em) var(--side) 0;opacity:0;visibility:hidden;transition:opacity .25s ease,visibility 0s .25s;text-align:left}
.ui .guide.on{opacity:1;visibility:visible;pointer-events:auto;transition:opacity .25s ease}
.ui .guide nav{display:flex;flex-direction:column;align-items:flex-start;gap:.62em;padding-top:.3em}
.ui .guide nav .sc{font-size:1.25em;margin-bottom:.7em;color:var(--bone)}
.ui .guide nav hr{width:2.2em;height:1px;border:0;margin:.5em 0;background:rgba(233,226,211,.4)}
.ui .guide nav .back{margin-top:1.1em;color:var(--bone);border-bottom:1px solid rgba(233,226,211,.5);padding-bottom:.25em}
.ui .guide .page{overflow-y:auto;max-height:calc(100dvh - max(6vh,2.4em));padding:0 1em 1em 0;scrollbar-width:thin;scrollbar-color:rgba(233,226,211,.35) transparent;user-select:text}
.ui .guide .page img{display:block;width:100%;height:min(24vh,14em);object-fit:cover;object-position:50% 40%;border-radius:2px;margin-bottom:1.3em}
.ui .guide .lead{font-family:gor-italic,Georgia,serif;font-size:1.22em;line-height:1.35;margin-bottom:1.1em;text-wrap:pretty}
.ui .guide .row_{display:grid;grid-template-columns:12.5em minmax(0,1fr);column-gap:1.4em;padding:.55em 0;border-top:1px solid rgba(233,226,211,.13)}
.ui .guide .row_.bare{grid-template-columns:7.5em minmax(0,1fr)}
.ui .guide .caps{display:flex;flex-wrap:wrap;gap:.35em;align-content:flex-start;align-items:center}
.ui .guide .cap{min-width:1.9em;height:1.9em;line-height:1.8em;padding:0 .6em;border:1px solid rgba(233,226,211,.7);border-radius:1em;font-size:.86em;text-align:center;white-space:nowrap}
.ui .guide .cap.soft{border-color:transparent;padding:0 .1em;font-family:gor-italic,Georgia,serif;color:var(--dim)}
.ui .guide b{display:block;font-weight:400;color:#fff;line-height:1.45}
.ui .guide p{margin:0;color:var(--dim);text-wrap:pretty}
.ui .guide .page.tight .row_>div:last-child{display:grid;grid-template-columns:9em minmax(0,1fr)}.ui .guide .tight b,.ui .guide .tight p{line-height:1.7}
.ui .guide .page.tight img{height:min(20vh,12em);margin-bottom:1em}.ui .guide .page.tight .row_{grid-template-columns:9em minmax(0,1fr);padding:.45em 0}
.ui .guide .set{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);column-gap:2em;align-items:center;padding:.95em 0;border-top:1px solid rgba(233,226,211,.13)}
.ui .guide .set b{transition:text-shadow .2s}.ui .guide .set.sel b{text-shadow:0 0 .7em rgba(233,226,211,.7)}.ui .guide .set.sel b::after{content:'';display:block;width:2.2em;height:1px;margin-top:.15em;background:var(--bone)}
.ui .guide .slide{display:grid;grid-template-columns:minmax(0,1fr) 3.2em;column-gap:1.1em;align-items:center;cursor:pointer;touch-action:none;outline:0}
.ui .guide .slide .track{position:relative;height:1.9em}.ui .guide .slide .track::before,.ui .guide .slide .track i{content:'';position:absolute;left:0;top:50%;height:1px;background:rgba(233,226,211,.28)}.ui .guide .slide .track::before{right:0}.ui .guide .slide .track i{background:var(--bone);height:2px;margin-top:-.5px}
.ui .guide .slide .track s{position:absolute;top:50%;width:.75em;height:.75em;margin:-.375em 0 0 -.375em;border-radius:50%;background:var(--bone);box-shadow:0 0 .6em rgba(8,6,4,.8);transition:transform .15s}
.ui .guide .slide:hover .track s,.ui .guide .set.sel .slide .track s{transform:scale(1.35);background:#fff}
.ui .guide .slide span{color:var(--bone);font-feature-settings:"onum";text-align:right;white-space:nowrap}
.ui .guide .words{display:flex;flex-wrap:wrap;gap:.4em 1.4em}.ui .guide .words button{padding:.25em 0;border-bottom:1px solid transparent;white-space:nowrap}.ui .guide .words button.here{border-bottom-color:var(--bone)}
.ui .guide .tip{margin-top:1em;padding-top:.9em;border-top:1px solid rgba(233,226,211,.13);color:var(--bone)}
.ui .guide .part{display:grid;grid-template-columns:2em 11em minmax(0,1fr);column-gap:.6em;width:100%;box-sizing:border-box;padding:.6em 0;border-top:1px solid rgba(233,226,211,.13);font-feature-settings:"onum";letter-spacing:0;color:var(--dim)}
.ui .guide .part b{color:var(--bone)}.ui .guide .part:hover b,.ui .guide .part:hover{color:#fff}
@media (max-width:900px){.ui .guide .set{grid-template-columns:minmax(0,1fr);row-gap:.5em}.ui .guide{grid-template-columns:9.5em minmax(0,1fr);column-gap:1.8em}.ui .guide .row_{grid-template-columns:8.5em minmax(0,1fr)}}
`
const SOFT = /^(hold|late|left mouse)$/
/** the rows of the page "Settings" */
const SETS: [what: keyof Settings, name: string, text: string][] = [['volume', 'Sound', 'How loud. M turns it off and on.'], ['mouse', 'Mouse speed', 'How far he turns when the mouse moves.'], ['picture', 'Picture', 'Automatic keeps the game smooth on this computer.'], ['shake', 'Camera shake', 'How hard blows and heavy feet jolt the picture.']]
export function createGuide(ui: HTMLElement, on: { part(id: string): void; closed(): void; /** M has turned the sound off */ muted?(): boolean }) {
  const el = (tag: string, cls: string, parent: Element, text?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent.append(e); return e as HTMLElement }
  const box = el('div', 'guide', ui), nav = el('nav', '', box), page = el('div', 'page', box); box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'How to play')
  el('div', 'sc', nav, 'How to play'); const tabs = new Map<string, HTMLElement>(), tab = (id: string, name: string) => { const b = el('button', '', nav, name); b.addEventListener('click', () => show(id)); tabs.set(id, b) }
  PAGES.forEach(p => tab(p.id, p.name)); el('hr', '', nav); tab('settings', 'Settings'); tab('parts', 'Choose a part'); tab('credits', 'Credits'); const back = el('button', 'back', nav, 'Back'); back.addEventListener('click', () => close())
  let here = ''; const order = [...PAGES.map(p => p.id), 'settings', 'parts', 'credits']
  const show = (id: string) => { here = id; tabs.forEach((b, k) => b.classList.toggle('here', k === id)); page.textContent = ''; page.scrollTop = 0; page.classList.toggle('tight', !!PAGES.find(q => q.id === id)?.tight)
    if (id === 'settings') return settings()
    if (id === 'parts') { el('div', 'lead', page, 'Begin anywhere. The game goes on from there.'); PARTS.forEach(([k, name, what], i) => { const b = el('button', 'part', page); el('span', '', b, String(i + 1)); el('b', '', b, name); el('span', '', b, what); b.addEventListener('click', () => { hide(); on.part(k) }) }); return }
    if (id === 'credits') { el('div', 'lead', page, 'What this game is made of.'); for (const [a, t] of CREDITS) { const r = el('div', 'row_ bare', page); el('b', '', r, a); el('p', '', r, t) } return }
    const p = PAGES.find(q => q.id === id)!; if (p.picture) { const im = el('img', '', page) as HTMLImageElement; im.alt = ''; im.src = new URL(`guide/${p.picture}.webp`, document.baseURI).href; im.onerror = () => im.remove() }
    el('div', 'lead', page, p.lead); for (const [keys, name, text] of p.rows) { const r = el('div', 'row_' + (keys.length ? '' : ' bare'), page); if (keys.length) { const c = el('div', 'caps', r); keys.forEach((k, i) => { if (k === 'left mouse') el('span', 'cap soft', c, 'then'); el('span', 'cap' + (i && SOFT.test(k) && k !== 'left mouse' ? ' soft' : ''), c, k === 'left mouse' ? 'Left mouse' : k) }); const d = el('div', '', r); el('b', '', d, name); el('p', '', d, text) } else { el('b', '', r, name); el('p', '', r, text) } }
    if (p.tip) el('p', 'tip', page, p.tip) }
  // ---- settings: a line with a bead for what is measured, words for what is chosen. Keys: up and down choose the row, left and right change it
  let sel = -1; const lines: { row: HTMLElement; step(d: number): void; hold: HTMLElement }[] = []
  const mark = (i: number, focus = false) => { sel = i; lines.forEach((l, k) => l.row.classList.toggle('sel', k === i)); if (focus) lines[i]?.hold.focus({ preventScroll: true }) }
  function settings() {
    lines.length = 0; sel = -1; el('div', 'lead', page, 'Each change works at once, and this browser remembers it.')
    for (const [what, name, text] of SETS) {
      const i = lines.length, row = el('div', 'set', page), words = el('div', '', row); el('b', '', words, name); const note = el('p', '', words, text)
      if (what === 'picture') {
        const box_ = el('div', 'words', row), all = PICTURES.map(([v, label]) => { const b = el('button', '', box_, label); b.addEventListener('click', () => { setSetting('picture', v); draw(); mark(i) }); b.addEventListener('focus', () => mark(i)); return [v, b] as const })
        const draw = () => { for (const [v, b] of all) { b.classList.toggle('here', v === SETTINGS.picture); b.setAttribute('aria-pressed', String(v === SETTINGS.picture)) } }
        draw(); lines.push({ row, get hold() { return all.find(q => q[0] === SETTINGS.picture)![1] }, step(d) { const k = PICTURES.findIndex(p => p[0] === SETTINGS.picture), q = PICTURES[Math.max(0, Math.min(PICTURES.length - 1, k + d))][0]; setSetting('picture', q); draw() } })
        continue
      }
      const [lo, hi, stp] = RANGE[what], s = el('div', 'slide', row), track = el('div', 'track', s), fill = el('i', '', track), bead = el('s', '', track), val = el('span', '', s)
      s.tabIndex = 0; s.setAttribute('role', 'slider'); s.setAttribute('aria-label', name); s.setAttribute('aria-valuemin', String(lo)); s.setAttribute('aria-valuemax', String(hi))
      const draw = () => { const v = SETTINGS[what] as number, k = (v - lo) / (hi - lo) * 100; fill.style.width = bead.style.left = k + '%'; val.textContent = what === 'mouse' ? v.toFixed(1) : v ? String(v) : 'Off'; s.setAttribute('aria-valuenow', String(v)); if (what === 'volume') note.textContent = on.muted?.() ? 'Sound is off just now. M turns it on.' : text }
      const set = (v: number) => { setSetting(what, Math.round(v / stp) * stp); draw() }, at = (e: PointerEvent) => { const r = track.getBoundingClientRect(); set(lo + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (hi - lo)) }
      s.addEventListener('pointerdown', e => { if (e.button) return; s.setPointerCapture(e.pointerId); mark(i, true); at(e) }); s.addEventListener('pointermove', e => { if (s.hasPointerCapture(e.pointerId)) at(e) }); s.addEventListener('focus', () => mark(i))
      draw(); lines.push({ row, hold: s, step: d => set((SETTINGS[what] as number) + d * stp) })
    }
    el('p', 'tip', page, 'With the keyboard: up and down choose, left and right change.')
  }
  const turnPage = (d: number) => show(order[(order.indexOf(here) + d + order.length) % order.length])
  /** true: the key was used on the settings */ const onSettingsPage = (code: string) => { if (here !== 'settings') return false; const down = code === 'ArrowDown', up = code === 'ArrowUp'
    if (down || up) { const i = sel < 0 ? down ? 0 : lines.length - 1 : sel + (down ? 1 : -1); if (i < 0 || i >= lines.length) turnPage(down ? 1 : -1); else mark(i, true); return true }
    if (code === 'ArrowLeft' || code === 'ArrowRight') { if (sel < 0) mark(0); lines[sel].step(code === 'ArrowLeft' ? -1 : 1); mark(sel, true); return true }
    return false }
  const hide = () => box.classList.remove('on'), close = () => { if (!api.on) return; hide(); on.closed() }
  for (const n of ['click', 'mousedown', 'mouseup', 'pointerdown', 'wheel']) box.addEventListener(n, e => e.stopPropagation())
  const api = { get on() { return box.classList.contains('on') }, get page() { return here }, open(id = 'first') { show(id); back.textContent = 'Back'; box.classList.add('on') }, close, hide,
    /** the sound was turned off or on while a page is open */ heard() { if (here === 'settings' && api.on) { const i = sel; show(here); if (i >= 0) mark(i) } },
    /** true: the key was for the guide */ key(code: string) { if (!api.on) return false; if (code === 'Escape' || code === 'KeyH') close(); else if (!onSettingsPage(code) && /^Arrow/.test(code)) turnPage(/Down|Right/.test(code) ? 1 : -1); return true } }
  return api
}
