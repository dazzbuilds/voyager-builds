/* HUD for a first-person survival walk among dinosaurs.
   One file, plain TypeScript, no libraries, no network, no web fonts.
   Every sign on screen shows a real value of the simulation.
   All class names begin with hud-. Sizes are em; the root font-size carries the scale (19 px at 1080p). */

export type NoticeState = 'unaware' | 'listens' | 'watches' | 'comes' | 'hunts';

export interface Noticed {
  id: string;
  name: string;
  /** radians relative to the view: 0 straight ahead, positive to the right */
  direction: number;
  /** metres, or null when the animal is only heard */
  distance: number | null;
  state: NoticeState;
  /** J-wild: marked, but no arc round the centre (the middle stays clear) */ quiet?: boolean;
}

export interface HudState {
  breath: number;      // 0..1, 1 rested
  effort: number;      // 0..1
  pulse: number;       // beats per minute
  wounds: number;      // 0..1
  thirst: number;      // 0..1
  wet: number;         // 0..1
  crouched: boolean;
  hidden: number;      // 0..1 cover
  heading: number;     // radians, 0 north, clockwise
  sun: number;         // radians, same convention as heading
  wind: { from: number; strength: number };
  heardAt: number;     // metres at which I am heard now
  smeltAt: number;     // metres down the wind
  noticed: Noticed[];
  prompt: { key: string; text: string } | null;
  seen: string | null;  // name of the animal seen for the first time
  survived: number;    // seconds
  awake: number;       // 0..1, 0 = still lying with eyes shut
  caught: number;      // 0..1
}

export interface Hud {
  update(s: HudState, dt: number): void;
  say(text: string, seconds?: number): void;
  show(on: boolean): void;
  dispose(): void;
}

/* ------------------------------------------------------------------ CSS */
const CSS = `
@font-face{font-family:hud-text;src:url('__F__text.woff2') format('woff2');font-display:block}
@font-face{font-family:hud-italic;src:url('__F__italic.woff2') format('woff2');font-display:block}
@font-face{font-family:hud-name;src:url('__F__name.woff2') format('woff2');font-display:block}
.hud-root{position:absolute;inset:0;overflow:hidden;pointer-events:none;user-select:none;-webkit-user-select:none;contain:layout paint style;font-size:19px;line-height:1.15;color:#efe5cf;
--b:#efe5cf;--o:#d89b3a;--k:#14100c;--r:#96200f;
--ts:0 0 .07em #14100c,0 0 .07em #14100c,0 0 .16em #14100c,0 .05em .34em rgba(14,10,7,.9);
font-family:hud-text,'Iowan Old Style','Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif}
.hud-root *{box-sizing:border-box}
.hud-svg{display:block;overflow:visible}
.hud-svg path{fill:var(--b)}
.hud-svg .hud-d{fill:var(--k);opacity:.8}
.hud-svg .hud-o{fill:var(--o)}
.hud-svg .hud-r{fill:var(--r)}
.hud-svg text{fill:var(--b);font-family:hud-text,Georgia,serif;paint-order:stroke;stroke:rgba(16,12,9,.85);stroke-width:3px;stroke-linejoin:round}
.hud-svg text.hud-n{font-family:hud-name,Georgia,serif}
/* the smudge of charcoal behind each group: irregular, soft, no edge */
.hud-sm{position:absolute;left:0;top:0;width:100%;height:100%;filter:blur(.8em);opacity:.4}
.hud-sm path{fill:#110d09}
.hud-g{position:absolute;will-change:opacity;transition:opacity 1.1s ease}
.hud-fade{transition:opacity .45s ease}
.hud-lab{position:absolute;font-size:.84em;letter-spacing:.2em;text-transform:uppercase;white-space:nowrap;text-shadow:var(--ts)}
/* compass */
.hud-compass{left:50%;top:1.3em;width:40em;height:5.6em;margin-left:-20em}
.hud-compass>.hud-sm{opacity:.2;filter:blur(1.6em)}
.hud-compass-win{position:absolute;inset:0;overflow:hidden;-webkit-mask-image:linear-gradient(90deg,transparent 0,#000 13%,#000 87%,transparent 100%);mask-image:linear-gradient(90deg,transparent 0,#000 13%,#000 87%,transparent 100%)}
.hud-strip{position:absolute;left:50%;top:0;width:259.2em;height:3.48em;will-change:transform}
.hud-strip svg{position:absolute;left:0;top:0;width:259.2em;height:3.48em}
.hud-idx{position:absolute;left:50%;top:-.2em;width:1.5em;height:.95em;margin-left:-.75em}
.hud-idx svg{width:100%;height:100%}
.hud-mark{position:absolute;left:50%;top:0;width:0;height:3.48em;will-change:transform,opacity}
.hud-mark>svg{position:absolute;left:-1.8em;top:0;width:3.6em;height:3.48em;will-change:opacity}
.hud-mark-name{position:absolute;left:0;top:2.8em;transform:translateX(-50%);white-space:nowrap;font-size:1.26em;letter-spacing:.02em;text-shadow:var(--ts)}
/* body */
.hud-body{left:2.3em;bottom:2.2em;width:22em;height:8.6em}
.hud-heave{position:absolute;left:0;top:0;width:22em;height:4.5em;transform-origin:50% 100%;will-change:transform}
.hud-ico{position:absolute;left:0;top:1.25em;width:2.1em;height:2.1em}
.hud-ico svg{width:100%;height:100%}
.hud-dab{position:absolute;top:1.45em;width:2.6em;height:2.4em;will-change:opacity}
.hud-dab svg{position:absolute;inset:0;width:100%;height:100%}
.hud-pulse{position:absolute;left:19.5em;top:1.2em;width:2.1em;height:2.1em;will-change:opacity;transition:opacity .2s ease}
.hud-pulse svg{position:absolute;inset:0;width:100%;height:100%;will-change:transform,opacity}
.hud-wounds{position:absolute;left:0;top:4.75em;width:8.4em;height:2.9em;will-change:opacity;transition:opacity .2s ease}
.hud-slash{position:absolute;top:0;width:1.7em;height:2.9em}
.hud-slash svg{position:absolute;inset:0;width:100%;height:100%;will-change:opacity}
.hud-thirst{position:absolute;left:9.8em;top:4.5em;width:2.6em;height:3.3em;will-change:opacity;transition:opacity .2s ease}
.hud-thirst>svg{position:absolute;inset:0;width:100%;height:100%}
.hud-drop-in{position:absolute;inset:0;clip-path:polygon(50.6% 22.3%,67.8% 46.3%,77.7% 67.8%,68% 83.9%,50.6% 89.3%,33.2% 83.9%,23.5% 67.8%,33.4% 46.3%)}
.hud-drop-fill{position:absolute;left:0;top:0;width:100%;height:100%;will-change:transform}
.hud-drop-fill svg{position:absolute;left:0;top:0;width:100%;height:100%}
.hud-wet{position:absolute;left:13.6em;top:5.2em;width:4em;height:1.6em;will-change:opacity;transition:opacity .2s ease}
.hud-wet svg{position:absolute;top:0;width:1.3em;height:1.6em;will-change:opacity}
/* how far am I noticed */
.hud-notice{left:50%;bottom:2.75em;width:30em;height:8em;margin-left:-15em}
.hud-me{position:absolute;left:12.74em;top:1.55em;width:4.52em;height:4.52em}
.hud-me>svg{position:absolute;inset:0;width:100%;height:100%;will-change:opacity}
.hud-snd{position:absolute;will-change:transform,opacity}
.hud-snd svg{position:absolute;inset:0;width:100%;height:100%}
.hud-plume-rot{position:absolute;left:15em;top:4.6em;width:0;height:0;will-change:transform}
.hud-plume{position:absolute;left:0;top:-1.5em;width:13.2em;height:3em;transform-origin:0 50%;will-change:transform,opacity}
.hud-plume svg{width:100%;height:100%}
.hud-nm{position:absolute;left:15em;top:4.6em;width:0;height:0;will-change:transform,opacity}
.hud-nm>svg{position:absolute;left:-.75em;top:-.75em;width:1.5em;height:1.5em;will-change:opacity}
/* who looks at me */
.hud-arcs{left:50%;top:50%;width:0;height:0}
.hud-arc{position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity;transition:opacity .2s ease}
.hud-arc-in{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.hud-arc-in>svg.hud-svg{position:absolute;left:-13.684em;top:-17.158em;width:27.368em;height:8.211em;will-change:opacity;transition:opacity .2s ease}
.hud-arc-lab{position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity;transition:opacity .2s ease}
.hud-arc-txt{position:absolute;left:0;top:0;transform:translate(-50%,-50%);white-space:nowrap;font-size:2em;letter-spacing:.02em;text-shadow:var(--ts)}
/* hunts, waking, caught */
.hud-vig{position:absolute;inset:0;opacity:0;will-change:opacity;background:radial-gradient(ellipse 72% 68% at 50% 50%,rgba(14,8,5,0) 40%,rgba(14,8,5,.6) 68%,rgba(10,5,3,.96) 100%)}
.hud-edge{position:absolute;inset:0;opacity:0;will-change:opacity;background:radial-gradient(ellipse 76% 72% at 50% 50%,rgba(22,15,10,0) 34%,rgba(22,15,10,.4) 68%,rgba(12,8,5,.82) 100%)}
.hud-haze{position:absolute;inset:0;opacity:0}
.hud-lid{position:absolute;left:-4%;width:108%;will-change:transform;transition:transform .2s ease-out}
.hud-lid svg{position:absolute;left:0;top:0;width:100%;height:100%;filter:blur(.7em)}
.hud-lid path{fill:#0b0806}
.hud-lid-t{top:-4em;height:calc(72% + 4em)}
.hud-lid-b{bottom:-4em;height:calc(50% + 4em)}
.hud-shut{position:absolute;inset:0;background:#0b0806;opacity:1;will-change:opacity}
.hud-dark{position:absolute;inset:0;background:#0b0806;opacity:0;will-change:opacity;transition:opacity .3s linear}
.hud-again{position:absolute;left:0;right:0;top:44%;text-align:center;font-family:hud-italic,Georgia,serif;font-style:italic;font-size:2.1em;letter-spacing:.03em;opacity:0;will-change:opacity}
/* prompt, first seen, speech, time */
.hud-prompt{right:2.4em;bottom:2.6em;display:flex;align-items:center;gap:.9em}
.hud-key{position:relative;width:2.6em;height:2.6em;flex:none}
.hud-key svg{position:absolute;inset:0;width:100%;height:100%}
.hud-key b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:normal 1.5em hud-name,Georgia,serif;text-shadow:var(--ts)}
.hud-act{font-size:1.16em;letter-spacing:.04em;text-shadow:var(--ts);white-space:nowrap}
.hud-seen{left:2.4em;top:29%;width:14em;height:6.8em}
.hud-seen>.hud-sm{opacity:.22;filter:blur(1em)}
.hud-seen-t{position:absolute;left:.15em;top:0;font-size:.72em;letter-spacing:.2em;text-transform:uppercase;text-shadow:var(--ts);white-space:nowrap}
.hud-seen>svg.hud-trk{position:absolute;left:0;top:.95em;width:4.8em;height:3.32em;will-change:opacity}
.hud-seen-n{position:absolute;left:0;top:4.2em;font:normal 1.58em hud-name,Georgia,serif;text-shadow:var(--ts);white-space:nowrap}
.hud-say{left:50%;bottom:11.6em;transform:translateX(-50%);font-family:hud-italic,Georgia,serif;font-style:italic;font-size:1.26em;letter-spacing:.03em;text-shadow:var(--ts);white-space:nowrap;transition:opacity .2s ease}
.hud-time{left:2.4em;top:1.4em;width:7em;height:2.2em;font-family:hud-name,Georgia,serif;font-size:.84em;letter-spacing:.12em;text-shadow:var(--ts)}
.hud-time svg{position:absolute;left:0;bottom:0;width:100%;height:.5em}
.hud-still *{transition:none!important}
@media (prefers-reduced-motion: reduce){.hud-root *{transition:none!important;animation:none!important}}
`;

