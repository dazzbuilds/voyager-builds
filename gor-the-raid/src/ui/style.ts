/* How everything over the picture looks: bone white serif (the field book's own fonts), no boxes, small, quiet, readable on snow by soft dark shadows. */
const root = new URL('hud/', document.baseURI).href
export const CSS = `
@font-face{font-family:gor-text;src:url(${root}text.woff2) format('woff2');font-display:block}
@font-face{font-family:gor-italic;src:url(${root}italic.woff2) format('woff2');font-display:block}
@font-face{font-family:gor-name;src:url(${root}name.woff2) format('woff2');font-display:block}
@property --cold{syntax:'<number>';inherits:true;initial-value:0}
/* the old game's sound button: M still mutes */
#hud button[aria-label^="Sound"]{display:none!important}
.ui{--f:clamp(15px,min(1.12vw,2vh),30px);--bone:#e9e2d3;--dim:#cfc7b6;--side:max(3.6vw,calc((100vw - 177.78vh)/2 + 3.6vw),env(safe-area-inset-left));--bar:max(0px,calc((100dvh - 100vw/2.39)/2));
 --shade:0 0 .1em rgba(8,6,4,.9),0 .06em .2em rgba(8,6,4,.85),0 0 .55em rgba(8,6,4,.7),0 0 1.4em rgba(8,6,4,.5);
 position:fixed;inset:0;z-index:20;overflow:hidden;pointer-events:none;color:var(--bone);font:var(--f)/1.4 gor-text,Georgia,serif;font-kerning:normal;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility;user-select:none}
.ui div,.ui span{box-sizing:border-box}
.ui .layer{position:absolute;inset:0}
.ui .sc{font-feature-settings:"smcp","c2sc","onum";letter-spacing:.16em}
/* a line of words: a very soft pool of dusk behind it, never an edge */
.ui .line{position:relative;display:inline-block;text-shadow:var(--shade);isolation:isolate}
.ui .line::before{content:'';position:absolute;z-index:-1;inset:-1em -4.5em;background:radial-gradient(closest-side,rgba(14,11,9,.4),rgba(14,11,9,.27) 45%,rgba(14,11,9,.09) 75%,transparent)}
.ui .in{transition:opacity .45s ease,transform .6s cubic-bezier(.2,.6,.2,1),visibility 0s .6s;opacity:0;visibility:hidden}
.ui .in.on{opacity:1;visibility:visible;transform:none;transition:opacity .45s ease,transform .6s cubic-bezier(.2,.6,.2,1)}
/* what to do */
.ui .goal{position:absolute;left:var(--side);top:max(5.5vh,calc(var(--bar) + 2vh));max-width:min(30em,40vw);transform:translateX(-.5em)}
.ui .goal.on{transition:opacity 1s ease,transform 1s cubic-bezier(.2,.6,.2,1)}.ui .goal{transition:opacity 1.8s ease,transform 1.8s ease,visibility 0s 1.8s}
.ui .goal .line::before{inset:-1.4em -5em}
.ui .goal i{display:block;width:2.2em;height:1px;margin:0 0 .55em;background:linear-gradient(90deg,var(--bone),rgba(233,226,211,.25));box-shadow:0 0 4px rgba(8,6,4,.8)}
/* lower middle: hint under prompt under speech, each in its own place */
.ui .row{position:absolute;left:0;right:0;text-align:center}
.ui .prompt{bottom:12.5vh}
.ui .prompt .in{transform:translateY(.35em)}
.ui .key{position:relative;display:inline-block;min-width:1.9em;height:1.9em;padding:0 .5em;margin-right:.75em;border:1px solid rgba(233,226,211,.75);border-radius:1em;font-size:.88em;line-height:1.8em;text-align:center;vertical-align:-.05em;background:rgba(14,11,9,.28);box-shadow:0 0 .7em rgba(8,6,4,.55)}
.ui .key.long{font-feature-settings:"smcp","c2sc";letter-spacing:.1em;padding:0 .8em}
.ui .key svg{position:absolute;left:-6px;top:-6px;width:calc(100% + 12px);height:calc(100% + 12px);overflow:visible}
.ui .key rect{x:2px;y:2px;width:calc(100% - 4px);height:calc(100% - 4px);rx:calc(.95em + 3px);ry:calc(.95em + 3px);fill:none;stroke:var(--bone);stroke-width:2px;stroke-linecap:round;filter:drop-shadow(0 0 2px rgba(8,6,4,.9));transition:stroke-dasharray .1s linear}
.ui .hint{bottom:max(4.6vh,calc(env(safe-area-inset-bottom) + 14px));font-family:gor-italic,Georgia,serif;font-size:.9em;color:var(--dim)}
.ui .hint .line{max-width:min(40em,70vw);text-wrap:balance}
.ui .hint .in{transition-duration:.9s}
.ui.cut .prompt{bottom:calc(var(--bar) * .42)}
.ui .sub{bottom:19.5vh;transition:bottom .8s cubic-bezier(.4,0,.2,1)}
.ui.cut .sub{bottom:max(9vh,calc(var(--bar) + 2.5vh))}
.ui .sub .in{transition:opacity .15s linear,visibility 0s .15s}.ui .sub .in.on{transition:opacity .15s linear}
.ui .sub .line{font-size:1.28em;line-height:1.38;max-width:min(60vw,34em)}
.ui .sub .who{display:block;color:var(--bone);letter-spacing:.34em;text-indent:.34em;margin-bottom:.25em;font-size:.66em;opacity:.9}
.ui .sub .said{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;text-wrap:balance;padding:.1em .2em}
.ui.cut .goal,.ui.cut .aim,.ui.screen .goal,.ui.screen .prompt,.ui.screen .hint,.ui.screen .aim,.ui.screen .sub,.ui.screen .card{display:none}
/* a short quiet word at the upper right: sound off, sound on */
.ui .row.sign{left:auto;right:var(--side);top:max(5.5vh,calc(var(--bar) + 2vh));z-index:40;text-align:right}
.ui .muted{display:none;margin-top:.8em;font-family:gor-italic,Georgia,serif;color:var(--dim)}.ui.mute .muted{display:block}
/* title card */
.ui .card{position:absolute;left:0;right:0;top:36%;text-align:center;transform:translateY(-50%);opacity:0;transition:opacity 1.6s ease}
.ui .card.on{opacity:1;transition:opacity 1.2s ease}
.ui .card .line::before{inset:-4.5em -10em;background:radial-gradient(closest-side,rgba(14,11,9,.56),rgba(14,11,9,.4) 45%,rgba(14,11,9,.13) 75%,transparent)}
.ui .big{display:block;font-family:gor-name,gor-text,Georgia,serif;text-transform:uppercase;font-size:3.1em;line-height:1.15;letter-spacing:.42em;text-indent:.42em}
.ui .small{display:block;font-family:gor-italic,Georgia,serif;font-size:1.2em;color:var(--bone);letter-spacing:.06em;margin-top:.5em}
.ui .big+.small::before{content:'';display:block;width:2.6em;height:1px;margin:0 auto .75em;background:rgba(233,226,211,.55);box-shadow:0 0 4px rgba(8,6,4,.8)}
/* aim */
.ui .aim{position:absolute;left:50%;top:50%;width:0;height:0;opacity:0;transition:opacity .2s}
.ui .aim.on{opacity:1}
.ui .aim b,.ui .aim s{position:absolute;left:0;top:0;border-radius:50%;transform:translate(-50%,-50%)}
.ui .aim b{background:var(--bone);box-shadow:0 0 0 1px rgba(8,6,4,.35),0 0 5px 1px rgba(8,6,4,.45);transition:width .12s,height .12s,opacity .12s,filter .12s}
.ui .aim s{width:26px;height:26px;border:1.5px solid var(--bone);box-shadow:0 0 4px rgba(8,6,4,.7),inset 0 0 4px rgba(8,6,4,.7);opacity:0}
.ui .aim s.hit{animation:gor-hit .45s ease-out}
@keyframes gor-hit{0%{opacity:1;width:10px;height:10px}60%{opacity:.85}100%{opacity:0;width:36px;height:36px}}
/* own state */
.ui .frost{--cold:0;transition:--cold 1.6s ease;opacity:min(1,calc(var(--cold)*2.2))}
.ui .frost canvas,.ui .frost i{position:absolute;inset:0;width:100%;height:100%}
.ui .frost canvas{object-fit:cover;-webkit-mask-image:radial-gradient(ellipse farthest-corner at 50% 50%,transparent calc(82% - var(--cold)*52%),#000 calc(112% - var(--cold)*38%));mask-image:radial-gradient(ellipse farthest-corner at 50% 50%,transparent calc(82% - var(--cold)*52%),#000 calc(112% - var(--cold)*38%))}
.ui .frost i{background:radial-gradient(ellipse farthest-corner at 50% 50%,transparent calc(75% - var(--cold)*30%),rgba(182,204,228,.14) 82%,rgba(204,222,240,.4));opacity:var(--cold)}
.ui .hurt{opacity:0;transition:opacity .7s ease}
.ui .hurt i{position:absolute;inset:0;background:radial-gradient(ellipse farthest-corner at 50% 48%,transparent 34%,rgba(66,17,5,.42) 58%,rgba(48,9,5,.74) 80%,rgba(24,4,3,.95)),radial-gradient(ellipse 42% 34% at 0 100%,rgba(52,8,4,.6),transparent),radial-gradient(ellipse 34% 40% at 100% 8%,rgba(52,8,4,.5),transparent),radial-gradient(ellipse 26% 22% at 82% 102%,rgba(60,12,5,.45),transparent);animation:gor-beat var(--beat,1.3s) ease-in-out infinite}
@keyframes gor-beat{0%,100%{opacity:.7;transform:scale(1.05)}12%{opacity:1;transform:scale(1)}24%{opacity:.8;transform:scale(1.03)}36%{opacity:.94;transform:scale(1.01)}70%{opacity:.7;transform:scale(1.05)}}
.ui .fade{opacity:0;background:#000}
.ui .bar{position:absolute;left:0;right:0;height:var(--bar);background:#000;transition:transform .8s cubic-bezier(.4,0,.2,1)}
.ui .bar.a{top:0;transform:translateY(-101%)}.ui .bar.z{bottom:0;transform:translateY(101%)}
.ui.cut .bar{transform:none}
/* opening, pause, closing */
.ui .full{position:absolute;inset:0;pointer-events:auto;cursor:pointer;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;text-shadow:var(--shade);opacity:0;transition:opacity 1.6s ease}
.ui .full.on{opacity:1}
.ui .full.gone{pointer-events:none}
.ui .full>.veil{position:absolute;inset:0;z-index:-1}
.ui .start>.veil{background:linear-gradient(180deg,rgba(6,8,12,.10) 0%,rgba(6,8,12,.04) 55%,rgba(4,5,8,.72) 100%);-webkit-backdrop-filter:blur(18px) brightness(.35) saturate(.8);backdrop-filter:blur(18px) brightness(.35) saturate(.8);transition:backdrop-filter 4s cubic-bezier(.3,.1,.4,1),-webkit-backdrop-filter 4s cubic-bezier(.3,.1,.4,1)}
.ui .start.on>.veil{-webkit-backdrop-filter:blur(0) brightness(1) saturate(1);backdrop-filter:blur(0) brightness(1) saturate(1)}
.ui .start.gone>.veil{-webkit-backdrop-filter:blur(0) brightness(1) saturate(1);backdrop-filter:blur(0) brightness(1) saturate(1);transition-duration:1.4s}
.ui .pause{transition-duration:.35s}
.ui .pause>.veil{background:radial-gradient(ellipse 70% 65% at 50% 50%,rgba(8,7,6,.5),rgba(6,5,4,.68));-webkit-backdrop-filter:blur(5px) saturate(.8);backdrop-filter:blur(5px) saturate(.8)}
.ui .end>.veil{background:radial-gradient(ellipse 75% 75% at 50% 45%,rgba(9,8,7,.74),rgba(4,3,3,.93));-webkit-backdrop-filter:blur(10px) saturate(.6);backdrop-filter:blur(10px) saturate(.6)}
.ui .end{transition-duration:2.4s}
.ui .full .big{font-size:5.4em;letter-spacing:.55em;text-indent:.55em;line-height:1.1}
.ui .full .small{font-size:1.22em;margin-top:.7em}
.ui .full .big+.small::before{width:3.4em;margin-bottom:1em}
/* the first screen: its words stand left of the middle, so that none lies across him (he stands right of it) */
@media (min-aspect-ratio:1/1) and (min-width:900px){.ui .start{padding-right:28vw}}
.ui .go{margin-top:11vh;font-size:1.05em;animation:gor-breathe 3.6s ease-in-out infinite}
@keyframes gor-breathe{0%,100%{opacity:.55}50%{opacity:1}}
.ui .keys{position:absolute;left:var(--side);right:var(--side);bottom:max(5vh,calc(env(safe-area-inset-bottom) + 14px));display:flex;flex-wrap:wrap;justify-content:center;gap:.5em 2.4em;font-size:.82em;color:var(--dim)}
.ui .keys span{white-space:nowrap}
.ui .keys b{font-weight:400;color:var(--bone);font-feature-settings:"smcp","c2sc";letter-spacing:.12em;margin-right:.65em}
.ui .day{display:grid;grid-template-columns:1fr 1fr;column-gap:2em;row-gap:.45em;margin-top:5.5vh;width:min(34em,80vw)}
.ui .day span{text-align:right;color:var(--dim)}
.ui .day b{font-weight:400;text-align:left;font-feature-settings:"onum"}
.ui .end .go{margin-top:7vh;animation:none;opacity:0;transition:opacity 1.2s}
.ui .end .go.ready{opacity:1}
.ui .end .key{font-size:.82em}
.ui .paused{font-size:1.15em;letter-spacing:.04em}
@media (prefers-reduced-motion:reduce){.ui .hurt i,.ui .go{animation:none}}
`
