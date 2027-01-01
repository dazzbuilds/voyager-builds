import name from './font/name.woff2?url'
import text from './font/text.woff2?url'
import italic from './font/italic.woff2?url'
/* Looks of the field book. A page of a nature book that is printed on the picture itself: no box, no panel; the picture is only burned in a little darker where the text stands, as in a darkroom.
   One size (--fb) for everything, 20 px on a screen of 1920 x 1080. Before pure white the ground under the text is still dark enough for 5 : 1. */
const CSS = `
@font-face{font-family:"Field Book";src:url(${text}) format("woff2");font-display:block}
@font-face{font-family:"Field Book";font-style:italic;src:url(${italic}) format("woff2");font-display:block}
@font-face{font-family:"Field Book Name";src:url(${name}) format("woff2");font-display:block}
.fb,.fb-end,.fb-how{--fb:clamp(15px,min(1.042vw,1.86vh),30px);font:var(--fb)/1.42 "Field Book",Georgia,serif;font-feature-settings:"kern","liga","onum","pnum";-webkit-font-smoothing:antialiased}
.fb{--ink:#f5eedf;--soft:#dcd3bf;display:none;position:fixed;inset:0;overflow:hidden;pointer-events:auto;cursor:default;color:var(--ink);user-select:none;-webkit-user-select:none}
.fb-burn,.fb-dim{position:absolute;opacity:0;transition:opacity .2s ease-out;pointer-events:none}
.fb-dim{left:-50vw;top:-50vh;width:200vw;height:200vh;background:radial-gradient(ellipse 22% 30%,transparent 42%,rgba(6,9,5,.09) 62%,rgba(6,9,5,.20) 84%,rgba(6,9,5,.28) 100%);transition:opacity .2s ease-out,transform .3s ease-out}
.fb-burn{top:-14%;bottom:-14%;left:-24%;width:75%;background:radial-gradient(closest-side,rgba(11,14,9,.84),rgba(11,14,9,.82) 34%,rgba(11,14,9,.74) 50%,rgba(11,14,9,.56) 65%,rgba(11,14,9,.32) 79%,rgba(11,14,9,.12) 91%,transparent)}
.fb.right .fb-burn{left:auto;right:-24%}
.fb.on .fb-dim,.fb.card .fb-burn{opacity:1}
.fb-card{position:absolute;left:7.2em;top:50%;width:22em;margin:0;transform:translateY(-52%);opacity:0;transition:opacity .11s ease-out;outline:0;pointer-events:none}
.fb.right .fb-card{left:auto;right:5.2em}
.fb.card .fb-card{opacity:1}
.fb.swap .fb-card,.fb.swap .fb-line{opacity:0}
.fb h2{font:400 2.75em/1.04 "Field Book Name","Field Book",Georgia,serif;letter-spacing:-.012em;margin:0 0 .3em;text-wrap:balance}
.fb-card .line{font-style:italic;font-size:1.16em;line-height:1.38;margin:0;text-wrap:pretty}
.fb-one{white-space:nowrap}
.fb-facts{list-style:none;margin:1.75em 0 0;padding:0}
.fb-facts li{position:relative;margin:0 0 1.18em}
.fb-facts li:last-child{margin-bottom:0}
.fb-facts p{margin:0;text-wrap:pretty}
.fb-sign{position:absolute;left:-2.05em;top:.08em;width:1.28em;height:1.28em;overflow:visible}
.fb-facts .src{font-size:.8em;line-height:1.5;margin-top:.12em;color:var(--soft)}
.fb-facts .src b{font-weight:400;color:var(--ink);font-feature-settings:"smcp","onum";text-transform:lowercase;letter-spacing:.065em;font-size:1.13em;margin-right:.55em}
.fb-card figure{margin:1.4em 0 0}.fb-card img{display:block;width:100%;height:auto}.fb-card figcaption{font-size:.72em;color:var(--soft);margin-top:.35em}
.fb-foot{position:absolute;left:7.2em;bottom:2em;margin:0;opacity:0;transition:opacity .16s ease-out;white-space:nowrap}
.fb.right .fb-foot{left:auto;right:5.2em;width:22em}
.fb-foot::before{content:"";position:absolute;z-index:-1;inset:-3.2em -9em -4.4em;background:radial-gradient(closest-side,rgba(11,14,9,.72),rgba(11,14,9,.66) 45%,rgba(11,14,9,.36) 72%,transparent)}
.fb.on .fb-foot{opacity:1}
.fb-foot button{all:unset;cursor:pointer;font-size:.86em;color:var(--soft);margin-right:2em;border-radius:.2em}
.fb-foot b{font-weight:400;color:var(--ink);letter-spacing:.04em;margin-right:.42em}
.fb-foot i{font-style:italic}
.fb-foot button:hover{color:var(--ink)}
.fb button:focus-visible,.fb-how a:focus-visible,.fb-how button:focus-visible{outline:1.5px solid currentColor;outline-offset:.35em}
.fb-line{position:absolute;inset:0;width:100%;height:100%;transition:opacity .15s ease-out;pointer-events:none;opacity:0}
.fb.card .fb-line.seen{opacity:1}
.fb-mark{all:unset;position:absolute;left:0;top:0;width:2.6em;height:2.6em;margin:-1.3em 0 0 -1.3em;border-radius:50%;cursor:pointer;opacity:0;transition:opacity .2s ease-out;will-change:transform}
.fb-mark.seen{opacity:.86}.fb-mark:hover,.fb-mark:focus-visible{opacity:1}
.fb-mark:not(.seen){pointer-events:none}
.fb-mark svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}
.fb-mark i{position:absolute;white-space:nowrap;font-size:.92em;padding:.7em 1.5em;opacity:0;transition:opacity .12s ease-out;background:radial-gradient(closest-side,rgba(11,14,9,.78),rgba(11,14,9,.74) 55%,rgba(11,14,9,.4) 80%,transparent);pointer-events:none}
.fb-mark:hover i,.fb-mark:focus-visible i{opacity:1}
.fb-end{position:fixed;left:24px;right:24px;bottom:34px;text-align:center;color:#f5eedf;font-style:italic;font-size:calc(var(--fb)*1.05);text-shadow:0 0 14px #000c,0 0 5px #000a,0 1px 3px #000a;opacity:0;transition:opacity 1.2s;pointer-events:none}
.fb-end b{font-style:normal;font-weight:400}
.fb-key{position:fixed;right:max(56px,calc(env(safe-area-inset-right) + 56px));top:max(12px,env(safe-area-inset-top));width:40px;height:40px;display:grid;place-items:center;background:#0004;border:0;border-radius:50%;opacity:.6;color:#fff;pointer-events:auto;cursor:pointer;padding:0;transition:opacity .2s}
.fb-key:hover,.fb-key:focus-visible{opacity:1}
.fb-key span{position:absolute;right:calc(100% + 7px);top:0;line-height:40px;font:15px/40px "Field Book",Georgia,serif;white-space:nowrap;text-shadow:0 0 8px #000c,0 1px 2px #000c}
.fb-key em{display:inline-block;max-width:0;overflow:hidden;vertical-align:bottom;opacity:0;transition:opacity .2s}
.fb-key:hover em,.fb-key:focus-visible em{max-width:16em;opacity:1}
.fb-how{position:fixed;inset:0;z-index:9;overflow:auto;overscroll-behavior:contain;touch-action:pan-y;--ink:#23261c;--soft:#5b5a4b;--paper:#f3eddf;background:var(--paper);color:var(--ink);outline:0;user-select:text;-webkit-user-select:text;animation:fb-in .2s ease-out}
@keyframes fb-in{from{opacity:0}}
.fb-how main{max-width:52em;margin:0 auto;padding:6.5em 3em 7em}
.fb-how h1{font:400 3.6em/1.05 "Field Book Name",Georgia,serif;letter-spacing:-.015em;margin:0}
.fb-how .lead{font-style:italic;font-size:1.22em;line-height:1.45;max-width:31em;margin:1em 0 0;text-wrap:balance}
.fb-how .key{display:grid;grid-template-columns:repeat(3,1fr);gap:2.4em;margin:3.2em 0 0;padding:0 0 0 2.05em;list-style:none}
.fb-how .key li{position:relative}.fb-how .key b,.fb-how h3{font-weight:400;font-feature-settings:"smcp","onum";text-transform:lowercase;letter-spacing:.065em}
.fb-how .key p{margin:.1em 0 0;font-size:.9em;color:var(--soft);text-wrap:pretty}
.fb-how h3{font-size:1.1em;color:var(--soft);margin:5.4em 0 0;padding-bottom:.5em;border-bottom:1px solid #23261c33}
.fb-how article{display:grid;grid-template-columns:17em 1fr;column-gap:5em;margin:3em 0 0;break-inside:avoid}
.fb-how h2{font:400 1.75em/1.12 "Field Book Name",Georgia,serif;letter-spacing:-.005em;margin:0;text-wrap:balance}
.fb-how article .line{font-style:italic;margin:.45em 0 0;text-wrap:pretty}
.fb-how .fb-facts{margin:.45em 0 0}
.fb-how .fb-facts li{margin-bottom:.95em}
.fb-how .refs{list-style:none;margin:2em 0 0;padding:0;font-size:.88em;columns:2;column-gap:3.5em}
.fb-how .refs li{margin:0 0 .85em;padding-left:1.4em;text-indent:-1.4em;break-inside:avoid;overflow-wrap:break-word}
.fb-how .thanks{font-size:.88em;max-width:44em;margin:2em 0 0}.fb-how .thanks p{margin:0 0 .85em;text-wrap:pretty}.fb-how .thanks b{font-weight:400;font-feature-settings:"smcp","onum";text-transform:lowercase;letter-spacing:.065em;margin-right:.7em}
.fb-how a{color:inherit;text-decoration:underline;text-decoration-color:#23261c55;text-underline-offset:.18em;text-decoration-thickness:1px}
.fb-how a:hover{text-decoration-color:currentColor}
.fb-how nav{position:sticky;top:0;height:0;text-align:right;z-index:1}
.fb-how nav button,.fb-how nav a{all:unset;cursor:pointer;display:inline-block;margin:1.5em 2em 0 0;padding:.25em .8em;font-size:.95em;background:var(--paper);border-radius:1em}
.fb-how nav b{font-weight:400;margin-right:.4em}.fb-how nav i{color:var(--soft)}
@media (max-width:900px){.fb-how article{grid-template-columns:1fr;row-gap:1.1em}.fb-how .key{grid-template-columns:1fr;gap:1em}.fb-how .refs{columns:1}.fb-how .fb-facts{padding-left:2.05em}}
@media (prefers-reduced-motion:reduce){.fb,.fb *,.fb-end,.fb-how,.fb-key{transition-duration:.01s!important;animation:none!important}}
`
let there = false
export const dress = () => { if (there) return; there = true; const s = document.createElement('style'); s.textContent = CSS; document.head.append(s) }
/** letters ready before they are needed */
export const letters = () => Promise.all(['400 20px "Field Book"', 'italic 400 20px "Field Book"', '400 20px "Field Book Name"'].map(f => document.fonts.load(f))).catch(() => [])