/* ------------------------------------------------------- small helpers */
type P = number[];
const PI = Math.PI;
const TAU = PI * 2;
const clamp01 = (v: number) => (v > 0 ? (v < 1 ? v : 1) : 0);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const num = (v: number, d = 2) => { const m = Math.pow(10, d); return String(Math.round(v * m) / m); };
const deg = (r: number) => r * 180 / PI;
const wrapPi = (a: number) => { a = (a + PI) % TAU; if (a < 0) a += TAU; return a - PI; };
const wrap180 = (d: number) => { d = (d + 180) % 360; if (d < 0) d += 360; return d - 180; };
const wrap360 = (d: number) => { d = d % 360; return d < 0 ? d + 360 : d; };

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poly(p: P[]): string {
  let area = 0;
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; area += p[i][0] * q[1] - q[0] * p[i][1]; }
  const a = area < 0 ? p.slice().reverse() : p;
  let d = '';
  for (let i = 0; i < a.length; i++) d += (i ? 'L' : 'M') + num(a[i][0], 1) + ' ' + num(a[i][1], 1);
  return d + 'Z';
}

/** A charcoal stroke: a filled outline of uneven width along a list of points. */
function rough(p: P[], w: number, seed: number, jit: number, taper: boolean): string {
  const r = rng(seed), n = p.length, L: P[] = [], R: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = p[i > 0 ? i - 1 : 0], b = p[i < n - 1 ? i + 1 : n - 1];
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const t = n > 1 ? i / (n - 1) : 0.5;
    const tp = taper ? Math.min(1, 0.3 + 2.6 * Math.min(t, 1 - t)) : 1;
    const hw = w * (0.5 + 0.5 * tp) * (0.72 + 0.56 * r()) / 2;
    const jx = (r() - 0.5) * jit, jy = (r() - 0.5) * jit;
    L.push([p[i][0] - dy * hw + jx, p[i][1] + dx * hw + jy]);
    R.push([p[i][0] + dy * hw + jx, p[i][1] - dx * hw + jy]);
  }
  return poly(L.concat(R.reverse()));
}

function lineP(x1: number, y1: number, x2: number, y2: number, n: number, bow = 0): P[] {
  const out: P[] = [], dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  for (let i = 0; i <= n; i++) { const t = i / n, b = Math.sin(t * PI) * bow; out.push([x1 + dx * t + nx * b, y1 + dy * t + ny * b]); }
  return out;
}

function arcP(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n: number): P[] {
  const out: P[] = [];
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  return out;
}

const WT = 1.9;   // every stroke is about twice as heavy as in the first version
/** Collects strokes; every light stroke gets a wider charcoal stroke under it so it reads on sand and on forest. */
class Sk {
  b = ''; d = ''; o = ''; r = '';
  add(p: P[], w: number, seed: number, tone = 0, jit = 0.7, taper = true): this {
    const W = w * WT, g = rough(p, W, seed, jit, taper);
    this.d += rough(p, W + 3.4, seed + 7919, jit + 0.5, false);
    if (tone === 1) this.o += g; else if (tone === 2) this.r += g; else this.b += g;
    return this;
  }
  blob(cx: number, cy: number, rad: number, seed: number, tone = 0): this {
    const rr = rng(seed);
    const mk = (k: number) => {
      const p: P[] = [];
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = rad * k * (0.86 + 0.28 * rr()); p.push([cx + Math.cos(a) * q, cy + Math.sin(a) * q]); }
      return poly(p);
    };
    this.d += mk(1.5);
    const g = mk(1);
    if (tone === 1) this.o += g; else if (tone === 2) this.r += g; else this.b += g;
    return this;
  }
  svg(w: number, h: number, cls = '', extra = ''): string {
    return `<svg class='hud-svg${cls ? ' ' + cls : ''}' viewBox='0 0 ${w} ${h}'>${extra}` +
      (this.d ? `<path class='hud-d' d='${this.d}'/>` : '') + (this.b ? `<path d='${this.b}'/>` : '') +
      (this.o ? `<path class='hud-o' d='${this.o}'/>` : '') + (this.r ? `<path class='hud-r' d='${this.r}'/>` : '') + '</svg>';
  }
}

/** Soft irregular patch of charcoal behind a group; the blur in CSS takes the edge away. */
function smudge(w: number, h: number, seed: number): string {
  const r = rng(seed), p: P[] = [], n = 11;
  for (let i = 0; i < n; i++) { const a = i / n * TAU, q = 0.74 + 0.3 * r(); p.push([w / 2 + Math.cos(a) * w * 0.47 * q, h / 2 + Math.sin(a) * h * 0.45 * q]); }
  const mid = (i: number) => { const a = p[i % n], b = p[(i + 1) % n]; return [num((a[0] + b[0]) / 2, 1), num((a[1] + b[1]) / 2, 1)]; };
  const m0 = mid(n - 1);
  let d = `M${m0[0]} ${m0[1]}`;
  for (let i = 0; i < n; i++) { const m = mid(i); d += `Q${num(p[i][0], 1)} ${num(p[i][1], 1)} ${m[0]} ${m[1]}`; }
  return `<svg class='hud-sm' viewBox='0 0 ${w} ${h}'><path d='${d}Z'/></svg>`;
}

/* ------------------------------------------------------------- drawings */
const PPD = 0.24;       // compass: em per degree
const E19 = 1 / 19;      // em per px at 1080p

