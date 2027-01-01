// Strawfall: an original slingshot game with living birds, in real mountains.
import * as THREE from 'three'
import { bird } from './flock.js'
import { SUN } from './light.js'
import { post } from './post.js'
import { ready } from './sim.js'
import { wake, heard } from './sound.js'
import { hud } from './hud.js'
import { SKILL } from './birds.js'
import { PUBLIC, use, opened, left, filling } from './steps.js'
if (PUBLIC) window.early?.()          // the code is here: now the models and pictures (index.html)
const q = new URLSearchParams(location.search), cv = document.querySelector('canvas'), renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = import.meta.env.DEV; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace; const px = post(renderer, false); use(renderer, () => mode)
let mode = null, budget = q.has('best') ? 9e6 : 1.45e6, cap = budget; const size = () => { const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (w * h))); renderer.setPixelRatio(pr); renderer.setSize(w, h, false); if (mode) { mode.cam.aspect = w / h; mode.cam.updateProjectionMatrix() } px.size(Math.round(w * pr), Math.round(h * pr)); px.crisp?.(q.has('best') ? 0 : Math.max(0, Math.min(1, (devicePixelRatio - pr) * 2.5))) }; size(); addEventListener('resize', size)
// a phone has neither mouse nor keys: say so before anything big is fetched
if (matchMedia('(hover: none) and (pointer: coarse)').matches) await new Promise(ok => { const d = document.querySelector('#load div'); d.innerHTML = 'Strawfall is played with a mouse and a keyboard.<br>Open it on a computer.<br><button>Look in anyway</button>'; d.querySelector('button').onclick = () => { d.innerHTML = 'Shaking out the feathers…<p><i></i></p>'; ok() } })
if (!q.has('mode') && !q.has('level')) import('./coveplay.js')   // on its way while the birds are made
const KINDS = Object.keys(SKILL), [list, m1, m2] = await Promise.all([Promise.all(KINDS.map(k => bird(k, { small: true, detail: true }))), bird('crow', { small: true }), bird('crow', { small: true }), ready()]), flock = Object.fromEntries(KINDS.map((k, i) => [k, list[i]]))
hud.setup(SKILL, k => mode?.pick?.(k))
const ctx = { renderer, flock, mates: [m1, m2], px, hud, still: q.has('still'), go: n => go(n) }, made = {}, MODES = { crag: () => import('./cragplay.js'), slide: () => import('./slideplay.js'), village: () => import('./coveplay.js') }
const noon = SUN.clone(), suns = {}                     // every part of the game keeps its own sun
let busy = false; const load = document.querySelector('#load'), go = async n => { if (busy) return; busy = true; const first = !made[n]; if (first && mode) { load.classList.remove('off'); await new Promise(r => setTimeout(r, 60)) } mode?.leave(); try { SUN.copy(suns[n] || noon); if (first) { const m = await (await MODES[n]()).default(ctx); await renderer.compileAsync(m.scene, m.cam); made[n] = m } suns[n] ??= SUN.clone(); mode = made[n]; size(); mode.enter(); game.mode = mode; Object.assign(game, { S: mode.S, cam: mode.cam }); mode.step(1 / 60); draw(); if (first) probe() } finally { busy = false; load.classList.add('off') } }
// how sharp may the picture be on this computer? Draw a few real frames, look at the clock, choose
const probe = () => { if (q.has('best') || q.has('still')) return; budget = 1.45e6; size(); const gl = renderer.getContext(), one = new Uint8Array(4), ms = []; for (let i = 0; i < 9; i++) { const t = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); if (i > 2) ms.push(performance.now() - t) } ms.sort((a, b) => a - b); if (ms[3] > 17) { globalThis.__msaa = 2; ms[3] *= .82 } budget = cap = Math.max(9e5, Math.min(5e6, budget * 12.6 / ms[3])); game.probe = ms[3]; size() }
// close birds get all their feathers, far ones the light model
const draw = () => { for (const k of KINDS) flock[k].detail(flock[k].position.distanceToSquared(mode.cam.position) < 5); mode.draw() }
const back = () => go('village').catch(e => console.error(e))
const game = window.game = { heard, renderer, flock, THREE, px, go, get sim() { return mode.sim }, step: d => mode.step(d), draw: () => draw(), run(t, dt = 1 / 60) { for (let i = 0; i < t / dt; i++) mode.step(dt) } }
await go(MODES[q.get('mode')] ? q.get('mode') : q.has('level') ? 'crag' : 'village')
addEventListener('pointermove', e => mode.move(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)); cv.addEventListener('pointerdown', e => { wake(); mode.move(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (!mode.tap?.()) mode.press() }); addEventListener('pointerup', () => mode.release()); addEventListener('keydown', e => { wake(); if (e.repeat) return; const k = e.key.toLowerCase(); if (k === 'v' && mode !== made.village) back(); else mode.key(k, true) }); addEventListener('keyup', e => mode.keyup?.(e.key.toLowerCase()))
document.querySelector('#back').onpointerdown = e => { e.stopPropagation(); back() }; game.sun = SUN; game.ready = true; game.readyAt = performance.now(); game.left = left; opened()
if (!q.has('still')) { let last = null, slow = 0, seen = 0, calm = 0, patience = 4; const loop = n => { const ms = n - (last ?? n), dt = Math.max(0, Math.min(.05, ms / 1000)); last = n; if (busy) return requestAnimationFrame(loop); if (ms < 200 && !filling()) { seen++; if (ms > 21) slow++ } if (seen >= 90) { // sharpness: down when it stutters, up again step by step when it has run smoothly for a while; each fall makes it wait longer
    if (slow > 5) { calm = 0; if (budget > 6.5e5) { budget = Math.max(6.5e5, budget * .88); patience = Math.min(40, patience * 1.6); size() } } else if (slow < 2 && ++calm > patience && budget < cap) { budget = Math.min(cap, budget * 1.1); calm = 0; size() } seen = slow = 0 } mode.step(dt); draw(); requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