function stripSvg(uid: string): string {
  const s = new Sk();
  s.add(lineP(0, 30, 1152, 30, 90, 1.2), 1.9, 11, 0, 0.5, false);
  for (let d = 0; d < 360; d += 15) {
    const x = d * 3.2, h = d % 90 === 0 ? 7 : d % 45 === 0 ? 9 : 5;
    s.add(lineP(x, 30, x + (d % 30 === 0 ? 0.7 : -0.6), 30 - h, 3), d % 45 === 0 ? 2 : 1.4, 100 + d, 0, 0.3, true);
  }
  let letters = '';
  const names = ['N', 'E', 'S', 'W'];
  for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) letters += `<text class='hud-n' x='${c * 1152 + k * 288}' y='15.5' text-anchor='middle' font-size='13'>${names[k]}</text>`;
  /* J-wild: three real copies. Inside <use> the style sheet does not reach, two thirds of the strip were solid black: the "dark bar" */
  return `<svg class='hud-svg' viewBox='0 0 3456 46.4' data-u='${uid}'>${[0, 1, 2].map(i => `<g transform='translate(${i * 1152} 0)'><path class='hud-d' d='${s.d}'/><path d='${s.b}'/></g>`).join('')}${letters}</svg>`;
}

function idxSvg(): string {
  const s = new Sk();
  s.add(lineP(5, 2, 10, 11, 3), 1.8, 21, 0, 0.3, true);
  s.add(lineP(10, 11, 15, 2, 3), 1.8, 22, 0, 0.3, true);
  return s.svg(20, 14);
}

function markSvg(): string {
  const s = new Sk();
  s.add(lineP(24, 29.5, 23, 11, 5, 0.8), 2, 31, 0, 0.4, true);
  s.blob(23, 8, 2.6, 5);
  return s.svg(48, 46.4);
}

function sunSvg(): string {
  const s = new Sk();
  s.add(arcP(24, 14, 5, 5, -0.2, TAU + 0.25, 16), 1.5, 41, 0, 0.3, false);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU + 0.2;
    s.add(lineP(24 + Math.cos(a) * 8.6, 14 + Math.sin(a) * 8.6, 24 + Math.cos(a) * 12.6, 14 + Math.sin(a) * 12.6, 2), 1.3, 50 + i, 0, 0.2, true);
  }
  return s.svg(48, 46.4);
}

function windSvg(k: number): string {
  const s = new Sk();
  for (let i = 0; i < k; i++) {
    const p: P[] = [], x0 = 9 + i * 4, x1 = 39 - (k - 1 - i) * 4, y0 = 14 + (i - (k - 1) / 2) * 6.4;
    for (let j = 0; j <= 12; j++) { const t = j / 12; p.push([x0 + (x1 - x0) * t, y0 + Math.sin(t * TAU * 1.15) * 2.2]); }
    s.add(p, 1.5, 60 + k * 5 + i, 0, 0.25, true);
  }
  return s.svg(48, 46.4);
}

function lungsSvg(): string {
  const s = new Sk();
  s.add(lineP(12, 1.5, 12, 8, 3), 1.5, 170, 0, 0.2, true);
  s.add(lineP(12, 8, 8, 11, 2), 1.3, 171, 0, 0.2, true);
  s.add(lineP(12, 8, 16, 11, 2), 1.3, 172, 0, 0.2, true);
  s.add(arcP(6.8, 14.2, 4.4, 6.2, -1.3, PI + 1.3, 12), 1.5, 173, 0, 0.4, false);
  s.add(arcP(17.2, 14.2, 4.4, 6.2, -1.3, PI + 1.3, 12), 1.5, 174, 0, 0.4, false);
  return s.svg(24, 22);
}

/** One dab of the breath stroke; three grades of roughness. */
function dabSvg(v: number, seed: number, first: boolean): string {
  const s = new Sk();
  if (v === 0) {
    /* one brush stroke: no outline between the dabs, charcoal only along the two edges and at the ends */
    const W = 13.5 * WT;
    s.b += rough(lineP(5, 23, 44, 23, 9, 1.2), W, seed, 1.1, false);
    s.d += rough(lineP(6, 23 - W / 2, 43, 23 - W / 2, 6, 0.6), 4.6, seed + 1, 0.8, false);
    s.d += rough(lineP(6, 23 + W / 2, 43, 23 + W / 2, 6, -0.6), 4.6, seed + 2, 0.8, false);
    s.d += rough(lineP(45, 23 - W / 2 + 2, 45, 23 + W / 2 - 2, 3), 4.6, seed + 3, 0.6, false);
    if (first) s.d += rough(lineP(4, 23 - W / 2 + 2, 4, 23 + W / 2 - 2, 3), 4.6, seed + 4, 0.6, false);
  } else if (v === 1) {
    s.add(lineP(5, 23, 43, 23.5, 10, 2), 10, seed, 0, 3, false);
    s.add(lineP(8, 12.5, 40, 13.5, 7, 2), 3.2, seed + 1, 0, 3, true);
    s.add(lineP(9, 33.5, 41, 33, 7, -2), 3.2, seed + 2, 0, 3, true);
  } else {
    s.add(lineP(6, 15, 42, 14, 8, 2.5), 4.6, seed, 0, 4.5, true);
    s.add(lineP(5, 24, 44, 24, 9, -1.5), 5.2, seed + 1, 0, 4.5, true);
    s.add(lineP(8, 33, 40, 34, 7, 2.5), 4.4, seed + 2, 0, 4.5, true);
    s.blob(20, 7, 1.7, seed + 3); s.blob(34, 40, 1.5, seed + 4); s.blob(47, 18, 1.4, seed + 5);
  }
  return s.svg(49, 46);
}

function slashSvg(tone: number, seed: number): string {
  const s = new Sk();
  s.add(lineP(23, 5, 8, 51, 7, 1.4), 4.4, seed, tone, 0.9, true);
  return s.svg(32, 56);
}

function dropP(cx: number, cy: number, k: number): P[] {
  return [[cx, cy - 7 * k], [cx + 3.4 * k, cy - 1.5 * k], [cx + 4.6 * k, cy + 2.6 * k], [cx + 3 * k, cy + 5.6 * k], [cx, cy + 6.6 * k], [cx - 3 * k, cy + 5.6 * k], [cx - 4.6 * k, cy + 2.6 * k], [cx - 3.4 * k, cy - 1.5 * k], [cx, cy - 7 * k]];
}

function dropSvg(): string {
  const s = new Sk();
  s.add(dropP(25, 36, 3.3), 1.9, 200, 0, 0.5, false);
  return s.svg(50, 64);
}

function dropFillSvg(): string {
  const s = new Sk();
  s.add(lineP(4, 31, 46, 31, 6, 0.8), 7, 205, 0, 1.4, false);
  s.add(lineP(4, 43, 46, 43, 6, -0.8), 7, 206, 0, 1.4, false);
  s.add(lineP(4, 55, 46, 55, 6, 0.8), 7, 207, 0, 1.4, false);
  return s.svg(50, 64);
}

function wetSvg(i: number): string {
  const s = new Sk();
  s.add(dropP(9, 9.5, 0.72), 1.2, 210 + i, 0, 0.2, false);
  return s.svg(18, 18);
}

function pulseRingSvg(): string {
  const s = new Sk();
  s.add(arcP(20, 20, 15, 15, -0.2, TAU + 0.3, 22), 1.6, 71, 0, 0.5, false);
  return s.svg(40, 40);
}

function pulseDotSvg(): string {
  const s = new Sk();
  s.blob(20, 20, 5.2, 72);
  return s.svg(40, 40);
}

function meSvg(crouched: boolean): string {
  const m = new Sk();
  if (crouched) {
    m.blob(19, 15.5, 3.1, 151);
    m.add(lineP(19, 19.5, 16.5, 27.5, 4), 2.1, 152, 0, 0.3, false);
    m.add(lineP(16.5, 27.5, 11.5, 30, 3), 1.8, 153); m.add(lineP(11.5, 30, 13, 34, 3), 1.8, 154);
    m.add(lineP(16.5, 27.5, 23.5, 29.5, 3), 1.8, 155); m.add(lineP(23.5, 29.5, 22, 34, 3), 1.8, 156);
    m.add(lineP(19, 21.5, 12, 26, 3), 1.6, 157); m.add(lineP(19, 21.5, 26, 25, 3), 1.6, 158);
  } else {
    m.blob(19, 6.2, 3.1, 141);
    m.add(lineP(19, 10.5, 19, 23, 5), 2.1, 142, 0, 0.3, false);
    m.add(lineP(19, 13.5, 12.5, 19.5, 3), 1.6, 143); m.add(lineP(19, 13.5, 25.5, 19.5, 3), 1.6, 144);
    m.add(lineP(19, 23, 14, 34, 4), 1.8, 145); m.add(lineP(19, 23, 24, 34, 4), 1.8, 146);
  }
  return m.svg(38, 38);
}

function coverSvg(): string {
  const c = new Sk();
  c.add(arcP(19, 35, 17, 27, PI * 1.02, PI * 1.98, 14), 1.9, 161, 0, 0.8, true);
  c.add(arcP(19, 35, 13.5, 21, PI * 1.08, PI * 1.6, 8), 1.2, 162, 0, 0.6, true);
  c.add(arcP(19, 35, 14, 22, PI * 1.5, PI * 1.93, 6), 1.1, 163, 0, 0.6, true);
  return c.svg(38, 38);
}

/* sound: one to four broken arcs on each side of the figure, each further out and taller */
const SND_X = [58, 96, 136, 178];
const SND_H = [64, 88, 114, 142];
function sndSvg(k: number, side: number): string {
  const h = SND_H[k], hh = h + 12, s = new Sk();
  const seg = (t0: number, t1: number, seed: number) => {
    const p: P[] = [];
    for (let i = 0; i <= 6; i++) { const t = t0 + (t1 - t0) * i / 6; p.push([20 + side * (1 - t * t) * 14, hh / 2 + t * h / 2]); }
    s.add(p, 2.4 + k * 0.25, seed, 0, 0.5, true);
  };
  seg(-1, -0.46, 500 + k * 3); seg(-0.26, 0.26, 501 + k * 3); seg(0.46, 1, 502 + k * 3);
  return s.svg(40, hh);
}

function plumeSvg(): string {
  const s = new Sk();
  const ends = [244, 200, 152];
  for (let i = 0; i < 3; i++) {
    const p: P[] = [], x1 = ends[i], y0 = 28 + (i - 1) * 8;
    for (let k = 0; k <= 26; k++) { const t = k / 26; p.push([10 + (x1 - 10) * t, y0 + Math.sin(t * 7.5 + i * 1.3) * (1.6 + 5 * t)]); }
    s.add(p, 3, 120 + i, 1, 0.4, true);
  }
  s.blob(64, 11, 2.2, 131, 1); s.blob(122, 45, 2, 132, 1); s.blob(176, 13, 1.8, 133, 1); s.blob(214, 40, 1.6, 134, 1);
  return s.svg(250, 56);
}

function spotSvg(tone: number): string {
  const s = new Sk();
  s.blob(14, 14, tone ? 5.6 : 5, tone ? 232 : 231, tone);
  if (tone) { s.add(lineP(14, 2, 14, 6.5, 2), 1.5, 233, 2, 0.2, true); s.add(lineP(22.5, 6, 19.5, 9, 2), 1.5, 234, 2, 0.2, true); s.add(lineP(5.5, 6, 8.5, 9, 2), 1.5, 235, 2, 0.2, true); }
  return s.svg(28, 28);
}

/* the arc round the centre: 300 px radius at 1080p, thinner in the middle and rougher at the ends */
const AR = 300;
const ARC_W = 520, ARC_H = 156, ARC_CX = 260, ARC_CY = 326;
function arcPt(a: number, R: number): P { const r = a * PI / 180; return [ARC_CX + R * Math.sin(r), ARC_CY - R * Math.cos(r)]; }

/** Exact-width arc stroke on the 300 px rim: calm and slender at the middle, heavier and rougher at both ends. */
function roughArc(s: Sk, a0: number, a1: number, R: number, wMid: number, wEnd: number, seed: number, tone: number, n: number, jitMid: number, jitEnd: number, spanRef = 0): void {
  const r = rng(seed), pts: P[] = [], L: P[] = [], Ri: P[] = [], Ld: P[] = [], Rd: P[] = [];
  const halfRef = spanRef > 0 ? spanRef : Math.max(1, (a1 - a0) / 2);
  const midRef = spanRef > 0 ? 0 : (a0 + a1) / 2;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + (a1 - a0) * u;
    const t = clamp01(Math.abs(a - midRef) / halfRef);
    const t2 = t * t;
    const jAmp = jitMid + (jitEnd - jitMid) * t2;
    const rad = R + (r() - 0.5) * jAmp * 2;
    pts.push(arcPt(a, rad));
  }
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + (a1 - a0) * u;
    const t = clamp01(Math.abs(a - midRef) / halfRef);
    const t2 = t * t;
    const prev = pts[i > 0 ? i - 1 : 0], next = pts[i < n ? i + 1 : n];
    let dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const roughMul = 1 - t2 * 0.25 + (r() - 0.5) * (0.14 + 0.9 * t2);
    const w = (wMid + (wEnd - wMid) * t2) * Math.max(0.45, roughMul);
    const hw = w / 2;
    const hwd = hw + 1.0 + 0.45 * t2;
    const j = jitMid + (jitEnd - jitMid) * t2;
    const jx = (r() - 0.5) * j * 0.65, jy = (r() - 0.5) * j * 0.65;
    L.push([pts[i][0] - dy * hw + jx, pts[i][1] + dx * hw + jy]);
    Ri.push([pts[i][0] + dy * hw + jx, pts[i][1] - dx * hw + jy]);
    Ld.push([pts[i][0] - dy * hwd + jx, pts[i][1] + dx * hwd + jy]);
    Rd.push([pts[i][0] + dy * hwd + jx, pts[i][1] - dx * hwd + jy]);
  }
  const g = poly(L.concat(Ri.reverse()));
  s.d += poly(Ld.concat(Rd.reverse()));
  if (tone === 1) s.o += g; else if (tone === 2) s.r += g; else s.b += g;
}

/** Short frayed dry-brush hair peeling off near one end of an arc. */
function arcSplinter(s: Sk, a0: number, a1: number, r0: number, r1: number, w0: number, seed: number, tone: number): void {
  const rr = rng(seed), n = 5, pts: P[] = [], L: P[] = [], Ri: P[] = [], Ld: P[] = [], Rd: P[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = a0 + (a1 - a0) * u;
    pts.push(arcPt(a, r0 + (r1 - r0) * u + (rr() - 0.5) * 1.4));
  }
  for (let i = 0; i <= n; i++) {
    const u = i / n, prev = pts[i > 0 ? i - 1 : 0], next = pts[i < n ? i + 1 : n];
    let dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const hw = Math.max(0.35, w0 * (1 - u * 0.8) * (0.7 + 0.6 * rr()) / 2);
    const hwd = hw + 0.7;
    L.push([pts[i][0] - dy * hw, pts[i][1] + dx * hw]);
    Ri.push([pts[i][0] + dy * hw, pts[i][1] - dx * hw]);
    Ld.push([pts[i][0] - dy * hwd, pts[i][1] + dx * hwd]);
    Rd.push([pts[i][0] + dy * hwd, pts[i][1] - dx * hwd]);
  }
  const g = poly(L.concat(Ri.reverse()));
  s.d += poly(Ld.concat(Rd.reverse()));
  if (tone === 1) s.o += g; else if (tone === 2) s.r += g; else s.b += g;
}

/** Exact-width crisp thin stroke (no WT multiplier) for delicate arc marks like the watches eye. */
function crispArcLine(s: Sk, p: P[], w: number, halo: number, seed: number, tone = 0): void {
  const r = rng(seed), n = p.length, L: P[] = [], Ri: P[] = [], Ld: P[] = [], Rd: P[] = [];
  for (let i = 0; i < n; i++) {
    const prev = p[i > 0 ? i - 1 : 0], next = p[i < n - 1 ? i + 1 : n - 1];
    let dx = next[0] - prev[0], dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    const t = n > 1 ? i / (n - 1) : 0.5;
    const tp = Math.min(1, 0.35 + 2.4 * Math.min(t, 1 - t));
    const hw = (w * tp * (0.9 + 0.2 * r())) / 2;
    const hwd = hw + halo;
    L.push([p[i][0] - dy * hw, p[i][1] + dx * hw]);
    Ri.push([p[i][0] + dy * hw, p[i][1] - dx * hw]);
    Ld.push([p[i][0] - dy * hwd, p[i][1] + dx * hwd]);
    Rd.push([p[i][0] + dy * hwd, p[i][1] - dx * hwd]);
  }
  const g = poly(L.concat(Ri.reverse()));
  s.d += poly(Ld.concat(Rd.reverse()));
  if (tone === 1) s.o += g; else if (tone === 2) s.r += g; else s.b += g;
}

function arcSvg(state: number): string {
  const s = new Sk();
  if (state === 0) {
    // listens: three quiet bone dashes on the 300 px rim, slightly rougher outward
    roughArc(s, -16.5, -10.5, AR, 1.8, 3.3, 201, 0, 8, 0.25, 1.1, 16.5);
    roughArc(s, -4.5, 4.5, AR, 1.6, 2.2, 202, 0, 10, 0.15, 0.4, 16.5);
    roughArc(s, 10.5, 16.5, AR, 1.8, 3.3, 203, 0, 8, 0.25, 1.1, 16.5);
  } else if (state === 1) {
    // watches: calm bone arc, thin in the middle, rougher at ends, crisp open eye above apex
    roughArc(s, -22, 22, AR, 1.7, 4.8, 204, 0, 28, 0.15, 1.6);
    const ey = ARC_CY - AR - 15;
    crispArcLine(s, arcP(ARC_CX, ey + 6.5, 12.5, 12, PI * 1.22, PI * 1.78, 12), 1.4, 0.85, 207, 0);
    crispArcLine(s, arcP(ARC_CX, ey - 6.5, 12.5, 12, PI * 0.22, PI * 0.78, 12), 1.4, 0.85, 208, 0);
    s.blob(ARC_CX, ey, 2.3, 209);
  } else if (state === 2) {
    // comes: red arc, slender middle, rougher frayed ends
    roughArc(s, -31, 31, AR, 2.2, 6.2, 205, 2, 34, 0.16, 2.0);
    for (const sg of [-1, 1]) {
      arcSplinter(s, sg * 23, sg * 32.2, AR + 1.8, AR + 5.8, 1.9, 210 + sg, 2);
      arcSplinter(s, sg * 24, sg * 31.6, AR - 1.8, AR - 5.2, 1.8, 214 + sg, 2);
      const tip = arcPt(sg * 33.4, AR + 1.5);
      s.blob(tip[0], tip[1], 1.15, 218 + sg, 2);
    }
  } else {
    // hunts: wider sharp red arc on the 300 px rim, slender clean center, rough torn brush ends
    roughArc(s, -44, 44, AR, 2.7, 8.8, 206, 2, 46, 0.18, 2.6);
    for (const sg of [-1, 1]) {
      arcSplinter(s, sg * 27, sg * 43.2, AR - 2.6, AR - 7.8, 2.3, 230 + sg, 2);
      arcSplinter(s, sg * 29, sg * 45.8, AR + 2.4, AR + 7.6, 2.4, 234 + sg, 2);
      arcSplinter(s, sg * 34, sg * 47.0, AR + 0.2, AR + 3.2, 1.9, 238 + sg, 2);
      arcSplinter(s, sg * 36, sg * 44.8, AR - 4.2, AR - 10.6, 1.5, 242 + sg, 2);
      const f1 = arcPt(sg * 46.5, AR + 5.2), f2 = arcPt(sg * 47.9, AR - 2.5), f3 = arcPt(sg * 42.2, AR - 9.8);
      s.blob(f1[0], f1[1], 1.35, 250 + sg, 2);
      s.blob(f2[0], f2[1], 1.0, 254 + sg, 2);
      s.blob(f3[0], f3[1], 0.9, 258 + sg, 2);
    }
  }
  return s.svg(ARC_W, ARC_H);
}

function trackSvg(kind: number): string {
  const s = new Sk();
  s.add(lineP(8, 51, 76, 52, 10, 1.5), 1.4, 301, 0, 0.6, true);
  if (kind === 1) {
    s.blob(42, 34, 9, 302);
    const toes = [-0.9, -0.3, 0.3, 0.9];
    for (let i = 0; i < 4; i++) s.blob(42 + Math.sin(toes[i]) * 15, 31 - Math.cos(toes[i]) * 12, 3.1, 310 + i, 1);
  } else if (kind === 2) {
    s.add(arcP(42, 31, 15, 12, -0.2, TAU + 0.3, 18), 2.2, 303, 0, 0.5, false);
    const cl = [-0.6, 0, 0.6];
    for (let i = 0; i < 3; i++) s.add(lineP(42 + Math.sin(cl[i]) * 14, 20 - Math.cos(cl[i]) * 4, 42 + Math.sin(cl[i]) * 21, 12 - Math.cos(cl[i]) * 4, 3), 2, 320 + i, 1);
  } else {
    s.blob(42, 43, 4, 304);
    s.add(lineP(42, 41, 24, 17, 6, -1), 2.4, 305, 1); s.add(lineP(42, 41, 43, 10, 6, 0.6), 2.6, 306, 1); s.add(lineP(42, 41, 61, 18, 6, 1), 2.4, 307, 1);
  }
  return s.svg(84, 58, 'hud-trk');
}

function trackKind(name: string): number {
  const n = name.toLowerCase();
  const has = (a: string[]) => { for (let i = 0; i < a.length; i++) if (n.indexOf(a[i]) >= 0) return true; return false; };
  if (has(['tricera', 'stego', 'ankylo', 'proto', 'cerato', 'pachy'])) return 1;
  if (has(['brachio', 'diplo', 'sauro', 'arge', 'titano'])) return 2;
  return 0;
}

function keySvg(): string {
  const s = new Sk();
  s.add(lineP(4, 4, 36, 3.5, 6, 0.8), 1.7, 401); s.add(lineP(36, 3.5, 36.5, 36, 6, 0.8), 1.7, 402);
  s.add(lineP(36.5, 36, 3.5, 36.5, 6, 0.8), 1.7, 403); s.add(lineP(3.5, 36.5, 4, 4, 6, 0.8), 1.7, 404);
  return s.svg(40, 40);
}

function timeSvg(): string {
  const s = new Sk();
  s.add(lineP(1, 4, 95, 4.5, 14, 1.4), 1.2, 411, 0, 0.5, true);
  return s.svg(96, 8);
}

/* eyelids: the edge is uneven, left and right do not match; the blur in CSS makes it soft */
function lidSvg(top: boolean): string {
  const edge = (x: number) => {
    const u = x / 100;
    return top ? 87.35 - 5.06 * Math.sin(u * PI + 0.25) + 1.52 * Math.sin(u * TAU * 1.5) : 12.34 + 7.01 * Math.sin(u * PI + 0.2) + 2.1 * Math.sin(u * TAU * 1.3 + 1);
  };
  let back = '';
  for (let i = 40; i >= 0; i--) { const x = i * 2.5; back += 'L' + x + ' ' + num(edge(x), 1); }
  const body = (top ? 'M0 0H100V' : 'M0 100H100V') + num(edge(100), 1) + back + 'Z';
  return `<svg class='hud-svg' viewBox='0 0 100 100' preserveAspectRatio='none'><path d='${body}'/></svg>`;
}

/* ------------------------------------------------------------- the HUD */
let uidN = 0;

interface Mem extends HTMLElement { _t?: string; _o?: number; _x?: string }

const DABS = 10;            // dabs of the breath stroke
const ARC_LAB_EM = (AR + 36) * E19;
const SMELL_EM = 7;      // length of the smell drift at 60 m
const SMELL_M = 60;

export function createHud(root: HTMLElement, options?: { fonts?: string; scale?: number }): Hud {
  const fonts = options && options.fonts ? options.fonts : 'fonts/';
  const fixed = options && typeof options.scale === 'number' ? options.scale : 0;
  const uid = ++uidN;
  const style = document.createElement('style');
  style.textContent = CSS.split('__F__').join(fonts);
  document.head.appendChild(style);

  const el = document.createElement('div');
  el.className = 'hud-root';

  const MARKS = 8, ARCS = 6, SPOTS = 6;
  let am = '', arcs = '', spots = '', tracks = '', dabs = '', slashes = '', wet = '', haze = '', snd = '';
  for (let i = 0; i < MARKS; i++) am += `<div class='hud-mark hud-am'>${markSvg()}<span class='hud-mark-name'></span></div>`;
  for (let i = 0; i < ARCS; i++) {
    arcs += `<div class='hud-arc'><div class='hud-arc-in'>${arcSvg(0)}${arcSvg(1)}${arcSvg(2)}${arcSvg(3)}</div></div>` +
      `<div class='hud-arc-lab'><div class='hud-arc-txt'></div></div>`;
  }
  for (let i = 0; i < SPOTS; i++) spots += `<div class='hud-nm'>${spotSvg(0)}${spotSvg(1)}</div>`;
  for (let i = 0; i < 3; i++) tracks += trackSvg(i);
  for (let i = 0; i < DABS; i++) dabs += `<div class='hud-dab' style='left:${num(2.7 + i * 1.5, 2)}em'>${dabSvg(0, 600 + i * 11, i === 0)}${dabSvg(1, 600 + i * 11, i === 0)}${dabSvg(2, 600 + i * 11, i === 0)}</div>`;
  for (let i = 0; i < 5; i++) slashes += `<div class='hud-slash' style='left:${num(i * 1.62, 2)}em'>${slashSvg(0, 650 + i)}${slashSvg(2, 650 + i)}</div>`;
  for (let i = 0; i < 3; i++) wet += wetSvg(i).replace(`class='hud-svg'`, `class='hud-svg' style='left:${num(i * 1.3, 2)}em'`);
  for (let k = 0; k < 4; k++) for (let side = -1; side <= 1; side += 2) {
    const hh = SND_H[k] + 12;
    snd += `<div class='hud-snd' style='left:${num((285 + side * SND_X[k] - 20) * E19, 3)}em;top:${num((72 - hh / 2) * E19, 3)}em;width:${num(40 * E19, 3)}em;height:${num(hh * E19, 3)}em;transform-origin:${side > 0 ? '0' : '100%'} 50%'>${sndSvg(k, side)}</div>`;
  }
  /* Blurred edges while waking: eight frames, each blurring only what lies outside a wider oval, in steps too small to see.
     Chrome drops backdrop-filter under a mask, so the falloff is cut with clip-path instead. */
  for (let i = 0; i < 8; i++) {
    const r = 38 + i * 6;
    let hole = '';
    for (let k = 0; k <= 32; k++) { const a = k / 32 * TAU; hole += `${num(50 + Math.cos(a) * r, 1)}% ${num(50 + Math.sin(a) * r, 1)}%,`; }
    haze += `<div class='hud-haze' style='backdrop-filter:blur(${num(0.03 + i * i * 0.0055, 3)}em);clip-path:polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${hole}0 0)'></div>`;
  }

  el.innerHTML =
    `<div class='hud-g hud-compass'>${smudge(760, 106, 801)}<div class='hud-compass-win'><div class='hud-strip'>${stripSvg(String(uid))}</div>` +
      `<div class='hud-mark hud-sun'>${sunSvg()}</div>` +
      `<div class='hud-mark hud-wind'>${windSvg(1)}${windSvg(2)}${windSvg(3)}</div>${am}</div>` +
      `<div class='hud-idx'>${idxSvg()}</div></div>` +
    `<div class='hud-g hud-time'>${smudge(133, 42, 802)}<span class='hud-time-v'>0:00</span>${timeSvg()}</div>` +
    `<div class='hud-g hud-body'><div class='hud-heave'>${smudge(418, 86, 803)}` +
      `<div class='hud-ico'>${lungsSvg()}</div>` +
      `<div class='hud-lab hud-breath-lab' style='left:2.7em;top:0'>breath</div>${dabs}` +
      `<div class='hud-pulse'>${pulseRingSvg()}${pulseDotSvg()}</div></div>` +
      `<div class='hud-wounds'>${smudge(160, 55, 804)}${slashes}</div>` +
      `<div class='hud-thirst'>${smudge(50, 63, 805)}${dropSvg()}<div class='hud-drop-in'><div class='hud-drop-fill'>${dropFillSvg()}</div></div></div>` +
      `<div class='hud-wet'>${smudge(76, 30, 806)}${wet}</div></div>` +
    `<div class='hud-g hud-notice'>${smudge(620, 160, 807)}` +
      `<div class='hud-plume-rot'><div class='hud-plume'>${plumeSvg()}</div></div>${snd}` +
      `${spots}<div class='hud-me'>${meSvg(false)}${meSvg(true)}${coverSvg()}</div></div>` +
    `<div class='hud-g hud-arcs'>${arcs}</div>` +
    `<div class='hud-g hud-prompt'>${smudge(220, 50, 808)}<div class='hud-key'>${keySvg()}<b></b></div><div class='hud-act'></div></div>` +
    `<div class='hud-g hud-fade hud-seen' style='opacity:0'>${smudge(266, 144, 809)}<div class='hud-seen-t'>First seen</div>${tracks}<div class='hud-seen-n'></div></div>` +
    `<div class='hud-g hud-fade hud-say' style='opacity:0'>${smudge(300, 34, 810)}<span class='hud-say-t'></span></div>` +
    `<div class='hud-vig'></div><div class='hud-edge'></div>${haze}` +
    `<div class='hud-lid hud-lid-t'>${lidSvg(true)}</div><div class='hud-lid hud-lid-b'>${lidSvg(false)}</div>` +
    `<div class='hud-shut'></div><div class='hud-dark'></div><div class='hud-again'>You wake again.</div>`;

  const q = (s: string) => el.querySelector(s) as HTMLElement;
  const qa = (s: string) => Array.prototype.slice.call(el.querySelectorAll(s)) as HTMLElement[];
  const kids = (e: HTMLElement) => Array.prototype.slice.call(e.children) as HTMLElement[];
  const strip = q('.hud-strip'), sunM = q('.hud-sun'), windM = qa('.hud-wind>svg');
  const amEls = qa('.hud-am'), amNames = qa('.hud-am .hud-mark-name');
  const grp: { [k: string]: HTMLElement } = {
    compass: q('.hud-compass'), time: q('.hud-time'), body: q('.hud-body'), notice: q('.hud-notice'), arcs: q('.hud-arcs'), prompt: q('.hud-prompt')
  };
  const breathLab = q('.hud-breath-lab'), heave = q('.hud-heave');
  const dabEls = qa('.hud-dab'), dabV: HTMLElement[][] = [];
  for (let i = 0; i < DABS; i++) dabV.push(kids(dabEls[i]));
  const pulseBox = q('.hud-pulse'), pulseRing = q('.hud-pulse svg'), pulseDot = q('.hud-pulse svg+svg');
  const woundBox = q('.hud-wounds'), slashEls = qa('.hud-slash'), slashB: HTMLElement[] = [], slashR: HTMLElement[] = [];
  for (const sl of slashEls) { slashB.push(sl.children[0] as HTMLElement); slashR.push(sl.children[1] as HTMLElement); }
  const thirstBox = q('.hud-thirst'), dropFill = q('.hud-drop-fill'), wetBox = q('.hud-wet'), wetEls = qa('.hud-wet svg');
  const plumeRot = q('.hud-plume-rot'), plume = q('.hud-plume'), meEls = qa('.hud-me>svg'), sndEls = qa('.hud-snd');
  const spotEls = qa('.hud-nm');
  const arcEls = qa('.hud-arc'), arcLab = qa('.hud-arc-lab'), arcTxt = qa('.hud-arc-txt');
  const arcV: HTMLElement[][] = [];
  for (let i = 0; i < ARCS; i++) arcV.push(qa(`.hud-arc:nth-child(${i * 2 + 1})>div>svg.hud-svg`));
  const keyB = q('.hud-key b'), actEl = q('.hud-act');
  const seenEl = q('.hud-seen'), seenN = q('.hud-seen-n'), trackEls = qa('.hud-seen>svg.hud-trk'), sayEl = q('.hud-say'), sayText = q('.hud-say-t');
  const timeV = q('.hud-time-v'), vigEl = q('.hud-vig'), edgeEl = q('.hud-edge'), hazeEls = qa('.hud-haze');
  const lidTopEl = q('.hud-lid-t'), lidBotEl = q('.hud-lid-b'), shutEl = q('.hud-shut'), darkEl = q('.hud-dark'), againEl = q('.hud-again');

  /* writes happen only when a quantised value really changed */
  const tf = (e: HTMLElement, v: string) => { const m = e as Mem; if (m._t !== v) { m._t = v; m.style.transform = v; } };
  const op = (e: HTMLElement, v: number) => { const m = e as Mem, k = Math.round(clamp01(v) * 100); if (m._o !== k) { m._o = k; m.style.opacity = String(k / 100); } };
  const tx = (e: HTMLElement, v: string) => { const m = e as Mem; if (m._x !== v) { m._x = v; m.textContent = v; } };

  const gq: { [k: string]: number } = {};
  const gd: { [k: string]: string } = {};
  const setG = (name: string, target: number, durDown = '1.1s', durUp = '0.12s') => {
    const g = grp[name], v = Math.round(clamp01(target) * 100);
    if (gq[name] !== v) {
      const prev = gq[name] || 0;
      const dur = v > prev ? durUp : durDown;
      if (gd[name] !== dur) { gd[name] = dur; g.style.transitionDuration = dur; }
      gq[name] = v;
      g.style.opacity = String(v / 100);
    }
  };

  const last: { [k: string]: number | string } = {};
  const act: { [k: string]: number } = { compass: 0, body: 0, pulse: 0, notice: 0, arcs: 0, prompt: 0, time: 0 };
  const chg = (key: string, v: number | string, group: string) => {
    const p = last[key];
    last[key] = v;
    if (p !== undefined && p !== v) act[group] = 0;
  };

  const TOP = [[0.07, 0.15], [0.19, 0.31], [0.32, 0.5], [0.46, 0.67], [0.6, 0.85], [0.75, 1]];
  const BOT = [[0.13, 0.2], [0.27, 0.4], [0.41, 0.58], [0.55, 0.78], [0.69, 0.93], [0.84, 1]];
  const DUR = ['0.09s', '0.3s', '0.13s', '0.38s', '0.2s', '0.5s'];
  const step = (v: number, st: number[][]): number[] => {
    let k = 0;
    for (let i = 0; i < st.length; i++) if (v >= st[i][0]) k = i + 1;
    return [k ? st[k - 1][1] : 0, k];
  };
  const WET = [0.1, 0.38, 0.66];

  let shown = true, pulsePh = 0, breathPh = 0, sayT = 0, seenT = 0, hazeOn = '';
  let lidT = -1, lidB = -1, dangerCool = 0, vigMul = 0, firstFrame = true;
  let seenShown: string | null = null, seenDur = '', prevPr = '';
  const known: { [k: string]: boolean } = {};
  const seenDone: { [k: string]: boolean } = {};
  const seenQ: string[] = [];
  const slots: string[] = [], used: boolean[] = [];
  for (let i = 0; i < ARCS; i++) { slots.push(''); used.push(false); }
  const setSeenDur = (dur: string) => { if (seenDur !== dur) { seenDur = dur; seenEl.style.transitionDuration = dur; } };

  const mq = typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduced = !!(mq && mq.matches);
  const onMq = () => { reduced = !!(mq && mq.matches); };
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onMq); else if ((mq as unknown as { addListener: (f: () => void) => void }).addListener) (mq as unknown as { addListener: (f: () => void) => void }).addListener(onMq); }

  const fit = () => {
    const w = root.clientWidth || window.innerWidth, h = root.clientHeight || window.innerHeight;
    const k = clamp(Math.min(w / 1920, h / 1080), 0.6, 2.4) * (fixed || 1); /* fixed: larger signs, still following the size of the window */
    el.style.fontSize = num(19 * k, 2) + 'px';
  };
  fit();
  window.addEventListener('resize', fit);
  root.appendChild(el);

  function update(s: HudState, dt: number): void {
    if (!shown) return;
    dt = dt > 0 ? (dt < 0.25 ? dt : 0.25) : 0;
    const awake = clamp01(s.awake), caught = clamp01(s.caught);
    const nn = s.noticed || [];
    let hunts = 0, comes = 0, watches = 0, listens = 0, sig = '';
    for (let i = 0; i < nn.length; i++) {
      const st = nn[i].state;
      if (st === 'hunts') hunts++; else if (st === 'comes') comes++; else if (st === 'watches') watches++; else if (st === 'listens') listens++;
      sig += st + Math.round(deg(nn[i].direction) / 3) + (nn[i].distance === null ? 'n' : Math.round(nn[i].distance as number)) + ';';
    }
    const danger = hunts + comes > 0;
    const alert = watches > 0;
    if (danger) dangerCool = 3;
    else if (dangerCool > 0) dangerCool = Math.max(0, dangerCool - dt);
    const suppress = danger || dangerCool > 0;
    const hd = wrap360(deg(s.heading));

    /* 1. compass strip */
    chg('hd', Math.round(hd * 2) / 2, 'compass');
    chg('sig', sig, 'compass');
    tf(strip, `translate3d(${num(-(hd + 360) * PPD, 3)}em,0,0)`);
    const place = (m: HTMLElement, rel: number, base: number) => {
      const a = Math.abs(rel);
      if (a >= 96) { op(m, 0); return; }
      tf(m, `translate3d(${num(rel * PPD, 3)}em,0,0)`);
      op(m, base * (a > 84 ? (96 - a) / 12 : 1));
    };
    place(sunM, wrap180(deg(s.sun) - hd), 1);
    const wrel = wrap180(deg(s.wind.from) - hd), ws = clamp01(s.wind.strength);
    place(windM[0], wrel, 1);
    const wk = ws > 0.62 ? 2 : ws > 0.3 ? 1 : 0;
    op(windM[0], wk === 0 ? 1 : 0); op(windM[1], wk === 1 ? 1 : 0); op(windM[2], wk === 2 ? 1 : 0);
    for (let i = 0; i < MARKS; i++) {
      const n = nn[i];
      if (!n) { op(amEls[i], 0); continue; }
      tx(amNames[i], '');   /* J-wild: the name stands at the arc alone */
      place(amEls[i], wrap180(deg(n.direction)), n.state === 'unaware' ? 0.5 : 1);
    }

    /* 2. the body: one breath stroke, a pulse mark, and wounds or thirst only when there are any */
    const br = clamp01(s.breath), ef = clamp01(s.effort), wo = clamp01(s.wounds);
    const th = clamp01(s.thirst), we = clamp01(s.wet), pu = s.pulse > 0 ? s.pulse : 0;
    chg('br', Math.round(br * 40), 'body'); chg('ef', Math.round(ef * 20), 'body'); chg('wo', Math.round(wo * 40), 'body');
    chg('th', Math.round(th * 40), 'body'); chg('we', Math.round(we * 10), 'body');
    const prevPu = last.pu as number | undefined;
    if (prevPu === undefined || Math.abs(pu - prevPu) >= 6) act.pulse = 0;
    last.pu = pu;
    const nd = br * DABS, rk = clamp01(0.8 * (1 - br) + 0.55 * ef) * 2;
    /* a rested breath stays one clean stroke; it frays with effort and loss of breath */
    const ra = clamp01((rk - 0.4) / 0.4), rb = clamp01((rk - 1) / 0.5);
    for (let i = 0; i < DABS; i++) {
      op(dabEls[i], clamp01(nd - i));
      const v = dabV[i];
      op(v[0], 1 - ra); op(v[1], ra * (1 - rb)); op(v[2], rb);
    }
    tx(breathLab, br < 0.25 ? 'out of breath' : 'breath');
    const red = clamp01((wo - 0.45) / 0.15);
    op(woundBox, !danger && wo > 0.01 ? 1 : 0);
    for (let k = 0; k < 5; k++) { const o = clamp01(wo * 5 - k); op(slashB[k], o * (1 - red)); op(slashR[k], o * red); }
    op(thirstBox, !danger ? clamp01((th - 0.4) / 0.08) : 0);
    tf(dropFill, `translate3d(0,${num((1 - th) * 100, 1)}%,0)`);
    op(wetBox, !danger && we > 0.1 ? 1 : 0);
    for (let i = 0; i < 3; i++) op(wetEls[i], we > WET[i] ? 1 : 0);
    pulsePh = (pulsePh + dt * pu / 60) % 1;
    const env = reduced || pu <= 0 ? 0 : Math.exp(-pulsePh * 5.5);
    tf(pulseRing, `scale(${num(1 + env * 0.8, 3)})`); op(pulseRing, env > 0.05 ? env : 0);
    tf(pulseDot, `scale(${num(1 + env * 0.3, 3)})`);
    op(pulseBox, !danger && (act.body < 4 || act.pulse < 6 || wo > 0.01 || th > 0.4) ? 1 : 0);
    const rate = 11 + 30 * ef + 16 * (1 - br);
    breathPh = (breathPh + dt * rate / 60) % 1;
    tf(heave, `scaleY(${num(1 + (reduced ? 0 : Math.sin(breathPh * TAU)) * 0.045, 4)})`);

    /* 3. how far am I noticed: sound as arcs to both sides, smell as a drift with the wind */
    const heard = s.heardAt > 0 ? s.heardAt : 0, smelt = s.smeltAt > 0 ? s.smeltAt : 0;
    chg('heard', Math.round(heard * 2) / 2, 'notice'); chg('smelt', Math.round(smelt * 2) / 2, 'notice');
    chg('wdir', Math.round(wrel / 3), 'notice'); chg('wstr', Math.round(ws * 20), 'notice');
    const na = 1 + 3 * clamp01(heard / 45);
    for (let k = 0; k < 4; k++) {
      const o = k === 0 ? (heard < 1 ? 0.45 : 1) : clamp01(na - k);
      const sc = `scale(${num(0.72 + 0.28 * clamp01(na - k), 3)})`;
      tf(sndEls[k * 2], sc); tf(sndEls[k * 2 + 1], sc);
      op(sndEls[k * 2], o); op(sndEls[k * 2 + 1], o);
    }
    const srel = wrapPi(s.wind.from - s.heading) + PI, sl = smelt * SMELL_EM / SMELL_M;
    const sx = Math.sin(srel) * sl, sy = clamp(-Math.cos(srel) * sl * 0.32, -2.2, 2.2), len = Math.hypot(sx, sy);
    tf(plumeRot, `rotate(${num(deg(Math.atan2(sy, sx)), 1)}deg)`);
    tf(plume, `scaleX(${num(Math.max(0.04, len / SMELL_EM), 3)})`); op(plume, smelt < 0.5 ? 0 : .62 * clamp01(smelt / 5)); /* W-film: shorter and quieter, it lay right across the picture */
    op(meEls[0], s.crouched ? 0 : 1); op(meEls[1], s.crouched ? 1 : 0); op(meEls[2], clamp01(s.hidden));
    const kOut = clamp(Math.floor(na), 0, 3), Rn = SND_X[kOut] * E19;
    let si = 0;
    for (let i = 0; i < nn.length && si < SPOTS; i++) {
      const n = nn[i];
      if (n.distance === null) continue;
      const d = Math.max(0, n.distance), rel = wrapPi(n.direction);
      let x = 0, y = 0, inside = false;
      if (smelt > 0.5 && len > 0.01 && d <= smelt) {
        const da = Math.abs(wrapPi(rel - srel));
        if (da < 0.75) { const f = d / smelt, off = (da / 0.75) * 0.9; x = sx * f - (sy / len) * off; y = sy * f + (sx / len) * off; inside = true; }
      }
      if (!inside && heard > 0.5 && d <= heard) {
        const f = d / heard, sg = Math.sin(rel) >= 0 ? 1 : -1;
        x = sg * Math.max(3.1, Math.abs(Math.sin(rel)) * f * Rn); y = -Math.cos(rel) * f * Rn * 0.22; inside = true;
      }
      if (!inside) continue;
      const sp = spotEls[si++], hot = n.state !== 'unaware';
      tf(sp, `translate3d(${num(x, 2)}em,${num(y, 2)}em,0)`);
      op(sp.children[0] as HTMLElement, hot ? 0 : 1); op(sp.children[1] as HTMLElement, hot ? 1 : 0);
      op(sp, 1);
    }
    for (; si < SPOTS; si++) op(spotEls[si], 0);

    /* 4. who looks at me, and from which side */
    chg('sig', sig, 'arcs');
    chg('sig', sig, 'time');
    for (let i = 0; i < ARCS; i++) used[i] = false;
    for (let i = 0; i < nn.length; i++) {
      const n = nn[i];
      if (n.quiet) continue;
      let k = slots.indexOf(n.id);
      if (k < 0) for (let j = 0; j < ARCS; j++) if (!used[j]) { k = j; break; }
      if (k < 0) continue;
      used[k] = true; slots[k] = n.id;
      const rel = wrapPi(n.direction), d = deg(rel);
      tf(arcEls[k], `rotate(${num(d, 1)}deg)`);
      const st = n.state === 'hunts' ? 3 : n.state === 'comes' ? 2 : n.state === 'watches' ? 1 : n.state === 'listens' ? 0 : -1;
      for (let v = 0; v < 4; v++) op(arcV[k][v], v === st ? 1 : 0);
      const showArc = st >= 0 && (!danger || st >= 2);
      const inView = Math.abs(d) <= 35.001;
      const seenIt = n.distance !== null || known[n.name] === true;
      const label = seenIt && st >= 0 ? (st >= 2 && n.distance !== null ? `${n.name} ${Math.round(n.distance)} m` : n.name) : '';
      const showLab = showArc && (st >= 2 || !inView && Math.abs(wrapPi(rel)) < 1.75 /* names of those behind lay over the breath */) && !!label; arcTxt[k].style.fontSize = st >= 2 ? '' : '1.25em'; /* W-film: name and metres stay while he hunts */
      tx(arcTxt[k], label);
      tf(arcLab[k], `translate3d(${num(ARC_LAB_EM * Math.sin(rel), 2)}em,${num(-ARC_LAB_EM * Math.cos(rel), 2)}em,0)`);
      tf(arcTxt[k], `translate(${num(-50 + Math.sin(rel) * 50, 1)}%,-50%)`);
      op(arcEls[k], showArc ? (inView ? 0.5 : 1) : 0);
      op(arcLab[k], showLab ? 1 : 0);
    }
    for (let k = 0; k < ARCS; k++) if (!used[k]) { op(arcEls[k], 0); op(arcLab[k], 0); slots[k] = ''; }

    /* danger (comes/hunts): the edges darken and beat with the pulse; the middle stays clear */
    const vigTarget = hunts > 0 ? 1 : comes > 0 ? 0.65 : 0;
    if (firstFrame) vigMul = vigTarget;
    else vigMul += (vigTarget - vigMul) * Math.min(1, dt * 12);
    op(vigEl, .32 * vigMul * (reduced ? 0.9 : 0.7 + 0.3 * env) * clamp01((awake - 0.3) / 0.14) * (1 - caught));

    /* 5. key and action */
    const pr = s.prompt;
    const prKey = pr ? pr.key + ' ' + pr.text : '';
    if (pr) { tx(keyB, pr.key); tx(actEl, pr.text); chg('prompt', prKey, 'prompt'); }
    if (prKey && prKey !== prevPr) act.prompt = 0;
    prevPr = prKey;

    /* 6. first seen: 3.5 s max, one at a time, never twice for the same name, waits during danger */
    if (s.seen && !seenDone[s.seen]) {
      seenDone[s.seen] = true;
      known[s.seen] = true;
      seenQ.push(s.seen);
    }
    if (suppress) {
      if (seenShown !== null && seenT < 0.4) { seenShown = null; seenT = 0; }
      setSeenDur('0.2s');
      op(seenEl, 0);
    } else {
      if (seenShown === null && seenQ.length > 0) {
        seenShown = seenQ.shift() as string;
        seenT = 3.5;
        tx(seenN, seenShown);
        const k = trackKind(seenShown);
        for (let i = 0; i < 3; i++) op(trackEls[i], i === k ? 1 : 0);
      }
      if (seenShown !== null) {
        seenT -= dt;
        setSeenDur('0.25s');
        if (seenT <= 0.25) {
          op(seenEl, 0);
          if (seenT <= 0) { seenShown = null; seenT = 0; }
        } else {
          op(seenEl, clamp01((awake - 0.35) / 0.14) * (1 - caught));
        }
      } else {
        setSeenDur('0.2s');
        op(seenEl, 0);
      }
    }
    if (sayT > 0) sayT -= dt;
    op(sayEl, !suppress && sayT > 0 ? 1 : 0);
    const sv = Math.max(0, Math.floor(s.survived));
    tx(timeV, `${Math.floor(sv / 60)}:${sv % 60 < 10 ? '0' : ''}${sv % 60}`);

    /* 7. waking and caught */
    const st = step(awake, TOP), sb = step(awake, BOT);
    if (st[1] !== lidT) { lidT = st[1]; lidTopEl.style.transitionDuration = DUR[lidT % DUR.length]; tf(lidTopEl, `translate3d(0,${num(-st[0] * 97, 1)}%,0)`); }
    if (sb[1] !== lidB) { lidB = sb[1]; lidBotEl.style.transitionDuration = DUR[(lidB + 2) % DUR.length]; tf(lidBotEl, `translate3d(0,${num(sb[0] * 97, 1)}%,0)`); }
    op(shutEl, clamp01(1 - awake / 0.1));
    const soft = awake >= 1 ? 0 : Math.pow(1 - awake, 1.1);
    const hs = soft > 0 ? '' : 'none';
    if (hazeOn !== hs) { hazeOn = hs; for (let i = 0; i < hazeEls.length; i++) hazeEls[i].style.display = hs; }
    if (soft > 0) for (let i = 0; i < hazeEls.length; i++) op(hazeEls[i], soft);
    op(edgeEl, soft);
    op(darkEl, caught);
    op(againEl, clamp01((caught - 0.55) / 0.45));

    /* danger: only red arc, beating edge, and breath stroke (when breath < 0.7) stay.
       calm: after 4 s without change only the compass remains, at 45 % opacity. */
    for (const k in act) act[k] += dt;
    const wake = (t: number) => clamp01((awake - t) / 0.14) * (1 - caught);
    const outDur = suppress ? '0.2s' : '1.1s';
    const upDur = suppress ? '0.12s' : '0.3s';
    const compassTarget = suppress ? 0 : (alert || act.compass < 4 ? 1 : 0.45);
    setG('compass', compassTarget * wake(0.22), suppress ? '0.2s' : '1.1s', upDur);
    setG('time', (suppress ? 0 : (alert || act.time < 4 ? 1 : 0)) * wake(0.28), outDur, upDur);
    setG('body', (danger ? (br < 0.7 ? 1 : 0) : (act.body < 4 ? 1 : 0)) * wake(0.34), danger ? '0.2s' : '1.1s', danger ? '0.2s' : upDur);
    setG('notice', (suppress ? 0 : (alert || act.notice < 4 ? 1 : 0)) * wake(0.44), outDur, upDur);
    setG('arcs', (danger ? 1 : (alert ? 1 : (act.arcs < 4 ? 1 : 0))) * wake(0.52), '1.1s', '0.2s');
    setG('prompt', (suppress ? 0 : (pr && act.prompt < 4 ? 1 : 0)) * wake(0.6), outDur, upDur);
    firstFrame = false;
  }

  return {
    update,
    say(text: string, seconds = 4) { tx(sayText, text); sayT = seconds > 0 ? seconds : 4; },
    show(on: boolean) { shown = !!on; el.style.display = shown ? '' : 'none'; },
    dispose() {
      window.removeEventListener('resize', fit);
      if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', onMq); }
      if (el.parentNode) el.parentNode.removeChild(el);
      if (style.parentNode) style.parentNode.removeChild(style);
    }
  };
}